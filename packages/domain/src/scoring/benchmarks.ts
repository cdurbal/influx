// Peer groups (05 §3.3, archives/jalons/saf/modele.md §3): the three-level fallback ladder, the linear
// interpolation of a prior curve, the empirical rank and the winsorisation of an activation ratio.
// `N_min`, the anchor probabilities, the winsorisation probability and the extrapolation constants
// are read from `weights.ts`; nothing here is a weight. A malformed cohort is never accepted in
// silence: it raises a typed error, and a cohort that is too small falls back one level.
import { SCORING_WEIGHTS } from "./weights.ts";
import {
  ALL_TOPICS,
  type AudienceTier,
  type ConnectionStatus,
  type CohortMetric,
  type CohortPrior,
  type CohortSample,
  type ScoredFormat,
  type ScoringNetwork,
} from "./types.ts";

export type BenchmarkErrorCode =
  "empty_sample" | "invalid_sample" | "invalid_anchors" | "invalid_value";

/** Raised on data the engine refuses to read as a cohort (empty, not finite, not monotone). */
export class ScoringBenchmarkError extends Error {
  readonly code: BenchmarkErrorCode;
  constructor(code: BenchmarkErrorCode, message: string) {
    super(message);
    this.name = "ScoringBenchmarkError";
    this.code = code;
  }
}

/** Where the peer group of a metric came from; it feeds the confidence of the result. */
export type CohortSource = "exact" | "cross_topic" | "prior";

export type CohortKey = {
  readonly network: ScoringNetwork;
  readonly format: ScoredFormat;
  readonly tier: AudienceTier;
  readonly topic: string;
  readonly metric: CohortMetric;
  readonly signature: string;
};

export type CohortSelection =
  | {
      readonly source: "exact" | "cross_topic";
      /** The cohort's values, at least `N_min` of them. */
      readonly values: readonly number[];
    }
  | {
      readonly source: "prior";
      readonly anchors: readonly number[];
      readonly version: string;
    };

const anchorCount = (): number =>
  SCORING_WEIGHTS.cohorts.anchorProbabilities.length;

function assertAnchors(anchors: readonly number[]): void {
  if (anchors.length !== anchorCount()) {
    throw new ScoringBenchmarkError(
      "invalid_anchors",
      "A prior curve holds exactly one anchor per probability",
    );
  }
  anchors.forEach((anchor, index) => {
    const previous = anchors[index - 1];
    if (
      !Number.isFinite(anchor) ||
      (previous !== undefined && anchor < previous)
    ) {
      throw new ScoringBenchmarkError(
        "invalid_anchors",
        "Prior anchors must be finite and not decreasing",
      );
    }
  });
}

function assertSample(values: readonly number[]): void {
  if (values.length === 0) {
    throw new ScoringBenchmarkError("empty_sample", "A cohort sample is empty");
  }
  if (!values.every((value) => Number.isFinite(value))) {
    throw new ScoringBenchmarkError(
      "invalid_sample",
      "A cohort sample holds a value that is not finite",
    );
  }
}

function assertValue(value: number): void {
  if (!Number.isFinite(value)) {
    throw new ScoringBenchmarkError(
      "invalid_value",
      "A value to rank must be finite",
    );
  }
}

const sameGroup = (
  candidate: Pick<
    CohortSample,
    "network" | "format" | "tier" | "metric" | "signature"
  >,
  key: CohortKey,
): boolean =>
  candidate.network === key.network &&
  candidate.format === key.format &&
  candidate.tier === key.tier &&
  candidate.metric === key.metric &&
  candidate.signature === key.signature;

function sampleOf(
  samples: readonly CohortSample[],
  key: CohortKey,
  topic: string,
): CohortSample | undefined {
  return samples.find(
    (candidate) =>
      sameGroup(candidate, key) &&
      candidate.topic === topic &&
      candidate.values.length >= SCORING_WEIGHTS.cohorts.minSampleSize,
  );
}

/** The most recent version of the priors of a group (numeric-aware, deterministic). */
function priorOf(
  priors: readonly CohortPrior[],
  key: CohortKey,
): CohortPrior | undefined {
  return priors
    .filter((candidate) => sameGroup(candidate, key))
    .sort((left, right) =>
      right.version.localeCompare(left.version, "en", { numeric: true }),
    )[0];
}

/**
 * The peer group of a metric: the exact `(network, format, tier, topic)` cohort when it holds at
 * least `N_min` values, else the transversal `ALL_TOPICS` one, else the versioned prior curve, else
 * `null` (the metric is then missing, never zero). A selected cohort that is malformed raises.
 */
export function selectCohort(
  key: CohortKey,
  samples: readonly CohortSample[],
  priors: readonly CohortPrior[],
): CohortSelection | null {
  const exact = sampleOf(samples, key, key.topic);
  if (exact !== undefined) {
    assertSample(exact.values);
    return { source: "exact", values: exact.values };
  }
  const transversal = sampleOf(samples, key, ALL_TOPICS);
  if (transversal !== undefined) {
    assertSample(transversal.values);
    return { source: "cross_topic", values: transversal.values };
  }
  const prior = priorOf(priors, key);
  if (prior !== undefined) {
    assertAnchors(prior.anchors);
    return { source: "prior", anchors: prior.anchors, version: prior.version };
  }
  return null;
}

const clampPercent = (percent: number): number =>
  Math.min(100, Math.max(0, percent));

/**
 * The percentile in [0, 100] of `value` on a piecewise-linear prior curve of six anchors. Between
 * two anchors the interpolation is linear; under the first one it runs from the origin; above the
 * last one it climbs at the slope of the last segment, capped at 100. With equal anchors the
 * highest probability wins. The result never decreases when `value` grows.
 */
export function percentileFromPriors(
  value: number,
  anchors: readonly number[],
): number {
  assertValue(value);
  assertAnchors(anchors);
  const probabilities = SCORING_WEIGHTS.cohorts.anchorProbabilities;
  const last = anchors.length - 1;
  const first = anchors[0] as number;
  const top = anchors[last] as number;
  if (value > top) {
    const before = anchors[last - 1] as number;
    if (top === before) return 100;
    const { beyondLastAnchorBase, beyondLastAnchorSpan } =
      SCORING_WEIGHTS.cohorts;
    return clampPercent(
      beyondLastAnchorBase +
        (beyondLastAnchorSpan * (value - top)) / (top - before),
    );
  }
  if (value < first) {
    if (first <= 0) return 0;
    return clampPercent(((probabilities[0] as number) * value) / first);
  }
  let index = last;
  while ((anchors[index] as number) > value) index -= 1;
  const lower = anchors[index] as number;
  const lowerProbability = probabilities[index] as number;
  if (lower === value || index === last) return lowerProbability;
  const upper = anchors[index + 1] as number;
  const upperProbability = probabilities[index + 1] as number;
  return clampPercent(
    lowerProbability +
      ((upperProbability - lowerProbability) * (value - lower)) /
        (upper - lower),
  );
}

/**
 * The empirical percentile of `value` in a sample: `P = 100 (#{v < x} + #{v <= x}) / 2N`, so a tie
 * counts for half. Raises on an empty or non-finite sample.
 */
export function empiricalPercentile(
  value: number,
  sample: readonly number[],
): number {
  assertValue(value);
  assertSample(sample);
  const below = sample.filter((candidate) => candidate < value).length;
  const notAbove = sample.filter((candidate) => candidate <= value).length;
  return (100 * (below + notAbove)) / (2 * sample.length);
}

/** The cap of the winsorisation: the value of rank `ceil(0.99 N)` of the sorted sample. */
export function winsorizationCap(values: readonly number[]): number {
  assertSample(values);
  const sorted = [...values].sort((left, right) => left - right);
  const rank = Math.ceil(
    SCORING_WEIGHTS.cohorts.winsorProbability * sorted.length,
  );
  return sorted[rank - 1] as number;
}

/** The values with the ones above `cap` brought down to it. */
export function winsorize(values: readonly number[], cap: number): number[] {
  return values.map((value) => Math.min(value, cap));
}

/**
 * The percentile of `value` in a selected cohort: empirical rank for a sample (an activation ratio
 * is winsorised at P99, the value included), interpolation for a prior curve.
 */
export function percentileInCohort(
  value: number,
  selection: CohortSelection,
  metric: CohortMetric,
): number {
  if (selection.source === "prior") {
    return percentileFromPriors(value, selection.anchors);
  }
  if (metric !== "activation")
    return empiricalPercentile(value, selection.values);
  const cap = winsorizationCap(selection.values);
  return empiricalPercentile(
    Math.min(value, cap),
    winsorize(selection.values, cap),
  );
}

/** The connection statuses of an active, unsuspended line (the only ones that feed a cohort). */
const ACTIVE_CONNECTIONS: readonly ConnectionStatus[] = [
  "connected",
  "partial_scopes",
];

/**
 * Whether a line may feed the peer groups (05 §3.3): a live connection that is not revoked or
 * suspended, and a current Trust Score of at least `minTrustScore`, so that an unverified or
 * anomalous account never pollutes a benchmark. A missing score (`null`) never qualifies.
 */
export function feedsCohorts(
  trustValue: number | null,
  connectionStatus: ConnectionStatus | null,
): boolean {
  return (
    trustValue !== null &&
    connectionStatus !== null &&
    ACTIVE_CONNECTIONS.includes(connectionStatus) &&
    trustValue >= SCORING_WEIGHTS.cohorts.minTrustScore
  );
}
