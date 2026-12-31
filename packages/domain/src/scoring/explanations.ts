// The explanations of a score (docs/social-apis/05 l.17 and RG-SC04, archives/jalons/saf/modele.md §6; D117,
// D34). A score is never shown alone: it comes with 2 to 4 codes of a closed list, translated by the
// fronts, in a stable order. A code carries NO raw value (no figure, no unit, no handle, no signal
// identifier): it states a position against peers or a state of the proof, nothing a member could
// read a number from. The advice to the creator and the detail of `T6` for the back office are
// separate lists, never mixed with the codes of Layer A / I. Neutral words only: nothing names a
// fraud, a fake follower or a certification (D34). Pure (RG-SC01); thresholds from `weights.ts`.
import type { AnomalyCode, AnomalyReviewState } from "./types.ts";
import type { CompositePerformance } from "./composite.ts";
import type { FormatPerformance, NetworkPerformance } from "./performance.ts";
import type { TrustResult } from "./trust.ts";
import { SCORING_WEIGHTS } from "./weights.ts";

const TRUST = SCORING_WEIGHTS.trust;
const PERF = SCORING_WEIGHTS.performance;
const EXPLAIN = SCORING_WEIGHTS.explanations;

/** The closed list of the codes of Layer A and Layer I (modele §6), in their order of display. */
export const SCORE_EXPLANATION_CODES = [
  "trust.ownership.official",
  "trust.ownership.reauth_pending",
  "trust.ownership.manual_badge",
  "trust.ownership.interrupted",
  "trust.ownership.not_verified",
  "trust.data.api_full",
  "trust.data.api_partial",
  "trust.data.agent_observed",
  "trust.data.declared_only",
  "trust.freshness.current",
  "trust.freshness.to_refresh",
  "trust.freshness.outdated",
  "trust.consistency.matches",
  "trust.consistency.gap",
  "trust.history.stable",
  "trust.history.building",
  "trust.integrity.steady",
  "trust.integrity.history_building",
  "trust.integrity.variation_under_review",
  "perf.visibility.strong_vs_peers",
  "perf.visibility.in_line_with_peers",
  "perf.visibility.below_peers",
  "perf.engagement.strong_vs_peers",
  "perf.engagement.in_line_with_peers",
  "perf.engagement.below_peers",
  "perf.regularity.consistent",
  "perf.regularity.variable",
  "perf.regularity.irregular",
  "perf.progression.growing",
  "perf.progression.stable",
  "perf.progression.declining",
  "perf.progression.not_yet_available",
  "perf.reference.extended_period",
  "perf.data.insufficient_history",
  "perf.data.more_publications_needed",
  "perf.global.weighted",
  "perf.global.contrasted",
  "perf.global.consistent",
] as const;
export type ScoreExplanationCode = (typeof SCORE_EXPLANATION_CODES)[number];

/** The closed list of the advice shown to the creator only, in their order of priority. */
export const SCORE_ADVICE_CODES = [
  "advice.connect_official_api",
  "advice.reconnect_account",
  "advice.grant_analytics_access",
  "advice.refresh_data",
  "advice.align_declared_figures",
  "advice.publish_more_in_format",
  "advice.publish_regularly",
] as const;
export type ScoreAdviceCode = (typeof SCORE_ADVICE_CODES)[number];

/** One signal of `T6` as the back office reads it; never part of Layer A or Layer I. */
export type IntegritySignalDetail = {
  readonly code: AnomalyCode;
  readonly windowStart: string;
  readonly windowEnd: string;
  readonly deduction: number;
  readonly reviewState: AnomalyReviewState;
  readonly requiresReview: boolean;
};

export type TrustExplanation = {
  /** 2 to 4 codes of Layer A / I. */
  readonly codes: readonly ScoreExplanationCode[];
  /** Creator view only. */
  readonly advice: readonly ScoreAdviceCode[];
  /** Back office view only. */
  readonly integritySignals: readonly IntegritySignalDetail[];
};

export type PerformanceExplanation = {
  /** 2 to 4 codes of Layer A / I. */
  readonly codes: readonly ScoreExplanationCode[];
  /** Creator view only. */
  readonly advice: readonly ScoreAdviceCode[];
};

/** Keeps the advice in the order of the closed list, at most `maxAdvice` of them. */
function orderedAdvice(
  wanted: ReadonlySet<ScoreAdviceCode>,
): ScoreAdviceCode[] {
  return SCORE_ADVICE_CODES.filter((code) => wanted.has(code)).slice(
    0,
    EXPLAIN.maxAdvice,
  );
}

function ownershipCode(t1: number): ScoreExplanationCode {
  if (t1 === TRUST.t1.connected) return "trust.ownership.official";
  if (t1 === TRUST.t1.reauthRecent) return "trust.ownership.reauth_pending";
  if (t1 === TRUST.t1.manualBadge) return "trust.ownership.manual_badge";
  if (t1 === TRUST.t1.lapsedWithOfficialHistory) {
    return "trust.ownership.interrupted";
  }
  return "trust.ownership.not_verified";
}

function provenanceCode(t2: number): ScoreExplanationCode {
  if (t2 === TRUST.t2.officialFull) return "trust.data.api_full";
  if (t2 === TRUST.t2.officialPartial) return "trust.data.api_partial";
  if (t2 === TRUST.t2.agentObserved) return "trust.data.agent_observed";
  return "trust.data.declared_only";
}

function freshnessCode(t3: number): ScoreExplanationCode {
  if (t3 >= EXPLAIN.freshness.currentMin) return "trust.freshness.current";
  if (t3 > TRUST.t3.beyond) return "trust.freshness.to_refresh";
  return "trust.freshness.outdated";
}

/** A warm `T6` under its maximum has lost points to an open signal; a benign one loses none. */
function integrityCode(trust: TrustResult): ScoreExplanationCode {
  if (trust.integrityCold) return "trust.integrity.history_building";
  if (trust.components.t6 < TRUST.t6.max) {
    return "trust.integrity.variation_under_review";
  }
  return "trust.integrity.steady";
}

/**
 * The explanation of a Trust Score: ownership (T1), provenance (T2), then at most two of T3 to T6,
 * the ones that withdraw the most (`1 - T / max`, T3 first on a tie), or `freshness.current` when
 * none withdraws anything. An `unverified` account gets T1 and T2 only.
 */
export function explainTrust(trust: TrustResult): TrustExplanation {
  const { t1, t2, t3, t4, t5, t6 } = trust.components;
  const codes: ScoreExplanationCode[] = [ownershipCode(t1), provenanceCode(t2)];
  if (trust.status !== "unverified") {
    const candidates = [
      { withdrawal: 1 - t3 / TRUST.t3.max, code: freshnessCode(t3) },
      {
        withdrawal: 1 - t4 / TRUST.t4.max,
        code:
          t4 >= TRUST.t4.max
            ? ("trust.consistency.matches" as const)
            : ("trust.consistency.gap" as const),
      },
      {
        withdrawal: 1 - t5 / TRUST.t5.max,
        code:
          t5 >= TRUST.t5.max
            ? ("trust.history.stable" as const)
            : ("trust.history.building" as const),
      },
      { withdrawal: 1 - t6 / TRUST.t6.max, code: integrityCode(trust) },
    ];
    const withdrawing = candidates
      .map((candidate, index) => ({ ...candidate, index }))
      .filter((candidate) => candidate.withdrawal > 0)
      .sort(
        (left, right) =>
          right.withdrawal - left.withdrawal || left.index - right.index,
      )
      .slice(0, EXPLAIN.maxCodes - codes.length);
    if (withdrawing.length === 0) codes.push("trust.freshness.current");
    else codes.push(...withdrawing.map((candidate) => candidate.code));
  }

  const advice = new Set<ScoreAdviceCode>();
  if (t1 === TRUST.t1.none || t1 === TRUST.t1.manualBadge) {
    advice.add("advice.connect_official_api");
  }
  if (
    t1 === TRUST.t1.lapsedWithOfficialHistory ||
    t1 === TRUST.t1.reauthRecent
  ) {
    advice.add("advice.reconnect_account");
  }
  if (t2 === TRUST.t2.officialPartial) {
    advice.add("advice.grant_analytics_access");
  }
  if (t3 <= EXPLAIN.freshness.refreshMax) advice.add("advice.refresh_data");
  if (t4 < TRUST.t4.max) advice.add("advice.align_declared_figures");

  return {
    codes,
    advice: orderedAdvice(advice),
    integritySignals: trust.signals.map((signal) => ({
      code: signal.code,
      windowStart: signal.windowStart,
      windowEnd: signal.windowEnd,
      deduction: signal.deduction,
      reviewState: signal.reviewState,
      requiresReview: signal.requiresReview,
    })),
  };
}

type PeerDimension = "visibility" | "engagement";

function peerCode(
  dimension: PeerDimension,
  rank: number,
): ScoreExplanationCode {
  if (rank >= EXPLAIN.peers.strong) return `perf.${dimension}.strong_vs_peers`;
  if (rank >= EXPLAIN.peers.inLine)
    return `perf.${dimension}.in_line_with_peers`;
  return `perf.${dimension}.below_peers`;
}

function regularityCode(d3: number): ScoreExplanationCode {
  if (d3 >= EXPLAIN.regularity.consistent) return "perf.regularity.consistent";
  if (d3 >= EXPLAIN.regularity.variable) return "perf.regularity.variable";
  return "perf.regularity.irregular";
}

function progressionCode(d4: number | null): ScoreExplanationCode {
  if (d4 === null) return "perf.progression.not_yet_available";
  if (d4 >= EXPLAIN.progression.growing) return "perf.progression.growing";
  if (d4 >= EXPLAIN.progression.stable) return "perf.progression.stable";
  return "perf.progression.declining";
}

/** The computed format that weighs the most in the network average; the first one on a tie. */
function leadFormatOf(network: NetworkPerformance): FormatPerformance | null {
  let lead: { format: FormatPerformance; weight: number } | null = null;
  for (const format of network.formats) {
    if (format.value === null) continue;
    const weight =
      network.formatBreakdown.find((entry) => entry.format === format.format)
        ?.weight ?? 0;
    if (lead === null || weight > lead.weight) lead = { format, weight };
  }
  return lead?.format ?? null;
}

/**
 * The explanation of the Performance Score of a network: visibility (D1), engagement (D2) and
 * regularity (D3) of the format that weighs the most, then the extended reference period (180 days)
 * or the progression (D4). A network that cannot be scored gets the two `perf.data` codes.
 */
export function explainPerformance(
  network: NetworkPerformance,
): PerformanceExplanation {
  const advice = new Set<ScoreAdviceCode>();
  if (
    network.formats.length === 0 ||
    network.formats.some((format) => format.contentCount < PERF.minContents)
  ) {
    advice.add("advice.publish_more_in_format");
  }
  const lead = leadFormatOf(network);
  const { d1, d2, d3, d4 } = lead?.dimensions ?? {
    d1: null,
    d2: null,
    d3: null,
    d4: null,
  };
  if (lead === null || d1 === null || d2 === null) {
    return {
      codes: [
        "perf.data.insufficient_history",
        "perf.data.more_publications_needed",
      ],
      advice: orderedAdvice(advice),
    };
  }
  const codes: ScoreExplanationCode[] = [
    peerCode("visibility", d1),
    peerCode("engagement", d2),
  ];
  if (d3 !== null) {
    codes.push(regularityCode(d3));
    if (d3 < EXPLAIN.regularity.consistent)
      advice.add("advice.publish_regularly");
  }
  codes.push(
    lead.windowDays === PERF.window.extendedDays
      ? "perf.reference.extended_period"
      : progressionCode(d4),
  );
  return { codes, advice: orderedAdvice(advice) };
}

/** The two codes of the composite: how it is built, and whether the networks diverge. */
export function explainComposite(
  composite: CompositePerformance,
): readonly ScoreExplanationCode[] {
  return [
    "perf.global.weighted",
    composite.disparity ? "perf.global.contrasted" : "perf.global.consistent",
  ];
}

/** The advice of the creator view for one network: Trust then Performance, in the closed order. */
export function adviseCreator(
  trust: TrustExplanation,
  performance: PerformanceExplanation,
): readonly ScoreAdviceCode[] {
  return orderedAdvice(new Set([...trust.advice, ...performance.advice]));
}
