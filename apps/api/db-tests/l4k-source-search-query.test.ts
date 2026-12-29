// L4K-06 (L4K-T6; jalons/l4k/06.md; l4k/modele.md §5, which prevails; 10 RG54; 13 block 4; D11): a contact
// request keeps the search it came from, 0453.
// - The birth of a brand_contact_request writes source_search_query_id: the most recent search SERVED to
//   the caller's own account whose impressions list the requested creator; its filters are found again
//   through the link (13 block 4, « Ce qui a été écrit »).
// - Another brand's search is never taken, whatever its date; no search, NULL, the request still
//   submitted (no refusal, no message); no value of the client is read (the door's signature unchanged).
// - An attachment in the queue writes nothing; the link is written once, lost only with its search.
// - Never served to the creator nor to the brand; the rights of influx_intro_owner bound to the session's
//   account (I-4 signalled in 0453).
// Each case runs in a rolled-back transaction of the local superuser, which first closes the campaigns
// earlier files left published, writes the fixtures outside the guards and acts as apps/api does.
import {
  closeStalePublishedCampaigns,
  inRolledBackTransaction,
  type UserContext,
} from "@influx/test-kit/db";
import { randomUUID } from "node:crypto";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import { civilDateIn } from "./campaign-dates-kit.ts";
import { publishAsInflux } from "./campaign-publication-kit.ts";
import { actAsMember, localSuperuser, testDataSet } from "./support.ts";

type Tx = postgres.TransactionSql;
type Db = postgres.Sql | postgres.TransactionSql;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;

const PITCH = `L4K-T6 pitch ${"p".repeat(130)}`;
const FORMATS = [{ network_code: "instagram", format_code: "instagram_reel" }];
const DOOR =
  "matching.open_member_introduction(uuid,identity.account_role,matching.introduction_origin,uuid," +
  "uuid,text,text,text,boolean,boolean,jsonb)";

type Answer = { state: string; introduction_id?: string };

type Outcome<T> =
  | { outcome: "rows"; rows: T[] }
  | { outcome: "error"; code: string; detail: string | undefined };

/** One statement in a savepoint of `tx`: its rows, or its SQLSTATE and detail. */
async function run<T = Record<string, unknown>>(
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

function answerOf(outcome: Outcome<{ answer: Answer }>): Answer {
  if (outcome.outcome === "error") {
    throw new Error(`the door raised ${detailOf(outcome)}`);
  }
  const [row] = outcome.rows;
  if (row === undefined) throw new Error("the door answered no row");
  return row.answer;
}

function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(localSuperuser(), async (tx) => {
    await closeStalePublishedCampaigns(tx);
    return fn(tx);
  });
}

beforeAll(async () => {
  await testDataSet();
});

// the door, as apps/api calls it ----------------------------------------------------------------------

function brandSession(accountId: string): UserContext {
  return { accountId, role: "advertiser", aal: "aal1" };
}

function creatorSession(accountId: string): UserContext {
  return { accountId, role: "creator", aal: "aal1" };
}

/** A brand asks to meet the creator of `alias`, on `campaign` or none. */
function request(
  tx: Tx,
  brand: string,
  alias: string,
  terms: string,
  campaign: string | null = null,
): Promise<Outcome<{ answer: Answer }>> {
  return actAsMember(tx, "influx_advertiser", brandSession(brand), () =>
    run<{ answer: Answer }>(
      tx,
      "select matching.open_introduction(p_origin => 'brand_contact_request', " +
        "p_terms_version_id => $1::uuid, p_campaign_id => $2::uuid, p_creator_alias => $3::text, " +
        "p_pitch => $4::text, p_formats => $5::text::jsonb) as answer",
      [terms, campaign, alias, PITCH, JSON.stringify(FORMATS)],
    ),
  );
}

/** A creator applies to `campaign` with a complete entry. */
function apply(
  tx: Tx,
  creator: string,
  campaign: string,
  terms: string,
): Promise<Outcome<{ answer: Answer }>> {
  return actAsMember(tx, "influx_creator", creatorSession(creator), () =>
    run<{ answer: Answer }>(
      tx,
      "select matching.open_introduction(p_origin => 'creator_application', " +
        "p_terms_version_id => $1::uuid, p_campaign_id => $2::uuid, p_pitch => $3::text, " +
        "p_accepts_gift => true, p_available_on_period => true, p_formats => $4::text::jsonb) as answer",
      [terms, campaign, PITCH, JSON.stringify(FORMATS)],
    ),
  );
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
    values (${id}, ${randomUUID()}, ${`l4k-t6-${id}@example.test`}, now(), 'FR', 'fr',
            'L4K T6 Person', true, now(),
            ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

/** A creator with a published storefront; its account and its alias. */
async function newCreator(tx: Db): Promise<{ id: string; alias: string }> {
  const id = await newAccount(tx, "creator");
  const [row] = await tx<{ alias: string }[]>`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${id}, profiles.new_creator_alias(), 'FR')
    returning alias`;
  if (row === undefined) throw new Error("no storefront");
  await tx`
    update profiles.creator_public_profiles set status = 'published', published_at = now()
     where account_id = ${id}`;
  return { id, alias: row.alias };
}

/** A brand whose profile is published, with an active logo. */
async function newBrand(tx: Db): Promise<string> {
  const id = await newAccount(tx, "advertiser");
  await tx`
    insert into profiles.advertiser_profiles
      (account_id, legal_name, primary_sector_code, company_size_band, website_domain, presentation,
       exclusivity_band, collaboration_rhythm, offers_non_monetary, contact_role)
    values (${id}, 'L4K T6 Brand', 'beauty_personal_care', '11_50', 'l4k-t6-brand.example',
            'A brand of the L4K tests, which writes its own words.', 'le_3m', 'recurring', true,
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
    values (${brand}, 'pending_review', 'L4K T6 campaign title', 'product_placement',
            ${`L4K T6 summary ${"s".repeat(120)}`}, ${`L4K T6 brief ${"b".repeat(300)}`},
            'L4K-T6-REF', ${`L4K T6 product ${"p".repeat(20)}`}, 'sports_leisure',
            'L4K T6 restrictions', true, 'under_100', true, 'brand', 'organic_repost', '3m',
            'worldwide', 'none', '5bd', 'mixed', 'EUR', 'cash', '500_1000', 3, 3000000, ${closeOn},
            ${closeOn}, ${closeOn}, ${endsOn}, 50, now())
    returning id::text`;
  if (row === undefined) throw new Error("no campaign");
  await tx`
    insert into campaigns.campaign_key_messages (campaign_id, position, body)
    values (${row.id}, 1, 'L4K T6 key message')`;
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

/** The French CGU version in force. */
async function termsInForce(tx: Db): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    select id::text from identity.terms_versions
     where document_kind = 'terms_of_service' and locale = 'fr'
       and effective_from <= now() and (effective_to is null or effective_to > now())
     order by effective_from desc limit 1`;
  if (row === undefined) throw new Error("no CGU version in force");
  return row.id;
}

type SearchOptions = {
  /** Minutes before now(). */
  minutesAgo: number;
  outcome?: "served" | "page_cap";
  filters?: Record<string, unknown>;
};

/**
 * A line of the brand's search journal, as the doors of 0319 write it, listing `creators` in this
 * order (the superuser writes outside the guard, which frees every role outside influx_%).
 */
async function newSearch(
  tx: Db,
  account: string,
  creators: readonly string[],
  options: SearchOptions,
): Promise<string> {
  const outcome = options.outcome ?? "served";
  const [row] = await tx<{ id: string }[]>`
    insert into search.search_queries
      (account_id, actor_role, view_mode, outcome, filters, sort_code, facet_config_version,
       result_count, page_reached, created_at)
    values (${account}, 'advertiser', 'advertiser_anonymous', ${outcome},
            ${tx.json((options.filters ?? {}) as postgres.JSONValue)}, 'default',
            (select max(v.version) from search.facet_config_versions v),
            ${outcome === "served" ? creators.length : 0}, 1,
            now() - make_interval(mins => ${options.minutesAgo}))
    returning id::text`;
  if (row === undefined) throw new Error("no search line");
  for (const [index, creator] of creators.entries()) {
    await tx`
      insert into search.search_impressions (search_query_id, creator_account_id, rank)
      values (${row.id}, ${creator}, ${index + 1})`;
  }
  return row.id;
}

async function sourceOf(tx: Db, introduction: string): Promise<string | null> {
  const [row] = await tx<{ source: string | null }[]>`
    select source_search_query_id::text as source from matching.introductions
     where id = ${introduction}`;
  if (row === undefined) throw new Error("no introduction");
  return row.source;
}

// L4K-T6 -------------------------------------------------------------------------------------------

describe("L4K-T6: a contact request keeps the search it came from (10 RG54, 0453)", () => {
  it("writes, at the birth, the most recent search served to the brand that listed the creator, and its filters are found again (13 block 4)", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const creator = await newCreator(tx);
      const other = await newCreator(tx);
      const terms = await termsInForce(tx);
      await newSearch(tx, brand, [creator.id], {
        minutesAgo: 90,
        filters: { networks: ["tiktok"] },
      });
      const kept = await newSearch(tx, brand, [other.id, creator.id], {
        minutesAgo: 30,
        filters: { networks: ["instagram"], countries: ["FR"] },
      });
      // more recent, but the creator is not listed, or the search served nothing
      await newSearch(tx, brand, [other.id], { minutesAgo: 10 });
      await newSearch(tx, brand, [creator.id], {
        minutesAgo: 5,
        outcome: "page_cap",
      });
      const answer = answerOf(await request(tx, brand, creator.alias, terms));
      const introduction = String(answer.introduction_id);
      const [found] = await tx<{ filters: unknown }[]>`
        select q.filters from matching.introductions i
          join search.search_queries q on q.id = i.source_search_query_id
         where i.id = ${introduction}`;
      return {
        answerKeys: Object.keys(answer).sort(),
        state: answer.state,
        isKept: (await sourceOf(tx, introduction)) === kept,
        filters: found?.filters,
      };
    });
    expect(outcome).toEqual({
      answerKeys: ["introduction_id", "state"],
      state: "submitted",
      isKept: true,
      filters: { networks: ["instagram"], countries: ["FR"] },
    });
  });

  it("never takes another brand's search, whatever its date; without a search of its own, NULL and the request still submitted", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const rival = await newBrand(tx);
      const creator = await newCreator(tx);
      const lonely = await newCreator(tx);
      const terms = await termsInForce(tx);
      const own = await newSearch(tx, brand, [creator.id], { minutesAgo: 60 });
      await newSearch(tx, rival, [creator.id, lonely.id], { minutesAgo: 1 });
      const first = answerOf(await request(tx, brand, creator.alias, terms));
      const second = answerOf(await request(tx, brand, lonely.alias, terms));
      return {
        states: [first.state, second.state],
        firstIsOwn: (await sourceOf(tx, String(first.introduction_id))) === own,
        second: await sourceOf(tx, String(second.introduction_id)),
      };
    });
    expect(outcome).toEqual({
      states: ["submitted", "submitted"],
      firstIsOwn: true,
      second: null,
    });
  });

  it("reads no value of the client: the door keeps its signature, no argument names a search", async () => {
    const outcome = await scenario(async (tx) => {
      const rows = await tx<{ name: string; args: string }[]>`
        select p.oid::regprocedure::text as name,
               pg_catalog.pg_get_function_identity_arguments(p.oid) as args
          from pg_catalog.pg_proc p
          join pg_catalog.pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'matching'
           and p.proname in ('open_introduction', 'open_member_introduction')
         order by 1`;
      return {
        door: rows.some((row) => row.name === DOOR),
        count: rows.length,
        searchArgument: rows.filter((row) => /search/i.test(row.args)).length,
      };
    });
    expect(outcome).toEqual({ door: true, count: 2, searchArgument: 0 });
  });

  it("writes nothing on an attachment in the queue: the brand joining a creator's application leaves the link NULL", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const creator = await newCreator(tx);
      const terms = await termsInForce(tx);
      const campaign = await newCampaign(tx, brand);
      await newSearch(tx, brand, [creator.id], { minutesAgo: 15 });
      const applied = answerOf(await apply(tx, creator.id, campaign, terms));
      const joined = answerOf(
        await request(tx, brand, creator.alias, terms, campaign),
      );
      const introduction = String(applied.introduction_id);
      const [row] = await tx<{ origin: string; accepted: boolean }[]>`
        select origin::text as origin, advertiser_accepted_at is not null as accepted
          from matching.introductions where id = ${introduction}`;
      return {
        states: [applied.state, joined.state],
        same: joined.introduction_id === applied.introduction_id,
        row,
        source: await sourceOf(tx, introduction),
      };
    });
    expect(outcome).toEqual({
      states: ["submitted", "submitted"],
      same: true,
      row: { origin: "creator_application", accepted: true },
      source: null,
    });
  });

  it("writes the link once: never changed, lost only with its search (on delete set null), never written back", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const creator = await newCreator(tx);
      const terms = await termsInForce(tx);
      const first = await newSearch(tx, brand, [creator.id], {
        minutesAgo: 40,
      });
      const kept = await newSearch(tx, brand, [creator.id], { minutesAgo: 20 });
      const answer = answerOf(await request(tx, brand, creator.alias, terms));
      const introduction = String(answer.introduction_id);
      const UPDATE =
        "update matching.introductions set source_search_query_id = $1::uuid where id = $2::uuid";
      const changed = detailOf(await run(tx, UPDATE, [first, introduction]));
      const before = (await sourceOf(tx, introduction)) === kept;
      // the erasure of the journal (0318) deletes the line; the superuser plays it here
      await tx`delete from search.search_queries where id = ${kept}`;
      const lost = await sourceOf(tx, introduction);
      const rewritten = detailOf(await run(tx, UPDATE, [first, introduction]));
      return { changed, before, lost, rewritten };
    });
    expect(outcome).toEqual({
      changed: "55000 introduction_immutable",
      before: true,
      lost: null,
      rewritten: "55000 introduction_immutable",
    });
  });

  it("never serves it to the creator nor to the brand, and influx_intro_owner reads the session's own searches only (I-4)", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const rival = await newBrand(tx);
      const creator = await newCreator(tx);
      const terms = await termsInForce(tx);
      const search = await newSearch(tx, brand, [creator.id], {
        minutesAgo: 10,
      });
      await newSearch(tx, rival, [creator.id], { minutesAgo: 5 });
      const answer = answerOf(await request(tx, brand, creator.alias, terms));
      const introduction = String(answer.introduction_id);
      const VIEWS =
        "select r.* from matching.read_own_introductions($1::uuid) r";
      const brandView = await actAsMember(
        tx,
        "influx_advertiser",
        brandSession(brand),
        () => run(tx, VIEWS, [introduction]),
      );
      const creatorView = await actAsMember(
        tx,
        "influx_creator",
        creatorSession(creator.id),
        () => run(tx, VIEWS, [introduction]),
      );
      const served = JSON.stringify([brandView, creatorView]);
      const [rights] = await tx<
        { readers: string[]; doors: string[]; owner: string[] }[]
      >`
        select
          (select coalesce(array_agg(r.rolname::text order by r.rolname::text collate "C"), '{}')
             from pg_catalog.pg_roles r
            where r.rolname in ('influx_app', 'influx_advertiser', 'influx_creator', 'influx_agent',
                                'influx_admin', 'influx_worker')
              and pg_catalog.has_column_privilege(r.oid, 'matching.introductions'::regclass,
                                                  'source_search_query_id', 'SELECT')) as readers,
          (select coalesce(array_agg(p.oid::regprocedure::text order by p.oid::regprocedure::text collate "C"), '{}')
             from pg_catalog.pg_proc p
            where p.prosrc like '%source_search_query_id%'
              and (pg_catalog.has_function_privilege('influx_advertiser', p.oid, 'EXECUTE')
                   or pg_catalog.has_function_privilege('influx_creator', p.oid, 'EXECUTE'))) as doors,
          (select coalesce(array_agg(a.attname::text order by a.attname::text collate "C"), '{}')
             from pg_catalog.pg_attribute a
            where a.attrelid = 'search.search_queries'::regclass and a.attnum > 0
              and not a.attisdropped
              and pg_catalog.has_column_privilege('influx_intro_owner', a.attrelid, a.attnum,
                                                  'SELECT')) as owner`;
      // influx_intro_owner under the brand's session: its own searches only (the policies of 0453)
      await tx`select
        pg_catalog.set_config('request.jwt.claims',
          ${JSON.stringify({ sub: brand, role: "advertiser", aal: "aal1" })}, true),
        pg_catalog.set_config('influx.account', ${brand}, true),
        pg_catalog.set_config('influx.role', 'advertiser', true),
        pg_catalog.set_config('influx.aal', 'aal1', true)`;
      await tx.unsafe("set local role influx_intro_owner");
      const seen = await tx<{ queries: number; impressions: number }[]>`
        select
          (select count(*)::int from search.search_queries q
            where q.account_id in (${brand}, ${rival})) as queries,
          (select count(*)::int from search.search_impressions s
            where s.creator_account_id = ${creator.id}) as impressions`;
      await tx.unsafe("reset role");
      return {
        views: [detailOf(brandView), detailOf(creatorView)],
        leaks: served.includes(search) || served.includes("source_search"),
        readers: rights?.readers,
        doors: rights?.doors,
        owner: rights?.owner,
        seen: seen[0],
      };
    });
    expect(outcome).toEqual({
      // the creator does not read a contact request before the queue approves it (0408)
      views: ["ok", "42501 introduction_forbidden"],
      leaks: false,
      readers: [],
      doors: [],
      owner: [
        "account_id",
        "actor_role",
        "created_at",
        "id",
        "outcome",
        "view_mode",
      ],
      seen: { queries: 1, impressions: 1 },
    });
  });
});
