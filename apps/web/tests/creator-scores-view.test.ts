// SAH-T5 (docs/mvp/jalons/sah/modele.md §3; EC-SAH-4): what the creator's own scores say. The networks keep the served
// order, a format keeps neither a confidence nor a period, a dimension without a value stays `null` (« Non calculé »),
// the points carry the contract's maximum, the advice is cut at three and holds no counter, and the overall score
// comes after the networks and says its disparity by one notice. Pure module, no browser; nothing here is computed.
import { describe, expect, it } from "vitest";
import {
  SCORE_ADVICE_CODES,
  TRUST_COMPONENT_MAXIMA,
  creatorScoreViewSchema,
  type CreatorScoreView,
} from "@influx/contracts/scoring";
import { creatorScoresViewOf } from "@/components/social/creator-scores-view";

const PERIOD = {
  periodStart: "2026-05-01",
  periodEnd: "2026-05-31",
  asOf: "2026-06-01",
};

type Network = CreatorScoreView["networks"][number];

const network = (code: Network["network"], over: Partial<Network> = {}) =>
  ({
    network: code,
    trust: {
      status: "computed",
      value: 74,
      confidence: "high",
      formulaVersion: "trust-v1.0",
      ...PERIOD,
      codes: ["trust.ownership.official", "trust.data.api_full"],
    },
    performance: {
      status: "computed",
      value: 61,
      confidence: "medium",
      formulaVersion: "perf-v1.0",
      ...PERIOD,
      codes: ["perf.visibility.strong_vs_peers", "perf.regularity.consistent"],
    },
    formats: [
      {
        format: "long_video",
        status: "computed",
        value: 66,
        dimensions: { d1: 70, d2: 60, d3: 64, d4: null },
      },
      {
        format: "short_video",
        status: "insufficient_data",
        value: null,
        dimensions: { d1: null, d2: null, d3: null, d4: null },
      },
    ],
    trustPoints: { t1: 30, t2: 20, t3: 10.5, t4: 8, t5: 4, t6: 2 },
    advice: [],
    ...over,
  }) satisfies Network;

const composite = (disparity: boolean): CreatorScoreView["composite"] => ({
  status: "computed",
  value: 58,
  confidence: "medium",
  formulaVersion: "perf-v1.0",
  ...PERIOD,
  codes: disparity
    ? ["perf.global.weighted", "perf.global.contrasted"]
    : ["perf.global.weighted", "perf.global.consistent"],
  disparity,
});

const served = (
  networks: Network[],
  withComposite: CreatorScoreView["composite"] = null,
): CreatorScoreView =>
  creatorScoreViewSchema.parse({ networks, composite: withComposite });

describe("SAH-T5: the creator's scores as served", () => {
  it("is empty when no network holds a score, and draws no composite", () => {
    const view = creatorScoresViewOf(served([]));
    expect(view).toEqual({ isEmpty: true, networks: [], composite: null });
  });

  it("keeps the networks in the order the API served them", () => {
    const view = creatorScoresViewOf(
      served([network("tiktok"), network("youtube"), network("instagram")]),
    );
    expect(view.isEmpty).toBe(false);
    expect(view.networks.map((entry) => entry.network)).toEqual([
      "tiktok",
      "youtube",
      "instagram",
    ]);
  });

  it("gives Trust and Performance their note, confidence, period and codes in the served order", () => {
    const [entry] = creatorScoresViewOf(served([network("youtube")])).networks;
    expect(entry?.trust.score).toEqual({
      status: "computed",
      value: 74,
      confidence: "high",
      periodStart: "2026-05-01",
      periodEnd: "2026-05-31",
    });
    expect(entry?.trust.explanationKeys).toEqual([
      "scores.code.trust.ownership.official",
      "scores.code.trust.data.api_full",
    ]);
    expect(entry?.performance.score.confidence).toBe("medium");
    expect(entry?.performance.explanationKeys).toEqual([
      "scores.code.perf.visibility.strong_vs_peers",
      "scores.code.perf.regularity.consistent",
    ]);
  });

  it("never turns a score without a value into a zero (D120)", () => {
    const valueless = network("youtube", {
      trust: {
        ...network("youtube").trust,
        status: "unverified",
        value: null,
        confidence: "none",
      },
      performance: {
        ...network("youtube").performance,
        status: "insufficient_data",
        value: null,
        confidence: "none",
      },
    });
    const [entry] = creatorScoresViewOf(served([valueless])).networks;
    expect(entry?.trust.score.value).toBeNull();
    expect(entry?.trust.score.status).toBe("unverified");
    expect(entry?.performance.score.value).toBeNull();
    expect(entry?.performance.score.status).toBe("insufficient_data");
  });

  it("lists the formats in the served order, each without a confidence or a period", () => {
    const [entry] = creatorScoresViewOf(served([network("youtube")])).networks;
    expect(entry?.formats.map((row) => row.format)).toEqual([
      "long_video",
      "short_video",
    ]);
    expect(entry?.formats.map((row) => row.labelKey)).toEqual([
      "scores.format.long_video",
      "scores.format.short_video",
    ]);
    expect(entry?.formats[0]?.score).toEqual({ status: "computed", value: 66 });
    expect(entry?.formats[1]?.score).toEqual({
      status: "insufficient_data",
      value: null,
    });
  });

  it("keeps a dimension that is not computed at null, and the four in order", () => {
    const [entry] = creatorScoresViewOf(served([network("youtube")])).networks;
    expect(entry?.formats[0]?.dimensions).toEqual([
      { dimension: "d1", labelKey: "scores.dimension.d1", value: 70 },
      { dimension: "d2", labelKey: "scores.dimension.d2", value: 60 },
      { dimension: "d3", labelKey: "scores.dimension.d3", value: 64 },
      { dimension: "d4", labelKey: "scores.dimension.d4", value: null },
    ]);
    expect(
      entry?.formats[1]?.dimensions.every((row) => row.value === null),
    ).toBe(true);
  });

  it("writes T1 to T6 on their maximum of the contract, served points untouched", () => {
    const [entry] = creatorScoresViewOf(served([network("youtube")])).networks;
    expect(entry?.points.map((row) => row.component)).toEqual([
      "t1",
      "t2",
      "t3",
      "t4",
      "t5",
      "t6",
    ]);
    expect(entry?.points.map((row) => row.max)).toEqual(
      Object.values(TRUST_COMPONENT_MAXIMA),
    );
    expect(entry?.points.map((row) => row.points)).toEqual([
      30, 20, 10.5, 8, 4, 2,
    ]);
    expect(entry?.points[5]?.labelKey).toBe("scores.points.t6");
  });

  it("gives the advice in the served order, three at most, and none leaves no title", () => {
    const none = creatorScoresViewOf(served([network("youtube")])).networks[0];
    expect(none?.adviceKeys).toEqual([]);
    const three = creatorScoresViewOf(
      served([
        network("youtube", {
          advice: [
            "advice.refresh_data",
            "advice.connect_official_api",
            "advice.publish_regularly",
          ],
        }),
      ]),
    ).networks[0];
    expect(three?.adviceKeys).toEqual([
      "scores.advice.refresh_data",
      "scores.advice.connect_official_api",
      "scores.advice.publish_regularly",
    ]);
  });

  it("reads every advice code at a text key of its own, none carrying a counter (EC-SAH-4)", () => {
    for (const code of SCORE_ADVICE_CODES) {
      const [entry] = creatorScoresViewOf(
        served([network("youtube", { advice: [code] })]),
      ).networks;
      expect(entry?.adviceKeys).toEqual([`scores.${code}`]);
    }
  });

  it("serves the composite after the networks, with no notice when they agree", () => {
    const view = creatorScoresViewOf(
      served([network("youtube"), network("tiktok")], composite(false)),
    );
    expect(view.composite?.score.value).toBe(58);
    expect(view.composite?.disparityKey).toBeNull();
    expect(view.composite?.explanationKeys).toEqual([
      "scores.code.perf.global.weighted",
      "scores.code.perf.global.consistent",
    ]);
  });

  it("says a disparity by one notice and does not repeat its code in the list", () => {
    const view = creatorScoresViewOf(
      served([network("youtube"), network("tiktok")], composite(true)),
    );
    expect(view.composite?.disparityKey).toBe(
      "scores.code.perf.global.contrasted",
    );
    expect(view.composite?.explanationKeys).toEqual([
      "scores.code.perf.global.weighted",
    ]);
  });

  it("shows no composite when the API serves none, whatever the networks", () => {
    const view = creatorScoresViewOf(
      served([network("youtube"), network("tiktok")]),
    );
    expect(view.composite).toBeNull();
  });
});
