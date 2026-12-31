import { describe, expect, it } from "vitest";
import corpusFile from "../fixtures/scoring-corpus.json" with { type: "json" };
import {
  computeNetworkPerformance,
  computePerformanceScore,
  computeTrustScore,
  FORMULA_VERSION,
  PERFORMANCE_DIMENSIONS,
  type AudienceTier,
  type CohortPrior,
  type ConfidenceLevel,
  type ConnectionStatus,
  type FormatPerformance,
  type ScoreStatus,
  type ScoredFormat,
  type ScoringAccount,
  type ScoringCheck,
  type ScoringCohorts,
  type ScoringContent,
} from "../src/scoring/index.ts";

// SAF-T8: the corpus of docs/social-apis/05 §4 and archives/jalons/saf/modele.md §8 (the EC-SAF-* of §9
// applied), with CA-SC01, CA-SC02 and CA-SC03 on the engine side. The accounts and the expected
// figures live in fixtures/scoring-corpus.json; this file only builds the engine input from the
// day offsets and compares. A wrong expected figure is reported, never corrected here.

type Rates = {
  readonly likes?: number;
  readonly comments?: number;
  readonly shares?: number;
};
type ContentGroup = {
  readonly format: ScoredFormat;
  readonly rates: Rates;
  readonly items: readonly (readonly [number, number])[];
};
type CheckSpec = {
  readonly offset: number;
  readonly declared: ScoringCheck["declared"];
  readonly official: ScoringCheck["official"];
};
type AccountSpec = {
  readonly tier: AudienceTier;
  readonly topic: string;
  readonly connection: {
    readonly status: ConnectionStatus;
    readonly connectedAtOffset: number;
    readonly analyticsGranted: boolean;
  };
  readonly snapshots: readonly (readonly [number, number])[];
  readonly contentGroups: readonly ContentGroup[];
  readonly checks: readonly CheckSpec[];
};
type Dimensions = Record<"d1" | "d2" | "d3" | "d4", number | null>;
type PriorSet = {
  readonly network: "youtube";
  readonly format: ScoredFormat;
  readonly tier: AudienceTier;
  readonly version: string;
  readonly engagementSignature: string;
  readonly curves: Record<
    "views" | "activation" | "engagement" | "comment_ratio",
    readonly number[]
  >;
};
type Profile = {
  readonly id: string;
  readonly label: string;
  readonly priorSets?: readonly string[];
  readonly account?: AccountSpec;
  readonly sameAccountAs?: string;
  readonly privacyChoices?: Record<string, boolean>;
  readonly expected: {
    readonly trust: {
      readonly value: number | null;
      readonly status?: ScoreStatus;
      readonly confidence?: ConfidenceLevel;
      readonly components?: readonly number[];
    };
    readonly performance: {
      readonly value: number | null;
      readonly rawValue?: number;
      readonly status?: ScoreStatus;
      readonly confidence?: ConfidenceLevel;
      readonly dimensions?: Dimensions;
      readonly rawDimensions?: Dimensions;
      readonly contentCount?: number;
    };
  };
};
type FormatLine = {
  readonly format: ScoredFormat;
  readonly value: number;
  readonly count: number;
};
type Corpus = {
  readonly asOf: string;
  readonly formulaVersion: {
    readonly trust: string;
    readonly performance: string;
  };
  readonly priorSets: Record<string, PriorSet>;
  readonly profiles: readonly Profile[];
  readonly "ca-sc02": {
    readonly networkAverages: readonly {
      readonly name: string;
      readonly formats: readonly FormatLine[];
      readonly expectedValue: number;
      readonly expectedWeights: readonly number[];
    }[];
    readonly channel: {
      readonly tier: AudienceTier;
      readonly topic: string;
      readonly snapshots: readonly (readonly [number, number])[];
      readonly priorSets: readonly string[];
      readonly longItems: readonly (readonly [number, number])[];
      readonly shortItems: readonly (readonly [number, number])[];
      readonly rates: Rates;
      readonly expectedWeights: Record<string, number>;
    };
  };
  readonly "ca-sc03": {
    readonly extraSnapshots: readonly (readonly [number, number])[];
    readonly signalCode: string;
    readonly signalWindowEnd: string;
    readonly benignKey: string;
    readonly open: {
      readonly value: number;
      readonly t6: number;
      readonly deduction: number;
      readonly requiresReview: boolean;
    };
    readonly benign: {
      readonly value: number;
      readonly t6: number;
      readonly deduction: number;
      readonly requiresReview: boolean;
    };
  };
};

const corpus = corpusFile as unknown as Corpus;
const AS_OF = corpus.asOf;
const DAY = 86_400_000;
const at = (offset: number): string =>
  new Date(Date.parse(AS_OF) + offset * DAY).toISOString();

const profileOf = (id: string): Profile => {
  const found = corpus.profiles.find((profile) => profile.id === id);
  if (found === undefined) throw new Error(`no profile ${id} in the corpus`);
  return found;
};

const contentOf = (
  format: ScoredFormat,
  rates: Rates,
  offset: number,
  views: number,
): ScoringContent => {
  const count = (rate: number | undefined): number | null =>
    rate === undefined ? null : Math.round(views * rate);
  return {
    id: `${format}:${offset}`,
    format,
    publishedAt: at(offset),
    isPublic: true,
    excluded: false,
    metrics: {
      collectedAt: at(offset + 1),
      views,
      reach: null,
      likes: count(rates.likes),
      comments: count(rates.comments),
      shares: count(rates.shares),
      saves: null,
    },
  };
};

const buildAccount = (spec: AccountSpec): ScoringAccount => ({
  network: "youtube",
  audienceTier: spec.tier,
  primaryTopicCode: spec.topic,
  connection: {
    status: spec.connection.status,
    connectedAt: at(spec.connection.connectedAtOffset),
    statusSince: at(spec.connection.connectedAtOffset),
    analyticsGranted: spec.connection.analyticsGranted,
  },
  badges: [],
  snapshots: spec.snapshots.map(([offset, followers]) => ({
    collectedAt: at(offset),
    provenance: "official_api_data" as const,
    followers,
  })),
  contents: spec.contentGroups.flatMap((group) =>
    group.items.map(([offset, views]) =>
      contentOf(group.format, group.rates, offset, views),
    ),
  ),
  checks: spec.checks.map((check) => ({
    checkedAt: at(check.offset),
    declared: check.declared,
    official: check.official,
  })),
  identityAlerts: [],
  benignKeys: [],
});

const accountOf = (id: string): ScoringAccount => {
  const profile = profileOf(id);
  const source = profile.sameAccountAs ?? id;
  const spec = profileOf(source).account;
  if (spec === undefined) throw new Error(`no account for ${source}`);
  return buildAccount(spec);
};

const cohortsOf = (names: readonly string[]): ScoringCohorts => ({
  samples: [],
  priors: names.flatMap((name): CohortPrior[] => {
    const set = corpus.priorSets[name];
    if (set === undefined) throw new Error(`no prior set ${name}`);
    const signatures = {
      views: "exposure",
      activation: "exposure",
      engagement: set.engagementSignature,
      comment_ratio: "comments",
    } as const;
    return (
      ["views", "activation", "engagement", "comment_ratio"] as const
    ).map((metric) => ({
      network: set.network,
      format: set.format,
      tier: set.tier,
      metric,
      signature: signatures[metric],
      version: set.version,
      anchors: set.curves[metric],
    }));
  }),
});

const cohortsOfProfile = (id: string): ScoringCohorts => {
  const profile = profileOf(id);
  return cohortsOf(
    profile.priorSets ?? profileOf(profile.sameAccountAs ?? id).priorSets ?? [],
  );
};

const trustOf = (id: string) =>
  computeTrustScore(accountOf(id), AS_OF, cohortsOfProfile(id));
const performanceOf = (id: string) =>
  computePerformanceScore(accountOf(id), AS_OF, cohortsOfProfile(id));

const near = (value: number | null, expected: number, digits = 2): void => {
  expect(value).not.toBeNull();
  expect(Math.abs((value as number) - expected)).toBeLessThan(
    10 ** -digits / 2 + 1e-9,
  );
};

const componentsOf = (result: {
  readonly components: Record<string, number>;
}): number[] => [
  result.components.t1 ?? Number.NaN,
  result.components.t2 ?? Number.NaN,
  result.components.t3 ?? Number.NaN,
  result.components.t4 ?? Number.NaN,
  result.components.t5 ?? Number.NaN,
  result.components.t6 ?? Number.NaN,
];

describe("SAF-T8 the corpus of 05 §4 (archives/jalons/saf/modele.md §8, §9)", () => {
  it("is dated 2027-01-01, holds the five profiles and names the stored formula versions", () => {
    expect(AS_OF).toBe("2027-01-01");
    expect(corpus.profiles.map((profile) => profile.id)).toEqual([
      "P1",
      "P2",
      "P3",
      "P4",
      "P5",
    ]);
    expect(corpus.formulaVersion).toEqual({
      trust: FORMULA_VERSION.trust,
      performance: FORMULA_VERSION.performance,
    });
  });

  for (const id of ["P1", "P2", "P3", "P5"]) {
    const expected = profileOf(id).expected;

    it(`${id}: the Trust Score is ${expected.trust.value}, ${expected.trust.status}, ${expected.trust.confidence}`, () => {
      const result = trustOf(id);
      expect(result).toMatchObject({
        value: expected.trust.value,
        status: expected.trust.status,
        confidence: expected.trust.confidence,
        formulaVersion: corpus.formulaVersion.trust,
        asOf: AS_OF,
      });
      expect(componentsOf(result)).toEqual(expected.trust.components);
      expect(result.components.t1 + result.components.t2).toBeLessThanOrEqual(
        50,
      );
    });

    it(`${id}: the Performance Score is ${expected.performance.value ?? "null"}, ${expected.performance.status}, ${expected.performance.confidence}`, () => {
      const result = performanceOf(id);
      expect(result).toMatchObject({
        value: expected.performance.value,
        status: expected.performance.status,
        confidence: expected.performance.confidence,
        formulaVersion: corpus.formulaVersion.performance,
        asOf: AS_OF,
      });
      const format = result.formats[0];
      expect(format).toBeDefined();
      if (expected.performance.value === null) {
        // an honest "not computable" never carries a dimension, a value or a zero
        expect(format?.dimensions).toEqual({
          d1: null,
          d2: null,
          d3: null,
          d4: null,
        });
        expect(format?.rawValue).toBeNull();
        return;
      }
      expect(format?.contentCount).toBe(expected.performance.contentCount);
      expect(format?.dimensions).toEqual(expected.performance.dimensions);
      near(format?.rawValue ?? null, expected.performance.rawValue as number);
      for (const key of PERFORMANCE_DIMENSIONS) {
        const raw = expected.performance.rawDimensions?.[key] ?? null;
        if (raw === null) {
          expect(format?.dimensions[key]).toBeNull();
          expect(format?.effectiveWeights[key]).toBeNull();
        } else {
          near(format?.dimensions[key] ?? null, raw, 0);
        }
      }
      const weights = PERFORMANCE_DIMENSIONS.map(
        (key) => format?.effectiveWeights[key] ?? 0,
      );
      near(
        weights.reduce((total, weight) => total + weight, 0),
        1,
        9,
      );
    });
  }

  it("P3: without progression the weights become 38.89 / 33.33 / 27.78 and a cold history keeps a neutral T6 of 7 (EC-SAF-4)", () => {
    const format = performanceOf("P3").formats[0];
    near((format?.effectiveWeights.d1 ?? 0) * 100, 38.89);
    near((format?.effectiveWeights.d2 ?? 0) * 100, 33.33);
    near((format?.effectiveWeights.d3 ?? 0) * 100, 27.78);
    expect(format?.effectiveWeights.d4).toBeNull();
    expect(trustOf("P3").integrityCold).toBe(true);
  });

  it("P2: the declared figure 45 % above the observed one costs the whole of T4, the score stays computed", () => {
    expect(trustOf("P2").components.t4).toBe(0);
    expect(trustOf("P2").status).toBe("computed");
  });

  it("P4: a creator refusing every demographic sharing gets the scores of P1, strictly equal (0 point of privacy penalty)", () => {
    const p4 = profileOf("P4");
    expect(Object.keys(p4.privacyChoices ?? {})).not.toHaveLength(0);
    expect(Object.values(p4.privacyChoices ?? {})).toEqual([
      false,
      false,
      false,
      false,
    ]);
    // the engine input has no field a consent could reach (05 l.20)
    expect(Object.keys(accountOf("P4")).join(" ")).not.toMatch(
      /consent|demograph|privacy|share/iu,
    );
    expect(trustOf("P4")).toEqual(trustOf("P1"));
    expect(performanceOf("P4")).toEqual(performanceOf("P1"));
    expect(trustOf("P4").value).toBe(p4.expected.trust.value);
    expect(performanceOf("P4").value).toBe(p4.expected.performance.value);
    // even a consent record riding along on the input moves nothing
    const withConsents = Object.assign({}, accountOf("P4"), {
      demographicConsents: { ageBand: false, gender: false },
    });
    expect(
      computeTrustScore(withConsents, AS_OF, cohortsOfProfile("P4")),
    ).toEqual(trustOf("P1"));
    expect(
      computePerformanceScore(withConsents, AS_OF, cohortsOfProfile("P4")),
    ).toEqual(performanceOf("P1"));
  });

  it("fairness: a very active micro account beats a limp mega account on both scores (P1 over P2)", () => {
    expect(trustOf("P1").value).toBeGreaterThan(trustOf("P2").value as number);
    expect(performanceOf("P1").value).toBeGreaterThan(
      performanceOf("P2").value as number,
    );
    expect(accountOf("P2").snapshots.at(-1)?.followers).toBeGreaterThan(
      accountOf("P1").snapshots.at(-1)?.followers as number,
    );
  });

  it("CA-SC01: 2 videos in 180 days leave a high Trust Score (>= 90) and an insufficient Performance Score with no value", () => {
    const trust = trustOf("P5");
    const performance = performanceOf("P5");
    expect(trust.value).toBeGreaterThanOrEqual(90);
    expect(trust.status).toBe("computed");
    expect(performance).toMatchObject({
      value: null,
      status: "insufficient_data",
      confidence: "none",
    });
    expect(performance.formats[0]).toMatchObject({
      value: null,
      rawValue: null,
      status: "insufficient_data",
    });
  });

  it("CA-SC02: the average of two formats is weighted by the bounded share of publications (79 and 82)", () => {
    for (const average of corpus["ca-sc02"].networkAverages) {
      const entries = average.formats.map((line): FormatPerformance => ({
        format: line.format,
        value: line.value,
        rawValue: line.value,
        status: "computed",
        confidence: "medium",
        dimensions: { d1: null, d2: null, d3: null, d4: null },
        effectiveWeights: { d1: null, d2: null, d3: null, d4: null },
        contentCount: line.count,
        windowDays: 90,
        cohortSource: "prior",
        priorVersion: "v1",
        signature: "likes+comments+shares",
        formulaVersion: FORMULA_VERSION.performance,
        periodStart: "2026-10-03",
        periodEnd: "2026-12-30",
        asOf: AS_OF,
      }));
      const network = computeNetworkPerformance(entries, AS_OF);
      expect(network.value, average.name).toBe(average.expectedValue);
      network.formatBreakdown.forEach((line, index) => {
        near(line.weight, average.expectedWeights[index] ?? Number.NaN, 12);
      });
      // each sub-score stays in the breakdown, untouched by the average
      expect(network.formatBreakdown.map((line) => line.value)).toEqual(
        average.formats.map((line) => line.value),
      );
    }
  });

  it("CA-SC02: a long video is compared only with long_video peers and a Short only with short_video peers", () => {
    const channel = corpus["ca-sc02"].channel;
    const account = buildAccount({
      tier: channel.tier,
      topic: channel.topic,
      connection: {
        status: "connected",
        connectedAtOffset: -120,
        analyticsGranted: true,
      },
      snapshots: channel.snapshots,
      contentGroups: [
        {
          format: "long_video",
          rates: channel.rates,
          items: channel.longItems,
        },
        {
          format: "short_video",
          rates: channel.rates,
          items: channel.shortItems,
        },
      ],
      checks: [],
    });
    const both = computePerformanceScore(
      account,
      AS_OF,
      cohortsOf(channel.priorSets),
    );
    const long = both.formats.find((entry) => entry.format === "long_video");
    const short = both.formats.find((entry) => entry.format === "short_video");
    expect(long).toMatchObject({ status: "computed", contentCount: 8 });
    expect(short).toMatchObject({ status: "computed", contentCount: 15 });
    // the breakdown stores both sub-scores, and the shares are the bounded ones of 8 and 15
    near(
      both.formatBreakdown[0]?.weight ?? null,
      channel.expectedWeights.long_video ?? Number.NaN,
      12,
    );
    near(
      both.formatBreakdown[1]?.weight ?? null,
      channel.expectedWeights.short_video ?? Number.NaN,
      12,
    );
    const expectedValue = Math.round(
      (both.formatBreakdown[0]?.weight ?? 0) * (long?.rawValue ?? 0) +
        (both.formatBreakdown[1]?.weight ?? 0) * (short?.rawValue ?? 0),
    );
    expect(both.value).toBe(expectedValue);
    // without the cohort of Shorts the Shorts have no peer, the long videos are unchanged
    const longOnly = computePerformanceScore(
      account,
      AS_OF,
      cohortsOf(channel.priorSets.filter((name) => name === "micro-long")),
    );
    expect(
      longOnly.formats.find((entry) => entry.format === "long_video"),
    ).toEqual(long);
    expect(
      longOnly.formats.find((entry) => entry.format === "short_video"),
    ).toMatchObject({ status: "insufficient_data", value: null });
    // and the other way round: the Shorts alone never borrow the long-video curves
    const shortOnly = computePerformanceScore(
      account,
      AS_OF,
      cohortsOf(channel.priorSets.filter((name) => name === "micro-short")),
    );
    expect(
      shortOnly.formats.find((entry) => entry.format === "short_video"),
    ).toEqual(short);
    expect(
      shortOnly.formats.find((entry) => entry.format === "long_video"),
    ).toMatchObject({ status: "insufficient_data", value: null });
  });

  it("CA-SC03: an open ANOM_SUB_SPIKE costs 4 points (96), the same signal reviewed_benign costs none (100) at once", () => {
    const rule = corpus["ca-sc03"];
    const base = accountOf("P1");
    const spiked: ScoringAccount = {
      ...base,
      snapshots: [
        ...base.snapshots,
        ...rule.extraSnapshots.map(([offset, followers]) => ({
          collectedAt: at(offset),
          provenance: "official_api_data" as const,
          followers,
        })),
      ],
    };
    const cohorts = cohortsOfProfile("P1");
    const open = computeTrustScore(spiked, AS_OF, cohorts);
    expect(open).toMatchObject({
      value: rule.open.value,
      requiresReview: rule.open.requiresReview,
    });
    expect(open.components.t6).toBe(rule.open.t6);
    expect(open.signals).toHaveLength(1);
    expect(open.signals[0]).toMatchObject({
      code: rule.signalCode,
      windowEnd: rule.signalWindowEnd,
      deduction: rule.open.deduction,
      reviewState: "open",
    });

    const benign = computeTrustScore(
      { ...spiked, benignKeys: [rule.benignKey] },
      AS_OF,
      cohorts,
    );
    expect(benign).toMatchObject({
      value: rule.benign.value,
      requiresReview: rule.benign.requiresReview,
    });
    expect(benign.components.t6).toBe(rule.benign.t6);
    expect(benign.signals[0]).toMatchObject({
      code: rule.signalCode,
      deduction: rule.benign.deduction,
      reviewState: "reviewed_benign",
    });
    // the Performance Score does not move with a classed signal
    expect(
      computePerformanceScore(
        { ...spiked, benignKeys: [rule.benignKey] },
        AS_OF,
        cohorts,
      ),
    ).toEqual(computePerformanceScore(spiked, AS_OF, cohorts));
  });

  it("is deterministic: the same input twice gives the same result and the input is left untouched", () => {
    const account = accountOf("P1");
    const frozen = JSON.stringify(account);
    const cohorts = cohortsOfProfile("P1");
    expect(computeTrustScore(account, AS_OF, cohorts)).toEqual(
      computeTrustScore(account, AS_OF, cohorts),
    );
    expect(computePerformanceScore(account, AS_OF, cohorts)).toEqual(
      computePerformanceScore(account, AS_OF, cohorts),
    );
    expect(JSON.stringify(account)).toBe(frozen);
  });

  it("never turns a missing figure into a zero: without cohorts the Performance Score is insufficient_data, not 0", () => {
    const result = computePerformanceScore(accountOf("P1"), AS_OF, null);
    expect(result).toMatchObject({ value: null, status: "insufficient_data" });
    expect(result.value).not.toBe(0);
  });
});
