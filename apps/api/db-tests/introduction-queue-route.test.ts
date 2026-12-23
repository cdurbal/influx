// L4C-02 (archives/jalons/l4c/02.md; l4c/modele.md §1, §2, §5, §6; 13 RG32, RG33, RG35; 15 RG26 to RG29, RG36, A1 to
// A3; 18 TM3.1, T15.2 to T15.5, T16, L4C-L1): queue 8 of the backoffice through fastify.inject(), straight to
// apps/api, the doors of 0409 and 0421 behind it, as two agents, an agent who holds a party's account and an
// administrator of a backoffice session in aal2:
//   - the list: rows of exact keys (an alias, a trading name, a title; never a party's account id, a real
//     name nor a pseudonym), overdue first, its filters, its cursor; it journals nothing (L4C-L1);
//   - TM3.1: two agents open one entry at once, one claims it (200 claimed), the other reads it (200
//     read_only, the holder named, with the time of his claim); the second's release and extension are 409
//     `claim` held_by_other with the holder's name; an opening is ONE line `introduction.reviewed`;
//   - the case file serves the member's words raw, their contact details signalled (direct_contact);
//   - 13 RG35: the agent who holds a party's account sees the entry nowhere, every route a 404;
//   - force-release: an administrator, by a reason; an agent gets the 404 of a route he cannot use;
//   - counters, measures (the team block for an administrator alone), AL1 to AL3 in the alerts;
//   - T15: the bound of the address (in memory, before the session) and of the account (in the base,
//     journaled with the account); a member never reaches the routes;
//   - T16: no key of a schema nor of an answer names an amount, a price, a rate or a budget.
// Accounts and entries COMMITTED by the local superuser (the doors of the member routes have their own
// tests), dated in a window of their own, removed when the file ends.
import {
  introductionQueueCountersResponseSchema,
  introductionQueueMeasuresResponseSchema,
  introductionQueueQuerySchema,
  introductionQueueResponseSchema,
  openIntroductionResponseSchema,
  releaseIntroductionRequestSchema,
} from "@influx/contracts/backoffice-introductions";
import { CAMPAIGN_IDS } from "@influx/test-kit/db";
import type { LightMyRequestResponse } from "fastify";
import { randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { MEMBER_ROUTE_ADDRESS_RATES } from "../src/platform/member-rate.ts";
import {
  BACKOFFICE_ORIGIN,
  BACKOFFICE_SECRET,
  WEB_ORIGIN,
  WEB_SECRET,
} from "../tests/helpers.ts";
import {
  issuesOf,
  NIL,
  openReviewKit,
  type Internal,
  type ReviewKit,
} from "./campaign-review-kit.ts";
import type { Server } from "./campaign-routes-kit.ts";
import { localSuperuser, testDataSet } from "./support.ts";

const PATH = "/v1/bo/introductions";
const ALIAS_CHARACTERS = "23456789BCDFGHJKLMNPQRSTVWXZ";
const PITCH =
  "Bonjour,  <b>notre marque</b>\n\naimerait vous lire et construire avec vous une série de contenus " +
  "autour de nos produits : écrivez à studio.l4c@example.com ou au 06 12 34 56 78 !  ";
const CONCEPT =
  "Un concept\tavec  ses espaces   et ses retours\n\nà la ligne.  ";

const ROW_KEYS = [
  "campaign",
  "claim",
  "createdAt",
  "creatorAlias",
  "id",
  "origin",
  "overdue",
  "reference",
  "slaDueAt",
  "tradingName",
];

type Db = postgres.Sql | postgres.TransactionSql;
type Origin = "brand_contact_request" | "creator_application";
type Pair = {
  brand: string;
  creator: string;
  tradingName: string;
  alias: string;
};
type Row = {
  id: string;
  reference: string;
  origin: string;
  tradingName: string | null;
  creatorAlias: string | null;
  overdue: boolean;
  claim: {
    holder: { accountId: string; displayName: string | null } | null;
    claimExpiresAt: string | null;
    heldByCaller: boolean;
  };
};
type Page = { asOf: string; items: Row[]; nextCursor: string | null };
type Opened = {
  outcome: string;
  holder: { accountId: string; displayName: string | null } | null;
  claimedAt: string | null;
  claimExpiresAt: string | null;
  case: null | {
    id: string;
    origin: string;
    advertiser: { tradingName: string | null };
    creator: { alias: string | null };
    submissions: {
      id: string;
      side: string;
      pitch: string | null;
      concept: string | null;
    }[];
    alerts: { code: string; submissionId?: string; field?: string }[];
  };
};

let kit: ReviewKit;
let agent: Internal;
let otherAgent: Internal;
let ownerAgent: Internal;
let admin: Internal;
let base: Date;
let window: { from: string; to: string };
const introductions: string[] = [];
const accounts: string[] = [];
let application: { id: string; pair: Pair; submission: string };
let contact: { id: string; pair: Pair; submission: string };
let masked: { id: string; pair: Pair };
let rated: { id: string; pair: Pair };

let address = randomInt(0, 200);

/** A new documentation address per call: the bound of the address is T15.4's, not the other cases'. */
function nextAddress(): string {
  address += 1;
  return `198.51.100.${(address % 250) + 1}`;
}

function call(
  method: "GET" | "POST",
  url: string,
  session: string | null,
  body?: object,
  options: { address?: string; surface?: "web"; target?: Server } = {},
): Promise<LightMyRequestResponse> {
  return (options.target ?? kit.server).inject({
    method,
    url,
    headers: {
      "x-influx-internal":
        options.surface === "web" ? WEB_SECRET : BACKOFFICE_SECRET,
      origin: options.surface === "web" ? WEB_ORIGIN : BACKOFFICE_ORIGIN,
      "x-request-id": randomUUID(),
      "x-real-ip": options.address ?? nextAddress(),
      ...(session === null
        ? {}
        : { cookie: `__Host-influx-ops-session=${session}` }),
    },
    ...(body === undefined ? {} : { payload: body }),
  });
}

function query(filters: Record<string, string> = {}): string {
  return `${PATH}?${new URLSearchParams({ ...window, ...filters }).toString()}`;
}

async function listed(
  session: string,
  filters: Record<string, string> = {},
): Promise<Page> {
  const response = await call("POST", `${PATH}/search`, session, {
    ...window,
    ...filters,
  });
  expect(response.statusCode, response.body).toBe(200);
  return response.json<Page>();
}

function open(session: string, id: string): Promise<LightMyRequestResponse> {
  return call("POST", `${PATH}/${id}/open`, session);
}

/** T16: no key names an amount, a price, a rate or a net (D48, D78). */
function expectNoAmountKey(value: unknown, path = "$"): void {
  if (Array.isArray(value)) {
    value.forEach((item, i) => expectNoAmountKey(item, `${path}[${i}]`));
  } else if (value !== null && typeof value === "object") {
    for (const [key, inner] of Object.entries(value)) {
      expect(
        /price|amount|budget|commission|currency|tariff|tarif|^fee/i.test(
          key,
        ) ||
          // a profile's completeness is no share of a sum
          /(?<!completeness)percent/i.test(key) ||
          /^(net|rate)([A-Z_]|$)/.test(key),
        `${path}.${key}`,
      ).toBe(false);
      expectNoAmountKey(inner, `${path}.${key}`);
    }
  }
}

// the fixtures ------------------------------------------------------------------------------------

function randomAlias(): string {
  return Array.from(
    { length: 6 },
    () => ALIAS_CHARACTERS[randomInt(0, ALIAS_CHARACTERS.length)],
  ).join("");
}

async function newAccount(
  tx: Db,
  role: "advertiser" | "creator",
): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4c-02-${id}@example.test`}, now(), 'FR', 'fr',
            'L4C 02 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  accounts.push(id);
  return id;
}

async function newPair(tx: Db): Promise<Pair> {
  const brand = await newAccount(tx, "advertiser");
  const creator = await newAccount(tx, "creator");
  const tradingName = `L4C Trading ${brand.slice(0, 8)}`;
  const alias = randomAlias();
  await tx`
    insert into profiles.advertiser_profiles (account_id, legal_name)
    values (${brand}, ${tradingName})`;
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${creator}, ${alias}, 'FR')`;
  return { brand, creator, tradingName, alias };
}

let sequence = randomInt(0, 900000);

function nextReference(): string {
  sequence += 1;
  return `MER-2096-${String(sequence % 1000000).padStart(6, "0")}`;
}

/** A pending entry created `minutes` after the start of the window; overdue when `overdue`. */
async function newEntry(
  tx: Db,
  pair: Pair,
  origin: Origin,
  minutes: number,
  overdue = false,
): Promise<string> {
  const created = new Date(base.getTime() + minutes * 60_000);
  const [row] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, advertiser_account_id, creator_account_id, campaign_id,
       advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at, created_at,
       updated_at)
    values (${nextReference()}, ${origin}::matching.introduction_origin, ${pair.brand},
            ${pair.creator},
            case when ${origin} = 'creator_application' then ${CAMPAIGN_IDS.a}::uuid end,
            'FR', 'FR', 'pending_review',
            case when ${overdue}::boolean
                 then ${created}::timestamptz + interval '1 hour'
                 else now() + interval '2 hours' end,
            ${created}::timestamptz, now())
    returning id::text`;
  if (row === undefined) throw new Error("no introduction");
  introductions.push(row.id);
  return row.id;
}

async function newSubmission(
  tx: Db,
  introduction: string,
  pair: Pair,
  origin: Origin,
): Promise<string> {
  const applies = origin === "creator_application";
  const [terms] = await tx<{ id: string }[]>`
    select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
  if (terms === undefined) throw new Error("no CGU version in force");
  const [row] = await tx<{ id: string }[]>`
    insert into matching.interest_submissions
      (introduction_id, submitted_by_account_id, submitted_by_role, kind, campaign_id, attempt_no,
       pitch, concept, accepts_gift, available_on_period, terms_version_id)
    values (${introduction}, ${applies ? pair.creator : pair.brand},
            ${applies ? "creator" : "advertiser"}, ${origin},
            ${applies ? CAMPAIGN_IDS.a : null}, ${applies ? 1 : null}, ${PITCH},
            ${applies ? CONCEPT : null}, ${applies ? true : null}, ${applies ? true : null},
            ${terms.id})
    returning id::text`;
  if (row === undefined) throw new Error("no submission");
  return row.id;
}

beforeAll(async () => {
  await testDataSet();
  kit = await openReviewKit();
  agent = await kit.newInternal("agent", "Alix");
  otherAgent = await kit.newInternal("agent", "Basile");
  ownerAgent = await kit.newInternal("agent", "Capucine");
  admin = await kit.newInternal("admin", "Dorian");
  // a window of its own, in the past: the period filter isolates this file's entries
  base = new Date(
    Date.UTC(2003, 0, 1) + randomInt(0, 6000) * 86_400_000 + 3_600_000,
  );
  window = {
    from: base.toISOString(),
    to: new Date(base.getTime() + 3_600_000).toISOString(),
  };
  await localSuperuser().begin(async (tx) => {
    const contactPair = await newPair(tx);
    const contactId = await newEntry(
      tx,
      contactPair,
      "brand_contact_request",
      10,
    );
    contact = {
      id: contactId,
      pair: contactPair,
      submission: await newSubmission(
        tx,
        contactId,
        contactPair,
        "brand_contact_request",
      ),
    };
    const applicationPair = await newPair(tx);
    const applicationId = await newEntry(
      tx,
      applicationPair,
      "creator_application",
      20,
      true,
    );
    application = {
      id: applicationId,
      pair: applicationPair,
      submission: await newSubmission(
        tx,
        applicationId,
        applicationPair,
        "creator_application",
      ),
    };
    const maskedPair = await newPair(tx);
    masked = {
      id: await newEntry(tx, maskedPair, "brand_contact_request", 30),
      pair: maskedPair,
    };
    await tx`
      update identity.accounts set owner_agent_id = ${ownerAgent.accountId}
       where id = ${maskedPair.brand}`;
    const ratedPair = await newPair(tx);
    rated = {
      id: await newEntry(tx, ratedPair, "brand_contact_request", 40),
      pair: ratedPair,
    };
  });
});

afterAll(async () => {
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    await tx`
      update identity.accounts set owner_agent_id = null where id = any(${accounts}::uuid[])`;
    await tx`
      delete from matching.interest_submission_formats
       where submission_id in (select id from matching.interest_submissions
                                where introduction_id = any(${introductions}::uuid[]))`;
    await tx`
      delete from matching.interest_submissions where introduction_id = any(${introductions}::uuid[])`;
    await tx`delete from matching.introductions where id = any(${introductions}::uuid[])`;
  });
  await kit?.close();
});

describe("L4C-02 the list serves an alias, a trading name and a title, never an identity (fiche invariant 5; L4C-L1)", () => {
  it("serves rows of exact keys, overdue first, no-store, no party's account id, real name nor pseudonym", async () => {
    const response = await call("GET", query(), agent.session);
    expect(response.statusCode, response.body).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    const page = response.json<Page>();
    expect(Object.keys(page).sort()).toEqual(["asOf", "items", "nextCursor"]);
    expect(page.items.map((item) => item.id)).toEqual([
      application.id,
      contact.id,
      masked.id,
      rated.id,
    ]);
    for (const item of page.items) {
      expect(Object.keys(item).sort()).toEqual(ROW_KEYS);
    }
    const [first, second] = page.items as [Row, Row];
    expect(first).toMatchObject({
      origin: "creator_application",
      tradingName: application.pair.tradingName,
      creatorAlias: application.pair.alias,
      overdue: true,
      claim: { holder: null, claimExpiresAt: null, heldByCaller: false },
    });
    expect(second).toMatchObject({ overdue: false });
    for (const pair of [
      application.pair,
      contact.pair,
      masked.pair,
      rated.pair,
    ]) {
      expect(response.body).not.toContain(pair.brand);
      expect(response.body).not.toContain(pair.creator);
    }
    expect(response.body).not.toContain("L4C 02 Person");
    expect(response.body).not.toContain("@example");
    expectNoAmountKey(page);
  });

  it("filters by origin, by delay and by holder, pages after a cursor, refuses a cursor that is no row", async () => {
    expect(
      (
        await listed(agent.session, { origin: "creator_application" })
      ).items.map((item) => item.id),
    ).toEqual([application.id]);
    expect(
      (await listed(agent.session, { overdue: "true" })).items.map(
        (item) => item.id,
      ),
    ).toEqual([application.id]);
    expect(
      (await listed(agent.session, { cursor: application.id })).items.map(
        (item) => item.id,
      ),
    ).toEqual([contact.id, masked.id, rated.id]);
    expect(
      (await listed(agent.session, { holder: "me" })).items.map(
        (item) => item.id,
      ),
    ).toEqual([]);
    const bad = await call("POST", `${PATH}/search`, agent.session, {
      ...window,
      cursor: "not-a-row",
    });
    expect(bad.statusCode).toBe(400);
    expect(issuesOf(bad)).toEqual([
      { path: "cursor", issue: "invalid_cursor" },
    ]);
    const reversed = await call("POST", `${PATH}/search`, agent.session, {
      from: window.to,
      to: window.from,
    });
    expect(reversed.statusCode).toBe(400);
  });

  it("journals no reading of the list (L4C-L1)", async () => {
    await listed(agent.session);
    for (const id of [application.id, contact.id, masked.id, rated.id]) {
      expect(await kit.register(id, "introduction.reviewed")).toEqual([]);
    }
  });
});

describe("L4C-02 TM3.1 two agents, one entry: one claims, the other reads, his gestures refused (fiche invariants 1, 2)", () => {
  it("claims for one and serves the other read-only with the holder and his time; the second's gestures are 409", async () => {
    const [one, two] = await Promise.all([
      open(agent.session, contact.id),
      open(otherAgent.session, contact.id),
    ]);
    expect(one.statusCode, one.body).toBe(200);
    expect(two.statusCode, two.body).toBe(200);
    expect(one.headers["cache-control"]).toBe("no-store");
    const outcomes = [one.json<Opened>(), two.json<Opened>()];
    expect(outcomes.map((item) => item.outcome).sort()).toEqual([
      "claimed",
      "read_only",
    ]);
    const claimed = outcomes.find(
      (item) => item.outcome === "claimed",
    ) as Opened;
    const reader = outcomes.find(
      (item) => item.outcome === "read_only",
    ) as Opened;
    const holder =
      claimed.holder?.accountId === agent.accountId ? agent : otherAgent;
    const colleague = holder === agent ? otherAgent : agent;
    expect(reader.holder).toEqual({
      accountId: holder.accountId,
      displayName: holder.name,
    });
    expect(reader.claimedAt).toBe(claimed.claimedAt);
    expect(reader.claimedAt).not.toBeNull();
    expect(reader.case?.id).toBe(contact.id);
    // the holder alone releases and extends
    for (const route of ["release", "extend"] as const) {
      const refused = await call(
        "POST",
        `${PATH}/${contact.id}/${route}`,
        colleague.session,
      );
      expect(refused.statusCode, route).toBe(409);
      const issues = issuesOf(refused);
      expect(issues.slice(0, 2)).toEqual([
        { path: "claim", issue: "held_by_other" },
        { path: "claim.holder", issue: holder.name },
      ]);
    }
    // one line `introduction.reviewed` per opening, each by its reader
    const lines = await kit.register(contact.id, "introduction.reviewed");
    expect(lines.map((line) => line.actor).sort()).toEqual(
      [agent.accountId, otherAgent.accountId].sort(),
    );
    // the list names the holder to both, "mine" to the holder alone
    const mine = await listed(holder.session, { holder: "me" });
    expect(mine.items.map((item) => item.id)).toEqual([contact.id]);
    expect(mine.items[0]?.claim.heldByCaller).toBe(true);
    const free = await listed(colleague.session, { holder: "free" });
    expect(free.items.map((item) => item.id)).not.toContain(contact.id);
    // the holder takes the delay again, then gives the entry back with a comment
    const extended = await call(
      "POST",
      `${PATH}/${contact.id}/extend`,
      holder.session,
    );
    expect(extended.statusCode, extended.body).toBe(200);
    const released = await call(
      "POST",
      `${PATH}/${contact.id}/release`,
      holder.session,
      { comment: "Je rends la main : absent demain." },
    );
    expect(released.statusCode, released.body).toBe(200);
    expect(released.json()).toEqual({ released: true });
    const again = await call(
      "POST",
      `${PATH}/${contact.id}/release`,
      holder.session,
    );
    expect(again.statusCode).toBe(409);
    expect(issuesOf(again)[0]).toEqual({
      path: "claim",
      issue: "claim_not_held",
    });
  });
});

describe("L4C-02 the case file serves the member's words raw, their contact details signalled (fiche invariant 10)", () => {
  it("serves the pitch and the concept unmodified, a direct_contact alert on the pitch", async () => {
    const response = await open(agent.session, application.id);
    expect(response.statusCode, response.body).toBe(200);
    const opened = response.json<Opened>();
    expect(opened.outcome).toBe("claimed");
    expect(opened.holder).toEqual({
      accountId: agent.accountId,
      displayName: "Alix",
    });
    const file = opened.case;
    expect(file).not.toBeNull();
    expect(file?.origin).toBe("creator_application");
    expect(file?.advertiser.tradingName).toBe(application.pair.tradingName);
    expect(file?.creator.alias).toBe(application.pair.alias);
    expect(file?.submissions).toHaveLength(1);
    expect(file?.submissions[0]).toMatchObject({
      id: application.submission,
      side: "creator",
      pitch: PITCH,
      concept: CONCEPT,
    });
    expect(
      file?.alerts.filter((alert) => alert.code === "direct_contact"),
    ).toEqual([
      expect.objectContaining({
        submissionId: application.submission,
        field: "pitch",
      }),
    ]);
    expectNoAmountKey(opened);
    expect(openIntroductionResponseSchema.safeParse(opened).success).toBe(true);
    expect(
      await kit.register(application.id, "introduction.reviewed"),
    ).toHaveLength(1);
  });

  it("lets an administrator force the release by a reason, the holder named; an agent gets a 404", async () => {
    const byAgent = await call(
      "POST",
      `${PATH}/${application.id}/force-release`,
      otherAgent.session,
      { reasonCode: "holder_absent" },
    );
    expect(byAgent.statusCode).toBe(404);
    const forced = await call(
      "POST",
      `${PATH}/${application.id}/force-release`,
      admin.session,
      { reasonCode: "holder_absent" },
    );
    expect(forced.statusCode, forced.body).toBe(200);
    expect(forced.json()).toEqual({
      released: true,
      holder: { accountId: agent.accountId, displayName: "Alix" },
    });
    const release = await call(
      "POST",
      `${PATH}/${application.id}/release`,
      agent.session,
    );
    expect(release.statusCode).toBe(409);
    expect(issuesOf(release)[0]).toEqual({
      path: "claim",
      issue: "claim_not_held",
    });
  });
});

describe("L4C-02 13 RG35: the agent who holds a party's account sees the entry nowhere (fiche invariant 3)", () => {
  it("leaves the entry out of his list and his counters, answers 404 on every route as for an unknown entry", async () => {
    const others = await listed(agent.session);
    expect(others.items.map((item) => item.id)).toContain(masked.id);
    const own = await listed(ownerAgent.session);
    expect(own.items.map((item) => item.id)).not.toContain(masked.id);
    const counters = async (session: string) => {
      const response = await call("GET", `${PATH}/counters`, session);
      expect(response.statusCode, response.body).toBe(200);
      return response.json<{ pending: number }>().pending;
    };
    expect(await counters(ownerAgent.session)).toBe(
      (await counters(agent.session)) - 1,
    );
    for (const id of [masked.id, NIL]) {
      for (const [route, body] of [
        ["open", undefined],
        ["release", undefined],
        ["extend", undefined],
      ] as const) {
        const refused = await call(
          "POST",
          `${PATH}/${id}/${route}`,
          ownerAgent.session,
          body,
        );
        expect(refused.statusCode, `${route} ${id} ${refused.body}`).toBe(404);
        expect(refused.json<{ error: { code: string } }>().error.code).toBe(
          "not_found",
        );
      }
    }
    expect(await kit.register(masked.id, "introduction.reviewed")).toEqual([]);
  });
});

describe("L4C-02 counters, measures and alerts AL1 to AL3 (fiche invariant 9; 15 RG107, §F)", () => {
  it("counts the queue on its delay policy, the team measures for an administrator alone", async () => {
    const counters = await call("GET", `${PATH}/counters`, agent.session);
    expect(counters.statusCode, counters.body).toBe(200);
    const body = counters.json<{ queue: string; pending: number }>();
    expect(body.queue).toBe("introductions");
    expect(body.pending).toBeGreaterThanOrEqual(3);
    expect(
      introductionQueueCountersResponseSchema.safeParse(body).success,
    ).toBe(true);
    const mine = await call("GET", `${PATH}/measures`, agent.session);
    expect(mine.statusCode, mine.body).toBe(200);
    expect(mine.json<{ team: unknown }>().team).toBeNull();
    const team = await call("GET", `${PATH}/measures`, admin.session);
    expect(team.statusCode, team.body).toBe(200);
    expect(team.json<{ team: unknown }>().team).not.toBeNull();
    for (const response of [counters, mine, team]) {
      expect(response.headers["cache-control"]).toBe("no-store");
      expectNoAmountKey(response.json());
    }
  });

  it("raises AL1 for an entry never claimed past the target, for agents and administrators", async () => {
    for (const internal of [agent, admin]) {
      const response = await call("GET", "/v1/bo/alerts", internal.session);
      expect(response.statusCode, response.body).toBe(200);
      const alerts = response.json<{
        alerts: { code: string; cause: string; count: number }[];
      }>().alerts;
      expect(alerts).toContainEqual(
        expect.objectContaining({
          code: "AL1",
          cause: "introduction_never_claimed",
        }),
      );
    }
  });
});

describe("L4C-02 T15: the rate of the list and of the opening, a member kept out (fiche invariant 12)", () => {
  it("T15.3: a member gets a 401 on the backoffice surface, the 404 of a route that does not exist on the web's", async () => {
    const member = await kit.memberSession();
    const backoffice = await call("GET", query(), member);
    expect(backoffice.statusCode).toBe(401);
    const web = await call("GET", query(), null, undefined, { surface: "web" });
    expect(web.statusCode).toBe(404);
  });

  it("T15.4: past the bound of an address, the opening is refused before the session while another address passes", async () => {
    const fixed = new Date(Math.floor(Date.now() / 60_000) * 60_000 + 1_000);
    const bounded = kit.fx.server({ now: () => fixed });
    const limit =
      MEMBER_ROUTE_ADDRESS_RATES["POST /v1/bo/introductions/:id/open"];
    const bounder = await kit.newInternal("agent", "Eloi");
    const target = `${PATH}/${rated.id}/open`;
    for (let index = 0; index < limit; index += 1) {
      const served = await call("POST", target, bounder.session, undefined, {
        address: "203.0.113.7",
        target: bounded,
      });
      expect(served.statusCode, `call ${index}`).toBe(200);
    }
    const refused = await call("POST", target, otherAgent.session, undefined, {
      address: "203.0.113.7",
      target: bounded,
    });
    expect(refused.statusCode).toBe(429);
    const retryAfter = Number(refused.headers["retry-after"]);
    expect(retryAfter).toBeGreaterThanOrEqual(1);
    expect(retryAfter).toBeLessThanOrEqual(60);
    expect(refused.body).not.toContain(rated.pair.tradingName);
    const other = await call("POST", target, bounder.session, undefined, {
      address: "203.0.113.8",
      target: bounded,
    });
    expect(other.statusCode, other.body).toBe(200);
    // the address refused before the session: nothing journaled for the second agent
    expect(
      (
        await kit.register(
          otherAgent.accountId,
          "introductions.queue_rate_limited",
        )
      ).length,
    ).toBe(0);
  });

  it("T15.2, T15.5: past the openings of the account, every address gets 429 and the refusal is journaled with the account", async () => {
    const reader = await kit.newInternal("agent", "Fanny");
    const target = `${PATH}/${rated.id}/open`;
    for (let index = 0; index < 60; index += 1) {
      const served = await call("POST", target, reader.session);
      expect(served.statusCode, `call ${index}`).toBe(200);
    }
    const refused = await call("POST", target, reader.session);
    expect(refused.statusCode).toBe(429);
    expect(refused.headers["cache-control"]).toBe("no-store");
    const retryAfter = Number(refused.headers["retry-after"]);
    expect(retryAfter).toBeGreaterThanOrEqual(1);
    expect(retryAfter).toBeLessThanOrEqual(900);
    expect(refused.body).not.toContain(rated.pair.tradingName);
    const lines = await kit.register(
      reader.accountId,
      "introductions.queue_rate_limited",
    );
    expect(lines).toEqual([
      {
        event: "introductions.queue_rate_limited",
        actor: reader.accountId,
        payload: { action: "open" },
      },
    ]);
    // the list keeps its own bucket
    const page = await call("GET", query(), reader.session);
    expect(page.statusCode, page.body).toBe(200);
  });
});

describe("L4C-fix-4 T15: the list of queue 8 is bounded to the 429, by address and by account (L4CT-1; fiche invariants 4, 12)", () => {
  const LISTS: [
    string,
    (
      session: string,
      address: string,
      target: Server,
    ) => Promise<LightMyRequestResponse>,
  ][] = [
    [
      "GET /v1/bo/introductions",
      (session, address, target) =>
        call("GET", query(), session, undefined, { address, target }),
    ],
    [
      "POST /v1/bo/introductions/search",
      (session, address, target) =>
        call(
          "POST",
          `${PATH}/search`,
          session,
          { ...window },
          { address, target },
        ),
    ],
  ];

  it("T15.4: past the bound of an address, each list route is refused before the session while another address passes", async () => {
    const fixed = new Date(Math.floor(Date.now() / 60_000) * 60_000 + 1_000);
    const bounded = kit.fx.server({ now: () => fixed });
    for (const [index, [route, listOf]] of LISTS.entries()) {
      const limit =
        MEMBER_ROUTE_ADDRESS_RATES[
          route as keyof typeof MEMBER_ROUTE_ADDRESS_RATES
        ];
      expect(limit, route).toBe(60);
      const bounder = await kit.newInternal("agent", `Lister${index}`);
      const bystander = await kit.newInternal("agent", `Bystander${index}`);
      const crowded = `203.0.113.${20 + index}`;
      for (let count = 0; count < limit; count += 1) {
        const served = await listOf(bounder.session, crowded, bounded);
        expect(served.statusCode, `${route} call ${count}`).toBe(200);
      }
      const refused = await listOf(bystander.session, crowded, bounded);
      expect(refused.statusCode, route).toBe(429);
      const retryAfter = Number(refused.headers["retry-after"]);
      expect(retryAfter).toBeGreaterThanOrEqual(1);
      expect(retryAfter).toBeLessThanOrEqual(60);
      const other = await listOf(
        bounder.session,
        `203.0.113.${30 + index}`,
        bounded,
      );
      expect(other.statusCode, other.body).toBe(200);
      // refused before the session: nothing journaled for the second agent
      expect(
        (
          await kit.register(
            bystander.accountId,
            "introductions.queue_rate_limited",
          )
        ).length,
      ).toBe(0);
    }
  });

  it("T15.2, T15.5: past the 120 lists of the account, every address and both list routes get 429 and the refusal is journaled with the account", async () => {
    const reader = await kit.newInternal("agent", "Gilles");
    const fresh = (): string => nextAddress();
    // 60 on the GET and 60 on the search share the bucket of the account, 120 in all
    for (let index = 0; index < 60; index += 1) {
      const [, listOf] = LISTS[0] as (typeof LISTS)[number];
      const served = await listOf(reader.session, fresh(), kit.server);
      expect(served.statusCode, `GET ${index}`).toBe(200);
      const [, search] = LISTS[1] as (typeof LISTS)[number];
      const found = await search(reader.session, fresh(), kit.server);
      expect(found.statusCode, `search ${index}`).toBe(200);
    }
    for (const [route, listOf] of LISTS) {
      const refused = await listOf(reader.session, fresh(), kit.server);
      expect(refused.statusCode, route).toBe(429);
      expect(refused.headers["cache-control"]).toBe("no-store");
      const retryAfter = Number(refused.headers["retry-after"]);
      expect(retryAfter).toBeGreaterThanOrEqual(1);
      expect(retryAfter).toBeLessThanOrEqual(900);
      expect(refused.body).not.toContain(rated.pair.tradingName);
    }
    const lines = await kit.register(
      reader.accountId,
      "introductions.queue_rate_limited",
    );
    expect(lines).toEqual([
      {
        event: "introductions.queue_rate_limited",
        actor: reader.accountId,
        payload: { action: "list" },
      },
      {
        event: "introductions.queue_rate_limited",
        actor: reader.accountId,
        payload: { action: "list" },
      },
    ]);
    // the opening keeps its own bucket
    const opened = await call(
      "POST",
      `${PATH}/${rated.id}/open`,
      reader.session,
    );
    expect(opened.statusCode, opened.body).toBe(200);
  });
});

describe("L4C-02 T16: no schema of queue 8 names an amount, a price, a rate or a budget (D48, D78)", () => {
  it("holds no such key in the JSON Schema of any request or answer", () => {
    for (const schema of [
      introductionQueueQuerySchema,
      introductionQueueResponseSchema,
      introductionQueueCountersResponseSchema,
      introductionQueueMeasuresResponseSchema,
      openIntroductionResponseSchema,
      releaseIntroductionRequestSchema,
    ]) {
      expectNoAmountKey(
        z.toJSONSchema(schema as z.ZodType, {
          io: "output",
          unrepresentable: "any",
        }),
      );
    }
  });
});
