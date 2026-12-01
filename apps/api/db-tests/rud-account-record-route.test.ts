// RUD commit 02 — RUD-T04, RUD-T05 (jalons/rud/02.md; annexe.md; modele-archi.md §2; modele-secu.md S-10,
// RUD-T02.1 to RUD-T02.5; 03 §3.7 C(43); 15 RG34, RG36, RG40):
//   GET  /v1/bo/accounts/:id/entries           « À traiter »: the open entries of the account, per queue;
//   POST /v1/bo/accounts/:id/campaigns/search  the campaigns of a brand, by cursor, without any amount;
//   GET  /v1/bo/accounts/:id                   the first name of an internal actor, the brand's sector;
//   GET  /v1/bo/accounts/:id/badges            who granted a badge.
// The fixtures are COMMITTED (random identifiers, disposable local stack, like the other T14 files). The
// queue entries of campaigns and creators are written by the local superuser with the triggers out of the
// way (as t14-backoffice-route-inventory does for queue 2): the doors are not under test here, the reads
// are. Every open entry and campaign of the file is removed after it; internal profiles are deactivated.
import type { LightMyRequestResponse } from "fastify";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { localRoleUrl, type LoginRole } from "@influx/test-kit/db";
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
  letterName,
  localSuperuser,
  retireBrandFixtures,
  sharedMigrationRole,
  testDataSet,
} from "./support.ts";

let database: ApiDatabase;
const internals: string[] = [];
const brands: string[] = [];
const creators: string[] = [];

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
      values (${accountId}, ${randomUUID()}, ${`rud-02-${role}-${accountId}@example.test`},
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

type Brand = { accountId: string; name: string; entryId: string | null };

/** A brand account and its profile (sector `sports_leisure`), with an open entry of queue 1 when asked. */
async function newBrand(
  options: { owner?: string; entry?: boolean } = {},
): Promise<Brand> {
  const accountId = randomUUID();
  const entryId = options.entry === true ? randomUUID() : null;
  const name = `Maison ${letterName(accountId.slice(0, 8))}`;
  await sharedMigrationRole().begin(async (tx) => {
    await tx`
      insert into identity.accounts
        (id, auth_user_id, email, email_verified_at, country_code, preferred_language,
         is_adult_attested, adult_attested_at, declared_status, owner_agent_id)
      values (${accountId}, ${randomUUID()}, ${`rud-02-brand-${accountId}@example.test`},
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
    if (entryId !== null) {
      await tx`
        insert into profiles.advertiser_review_entries (id, account_id, kind)
        values (${entryId}, ${accountId}, 'submission')`;
      // past its deadline: it comes before the campaigns of the same brand
      await tx`
        update profiles.advertiser_review_entries
           set created_at = now() - interval '3 days', sla_due_at = now() - interval '1 day',
               escalate_at = now() - interval '23 hours'
         where id = ${entryId}`;
    }
  });
  brands.push(accountId);
  return { accountId, name, entryId };
}

/** `count` campaigns of the brand, in `status`; with an open entry of queue 7 each when `entries`. */
async function newCampaigns(
  brand: string,
  count: number,
  options: { entries?: boolean; status?: string; erased?: boolean } = {},
): Promise<{ campaignIds: string[]; entryIds: string[] }> {
  const campaignIds: string[] = [];
  const entryIds: string[] = [];
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    for (let index = 0; index < count; index += 1) {
      const [row] = await tx<{ id: string }[]>`
        insert into campaigns.campaigns
          (advertiser_account_id, status, title, campaign_type_code, public_summary, brief,
           product_description, sector_code, product_is_sent, usage_rights_code,
           usage_rights_duration_band, usage_rights_territory_scope, exclusivity_band,
           content_review_delay, currency, remuneration_kind, per_creator_budget_band_code,
           creators_wanted, total_budget_minor, applications_close_on, starts_on, ends_on,
           submitted_at, created_at, updated_at, erased_at, closed_at)
        values (${brand}, ${options.status ?? "pending_review"}::campaigns.campaign_status,
                ${`Tente rud ${index}`}, 'product_placement', ${"s".repeat(120)},
                ${"b".repeat(300)}, 'A light tent for two', 'sports_leisure', false,
                'organic_repost', '3m', 'worldwide', 'none', '5bd', 'EUR', 'cash', '500_1000', 3,
                7654321, current_date + 30, current_date + 40, current_date + 60,
                now() - interval '2 days', now() - interval '5 days',
                now() - make_interval(mins => ${index}),
                ${options.erased === true ? new Date() : null},
                ${options.status === "closed" ? new Date() : null})
        returning id::text`;
      if (row === undefined) throw new Error("no campaign");
      campaignIds.push(row.id);
      if (options.entries === true) {
        const [entry] = await tx<{ id: string }[]>`
          insert into campaigns.campaign_review_entries
            (campaign_id, advertiser_account_id, created_at, sla_due_at, escalate_at)
          values (${row.id}, ${brand}, now() - interval '2 days',
                  now() + make_interval(days => 300 + ${index}), now() + interval '2 years')
          returning id::text`;
        if (entry === undefined) throw new Error("no entry");
        entryIds.push(entry.id);
      }
    }
  });
  return { campaignIds, entryIds };
}

/** A creator account with its storefront under review and its open entry of queue 2. */
async function newCreator(): Promise<{ accountId: string; entryId: string }> {
  const accountId = randomUUID();
  const entryId = randomUUID();
  await sharedMigrationRole().begin(async (tx) => {
    await tx`
      insert into identity.accounts
        (id, auth_user_id, email, email_verified_at, country_code, preferred_language,
         is_adult_attested, adult_attested_at, declared_status)
      values (${accountId}, ${randomUUID()}, ${`rud-02-creator-${accountId}@example.test`},
              now(), 'FR', 'fr', true, now(), 'individual')`;
    await tx`
      insert into identity.account_roles (account_id, role) values (${accountId}, 'creator')`;
  });
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    await tx`
      insert into profiles.creator_public_profiles
        (account_id, alias, residence_country_code, status)
      values (${accountId}, profiles.new_creator_alias(), 'FR', 'pending_review')`;
    await tx`
      insert into profiles.creator_review_entries
        (id, account_id, kind, created_at, sla_due_at, escalate_at)
      values (${entryId}, ${accountId}, 'submission', now() - interval '1 day',
              now() + interval '1 day', now() + interval '2 days')`;
  });
  creators.push(accountId);
  return { accountId, entryId };
}

async function claimBrandEntry(entryId: string, holder: Internal) {
  await sharedMigrationRole()`
    update profiles.advertiser_review_entries
       set claimed_by_account_id = ${holder.accountId}, claimed_at = now(),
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
  session: string,
  body?: object,
): Promise<LightMyRequestResponse> {
  return server.inject({
    method,
    url,
    headers: {
      "x-influx-internal": BACKOFFICE_SECRET,
      origin: BACKOFFICE_ORIGIN,
      "x-request-id": randomUUID(),
      cookie: `__Host-influx-ops-session=${session}`,
    },
    ...(body === undefined ? {} : { payload: body }),
  });
}

type Entry = {
  queue: string;
  entryId: string;
  createdAt: string;
  slaDueAt: string;
  overdue: boolean;
  holder: { accountId: string; displayName: string | null } | null;
  heldByCaller: boolean;
};
type Entries = {
  asOf: string;
  heldByCaller: boolean;
  items: Entry[];
  more: boolean;
};
type Campaigns = {
  items: Record<string, unknown>[];
  nextCursor: string | null;
};

async function entries(
  server: Server,
  who: Internal,
  accountId: string,
): Promise<{ body: Entries; text: string }> {
  const response = await call(
    server,
    "GET",
    `/v1/bo/accounts/${accountId}/entries`,
    who.session,
  );
  expect(response.statusCode, response.body).toBe(200);
  expect(response.headers["cache-control"]).toBe("no-store");
  return { body: response.json<Entries>(), text: response.body };
}

async function campaigns(
  server: Server,
  who: Internal,
  accountId: string,
  body: object = {},
): Promise<{ body: Campaigns; text: string }> {
  const response = await call(
    server,
    "POST",
    `/v1/bo/accounts/${accountId}/campaigns/search`,
    who.session,
    body,
  );
  expect(response.statusCode, response.body).toBe(200);
  expect(response.headers["cache-control"]).toBe("no-store");
  return { body: response.json<Campaigns>(), text: response.body };
}

/** The error body, its request id aside (it differs per request by design). */
function withoutRequestId(response: LightMyRequestResponse): string {
  const { error } = response.json<{ error: Record<string, unknown> }>();
  return JSON.stringify({ ...error, requestId: null });
}

/** The register lines whose subject is this account (every journal of a read lands there). */
async function subjectLines(accountId: string): Promise<number> {
  const [row] = await sharedMigrationRole()<{ n: number }[]>`
    select count(*)::int as n from audit.audit_events
     where subject_type = 'account' and subject_id::text = ${accountId}`;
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
});

afterAll(async () => {
  await retireBrandFixtures(sharedMigrationRole(), brands);
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    if (brands.length > 0) {
      await tx`delete from campaigns.campaign_review_entries
                where advertiser_account_id = any(${brands}::uuid[])`;
      await tx`delete from campaigns.campaigns
                where advertiser_account_id = any(${brands}::uuid[])`;
    }
    if (creators.length > 0) {
      await tx`delete from profiles.creator_review_entries
                where account_id = any(${creators}::uuid[])`;
    }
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

describe("RUD-T04 GET /v1/bo/accounts/:id/entries: the open entries of every queue of the role (E06-Q01; 03 C(43))", () => {
  it("RUD-T04 serves a brand's entries of queues 1 and 7, the oldest deadline first, without a name, and writes no journal line", async () => {
    const server = app();
    const agent = await newInternal("agent");
    const brand = await newBrand({ entry: true });
    const { entryIds } = await newCampaigns(brand.accountId, 2, {
      entries: true,
    });
    const linesBefore = await subjectLines(brand.accountId);
    const { body, text } = await entries(server, agent, brand.accountId);
    expect(body.heldByCaller).toBe(false);
    expect(body.more).toBe(false);
    expect(body.asOf).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(
      body.items.map((item) => [item.queue, item.entryId, item.overdue]),
    ).toEqual([
      ["profiles_advertiser", brand.entryId, true],
      ["campaigns", entryIds[0], false],
      ["campaigns", entryIds[1], false],
    ]);
    for (const item of body.items) {
      expect(Object.keys(item).sort()).toEqual([
        "createdAt",
        "entryId",
        "heldByCaller",
        "holder",
        "overdue",
        "queue",
        "slaDueAt",
      ]);
      expect(item.holder).toBeNull();
      expect(item.heldByCaller).toBe(false);
    }
    // codes and instants: neither the trading name nor a title (03 C(43))
    expect(text).not.toContain(brand.name);
    expect(text).not.toContain("Tente rud");
    expect(await subjectLines(brand.accountId)).toBe(linesBefore);
  });

  it("RUD-T04 names the holder of a live claim, and tells the caller the claim is his", async () => {
    const server = app();
    const holder = await newInternal("agent");
    const colleague = await newInternal("agent");
    const brand = await newBrand({ entry: true });
    await claimBrandEntry(brand.entryId ?? "", holder);
    const mine = (await entries(server, holder, brand.accountId)).body;
    expect(mine.items).toEqual([
      expect.objectContaining({
        entryId: brand.entryId,
        holder: { accountId: holder.accountId, displayName: holder.name },
        heldByCaller: true,
      }),
    ]);
    const theirs = (await entries(server, colleague, brand.accountId)).body;
    expect(theirs.items).toEqual([
      expect.objectContaining({
        entryId: brand.entryId,
        holder: { accountId: holder.accountId, displayName: holder.name },
        heldByCaller: false,
      }),
    ]);
  });

  it("RUD-T02.3 (RG36) masks every entry of an account the caller holds, and serves them to a colleague", async () => {
    const server = app();
    const owner = await newInternal("agent");
    const colleague = await newInternal("agent");
    const brand = await newBrand({ owner: owner.accountId, entry: true });
    await newCampaigns(brand.accountId, 1, { entries: true });
    expect((await entries(server, owner, brand.accountId)).body).toEqual({
      asOf: expect.any(String) as string,
      heldByCaller: true,
      items: [],
      more: false,
    });
    const served = (await entries(server, colleague, brand.accountId)).body;
    expect(served.heldByCaller).toBe(false);
    expect(served.items.map((item) => item.queue)).toEqual([
      "profiles_advertiser",
      "campaigns",
    ]);
  });

  it("RUD-T04 (RG34) cuts the entries at 20 with `more`, never a total", async () => {
    const agent = await newInternal("agent");
    const brand = await newBrand();
    const { entryIds } = await newCampaigns(brand.accountId, 21, {
      entries: true,
    });
    const { body, text } = await entries(app(), agent, brand.accountId);
    expect(body.items.map((item) => item.entryId)).toEqual(
      entryIds.slice(0, 20),
    );
    expect(body.more).toBe(true);
    expect(text).not.toContain("total");
  });

  it("RUD-T04 serves a creator's entry of queue 2, and an admin reads the same", async () => {
    const creator = await newCreator();
    const agent = await newInternal("agent");
    const admin = await newInternal("admin");
    for (const who of [agent, admin]) {
      const { body } = await entries(app(), who, creator.accountId);
      expect(body.items.map((item) => [item.queue, item.entryId])).toEqual([
        ["profiles_creator", creator.entryId],
      ]);
    }
  });
});

describe("RUD-T04 POST /v1/bo/accounts/:id/campaigns/search: the campaigns of a brand, without any amount (E06-Q02; S-10)", () => {
  it("RUD-T02.2 serves titles, states and dates, the most recently changed first, never a budget nor a band; no journal line", async () => {
    const agent = await newInternal("agent");
    const brand = await newBrand();
    const { campaignIds } = await newCampaigns(brand.accountId, 2);
    const erased = await newCampaigns(brand.accountId, 1, {
      erased: true,
      status: "closed",
    });
    const linesBefore = await subjectLines(brand.accountId);
    const { body, text } = await campaigns(app(), agent, brand.accountId);
    expect(body.items.map((item) => item.id)).toEqual(campaignIds);
    expect(body.nextCursor).toBeNull();
    expect(text).not.toContain(erased.campaignIds[0]);
    expect(body.items[0]).toEqual({
      id: campaignIds[0],
      title: "Tente rud 0",
      status: "pending_review",
      createdAt: expect.stringMatching(/Z$/) as string,
      updatedAt: expect.stringMatching(/Z$/) as string,
      submittedAt: expect.stringMatching(/Z$/) as string,
      firstPublishedAt: null,
      applicationsCloseOn: expect.stringMatching(
        /^\d{4}-\d{2}-\d{2}$/,
      ) as string,
      startsOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) as string,
      endsOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) as string,
    });
    // D48, D78: the raw answer holds no amount, no currency, no band
    for (const forbidden of [
      "7654321",
      "budget",
      "EUR",
      "500_1000",
      "currency",
      "remuneration",
    ]) {
      expect(text).not.toContain(forbidden);
    }
    expect(await subjectLines(brand.accountId)).toBe(linesBefore);
  });

  it("RUD-T02.4 pages by an opaque cursor, refuses a forged one and a page above 50", async () => {
    const server = app();
    const agent = await newInternal("agent");
    const brand = await newBrand();
    const { campaignIds } = await newCampaigns(brand.accountId, 3);
    const first = (
      await campaigns(server, agent, brand.accountId, { limit: 2 })
    ).body;
    expect(first.items.map((item) => item.id)).toEqual(campaignIds.slice(0, 2));
    expect(first.nextCursor).not.toBeNull();
    const second = (
      await campaigns(server, agent, brand.accountId, {
        limit: 2,
        cursor: first.nextCursor,
      })
    ).body;
    expect(second.items.map((item) => item.id)).toEqual(campaignIds.slice(2));
    expect(second.nextCursor).toBeNull();
    for (const body of [
      { limit: 51 },
      { limit: 0 },
      { cursor: Buffer.from("forged|cursor").toString("base64url") },
      { cursor: "a.b" },
      { offset: 3 },
    ]) {
      const refused = await call(
        server,
        "POST",
        `/v1/bo/accounts/${brand.accountId}/campaigns/search`,
        agent.session,
        body,
      );
      expect(refused.statusCode, JSON.stringify(body)).toBe(400);
    }
  });

  it("RUD-T02.1 (S-10) answers a creator, an unknown account, an internal one and the caller's own with the same 404", async () => {
    const server = app();
    const agent = await newInternal("agent");
    const admin = await newInternal("admin");
    const creator = await newCreator();
    const answers: string[] = [];
    for (const id of [
      creator.accountId,
      randomUUID(),
      admin.accountId,
      agent.accountId,
    ]) {
      const response = await call(
        server,
        "POST",
        `/v1/bo/accounts/${id}/campaigns/search`,
        agent.session,
        {},
      );
      expect(response.statusCode).toBe(404);
      answers.push(withoutRequestId(response));
    }
    for (const id of [randomUUID(), admin.accountId, agent.accountId]) {
      const response = await call(
        server,
        "GET",
        `/v1/bo/accounts/${id}/entries`,
        agent.session,
      );
      expect(response.statusCode).toBe(404);
      answers.push(withoutRequestId(response));
    }
    expect(new Set(answers).size).toBe(1);
  });
});

describe("RUD-T05 the record: the first name of an internal actor, one journal line per opening (E06-Q03; RG40)", () => {
  type Detail = {
    brand: { profile: { primarySector: string | null } } | null;
    history: {
      events: {
        eventType: string;
        actorType: string;
        actorAccountId: string | null;
        actorDisplayName: string | null;
      }[];
    };
  };

  it("RUD-T02.5 names the agent who opened the record before, writes exactly one history.account_read per opening, and serves the brand's sector", async () => {
    const server = app();
    const agent = await newInternal("agent");
    const admin = await newInternal("admin");
    const brand = await newBrand();
    const url = `/v1/bo/accounts/${brand.accountId}`;
    const reads = async () => {
      const [row] = await sharedMigrationRole()<{ n: number }[]>`
        select count(*)::int as n from audit.audit_events
         where event_type = 'history.account_read' and subject_id::text = ${brand.accountId}`;
      return row?.n ?? 0;
    };
    const first = await call(server, "GET", url, agent.session);
    expect(first.statusCode, first.body).toBe(200);
    expect(await reads()).toBe(1);
    const second = await call(server, "GET", url, admin.session);
    expect(second.statusCode, second.body).toBe(200);
    expect(await reads()).toBe(2);
    const body = second.json<Detail>();
    expect(body.brand?.profile.primarySector).toBe("sports_leisure");
    const opening = body.history.events.find(
      (event) =>
        event.eventType === "history.account_read" &&
        event.actorAccountId === agent.accountId,
    );
    expect(opening).toMatchObject({
      actorType: "agent",
      actorDisplayName: agent.name,
    });
    // a member, the system or a service is never named
    for (const event of body.history.events) {
      if (event.actorType !== "agent" && event.actorType !== "admin") {
        expect(event.actorDisplayName).toBeNull();
      }
    }
  });

  it("RUD-T05 names the internal account that granted a badge (R06b §5)", async () => {
    const server = app();
    const agent = await newInternal("agent");
    const granter = await newInternal("agent");
    const brand = await newBrand();
    await sharedMigrationRole().begin(async (tx) => {
      const [request] = await tx<{ id: string }[]>`
        insert into verification.verification_requests (account_id, level, status)
        values (${brand.accountId}, 'brand_verified', 'pending') returning id::text`;
      await tx`
        update verification.verification_requests
           set status = 'approved', decided_by_account_id = ${granter.accountId},
               decided_at = now(), closed_at = now()
         where id = ${request?.id ?? null}`;
      await tx`
        insert into verification.badges
          (account_id, request_id, level, granted_by_account_id, granted_at, evidence_source,
           registry_source_id, expires_at)
        select ${brand.accountId}, ${request?.id ?? null}, 'brand_verified',
               ${granter.accountId}, now(), 'domain_and_registry', s.id,
               now() + interval '12 months'
          from verification.registry_sources s where s.is_active order by s.id limit 1`;
    });
    const response = await call(
      server,
      "GET",
      `/v1/bo/accounts/${brand.accountId}/badges`,
      agent.session,
    );
    expect(response.statusCode, response.body).toBe(200);
    const badges = response.json<{
      badges: {
        grantedBy: { accountId: string; displayName: string | null } | null;
      }[];
    }>().badges;
    expect(badges.map((badge) => badge.grantedBy)).toEqual([
      { accountId: granter.accountId, displayName: granter.name },
    ]);
  });
});
