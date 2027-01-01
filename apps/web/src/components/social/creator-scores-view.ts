// What the creator's own scores say (docs/mvp/jalons/sah/modele.md §3; D114, D117, D120, D122; EC-SAH-4): the scores as
// the API served them, arranged for the screen and nothing else. No score, no total and no threshold is computed here
// (RG-SC01, RG-SC06): each value is the served one, the maximum of a point is the contract's, and the order is the
// server's. A dimension or a score without a value stays `null` and the screen says « Non calculé » or the status, never 0.
import {
  PERFORMANCE_DIMENSIONS,
  SCORE_ADVICE_MAX,
  SCORED_FORMATS,
  TRUST_COMPONENT_MAXIMA,
  type CompositeScore,
  type CreatorScoreView,
  type ScoreExplanationCode,
} from "@influx/contracts/scoring";
import {
  explanationKeysOf,
  type ServedScore,
} from "@/components/member/ui/score-display-view";

type ScoredFormat = (typeof SCORED_FORMATS)[number];

/** The code that the contrasted notice says in place of the list (modele §4, D122). */
const CONTRASTED_CODE = "perf.global.contrasted";
const CONTRASTED_KEY = `scores.code.${CONTRASTED_CODE}`;

/** A score and the keys (relative to `creatorSearch`) of the codes that explain it, in the served order. */
export type ScoreBlock = {
  score: ServedScore;
  explanationKeys: string[];
};

export type DimensionRow = {
  /** `d1` to `d4`. */
  dimension: string;
  /** Key relative to `creatorProfile`. */
  labelKey: string;
  /** The served value, or `null`: « Non calculé ». */
  value: number | null;
};

export type FormatRow = {
  format: ScoredFormat;
  /** Key relative to `creatorProfile`. */
  labelKey: string;
  score: ServedScore;
  dimensions: DimensionRow[];
};

export type PointRow = {
  /** `t1` to `t6`. */
  component: string;
  /** Key relative to `creatorProfile`. */
  labelKey: string;
  points: number;
  max: number;
};

export type NetworkScoresView = {
  network: string;
  trust: ScoreBlock;
  performance: ScoreBlock;
  formats: FormatRow[];
  points: PointRow[];
  /** Keys relative to `creatorProfile`, at most `SCORE_ADVICE_MAX`, in the order of priority served. */
  adviceKeys: string[];
};

export type CompositeView = {
  score: ServedScore;
  /** The codes except the contrasted one when the disparity is said by its own notice. */
  explanationKeys: string[];
  /** Key (relative to `creatorSearch`) of the notice of a disparity; null when the networks agree. */
  disparityKey: string | null;
};

export type CreatorScoresView = {
  /** No network holds a score: « Aucun score » (`empty`), never a gauge at zero. */
  isEmpty: boolean;
  networks: NetworkScoresView[];
  /** Shown after the networks, never in place of them (D122); null when the API serves none. */
  composite: CompositeView | null;
};

type ServedNetworkScore = CreatorScoreView["networks"][number];

const POINT_COMPONENTS = ["t1", "t2", "t3", "t4", "t5", "t6"] as const;

function servedScoreOf(score: {
  status: ServedScore["status"];
  value: number | null;
  confidence: NonNullable<ServedScore["confidence"]>;
  periodStart: string;
  periodEnd: string;
}): ServedScore {
  return {
    status: score.status,
    value: score.value,
    confidence: score.confidence,
    periodStart: score.periodStart,
    periodEnd: score.periodEnd,
  };
}

/** A Trust or Performance score of a network as served, and the keys of its codes in the served order. */
export function scoreBlockOf(score: {
  status: ServedScore["status"];
  value: number | null;
  confidence: NonNullable<ServedScore["confidence"]>;
  periodStart: string;
  periodEnd: string;
  codes: readonly ScoreExplanationCode[];
}): ScoreBlock {
  return {
    score: servedScoreOf(score),
    explanationKeys: explanationKeysOf(score.codes),
  };
}

function formatRowsOf(network: ServedNetworkScore): FormatRow[] {
  return network.formats.map((format) => ({
    format: format.format,
    labelKey: `scores.format.${format.format}`,
    // a format carries neither a confidence nor a period: the gauge joins none
    score: { status: format.status, value: format.value },
    dimensions: PERFORMANCE_DIMENSIONS.map((dimension) => ({
      dimension,
      labelKey: `scores.dimension.${dimension}`,
      value: format.dimensions[dimension],
    })),
  }));
}

function pointRowsOf(network: ServedNetworkScore): PointRow[] {
  return POINT_COMPONENTS.map((component) => ({
    component,
    labelKey: `scores.points.${component}`,
    points: network.trustPoints[component],
    max: TRUST_COMPONENT_MAXIMA[component],
  }));
}

function networkViewOf(network: ServedNetworkScore): NetworkScoresView {
  return {
    network: network.network,
    trust: scoreBlockOf(network.trust),
    performance: scoreBlockOf(network.performance),
    formats: formatRowsOf(network),
    points: pointRowsOf(network),
    // the code is « advice.x »: its text is at `scores.advice.x`
    adviceKeys: network.advice
      .slice(0, SCORE_ADVICE_MAX)
      .map((code) => `scores.${code}`),
  };
}

export function compositeViewOf(composite: CompositeScore): CompositeView {
  const keys = explanationKeysOf(composite.codes);
  return {
    score: servedScoreOf(composite),
    explanationKeys: composite.disparity
      ? keys.filter((key) => key !== CONTRASTED_KEY)
      : keys,
    disparityKey: composite.disparity ? CONTRASTED_KEY : null,
  };
}

/** The creator's scores as served, for the screen: networks in the served order, the composite after them. */
export function creatorScoresViewOf(view: CreatorScoreView): CreatorScoresView {
  return {
    isEmpty: view.networks.length === 0,
    networks: view.networks.map(networkViewOf),
    composite: view.composite === null ? null : compositeViewOf(view.composite),
  };
}
