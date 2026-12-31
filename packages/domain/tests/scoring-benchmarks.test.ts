import { describe, expect, it } from "vitest";
import {
  empiricalPercentile,
  feedsCohorts,
  percentileFromPriors,
  percentileInCohort,
  SCORING_WEIGHTS,
  ScoringBenchmarkError,
  selectCohort,
  winsorizationCap,
  winsorize,
  type CohortKey,
  type CohortPrior,
  type CohortSample,
} from "../src/scoring/index.ts";

const KEY: CohortKey = {
  network: "instagram",
  format: "short_video",
  tier: "micro",
  topic: "tech",
  metric: "engagement",
  signature: "sig",
};
const ANCHORS = [10, 20, 40, 60, 80, 90];
const range = (count: number): number[] =>
  Array.from({ length: count }, (_, index) => index + 1);
const sample = (
  topic: string,
  count: number,
  override: Partial<CohortSample> = {},
): CohortSample => ({
  network: KEY.network,
  format: KEY.format,
  tier: KEY.tier,
  topic,
  metric: KEY.metric,
  signature: KEY.signature,
  values: range(count),
  ...override,
});
const prior = (
  version: string,
  anchors: readonly number[] = ANCHORS,
): CohortPrior => ({
  network: KEY.network,
  format: KEY.format,
  tier: KEY.tier,
  metric: KEY.metric,
  signature: KEY.signature,
  version,
  anchors,
});
const near = (value: number, expected: number): void => {
  expect(Math.abs(value - expected)).toBeLessThan(1e-9);
};

describe("SAF-T4 the cohort fallback ladder (05 §3.3, N_min = 30)", () => {
  it("keeps the exact cohort at N = 30", () => {
    const selection = selectCohort(KEY, [sample("tech", 30)], [prior("v1")]);
    expect(selection?.source).toBe("exact");
  });

  it("leaves the exact cohort at N = 29 for the transversal one", () => {
    const selection = selectCohort(
      KEY,
      [sample("tech", 29), sample("all", 30)],
      [prior("v1")],
    );
    expect(selection?.source).toBe("cross_topic");
  });

  it("falls back to the priors when the transversal cohort holds 29 as well", () => {
    const selection = selectCohort(
      KEY,
      [sample("tech", 29), sample("all", 29)],
      [prior("v1")],
    );
    expect(selection).toEqual({
      source: "prior",
      anchors: ANCHORS,
      version: "v1",
    });
  });

  it("falls back on an empty cohort and never reads it as a rank", () => {
    const selection = selectCohort(KEY, [sample("tech", 0)], [prior("v1")]);
    expect(selection?.source).toBe("prior");
  });

  it("returns null when no level holds anything: the metric is missing, not zero", () => {
    expect(selectCohort(KEY, [sample("tech", 5)], [])).toBeNull();
  });

  it("never mixes another format, tier, network, metric or signature", () => {
    const others: Partial<CohortSample>[] = [
      { format: "image" },
      { tier: "mega" },
      { network: "tiktok" },
      { metric: "views" },
      { signature: "other" },
    ];
    for (const other of others) {
      expect(selectCohort(KEY, [sample("tech", 40, other)], [])).toBeNull();
    }
  });

  it("takes the most recent version of the priors", () => {
    const selection = selectCohort(
      KEY,
      [],
      [prior("v2"), prior("v10"), prior("v1")],
    );
    expect(selection).toMatchObject({ source: "prior", version: "v10" });
  });

  it("refuses a malformed prior or a sample with a non-finite value", () => {
    expect(() => selectCohort(KEY, [], [prior("v1", [1, 2, 3])])).toThrow(
      ScoringBenchmarkError,
    );
    expect(() =>
      selectCohort(KEY, [], [prior("v1", [10, 20, 15, 60, 80, 90])]),
    ).toThrow(ScoringBenchmarkError);
    const bad = sample("tech", 30, { values: [...range(29), Number.NaN] });
    expect(() => selectCohort(KEY, [bad], [])).toThrow(ScoringBenchmarkError);
  });
});

describe("SAF-T4 the interpolation of a prior curve", () => {
  it("returns the probability of each anchor", () => {
    [10, 25, 50, 75, 90, 95].forEach((probability, index) => {
      near(
        percentileFromPriors(ANCHORS[index] as number, ANCHORS),
        probability,
      );
    });
  });

  it("interpolates linearly between two anchors", () => {
    near(percentileFromPriors(30, ANCHORS), 37.5);
    near(percentileFromPriors(85, ANCHORS), 92.5);
  });

  it("runs from the origin under p10 and stops at 0", () => {
    near(percentileFromPriors(5, ANCHORS), 5);
    near(percentileFromPriors(0, ANCHORS), 0);
    near(percentileFromPriors(-3, ANCHORS), 0);
  });

  it("climbs past p95 at the slope of the last segment, capped at 100", () => {
    near(percentileFromPriors(100, ANCHORS), 100);
    near(percentileFromPriors(95, ANCHORS), 97.5);
    near(percentileFromPriors(1000, ANCHORS), 100);
  });

  it("never decreases when the value grows, and stays in [0, 100]", () => {
    let previous = -1;
    for (let value = -5; value <= 150; value += 0.5) {
      const percentile = percentileFromPriors(value, ANCHORS);
      expect(percentile).toBeGreaterThanOrEqual(previous);
      expect(percentile).toBeGreaterThanOrEqual(0);
      expect(percentile).toBeLessThanOrEqual(100);
      previous = percentile;
    }
  });

  it("gives the highest probability to equal anchors", () => {
    const flat = [10, 10, 10, 20, 30, 30];
    near(percentileFromPriors(10, flat), 50);
    near(percentileFromPriors(30, flat), 95);
    near(percentileFromPriors(31, flat), 100);
  });

  it("handles an origin anchor of 0", () => {
    const zero = [0, 0, 1, 2, 3, 4];
    near(percentileFromPriors(0, zero), 25);
    near(percentileFromPriors(-1, zero), 0);
  });
});

describe("SAF-T4 the empirical rank and the winsorisation", () => {
  it("counts a tie for half", () => {
    near(empiricalPercentile(3, [1, 2, 3, 4, 5]), 50);
    near(empiricalPercentile(3, [3, 3, 3, 3]), 50);
    near(empiricalPercentile(0, [1, 2]), 0);
    near(empiricalPercentile(9, [1, 2]), 100);
  });

  it("refuses an empty sample", () => {
    expect(() => empiricalPercentile(1, [])).toThrow(ScoringBenchmarkError);
    expect(() => winsorizationCap([])).toThrow(ScoringBenchmarkError);
  });

  it("caps at the value of rank ceil(0.99 N)", () => {
    expect(winsorizationCap(range(100))).toBe(99);
    expect(winsorizationCap(range(30))).toBe(30);
    const values = [...range(99), 5000];
    const capped = winsorize(values, winsorizationCap(values));
    expect(Math.max(...capped)).toBe(99);
    expect(capped.slice(0, 99)).toEqual(range(99));
  });

  it("winsorises an activation sample and the value, and only that metric", () => {
    const values = [...range(99), 5000];
    const selection = { source: "exact", values } as const;
    near(percentileInCohort(5000, selection, "activation"), 99);
    near(percentileInCohort(5000, selection, "engagement"), 99.5);
    const spread = {
      source: "exact",
      values: [1, 2, 3, ...range(96), 9000],
    } as const;
    expect(percentileInCohort(9000, spread, "activation")).toBeLessThan(100);
    near(percentileInCohort(9000, spread, "engagement"), 99.5);
  });

  it("reads a prior selection through the interpolation", () => {
    const selection = {
      source: "prior",
      anchors: ANCHORS,
      version: "v1",
    } as const;
    near(percentileInCohort(30, selection, "views"), 37.5);
  });
});

describe("SAG-06 which lines feed a cohort (05 §3.3: Trust >= 50, active, not suspended)", () => {
  it("takes the threshold from the weights: 49 is out, 50 and above are in", () => {
    expect(SCORING_WEIGHTS.cohorts.minTrustScore).toBe(50);
    expect(feedsCohorts(49, "connected")).toBe(false);
    expect(feedsCohorts(50, "connected")).toBe(true);
    expect(feedsCohorts(100, "partial_scopes")).toBe(true);
  });

  it("never admits a missing score, a missing connection or a connection that is not live", () => {
    expect(feedsCohorts(null, "connected")).toBe(false);
    expect(feedsCohorts(90, null)).toBe(false);
    for (const status of [
      "reauth_required",
      "revoked",
      "disconnected",
      "external_unavailable",
      "suspended_by_admin",
    ] as const) {
      expect(feedsCohorts(90, status)).toBe(false);
    }
  });
});
