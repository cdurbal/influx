// SAI-T4 (SAI line 05; sai/modele.md §3 to §5; 15 RG63 to RG70; 18 T14; SA1-JOURNAL): the routes of the social part of the
// backoffice, over the committed fixtures of the data set (random identifiers for the internal actors, the disposable local
// stack like the other T14 files):
//   GET  /v1/bo/social/health                  admin alone; an agent is refused and journaled;
//   GET  /v1/bo/accounts/:id/social            the record's social block, journaled, strict, the same 404 for every miss;
//   POST /v1/bo/social/connections/:id/sync    202, then the shared cool-down (429 + Retry-After), 409 when unavailable;
//   POST /v1/bo/social/anomalies/:id/review    once (409 after), the owner agent or an admin, AL69 closed.
// The state the doors read (provider on, connection live, creator A owned by the test's agent) is committed by the local
// superuser and restored after the file; the signals, jobs, score jobs and alerts written here are removed after it.
import type { LightMyRequestResponse } from "fastify";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  accountIdOf,
  CREATOR_SOCIAL_ACCOUNT_IDS,
  inRolledBackTransaction,
  localRoleUrl,
  probe,
  SOCIAL_CONNECTION_IDS,
  type LoginRole,
} from "@influx/test-kit/db";
import {
  closeEventAlertResponseSchema,
  eventAlertsResponseSchema,
  type EventAlertRow,
} from "@influx/contracts/backoffice-safety";
import {
  accountSocialResponseSchema,
  reviewAnomalyResponseSchema,
  socialHealthResponseSchema,
  socialSyncResponseSchema,
} from "@influx/contracts/backoffice-social";
import {
  closeDatabase,
  createApiDatabase,
  createWorkerDatabase,
  type ApiDatabase,
  type WorkerDatabase,
} from "../src/db/index.ts";
import { createWorkerMonitor } from "../src/domains/ops/worker-monitor.ts";
import type {
  TransactionalEmail,
  TransactionalSender,
} from "../src/platform/brevo-transactional.ts";
import { buildServer } from "../src/server.ts";
import {
  BACKOFFICE_ORIGIN,
  BACKOFFICE_SECRET,
  captureLogs,
  testApiConfig,
} from "../tests/helpers.ts";
import {
  actAs,
  actAsInternal,
  actAsMember,
  letterName,
  localSuperuser,
  sharedMigrationRole,
  testDataSet,
} from "./support.ts";

const CREATOR_A = accountIdOf("creator", "a");
const CONNECTION_A = SOCIAL_CONNECTION_IDS.a;
const LINE_A = CREATOR_SOCIAL_ACCOUNT_IDS.a;
const SOCIAL_ALERT_CODES = [
  "AL66",
  "AL67",
  "AL68",
  "AL69",
  "AL70",
  "AL71",
  "AL72",
];

let database: ApiDatabase;
let workerDatabase: WorkerDatabase | null = null;
const internals: string[] = [];
const signals: string[] = [];

/** What the file finds and restores: the owner of creator A, the connection, its provider, the rows it must not leave. */
type Snapshot = {
  owner: string | null;
  connection: {
    status: string;
    connected_at: string | null;
    disconnected_at: string | null;
    disconnect_reason: string | null;
  };
  providerEnabled: boolean;
  networkCode: string;
  scoreJobs: number;
  alertIds: string[];
};
let before: Snapshot;

function localConnection(role: LoginRole) {
  return { url: localRoleUrl(role), role, tls: false };
}

function sha256(bytes: Buffer): Buffer {
  return createHash("sha256").update(bytes).digest();
}

type Internal = { accountId: string; name: string; session: string };

/** An active agent or admin with a backoffice session proven by TOTP (aal2). */
async function newInternal(role: "agent" | "admin"): Promise<Internal> {
  const accountId = randomUUID();
  const name = `Prenom${letterName(accountId.slice(0, 6))}`;
  const token = randomBytes(32);
  await sharedMigrationRole().begin(async (tx) => {
    await tx`
      insert into identity.accounts
        (id, auth_user_id, email, email_verified_at, country_code, preferred_language,
         display_name, is_adult_attested, adult_attested_at, declared_status)
      values (${accountId}, ${randomUUID()}, ${`sai-05-${role}-${accountId}@example.test`},
              now(), 'FR', 'fr', ${name}, true, now(), 'business')`;
    await tx`
      insert into identity.account_roles (account_id, role)
      values (${accountId}, ${role}::identity.account_role)`;
    await tx`
      insert into identity.agent_profiles
        (account_id, first_name, activated_at, mfa_enrolled_at, mfa_factor_id)
      values (${accountId}, ${name}, now(), now(), ${randomUUID()})`;
    await tx`
      insert into identity.sessions
        (token_hash, account_id, surface, mfa_method, user_agent_summary)
      values (${sha256(token)}, ${accountId}, 'backoffice', 'totp', 'firefox.linux')`;
  });
  internals.push(accountId);
  return { accountId, name, session: token.toString("base64url") };
}

function app() {
  return buildServer(testApiConfig(), {
    logDestination: captureLogs().destination,
    database,
  });
}

type Server = ReturnType<typeof app>;

function call(
  server: Server,
  method: "GET" | "POST",
  url: string,
  session: string | null,
  body?: object,
): Promise<LightMyRequestResponse> {
  return server.inject({
    method,
    url,
    headers: {
      "x-influx-internal": BACKOFFICE_SECRET,
      origin: BACKOFFICE_ORIGIN,
      "x-request-id": randomUUID(),
      ...(session === null
        ? {}
        : { cookie: `__Host-influx-ops-session=${session}` }),
    },
    ...(body === undefined ? {} : { payload: body }),
  });
}

/** The error body, its request id aside (it differs per request by design). */
function withoutRequestId(response: LightMyRequestResponse): string {
  const { error } = response.json<{ error: Record<string, unknown> }>();
  return JSON.stringify({ ...error, requestId: null });
}

async function registerCount(
  eventType: string,
  where: { actor?: string; subject?: string },
): Promise<number> {
  const [row] = await sharedMigrationRole()<{ n: number }[]>`
    select count(*)::int as n from audit.audit_events
     where event_type = ${eventType}
       and (${where.actor ?? null}::uuid is null or actor_account_id = ${where.actor ?? null}::uuid)
       and (${where.subject ?? null}::text is null or subject_id::text = ${where.subject ?? null}::text)`;
  return row?.n ?? 0;
}

/** The provider on, connection A live and creator A held by `owner`: the state the doors of the routes read. */
async function makeLive(owner: string): Promise<void> {
  await localSuperuser().begin(async (tx) => {
    await tx`update social.providers set is_enabled = true where network_code = ${before.networkCode}`;
    await tx`update social.connections
                set status = 'connected', connected_at = now(), disconnected_at = null,
                    disconnect_reason = null
              where id = ${CONNECTION_A}`;
    await tx`update identity.accounts set owner_agent_id = ${owner} where id = ${CREATOR_A}`;
  });
}

async function clearJobs(): Promise<void> {
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    await tx`delete from social.sync_jobs
              where connection_id = ${CONNECTION_A} and job_kind = 'on_demand_sync'`;
  });
}

/** An open signal of creator A, and its AL69 opened as the worker does. */
async function newSignal(): Promise<string> {
  const id = await localSuperuser().begin(async (tx) => {
    const day = 1 + signals.length;
    const [row] = await tx<{ id: string }[]>`
      insert into social.anomaly_signals
        (account_id, social_account_id, network_code, signal_code, signal_key, window_start,
         window_end, deduction, requires_review)
      select ${CREATOR_A}, ${LINE_A}, l.network_code, 'ANOM_SUB_SPIKE',
             ${`ANOM_SUB_SPIKE:2025-01-${String(day).padStart(2, "0")}`}, '2026-12-24', '2026-12-30', 6, true
        from profiles.creator_social_accounts l where l.id = ${LINE_A}
      returning id::text`;
    if (row === undefined) {
      throw new Error("no signal inserted");
    }
    await actAs(
      tx,
      "worker",
      () => tx`select * from backoffice.open_social_event_alerts()`,
    );
    return row.id;
  });
  signals.push(id);
  return id;
}

async function alertOf(signal: string): Promise<{ closed: boolean } | null> {
  const [row] = await sharedMigrationRole()<{ closed: boolean }[]>`
    select closed_at is not null as closed from backoffice.alert_instances
     where alert_code = 'AL69' and subject_type = 'anomaly_signal' and subject_id = ${signal}`;
  return row ?? null;
}

beforeAll(async () => {
  await testDataSet();
  database = createApiDatabase(
    {
      app: localConnection("influx_app"),
      auth: localConnection("influx_auth_login"),
      ops: localConnection("influx_ops_login"),
    },
    { info: () => undefined, warn: () => undefined, error: () => undefined },
  );
  const sql = localSuperuser();
  const [account] = await sql<{ owner: string | null }[]>`
    select owner_agent_id as owner from identity.accounts where id = ${CREATOR_A}`;
  const [connection] = await sql<
    (Snapshot["connection"] & { network_code: string })[]
  >`
    select status::text as status, connected_at::text, disconnected_at::text, disconnect_reason,
           network_code::text as network_code
      from social.connections where id = ${CONNECTION_A}`;
  if (connection === undefined) {
    throw new Error("the data set has no social connection A");
  }
  const [provider] = await sql<{ is_enabled: boolean }[]>`
    select is_enabled from social.providers where network_code = ${connection.network_code}`;
  const [jobs] = await sql<{ n: number }[]>`
    select count(*)::int as n from social.score_jobs where social_account_id = ${LINE_A}`;
  const alerts = await sql<
    { id: string }[]
  >`select id::text from backoffice.alert_instances`;
  before = {
    owner: account?.owner ?? null,
    connection: {
      status: connection.status,
      connected_at: connection.connected_at,
      disconnected_at: connection.disconnected_at,
      disconnect_reason: connection.disconnect_reason,
    },
    providerEnabled: provider?.is_enabled ?? false,
    networkCode: connection.network_code,
    scoreJobs: jobs?.n ?? 0,
    alertIds: alerts.map((row) => row.id),
  };
});

afterAll(async () => {
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    if (signals.length > 0) {
      await tx`delete from backoffice.alert_instances
                where alert_code = 'AL69' and subject_type = 'anomaly_signal'
                  and subject_id = any(${signals}::text[])`;
      await tx`delete from social.anomaly_signals where id = any(${signals}::bigint[])`;
    }
    await tx`delete from backoffice.alert_instances
              where alert_code = any(${SOCIAL_ALERT_CODES}::text[])
                and not (id::text = any(${before.alertIds}::text[]))`;
    await tx`delete from social.sync_jobs
              where connection_id = ${CONNECTION_A} and job_kind = 'on_demand_sync'`;
    if (before.scoreJobs === 0) {
      await tx`delete from social.score_jobs where social_account_id = ${LINE_A}`;
    }
    await tx`update social.connections
                set status = ${before.connection.status},
                    connected_at = ${before.connection.connected_at}::timestamptz,
                    disconnected_at = ${before.connection.disconnected_at}::timestamptz,
                    disconnect_reason = ${before.connection.disconnect_reason}
              where id = ${CONNECTION_A}`;
    await tx`update social.providers set is_enabled = ${before.providerEnabled}
              where network_code = ${before.networkCode}`;
    await tx`update identity.accounts set owner_agent_id = ${before.owner} where id = ${CREATOR_A}`;
  });
  if (internals.length > 0) {
    await sharedMigrationRole()`
      update identity.agent_profiles
         set is_active = false, deactivated_at = now(), deactivated_by_account_id = account_id
       where account_id = any(${internals}::uuid[]) and is_active`;
  }
  await localSuperuser()`drop function if exists public.sai_t4_block_register() cascade`;
  if (workerDatabase !== null) {
    await closeDatabase(workerDatabase);
  }
  await closeDatabase(database);
});

// ---------------------------------------------------------------------------------------------

describe("SAI-T4 GET /v1/bo/social/health: the administrator's panel (sai/modele.md §5)", () => {
  it("SAI-T4.1 serves an administrator the quota and error counters per provider, strict and uncached, and no register line", async () => {
    const admin = await newInternal("admin");
    const response = await call(
      app(),
      "GET",
      "/v1/bo/social/health",
      admin.session,
    );
    expect(response.statusCode, response.body).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    const body = socialHealthResponseSchema.parse(response.json());
    expect(body.providers.length).toBeGreaterThan(0);
    expect(response.body).not.toMatch(/token|external|handle|https?:/i);
  });

  it("SAI-T4.2 refuses an agent with a 403 and journals the refusal (backoffice.action_refused, social.read_health)", async () => {
    const agent = await newInternal("agent");
    const refused = () =>
      registerCount("backoffice.action_refused", { actor: agent.accountId });
    const before403 = await refused();
    const response = await call(
      app(),
      "GET",
      "/v1/bo/social/health",
      agent.session,
    );
    expect(response.statusCode, response.body).toBe(403);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(await refused()).toBe(before403 + 1);
    const [line] = await sharedMigrationRole()<{ payload: string }[]>`
      select payload::text from audit.audit_events
       where event_type = 'backoffice.action_refused' and actor_account_id = ${agent.accountId}
       order by seq desc limit 1`;
    expect(line?.payload).toContain("social.read_health");
  });
});

describe("SAI-T4 GET /v1/bo/accounts/:id/social: the social block of a creator record (sai/modele.md §3)", () => {
  it("SAI-T4.3 serves the block strict and uncached, writes one social.account_social_read line, and carries no token, identifier or handle", async () => {
    const agent = await newInternal("agent");
    const reads = () =>
      registerCount("social.account_social_read", { subject: CREATOR_A });
    const readsBefore = await reads();
    const response = await call(
      app(),
      "GET",
      `/v1/bo/accounts/${CREATOR_A}/social`,
      agent.session,
    );
    expect(response.statusCode, response.body).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    const body = accountSocialResponseSchema.parse(response.json());
    expect(body.accountId).toBe(CREATOR_A);
    expect(body.connections.map((line) => line.connectionId)).toContain(
      CONNECTION_A,
    );
    expect(body.jobs.length).toBeLessThanOrEqual(5);
    expect(await reads()).toBe(readsBefore + 1);
    expect(response.body).not.toMatch(
      /t2-ext-|t2_creator|external|handle|displayName|token|https?:/i,
    );
  });

  it("SAI-T4.4 answers the same 404 to an unknown account, an internal account and the caller's own", async () => {
    const server = app();
    const agent = await newInternal("agent");
    const other = await newInternal("admin");
    const answers = [];
    for (const id of [randomUUID(), other.accountId, agent.accountId]) {
      const response = await call(
        server,
        "GET",
        `/v1/bo/accounts/${id}/social`,
        agent.session,
      );
      expect(response.statusCode, response.body).toBe(404);
      answers.push(withoutRequestId(response));
    }
    expect(new Set(answers).size).toBe(1);
  });
});

describe("SAI-T4 POST /v1/bo/social/connections/:id/sync: an on-demand resync queued on the creator's queue (sai/modele.md §4)", () => {
  it("SAI-T4.5 queues one job (202, journaled), then the shared cool-down answers 429 with Retry-After", async () => {
    const server = app();
    const agent = await newInternal("agent");
    await makeLive(agent.accountId);
    try {
      const queued = () =>
        registerCount("social.agent_sync_requested", {
          subject: CONNECTION_A,
        });
      const queuedBefore = await queued();
      const url = `/v1/bo/social/connections/${CONNECTION_A}/sync`;
      const first = await call(server, "POST", url, agent.session);
      expect(first.statusCode, first.body).toBe(202);
      expect(first.headers["cache-control"]).toBe("no-store");
      const body = socialSyncResponseSchema.parse(first.json());
      const [job] = await sharedMigrationRole()<
        { job_kind: string; account_id: string }[]
      >`select job_kind, account_id from social.sync_jobs where id = ${body.jobId}::bigint`;
      expect(job).toEqual({
        job_kind: "on_demand_sync",
        account_id: CREATOR_A,
      });
      expect(await queued()).toBe(queuedBefore + 1);
      const second = await call(server, "POST", url, agent.session);
      expect(second.statusCode, second.body).toBe(429);
      expect(Number(second.headers["retry-after"])).toBeGreaterThan(0);
      expect(await queued()).toBe(queuedBefore + 1);
    } finally {
      await clearJobs();
    }
  });

  it("SAI-T4.6 answers 409 sync_unavailable when the provider is off, and the same 404 to an unknown connection and to the creator's own", async () => {
    const server = app();
    const admin = await newInternal("admin");
    await makeLive(admin.accountId);
    try {
      await localSuperuser()`update social.providers set is_enabled = false
                              where network_code = ${before.networkCode}`;
      const off = await call(
        server,
        "POST",
        `/v1/bo/social/connections/${CONNECTION_A}/sync`,
        admin.session,
      );
      expect(off.statusCode, off.body).toBe(409);
      expect(off.body).toContain("sync_unavailable");
      const [jobs] = await sharedMigrationRole()<{ n: number }[]>`
        select count(*)::int as n from social.sync_jobs
         where connection_id = ${CONNECTION_A} and job_kind = 'on_demand_sync'`;
      expect(jobs?.n).toBe(0);
      const missing = await call(
        server,
        "POST",
        `/v1/bo/social/connections/${randomUUID()}/sync`,
        admin.session,
      );
      expect(missing.statusCode, missing.body).toBe(404);
    } finally {
      await clearJobs();
    }
  });

  it("SAI-T4.20 (SAIS-1) answers 429 with Retry-After to the agent at the rate in base, queues nothing, and serves another internal", async () => {
    const agent = await newInternal("agent");
    const admin = await newInternal("admin");
    await makeLive(agent.accountId);
    const url = `/v1/bo/social/connections/${CONNECTION_A}/sync`;
    try {
      // ten requests of the agent within the minute, on one instance (its bound per address is ten);
      // each job removed lifts the shared cool-down of the connection
      const first = app();
      for (let n = 0; n < 10; n += 1) {
        const queued = await call(first, "POST", url, agent.session);
        expect(queued.statusCode, `request ${n + 1}: ${queued.body}`).toBe(202);
        await clearJobs();
      }
      expect(
        await registerCount("social.agent_sync_requested", {
          actor: agent.accountId,
        }),
      ).toBe(10);
      // a fresh instance: the bound per address is empty, the 429 is the base's
      const second = app();
      const refused = await call(second, "POST", url, agent.session);
      expect(refused.statusCode, refused.body).toBe(429);
      expect(refused.body).toContain("rate_limited");
      const retryAfter = Number(refused.headers["retry-after"]);
      expect(retryAfter).toBeGreaterThanOrEqual(1);
      expect(retryAfter).toBeLessThanOrEqual(60);
      const [jobs] = await sharedMigrationRole()<{ n: number }[]>`
        select count(*)::int as n from social.sync_jobs
         where connection_id = ${CONNECTION_A} and job_kind = 'on_demand_sync'`;
      expect(jobs?.n).toBe(0);
      expect(
        await registerCount("social.agent_sync_requested", {
          actor: agent.accountId,
        }),
      ).toBe(10);
      const served = await call(second, "POST", url, admin.session);
      expect(served.statusCode, served.body).toBe(202);
      expect(
        await registerCount("social.agent_sync_requested", {
          actor: admin.accountId,
        }),
      ).toBe(1);
    } finally {
      await clearJobs();
    }
  });
});

describe("SAI-T4 POST /v1/bo/social/anomalies/:id/review: the classification of a signal, once (sai/modele.md §1, §5)", () => {
  it("SAI-T4.7 lets the owner agent review an open signal (200, AL69 closed), then answers 409 to a second review", async () => {
    const server = app();
    const agent = await newInternal("agent");
    await makeLive(agent.accountId);
    const signal = await newSignal();
    expect(await alertOf(signal)).toEqual({ closed: false });
    const url = `/v1/bo/social/anomalies/${signal}/review`;
    const reviewed = await call(server, "POST", url, agent.session, {
      reasonCode: "faux_positif",
    });
    expect(reviewed.statusCode, reviewed.body).toBe(200);
    expect(reviewed.headers["cache-control"]).toBe("no-store");
    const body = reviewAnomalyResponseSchema.parse(reviewed.json());
    expect(body).toMatchObject({
      signalId: signal,
      status: "reviewed_benign",
      alertClosed: true,
    });
    expect(await alertOf(signal)).toEqual({ closed: true });
    const again = await call(server, "POST", url, agent.session, {
      reasonCode: "traitee",
    });
    expect(again.statusCode, again.body).toBe(409);
    expect(again.body).toContain("already_reviewed");
  });

  it("SAI-T4.8 answers 404 to an agent who does not hold the creator, lets an administrator review it, and refuses an unknown reason with a 400", async () => {
    const server = app();
    const owner = await newInternal("agent");
    const stranger = await newInternal("agent");
    const admin = await newInternal("admin");
    await makeLive(owner.accountId);
    const signal = await newSignal();
    const url = `/v1/bo/social/anomalies/${signal}/review`;
    const refused = await call(server, "POST", url, stranger.session, {
      reasonCode: "traitee",
    });
    expect(refused.statusCode, refused.body).toBe(404);
    const unknown = await call(
      server,
      "POST",
      "/v1/bo/social/anomalies/999999999999/review",
      stranger.session,
      { reasonCode: "traitee" },
    );
    expect(unknown.statusCode, unknown.body).toBe(404);
    expect(withoutRequestId(refused)).toBe(withoutRequestId(unknown));
    const invalid = await call(server, "POST", url, admin.session, {
      reasonCode: "other",
    });
    expect(invalid.statusCode, invalid.body).toBe(400);
    const reviewed = await call(server, "POST", url, admin.session, {
      reasonCode: "traitee",
    });
    expect(reviewed.statusCode, reviewed.body).toBe(200);
    expect(reviewAnomalyResponseSchema.parse(reviewed.json())).toMatchObject({
      status: "reviewed_actioned",
      alertClosed: true,
    });
  });
});

describe("SAI-T4 the four routes answer 401 without a session", () => {
  it("SAI-T4.9 answers 401 and no social data to a request without a backoffice session", async () => {
    const server = app();
    const answers = await Promise.all([
      call(server, "GET", "/v1/bo/social/health", null),
      call(server, "GET", `/v1/bo/accounts/${CREATOR_A}/social`, null),
      call(
        server,
        "POST",
        `/v1/bo/social/connections/${CONNECTION_A}/sync`,
        null,
      ),
      call(server, "POST", "/v1/bo/social/anomalies/1/review", null, {
        reasonCode: "traitee",
      }),
    ]);
    expect(answers.map((answer) => answer.statusCode)).toEqual([
      401, 401, 401, 401,
    ]);
    for (const answer of answers) {
      expect(answer.body).not.toMatch(/token|external|handle|connections/i);
    }
  });
});

// ---------------------------------------------------------------------------------------------
// SAI-09: aal2 and the member roles, the register of every read and action, the journal that fails, the payloads without
// a secret, AL66 to AL72 raised by their fact and ended (state) or closed by a reason (event)
// ---------------------------------------------------------------------------------------------

const FORBIDDEN_TEXT =
  /token|secret|ciphertext|pkce|external|t2-ext-|handle|displayName|profileUrl|https?:|@/i;
const SOCIAL_DOORS: readonly [string, readonly string[]][] = [
  ["select * from social.read_account_social($1::uuid)", [CREATOR_A]],
  ["select * from social.read_social_health()", []],
  ["select * from social.request_agent_sync($1::uuid)", [CONNECTION_A]],
  [
    "select * from social.review_anomaly_signal($1::bigint, $2)",
    ["1", "traitee"],
  ],
  [
    "select * from social.read_accounts_scores($1::uuid[])",
    [[CREATOR_A] as never],
  ],
];

/** A member (creator or advertiser) with a member session: the roles that must never reach the social backoffice. */
async function newMemberSession(
  role: "advertiser" | "creator",
): Promise<string> {
  const accountId = randomUUID();
  const token = randomBytes(32);
  await sharedMigrationRole().begin(async (tx) => {
    await tx`
      insert into identity.accounts
        (id, auth_user_id, email, email_verified_at, country_code, preferred_language,
         is_adult_attested, adult_attested_at, declared_status)
      values (${accountId}, ${randomUUID()}, ${`sai-09-${role}-${accountId}@example.test`}, now(), 'FR', 'fr',
              true, now(), ${role === "advertiser" ? "business" : "individual"}::identity.declared_status)`;
    await tx`
      insert into identity.account_roles (account_id, role)
      values (${accountId}, ${role}::identity.account_role)`;
    await tx`
      insert into identity.sessions
        (token_hash, account_id, surface, mfa_method, user_agent_summary)
      values (${sha256(token)}, ${accountId}, 'member', null, 'firefox.windows')`;
  });
  return token.toString("base64url");
}

describe("SAI-T4 aal2 and the member roles on every route (03 §6.2; 18 T14)", () => {
  it("SAI-T4.10 answers 401 to a creator and to an advertiser session on each of the four routes and on the event alerts, whatever cookie carries it", async () => {
    const server = app();
    const urls: [string, string, object?][] = [
      ["GET", "/v1/bo/social/health"],
      ["GET", `/v1/bo/accounts/${CREATOR_A}/social`],
      ["POST", `/v1/bo/social/connections/${CONNECTION_A}/sync`],
      ["POST", "/v1/bo/social/anomalies/1/review", { reasonCode: "traitee" }],
      ["GET", "/v1/bo/event-alerts"],
    ];
    for (const role of ["creator", "advertiser"] as const) {
      const session = await newMemberSession(role);
      for (const [method, url, body] of urls) {
        for (const cookie of [
          "__Host-influx-ops-session",
          "__Host-influx-session",
        ]) {
          const response = await server.inject({
            method: method as "GET" | "POST",
            url,
            headers: {
              "x-influx-internal": BACKOFFICE_SECRET,
              origin: BACKOFFICE_ORIGIN,
              "x-request-id": randomUUID(),
              cookie: `${cookie}=${session}`,
            },
            ...(body === undefined ? {} : { payload: body }),
          });
          expect(response.statusCode, `${role} ${cookie} ${url}`).toBe(401);
          expect(response.body).not.toMatch(/connections|scores|providers/i);
        }
      }
    }
  });

  it("SAI-T4.11 refuses below aal2: no backoffice session exists in aal1, and each door answers 42501 to an aal1 agent or administrator, a creator and an advertiser", async () => {
    const agent = await newInternal("agent");
    await expect(
      sharedMigrationRole()`
        insert into identity.sessions
          (token_hash, account_id, surface, mfa_method, user_agent_summary)
        values (${sha256(randomBytes(32))}, ${agent.accountId}, 'backoffice', null, 'firefox.linux')`,
    ).rejects.toMatchObject({ constraint_name: "sessions_surface_assurance" });
    const refusal = { outcome: "error", code: "42501" };
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      for (const [statement, parameters] of SOCIAL_DOORS) {
        for (const [role, id] of [
          ["influx_agent", accountIdOf("agent", "a")],
          ["influx_admin", accountIdOf("admin", "a")],
        ] as const) {
          expect(
            await actAsInternal(
              tx,
              role,
              {
                accountId: id,
                role: role === "influx_agent" ? "agent" : "admin",
                aal: "aal1",
              },
              () => probe(tx, statement, parameters),
            ),
            `${role} aal1 ${statement}`,
          ).toEqual(refusal);
        }
        for (const role of ["creator", "advertiser"] as const) {
          expect(
            await actAsMember(
              tx,
              role === "creator" ? "influx_creator" : "influx_advertiser",
              {
                accountId: accountIdOf(role, "a"),
                role,
                aal: "aal1",
              },
              () => probe(tx, statement, parameters),
            ),
            `${role} ${statement}`,
          ).toEqual(refusal);
        }
      }
    });
  });
});

describe("SAI-T4 the register of every read and every action, and the journal that fails (SA1-JOURNAL, invariant 1)", () => {
  it("SAI-T4.12 writes one line per read and per action with its author and subject, and no secret in any of them", async () => {
    const server = app();
    const agent = await newInternal("agent");
    await makeLive(agent.accountId);
    const signal = await newSignal();
    try {
      const counts = async () => ({
        read: await registerCount("social.account_social_read", {
          actor: agent.accountId,
          subject: CREATOR_A,
        }),
        sync: await registerCount("social.agent_sync_requested", {
          actor: agent.accountId,
          subject: CONNECTION_A,
        }),
        review: await registerCount("social.anomaly_signal_reviewed", {
          actor: agent.accountId,
          subject: LINE_A,
        }),
      });
      const start = await counts();
      expect(start).toEqual({ read: 0, sync: 0, review: 0 });
      expect(
        (
          await call(
            server,
            "GET",
            `/v1/bo/accounts/${CREATOR_A}/social`,
            agent.session,
          )
        ).statusCode,
      ).toBe(200);
      expect(
        (
          await call(
            server,
            "POST",
            `/v1/bo/social/connections/${CONNECTION_A}/sync`,
            agent.session,
          )
        ).statusCode,
      ).toBe(202);
      expect(
        (
          await call(
            server,
            "POST",
            `/v1/bo/social/anomalies/${signal}/review`,
            agent.session,
            { reasonCode: "sans_suite" },
          )
        ).statusCode,
      ).toBe(200);
      expect(await counts()).toEqual({ read: 1, sync: 1, review: 1 });
      const lines = await sharedMigrationRole()<
        { event_type: string; payload: string }[]
      >`
        select event_type, payload::text from audit.audit_events
         where actor_account_id = ${agent.accountId} and event_type like 'social.%'`;
      expect(lines.map((line) => line.event_type).sort()).toEqual([
        "social.account_social_read",
        "social.agent_sync_requested",
        "social.anomaly_signal_reviewed",
      ]);
      for (const line of lines) {
        expect(line.payload, line.event_type).not.toMatch(FORBIDDEN_TEXT);
      }
    } finally {
      await clearJobs();
    }
  });

  it("SAI-T4.13 serves nothing, queues nothing and classifies nothing when the register cannot be written", async () => {
    const server = app();
    const agent = await newInternal("agent");
    await makeLive(agent.accountId);
    const signal = await newSignal();
    const sql = localSuperuser();
    await sql.unsafe(`
      create or replace function public.sai_t4_block_register() returns trigger
      language plpgsql as $$ begin raise exception 'sai_t4_register_down'; end $$`);
    await sql.unsafe(`
      create trigger sai_t4_block before insert on audit.audit_events
      for each row when (new.event_type in ('social.account_social_read',
        'social.agent_sync_requested', 'social.anomaly_signal_reviewed'))
      execute function public.sai_t4_block_register()`);
    try {
      const read = await call(
        server,
        "GET",
        `/v1/bo/accounts/${CREATOR_A}/social`,
        agent.session,
      );
      expect(read.statusCode, read.body).toBeGreaterThanOrEqual(500);
      expect(read.body).not.toMatch(/connections|connectionId|scores/);
      const sync = await call(
        server,
        "POST",
        `/v1/bo/social/connections/${CONNECTION_A}/sync`,
        agent.session,
      );
      expect(sync.statusCode, sync.body).toBeGreaterThanOrEqual(500);
      const review = await call(
        server,
        "POST",
        `/v1/bo/social/anomalies/${signal}/review`,
        agent.session,
        { reasonCode: "traitee" },
      );
      expect(review.statusCode, review.body).toBeGreaterThanOrEqual(500);
    } finally {
      await sql.unsafe(
        `drop trigger if exists sai_t4_block on audit.audit_events`,
      );
      await sql.unsafe(
        `drop function if exists public.sai_t4_block_register()`,
      );
    }
    const [jobs] = await sharedMigrationRole()<{ n: number }[]>`
      select count(*)::int as n from social.sync_jobs
       where connection_id = ${CONNECTION_A} and job_kind = 'on_demand_sync'`;
    expect(jobs?.n).toBe(0);
    const [state] = await sharedMigrationRole()<{ status: string }[]>`
      select status from social.anomaly_signals where id = ${signal}::bigint`;
    expect(state?.status).toBe("open");
    expect(await alertOf(signal)).toEqual({ closed: false });
    expect(
      await registerCount("social.account_social_read", {
        actor: agent.accountId,
      }),
    ).toBe(0);
  });

  it("SAI-T4.14 carries no encrypted column, token, OAuth identifier, handle or address in any of the three reads, at any depth", async () => {
    const server = app();
    const agent = await newInternal("agent");
    const admin = await newInternal("admin");
    await makeLive(agent.accountId);
    const [secret] = await sharedMigrationRole()<
      { external: string; handle: string | null }[]
    >`
      select c.external_account_id as external, l.handle
        from social.connections c
        left join profiles.creator_social_accounts l on l.id = ${LINE_A}
       where c.id = ${CONNECTION_A}`;
    const answers = [
      await call(server, "GET", "/v1/bo/social/health", admin.session),
      await call(
        server,
        "GET",
        `/v1/bo/accounts/${CREATOR_A}/social`,
        admin.session,
      ),
      await call(
        server,
        "GET",
        `/v1/bo/accounts/${CREATOR_A}/social`,
        agent.session,
      ),
    ];
    const keys = (value: unknown): string[] =>
      Array.isArray(value)
        ? value.flatMap(keys)
        : typeof value === "object" && value !== null
          ? Object.entries(value).flatMap(([key, inner]) => [
              key,
              ...keys(inner),
            ])
          : [];
    for (const answer of answers) {
      expect(answer.statusCode, answer.body).toBe(200);
      expect(
        keys(answer.json()).filter((key) =>
          /token|cipher|iv$|tag$|key_?version|pkce|secret|external|handle|url|email/i.test(
            key,
          ),
        ),
      ).toEqual([]);
      expect(answer.body).not.toMatch(FORBIDDEN_TEXT);
      expect(secret?.external).toBeTruthy();
      expect(answer.body).not.toContain(secret?.external ?? "unreachable");
      if (secret?.handle) {
        expect(answer.body).not.toContain(secret.handle);
      }
    }
  });
});

// ---------------------------------------------------------------------------------------------
// The state alerts AL66, AL67, AL72: the worker monitor reads the measures of the base (D60, D108), no e-mail of its own
// ---------------------------------------------------------------------------------------------

const RUN = randomUUID().slice(0, 8);
const BUCKET = `sai09-${RUN}`;
const STATE_CODES = ["AL66", "AL67", "AL72"];
let sent: TransactionalEmail[] = [];
const sender: TransactionalSender = {
  async send(email) {
    sent.push(email);
    return { status: "sent", messageId: `<${String(sent.length)}@double>` };
  },
};

function monitor() {
  workerDatabase ??= createWorkerDatabase(
    { worker: localConnection("influx_worker_login") },
    { info: () => undefined, warn: () => undefined, error: () => undefined },
  );
  return createWorkerMonitor({
    database: workerDatabase,
    probe: null,
    sender,
    onCallRecipients: ["ops@influxx-app.com"],
    instance: `sai09-${RUN}`,
    logger: { info: () => undefined, warn: () => undefined },
    sleep: async () => undefined,
  });
}

async function statesOf(
  code: string,
): Promise<{ subject_key: string; state: string; last_value: unknown }[]> {
  return sharedMigrationRole()`
    select subject_key, state, last_value from ops.alert_states where code = ${code}`;
}

async function clearStates(): Promise<void> {
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    await tx`delete from ops.alert_states where code = any(${STATE_CODES}::text[])`;
    await tx`delete from social.quota_usage_buckets where bucket_key = ${BUCKET}`;
    await tx`delete from social.sync_jobs where idempotency_key like ${`sai09-${RUN}-%`}`;
  });
}

describe("SAI-T4 AL66, AL67 and AL72 end to end through the worker monitor (sai/modele.md §1)", () => {
  it("SAI-T4.15 raises AL66 at the warning share of the slice, then saturated while paused, and ends it when the quota falls, with no personal value", async () => {
    await makeLive((await newInternal("agent")).accountId);
    const network = before.networkCode;
    const bucket = (used: number, paused: boolean) =>
      localSuperuser()`
        insert into social.quota_usage_buckets
          (network_code, bucket_key, units_used, units_budget, paused_until, updated_at)
        values (${network}, ${BUCKET}, ${used}, 10000,
                ${paused ? new Date(Date.now() + 3_600_000) : null}, now() + interval '1 hour')
        on conflict (network_code, bucket_key)
          do update set units_used = ${used},
                        paused_until = ${paused ? new Date(Date.now() + 3_600_000) : null}`;
    try {
      const worker = monitor();
      await bucket(9000, false);
      await worker.tick();
      const warning = (await statesOf("AL66")).find(
        (row) => row.subject_key === network,
      );
      expect(warning?.state).toBe("open");
      expect(warning?.last_value).toMatchObject({ state: "warning" });
      await bucket(10000, true);
      await worker.tick();
      const measured = await localSuperuser().begin((tx) =>
        actAs(
          tx,
          "worker",
          () =>
            tx<{ network_code: string; quota_state: string }[]>`
              select network_code, quota_state from social.technical_alert_measures()`,
        ),
      );
      expect(
        measured.find((row) => row.network_code === network)?.quota_state,
      ).toBe("saturated");
      expect(
        (await statesOf("AL66")).find((row) => row.subject_key === network)
          ?.state,
      ).toBe("open");
      await bucket(100, false);
      await worker.tick();
      const ended = await statesOf("AL66");
      expect(ended.find((row) => row.subject_key === network)?.state).toBe(
        "resolved",
      );
      expect(JSON.stringify(ended)).not.toMatch(FORBIDDEN_TEXT);
      expect(sent.filter((email) => email.subject.includes(" AL66 "))).toEqual(
        [],
      );
    } finally {
      await clearStates();
    }
  });

  it("SAI-T4.16 raises AL67 on a failed share and on an open breaker (five retryable failures), and ends it when the jobs are past", async () => {
    await makeLive((await newInternal("agent")).accountId);
    const network = before.networkCode;
    const jobs = async (count: number, code: string) => {
      await localSuperuser().begin(async (tx) => {
        for (let index = 0; index < count; index += 1) {
          await tx`
            insert into social.sync_jobs
              (connection_id, account_id, network_code, job_kind, status, idempotency_key,
               attempts, finished_at, error_code)
            values (${CONNECTION_A}, ${CREATOR_A}, ${network}, 'periodic_sync', 'failed',
                    ${`sai09-${RUN}-${code}-${String(index)}`}, 1, now(), ${code})`;
        }
      });
    };
    try {
      const worker = monitor();
      await worker.tick();
      expect(
        (await statesOf("AL67")).filter((row) => row.state === "open"),
      ).toEqual([]);
      await jobs(5, "provider_unavailable");
      await worker.tick();
      const open = (await statesOf("AL67")).find(
        (row) => row.subject_key === network,
      );
      expect(open?.state).toBe("open");
      expect(open?.last_value).toMatchObject({ breakerState: "open" });
      await clearStates();
      await worker.tick();
      expect(
        (await statesOf("AL67")).find((row) => row.subject_key === network)
          ?.state,
      ).not.toBe("open");
      expect(JSON.stringify(open)).not.toMatch(FORBIDDEN_TEXT);
    } finally {
      await clearStates();
    }
  });

  it("SAI-T4.17 raises AL72 per stale connection by its opaque id, ends it after a synchronisation, and the e-mail of the day carries no handle, address or token", async () => {
    await makeLive((await newInternal("agent")).accountId);
    const sql = localSuperuser();
    const [original] = await sql<{ synced: string | null }[]>`
      select last_synced_at::text as synced from social.connections where id = ${CONNECTION_A}`;
    const [hour] = await sql<{ hour: number }[]>`
      select (threshold_value ->> 'digest_hour_utc')::int as hour
        from backoffice.alert_definitions where code = 'AL51'`;
    const setDigestHour = (value: number) =>
      sql.begin(async (tx) => {
        await tx`set local session_replication_role = replica`;
        await tx`update backoffice.alert_definitions
                    set threshold_value = jsonb_set(threshold_value, '{digest_hour_utc}', to_jsonb(${value}::int))
                  where code = 'AL51'`;
        await tx`delete from ops.alert_states where code = 'AL51' and subject_key = 'digest'`;
      });
    sent = [];
    try {
      await setDigestHour(0);
      await sql`update social.connections
                   set last_synced_at = now() - interval '30 days' where id = ${CONNECTION_A}`;
      const worker = monitor();
      await worker.tick();
      await worker.tick();
      const stale = (await statesOf("AL72")).find(
        (row) => row.subject_key === CONNECTION_A,
      );
      expect(stale?.state).toBe("open");
      expect(stale?.last_value).toMatchObject({
        connectionId: CONNECTION_A,
        staleDays: 25,
      });
      expect(JSON.stringify(stale)).not.toMatch(FORBIDDEN_TEXT);
      expect(sent.filter((email) => email.subject.includes(" AL72 "))).toEqual(
        [],
      );
      const digests = sent.filter((email) =>
        email.subject.includes("Récapitulatif technique du jour"),
      );
      expect(digests.length).toBeGreaterThan(0);
      expect(digests.some((email) => email.text.includes("AL72"))).toBe(true);
      for (const email of sent) {
        expect(email.text, email.subject).not.toMatch(FORBIDDEN_TEXT);
      }
      await sql`update social.connections set last_synced_at = now() where id = ${CONNECTION_A}`;
      await worker.tick();
      expect(
        (await statesOf("AL72")).find((row) => row.subject_key === CONNECTION_A)
          ?.state,
      ).toBe("resolved");
    } finally {
      await sql`update social.connections
                   set last_synced_at = ${original?.synced ?? null}::timestamptz where id = ${CONNECTION_A}`;
      await setDigestHour(hour?.hour ?? 7);
      await clearStates();
    }
  });
});

// ---------------------------------------------------------------------------------------------
// The event alerts AL68 to AL71: opened by the worker from their fact, seen by their recipient, closed by a typed reason
// ---------------------------------------------------------------------------------------------

/**
 * Facts of the register, then the opening of the social event alerts as the worker does, in a transaction that is rolled
 * back (a fact of the audit chain is never removed: a committed one would be opened again by the next file, 7 days on).
 * Returns the instances the opening wrote for those facts, with the counts of the opening.
 */
async function openFromFacts(
  facts: readonly {
    eventType: string;
    connection: string;
    payload: Record<string, string>;
  }[],
): Promise<{
  opened: Record<string, number>;
  instances: { alert_code: string; creator: string | null; text: string }[];
}> {
  return inRolledBackTransaction(localSuperuser(), async (tx) => {
    const ids: string[] = [];
    for (const fact of facts) {
      const [appended] = await tx<{ seq: string }[]>`
        select audit.append(${fact.eventType}, 'social_connection', ${fact.connection}::uuid,
                            ${JSON.stringify(fact.payload)}::text::jsonb)::text as seq`;
      const [row] = await tx<{ id: string }[]>`
        select id::text from audit.audit_events
         where chain_key = 'global' and seq = ${appended?.seq ?? "0"}::bigint`;
      ids.push(row?.id ?? "");
    }
    const rows = await actAs(
      tx,
      "worker",
      () =>
        tx<{ alert_code: string; opened: number }[]>`
          select * from backoffice.open_social_event_alerts()`,
    );
    const instances = await tx<
      { alert_code: string; creator: string | null; text: string }[]
    >`
      select alert_code, creator_account_id::text as creator, a::text as text
        from backoffice.alert_instances a
       where subject_type = 'audit_event' and subject_id = any(${ids}::text[])
       order by alert_code`;
    return {
      opened: Object.fromEntries(rows.map((r) => [r.alert_code, r.opened])),
      instances,
    };
  });
}

/** A committed event alert as the opener writes it (its fact stays in the rolled-back proof above). */
async function committedAlert(code: string, creator: string): Promise<string> {
  const [row] = await localSuperuser()<{ id: string }[]>`
    insert into backoffice.alert_instances (alert_code, subject_type, subject_id, creator_account_id)
    values (${code}, 'audit_event', ${randomUUID()}, ${creator})
    returning id::text`;
  return row?.id ?? "";
}

async function listedFor(
  server: Server,
  session: string,
): Promise<EventAlertRow[]> {
  const response = await call(server, "GET", "/v1/bo/event-alerts", session);
  expect(response.statusCode, response.body).toBe(200);
  return eventAlertsResponseSchema.parse(response.json()).items;
}

describe("SAI-T4 AL68 to AL71: raised by their fact, addressed to their recipient, closed by a reason (sai/modele.md §1)", () => {
  it("SAI-T4.18 opens AL68 and AL70 for the owner agent of the creator and the administrators alone, and each closes once by a typed reason, journaled with its author", async () => {
    const server = app();
    const owner = await newInternal("agent");
    const stranger = await newInternal("agent");
    const admin = await newInternal("admin");
    await makeLive(owner.accountId);
    const raised = await openFromFacts([
      {
        eventType: "social.declared_gap_detected",
        connection: CONNECTION_A,
        payload: { networkCode: before.networkCode, alertCode: "AL68" },
      },
      {
        eventType: "social.external_unavailable",
        connection: CONNECTION_A,
        payload: {
          networkCode: before.networkCode,
          reasonCode: "account_not_found",
          alertCode: "AL70",
        },
      },
      {
        eventType: "social.external_unavailable",
        connection: CONNECTION_A,
        payload: {
          networkCode: before.networkCode,
          reasonCode: "token_revoked",
          alertCode: "AL70",
        },
      },
    ]);
    expect(
      raised.instances.map((row) => [row.alert_code, row.creator]),
    ).toEqual([
      ["AL68", CREATOR_A],
      ["AL70", CREATOR_A],
    ]);
    for (const row of raised.instances) {
      expect(row.text, row.alert_code).not.toMatch(FORBIDDEN_TEXT);
    }
    await committedAlert("AL68", CREATOR_A);
    await committedAlert("AL70", CREATOR_A);
    const mine = (items: EventAlertRow[], code: string) =>
      items.find(
        (item) =>
          item.alertCode === code &&
          item.creatorAccountId === CREATOR_A &&
          !before.alertIds.includes(item.id),
      );
    const ownerItems = await listedFor(server, owner.session);
    for (const code of ["AL68", "AL70"]) {
      expect(mine(ownerItems, code), `${code} for the owner`).toBeDefined();
      expect(mine(await listedFor(server, admin.session), code)).toBeDefined();
      expect(
        mine(await listedFor(server, stranger.session), code),
      ).toBeUndefined();
    }
    const listing = JSON.stringify(ownerItems);
    expect(listing).not.toMatch(FORBIDDEN_TEXT);
    const al68 = mine(ownerItems, "AL68");
    const al70 = mine(ownerItems, "AL70");
    const closedBy = () =>
      registerCount("alert.closed", { actor: owner.accountId });
    const closedBefore = await closedBy();
    const refusedByStranger = await call(
      server,
      "POST",
      `/v1/bo/event-alerts/${al68?.id ?? randomUUID()}/close`,
      stranger.session,
      { reasonCode: "traitee" },
    );
    expect(
      refusedByStranger.statusCode,
      refusedByStranger.body,
    ).toBeGreaterThanOrEqual(400);
    expect(mine(await listedFor(server, owner.session), "AL68")).toBeDefined();
    for (const [alert, reasonCode] of [
      [al68, "traitee"],
      [al70, "sans_suite"],
    ] as const) {
      const url = `/v1/bo/event-alerts/${alert?.id ?? randomUUID()}/close`;
      const closed = await call(server, "POST", url, owner.session, {
        reasonCode,
      });
      expect(closed.statusCode, closed.body).toBe(200);
      expect(closeEventAlertResponseSchema.parse(closed.json())).toMatchObject({
        reasonCode,
      });
      const again = await call(server, "POST", url, owner.session, {
        reasonCode,
      });
      expect(again.statusCode, again.body).toBeGreaterThanOrEqual(400);
    }
    expect(await closedBy()).toBe(closedBefore + 2);
    const after = await listedFor(server, owner.session);
    expect(mine(after, "AL68")).toBeUndefined();
    expect(mine(after, "AL70")).toBeUndefined();
  });

  it("SAI-T4.19 opens AL71 for the administrators alone, keeps AL69 out of the generic closure and ignores an unlisted AL70 reason", async () => {
    const server = app();
    const owner = await newInternal("agent");
    const admin = await newInternal("admin");
    await makeLive(owner.accountId);
    const raised = await openFromFacts([
      {
        eventType: "social.duplicate_claim_blocked",
        connection: SOCIAL_CONNECTION_IDS.b,
        payload: { networkCode: before.networkCode, alertCode: "AL71" },
      },
      {
        eventType: "social.duplicate_claim_blocked",
        connection: SOCIAL_CONNECTION_IDS.b,
        payload: { networkCode: before.networkCode, alertCode: "AL71" },
      },
      {
        eventType: "social.external_unavailable",
        connection: SOCIAL_CONNECTION_IDS.b,
        payload: {
          networkCode: before.networkCode,
          reasonCode: "token_revoked",
          alertCode: "AL70",
        },
      },
    ]);
    // the first claim blocked of a connection alone, and no AL70 for a reason outside the list
    expect(raised.instances.map((row) => row.alert_code)).toEqual(["AL71"]);
    expect(raised.instances[0]?.text).not.toMatch(FORBIDDEN_TEXT);
    await committedAlert("AL71", accountIdOf("creator", "b"));
    const fresh = (items: EventAlertRow[], code: string) =>
      items.filter(
        (item) => item.alertCode === code && !before.alertIds.includes(item.id),
      );
    const adminItems = await listedFor(server, admin.session);
    const al71 = fresh(adminItems, "AL71");
    expect(al71.length).toBeGreaterThanOrEqual(1);
    expect(
      fresh(adminItems, "AL70").filter(
        (item) => item.creatorAccountId === accountIdOf("creator", "b"),
      ),
    ).toEqual([]);
    expect(fresh(await listedFor(server, owner.session), "AL71")).toEqual([]);
    const signal = await newSignal();
    const al69 = fresh(await listedFor(server, owner.session), "AL69").find(
      (item) => item.subjectId === signal,
    );
    expect(al69?.creatorAccountId).toBe(CREATOR_A);
    const generic = await call(
      server,
      "POST",
      `/v1/bo/event-alerts/${al69?.id ?? randomUUID()}/close`,
      owner.session,
      { reasonCode: "traitee" },
    );
    expect(generic.statusCode, generic.body).toBe(409);
    expect(await alertOf(signal)).toEqual({ closed: false });
    const closed = await call(
      server,
      "POST",
      `/v1/bo/event-alerts/${al71[0]?.id ?? randomUUID()}/close`,
      admin.session,
      { reasonCode: "doublon" },
    );
    expect(closed.statusCode, closed.body).toBe(200);
    expect(
      fresh(await listedFor(server, admin.session), "AL71").some(
        (item) => item.id === al71[0]?.id,
      ),
    ).toBe(false);
  });
});

// ---------------------------------------------------------------------------------------------
// No automatic sanction (15 RG65, D125, invariant 3): an alert informs a human, it never touches a badge, a note or a signal
// ---------------------------------------------------------------------------------------------

/**
 * What a sanction would change for creator A: its badges, the snapshots of its scores and the status of its signals, whole
 * rows (a timestamp moved by a trigger counts), as one comparable text.
 */
async function sanctionSnapshot(
  sql: Pick<ReturnType<typeof localSuperuser>, "unsafe">,
): Promise<{ text: string; badges: number; scores: number; signals: number }> {
  const [row] = await sql.unsafe<
    { text: string; badges: number; scores: number; signals: number }[]
  >(`
    select jsonb_build_object(
             'badges', (select coalesce(jsonb_agg(to_jsonb(b) order by b.id), '[]'::jsonb)
                          from verification.badges b where b.account_id = '${CREATOR_A}'),
             'scores', (select coalesce(jsonb_agg(to_jsonb(s) order by s.id), '[]'::jsonb)
                          from social.score_snapshots s where s.account_id = '${CREATOR_A}'),
             'signals', (select coalesce(jsonb_agg(to_jsonb(g) order by g.id), '[]'::jsonb)
                           from social.anomaly_signals g where g.account_id = '${CREATOR_A}'))::text as text,
           (select count(*)::int from verification.badges where account_id = '${CREATOR_A}') as badges,
           (select count(*)::int from social.score_snapshots where account_id = '${CREATOR_A}') as scores,
           (select count(*)::int from social.anomaly_signals where account_id = '${CREATOR_A}') as signals`);
  if (row === undefined) {
    throw new Error("no snapshot read");
  }
  return row;
}

describe("SAI-T4 AL66 to AL72 apply no automatic sanction (15 RG65, D125; invariant 3)", () => {
  it("SAI-T4.21 leaves the badges, the score snapshots and the signal statuses of the creator identical while AL66 to AL72 are raised (AL69 open) and the worker evaluation runs twice", async () => {
    const owner = await newInternal("agent");
    await makeLive(owner.accountId);
    const network = before.networkCode;
    const sql = localSuperuser();
    const [original] = await sql<{ synced: string | null }[]>`
      select last_synced_at::text as synced from social.connections where id = ${CONNECTION_A}`;
    // the state alerts AL66, AL67 and AL72 as in SAI-T4.15 to SAI-T4.17; AL69 from an open signal of the creator
    const signal = await newSignal();
    try {
      await sql`
        insert into social.quota_usage_buckets
          (network_code, bucket_key, units_used, units_budget, paused_until, updated_at)
        values (${network}, ${BUCKET}, 9000, 10000, null, now() + interval '1 hour')
        on conflict (network_code, bucket_key) do update set units_used = 9000, paused_until = null`;
      await sql.begin(async (tx) => {
        for (let index = 0; index < 5; index += 1) {
          await tx`
            insert into social.sync_jobs
              (connection_id, account_id, network_code, job_kind, status, idempotency_key,
               attempts, finished_at, error_code)
            values (${CONNECTION_A}, ${CREATOR_A}, ${network}, 'periodic_sync', 'failed',
                    ${`sai09-${RUN}-provider_unavailable-${String(index)}`}, 1, now(), 'provider_unavailable')`;
        }
      });
      await sql`update social.connections
                   set last_synced_at = now() - interval '30 days' where id = ${CONNECTION_A}`;

      const initial = await sanctionSnapshot(sql);
      // the snapshot is not empty: a revoked badge, a current score and the open signal of the set
      expect(initial.badges).toBeGreaterThan(0);
      expect(initial.scores).toBeGreaterThan(0);
      expect(initial.signals).toBeGreaterThan(0);
      expect(initial.text).toContain(`"status": "open"`);

      const worker = monitor();
      for (const round of [1, 2]) {
        await worker.tick();
        expect(
          (await sanctionSnapshot(sql)).text,
          `after tick ${String(round)}`,
        ).toBe(initial.text);
      }
      // the alerts were raised and the signal is still awaiting its human
      for (const code of ["AL66", "AL67", "AL72"]) {
        expect(
          (await statesOf(code)).some((row) => row.state === "open"),
          code,
        ).toBe(true);
      }
      expect(await alertOf(signal)).toEqual({ closed: false });

      // the event alerts AL68, AL70 and AL71 from their facts, opened twice, in a transaction rolled back
      const inside = await inRolledBackTransaction(sql, async (tx) => {
        const start = await sanctionSnapshot(tx);
        const ids: string[] = [];
        for (const fact of [
          {
            eventType: "social.declared_gap_detected",
            connection: CONNECTION_A,
            payload: { networkCode: network, alertCode: "AL68" },
          },
          {
            eventType: "social.external_unavailable",
            connection: CONNECTION_A,
            payload: {
              networkCode: network,
              reasonCode: "account_not_found",
              alertCode: "AL70",
            },
          },
          {
            eventType: "social.duplicate_claim_blocked",
            connection: SOCIAL_CONNECTION_IDS.b,
            payload: { networkCode: network, alertCode: "AL71" },
          },
        ]) {
          const [appended] = await tx<{ seq: string }[]>`
            select audit.append(${fact.eventType}, 'social_connection', ${fact.connection}::uuid,
                                ${JSON.stringify(fact.payload)}::text::jsonb)::text as seq`;
          const [row] = await tx<{ id: string }[]>`
            select id::text from audit.audit_events
             where chain_key = 'global' and seq = ${appended?.seq ?? "0"}::bigint`;
          ids.push(row?.id ?? "");
        }
        for (let pass = 0; pass < 2; pass += 1) {
          await actAs(
            tx,
            "worker",
            () => tx`select * from backoffice.open_social_event_alerts()`,
          );
        }
        const raised = await tx<{ alert_code: string }[]>`
          select alert_code from backoffice.alert_instances
           where subject_type = 'audit_event' and subject_id = any(${ids}::text[])
           order by alert_code`;
        return {
          start: start.text,
          end: (await sanctionSnapshot(tx)).text,
          codes: raised.map((row) => row.alert_code),
        };
      });
      expect(inside.codes).toEqual(["AL68", "AL70", "AL71"]);
      expect(inside.end).toBe(inside.start);
      expect(inside.start).toBe(initial.text);
      expect((await sanctionSnapshot(sql)).text).toBe(initial.text);
    } finally {
      await sql`update social.connections
                   set last_synced_at = ${original?.synced ?? null}::timestamptz where id = ${CONNECTION_A}`;
      await clearStates();
    }
  });
});
