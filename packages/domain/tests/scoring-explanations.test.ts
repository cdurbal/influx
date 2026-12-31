import { describe, expect, it } from "vitest";
import * as scoring from "../src/scoring/index.ts";
import {
  adviseCreator,
  computePerformanceScore,
  computeTrustScore,
  explainComposite,
  explainPerformance,
  explainTrust,
  FORMULA_VERSION,
  SCORE_ADVICE_CODES,
  SCORE_EXPLANATION_CODES,
  SCORING_WEIGHTS,
  type AnomalySignal,
  type CompositePerformance,
  type DimensionValues,
  type FormatPerformance,
  type NetworkPerformance,
  type ScoredFormat,
  type ScoreExplanationCode,
  type TrustComponents,
  type TrustResult,
} from "../src/scoring/index.ts";
import { AS_OF, microTech, thinCatalogue } from "./support/scoring-accounts.ts";

const trustOf = (
  components: TrustComponents,
  overrides: Partial<TrustResult> = {},
): TrustResult => ({
  value: null,
  status: "computed",
  confidence: "medium",
  components,
  signals: [],
  requiresReview: false,
  integrityCold: false,
  formulaVersion: FORMULA_VERSION.trust,
  periodStart: "2026-07-05",
  periodEnd: "2027-01-01",
  asOf: AS_OF,
  ...overrides,
});

const t = (
  t1: number,
  t2: number,
  t3: number,
  t4: number,
  t5: number,
  t6: number,
): TrustComponents => ({ t1, t2, t3, t4, t5, t6 });

const formatOf = (
  format: ScoredFormat,
  dimensions: DimensionValues,
  overrides: Partial<FormatPerformance> = {},
): FormatPerformance => ({
  format,
  value: 70,
  rawValue: 70,
  status: "computed",
  confidence: "medium",
  dimensions,
  effectiveWeights: { d1: 0.35, d2: 0.3, d3: 0.25, d4: 0.1 },
  contentCount: 10,
  windowDays: 90,
  cohortSource: "prior",
  priorVersion: "v1",
  signature: "likes+comments",
  formulaVersion: FORMULA_VERSION.performance,
  periodStart: "2026-10-03",
  periodEnd: "2026-12-30",
  asOf: AS_OF,
  ...overrides,
});

const networkOf = (
  formats: readonly { format: FormatPerformance; weight: number | null }[],
): NetworkPerformance => ({
  value: 70,
  status: "computed",
  confidence: "medium",
  formats: formats.map((item) => item.format),
  formatBreakdown: formats.map(({ format, weight }) => ({
    format: format.format,
    value: format.value,
    status: format.status,
    confidence: format.confidence,
    contentCount: format.contentCount,
    weight,
  })),
  formulaVersion: FORMULA_VERSION.performance,
  periodStart: "2026-10-03",
  periodEnd: "2026-12-30",
  asOf: AS_OF,
});

const dims = (
  d1: number | null,
  d2: number | null,
  d3: number | null,
  d4: number | null,
): DimensionValues => ({ d1, d2, d3, d4 });

const CLOSED = new Set<string>(SCORE_EXPLANATION_CODES);
/** A figure, a unit or a sign of one: none may appear in a code. */
const RAW_VALUE =
  /\d|%|‰|€|\$|percent|days?\b|followers|views|subscribers|_k\b/iu;
const FORBIDDEN_WORDS = /fraud|fake|faux|certif/iu;

const expectLayerCodes = (codes: readonly string[]): void => {
  expect(codes.length).toBeGreaterThanOrEqual(2);
  expect(codes.length).toBeLessThanOrEqual(4);
  expect(new Set(codes).size).toBe(codes.length);
  for (const code of codes) {
    expect(CLOSED.has(code)).toBe(true);
    expect(code).not.toMatch(RAW_VALUE);
    expect(code).not.toMatch(/ANOM_|advice\./u);
  }
};

describe("SAF-T7 the closed explanation codes (05 RG-SC04, D117, D34, modele §6)", () => {
  it("closes two separate lists of codes, each one shaped prefix.subject.state, without a figure or a unit", () => {
    expect(new Set(SCORE_EXPLANATION_CODES).size).toBe(
      SCORE_EXPLANATION_CODES.length,
    );
    expect(new Set(SCORE_ADVICE_CODES).size).toBe(SCORE_ADVICE_CODES.length);
    for (const code of SCORE_EXPLANATION_CODES) {
      expect(code).toMatch(/^(trust|perf)\.[a-z_]+\.[a-z_]+$/u);
      expect(code).not.toMatch(RAW_VALUE);
    }
    for (const code of SCORE_ADVICE_CODES) {
      expect(code).toMatch(/^advice\.[a-z_]+$/u);
      expect(code).not.toMatch(RAW_VALUE);
      expect(CLOSED.has(code)).toBe(false);
    }
  });

  it("uses neutral words only: no code and no exported name speaks of fraud, fake or certified (D34)", () => {
    const vocabulary = JSON.stringify([
      ...SCORE_EXPLANATION_CODES,
      ...SCORE_ADVICE_CODES,
      ...Object.keys(scoring),
    ]);
    expect(vocabulary).not.toMatch(FORBIDDEN_WORDS);
  });

  it("explains a fully proven account by ownership, provenance and freshness", () => {
    const explanation = explainTrust(trustOf(t(30, 20, 15, 15, 10, 10)));
    expect(explanation.codes).toEqual([
      "trust.ownership.official",
      "trust.data.api_full",
      "trust.freshness.current",
    ]);
    expect(explanation.advice).toEqual([]);
    const corpus = explainTrust(computeTrustScore(microTech(), AS_OF));
    expect(corpus.codes).toEqual(explanation.codes);
  });

  it("gives an unverified account its two proof codes only, and the advice to connect it", () => {
    const explanation = explainTrust(
      trustOf(t(0, 0, 0, 0, 0, 7), {
        status: "unverified",
        integrityCold: true,
      }),
    );
    expect(explanation.codes).toEqual([
      "trust.ownership.not_verified",
      "trust.data.declared_only",
    ]);
    expect(explanation.advice[0]).toBe("advice.connect_official_api");
    expect(explanation.advice.length).toBeLessThanOrEqual(3);
  });

  it("adds at most two of T3 to T6, the ones withdrawing the most, T3 first on a tie", () => {
    const nano = explainTrust(
      trustOf(t(30, 15, 15, 15, 3, 7), { integrityCold: true }),
    );
    expect(nano.codes).toEqual([
      "trust.ownership.official",
      "trust.data.api_partial",
      "trust.history.building",
      "trust.integrity.history_building",
    ]);
    const tie = explainTrust(trustOf(t(30, 20, 12, 15, 10, 8)));
    expect(tie.codes.slice(2)).toEqual([
      "trust.freshness.current",
      "trust.integrity.variation_under_review",
    ]);
    const declared = explainTrust(trustOf(t(30, 20, 15, 0, 10, 10)));
    expect(declared.codes).toEqual([
      "trust.ownership.official",
      "trust.data.api_full",
      "trust.consistency.gap",
    ]);
    expect(declared.advice).toEqual(["advice.align_declared_figures"]);
  });

  it("keeps the advice of the creator in the closed order, three at most", () => {
    const lapsed = explainTrust(
      trustOf(t(12, 15, 3, 6, 6, 10), { status: "stale" }),
    );
    expect(lapsed.advice).toEqual([
      "advice.reconnect_account",
      "advice.grant_analytics_access",
      "advice.refresh_data",
    ]);
    expect(explainTrust(trustOf(t(18, 12, 15, 15, 10, 10))).advice).toEqual([
      "advice.connect_official_api",
    ]);
    expect(explainTrust(trustOf(t(20, 20, 15, 15, 3, 7))).advice).toEqual([
      "advice.reconnect_account",
    ]);
    const merged = adviseCreator(lapsed, {
      codes: [],
      advice: ["advice.publish_more_in_format"],
    });
    expect(merged).toEqual(lapsed.advice);
    expect(
      adviseCreator(
        { codes: [], advice: ["advice.refresh_data"], integritySignals: [] },
        { codes: [], advice: ["advice.publish_regularly"] },
      ),
    ).toEqual(["advice.refresh_data", "advice.publish_regularly"]);
  });

  it("keeps the detail of T6 for the back office in its own list, never among the codes", () => {
    const signal: AnomalySignal = {
      code: "ANOM_SUB_SPIKE",
      key: "ANOM_SUB_SPIKE:2026-12-18",
      windowStart: "2026-12-12",
      windowEnd: "2026-12-18",
      reviewState: "open",
      deduction: 4,
      requiresReview: true,
    };
    const explanation = explainTrust(
      trustOf(t(30, 20, 15, 15, 10, 6), {
        signals: [signal],
        requiresReview: true,
      }),
    );
    expect(explanation.codes).toEqual([
      "trust.ownership.official",
      "trust.data.api_full",
      "trust.integrity.variation_under_review",
    ]);
    expect(explanation.integritySignals).toEqual([
      {
        code: "ANOM_SUB_SPIKE",
        windowStart: "2026-12-12",
        windowEnd: "2026-12-18",
        deduction: 4,
        reviewState: "open",
        requiresReview: true,
      },
    ]);
    expect(JSON.stringify(explanation.codes)).not.toMatch(/ANOM|\d/u);
    const benign = explainTrust(
      trustOf(t(30, 20, 15, 15, 10, 10), {
        signals: [
          {
            ...signal,
            reviewState: "reviewed_benign",
            deduction: 0,
            requiresReview: false,
          },
        ],
      }),
    );
    expect(benign.codes).not.toContain(
      "trust.integrity.variation_under_review",
    );
  });

  it("explains a network by D1, D2 and D3 of the format that weighs the most, then its progression", () => {
    const long = formatOf("long_video", dims(91, 88, 86, 71));
    const shorts = formatOf("short_video", dims(30, 55, 45, null));
    const explanation = explainPerformance(
      networkOf([
        { format: long, weight: 0.3 },
        { format: shorts, weight: 0.7 },
      ]),
    );
    expect(explanation.codes).toEqual([
      "perf.visibility.below_peers",
      "perf.engagement.in_line_with_peers",
      "perf.regularity.variable",
      "perf.progression.not_yet_available",
    ]);
    expect(explanation.advice).toEqual(["advice.publish_regularly"]);
    expect(
      explainPerformance(networkOf([{ format: long, weight: 1 }])).codes,
    ).toEqual([
      "perf.visibility.strong_vs_peers",
      "perf.engagement.strong_vs_peers",
      "perf.regularity.consistent",
      "perf.progression.growing",
    ]);
  });

  it("names the extended period of 180 days instead of the progression", () => {
    const explanation = explainPerformance(
      networkOf([
        {
          format: formatOf("long_video", dims(70, 40, 39, null), {
            windowDays: SCORING_WEIGHTS.performance.window.extendedDays,
          }),
          weight: 1,
        },
      ]),
    );
    expect(explanation.codes).toEqual([
      "perf.visibility.strong_vs_peers",
      "perf.engagement.in_line_with_peers",
      "perf.regularity.irregular",
      "perf.reference.extended_period",
    ]);
  });

  it("places each rank on the side of its threshold (peers 70 / 40, progression 60 / 40)", () => {
    const codesOf = (d1: number, d4: number): readonly ScoreExplanationCode[] =>
      explainPerformance(
        networkOf([
          { format: formatOf("image", dims(d1, d1, d1, d4)), weight: 1 },
        ]),
      ).codes;
    expect(codesOf(69, 60)).toEqual([
      "perf.visibility.in_line_with_peers",
      "perf.engagement.in_line_with_peers",
      "perf.regularity.variable",
      "perf.progression.growing",
    ]);
    expect(codesOf(40, 59)[0]).toBe("perf.visibility.in_line_with_peers");
    expect(codesOf(40, 59)[3]).toBe("perf.progression.stable");
    expect(codesOf(39, 39)).toEqual([
      "perf.visibility.below_peers",
      "perf.engagement.below_peers",
      "perf.regularity.irregular",
      "perf.progression.declining",
    ]);
  });

  it("gives a network that cannot be scored the two data codes and the advice to publish more", () => {
    const network = computePerformanceScore(thinCatalogue(), AS_OF, null);
    expect(network.status).toBe("insufficient_data");
    const explanation = explainPerformance(network);
    expect(explanation.codes).toEqual([
      "perf.data.insufficient_history",
      "perf.data.more_publications_needed",
    ]);
    expect(explanation.advice).toEqual(["advice.publish_more_in_format"]);
    expect(explainPerformance(networkOf([])).codes).toEqual(explanation.codes);
  });

  it("explains the composite by its weighting and the spread between networks", () => {
    const composite = (disparity: boolean): CompositePerformance => ({
      value: 72,
      status: "computed",
      confidence: "medium",
      disparity,
      contributions: [],
      networks: [],
      formulaVersion: FORMULA_VERSION.performance,
      periodStart: "2026-10-03",
      periodEnd: "2026-12-30",
      asOf: AS_OF,
    });
    expect(explainComposite(composite(true))).toEqual([
      "perf.global.weighted",
      "perf.global.contrasted",
    ]);
    expect(explainComposite(composite(false))).toEqual([
      "perf.global.weighted",
      "perf.global.consistent",
    ]);
  });

  it("always gives 2 to 4 closed codes, in the same order on every call, over every step of T1 and T2", () => {
    const rule = SCORING_WEIGHTS.trust;
    const t1Steps = [
      rule.t1.connected,
      rule.t1.reauthRecent,
      rule.t1.manualBadge,
      rule.t1.lapsedWithOfficialHistory,
      rule.t1.none,
    ];
    const t2Steps = [
      rule.t2.officialFull,
      rule.t2.officialPartial,
      rule.t2.agentObserved,
      rule.t2.declaredOnly,
    ];
    for (const t1 of t1Steps) {
      for (const t2 of t2Steps) {
        for (const [t3, t4, t5, t6] of [
          [15, 15, 10, 10],
          [7, 11, 6, 7],
          [0, 0, 0, 0],
          [3, 6, 3, 5],
        ] as const) {
          const trust = trustOf(t(t1, t2, t3, t4, t5, t6), {
            status: t1 === rule.t1.none ? "unverified" : "computed",
          });
          const first = explainTrust(trust);
          expectLayerCodes(first.codes);
          expect(explainTrust(trust)).toEqual(first);
          expect(first.advice.length).toBeLessThanOrEqual(3);
        }
      }
    }
    for (const d of [0, 39, 40, 69, 70, 100]) {
      expectLayerCodes(
        explainPerformance(
          networkOf([
            { format: formatOf("carousel", dims(d, d, d, d)), weight: 1 },
          ]),
        ).codes,
      );
    }
  });
});
