// RUD commit 01 — RUD-T01, RUD-T02, RUD-T03 (jalons/rud/01.md; annexe.md; modele-archi.md §1;
// modele-secu.md S-2, S-7, RUD-T01.1 to RUD-T01.5; 03 §3.7 C(43), C(44); 15 RG34, RG36, CA63):
//   GET /v1/bo/queues/overview   the nine queues, the failed pairs, the dual control, filtered by role;
//   GET /v1/bo/queues/attention  the overdue entries and the caller's own claims, cut at 20;
//   GET /v1/bo/me                the session's own first name (E04-Q07);
//   GET /v1/bo/accounts          the public name of a line, null on a search by address (S-2);
//   GET /v1/bo/alerts            the trading name of the brand of AL21, admins only (E04-Q10, S-7).
// The fixtures are COMMITTED by the migration role (random identifiers, disposable local stack, like the
// other T14 files): brands with their entry of queue 1, members, internal accounts. The database tests
// run one file at a time, so a counter read twice in one case moves by this file's fixtures only. Every
// open entry is withdrawn and every internal profile deactivated after the file.
import { accountIdOf, localRoleUrl, type LoginRole } from "@influx/test-kit/db";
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
import {
  letterName,
  retireBrandFixtures,
  sharedMigrationRole,
  testDataSet,
} from "./support.ts";

const OVERVIEW = "/v1/bo/queues/overview";
const ATTENTION = "/v1/bo/queues/attention";
const RAIL = [
  "profiles_advertiser",
  "profiles_creator",
  "portfolio_moderation",
  "verification_creators",
  "verification_brands",
  "verification_disputes",
  "identity_change_review",
  "campaigns",
  "team_selection",
  "introductions",
];
/** Older than any deadline another file writes: these entries head the overdue block. */
const ANCIENT = "15000 days";

let database: ApiDatabase;
let startedAt: string;
const internals: string[] = [];
const brands: string[] = [];
const queries: string[] = [];
let thresholdBefore: unknown;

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
      values (${accountId}, ${randomUUID()}, ${`rud-01-${role}-${accountId}@example.test`},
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

type Member = {
  accountId: string;
  email: string;
  session: string;
  publicName: string;
};

/** A member account with its public name: a brand's trading name, a creator's alias. */
async function newMember(role: "advertiser" | "creator"): Promise<Member> {
  const accountId = randomUUID();
  const email = `rud-01-${role}-${accountId}@example.test`;
  const token = randomBytes(32);
  let publicName = "";
  await sharedMigrationRole().begin(async (tx) => {
    await tx`
      insert into identity.accounts
        (id, auth_user_id, email, email_verified_at, country_code, preferred_language,
         is_adult_attested, adult_attested_at, declared_status)
      values (${accountId}, ${randomUUID()}, ${email}, now(), 'FR', 'fr', true, now(),
              ${role === "advertiser" ? "business" : "individual"}::identity.declared_status)`;
    await tx`
      insert into identity.account_roles (account_id, role)
      values (${accountId}, ${role}::identity.account_role)`;
    if (role === "advertiser") {
      publicName = `Maison ${letterName(accountId.slice(0, 8))}`;
      await tx`
        insert into profiles.advertiser_profiles (account_id, legal_name)
        values (${accountId}, ${publicName})`;
    } else {
      const [row] = await tx<{ alias: string }[]>`
        insert into profiles.creator_public_profiles
          (account_id, alias, residence_country_code, status)
        values (${accountId}, profiles.new_creator_alias(), 'FR', 'draft')
        returning alias`;
      publicName = row?.alias ?? "";
    }
    await tx`
      insert into identity.sessions
        (token_hash, account_id, surface, mfa_method, user_agent_summary)
      values (${sha256(token)}, ${accountId}, 'member', null, 'firefox.windows')`;
  });
  if (role === "advertiser") {
    brands.push(accountId);
  }
  return { accountId, email, session: token.toString("base64url"), publicName };
}

type Brand = { accountId: string; entryId: string; name: string };

/** A brand profile under review with its open entry of queue 1. */
async function newBrand(
  options: { owner?: string; dueAgo?: string; registeredName?: string } = {},
): Promise<Brand> {
  const accountId = randomUUID();
  const entryId = randomUUID();
  const name = `Maison ${letterName(accountId.slice(0, 8))}`;
  await sharedMigrationRole().begin(async (tx) => {
    await tx`
      insert into identity.accounts
        (id, auth_user_id, email, email_verified_at, country_code, preferred_language,
         is_adult_attested, adult_attested_at, declared_status, owner_agent_id)
      values (${accountId}, ${randomUUID()}, ${`rud-01-brand-${accountId}@example.test`},
              now(), 'FR', 'fr', true, now(), 'business', ${options.owner ?? null})`;
    await tx`
      insert into identity.account_roles (account_id, role) values (${accountId}, 'advertiser')`;
    await tx`
      insert into profiles.advertiser_profiles
        (account_id, legal_name, status, submitted_at, presentation, primary_sector_code,
         company_size_band, contact_role, completeness_percent)
      values (${accountId}, ${name}, 'pending_review', now(),
              ${"We design durable outdoor gear for the trails. ".repeat(3)},
              'sports_leisure', '11_50', 'marketing', 80)`;
    if (options.registeredName !== undefined) {
      await tx`
        insert into profiles.advertiser_internal_details
          (account_id, legal_name, registration_country_code, registration_number)
        values (${accountId}, ${options.registeredName}, 'FR', 'RCS RUD01')`;
    }
    await tx`
      insert into profiles.advertiser_review_entries (id, account_id, kind)
      values (${entryId}, ${accountId}, 'submission')`;
    if (options.dueAgo !== undefined) {
      await tx`
        update profiles.advertiser_review_entries
           set created_at = now() - (${options.dueAgo}::text)::interval - interval '1 day',
               sla_due_at = now() - (${options.dueAgo}::text)::interval,
               escalate_at = now() - (${options.dueAgo}::text)::interval + interval '1 hour'
         where id = ${entryId}`;
    }
  });
  brands.push(accountId);
  return { accountId, entryId, name };
}

/** A live claim of the entry by this internal account, `secondsAgo` seconds back. */
async function claim(
  entryId: string,
  holder: Internal,
  secondsAgo: number,
): Promise<void> {
  await sharedMigrationRole()`
    update profiles.advertiser_review_entries
       set claimed_by_account_id = ${holder.accountId},
           claimed_at = now() - make_interval(secs => ${secondsAgo}),
           claim_expires_at = now() + interval '30 minutes'
     where id = ${entryId}`;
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
  options: {
    surface?: "backoffice" | "web";
    cookie?: string;
    body?: object;
  } = {},
): Promise<LightMyRequestResponse> {
  const cookieName = options.cookie ?? "__Host-influx-ops-session";
  return server.inject({
    method,
    url,
    headers: {
      "x-influx-internal":
        options.surface === "web" ? WEB_SECRET : BACKOFFICE_SECRET,
      origin: options.surface === "web" ? WEB_ORIGIN : BACKOFFICE_ORIGIN,
      "x-request-id": randomUUID(),
      ...(session === null ? {} : { cookie: `${cookieName}=${session}` }),
    },
    ...(options.body === undefined ? {} : { payload: options.body }),
  });
}

type Counters = { queue: string; pending: number; overdue: number };
type Overview = {
  asOf: string;
  queues: Counters[];
  syncFailures: { brevo: number; apollo: number; oldestAt: string | null };
  dualControl: { pending: number; oldestRequestedAt: string | null } | null;
  totals: { pending: number; overdue: number };
};
type Item = {
  queue: string;
  entryId: string;
  label: string | null;
  slaDueAt: string;
  claimedAt: string | null;
};
type Attention = {
  asOf: string;
  overdue: { items: Item[]; more: boolean };
  claims: { items: Item[]; more: boolean };
};

async function overview(server: Server, who: Internal): Promise<Overview> {
  const response = await call(server, "GET", OVERVIEW, who.session);
  expect(response.statusCode, response.body).toBe(200);
  expect(response.headers["cache-control"]).toBe("no-store");
  return response.json<Overview>();
}

async function attention(
  server: Server,
  who: Internal,
): Promise<{ body: Attention; text: string }> {
  const response = await call(server, "GET", ATTENTION, who.session);
  expect(response.statusCode, response.body).toBe(200);
  expect(response.headers["cache-control"]).toBe("no-store");
  return { body: response.json<Attention>(), text: response.body };
}

function queueOf(body: Overview, queue: string): Counters {
  const found = body.queues.find((counters) => counters.queue === queue);
  if (found === undefined) {
    throw new Error(`no counters for ${queue}`);
  }
  return found;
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
  // an earlier run that stopped short leaves nothing in the queue this file reads first
  await sharedMigrationRole()`
    update profiles.advertiser_review_entries e
       set state = 'withdrawn', closed_at = now()
      from identity.accounts a
     where a.id = e.account_id and e.state = 'open' and a.email like 'rud-01-%'`;
  const [now] = await sharedMigrationRole()<{ at: string }[]>`
    select to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as at`;
  startedAt = now?.at ?? new Date().toISOString();
  const [before] = await sharedMigrationRole()<{ value: unknown }[]>`
    select threshold_value as value from backoffice.alert_definitions where code = 'AL21'`;
  thresholdBefore = before?.value;
});

afterAll(async () => {
  const migration = sharedMigrationRole();
  await migration`
    update backoffice.alert_definitions
       set threshold_value = ${JSON.stringify(thresholdBefore)}::text::jsonb
     where code = 'AL21'`;
  if (queries.length > 0) {
    await migration`delete from search.search_impressions where search_query_id = any(${queries}::uuid[])`;
    await migration`delete from search.search_queries where id = any(${queries}::uuid[])`;
  }
  await retireBrandFixtures(migration, brands);
  if (internals.length > 0) {
    await migration`
      update identity.agent_profiles
         set is_active = false, deactivated_at = now(), deactivated_by_account_id = account_id
       where account_id = any(${internals}::uuid[]) and is_active`;
  }
  await closeDatabase(database);
});

// ---------------------------------------------------------------------------------------------

describe("RUD-T01 GET /v1/bo/queues/overview: the nine queues filtered by role (E04-Q01; 03 C(43); CA63)", () => {
  it("RUD-T01.1 serves the nine queues in the order of the rail, one instant, a null dual control for an agent and no refusal journaled; the totals are the lines served", async () => {
    const server = app();
    const agent = await newInternal("agent");
    const refusedBefore = await registerCount("backoffice.action_refused", {
      actor: agent.accountId,
    });
    const body = await overview(server, agent);
    expect(body.queues.map((counters) => counters.queue)).toEqual(RAIL);
    expect(body.asOf).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(body.dualControl).toBeNull();
    const sum = (pick: (counters: Counters) => number) =>
      body.queues.reduce((total, counters) => total + pick(counters), 0);
    expect(body.totals).toEqual({
      pending:
        sum((counters) => counters.pending) +
        body.syncFailures.brevo +
        body.syncFailures.apollo,
      overdue: sum((counters) => counters.overdue),
    });
    expect(
      await registerCount("backoffice.action_refused", {
        actor: agent.accountId,
      }),
    ).toBe(refusedBefore);
  });

  it("RUD-T01.1 serves the admin the dual control, counted in the total", async () => {
    const admin = await newInternal("admin");
    const body = await overview(app(), admin);
    expect(body.queues.map((counters) => counters.queue)).toEqual(RAIL);
    expect(body.dualControl).toEqual({
      pending: expect.any(Number),
      oldestRequestedAt:
        body.dualControl?.pending === 0 ? null : expect.any(String),
    });
    const sum = (pick: (counters: Counters) => number) =>
      body.queues.reduce((total, counters) => total + pick(counters), 0);
    expect(body.totals.pending).toBe(
      sum((counters) => counters.pending) +
        body.syncFailures.brevo +
        body.syncFailures.apollo +
        (body.dualControl?.pending ?? 0),
    );
  });

  it("RUD-T01.1 (RG36) leaves an entry of an account the agent holds out of his counters and of his overdue block, and gives it to a colleague", async () => {
    const server = app();
    const holder = await newInternal("agent");
    const colleague = await newInternal("agent");
    const holderBefore = queueOf(
      await overview(server, holder),
      "profiles_advertiser",
    );
    const colleagueBefore = queueOf(
      await overview(server, colleague),
      "profiles_advertiser",
    );
    const held = await newBrand({ owner: holder.accountId, dueAgo: ANCIENT });
    const holderAfter = queueOf(
      await overview(server, holder),
      "profiles_advertiser",
    );
    const colleagueAfter = queueOf(
      await overview(server, colleague),
      "profiles_advertiser",
    );
    expect(holderAfter.pending - holderBefore.pending).toBe(0);
    expect(holderAfter.overdue - holderBefore.overdue).toBe(0);
    expect(colleagueAfter.pending - colleagueBefore.pending).toBe(1);
    expect(colleagueAfter.overdue - colleagueBefore.overdue).toBe(1);
    const ids = (await attention(server, holder)).body.overdue.items.map(
      (item) => item.entryId,
    );
    expect(ids).not.toContain(held.entryId);
    expect((await attention(server, colleague)).body.overdue.items[0]).toEqual({
      queue: "profiles_advertiser",
      entryId: held.entryId,
      label: held.name,
      slaDueAt: expect.any(String),
      claimedAt: null,
    });
  });

  it("RUD-T01.1 counts a pair in failure once, never a pair with a live line nor a normal case (05 RG100)", async () => {
    const server = app();
    const agent = await newInternal("agent");
    const before = (await overview(server, agent)).syncFailures;
    const member = await newMember("creator");
    await sharedMigrationRole()`
      insert into leads.contact_sync_states
        (account_id, destination, last_attempt_at, last_status, last_error_code)
      values (${member.accountId}, 'brevo_contact', now(), 'failed', 'unauthorized'),
             (${member.accountId}, 'apollo_contact', now(), 'skipped', 'no_consent')`;
    const failed = (await overview(server, agent)).syncFailures;
    expect(failed.brevo - before.brevo).toBe(1);
    expect(failed.apollo - before.apollo).toBe(0);
    expect(failed.oldestAt).not.toBeNull();
    const event = randomUUID();
    await sharedMigrationRole()`
      insert into leads.outbox_events
        (event_id, event_type, destination, subject_key, payload, idempotency_key, status,
         attempts, available_at)
      values (${event}, 'lead.created', 'brevo_contact', ${`account:${member.accountId}`},
              jsonb_build_object('event_id', ${event}::uuid), ${`lead.created:${event}`},
              'pending', 1, now() + interval '10 minutes')`;
    const replayed = (await overview(server, agent)).syncFailures;
    expect(replayed.brevo - before.brevo).toBe(0);
  });

  it("RUD-T01.2 refuses without a session and with a member session (401), on the web surface (404); no backoffice session exists below aal2", async () => {
    const server = app();
    const member = await newMember("creator");
    const agent = await newInternal("agent");
    // EC-40 point 1: the database refuses a backoffice session without its second factor, so the 403
    // of assertBackofficeContext() is never reached by a session of the stack (EC-RUD-01-3)
    await expect(
      sharedMigrationRole()`
        insert into identity.sessions
          (token_hash, account_id, surface, mfa_method, user_agent_summary)
        values (${sha256(randomBytes(32))}, ${agent.accountId}, 'backoffice', null,
                'firefox.linux')`,
    ).rejects.toMatchObject({ constraint_name: "sessions_surface_assurance" });
    for (const url of [OVERVIEW, ATTENTION]) {
      expect((await call(server, "GET", url, null)).statusCode, url).toBe(401);
      expect(
        (await call(server, "GET", url, member.session)).statusCode,
        url,
      ).toBe(401);
      expect(
        (
          await call(server, "GET", url, member.session, {
            surface: "web",
            cookie: "__Host-influx-session",
          })
        ).statusCode,
        url,
      ).toBe(404);
      const internalOnWeb = await call(server, "GET", url, agent.session, {
        surface: "web",
      });
      expect(internalOnWeb.statusCode, url).toBe(404);
      expect(internalOnWeb.body).not.toContain("queues");
    }
  });
});

describe("RUD-T01 GET /v1/bo/queues/attention: overdue entries and the caller's claims, 20 a block (E04-Q02; RG34)", () => {
  it("RUD-T01.3 serves the caller's own claims only, the most recent first, cut at 20 with `more` at 21", async () => {
    const server = app();
    const agentA = await newInternal("agent");
    const agentB = await newInternal("agent");
    const claimed: Brand[] = [];
    for (let index = 0; index < 21; index += 1) {
      const brand = await newBrand();
      await claim(brand.entryId, agentA, index + 1);
      claimed.push(brand);
    }
    const other = await newBrand();
    await claim(other.entryId, agentB, 1);

    const a = (await attention(server, agentA)).body.claims;
    expect(a.items).toHaveLength(20);
    expect(a.more).toBe(true);
    const ids = a.items.map((item) => item.entryId);
    expect(ids).not.toContain(other.entryId);
    for (const item of a.items) {
      expect(claimed.map((brand) => brand.entryId)).toContain(item.entryId);
      expect(item.queue).toBe("profiles_advertiser");
      expect(item.claimedAt).not.toBeNull();
    }
    const instants = a.items.map((item) => item.claimedAt ?? "");
    expect([...instants].sort().reverse()).toEqual(instants);
    expect(a.items[0]).toMatchObject({
      entryId: claimed[0]?.entryId,
      label: claimed[0]?.name,
    });

    const b = (await attention(server, agentB)).body.claims;
    expect(b).toEqual({
      items: [
        {
          queue: "profiles_advertiser",
          entryId: other.entryId,
          label: other.name,
          slaDueAt: expect.any(String),
          claimedAt: expect.any(String),
        },
      ],
      more: false,
    });

    await sharedMigrationRole()`
      update profiles.advertiser_review_entries
         set claimed_by_account_id = null, claimed_at = null, claim_expires_at = null
       where id = ${claimed[20]?.entryId ?? randomUUID()}`;
    const twenty = (await attention(server, agentA)).body.claims;
    expect(twenty.items).toHaveLength(20);
    expect(twenty.more).toBe(false);
  });

  it("RUD-T01.3 (S-7) labels an overdue entry with the trading name, never the registered name of the internal block", async () => {
    const server = app();
    const agent = await newInternal("agent");
    const registeredName = `Registered ${letterName(randomUUID().slice(0, 8))} SAS`;
    const brand = await newBrand({ dueAgo: ANCIENT, registeredName });
    const { body, text } = await attention(server, agent);
    expect(body.overdue.items.map((item) => item.entryId)).toContain(
      brand.entryId,
    );
    expect(
      body.overdue.items.find((item) => item.entryId === brand.entryId)?.label,
    ).toBe(brand.name);
    expect(body.overdue.items.length).toBeLessThanOrEqual(20);
    expect(text).not.toContain(registeredName);
    expect(text).not.toContain("@");
  });
});

describe("RUD-T02 GET /v1/bo/me: the session's own first name (E04-Q07)", () => {
  it("RUD-T02 serves the caller's first name, never another agent's", async () => {
    const server = app();
    const agent = await newInternal("agent");
    const colleague = await newInternal("agent");
    const response = await call(server, "GET", "/v1/bo/me", agent.session);
    expect(response.statusCode).toBe(200);
    expect(response.json<{ displayName: string | null }>().displayName).toBe(
      agent.name,
    );
    expect(response.body).not.toContain(colleague.name);
  });
});

describe("RUD-T01.4 (S-2) the public name of a line of the accounts list (E16-Q06; 03 C(44))", () => {
  it("serves the alias and the trading name on the list, and neither on a search by exact address or by fragment", async () => {
    const server = app();
    const agent = await newInternal("agent");
    const creator = await newMember("creator");
    const brand = await newMember("advertiser");
    const list = await call(
      server,
      "GET",
      `/v1/bo/accounts?${new URLSearchParams({ from: startedAt, limit: "50" }).toString()}`,
      agent.session,
    );
    expect(list.statusCode).toBe(200);
    const rows = new Map(
      list
        .json<{ items: { id: string; publicName: string | null }[] }>()
        .items.map((row) => [row.id, row.publicName]),
    );
    expect(rows.get(creator.accountId)).toBe(creator.publicName);
    expect(rows.get(brand.accountId)).toBe(brand.publicName);
    expect(list.body).not.toContain("@");

    for (const body of [
      { email: creator.email },
      { q: creator.email.slice(0, 40) },
      { email: brand.email },
      { q: brand.email.slice(0, 40) },
    ]) {
      const searched = await call(
        server,
        "POST",
        "/v1/bo/accounts/search",
        agent.session,
        {
          body: { ...body, from: startedAt },
        },
      );
      expect(searched.statusCode, JSON.stringify(body)).toBe(200);
      const items = searched.json<{
        items: { id: string; publicName: string | null }[];
      }>().items;
      expect(items.length).toBeGreaterThan(0);
      expect(items.every((row) => row.publicName === null)).toBe(true);
      expect(searched.body).not.toContain(creator.publicName);
      expect(searched.body).not.toContain(brand.publicName);
      expect(searched.body).not.toContain("@");
    }
  });
});

describe("RUD-T03 AL21 names the brand by its trading name, for the admins, without reading a record (E04-Q10; S-7)", () => {
  it("serves the admin the trading name with the account, never the registered name, and writes no read of the record; an agent sees no AL21", async () => {
    const server = app();
    const admin = await newInternal("admin");
    const agent = await newInternal("agent");
    const registeredName = `Registered ${letterName(randomUUID().slice(0, 8))} SAS`;
    const brand = await newBrand({ registeredName });
    await sharedMigrationRole()`
      update backoffice.alert_definitions
         set threshold_value = '{"distinct_profiles_served_24h": 1, "rate_cap_share_bp": 8000}'::jsonb
       where code = 'AL21'`;
    const query = randomUUID();
    queries.push(query);
    await sharedMigrationRole()`
      insert into search.search_queries
        (id, account_id, actor_role, view_mode, outcome, filters, sort_code, facet_config_version,
         result_count, page_reached)
      values (${query}, ${brand.accountId}, 'advertiser', 'advertiser_anonymous', 'served',
              '{}'::jsonb, 'default', (select max(version) from search.facet_config_versions), 2, 1)`;
    await sharedMigrationRole()`
      insert into search.search_impressions (search_query_id, creator_account_id, rank)
      values (${query}, ${accountIdOf("creator", "a")}, 1),
             (${query}, ${accountIdOf("creator", "b")}, 2)`;
    const readsBefore = await registerCount("history.account_read", {
      subject: brand.accountId,
    });

    const read = await call(server, "GET", "/v1/bo/alerts", admin.session);
    expect(read.statusCode).toBe(200);
    const mine = read
      .json<{ alerts: Record<string, unknown>[] }>()
      .alerts.filter((alert) => alert.accountId === brand.accountId);
    expect(mine.length).toBeGreaterThan(0);
    for (const alert of mine) {
      expect(alert).toMatchObject({ code: "AL21", brandName: brand.name });
    }
    expect(read.body).not.toContain(registeredName);
    expect(
      await registerCount("history.account_read", { subject: brand.accountId }),
    ).toBe(readsBefore);

    const asAgent = await call(server, "GET", "/v1/bo/alerts", agent.session);
    expect(asAgent.statusCode).toBe(200);
    expect(
      asAgent
        .json<{ alerts: { code: string }[] }>()
        .alerts.filter((alert) => alert.code === "AL21"),
    ).toEqual([]);
    expect(asAgent.body).not.toContain(brand.name);
  });
});
