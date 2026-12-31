// The multi-network composite Performance Score (docs/social-apis/05 §3.5, archives/jalons/saf/modele.md §5;
// D122). Optional and never in place of the per-network scores: it exists only once two distinct
// networks have a `computed` Performance Score, and the per-network results are handed back as they
// came. Each network weighs `log10(max(followers, 100)) x gamma_conf`, so that a large dormant
// account never crushes the others; the average works on the displayed (rounded) network scores
// (EC-SAF-10). A spread of 20 points or more between the best and the worst network is flagged.
// Pure (RG-SC01): every number comes from `weights.ts` (RG-SC06).
import type { NetworkPerformance } from "./performance.ts";
import {
  CONFIDENCE_LEVELS,
  type ConfidenceLevel,
  type ScoringNetwork,
} from "./types.ts";
import { FORMULA_VERSION, SCORING_WEIGHTS } from "./weights.ts";

const COMPOSITE = SCORING_WEIGHTS.composite;

export type CompositeNetworkInput = {
  readonly network: ScoringNetwork;
  readonly performance: NetworkPerformance;
  /** Followers of the last verified statement of the account, `null` when unknown. */
  readonly followers: number | null;
};

export type CompositeContribution = {
  readonly network: ScoringNetwork;
  /** The displayed score of the network the average used. */
  readonly value: number;
  readonly confidence: ConfidenceLevel;
  /** `w_r = log10(max(followers, 100)) x gamma_conf`. */
  readonly weight: number;
};

export type CompositePerformance = {
  /** Whole number from 0 to 100. */
  readonly value: number;
  readonly status: "computed";
  /** The lowest confidence of the networks used. */
  readonly confidence: ConfidenceLevel;
  /** True when the best and the worst network are at least 20 points apart. */
  readonly disparity: boolean;
  readonly contributions: readonly CompositeContribution[];
  /** Every network given, untouched: the composite never replaces them. */
  readonly networks: readonly CompositeNetworkInput[];
  readonly formulaVersion: typeof FORMULA_VERSION.performance;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly asOf: string;
};

type WeightedConfidence = keyof typeof COMPOSITE.confidenceFactor;

const isWeighted = (level: ConfidenceLevel): level is WeightedConfidence =>
  Object.keys(COMPOSITE.confidenceFactor).some((key) => key === level);

const sum = (values: readonly number[]): number =>
  values.reduce((total, value) => total + value, 0);

/** The weight of a network: sub-linear in its audience, lowered by its confidence. */
export function compositeWeight(
  followers: number | null,
  confidence: WeightedConfidence,
): number {
  const audience =
    followers === null || !Number.isFinite(followers)
      ? COMPOSITE.noFollowersWeight
      : Math.max(followers, COMPOSITE.followersFloor);
  return Math.log10(audience) * COMPOSITE.confidenceFactor[confidence];
}

/**
 * The composite Performance Score of the networks of a creator, or `null` when fewer than two
 * distinct networks are `computed` (a single network is shown under its own name, 05 §3.5). Networks
 * that are `stale`, `partial` or `insufficient_data` take no part in it.
 */
export function computeCompositePerformance(
  networks: readonly CompositeNetworkInput[],
): CompositePerformance | null {
  const contributions: CompositeContribution[] = [];
  const used: CompositeNetworkInput[] = [];
  for (const entry of networks) {
    const { performance } = entry;
    if (performance.status !== "computed" || performance.value === null) {
      continue;
    }
    if (!isWeighted(performance.confidence)) continue;
    used.push(entry);
    contributions.push({
      network: entry.network,
      value: performance.value,
      confidence: performance.confidence,
      weight: compositeWeight(entry.followers, performance.confidence),
    });
  }
  const distinct = new Set(contributions.map((entry) => entry.network));
  const total = sum(contributions.map((entry) => entry.weight));
  if (distinct.size < COMPOSITE.minNetworks || total <= 0) return null;

  const values = contributions.map((entry) => entry.value);
  const score =
    sum(contributions.map((entry) => entry.weight * entry.value)) / total;
  // Last gate: a composite that is not a finite number does not exist.
  if (!Number.isFinite(score)) return null;
  const ranks = contributions.map((entry) =>
    CONFIDENCE_LEVELS.indexOf(entry.confidence),
  );
  const starts = used.map((entry) => entry.performance.periodStart).sort();
  const ends = used.map((entry) => entry.performance.periodEnd).sort();
  const days = used.map((entry) => entry.performance.asOf).sort();
  return {
    value: Math.round(score),
    status: "computed",
    confidence: CONFIDENCE_LEVELS[Math.min(...ranks)] as ConfidenceLevel,
    disparity:
      Math.max(...values) - Math.min(...values) >= COMPOSITE.disparityPoints,
    contributions,
    networks,
    formulaVersion: FORMULA_VERSION.performance,
    periodStart: starts[0] as string,
    periodEnd: ends[ends.length - 1] as string,
    asOf: days[days.length - 1] as string,
  };
}
