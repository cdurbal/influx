import { describe, expect, it } from "vitest";
import {
  cohortValuesOf,
  computeCompositePerformance,
  computeFormatPerformance,
  computeNetworkPerformance,
  computePerformanceScore,
  formatShares,
  FORMULA_VERSION,
  PERFORMANCE_DIMENSIONS,
  SCORING_WEIGHTS,
  type CohortPrior,
  type CohortSample,
  type FormatPerformance,
  type ScoredFormat,
  type ScoringAccount,
  type ScoringCohorts,
  type ScoringContent,
} from "../src/scoring/index.ts";
import {
  AS_OF,
  baseAccount,
  content,
  isScoreValue,
  microTech,
  nanoShorts,
  snapshot,
  UNREADABLE_CASES,
  withCount,
} from "./support/scoring-accounts.ts";

const near = (value: number | null, expected: number, digits = 1): void => {
  expect(value).not.toBeNull();
  expect(Math.abs((value as number) - expected)).toBeLessThan(
    10 ** -digits / 2,
  );
};

const FULL = "likes+comments+shares";
const LIKES_COMMENTS = "likes+comments";
const CURVES = {
  views: [5000, 7000, 9000, 11800, 14200, 16000],
  // Ratios of the audience reached by the median content, written as per-hundred counts.
  activation: [15, 25, 40, 55, 70, 80].map((count) => count / 100),
  engagement: [0.02, 0.03, 0.035, 0.042, 0.057, 0.07],
  comment_ratio: [0.0008, 0.0015, 0.0025, 0.0037, 0.0052, 0.007],
} as const;

/** The prior curves of the corpus profile P1 (modele §8), for a format and an engagement signature. */
const priorsFor = (
  format: ScoredFormat,
  signature: string = FULL,
  version = "v1",
): CohortPrior[] =>
  (
    [
      ["views", "exposure"],
      ["activation", "exposure"],
      ["engagement", signature],
      ["comment_ratio", "comments"],
    ] as const
  ).map(([metric, sig]) => ({
    network: "youtube",
    format,
    tier: "micro",
    metric,
    signature: sig,
    version,
    anchors: CURVES[metric],
  }));

const cohortsFor = (
  formats: readonly ScoredFormat[],
  signature: string = FULL,
): ScoringCohorts => ({
  samples: [],
  priors: formats.flatMap((format) => priorsFor(format, signature)),
});

/** Samples of 30 values spread over the curve of a metric: the exact cohort of an account. */
const samplesFor = (format: ScoredFormat, signature: string): CohortSample[] =>
  (["views", "activation", "engagement", "comment_ratio"] as const).map(
    (metric) => {
      const [low, , , , , high] = CURVES[metric];
      return {
        network: "youtube",
        format,
        tier: "micro",
        topic: "tech",
        metric,
        signature:
          metric === "engagement"
            ? signature
            : metric === "comment_ratio"
              ? "comments"
              : "exposure",
        values: Array.from(
          { length: 30 },
          (_, index) => low + ((high - low) * index) / 29,
        ),
      };
    },
  );

const P1_COHORTS = cohortsFor(["long_video"]);

const perf = (
  account: ScoringAccount,
  format: ScoredFormat = "long_video",
  cohorts: ScoringCohorts | null = P1_COHORTS,
  asOf = AS_OF,
): FormatPerformance =>
  computeFormatPerformance(format, account.contents, account, cohorts, asOf);

const RATES = { likes: 0.04, comments: 0.005, shares: 0 };
/** Contents of a format at the given offsets, all with the same figures. */
const flat = (
  offsets: readonly number[],
  views = 14000,
  format: ScoredFormat = "long_video",
  rates: Parameters<typeof content>[3] = RATES,
): ScoringContent[] =>
  offsets.map((offset) =>
    content(`c${format}${offset}`, offset, views, rates, { format }),
  );
const withContents = (
  contents: readonly ScoringContent[],
  overrides: Partial<ScoringAccount> = {},
): ScoringAccount =>
  baseAccount({
    snapshots: [snapshot(-2, 18500)],
    contents,
    ...overrides,
  });
const REGULAR = [-10, -20, -30, -40, -50, -60, -70, -80];

describe("SAF-T5 the Performance Score of a format (05 §3, D121)", () => {
  it("P1: D1 91.35, D2 88, D3 86.30, D4 71.02 give 87, medium, perf-v1.0 (corpus)", () => {
    const result = perf(microTech());
    expect(result.dimensions).toEqual({ d1: 91, d2: 88, d3: 86, d4: 71 });
    near(result.rawValue, 87.05, 1);
    expect(result).toMatchObject({
      value: 87,
      status: "computed",
      confidence: "medium",
      contentCount: 9,
      windowDays: 90,
      cohortSource: "prior",
      priorVersion: "v1",
      signature: FULL,
      periodStart: "2026-10-03",
      periodEnd: "2026-12-30",
      asOf: AS_OF,
    });
    expect(result.formulaVersion).toBe(FORMULA_VERSION.performance);
  });

  it("P3: without progression the weights become 38.89 / 33.33 / 27.78 and the score is 78", () => {
    const account = nanoShorts();
    const curves = {
      views: [2000, 4000, 6500, 9500, 14000, 18000],
      activation: [0.2, 0.4, 0.8, 1.3, 2.0, 2.6],
      engagement: [0.015, 0.022, 0.032, 0.042, 0.055, 0.065],
      comment_ratio: [0.0004, 0.0008, 0.0015, 0.0023, 0.0035, 0.0045],
    } as const;
    const cohorts: ScoringCohorts = {
      samples: [],
      priors: priorsFor("short_video", "likes").map((prior) => ({
        ...prior,
        tier: "nano" as const,
        anchors: curves[prior.metric],
      })),
    };
    const result = perf(account, "short_video", cohorts);
    expect(result.dimensions.d4).toBeNull();
    expect(result.effectiveWeights.d4).toBeNull();
    near((result.effectiveWeights.d1 as number) * 100, 38.89, 2);
    near((result.effectiveWeights.d2 as number) * 100, 33.33, 2);
    near((result.effectiveWeights.d3 as number) * 100, 27.78, 2);
    expect(result.status).toBe("computed");
    expect(result.confidence).toBe("medium");
    expect(result.signature).toBe("likes");
  });

  it("always makes the effective weights add up to 1, whichever dimension is missing", () => {
    for (const result of [
      perf(microTech()),
      perf(withContents(flat(REGULAR))),
    ]) {
      const total = PERFORMANCE_DIMENSIONS.reduce(
        (sum, key) => sum + (result.effectiveWeights[key] ?? 0),
        0,
      );
      near(total, 1, 9);
    }
  });

  it("requires M_min = 5 contents: four give insufficient_data without a value, five compute", () => {
    const four = perf(withContents(flat([-10, -20, -30, -40])));
    expect(four).toMatchObject({
      value: null,
      rawValue: null,
      status: "insufficient_data",
      confidence: "none",
      contentCount: 4,
    });
    expect(four.dimensions).toEqual({ d1: null, d2: null, d3: null, d4: null });
    const five = perf(withContents(flat([-10, -20, -30, -40, -50])));
    expect(five.status).toBe("computed");
    expect(five.value).not.toBeNull();
  });

  it("counts only public, kept contents inside [J-90, J-2]", () => {
    const edges = flat([-90, -2, -50, -30, -20]);
    expect(perf(withContents(edges)).contentCount).toBe(5);
    const outside = flat([-91, -1, 0, -50, -40, -30, -20, -10]);
    const counted = perf(withContents(outside));
    expect(counted.contentCount).toBe(5);
    expect(counted.windowDays).toBe(90);
    const hidden = [
      ...flat([-10, -20, -30, -40]),
      content("private", -50, 14000, RATES, { isPublic: false }),
      content("excluded", -60, 14000, RATES, { excluded: true }),
    ];
    expect(perf(withContents(hidden)).contentCount).toBe(4);
  });

  it("never counts a content whose exposure is unknown as a zero", () => {
    const unknown = [
      ...flat([-10, -20, -30, -40]),
      content("blank", -50, null, RATES),
    ];
    const result = perf(withContents(unknown));
    expect(result.contentCount).toBe(4);
    expect(result.status).toBe("insufficient_data");
  });

  it("extends the window to 180 days for three or four long videos in 90 days", () => {
    const three = flat([-10, -40, -80, -120, -150, -170]);
    const result = perf(withContents(three));
    expect(result).toMatchObject({
      windowDays: 180,
      contentCount: 6,
      periodStart: "2026-07-05",
      status: "computed",
      confidence: "low",
    });
    const roomy = flat([-10, -40, -80, -120, -130, -150, -160, -170]);
    expect(perf(withContents(roomy))).toMatchObject({
      windowDays: 180,
      contentCount: 8,
      confidence: "medium",
    });
    const thin = flat([-10, -40, -80, -120]);
    expect(perf(withContents(thin))).toMatchObject({
      windowDays: 180,
      contentCount: 4,
      status: "insufficient_data",
    });
  });

  it("keeps 90 days for five long videos, and for Shorts however few they are", () => {
    const five = flat([-10, -20, -30, -40, -80, -150]);
    expect(perf(withContents(five))).toMatchObject({
      windowDays: 90,
      contentCount: 5,
    });
    const shorts = flat([-10, -40, -80, -120], 14000, "short_video");
    const result = computeFormatPerformance(
      "short_video",
      shorts,
      withContents(shorts),
      cohortsFor(["short_video"]),
      AS_OF,
    );
    expect(result).toMatchObject({ windowDays: 90, contentCount: 3 });
  });

  it("ignores the exposure under 100 for D2: five such contents leave D2 missing", () => {
    const tiny = flat(REGULAR, 60);
    const result = perf(withContents(tiny));
    expect(result.dimensions.d2).toBeNull();
    expect(result).toMatchObject({ status: "insufficient_data", value: null });
    const mixed = [
      ...flat([-10, -20, -30, -40, -50], 14000),
      ...flat([-60], 60),
    ];
    expect(perf(withContents(mixed)).dimensions.d2).not.toBeNull();
  });

  it("exposure bound: five contents at 99 leave D2 missing, at 100 D2 is computed", () => {
    const five = REGULAR.slice(0, 5);
    const { minExposure } = SCORING_WEIGHTS.performance;
    expect(minExposure).toBe(100);
    expect(
      perf(withContents(flat(five, minExposure - 1))).dimensions.d2,
    ).toBeNull();
    expect(
      perf(withContents(flat(five, minExposure))).dimensions.d2,
    ).not.toBeNull();
  });

  it("gives V1 the whole of D1 when the audience is hidden, one notch of confidence lower", () => {
    const views = flat(REGULAR, 14200);
    const visible = perf(withContents(views));
    const hidden = perf(
      withContents(views, { snapshots: [snapshot(-2, null)] }),
    );
    // 14 200 views = p90 of the curve, and 14 200 / 18 500 gives V2 of 93.38.
    expect(hidden.dimensions.d1).toBe(90);
    expect(visible.dimensions.d1).toBe(91);
    expect(visible.confidence).toBe("medium");
    expect(hidden.confidence).toBe("low");
    const noStatement = perf(withContents(views, { snapshots: [] }));
    expect(noStatement.dimensions.d1).toBe(90);
  });

  it("gives E1 the whole of D2 when no comment is available", () => {
    const noComments = flat(REGULAR, 14000, "long_video", {
      likes: 0.04,
      shares: 0,
    });
    const cohorts = cohortsFor(["long_video"], "likes+shares");
    const result = perf(withContents(noComments), "long_video", cohorts);
    // Ew = 0.04: between p50 0.035 and p75 0.042 -> 50 + 25 x 0.005 / 0.007.
    expect(result.signature).toBe("likes+shares");
    expect(result.dimensions.d2).toBe(Math.round(50 + (25 * 0.005) / 0.007));
  });

  it("makes D1 or D2 missing an insufficient_data score, never a zero", () => {
    const account = withContents(flat(REGULAR));
    const noViews = {
      samples: [],
      priors: P1_COHORTS.priors.filter((prior) => prior.metric !== "views"),
    };
    const lacksD1 = perf(account, "long_video", noViews);
    expect(lacksD1.dimensions.d1).toBeNull();
    expect(lacksD1).toMatchObject({
      status: "insufficient_data",
      value: null,
      confidence: "none",
    });
    expect(lacksD1.dimensions.d3).not.toBeNull();
    const noEngagement = {
      samples: [],
      priors: P1_COHORTS.priors.filter(
        (prior) => prior.metric !== "engagement",
      ),
    };
    const lacksD2 = perf(account, "long_video", noEngagement);
    expect(lacksD2.dimensions.d2).toBeNull();
    expect(lacksD2.value).toBeNull();
    expect(perf(account, "long_video", null)).toMatchObject({
      status: "insufficient_data",
      value: null,
    });
  });

  it("compares an engagement only with a benchmark of the same signature (05 l.133)", () => {
    const account = withContents(flat(REGULAR, 14000, "long_video", RATES));
    const wrong = cohortsFor(["long_video"], "likes+comments+shares+saves");
    expect(perf(account, "long_video", wrong).dimensions.d2).toBeNull();
    const own = cohortsFor(["long_video"], FULL);
    expect(perf(account, "long_video", own).dimensions.d2).not.toBeNull();
  });

  it("uses the interactions every content gives, not the richest one", () => {
    const mixed = [
      ...flat([-10, -20, -30, -40], 14000, "long_video", RATES),
      content("poor", -50, 14000, { likes: 0.04, comments: 0.005 }),
    ];
    const poor = perf(
      withContents(mixed),
      "long_video",
      cohortsFor(["long_video"], LIKES_COMMENTS),
    );
    expect(poor.signature).toBe(LIKES_COMMENTS);
    expect(poor.dimensions.d2).not.toBeNull();
  });

  it("scores the stability of the exposure: R1 of 85, 59 and 20 for a spread of 0.25, 0.80 and 2.50", () => {
    const withViews = (views: readonly number[]) =>
      withContents(
        views.map((count, index) =>
          content(`r${index}`, -10 - index * 10, count, RATES),
        ),
      );
    // Median 1 000, every Δt equal (R3 = 100): D3 = 0.45 R1 + 0.30 R2 + 25.
    const steady = perf(withViews([800, 875, 1000, 1125, 1200]));
    expect(steady.dimensions.d3).toBe(93);
    const moderate = perf(withViews([600, 600, 1000, 1400, 1500]));
    expect(moderate.dimensions.d3).toBe(82);
    const erratic = perf(withViews([100, 500, 1000, 3000, 4000]));
    expect(erratic.dimensions.d3).toBe(52);
  });

  it("scores the hit rate against 60 % of the personal median", () => {
    const views = [1000, 1000, 1000, 600, 599];
    const result = perf(
      withContents(
        views.map((count, index) =>
          content(`h${index}`, -10 - index * 10, count, RATES),
        ),
      ),
    );
    // R1: IQR 400 / 1000 -> 77.1; R2 = 4/5 = 80; R3 = 100.
    expect(result.dimensions.d3).toBe(
      Math.round(0.45 * 100 * Math.exp(-0.65 * 0.4) + 0.3 * 80 + 0.25 * 100),
    );
  });

  it("halves the publication regularity after a gap longer than three medians and 30 days", () => {
    const steady = withContents(flat([-2, -12, -22, -32, -42, -52, -62, -72]));
    const holed = withContents(flat([-2, -12, -22, -32, -42, -52, -62, -90]));
    // 7 gaps of 10 days (R3 = 100), then 6 gaps of 10 and one of 28: 28 < 30, no hole.
    expect(perf(steady).dimensions.d3).toBe(100);
    expect(perf(holed).dimensions.d3).toBe(
      Math.round(
        0.45 * 100 +
          0.3 * 100 +
          0.25 * 100 * Math.exp(-0.3 * (0 / Math.max(10, 1))),
      ),
    );
    const gap = withContents(flat([-2, -7, -12, -17, -22, -27, -32, -70]));
    expect(perf(gap).dimensions.d3).toBe(
      Math.round(0.45 * 100 + 0.3 * 100 + 0.25 * 100 * 0.5),
    );
  });

  it("scores a stable creator 55 on progression: g(0) = 55, never a penalty", () => {
    const offsets = [-86, -80, -70, -60, -44, -36, -27, -17, -4];
    const stable = withContents(flat(offsets), {
      snapshots: [snapshot(-90, 18500), snapshot(-2, 18500)],
    });
    expect(perf(stable).dimensions.d4).toBe(55);
  });

  it("combines the three deltas 0.5 / 0.3 / 0.2 and falls back on 0.625 / 0.375 without a baseline of the audience", () => {
    const g = (delta: number): number =>
      100 / (1 + Math.exp(-4 * (Math.min(1, Math.max(-1, delta)) + 0.05)));
    const visibility = g((15000 - 13300) / 13300);
    const engagement = g((0.055 - 0.05) / 0.05);
    const full = perf(microTech());
    expect(full.dimensions.d4).toBe(
      Math.round(
        0.5 * visibility + 0.3 * engagement + 0.2 * g((18500 - 12200) / 12200),
      ),
    );
    const noBaseline = perf(microTech({ snapshots: [snapshot(-2, 18500)] }));
    expect(noBaseline.dimensions.d4).toBe(
      Math.round(0.625 * visibility + 0.375 * engagement),
    );
    const youngBaseline = perf(
      microTech({ snapshots: [snapshot(-60, 14300), snapshot(-2, 18500)] }),
    );
    expect(youngBaseline.dimensions.d4).toBe(
      Math.round(
        0.5 * visibility + 0.3 * engagement + 0.2 * g((18500 - 14300) / 14300),
      ),
    );
  });

  it("leaves D4 missing without 60 days of history or three contents in each half", () => {
    const young = withContents(flat([-55, -50, -40, -30, -20, -10]));
    expect(perf(young).dimensions.d4).toBeNull();
    const lopsided = withContents(flat([-85, -80, -30, -25, -20, -10]));
    expect(perf(lopsided).dimensions.d4).toBeNull();
    const even = withContents(flat([-85, -80, -70, -40, -30, -20]));
    expect(perf(even).dimensions.d4).not.toBeNull();
  });

  it("clamps a spectacular change so that a peak cannot crush the rest", () => {
    const offsets = [-86, -80, -70, -40, -30, -20];
    const viral = [...flat(offsets.slice(0, 3), 1000)];
    const burst = flat(offsets.slice(3), 1_000_000);
    const result = perf(withContents([...viral, ...burst]));
    // Δvis = 999 is clamped to 1, Δeng = 0 and Δsub = 0 stay in the sigmoid's range.
    const top = 100 / (1 + Math.exp(-4 * (1 + 0.05)));
    expect(result.dimensions.d4).toBeLessThanOrEqual(Math.round(top));
  });

  it("rates confidence high only with four dimensions, M >= 10, a fresh statement and sample cohorts", () => {
    const offsets = [-86, -78, -70, -62, -54, -46, -38, -30, -22, -12, -4];
    const rich = withContents(flat(offsets), {
      snapshots: [snapshot(-90, 16000), snapshot(-2, 18500)],
    });
    const samples: ScoringCohorts = {
      samples: samplesFor("long_video", FULL),
      priors: [],
    };
    const high = perf(rich, "long_video", samples);
    expect(high).toMatchObject({ confidence: "high", cohortSource: "exact" });
    const onPriors = perf(rich, "long_video", P1_COHORTS);
    expect(onPriors.confidence).toBe("medium");
    const nine = withContents(flat(offsets.slice(2)), {
      snapshots: [snapshot(-90, 16000), snapshot(-2, 18500)],
    });
    expect(perf(nine, "long_video", samples).confidence).toBe("medium");
    const noProgress = perf(
      withContents(flat([-5, -10, -15, -20, -25, -30, -35, -40, -45, -50])),
      "long_video",
      samples,
    );
    expect(noProgress.dimensions.d4).toBeNull();
    expect(noProgress.confidence).toBe("medium");
  });

  it("falls to low confidence on a statement of 31 to 90 days and to stale beyond", () => {
    const aged = (age: number) =>
      perf(withContents(flat(REGULAR), { snapshots: [snapshot(-age, 18500)] }));
    expect(aged(14).confidence).toBe("medium");
    expect(aged(31)).toMatchObject({ confidence: "low", status: "computed" });
    expect(aged(90)).toMatchObject({ confidence: "low", status: "computed" });
    expect(aged(91)).toMatchObject({ confidence: "low", status: "stale" });
    expect(aged(91).value).not.toBeNull();
  });

  it("reads the reach of an Instagram post, the views only as a fallback, and none elsewhere", () => {
    const post = (id: string, offset: number, reach: number | null) =>
      content(id, offset, reach === null ? 40 : 99_999, RATES, {
        format: "image",
        metrics: {
          collectedAt: "2026-12-01T00:00:00Z",
          views: reach === null ? 14000 : 99_999,
          reach,
          likes: 560,
          comments: 70,
          shares: 0,
          saves: null,
        },
      });
    const instagram = (reaches: readonly (number | null)[]) =>
      baseAccount({
        network: "instagram",
        snapshots: [snapshot(-2, 18500)],
        contents: reaches.map((reach, index) =>
          post(`p${index}`, -10 - index * 10, reach),
        ),
      });
    const cohorts: ScoringCohorts = {
      samples: [],
      priors: priorsFor("image", FULL).map((prior) => ({
        ...prior,
        network: "instagram",
      })),
    };
    const reach = [14200, 14200, 14200, 14200, 14200];
    const byReach = computeFormatPerformance(
      "image",
      instagram(reach).contents,
      instagram(reach),
      cohorts,
      AS_OF,
    );
    expect(byReach.dimensions.d1).toBe(91);
    const fallback = instagram([null, null, null, null, null]);
    expect(
      computeFormatPerformance(
        "image",
        fallback.contents,
        fallback,
        cohorts,
        AS_OF,
      ).contentCount,
    ).toBe(5);
    const youtube = baseAccount({
      snapshots: [snapshot(-2, 18500)],
      contents: reach.map((count, index) =>
        content(`y${index}`, -10 - index * 10, null, RATES, {
          metrics: {
            collectedAt: "2026-12-01T00:00:00Z",
            views: null,
            reach: count,
            likes: 560,
            comments: 70,
            shares: 0,
            saves: null,
          },
        }),
      ),
    });
    expect(perf(youtube).contentCount).toBe(0);
  });

  it("never compares a long video with the cohort of a Short (CA-SC02)", () => {
    const account = withContents(flat(REGULAR));
    const onlyShorts = cohortsFor(["short_video"]);
    expect(perf(account, "long_video", onlyShorts)).toMatchObject({
      status: "insufficient_data",
      value: null,
    });
    const shorts = flat(REGULAR, 14000, "short_video");
    expect(
      computeFormatPerformance(
        "short_video",
        shorts,
        withContents(shorts),
        onlyShorts,
        AS_OF,
      ).status,
    ).toBe("computed");
  });

  it("uses a sample cohort before the prior and says which level it came from", () => {
    const account = withContents(flat(REGULAR));
    const exact = perf(account, "long_video", {
      samples: samplesFor("long_video", FULL),
      priors: P1_COHORTS.priors,
    });
    expect(exact).toMatchObject({ cohortSource: "exact", priorVersion: null });
    const transversal = perf(account, "long_video", {
      samples: samplesFor("long_video", FULL).map((sample) => ({
        ...sample,
        topic: "all",
      })),
      priors: [],
    });
    expect(transversal.cohortSource).toBe("cross_topic");
  });

  it("is deterministic and leaves its input untouched", () => {
    const account = microTech();
    const frozen = JSON.stringify(account);
    expect(perf(account)).toEqual(perf(account));
    expect(JSON.stringify(account)).toBe(frozen);
    expect(SCORING_WEIGHTS.performance.dimensions.d4).toBe(0.1);
  });
});

describe("SAF-T5 the Performance Score of a network and its formats (05 §3.5, CA-SC02)", () => {
  const entry = (
    format: ScoredFormat,
    value: number | null,
    count: number,
  ): FormatPerformance => ({
    format,
    value,
    rawValue: value,
    status: value === null ? "insufficient_data" : "computed",
    confidence: value === null ? "none" : "medium",
    dimensions: { d1: null, d2: null, d3: null, d4: null },
    effectiveWeights: { d1: null, d2: null, d3: null, d4: null },
    contentCount: count,
    windowDays: 90,
    cohortSource: "prior",
    priorVersion: "v1",
    signature: FULL,
    formulaVersion: FORMULA_VERSION.performance,
    periodStart: "2026-10-03",
    periodEnd: "2026-12-30",
    asOf: AS_OF,
  });

  it("gives a single computed format its own score, the detail kept", () => {
    const network = computeNetworkPerformance(
      [entry("long_video", 85, 8), entry("short_video", null, 3)],
      AS_OF,
    );
    expect(network).toMatchObject({ value: 85, status: "computed" });
    expect(network.formatBreakdown).toEqual([
      expect.objectContaining({ format: "long_video", value: 85, weight: 1 }),
      expect.objectContaining({
        format: "short_video",
        value: null,
        weight: null,
      }),
    ]);
  });

  it("weights two formats by their share of the publications: 8 long at 85 and 15 Shorts at 76 give 79", () => {
    const network = computeNetworkPerformance(
      [entry("long_video", 85, 8), entry("short_video", 76, 15)],
      AS_OF,
    );
    expect(network.value).toBe(79);
    near(network.formatBreakdown[0]?.weight ?? null, 8 / 23, 9);
  });

  it("bounds a share to 0.70: 20 long at 85 and 5 Shorts at 76 give 82", () => {
    const network = computeNetworkPerformance(
      [entry("long_video", 85, 20), entry("short_video", 76, 5)],
      AS_OF,
    );
    expect(network.value).toBe(82);
    expect(network.formatBreakdown.map((line) => line.weight)).toEqual([
      0.7, 0.3,
    ]);
  });

  it("keeps every share in [min(0.30, 1/k), 0.70] with a total of exactly 1", () => {
    for (const counts of [
      [40, 5, 5],
      [1, 1, 1, 1],
      [30, 1],
      [10, 10],
      [7, 3, 2, 1],
    ]) {
      const shares = formatShares(counts);
      const low = Math.min(0.3, 1 / counts.length);
      near(
        shares.reduce((total, share) => total + share, 0),
        1,
        9,
      );
      for (const share of shares) {
        expect(share).toBeGreaterThanOrEqual(low - 1e-12);
        expect(share).toBeLessThanOrEqual(0.7 + 1e-12);
      }
    }
    near(formatShares([40, 5, 5])[0] ?? 0, 0.4, 9);
    expect(formatShares([5])).toEqual([1]);
  });

  it("rates the network at the lowest confidence of its formats and flags a stale one", () => {
    const stale: FormatPerformance = {
      ...entry("short_video", 70, 6),
      status: "stale",
      confidence: "low",
    };
    const network = computeNetworkPerformance(
      [entry("long_video", 80, 6), stale],
      AS_OF,
    );
    expect(network).toMatchObject({ status: "stale", confidence: "low" });
  });

  it("is insufficient_data without any computed format, never a zero", () => {
    expect(computeNetworkPerformance([], AS_OF)).toMatchObject({
      value: null,
      status: "insufficient_data",
      confidence: "none",
      formulaVersion: "perf-v1.0",
      periodStart: "2026-10-03",
      periodEnd: "2026-12-30",
    });
    const thin = computeNetworkPerformance([entry("image", null, 2)], AS_OF);
    expect(thin.value).toBeNull();
  });

  it("scores an account by format, then by network, long videos and Shorts apart", () => {
    const longs = flat(REGULAR);
    const shorts = flat(REGULAR, 14000, "short_video");
    const account = withContents([...longs, ...shorts]);
    const network = computePerformanceScore(
      account,
      AS_OF,
      cohortsFor(["long_video", "short_video"]),
    );
    expect(network.formats.map((format) => format.format)).toEqual([
      "long_video",
      "short_video",
    ]);
    expect(network.formatBreakdown.map((line) => line.weight)).toEqual([
      0.5, 0.5,
    ]);
    expect(network.value).toBe(network.formats[0]?.value);
    const lonely = computePerformanceScore(
      account,
      AS_OF,
      cohortsFor(["long_video"]),
    );
    expect(lonely.value).toBe(lonely.formats[0]?.value);
    expect(lonely.formats[1]?.value).toBeNull();
  });
});

describe("SAF-T5 an unreadable count is a missing figure, never a zero (SAFT-1, SAFS-1)", () => {
  it.each(UNREADABLE_CASES)(
    "%s = %s gives the Performance Score of the missing figure",
    (field, value) => {
      const missing = computePerformanceScore(
        withCount(field, null),
        AS_OF,
        P1_COHORTS,
      );
      const result = computePerformanceScore(
        withCount(field, value),
        AS_OF,
        P1_COHORTS,
      );
      expect(isScoreValue(result.value)).toBe(true);
      for (const format of result.formats) {
        expect(isScoreValue(format.value)).toBe(true);
      }
      expect(result).toEqual(missing);
    },
  );

  it("a format score that is not finite leaves the network insufficient_data, with no value", () => {
    const format = perf(microTech());
    const network = computeNetworkPerformance(
      [{ ...format, value: Number.NaN, rawValue: Number.NaN }],
      AS_OF,
    );
    expect(network).toMatchObject({
      value: null,
      status: "insufficient_data",
      confidence: "none",
    });
  });

  it("a network score that is not finite gives no composite", () => {
    const performance = computePerformanceScore(microTech(), AS_OF, P1_COHORTS);
    const youtube = {
      network: "youtube",
      performance,
      followers: 18500,
    } as const;
    const twin = { ...youtube, network: "instagram" } as const;
    expect(computeCompositePerformance([youtube, twin])).not.toBeNull();
    expect(
      computeCompositePerformance([
        youtube,
        { ...twin, performance: { ...performance, value: Number.NaN } },
      ]),
    ).toBeNull();
  });
});

describe("SAG-06 the values a line gives to the peer groups (05 §3.3)", () => {
  it("gives, per format, the median exposure, its ratio to the audience, the engagement on its signature and the comment share", () => {
    const values = cohortValuesOf(withContents(flat(REGULAR, 14000)), AS_OF);
    expect(values.map((entry) => [entry.metric, entry.signature])).toEqual([
      ["views", "exposure"],
      ["activation", "exposure"],
      ["engagement", FULL],
      ["comment_ratio", "comments"],
    ]);
    expect(values.every((entry) => entry.format === "long_video")).toBe(true);
    near(values[0]?.value ?? null, 14000, 0);
    near(values[1]?.value ?? null, 14000 / 18500, 6);
    near(values[2]?.value ?? null, 0.04 + 3 * 0.005, 4);
    near(values[3]?.value ?? null, 0.005, 4);
  });

  it("leaves out what cannot be computed, never a zero: no audience, too few contents", () => {
    const noAudience = cohortValuesOf(
      withContents(flat(REGULAR, 14000), { snapshots: [] }),
      AS_OF,
    );
    expect(noAudience.map((entry) => entry.metric)).not.toContain("activation");
    expect(noAudience.map((entry) => entry.metric)).toContain("views");
    const thin = cohortValuesOf(
      withContents(flat([-10, -20, -30, -40], 14000)),
      AS_OF,
    );
    expect(thin).toEqual([]);
    for (const entry of [...noAudience, ...thin]) {
      expect(entry.value).toBeGreaterThan(0);
    }
  });
});
