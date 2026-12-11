// T14 (J8, commit 5) — the read API of the backoffice v0 on member accounts, on the local stack
// through the pools of apps/api (docs/mvp/05 RG97 to RG100, RG105, RG107; 15 RG34, RG40, RG49,
// RG50, CA30; 18 T14.1 to T14.4; 21 §J8 commit 5; migration 0133):
//   GET /v1/bo/accounts, POST /v1/bo/accounts/search (J8S-7: the term in the body, never in a
//   URL), GET /v1/bo/accounts/counters, GET /v1/bo/accounts/:id.
// T14 on each route: a member session and the web surface never reach them; an internal account,
// the caller's own and an unknown id answer the same 404, with the same body. RG107: no provider
// message, no contact id at a provider, no address in the list.
// The fixtures (agent, admin, members, sessions, queue lines, contact states) are COMMITTED by the
// migration role (random identifiers, disposable local stack, like TM1); the queue lines are
// removed and the internal profiles deactivated after the file. The list is read from the instant
// this file started (`from`): accounts of earlier runs never enter the expectations.
import { localRoleUrl, type LoginRole } from "@influx/test-kit/db";
import { valuesFoundIn } from "@influx/test-kit/logs";
import type { LightMyRequestResponse } from "fastify";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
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
  WEB_ORIGIN,
  WEB_SECRET,
} from "../tests/helpers.ts";
import { migrationRole } from "./support.ts";

const ROUTES = [
  "/v1/bo/accounts",
  "/v1/bo/accounts/counters",
  "/v1/bo/accounts/00000000-0000-4000-8000-000000000000",
] as const;

let database: ApiDatabase;
/** The instant (database clock) before any fixture of this file. */
let startedAt: string;
const internals: string[] = [];
const members: string[] = [];
const watchedValues: string[] = [];
/** The creators whose visuals this file wrote (L2G-17): removed at the end, they would sit in queue 3. */
const profiled: string[] = [];
const logStreams: (() => string)[] = [];

function localConnection(role: LoginRole) {
  return { url: localRoleUrl(role), role, tls: false };
}

function sha256(bytes: Buffer): Buffer {
  return createHash("sha256").update(bytes).digest();
}

type Internal = { accountId: string; email: string; session: string };

/** An active agent or admin with a TOTP factor, and a backoffice session proven by TOTP now. */
async function newInternal(role: "agent" | "admin"): Promise<Internal> {
  const accountId = randomUUID();
  const email = `t14-bo-${role}-${accountId}@example.test`;
  const token = randomBytes(32);
  await migrationRole().begin(async (tx) => {
    await tx`
      insert into identity.accounts
        (id, auth_user_id, email, email_verified_at, country_code, preferred_language,
         display_name, is_adult_attested, adult_attested_at, declared_status)
      values (${accountId}, ${randomUUID()}, ${email}, now(), 'FR', 'fr', 'Camille', true, now(),
              'business')`;
    await tx`
      insert into identity.account_roles (account_id, role)
      values (${accountId}, ${role}::identity.account_role)`;
    await tx`
      insert into identity.agent_profiles
        (account_id, first_name, activated_at, mfa_enrolled_at, mfa_factor_id)
      values (${accountId}, 'Camille', now(), now(), ${randomUUID()})`;
    await tx`
      insert into identity.sessions
        (token_hash, account_id, surface, mfa_method, user_agent_summary)
      values (${sha256(token)}, ${accountId}, 'backoffice', 'totp', 'firefox.linux')`;
  });
  internals.push(accountId);
  watchedValues.push(email);
  return { accountId, email, session: token.toString("base64url") };
}

type Member = { accountId: string; email: string; session: string };

/** A committed member account: role, profile, sign-up consent (then a withdrawal if asked). */
async function newMember(
  role: "advertiser" | "creator",
  options: {
    country?: string;
    owner?: string;
    withdrawn?: boolean;
    utmSource?: string;
  } = {},
): Promise<Member> {
  const accountId = randomUUID();
  const email = `t14-member-${role}-${accountId}@example.test`;
  const token = randomBytes(32);
  await migrationRole().begin(async (tx) => {
    await tx`
      insert into identity.accounts
        (id, auth_user_id, email, email_verified_at, country_code, preferred_language,
         is_adult_attested, adult_attested_at, declared_status, owner_agent_id,
         signup_utm_source)
      values (${accountId}, ${randomUUID()}, ${email}, now(), ${options.country ?? "FR"}, 'fr',
              true, now(),
              ${role === "advertiser" ? "business" : "individual"}::identity.declared_status,
              ${options.owner ?? null}, ${options.utmSource ?? null})`;
    await tx`
      insert into identity.account_roles (account_id, role)
      values (${accountId}, ${role}::identity.account_role)`;
    if (role === "advertiser") {
      await tx`
        insert into profiles.advertiser_profiles (account_id, legal_name)
        values (${accountId}, ${`Maison ${accountId.slice(0, 8)}`})`;
    }
    await tx`
      insert into identity.consent_events (account_id, purpose, granted, source, occurred_at)
      values (${accountId}, 'marketing_email', true, 'signup_form', now() - interval '1 hour')`;
    if (options.withdrawn === true) {
      await tx`
        insert into identity.consent_events (account_id, purpose, granted, source, occurred_at)
        values (${accountId}, 'marketing_email', false, 'account_settings', now())`;
    }
    if (options.owner !== undefined) {
      await tx`
        insert into backoffice.ownership_assignments
          (account_id, agent_account_id, reason_code, assigned_at)
        values (${accountId}, ${options.owner}, 'signup_invitation', now())`;
    }
    await tx`
      insert into identity.sessions
        (token_hash, account_id, surface, mfa_method, user_agent_summary)
      values (${sha256(token)}, ${accountId}, 'member', null, 'firefox.windows')`;
  });
  members.push(accountId);
  watchedValues.push(email);
  return { accountId, email, session: token.toString("base64url") };
}

type LineSpec = {
  destination: "brevo_contact" | "apollo_contact";
  status: "pending" | "succeeded" | "skipped" | "failed";
  attempts?: number;
  skipReason?: string;
  errorCode?: string;
  errorMessage?: string;
  /** Seconds between the line and its completion (a success in time, or late). */
  completedAfterSeconds?: number;
};

/** One lead.created queue line of the account, in a state (constraints of 0101, 0111). */
async function queueLine(accountId: string, line: LineSpec): Promise<void> {
  const event = randomUUID();
  const closed = line.status !== "pending";
  await migrationRole()`
    insert into leads.outbox_events
      (event_id, event_type, destination, subject_key, payload, idempotency_key, status, attempts,
       available_at, skip_reason, last_error_code, last_error_message, completed_at)
    values (${event}, 'lead.created', ${line.destination}::leads.outbox_destination,
            ${`account:${accountId}`}, jsonb_build_object('event_id', ${event}::uuid),
            ${`lead.created:${event}`}, ${line.status}::leads.outbox_status, ${line.attempts ?? 0},
            now() + interval '10 minutes',
            ${line.status === "skipped" ? (line.skipReason ?? "no_consent") : null},
            ${line.errorCode ?? null}, ${line.errorMessage ?? null},
            case when ${closed}
                 then now() + make_interval(secs => ${line.completedAfterSeconds ?? 5}) end)`;
}

/** The state of a contact at one destination, as the worker writes it (0111). */
async function contactState(
  accountId: string,
  destination: "brevo_contact" | "apollo_contact",
  lastStatus: "succeeded" | "skipped" | "failed",
  lastCode: string | null,
): Promise<void> {
  await migrationRole()`
    insert into leads.contact_sync_states
      (account_id, destination, external_contact_id, last_attempt_at, last_success_at,
       last_status, last_error_code)
    values (${accountId}, ${destination}::leads.outbox_destination, ${`ext-${accountId}`}, now(),
            case when ${lastStatus === "succeeded"} then now() end,
            ${lastStatus}::leads.outbox_status, ${lastCode})`;
}

function app() {
  const logs = captureLogs();
  logStreams.push(() => logs.text());
  return buildServer(testApiConfig(), {
    logDestination: logs.destination,
    database,
  });
}

type Server = ReturnType<typeof app>;

function get(
  server: Server,
  url: string,
  session: string | null,
  options: { surface?: "backoffice" | "web"; cookie?: string } = {},
): Promise<LightMyRequestResponse> {
  const cookieName = options.cookie ?? "__Host-influx-ops-session";
  return server.inject({
    method: "GET",
    url,
    headers: {
      "x-influx-internal":
        options.surface === "web" ? WEB_SECRET : BACKOFFICE_SECRET,
      "x-request-id": randomUUID(),
      ...(session === null ? {} : { cookie: `${cookieName}=${session}` }),
    },
  });
}

/** POST /v1/bo/accounts/search (J8S-7): the term in the body, from `startedAt` by default. */
function search(
  server: Server,
  body: Record<string, string | number>,
  session: string | null,
  options: { surface?: "backoffice" | "web"; cookie?: string } = {},
): Promise<LightMyRequestResponse> {
  const cookieName = options.cookie ?? "__Host-influx-ops-session";
  return server.inject({
    method: "POST",
    url: "/v1/bo/accounts/search",
    headers: {
      "x-influx-internal":
        options.surface === "web" ? WEB_SECRET : BACKOFFICE_SECRET,
      origin: options.surface === "web" ? WEB_ORIGIN : BACKOFFICE_ORIGIN,
      "x-request-id": randomUUID(),
      ...(session === null ? {} : { cookie: `${cookieName}=${session}` }),
    },
    payload: { from: startedAt, ...body },
  });
}

/** The body of an error envelope, without its request id (18 T14.4: the same body). */
function errorBody(response: LightMyRequestResponse) {
  const { error } = response.json<{
    error: { code: string; message: string; requestId: string };
  }>();
  return {
    status: response.statusCode,
    code: error.code,
    message: error.message,
  };
}

type Row = {
  id: string;
  role: string;
  countryCode: string;
  consent: { granted: boolean; source: string } | null;
  sync: Record<
    "brevo" | "apollo",
    {
      state: string;
      nature: string;
      cause: string;
      retryAt: string | null;
    }
  >;
  owner: { accountId: string; displayName: string | null } | null;
  source: { utmSource: string | null; viaInvitation: boolean };
  publicName: string | null;
};
type ListBody = { items: Row[]; nextCursor: string | null; search: string };

function listUrl(params: Record<string, string | number>): string {
  const query = new URLSearchParams({
    from: startedAt,
    ...Object.fromEntries(
      Object.entries(params).map(([key, value]) => [key, String(value)]),
    ),
  });
  return `/v1/bo/accounts?${query.toString()}`;
}

async function registerLines(
  eventType: string,
  subjectId: string,
): Promise<{ actor: string | null; payload: Record<string, unknown> }[]> {
  return migrationRole()<
    { actor: string | null; payload: Record<string, unknown> }[]
  >`
    select actor_account_id::text as actor, payload
      from audit.audit_events
     where event_type = ${eventType} and subject_type = 'account' and subject_id = ${subjectId}
     order by seq`;
}

let agent: Internal;
let admin: Internal;
/** Advertiser, BE, owned by the agent: Brevo skipped no_consent, Apollo failed unauthorized. */
let alpha: Member;
/** Creator, FR, consent withdrawn: Brevo retry scheduled, Apollo never attempted. */
let beta: Member;

beforeAll(async () => {
  database = createApiDatabase(
    {
      app: localConnection("influx_app"),
      auth: localConnection("influx_auth_login"),
      ops: localConnection("influx_ops_login"),
    },
    { info: () => undefined, warn: () => undefined, error: () => undefined },
  );
  const [clock] = await migrationRole()<{ now: string }[]>`
    select to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as now`;
  startedAt = clock?.now ?? "";
  agent = await newInternal("agent");
  admin = await newInternal("admin");
  alpha = await newMember("advertiser", {
    country: "BE",
    owner: agent.accountId,
    utmSource: "newsletter",
  });
  await queueLine(alpha.accountId, {
    destination: "brevo_contact",
    status: "skipped",
    skipReason: "no_consent",
  });
  await contactState(alpha.accountId, "brevo_contact", "skipped", "no_consent");
  await queueLine(alpha.accountId, {
    destination: "apollo_contact",
    status: "failed",
    attempts: 10,
    errorCode: "apollo.unauthorized",
    errorMessage: "Apollo answered 401 for key t14-secret-detail",
  });
  await contactState(
    alpha.accountId,
    "apollo_contact",
    "failed",
    "apollo.unauthorized",
  );
  watchedValues.push("t14-secret-detail");
  beta = await newMember("creator", { withdrawn: true });
  await queueLine(beta.accountId, {
    destination: "brevo_contact",
    status: "pending",
    attempts: 2,
    errorCode: "brevo.unavailable",
  });
});

afterAll(async () => {
  await closeDatabase(database);
  if (profiled.length > 0) {
    // the visuals only: they would sit in queue 3 of the other files. The profile and its lines stay, as the
    // fixtures of the verification files stay (an audience badge writes an append-only history)
    await migrationRole().begin(async (tx) => {
      await tx`delete from profiles.portfolio_items where account_id = any(${profiled}::uuid[]) and replaces_item_id is not null`;
      await tx`delete from profiles.portfolio_items where account_id = any(${profiled}::uuid[])`;
    });
  }
  if (members.length > 0) {
    await migrationRole()`
      delete from leads.outbox_events
       where subject_key = any (${members.map((id) => `account:${id}`)}::text[])`;
  }
  if (internals.length > 0) {
    await migrationRole()`
      update identity.agent_profiles
         set is_active = false, deactivated_at = now(), deactivated_by_account_id = account_id
       where account_id = any(${internals}::uuid[]) and is_active`;
  }
});

describe("T14 on every route of /v1/bo/accounts (18 T14.1; 03 §6.2)", () => {
  it("a member session is no session on the backoffice surface (401), on each route", async () => {
    const server = app();
    for (const route of ROUTES) {
      const response = await get(server, route, alpha.session);
      expect(errorBody(response), route).toEqual({
        status: 401,
        code: "unauthenticated",
        message: expect.any(String) as string,
      });
    }
    expect(
      errorBody(await search(server, { q: "t14-member" }, alpha.session)),
    ).toEqual({
      status: 401,
      code: "unauthenticated",
      message: expect.any(String) as string,
    });
  });

  it("the web surface never reaches a backoffice route (404), even with a member cookie", async () => {
    const server = app();
    for (const route of ROUTES) {
      const response = await get(server, route, alpha.session, {
        surface: "web",
        cookie: "__Host-influx-session",
      });
      expect(response.statusCode, route).toBe(404);
    }
    expect(
      (
        await search(server, { q: "t14-member" }, alpha.session, {
          surface: "web",
          cookie: "__Host-influx-session",
        })
      ).statusCode,
    ).toBe(404);
  });

  it("no session: 401 on each route", async () => {
    const server = app();
    for (const route of ROUTES) {
      expect((await get(server, route, null)).statusCode, route).toBe(401);
    }
    expect((await search(server, { q: "t14-member" }, null)).statusCode).toBe(
      401,
    );
  });

  it("an unknown id, an internal account and the caller's own answer the same 404 (T14.3, T14.4), and journal nothing", async () => {
    const server = app();
    const bodies = [];
    for (const id of [randomUUID(), admin.accountId, agent.accountId]) {
      const response = await get(
        server,
        `/v1/bo/accounts/${id}`,
        agent.session,
      );
      bodies.push(errorBody(response));
      expect(await registerLines("history.account_read", id)).toEqual([]);
    }
    expect(bodies[0]).toEqual({
      status: 404,
      code: "not_found",
      message: expect.any(String) as string,
    });
    expect(bodies[1]).toEqual(bodies[0]);
    expect(bodies[2]).toEqual(bodies[0]);
  });

  it("a malformed id is refused before any read (400)", async () => {
    const response = await get(
      app(),
      "/v1/bo/accounts/not-a-uuid",
      agent.session,
    );
    expect(errorBody(response)).toMatchObject({
      status: 400,
      code: "validation_failed",
    });
  });
});

describe("GET /v1/bo/accounts (05 RG97, RG99, RG100; 15 RG34)", () => {
  it("lists the member accounts newest first, never an internal one, with no address and its public name only", async () => {
    const response = await get(app(), listUrl({}), agent.session);
    expect(response.statusCode).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    const body = response.json<ListBody>();
    const ids = body.items.map((row) => row.id);
    expect(ids).toEqual([beta.accountId, alpha.accountId]);
    expect(ids).not.toContain(agent.accountId);
    expect(ids).not.toContain(admin.accountId);
    expect(body.search).toBe("none");
    expect(body.nextCursor).toBeNull();
    // RG97 lists no address: the list is not the directory (03 C(17))
    expect(response.body).not.toContain("@");
    // RUD-01 (03 C(44), F0 4-ii, amended by RUD-00): the trading name of the brand is its public
    // name, served once on its own line and nowhere else; the creator has no public profile here
    expect(body.items.map((row) => row.publicName)).toEqual([
      null,
      `Maison ${alpha.accountId.slice(0, 8)}`,
    ]);
    expect(response.body.split("Maison")).toHaveLength(2);
  });

  it("gives each destination its state and its cause in clear, a normal case apart from a failure (RG99, RG100)", async () => {
    const body = (
      await get(app(), listUrl({}), agent.session)
    ).json<ListBody>();
    const [betaRow, alphaRow] = body.items;
    expect(alphaRow?.sync).toEqual({
      brevo: {
        state: "skipped",
        nature: "normal_case",
        cause: "no_consent",
        setting: null,
        retryAt: null,
        lastAttemptAt: expect.any(String) as string,
      },
      apollo: {
        state: "failed",
        nature: "incident",
        cause: "access_key_refused",
        setting: null,
        retryAt: null,
        lastAttemptAt: expect.any(String) as string,
      },
    });
    expect(betaRow?.sync.brevo).toMatchObject({
      state: "pending",
      nature: "in_progress",
      cause: "retry_scheduled",
    });
    expect(betaRow?.sync.brevo.retryAt).not.toBeNull();
    expect(betaRow?.sync.apollo).toMatchObject({
      state: "not_attempted",
      cause: "not_attempted",
    });
    expect(alphaRow).toMatchObject({
      role: "advertiser",
      countryCode: "BE",
      consent: { granted: true, source: "signup_form" },
      owner: { accountId: agent.accountId, displayName: "Camille" },
      source: { utmSource: "newsletter", viaInvitation: false },
    });
    expect(betaRow?.consent).toMatchObject({
      granted: false,
      source: "account_settings",
    });
  });

  it("filters by role, country, consent and synchronisation state, per destination or either", async () => {
    const server = app();
    const ids = async (params: Record<string, string>) =>
      (await get(server, listUrl(params), agent.session))
        .json<ListBody>()
        .items.map((row) => row.id);
    expect(await ids({ role: "creator" })).toEqual([beta.accountId]);
    expect(await ids({ country: "BE" })).toEqual([alpha.accountId]);
    expect(await ids({ consent: "withdrawn" })).toEqual([beta.accountId]);
    expect(await ids({ declaredStatus: "business" })).toEqual([
      alpha.accountId,
    ]);
    expect(
      await ids({ syncDestination: "apollo", syncState: "failed" }),
    ).toEqual([alpha.accountId]);
    expect(
      await ids({ syncDestination: "brevo", syncState: "failed" }),
    ).toEqual([]);
    expect(await ids({ syncState: "pending" })).toEqual([beta.accountId]);
    expect(await ids({ to: startedAt })).toEqual([]);
  });

  it("pages by an opaque cursor, without overlap; the server caps the page (15 RG34)", async () => {
    const server = app();
    const first = (
      await get(server, listUrl({ limit: 1 }), agent.session)
    ).json<ListBody>();
    expect(first.items.map((row) => row.id)).toEqual([beta.accountId]);
    expect(first.nextCursor).not.toBeNull();
    const second = (
      await get(
        server,
        listUrl({ limit: 1, cursor: first.nextCursor ?? "" }),
        agent.session,
      )
    ).json<ListBody>();
    expect(second.items.map((row) => row.id)).toEqual([alpha.accountId]);
    expect(second.nextCursor).toBeNull();
    const refused: Record<string, string | number>[] = [
      { limit: 51 },
      { limit: 0 },
      { cursor: "bm90LWEtY3Vyc29y" },
      { unknown: "x" },
      // J8S-7: a term never travels in a URL; refused, never ignored
      { email: alpha.email },
      { q: "t14-member" },
      { syncDestination: "brevo" },
      { from: startedAt, to: "2020-01-01T00:00:00.000Z" },
    ];
    for (const params of refused) {
      const response = await get(server, listUrl(params), agent.session);
      expect(errorBody(response).code, JSON.stringify(params)).toBe(
        "validation_failed",
      );
    }
  });
});

describe("POST /v1/bo/accounts/search (05 RG98, 15 RG50, CA30; J8S-7)", () => {
  it("the exact address search is free and journals nothing; an internal address finds nothing", async () => {
    const server = app();
    const foundResponse = await search(
      server,
      { email: alpha.email.toUpperCase() },
      agent.session,
    );
    expect(foundResponse.statusCode, foundResponse.body).toBe(200);
    expect(foundResponse.headers["cache-control"]).toBe("no-store");
    const found = foundResponse.json<ListBody>();
    expect(found.items.map((row) => row.id)).toEqual([alpha.accountId]);
    expect(found.search).toBe("exact");
    const internal = (
      await search(server, { email: admin.email }, agent.session)
    ).json<ListBody>();
    const unknown = (
      await search(
        server,
        { email: `t14-nobody-${randomUUID()}@example.test` },
        agent.session,
      )
    ).json<ListBody>();
    expect(internal).toEqual(unknown);
    expect(internal.items).toEqual([]);
    expect(
      await registerLines("accounts.searched_partial", agent.accountId),
    ).toEqual([]);
  });

  it("filters a search like the list: role, period (J8T-7 at the API)", async () => {
    const server = app();
    const ids = async (body: Record<string, string>) =>
      (await search(server, body, agent.session))
        .json<ListBody>()
        .items.map((row) => row.id);
    expect(await ids({ email: beta.email, role: "creator" })).toEqual([
      beta.accountId,
    ]);
    expect(await ids({ email: beta.email, role: "advertiser" })).toEqual([]);
    expect(await ids({ email: beta.email, to: startedAt })).toEqual([]);
  });

  it("a partial search is journaled on the searcher, by the length of its term, never the term", async () => {
    const searcher = await newInternal("agent");
    // a fragment of the address itself: '@' and '.' reach the API in the body (EC-J8-58)
    const fragment = `${alpha.accountId.slice(-6)}@example.`;
    const response = await search(app(), { q: fragment }, searcher.session);
    expect(response.statusCode, response.body).toBe(200);
    const body = response.json<ListBody>();
    expect(body.search).toBe("partial");
    expect(body.items.map((row) => row.id)).toEqual([alpha.accountId]);
    const lines = await registerLines(
      "accounts.searched_partial",
      searcher.accountId,
    );
    expect(lines).toEqual([
      {
        actor: searcher.accountId,
        payload: { outcome: "performed", term_length: fragment.length },
      },
    ]);
    expect(JSON.stringify(lines)).not.toContain(fragment);
  });

  it("without a term, it is the list (no journal line); never both terms; the filters stay checked", async () => {
    const server = app();
    const searcher = await newInternal("agent");
    const listed = (
      await search(server, { role: "creator" }, searcher.session)
    ).json<ListBody>();
    expect(listed.items.map((row) => row.id)).toEqual([beta.accountId]);
    expect(listed.search).toBe("none");
    expect(
      await registerLines("accounts.searched_partial", searcher.accountId),
    ).toEqual([]);
    const refused: Record<string, string>[] = [
      { email: alpha.email, q: "t14-member" },
      { q: "t1" },
      { email: "not-an-address" },
      { q: "t14-member", syncDestination: "brevo" },
      { q: "t14-member", unknown: "x" },
    ];
    for (const body of refused) {
      expect(
        errorBody(await search(server, body, agent.session)).code,
        JSON.stringify(body),
      ).toBe("validation_failed");
    }
  });

  it("beyond 20 partial searches in 15 minutes: 429 with Retry-After, the refusal journaled too", async () => {
    const searcher = await newInternal("agent");
    const server = app();
    for (let index = 0; index < 20; index += 1) {
      const response = await search(
        server,
        { q: "t14-member", limit: 1 },
        searcher.session,
      );
      expect(response.statusCode, `search ${index + 1}`).toBe(200);
    }
    const refused = await search(
      server,
      { q: "t14-member", limit: 1 },
      searcher.session,
    );
    expect(errorBody(refused)).toMatchObject({
      status: 429,
      code: "rate_limited",
    });
    expect(refused.headers["retry-after"]).toBe("900");
    // the exact search stays free (RG98)
    expect(
      (await search(server, { email: alpha.email }, searcher.session))
        .statusCode,
    ).toBe(200);
    const outcomes = (
      await registerLines("accounts.searched_partial", searcher.accountId)
    ).map((line) => line.payload.outcome);
    expect(outcomes.filter((outcome) => outcome === "performed")).toHaveLength(
      20,
    );
    expect(outcomes.at(-1)).toBe("refused");
  });

  it("J8S-7: neither a searched address nor a fragment reaches a log line", async () => {
    const logs = captureLogs();
    const server = buildServer(testApiConfig(), {
      logDestination: logs.destination,
      database,
    });
    const fragment = `zz${randomUUID().slice(0, 12)}`;
    await search(server, { email: beta.email }, agent.session);
    await search(server, { q: fragment }, agent.session);
    expect(valuesFoundIn(logs.text(), [beta.email, fragment])).toEqual([]);
  });
});

describe("GET /v1/bo/accounts/:id (15 RG40, RG41, RG49; 05 RG99, RG107; EC-31)", () => {
  type Detail = {
    account: Row & {
      email: string;
      emailStatus: string;
      companyName: string | null;
    };
    ownership: { agentAccountId: string; reasonCode: string }[];
    history: {
      events: { eventType: string; actorType: string }[];
      nextBefore: number | null;
    };
  };

  it("opens the record: address, company, causes in clear, salespersons, history; the opening is journaled", async () => {
    const response = await get(
      app(),
      `/v1/bo/accounts/${alpha.accountId.toUpperCase()}`,
      agent.session,
    );
    expect(response.statusCode).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    const body = response.json<Detail>();
    expect(body.account).toMatchObject({
      id: alpha.accountId,
      email: alpha.email,
      emailStatus: "unknown",
      companyName: `Maison ${alpha.accountId.slice(0, 8)}`,
      sync: {
        brevo: { cause: "no_consent", nature: "normal_case" },
        apollo: { cause: "access_key_refused", nature: "incident" },
      },
    });
    expect(body.ownership).toEqual([
      {
        agentAccountId: agent.accountId,
        agentDisplayName: "Camille",
        assignedAt: expect.any(String) as string,
        unassignedAt: null,
        reasonCode: "signup_invitation",
      },
    ]);
    expect(body.history.nextBefore).toBeNull();
    // RG107: neither the provider's message nor the contact id at the provider
    expect(response.body).not.toContain("t14-secret-detail");
    expect(response.body).not.toContain(`ext-${alpha.accountId}`);
    expect(
      await registerLines("history.account_read", alpha.accountId),
    ).toEqual([
      {
        actor: agent.accountId,
        payload: { limit: 51, before_seq: null },
      },
    ]);
  });

  it("shows the earlier openings in the history, and an admin reads the same record", async () => {
    const response = await get(
      app(),
      `/v1/bo/accounts/${alpha.accountId}`,
      admin.session,
    );
    expect(response.statusCode).toBe(200);
    const body = response.json<Detail>();
    expect(body.account.email).toBe(alpha.email);
    expect(body.history.events[0]).toMatchObject({
      eventType: "history.account_read",
      actorType: "agent",
    });
    const second = await get(
      app(),
      `/v1/bo/accounts/${alpha.accountId}?historyBefore=1`,
      admin.session,
    );
    expect(second.json<Detail>().history.events).toEqual([]);
  });
});

describe("GET /v1/bo/accounts/:id, the brand blocks (15 RG41 blocks 2 and 3, RG123; L2BS-7; L2C-18)", () => {
  type Brand = {
    contact: Record<
      "firstName" | "role" | "email" | "phone" | "url",
      string | null
    >;
    profile: {
      status: string;
      completenessPercent: number | null;
      primarySector: string | null;
      changedFields: string[];
      decisions: {
        outcome: string;
        decidedAt: string;
        decidedBy: { accountId: string; displayName: string | null } | null;
        late: boolean;
        reasonCode: string | null;
      }[];
      hasMoreDecisions: boolean;
    };
    /** RUD-07 (E06-Q05): the public view a creator reads, null while not published. */
    publicView: { presentation: string | null } | null;
  };
  type BrandDetail = { brand: Brand | null };

  /** A published brand: a contact person, two closed decisions (one late), a revision waiting. */
  async function brandWithHistory(): Promise<{
    member: Member;
    entryIds: string[];
  }> {
    const member = await newMember("advertiser");
    const refused = randomUUID();
    const published = randomUUID();
    const open = randomUUID();
    await migrationRole().begin(async (tx) => {
      await tx`
        update profiles.advertiser_profiles
           set status = 'published', submitted_at = now() - interval '3 days',
               first_published_at = now() - interval '1 day', completeness_percent = 82,
               contact_role = 'marketing', primary_sector_code = 'sports_leisure',
               company_size_band = '11_50', presentation = 'Outdoor gear for the weekend.'
         where account_id = ${member.accountId}`;
      await tx`
        insert into profiles.advertiser_contact_details
          (account_id, contact_first_name, contact_email, contact_phone, contact_url)
        values (${member.accountId}, 'Camille', ${`contact-${member.accountId}@brand.example.test`},
                '+33612345678', 'https://brand.example.test/contact')`;
      // the trigger of the table writes created_at and the deadlines at the insert (EC-L2C-05-3):
      // an entry is opened, then closed in ONE statement that moves its instants back
      // the first submission was refused, in time; the next one was published after its deadline
      await tx`insert into profiles.advertiser_review_entries (id, account_id, kind)
               values (${refused}, ${member.accountId}, 'submission')`;
      await tx`
        update profiles.advertiser_review_entries
           set created_at = now() - interval '4 days', sla_due_at = now() - interval '3 days',
               escalate_at = now() - interval '2 days', state = 'rejected',
               decided_by_account_id = ${agent.accountId},
               decided_at = now() - interval '3 days 2 hours', rejection_reason_code = 'other',
               member_message = 't14-secret-message-to-brand',
               internal_comment = 't14-secret-internal-comment',
               closed_at = now() - interval '3 days 2 hours'
         where id = ${refused}`;
      await tx`insert into profiles.advertiser_review_entries (id, account_id, kind)
               values (${published}, ${member.accountId}, 'submission')`;
      await tx`
        update profiles.advertiser_review_entries
           set created_at = now() - interval '2 days', sla_due_at = now() - interval '36 hours',
               escalate_at = now() - interval '12 hours', state = 'published',
               decided_by_account_id = ${admin.accountId}, decided_at = now() - interval '1 day',
               closed_at = now() - interval '1 day'
         where id = ${published}`;
      await tx`insert into profiles.advertiser_review_entries (id, account_id, kind)
               values (${open}, ${member.accountId}, 'revision')`;
      await tx`
        insert into profiles.profile_field_revisions
          (account_id, field_code, proposed_value, advertiser_review_entry_id)
        values (${member.accountId}, 'advertiser.presentation',
                ${"A longer presentation of the brand."}::jsonb, ${open})`;
    });
    return { member, entryIds: [refused, published, open] };
  }

  it("a brand record carries the contact person and the profile: state, completeness, fields waiting, decisions most recent first, the same for an agent and an admin", async () => {
    const { member } = await brandWithHistory();
    const url = `/v1/bo/accounts/${member.accountId}`;
    const asAgent = await get(app(), url, agent.session);
    const asAdmin = await get(app(), url, admin.session);
    expect(asAgent.statusCode).toBe(200);
    const brand = asAgent.json<BrandDetail>().brand;
    expect(brand).toEqual({
      contact: {
        firstName: "Camille",
        role: "marketing",
        email: `contact-${member.accountId}@brand.example.test`,
        phone: "+33612345678",
        url: "https://brand.example.test/contact",
      },
      profile: {
        status: "published",
        completenessPercent: 82,
        // RUD-02 (R06b §5): the code of the main sector of the live profile
        primarySector: "sports_leisure",
        changedFields: ["advertiser.presentation"],
        decisions: [
          {
            outcome: "published",
            decidedAt: expect.any(String) as string,
            decidedBy: { accountId: admin.accountId, displayName: "Camille" },
            late: true,
            reasonCode: null,
          },
          {
            outcome: "rejected",
            decidedAt: expect.any(String) as string,
            decidedBy: { accountId: agent.accountId, displayName: "Camille" },
            late: false,
            reasonCode: "other",
          },
        ],
        hasMoreDecisions: false,
      },
      // RUD-07 (E06-Q05): what a creator reads of the PUBLISHED profile, read only, never the contact
      publicView: expect.objectContaining({
        primarySector: "sports_leisure",
        contactRole: "marketing",
      }) as unknown,
    });
    expect(asAdmin.json<BrandDetail>().brand).toEqual(brand);
    // the validated values alone: the revision waiting is not what a creator reads (06 RG9)
    expect(brand?.publicView?.presentation).not.toBe(
      "A longer presentation of the brand.",
    );
    expect(JSON.stringify(brand?.publicView)).not.toMatch(
      /Camille|brand.example.test|33612345678/,
    );
    // RG123: neither the message the brand received nor the internal comment is on the record
    expect(asAgent.body).not.toContain("t14-secret-message-to-brand");
    expect(asAgent.body).not.toContain("t14-secret-internal-comment");
  });

  it("a creator record has no brand block, and a brand with no contact person and no decision says so by empty values", async () => {
    const creator = await get(
      app(),
      `/v1/bo/accounts/${beta.accountId}`,
      agent.session,
    );
    expect(creator.json<BrandDetail>().brand).toBeNull();
    const bare = await get(
      app(),
      `/v1/bo/accounts/${alpha.accountId}`,
      agent.session,
    );
    expect(bare.json<BrandDetail>().brand).toEqual({
      contact: {
        firstName: null,
        role: null,
        email: null,
        phone: null,
        url: null,
      },
      profile: {
        status: "draft",
        completenessPercent: null,
        primarySector: null,
        changedFields: [],
        decisions: [],
        hasMoreDecisions: false,
      },
      // RUD-07 (E06-Q05): a profile not published has no public view
      publicView: null,
    });
  });

  it("L2BS-7: reading the contact person journals nothing of its own: the one line of the opening, named, covers the record", async () => {
    const { member, entryIds } = await brandWithHistory();
    const linesOf = () =>
      migrationRole()<{ event_type: string; actor: string | null }[]>`
        select event_type, actor_account_id::text as actor
          from audit.audit_events
         where subject_id = ${member.accountId}
            or subject_id = any(${entryIds}::uuid[])
         order by seq`;
    const before = await linesOf();
    const response = await get(
      app(),
      `/v1/bo/accounts/${member.accountId}`,
      agent.session,
    );
    expect(response.json<BrandDetail>().brand?.contact.email).toContain(
      "@brand.example.test",
    );
    const after = await linesOf();
    expect(after.slice(before.length)).toEqual([
      { event_type: "history.account_read", actor: agent.accountId },
    ]);
  });
});

describe("GET /v1/bo/accounts/:id, the creator blocks (17b §3.6 blocks 2 to 4; 07 RG71, RG4, RG88; L2G-17)", () => {
  type CreatorBlocks = {
    networks: {
      id: string;
      networkCode: string;
      isPrimary: boolean;
      awaitingValidation: boolean;
      followers: number | null;
      postsLast30Days: number | null;
      avgComments: number | null;
      engagementRateBp: number | null;
      measuredAt: string | null;
      source: string;
      handle: string | null;
      pseudonym: string | null;
      audienceShares: {
        dimension: string;
        code: string;
        sharePercent: number | null;
      }[];
    }[];
    portfolio: {
      deposited: number;
      pending: number;
      visuals: { id: string; order: number; width: number; height: number }[];
    };
    identity: {
      legalFirstName: string | null;
      legalLastName: string | null;
      alias: string | null;
    };
    topics: { primary: string | null; secondary: string[] };
    profile: {
      status: string;
      completenessPercent: number | null;
      changedFields: string[];
      decisions: unknown[];
      hasMoreDecisions: boolean;
    };
    /** RUD-07 (E06-Q05, S-6): layer A of a published storefront, null otherwise. */
    anonymousView: {
      alias: string;
      firstPublishedMonth: string | null;
      visuals: { caption: string | null }[];
    } | null;
  };
  type CreatorDetail = { creator: CreatorBlocks | null };

  const SECRETS = [
    "t14-secret-handle",
    "t14-secret-pseudonym",
    "t14-secret-caption",
    "t14-secret-comment",
  ];

  const sha = (seed: string) => createHash("sha256").update(seed).digest("hex");

  /**
   * A published creator: a main line listed, whose declared figures an audience badge supersedes with the
   * ones an agent observed, a line added since that no decision listed (declared figures only), and four visuals (two approved, a pending replacement of one of them, a
   * pending first deposit): three count as deposited, two wait for queue 3.
   */
  async function publishedCreator(): Promise<Member> {
    const member = await newMember("creator");
    profiled.push(member.accountId);
    await migrationRole().begin(async (tx) => {
      await tx`
        insert into profiles.creator_public_profiles
          (account_id, alias, residence_country_code, status, published_at)
        values (${member.accountId}, profiles.new_creator_alias(), 'FR', 'published',
                -- RUH-09c (S2 SA-1): the 31st at 23:30 UTC-2, the 1st of the next month in UTC
                '2026-05-31 23:30:00-02')`;
      const [main] = await tx<{ id: string }[]>`
        insert into profiles.creator_social_accounts
          (account_id, network_code, is_primary, handle, pseudonym, profile_url, followers_count,
           posts_last_30_days, avg_comments_per_post, engagement_rate_bp, figures_measured_at)
        values (${member.accountId}, 'instagram', true, 't14-secret-handle', 't14-secret-pseudonym',
                'https://www.instagram.com/t14-secret-handle', 48000, 9, 31, 150,
                '2026-06-01T09:00:00Z')
        returning id::text`;
      await tx`
        update profiles.creator_public_networks set listed_at = now()
         where social_account_id = ${main?.id ?? null}`;
      // the audience badge of the line: the exact figures an agent read on the dashboard (08 RG19, RG20)
      const [request] = await tx<{ id: string }[]>`
        insert into verification.verification_requests
          (account_id, social_account_id, network_code, level, status)
        values (${member.accountId}, ${main?.id ?? null}, 'instagram', 'audience_verified', 'pending')
        returning id::text`;
      await tx`
        update verification.verification_requests
           set status = 'approved', decided_by_account_id = ${agent.accountId},
               decided_at = now(), closed_at = now()
         where id = ${request?.id ?? null}`;
      await tx`
        insert into verification.badges
          (account_id, social_account_id, network_code, request_id, level, granted_by_account_id,
           granted_at, expires_at, evidence_source, observed_followers, observed_posts_last_30_days,
           observed_avg_comments, observed_engagement_bp, observed_period_start, observed_period_end,
           declared_posts_at_decision, declared_comments_at_decision, observed_handle_at_decision)
        values (${member.accountId}, ${main?.id ?? null}, 'instagram', ${request?.id ?? null},
                'audience_verified', ${agent.accountId}, '2026-08-21T09:00:00Z',
                '2026-11-19T09:00:00Z', 'native_dashboard', 84210, 14, 137, 420,
                '2026-07-22', '2026-08-20', 9, 31, 't14-secret-handle')`;
      await tx`
        insert into profiles.creator_social_accounts
          (account_id, network_code, is_primary, handle, followers_count, posts_last_30_days,
           engagement_rate_bp, figures_measured_at)
        values (${member.accountId}, 'tiktok', false, 't14-secret-handle-2', 3200, 0, 275,
                '2026-07-01T09:00:00Z')`;
      const stored: string[] = [];
      for (let at = 0; at < 2; at += 1) {
        const [visual] = await tx<{ id: string }[]>`
          insert into profiles.portfolio_items
            (account_id, state, received_bytes, byte_size, width, height, checksum, exif_stripped,
             stored_at)
          values (${member.accountId}, 'pending', 1000, 900, 1080, 1350, ${sha(randomUUID())}, true,
                  now())
          returning id::text`;
        stored.push(visual?.id ?? "");
      }
      await tx`
        update profiles.portfolio_items
           set state = 'approved', decided_by_account_id = ${agent.accountId}, decided_at = now(),
               caption = 't14-secret-caption', internal_comment = 't14-secret-comment'
         where id = any(${stored}::uuid[])`;
      // a replacement is a new row that names the visual it replaces (the column is written once)
      await tx`
        insert into profiles.portfolio_items
          (account_id, state, replaces_item_id, received_bytes, byte_size, width, height, checksum,
           exif_stripped, stored_at)
        values (${member.accountId}, 'pending', ${stored[0] ?? null}, 1000, 900, 1080, 1350,
                ${sha(randomUUID())}, true, now())`;
      await tx`
        insert into profiles.portfolio_items
          (account_id, state, received_bytes, byte_size, width, height, checksum, exif_stripped,
           stored_at)
        values (${member.accountId}, 'pending', 1000, 900, 1080, 1350, ${sha(randomUUID())}, true,
                now())`;
    });
    return member;
  }

  it("a creator record carries the exact figures of each line (the badge's observed ones, else the declared) with their date and source, and the portfolio as counts, the same for an agent and an admin", async () => {
    const member = await publishedCreator();
    const url = `/v1/bo/accounts/${member.accountId}`;
    const asAgent = await get(app(), url, agent.session);
    const asAdmin = await get(app(), url, admin.session);
    expect(asAgent.statusCode).toBe(200);
    const creator = asAgent.json<CreatorDetail>().creator;
    expect(creator).toEqual({
      networks: [
        {
          id: expect.any(String) as string,
          networkCode: "instagram",
          isPrimary: true,
          awaitingValidation: false,
          followers: 84210,
          postsLast30Days: 14,
          avgComments: 137,
          engagementRateBp: 420,
          measuredAt: "2026-08-21T09:00:00.000Z",
          source: "agent_observed",
          // RUD-03 (E06-Q04, F0 4-i, S-8): the handle and the pseudonym of the line, under RG40
          handle: "t14-secret-handle",
          pseudonym: "t14-secret-pseudonym",
          audienceShares: [],
        },
        {
          id: expect.any(String) as string,
          networkCode: "tiktok",
          isPrimary: false,
          awaitingValidation: true,
          followers: 3200,
          postsLast30Days: 0,
          avgComments: null,
          engagementRateBp: 275,
          measuredAt: "2026-07-01T09:00:00.000Z",
          source: "declared",
          handle: "t14-secret-handle-2",
          pseudonym: null,
          audienceShares: [],
        },
      ],
      // 07 RG88: the pending replacement shares the place of its approved original
      portfolio: {
        deposited: 3,
        pending: 2,
        // RU-42: the approved visuals by place and sides, never a caption nor a key
        visuals: expect.any(Array) as unknown[],
      },
      identity: {
        legalFirstName: null,
        legalLastName: null,
        alias: expect.stringMatching(
          /^[2-9BCDFGHJKLMNPQRSTVWXZ]{6}$/,
        ) as string,
      },
      topics: { primary: null, secondary: [] },
      profile: {
        status: "published",
        completenessPercent: expect.any(Number) as number,
        changedFields: [],
        decisions: [],
        hasMoreDecisions: false,
      },
      // RUD-07 (E06-Q05, S-6): layer A of the published storefront, read only
      anonymousView: expect.objectContaining({
        networks: expect.any(Array) as unknown[],
        visuals: expect.any(Array) as unknown[],
      }) as unknown,
    });
    expect(asAdmin.json<CreatorDetail>().creator).toEqual(creator);
    expect(creator?.anonymousView?.alias).toBe(creator?.identity.alias);
    // RUH-09c (S2 SA-1): the seniority of the card and of the profile, the UTC month of the publication
    expect(creator?.anonymousView?.firstPublishedMonth).toBe("2026-06");
    // its visuals are identifiers: no caption on the record (RU-42, EC-RUD-07-4)
    expect(
      creator?.anonymousView?.visuals.map((visual) => visual.caption),
    ).toEqual(creator?.anonymousView?.visuals.map(() => null));
    // the moderated texts stay on the queues: neither a caption nor an internal comment is on the record;
    // the handle and the pseudonym of a line are served in their own fields only (RUD-03, F0 4-i, S-8:
    // EC-RUD-03-3), never the profile URL (below)
    for (const secret of SECRETS.slice(2)) {
      expect(asAgent.body, secret).not.toContain(secret);
    }
    for (const secret of SECRETS.slice(0, 2)) {
      expect(asAgent.body.split(secret).length - 1, secret).toBe(
        secret === "t14-secret-handle" ? 2 : 1,
      );
    }
    // the observed figures supersede the declared ones of the line, which are never shown beside them
    expect(asAgent.body).not.toContain("48000");
    expect(asAgent.body).not.toContain("instagram.com");
    expect(asAgent.body).not.toMatch(/object_?key|checksum/i);
  });

  it("a creator who never started a profile says so by empty values, and a brand record has no creator block", async () => {
    const bare = await get(
      app(),
      `/v1/bo/accounts/${beta.accountId}`,
      agent.session,
    );
    expect(bare.json<CreatorDetail>().creator).toEqual({
      networks: [],
      portfolio: { deposited: 0, pending: 0, visuals: [] },
      // RUD-03: no storefront reads as an empty draft
      identity: { legalFirstName: null, legalLastName: null, alias: null },
      topics: { primary: null, secondary: [] },
      profile: {
        status: "draft",
        completenessPercent: null,
        changedFields: [],
        decisions: [],
        hasMoreDecisions: false,
      },
      // RUD-07 (E06-Q05): no storefront, no anonymous view
      anonymousView: null,
    });
    const brand = await get(
      app(),
      `/v1/bo/accounts/${alpha.accountId}`,
      agent.session,
    );
    expect(brand.json<CreatorDetail>().creator).toBeNull();
  });

  it("a profile never published lists no line as waiting for a decision (modele point 6), and an internal id still answers as unknown (T14.3)", async () => {
    const member = await newMember("creator");
    profiled.push(member.accountId);
    await migrationRole().begin(async (tx) => {
      await tx`
        insert into profiles.creator_public_profiles
          (account_id, alias, residence_country_code, status)
        values (${member.accountId}, profiles.new_creator_alias(), 'FR', 'draft')`;
      await tx`
        insert into profiles.creator_social_accounts (account_id, network_code, is_primary, handle)
        values (${member.accountId}, 'instagram', true, 't14-secret-handle-3')`;
    });
    const draft = await get(
      app(),
      `/v1/bo/accounts/${member.accountId}`,
      agent.session,
    );
    expect(
      draft
        .json<CreatorDetail>()
        .creator?.networks.map((line) => line.awaitingValidation),
    ).toEqual([false]);
    const internal = await get(
      app(),
      `/v1/bo/accounts/${agent.accountId}`,
      agent.session,
    );
    expect(internal.statusCode).toBe(404);
    expect(internal.body).not.toContain("networks");
  });

  it("reading the figures journals nothing of its own: the one line of the opening, named, covers the record", async () => {
    const member = await publishedCreator();
    const linesOf = () =>
      migrationRole()<{ event_type: string; actor: string | null }[]>`
        select event_type, actor_account_id::text as actor
          from audit.audit_events
         where subject_id = ${member.accountId}
         order by seq`;
    const before = await linesOf();
    const response = await get(
      app(),
      `/v1/bo/accounts/${member.accountId}`,
      agent.session,
    );
    expect(response.json<CreatorDetail>().creator?.networks[0]?.followers).toBe(
      84210,
    );
    const after = await linesOf();
    expect(after.slice(before.length)).toEqual([
      { event_type: "history.account_read", actor: agent.accountId },
    ]);
  });
});

describe("GET /v1/bo/accounts/counters (05 RG105)", () => {
  type Counters = {
    day: string;
    signups: { total: number; advertiser: number; creator: number };
    topCountries: { countryCode: string; count: number }[];
    otherCountries: number;
    brevoWithinHour: { synced: number; eligible: number };
    apolloWithin24Hours: { synced: number; eligible: number };
    unhandledFailures: { brevo: number; apollo: number };
  };

  it("counts the sign-ups of the day, the deliveries in time apart from normal cases, and the failures to handle", async () => {
    const server = app();
    const before = (
      await get(server, "/v1/bo/accounts/counters", agent.session)
    ).json<Counters>();
    expect(before.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(before.topCountries.length).toBeLessThanOrEqual(5);
    expect(before.unhandledFailures.apollo).toBeGreaterThanOrEqual(1);

    const gamma = await newMember("creator", { country: "TV" });
    await queueLine(gamma.accountId, {
      destination: "brevo_contact",
      status: "succeeded",
      completedAfterSeconds: 30,
    });
    await queueLine(gamma.accountId, {
      destination: "apollo_contact",
      status: "skipped",
      skipReason: "out_of_apollo_scope_individual",
    });
    const delta = await newMember("advertiser", { country: "TV" });
    await queueLine(delta.accountId, {
      destination: "brevo_contact",
      status: "succeeded",
      completedAfterSeconds: 7200,
    });
    await queueLine(delta.accountId, {
      destination: "apollo_contact",
      status: "failed",
      attempts: 10,
      errorCode: "apollo.rate_limited",
    });

    const after = (
      await get(server, "/v1/bo/accounts/counters", agent.session)
    ).json<Counters>();
    expect(after.signups.total - before.signups.total).toBe(2);
    expect(after.signups.creator - before.signups.creator).toBe(1);
    expect(after.signups.advertiser - before.signups.advertiser).toBe(1);
    // gamma in time, delta late: two eligible, one synced
    expect(after.brevoWithinHour.synced - before.brevoWithinHour.synced).toBe(
      1,
    );
    expect(
      after.brevoWithinHour.eligible - before.brevoWithinHour.eligible,
    ).toBe(2);
    // gamma's Apollo line is a normal case, out of the base (RG100)
    expect(
      after.apolloWithin24Hours.eligible - before.apolloWithin24Hours.eligible,
    ).toBe(1);
    expect(
      after.unhandledFailures.apollo - before.unhandledFailures.apollo,
    ).toBe(1);
    const countries = [
      ...after.topCountries.map((country) => country.count),
      after.otherCountries,
    ];
    expect(countries.reduce((sum, count) => sum + count, 0)).toBe(
      after.signups.total,
    );
  });
});

describe("GET /v1/bo/accounts/counters, configuration failure (05 RG160 point 2, CA82)", () => {
  it("a configuration failure is a failure to handle and an eligible line not synced, never a normal case", async () => {
    const server = app();
    const read = async () =>
      (await get(server, "/v1/bo/accounts/counters", agent.session)).json<{
        brevoWithinHour: { synced: number; eligible: number };
        unhandledFailures: { brevo: number; apollo: number };
      }>();
    const before = await read();
    const member = await newMember("creator", { country: "TV" });
    await queueLine(member.accountId, {
      destination: "brevo_contact",
      status: "failed",
      errorCode: "list_not_configured",
    });
    const after = await read();
    expect(after.unhandledFailures.brevo - before.unhandledFailures.brevo).toBe(
      1,
    );
    expect(
      after.brevoWithinHour.eligible - before.brevoWithinHour.eligible,
    ).toBe(1);
    expect(after.brevoWithinHour.synced - before.brevoWithinHour.synced).toBe(
      0,
    );
  });
});

describe("D60: no address in the logs", () => {
  it("no address of this file in any log stream", () => {
    expect(logStreams.length).toBeGreaterThanOrEqual(10);
    expect(
      logStreams.flatMap((text) => valuesFoundIn(text(), watchedValues)),
    ).toEqual([]);
  });
});
