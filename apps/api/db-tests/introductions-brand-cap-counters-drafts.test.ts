// L4B-01 (L4B-T1, L4B-T2, L4B-T3; jalons/l4b/01.md; l4b/modele.md §1 to §3): the brand's cap P5, the
// member's counters and the drafts with their purge (0418).
// - P5: the Nth active contact request passes, the N+1th answers {state: cap_reached} as a committed
//   result, journaled once per 24 h; the same answer whatever the creator; a storefront not published
//   is the caller unavailable; the place given back on a refusal, a withdrawal, an expiry and a reveal;
//   a proposal never counted; since 0420 (modele §10, L4BS-1) an attachment to a queued application
//   counted as a request, withdrawn by the brand alone, its withdrawal no attempt of the creator's
//   (L4BS-2); two committed connections at N-1, with or without an attachment.
// - The counters: read by their holder only, no argument; a brand, an agent or another creator gets
//   the refusal an unknown gets.
// - The drafts: written through save_application_draft only; purged by the worker when the campaign is
//   closed or rejected, or after application_draft_retention_days; a paused campaign's draft and a
//   submission never.
// Each case but the race runs in a rolled-back transaction of the local superuser, which first closes
// the campaigns earlier files left published, writes the fixtures outside the guards and acts as
// apps/api does (influx_app, then the member or internal role of the session).
import {
  accountIdOf,
  closeStalePublishedCampaigns,
  connectAsLocalSuperuser,
  inRolledBackTransaction,
  type UserContext,
} from "@influx/test-kit/db";
import { randomUUID } from "node:crypto";
import type postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { civilDateIn } from "./campaign-dates-kit.ts";
import { publishAsInflux } from "./campaign-publication-kit.ts";
import {
  actAs,
  actAsInternal,
  actAsMember,
  localSuperuser,
  lockWaitersBehind,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Db = postgres.Sql | postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;

const agentA = accountIdOf("agent", "a");
const adminA = accountIdOf("admin", "a");

const P5 = "contact_request_max_active_per_advertiser";
const RETENTION = "application_draft_retention_days";
const PITCH = `L4B-T1 pitch ${"p".repeat(130)}`;
const FORMATS = [{ network_code: "instagram", format_code: "instagram_reel" }];
const INSUFFICIENT_PRIVILEGE = "42501";

type Outcome<T> =
  | { outcome: "rows"; rows: T[] }
  | { outcome: "error"; code: string; detail: string | undefined };

type Answer = { state: string; introduction_id?: string; cap_key?: string };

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

/** The answer of the door, or the SQLSTATE and detail it raised. */
function stateOf(outcome: Outcome<{ answer: Answer }>): string {
  if (outcome.outcome === "error") return `error ${detailOf(outcome)}`;
  const answer = outcome.rows[0]?.answer;
  if (answer === undefined) throw new Error("the door answered no row");
  return answer.cap_key === undefined
    ? answer.state
    : `${answer.state} ${answer.cap_key}`;
}

function introductionOf(outcome: Outcome<{ answer: Answer }>): string {
  const id = rowsOf(outcome)[0]?.answer.introduction_id;
  if (id === undefined) throw new Error("no introduction in the answer");
  return id;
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

function creatorSession(accountId: string): UserContext {
  return { accountId, role: "creator", aal: "aal1" };
}

function brandSession(accountId: string): UserContext {
  return { accountId, role: "advertiser", aal: "aal1" };
}

/** A brand asks to meet the creator of `alias` (a whole entry), `campaign` attached if given. */
function request(
  tx: Tx,
  brand: string,
  alias: string,
  terms: string,
  campaign: string | null = null,
): Promise<Outcome<{ answer: Answer }>> {
  return actAsMember(tx, "influx_advertiser", brandSession(brand), () =>
    run(
      tx,
      "select matching.open_introduction(p_origin => 'brand_contact_request', " +
        "p_terms_version_id => $1::uuid, p_campaign_id => $2::uuid, p_creator_alias => $3::text, " +
        "p_pitch => $4::text, p_formats => $5::text::jsonb) as answer",
      [terms, campaign, alias, PITCH, JSON.stringify(FORMATS)],
    ),
  );
}

/** A creator applies to `campaign` with a whole entry. */
function apply(
  tx: Tx,
  creator: string,
  campaign: string,
  terms: string,
): Promise<Outcome<{ answer: Answer }>> {
  return actAsMember(tx, "influx_creator", creatorSession(creator), () =>
    run(
      tx,
      "select matching.open_introduction(p_origin => 'creator_application', " +
        "p_terms_version_id => $1::uuid, p_campaign_id => $2::uuid, p_pitch => $3::text, " +
        "p_accepts_gift => true, p_available_on_period => true, p_formats => $4::text::jsonb) " +
        "as answer",
      [terms, campaign, PITCH, JSON.stringify(FORMATS)],
    ),
  );
}

type Counter = {
  cap_key: string;
  used: number;
  cap: number;
  releases_at: string | null;
};

const COUNTERS =
  "select cap_key, used, cap, releases_at::text from matching.read_own_counters() order by cap_key";

function countersAs(
  tx: Tx,
  role: "influx_advertiser" | "influx_creator",
  context: UserContext,
): Promise<Outcome<Counter>> {
  return actAsMember(tx, role, context, () => run<Counter>(tx, COUNTERS));
}

type MemberRole = "influx_advertiser" | "influx_creator";

function sessionOf(role: MemberRole, accountId: string): UserContext {
  return role === "influx_advertiser"
    ? brandSession(accountId)
    : creatorSession(accountId);
}

/** The member withdraws `introduction` through the door of apps/api. */
function withdraw(
  tx: Tx,
  role: MemberRole,
  accountId: string,
  introduction: string,
): Promise<Outcome<{ answer: unknown }>> {
  return actAsMember(tx, role, sessionOf(role, accountId), () =>
    run<{ answer: unknown }>(
      tx,
      "select matching.withdraw_introduction($1::uuid) as answer",
      [introduction],
    ),
  );
}

/** What the member reads of `introduction`: its state and whether its submission is an attempt. */
async function readOf(
  tx: Tx,
  role: MemberRole,
  accountId: string,
  introduction: string,
): Promise<{ state: string; attempt: boolean | null } | undefined> {
  const rows = rowsOf(
    await actAsMember(tx, role, sessionOf(role, accountId), () =>
      run<{ state: string; attempt: boolean | null }>(
        tx,
        "select r.state, (r.own_submission ->> 'counts_as_attempt')::boolean as attempt " +
          "from matching.read_own_introductions($1::uuid) r",
        [introduction],
      ),
    ),
  );
  return rows[0];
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
    values (${id}, ${randomUUID()}, ${`l4b-t1-${id}@example.test`}, now(), 'FR', 'fr',
            'L4B T1 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

/** A creator account and its storefront, in draft (enough to apply) or published (to be found). */
async function newCreator(
  tx: Db,
  options: { published?: boolean } = {},
): Promise<string> {
  const id = await newAccount(tx, "creator");
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${id}, profiles.new_creator_alias(), 'FR')`;
  if (options.published === true) {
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

/** A brand whose profile is complete, published (or left in draft), with an active logo. */
async function newBrand(
  tx: Db,
  options: { published?: boolean } = {},
): Promise<string> {
  const id = await newAccount(tx, "advertiser");
  await tx`
    insert into profiles.advertiser_profiles
      (account_id, legal_name, primary_sector_code, company_size_band, website_domain, presentation,
       exclusivity_band, collaboration_rhythm, offers_non_monetary, contact_role)
    values (${id}, 'L4B T1 Brand', 'beauty_personal_care', '11_50', 'l4b-t1-brand.example',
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
  if (options.published !== false) {
    await tx`update profiles.advertiser_profiles set status = 'published' where account_id = ${id}`;
  }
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
    values (${brand}, 'pending_review', 'L4B T1 campaign title', 'product_placement',
            ${`L4B T1 summary ${"s".repeat(120)}`}, ${`L4B T1 brief ${"b".repeat(300)}`},
            'L4B-T1-REF', ${`L4B T1 product ${"p".repeat(20)}`}, 'sports_leisure',
            'L4B T1 restrictions', true, 'under_100', true, 'brand', 'organic_repost', '3m',
            'worldwide', 'none', '5bd', 'mixed', 'EUR', 'cash', '500_1000', 3, 3000000, ${closeOn},
            ${closeOn}, ${closeOn}, ${endsOn}, 50, now())
    returning id::text`;
  if (row === undefined) throw new Error("no campaign");
  await tx`
    insert into campaigns.campaign_key_messages (campaign_id, position, body)
    values (${row.id}, 1, 'L4B T1 key message')`;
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

async function setSetting(tx: Db, key: string, value: number): Promise<void> {
  await tx`
    update backoffice.operational_settings set value = to_jsonb(${value}::int) where key = ${key}`;
}

/** The brand's P5 counter, NULL without its row. */
async function quotaOf(tx: Db, brand: string): Promise<number | null> {
  const [row] = await tx<{ n: number }[]>`
    select active_count as n from matching.contact_request_quotas
     where advertiser_account_id = ${brand}`;
  return row?.n ?? null;
}

/** `count` published creators. */
async function publishedCreators(tx: Db, count: number): Promise<string[]> {
  const ids: string[] = [];
  for (let i = 0; i < count; i += 1) {
    ids.push(await newCreator(tx, { published: true }));
  }
  return ids;
}

/** A campaign moved to `status` outside the guards (the cycle stamps written as the trigger would). */
async function moveCampaign(
  tx: Tx,
  campaign: string,
  status: "paused" | "closed" | "erased" | "rejected",
): Promise<void> {
  await tx.unsafe("set local session_replication_role = replica");
  if (status === "paused") {
    await tx`update campaigns.campaigns set status = 'paused', paused_at = now(),
                    pause_origin = 'influx' where id = ${campaign}`;
  } else if (status === "closed") {
    await tx`update campaigns.campaigns set status = 'closed', closed_at = now()
              where id = ${campaign}`;
  } else if (status === "erased") {
    await tx`update campaigns.campaigns set status = 'closed', closed_at = now(), erased_at = now()
              where id = ${campaign}`;
  } else {
    await tx`update campaigns.campaigns set status = 'rejected' where id = ${campaign}`;
  }
  await tx.unsafe("set local session_replication_role = origin");
}

/** A draft written as the migration role, `daysOld` days since its last save, one format. */
async function draftOf(
  tx: Db,
  creator: string,
  campaign: string,
  daysOld = 0,
): Promise<void> {
  await tx`
    insert into matching.application_drafts
      (creator_account_id, campaign_id, pitch, created_at, updated_at)
    values (${creator}, ${campaign}, 'L4B-T3 draft', now() - make_interval(days => ${daysOld}),
            now() - make_interval(days => ${daysOld}))`;
  await tx`
    insert into matching.application_draft_formats
      (creator_account_id, campaign_id, network_code, format_code)
    values (${creator}, ${campaign}, 'instagram', 'instagram_reel')`;
}

/** The drafts and formats left of `pairs` (creator, campaign), in their order. */
async function draftsLeft(
  tx: Db,
  pairs: readonly (readonly [string, string])[],
): Promise<{ drafts: number; formats: number }[]> {
  const out: { drafts: number; formats: number }[] = [];
  for (const [creator, campaign] of pairs) {
    const [row] = await tx<{ drafts: number; formats: number }[]>`
      select (select count(*)::int from matching.application_drafts
               where creator_account_id = ${creator} and campaign_id = ${campaign}) as drafts,
             (select count(*)::int from matching.application_draft_formats
               where creator_account_id = ${creator} and campaign_id = ${campaign}) as formats`;
    out.push(row ?? { drafts: -1, formats: -1 });
  }
  return out;
}

/** An open application_draft_purge run of today; the purge on it, as the worker. */
async function purgeRun(tx: Tx) {
  await tx.unsafe("set local session_replication_role = replica");
  await tx`
    delete from ops.periodic_runs
     where task_code::text = 'application_draft_purge'
       and period_key = to_char(now() at time zone 'UTC', 'YYYY-MM-DD')`;
  await tx.unsafe("set local session_replication_role = origin");
  const [opened] = await tx<{ id: string }[]>`
    insert into ops.periodic_runs (task_code, period_key)
    values ('application_draft_purge', to_char(now() at time zone 'UTC', 'YYYY-MM-DD'))
    returning id::text`;
  if (opened === undefined) throw new Error("no run");
  return {
    id: opened.id,
    purge: async (): Promise<number> => {
      const [row] = await actAs(tx, "worker", () =>
        tx.unsafe<{ n: number }[]>(
          "select ops.purge_application_drafts($1::uuid, 1::smallint) as n",
          [opened.id],
        ),
      );
      return Number(row?.n);
    },
  };
}

function capEvents(tx: Db, brand: string) {
  return tx<{ payload: Record<string, unknown> }[]>`
    select payload from audit.audit_events
     where subject_id = ${brand} and event_type = 'introduction.cap_reached'
     order by recorded_at, seq`;
}

// L4B-T1: P5 ---------------------------------------------------------------------------------------

describe("L4B-T1 the brand's cap P5 (l4b/modele.md §1)", () => {
  it("L4B-T1 the Nth active contact request passes, the N+1th answers cap_reached as a committed result and writes nothing", async () => {
    const outcome = await scenario(async (tx) => {
      await setSetting(tx, P5, 2);
      const brand = await newBrand(tx);
      const terms = await termsInForce(tx);
      const creators = await publishedCreators(tx, 3);
      const states: string[] = [];
      for (const creator of creators) {
        states.push(
          stateOf(await request(tx, brand, await aliasOf(tx, creator), terms)),
        );
      }
      const [written] = await tx<
        { intros: number; submissions: number; accepted: number }[]
      >`
        select (select count(*)::int from matching.introductions
                 where advertiser_account_id = ${brand}) as intros,
               (select count(*)::int from matching.interest_submissions
                 where submitted_by_account_id = ${brand}) as submissions,
               (select count(*)::int from identity.terms_acceptances
                 where account_id = ${brand} and introduction_id is not null) as accepted`;
      return { states, quota: await quotaOf(tx, brand), written };
    });
    expect(outcome).toEqual({
      states: ["submitted", "submitted", `cap_reached ${P5}`],
      quota: 2,
      written: { intros: 2, submissions: 2, accepted: 2 },
    });
  });

  it("L4B-T1 journals introduction.cap_reached {cap_key} once over two refusals within 24 h (the register line of 0407)", async () => {
    const outcome = await scenario(async (tx) => {
      await setSetting(tx, P5, 1);
      const brand = await newBrand(tx);
      const terms = await termsInForce(tx);
      const [first, second, third] = await publishedCreators(tx, 3);
      const states = [
        stateOf(
          await request(tx, brand, await aliasOf(tx, first ?? ""), terms),
        ),
        stateOf(
          await request(tx, brand, await aliasOf(tx, second ?? ""), terms),
        ),
        stateOf(
          await request(tx, brand, await aliasOf(tx, third ?? ""), terms),
        ),
      ];
      const refusals = await tx<{ refusal_code: string }[]>`
        select refusal_code from matching.open_refusals where account_id = ${brand}`;
      return {
        states,
        events: (await capEvents(tx, brand)).map((line) => line.payload),
        refusals: refusals.map((line) => line.refusal_code),
      };
    });
    expect(outcome).toEqual({
      states: ["submitted", `cap_reached ${P5}`, `cap_reached ${P5}`],
      events: [{ cap_key: P5 }],
      refusals: [P5],
    });
  });

  it("L4B-T1 at the cap the answer never depends on the creator: published, unknown, in draft, blocked or suspended, all cap_reached", async () => {
    const outcome = await scenario(async (tx) => {
      await setSetting(tx, P5, 1);
      const brand = await newBrand(tx);
      const terms = await termsInForce(tx);
      const [taken, published, blocked, suspended] = await publishedCreators(
        tx,
        4,
      );
      const draft = await newCreator(tx);
      stateOf(await request(tx, brand, await aliasOf(tx, taken ?? ""), terms));
      await tx`
        insert into matching.block_reasons (code, label_key, available_to_side, requires_comment,
                                            is_active)
        values ('l_four_b_probe', 'block.reason.l_four_b_probe', 'advertiser', false, true)
        on conflict do nothing`;
      await tx`
        insert into matching.party_blocks
          (advertiser_account_id, creator_account_id, blocked_by_account_id, blocked_by_side,
           reason_code)
        values (${brand}, ${blocked ?? ""}, ${brand}, 'advertiser', 'l_four_b_probe')`;
      await tx`update identity.accounts set status = 'suspended', suspended_at = now()
                where id = ${suspended ?? ""}`;
      const aliases = {
        published: await aliasOf(tx, published ?? ""),
        unknown: "l4b-no-such-alias",
        draft: await aliasOf(tx, draft),
        blocked: await aliasOf(tx, blocked ?? ""),
        suspended: await aliasOf(tx, suspended ?? ""),
      };
      const states: Record<string, string> = {};
      for (const [label, alias] of Object.entries(aliases)) {
        states[label] = stateOf(await request(tx, brand, alias, terms));
      }
      return states;
    });
    const cap = `cap_reached ${P5}`;
    expect(outcome).toEqual({
      published: cap,
      unknown: cap,
      draft: cap,
      blocked: cap,
      suspended: cap,
    });
  });

  it("L4B-T1 a brand whose storefront is not published is the caller unavailable (merged), counted nowhere", async () => {
    const outcome = await scenario(async (tx) => {
      const draftBrand = await newBrand(tx, { published: false });
      const bareBrand = await newAccount(tx, "advertiser");
      const terms = await termsInForce(tx);
      const [creator] = await publishedCreators(tx, 1);
      const alias = await aliasOf(tx, creator ?? "");
      const states = [
        stateOf(await request(tx, draftBrand, alias, terms)),
        stateOf(await request(tx, bareBrand, alias, terms)),
      ];
      const refusals = await tx<{ refusal_code: string }[]>`
        select refusal_code from matching.open_refusals
         where account_id = any(${[draftBrand, bareBrand]}::uuid[]) order by account_id`;
      return {
        states,
        refusals: refusals.map((line) => line.refusal_code),
        quotas: [await quotaOf(tx, draftBrand), await quotaOf(tx, bareBrand)],
      };
    });
    expect(outcome).toEqual({
      states: ["unavailable", "unavailable"],
      refusals: ["caller_unavailable", "caller_unavailable"],
      quotas: [null, null],
    });
  });

  it("L4B-T1 gives the place back on a rejection, a withdrawal, an expiry and a reveal, once, never below zero", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const terms = await termsInForce(tx);
      const creators = await publishedCreators(tx, 4);
      const ids: string[] = [];
      for (const creator of creators) {
        ids.push(
          introductionOf(
            await request(tx, brand, await aliasOf(tx, creator), terms),
          ),
        );
      }
      const [rejected, withdrawn, expired, shown] = ids as [
        string,
        string,
        string,
        string,
      ];
      const seen: (number | null)[] = [await quotaOf(tx, brand)];
      const step = async (statement: string, parameters: Parameter[]) => {
        rowsOf(await run(tx, statement, parameters));
      };
      const claim =
        "update matching.introductions set status = 'in_review', claimed_by_agent_id = $2, " +
        "claimed_at = now(), claim_expires_at = now() + interval '4 hours' where id = $1";
      await step(claim, [rejected, agentA]);
      await step(
        "update matching.introductions set status = 'rejected', " +
          "rejection_reason_code = 'motive_insufficient', decided_at = now() where id = $1",
        [rejected],
      );
      seen.push(await quotaOf(tx, brand));
      await step(
        "update matching.introductions set status = 'withdrawn', withdrawn_by_side = 'advertiser' where id = $1",
        [withdrawn],
      );
      seen.push(await quotaOf(tx, brand));
      await step(
        "update matching.introductions set status = 'expired', expiry_reason = 'campaign_closed' " +
          "where id = $1",
        [expired],
      );
      seen.push(await quotaOf(tx, brand));
      await step(claim, [shown, agentA]);
      await step(
        "update matching.introductions set status = 'approved', owner_agent_id = $2, " +
          "decided_at = now() where id = $1",
        [shown, agentA],
      );
      seen.push(await quotaOf(tx, brand));
      await step(
        "update matching.introductions set advertiser_accepted_at = now(), " +
          "advertiser_terms_version_id = $2, creator_accepted_at = now(), " +
          "creator_terms_version_id = $2, identity_revealed_at = now() where id = $1",
        [shown, terms],
      );
      seen.push(await quotaOf(tx, brand));
      // a closed one written again in its state: no second place given back, never below zero
      await step(
        "update matching.introductions set status = 'withdrawn' where id = $1",
        [withdrawn],
      );
      seen.push(await quotaOf(tx, brand));
      return seen;
    });
    expect(outcome).toEqual([4, 3, 2, 1, 1, 0, 0]);
  });

  it("L4B-T1 a place given back by the brand's own withdrawal is taken again by its next request", async () => {
    const outcome = await scenario(async (tx) => {
      await setSetting(tx, P5, 1);
      const brand = await newBrand(tx);
      const terms = await termsInForce(tx);
      const [first, second] = await publishedCreators(tx, 2);
      const opened = await request(
        tx,
        brand,
        await aliasOf(tx, first ?? ""),
        terms,
      );
      const refused = stateOf(
        await request(tx, brand, await aliasOf(tx, second ?? ""), terms),
      );
      const withdrawn = await actAsMember(
        tx,
        "influx_advertiser",
        brandSession(brand),
        () =>
          run<{ answer: unknown }>(
            tx,
            "select matching.withdraw_introduction($1::uuid) as answer",
            [introductionOf(opened)],
          ),
      );
      const afterWithdrawal = await quotaOf(tx, brand);
      const again = stateOf(
        await request(tx, brand, await aliasOf(tx, second ?? ""), terms),
      );
      return {
        refused,
        withdrawn: detailOf(withdrawn),
        afterWithdrawal,
        again,
        quota: await quotaOf(tx, brand),
      };
    });
    expect(outcome).toEqual({
      refused: `cap_reached ${P5}`,
      withdrawn: "ok",
      afterWithdrawal: 0,
      again: "submitted",
      quota: 1,
    });
  });

  it("L4B-T1 an attachment to a creator's queued application takes a place as a request does (modele §10, L4BS-1); an INFLUXX proposal never; an application is untouched by the brand's cap", async () => {
    const outcome = await scenario(async (tx) => {
      await setSetting(tx, P5, 1);
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const terms = await termsInForce(tx);
      const applicant = await newCreator(tx, { published: true });
      const applied = stateOf(await apply(tx, applicant, campaign, terms));
      const attached = stateOf(
        await request(tx, brand, await aliasOf(tx, applicant), terms, campaign),
      );
      const proposed = await newCreator(tx, { published: true });
      rowsOf(
        await run(
          tx,
          "insert into matching.introductions (reference, origin, origin_reason, " +
            "advertiser_account_id, creator_account_id, campaign_id, owner_agent_id, " +
            "advertiser_country_at_intro, creator_country_at_intro, status) values ($1, " +
            "'influx_proposal', 'L4B-T1 proposal', $2, $3, $4, $5, 'FR', 'FR', 'approved')",
          [
            `MER-1999-${String(Date.now()).slice(-6)}`,
            brand,
            proposed,
            campaign,
            agentA,
          ],
        ),
      );
      const afterBoth = await quotaOf(tx, brand);
      const [creator] = await publishedCreators(tx, 1);
      const counted = stateOf(
        await request(tx, brand, await aliasOf(tx, creator ?? ""), terms),
      );
      return {
        applied,
        attached,
        afterBoth,
        counted,
        quota: await quotaOf(tx, brand),
      };
    });
    // inverted by L4B fix-3 (L4BS-1): the attachment was free (afterBoth null, the next request
    // submitted), which told the brand an application was queued on its campaign
    expect(outcome).toEqual({
      applied: "submitted",
      attached: "submitted",
      afterBoth: 1,
      counted: `cap_reached ${P5}`,
      quota: 1,
    });
  });

  it("L4B-T1 the brand attached to a queued application withdraws it as its own request: its place back, it reads withdrawn, the creator a neutral closed with its place back (modele §10, L4BS-1)", async () => {
    const outcome = await scenario(async (tx) => {
      await setSetting(tx, P5, 1);
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const terms = await termsInForce(tx);
      const applicant = await newCreator(tx, { published: true });
      const id = introductionOf(await apply(tx, applicant, campaign, terms));
      const attached = stateOf(
        await request(tx, brand, await aliasOf(tx, applicant), terms, campaign),
      );
      const held = await quotaOf(tx, brand);
      const withdrawn = detailOf(
        await withdraw(tx, "influx_advertiser", brand, id),
      );
      const [row] = await tx<{ status: string; side: string | null }[]>`
        select status::text, withdrawn_by_side::text as side from matching.introductions
         where id = ${id}`;
      const [places] = await tx<{ n: number }[]>`
        select active_applications_count as n from matching.application_quotas
         where creator_account_id = ${applicant}`;
      return {
        attached,
        held,
        withdrawn,
        row,
        quota: await quotaOf(tx, brand),
        places: places?.n,
        brandReads: await readOf(tx, "influx_advertiser", brand, id),
        creatorReads: await readOf(tx, "influx_creator", applicant, id),
        again: detailOf(await withdraw(tx, "influx_advertiser", brand, id)),
      };
    });
    expect(outcome).toEqual({
      attached: "submitted",
      held: 1,
      withdrawn: "ok",
      row: { status: "withdrawn", side: "advertiser" },
      quota: 0,
      places: 0,
      brandReads: { state: "withdrawn", attempt: null },
      creatorReads: { state: "closed", attempt: false },
      again: "P0002 introduction_not_found",
    });
  });

  it("L4B-T1 L4BS-2: a closure by the brand is no attempt of the creator's; it applies again to the campaign, attached or not, and its own withdrawal still counts", async () => {
    const outcome = await scenario(async (tx) => {
      await setSetting(tx, "application_max_per_creator_campaign", 2);
      await setSetting(tx, "application_max_new_per_creator_24h", 10);
      await setSetting(tx, "application_max_active_per_creator", 10);
      const brand = await newBrand(tx);
      const [first, second] = [
        await newCampaign(tx, brand),
        await newCampaign(tx, brand),
      ];
      const terms = await termsInForce(tx);
      const creator = await newCreator(tx, { published: true });
      const alias = await aliasOf(tx, creator);
      // on the first campaign the creator applied and the brand attached; on the second the brand
      // asked and the creator attached: the brand withdraws both
      const applied = introductionOf(await apply(tx, creator, first, terms));
      stateOf(await request(tx, brand, alias, terms, first));
      const requested = introductionOf(
        await request(tx, brand, alias, terms, second),
      );
      stateOf(await apply(tx, creator, second, terms));
      const withdrawals = [
        detailOf(await withdraw(tx, "influx_advertiser", brand, applied)),
        detailOf(await withdraw(tx, "influx_advertiser", brand, requested)),
      ];
      const closed = [
        await readOf(tx, "influx_creator", creator, applied),
        await readOf(tx, "influx_creator", creator, requested),
      ];
      const again = await apply(tx, creator, first, terms);
      const joined = stateOf(await apply(tx, creator, second, terms));
      const [attempts] = await tx<{ ranks: number[] }[]>`
        select array_agg(attempt_no order by created_at, attempt_no)::int[] as ranks
          from matching.interest_submissions
         where submitted_by_account_id = ${creator} and campaign_id = ${first}`;
      // its own withdrawal of the new application is an attempt: the third is refused
      const own = detailOf(
        await withdraw(tx, "influx_creator", creator, introductionOf(again)),
      );
      const third = stateOf(await apply(tx, creator, first, terms));
      const refusals = await tx<{ refusal_code: string }[]>`
        select refusal_code from matching.open_refusals where account_id = ${creator}`;
      return {
        withdrawals,
        closed,
        again: stateOf(again),
        joined,
        ranks: attempts?.ranks,
        own,
        third,
        refusals: refusals.map((line) => line.refusal_code),
      };
    });
    expect(outcome).toEqual({
      withdrawals: ["ok", "ok"],
      closed: [
        { state: "closed", attempt: false },
        { state: "closed", attempt: false },
      ],
      again: "submitted",
      joined: "submitted",
      ranks: [1, 2],
      own: "ok",
      third: "unavailable",
      refusals: ["application_attempt"],
    });
  });

  it("L4B-T1 the trigger holds P5 under its lock (23514 contact_request_cap_reached, the key in DETAIL); a missing key is 55000 contact_request_cap_settings", async () => {
    const outcome = await scenario(async (tx) => {
      await setSetting(tx, P5, 1);
      const brand = await newBrand(tx);
      const [first, second, third] = await publishedCreators(tx, 3);
      const insert = (creator: string, n: number) =>
        run(
          tx,
          "insert into matching.introductions (reference, origin, advertiser_account_id, " +
            "creator_account_id, advertiser_country_at_intro, creator_country_at_intro, status, " +
            "sla_due_at) values ($1, 'brand_contact_request', $2, $3, 'FR', 'FR', " +
            "'pending_review', now() + interval '1 day')",
          [`MER-1998-${String(n).padStart(6, "0")}`, brand, creator],
        );
      const born = detailOf(await insert(first ?? "", 1));
      const over = detailOf(await insert(second ?? "", 2));
      await tx`delete from backoffice.operational_settings where key = ${P5}`;
      const terms = await termsInForce(tx);
      const missing = detailOf(
        await request(tx, brand, await aliasOf(tx, third ?? ""), terms),
      );
      return { born, over, missing, quota: await quotaOf(tx, brand) };
    });
    expect(outcome).toEqual({
      born: "ok",
      over: `23514 ${P5}`,
      missing: "55000 contact_request_cap_settings",
      quota: 1,
    });
  });

  it("L4B-T1 the key is in table, 1 to 100 (23514 otherwise), 10 by default, and the counter reads its table, never a count", async () => {
    const outcome = await scenario(async (tx) => {
      const [row] = await tx<{ value: number }[]>`
        select (value #>> '{}')::int as value from backoffice.operational_settings
         where key = ${P5}`;
      const out = async (value: number) =>
        detailOf(
          await run(
            tx,
            "update backoffice.operational_settings set value = to_jsonb($2::int) where key = $1",
            [P5, value],
          ),
        ).split(" ")[0];
      const ranges = {
        zero: await out(0),
        over: await out(101),
        top: await out(100),
      };
      // the counter, not a count: a row already at the cap refuses the first request
      await setSetting(tx, P5, 3);
      const brand = await newBrand(tx);
      await tx`insert into matching.contact_request_quotas (advertiser_account_id, active_count)
               values (${brand}, 3)`;
      const terms = await termsInForce(tx);
      const [creator] = await publishedCreators(tx, 1);
      const state = stateOf(
        await request(tx, brand, await aliasOf(tx, creator ?? ""), terms),
      );
      return { value: row?.value, ranges, state };
    });
    expect(outcome).toEqual({
      value: 10,
      ranges: { zero: "23514", over: "23514", top: "ok" },
      state: `cap_reached ${P5}`,
    });
  });
});

// L4B-T1: two committed connections -------------------------------------------------------------------

/** The connections of the race: the holder of the brand's counter and two callers, each committing. */
const holder = connectAsLocalSuperuser({ max: 1 });
const callers = [
  connectAsLocalSuperuser({ max: 1 }),
  connectAsLocalSuperuser({ max: 1 }),
] as const;
/** What the race commits, removed or unpublished when the file ends; the counter of the year restored. */
const committed = {
  brands: [] as string[],
  creators: [] as string[],
  campaigns: [] as string[],
  year: new Date().getUTCFullYear(),
  counter: undefined as number | null | undefined,
};

afterAll(async () => {
  await Promise.all([holder, ...callers].map((sql) => sql.end({ timeout: 1 })));
  if (committed.brands.length === 0) return;
  const accounts = [...committed.brands, ...committed.creators];
  // the migration role removes what the race committed, the append-only guards off
  await localSuperuser().begin(async (tx) => {
    await tx.unsafe("set local session_replication_role = replica");
    const intros = await tx<{ id: string }[]>`
      select id::text from matching.introductions
       where advertiser_account_id = any(${committed.brands}::uuid[])`;
    const ids = intros.map((row) => row.id);
    await tx`delete from identity.terms_acceptances where introduction_id = any(${ids}::uuid[])`;
    await tx`
      delete from matching.interest_submission_formats
       where submission_id in (select id from matching.interest_submissions
                                where introduction_id = any(${ids}::uuid[]))`;
    await tx`delete from matching.interest_submissions where introduction_id = any(${ids}::uuid[])`;
    await tx`delete from matching.introductions where id = any(${ids}::uuid[])`;
    await tx`
      delete from matching.contact_request_quotas
       where advertiser_account_id = any(${committed.brands}::uuid[])`;
    await tx`
      delete from matching.application_quotas
       where creator_account_id = any(${committed.creators}::uuid[])`;
    await tx`
      update campaigns.campaigns set status = 'closed', closed_at = now()
       where id = any(${committed.campaigns}::uuid[])`;
    await tx`delete from matching.open_refusals where account_id = any(${accounts}::uuid[])`;
    await tx`
      update profiles.advertiser_profiles set status = 'draft'
       where account_id = any(${committed.brands}::uuid[])`;
    await tx`
      update profiles.creator_public_profiles set status = 'draft', published_at = null
       where account_id = any(${committed.creators}::uuid[])`;
    await tx`
      delete from leads.outbox_events
       where subject_key = any(${accounts.map((id) => `account:${id}`)}::text[])`;
    if (committed.counter === null) {
      await tx`delete from matching.reference_counters where year = ${committed.year}`;
    } else if (committed.counter !== undefined) {
      await tx`
        update matching.reference_counters set last_value = ${committed.counter}
         where year = ${committed.year}`;
    }
  });
});

async function counterOf(sql: Db): Promise<number | null> {
  const [row] = await sql<{ last: string }[]>`
    select last_value::text as last from matching.reference_counters
     where year = ${committed.year}`;
  return row === undefined ? null : Number(row.last);
}

describe("L4B-T1 two contact requests at once at N-1 (modele §1: the counter under its lock)", () => {
  it("L4B-T1 two committed connections request two creators at once with one place left: one submitted, one cap_reached, the counter at N, one reference consumed", async () => {
    const fixtures = await localSuperuser().begin(async (tx) => {
      const brand = await newBrand(tx);
      const creators = await publishedCreators(tx, 2);
      const [cap] = await tx<{ n: number }[]>`
        select (value #>> '{}')::int as n from backoffice.operational_settings where key = ${P5}`;
      const max = cap?.n ?? 10;
      await tx`insert into matching.contact_request_quotas (advertiser_account_id, active_count)
               values (${brand}, ${max - 1})`;
      const aliases = [
        await aliasOf(tx, creators[0] ?? ""),
        await aliasOf(tx, creators[1] ?? ""),
      ];
      return { brand, creators, aliases, max, terms: await termsInForce(tx) };
    });
    committed.brands.push(fixtures.brand);
    committed.creators.push(...fixtures.creators);
    const before = await counterOf(localSuperuser());
    committed.counter = before;
    let pending: Promise<string>[] = [];
    let waiting = 0;
    // the first caller waits behind the lock of the brand's counter, the second behind the first
    await holder.begin(async (held) => {
      const locked = await held`
        select 1 from matching.contact_request_quotas
         where advertiser_account_id = ${fixtures.brand} for update`;
      expect(locked).toHaveLength(1);
      const [self] = await held<
        { pid: number }[]
      >`select pg_backend_pid() as pid`;
      pending = callers.map((sql, i) =>
        sql.begin(async (tx) =>
          stateOf(
            await request(
              tx,
              fixtures.brand,
              fixtures.aliases[i] ?? "",
              fixtures.terms,
            ),
          ),
        ),
      );
      waiting = await lockWaitersBehind(localSuperuser(), self?.pid ?? 0, 2);
    });
    const answers = (await Promise.all(pending)).sort();
    expect(waiting).toBe(2);
    expect(answers).toEqual([`cap_reached ${P5}`, "submitted"]);
    const sql = localSuperuser();
    expect(await quotaOf(sql, fixtures.brand)).toBe(fixtures.max);
    const [row] = await sql<{ intros: number }[]>`
      select count(*)::int as intros from matching.introductions
       where advertiser_account_id = ${fixtures.brand}`;
    expect(row).toEqual({ intros: 1 });
    expect(await counterOf(sql)).toBe((before ?? 0) + 1);
  });

  it("L4B-T1 at N-1 an attachment to a committed application and a request at once: one submitted, one cap_reached, the counter at N, never N+1 (modele §10, L4BS-1)", async () => {
    if (committed.counter === undefined) {
      committed.counter = await counterOf(localSuperuser());
    }
    const fixtures = await localSuperuser().begin(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const terms = await termsInForce(tx);
      const [applicant, other] = await publishedCreators(tx, 2);
      const application = introductionOf(
        await apply(tx, applicant ?? "", campaign, terms),
      );
      const [cap] = await tx<{ n: number }[]>`
        select (value #>> '{}')::int as n from backoffice.operational_settings where key = ${P5}`;
      const max = cap?.n ?? 10;
      await tx`insert into matching.contact_request_quotas (advertiser_account_id, active_count)
               values (${brand}, ${max - 1})`;
      return {
        brand,
        campaign,
        creators: [applicant ?? "", other ?? ""],
        application,
        aliases: [
          await aliasOf(tx, applicant ?? ""),
          await aliasOf(tx, other ?? ""),
        ],
        max,
        terms,
      };
    });
    committed.brands.push(fixtures.brand);
    committed.creators.push(...fixtures.creators);
    committed.campaigns.push(fixtures.campaign);
    let pending: Promise<string>[] = [];
    let waiting = 0;
    // the attachment and the request both wait behind the lock of the brand's counter
    await holder.begin(async (held) => {
      const locked = await held`
        select 1 from matching.contact_request_quotas
         where advertiser_account_id = ${fixtures.brand} for update`;
      expect(locked).toHaveLength(1);
      const [self] = await held<
        { pid: number }[]
      >`select pg_backend_pid() as pid`;
      pending = callers.map((sql, i) =>
        sql.begin(async (tx) =>
          stateOf(
            await request(
              tx,
              fixtures.brand,
              fixtures.aliases[i] ?? "",
              fixtures.terms,
              i === 0 ? fixtures.campaign : null,
            ),
          ),
        ),
      );
      waiting = await lockWaitersBehind(localSuperuser(), self?.pid ?? 0, 2);
    });
    const answers = (await Promise.all(pending)).sort();
    expect(waiting).toBe(2);
    expect(answers).toEqual([`cap_reached ${P5}`, "submitted"]);
    const sql = localSuperuser();
    expect(await quotaOf(sql, fixtures.brand)).toBe(fixtures.max);
    const [row] = await sql<
      { requests: number; attached: number; submissions: number }[]
    >`
      select (select count(*)::int from matching.introductions
               where advertiser_account_id = ${fixtures.brand}
                 and origin = 'brand_contact_request') as requests,
             (select count(*)::int from matching.introductions
               where id = ${fixtures.application}
                 and advertiser_accepted_at is not null) as attached,
             (select count(*)::int from matching.interest_submissions
               where submitted_by_account_id = ${fixtures.brand}) as submissions`;
    // exactly one of the two took the last place, the loser wrote nothing
    expect((row?.requests ?? 0) + (row?.attached ?? 0)).toBe(1);
    expect(row?.submissions).toBe(1);
  });
});

// L4B-T2: the counters ---------------------------------------------------------------------------------

describe("L4B-T2 the member's counters, read by their holder only (l4b/modele.md §2)", () => {
  it("L4B-T2 a creator reads P1 and P2, its own, never P3 nor P4; no row yet reads zero", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const terms = await termsInForce(tx);
      const fresh = await newCreator(tx);
      const applicant = await newCreator(tx);
      stateOf(await apply(tx, applicant, campaign, terms));
      return {
        fresh: rowsOf(
          await countersAs(tx, "influx_creator", creatorSession(fresh)),
        ),
        applicant: rowsOf(
          await countersAs(tx, "influx_creator", creatorSession(applicant)),
        ),
      };
    });
    expect(outcome).toEqual({
      fresh: [
        {
          cap_key: "application_max_active_per_creator",
          used: 0,
          cap: 10,
          releases_at: null,
        },
        {
          cap_key: "application_max_new_per_creator_24h",
          used: 0,
          cap: 5,
          releases_at: null,
        },
      ],
      applicant: [
        {
          cap_key: "application_max_active_per_creator",
          used: 1,
          cap: 10,
          releases_at: null,
        },
        {
          cap_key: "application_max_new_per_creator_24h",
          used: 1,
          cap: 5,
          releases_at: null,
        },
      ],
    });
  });

  it("L4B-T2 P2 reached tells when its first place comes back: the oldest submission of the window + 24 h; out of the window, not counted", async () => {
    const outcome = await scenario(async (tx) => {
      await setSetting(tx, "application_max_new_per_creator_24h", 2);
      const creator = await newCreator(tx);
      const [stamps] = await tx<{ oldest: string; expected: string }[]>`
        select (now() - interval '5 hours')::text as oldest,
               (now() - interval '5 hours' + interval '24 hours')::text as expected`;
      await tx`
        insert into matching.application_quotas
          (creator_account_id, active_applications_count, recent_submitted_at)
        values (${creator}, 2, array[now() - interval '30 hours', now() - interval '5 hours',
                                     now() - interval '1 hour'])`;
      const rows = rowsOf(
        await countersAs(tx, "influx_creator", creatorSession(creator)),
      );
      return { rows, expected: stamps?.expected };
    });
    expect(outcome.rows).toEqual([
      {
        cap_key: "application_max_active_per_creator",
        used: 2,
        cap: 10,
        releases_at: null,
      },
      {
        cap_key: "application_max_new_per_creator_24h",
        used: 2,
        cap: 2,
        releases_at: outcome.expected,
      },
    ]);
  });

  it("L4B-T2 a brand reads P5, its own, zero before its first request", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const before = rowsOf(
        await countersAs(tx, "influx_advertiser", brandSession(brand)),
      );
      const terms = await termsInForce(tx);
      const [creator] = await publishedCreators(tx, 1);
      stateOf(
        await request(tx, brand, await aliasOf(tx, creator ?? ""), terms),
      );
      const after = rowsOf(
        await countersAs(tx, "influx_advertiser", brandSession(brand)),
      );
      return { before, after };
    });
    expect(outcome).toEqual({
      before: [{ cap_key: P5, used: 0, cap: 10, releases_at: null }],
      after: [{ cap_key: P5, used: 1, cap: 10, releases_at: null }],
    });
  });

  it("L4B-T2 another creator reads its own counters only; a session whose role is not held gets 42501 introduction_forbidden, as an unknown", async () => {
    const outcome = await scenario(async (tx) => {
      const busy = await newCreator(tx);
      const other = await newCreator(tx);
      const brand = await newBrand(tx);
      await tx`
        insert into matching.application_quotas (creator_account_id, active_applications_count)
        values (${busy}, 7)`;
      const used = (rows: Counter[]) => rows.map((row) => row.used);
      return {
        busy: used(
          rowsOf(await countersAs(tx, "influx_creator", creatorSession(busy))),
        ),
        other: used(
          rowsOf(await countersAs(tx, "influx_creator", creatorSession(other))),
        ),
        brandAsCreator: detailOf(
          await countersAs(tx, "influx_creator", creatorSession(brand)),
        ),
        creatorAsBrand: detailOf(
          await countersAs(tx, "influx_advertiser", brandSession(busy)),
        ),
        unknown: detailOf(
          await countersAs(tx, "influx_creator", creatorSession(randomUUID())),
        ),
      };
    });
    expect(outcome).toEqual({
      busy: [7, 0],
      other: [0, 0],
      brandAsCreator: `${INSUFFICIENT_PRIVILEGE} introduction_forbidden`,
      creatorAsBrand: `${INSUFFICIENT_PRIVILEGE} introduction_forbidden`,
      unknown: `${INSUFFICIENT_PRIVILEGE} introduction_forbidden`,
    });
  });

  it("L4B-T2 an agent and an admin hold no EXECUTE (42501), nor influx_app, anon or the worker; no member reads the counter's table", async () => {
    const outcome = await scenario(async (tx) => {
      const agent = await actAsInternal(
        tx,
        "influx_agent",
        { accountId: agentA, role: "agent", aal: "aal2" },
        () => run(tx, COUNTERS),
      );
      const admin = await actAsInternal(
        tx,
        "influx_admin",
        { accountId: adminA, role: "admin", aal: "aal2" },
        () => run(tx, COUNTERS),
      );
      const brand = await newBrand(tx);
      const table = await actAsMember(
        tx,
        "influx_advertiser",
        brandSession(brand),
        () => run(tx, "select 1 from matching.contact_request_quotas"),
      );
      const [grants] = await tx<Row[]>`
        select has_function_privilege('influx_app', 'matching.read_own_counters()', 'EXECUTE') as app,
               has_function_privilege('anon', 'matching.read_own_counters()', 'EXECUTE') as anon,
               has_function_privilege('influx_worker', 'matching.read_own_counters()', 'EXECUTE')
                 as worker,
               has_function_privilege('influx_advertiser', 'matching.read_own_counters()', 'EXECUTE')
                 as brand,
               has_function_privilege('influx_creator', 'matching.read_own_counters()', 'EXECUTE')
                 as creator`;
      return {
        agent: detailOf(agent).split(" ")[0],
        admin: detailOf(admin).split(" ")[0],
        table: detailOf(table).split(" ")[0],
        grants,
      };
    });
    expect(outcome).toEqual({
      agent: INSUFFICIENT_PRIVILEGE,
      admin: INSUFFICIENT_PRIVILEGE,
      table: INSUFFICIENT_PRIVILEGE,
      grants: {
        app: false,
        anon: false,
        worker: false,
        brand: true,
        creator: true,
      },
    });
  });

  it("L4B-T2 T4: the five functions of 0418 and the recreated door are SECURITY DEFINER of their owner, empty search_path, executed by their callers alone; the counter's table under forced RLS", async () => {
    const outcome = await scenario(async (tx) => {
      const functions = await tx<Row[]>`
        select p.oid::regprocedure::text as signature, pg_get_userbyid(p.proowner) as owner,
               p.prosecdef as definer, p.proconfig as config,
               coalesce((select array_agg(r.rolname::text order by r.rolname)
                           from pg_catalog.pg_roles r
                          where r.rolname in ('anon', 'authenticated', 'service_role', 'influx_app',
                                              'influx_advertiser', 'influx_creator', 'influx_agent',
                                              'influx_admin', 'influx_worker')
                            and has_function_privilege(r.oid, p.oid, 'EXECUTE')), '{}') as grantees
          from pg_catalog.pg_proc p
         where p.oid = any (array[
                 'matching.count_contact_request()'::regprocedure,
                 'matching.read_own_counters()'::regprocedure,
                 'matching.save_application_draft(uuid,text,text,boolean,boolean,jsonb)'::regprocedure,
                 'matching.read_application_draft(uuid)'::regprocedure,
                 'ops.purge_application_drafts(uuid,smallint)'::regprocedure,
                 'matching.open_member_introduction(uuid,identity.account_role,matching.introduction_origin,uuid,uuid,text,text,text,boolean,boolean,jsonb)'::regprocedure])
         order by 1`;
      const [table] = await tx<Row[]>`
        select relrowsecurity as rls, relforcerowsecurity as forced
          from pg_catalog.pg_class where oid = 'matching.contact_request_quotas'::regclass`;
      return { functions, table };
    });
    const definer = (signature: string, owner: string, grantees: string[]) => ({
      signature,
      owner,
      definer: true,
      config: ['search_path=""'],
      grantees,
    });
    expect(outcome).toEqual({
      functions: [
        definer("matching.count_contact_request()", "influx_intro_owner", []),
        definer(
          "matching.open_member_introduction(uuid,identity.account_role,matching.introduction_origin,uuid,uuid,text,text,text,boolean,boolean,jsonb)",
          "influx_intro_owner",
          [],
        ),
        definer("matching.read_application_draft(uuid)", "influx_intro_owner", [
          "influx_creator",
        ]),
        definer("matching.read_own_counters()", "influx_intro_owner", [
          "influx_advertiser",
          "influx_creator",
        ]),
        definer(
          "matching.save_application_draft(uuid,text,text,boolean,boolean,jsonb)",
          "influx_intro_owner",
          ["influx_creator"],
        ),
        definer(
          "ops.purge_application_drafts(uuid,smallint)",
          "influx_maintenance_definer",
          ["influx_worker"],
        ),
      ],
      table: { rls: true, forced: true },
    });
  });
});

// L4B-T3: the drafts and their purge ---------------------------------------------------------------------

describe("L4B-T3 the drafts, written through their function, purged by the worker (l4b/modele.md §3)", () => {
  it("L4B-T3 a draft of a closed campaign is purged with its formats; a paused campaign's draft stays", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const closed = await newCampaign(tx, brand);
      const paused = await newCampaign(tx, brand);
      const creator = await newCreator(tx);
      await draftOf(tx, creator, closed);
      await draftOf(tx, creator, paused);
      await moveCampaign(tx, closed, "closed");
      await moveCampaign(tx, paused, "paused");
      const run = await purgeRun(tx);
      const purged = await run.purge();
      return {
        purgedAtLeastOne: purged >= 1,
        left: await draftsLeft(tx, [
          [creator, closed],
          [creator, paused],
        ]),
      };
    });
    expect(outcome).toEqual({
      purgedAtLeastOne: true,
      left: [
        { drafts: 0, formats: 0 },
        { drafts: 1, formats: 1 },
      ],
    });
  });

  it("L4B-T3 a draft of a rejected campaign and of an erased one is purged", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const rejected = await newCampaign(tx, brand);
      const erased = await newCampaign(tx, brand);
      const creator = await newCreator(tx);
      await draftOf(tx, creator, rejected);
      await draftOf(tx, creator, erased);
      await moveCampaign(tx, rejected, "rejected");
      await moveCampaign(tx, erased, "erased");
      const run = await purgeRun(tx);
      await run.purge();
      return draftsLeft(tx, [
        [creator, rejected],
        [creator, erased],
      ]);
    });
    expect(outcome).toEqual([
      { drafts: 0, formats: 0 },
      { drafts: 0, formats: 0 },
    ]);
  });

  it("L4B-T3 a draft inactive 31 days is purged, 29 days kept; the key is read from its table (20 days purges the second)", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const open = await newCampaign(tx, brand);
      const stale = await newCreator(tx);
      const recent = await newCreator(tx);
      await draftOf(tx, stale, open, 31);
      await draftOf(tx, recent, open, 29);
      const run = await purgeRun(tx);
      await run.purge();
      const at30 = await draftsLeft(tx, [
        [stale, open],
        [recent, open],
      ]);
      await setSetting(tx, RETENTION, 20);
      await run.purge();
      const at20 = await draftsLeft(tx, [[recent, open]]);
      return { at30, at20 };
    });
    expect(outcome).toEqual({
      at30: [
        { drafts: 0, formats: 0 },
        { drafts: 1, formats: 1 },
      ],
      at20: [{ drafts: 0, formats: 0 }],
    });
  });

  it("L4B-T3 a submission is never purged: the application of a closed campaign keeps its introduction, submission and formats", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const terms = await termsInForce(tx);
      const creator = await newCreator(tx);
      stateOf(await apply(tx, creator, campaign, terms));
      await draftOf(tx, creator, campaign);
      const count = () =>
        tx<{ intros: number; submissions: number; formats: number }[]>`
          select (select count(*)::int from matching.introductions) as intros,
                 (select count(*)::int from matching.interest_submissions) as submissions,
                 (select count(*)::int from matching.interest_submission_formats) as formats`;
      await moveCampaign(tx, campaign, "closed");
      const [before] = await count();
      const run = await purgeRun(tx);
      await run.purge();
      const [after] = await count();
      return {
        same: JSON.stringify(before) === JSON.stringify(after),
        left: await draftsLeft(tx, [[creator, campaign]]),
      };
    });
    expect(outcome).toEqual({ same: true, left: [{ drafts: 0, formats: 0 }] });
  });

  it("L4B-T3 the purge runs inside an open application_draft_purge run only (55000), executed by influx_worker alone; its owner never reads a pitch", async () => {
    const outcome = await scenario(async (tx) => {
      const outside = await actAs(tx, "worker", () =>
        run(tx, "select ops.purge_application_drafts($1::uuid, 1::smallint)", [
          randomUUID(),
        ]),
      );
      const [rights] = await tx<Row[]>`
        select has_function_privilege('influx_worker', 'ops.purge_application_drafts(uuid,smallint)', 'EXECUTE') as worker,
               has_function_privilege('influx_agent', 'ops.purge_application_drafts(uuid,smallint)', 'EXECUTE') as agent,
               has_function_privilege('influx_admin', 'ops.purge_application_drafts(uuid,smallint)', 'EXECUTE') as admin,
               has_function_privilege('influx_creator', 'ops.purge_application_drafts(uuid,smallint)', 'EXECUTE') as creator,
               has_function_privilege('influx_app', 'ops.purge_application_drafts(uuid,smallint)', 'EXECUTE') as app,
               has_column_privilege('influx_maintenance_definer', 'matching.application_drafts', 'pitch', 'SELECT') as pitch,
               has_column_privilege('influx_maintenance_definer', 'matching.application_drafts', 'updated_at', 'SELECT') as inactivity`;
      return { outside: detailOf(outside).split(" ")[0], rights };
    });
    expect(outcome).toEqual({
      outside: "55000",
      rights: {
        worker: true,
        agent: false,
        admin: false,
        creator: false,
        app: false,
        pitch: false,
        inactivity: true,
      },
    });
  });

  it("L4B-T3 the creator writes its draft through save_application_draft only: saved, read back, formats replaced; a campaign out of its feed or closed is P0002; a bad format 22023; a direct INSERT 42501", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const open = await newCampaign(tx, brand);
      const closing = await newCampaign(tx, brand);
      const creator = await newCreator(tx);
      const other = await newCreator(tx);
      const save = (
        who: string,
        campaign: string,
        formats: unknown,
        pitch = "draft pitch",
      ) =>
        actAsMember(tx, "influx_creator", creatorSession(who), () =>
          run<{ saved: string }>(
            tx,
            "select matching.save_application_draft($1::uuid, $2::text, null, true, null, " +
              "$3::text::jsonb)::text as saved",
            [campaign, pitch, JSON.stringify(formats)],
          ),
        );
      const read = (who: string, campaign: string) =>
        actAsMember(tx, "influx_creator", creatorSession(who), () =>
          run<Row>(
            tx,
            "select pitch, concept, accepts_gift, available_on_period, formats " +
              "from matching.read_application_draft($1::uuid)",
            [campaign],
          ),
        );
      const first = detailOf(
        await save(creator, open, [
          { network_code: "instagram", format_code: "instagram_reel" },
          { network_code: "tiktok", format_code: "tiktok_video" },
        ]),
      );
      const second = detailOf(
        await save(
          creator,
          open,
          [{ network_code: "tiktok", format_code: "tiktok_video" }],
          "  again  ",
        ),
      );
      const mine = rowsOf(await read(creator, open));
      const others = rowsOf(await read(other, open));
      const badFormat = detailOf(
        await save(creator, open, [
          { network_code: "tiktok", format_code: "instagram_reel" },
        ]),
      );
      const unknown = detailOf(await save(creator, randomUUID(), []));
      await moveCampaign(tx, closing, "closed");
      const closed = detailOf(await save(creator, closing, []));
      const direct = await actAsMember(
        tx,
        "influx_creator",
        creatorSession(creator),
        () =>
          run(
            tx,
            "insert into matching.application_drafts (creator_account_id, campaign_id) values ($1, $2)",
            [creator, closing],
          ),
      );
      const asBrand = await actAsMember(
        tx,
        "influx_advertiser",
        brandSession(brand),
        () =>
          run(tx, "select matching.read_application_draft($1::uuid)", [open]),
      );
      return {
        first,
        second,
        mine,
        others,
        badFormat,
        unknown,
        closed,
        direct: detailOf(direct).split(" ")[0],
        asBrand: detailOf(asBrand).split(" ")[0],
      };
    });
    expect(outcome).toEqual({
      first: "ok",
      second: "ok",
      mine: [
        {
          pitch: "again",
          concept: null,
          accepts_gift: true,
          available_on_period: null,
          formats: [{ network_code: "tiktok", format_code: "tiktok_video" }],
        },
      ],
      others: [],
      badFormat: "22023 application_draft_arguments",
      unknown: "P0002 application_draft_not_found",
      closed: "P0002 application_draft_not_found",
      direct: INSUFFICIENT_PRIVILEGE,
      asBrand: INSUFFICIENT_PRIVILEGE,
    });
  });
});
