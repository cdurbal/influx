// D129 point 3 — the filters of the creator's feed of open campaigns and their journal line, in the
// base (0425; docs/mvp/11 RG27 C1 to C4, C6, C7; RG29, RG30, RG32, RG33, RG35, RG36 amended; CA11 to
// CA14; D48, D78: C5 suspended, no amount).
//   D129-DB-T1  the door at its new signature: the former two-argument call and {} are the feed
//               unfiltered, its answer gains pageCount; nothing else changes.
//   D129-DB-T2  each criterion on the current snapshot (topics, a deliverable's network or format,
//               audience countries, the nature of the consideration), OR inside, AND between.
//   D129-DB-T3  C7 « campaigns I can apply to »: neither greyed nor with an active application;
//               productSent, the pill « Produit envoyé »: the product sent, whatever the nature.
//   D129-DB-T4  the closed entry: an unknown key, code or shape refused (22023), nothing journaled.
//   D129-DB-T5  the filtered count, the order and the pages; page_cap and rate_limited.
//   D129-DB-T6  RG32: one line of search.search_queries per served page and page_cap (creator,
//               creator_campaign_feed, normalised filters, exact count); its CHECKs; the export.
//   D129-DB-T7  the roles: the door to influx_creator only; no member reads nor writes the journal.
// Each case runs in a rolled-back transaction of the local superuser, which first closes the campaigns
// earlier files left published (the feed reads every published campaign of the base).
import {
  accountIdOf,
  closeStalePublishedCampaigns,
  inRolledBackTransaction,
} from "@influx/test-kit/db";
import { randomUUID } from "node:crypto";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import { civilDateIn } from "./campaign-dates-kit.ts";
import { publishAsInflux } from "./campaign-publication-kit.ts";
import {
  actAsInternal,
  actAsMember,
  localSuperuser,
  migrationRole,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;

const INSUFFICIENT_PRIVILEGE = "42501";
const INVALID_PARAMETER = "22023";
const CHECK_VIOLATION = "23514";

const FEED2 =
  "select search.read_open_campaigns($1::text, $2::integer) as answer";
const FEED =
  "select search.read_open_campaigns($1::text, $2::integer, $3::text::jsonb) as answer";

const agentA = accountIdOf("agent", "a");
const adminA = accountIdOf("admin", "a");
const brandA = accountIdOf("advertiser", "a");

const PITCH = `D129 pitch ${"p".repeat(130)}`;

beforeAll(async () => {
  await testDataSet();
});

function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(localSuperuser(), async (tx) => {
    await closeStalePublishedCampaigns(tx);
    return fn(tx);
  });
}

type Outcome<T> =
  | { outcome: "rows"; rows: T[] }
  | { outcome: "error"; code: string; detail: string | undefined };

async function run<T = Row>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<T>> {
  try {
    const rows = await tx.savepoint((savepoint) =>
      savepoint.unsafe(
        statement,
        parameters.map(
          (value) => value ?? null,
        ) as postgres.ParameterOrJSON<never>[],
      ),
    );
    return { outcome: "rows", rows: [...rows] as T[] };
  } catch (error) {
    const found = error as { code?: string; detail?: string };
    if (found.code === undefined) throw error;
    return { outcome: "error", code: found.code, detail: found.detail };
  }
}

function errorOf(result: Outcome<unknown>): string {
  return result.outcome === "error"
    ? `${result.code} ${result.detail ?? ""}`.trim()
    : "rows";
}

function asCreator<T>(
  tx: Tx,
  account: string,
  fn: () => Promise<T>,
): Promise<T> {
  return actAsMember(
    tx,
    "influx_creator",
    { accountId: account, role: "creator", aal: "aal1" },
    fn,
  );
}

/** The feed as the creator calls it, filtered by `filters` (a JSON text, as apps/api would bind it). */
async function feed(
  tx: Tx,
  creator: string,
  filters: unknown = {},
  sort = "recent",
  page = 1,
): Promise<Row> {
  const result = await asCreator(tx, creator, () =>
    run<{ answer: Row }>(tx, FEED, [sort, page, JSON.stringify(filters)]),
  );
  if (result.outcome === "error") {
    throw new Error(`${result.code} ${result.detail ?? ""}`);
  }
  return result.rows[0]?.answer ?? {};
}

function feedError(
  tx: Tx,
  creator: string,
  filters: string | null,
): Promise<string> {
  return asCreator(tx, creator, async () =>
    errorOf(await run(tx, FEED, ["recent", 1, filters])),
  );
}

function idsOf(page: Row): string[] {
  return ((page.items as Row[] | undefined) ?? []).map((item) =>
    String(item.id),
  );
}

async function setting(tx: Tx, key: string, value: number): Promise<void> {
  await tx`update backoffice.operational_settings set value = to_jsonb(${value}::integer)
            where key = ${key}`;
}

type Line = {
  actor_role: string;
  view_mode: string;
  campaign_id: string | null;
  outcome: string;
  filters: Row;
  sort_code: string;
  facet_config_version: number | null;
  result_count: number;
  page_reached: number;
  blocked_by_k_anonymity: boolean;
};

async function linesOf(tx: Tx, account: string): Promise<Line[]> {
  return tx<Line[]>`
    select actor_role, view_mode, campaign_id::text, outcome, filters, sort_code,
           facet_config_version, result_count, page_reached, blocked_by_k_anonymity
      from search.search_queries
     where account_id = ${account}
     -- one transaction, one now(): ordered by page, then by the text of the filters
     order by created_at, page_reached, filters::text`;
}

async function readsCount(tx: Tx, creator: string): Promise<number> {
  const [row] = await tx<{ n: number }[]>`
    select count(*)::int as n from search.creator_campaign_reads
     where creator_account_id = ${creator}`;
  return row?.n ?? 0;
}

// the fixtures ------------------------------------------------------------------------------------

async function newAccount(
  tx: Tx,
  role: "creator" | "advertiser",
): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`d129-db-${id}@example.test`}, now(), 'FR', 'fr',
            'D129 Person', true, now(), ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

/** A creator whose storefront is published (to apply, D129-DB-T3). */
async function newCreator(tx: Tx): Promise<string> {
  const id = await newAccount(tx, "creator");
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${id}, profiles.new_creator_alias(), 'FR')`;
  await tx`update profiles.creator_public_profiles set status = 'published', published_at = now()
            where account_id = ${id}`;
  return id;
}

/** A brand whose profile is complete and published. */
async function newBrand(tx: Tx): Promise<string> {
  const id = await newAccount(tx, "advertiser");
  await tx`
    insert into profiles.advertiser_profiles
      (account_id, legal_name, primary_sector_code, company_size_band, website_domain, presentation,
       exclusivity_band, collaboration_rhythm, offers_non_monetary, contact_role)
    values (${id}, 'D129 Brand', 'beauty_personal_care', '11_50', 'd129-brand.example',
            'A brand of the D129 tests, which writes its own words.', 'le_3m', 'recurring', true,
            'partnerships_influence')`;
  await tx`insert into profiles.advertiser_target_markets (account_id, slot, country_code)
           values (${id}, 1, 'FR')`;
  await tx`insert into profiles.advertiser_working_languages (account_id, language_code)
           values (${id}, 'fr')`;
  await tx`insert into profiles.advertiser_topics (account_id, slot, topic_code)
           values (${id}, 1, 'beauty')`;
  await tx`insert into profiles.advertiser_networks (account_id, network_code)
           values (${id}, 'instagram')`;
  await tx`insert into profiles.advertiser_formats (account_id, format_code)
           values (${id}, 'instagram_reel')`;
  await tx`insert into profiles.advertiser_audience_countries (account_id, slot, country_code)
           values (${id}, 1, 'FR')`;
  await tx`update profiles.advertiser_profiles set status = 'published' where account_id = ${id}`;
  return id;
}

type CampaignOptions = {
  topics?: string[];
  /** [network, format] per deliverable line. */
  deliverables?: [string, string][];
  countries?: string[];
  kind?: "cash" | "cash_and_gift" | "gift_only" | "affiliate";
  /** Whether the brand sends a product (true by default); a cash kind only when false (0303). */
  productSent?: boolean;
  /** Days from today to the application deadline (10 by default). */
  closeIn?: number;
  publishedAt?: string;
};

/** A complete campaign of `brand`, published as INFLUXX would, with the lists `options` name. */
async function newCampaign(
  tx: Tx,
  brand: string,
  options: CampaignOptions = {},
): Promise<string> {
  const kind = options.kind ?? "cash";
  const closeOn = civilDateIn(options.closeIn ?? 10);
  const endsOn = civilDateIn(60);
  const band = kind === "gift_only" ? null : "500_1000";
  const sent = options.productSent ?? true;
  const [row] = await tx<{ id: string }[]>`
    insert into campaigns.campaigns
      (advertiser_account_id, status, title, campaign_type_code, public_summary, brief,
       internal_reference, product_description, sector_code, restrictions, product_is_sent,
       product_value_band_code, creator_keeps_product, shipping_costs_borne_by, usage_rights_code,
       usage_rights_duration_band, usage_rights_territory_scope, exclusivity_band,
       content_review_delay, audience_gender_code, currency, remuneration_kind,
       per_creator_budget_band_code, creators_wanted, total_budget_minor, applications_close_on,
       content_due_on, starts_on, ends_on, max_applications, submitted_at)
    values (${brand}, 'pending_review', 'D129 campaign title', 'product_placement',
            ${`D129 summary ${"s".repeat(120)}`}, ${`D129 brief ${"b".repeat(300)}`},
            'D129-REF', ${`D129 product ${"p".repeat(20)}`}, 'sports_leisure',
            'D129 restrictions', ${sent}, ${sent ? "under_100" : null}, ${sent ? true : null},
            ${sent ? "brand" : null}, 'organic_repost', '3m',
            'worldwide', 'none', '5bd', 'mixed', 'EUR', ${kind}::campaigns.remuneration_kind,
            ${band}, 3, 3000000, ${closeOn}, ${closeOn}, ${closeOn}, ${endsOn}, 50, now())
    returning id::text`;
  if (row === undefined) throw new Error("no campaign");
  await tx`
    insert into campaigns.campaign_key_messages (campaign_id, position, body)
    values (${row.id}, 1, 'D129 key message')`;
  const deliverables = options.deliverables ?? [
    ["instagram", "instagram_reel"],
  ];
  for (const [index, [network, format]] of deliverables.entries()) {
    await tx`
      insert into campaigns.campaign_deliverables
        (campaign_id, slot, network_code, format_code, quantity)
      values (${row.id}, ${index + 1}, ${network}, ${format}, 1)`;
  }
  for (const [index, country] of (options.countries ?? ["FR"]).entries()) {
    await tx`
      insert into campaigns.campaign_audience_countries (campaign_id, slot, country_code)
      values (${row.id}, ${index + 1}, ${country})`;
  }
  for (const [index, topic] of (options.topics ?? ["beauty"]).entries()) {
    await tx`
      insert into campaigns.campaign_topics (campaign_id, slot, topic_code)
      values (${row.id}, ${index + 1}, ${topic})`;
  }
  await publishAsInflux(tx, row.id);
  if (options.publishedAt !== undefined) {
    await tx`update campaigns.campaigns set first_published_at = ${options.publishedAt}::timestamptz
              where id = ${row.id}`;
  }
  return row.id;
}

/** The French CGU version in force. */
async function termsInForce(tx: Tx): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    select id::text from identity.terms_versions
     where document_kind = 'terms_of_service' and locale = 'fr'
       and effective_from <= now() and (effective_to is null or effective_to > now())
     order by effective_from desc limit 1`;
  if (row === undefined) throw new Error("no CGU version in force");
  return row.id;
}

/** The creator applies to `campaign` through the door of L4A: the introduction's id. */
async function apply(
  tx: Tx,
  creator: string,
  campaign: string,
): Promise<string> {
  const terms = await termsInForce(tx);
  const result = await asCreator(tx, creator, () =>
    run<{ answer: { introduction_id?: string } }>(
      tx,
      "select matching.open_introduction(p_origin => 'creator_application', " +
        "p_terms_version_id => $1::uuid, p_campaign_id => $2::uuid, p_pitch => $3::text, " +
        "p_accepts_gift => true, p_available_on_period => true, p_formats => $4::text::jsonb) " +
        "as answer",
      [
        terms,
        campaign,
        PITCH,
        JSON.stringify([
          { network_code: "instagram", format_code: "instagram_reel" },
        ]),
      ],
    ),
  );
  const id =
    result.outcome === "rows"
      ? result.rows[0]?.answer.introduction_id
      : undefined;
  if (id === undefined) throw new Error(`no application: ${errorOf(result)}`);
  return id;
}

/** Four campaigns that differ by every criterion, published in a known order (newest first). */
async function catalogue(tx: Tx) {
  const brand = await newBrand(tx);
  const beautyInstaFr = await newCampaign(tx, brand, {
    topics: ["beauty"],
    deliverables: [["instagram", "instagram_reel"]],
    countries: ["FR"],
    kind: "cash",
    publishedAt: "2026-11-04T10:00:00Z",
  });
  const foodTiktokBe = await newCampaign(tx, brand, {
    topics: ["food"],
    deliverables: [["tiktok", "tiktok_video"]],
    countries: ["BE"],
    kind: "gift_only",
    publishedAt: "2026-11-03T10:00:00Z",
  });
  const travelYoutubeCh = await newCampaign(tx, brand, {
    topics: ["travel", "food"],
    deliverables: [
      ["youtube", "youtube_video"],
      ["instagram", "instagram_story"],
    ],
    countries: ["CH", "FR"],
    kind: "cash_and_gift",
    publishedAt: "2026-11-02T10:00:00Z",
  });
  const gamingTiktokDe = await newCampaign(tx, brand, {
    topics: ["gaming"],
    deliverables: [["tiktok", "tiktok_live"]],
    countries: ["DE"],
    kind: "affiliate",
    publishedAt: "2026-11-01T10:00:00Z",
  });
  return {
    brand,
    beautyInstaFr,
    foodTiktokBe,
    travelYoutubeCh,
    gamingTiktokDe,
  };
}

// D129-DB-T1 the door --------------------------------------------------------------------------------

describe("D129-DB-T1 the door at its new signature (0425)", () => {
  it("serves the former two-argument call and {} alike: every visible campaign, the same order, pageCount added", async () => {
    const outcome = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      const c = await catalogue(tx);
      const two = await asCreator(tx, creator, () =>
        run<{ answer: Row }>(tx, FEED2, ["recent", 1]),
      );
      return { c, two, empty: await feed(tx, creator, {}) };
    });
    const twoAnswer =
      outcome.two.outcome === "rows" ? outcome.two.rows[0]?.answer : undefined;
    expect(twoAnswer).toEqual(outcome.empty);
    expect(Object.keys(outcome.empty).sort()).toEqual([
      "capReached",
      "items",
      "nextPage",
      "outcome",
      "page",
      "pageCount",
      "total",
    ]);
    expect(outcome.empty).toMatchObject({
      outcome: "served",
      total: 4,
      page: 1,
      pageCount: 1,
      nextPage: null,
      capReached: false,
    });
    expect(idsOf(outcome.empty)).toEqual([
      outcome.c.beautyInstaFr,
      outcome.c.foodTiktokBe,
      outcome.c.travelYoutubeCh,
      outcome.c.gamingTiktokDe,
    ]);
  });
});

// D129-DB-T2 the criteria ----------------------------------------------------------------------------

describe("D129-DB-T2 each criterion on the current snapshot, OR inside, AND between (RG27, RG29)", () => {
  it("filters C1 topics, C2 networks, C3 formats, C4 audience countries and C6 natures, each alone and combined", async () => {
    const outcome = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      const c = await catalogue(tx);
      const ids = async (filters: Row) => {
        const page = await feed(tx, creator, filters);
        return { total: page.total, ids: idsOf(page) };
      };
      return {
        c,
        topics: await ids({ topics: ["food"] }),
        topicsOr: await ids({ topics: ["beauty", "gaming"] }),
        networks: await ids({ networks: ["instagram"] }),
        networksOr: await ids({ networks: ["youtube", "tiktok"] }),
        formats: await ids({ formats: ["tiktok_live", "instagram_reel"] }),
        countries: await ids({ audienceCountries: ["FR"] }),
        kinds: await ids({ remunerationKinds: ["gift_only", "cash_and_gift"] }),
        and: await ids({ topics: ["food"], networks: ["instagram"] }),
        andThree: await ids({
          topics: ["food", "beauty"],
          audienceCountries: ["FR", "BE"],
          remunerationKinds: ["cash"],
        }),
        none: await ids({ topics: ["gaming"], audienceCountries: ["FR"] }),
      };
    });
    const { c } = outcome;
    expect(outcome.topics).toEqual({
      total: 2,
      ids: [c.foodTiktokBe, c.travelYoutubeCh],
    });
    expect(outcome.topicsOr.ids).toEqual([c.beautyInstaFr, c.gamingTiktokDe]);
    // C2: a deliverable asks for the network, whatever its other lines
    expect(outcome.networks.ids).toEqual([c.beautyInstaFr, c.travelYoutubeCh]);
    expect(outcome.networksOr.ids).toEqual([
      c.foodTiktokBe,
      c.travelYoutubeCh,
      c.gamingTiktokDe,
    ]);
    expect(outcome.formats.ids).toEqual([c.beautyInstaFr, c.gamingTiktokDe]);
    expect(outcome.countries.ids).toEqual([c.beautyInstaFr, c.travelYoutubeCh]);
    // « Produit envoyé » (EC-D129-DB-1): the two natures whose consideration is the product
    expect(outcome.kinds.ids).toEqual([c.foodTiktokBe, c.travelYoutubeCh]);
    expect(outcome.and).toEqual({ total: 1, ids: [c.travelYoutubeCh] });
    expect(outcome.andThree).toEqual({ total: 1, ids: [c.beautyInstaFr] });
    // RG30: an empty result is a served page, its count 0
    expect(outcome.none).toEqual({ total: 0, ids: [] });
  });

  it("judges the snapshot the card shows, not the live lists of the campaign", async () => {
    const outcome = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand, { topics: ["beauty"] });
      // a live list changed after the publication: the snapshot served still says beauty
      await tx`update campaigns.campaign_topics set topic_code = 'gaming'
                where campaign_id = ${campaign}`;
      return {
        campaign,
        beauty: idsOf(await feed(tx, creator, { topics: ["beauty"] })),
        gaming: idsOf(await feed(tx, creator, { topics: ["gaming"] })),
      };
    });
    expect(outcome.beauty).toEqual([outcome.campaign]);
    expect(outcome.gaming).toEqual([]);
  });
});

// D129-DB-T3 productSent ----------------------------------------------------------------------------

describe("D129-DB-T3 productSent, the pill « Produit envoyé » (D129; EC-D129-DB-1)", () => {
  it("keeps the campaigns whose snapshot sends a product, paid ones included; alone and with other criteria; false is no criterion; normalised in the journal", async () => {
    const outcome = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      const c = await catalogue(tx);
      const cashNoProduct = await newCampaign(tx, c.brand, {
        kind: "cash",
        productSent: false,
        publishedAt: "2026-11-05T10:00:00Z",
      });
      const page = async (filters: Row) =>
        idsOf(await feed(tx, creator, filters));
      const alone = await page({ productSent: true });
      const withKind = await page({
        productSent: true,
        remunerationKinds: ["cash"],
      });
      const kindOnly = await page({ remunerationKinds: ["cash"] });
      const withCanApply = await page({
        productSent: true,
        canApply: true,
        audienceCountries: ["FR"],
      });
      const off = await page({ productSent: false });
      return {
        c,
        cashNoProduct,
        alone,
        withKind,
        kindOnly,
        withCanApply,
        off,
        lines: (await linesOf(tx, creator)).map((line) => line.filters),
      };
    });
    const { c } = outcome;
    // the four of the catalogue send a product, whatever their nature (cash, affiliate included)
    expect(outcome.alone).toEqual([
      c.beautyInstaFr,
      c.foodTiktokBe,
      c.travelYoutubeCh,
      c.gamingTiktokDe,
    ]);
    expect(outcome.withKind).toEqual([c.beautyInstaFr]);
    expect(outcome.kindOnly).toEqual([outcome.cashNoProduct, c.beautyInstaFr]);
    expect(outcome.withCanApply).toEqual([c.beautyInstaFr, c.travelYoutubeCh]);
    expect(outcome.off).toEqual([
      outcome.cashNoProduct,
      c.beautyInstaFr,
      c.foodTiktokBe,
      c.travelYoutubeCh,
      c.gamingTiktokDe,
    ]);
    // the journal: productSent only when true, like canApply (EC-D129-DB-6)
    expect(outcome.lines).toEqual(
      expect.arrayContaining([
        { productSent: true },
        { productSent: true, remunerationKinds: ["cash"] },
        { remunerationKinds: ["cash"] },
        { productSent: true, canApply: true, audienceCountries: ["FR"] },
        {},
      ]),
    );
    expect(outcome.lines).toHaveLength(5);
  });
});

// D129-DB-T3 C7 --------------------------------------------------------------------------------------

describe("D129-DB-T3 C7 campaigns I can apply to (RG27, RG26, RG65; EC-D129-DB-4)", () => {
  it("keeps out a greyed campaign and one with the caller's active application; false is no criterion", async () => {
    const outcome = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      const other = await newCreator(tx);
      const brand = await newBrand(tx);
      const open = await newCampaign(tx, brand, {
        publishedAt: "2026-11-03T10:00:00Z",
      });
      const greyed = await newCampaign(tx, brand, {
        closeIn: -1,
        publishedAt: "2026-11-02T10:00:00Z",
      });
      const applied = await newCampaign(tx, brand, {
        publishedAt: "2026-11-01T10:00:00Z",
      });
      const application = await apply(tx, creator, applied);
      const mine = await feed(tx, creator, { canApply: true });
      const theirs = await feed(tx, other, { canApply: true });
      const off = await feed(tx, creator, { canApply: false });
      // a withdrawn application may be written again (0401 active triplet): the campaign comes back
      await tx.unsafe("set local session_replication_role = replica");
      await tx`update matching.introductions
                  set status = 'withdrawn', withdrawn_by_side = 'creator'
                where id = ${application}`;
      await tx.unsafe("set local session_replication_role = origin");
      const afterWithdrawal = await feed(tx, creator, { canApply: true });
      return { open, greyed, applied, mine, theirs, off, afterWithdrawal };
    });
    expect(idsOf(outcome.mine)).toEqual([outcome.open]);
    expect(outcome.mine.total).toBe(1);
    expect(idsOf(outcome.theirs)).toEqual([outcome.open, outcome.applied]);
    expect(idsOf(outcome.off)).toEqual([
      outcome.open,
      outcome.greyed,
      outcome.applied,
    ]);
    expect(idsOf(outcome.afterWithdrawal)).toEqual([
      outcome.open,
      outcome.applied,
    ]);
  });
});

// D129-DB-T4 the closed entry ------------------------------------------------------------------------

describe("D129-DB-T4 the closed entry of the filters (RG7): refused, never ignored, nothing journaled", () => {
  it("refuses an unknown key or code, an empty list, a duplicate, 21 codes, a non-string, a non-boolean and a non-object", async () => {
    const outcome = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      await newCampaign(tx, await newBrand(tx));
      const cases: [string, string | null][] = [
        ["unknown key", JSON.stringify({ budget: ["500_1000"] })],
        ["C5 suspended", JSON.stringify({ minimumRemuneration: "500_1000" })],
        ["unknown topic", JSON.stringify({ topics: ["beauty", "astrology"] })],
        ["unknown network", JSON.stringify({ networks: ["myspace"] })],
        ["unknown format", JSON.stringify({ formats: ["instagram_hologram"] })],
        ["unknown country", JSON.stringify({ audienceCountries: ["ZZ"] })],
        ["lower-case country", JSON.stringify({ audienceCountries: ["fr"] })],
        ["unknown kind", JSON.stringify({ remunerationKinds: ["barter"] })],
        ["empty list", JSON.stringify({ topics: [] })],
        ["duplicate", JSON.stringify({ networks: ["tiktok", "tiktok"] })],
        [
          "21 codes",
          JSON.stringify({ audienceCountries: Array(21).fill("FR") }),
        ],
        ["non-string", JSON.stringify({ formats: [1] })],
        ["a string, not a list", JSON.stringify({ topics: "beauty" })],
        ["non-boolean", JSON.stringify({ canApply: "yes" })],
        ["productSent not a boolean", JSON.stringify({ productSent: 1 })],
        ["productSent null", JSON.stringify({ productSent: null })],
        ["an array", JSON.stringify(["beauty"])],
        ["null", null],
      ];
      const found: Record<string, string> = {};
      for (const [name, filters] of cases) {
        found[name] = await feedError(tx, creator, filters);
      }
      return {
        found,
        lines: (await linesOf(tx, creator)).length,
        reads: await readsCount(tx, creator),
      };
    });
    expect(outcome.found).toEqual({
      "unknown key": `${INVALID_PARAMETER} filters`,
      "C5 suspended": `${INVALID_PARAMETER} filters`,
      "unknown topic": `${INVALID_PARAMETER} topics`,
      "unknown network": `${INVALID_PARAMETER} networks`,
      "unknown format": `${INVALID_PARAMETER} formats`,
      "unknown country": `${INVALID_PARAMETER} audienceCountries`,
      "lower-case country": `${INVALID_PARAMETER} audienceCountries`,
      "unknown kind": `${INVALID_PARAMETER} remunerationKinds`,
      "empty list": `${INVALID_PARAMETER} topics`,
      duplicate: `${INVALID_PARAMETER} networks`,
      "21 codes": `${INVALID_PARAMETER} audienceCountries`,
      "non-string": `${INVALID_PARAMETER} formats`,
      "a string, not a list": `${INVALID_PARAMETER} topics`,
      "non-boolean": `${INVALID_PARAMETER} canApply`,
      "productSent not a boolean": `${INVALID_PARAMETER} productSent`,
      "productSent null": `${INVALID_PARAMETER} productSent`,
      "an array": `${INVALID_PARAMETER} filters`,
      null: `${INVALID_PARAMETER} filters`,
    });
    expect(outcome.lines).toBe(0);
    expect(outcome.reads).toBe(0);
  });
});

// D129-DB-T5 the count, the order, the pages ---------------------------------------------------------

describe("D129-DB-T5 the filtered count, the two sorts and the pages (RG33, RG35, RG36 amended)", () => {
  it("counts and pages the filtered set, both sorts with the identifier last, pageCount for « Page n sur N »", async () => {
    const outcome = await scenario(async (tx) => {
      await setting(tx, "campaign_feed_page_size", 2);
      const creator = await newCreator(tx);
      const brand = await newBrand(tx);
      const late = await newCampaign(tx, brand, {
        closeIn: 20,
        publishedAt: "2026-11-05T10:00:00Z",
      });
      const soon = await newCampaign(tx, brand, {
        closeIn: 2,
        publishedAt: "2026-11-03T10:00:00Z",
      });
      const middle = await newCampaign(tx, brand, {
        closeIn: 8,
        publishedAt: "2026-11-04T10:00:00Z",
      });
      // out of the filter, newest of all
      await newCampaign(tx, brand, {
        topics: ["gaming"],
        publishedAt: "2026-11-06T10:00:00Z",
      });
      const filters = { topics: ["beauty"] };
      return {
        late,
        soon,
        middle,
        recent1: await feed(tx, creator, filters, "recent", 1),
        recent2: await feed(tx, creator, filters, "recent", 2),
        recent3: await feed(tx, creator, filters, "recent", 3),
        deadline1: await feed(tx, creator, filters, "deadline", 1),
        deadline2: await feed(tx, creator, filters, "deadline", 2),
      };
    });
    expect(outcome.recent1).toMatchObject({
      total: 3,
      page: 1,
      pageCount: 2,
      nextPage: 2,
      capReached: false,
    });
    expect(idsOf(outcome.recent1)).toEqual([outcome.late, outcome.middle]);
    expect(outcome.recent2).toMatchObject({
      total: 3,
      pageCount: 2,
      nextPage: null,
    });
    expect(idsOf(outcome.recent2)).toEqual([outcome.soon]);
    // a page beyond the last, within the cap: served, empty (unchanged behaviour)
    expect(outcome.recent3).toMatchObject({
      total: 3,
      pageCount: 2,
      items: [],
    });
    expect([...idsOf(outcome.deadline1), ...idsOf(outcome.deadline2)]).toEqual([
      outcome.soon,
      outcome.middle,
      outcome.late,
    ]);
  });

  it("bounds pageCount by the cap of pages and answers page_cap beyond it, journaled with its filters", async () => {
    const outcome = await scenario(async (tx) => {
      await setting(tx, "campaign_feed_page_size", 1);
      await setting(tx, "campaign_feed_max_pages", 2);
      const creator = await newCreator(tx);
      const brand = await newBrand(tx);
      for (const day of [1, 2, 3]) {
        await newCampaign(tx, brand, {
          publishedAt: `2026-11-0${day}T10:00:00Z`,
        });
      }
      const filters = { networks: ["instagram"] };
      const second = await feed(tx, creator, filters, "recent", 2);
      const beyond = await feed(tx, creator, filters, "recent", 3);
      return { second, beyond, lines: await linesOf(tx, creator) };
    });
    expect(outcome.second).toMatchObject({
      total: 3,
      page: 2,
      pageCount: 2,
      nextPage: null,
      capReached: true,
    });
    expect(outcome.beyond).toEqual({ outcome: "page_cap", maxPages: 2 });
    expect(
      outcome.lines.map((line) => [
        line.outcome,
        line.result_count,
        line.page_reached,
      ]),
    ).toEqual([
      ["served", 3, 2],
      ["page_cap", 0, 3],
    ]);
    expect(outcome.lines[1]?.filters).toEqual({ networks: ["instagram"] });
  });

  it("writes no line of the journal of searches for a rate_limited refusal (its line stays in creator_campaign_reads)", async () => {
    const outcome = await scenario(async (tx) => {
      await setting(tx, "creator_campaign_reads_per_minute", 1);
      const creator = await newCreator(tx);
      await newCampaign(tx, await newBrand(tx));
      const filters = { topics: ["beauty"] };
      const first = await feed(tx, creator, filters);
      const refused = await feed(tx, creator, filters);
      return {
        first: first.outcome,
        refused: refused.outcome,
        lines: (await linesOf(tx, creator)).map((line) => line.outcome),
        reads: await readsCount(tx, creator),
      };
    });
    expect(outcome.first).toBe("served");
    expect(outcome.refused).toBe("rate_limited");
    expect(outcome.lines).toEqual(["served"]);
    expect(outcome.reads).toBe(2);
  });
});

// D129-DB-T6 the journal -----------------------------------------------------------------------------

describe("D129-DB-T6 RG32: the journal of searches and the export", () => {
  it("writes one line per served page: creator, creator_campaign_feed, the normalised filters, the sort, the page, the exact count", async () => {
    const outcome = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      await catalogue(tx);
      await feed(tx, creator, {});
      await feed(
        tx,
        creator,
        {
          canApply: false,
          topics: ["travel", "food"],
          remunerationKinds: ["gift_only", "cash_and_gift"],
        },
        "deadline",
      );
      await feed(tx, creator, { canApply: true, audienceCountries: ["FR"] });
      return linesOf(tx, creator);
    });
    const common = {
      actor_role: "creator",
      view_mode: "creator_campaign_feed",
      campaign_id: null,
      outcome: "served",
      facet_config_version: null,
      page_reached: 1,
      blocked_by_k_anonymity: false,
    };
    // in the order of linesOf (the text of the filters, {} last)
    expect(outcome).toEqual([
      {
        ...common,
        filters: { audienceCountries: ["FR"], canApply: true },
        sort_code: "recent",
        result_count: 2,
      },
      {
        ...common,
        filters: {
          topics: ["food", "travel"],
          remunerationKinds: ["cash_and_gift", "gift_only"],
        },
        sort_code: "deadline",
        result_count: 2,
      },
      { ...common, filters: {}, sort_code: "recent", result_count: 4 },
    ]);
  });

  it("holds the CHECKs of the feed's view: a creator writes it only, with its two sorts, no facet version, no campaign", async () => {
    const outcome = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      const [version] = await tx<{ version: number }[]>`
        select max(version)::bigint as version from search.facet_config_versions`;
      const insert = (
        actorRole: string,
        viewMode: string,
        sort: string,
        facetVersion: number | null,
      ) =>
        run(
          tx,
          "insert into search.search_queries (account_id, actor_role, view_mode, outcome, " +
            "filters, sort_code, facet_config_version, result_count, page_reached) " +
            "values ($1, $2, $3, 'served', '{}', $4, $5, 0, 1)",
          [creator, actorRole, viewMode, sort, facetVersion],
        );
      return {
        ok: errorOf(
          await insert("creator", "creator_campaign_feed", "recent", null),
        ),
        brandSort: errorOf(
          await insert("creator", "creator_campaign_feed", "default", null),
        ),
        feedSortForBrand: errorOf(
          await insert(
            "advertiser",
            "advertiser_anonymous",
            "recent",
            version?.version ?? 1,
          ),
        ),
        withVersion: errorOf(
          await insert(
            "creator",
            "creator_campaign_feed",
            "recent",
            version?.version ?? 1,
          ),
        ),
        creatorOtherView: errorOf(
          await insert(
            "creator",
            "advertiser_anonymous",
            "default",
            version?.version ?? 1,
          ),
        ),
        brandOnFeedView: errorOf(
          await insert("advertiser", "creator_campaign_feed", "recent", null),
        ),
        brandWithoutVersion: errorOf(
          await insert("advertiser", "advertiser_anonymous", "default", null),
        ),
      };
    });
    expect(outcome.ok).toBe("rows");
    for (const key of [
      "brandSort",
      "feedSortForBrand",
      "withVersion",
      "creatorOtherView",
      "brandOnFeedView",
      "brandWithoutVersion",
    ] as const) {
      expect(outcome[key].split(" ")[0], key).toBe(CHECK_VIOLATION);
    }
  });

  it("restitutes the creator's searches of the feed in its export (creator_profile.campaign_searches)", async () => {
    const outcome = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      await catalogue(tx);
      await feed(tx, creator, { networks: ["tiktok"] }, "deadline");
      await tx.unsafe("set local role influx_privacy_definer");
      const [row] = await tx<{ document: Row }[]>`
        select privacy.export_document(${creator}::uuid, array[]::text[], '{}'::jsonb) as document`;
      await tx.unsafe("reset role");
      const data = (row?.document.data ?? {}) as Row;
      return (data.creator_profile as Row | undefined)?.campaign_searches;
    });
    expect(outcome).toEqual([
      {
        searched_at: expect.stringMatching(/Z$/),
        filters: { networks: ["tiktok"] },
        sort: "deadline",
        page: 1,
        outcome: "served",
        result_count: 2,
      },
    ]);
  });
});

// D129-DB-T7 the roles -------------------------------------------------------------------------------

describe("D129-DB-T7 the roles (T14; 03 I-4)", () => {
  it("refuses the door to the brand, the agent and the admin (42501), journaling nothing", async () => {
    const outcome = await scenario(async (tx) => {
      await newCampaign(tx, await newBrand(tx));
      const filters = JSON.stringify({ topics: ["beauty"] });
      const codes = [
        errorOf(
          await actAsMember(
            tx,
            "influx_advertiser",
            { accountId: brandA, role: "advertiser", aal: "aal1" },
            () => run(tx, FEED, ["recent", 1, filters]),
          ),
        ),
      ];
      for (const [role, account] of [
        ["influx_agent", agentA],
        ["influx_admin", adminA],
      ] as const) {
        codes.push(
          errorOf(
            await actAsInternal(
              tx,
              role,
              {
                accountId: account,
                role: role === "influx_agent" ? "agent" : "admin",
                aal: "aal2",
              },
              () => run(tx, FEED, ["recent", 1, filters]),
            ),
          ),
        );
      }
      const [lines] = await tx<{ n: number }[]>`
        select count(*)::int as n from search.search_queries
         where account_id in (${brandA}, ${agentA}, ${adminA})
           and view_mode = 'creator_campaign_feed'`;
      return {
        codes: codes.map((code) => code.split(" ")[0]),
        lines: lines?.n,
      };
    });
    expect(outcome.codes).toEqual(Array(3).fill(INSUFFICIENT_PRIVILEGE));
    expect(outcome.lines).toBe(0);
  });

  it("gives the creator no right on the journal; the owner of the feed inserts its caller's line only", async () => {
    const outcome = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      const stranger = await newCreator(tx);
      const read = await asCreator(tx, creator, () =>
        run(tx, "select count(*) from search.search_queries"),
      );
      const write = await asCreator(tx, creator, () =>
        run(
          tx,
          "insert into search.search_queries (account_id, actor_role, view_mode, outcome, " +
            "sort_code, result_count, page_reached) " +
            "values ($1, 'creator', 'creator_campaign_feed', 'served', 'recent', 0, 1)",
          [creator],
        ),
      );
      // the owner, in the creator's session (its context set as takeRole sets it), for another
      // account: refused by its policy; for its caller: written
      await tx`select pg_catalog.set_config('influx.account', ${creator}, true),
                       pg_catalog.set_config('influx.role', 'creator', true),
                       pg_catalog.set_config('influx.aal', 'aal1', true)`;
      await tx.unsafe("set local role influx_campaign_feed_definer");
      const ownerInsert = (account: string) =>
        run(
          tx,
          "insert into search.search_queries (account_id, actor_role, view_mode, outcome, " +
            "sort_code, result_count, page_reached) " +
            "values ($1, 'creator', 'creator_campaign_feed', 'served', 'recent', 0, 1)",
          [account],
        );
      const foreign = await ownerInsert(stranger);
      const own = await ownerInsert(creator);
      await tx.unsafe("reset role");
      return {
        read: errorOf(read).split(" ")[0],
        write: errorOf(write).split(" ")[0],
        foreign: errorOf(foreign).split(" ")[0],
        own: errorOf(own),
      };
    });
    expect(outcome).toEqual({
      read: INSUFFICIENT_PRIVILEGE,
      write: INSUFFICIENT_PRIVILEGE,
      foreign: INSUFFICIENT_PRIVILEGE,
      own: "rows",
    });
  });

  it("serves no amount, band, range nor net in a filtered answer (D48, D78)", async () => {
    const page = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      await catalogue(tx);
      return feed(tx, creator, { remunerationKinds: ["cash", "gift_only"] });
    });
    const text = JSON.stringify(page);
    for (const forbidden of [
      "total_budget_minor",
      "totalBudgetMinor",
      "per_creator_budget_band_code",
      "perCreatorBudgetBand",
      "currency",
      "3000000",
      "500_1000",
    ]) {
      expect(text.includes(forbidden), forbidden).toBe(false);
    }
  });

  it("keeps the rights of the owner of the feed within its journals and the code of four closed lists", async () => {
    const migration = migrationRole();
    const reference = await migration<{ name: string }[]>`
      select c.oid::regclass::text || '.' || a.attname as name
        from pg_catalog.pg_class c
        join pg_catalog.pg_namespace n on n.oid = c.relnamespace
        join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
       where n.nspname = 'reference'
         and has_column_privilege('influx_campaign_feed_definer', c.oid, a.attnum, 'SELECT')
       order by 1`;
    expect(reference.map((row) => row.name)).toEqual([
      "reference.countries.code",
      "reference.formats.code",
      "reference.networks.code",
      "reference.topics.code",
    ]);
    const journal = await migration<{ name: string }[]>`
      select a.attname::text as name
        from pg_catalog.pg_attribute a
       where a.attrelid = 'search.search_queries'::regclass and a.attnum > 0
         and not a.attisdropped
         and has_column_privilege('influx_campaign_feed_definer', a.attrelid, a.attnum, 'INSERT')
       order by 1`;
    expect(journal.map((row) => row.name)).toEqual([
      "account_id",
      "actor_role",
      "filters",
      "outcome",
      "page_reached",
      "request_id",
      "result_count",
      "sort_code",
      "view_mode",
    ]);
  });
});
