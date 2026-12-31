// SAG — the scores of the social lines in the base (jalons/sag; sag/modele.md; 05 §5; D114, D117,
// D122, D101, D45; EC-SAG-1, RG-SC05). Created by line 04, enriched by line 10.
//   SAG-T3  (line 04, 0461, modele §4) layer A: the opened profile carries the current Trust and
//           Performance of each network (note, status, confidence, closed codes) and the composite,
//           in the shape of layerAScoreSchema; the card of the search, the list, the anonymous card and
//           profiles.creator_layer_a() carry none; no raw figure; SAFS-2 (an open signal moves neither
//           the note nor the codes served); the CHECKs of the columns and their closed lists (the
//           contract's, family by family); the E-8 door the only writer (I-4).
//   SAG-T4  (line 07, 0462, modele §7; D72) GDPR: the export carries the scores of the person (never a
//           signal, a sub-score, a job nor a cohort value); the erasure deletes scores, signals, jobs
//           and cohort values and clears layer A; nothing brings a score back; the rights of
//           influx_privacy_definer at the least (I-4).
// Each case runs in a rolled-back transaction of the local superuser, which sets aside the storefronts
// of earlier runs sharing this file's audience country, opens the switch (D38: closed by default),
// writes its fixtures outside the guards, persists the scores as the worker does (influx_worker_login,
// influx_worker), and opens the profile as apps/api does (influx_app, then the brand's role).
import { inRolledBackTransaction, type DataSet } from "@influx/test-kit/db";
import {
  layerAScoreSchema,
  SCORE_EXPLANATION_CODES,
} from "@influx/contracts/scoring";
import { randomUUID } from "node:crypto";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import {
  actAs,
  actAsInternal,
  actAsMember,
  bindRequestSession,
  localSuperuser,
  testDataSet,
} from "./support.ts";

type Tx = postgres.TransactionSql;
type Row = Record<string, unknown>;

const INSUFFICIENT_PRIVILEGE = "42501";
const CHECK_VIOLATION = "23514";

/** The audience country of this file's storefronts: every search filters F6 on it. */
const COUNTRY = "GL";
const HERE = { F6: { country: COUNTRY } };

const PERIOD = {
  periodStart: "2026-10-01",
  periodEnd: "2026-12-30",
  asOf: "2026-12-31",
};

const TRUST_CODES = [
  "trust.ownership.official",
  "trust.data.api_full",
  "trust.freshness.current",
];
const PERFORMANCE_CODES = [
  "perf.visibility.strong_vs_peers",
  "perf.engagement.in_line_with_peers",
];
const COMPOSITE_CODES = ["perf.global.weighted", "perf.global.consistent"];

/** The keys a score never shows beyond the opened profile (EC-SAG-1, D101). */
const SCORE_MARKERS = [
  '"trust',
  '"performance',
  '"composite',
  '"scores',
  "trust.",
  "perf.",
  "formulaVersion",
  "trust-v",
  "perf-v",
];

let dataSet: DataSet;

beforeAll(async () => {
  dataSet = await testDataSet();
});

/** One statement in a savepoint of `tx`: `ok`, or its SQLSTATE. */
async function stateOf(
  tx: Tx,
  fn: (sql: Tx) => Promise<unknown>,
): Promise<string> {
  try {
    await tx.savepoint((savepoint) => fn(savepoint as unknown as Tx));
    return "ok";
  } catch (error) {
    const found = error as { code?: string };
    if (found.code === undefined) throw error;
    return found.code;
  }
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
    values (${id}, ${randomUUID()}, ${`sag-t3-${id}@example.test`}, now(), 'FR', 'fr',
            'SAG T3 Person', true, now(), ${role === "creator" ? "individual" : "business"})`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, ${role})`;
  return id;
}

/** A brand whose profile is published (10 RG1). */
async function newBrand(tx: Tx): Promise<string> {
  const id = await newAccount(tx, "advertiser");
  await tx`
    insert into profiles.advertiser_profiles
      (account_id, legal_name, primary_sector_code, company_size_band, website_domain, presentation,
       exclusivity_band, collaboration_rhythm, offers_non_monetary, contact_role)
    values (${id}, 'SAG T3 Brand', 'sports_leisure', '11_50', ${`sag-t3-${id.slice(0, 8)}.example`},
            'A brand of the SAG tests, which writes its own words.', 'le_3m', 'recurring', true,
            'partnerships_influence')`;
  await tx`update profiles.advertiser_profiles set status = 'published' where account_id = ${id}`;
  return id;
}

type Creator = { id: string; alias: string; line: string };

/**
 * A creator and its storefront, published, searchable, its main audience in the file's country; one
 * listed Instagram line of 47 312 followers.
 */
async function newCreator(tx: Tx): Promise<Creator> {
  const id = await newAccount(tx, "creator");
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${id}, profiles.new_creator_alias(), 'FR')`;
  const line = await newLine(tx, id, "instagram", true);
  await tx`insert into profiles.creator_publication_languages (account_id, slot, language_code)
           values (${id}, 1, 'fr')`;
  await tx`insert into profiles.creator_formats (account_id, format_code)
           values (${id}, 'instagram_reel')`;
  const [row] = await tx<{ alias: string }[]>`
    update profiles.creator_public_profiles
       set status = 'published', published_at = now() - interval '40 days', is_searchable = true,
           primary_topic_code = 'pets', main_audience_country = ${COUNTRY},
           main_audience_share_band = 'ge_80'
     where account_id = ${id}
     returning alias`;
  if (row === undefined) throw new Error("no storefront");
  return { id, alias: row.alias, line };
}

/** A line of `account` on `network`, listed (its public row derived by the triggers of 0218). */
async function newLine(
  tx: Tx,
  account: string,
  network: string,
  primary: boolean,
): Promise<string> {
  const [line] = await tx<{ id: string }[]>`
    insert into profiles.creator_social_accounts
      (account_id, network_code, is_primary, handle, followers_count, posts_last_30_days,
       avg_comments_per_post, figures_measured_at)
    values (${account}, ${network}, ${primary}, ${`sag_t3_${randomUUID().slice(0, 8)}`}, 47312, 12,
            30, now())
    returning id::text`;
  if (line === undefined) throw new Error("no line");
  await tx`update profiles.creator_public_networks set listed_at = now()
            where social_account_id = ${line.id}`;
  return line.id;
}

type Score = {
  status: string;
  value: number | null;
  confidence: string;
  codes: string[];
  asOf?: string;
};

function trust(score: Score, type = "trust"): Row {
  return {
    scoreType: type,
    formulaVersion: "trust-v1.0",
    status: score.status,
    value: score.value,
    confidence: score.confidence,
    ...PERIOD,
    asOf: score.asOf ?? PERIOD.asOf,
    subScores: { t1: 30, t2: 20 },
    explanationCodes: score.codes,
  };
}

function performance(score: Score): Row {
  return {
    scoreType: "performance",
    formulaVersion: "perf-v1.0",
    status: score.status,
    value: score.value,
    confidence: score.confidence,
    ...PERIOD,
    asOf: score.asOf ?? PERIOD.asOf,
    subScores: { d1: 71, d2: 64 },
    formatBreakdown: [],
    explanationCodes: score.codes,
  };
}

const COMPOSITE = {
  formulaVersion: "perf-v1.0",
  status: "computed",
  value: 64,
  confidence: "medium",
  ...PERIOD,
  subScores: { contributions: [] },
  explanationCodes: COMPOSITE_CODES,
  disparity: false,
};

const TRUST_87 = {
  status: "computed",
  value: 87,
  confidence: "high",
  codes: TRUST_CODES,
};
const PERFORMANCE_73 = {
  status: "computed",
  value: 73,
  confidence: "medium",
  codes: PERFORMANCE_CODES,
};

/** social.persist_scores as the worker calls it (E-8). */
async function persist(tx: Tx, line: string, payload: Row): Promise<void> {
  await actAs(
    tx,
    "worker",
    () =>
      tx`select social.persist_scores(${line}::uuid, 1::bigint,
                                      ${tx.json(payload as postgres.JSONValue)}::jsonb)`,
  );
}

/** The scores of a creator fully persisted: trust 87, performance 73, composite 64. */
async function scored(tx: Tx, creator: Creator): Promise<void> {
  await persist(tx, creator.line, {
    snapshots: [trust(TRUST_87), performance(PERFORMANCE_73)],
    composite: COMPOSITE,
    signals: [],
  });
}

// the doors ---------------------------------------------------------------------------------------

function asBrand<T>(tx: Tx, brand: string, fn: () => Promise<T>): Promise<T> {
  return actAsMember(
    tx,
    "influx_advertiser",
    { accountId: brand, role: "advertiser", aal: "aal1" },
    fn,
  );
}

type Opened = { state: string; creator?: Row; scores?: unknown } & Row;

/** An opening of `alias` by `brand` as apps/api runs it. */
async function open(tx: Tx, brand: string, alias: string): Promise<Opened> {
  const [row] = await asBrand(
    tx,
    brand,
    () =>
      tx<
        { answer: Opened }[]
      >`select search.open_creator_profile(${alias}::text) as answer`,
  );
  if (row === undefined) throw new Error("no answer");
  return row.answer;
}

/** A search of `brand` in this file's country, as apps/api runs it. */
async function search(tx: Tx, brand: string): Promise<Row> {
  const [row] = await asBrand(
    tx,
    brand,
    () =>
      tx<{ answer: Row }[]>`
      select search.search_creators(${JSON.stringify(HERE)}::text::jsonb, 'default', 1, null)
             as answer`,
  );
  if (row === undefined) throw new Error("no search");
  return row.answer;
}

async function openedScores(tx: Tx, creator: Creator): Promise<unknown> {
  const brand = await newBrand(tx);
  const answer = await open(tx, brand, creator.alias);
  expect(answer.state).toBe("profile");
  return answer.scores;
}

function scoreOf(
  score: Score,
  formulaVersion: string,
  asOf = PERIOD.asOf,
): Row {
  return {
    status: score.status,
    value: score.value,
    confidence: score.confidence,
    formulaVersion,
    periodStart: PERIOD.periodStart,
    periodEnd: PERIOD.periodEnd,
    asOf,
    codes: score.codes,
  };
}

const COMPOSITE_SERVED = {
  status: "computed",
  value: 64,
  confidence: "medium",
  formulaVersion: "perf-v1.0",
  periodStart: PERIOD.periodStart,
  periodEnd: PERIOD.periodEnd,
  asOf: PERIOD.asOf,
  codes: COMPOSITE_CODES,
  disparity: false,
};

describe("SAG-T3 layer A (0461; modele §4; D114, D117, D122; EC-SAG-1, D101, RG-SC05)", () => {
  it("SAG-T3 the opened profile carries the current Trust and Performance of its network and the composite, beside the card and in the shape of layerAScoreSchema", async () => {
    const outcome = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      const before = await openedScores(tx, creator);
      await scored(tx, creator);
      const brand = await newBrand(tx);
      const answer = await open(tx, brand, creator.alias);
      return { before, answer };
    });
    // nothing computed yet: no network, never a composite in their place (D122)
    expect(outcome.before).toEqual({ networks: [], composite: null });
    expect(outcome.answer.state).toBe("profile");
    const scores = layerAScoreSchema.parse(outcome.answer.scores);
    expect(scores).toEqual({
      networks: [
        {
          network: "instagram",
          trust: scoreOf(TRUST_87, "trust-v1.0"),
          performance: scoreOf(PERFORMANCE_73, "perf-v1.0"),
        },
      ],
      composite: COMPOSITE_SERVED,
    });
    // beside the card, never in it (EC-SAG-1)
    const card = JSON.stringify(outcome.answer.creator);
    expect(SCORE_MARKERS.filter((marker) => card.includes(marker))).toEqual([]);
  });

  it("SAG-T3 EC-SAG-1, D101, RG-SC05: the card of the search, the list, the anonymous card and profiles.creator_layer_a() of a scored creator carry no score", async () => {
    const outcome = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      await scored(tx, creator);
      // the k-anonymity threshold of the search (5): four more storefronts, scored too
      for (let index = 0; index < 4; index += 1) {
        await scored(tx, await newCreator(tx));
      }
      const brand = await newBrand(tx);
      const list = await search(tx, brand);
      const [layer] = await tx<{ layer: Row; card: Row }[]>`
        select profiles.creator_layer_a(${creator.id}::uuid) as layer,
               search.anonymous_card(${creator.id}::uuid) as card`;
      const [stored] = await tx<{ value: number | null }[]>`
        select trust_value as value from profiles.creator_public_networks
         where social_account_id = ${creator.line}::uuid`;
      return { creator, list, layer, stored: stored?.value };
    });
    // the scores are stored (the proof is not empty) ...
    expect(outcome.stored).toBe(87);
    expect(outcome.list["state"]).toBe("results");
    const cards = (outcome.list["cards"] ?? []) as {
      creator: { alias: string };
    }[];
    expect(cards.map((card) => card.creator.alias)).toContain(
      outcome.creator.alias,
    );
    // ... and served by none of the four
    for (const [name, served] of Object.entries({
      list: outcome.list,
      layer: outcome.layer?.layer,
      card: outcome.layer?.card,
    })) {
      const bytes = JSON.stringify(served);
      expect({
        name,
        markers: SCORE_MARKERS.filter((marker) => bytes.includes(marker)),
      }).toEqual({ name, markers: [] });
    }
  });

  it("SAG-T3 SAFS-2 (line 01, option A): an open signal moves neither the note nor the codes served, the provisional trust stays out of layer A", async () => {
    const scores = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      await persist(tx, creator.line, {
        snapshots: [
          trust(TRUST_87),
          trust(
            {
              status: "computed",
              value: 71,
              confidence: "high",
              codes: [
                "trust.ownership.official",
                "trust.integrity.variation_under_review",
              ],
            },
            "trust_provisional",
          ),
          performance(PERFORMANCE_73),
        ],
        composite: COMPOSITE,
        signals: [
          {
            code: "ANOM_SUB_SPIKE",
            key: "ANOM_SUB_SPIKE:2026-12-20",
            windowStart: "2026-12-18",
            windowEnd: "2026-12-20",
            deduction: 16,
            requiresReview: true,
          },
        ],
      });
      const [signal] = await tx<{ status: string }[]>`
        select status from social.anomaly_signals where social_account_id = ${creator.line}::uuid`;
      expect(signal?.status).toBe("open");
      return openedScores(tx, creator);
    });
    const parsed = layerAScoreSchema.parse(scores);
    expect(parsed.networks[0]?.trust).toEqual(scoreOf(TRUST_87, "trust-v1.0"));
    expect(JSON.stringify(scores)).not.toContain("variation_under_review");
    expect(JSON.stringify(scores)).not.toContain("71");
  });

  it("SAG-T3 D114: the scores carry no raw figure, no key and no internal detail, only the keys of the contract", async () => {
    const outcome = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      await scored(tx, creator);
      const scores = await openedScores(tx, creator);
      return { creator, scores };
    });
    const bytes = JSON.stringify(outcome.scores);
    // the followers, the sub-scores, the line, the account: none of them
    for (const marker of [
      "47312",
      "subScores",
      "contributions",
      "formatBreakdown",
      "t1",
      "d1",
      outcome.creator.line,
      outcome.creator.id,
      "explanationCodes",
      "adviceCodes",
      "signal",
      "ANOM_",
    ]) {
      expect({ marker, found: bytes.includes(marker) }).toEqual({
        marker,
        found: false,
      });
    }
    const scores = outcome.scores as {
      networks: Row[];
      composite: Row;
    };
    expect(Object.keys(scores).sort()).toEqual(["composite", "networks"]);
    expect(Object.keys(scores.networks[0] ?? {}).sort()).toEqual([
      "network",
      "performance",
      "trust",
    ]);
    const keys = [
      "asOf",
      "codes",
      "confidence",
      "formulaVersion",
      "periodEnd",
      "periodStart",
      "status",
      "value",
    ];
    expect(
      Object.keys((scores.networks[0]?.["trust"] ?? {}) as Row).sort(),
    ).toEqual(keys);
    expect(Object.keys(scores.composite).sort()).toEqual(
      [...keys, "disparity"].sort(),
    );
  });

  it("SAG-T3 a network is served when its line holds both scores and is listed, the composite beside at least one network only, cleared by a null composite; the earlier date served", async () => {
    const outcome = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      // the trust alone: nothing served, not even the composite (D122)
      await persist(tx, creator.line, {
        snapshots: [trust(TRUST_87)],
        composite: COMPOSITE,
        signals: [],
      });
      const trustOnly = await openedScores(tx, creator);
      // both, the performance of an earlier day (EC-SAG-04-2)
      await persist(tx, creator.line, {
        snapshots: [performance({ ...PERFORMANCE_73, asOf: "2026-12-29" })],
        signals: [],
      });
      const both = await openedScores(tx, creator);
      // a second network, not the primary, insufficient data on its performance
      const youtube = await newLine(tx, creator.id, "youtube", false);
      await persist(tx, youtube, {
        snapshots: [
          trust({
            status: "partial",
            value: 52,
            confidence: "low",
            codes: ["trust.ownership.not_verified", "trust.data.declared_only"],
          }),
          performance({
            status: "insufficient_data",
            value: null,
            confidence: "none",
            codes: [
              "perf.data.insufficient_history",
              "perf.data.more_publications_needed",
            ],
          }),
        ],
        signals: [],
      });
      const two = await openedScores(tx, creator);
      // the composite retired (null): cleared on the storefront
      await persist(tx, creator.line, {
        snapshots: [],
        composite: null,
        signals: [],
      });
      const retired = await openedScores(tx, creator);
      // the line delisted: not served
      await tx`update profiles.creator_public_networks set listed_at = null
                where social_account_id = ${youtube}::uuid`;
      const delisted = await openedScores(tx, creator);
      return { trustOnly, both, two, retired, delisted };
    });
    expect(outcome.trustOnly).toEqual({ networks: [], composite: null });
    expect(layerAScoreSchema.parse(outcome.both)).toEqual({
      networks: [
        {
          network: "instagram",
          trust: scoreOf(TRUST_87, "trust-v1.0", "2026-12-29"),
          performance: scoreOf(PERFORMANCE_73, "perf-v1.0", "2026-12-29"),
        },
      ],
      composite: COMPOSITE_SERVED,
    });
    const two = layerAScoreSchema.parse(outcome.two);
    expect(two.networks.map((network) => network.network)).toEqual([
      "instagram",
      "youtube",
    ]);
    expect(two.networks[1]?.performance).toMatchObject({
      status: "insufficient_data",
      value: null,
    });
    expect(two.composite).toEqual(COMPOSITE_SERVED);
    expect(layerAScoreSchema.parse(outcome.retired).composite).toBeNull();
    expect(
      layerAScoreSchema
        .parse(outcome.delisted)
        .networks.map((network) => network.network),
    ).toEqual(["instagram"]);
  });

  it("SAG-T3 I-4: the brand reads no score column and runs no read nor writer; the creator and the worker write none outside persist_scores (E-8)", async () => {
    const states = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      const brand = await newBrand(tx);
      const member = {
        accountId: creator.id,
        role: "creator",
        aal: "aal1",
      } as const;
      return {
        brandColumns: await asBrand(tx, brand, () =>
          stateOf(
            tx,
            (sql) =>
              sql`select trust_value from profiles.creator_public_networks`,
          ),
        ),
        brandComposite: await asBrand(tx, brand, () =>
          stateOf(
            tx,
            (sql) =>
              sql`select composite_value from profiles.creator_public_profiles`,
          ),
        ),
        brandRead: await asBrand(tx, brand, () =>
          stateOf(
            tx,
            (sql) =>
              sql`select profiles.creator_open_scores(${creator.id}::uuid)`,
          ),
        ),
        creatorLine: await actAsMember(tx, "influx_creator", member, () =>
          stateOf(
            tx,
            (
              sql,
            ) => sql`update profiles.creator_public_networks set trust_value = 99
                          where social_account_id = ${creator.line}::uuid`,
          ),
        ),
        creatorComposite: await actAsMember(tx, "influx_creator", member, () =>
          stateOf(
            tx,
            (
              sql,
            ) => sql`update profiles.creator_public_profiles set composite_value = 99
                          where account_id = ${creator.id}::uuid`,
          ),
        ),
        workerWriter: await actAs(tx, "worker", () =>
          stateOf(
            tx,
            (sql) =>
              sql`select profiles.apply_line_scores(${creator.line}::uuid, null, null)`,
          ),
        ),
        workerComposite: await actAs(tx, "worker", () =>
          stateOf(
            tx,
            (sql) =>
              sql`select profiles.apply_account_composite(${creator.id}::uuid, null)`,
          ),
        ),
      };
    });
    expect(states).toEqual({
      brandColumns: INSUFFICIENT_PRIVILEGE,
      brandComposite: INSUFFICIENT_PRIVILEGE,
      brandRead: INSUFFICIENT_PRIVILEGE,
      creatorLine: INSUFFICIENT_PRIVILEGE,
      creatorComposite: INSUFFICIENT_PRIVILEGE,
      workerWriter: INSUFFICIENT_PRIVILEGE,
      workerComposite: INSUFFICIENT_PRIVILEGE,
    });
  });

  it("SAG-T3 the CHECKs bound the columns: closed statuses, a value 0 to 100 null exactly without one, trust never insufficient_data, codes of the closed list in their family, whole groups", async () => {
    const VALID_TRUST = {
      trust_status: "'computed'",
      trust_value: "80",
      trust_confidence: "'high'",
      trust_codes: "array['trust.ownership.official', 'trust.data.api_full']",
      trust_formula_version: "'trust-v1.0'",
      trust_period_start: "'2026-10-01'",
      trust_period_end: "'2026-12-30'",
      scores_as_of: "'2026-12-31'",
    };
    const VALID_PERFORMANCE = {
      performance_status: "'computed'",
      performance_value: "70",
      performance_confidence: "'low'",
      performance_codes: "array['perf.regularity.consistent']",
      performance_formula_version: "'perf-v1.0'",
      performance_period_start: "'2026-10-01'",
      performance_period_end: "'2026-12-30'",
      scores_as_of: "'2026-12-31'",
    };
    const VALID_COMPOSITE = {
      composite_status: "'computed'",
      composite_value: "60",
      composite_confidence: "'low'",
      composite_codes: "array['perf.global.weighted']",
      composite_formula_version: "'perf-v1.0'",
      composite_period_start: "'2026-10-01'",
      composite_period_end: "'2026-12-30'",
      composite_as_of: "'2026-12-31'",
      composite_disparity: "true",
    };
    // one assignment per column, the valid group overridden (constants of this file only)
    const setOf = (columns: Record<string, string>) =>
      Object.entries(columns)
        .map(([column, value]) => `${column} = ${value}`)
        .join(", ");
    const states = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      const line = (columns: Record<string, string>) =>
        stateOf(tx, (sql) =>
          sql.unsafe(
            `update profiles.creator_public_networks set ${setOf(columns)}
              where social_account_id = $1`,
            [creator.line],
          ),
        );
      const storefront = (columns: Record<string, string>) =>
        stateOf(tx, (sql) =>
          sql.unsafe(
            `update profiles.creator_public_profiles set ${setOf(columns)} where account_id = $1`,
            [creator.id],
          ),
        );
      const trustWith = (overrides: Record<string, string>) =>
        line({ ...VALID_TRUST, ...overrides });
      const compositeWith = (overrides: Record<string, string>) =>
        storefront({ ...VALID_COMPOSITE, ...overrides });
      return {
        // before any score: a date alone is refused
        dateWithoutScore: await line({ scores_as_of: "'2026-12-31'" }),
        validTrust: await line(VALID_TRUST),
        validPerformance: await line(VALID_PERFORMANCE),
        unknownCode: await trustWith({ trust_codes: "array['trust.made.up']" }),
        otherFamily: await trustWith({
          trust_codes: "array['perf.visibility.strong_vs_peers']",
        }),
        globalOnLine: await line({
          ...VALID_PERFORMANCE,
          performance_codes: "array['perf.global.weighted']",
        }),
        nullCode: await trustWith({ trust_codes: "array[null]::text[]" }),
        twoDimensions: await trustWith({
          trust_codes:
            "array[array['trust.data.api_full'], array['trust.data.api_partial']]",
        }),
        insufficientTrust: await trustWith({
          trust_status: "'insufficient_data'",
          trust_value: "null",
        }),
        unverifiedWithValue: await trustWith({ trust_status: "'unverified'" }),
        valueOutOfBounds: await trustWith({ trust_value: "101" }),
        computedWithoutValue: await trustWith({ trust_value: "null" }),
        wrongFormula: await trustWith({ trust_formula_version: "'perf-v1.0'" }),
        reversedPeriod: await trustWith({ trust_period_start: "'2027-01-01'" }),
        partialGroup: await trustWith({ trust_confidence: "null" }),
        unknownConfidence: await trustWith({ trust_confidence: "'certain'" }),
        validComposite: await storefront(VALID_COMPOSITE),
        compositePartial: await compositeWith({
          composite_status: "'partial'",
        }),
        compositeLineCode: await compositeWith({
          composite_codes: "array['perf.regularity.consistent']",
        }),
        compositeWithoutDisparity: await compositeWith({
          composite_disparity: "null",
        }),
      };
    });
    expect(states).toEqual({
      dateWithoutScore: CHECK_VIOLATION,
      validTrust: "ok",
      validPerformance: "ok",
      unknownCode: CHECK_VIOLATION,
      otherFamily: CHECK_VIOLATION,
      globalOnLine: CHECK_VIOLATION,
      nullCode: CHECK_VIOLATION,
      twoDimensions: CHECK_VIOLATION,
      insufficientTrust: CHECK_VIOLATION,
      unverifiedWithValue: CHECK_VIOLATION,
      valueOutOfBounds: CHECK_VIOLATION,
      computedWithoutValue: CHECK_VIOLATION,
      wrongFormula: CHECK_VIOLATION,
      reversedPeriod: CHECK_VIOLATION,
      partialGroup: CHECK_VIOLATION,
      unknownConfidence: CHECK_VIOLATION,
      validComposite: "ok",
      compositePartial: CHECK_VIOLATION,
      compositeLineCode: CHECK_VIOLATION,
      compositeWithoutDisparity: CHECK_VIOLATION,
    });
  });

  it("SAG-T3 modele §6: the closed lists of the CHECKs are the contract's SCORE_EXPLANATION_CODES, family by family", async () => {
    const lists = await scenario(async (tx) => {
      const rows = await tx<{ name: string; definition: string }[]>`
        select conname as name, pg_catalog.pg_get_constraintdef(oid) as definition
          from pg_catalog.pg_constraint
         where conname in ('creator_public_networks_trust_codes_closed',
                           'creator_public_networks_performance_codes_closed',
                           'creator_public_profiles_composite_codes_closed')`;
      return Object.fromEntries(
        rows.map((row) => [
          row.name,
          [...row.definition.matchAll(/'((?:trust|perf)\.[a-z_.]+)'/g)]
            .map((match) => match[1])
            .sort(),
        ]),
      );
    });
    const family = (keep: (code: string) => boolean) =>
      SCORE_EXPLANATION_CODES.filter(keep).sort();
    expect(lists).toEqual({
      creator_public_networks_trust_codes_closed: family((code) =>
        code.startsWith("trust."),
      ),
      creator_public_networks_performance_codes_closed: family(
        (code) => code.startsWith("perf.") && !code.startsWith("perf.global."),
      ),
      creator_public_profiles_composite_codes_closed: family((code) =>
        code.startsWith("perf.global."),
      ),
    });
  });
});

// SAG-T4 ------------------------------------------------------------------------------------------

const NOTICE_CATEGORIES = [
  "account",
  "advertiser_profile",
  "creator_profile",
  "consents",
  "terms_acceptances",
  "sessions",
  "transactional_emails",
  "email_changes",
  "email_delivery_incidents",
  "delivery_reports",
  "brevo_events",
  "activity_log",
  "error_reports",
  "data_requests",
  "recipients",
];

/** The request of the creator, approved under dual control (B asks, A confirms), then executed (E-5). */
async function executeRequest(
  tx: Tx,
  account: string,
  type: "access" | "erasure",
): Promise<string> {
  const [request] = await tx<{ id: string }[]>`
    insert into backoffice.data_subject_requests (request_type, requester_account_id)
    values (${type}::backoffice.data_request_type, ${account})
    returning id::text`;
  const id = request?.id ?? "";
  const adminA = dataSet.accounts.admin.a.id;
  const asAdmin = <T>(admin: string, fn: () => Promise<T>) =>
    actAsInternal(
      tx,
      "influx_admin",
      { accountId: admin, role: "admin", aal: "aal2" },
      fn,
    );
  const [dual] = await asAdmin(
    dataSet.accounts.admin.b.id,
    () =>
      tx<{ id: string }[]>`
        select backoffice.request_dual_control('privacy.approve_data_request',
          ${JSON.stringify({ request_id: id, request_type: type })}::text::jsonb,
          'request_instructed')::text as id`,
  );
  const [session] = await tx<{ id: string }[]>`
    insert into identity.sessions (token_hash, account_id, surface, mfa_method, user_agent_summary)
    values (sha256(gen_random_uuid()::text::bytea), ${adminA}, 'backoffice', 'totp', 'firefox.linux')
    returning id::text`;
  const sessionId = session?.id ?? "";
  const dualId = dual?.id ?? "";
  await asAdmin(adminA, async () => {
    await bindRequestSession(tx, sessionId);
    await tx`select backoffice.confirm_dual_control(${sessionId}::uuid, ${dualId}::uuid, null)`;
  });
  await asAdmin(adminA, async () => {
    await bindRequestSession(tx, sessionId);
    await tx`
      select backoffice.approve_data_request_execution(${sessionId}::uuid, ${dualId}::uuid,
        ${id}::uuid, ${type}::backoffice.data_request_type, 'request_instructed')`;
  });
  const notice =
    type === "erasure"
      ? null
      : JSON.stringify({
          language: "en",
          title: "Your data held by INFLUXX",
          categories: Object.fromEntries(
            NOTICE_CATEGORIES.map((key) => [key, `Purpose of ${key}`]),
          ),
        });
  await actAs(
    tx,
    "privacy",
    () =>
      tx`select request_type from privacy.execute_request(${id}::uuid, ${notice}::text::jsonb)`,
  );
  return id;
}

/** The export of `account`: its creator_profile and its whole text. */
async function exported(
  tx: Tx,
  account: string,
): Promise<{ profile: Row; content: string }> {
  const request = await executeRequest(tx, account, "access");
  const [row] = await tx<{ content: string }[]>`
    select content from privacy.data_exports where request_id = ${request}::uuid`;
  const content = String(row?.content);
  const parsed = JSON.parse(content) as { data: { creator_profile: Row } };
  return { profile: parsed.data.creator_profile, content };
}

const SIGNAL = {
  code: "ANOM_SUB_SPIKE",
  key: "ANOM_SUB_SPIKE:2026-12-20",
  windowStart: "2026-12-18",
  windowEnd: "2026-12-20",
  deduction: 16,
  requiresReview: true,
};

/** A creator scored (with an open signal), then a job queued and a cohort value of its line. */
async function scoredWithEverything(tx: Tx): Promise<Creator> {
  const creator = await newCreator(tx);
  await persist(tx, creator.line, {
    snapshots: [trust(TRUST_87), performance(PERFORMANCE_73)],
    composite: COMPOSITE,
    signals: [SIGNAL],
  });
  await tx`select social.enqueue_score_job(${creator.line}::uuid, 'badge_changed')`;
  await tx`
    insert into social.benchmark_cohort_samples
      (social_account_id, account_id, network_code, content_format, audience_tier, metric,
       signature, value)
    values (${creator.line}, ${creator.id}, 'instagram', 'short_video', 'micro', 'views',
            'pets', 1200)`;
  return creator;
}

/** What remains of the scores of `account`, in every table and in layer A. */
async function remains(tx: Tx, account: string): Promise<Row | undefined> {
  const [row] = await tx<Row[]>`
    select (select count(*)::int from social.score_snapshots where account_id = ${account}::uuid)
             as scores,
           (select count(*)::int from social.anomaly_signals where account_id = ${account}::uuid)
             as signals,
           (select count(*)::int from social.score_jobs where account_id = ${account}::uuid)
             as jobs,
           (select count(*)::int from social.benchmark_cohort_samples
             where account_id = ${account}::uuid) as samples,
           (select count(*)::int from profiles.creator_public_networks
             where account_id = ${account}::uuid
               and (trust_value is not null or trust_status is not null
                    or performance_status is not null or scores_as_of is not null))
             as "lineScores",
           (select count(*)::int from profiles.creator_public_profiles
             where account_id = ${account}::uuid
               and (composite_status is not null or composite_value is not null
                    or composite_as_of is not null)) as composite`;
  return row;
}

const EXPORTED_SCORE_KEYS = [
  "advice_codes",
  "as_of",
  "computed_at",
  "confidence",
  "explanation_codes",
  "formula_version",
  "is_current",
  "network_code",
  "period_end",
  "period_start",
  "score_type",
  "status",
  "value",
];

describe("SAG-T4 GDPR (0462; modele §7; D72; 02 §3.1)", () => {
  it("SAG-T4 the export carries every score of the person, current and past, with its formula version, status, confidence, codes and dates; never a signal, a sub-score, a job, a cohort value nor an id", async () => {
    const out = await scenario(async (tx) => {
      const creator = await scoredWithEverything(tx);
      await persist(tx, creator.line, {
        snapshots: [
          trust({ ...TRUST_87, value: 80 }),
          performance(PERFORMANCE_73),
        ],
        signals: [],
      });
      const { profile, content } = await exported(tx, creator.id);
      return { profile, content, line: creator.line };
    });
    const scores = out.profile.scores as Row[];
    expect(scores).toHaveLength(5);
    for (const score of scores) {
      expect(Object.keys(score).sort()).toEqual(EXPORTED_SCORE_KEYS);
    }
    const current = scores.filter((score) => score.is_current === true);
    expect(
      current.map((score) => `${score.score_type}:${score.value}`).sort(),
    ).toEqual(["performance:73", "performance_global:64", "trust:80"]);
    expect(scores.find((score) => score.value === 87)).toEqual({
      network_code: "instagram",
      score_type: "trust",
      formula_version: "trust-v1.0",
      status: "computed",
      value: 87,
      confidence: "high",
      explanation_codes: TRUST_CODES,
      advice_codes: [],
      period_start: PERIOD.periodStart,
      period_end: PERIOD.periodEnd,
      as_of: PERIOD.asOf,
      computed_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
      is_current: false,
    });
    for (const absent of [
      "ANOM_SUB_SPIKE",
      "sub_scores",
      "format_breakdown",
      "disparity",
      '"t1"',
      '"d1"',
    ]) {
      expect(out.content).not.toContain(absent);
    }
    expect(JSON.stringify(scores)).not.toContain(out.line);
  });

  it("SAG-T4 EC-L4A-11-1: the export of a creator without a score holds no scores key; the social keys stay those of 0458", async () => {
    const profile = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      return (await exported(tx, creator.id)).profile;
    });
    expect(profile).toBeDefined();
    expect(Object.keys(profile)).not.toContain("scores");
  });

  it("SAG-T4 the erasure deletes the scores, the signals, the jobs and the cohort values and clears the scores of layer A", async () => {
    const seen = await scenario(async (tx) => {
      const creator = await scoredWithEverything(tx);
      const before = await remains(tx, creator.id);
      await executeRequest(tx, creator.id, "erasure");
      return { before, after: await remains(tx, creator.id) };
    });
    expect(seen.before).toEqual({
      scores: 3,
      signals: 1,
      jobs: 1,
      samples: 1,
      lineScores: 1,
      composite: 1,
    });
    expect(seen.after).toEqual({
      scores: 0,
      signals: 0,
      jobs: 0,
      samples: 0,
      lineScores: 0,
      composite: 0,
    });
  });

  it("SAG-T4 once erased, no score comes back: the queue refuses the line, the weekly refresh skips it, a persistence writes nothing", async () => {
    const seen = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      await scored(tx, creator);
      await executeRequest(tx, creator.id, "erasure");
      const [enqueued] = await tx<{ queued: boolean }[]>`
        select social.enqueue_score_job(${creator.line}::uuid, 'badge_changed') as queued`;
      await actAs(
        tx,
        "worker",
        () => tx`select social.enqueue_all_score_jobs('benchmark_refresh')`,
      );
      const [persisted] = await actAs(
        tx,
        "worker",
        () =>
          tx<{ answer: Row }[]>`
            select social.persist_scores(${creator.line}::uuid, 1::bigint,
              ${tx.json({
                snapshots: [trust(TRUST_87), performance(PERFORMANCE_73)],
                composite: COMPOSITE,
                signals: [SIGNAL],
              } as postgres.JSONValue)}::jsonb) as answer`,
      );
      return {
        queued: enqueued?.queued,
        answer: persisted?.answer,
        after: await remains(tx, creator.id),
      };
    });
    expect(seen.queued).toBe(false);
    expect(seen.answer).toEqual({
      persisted: false,
      settled: false,
      newSignals: 0,
    });
    expect(seen.after).toEqual({
      scores: 0,
      signals: 0,
      jobs: 0,
      samples: 0,
      lineScores: 0,
      composite: 0,
    });
  });

  it("SAG-T4 I-4: influx_privacy_definer reads the exported score columns only, no signal, job, cohort value nor prior, writes none; the erasure door refuses a live account and is executed by it alone", async () => {
    const seen = await scenario(async (tx) => {
      const [rights] = await tx<Row[]>`
        select
          has_any_column_privilege('influx_privacy_definer', 'social.anomaly_signals', 'SELECT')
            or has_table_privilege('influx_privacy_definer', 'social.anomaly_signals', 'SELECT,DELETE')
            as signals,
          has_any_column_privilege('influx_privacy_definer', 'social.score_jobs', 'SELECT')
            or has_table_privilege('influx_privacy_definer', 'social.score_jobs', 'SELECT,DELETE')
            as jobs,
          has_any_column_privilege('influx_privacy_definer', 'social.benchmark_cohort_samples',
                                   'SELECT')
            or has_table_privilege('influx_privacy_definer', 'social.benchmark_cohort_samples',
                                   'SELECT,DELETE') as samples,
          has_any_column_privilege('influx_privacy_definer', 'social.benchmark_priors', 'SELECT')
            as priors,
          has_column_privilege('influx_privacy_definer', 'social.score_snapshots', 'value', 'SELECT')
            as value,
          has_column_privilege('influx_privacy_definer', 'social.score_snapshots', 'sub_scores',
                               'SELECT') as "subScores",
          has_column_privilege('influx_privacy_definer', 'social.score_snapshots',
                               'format_breakdown', 'SELECT') as "formatBreakdown",
          has_table_privilege('influx_privacy_definer', 'social.score_snapshots',
                              'INSERT,UPDATE,DELETE') as writes`;
      const executors = await tx<{ role: string }[]>`
        select r.rolname as role from pg_catalog.pg_roles r
         where r.rolname like 'influx\_%'
           and has_function_privilege(r.oid, 'social.erase_account_scores(uuid)', 'EXECUTE')
           and r.rolname <> 'influx_social_definer'
         order by 1`;
      const creator = await newCreator(tx);
      await scored(tx, creator);
      const refused = await stateOf(tx, async (sql) => {
        await sql.unsafe("set local role influx_privacy_definer");
        await sql`select social.erase_account_scores(${creator.id}::uuid)`;
      });
      await tx.unsafe("reset role");
      return {
        rights,
        executors: executors.map((row) => row.role),
        refused,
        after: await remains(tx, creator.id),
      };
    });
    expect(seen.rights).toEqual({
      signals: false,
      jobs: false,
      samples: false,
      priors: false,
      value: true,
      subScores: false,
      formatBreakdown: false,
      writes: false,
    });
    expect(seen.executors).toEqual(["influx_privacy_definer"]);
    expect(seen.refused).toBe(INSUFFICIENT_PRIVILEGE);
    expect(seen.after).toMatchObject({
      scores: 3,
      lineScores: 1,
      composite: 1,
    });
  });
});
