// What a content exposes and how much it engages (05 §3.4, modele §4). Exposure is `views`, or
// `reach` on Instagram and Facebook with `views` as the documented fallback. The weighted rate uses
// only the interactions the network really gives, and its signature says which ones, so that a
// content is never compared with a benchmark that counts more (05 l.133).
import { countOrNull } from "./evidence.ts";
import type { ContentMetrics, ScoringNetwork } from "./types.ts";
import { SCORING_WEIGHTS } from "./weights.ts";

const REACH_NETWORKS: readonly ScoringNetwork[] = ["instagram", "facebook"];

/** The interactions in the fixed order of a signature. */
const INTERACTIONS = [
  { key: "likes", alpha: SCORING_WEIGHTS.performance.alpha.like },
  { key: "comments", alpha: SCORING_WEIGHTS.performance.alpha.comment },
  { key: "shares", alpha: SCORING_WEIGHTS.performance.alpha.share },
  { key: "saves", alpha: SCORING_WEIGHTS.performance.alpha.save },
] as const;

export const COMMENT_SIGNATURE = "comments";
/** Signature of the cohorts of exposure and of activation: no interaction is involved. */
export const EXPOSURE_SIGNATURE = "exposure";

export type InteractionKey = (typeof INTERACTIONS)[number]["key"];

/** An interaction of a content, `null` when it is missing or unreadable. */
function interactionOf(
  metrics: ContentMetrics,
  key: InteractionKey,
): number | null {
  return countOrNull(metrics[key]);
}

export function exposureOf(
  network: ScoringNetwork,
  metrics: ContentMetrics,
): number | null {
  const views = countOrNull(metrics.views);
  if (REACH_NETWORKS.includes(network)) {
    return countOrNull(metrics.reach) ?? views;
  }
  return views;
}

/** The interactions available on a content, joined in the fixed order (e.g. "likes+comments"). */
export function interactionSignature(metrics: ContentMetrics): string {
  return INTERACTIONS.filter(({ key }) => interactionOf(metrics, key) !== null)
    .map(({ key }) => key)
    .join("+");
}

/** `E_weighted`, or `null` when no interaction is available or the exposure is too small (RG: 100). */
export function weightedEngagementOf(
  network: ScoringNetwork,
  metrics: ContentMetrics,
): number | null {
  const exposure = exposureOf(network, metrics);
  if (exposure === null || exposure < SCORING_WEIGHTS.performance.minExposure) {
    return null;
  }
  let sum = 0;
  let available = false;
  for (const { key, alpha } of INTERACTIONS) {
    const count = interactionOf(metrics, key);
    if (count === null) continue;
    available = true;
    sum += alpha * count;
  }
  return available ? sum / exposure : null;
}

/** Comments per exposure, or `null` when comments or exposure are missing or too small. */
export function commentRatioOf(
  network: ScoringNetwork,
  metrics: ContentMetrics,
): number | null {
  const exposure = exposureOf(network, metrics);
  const comments = interactionOf(metrics, "comments");
  if (
    exposure === null ||
    exposure < SCORING_WEIGHTS.performance.minExposure ||
    comments === null
  ) {
    return null;
  }
  return comments / exposure;
}

/** The interactions available on every one of the contents, in the fixed order of a signature. */
export function commonInteractions(
  list: readonly ContentMetrics[],
): InteractionKey[] {
  if (list.length === 0) return [];
  return INTERACTIONS.filter(({ key }) =>
    list.every((metrics) => interactionOf(metrics, key) !== null),
  ).map(({ key }) => key);
}

/**
 * `E_weighted` over a given set of interactions only (the ones every content of the format shares,
 * so that a cohort of the same signature compares like with like), or `null` when the exposure is
 * unknown or too small.
 */
export function weightedEngagementOver(
  network: ScoringNetwork,
  metrics: ContentMetrics,
  keys: readonly InteractionKey[],
): number | null {
  const exposure = exposureOf(network, metrics);
  if (
    exposure === null ||
    exposure < SCORING_WEIGHTS.performance.minExposure ||
    keys.length === 0
  ) {
    return null;
  }
  let sum = 0;
  for (const { key, alpha } of INTERACTIONS) {
    if (!keys.includes(key)) continue;
    const count = interactionOf(metrics, key);
    if (count === null) return null;
    sum += alpha * count;
  }
  return sum / exposure;
}
