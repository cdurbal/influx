// RUD commit 04 — RUD-T07 (the reads of E13) and RUD-T04.1 to RUD-T04.5 (jalons/rud/04.md; modele-archi.md
// §4 E13-Q01 to Q03; modele-secu.md S-1, S-7, S-9, §5; D82; 10 RG77, RG78; 18 TM12, T14), through
// fastify.inject(), straight to apps/api, as an agent and an administrator of a backoffice session in aal2:
//   POST /v1/bo/creator-search              each row gains the headline, the topics and the cover of the
//                                           storefront: the first approved visual of a PUBLISHED one, its id
//                                           and sides, never its key nor its caption; the journal of the
//                                           search is unchanged (one line, one impression per row, RG78);
//   POST /v1/bo/campaigns/linkable/search   the admitted campaigns by the trading name of their brand, `%`
//                                           and `_` taken literally, by cursor; each one the door accepts,
//                                           a draft, a rejected or an erased one absent (S-9); never the
//                                           registered name (S-7) nor a budget;
//   GET  /v1/bo/agents                      the first names of the active team, neither the break-glass
//                                           account nor an inactive one; no address, role nor state.
// The fixtures are COMMITTED (campaign-review-kit, creator-search-kit, open-campaigns-kit) and removed with
// the file; the trading names are written by the local superuser with the triggers out of the way.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  answer,
  issuesOf,
  openReviewKit,
  type Internal,
  type ReviewKit,
} from "./campaign-review-kit.ts";
import {
  closeSearch,
  HERE,
  keysOf,
  openSearch,
  searchableCreator,
  storedVisual,
  type SearchCreator,
  type StoredVisual,
} from "./creator-search-kit.ts";
import {
  brandCampaign,
  memoryStore,
  publishedBrand,
  type FixtureCampaign,
  type PublishedBrand,
} from "./open-campaigns-kit.ts";
import { letterName, localSuperuser, testDataSet } from "./support.ts";

const URL_IDENTIFIED = "/v1/bo/creator-search";
const URL_LINKABLE = "/v1/bo/campaigns/linkable/search";
const URL_AGENTS = "/v1/bo/agents";
const WEB_COOKIE = "__Host-influx-session";

let kit: ReviewKit;
let agent: Internal;
let admin: Internal;
let breakGlass: Internal;
let inactive: Internal;
/** Whether this file made `breakGlass` the break-glass account (unique in the base), to undo it. */
let breakGlassSet = false;
let brand: PublishedBrand;
let literalBrand: PublishedBrand;
let tradingName: string;
let literalName: string;
/** A published storefront with a headline, three topics and two approved visuals placed 2 then 1. */
let shown: SearchCreator;
let firstVisual: StoredVisual;
let secondVisual: StoredVisual;
let rejectedVisual: StoredVisual;
/** A published storefront without any visual. */
let bare: SearchCreator;
/** A storefront back under review, an approved visual kept: no cover. */
let unpublished: SearchCreator;
let unpublishedVisual: StoredVisual;
const campaigns: Record<string, FixtureCampaign> = {};
let literalCampaign: FixtureCampaign;

const CAPTION = `RUD04 caption ${letterName(randomUUID().slice(0, 8))}`;
const HEADLINE = `RUD04 headline ${letterName(randomUUID().slice(0, 8))}`;

type Row = Record<string, unknown> & {
  accountId: string;
  headline: string | null;
  topics: { primary: string | null; secondary: string[] };
  coverVisual: { id: string; width: number; height: number } | null;
};
type Page = { total: number; rows: Row[] };
type Linkable = {
  campaignId: string;
  title: string | null;
  status: string;
  brandName: string | null;
  advertiserAccountId: string;
};
type LinkablePage = { items: Linkable[]; nextCursor: string | null };

function search(session: string | null, body: object) {
  return kit.bo("POST", URL_IDENTIFIED, session, body);
}

function linkable(session: string | null, body: object) {
  return kit.bo("POST", URL_LINKABLE, session, body);
}

/** The trading name of a brand (`advertiser_profiles.legal_name`), written past the triggers. */
async function nameBrand(who: PublishedBrand, name: string): Promise<void> {
  await localSuperuser().begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    await tx`
      update profiles.advertiser_profiles set legal_name = ${name}
       where account_id = ${who.accountId}`;
  });
}

/** The lines of the search journal of an internal account and their impressions. */
async function journalOf(who: Internal) {
  return kit.fx.migration<{ outcome: string; impressions: number }[]>`
    select q.outcome,
           (select count(*)::int from search.search_impressions i
             where i.search_query_id = q.id) as impressions
      from search.search_queries q
     where q.account_id = ${who.accountId}
     order by q.created_at`;
}

beforeAll(async () => {
  await testDataSet();
  kit = await openReviewKit();
  await openSearch(kit.fx);
  const tag = letterName(randomUUID().slice(0, 8));
  agent = await kit.newInternal("agent", `Anaelle${tag}`);
  admin = await kit.newInternal("admin", `Bastien${tag}`);
  breakGlass = await kit.newInternal("admin", `Brigitte${tag}`);
  inactive = await kit.newInternal("agent", `Ines${tag}`);
  await kit.fx.migration`
    update identity.agent_profiles
       set is_active = false, deactivated_at = now(), deactivated_by_account_id = ${admin.accountId}
     where account_id = ${inactive.accountId}`;
  // the break-glass account is unique in the base: this file names its own unless one already exists
  const [set] = await kit.fx.migration<{ account_id: string }[]>`
    update identity.agent_profiles set is_break_glass = true
     where account_id = ${breakGlass.accountId}
       and not exists (select 1 from identity.agent_profiles where is_break_glass)
     returning account_id::text`;
  breakGlassSet = set !== undefined;

  brand = await publishedBrand(kit.fx, kit.server);
  literalBrand = await publishedBrand(kit.fx, kit.server);
  tradingName = `RUD04 Maison ${tag}`;
  literalName = `RUD04 Lit%eral_Brand ${tag}`;
  await nameBrand(brand, tradingName);
  await nameBrand(literalBrand, literalName);
  for (const state of [
    "published",
    "paused",
    "closed",
    "pending_review",
    "draft",
    "rejected",
  ] as const) {
    campaigns[state] = await brandCampaign(kit.fx, kit.server, brand, {
      state,
    });
  }
  campaigns.erased = await brandCampaign(kit.fx, kit.server, brand, {
    state: "closed",
  });
  await kit.fx.migration`
    update campaigns.campaigns set erased_at = now() where id = ${campaigns.erased.id}`;
  literalCampaign = await brandCampaign(kit.fx, kit.server, literalBrand);

  const store = memoryStore();
  shown = await searchableCreator(kit.fx, { topic: "food" });
  await kit.fx.migration`
    update profiles.creator_public_profiles set headline = ${HEADLINE}
     where account_id = ${shown.accountId}`;
  await kit.fx.migration`
    insert into profiles.creator_topics (account_id, slot, topic_code)
    values (${shown.accountId}, 2, 'beauty'), (${shown.accountId}, 1, 'travel')`;
  secondVisual = await storedVisual(
    kit.fx,
    store,
    shown,
    "approved",
    2,
    CAPTION,
  );
  firstVisual = await storedVisual(
    kit.fx,
    store,
    shown,
    "approved",
    1,
    CAPTION,
  );
  rejectedVisual = await storedVisual(
    kit.fx,
    store,
    shown,
    "rejected",
    null,
    CAPTION,
  );
  bare = await searchableCreator(kit.fx);
  unpublished = await searchableCreator(kit.fx);
  unpublishedVisual = await storedVisual(
    kit.fx,
    store,
    unpublished,
    "approved",
    1,
    CAPTION,
  );
  await kit.fx.migration`
    update profiles.creator_public_profiles set status = 'pending_review'
     where account_id = ${unpublished.accountId}`;
});

afterAll(async () => {
  const actors = [agent, admin].map((who) => who.accountId);
  await kit.fx.migration.begin(async (tx) => {
    const queries = tx`
      select q.id from search.search_queries q where q.account_id = any(${actors}::uuid[])`;
    await tx`delete from search.impression_reasons where search_query_id in (${queries})`;
    await tx`delete from search.search_impressions where search_query_id in (${queries})`;
    await tx`delete from search.search_queries where account_id = any(${actors}::uuid[])`;
  });
  if (breakGlassSet) {
    await kit.fx.migration`
      update identity.agent_profiles set is_break_glass = false
       where account_id = ${breakGlass.accountId}`;
  }
  // an erased campaign stays closed: the kit puts its campaigns back to draft before removing them
  await kit.fx.migration`
    update campaigns.campaigns set erased_at = null where id = ${campaigns.erased?.id ?? null}`;
  await closeSearch(kit.fx);
  await kit.close();
});

describe("RUD-T07 E13-Q01: a card holds the headline, the topics and the cover of the storefront (RUD-T04.1, T04.2, T04.5)", () => {
  it("serves the first approved visual by its place, its sides only, the live headline and the topics in their order", async () => {
    const response = await search(agent.session, { filters: HERE });
    expect(response.statusCode, response.body).toBe(200);
    const page = response.json() as Page;
    const row = page.rows.find((found) => found.accountId === shown.accountId);
    expect(row).toMatchObject({
      headline: HEADLINE,
      topics: { primary: "food", secondary: ["travel", "beauty"] },
      coverVisual: { id: firstVisual.id, width: 640, height: 480 },
    });
    expect(Object.keys(row?.coverVisual ?? {}).sort()).toEqual([
      "height",
      "id",
      "width",
    ]);
    const plain = page.rows.find((found) => found.accountId === bare.accountId);
    expect(plain).toMatchObject({
      headline: null,
      topics: { primary: "pets", secondary: [] },
      coverVisual: null,
    });
    // RUD-T04.1: never a key, a caption nor another visual, at any depth of the raw answer
    for (const value of [
      firstVisual.objectKey,
      secondVisual.objectKey,
      rejectedVisual.objectKey,
      unpublishedVisual.objectKey,
      secondVisual.id,
      rejectedVisual.id,
      CAPTION,
    ]) {
      expect(response.body).not.toContain(value);
    }
    for (const key of ["objectKey", "object_key", "caption", "url"]) {
      expect(keysOf(page), key).not.toContain(key);
    }
  });

  it("gives no cover to a storefront that is not published, an approved visual kept; its bytes stay refused in the search's context", async () => {
    const response = await search(agent.session, {
      filters: { ...HERE, G2: ["pending_review"] },
    });
    expect(response.statusCode, response.body).toBe(200);
    const row = (response.json() as Page).rows.find(
      (found) => found.accountId === unpublished.accountId,
    );
    expect(row?.status).toBe("pending_review");
    expect(row?.coverVisual).toBeNull();
    expect(response.body).not.toContain(unpublishedVisual.id);
    const unknown = answer(
      await kit.bo(
        "GET",
        `/v1/bo/creators/${unpublished.accountId}/visuals/${randomUUID()}?context=identified_search`,
        agent.session,
      ),
    );
    const refused = answer(
      await kit.bo(
        "GET",
        `/v1/bo/creators/${unpublished.accountId}/visuals/${unpublishedVisual.id}?context=identified_search`,
        agent.session,
      ),
    );
    expect(refused.status).toBe(404);
    expect(refused).toEqual(unknown);
  });

  it("reads the cards of the page alone: an empty page serves nothing more, and the journal keeps one line and one impression per row (RG78)", async () => {
    const before = await journalOf(admin);
    const empty = await search(admin.session, {
      filters: { ...HERE, G2: ["rejected"] },
    });
    expect(empty.statusCode, empty.body).toBe(200);
    expect(empty.json()).toMatchObject({ total: 0, rows: [] });
    const served = await search(admin.session, { filters: HERE });
    const page = served.json() as Page;
    expect(page.rows.length).toBeGreaterThanOrEqual(2);
    const after = await journalOf(admin);
    expect(after.slice(before.length)).toEqual([
      { outcome: "served", impressions: 0 },
      { outcome: "served", impressions: page.rows.length },
    ]);
  });
});

describe("RUD-T07 E13-Q02: the campaigns « Liée à » may name (RUD-T04.3; S-7, S-9)", () => {
  it("serves the admitted campaigns of the brand by its trading name, never a draft, a rejected nor an erased one, nor a budget or the registered name", async () => {
    const response = await linkable(agent.session, { brand: tradingName });
    expect(response.statusCode, response.body).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    const page = response.json() as LinkablePage;
    expect(Object.keys(page).sort()).toEqual(["items", "nextCursor"]);
    expect(page.nextCursor).toBeNull();
    expect(page.items.map((item) => item.campaignId).sort()).toEqual(
      [
        campaigns.published?.id,
        campaigns.paused?.id,
        campaigns.closed?.id,
        campaigns.pending_review?.id,
      ].sort(),
    );
    for (const item of page.items) {
      expect(Object.keys(item).sort()).toEqual([
        "advertiserAccountId",
        "brandName",
        "campaignId",
        "status",
        "title",
      ]);
      expect(item).toMatchObject({
        brandName: tradingName,
        advertiserAccountId: brand.accountId,
      });
    }
    expect(
      Object.fromEntries(
        page.items.map((item) => [item.campaignId, item.status]),
      ),
    ).toEqual({
      [campaigns.published?.id ?? ""]: "published",
      [campaigns.paused?.id ?? ""]: "paused",
      [campaigns.closed?.id ?? ""]: "closed",
      [campaigns.pending_review?.id ?? ""]: "pending_review",
    });
    // S-7 and D78: neither the registered name, a contact, the internal reference nor an amount
    const registered = brand.markers.filter((marker) =>
      ["registered name", "registration number", "contact e-mail"].includes(
        marker.name,
      ),
    );
    for (const marker of [
      ...registered,
      ...Object.values(campaigns).flatMap((campaign) => campaign.markers),
    ]) {
      expect(response.body, marker.name).not.toContain(marker.value);
    }
  });

  it("S-9: every campaign it serves is one the identified search accepts; a draft, a rejected and an erased one answer as an unknown campaign", async () => {
    const page = (
      await linkable(agent.session, { brand: tradingName })
    ).json() as LinkablePage;
    for (const item of page.items) {
      const accepted = await search(agent.session, {
        filters: HERE,
        campaignId: item.campaignId,
      });
      expect(accepted.statusCode, item.status).toBe(200);
    }
    const unknown = answer(
      await search(agent.session, { filters: HERE, campaignId: randomUUID() }),
    );
    expect(unknown.status).toBe(404);
    for (const state of ["draft", "rejected", "erased"]) {
      const refused = answer(
        await search(agent.session, {
          filters: HERE,
          campaignId: campaigns[state]?.id,
        }),
      );
      expect(refused, state).toEqual(unknown);
    }
  });

  it("takes `%` and `_` literally, bounds the term to 2 to 80 characters, and pages by a cursor it issued, without a total", async () => {
    const literal = (
      await linkable(admin.session, { brand: "Lit%eral_Brand" })
    ).json() as LinkablePage;
    expect(literal.items.map((item) => item.campaignId)).toEqual([
      literalCampaign.id,
    ]);
    // as wildcards, both would match the brand's trading name; taken literally, nothing
    for (const term of ["Lit_eral", "RUD04%Maison", "Lit%eral%Brand"]) {
      const none = (
        await linkable(admin.session, { brand: term })
      ).json() as LinkablePage;
      expect(none.items, term).toEqual([]);
    }
    for (const body of [
      { brand: "M" },
      { brand: "x".repeat(81) },
      { brand: "  M  " },
      { limit: 51 },
      { limit: 0 },
      { cursor: "forged" },
      { cursor: Buffer.from("2026-01-01|x").toString("base64url") },
      { total: true },
    ]) {
      const refused = await linkable(admin.session, body);
      expect(refused.statusCode, JSON.stringify(body)).toBe(400);
    }
    expect(
      issuesOf(await linkable(admin.session, { cursor: "forged" })),
    ).toEqual([{ path: "cursor", issue: "invalid_cursor" }]);
    const first = (
      await linkable(admin.session, { brand: tradingName, limit: 3 })
    ).json() as LinkablePage;
    expect(first.items).toHaveLength(3);
    expect(first.nextCursor).not.toBeNull();
    const second = (
      await linkable(admin.session, {
        brand: tradingName,
        limit: 3,
        cursor: first.nextCursor,
      })
    ).json() as LinkablePage;
    expect(second.items).toHaveLength(1);
    expect(second.nextCursor).toBeNull();
    expect(
      [...first.items, ...second.items].map((item) => item.campaignId).sort(),
    ).toEqual(
      [
        campaigns.published?.id,
        campaigns.paused?.id,
        campaigns.closed?.id,
        campaigns.pending_review?.id,
      ].sort(),
    );
  });
});

describe("RUD-T07 E13-Q03: the first names of the team for the filter G8 (RUD-T04.4)", () => {
  it("serves the active agents and administrators by first name, never the break-glass account nor an inactive one, an address, a role or a state", async () => {
    for (const who of [agent, admin]) {
      const response = await kit.bo("GET", URL_AGENTS, who.session);
      expect(response.statusCode, response.body).toBe(200);
      expect(response.headers["cache-control"]).toBe("no-store");
      const { agents } = response.json() as {
        agents: { accountId: string; firstName: string | null }[];
      };
      expect(agents.length).toBeLessThanOrEqual(200);
      for (const line of agents) {
        expect(Object.keys(line).sort()).toEqual(["accountId", "firstName"]);
      }
      const ids = agents.map((line) => line.accountId);
      expect(agents).toEqual(
        expect.arrayContaining([
          { accountId: agent.accountId, firstName: agent.name },
          { accountId: admin.accountId, firstName: admin.name },
        ]),
      );
      expect(ids).not.toContain(inactive.accountId);
      const breakGlassIds = await kit.fx.migration<{ id: string }[]>`
        select account_id::text as id from identity.agent_profiles where is_break_glass`;
      expect(breakGlassIds.length).toBeGreaterThan(0);
      for (const row of breakGlassIds) {
        expect(ids).not.toContain(row.id);
      }
      // members are never in it
      expect(ids).not.toContain(brand.accountId);
      expect(ids).not.toContain(shown.accountId);
      // by first name: the order of the base, nulls last
      const names = agents
        .map((line) => line.firstName)
        .filter((name): name is string => name !== null);
      expect(ids.indexOf(agent.accountId)).toBeLessThan(
        ids.indexOf(admin.accountId),
      );
      expect(names.length).toBeGreaterThan(0);
      // neither a role nor a state as a value, nor an address
      for (const marker of ["admin", "agent", "active"]) {
        expect(response.body.includes(`"${marker}"`), marker).toBe(false);
      }
      expect(response.body).not.toContain("@example.test");
    }
  });

  it("refuses a member on both surfaces, as the other routes of the view", async () => {
    const unknownWeb = answer(
      await kit.bo("GET", "/v1/bo/nothing-here", brand.session, undefined, {
        surface: "web",
        cookie: WEB_COOKIE,
      }),
    );
    for (const [method, url, body] of [
      ["GET", URL_AGENTS, undefined],
      ["POST", URL_LINKABLE, {}],
    ] as const) {
      for (const session of [brand.session, shown.session]) {
        expect(
          answer(
            await kit.bo(method, url, session, body, {
              surface: "web",
              cookie: WEB_COOKIE,
            }),
          ),
          url,
        ).toEqual(unknownWeb);
      }
      for (const session of [null, brand.session, await kit.memberSession()]) {
        expect((await kit.bo(method, url, session, body)).statusCode, url).toBe(
          401,
        );
      }
    }
  });
});
