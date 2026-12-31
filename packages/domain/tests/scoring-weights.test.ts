import { describe, expect, it } from "vitest";
import {
  ANOMALY_CODES,
  ANOMALY_REVIEW_STATES,
  CONFIDENCE_LEVELS,
  FORMULA_VERSION,
  SCORE_STATUSES,
  SCORING_WEIGHTS,
} from "../src/scoring/index.ts";

const W = SCORING_WEIGHTS;
const sum = (values: readonly number[]): number =>
  values.reduce((total, value) => total + value, 0);
const near = (value: number, expected: number): void => {
  expect(Math.abs(value - expected)).toBeLessThan(1e-12);
};

describe("SAF-T1 the weights of the scoring engine (05 RG-SC06, D121)", () => {
  it("makes the six Trust sub-indicators add up to exactly 100", () => {
    const maxima = [
      W.trust.t1,
      W.trust.t2,
      W.trust.t3,
      W.trust.t4,
      W.trust.t5,
      W.trust.t6,
    ].map((rule) => rule.max);
    expect(maxima).toEqual([30, 20, 15, 15, 10, 10]);
    expect(sum(maxima)).toBe(100);
  });

  it("makes D1 to D4 add up to 1.0, and every group of sub-weights too", () => {
    near(sum(Object.values(W.performance.dimensions)), 1);
    near(W.performance.d1.v1 + W.performance.d1.v2, 1);
    near(W.performance.d2.e1 + W.performance.d2.e2, 1);
    near(W.performance.d3.r1 + W.performance.d3.r2 + W.performance.d3.r3, 1);
    near(
      W.performance.d4.visibility +
        W.performance.d4.engagement +
        W.performance.d4.subscribers,
      1,
    );
  });

  it("keeps the arbitrated values of 05 (35/30/25/10, alpha, M_min, N_min, bounds, disparity)", () => {
    expect(W.performance.dimensions).toEqual({
      d1: 0.35,
      d2: 0.3,
      d3: 0.25,
      d4: 0.1,
    });
    expect(W.performance.alpha).toEqual({
      like: 1,
      comment: 3,
      share: 4,
      save: 4,
    });
    expect(W.performance.minContents).toBe(5);
    expect(W.cohorts.minSampleSize).toBe(30);
    expect(W.performance.formatShare).toEqual({ min: 0.3, max: 0.7 });
    expect(W.composite.confidenceFactor).toEqual({
      high: 1,
      medium: 0.85,
      low: 0.65,
    });
    expect(W.composite.disparityPoints).toBe(20);
    expect(W.performance.r1.decay).toBe(0.65);
    expect(W.performance.d4.steepness).toBe(4);
  });

  it("is frozen at every depth, so that no caller can move a weight", () => {
    expect(Object.isFrozen(W)).toBe(true);
    expect(Object.isFrozen(W.trust)).toBe(true);
    expect(Object.isFrozen(W.trust.t3.tiers)).toBe(true);
    expect(Object.isFrozen(W.trust.t3.tiers[0])).toBe(true);
    expect(Object.isFrozen(FORMULA_VERSION)).toBe(true);
    expect(() => {
      (W.trust.t1 as { max: number }).max = 99;
    }).toThrow(TypeError);
    expect(W.trust.t1.max).toBe(30);
  });

  it("names the two stored formula versions (RG-SC02)", () => {
    expect(FORMULA_VERSION).toEqual({
      trust: "trust-v1.0",
      performance: "perf-v1.0",
    });
  });

  it("keeps every scale ordered and under its maximum", () => {
    const ages = W.trust.t3.tiers.map((tier) => tier.maxAgeDays);
    expect(ages).toEqual([...ages].sort((a, b) => a - b));
    expect(Math.max(...W.trust.t3.tiers.map((tier) => tier.points))).toBe(
      W.trust.t3.max,
    );
    const gaps = W.trust.t4.tiers.map((tier) => tier.maxGap);
    expect(gaps).toEqual([...gaps].sort((a, b) => a - b));
    const ladder = W.trust.t4.ladder;
    expect(ladder).toEqual([...ladder].sort((a, b) => a - b));
    expect(ladder[ladder.length - 1]).toBe(W.trust.t4.max);
    expect(W.trust.t1.connected).toBe(W.trust.t1.max);
    expect(W.trust.t6.coldPoints).toBeLessThan(W.trust.t6.max);
    expect(W.trust.t6.coldPoints).toBeGreaterThan(0);
  });

  it("gives every anomaly a deduction that the cap of T6 can absorb", () => {
    const deductions = [
      W.anomalies.subSpike.deduction,
      W.anomalies.subDrop.deduction,
      W.anomalies.engagementOutlier.deduction,
      W.anomalies.identityDrift.deduction,
    ];
    expect(deductions).toEqual([4, 3, 3, 5]);
    expect(Math.max(...deductions)).toBeLessThanOrEqual(
      W.trust.t6.maxDeduction,
    );
    expect(W.trust.t6.maxDeduction).toBe(W.trust.t6.max);
  });

  it("closes the lists of statuses, confidences and signals, in neutral words (D34)", () => {
    expect(SCORE_STATUSES).toEqual([
      "unverified",
      "partial",
      "computed",
      "stale",
      "insufficient_data",
    ]);
    expect(CONFIDENCE_LEVELS).toEqual(["none", "low", "medium", "high"]);
    expect(ANOMALY_REVIEW_STATES).toEqual(["open", "reviewed_benign"]);
    expect(ANOMALY_CODES).toEqual([
      "ANOM_SUB_SPIKE",
      "ANOM_SUB_DROP",
      "ANOM_ENG_OUTLIER",
      "ANOM_IDENTITY_DRIFT",
    ]);
    const vocabulary = JSON.stringify([
      ...ANOMALY_CODES,
      ...SCORE_STATUSES,
      ...CONFIDENCE_LEVELS,
    ]);
    expect(vocabulary).not.toMatch(/fraud|fake|faux|certif/iu);
  });
});
