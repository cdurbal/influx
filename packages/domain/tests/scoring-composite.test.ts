import { describe, expect, it } from "vitest";
import {
  compositeWeight,
  computeCompositePerformance,
  FORMULA_VERSION,
  SCORING_WEIGHTS,
  type CompositeNetworkInput,
  type ConfidenceLevel,
  type NetworkPerformance,
  type ScoreStatus,
  type ScoringNetwork,
} from "../src/scoring/index.ts";

const near = (value: number, expected: number, digits = 3): void => {
  expect(Math.abs(value - expected)).toBeLessThan(10 ** -digits / 2);
};

/** A network result as `computeNetworkPerformance` hands it back (its detail is not read here). */
const performanceOf = (
  value: number | null,
  confidence: ConfidenceLevel,
  status: ScoreStatus = "computed",
  period: { start?: string; end?: string; asOf?: string } = {},
): NetworkPerformance => ({
  value,
  status,
  confidence,
  formats: [],
  formatBreakdown: [],
  formulaVersion: FORMULA_VERSION.performance,
  periodStart: period.start ?? "2026-10-03",
  periodEnd: period.end ?? "2026-12-30",
  asOf: period.asOf ?? "2027-01-01",
});

const entry = (
  network: ScoringNetwork,
  performance: NetworkPerformance,
  followers: number | null = 10_000,
): CompositeNetworkInput => ({ network, performance, followers });

describe("SAF-T6 the multi-network composite Performance Score (05 §3.5, D122)", () => {
  it("weighs each network by log10(followers) x gamma: 87 medium 18.5k and 60 high 40k give 72, flagged (modele §5)", () => {
    const composite = computeCompositePerformance([
      entry("youtube", performanceOf(87, "medium"), 18_500),
      entry("instagram", performanceOf(60, "high"), 40_000),
    ]);
    expect(composite).not.toBeNull();
    near(composite?.contributions[0]?.weight ?? 0, Math.log10(18_500) * 0.85);
    near(composite?.contributions[1]?.weight ?? 0, Math.log10(40_000));
    expect(composite?.value).toBe(72);
    expect(composite?.status).toBe("computed");
    expect(composite?.confidence).toBe("medium");
    expect(composite?.disparity).toBe(true);
  });

  it("hands every network result back untouched, the composite never replacing them", () => {
    const youtube = performanceOf(86, "high");
    const instagram = performanceOf(72, "medium");
    const tiktok = performanceOf(null, "none", "insufficient_data");
    const networks = [
      entry("youtube", youtube),
      entry("instagram", instagram),
      entry("tiktok", tiktok),
    ];
    const composite = computeCompositePerformance(networks);
    expect(composite?.networks).toBe(networks);
    expect(composite?.networks.map((item) => item.performance)).toEqual([
      youtube,
      instagram,
      tiktok,
    ]);
    expect(composite?.networks[0]?.performance).toBe(youtube);
    expect(youtube.value).toBe(86);
    expect(instagram.value).toBe(72);
  });

  it("is null under two computed networks: none, one, or one beside a network that cannot be scored", () => {
    expect(computeCompositePerformance([])).toBeNull();
    expect(
      computeCompositePerformance([
        entry("youtube", performanceOf(80, "high")),
      ]),
    ).toBeNull();
    expect(
      computeCompositePerformance([
        entry("youtube", performanceOf(80, "high")),
        entry("instagram", performanceOf(null, "none", "insufficient_data")),
      ]),
    ).toBeNull();
  });

  it("counts distinct networks: two results of the same network are not a composite", () => {
    expect(
      computeCompositePerformance([
        entry("youtube", performanceOf(80, "high")),
        entry("youtube", performanceOf(60, "high")),
      ]),
    ).toBeNull();
  });

  it("leaves out a stale network, from the average and from the spread", () => {
    const composite = computeCompositePerformance([
      entry("youtube", performanceOf(80, "high")),
      entry("instagram", performanceOf(70, "high")),
      entry("tiktok", performanceOf(20, "low", "stale")),
    ]);
    expect(composite?.value).toBe(75);
    expect(composite?.disparity).toBe(false);
    expect(composite?.contributions.map((item) => item.network)).toEqual([
      "youtube",
      "instagram",
    ]);
    expect(
      computeCompositePerformance([
        entry("youtube", performanceOf(80, "high")),
        entry("tiktok", performanceOf(20, "low", "stale")),
      ]),
    ).toBeNull();
  });

  it("flags the disparity from exactly 20 points between the best and the worst network", () => {
    const spread = (low: number) =>
      computeCompositePerformance([
        entry("youtube", performanceOf(80, "high")),
        entry("instagram", performanceOf(low, "high")),
        entry("tiktok", performanceOf(75, "high")),
      ])?.disparity;
    expect(SCORING_WEIGHTS.composite.disparityPoints).toBe(20);
    expect(spread(61)).toBe(false);
    expect(spread(60)).toBe(true);
    expect(spread(10)).toBe(true);
  });

  it("is sub-linear: a million followers weigh twice a thousand, an unknown audience counts as 100", () => {
    expect(compositeWeight(1_000_000, "high")).toBe(
      2 * compositeWeight(1_000, "high"),
    );
    expect(compositeWeight(null, "high")).toBe(2);
    expect(compositeWeight(50, "high")).toBe(2);
    expect(compositeWeight(0, "high")).toBe(2);
    const composite = computeCompositePerformance([
      entry("youtube", performanceOf(90, "high"), 1_000_000),
      entry("instagram", performanceOf(60, "high"), 1_000),
    ]);
    expect(composite?.value).toBe(80);
  });

  it("applies gamma 1 / 0.85 / 0.65 and keeps the lowest confidence of the networks used", () => {
    near(compositeWeight(10_000, "medium"), 4 * 0.85, 9);
    near(compositeWeight(10_000, "low"), 4 * 0.65, 9);
    const composite = computeCompositePerformance([
      entry("youtube", performanceOf(80, "high")),
      entry("instagram", performanceOf(50, "low")),
      entry("facebook", performanceOf(70, "medium")),
    ]);
    // (4 x 80 + 2.6 x 50 + 3.4 x 70) / 10 = 68.8.
    expect(composite?.value).toBe(69);
    expect(composite?.confidence).toBe("low");
  });

  it("rounds the weighted mean of the displayed network scores", () => {
    const composite = computeCompositePerformance([
      entry("youtube", performanceOf(71, "high")),
      entry("instagram", performanceOf(72, "high")),
    ]);
    expect(composite?.value).toBe(72);
    expect(Number.isInteger(composite?.value)).toBe(true);
  });

  it("carries its formula version, the widest reference period and the latest day of calculation", () => {
    const composite = computeCompositePerformance([
      entry(
        "youtube",
        performanceOf(80, "high", "computed", {
          start: "2026-07-04",
          end: "2026-12-29",
          asOf: "2026-12-31",
        }),
      ),
      entry(
        "instagram",
        performanceOf(70, "high", "computed", {
          start: "2026-10-03",
          end: "2026-12-30",
          asOf: "2027-01-01",
        }),
      ),
    ]);
    expect(composite?.formulaVersion).toBe("perf-v1.0");
    expect(composite?.periodStart).toBe("2026-07-04");
    expect(composite?.periodEnd).toBe("2026-12-30");
    expect(composite?.asOf).toBe("2027-01-01");
  });
});
