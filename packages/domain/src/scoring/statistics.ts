// Plain statistics of the engine: personal quantiles are linear, at position h = (M - 1) p
// (modele §3). No weight lives here.
import { SCORING_WEIGHTS } from "./weights.ts";

/** The quantile of probability `p` in [0, 1] of the values, or `null` without any value. */
export function quantileOf(
  values: readonly number[],
  probability: number,
): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const position = (sorted.length - 1) * probability;
  const lowerIndex = Math.floor(position);
  const upperIndex = Math.ceil(position);
  const lower = sorted[lowerIndex];
  const upper = sorted[upperIndex];
  if (lower === undefined || upper === undefined) return null;
  return lower + (upper - lower) * (position - lowerIndex);
}

export function medianOf(values: readonly number[]): number | null {
  return quantileOf(values, SCORING_WEIGHTS.statistics.medianProbability);
}

/** The inter-quartile range P75 - P25 of the values, or `null` without any value. */
export function interquartileRangeOf(values: readonly number[]): number | null {
  const lower = quantileOf(
    values,
    SCORING_WEIGHTS.statistics.lowerQuartileProbability,
  );
  const upper = quantileOf(
    values,
    SCORING_WEIGHTS.statistics.upperQuartileProbability,
  );
  return lower === null || upper === null ? null : upper - lower;
}
