// RUD commit 06 — the last addition and the thumbnails of a brand's list, 0336 (jalons/rud/06.md;
// rud-fiche.md invariants 2, 6, 10, 12; jalons/rud/modele-archi.md §6 E09-Q2; modele-secu.md S-5,
// RUD-T06.2 to RUD-T06.5; 03 P5; 10 RG48, RG50). RUD-T06.1 (T1 on the raw payload of the summaries) is
// in t1-anonymisation.test.ts, beside the other sweeps of the shortlists.
//   RUD-T06.4  search.shortlist_summaries() stays the owner's STABLE SQL invoker executed by nobody
//              else, reads THE engine and THE card (search.anonymous_card), never portfolio_items:
//              of the owner's functions the door of a visual alone names it (T9), and the owner reads
//              the same nine columns of it (no GRANT added, S-5 (2)).
//   RUD-T06    lastAddedAt = the latest addition of a counted creator; visuals = of the 3 counted
//              creators added last, the first approved visual of each card that holds one, newest
//              first, {alias, visualId} alone; the same summary through every door that serves one.
//   RUD-T06.2  (S-5) a creator blocked or excluded by the campaign of the list after its addition: the
//              summary and the read equal those of a list it never joined (lastAddedAt untouched by a
//              hidden one); a list whose creators are all hidden equals an empty one; back when visible.
//   RUD-T06.3  the bytes of a hidden creator's visual: no row at the door of a visual.
//   RUD-T06.5  another brand's list: the answer of an unknown one; its summaries reach no other brand.
// Each case runs in a rolled-back transaction of the local superuser, which sets aside the storefronts
// of earlier runs sharing this file's audience country, opens the switch (D38: closed by default),
// writes its fixtures outside the guards, and acts as apps/api does (influx_app, then the brand's role
// and context), as search-shortlists.test.ts does.
import { accountIdOf, inRolledBackTransaction } from "@influx/test-kit/db";
import { randomUUID } from "node:crypto";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import { putCampaignInState } from "./campaign-publication-kit.ts";
import { actAsMember, localSuperuser, testDataSet } from "./support.ts";

type Tx = postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | null | undefined;

const agentA = accountIdOf("agent", "a");

const OWNER = "influx_creator_search_definer";
const SUMMARY = "search.shortlist_summaries(uuid,uuid)";

/** The audience country of this file's storefronts. */
const COUNTRY = "AD";

/** The format of an instant in the answers of the base (createdAt, addedAt). */
const INSTANT = `'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'`;

const DOORS = {
  create: "select search.create_shortlist($1::text, $2::uuid) as answer",
  update:
    "select search.update_shortlist($1::uuid, $2::text, $3::uuid) as answer",
  add: "select search.add_to_shortlist($1::uuid, $2::text) as answer",
  list: "select search.list_shortlists() as answer",
  read: "select search.read_shortlist($1::uuid) as answer",
} as const;
type Door = keyof typeof DOORS;

type Visual = { alias: string; visualId: string };

type Summary = {
  id: string;
  name: string;
  campaignId: string | null;
  count: number;
  createdAt: string;
  lastAddedAt: string | null;
  visuals: Visual[];
};

type Answer = {
  state: string;
  shortlist?: Summary;
  shortlists?: Summary[];
  items?: {
    creator: Row & { alias: string };
    note: string | null;
    addedAt: string;
  }[];
};

type Outcome<T> =
  | { outcome: "rows"; rows: T[] }
  | {
      outcome: "error";
      code: string;
      detail: string | undefined;
      message: string;
    };

/** One statement in a savepoint of `tx`: its rows, or its SQLSTATE, detail and message. */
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
    const found = error as { code?: string; detail?: string; message?: string };
    if (found.code === undefined) throw error;
    return {
      outcome: "error",
      code: found.code,
      detail: found.detail,
      message: found.message ?? "",
    };
  }
}

/** An answer as the API would read it, every byte of it (CA49). */
function bytesOf(outcome: Outcome<unknown>): string {
  return outcome.outcome === "error"
    ? JSON.stringify({
        code: outcome.code,
        detail: outcome.detail,
        message: outcome.message,
      })
    : JSON.stringify(outcome.rows);
}

/** A rolled-back transaction: the file's country set aside, the switch open. */
function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(localSuperuser(), async (tx) => {
    await tx`
      update profiles.creator_public_profiles set is_searchable = false
       where main_audience_country = ${COUNTRY} and is_searchable`;
    await tx`update search.search_settings set value = 'true'::jsonb
              where key = 'is_open_to_advertisers'`;
    return fn(tx);
  });
}

beforeAll(async () => {
  await testDataSet();
});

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
    values (${id}, ${randomUUID()}, ${`rud-06-${id}@example.test`}, now(), 'FR', 'fr',
            'RUD 06 Person', true, now(), ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

/** A brand whose profile is published (10 RG1), in the sector sports_leisure. */
async function newBrand(tx: Tx): Promise<string> {
  const id = await newAccount(tx, "advertiser");
  await tx`
    insert into profiles.advertiser_profiles
      (account_id, legal_name, primary_sector_code, company_size_band, website_domain, presentation,
       exclusivity_band, collaboration_rhythm, offers_non_monetary, contact_role)
    values (${id}, 'RUD 06 Brand', 'sports_leisure', '11_50', ${`rud-06-${id.slice(0, 8)}.example`},
            'A brand of the RUD tests, which writes its own words.', 'le_3m', 'recurring', true,
            'partnerships_influence')`;
  await tx`update profiles.advertiser_profiles set status = 'published' where account_id = ${id}`;
  return id;
}

/** A published campaign of `brand` in `sector`, its targeted audience in this file's country. */
async function newCampaign(
  tx: Tx,
  brand: string,
  sector: string,
): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    insert into campaigns.campaigns (advertiser_account_id, sector_code)
    values (${brand}, ${sector}) returning id::text`;
  if (row === undefined) throw new Error("no campaign");
  await tx`insert into campaigns.campaign_audience_countries (campaign_id, slot, country_code)
           values (${row.id}, 1, ${COUNTRY})`;
  await putCampaignInState(tx, row.id, "published");
  return row.id;
}

type Creator = { id: string; alias: string };

/** A creator and its storefront, published, searchable, its main audience in the file's country. */
async function newCreator(tx: Tx): Promise<Creator> {
  const id = await newAccount(tx, "creator");
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${id}, profiles.new_creator_alias(), 'FR')`;
  const [line] = await tx<{ id: string }[]>`
    insert into profiles.creator_social_accounts
      (account_id, network_code, is_primary, handle, followers_count, posts_last_30_days,
       avg_comments_per_post, figures_measured_at)
    values (${id}, 'instagram', true, ${`rud_06_${id.slice(0, 8)}`}, 47312, 12, 30, now())
    returning id::text`;
  if (line === undefined) throw new Error("no line");
  await tx`update profiles.creator_public_networks set listed_at = now()
            where social_account_id = ${line.id}`;
  await tx`insert into profiles.creator_publication_languages (account_id, slot, language_code)
           values (${id}, 1, 'fr')`;
  const [row] = await tx<{ alias: string }[]>`
    update profiles.creator_public_profiles
       set status = 'published', published_at = now() - interval '40 days', is_searchable = true,
           primary_topic_code = 'pets', main_audience_country = ${COUNTRY},
           main_audience_share_band = 'ge_80'
     where account_id = ${id}
     returning alias`;
  if (row === undefined) throw new Error("no storefront");
  return { id, alias: row.alias };
}

/** A visual of `creator` in `state`, at `order` (null: no place), with a caption: its id. */
async function newVisual(
  tx: Tx,
  creator: Creator,
  state: "approved" | "pending",
  order: number | null,
): Promise<string> {
  const approved = state === "approved";
  const [row] = await tx<{ id: string }[]>`
    insert into profiles.portfolio_items
      (account_id, state, received_bytes, byte_size, width, height, checksum, stored_at,
       sla_due_at, exif_stripped, decided_by_account_id, decided_at, display_order, caption)
    values (${creator.id}, ${state}::profiles.portfolio_item_state, 2048, 2048, 640, 480,
            ${randomUUID().replaceAll("-", "").repeat(2)}, now(), now() + interval '1 day', true,
            ${approved ? agentA : null}, case when ${approved}::boolean then now() end, ${order},
            ${`RUD 06 ${state} caption ${order ?? "none"}`})
    returning id::text`;
  if (row === undefined) throw new Error("no visual");
  return row.id;
}

/** A served search of `brand` with an impression of each creator: the « already served » of an add. */
async function serve(
  tx: Tx,
  brand: string,
  creators: readonly Creator[],
): Promise<void> {
  const id = randomUUID();
  await tx`
    insert into search.search_queries
      (id, account_id, actor_role, view_mode, outcome, filters, sort_code, facet_config_version,
       result_count, page_reached, created_at)
    values (${id}, ${brand}, 'advertiser', 'advertiser_anonymous', 'served',
            ${JSON.stringify({ F6: { country: COUNTRY } })}::text::jsonb, 'default',
            (select max(version) from search.facet_config_versions), ${creators.length}, 1,
            now() - interval '1 hour')`;
  let rank = 1;
  for (const creator of creators) {
    await tx`
      insert into search.search_impressions (search_query_id, creator_account_id, rank)
      values (${id}, ${creator.id}, ${rank})`;
    rank += 1;
  }
}

/** `count` creators, each served to `brand`. */
async function servedCreators(
  tx: Tx,
  brand: string,
  count: number,
): Promise<Creator[]> {
  const creators: Creator[] = [];
  for (let index = 0; index < count; index += 1) {
    creators.push(await newCreator(tx));
  }
  await serve(tx, brand, creators);
  return creators;
}

const BLOCK_REASON = "rud_six_block";

/** An active block of the pair, posed by the brand (no gesture at Lot 3: the superuser writes it). */
async function giveBlock(
  tx: Tx,
  brand: string,
  creator: Creator,
): Promise<void> {
  await tx`
    insert into matching.block_reasons (code, label_key, available_to_side)
    values (${BLOCK_REASON}, ${`block.reason.${BLOCK_REASON}`}, 'any')
    on conflict (code) do nothing`;
  await tx`
    insert into matching.party_blocks
      (advertiser_account_id, creator_account_id, blocked_by_account_id, blocked_by_side,
       reason_code, comment)
    values (${brand}, ${creator.id}, ${brand}, 'advertiser', ${BLOCK_REASON}, 'RUD 06 why')`;
}

async function liftBlock(
  tx: Tx,
  brand: string,
  creator: Creator,
): Promise<void> {
  await tx`update matching.party_blocks set lifted_at = now(), lifted_by_account_id = ${brand}
            where advertiser_account_id = ${brand} and creator_account_id = ${creator.id}
              and lifted_at is null`;
}

// the doors ---------------------------------------------------------------------------------------

function call(
  tx: Tx,
  brand: string,
  door: Door,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<{ answer: Answer }>> {
  return actAsMember(
    tx,
    "influx_advertiser",
    { accountId: brand, role: "advertiser", aal: "aal1" },
    () => run<{ answer: Answer }>(tx, DOORS[door], parameters),
  );
}

async function door(
  tx: Tx,
  brand: string,
  name: Door,
  parameters: readonly Parameter[] = [],
): Promise<Answer> {
  const outcome = await call(tx, brand, name, parameters);
  if (outcome.outcome === "error") {
    return { state: `error ${outcome.code} ${outcome.detail ?? ""}`.trim() };
  }
  return outcome.rows[0]?.answer ?? { state: "none" };
}

/** A new list of `brand`, its id. */
async function newList(
  tx: Tx,
  brand: string,
  name = "My list",
  campaign: string | null = null,
): Promise<string> {
  const answer = await door(tx, brand, "create", [name, campaign]);
  const id = answer.shortlist?.id;
  if (id === undefined) throw new Error(`no list: ${answer.state}`);
  return id;
}

/** Adds each creator to `list`, then dates each addition `hours` hours ago (one transaction, one now()). */
async function addAt(
  tx: Tx,
  brand: string,
  list: string,
  additions: readonly [Creator, number][],
): Promise<void> {
  for (const [creator, hours] of additions) {
    const added = await door(tx, brand, "add", [list, creator.alias]);
    expect(added.state).toBe("added");
    await tx`update search.shortlist_items
                set added_at = now() - make_interval(hours => ${hours}::int)
              where shortlist_id = ${list} and creator_account_id = ${creator.id}`;
  }
}

/** The instant `hours` hours ago, as the base writes it in an answer. */
async function instantAgo(tx: Tx, hours: number): Promise<string> {
  const [row] = await tx.unsafe<{ at: string }[]>(
    `select pg_catalog.to_char(pg_catalog.timezone('UTC', now() - make_interval(hours => $1::int)),
                               ${INSTANT}) as at`,
    [hours],
  );
  return row?.at ?? "";
}

/** The summary of `list` as list_shortlists() serves it. */
async function listed(
  tx: Tx,
  brand: string,
  list: string,
): Promise<Summary | undefined> {
  return (await door(tx, brand, "list")).shortlists?.find(
    (summary) => summary.id === list,
  );
}

/** What a summary says of its creators: everything but the list's own id, name and creation. */
function contentOf(summary: Summary | undefined): Row {
  if (summary === undefined) return { missing: true };
  return {
    count: summary.count,
    lastAddedAt: summary.lastAddedAt,
    visuals: summary.visuals,
  };
}

// the cases ---------------------------------------------------------------------------------------

describe("RUD-T06.4 the summary in the catalogue: THE engine, THE card, no visual by name (S-5 (2), T9)", () => {
  it("RUD-T06.4 keeps search.shortlist_summaries() the owner's STABLE SQL invoker executed by nobody, reading search.creator_candidates() and search.anonymous_card() and never portfolio_items; of the owner's functions the door of a visual alone names portfolio_items, of which the owner reads the same nine columns", async () => {
    const outcome = await scenario(async (tx) => {
      const [fn] = await tx<Row[]>`
        select pg_catalog.pg_get_userbyid(p.proowner) as owner, p.prosecdef as definer,
               p.provolatile::text as volatility, l.lanname as language, p.proconfig as config,
               array(select a.grantee::regrole::text
                       from pg_catalog.aclexplode(coalesce(p.proacl,
                              pg_catalog.acldefault('f', p.proowner))) a
                      where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner
                      order by 1) as callers,
               p.prosrc ~ 'search\\.creator_candidates\\(' as engine,
               p.prosrc ~ 'search\\.anonymous_card\\(' as card,
               p.prosrc ~* 'portfolio_items|creator_layer_a' as visual_by_name
          from pg_catalog.pg_proc p
          join pg_catalog.pg_language l on l.oid = p.prolang
         where p.oid = ${SUMMARY}::regprocedure`;
      const naming = await tx<{ name: string }[]>`
        select p.oid::regprocedure::text as name
          from pg_catalog.pg_proc p
         where p.proowner = ${OWNER}::regrole
           and p.prosrc ~* '\\m"?profiles"?\\s*\\.\\s*"?portfolio_items\\M'
         order by 1`;
      const [columns] = await tx<{ names: string }[]>`
        select string_agg(a.attname, ',' order by a.attname) as names
          from pg_catalog.pg_attribute a
         where a.attrelid = 'profiles.portfolio_items'::regclass and a.attnum > 0
           and not a.attisdropped
           and pg_catalog.has_column_privilege(${OWNER}, a.attrelid, a.attnum, 'SELECT')`;
      const [brandReach] = await tx<{ execute: boolean }[]>`
        select pg_catalog.has_function_privilege('influx_advertiser', ${SUMMARY}::regprocedure,
                                                 'EXECUTE') as execute`;
      return {
        fn,
        naming: naming.map((row) => row.name),
        columns: columns?.names,
        brandReach,
      };
    });
    expect(outcome.fn).toEqual({
      owner: OWNER,
      definer: false,
      volatility: "s",
      language: "sql",
      config: ['search_path=""'],
      callers: [],
      engine: true,
      card: true,
      visual_by_name: false,
    });
    expect(outcome.naming).toEqual(["search.read_creator_visual(text,uuid)"]);
    expect(outcome.columns).toBe(
      "account_id,caption,created_at,display_order,height,id,object_key,state,width",
    );
    expect(outcome.brandReach).toEqual({ execute: false });
  });
});

describe("RUD-T06 the last addition and the thumbnails (E09-Q2; modele-archi.md §6)", () => {
  it("RUD-T06 dates a list by its latest addition and pictures it by the first approved visual of each of the 3 creators added last that holds one, newest first, {alias, visualId} alone; an empty list has neither; every door that serves a summary serves the same", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const [oldest, bare, ordered, pendingOnly, newest] = await servedCreators(
        tx,
        brand,
        5,
      );
      if (
        oldest === undefined ||
        bare === undefined ||
        ordered === undefined ||
        pendingOnly === undefined ||
        newest === undefined
      ) {
        throw new Error("no creators");
      }
      const oldestVisual = await newVisual(tx, oldest, "approved", 1);
      const second = await newVisual(tx, ordered, "approved", 2);
      const first = await newVisual(tx, ordered, "approved", 1);
      const pending = await newVisual(tx, pendingOnly, "pending", 1);
      const newestVisual = await newVisual(tx, newest, "approved", 1);
      const empty = await newList(tx, brand, "Empty");
      const list = await newList(tx, brand, "Five creators");
      await addAt(tx, brand, list, [
        [oldest, 5],
        [bare, 4],
        [ordered, 3],
        [pendingOnly, 2],
        [newest, 1],
      ]);
      const read = await door(tx, brand, "read", [list]);
      const fromList = await listed(tx, brand, list);
      const updated = await door(tx, brand, "update", [list, "Renamed", null]);
      return {
        empty: await listed(tx, brand, empty),
        fromList,
        fromRead: read.shortlist,
        fromUpdate: updated.shortlist,
        raw: JSON.stringify(read.shortlist),
        expected: {
          lastAddedAt: await instantAgo(tx, 1),
          visuals: [
            { alias: newest.alias, visualId: newestVisual },
            { alias: ordered.alias, visualId: first },
          ],
        },
        hidden: [oldestVisual, second, pending],
      };
    });
    expect(contentOf(outcome.empty)).toEqual({
      count: 0,
      lastAddedAt: null,
      visuals: [],
    });
    // the 3 added last are newest, pendingOnly and ordered: pendingOnly has no approved visual and
    // adds none (EC-RUD-06-1), ordered gives its first by the creator's order, not its first made
    expect(contentOf(outcome.fromList)).toEqual({
      count: 5,
      ...outcome.expected,
    });
    expect(outcome.fromRead).toEqual(outcome.fromList);
    expect(outcome.fromUpdate).toEqual({
      ...outcome.fromList,
      name: "Renamed",
    });
    for (const visual of outcome.fromList?.visuals ?? []) {
      expect(Object.keys(visual).sort()).toEqual(["alias", "visualId"]);
    }
    for (const id of outcome.hidden) {
      expect(outcome.raw).not.toContain(id);
    }
    expect(outcome.raw).not.toContain("caption");
    expect(outcome.raw).not.toContain("RUD 06");
  });
});

describe("RUD-T06.2 a creator hidden since its addition is neither shown, counted, dated nor pictured (S-5)", () => {
  it("RUD-T06.2 a creator blocked after its addition: the summary and the read equal those of a list it never joined, lastAddedAt untouched by it; all hidden equals empty; back when the block is lifted", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const [kept, blocked] = await servedCreators(tx, brand, 2);
      if (kept === undefined || blocked === undefined)
        throw new Error("no creators");
      const keptVisual = await newVisual(tx, kept, "approved", 1);
      const blockedVisual = await newVisual(tx, blocked, "approved", 1);
      const withHim = await newList(tx, brand, "With him");
      const without = await newList(tx, brand, "Without him");
      const alone = await newList(tx, brand, "Him alone");
      const empty = await newList(tx, brand, "Empty");
      await addAt(tx, brand, withHim, [
        [kept, 3],
        [blocked, 1],
      ]);
      await addAt(tx, brand, without, [[kept, 3]]);
      await addAt(tx, brand, alone, [[blocked, 1]]);
      const before = await listed(tx, brand, withHim);
      await giveBlock(tx, brand, blocked);
      const masked = {
        withHim: await listed(tx, brand, withHim),
        without: await listed(tx, brand, without),
        alone: await listed(tx, brand, alone),
        empty: await listed(tx, brand, empty),
        readWith: await door(tx, brand, "read", [withHim]),
        readWithout: await door(tx, brand, "read", [without]),
        raw: JSON.stringify(await door(tx, brand, "list")),
      };
      await liftBlock(tx, brand, blocked);
      return {
        before,
        masked,
        back: await listed(tx, brand, withHim),
        kept: { alias: kept.alias, visualId: keptVisual },
        blocked: { alias: blocked.alias, visualId: blockedVisual },
        at: { kept: await instantAgo(tx, 3), blocked: await instantAgo(tx, 1) },
      };
    });
    // control: visible, the blocked creator dates and pictures the list
    expect(contentOf(outcome.before)).toEqual({
      count: 2,
      lastAddedAt: outcome.at.blocked,
      visuals: [outcome.blocked, outcome.kept],
    });
    // hidden: byte for byte the content of the list he never joined
    expect(JSON.stringify(contentOf(outcome.masked.withHim))).toBe(
      JSON.stringify(contentOf(outcome.masked.without)),
    );
    expect(contentOf(outcome.masked.withHim)).toEqual({
      count: 1,
      lastAddedAt: outcome.at.kept,
      visuals: [outcome.kept],
    });
    expect(JSON.stringify(outcome.masked.readWith.items)).toBe(
      JSON.stringify(outcome.masked.readWithout.items),
    );
    expect(JSON.stringify(contentOf(outcome.masked.alone))).toBe(
      JSON.stringify(contentOf(outcome.masked.empty)),
    );
    expect(contentOf(outcome.masked.alone)).toEqual({
      count: 0,
      lastAddedAt: null,
      visuals: [],
    });
    for (const trace of [
      outcome.blocked.alias,
      outcome.blocked.visualId,
      outcome.at.blocked,
    ]) {
      expect(outcome.masked.raw).not.toContain(trace);
    }
    expect(contentOf(outcome.back)).toEqual(contentOf(outcome.before));
  });

  it("RUD-T06.2 a creator excluded since by the campaign of the list (E6, a refused sector): hidden from that list's date and thumbnails alone, still in a list without campaign", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand, "real_estate");
      const [kept, refusing] = await servedCreators(tx, brand, 2);
      if (kept === undefined || refusing === undefined)
        throw new Error("no creators");
      const keptVisual = await newVisual(tx, kept, "approved", 1);
      const refusingVisual = await newVisual(tx, refusing, "approved", 1);
      const anchored = await newList(tx, brand, "Campaign list", campaign);
      const free = await newList(tx, brand, "Free list");
      for (const list of [anchored, free]) {
        await addAt(tx, brand, list, [
          [kept, 3],
          [refusing, 1],
        ]);
      }
      await tx`insert into profiles.creator_refused_sectors (account_id, sector_code)
               values (${refusing.id}, 'real_estate')`;
      return {
        anchored: await listed(tx, brand, anchored),
        free: await listed(tx, brand, free),
        kept: { alias: kept.alias, visualId: keptVisual },
        refusing: { alias: refusing.alias, visualId: refusingVisual },
        at: {
          kept: await instantAgo(tx, 3),
          refusing: await instantAgo(tx, 1),
        },
      };
    });
    expect(contentOf(outcome.anchored)).toEqual({
      count: 1,
      lastAddedAt: outcome.at.kept,
      visuals: [outcome.kept],
    });
    expect(contentOf(outcome.free)).toEqual({
      count: 2,
      lastAddedAt: outcome.at.refusing,
      visuals: [outcome.refusing, outcome.kept],
    });
  });
});

describe("RUD-T06.3 the bytes of a hidden creator's thumbnail (S-5; 0327 search.read_creator_visual)", () => {
  it("RUD-T06.3 the door of a visual serves the object of a thumbnail the summary names, and no row once its creator is blocked", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const [creator] = await servedCreators(tx, brand, 1);
      if (creator === undefined) throw new Error("no creator");
      const visual = await newVisual(tx, creator, "approved", 1);
      const list = await newList(tx, brand);
      await addAt(tx, brand, list, [[creator, 1]]);
      const read = (): Promise<Outcome<Row>> =>
        actAsMember(
          tx,
          "influx_advertiser",
          { accountId: brand, role: "advertiser", aal: "aal1" },
          () =>
            run(
              tx,
              "select width, height from search.read_creator_visual($1::text, $2::uuid)",
              [creator.alias, visual],
            ),
        );
      const named = (await listed(tx, brand, list))?.visuals;
      const served = await read();
      await giveBlock(tx, brand, creator);
      const hidden = await read();
      return {
        named,
        served,
        hidden,
        expected: [{ alias: creator.alias, visualId: visual }],
      };
    });
    expect(outcome.named).toEqual(outcome.expected);
    expect(outcome.served).toEqual({
      outcome: "rows",
      rows: [{ width: 640, height: 480 }],
    });
    expect(outcome.hidden).toEqual({ outcome: "rows", rows: [] });
  });
});

describe("RUD-T06.5 another brand's list (CA49, T14.4)", () => {
  it("RUD-T06.5 reading another brand's list answers as an unknown one, byte for byte, and its date and thumbnails reach no other brand's summaries", async () => {
    const outcome = await scenario(async (tx) => {
      const owner = await newBrand(tx);
      const stranger = await newBrand(tx);
      const [creator] = await servedCreators(tx, owner, 1);
      if (creator === undefined) throw new Error("no creator");
      const visual = await newVisual(tx, creator, "approved", 1);
      const list = await newList(tx, owner, "Owner's list");
      await addAt(tx, owner, list, [[creator, 1]]);
      await newList(tx, stranger, "Stranger's list");
      const asStranger = (id: string) => call(tx, stranger, "read", [id]);
      return {
        own: (await listed(tx, owner, list))?.visuals,
        theirs: bytesOf(await asStranger(list)),
        unknown: bytesOf(await asStranger(randomUUID())),
        strangers: JSON.stringify(await door(tx, stranger, "list")),
        traces: [list, creator.alias, visual],
      };
    });
    expect(outcome.own).toHaveLength(1);
    expect(outcome.theirs).toBe(outcome.unknown);
    expect(JSON.parse(outcome.unknown)).toMatchObject({
      code: "P0002",
      detail: "shortlist",
    });
    for (const trace of outcome.traces) {
      expect(outcome.strangers).not.toContain(trace);
      expect(outcome.theirs).not.toContain(trace);
    }
  });
});
