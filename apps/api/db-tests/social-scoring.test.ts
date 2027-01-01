// SAG — the scores of the social lines in the base (archives/jalons/sag; sag/modele.md; 05 §5; D114, D117,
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
import { FORMULA_VERSION, SCORING_WEIGHTS } from "@influx/domain/scoring";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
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
import {
  createSocialScoreWorker,
  type ScoreStore,
} from "../src/domains/social/score-worker.ts";
import { YOUTUBE_SCOPE_ANALYTICS_READONLY } from "../src/domains/social/providers/youtube/endpoints.ts";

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
async function newCreator(
  tx: Tx,
  network = "instagram",
  followers = 47312,
): Promise<Creator> {
  const id = await newAccount(tx, "creator");
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${id}, profiles.new_creator_alias(), 'FR')`;
  const line = await newLine(tx, id, network, true, followers);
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
  followers = 47312,
): Promise<string> {
  const [line] = await tx<{ id: string }[]>`
    insert into profiles.creator_social_accounts
      (account_id, network_code, is_primary, handle, followers_count, posts_last_30_days,
       avg_comments_per_post, figures_measured_at)
    values (${account}, ${network}, ${primary}, ${`sag_t3_${randomUUID().slice(0, 8)}`}, ${followers}, 12,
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

  it("SAG-T3 EC-SAG-02-1, EC-SAG-04-3, EC-SAG-03-5, EC-SAG-04-4: a network is served when its line holds both scores and is listed, the composite beside at least one network only, cleared by a null composite; the earlier date served", async () => {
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
          // a changed entry (SAGT-1: an identical score keeps its row)
          performance({ ...PERFORMANCE_73, asOf: "2027-01-01" }),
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

  it("SAG-T4 EC-SAG-07-1: the scores are exported under creator_profile.scores, beside creator_profile.social and not inside it; the keys of social stay those of 0458", async () => {
    const profile = await scenario(async (tx) => {
      const creator = await scoredWithEverything(tx);
      return (await exported(tx, creator.id)).profile;
    });
    expect(Array.isArray(profile.scores)).toBe(true);
    expect(profile.scores as Row[]).not.toHaveLength(0);
    // the keys of social (SAD-T6-15: connections, consents, snapshots) carry no score of SAG
    const social = (profile.social ?? {}) as Record<string, unknown>;
    expect(Object.keys(social).sort()).toEqual(
      Object.keys(social)
        .filter((key) => !/score|signal|cohort|benchmark|anomal/.test(key))
        .sort(),
    );
    expect(Object.keys(social)).not.toContain("scores");
    expect(JSON.stringify(social)).not.toContain("formula_version");
  });

  it("SAG-T4 EC-SAG-07-3: the erasure deletes the scores, the signals, the jobs and the cohort values and clears the scores of layer A", async () => {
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

  it("SAG-T4 EC-SAG-07-2: once erased, no score comes back: the queue refuses the line, the weekly refresh skips it, a persistence writes nothing", async () => {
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

// SAG-T2 and SAG-T5: the real worker over the real doors --------------------------------------------
// The computation is the engine's (RG-SC01): `createSocialScoreWorker` runs here on a store bound to the
// rolled-back transaction of the case, which calls the seven doors of 0460 as influx_worker does. The
// accounts are those of the corpus of 05 §4 (packages/domain/fixtures/scoring-corpus.json), their day
// offsets taken from today, so that the figures are the ones the engine's own tests expect.

type Rates = { likes?: number; comments?: number; shares?: number };
type ChannelSpec = {
  tier: string;
  topic: string;
  connection: {
    status: string;
    connectedAtOffset: number;
    analyticsGranted: boolean;
  };
  snapshots: [number, number][];
  contentGroups: {
    format: string;
    rates: Rates;
    items: [number, number][];
  }[];
};
type PriorSetSpec = {
  network: string;
  format: string;
  tier: string;
  version: string;
  engagementSignature: string;
  curves: Record<string, number[]>;
};
type Corpus = {
  priorSets: Record<string, PriorSetSpec>;
  profiles: {
    id: string;
    account?: ChannelSpec;
    sameAccountAs?: string;
    privacyChoices?: Record<string, boolean>;
    expected: {
      trust: { value: number | null; components?: number[] };
      performance: { value: number | null };
    };
  }[];
  "ca-sc02": {
    channel: {
      tier: string;
      topic: string;
      snapshots: [number, number][];
      priorSets: string[];
      longItems: [number, number][];
      shortItems: [number, number][];
      rates: Rates;
      expectedWeights: Record<string, number>;
    };
  };
  "ca-sc03": {
    extraSnapshots: [number, number][];
    signalCode: string;
    open: { value: number; deduction: number; requiresReview: boolean };
    benign: { value: number; deduction: number; requiresReview: boolean };
  };
};

const corpus = JSON.parse(
  readFileSync(
    new URL(
      "../../../packages/domain/fixtures/scoring-corpus.json",
      import.meta.url,
    ),
    "utf8",
  ),
) as Corpus;

/** The day of the computation: the worker's `now`, and the origin of every offset of the corpus. */
const NOW = Date.now();
const TODAY = new Date(NOW).toISOString().slice(0, 10);
const DAY_MS = 86_400_000;
const at = (offset: number): string =>
  new Date(Date.parse(TODAY) + offset * DAY_MS).toISOString();

function profileSpec(id: string): ChannelSpec {
  const profile = corpus.profiles.find((entry) => entry.id === id);
  const spec =
    profile?.account ??
    corpus.profiles.find((entry) => entry.id === profile?.sameAccountAs)
      ?.account;
  if (spec === undefined) throw new Error(`no account for ${id}`);
  return spec;
}

function expectedOf(id: string) {
  const profile = corpus.profiles.find((entry) => entry.id === id);
  if (profile === undefined) throw new Error(`no profile ${id}`);
  return profile.expected;
}

const noop = (): void => undefined;
const SILENT = { info: noop, warn: noop, error: noop };

/** The doors of 0460 as `influx_worker` calls them, on the transaction of the case. */
function storeOver(tx: Tx): ScoreStore {
  const asWorker = <T>(fn: () => Promise<T>): Promise<T> =>
    actAs(tx, "worker", fn);
  return {
    claim: (params) =>
      asWorker(
        () =>
          tx<
            {
              socialAccountId: string;
              accountId: string;
              networkCode: string;
              generation: string;
              reasons: string[];
              attempts: number;
            }[]
          >`
          select social_account_id::text as "socialAccountId", account_id::text as "accountId",
                 network_code as "networkCode", generation::text as generation, reasons,
                 attempts::integer as attempts
            from social.claim_score_jobs(${params.worker}::text, ${params.limit}::integer,
                                         ${params.staleAfterSeconds}::integer)`,
      ),
    readInputs: (line, days) =>
      asWorker(async () => {
        const [row] = await tx<{ doc: unknown }[]>`
          select social.read_scoring_inputs(${line}::uuid, ${days}::integer, ${days}::integer)
                 as doc`;
        return row?.doc ?? null;
      }),
    readBenchmarks: (network, minSample) =>
      asWorker(async () => {
        const [row] = await tx<{ doc: unknown }[]>`
          select social.read_benchmarks(${network}::text, ${minSample}::integer) as doc`;
        return row?.doc ?? null;
      }),
    persist: (line, generation, payload) =>
      asWorker(async () => {
        const [row] = await tx<{ out: Row }[]>`
          select social.persist_scores(${line}::uuid, ${generation}::bigint,
                                       ${tx.json(payload as unknown as postgres.JSONValue)}::jsonb)
                 as out`;
        return {
          persisted: row?.out["persisted"] === true,
          settled: row?.out["settled"] === true,
          newSignals: Number(row?.out["newSignals"] ?? 0),
        };
      }),
    fail: (line, errorCode, retryAfterSeconds) =>
      asWorker(async () => {
        const [row] = await tx<{ done: boolean }[]>`
          select social.fail_score_job(${line}::uuid, ${errorCode}::text,
                                       ${retryAfterSeconds}::integer) as done`;
        return row?.done === true;
      }),
    replaceSamples: (line, samples) =>
      asWorker(async () => {
        const [row] = await tx<{ stored: number }[]>`
          select social.replace_cohort_samples(${line}::uuid,
                   ${tx.json(samples as unknown as postgres.JSONValue)}::jsonb)::integer
                 as stored`;
        return row?.stored ?? 0;
      }),
    enqueueAll: (reason) =>
      asWorker(async () => {
        const [row] = await tx<{ enqueued: number }[]>`
          select social.enqueue_all_score_jobs(${reason}::text)::integer as enqueued`;
        return row?.enqueued ?? 0;
      }),
  };
}

/** The worker of the case: every other due job of the base waits, so that a turn reaches the lines of the case. */
async function workerOf(tx: Tx, ...lines: string[]) {
  await tx`update social.score_jobs set available_at = now() + interval '1 day'
            where social_account_id <> all(${lines}::uuid[])`;
  return createSocialScoreWorker({
    store: storeOver(tx),
    worker: "sag-t2",
    logger: SILENT,
    now: () => NOW,
    sleep: () => Promise.resolve(),
  });
}

/** One turn, drained: the claims until a turn claims nothing. */
async function drain(
  worker: { turn(): Promise<number> },
  limit = 5,
): Promise<number> {
  let total = 0;
  for (let round = 0; round < limit; round += 1) {
    const claimed = await worker.turn();
    if (claimed === 0) break;
    total += claimed;
  }
  return total;
}

/** A creator whose main line is a YouTube channel of `followers`, connected as `spec` says, with its contents. */
async function channelOf(
  tx: Tx,
  spec: ChannelSpec,
  followers: number,
  extraSnapshots: [number, number][] = [],
): Promise<Creator & { connection: string }> {
  const creator = await newCreator(tx, "youtube", followers);
  const scopes = spec.connection.analyticsGranted
    ? [YOUTUBE_SCOPE_ANALYTICS_READONLY]
    : [];
  const [connected] = await tx<{ id: string }[]>`
    insert into social.connections
      (account_id, social_account_id, network_code, external_account_id, external_account_type,
       status, granted_scopes, connected_at)
    values (${creator.id}, ${creator.line}, 'youtube', ${`UC_sag_t2_${randomUUID()}`}, 'standard',
            ${spec.connection.status}, ${scopes}::text[], ${at(spec.connection.connectedAtOffset)})
    returning id::text`;
  const connection = connected?.id ?? "";
  for (const [offset, count] of [...spec.snapshots, ...extraSnapshots]) {
    await tx`
      insert into social.account_snapshots
        (connection_id, account_id, social_account_id, network_code, provenance, collected_at,
         is_instantaneous, followers_count, followers_availability)
      values (${connection}, ${creator.id}, ${creator.line}, 'youtube', 'official_api_data',
              ${at(offset)}, true, ${count}, 'available')`;
  }
  for (const group of spec.contentGroups) {
    for (const [offset, views] of group.items) {
      const count = (rate: number | undefined): number | null =>
        rate === undefined ? null : Math.round(views * rate);
      const [item] = await tx<{ id: string }[]>`
        insert into social.content_items
          (connection_id, account_id, network_code, external_content_id, content_format,
           published_at)
        values (${connection}, ${creator.id}, 'youtube',
                ${`${group.format}:${offset}:${randomUUID().slice(0, 8)}`}, ${group.format},
                ${at(offset)})
        returning id::text`;
      await tx`
        insert into social.content_metric_snapshots
          (content_item_id, collected_at, views, likes, comments, shares)
        values (${item?.id ?? ""}::uuid, ${at(offset + 1)}, ${views}, ${count(group.rates.likes)},
                ${count(group.rates.comments)}, ${count(group.rates.shares)})`;
    }
  }
  return { ...creator, connection };
}

type Stored = {
  score_type: string;
  formula_version: string;
  status: string;
  value: number | null;
  confidence: string;
  is_current: boolean;
  explanation_codes: string[];
  advice_codes: string[];
  format_breakdown: Row[];
  disparity: boolean | null;
};

/** What the base holds for `account`, oldest first. */
async function storedOf(tx: Tx, account: string): Promise<Stored[]> {
  return tx<Stored[]>`
    select score_type, formula_version, status, value::integer as value, confidence, is_current,
           explanation_codes, advice_codes, format_breakdown, disparity
      from social.score_snapshots where account_id = ${account}::uuid order by id`;
}

const currentOf = (rows: Stored[], type: string): Stored | undefined =>
  rows.find((row) => row.score_type === type && row.is_current);

describe("SAG-T2 persistence by the worker E-8 (0460; 05 §5 CA-SC01 to CA-SC03, RG-SC02, RG-SC03)", () => {
  it("SAG-T2 CA-SC01: two videos in 180 days leave a computed Trust of 90 or more and a Performance insufficient_data with no value", async () => {
    const seen = await scenario(async (tx) => {
      const creator = await channelOf(tx, profileSpec("P5"), 30_000);
      const worker = await workerOf(tx, creator.line);
      const claimed = await drain(worker);
      return { claimed, rows: await storedOf(tx, creator.id) };
    });
    expect(seen.claimed).toBeGreaterThanOrEqual(1);
    const served = currentOf(seen.rows, "trust");
    expect(served?.status).toBe("computed");
    expect(served?.value).toBeGreaterThanOrEqual(90);
    expect(served?.value).toBe(expectedOf("P5").trust.value);
    expect(currentOf(seen.rows, "performance")).toMatchObject({
      status: "insufficient_data",
      value: null,
      confidence: "none",
    });
    // never a 0 in place of a missing figure (D120)
    expect(seen.rows.filter((row) => row.value === 0)).toEqual([]);
  });
});

/** The four metrics of a cell of the corpus, as the priors of 0460 (modele §5), active for their cell. */
async function seedCorpusPriors(tx: Tx, name: string): Promise<void> {
  const set = corpus.priorSets[name];
  if (set === undefined) throw new Error(`no prior set ${name}`);
  const signatures: Record<string, string> = {
    views: "exposure",
    activation: "exposure",
    engagement: set.engagementSignature,
    comment_ratio: "comments",
  };
  for (const [metric, signature] of Object.entries(signatures)) {
    const anchors = set.curves[metric] ?? [];
    await tx`
      insert into social.benchmark_priors
        (network_code, content_format, audience_tier, metric, signature, prior_version,
         p10, p25, p50, p75, p90, p95, source, is_active)
      values (${set.network}, ${set.format}, ${set.tier}, ${metric}, ${signature}, 'yt-v1-05s4',
              ${anchors[0] ?? 0}, ${anchors[1] ?? 0}, ${anchors[2] ?? 0}, ${anchors[3] ?? 0},
              ${anchors[4] ?? 0}, ${anchors[5] ?? 0}, 'SAG-T2 corpus of 05 4', true)`;
  }
}

const CA_SC02 = corpus["ca-sc02"].channel;
const CA_SC02_SPEC: ChannelSpec = {
  tier: CA_SC02.tier,
  topic: CA_SC02.topic,
  connection: {
    status: "connected",
    connectedAtOffset: -120,
    analyticsGranted: true,
  },
  snapshots: CA_SC02.snapshots,
  contentGroups: [
    { format: "long_video", rates: CA_SC02.rates, items: CA_SC02.longItems },
    { format: "short_video", rates: CA_SC02.rates, items: CA_SC02.shortItems },
  ],
};

type FormatLine = {
  format: string;
  value: number | null;
  status: string;
  weight?: number;
  contentCount?: number;
};

const formatsOf = (row: Stored | undefined): FormatLine[] =>
  (row?.format_breakdown ?? []) as FormatLine[];

describe("SAG-T2 CA-SC02 the formats never mix (0460; 05 §5)", () => {
  it("SAG-T2 CA-SC02: a long video meets long_video peers alone, a Short none without a short_video cohort; the sub-scores are stored apart", async () => {
    const rows = await scenario(async (tx) => {
      const creator = await channelOf(tx, CA_SC02_SPEC, 18_500);
      const worker = await workerOf(tx, creator.line);
      await drain(worker);
      return storedOf(tx, creator.id);
    });
    const breakdown = formatsOf(currentOf(rows, "performance"));
    expect(breakdown.map((line) => line.format).sort()).toEqual([
      "long_video",
      "short_video",
    ]);
    const long = breakdown.find((line) => line.format === "long_video");
    const short = breakdown.find((line) => line.format === "short_video");
    expect(long?.status).toBe("computed");
    expect(typeof long?.value).toBe("number");
    // the seeded priors hold no micro short_video cell: the Shorts never borrow the long curves (D120)
    expect(short).toMatchObject({ status: "insufficient_data", value: null });
    expect(currentOf(rows, "performance")?.value).toBe(long?.value);
  });

  it("SAG-T2 CA-SC02: with a micro short_video cohort both formats are computed, stored apart and averaged by the bounded share of publications", async () => {
    const rows = await scenario(async (tx) => {
      await seedCorpusPriors(tx, "micro-short");
      const creator = await channelOf(tx, CA_SC02_SPEC, 18_500);
      const worker = await workerOf(tx, creator.line);
      await drain(worker);
      return storedOf(tx, creator.id);
    });
    const performance = currentOf(rows, "performance");
    const breakdown = formatsOf(performance);
    const long = breakdown.find((line) => line.format === "long_video");
    const short = breakdown.find((line) => line.format === "short_video");
    expect(long).toMatchObject({ status: "computed" });
    expect(short).toMatchObject({ status: "computed" });
    expect(long?.weight).toBeCloseTo(
      CA_SC02.expectedWeights["long_video"] ?? Number.NaN,
      9,
    );
    expect(short?.weight).toBeCloseTo(
      CA_SC02.expectedWeights["short_video"] ?? Number.NaN,
      9,
    );
    const average =
      (long?.weight ?? 0) * (long?.value ?? 0) +
      (short?.weight ?? 0) * (short?.value ?? 0);
    // each sub-score is kept on its own (rounded); the average is of the raw ones, so within a point
    expect(Math.abs((performance?.value ?? Number.NaN) - average)).toBeLessThan(
      1.5,
    );
  });
});

const CA_SC03 = corpus["ca-sc03"];
const REVIEWER = (): string => dataSet.accounts.agent.a.id;

/** The audit lines of `type` about `subject`, oldest first. */
async function auditOf(tx: Tx, type: string, subject: string): Promise<Row[]> {
  const rows = await tx<{ payload: Row }[]>`
    select payload from audit.audit_events
     where event_type = ${type} and subject_id = ${subject}::uuid order by seq`;
  return rows.map((row) => row.payload);
}

/** The score job of a line, if it is still queued. */
async function jobOf(
  tx: Tx,
  line: string,
): Promise<{ reasons: string[]; generation: number } | undefined> {
  const [row] = await tx<{ reasons: string[]; generation: number }[]>`
    select reasons, generation::integer as generation from social.score_jobs
     where social_account_id = ${line}::uuid`;
  return row;
}

/** P1 of 05 4 plus the jump of the audience of CA-SC03: a Trust of 96 with an open ANOM_SUB_SPIKE. */
async function spikedChannel(tx: Tx) {
  return channelOf(tx, profileSpec("P1"), 18_500, CA_SC03.extraSnapshots);
}

/** The classification of an agent, written as the owner does until the door of SAI exists. */
async function classify(
  tx: Tx,
  line: string,
  status: "reviewed_benign" | "reviewed_actioned",
): Promise<void> {
  const changed = await tx`
    update social.anomaly_signals
       set status = ${status}, reviewed_by_account_id = ${REVIEWER()}::uuid, reviewed_at = now()
     where social_account_id = ${line}::uuid and status = 'open'
    returning 1`;
  expect(changed).toHaveLength(1);
}

describe("SAG-T2 CA-SC03 the review of an anomaly (0460; 05 §5; SAFS-2, RG-SC03)", () => {
  it("SAG-T2 CA-SC03: an open ANOM_SUB_SPIKE costs the creator's provisional Trust 4 points; reviewed_benign enqueues a recomputation that gives them back, the history kept and journalised", async () => {
    const seen = await scenario(async (tx) => {
      const creator = await spikedChannel(tx);
      const worker = await workerOf(tx, creator.line);
      await drain(worker);
      const first = await storedOf(tx, creator.id);
      const [signal] = await tx<Row[]>`
        select signal_code as code, status, deduction::integer as deduction, requires_review as review
          from social.anomaly_signals where social_account_id = ${creator.line}::uuid`;
      await classify(tx, creator.line, "reviewed_benign");
      // no recomputation in the transaction of the classification: a job is queued, the scores stay
      const queued = await jobOf(tx, creator.line);
      const unchanged = await storedOf(tx, creator.id);
      await drain(worker);
      return {
        first,
        signal,
        queued,
        unchanged,
        after: await storedOf(tx, creator.id),
        recomputed: await auditOf(tx, "social.scores_recomputed", creator.line),
      };
    });
    expect(seen.signal).toEqual({
      code: CA_SC03.signalCode,
      status: "open",
      deduction: CA_SC03.open.deduction,
      review: CA_SC03.open.requiresReview,
    });
    expect(currentOf(seen.first, "trust_provisional")?.value).toBe(
      CA_SC03.open.value,
    );
    expect(seen.queued?.reasons).toContain("signal_reviewed");
    expect(seen.unchanged).toEqual(seen.first);
    expect(currentOf(seen.after, "trust_provisional")?.value).toBe(
      CA_SC03.benign.value,
    );
    // the earlier rows are kept, retired: the history is never rewritten (RG-SC02)
    const provisional = seen.after.filter(
      (row) => row.score_type === "trust_provisional",
    );
    expect(provisional.map((row) => [row.value, row.is_current])).toEqual([
      [CA_SC03.open.value, false],
      [CA_SC03.benign.value, true],
    ]);
    // one recomputation journalised per computation, a code list and no value (D60)
    expect(seen.recomputed).toHaveLength(2);
    for (const line of seen.recomputed) {
      expect(Object.keys(line).sort()).toEqual([
        "generation",
        "networkCode",
        "scoreTypes",
      ]);
    }
  });

  it("SAG-T2 CA-SC03 SAFS-2: an open signal leaves the note served to the brands untouched, reviewed_actioned alone takes its points off the note served", async () => {
    const seen = await scenario(async (tx) => {
      const creator = await spikedChannel(tx);
      const worker = await workerOf(tx, creator.line);
      await drain(worker);
      const whileOpen = await openedScores(tx, creator);
      const provisionalOpen = currentOf(
        await storedOf(tx, creator.id),
        "trust_provisional",
      )?.value;
      await classify(tx, creator.line, "reviewed_actioned");
      await drain(worker);
      const rows = await storedOf(tx, creator.id);
      return {
        whileOpen,
        provisionalOpen,
        afterActioned: await openedScores(tx, creator),
        provisional: currentOf(rows, "trust_provisional")?.value,
        served: currentOf(rows, "trust")?.value,
      };
    });
    const trustOf = (scores: unknown): unknown =>
      (scores as { networks: { trust: { value: number } }[] }).networks[0]
        ?.trust.value;
    // the creator sees the provisional figure from the start; the brands see it only once actioned
    expect(seen.provisionalOpen).toBe(CA_SC03.open.value);
    expect(trustOf(seen.whileOpen)).toBe(CA_SC03.benign.value);
    expect(trustOf(seen.afterActioned)).toBe(CA_SC03.open.value);
    expect(seen.provisional).toBe(CA_SC03.open.value);
    expect(seen.served).toBe(CA_SC03.open.value);
  });
});

describe("SAG-T2 the history and the profiles of 05 4 (0460; RG-SC02, D120, D114)", () => {
  it("SAG-T2 RG-SC02, SAGT-1: every row carries its formula version, one row per line and type is current, an identical recomputation keeps the rows (0464), a changed one retires and never rewrites", async () => {
    const seen = await scenario(async (tx) => {
      const creator = await channelOf(tx, profileSpec("P1"), 18_500);
      const idsOf = async (): Promise<string[]> =>
        (
          await tx<{ id: string }[]>`
            select id::text as id from social.score_snapshots
             where account_id = ${creator.id}::uuid order by id`
        ).map((row) => row.id);
      const worker = await workerOf(tx, creator.line);
      await drain(worker);
      const first = await storedOf(tx, creator.id);
      const firstIds = await idsOf();
      await tx`select social.enqueue_score_job(${creator.line}::uuid, 'badge_changed')`;
      await drain(worker);
      const same = await storedOf(tx, creator.id);
      const sameIds = await idsOf();
      // the next day: every score of the line carries another as_of, a changed entry
      const nextDay = createSocialScoreWorker({
        store: storeOver(tx),
        worker: "sag-t2-next-day",
        logger: SILENT,
        now: () => NOW + DAY_MS,
        sleep: () => Promise.resolve(),
      });
      await tx`select social.enqueue_score_job(${creator.line}::uuid, 'recompute')`;
      await drain(nextDay);
      const rows = await storedOf(tx, creator.id);
      const [copy] = await tx<Row[]>`
        select id from social.score_snapshots
         where account_id = ${creator.id}::uuid and score_type = 'trust' and is_current`;
      const duplicate = await stateOf(
        tx,
        (sql) => sql`
          insert into social.score_snapshots
            (account_id, social_account_id, network_code, score_type, formula_version, status, value,
             confidence, period_start, period_end, as_of, is_current)
          select account_id, social_account_id, network_code, score_type, formula_version, status,
                 value, confidence, period_start, period_end, as_of, true
            from social.score_snapshots where id = ${String(copy?.["id"])}::bigint`,
      );
      const rewrite = await stateOf(
        tx,
        (sql) => sql`
          update social.score_snapshots set value = 1 where id = ${String(copy?.["id"])}::bigint`,
      );
      return { first, firstIds, same, sameIds, rows, duplicate, rewrite };
    });
    // a single network has no composite (05 3.5): three rows a computation; an identical
    // recomputation keeps the same three rows (SAGT-1), a changed one adds three, six in all
    expect(seen.first).toHaveLength(3);
    expect(seen.same).toEqual(seen.first);
    expect(seen.sameIds).toEqual(seen.firstIds);
    expect(seen.rows).toHaveLength(6);
    for (const row of seen.rows) {
      const expected = row.score_type.startsWith("trust")
        ? FORMULA_VERSION.trust
        : FORMULA_VERSION.performance;
      expect(row.formula_version).toBe(expected);
    }
    for (const type of ["trust", "trust_provisional", "performance"]) {
      const ofType = seen.rows.filter((row) => row.score_type === type);
      expect(ofType.map((row) => row.is_current)).toEqual([false, true]);
    }
    // the unique indexes refuse a second current row; the immutable history refuses a rewrite
    expect(seen.duplicate).toBe("23505");
    expect(seen.rewrite).toBe("55000");
  });

  it("SAG-T2 SAGT-1: an identical composite adds no performance_global row and keeps the current one; a changed composite retires it, a null one retires it with no successor", async () => {
    const seen = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      const composites = async (): Promise<Row[]> =>
        tx<Row[]>`
          select id::text as id, value::integer as value, is_current from social.score_snapshots
           where account_id = ${creator.id}::uuid and social_account_id is null
             and score_type = 'performance_global' order by id`;
      await scored(tx, creator);
      const first = await composites();
      const lines = (await storedOf(tx, creator.id)).length;
      await scored(tx, creator);
      const same = await composites();
      const sameLines = (await storedOf(tx, creator.id)).length;
      const recomputed = await auditOf(
        tx,
        "social.scores_recomputed",
        creator.line,
      );
      await persist(tx, creator.line, {
        snapshots: [],
        composite: { ...COMPOSITE, value: 65 },
        signals: [],
      });
      const changed = await composites();
      await persist(tx, creator.line, {
        snapshots: [],
        composite: null,
        signals: [],
      });
      return {
        first,
        lines,
        same,
        sameLines,
        recomputed,
        changed,
        retired: await composites(),
      };
    });
    expect(seen.first).toEqual([
      { id: expect.any(String), value: 64, is_current: true },
    ]);
    // the identical run: the same row, current, and no line score row added either
    expect(seen.same).toEqual(seen.first);
    expect(seen.sameLines).toBe(seen.lines);
    // still one recomputation journalised per run, the composite listed among its types
    expect(seen.recomputed).toHaveLength(2);
    expect(seen.recomputed[1]?.["scoreTypes"]).toContain("performance_global");
    expect(seen.changed.map((row) => [row.value, row.is_current])).toEqual([
      [64, false],
      [65, true],
    ]);
    expect(seen.retired.map((row) => row.is_current)).toEqual([false, false]);
  });

  it("SAG-T2 the accounts of 05 4: the seeded priors give profile 1 its 100 and 87, a single network has no composite (05 3.5), none is a zero", async () => {
    const seen = await scenario(async (tx) => {
      const creator = await channelOf(tx, profileSpec("P1"), 18_500);
      const worker = await workerOf(tx, creator.line);
      await drain(worker);
      return {
        rows: await storedOf(tx, creator.id),
        scores: await openedScores(tx, creator),
      };
    });
    const expected = expectedOf("P1");
    expect(currentOf(seen.rows, "trust")).toMatchObject({
      value: expected.trust.value,
      status: "computed",
    });
    expect(currentOf(seen.rows, "performance")?.value).toBe(
      expected.performance.value,
    );
    expect(currentOf(seen.rows, "performance_global")).toBeUndefined();
    expect(seen.rows.filter((row) => row.value === 0)).toEqual([]);
    const served = layerAScoreSchema.parse(seen.scores);
    expect(served.networks.map((entry) => entry.network)).toEqual(["youtube"]);
    expect(served.networks[0]?.performance.value).toBe(
      expected.performance.value,
    );
    expect(served.composite).toBeNull();
  });

  it("SAG-T2 profiles 1 and 4 of 05 4: a creator who shares the four audience dimensions and one who shares none hold the same scores in base and serve the same", async () => {
    const seen = await scenario(async (tx) => {
      const sharing = await channelOf(tx, profileSpec("P1"), 18_500);
      const refusing = await channelOf(tx, profileSpec("P4"), 18_500);
      const share = (creator: Creator, value: boolean) =>
        actAsMember(
          tx,
          "influx_creator",
          { accountId: creator.id, role: "creator", aal: "aal1" },
          () =>
            tx<Row[]>`select dimension, is_shared_with_brands
                        from social.set_own_audience_sharing_consents(
                 ${creator.line}::uuid, ${value}, ${value}, ${value}, ${value},
                 'sae-2026-12', ${randomUUID()}::uuid)`,
        );
      const shared = await share(sharing, true);
      const refused = await share(refusing, false);
      const worker = await workerOf(tx, sharing.line, refusing.line);
      await drain(worker);
      return {
        shared: shared.map((row) => row["is_shared_with_brands"]),
        refused: refused.map((row) => row["is_shared_with_brands"]),
        sharing: await storedOf(tx, sharing.id),
        refusing: await storedOf(tx, refusing.id),
        sharingServed: await openedScores(tx, sharing),
        refusingServed: await openedScores(tx, refusing),
      };
    });
    // the consents differ (the proof is not empty) and the scores do not (05 4, profile 4)
    expect(seen.shared).toContain(true);
    expect(seen.refused.filter((value) => value === true)).toEqual([]);
    expect(seen.refusing).toEqual(seen.sharing);
    expect(currentOf(seen.refusing, "trust")?.value).toBe(
      expectedOf("P4").trust.value,
    );
    expect(currentOf(seen.refusing, "performance")?.value).toBe(
      expectedOf("P4").performance.value,
    );
    expect(seen.refusingServed).toEqual(seen.sharingServed);
  });

  it("SAG-T2 D120: a line nobody connected is unverified, its value null, never a zero, and the opened profile serves it null", async () => {
    const seen = await scenario(async (tx) => {
      const creator = await newCreator(tx);
      const worker = await workerOf(tx, creator.line);
      await drain(worker);
      return {
        rows: await storedOf(tx, creator.id),
        scores: await openedScores(tx, creator),
      };
    });
    const trustRow = currentOf(seen.rows, "trust");
    expect(trustRow?.value).toBeNull();
    expect(trustRow?.status).toBe("unverified");
    expect(currentOf(seen.rows, "performance")?.value).toBeNull();
    expect(seen.rows.filter((row) => row.value === 0)).toEqual([]);
    const served = layerAScoreSchema.parse(seen.scores);
    expect(served.networks[0]?.trust.value).toBeNull();
    expect(served.networks[0]?.performance.value).toBeNull();
  });
});

/** A sync job of the connection, finished as `status` (the trigger of RG-SC03 watches the transition). */
async function finishedSync(
  tx: Tx,
  creator: Creator & { connection: string },
  kind: string,
  status: string,
): Promise<void> {
  const [job] = await tx<{ id: string }[]>`
    insert into social.sync_jobs
      (connection_id, account_id, network_code, job_kind, priority, status, idempotency_key)
    values (${creator.connection}, ${creator.id}, 'youtube', ${kind}, 0, 'pending',
            ${`sag-t2:${randomUUID()}`})
    returning id::text`;
  await tx`update social.sync_jobs
              set status = ${status}, finished_at = now() where id = ${job?.id ?? ""}::bigint`;
}

/** A settled channel: scored, its queue drained. */
async function settledChannel(tx: Tx) {
  const creator = await channelOf(tx, profileSpec("P1"), 18_500);
  const worker = await workerOf(tx, creator.line);
  await drain(worker);
  expect(await jobOf(tx, creator.line)).toBeUndefined();
  return { creator, worker };
}

describe("SAG-T2 the triggers of RG-SC03 enqueue an idempotent recomputation (0460)", () => {
  it("SAG-T2 RG-SC03: a synchronisation finished (initial, periodic, on demand; succeeded or partial) enqueues the line once, a cancelled one does not", async () => {
    const seen = await scenario(async (tx) => {
      const { creator } = await settledChannel(tx);
      await finishedSync(tx, creator, "periodic_sync", "cancelled");
      const cancelled = await jobOf(tx, creator.line);
      await finishedSync(tx, creator, "initial_sync", "succeeded");
      const first = await jobOf(tx, creator.line);
      await finishedSync(tx, creator, "periodic_sync", "partial");
      await finishedSync(tx, creator, "on_demand_sync", "succeeded");
      return { cancelled, first, last: await jobOf(tx, creator.line) };
    });
    expect(seen.cancelled).toBeUndefined();
    expect(seen.first).toEqual({ reasons: ["sync_completed"], generation: 1 });
    // one row, the reason once, the generation bumped at each event (idempotent upsert)
    expect(seen.last).toEqual({ reasons: ["sync_completed"], generation: 3 });
  });

  it("SAG-T2 RG-SC03: the decision on a badge enqueues the line, and its figures are read again by the next computation", async () => {
    const seen = await scenario(async (tx) => {
      const { creator, worker } = await settledChannel(tx);
      const badges = await tx`
        update verification.badges set state = state
         where social_account_id = ${creator.line}::uuid returning 1`;
      const queued = await jobOf(tx, creator.line);
      await drain(worker);
      return {
        badges: badges.length,
        queued,
        rows: await storedOf(tx, creator.id),
        recomputed: await auditOf(tx, "social.scores_recomputed", creator.line),
      };
    });
    expect(seen.badges).toBe(1);
    expect(seen.queued?.reasons).toEqual(["badge_changed"]);
    // the computation ran again (journalised); the figures unchanged, its rows are kept (SAGT-1)
    expect(seen.recomputed).toHaveLength(2);
    expect(seen.rows.filter((row) => row.is_current)).toHaveLength(3);
    expect(seen.rows.filter((row) => !row.is_current)).toHaveLength(0);
  });

  it("SAG-T2 RG-SC03, D123, EC-SAG-03-4: a disconnection enqueues the line and erases its cohort values at once, before any computation", async () => {
    const seen = await scenario(async (tx) => {
      const { creator, worker } = await settledChannel(tx);
      await tx`
        insert into social.benchmark_cohort_samples
          (social_account_id, account_id, network_code, content_format, audience_tier, metric,
           signature, value)
        values (${creator.line}, ${creator.id}, 'youtube', 'long_video', 'micro', 'views',
                'exposure', 14200)`;
      await tx`update social.connections set status = 'disconnected', disconnected_at = now()
                where id = ${creator.connection}::uuid`;
      const [samples] = await tx<{ n: number }[]>`
        select count(*)::int as n from social.benchmark_cohort_samples
         where social_account_id = ${creator.line}::uuid`;
      const queued = await jobOf(tx, creator.line);
      await drain(worker);
      return {
        samples: samples?.n,
        queued,
        rows: await storedOf(tx, creator.id),
      };
    });
    expect(seen.samples).toBe(0);
    expect(seen.queued?.reasons).toContain("connection_changed");
    // a recomputation followed: the history holds the two computations, the disconnected one current
    expect(seen.rows.filter((row) => row.score_type === "trust")).toHaveLength(
      2,
    );
  });

  it("SAG-T2 RG-SC03: only a classification (reviewed_benign, reviewed_actioned) enqueues the line, a signal left open or refreshed does not", async () => {
    const seen = await scenario(async (tx) => {
      const creator = await spikedChannel(tx);
      const worker = await workerOf(tx, creator.line);
      await drain(worker);
      await tx`update social.anomaly_signals set last_detected_at = now()
                where social_account_id = ${creator.line}::uuid`;
      const open = await jobOf(tx, creator.line);
      await classify(tx, creator.line, "reviewed_actioned");
      const actioned = await jobOf(tx, creator.line);
      await drain(worker);
      // a classed signal keeps its status across the recomputation (the door never reopens it)
      const [kept] = await tx<{ status: string }[]>`
        select status from social.anomaly_signals where social_account_id = ${creator.line}::uuid`;
      return { open, actioned, kept: kept?.status };
    });
    expect(seen.open).toBeUndefined();
    expect(seen.actioned).toEqual({
      reasons: ["signal_reviewed"],
      generation: 1,
    });
    expect(seen.kept).toBe("reviewed_actioned");
  });

  it("SAG-T2 RG-SC03: no route computes: the events leave the scores as they were until the worker turns, and several events cost one computation", async () => {
    const seen = await scenario(async (tx) => {
      const { creator, worker } = await settledChannel(tx);
      const before = await storedOf(tx, creator.id);
      await tx`update verification.badges set state = state
                where social_account_id = ${creator.line}::uuid`;
      await finishedSync(tx, creator, "periodic_sync", "succeeded");
      await tx`update social.connections set status = 'partial_scopes'
                where id = ${creator.connection}::uuid`;
      const queued = await jobOf(tx, creator.line);
      const during = await storedOf(tx, creator.id);
      const claimed = await drain(worker);
      const after = await storedOf(tx, creator.id);
      return {
        before,
        queued,
        during,
        claimed,
        after,
        recomputed: await auditOf(tx, "social.scores_recomputed", creator.line),
        idle: await drain(worker),
      };
    });
    expect(seen.queued?.reasons).toEqual([
      "badge_changed",
      "sync_completed",
      "connection_changed",
    ]);
    expect(seen.queued?.generation).toBe(3);
    expect(seen.during).toEqual(seen.before);
    // one job, one computation journalised (the settlement, then this one), one current row per
    // type; a type left identical keeps its row (SAGT-1); nothing left to claim
    expect(seen.claimed).toBe(1);
    expect(seen.recomputed).toHaveLength(2);
    expect(seen.after.filter((row) => row.is_current)).toHaveLength(
      seen.before.length,
    );
    expect(seen.after.length).toBeGreaterThan(seen.before.length);
    expect(seen.idle).toBe(0);
  });
});

describe("SAG-T2 the cohorts of the weekly refresh take Trust 50 and more only (05 3.3; SAFS-9, D123)", () => {
  it("SAG-T2 05 3.3: a line of Trust 50 or more feeds its cohort without any identifier, a line below feeds none, and N_min of the domain keeps a small group out", async () => {
    const seen = await scenario(async (tx) => {
      const feeding = await channelOf(tx, profileSpec("P1"), 18_500);
      const weak = await channelOf(
        tx,
        {
          ...profileSpec("P1"),
          connection: {
            status: "revoked",
            connectedAtOffset: -1,
            analyticsGranted: false,
          },
          snapshots: [],
          contentGroups: [],
        },
        18_500,
      );
      const worker = await workerOf(tx, feeding.line, weak.line);
      await drain(worker);
      const trusts = {
        feeding: currentOf(await storedOf(tx, feeding.id), "trust_provisional")
          ?.value,
        weak: currentOf(await storedOf(tx, weak.id), "trust_provisional")
          ?.value,
      };
      for (const line of [feeding.line, weak.line]) {
        await tx`select social.enqueue_score_job(${line}::uuid, 'benchmark_refresh')`;
      }
      await drain(worker);
      const samples = async (line: string) =>
        tx<{ content_format: string; audience_tier: string; metric: string }[]>`
          select content_format, audience_tier, metric from social.benchmark_cohort_samples
           where social_account_id = ${line}::uuid`;
      const read = (minSample: number) =>
        actAs(
          tx,
          "worker",
          () =>
            tx<{ doc: { samples: Row[] } }[]>`
              select social.read_benchmarks('youtube', ${minSample}::integer) as doc`,
        );
      const [small] = await read(1);
      const [strict] = await read(SCORING_WEIGHTS.cohorts.minSampleSize);
      return {
        trusts,
        feeds: await samples(feeding.line),
        weakFeeds: await samples(weak.line),
        small: JSON.stringify(small?.doc),
        smallGroups: small?.doc.samples.length,
        strictGroups: strict?.doc.samples.length,
        lines: [feeding.line, weak.line],
      };
    });
    expect(seen.trusts.feeding).toBeGreaterThanOrEqual(
      SCORING_WEIGHTS.cohorts.minTrustScore,
    );
    expect(seen.trusts.weak ?? 0).toBeLessThan(
      SCORING_WEIGHTS.cohorts.minTrustScore,
    );
    expect(seen.feeds.length).toBeGreaterThan(0);
    expect(new Set(seen.feeds.map((row) => row.audience_tier))).toEqual(
      new Set(["micro"]),
    );
    expect(seen.weakFeeds).toEqual([]);
    // a group is served without any identifier; a group below N_min is not served at all
    expect(seen.smallGroups).toBeGreaterThan(0);
    for (const line of seen.lines) expect(seen.small).not.toContain(line);
    expect(seen.strictGroups).toBe(0);
  });
});

/** The signature of the SAGS-1 cases: the group holds the values of the case alone. */
const SAGS1_SIGNATURE = "sags_suspension";

/** A live connection of `creator`'s YouTube line (the cohorts need one, D123). */
async function connectLine(tx: Tx, creator: Creator): Promise<string> {
  const [connected] = await tx<{ id: string }[]>`
    insert into social.connections
      (account_id, social_account_id, network_code, external_account_id, external_account_type,
       status, granted_scopes, connected_at)
    values (${creator.id}, ${creator.line}, 'youtube', ${`UC_sags1_${randomUUID()}`}, 'standard',
            'connected', ${[]}::text[], now() - interval '30 days')
    returning id::text`;
  return connected?.id ?? "";
}

/** One cohort value of the case's signature for `creator`'s line, written as the owner does. */
async function seedSample(
  tx: Tx,
  creator: Creator,
  value: number,
): Promise<void> {
  await tx`
    insert into social.benchmark_cohort_samples
      (social_account_id, account_id, network_code, content_format, audience_tier, topic_code,
       metric, signature, value)
    values (${creator.line}, ${creator.id}, 'youtube', 'long_video', 'micro', 'pets', 'views',
            ${SAGS1_SIGNATURE}, ${value})`;
}

async function samplesOfLine(tx: Tx, line: string): Promise<number> {
  const [row] = await tx<{ n: number }[]>`
    select count(*)::int as n from social.benchmark_cohort_samples
     where social_account_id = ${line}::uuid`;
  return row?.n ?? 0;
}

describe("SAG-T2 SAGS-1 a suspended account, storefront or connection weighs on no cohort (0463; 05 3.3; D123)", () => {
  it("SAG-T2 SAGS-1: a suspended account, then a suspended storefront, takes a group of N_min below the threshold of read_benchmarks, and replace_cohort_samples keeps nothing of it", async () => {
    const minSample = SCORING_WEIGHTS.cohorts.minSampleSize;
    const seen = await scenario(async (tx) => {
      const creators: Creator[] = [];
      for (let index = 0; index < minSample; index += 1) {
        const creator = await newCreator(tx, "youtube", 18_500);
        await seedSample(tx, creator, 1_000 + index * 10);
        creators.push(creator);
      }
      const [account, storefront] = creators as [Creator, Creator];
      await connectLine(tx, account);
      await connectLine(tx, storefront);
      const groups = async (): Promise<string[]> => {
        const [row] = await actAs(
          tx,
          "worker",
          () =>
            tx<{ doc: { samples: { topic: string; signature: string }[] } }[]>`
              select social.read_benchmarks('youtube', ${minSample}::integer) as doc`,
        );
        return (row?.doc.samples ?? [])
          .filter((group) => group.signature === SAGS1_SIGNATURE)
          .map((group) => group.topic)
          .sort();
      };
      const replace = async (line: string): Promise<number> => {
        const [row] = await actAs(
          tx,
          "worker",
          () =>
            tx<{ stored: number }[]>`
              select social.replace_cohort_samples(${line}::uuid,
                       ${tx.json([{ format: "long_video", metric: "views", signature: SAGS1_SIGNATURE, value: 1_500 }])}::jsonb)::integer
                     as stored`,
        );
        return row?.stored ?? 0;
      };

      const whole = await groups();
      await tx`update identity.accounts set status = 'suspended', suspended_at = now()
                where id = ${account.id}::uuid`;
      const accountSuspended = await groups();
      const accountStored = await replace(account.line);
      const accountKept = await samplesOfLine(tx, account.line);
      await tx`update identity.accounts set status = 'active', suspended_at = null
                where id = ${account.id}::uuid`;
      const reactivatedStored = await replace(account.line);
      const reactivated = await groups();
      await tx`update profiles.creator_public_profiles set status = 'suspended'
                where account_id = ${storefront.id}::uuid`;
      const storefrontSuspended = await groups();
      const storefrontStored = await replace(storefront.line);
      return {
        whole,
        accountSuspended,
        accountStored,
        accountKept,
        reactivatedStored,
        reactivated,
        storefrontSuspended,
        storefrontStored,
        storefrontKept: await samplesOfLine(tx, storefront.line),
      };
    });
    // N_min values: the group per topic and the transversal one are served
    expect(seen.whole).toEqual(["all", "pets"]);
    // one suspended account: N_min - 1 values, no group served; its line stores nothing, no exception
    expect(seen.accountSuspended).toEqual([]);
    expect(seen.accountStored).toBe(0);
    expect(seen.accountKept).toBe(0);
    // active again, it feeds again (the gate is the suspension, not the line)
    expect(seen.reactivatedStored).toBe(1);
    expect(seen.reactivated).toEqual(["all", "pets"]);
    // a suspended storefront, on an active account, is out in the same way
    expect(seen.storefrontSuspended).toEqual([]);
    expect(seen.storefrontStored).toBe(0);
    expect(seen.storefrontKept).toBe(0);
  });

  it("SAG-T2 SAGS-1, D123, EC-SAG-03-4: a connection suspended by an administrator erases the cohort values of its line at once and enqueues it; an unavailable provider keeps them", async () => {
    const seen = await scenario(async (tx) => {
      const suspended = await newCreator(tx, "youtube", 18_500);
      const unavailable = await newCreator(tx, "youtube", 18_500);
      const suspendedConnection = await connectLine(tx, suspended);
      const unavailableConnection = await connectLine(tx, unavailable);
      await seedSample(tx, suspended, 1_200);
      await seedSample(tx, unavailable, 1_300);
      await tx`update social.connections set status = 'suspended_by_admin'
                where id = ${suspendedConnection}::uuid`;
      await tx`update social.connections set status = 'external_unavailable'
                where id = ${unavailableConnection}::uuid`;
      return {
        suspendedKept: await samplesOfLine(tx, suspended.line),
        unavailableKept: await samplesOfLine(tx, unavailable.line),
        queued: await jobOf(tx, suspended.line),
      };
    });
    expect(seen.suspendedKept).toBe(0);
    expect(seen.unavailableKept).toBe(1);
    expect(seen.queued?.reasons).toContain("connection_changed");
  });
});

const AL69_EVENT = "social.integrity_review_requested";

/** The recomputation the weekly refresh queues, played by the worker again. */
async function recompute(
  tx: Tx,
  worker: ReturnType<typeof createSocialScoreWorker>,
  line: string,
): Promise<void> {
  await tx`select social.enqueue_score_job(${line}::uuid, 'benchmark_refresh')`;
  await drain(worker);
}

describe("SAG-T5 the alert AL69 asks for a review and sanctions nothing (0460; 05 §5; SAFS-2, D34, D60)", () => {
  it("SAG-T5 AL69: a signal that requires a review raises one journalised event at its first insertion, with the network, the code and the alert only", async () => {
    const seen = await scenario(async (tx) => {
      const calm = await channelOf(tx, profileSpec("P1"), 18_500);
      const spiked = await spikedChannel(tx);
      const worker = await workerOf(tx, calm.line, spiked.line);
      await drain(worker);
      return {
        calm: await auditOf(tx, AL69_EVENT, calm.line),
        spiked: await auditOf(tx, AL69_EVENT, spiked.line),
      };
    });
    expect(seen.calm).toEqual([]);
    expect(seen.spiked).toEqual([
      {
        networkCode: "youtube",
        signalCode: CA_SC03.signalCode,
        alertCode: "AL69",
      },
    ]);
  });

  it("SAG-T5 AL69: the event is raised once; a recomputation, a refresh of the same signal and its review raise none again", async () => {
    const seen = await scenario(async (tx) => {
      const creator = await spikedChannel(tx);
      const worker = await workerOf(tx, creator.line);
      await drain(worker);
      const first = await auditOf(tx, AL69_EVENT, creator.line);
      await recompute(tx, worker, creator.line);
      const refreshed = await auditOf(tx, AL69_EVENT, creator.line);
      await classify(tx, creator.line, "reviewed_benign");
      await drain(worker);
      await recompute(tx, worker, creator.line);
      return {
        first,
        refreshed,
        reviewed: await auditOf(tx, AL69_EVENT, creator.line),
        recomputations: (
          await auditOf(tx, "social.scores_recomputed", creator.line)
        ).length,
      };
    });
    expect(seen.first).toHaveLength(1);
    expect(seen.refreshed).toEqual(seen.first);
    expect(seen.reviewed).toEqual(seen.first);
    expect(seen.recomputations).toBeGreaterThanOrEqual(4);
  });

  it("SAG-T5 AL69, SAFS-2: the alert sanctions nothing; the storefront, the listing, the connection and the badge stay as they were and the profile still opens", async () => {
    const seen = await scenario(async (tx) => {
      const creator = await spikedChannel(tx);
      const state = async (): Promise<unknown> => ({
        storefront: await tx`
          select status, is_searchable from profiles.creator_public_profiles
           where account_id = ${creator.id}::uuid`,
        connection: await tx`
          select status from social.connections where id = ${creator.connection}::uuid`,
        badges: await tx`
          select state from verification.badges where social_account_id = ${creator.line}::uuid`,
        line: await tx`
          select is_primary from profiles.creator_social_accounts where id = ${creator.line}::uuid`,
      });
      const before = await state();
      const worker = await workerOf(tx, creator.line);
      await drain(worker);
      return {
        before,
        after: await state(),
        alerts: await auditOf(tx, AL69_EVENT, creator.line),
        scores: await openedScores(tx, creator),
      };
    });
    expect(seen.alerts).toHaveLength(1);
    expect(seen.after).toEqual(seen.before);
    expect((seen.before as { storefront: Row[] }).storefront).toEqual([
      { status: "published", is_searchable: true },
    ]);
    // the profile opens and still carries its note: the alert is a request for a review, nothing more
    expect(
      (seen.scores as { networks: unknown[] }).networks.length,
    ).toBeGreaterThan(0);
  });

  it("SAG-T5 AL69, D34, D60: the journalised payload keeps a neutral vocabulary and no figure, no value, no identifier of a person", async () => {
    const seen = await scenario(async (tx) => {
      const creator = await spikedChannel(tx);
      const worker = await workerOf(tx, creator.line);
      await drain(worker);
      const events = await tx<Row[]>`
        select event_type, subject_type, payload::text as text
          from audit.audit_events
         where event_type = ${AL69_EVENT} and subject_id = ${creator.line}::uuid`;
      return { events, creator };
    });
    expect(seen.events).toHaveLength(1);
    const [event] = seen.events;
    const text = String(event?.text);
    expect(event?.subject_type).toBe("creator_social_account");
    expect(text).not.toMatch(
      /fraud|fake|suspect|cheat|bot\b|faux|fraude|manipul|frauduleu/i,
    );
    // AL69 is the only digit run: no count, no percentage, no deduction
    expect(text.replace("AL69", "")).not.toMatch(/\d/);
    expect(text).not.toContain(seen.creator.id);
    expect(text).not.toContain(seen.creator.alias);
  });
});
