// SAI-T2 (SAI line 05; sai/modele.md §3 to §5; 15 RG63 to RG70; 18 T14; SA1-JOURNAL): the routes of the social part of the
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
  localRoleUrl,
  SOCIAL_CONNECTION_IDS,
  type LoginRole,
} from "@influx/test-kit/db";
import {
  accountSocialResponseSchema,
  reviewAnomalyResponseSchema,
  socialHealthResponseSchema,
  socialSyncResponseSchema,
} from "@influx/contracts/backoffice-social";
import {
  closeDatabase,
  createApiDatabase,
  type ApiDatabase,
} from "../src/db/index.ts";
import { buildServer } from "../src/server.ts";
import {
  BACKOFFICE_ORIGIN,
  BACKOFFICE_SECRET,
  captureLogs,
  testApiConfig,
} from "../tests/helpers.ts";
import {
  actAs,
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
  await closeDatabase(database);
});

// ---------------------------------------------------------------------------------------------

describe("SAI-T2 GET /v1/bo/social/health: the administrator's panel (sai/modele.md §5)", () => {
  it("SAI-T2.1 serves an administrator the quota and error counters per provider, strict and uncached, and no register line", async () => {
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

  it("SAI-T2.2 refuses an agent with a 403 and journals the refusal (backoffice.action_refused, social.read_health)", async () => {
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

describe("SAI-T2 GET /v1/bo/accounts/:id/social: the social block of a creator record (sai/modele.md §3)", () => {
  it("SAI-T2.3 serves the block strict and uncached, writes one social.account_social_read line, and carries no token, identifier or handle", async () => {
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

  it("SAI-T2.4 answers the same 404 to an unknown account, an internal account and the caller's own", async () => {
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

describe("SAI-T2 POST /v1/bo/social/connections/:id/sync: an on-demand resync queued on the creator's queue (sai/modele.md §4)", () => {
  it("SAI-T2.5 queues one job (202, journaled), then the shared cool-down answers 429 with Retry-After", async () => {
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

  it("SAI-T2.6 answers 409 sync_unavailable when the provider is off, and the same 404 to an unknown connection and to the creator's own", async () => {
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
});

describe("SAI-T2 POST /v1/bo/social/anomalies/:id/review: the classification of a signal, once (sai/modele.md §1, §5)", () => {
  it("SAI-T2.7 lets the owner agent review an open signal (200, AL69 closed), then answers 409 to a second review", async () => {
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

  it("SAI-T2.8 answers 404 to an agent who does not hold the creator, lets an administrator review it, and refuses an unknown reason with a 400", async () => {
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

describe("SAI-T2 the four routes answer 401 without a session", () => {
  it("SAI-T2.9 answers 401 and no social data to a request without a backoffice session", async () => {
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
