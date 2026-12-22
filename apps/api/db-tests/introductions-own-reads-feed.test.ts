// L4B-02 (L4B-T4, L4B-T5; jalons/l4b/02.md; l4b/modele.md §4 to §6): the member's cards, the state of a
// pair for the brand, a campaign at its cap greyed and the record of its sole applicant (0419).
// - The cards: the rows and the errors of read_own_introductions() plus the alias to the brand, the
//   title to both sides and the brand's name to the creator, closed campaign included (RG81); nothing
//   else of the other party (the whole row compared); NULL once erased.
// - RG65: a campaign at its cap is greyed in the feed, its record refused, the door still campaign_full;
//   a released place reopens it. RG8: a paused campaign never in the feed, read by its sole applicant
//   (in queue, approved or open) with no application possible; never across a block.
// - The pair (RG53): brand_unpublished > open > requested > available, from the brand's acts alone.
// Each case runs in a rolled-back transaction of the local superuser, which first closes the campaigns
// earlier files left published, writes the fixtures outside the guards and acts as apps/api does.
import {
  accountIdOf,
  closeStalePublishedCampaigns,
  inRolledBackTransaction,
  type UserContext,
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
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Db = postgres.Sql | postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;

const agentA = accountIdOf("agent", "a");
const adminA = accountIdOf("admin", "a");
const AGENT_SESSION: UserContext = {
  accountId: agentA,
  role: "agent",
  aal: "aal2",
};

const PITCH = `L4B-T4 pitch ${"p".repeat(130)}`;
const FORMATS = [{ network_code: "instagram", format_code: "instagram_reel" }];
const BRAND_NAME = "L4B T4 Brand";
const TITLE = "L4B T4 campaign title";
const P3 = "application_max_active_per_campaign";
const BLOCK_REASON = "lb_two_block";
const INSUFFICIENT_PRIVILEGE = "42501";

const CARDS =
  "select r.* from matching.read_own_introduction_cards($1::uuid) r";
const VIEWS = "select r.* from matching.read_own_introductions($1::uuid) r";
const PAIR = "select r.* from matching.read_pair_state($1::text) r";
const FEED =
  "select search.read_open_campaigns($1::text, $2::integer) as answer";
const RECORD = "select search.read_open_campaign($1::uuid) as answer";

type Outcome<T> =
  | { outcome: "rows"; rows: T[] }
  | { outcome: "error"; code: string; detail: string | undefined };

type Answer = { state: string; introduction_id?: string };
type Side = "advertiser" | "creator";

/** One statement in a savepoint of `tx`: its rows, or its SQLSTATE and detail. */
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

function detailOf(outcome: Outcome<unknown>): string {
  return outcome.outcome === "error"
    ? `${outcome.code} ${outcome.detail ?? ""}`.trim()
    : "ok";
}

function rowsOf<T>(outcome: Outcome<T>): T[] {
  if (outcome.outcome === "error") {
    throw new Error(`unexpected ${detailOf(outcome)}`);
  }
  return outcome.rows;
}

/** A rolled-back transaction where no campaign of an earlier file is still published. */
function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(localSuperuser(), async (tx) => {
    await closeStalePublishedCampaigns(tx);
    return fn(tx);
  });
}

beforeAll(async () => {
  await testDataSet();
});

// the gestures, as apps/api calls them ----------------------------------------------------------------

function session(side: Side, accountId: string): UserContext {
  return { accountId, role: side, aal: "aal1" };
}

function asParty<T = Row>(
  tx: Tx,
  side: Side,
  account: string,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<T>> {
  return actAsMember(
    tx,
    side === "advertiser" ? "influx_advertiser" : "influx_creator",
    session(side, account),
    () => run<T>(tx, statement, parameters),
  );
}

/** A brand asks to meet the creator of `alias`, `campaign` attached if given: the introduction. */
async function request(
  tx: Tx,
  brand: string,
  alias: string,
  terms: string,
  campaign: string | null = null,
): Promise<string> {
  const outcome = await asParty<{ answer: Answer }>(
    tx,
    "advertiser",
    brand,
    "select matching.open_introduction(p_origin => 'brand_contact_request', " +
      "p_terms_version_id => $1::uuid, p_campaign_id => $2::uuid, p_creator_alias => $3::text, " +
      "p_pitch => $4::text, p_formats => $5::text::jsonb) as answer",
    [terms, campaign, alias, PITCH, JSON.stringify(FORMATS)],
  );
  return introductionOf(outcome);
}

/** A creator applies to `campaign` with a whole entry: the door's answer. */
function applyTo(
  tx: Tx,
  creator: string,
  campaign: string,
  terms: string,
): Promise<Outcome<{ answer: Answer }>> {
  return asParty<{ answer: Answer }>(
    tx,
    "creator",
    creator,
    "select matching.open_introduction(p_origin => 'creator_application', " +
      "p_terms_version_id => $1::uuid, p_campaign_id => $2::uuid, p_pitch => $3::text, " +
      "p_accepts_gift => true, p_available_on_period => true, p_formats => $4::text::jsonb) " +
      "as answer",
    [terms, campaign, PITCH, JSON.stringify(FORMATS)],
  );
}

async function apply(
  tx: Tx,
  creator: string,
  campaign: string,
  terms: string,
): Promise<string> {
  return introductionOf(await applyTo(tx, creator, campaign, terms));
}

function introductionOf(outcome: Outcome<{ answer: Answer }>): string {
  const id = rowsOf(outcome)[0]?.answer.introduction_id;
  if (id === undefined) {
    throw new Error(`no introduction in ${JSON.stringify(outcome)}`);
  }
  return id;
}

type Card = Row & {
  introduction_id: string;
  creator_alias: string | null;
  campaign_title: string | null;
  brand_name: string | null;
};

/** The cards and the projection of the same session, side by side. */
async function cardsAndViews(
  tx: Tx,
  side: Side,
  account: string,
  introduction: string | null = null,
): Promise<{ cards: Card[]; views: Row[] }> {
  return {
    cards: rowsOf(
      await asParty<Card>(tx, side, account, CARDS, [introduction]),
    ),
    views: rowsOf(await asParty(tx, side, account, VIEWS, [introduction])),
  };
}

/** The labels each card adds, in the projection's order. */
function labelsOf(cards: readonly Card[]) {
  return cards.map(({ creator_alias, campaign_title, brand_name }) => ({
    creator_alias,
    campaign_title,
    brand_name,
  }));
}

/** The cards minus their three labels: what the projection serves, untouched. */
const LABELS: ReadonlySet<string> = new Set([
  "creator_alias",
  "campaign_title",
  "brand_name",
]);

function withoutLabels(cards: readonly Card[]): Row[] {
  return cards.map((card) =>
    Object.fromEntries(
      Object.entries(card).filter(([key]) => !LABELS.has(key)),
    ),
  );
}

type Pair = {
  state: string;
  introduction_id: string | null;
  requested_at: Date | null;
};

function pairOf(tx: Tx, brand: string, alias: string): Promise<Outcome<Pair>> {
  return asParty<Pair>(tx, "advertiser", brand, PAIR, [alias]);
}

async function pairStateOf(tx: Tx, brand: string, alias: string) {
  const [row] = rowsOf(await pairOf(tx, brand, alias));
  if (row === undefined) throw new Error("read_pair_state answered no row");
  return row;
}

type Served = Row & { outcome: string };

async function recordOf(
  tx: Tx,
  creator: string,
  campaign: string,
): Promise<Served> {
  const [row] = rowsOf(
    await asParty<{ answer: Served }>(tx, "creator", creator, RECORD, [
      campaign,
    ]),
  );
  if (row === undefined) throw new Error("the record answered no row");
  return row.answer;
}

/** The feed's card of `campaign` for `creator` (its applicationsClosed), or null outside the feed. */
async function feedCardOf(
  tx: Tx,
  creator: string,
  campaign: string,
): Promise<{ applicationsClosed: boolean } | null> {
  const [row] = rowsOf(
    await asParty<{ answer: Row }>(tx, "creator", creator, FEED, ["recent", 1]),
  );
  const items = (row?.answer.items as Row[] | undefined) ?? [];
  const item = items.find((candidate) => candidate.id === campaign);
  return item === undefined
    ? null
    : { applicationsClosed: item.applicationsClosed as boolean };
}

// the fixtures ------------------------------------------------------------------------------------

async function newAccount(
  tx: Db,
  role: "creator" | "advertiser",
): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`l4b-t4-${id}@example.test`}, now(), 'FR', 'fr',
            'L4B T4 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

/** A creator account and its storefront, published (to be found) unless told otherwise. */
async function newCreator(
  tx: Db,
  options: { published?: boolean } = {},
): Promise<string> {
  const id = await newAccount(tx, "creator");
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${id}, profiles.new_creator_alias(), 'FR')`;
  if (options.published !== false) {
    await tx`
      update profiles.creator_public_profiles set status = 'published', published_at = now()
       where account_id = ${id}`;
  }
  return id;
}

async function aliasOf(tx: Db, creator: string): Promise<string> {
  const [row] = await tx<{ alias: string }[]>`
    select alias from profiles.creator_public_profiles where account_id = ${creator}`;
  if (row === undefined) throw new Error("no storefront");
  return row.alias;
}

/** A brand whose profile is complete and published, with an active logo. */
async function newBrand(tx: Db): Promise<string> {
  const id = await newAccount(tx, "advertiser");
  await tx`
    insert into profiles.advertiser_profiles
      (account_id, legal_name, primary_sector_code, company_size_band, website_domain, presentation,
       exclusivity_band, collaboration_rhythm, offers_non_monetary, contact_role)
    values (${id}, ${BRAND_NAME}, 'beauty_personal_care', '11_50', 'l4b-t4-brand.example',
            'A brand of the L4B tests, which writes its own words.', 'le_3m', 'recurring', true,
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
  await tx`
    insert into profiles.brand_logo_objects
      (account_id, state, received_bytes, byte_size, width, height, activated_at)
    values (${id}, 'active', 2048, 1024, 256, 128, now())`;
  return id;
}

/** A complete campaign of `brand`, open for ten days, published as INFLUXX would. */
async function newCampaign(tx: Db, brand: string): Promise<string> {
  const closeOn = civilDateIn(10);
  const endsOn = civilDateIn(60);
  const [row] = await tx<{ id: string }[]>`
    insert into campaigns.campaigns
      (advertiser_account_id, status, title, campaign_type_code, public_summary, brief,
       internal_reference, product_description, sector_code, restrictions, product_is_sent,
       product_value_band_code, creator_keeps_product, shipping_costs_borne_by, usage_rights_code,
       usage_rights_duration_band, usage_rights_territory_scope, exclusivity_band,
       content_review_delay, audience_gender_code, currency, remuneration_kind,
       per_creator_budget_band_code, creators_wanted, total_budget_minor, applications_close_on,
       content_due_on, starts_on, ends_on, max_applications, submitted_at)
    values (${brand}, 'pending_review', ${TITLE}, 'product_placement',
            ${`L4B T4 summary ${"s".repeat(120)}`}, ${`L4B T4 brief ${"b".repeat(300)}`},
            'L4B-T4-REF', ${`L4B T4 product ${"p".repeat(20)}`}, 'sports_leisure',
            'L4B T4 restrictions', true, 'under_100', true, 'brand', 'organic_repost', '3m',
            'worldwide', 'none', '5bd', 'mixed', 'EUR', 'cash', '500_1000', 3, 3000000, ${closeOn},
            ${closeOn}, ${closeOn}, ${endsOn}, 50, now())
    returning id::text`;
  if (row === undefined) throw new Error("no campaign");
  await tx`
    insert into campaigns.campaign_key_messages (campaign_id, position, body)
    values (${row.id}, 1, 'L4B T4 key message')`;
  await tx`
    insert into campaigns.campaign_deliverables
      (campaign_id, slot, network_code, format_code, quantity)
    values (${row.id}, 1, 'instagram', 'instagram_reel', 2)`;
  await tx`
    insert into campaigns.campaign_audience_countries (campaign_id, slot, country_code)
    values (${row.id}, 1, 'FR')`;
  await tx`
    insert into campaigns.campaign_topics (campaign_id, slot, topic_code)
    values (${row.id}, 1, 'beauty')`;
  await publishAsInflux(tx, row.id);
  return row.id;
}

/** The French CGU version in force (the data set's own may have been superseded). */
async function termsInForce(tx: Db): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    select id::text from identity.terms_versions
     where document_kind = 'terms_of_service' and locale = 'fr'
       and effective_from <= now() and (effective_to is null or effective_to > now())
     order by effective_from desc limit 1`;
  if (row === undefined) throw new Error("no CGU version in force");
  return row.id;
}

/** `fn` with the triggers off: a state written as the doors would have left it. */
async function outsideTheGuards(
  tx: Tx,
  fn: () => Promise<unknown>,
): Promise<void> {
  await tx.unsafe("set local session_replication_role = replica");
  await fn();
  await tx.unsafe("set local session_replication_role = origin");
}

/** A campaign moved to `status` outside the guards (the cycle stamps written as the trigger would). */
function moveCampaign(
  tx: Tx,
  campaign: string,
  status: "paused" | "closed" | "erased",
): Promise<void> {
  return outsideTheGuards(tx, () =>
    status === "paused"
      ? tx`update campaigns.campaigns set status = 'paused', paused_at = now(),
                  pause_origin = 'influx' where id = ${campaign}`
      : tx`update campaigns.campaigns set status = 'closed', closed_at = now(),
                  erased_at = case when ${status === "erased"}::boolean then now() end
            where id = ${campaign}`,
  );
}

/** `count` active applications on `campaign` (its counter, as the trigger keeps it). */
function fillCampaign(tx: Tx, campaign: string, count: number): Promise<void> {
  return outsideTheGuards(
    tx,
    () =>
      tx`update campaigns.campaigns set active_applications_count = ${count}
          where id = ${campaign}`,
  );
}

/** An introduction moved forward outside the guards: approved, revealed (both accepted), withdrawn. */
async function moveIntroduction(
  tx: Tx,
  introduction: string,
  to: "approved" | "revealed" | "withdrawn",
): Promise<void> {
  const terms = await termsInForce(tx);
  await outsideTheGuards(tx, () =>
    to === "withdrawn"
      ? tx`update matching.introductions
              set status = 'withdrawn',
                  withdrawn_by_side = case when origin = 'creator_application'
                                           then 'creator' else 'advertiser' end::matching.party_side
            where id = ${introduction}`
      : tx`update matching.introductions
              set status = 'approved', owner_agent_id = ${agentA}, decided_at = now(),
                  advertiser_accepted_at = case when ${to === "revealed"}::boolean then now() end,
                  advertiser_terms_version_id =
                    case when ${to === "revealed"}::boolean then ${terms}::uuid end,
                  creator_accepted_at = case when ${to === "revealed"}::boolean then now() end,
                  creator_terms_version_id =
                    case when ${to === "revealed"}::boolean then ${terms}::uuid end,
                  identity_revealed_at = case when ${to === "revealed"}::boolean then now() end
            where id = ${introduction}`,
  );
}

async function block(tx: Db, brand: string, creator: string): Promise<void> {
  await tx`
    insert into matching.block_reasons (code, label_key, available_to_side)
    values (${BLOCK_REASON}, ${`block.reason.${BLOCK_REASON}`}, 'any')
    on conflict (code) do nothing`;
  await tx`
    insert into matching.party_blocks
      (advertiser_account_id, creator_account_id, blocked_by_account_id, blocked_by_side,
       reason_code, comment)
    values (${brand}, ${creator}, ${adminA}, 'influx', ${BLOCK_REASON}, 'L4B-02 why the block')`;
}

async function erase(tx: Db, account: string): Promise<void> {
  await tx`update identity.accounts set status = 'deleted', deleted_at = now()
            where id = ${account}`;
}

async function snapshotOf(tx: Db, campaign: string): Promise<Row> {
  const [row] = await tx<{ payload: Row }[]>`
    select s.payload from campaigns.campaign_published_snapshots s
      join campaigns.campaigns c on c.current_snapshot_id = s.id
     where c.id = ${campaign}`;
  if (row === undefined) throw new Error("no current snapshot");
  return row.payload;
}

/** A published brand, a campaign of it, a published creator and the CGU in force. */
async function world(tx: Tx) {
  const brand = await newBrand(tx);
  const campaign = await newCampaign(tx, brand);
  const creator = await newCreator(tx);
  return {
    brand,
    campaign,
    creator,
    alias: await aliasOf(tx, creator),
    terms: await termsInForce(tx),
  };
}

const SERVED_KEYS = ["brand", "campaign", "id", "outcome", "publishedOn"];
const APPLICANT_KEYS = [...SERVED_KEYS, "applicationsClosed", "paused"].sort();

// L4B-T4: the member's cards ----------------------------------------------------------------------------

describe("L4B-T4 the member's cards (l4b/modele.md §4; 11 RG81)", () => {
  it("L4B-T4 the brand reads the creator's alias and the campaign's title, the projection untouched and nothing of its own side", async () => {
    const outcome = await scenario(async (tx) => {
      const w = await world(tx);
      const withCampaign = await request(
        tx,
        w.brand,
        w.alias,
        w.terms,
        w.campaign,
      );
      return {
        w,
        withCampaign,
        ...(await cardsAndViews(tx, "advertiser", w.brand)),
      };
    });
    expect(outcome.cards.map((card) => card.introduction_id)).toEqual([
      outcome.withCampaign,
    ]);
    // the whole row: the projection's thirteen columns, then the three labels, nothing else
    expect(withoutLabels(outcome.cards)).toEqual(outcome.views);
    expect(labelsOf(outcome.cards)).toEqual([
      {
        creator_alias: outcome.w.alias,
        campaign_title: TITLE,
        brand_name: null,
      },
    ]);
  });

  it("L4B-T4 the creator reads the brand's name and the campaign's title, never an alias", async () => {
    const outcome = await scenario(async (tx) => {
      const w = await world(tx);
      const application = await apply(tx, w.creator, w.campaign, w.terms);
      return {
        application,
        ...(await cardsAndViews(tx, "creator", w.creator)),
      };
    });
    expect(outcome.cards.map((card) => card.introduction_id)).toEqual([
      outcome.application,
    ]);
    expect(withoutLabels(outcome.cards)).toEqual(outcome.views);
    expect(labelsOf(outcome.cards)).toEqual([
      { creator_alias: null, campaign_title: TITLE, brand_name: BRAND_NAME },
    ]);
  });

  it("L4B-T4 a closed or paused campaign keeps its title on both sides (RG81)", async () => {
    const outcome = await scenario(async (tx) => {
      const w = await world(tx);
      const paused = await newCampaign(tx, w.brand);
      await apply(tx, w.creator, w.campaign, w.terms);
      await apply(tx, w.creator, paused, w.terms);
      await request(tx, w.brand, w.alias, w.terms, w.campaign);
      await moveCampaign(tx, w.campaign, "closed");
      await moveCampaign(tx, paused, "paused");
      const creator = await cardsAndViews(tx, "creator", w.creator);
      const brand = await cardsAndViews(tx, "advertiser", w.brand);
      return { creator, brand };
    });
    expect(withoutLabels(outcome.creator.cards)).toEqual(outcome.creator.views);
    expect(labelsOf(outcome.creator.cards)).toEqual([
      { creator_alias: null, campaign_title: TITLE, brand_name: BRAND_NAME },
      { creator_alias: null, campaign_title: TITLE, brand_name: BRAND_NAME },
    ]);
    expect(withoutLabels(outcome.brand.cards)).toEqual(outcome.brand.views);
    expect(
      labelsOf(outcome.brand.cards).every(
        (labels) =>
          labels.campaign_title === TITLE && labels.brand_name === null,
      ),
    ).toBe(true);
  });

  it("L4B-T4 an erased campaign loses its title, the brand's name stays", async () => {
    const labels = await scenario(async (tx) => {
      const w = await world(tx);
      await apply(tx, w.creator, w.campaign, w.terms);
      await moveCampaign(tx, w.campaign, "erased");
      return labelsOf((await cardsAndViews(tx, "creator", w.creator)).cards);
    });
    expect(labels).toEqual([
      { creator_alias: null, campaign_title: null, brand_name: BRAND_NAME },
    ]);
  });

  it("L4B-T4 the alias whatever the creator's storefront state, NULL once its account is erased", async () => {
    const outcome = await scenario(async (tx) => {
      const w = await world(tx);
      await request(tx, w.brand, w.alias, w.terms);
      await outsideTheGuards(
        tx,
        () => tx`update profiles.creator_public_profiles set status = 'suspended'
                  where account_id = ${w.creator}`,
      );
      const suspended = (await cardsAndViews(tx, "advertiser", w.brand)).cards;
      await erase(tx, w.creator);
      const erased = (await cardsAndViews(tx, "advertiser", w.brand)).cards;
      return {
        alias: w.alias,
        suspended: labelsOf(suspended),
        erased: labelsOf(erased),
      };
    });
    // a contact request without a campaign: no title
    expect(outcome.suspended).toEqual([
      { creator_alias: outcome.alias, campaign_title: null, brand_name: null },
    ]);
    expect(outcome.erased).toEqual([
      { creator_alias: null, campaign_title: null, brand_name: null },
    ]);
  });

  it("L4B-T4 the brand's name NULL once its account is erased", async () => {
    const labels = await scenario(async (tx) => {
      const w = await world(tx);
      await apply(tx, w.creator, w.campaign, w.terms);
      await erase(tx, w.brand);
      return labelsOf((await cardsAndViews(tx, "creator", w.creator)).cards);
    });
    expect(labels).toEqual([
      { creator_alias: null, campaign_title: TITLE, brand_name: null },
    ]);
  });

  it("L4B-T4 one card by its id; an unknown or foreign id, a role not held: the projection's refusal", async () => {
    const outcome = await scenario(async (tx) => {
      const w = await world(tx);
      const other = await newCreator(tx);
      const application = await apply(tx, w.creator, w.campaign, w.terms);
      const one = await cardsAndViews(tx, "creator", w.creator, application);
      return {
        application,
        one,
        unknown: await asParty(tx, "creator", w.creator, CARDS, [randomUUID()]),
        foreign: await asParty(tx, "creator", other, CARDS, [application]),
        notHeld: await actAsMember(
          tx,
          "influx_advertiser",
          session("advertiser", w.creator),
          () => run(tx, CARDS, [null]),
        ),
        agent: await actAsInternal(tx, "influx_agent", AGENT_SESSION, () =>
          run(tx, CARDS, [null]),
        ),
      };
    });
    expect(outcome.one.cards.map((card) => card.introduction_id)).toEqual([
      outcome.application,
    ]);
    expect(withoutLabels(outcome.one.cards)).toEqual(outcome.one.views);
    expect(detailOf(outcome.unknown)).toBe(
      `${INSUFFICIENT_PRIVILEGE} introduction_forbidden`,
    );
    expect(detailOf(outcome.foreign)).toBe(
      `${INSUFFICIENT_PRIVILEGE} introduction_forbidden`,
    );
    expect(detailOf(outcome.notHeld)).toBe(
      `${INSUFFICIENT_PRIVILEGE} introduction_forbidden`,
    );
    // no EXECUTE for an agent: the refusal of the privilege system
    expect(outcome.agent.outcome === "error" && outcome.agent.code).toBe(
      INSUFFICIENT_PRIVILEGE,
    );
  });

  it("L4B-T4 the other party's application never reaches the brand through a card", async () => {
    const outcome = await scenario(async (tx) => {
      const w = await world(tx);
      const application = await apply(tx, w.creator, w.campaign, w.terms);
      const before = await cardsAndViews(tx, "advertiser", w.brand);
      return { application, before };
    });
    // the cards list what the projection lists, never one row more
    expect(withoutLabels(outcome.before.cards)).toEqual(outcome.before.views);
    expect(outcome.before.cards.length).toBe(outcome.before.views.length);
  });
});

// L4B-T5: RG65 and RG8 ----------------------------------------------------------------------------------

describe("L4B-T5 a campaign at its cap and a paused campaign (l4b/modele.md §5; 11 RG8, RG65)", () => {
  it("L4B-T5 a campaign at its cap is greyed in the feed while full, a released place reopens it, P3 judges without its own cap", async () => {
    const outcome = await scenario(async (tx) => {
      const w = await world(tx);
      const open = await feedCardOf(tx, w.creator, w.campaign);
      await fillCampaign(tx, w.campaign, 50);
      const full = await feedCardOf(tx, w.creator, w.campaign);
      await fillCampaign(tx, w.campaign, 49);
      const released = await feedCardOf(tx, w.creator, w.campaign);
      await outsideTheGuards(
        tx,
        () =>
          tx`update campaigns.campaigns set max_applications = null where id = ${w.campaign}`,
      );
      await tx`update backoffice.operational_settings set value = to_jsonb(49) where key = ${P3}`;
      const byP3 = await feedCardOf(tx, w.creator, w.campaign);
      return { open, full, released, byP3 };
    });
    expect(outcome).toEqual({
      open: { applicationsClosed: false },
      full: { applicationsClosed: true },
      released: { applicationsClosed: false },
      byP3: { applicationsClosed: true },
    });
  });

  it("L4B-T5 a full campaign: its record refused outside its applicants, the door still campaign_full", async () => {
    const outcome = await scenario(async (tx) => {
      const w = await world(tx);
      const late = await newCreator(tx);
      await fillCampaign(tx, w.campaign, 50);
      const record = await recordOf(tx, late, w.campaign);
      const door = rowsOf(await applyTo(tx, late, w.campaign, w.terms))[0]
        ?.answer;
      const [refusal] = await tx<{ refusal_code: string }[]>`
        select refusal_code from matching.open_refusals where account_id = ${late}`;
      return { record, door, refusal: refusal?.refusal_code };
    });
    expect(outcome.record).toEqual({ outcome: "refused" });
    expect(outcome.door).toEqual({ state: "unavailable" });
    expect(outcome.refusal).toBe("campaign_full");
  });

  it("L4B-T5 its applicant reads the full campaign, read only: the snapshot whole, applicationsClosed, not paused", async () => {
    const outcome = await scenario(async (tx) => {
      const w = await world(tx);
      await apply(tx, w.creator, w.campaign, w.terms);
      const open = await recordOf(tx, w.creator, w.campaign);
      await fillCampaign(tx, w.campaign, 50);
      const full = await recordOf(tx, w.creator, w.campaign);
      return {
        campaign: w.campaign,
        open,
        full,
        snapshot: await snapshotOf(tx, w.campaign),
      };
    });
    // the open record unchanged for its applicant
    expect(Object.keys(outcome.open).sort()).toEqual(SERVED_KEYS);
    expect(Object.keys(outcome.full).sort()).toEqual(APPLICANT_KEYS);
    expect(outcome.full).toMatchObject({
      outcome: "served",
      id: outcome.campaign,
      applicationsClosed: true,
      paused: false,
    });
    expect(outcome.full.campaign).toEqual(outcome.snapshot);
    expect(outcome.full.brand).toEqual(outcome.open.brand);
  });

  it("L4B-T5 a paused campaign is never in the feed; its applicant alone reads it, paused", async () => {
    const outcome = await scenario(async (tx) => {
      const w = await world(tx);
      const stranger = await newCreator(tx);
      const approved = await newCreator(tx);
      await apply(tx, w.creator, w.campaign, w.terms);
      await moveIntroduction(
        tx,
        await apply(tx, approved, w.campaign, w.terms),
        "approved",
      );
      await moveCampaign(tx, w.campaign, "paused");
      return {
        feed: await feedCardOf(tx, w.creator, w.campaign),
        applicant: await recordOf(tx, w.creator, w.campaign),
        approved: await recordOf(tx, approved, w.campaign),
        stranger: await recordOf(tx, stranger, w.campaign),
      };
    });
    expect(outcome.feed).toBeNull();
    expect(Object.keys(outcome.applicant).sort()).toEqual(APPLICANT_KEYS);
    expect(outcome.applicant).toMatchObject({
      outcome: "served",
      applicationsClosed: true,
      paused: true,
    });
    expect(outcome.approved).toMatchObject({ outcome: "served", paused: true });
    expect(outcome.stranger).toEqual({ outcome: "refused" });
  });

  it("L4B-T5 a withdrawn application, a brand's contact request on the campaign, an active block: refused", async () => {
    const outcome = await scenario(async (tx) => {
      const w = await world(tx);
      const blocked = await newCreator(tx);
      const solicited = await newCreator(tx);
      await moveIntroduction(
        tx,
        await apply(tx, w.creator, w.campaign, w.terms),
        "withdrawn",
      );
      await apply(tx, blocked, w.campaign, w.terms);
      await request(
        tx,
        w.brand,
        await aliasOf(tx, solicited),
        w.terms,
        w.campaign,
      );
      await moveCampaign(tx, w.campaign, "paused");
      await block(tx, w.brand, blocked);
      return {
        withdrawn: await recordOf(tx, w.creator, w.campaign),
        solicited: await recordOf(tx, solicited, w.campaign),
        blocked: await recordOf(tx, blocked, w.campaign),
      };
    });
    expect(outcome).toEqual({
      withdrawn: { outcome: "refused" },
      solicited: { outcome: "refused" },
      blocked: { outcome: "refused" },
    });
  });

  it("L4B-T5 a closed campaign, or a brand no longer active, is refused even to its applicant; each read journaled", async () => {
    const outcome = await scenario(async (tx) => {
      const w = await world(tx);
      const other = await world(tx);
      await apply(tx, w.creator, w.campaign, w.terms);
      await apply(tx, w.creator, other.campaign, w.terms);
      await moveCampaign(tx, w.campaign, "closed");
      await moveCampaign(tx, other.campaign, "paused");
      await tx`update identity.accounts set status = 'suspended', suspended_at = now()
                 where id = ${other.brand}`;
      const closed = await recordOf(tx, w.creator, w.campaign);
      const suspended = await recordOf(tx, w.creator, other.campaign);
      const journal = await tx<{ campaign_id: string; outcome: string }[]>`
        select campaign_id::text, outcome::text from search.creator_campaign_reads
         where creator_account_id = ${w.creator} and kind = 'record'
         order by id`;
      return { w, other, closed, suspended, journal };
    });
    expect(outcome.closed).toEqual({ outcome: "refused" });
    expect(outcome.suspended).toEqual({ outcome: "refused" });
    expect(outcome.journal).toEqual([
      { campaign_id: outcome.w.campaign, outcome: "refused" },
      { campaign_id: outcome.other.campaign, outcome: "refused" },
    ]);
  });
});

// L4B-02: the state of a pair for the brand ---------------------------------------------------------------

describe("L4B-02 the state of a pair for the brand (l4b/modele.md §6; 11 RG53)", () => {
  it("L4B-02 available, then requested with its date, then open with its id", async () => {
    const outcome = await scenario(async (tx) => {
      const w = await world(tx);
      const available = await pairStateOf(tx, w.brand, w.alias);
      const introduction = await request(tx, w.brand, w.alias, w.terms);
      const requested = await pairStateOf(tx, w.brand, w.alias);
      const [submission] = await tx<{ created_at: Date }[]>`
        select created_at from matching.interest_submissions where introduction_id = ${introduction}`;
      await moveIntroduction(tx, introduction, "approved");
      const approved = await pairStateOf(tx, w.brand, w.alias);
      await moveIntroduction(tx, introduction, "revealed");
      const open = await pairStateOf(tx, w.brand, w.alias);
      return {
        introduction,
        submitted: submission?.created_at,
        available,
        requested,
        approved,
        open,
      };
    });
    expect(outcome.available).toEqual({
      state: "available",
      introduction_id: null,
      requested_at: null,
    });
    expect(outcome.requested).toEqual({
      state: "requested",
      introduction_id: null,
      requested_at: outcome.submitted,
    });
    expect(outcome.approved).toEqual(outcome.requested);
    expect(outcome.open).toEqual({
      state: "open",
      introduction_id: outcome.introduction,
      requested_at: null,
    });
  });

  it("L4B-02 the creator's application, a block, an unknown alias, a request over: available", async () => {
    const outcome = await scenario(async (tx) => {
      const w = await world(tx);
      const blocked = await newCreator(tx);
      const over = await newCreator(tx);
      await moveIntroduction(
        tx,
        await apply(tx, w.creator, w.campaign, w.terms),
        "approved",
      );
      await block(tx, w.brand, blocked);
      const request_ = await request(
        tx,
        w.brand,
        await aliasOf(tx, over),
        w.terms,
      );
      await moveIntroduction(tx, request_, "withdrawn");
      return [
        await pairStateOf(tx, w.brand, w.alias),
        await pairStateOf(tx, w.brand, await aliasOf(tx, blocked)),
        await pairStateOf(tx, w.brand, `unknown-${randomUUID()}`),
        await pairStateOf(tx, w.brand, await aliasOf(tx, over)),
      ];
    });
    for (const state of outcome) {
      expect(state).toEqual({
        state: "available",
        introduction_id: null,
        requested_at: null,
      });
    }
  });

  it("L4B-02 an unpublished brand reads brand_unpublished first, even with a revealed pair", async () => {
    const state = await scenario(async (tx) => {
      const w = await world(tx);
      await moveIntroduction(
        tx,
        await request(tx, w.brand, w.alias, w.terms),
        "revealed",
      );
      await outsideTheGuards(
        tx,
        () =>
          tx`update profiles.advertiser_profiles set status = 'draft' where account_id = ${w.brand}`,
      );
      return pairStateOf(tx, w.brand, w.alias);
    });
    expect(state).toEqual({
      state: "brand_unpublished",
      introduction_id: null,
      requested_at: null,
    });
  });

  it("L4B-02 a creator, an agent or a role not held never reads a pair", async () => {
    const outcome = await scenario(async (tx) => {
      const w = await world(tx);
      return {
        creator: await asParty(tx, "creator", w.creator, PAIR, [w.alias]),
        agent: await actAsInternal(tx, "influx_agent", AGENT_SESSION, () =>
          run(tx, PAIR, [w.alias]),
        ),
        notHeld: await actAsMember(
          tx,
          "influx_advertiser",
          session("advertiser", w.creator),
          () => run(tx, PAIR, [w.alias]),
        ),
      };
    });
    expect(outcome.creator.outcome === "error" && outcome.creator.code).toBe(
      INSUFFICIENT_PRIVILEGE,
    );
    expect(outcome.agent.outcome === "error" && outcome.agent.code).toBe(
      INSUFFICIENT_PRIVILEGE,
    );
    expect(detailOf(outcome.notHeld)).toBe(
      `${INSUFFICIENT_PRIVILEGE} introduction_forbidden`,
    );
  });
});
