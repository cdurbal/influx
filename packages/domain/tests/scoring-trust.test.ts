import { describe, expect, it } from "vitest";
import {
  computeTrustScore,
  SCORING_WEIGHTS,
  type ScoringAccount,
  type ScoringCohorts,
} from "../src/scoring/index.ts";
import {
  AS_OF,
  at,
  baseAccount,
  content,
  isScoreValue,
  megaDeclared,
  microTech,
  nanoShorts,
  snapshot,
  thinCatalogue,
  UNREADABLE_CASES,
  withCount,
} from "./support/scoring-accounts.ts";

const trust = (account: ScoringAccount) => computeTrustScore(account, AS_OF);
const parts = (account: ScoringAccount) =>
  Object.values(trust(account).components);

const withDays = (
  account: ScoringAccount,
  ...offsets: number[]
): ScoringAccount => ({
  ...account,
  snapshots: offsets.map((offset) => snapshot(offset, 1000)),
});

describe("SAF-T2 the Trust Score (05 §2, D120, CA-SC01, CA-SC03)", () => {
  it("P1: 30+20+15+15+10+10 = 100, computed, high", () => {
    const result = trust(microTech());
    expect(parts(microTech())).toEqual([30, 20, 15, 15, 10, 10]);
    expect(result).toMatchObject({
      value: 100,
      status: "computed",
      confidence: "high",
    });
    expect(result.formulaVersion).toBe("trust-v1.0");
    expect(result.integrityCold).toBe(false);
    expect(result.signals).toEqual([]);
  });

  it("P2: a declared figure 45 % above the observed one costs the whole of T4: 85, computed, high", () => {
    const result = trust(megaDeclared());
    expect(parts(megaDeclared())).toEqual([30, 20, 15, 0, 10, 10]);
    expect(result).toMatchObject({
      value: 85,
      status: "computed",
      confidence: "high",
    });
  });

  it("P3: connected yesterday without Analytics is 85, partial, medium, with a neutral T6 of 7", () => {
    const result = trust(nanoShorts());
    expect(parts(nanoShorts())).toEqual([30, 15, 15, 15, 3, 7]);
    expect(result).toMatchObject({
      value: 85,
      status: "partial",
      confidence: "medium",
    });
    expect(result.integrityCold).toBe(true);
  });

  it("P5 (CA-SC01): 30+15+15+15+10+7 = 92, computed, high", () => {
    const result = trust(thinCatalogue());
    expect(parts(thinCatalogue())).toEqual([30, 15, 15, 15, 10, 7]);
    expect(result).toMatchObject({
      value: 92,
      status: "computed",
      confidence: "high",
    });
  });

  it("P4: no privacy or consent input exists, so the same account has one score, 100", () => {
    const keys = Object.keys(microTech());
    expect(keys.join(" ")).not.toMatch(/consent|demograph|privacy/iu);
    expect(trust(microTech())).toEqual(trust(microTech()));
    expect(trust(microTech()).value).toBe(100);
  });

  it("CA-SC03: an open spike costs 4 points (96) and a benign one costs none (100)", () => {
    const spiked = microTech({
      snapshots: [
        ...microTech().snapshots,
        snapshot(-20, 15000),
        snapshot(-14, 23000),
      ],
    });
    expect(trust(spiked)).toMatchObject({ value: 96, requiresReview: true });
    expect(trust(spiked).components.t6).toBe(6);
    const benign = { ...spiked, benignKeys: ["ANOM_SUB_SPIKE:2026-12-18"] };
    expect(trust(benign)).toMatchObject({ value: 100, requiresReview: false });
    expect(trust(benign).signals[0]?.reviewState).toBe("reviewed_benign");
  });

  it("D120: an account with no proof of ownership is unverified, never 0/100", () => {
    const result = trust(baseAccount({ connection: null }));
    expect(result).toMatchObject({
      value: null,
      status: "unverified",
      confidence: "none",
    });
  });

  it("D120: a suspended or vanished account is unverified whatever its history", () => {
    for (const status of [
      "suspended_by_admin",
      "external_unavailable",
    ] as const) {
      const account = microTech({
        connection: {
          status,
          connectedAt: at(-120),
          statusSince: at(-3),
          analyticsGranted: true,
        },
      });
      expect(trust(account), status).toMatchObject({
        value: null,
        status: "unverified",
      });
      expect(trust(account).components.t1).toBe(0);
    }
  });

  it("T1: reauth_required for less than 14 days still counts 20, from 14 days it is 12 and stale", () => {
    const reauth = (since: number) =>
      microTech({
        connection: {
          status: "reauth_required",
          connectedAt: at(-120),
          statusSince: at(since),
          analyticsGranted: true,
        },
      });
    expect(trust(reauth(-13)).components.t1).toBe(20);
    expect(trust(reauth(-13)).status).toBe("computed");
    expect(trust(reauth(-14)).components.t1).toBe(12);
    expect(trust(reauth(-14))).toMatchObject({
      status: "stale",
      confidence: "low",
    });
  });

  it("T1: a disconnected or revoked account keeps 12 only with an official statement under 90 days old", () => {
    for (const status of ["disconnected", "revoked"] as const) {
      const lapsed = (account: ScoringAccount): ScoringAccount => ({
        ...account,
        connection: {
          status,
          connectedAt: at(-120),
          statusSince: at(-5),
          analyticsGranted: true,
        },
      });
      expect(trust(lapsed(microTech())).components.t1, status).toBe(12);
      expect(trust(lapsed(withDays(microTech(), -200))), status).toMatchObject({
        value: null,
        status: "unverified",
      });
    }
  });

  it("T1/T2: partial_scopes is 30 but Data only is 15 for T2", () => {
    const account = microTech({
      connection: {
        status: "partial_scopes",
        connectedAt: at(-120),
        statusSince: at(-120),
        analyticsGranted: false,
      },
    });
    expect(trust(account).components.t1).toBe(30);
    expect(trust(account).components.t2).toBe(15);
  });

  it("T1/T2: manual badges alone give 18 and 12: computed, medium; without the audience badge: partial, low", () => {
    const base = baseAccount({
      connection: null,
      snapshots: [snapshot(-3, 9000, "agent_observed")],
    });
    const account = {
      ...base,
      badges: [
        { level: "account_verified", state: "active", verifiedAt: at(-10) },
        {
          level: "audience_verified",
          state: "to_refresh",
          verifiedAt: at(-10),
        },
      ],
    } satisfies ScoringAccount;
    expect(trust(account)).toMatchObject({
      status: "computed",
      confidence: "medium",
    });
    expect(trust(account).components).toMatchObject({ t1: 18, t2: 12, t3: 15 });
    expect(
      trust({ ...account, badges: account.badges.slice(0, 1) }),
    ).toMatchObject({
      status: "partial",
      confidence: "low",
    });
  });

  it("T1: an expired or revoked badge proves nothing", () => {
    const account = baseAccount({
      connection: null,
      badges: [
        { level: "account_verified", state: "expired", verifiedAt: at(-400) },
      ],
    });
    expect(trust(account).value).toBeNull();
  });

  it("T3: the age of the last verified statement steps 15, 12, 7, 3, 0 at 7, 30, 60, 90 days", () => {
    const points = (age: number) =>
      trust(withDays(microTech(), -age)).components.t3;
    expect([points(0), points(7), points(8), points(30), points(31)]).toEqual([
      15, 15, 12, 12, 7,
    ]);
    expect([points(60), points(61), points(90), points(91)]).toEqual([
      7, 3, 3, 0,
    ]);
  });

  it("T3: a declared statement never counts as verified", () => {
    const account = microTech({ snapshots: [snapshot(-1, 18500, "declared")] });
    expect(trust(account).components.t3).toBe(0);
    expect(trust(account).components.t5).toBe(0);
  });

  it("marks a connected account whose last statement is over 90 days old stale, low", () => {
    const result = trust(withDays(microTech(), -200, -150, -100, -95));
    expect(result).toMatchObject({ status: "stale", confidence: "low" });
    expect(result.components.t3).toBe(0);
    expect(result.value).not.toBeNull();
  });

  it("T4: gaps up to 10, 20 and 30 % give 15, 11, 6 and beyond 0, on a fresh check", () => {
    const gap = (declared: number) =>
      trust(
        microTech({
          checks: [
            {
              checkedAt: at(-10),
              declared: { followers: declared, averageComments: null },
              official: { followers: 1000, averageComments: null },
            },
          ],
        }),
      ).components.t4;
    expect([
      gap(1100),
      gap(1101),
      gap(1200),
      gap(1201),
      gap(1300),
      gap(1301),
    ]).toEqual([15, 11, 11, 6, 6, 0]);
    expect(gap(500)).toBe(0);
  });

  it("T4: the largest gap over the comparable figures counts", () => {
    const account = microTech({
      checks: [
        {
          checkedAt: at(-10),
          declared: { followers: 1000, averageComments: 150 },
          official: { followers: 1000, averageComments: 100 },
        },
      ],
    });
    expect(trust(account).components.t4).toBe(0);
  });

  it("T4: a check with no declared figure keeps 15, a declaration with nothing observed gets 0", () => {
    const check = (declared: number | null, official: number | null) =>
      trust(
        microTech({
          checks: [
            {
              checkedAt: at(-10),
              declared:
                declared === null
                  ? null
                  : { followers: declared, averageComments: null },
              official:
                official === null
                  ? null
                  : { followers: official, averageComments: null },
            },
          ],
        }),
      ).components.t4;
    expect(check(null, 1000)).toBe(15);
    expect(check(1000, null)).toBe(0);
  });

  it("T4: on an active connection a penalty climbs one step at 90 days, then one per 30 days (EC-SAF-2)", () => {
    const aged = (age: number) =>
      trust(
        megaDeclared({
          checks: [
            {
              checkedAt: at(-age),
              declared: { followers: 942500, averageComments: null },
              official: { followers: 650000, averageComments: null },
            },
          ],
        }),
      ).components.t4;
    expect([
      aged(60),
      aged(89),
      aged(90),
      aged(119),
      aged(120),
      aged(150),
      aged(400),
    ]).toEqual([0, 0, 6, 6, 11, 15, 15]);
  });

  it("T4: without any check, observed data gives 15 and no data at all gives 0", () => {
    expect(trust(microTech()).components.t4).toBe(15);
    expect(trust(baseAccount()).components.t4).toBe(0);
  });

  it("T5: 3 for one statement, 6 from 30 days with two a week apart, 10 from 90 days with four 14 days apart", () => {
    const depth = (...offsets: number[]) =>
      trust(withDays(microTech(), ...offsets)).components.t5;
    expect(depth(-2)).toBe(3);
    expect(depth(-40, -2)).toBe(6);
    expect(depth(-40, -36)).toBe(3);
    expect(depth(-100, -80, -60, -40, -20)).toBe(10);
    expect(depth(-100, -95, -90, -85, -2)).toBe(6);
    expect(depth()).toBe(0);
  });

  it("T5 bounds: the first statement at 29 days gives 3 and at 30 days 6, at 89 days 6 and at 90 days 10", () => {
    const depth = (...offsets: number[]) =>
      trust(withDays(microTech(), ...offsets)).components.t5;
    const { deep, established, initial } = SCORING_WEIGHTS.trust.t5;
    expect(established.minHistoryDays).toBe(30);
    expect(deep.minHistoryDays).toBe(90);
    expect(depth(-29, -22)).toBe(initial);
    expect(depth(-30, -23)).toBe(established.points);
    expect(depth(-89, -75, -61, -47)).toBe(established.points);
    expect(depth(-90, -76, -62, -48)).toBe(deep.points);
  });

  it("T6: a history under 30 days or under 5 contents scores the neutral 7, never 0 nor 10", () => {
    expect(trust(nanoShorts()).components.t6).toBe(7);
    expect(trust(thinCatalogue()).components.t6).toBe(7);
    expect(trust(microTech()).components.t6).toBe(10);
  });

  it("clamps the total to 100 and keeps whole numbers", () => {
    const result = trust(microTech());
    expect(Number.isInteger(result.value)).toBe(true);
    expect(result.value).toBeLessThanOrEqual(100);
    expect(Object.keys(result.components)).toEqual([
      "t1",
      "t2",
      "t3",
      "t4",
      "t5",
      "t6",
    ]);
  });

  it("is deterministic, ignores the order of its inputs and never modifies them", () => {
    const account = microTech();
    const before = JSON.stringify(account);
    const reversed = {
      ...account,
      snapshots: [...account.snapshots].reverse(),
      contents: [...account.contents].reverse(),
    };
    expect(trust(account)).toEqual(trust(reversed));
    expect(JSON.stringify(account)).toBe(before);
  });

  it("carries the audit trail: version, reference period and day of the calculation", () => {
    const result = trust(microTech());
    expect(result).toMatchObject({
      formulaVersion: "trust-v1.0",
      asOf: AS_OF,
      periodStart: "2026-07-05",
      periodEnd: AS_OF,
    });
  });

  it("ignores a statement dated after the day of the calculation", () => {
    const future = microTech({
      snapshots: [snapshot(5, 99999), ...microTech().snapshots],
    });
    expect(trust(future)).toEqual(trust(microTech()));
  });

  it("never counts a private, excluded or hidden content toward the history of T6", () => {
    const hidden = nanoShorts().contents.map((entry) => ({
      ...entry,
      isPublic: false,
    }));
    const account = microTech({
      contents: [...hidden, content("x", -10, 5000)],
    });
    expect(trust(account).components.t6).toBe(7);
  });
});

/** Peer groups wide enough for P1, so that the outlier search of T6 reads every interaction. */
const PEERS: ScoringCohorts = {
  samples: (
    [
      ["engagement", "likes+comments+shares", 0.02, 0.1],
      ["comment_ratio", "comments", 0.001, 0.01],
    ] as const
  ).map(([metric, signature, low, high]) => ({
    network: "youtube",
    format: "long_video",
    tier: "micro",
    topic: "tech",
    metric,
    signature,
    values: Array.from(
      { length: 30 },
      (_, index) => low + ((high - low) * index) / 29,
    ),
  })),
  priors: [],
};

describe("SAF-T2 an unreadable count is a missing figure, never a zero (SAFT-1, SAFS-1)", () => {
  it.each(UNREADABLE_CASES)(
    "%s = %s gives the Trust Score of the missing figure",
    (field, value) => {
      const missing = computeTrustScore(withCount(field, null), AS_OF, PEERS);
      const result = computeTrustScore(withCount(field, value), AS_OF, PEERS);
      expect(isScoreValue(result.value)).toBe(true);
      const known = new Set(missing.signals.map((signal) => signal.code));
      expect(
        result.signals.filter((signal) => !known.has(signal.code)),
      ).toEqual([]);
      expect(result).toEqual(missing);
    },
  );
});
