// RUD commit 07 — the door of the brand page, 0337 (jalons/rud/07.md; modele-archi.md §7 E05b-Q2;
// modele-secu.md S-3, §3 RU-24, RUD-T07.1 to RUD-T07.6; 03 C(48); 06 RG4, RG73; 11 RG22, RG24, CA18):
//   RUD-T07.1  search.read_open_campaigns_of_brand(): SECURITY DEFINER of influx_campaign_feed_definer,
//              VOLATILE, empty search_path, EXECUTE for influx_creator alone;
//   RUD-T07.2  (S-3) an anchor unknown, greyed, paused, closed, of a refused sector, of a blocked pair, of
//              a brand unpublished or suspended: the one body `refused`, its line `brand_page`/`refused`
//              written with the id asked; the record refuses the very same anchors (the exact predicate);
//   RUD-T07.3  served: the visible and open campaigns of the SAME brand alone, the anchor included, the
//              nearest deadline first, 10 at most, `more` beyond; each line `brand_page`/`served`;
//   RUD-T07.4  no identifier of the brand, website, contact nor internal value in the raw answer;
//   RUD-T07.5  the bucket full: `rate_limited` and its Retry-After, one line per window, nothing read;
//   RUD-T07.6  the constraints of the journal: a line `brand_page` without anchor, with a sort or a page,
//              or `page_cap`, refused (23514).
// Each case runs in a rolled-back transaction of the local superuser, which writes its fixtures outside
// the guards and acts as apps/api does (support.ts: actAsMember), as campaigns-creator-feed does for 0314.
import { accountIdOf, inRolledBackTransaction } from "@influx/test-kit/db";
import { randomUUID } from "node:crypto";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import { civilDateIn } from "./campaign-dates-kit.ts";
import { publishAsInflux } from "./campaign-publication-kit.ts";
import { actAsMember, localSuperuser, testDataSet } from "./support.ts";

type Tx = postgres.TransactionSql;
type Row = Record<string, unknown>;
type Parameter = postgres.ParameterOrJSON<never> | undefined;

const PAGE = "select search.read_open_campaigns_of_brand($1::uuid) as answer";
const RECORD = "select search.read_open_campaign($1::uuid) as answer";
const DOOR = "search.read_open_campaigns_of_brand(uuid)";
const CHECK_VIOLATION = "23514";

/** What must reach no answer served to a creator (D46, D78, RU-23; S-3 (4)). */
const MARKERS = {
  contactFirstName: "Ondine-RUD07",
  contactEmail: "ondine.rud07.contact@example.test",
  contactPhone: "+33612398111",
  contactUrl: "https://www.example.test/rud07-contact-page",
  internalLegalName: "RUD07 Internal Legal Name",
  registrationNumber: "RUD07REG112233",
  internalReference: "RUD07-INTERNAL-REF",
  website: "rud07-brand-website.example",
} as const;

const agentB = accountIdOf("agent", "b");

beforeAll(async () => {
  await testDataSet();
});

/**
 * A rolled-back transaction whose bucket bounds are wide (its own rows: a file that commits narrower ones
 * meanwhile waits for it); RUD-T07.5 narrows them again within its own.
 */
function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(localSuperuser(), async (tx) => {
    await tx`update backoffice.operational_settings set value = to_jsonb(600)
              where key = 'creator_campaign_reads_per_minute'`;
    await tx`update backoffice.operational_settings set value = to_jsonb(20000)
              where key = 'creator_campaign_reads_per_day'`;
    return fn(tx);
  });
}

type Outcome<T> =
  | { outcome: "rows"; rows: T[] }
  | { outcome: "error"; code: string; detail: string | undefined };

/** One statement in a savepoint of `tx`: its rows, or its SQLSTATE and detail. */
async function run<T = Row>(
  tx: Tx,
  statement: string,
  parameters: readonly Parameter[] = [],
): Promise<Outcome<T>> {
  try {
    const result = await tx.savepoint((savepoint) =>
      savepoint.unsafe(
        statement,
        parameters.map(
          (value) => value ?? null,
        ) as postgres.ParameterOrJSON<never>[],
      ),
    );
    return { outcome: "rows", rows: [...result] as T[] };
  } catch (error) {
    const found = error as { code?: string; detail?: string };
    if (found.code === undefined) throw error;
    return { outcome: "error", code: found.code, detail: found.detail };
  }
}

/** The answer of a door called by the creator; throws on an error. */
async function answer(
  tx: Tx,
  creator: string,
  statement: string,
  campaign: string,
): Promise<Row> {
  const result = await actAsMember(
    tx,
    "influx_creator",
    { accountId: creator, role: "creator", aal: "aal1" },
    () => run<{ answer: Row }>(tx, statement, [campaign]),
  );
  if (result.outcome === "error") {
    throw new Error(`${result.code} ${result.detail ?? ""}`);
  }
  return result.rows[0]?.answer ?? {};
}

const page = (tx: Tx, creator: string, campaign: string) =>
  answer(tx, creator, PAGE, campaign);
const record = (tx: Tx, creator: string, campaign: string) =>
  answer(tx, creator, RECORD, campaign);

type Read = { kind: string; campaign_id: string | null; outcome: string };

function readsOf(tx: Tx, creator: string): Promise<Read[]> {
  return tx<Read[]>`
    select kind, campaign_id::text, outcome
      from search.creator_campaign_reads
     where creator_account_id = ${creator}
     order by id`;
}

/** Every key of a JSON value, at any depth. */
function keysOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keysOf);
  if (typeof value === "object" && value !== null) {
    return Object.entries(value).flatMap(([key, child]) => [
      key,
      ...keysOf(child),
    ]);
  }
  return [];
}

// the fixtures ------------------------------------------------------------------------------------

async function newCreator(tx: Tx): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`rud07-creator-${id}@example.test`}, now(), 'FR', 'fr',
            'RUD07 Creator', true, now(), 'individual')`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, 'creator')`;
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${id}, profiles.new_creator_alias(), 'FR')`;
  return id;
}

/** A brand with its profile PUBLISHED, its contact and internal blocks holding the markers. */
async function newBrand(tx: Tx): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`rud07-brand-${id}@example.test`}, now(), 'FR', 'fr',
            'RUD07 Brand Person', true, now(), 'business')`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, 'advertiser')`;
  await tx`
    insert into profiles.advertiser_profiles
      (account_id, legal_name, primary_sector_code, company_size_band, website_domain, presentation,
       contact_role)
    values (${id}, 'RUD07 Brand', 'beauty_personal_care', '11_50', ${MARKERS.website},
            'A brand of the RUD07 tests, which writes its own words.', 'partnerships_influence')`;
  await tx`
    insert into profiles.advertiser_contact_details
      (account_id, contact_first_name, contact_email, contact_phone, contact_url)
    values (${id}, ${MARKERS.contactFirstName}, ${MARKERS.contactEmail}, ${MARKERS.contactPhone},
            ${MARKERS.contactUrl})`;
  await tx`
    insert into profiles.advertiser_internal_details
      (account_id, legal_name, registration_country_code, registration_number)
    values (${id}, ${MARKERS.internalLegalName}, 'FR', ${MARKERS.registrationNumber})`;
  await tx`update profiles.advertiser_profiles set status = 'published' where account_id = ${id}`;
  return id;
}

/** A complete campaign of `brand`, published as INFLUXX would; `closeIn` days to its deadline. */
async function newCampaign(
  tx: Tx,
  brand: string,
  options: { closeIn?: number; title?: string; sector?: string } = {},
): Promise<string> {
  const closeOn = civilDateIn(options.closeIn ?? 10);
  const endsOn = civilDateIn(60);
  const [row] = await tx<{ id: string }[]>`
    insert into campaigns.campaigns
      (advertiser_account_id, status, title, campaign_type_code, public_summary, brief,
       internal_reference, product_description, sector_code, product_is_sent, usage_rights_code,
       usage_rights_duration_band, usage_rights_territory_scope, exclusivity_band,
       content_review_delay, currency, remuneration_kind, per_creator_budget_band_code,
       creators_wanted, total_budget_minor, applications_close_on, content_due_on, starts_on,
       ends_on, submitted_at)
    values (${brand}, 'pending_review', ${options.title ?? "RUD07 campaign"}, 'product_placement',
            ${`RUD07 summary ${"s".repeat(120)}`}, ${`RUD07 brief ${"b".repeat(300)}`},
            ${MARKERS.internalReference}, ${`RUD07 product ${"p".repeat(20)}`},
            ${options.sector ?? "sports_leisure"}, false, 'organic_repost', '3m', 'worldwide', 'none',
            '5bd', 'EUR', 'cash', '500_1000', 3, 3000000, ${closeOn}, ${closeOn}, ${closeOn},
            ${endsOn}, now())
    returning id::text`;
  if (row === undefined) throw new Error("no campaign");
  await tx`
    insert into campaigns.campaign_deliverables
      (campaign_id, slot, network_code, format_code, quantity)
    values (${row.id}, 1, 'instagram', 'instagram_reel', 1)`;
  await tx`
    insert into campaigns.campaign_audience_countries (campaign_id, slot, country_code)
    values (${row.id}, 1, 'FR')`;
  await tx`
    insert into campaigns.campaign_topics (campaign_id, slot, topic_code)
    values (${row.id}, 1, 'beauty')`;
  await publishAsInflux(tx, row.id);
  await tx`update campaigns.campaigns set owner_agent_id = ${agentB} where id = ${row.id}`;
  return row.id;
}

type Item = {
  id: string;
  publishedOn: string;
  campaign: { title: string | null; applicationsCloseOn: string | null };
};

// RUD-T07.1 -----------------------------------------------------------------------------------------

describe("RUD-T07.1 the door of the brand page in the catalogue (0337; S-3; 03 C(48), P7)", () => {
  it("is SECURITY DEFINER of influx_campaign_feed_definer, VOLATILE, empty search_path, executed by influx_creator alone", async () => {
    const outcome = await scenario(async (tx) => {
      const [door] = await tx<Row[]>`
        select pg_catalog.pg_get_userbyid(p.proowner) as owner, p.prosecdef as definer,
               p.provolatile as volatility, p.proconfig as config,
               array(select a.grantee::regrole::text
                       from pg_catalog.aclexplode(coalesce(p.proacl,
                              pg_catalog.acldefault('f', p.proowner))) a
                      where a.privilege_type = 'EXECUTE' and a.grantee <> p.proowner) as callers
          from pg_catalog.pg_proc p where p.oid = ${DOOR}::regprocedure`;
      const reachable = await tx<{ role: string }[]>`
        select r as role
          from unnest(array['influx_advertiser', 'influx_agent', 'influx_admin', 'influx_app',
                            'influx_worker', 'anon', 'authenticated', 'service_role']) r
         where has_function_privilege(r, ${DOOR}, 'EXECUTE')`;
      return { door, reachable: reachable.map((row) => row.role) };
    });
    expect(outcome.door).toEqual({
      owner: "influx_campaign_feed_definer",
      definer: true,
      volatility: "v",
      config: ['search_path=""'],
      callers: ["influx_creator"],
    });
    expect(outcome.reachable).toEqual([]);
  });

  it("refuses a caller that is not a creator (42501) and a NULL anchor (22023), journaling nothing", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const campaign = await newCampaign(tx, brand);
      const creator = await newCreator(tx);
      const asBrand = await actAsMember(
        tx,
        "influx_advertiser",
        { accountId: brand, role: "advertiser", aal: "aal1" },
        () => run(tx, PAGE, [campaign]),
      );
      const nullAnchor = await actAsMember(
        tx,
        "influx_creator",
        { accountId: creator, role: "creator", aal: "aal1" },
        () => run(tx, PAGE, [undefined]),
      );
      return {
        asBrand: asBrand.outcome === "error" ? asBrand.code : "rows",
        nullAnchor:
          nullAnchor.outcome === "error"
            ? `${nullAnchor.code} ${nullAnchor.detail ?? ""}`
            : "rows",
        reads: await readsOf(tx, creator),
      };
    });
    expect(outcome.asBrand).toBe("42501");
    expect(outcome.nullAnchor).toBe("22023 campaign");
    expect(outcome.reads).toEqual([]);
  });
});

// RUD-T07.2 -----------------------------------------------------------------------------------------

describe("RUD-T07.2 (S-3) an anchor the record refuses is refused by the page, one body, its line committed", () => {
  it("answers {outcome: refused} for an unknown, greyed, paused, closed, refused-sector, blocked, unpublished or suspended anchor, as the record does, each read journaled `brand_page`/`refused`", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const open = await newCampaign(tx, brand);
      const greyed = await newCampaign(tx, brand, { closeIn: -2 });
      const paused = await newCampaign(tx, brand);
      await tx`update campaigns.campaigns set status = 'paused' where id = ${paused}`;
      const closed = await newCampaign(tx, brand);
      await tx`update campaigns.campaigns set status = 'closed' where id = ${closed}`;
      const sector = await newCampaign(tx, brand, { sector: "home_garden" });
      const unknown = randomUUID();
      const unpublishedBrand = await newBrand(tx);
      const unpublished = await newCampaign(tx, unpublishedBrand);
      await tx`update profiles.advertiser_profiles set status = 'suspended'
                where account_id = ${unpublishedBrand}`;
      const suspendedBrand = await newBrand(tx);
      const suspended = await newCampaign(tx, suspendedBrand);
      await tx`update identity.accounts set status = 'suspended', suspended_at = now() where id = ${suspendedBrand}`;
      const blockedBrand = await newBrand(tx);
      const blocked = await newCampaign(tx, blockedBrand);

      const creator = await newCreator(tx);
      await tx`insert into profiles.creator_refused_sectors (account_id, sector_code)
               values (${creator}, 'home_garden')`;
      await tx`
        insert into matching.block_reasons (code, label_key, available_to_side, requires_comment,
                                            is_active)
        values ('probe_brand_page', 'block.reason.probe_brand_page', 'any', false, true)
        on conflict do nothing`;
      await tx`
        insert into matching.party_blocks
          (advertiser_account_id, creator_account_id, blocked_by_account_id, blocked_by_side,
           reason_code)
        values (${blockedBrand}, ${creator}, ${creator}, 'creator', 'probe_brand_page')`;

      const anchors = {
        unknown,
        greyed,
        paused,
        closed,
        sector,
        blocked,
        unpublished,
        suspended,
      };
      const pages: Record<string, Row> = {};
      const records: Record<string, Row> = {};
      for (const [name, id] of Object.entries(anchors)) {
        pages[name] = await page(tx, creator, id);
        records[name] = await record(tx, creator, id);
      }
      const served = await page(tx, creator, open);
      return {
        anchors,
        pages,
        records,
        served,
        reads: (await readsOf(tx, creator)).filter(
          (read) => read.kind === "brand_page",
        ),
      };
    });
    for (const name of Object.keys(outcome.anchors)) {
      expect(outcome.pages[name], name).toEqual({ outcome: "refused" });
      // the exact predicate of the record: the page never exists where the record does not
      expect(outcome.records[name], name).toEqual({ outcome: "refused" });
    }
    expect(outcome.served.outcome).toBe("served");
    expect(outcome.reads).toEqual([
      ...Object.values(outcome.anchors).map((id) => ({
        kind: "brand_page",
        campaign_id: id,
        outcome: "refused",
      })),
      {
        kind: "brand_page",
        campaign_id: expect.any(String),
        outcome: "served",
      },
    ]);
  });
});

// RUD-T07.3, RUD-T07.4 --------------------------------------------------------------------------------

describe("RUD-T07.3, RUD-T07.4 the campaigns served: this brand, this creator, open, 10 at most", () => {
  it("serves the visible and open campaigns of the anchor's brand alone, the anchor included, the nearest deadline first; never another brand's, a greyed, paused or refused-sector one", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const late = await newCampaign(tx, brand, {
        closeIn: 20,
        title: "RUD07 late campaign",
      });
      const soon = await newCampaign(tx, brand, {
        closeIn: 3,
        title: "RUD07 soon campaign",
      });
      const anchor = await newCampaign(tx, brand, {
        closeIn: 9,
        title: "RUD07 anchor campaign",
      });
      await newCampaign(tx, brand, {
        closeIn: -2,
        title: "RUD07 greyed campaign",
      });
      const paused = await newCampaign(tx, brand, {
        title: "RUD07 paused campaign",
      });
      await tx`update campaigns.campaigns set status = 'paused' where id = ${paused}`;
      await newCampaign(tx, brand, {
        sector: "home_garden",
        title: "RUD07 refused campaign",
      });
      const other = await newBrand(tx);
      await newCampaign(tx, other, { title: "RUD07 other brand campaign" });

      const creator = await newCreator(tx);
      await tx`insert into profiles.creator_refused_sectors (account_id, sector_code)
               values (${creator}, 'home_garden')`;
      const [snapshot] = await tx<{ title: string; close_on: string }[]>`
        select s.payload ->> 'title' as title, s.payload ->> 'applicationsCloseOn' as close_on
          from campaigns.campaigns c
          join campaigns.campaign_published_snapshots s on s.id = c.current_snapshot_id
         where c.id = ${soon}`;
      return {
        ids: { late, soon, anchor },
        snapshot,
        answer: await page(tx, creator, anchor),
        reads: await readsOf(tx, creator),
      };
    });
    const items = outcome.answer.items as Item[];
    expect(outcome.answer.outcome).toBe("served");
    expect(outcome.answer.more).toBe(false);
    expect(items.map((item) => item.id)).toEqual([
      outcome.ids.soon,
      outcome.ids.anchor,
      outcome.ids.late,
    ]);
    expect(items.map((item) => item.campaign.title)).toEqual([
      "RUD07 soon campaign",
      "RUD07 anchor campaign",
      "RUD07 late campaign",
    ]);
    // the snapshot's title and deadline (EC-RUD-07-1), the UTC day of the first publication
    expect(items[0]?.campaign).toEqual({
      title: outcome.snapshot?.title,
      applicationsCloseOn: outcome.snapshot?.close_on,
    });
    expect(items[0]?.publishedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(outcome.reads).toEqual([
      {
        kind: "brand_page",
        campaign_id: outcome.ids.anchor,
        outcome: "served",
      },
    ]);
  });

  it("serves 10 campaigns at most and says `more` when the brand has an 11th; 10 exactly is no more", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const ids: string[] = [];
      for (let day = 1; day <= 10; day += 1) {
        ids.push(await newCampaign(tx, brand, { closeIn: day + 2 }));
      }
      const creator = await newCreator(tx);
      const anchor = ids[9] ?? "";
      const ten = await page(tx, creator, anchor);
      ids.push(await newCampaign(tx, brand, { closeIn: 30 }));
      const eleven = await page(tx, creator, ids[10] ?? "");
      return { ids, ten, eleven };
    });
    expect((outcome.ten.items as Item[]).map((item) => item.id)).toEqual(
      outcome.ids.slice(0, 10),
    );
    expect(outcome.ten.more).toBe(false);
    // the anchor (the 11th by deadline) is the brand's: the first 10 are served, `more` says the rest
    expect((outcome.eleven.items as Item[]).map((item) => item.id)).toEqual(
      outcome.ids.slice(0, 10),
    );
    expect(outcome.eleven.more).toBe(true);
  });

  it("RUDT-6: two campaigns of the same deadline come by increasing identifier, the same on two reads (0337 l. 168)", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const first = await newCampaign(tx, brand, { closeIn: 7 });
      const second = await newCampaign(tx, brand, { closeIn: 7 });
      const creator = await newCreator(tx);
      return {
        ids: [first, second].sort(),
        once: await page(tx, creator, first),
        twice: await page(tx, creator, second),
      };
    });
    expect((outcome.once.items as Item[]).map((item) => item.id)).toEqual(
      outcome.ids,
    );
    expect((outcome.twice.items as Item[]).map((item) => item.id)).toEqual(
      outcome.ids,
    );
  });

  it("RUD-T07.4: the raw answer holds exactly {outcome, items, more} and per item {id, publishedOn, campaign {title, applicationsCloseOn}}: no identifier of the brand, website, contact nor internal value", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const anchor = await newCampaign(tx, brand);
      const creator = await newCreator(tx);
      const [raw] = await actAsMember(
        tx,
        "influx_creator",
        { accountId: creator, role: "creator", aal: "aal1" },
        () =>
          tx<{ raw: string }[]>`
            select search.read_open_campaigns_of_brand(${anchor}::uuid)::text as raw`,
      );
      return { brand, raw: raw?.raw ?? "" };
    });
    const parsed = JSON.parse(outcome.raw) as Row;
    expect(Object.keys(parsed).sort()).toEqual(["items", "more", "outcome"]);
    expect([...new Set(keysOf(parsed.items))].sort()).toEqual(
      ["applicationsCloseOn", "campaign", "id", "publishedOn", "title"].sort(),
    );
    expect(outcome.raw).not.toContain(outcome.brand);
    for (const [name, value] of Object.entries(MARKERS)) {
      expect(outcome.raw, name).not.toContain(value);
    }
    expect(outcome.raw).not.toMatch(/advertiser|website|contact|budget/i);
  });
});

// RUD-T07.5 -----------------------------------------------------------------------------------------

describe("RUD-T07.5 the bucket of the account counts the brand page (L3DS-1)", () => {
  it("answers rate_limited with its Retry-After once the bucket is full, one line per window, and counts each served or refused page", async () => {
    const outcome = await scenario(async (tx) => {
      const brand = await newBrand(tx);
      const anchor = await newCampaign(tx, brand);
      const creator = await newCreator(tx);
      // the bounds of this transaction alone (rolled back), whatever another file commits meanwhile
      await tx`update backoffice.operational_settings set value = to_jsonb(5)
                where key = 'creator_campaign_reads_per_minute'`;
      await tx`update backoffice.operational_settings set value = to_jsonb(600)
                where key = 'creator_campaign_reads_per_day'`;
      // the bucket filled but two, by reads of records (the kinds share one bucket)
      await tx`
        insert into search.creator_campaign_reads (creator_account_id, kind, campaign_id, outcome)
        select ${creator}, 'record', ${anchor}, 'served'
          from generate_series(1, 3)`;
      const served = await page(tx, creator, anchor);
      const refused = await page(tx, creator, randomUUID());
      const first = await page(tx, creator, anchor);
      const second = await page(tx, creator, anchor);
      return {
        served,
        refused,
        first,
        second,
        reads: (await readsOf(tx, creator)).filter(
          (read) => read.kind === "brand_page",
        ),
      };
    });
    expect(outcome.served.outcome).toBe("served");
    expect(outcome.refused).toEqual({ outcome: "refused" });
    expect(outcome.first).toEqual({
      outcome: "rate_limited",
      retryAfterSeconds: expect.any(Number),
    });
    expect(outcome.first.retryAfterSeconds as number).toBeGreaterThanOrEqual(1);
    expect(outcome.second.outcome).toBe("rate_limited");
    expect(outcome.reads.map((read) => read.outcome)).toEqual([
      "served",
      "refused",
      "rate_limited",
    ]);
  });
});

// RUD-T07.6 -----------------------------------------------------------------------------------------

describe("RUD-T07.6 the constraints of the journal name the brand page (0337 §1)", () => {
  it("refuses a line `brand_page` without anchor, with a sort or a page, or capped; admits the three outcomes of a record", async () => {
    const outcome = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      const anchor = randomUUID();
      const insert = (
        campaign: string | null,
        sort: string | null,
        pageNumber: number | null,
        result: string,
      ) =>
        run(
          tx,
          "insert into search.creator_campaign_reads " +
            "(creator_account_id, kind, campaign_id, feed_sort, feed_page, outcome) " +
            "values ($1::uuid, 'brand_page', $2::uuid, $3::text, $4::smallint, $5::text)",
          [
            creator,
            campaign ?? undefined,
            sort ?? undefined,
            pageNumber ?? undefined,
            result,
          ],
        );
      const codes: Record<string, string> = {};
      const cases: [
        string,
        string | null,
        string | null,
        number | null,
        string,
      ][] = [
        ["no anchor", null, null, null, "served"],
        ["a sort", anchor, "recent", null, "served"],
        ["a page", anchor, null, 1, "served"],
        ["capped", anchor, null, null, "page_cap"],
        ["served", anchor, null, null, "served"],
        ["refused", anchor, null, null, "refused"],
        ["rate_limited", anchor, null, null, "rate_limited"],
      ];
      for (const [name, campaign, sort, pageNumber, result] of cases) {
        const done = await insert(campaign, sort, pageNumber, result);
        codes[name] = done.outcome === "error" ? done.code : "rows";
      }
      return codes;
    });
    expect(outcome).toEqual({
      "no anchor": CHECK_VIOLATION,
      "a sort": CHECK_VIOLATION,
      "a page": CHECK_VIOLATION,
      capped: CHECK_VIOLATION,
      served: "rows",
      refused: "rows",
      rate_limited: "rows",
    });
  });
});

// RUH-R4g, D106 (0349) ----------------------------------------------------------------------------

describe("RUH-R4g (D106, 0349) the brand row of the record carries the tagline and the year on INFLUXX", () => {
  it("serves the tagline and the UTC year of the first publication, never the instant itself", async () => {
    const outcome = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      const brand = await newBrand(tx);
      // 23:30 in New York on 31 December 2025 is already 2026 in UTC
      await tx`
        update profiles.advertiser_profiles
           set tagline = 'Des thés bio, cultivés en Belgique.',
               first_published_at = '2025-12-31T23:30:00-05:00'
         where account_id = ${brand}`;
      const campaign = await newCampaign(tx, brand);
      return (await record(tx, creator, campaign)).brand as Row;
    });
    expect(outcome).toMatchObject({
      tagline: "Des thés bio, cultivés en Belgique.",
      first_published_year: 2026,
    });
    expect(Object.keys(outcome)).not.toContain("first_published_at");
    expect(JSON.stringify(outcome)).not.toContain("2025-12-31");
  });

  it("serves null for a tagline never written and a profile without a first publication", async () => {
    const outcome = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      const brand = await newBrand(tx);
      await tx`update profiles.advertiser_profiles set first_published_at = null
                where account_id = ${brand}`;
      const campaign = await newCampaign(tx, brand);
      return (await record(tx, creator, campaign)).brand as Row;
    });
    expect(outcome).toMatchObject({
      tagline: null,
      first_published_year: null,
    });
  });

  it("gives influx_leads_definer no read of the tagline: nothing of it goes to Brevo nor Apollo (06 RG79)", async () => {
    const [rights] = await localSuperuser()<
      { leads: boolean; feed: boolean; feed_instant: boolean }[]
    >`
      select pg_catalog.has_column_privilege('influx_leads_definer',
               'profiles.advertiser_profiles', 'tagline', 'SELECT') as leads,
             pg_catalog.has_column_privilege('influx_campaign_feed_definer',
               'profiles.advertiser_profiles', 'tagline', 'SELECT') as feed,
             pg_catalog.has_column_privilege('influx_campaign_feed_definer',
               'profiles.advertiser_profiles', 'first_published_at', 'SELECT') as feed_instant`;
    expect(rights).toEqual({ leads: false, feed: true, feed_instant: true });
  });
});
