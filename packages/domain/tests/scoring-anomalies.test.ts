import { describe, expect, it } from "vitest";
import {
  computeTrustScore,
  detectAnomalies,
  scoreIntegrity,
  type CohortSample,
  type ScoringAccount,
  type ScoringCohorts,
} from "../src/scoring/index.ts";
import {
  AS_OF,
  at,
  baseAccount,
  content,
  microTech,
  snapshot,
  UNREADABLE_COUNTS,
} from "./support/scoring-accounts.ts";

const codes = (
  account: ScoringAccount,
  cohorts: ScoringCohorts | null = null,
) => detectAnomalies(account, AS_OF, cohorts).map((signal) => signal.code);

const withSnapshots = (...entries: [number, number][]): ScoringAccount =>
  microTech({
    snapshots: [
      snapshot(-120, 10000),
      ...entries.map(([day, followers]) => snapshot(day, followers)),
    ],
  });

const sample = (
  metric: CohortSample["metric"],
  signature: string,
  low: number,
  high: number,
  count = 30,
): CohortSample => ({
  network: "youtube",
  format: "long_video",
  tier: "micro",
  topic: "tech",
  metric,
  signature,
  values: Array.from(
    { length: count },
    (_, index) => low + ((high - low) * index) / (count - 1),
  ),
});

const COHORTS: ScoringCohorts = {
  samples: [
    sample("engagement", "likes+comments+shares", 0.02, 0.1),
    sample("comment_ratio", "comments", 0.001, 0.01),
  ],
  priors: [],
};

/** Contents in a row: `normal` ones with engagement 0.055, `wild` ones far above the envelope. */
const row = (kinds: readonly ("normal" | "wild")[]): ScoringAccount =>
  microTech({
    contents: kinds.map((kind, index) =>
      content(
        `r${index}`,
        -60 + index,
        10000,
        kind === "wild"
          ? { likes: 0.3, comments: 0.005, shares: 0 }
          : { likes: 0.04, comments: 0.005, shares: 0 },
      ),
    ),
  });

describe("SAF-T3 the statistical signals of T6 (05 §2.2, CA-SC03, D34)", () => {
  it("ANOM_SUB_SPIKE: +53 % within a week without a viral content is a 4-point signal to review", () => {
    const [signal, ...others] = detectAnomalies(
      withSnapshots([-20, 15000], [-14, 23000]),
      AS_OF,
    );
    expect(others).toEqual([]);
    expect(signal).toEqual({
      code: "ANOM_SUB_SPIKE",
      key: "ANOM_SUB_SPIKE:2026-12-18",
      windowStart: "2026-12-12",
      windowEnd: "2026-12-18",
      reviewState: "open",
      deduction: 4,
      requiresReview: true,
    });
  });

  it("ANOM_SUB_SPIKE: a rise of exactly 50 % is not a signal, the first statement of the week is the base", () => {
    expect(codes(withSnapshots([-20, 15000], [-14, 22500]))).toEqual([]);
    expect(codes(withSnapshots([-20, 15000], [-14, 22501]))).toEqual([
      "ANOM_SUB_SPIKE",
    ]);
    expect(
      codes(withSnapshots([-20, 20000], [-17, 15000], [-14, 22600])),
    ).toEqual([]);
  });

  it("ANOM_SUB_SPIKE: a content over 5 times the median of its reference excuses the rise", () => {
    const viral = microTech({
      snapshots: [
        snapshot(-120, 10000),
        snapshot(-20, 15000),
        snapshot(-14, 23000),
      ],
      contents: [...microTech().contents, content("viral", -16, 80000)],
    });
    expect(codes(viral)).toEqual([]);
    const ordinary = microTech({
      snapshots: viral.snapshots,
      contents: [...microTech().contents, content("busy", -16, 60000)],
    });
    expect(codes(ordinary)).toEqual(["ANOM_SUB_SPIKE"]);
  });

  it("ANOM_SUB_SPIKE: with no reference at all nothing excuses the rise", () => {
    const bare = baseAccount({
      snapshots: [snapshot(-20, 15000), snapshot(-14, 23000)],
      contents: [content("only", -16, 900000)],
    });
    expect(codes(bare)).toEqual(["ANOM_SUB_SPIKE"]);
  });

  it("ANOM_SUB_DROP: a fall over 30 % within a month is a 3-point signal that needs no review", () => {
    const account = withSnapshots([-20, 20000], [-10, 13000]);
    expect(detectAnomalies(account, AS_OF)).toMatchObject([
      {
        code: "ANOM_SUB_DROP",
        deduction: 3,
        requiresReview: false,
        windowEnd: "2026-12-22",
      },
    ]);
    expect(codes(withSnapshots([-20, 20000], [-10, 14000]))).toEqual([]);
    expect(scoreIntegrity(account, AS_OF).points).toBe(7);
  });

  it("ANOM_ENG_OUTLIER: five contents in a row outside the P0.5-P99.5 envelope of their peers", () => {
    const account = row([
      "normal",
      "wild",
      "wild",
      "wild",
      "wild",
      "wild",
      "normal",
      "normal",
    ]);
    const [signal] = detectAnomalies(account, AS_OF, COHORTS);
    expect(signal).toMatchObject({
      code: "ANOM_ENG_OUTLIER",
      windowStart: "2026-11-03",
      windowEnd: "2026-11-07",
      deduction: 3,
      requiresReview: false,
    });
    expect(scoreIntegrity(account, AS_OF, COHORTS).points).toBe(7);
  });

  it("ANOM_ENG_OUTLIER: four in a row, or five broken by an ordinary one, are not a signal", () => {
    expect(
      codes(
        row([
          "normal",
          "wild",
          "wild",
          "wild",
          "wild",
          "normal",
          "normal",
          "normal",
        ]),
        COHORTS,
      ),
    ).toEqual([]);
    expect(
      codes(
        row([
          "wild",
          "wild",
          "wild",
          "normal",
          "wild",
          "wild",
          "normal",
          "normal",
        ]),
        COHORTS,
      ),
    ).toEqual([]);
  });

  it("ANOM_ENG_OUTLIER: needs a peer sample of 30 and the same metric signature, else it is not searched (EC-SAF-9)", () => {
    const account = row([
      "wild",
      "wild",
      "wild",
      "wild",
      "wild",
      "wild",
      "wild",
      "wild",
    ]);
    expect(codes(account)).toEqual([]);
    const small: ScoringCohorts = {
      priors: [],
      samples: [
        sample("engagement", "likes+comments+shares", 0.02, 0.1, 29),
        sample("comment_ratio", "comments", 0.001, 0.01, 29),
      ],
    };
    expect(codes(account, small)).toEqual([]);
    const other: ScoringCohorts = {
      priors: [],
      samples: [sample("engagement", "likes+comments", 0.02, 0.1)],
    };
    expect(codes(account, other)).toEqual([]);
    expect(codes(account, COHORTS)).toEqual(["ANOM_ENG_OUTLIER"]);
  });

  it("ANOM_IDENTITY_DRIFT: an unresolved alert carries 5 points and is flagged; a resolved one nothing", () => {
    const open = microTech({
      identityAlerts: [{ detectedAt: at(-5), resolvedAt: null }],
    });
    expect(detectAnomalies(open, AS_OF)).toMatchObject([
      {
        code: "ANOM_IDENTITY_DRIFT",
        deduction: 5,
        requiresReview: true,
        key: "ANOM_IDENTITY_DRIFT:2026-12-27",
      },
    ]);
    expect(computeTrustScore(open, AS_OF).value).toBe(95);
    const settled = microTech({
      identityAlerts: [{ detectedAt: at(-5), resolvedAt: at(-3) }],
    });
    expect(codes(settled)).toEqual([]);
  });

  it("reviewed_benign: a reviewed signal is listed but takes nothing, at once (CA-SC03)", () => {
    const account = microTech({
      snapshots: [
        snapshot(-120, 10000),
        snapshot(-20, 15000),
        snapshot(-14, 23000),
      ],
      benignKeys: ["ANOM_SUB_SPIKE:2026-12-18"],
    });
    expect(detectAnomalies(account, AS_OF)).toMatchObject([
      { reviewState: "reviewed_benign", deduction: 0, requiresReview: false },
    ]);
    expect(scoreIntegrity(account, AS_OF).points).toBe(10);
  });

  it("takes each code once, the newest open one carrying the points", () => {
    const account = withSnapshots(
      [-60, 10000],
      [-55, 16000],
      [-20, 16000],
      [-14, 25000],
    );
    const signals = detectAnomalies(account, AS_OF).filter(
      (signal) => signal.code === "ANOM_SUB_SPIKE",
    );
    expect(
      signals.map((signal) => [signal.windowEnd, signal.deduction]),
    ).toEqual([
      ["2026-12-18", 4],
      ["2026-11-07", 0],
    ]);
    expect(scoreIntegrity(account, AS_OF).points).toBe(6);
  });

  it("caps the deductions at 10 points: four open signals (15) leave 0, never less", () => {
    const account = microTech({
      snapshots: [
        snapshot(-120, 30000),
        snapshot(-50, 20000),
        snapshot(-40, 12000),
        snapshot(-20, 7000),
        snapshot(-14, 11000),
      ],
      contents: row(["wild", "wild", "wild", "wild", "wild", "normal"])
        .contents,
      identityAlerts: [{ detectedAt: at(-5), resolvedAt: null }],
    });
    expect(new Set(codes(account, COHORTS))).toEqual(
      new Set([
        "ANOM_SUB_SPIKE",
        "ANOM_SUB_DROP",
        "ANOM_ENG_OUTLIER",
        "ANOM_IDENTITY_DRIFT",
      ]),
    );
    expect(scoreIntegrity(account, AS_OF, COHORTS).points).toBe(0);
  });

  it("only counts a window that closed at most 90 days ago", () => {
    expect(codes(withSnapshots([-95, 10000], [-90, 20000]))).toEqual([
      "ANOM_SUB_SPIKE",
    ]);
    expect(codes(withSnapshots([-96, 10000], [-91, 20000]))).toEqual([]);
  });

  it("T6 cold bounds: 29 days of history or 4 contents give 7, 30 days and 5 contents give 10", () => {
    const base = microTech();
    const history = (days: number) =>
      scoreIntegrity(
        { ...base, snapshots: [snapshot(-days, 10000), snapshot(-2, 10400)] },
        AS_OF,
      );
    const catalogue = (count: number) =>
      scoreIntegrity(
        { ...base, contents: base.contents.slice(0, count) },
        AS_OF,
      );
    expect(history(29)).toMatchObject({ points: 7, cold: true });
    expect(history(30)).toMatchObject({ points: 10, cold: false, signals: [] });
    expect(catalogue(4)).toMatchObject({ points: 7, cold: true });
    expect(catalogue(5)).toMatchObject({
      points: 10,
      cold: false,
      signals: [],
    });
  });

  it("keeps a cold history at the neutral 7: signals are listed, flagged, and deduct nothing", () => {
    const cold = baseAccount({
      snapshots: [snapshot(-20, 15000), snapshot(-14, 23000)],
      identityAlerts: [{ detectedAt: at(-5), resolvedAt: null }],
    });
    const result = scoreIntegrity(cold, AS_OF);
    expect(result).toMatchObject({ points: 7, cold: true });
    expect(
      result.signals.map((signal) => [
        signal.code,
        signal.deduction,
        signal.requiresReview,
      ]),
    ).toEqual([
      ["ANOM_IDENTITY_DRIFT", 0, true],
      ["ANOM_SUB_SPIKE", 0, true],
    ]);
  });

  it("never reads a declared follower count as a statement", () => {
    const declared = microTech({
      snapshots: [
        snapshot(-120, 10000),
        snapshot(-20, 15000, "declared"),
        snapshot(-14, 23000, "declared"),
      ],
    });
    expect(codes(declared)).toEqual([]);
  });

  it("names its signals neutrally, with no accusation (D34)", () => {
    const account = withSnapshots([-20, 15000], [-14, 23000]);
    expect(JSON.stringify(detectAnomalies(account, AS_OF))).not.toMatch(
      /fraud|fake|faux|certif/iu,
    );
  });
});

describe("SAF-T3 an unreadable follower count raises no signal (SAFT-1, SAFS-1)", () => {
  it.each(UNREADABLE_COUNTS)(
    "followers = %s, at either end of a week, are the signals of a missing statement",
    (value) => {
      const ends = [
        [value, 23000],
        [15000, value],
      ] as const;
      for (const [start, end] of ends) {
        const unreadable = microTech({
          snapshots: [
            ...microTech().snapshots,
            snapshot(-20, start),
            snapshot(-14, end),
          ],
        });
        const missing = microTech({
          snapshots: [
            ...microTech().snapshots,
            snapshot(-20, start === value ? null : start),
            snapshot(-14, end === value ? null : end),
          ],
        });
        const signals = detectAnomalies(unreadable, AS_OF);
        expect(signals).toEqual(detectAnomalies(missing, AS_OF));
        expect(signals.map((signal) => signal.code)).not.toContain(
          "ANOM_SUB_SPIKE",
        );
        expect(computeTrustScore(unreadable, AS_OF)).toEqual(
          computeTrustScore(missing, AS_OF),
        );
      }
    },
  );
});
