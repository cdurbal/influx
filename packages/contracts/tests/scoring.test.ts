// SAF-T10: the response contracts of the Trust Score and the Performance Score (archives/jalons/saf/modele.md
// §7; D114, D117, D120, D122, D34). Layer A refuses every raw field and every unknown key.
import { describe, expect, it } from "vitest";
import { z } from "../src/zod.ts";
import {
  ANOMALY_CODES,
  SCORE_ADVICE_CODES,
  SCORE_EXPLANATION_CODES,
  TRUST_COMPONENT_MAXIMA,
  backofficeScoreViewSchema,
  creatorScoreViewSchema,
  layerAScoreSchema,
  layerIScoreSchema,
} from "../src/scoring.ts";

function propertyNames(node: unknown): string[] {
  if (Array.isArray(node)) return node.flatMap(propertyNames);
  if (node === null || typeof node !== "object") return [];
  return Object.entries(node).flatMap(([key, value]) =>
    key === "properties" && value !== null && typeof value === "object"
      ? [...Object.keys(value), ...Object.values(value).flatMap(propertyNames)]
      : propertyNames(value),
  );
}

const PERIOD = {
  periodStart: "2026-09-02",
  periodEnd: "2026-12-01",
  asOf: "2026-12-01",
};

const TRUST = {
  status: "computed" as const,
  value: 82,
  confidence: "high" as const,
  formulaVersion: "trust-v1.0" as const,
  ...PERIOD,
  codes: [
    "trust.ownership.official",
    "trust.data.api_full",
    "trust.history.building",
  ],
};

const PERFORMANCE = {
  status: "computed" as const,
  value: 64,
  confidence: "medium" as const,
  formulaVersion: "perf-v1.0" as const,
  ...PERIOD,
  codes: [
    "perf.visibility.strong_vs_peers",
    "perf.engagement.in_line_with_peers",
    "perf.regularity.variable",
    "perf.progression.stable",
  ],
};

const COMPOSITE = {
  status: "computed" as const,
  value: 58,
  confidence: "medium" as const,
  formulaVersion: "perf-v1.0" as const,
  ...PERIOD,
  codes: ["perf.global.weighted", "perf.global.contrasted"],
  disparity: true,
};

const LAYER_A_NETWORK = {
  network: "youtube" as const,
  trust: TRUST,
  performance: PERFORMANCE,
};

const LAYER_A = {
  networks: [
    LAYER_A_NETWORK,
    { ...LAYER_A_NETWORK, network: "instagram" as const },
  ],
  composite: COMPOSITE,
};

const FORMAT = {
  format: "long_video" as const,
  status: "computed" as const,
  value: 64,
  dimensions: { d1: 75, d2: 52, d3: 61, d4: null },
};

const LAYER_I_NETWORK = { ...LAYER_A_NETWORK, formats: [FORMAT] };

const CREATOR_NETWORK = {
  ...LAYER_I_NETWORK,
  trustPoints: { t1: 30, t2: 20, t3: 15, t4: 10, t5: 4, t6: 3 },
  advice: ["advice.align_declared_figures", "advice.publish_regularly"],
};

const BACKOFFICE_NETWORK = {
  ...CREATOR_NETWORK,
  formats: [
    {
      ...FORMAT,
      contentCount: 14,
      windowDays: 90,
      cohortLevel: "cross_topic" as const,
      priorVersion: null,
      signature: "likes+comments",
    },
  ],
  signals: [
    {
      code: "ANOM_SUB_SPIKE" as const,
      windowStart: "2026-10-01",
      windowEnd: "2026-10-03",
      deduction: 4,
      reviewState: "open" as const,
      requiresReview: true,
    },
  ],
};

const withNetwork = (network: Record<string, unknown>) => ({
  networks: [network],
  composite: null,
});

/** The raw fields Layer A never carries (D114: no follower, view, rate, handle or URL; D78). */
const RAW_FIELDS = [
  "followers",
  "subscribers",
  "views",
  "engagementRate",
  "rate",
  "handle",
  "url",
  "displayName",
  "amount",
] as const;

describe("the closed lists of the scoring contracts (SAF-T10)", () => {
  it("names no fraud, no fake follower and no certification (D34)", () => {
    const words = [
      ...SCORE_EXPLANATION_CODES,
      ...SCORE_ADVICE_CODES,
      ...ANOMALY_CODES,
    ].join(" ");
    expect(words).not.toMatch(/fraud|fake|faux|certif|bot/i);
    expect(
      Object.values(TRUST_COMPONENT_MAXIMA).reduce((a, b) => a + b, 0),
    ).toBe(100);
  });
});

describe("Layer A (SAF-T10; D114, D117, RG-SC04)", () => {
  it("accepts two networks and their composite", () => {
    expect(layerAScoreSchema.parse(LAYER_A)).toEqual(LAYER_A);
  });

  it.each(RAW_FIELDS)("refuses the raw field %s on a network", (field) => {
    expect(
      layerAScoreSchema.safeParse(
        withNetwork({ ...LAYER_A_NETWORK, [field]: 1200 }),
      ).success,
    ).toBe(false);
  });

  it.each(RAW_FIELDS)("refuses the raw field %s inside a score", (field) => {
    expect(
      layerAScoreSchema.safeParse(
        withNetwork({ ...LAYER_A_NETWORK, trust: { ...TRUST, [field]: 1 } }),
      ).success,
    ).toBe(false);
  });

  it("refuses an unknown key at every level", () => {
    expect(
      layerAScoreSchema.safeParse({ ...LAYER_A, unknown: true }).success,
    ).toBe(false);
    expect(
      layerAScoreSchema.safeParse(
        withNetwork({ ...LAYER_A_NETWORK, unknown: true }),
      ).success,
    ).toBe(false);
    expect(
      layerAScoreSchema.safeParse({
        ...LAYER_A,
        composite: { ...COMPOSITE, unknown: true },
      }).success,
    ).toBe(false);
  });

  it("refuses what belongs to Layer I, the creator or the back office", () => {
    for (const network of [
      LAYER_I_NETWORK,
      { ...LAYER_A_NETWORK, trustPoints: CREATOR_NETWORK.trustPoints },
      { ...LAYER_A_NETWORK, advice: [] },
      { ...LAYER_A_NETWORK, signals: [] },
    ]) {
      expect(layerAScoreSchema.safeParse(withNetwork(network)).success).toBe(
        false,
      );
    }
  });

  it("publishes no property name of a raw figure, a handle or a URL", () => {
    const names = propertyNames(z.toJSONSchema(layerAScoreSchema));
    expect(names).toContain("codes");
    for (const name of names) {
      expect(name).not.toMatch(
        /follower|subscriber|view|rate|handle|url|name|amount|signal|point/i,
      );
    }
  });

  it("keeps a value a whole number from 0 to 100", () => {
    for (const value of [64.5, -1, 101]) {
      expect(
        layerAScoreSchema.safeParse(
          withNetwork({
            ...LAYER_A_NETWORK,
            performance: { ...PERFORMANCE, value },
          }),
        ).success,
      ).toBe(false);
    }
  });

  it("gives an unverified account no value, never 0/100 (D120)", () => {
    const unverified = {
      ...TRUST,
      status: "unverified",
      confidence: "none",
      codes: ["trust.ownership.not_verified", "trust.data.declared_only"],
    };
    expect(
      layerAScoreSchema.safeParse(
        withNetwork({
          ...LAYER_A_NETWORK,
          trust: { ...unverified, value: null },
        }),
      ).success,
    ).toBe(true);
    expect(
      layerAScoreSchema.safeParse(
        withNetwork({ ...LAYER_A_NETWORK, trust: { ...unverified, value: 0 } }),
      ).success,
    ).toBe(false);
    expect(
      layerAScoreSchema.safeParse(
        withNetwork({ ...LAYER_A_NETWORK, trust: { ...TRUST, value: null } }),
      ).success,
    ).toBe(false);
  });

  it("gives insufficient data no value, and keeps that status to performance", () => {
    const insufficient = {
      ...PERFORMANCE,
      status: "insufficient_data",
      value: null,
      confidence: "none",
      codes: [
        "perf.data.insufficient_history",
        "perf.data.more_publications_needed",
      ],
    };
    expect(
      layerAScoreSchema.safeParse(
        withNetwork({ ...LAYER_A_NETWORK, performance: insufficient }),
      ).success,
    ).toBe(true);
    expect(
      layerAScoreSchema.safeParse(
        withNetwork({
          ...LAYER_A_NETWORK,
          trust: { ...TRUST, status: "insufficient_data", value: null },
        }),
      ).success,
    ).toBe(false);
  });

  it("holds 2 to 4 unique codes of the score's own family", () => {
    const refused = [
      ["trust.ownership.official"],
      [...TRUST.codes, "trust.consistency.gap", "trust.freshness.current"],
      ["trust.ownership.official", "trust.ownership.official"],
      ["trust.ownership.official", "perf.visibility.below_peers"],
      ["trust.ownership.official", "trust.data.free_text"],
    ];
    for (const codes of refused) {
      expect(
        layerAScoreSchema.safeParse(
          withNetwork({ ...LAYER_A_NETWORK, trust: { ...TRUST, codes } }),
        ).success,
      ).toBe(false);
    }
    expect(
      layerAScoreSchema.safeParse(
        withNetwork({
          ...LAYER_A_NETWORK,
          performance: {
            ...PERFORMANCE,
            codes: ["perf.global.weighted", "perf.global.consistent"],
          },
        }),
      ).success,
    ).toBe(false);
  });

  it("keeps the formula versions and one entry per network", () => {
    expect(
      layerAScoreSchema.safeParse(
        withNetwork({
          ...LAYER_A_NETWORK,
          trust: { ...TRUST, formulaVersion: "perf-v1.0" },
        }),
      ).success,
    ).toBe(false);
    expect(
      layerAScoreSchema.safeParse({
        networks: [LAYER_A_NETWORK, LAYER_A_NETWORK],
        composite: null,
      }).success,
    ).toBe(false);
  });

  it("holds the composite to computed, perf.global codes and a disparity flag (D122)", () => {
    expect(
      layerAScoreSchema.safeParse({ ...LAYER_A, composite: null }).success,
    ).toBe(true);
    for (const composite of [
      Object.fromEntries(
        Object.entries(COMPOSITE).filter(([key]) => key !== "disparity"),
      ),
      { ...COMPOSITE, value: null },
      { ...COMPOSITE, status: "partial" },
      {
        ...COMPOSITE,
        codes: ["perf.global.weighted", "perf.data.insufficient_history"],
      },
    ]) {
      expect(
        layerAScoreSchema.safeParse({ ...LAYER_A, composite }).success,
      ).toBe(false);
    }
  });
});

describe("Layer I, the creator view and the back office view (SAF-T10)", () => {
  it("adds the detail per format to Layer I, one entry per format", () => {
    expect(
      layerIScoreSchema.safeParse(withNetwork(LAYER_I_NETWORK)).success,
    ).toBe(true);
    expect(
      layerIScoreSchema.safeParse(
        withNetwork({ ...LAYER_I_NETWORK, formats: [FORMAT, FORMAT] }),
      ).success,
    ).toBe(false);
    expect(
      layerIScoreSchema.safeParse(
        withNetwork({
          ...LAYER_I_NETWORK,
          formats: [
            { ...FORMAT, dimensions: { ...FORMAT.dimensions, d1: 120 } },
          ],
        }),
      ).success,
    ).toBe(false);
    expect(
      layerIScoreSchema.safeParse(
        withNetwork({ ...LAYER_I_NETWORK, formats: [{ ...FORMAT, views: 9 }] }),
      ).success,
    ).toBe(false);
    expect(
      layerIScoreSchema.safeParse(withNetwork(CREATOR_NETWORK)).success,
    ).toBe(false);
  });

  it("gives the creator T1 to T6 within their maxima and at most 3 pieces of advice", () => {
    expect(
      creatorScoreViewSchema.safeParse(withNetwork(CREATOR_NETWORK)).success,
    ).toBe(true);
    expect(
      creatorScoreViewSchema.safeParse(
        withNetwork({
          ...CREATOR_NETWORK,
          trustPoints: { ...CREATOR_NETWORK.trustPoints, t1: 31 },
        }),
      ).success,
    ).toBe(false);
    expect(
      creatorScoreViewSchema.safeParse(
        withNetwork({
          ...CREATOR_NETWORK,
          advice: SCORE_ADVICE_CODES.slice(0, 4),
        }),
      ).success,
    ).toBe(false);
    expect(
      creatorScoreViewSchema.safeParse(
        withNetwork({
          ...CREATOR_NETWORK,
          signals: BACKOFFICE_NETWORK.signals,
        }),
      ).success,
    ).toBe(false);
  });

  it("gives the back office the signals of T6 and the provenance of each format", () => {
    expect(
      backofficeScoreViewSchema.safeParse(withNetwork(BACKOFFICE_NETWORK))
        .success,
    ).toBe(true);
    const [signal] = BACKOFFICE_NETWORK.signals;
    for (const signals of [
      [{ ...signal, reviewState: "dismissed" }],
      [{ ...signal, code: "ANOM_FAKE_FOLLOWERS" }],
      [{ ...signal, deduction: 11 }],
      [{ ...signal, accountHandle: "@x" }],
    ]) {
      expect(
        backofficeScoreViewSchema.safeParse(
          withNetwork({ ...BACKOFFICE_NETWORK, signals }),
        ).success,
      ).toBe(false);
    }
    expect(
      backofficeScoreViewSchema.safeParse(
        withNetwork({
          ...BACKOFFICE_NETWORK,
          formats: [
            { ...BACKOFFICE_NETWORK.formats[0], cohortLevel: "nearby" },
          ],
        }),
      ).success,
    ).toBe(false);
  });
});
