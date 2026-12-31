// Contracts of the Trust Score and the Performance Score as the API returns them
// (docs/social-apis/05 RG-SC04; archives/jalons/saf/modele.md §6, §7; D114, D117, D120, D122, D34).
// Four views, each a strict superset of the previous one:
// - Layer A (before the reveal, any member): per network a Trust and a Performance score, each a
//   whole number out of 100 (or `null`), a confidence, a period and 2 to 4 closed codes; a composite
//   with its disparity flag. NO follower, view, rate, handle, URL, name or amount: every object is
//   `z.strictObject`, an unknown key is refused (D114, D78);
// - Layer I (after the double acceptance): Layer A plus the detail per format, D1 to D4;
// - creator view (the creator's own account): Layer I plus the points T1 to T6 and the advice;
// - back office view: the creator view plus the signals of T6 and the provenance of each format.
// The code lists repeat the domain's (this package has no dependency on @influx/domain);
// apps/api/tests/domain-guards.test.ts holds them equal (SAF-T11). No score is computed here.
import { z } from "./zod.ts";

const daySchema = z.iso.date();
const asOfSchema = z.union([z.iso.date(), z.iso.datetime()]);

/** Statuses of a score; `insufficient_data` is the performance-only one (05 §2.3, §3.2). */
export const SCORE_STATUSES = [
  "unverified",
  "partial",
  "computed",
  "stale",
  "insufficient_data",
] as const;
export const scoreStatusSchema = z.enum(SCORE_STATUSES);
export type ScoreStatus = z.infer<typeof scoreStatusSchema>;

/** The statuses under which a score has NO value: never a 0 in its place (D120, 05 l.18). */
export const VALUELESS_SCORE_STATUSES = [
  "unverified",
  "insufficient_data",
] as const satisfies readonly ScoreStatus[];

/** Confidence levels, from the least to the most. */
export const SCORE_CONFIDENCE_LEVELS = [
  "none",
  "low",
  "medium",
  "high",
] as const;
export const scoreConfidenceSchema = z.enum(SCORE_CONFIDENCE_LEVELS);
export type ScoreConfidence = z.infer<typeof scoreConfidenceSchema>;

/** The stored versions of the formulas (RG-SC02). */
export const SCORE_FORMULA_VERSIONS = {
  trust: "trust-v1.0",
  performance: "perf-v1.0",
} as const;

/** Networks that carry a score (social.ts SOCIAL_NETWORK_CODES, repeated by the domain). */
export const SCORE_NETWORKS = [
  "youtube",
  "instagram",
  "tiktok",
  "facebook",
] as const;
export const scoreNetworkSchema = z.enum(SCORE_NETWORKS);

/** The formats scored, each against its own peer group (CA-SC02). */
export const SCORED_FORMATS = [
  "long_video",
  "short_video",
  "image",
  "carousel",
] as const;
export const scoredFormatSchema = z.enum(SCORED_FORMATS);

/** The four dimensions of a Performance Score (05 §3.4). */
export const PERFORMANCE_DIMENSIONS = ["d1", "d2", "d3", "d4"] as const;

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
export const scoreExplanationCodeSchema = z.enum(SCORE_EXPLANATION_CODES);
export type ScoreExplanationCode = z.infer<typeof scoreExplanationCodeSchema>;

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
export const scoreAdviceCodeSchema = z.enum(SCORE_ADVICE_CODES);
export type ScoreAdviceCode = z.infer<typeof scoreAdviceCodeSchema>;

/** Bounds of the explanation: 2 to 4 codes, at most 3 pieces of advice (modele §6). */
export const SCORE_CODES_MIN = 2;
export const SCORE_CODES_MAX = 4;
export const SCORE_ADVICE_MAX = 3;

/** Statistical signals of T6; neutral names, never an accusation (D34). Back office only. */
export const ANOMALY_CODES = [
  "ANOM_SUB_SPIKE",
  "ANOM_SUB_DROP",
  "ANOM_ENG_OUTLIER",
  "ANOM_IDENTITY_DRIFT",
] as const;
export const anomalyCodeSchema = z.enum(ANOMALY_CODES);

/** Review state of a signal: `reviewed_benign` removes its deduction (CA-SC03). */
export const ANOMALY_REVIEW_STATES = ["open", "reviewed_benign"] as const;
export const anomalyReviewStateSchema = z.enum(ANOMALY_REVIEW_STATES);

/** The maximum points of T1 to T6, summing to 100 (05 §2.1). */
export const TRUST_COMPONENT_MAXIMA = {
  t1: 30,
  t2: 20,
  t3: 15,
  t4: 15,
  t5: 10,
  t6: 10,
} as const;

/** The level of the peer group a format was compared to (benchmarks.ts CohortSource). */
export const SCORE_COHORT_LEVELS = ["exact", "cross_topic", "prior"] as const;
export const scoreCohortLevelSchema = z.enum(SCORE_COHORT_LEVELS);

const scoreValueSchema = z.number().int().min(0).max(100).nullable();

const isValueless = (status: ScoreStatus): boolean =>
  VALUELESS_SCORE_STATUSES.some((valueless) => valueless === status);

/** A value is `null` exactly when the status has none: never 0/100 in place of "not verified". */
const valueMatchesStatus = (score: {
  readonly status: ScoreStatus;
  readonly value: number | null;
}): boolean => (score.value === null) === isValueless(score.status);

const VALUE_STATUS_MESSAGE =
  "value is null exactly when the status is unverified or insufficient_data";

const codesSchema = (
  accepts: (code: ScoreExplanationCode) => boolean,
  family: string,
) =>
  z
    .array(scoreExplanationCodeSchema)
    .min(SCORE_CODES_MIN)
    .max(SCORE_CODES_MAX)
    .refine((codes) => new Set(codes).size === codes.length, {
      message: "codes are unique",
    })
    .refine((codes) => codes.every(accepts), {
      message: `codes belong to ${family}`,
    });

const isTrustCode = (code: ScoreExplanationCode): boolean =>
  code.startsWith("trust.");
const isGlobalCode = (code: ScoreExplanationCode): boolean =>
  code.startsWith("perf.global.");
const isNetworkPerformanceCode = (code: ScoreExplanationCode): boolean =>
  code.startsWith("perf.") && !isGlobalCode(code);

const periodShape = {
  periodStart: daySchema,
  periodEnd: daySchema,
  asOf: asOfSchema,
};

/** The Trust Score of a network: `unverified` has no value (D120); never `insufficient_data`. */
export const trustScoreSchema = z
  .strictObject({
    status: scoreStatusSchema.exclude(["insufficient_data"]),
    value: scoreValueSchema,
    confidence: scoreConfidenceSchema,
    formulaVersion: z.literal(SCORE_FORMULA_VERSIONS.trust),
    ...periodShape,
    codes: codesSchema(isTrustCode, "trust.*"),
  })
  .refine(valueMatchesStatus, { message: VALUE_STATUS_MESSAGE });
export type TrustScore = z.infer<typeof trustScoreSchema>;

/** The Performance Score of a network. */
export const performanceScoreSchema = z
  .strictObject({
    status: scoreStatusSchema,
    value: scoreValueSchema,
    confidence: scoreConfidenceSchema,
    formulaVersion: z.literal(SCORE_FORMULA_VERSIONS.performance),
    ...periodShape,
    codes: codesSchema(isNetworkPerformanceCode, "perf.* (not perf.global.*)"),
  })
  .refine(valueMatchesStatus, { message: VALUE_STATUS_MESSAGE });
export type PerformanceScore = z.infer<typeof performanceScoreSchema>;

/** The composite of at least two computed networks; never in place of them (D122). */
export const compositeScoreSchema = z.strictObject({
  status: z.literal("computed"),
  value: z.number().int().min(0).max(100),
  confidence: scoreConfidenceSchema,
  formulaVersion: z.literal(SCORE_FORMULA_VERSIONS.performance),
  ...periodShape,
  codes: codesSchema(isGlobalCode, "perf.global.*"),
  /** True when the best and the worst network are at least 20 points apart. */
  disparity: z.boolean(),
});
export type CompositeScore = z.infer<typeof compositeScoreSchema>;

const dimensionSchema = z.number().int().min(0).max(100).nullable();
const dimensionsSchema = z.strictObject({
  d1: dimensionSchema,
  d2: dimensionSchema,
  d3: dimensionSchema,
  d4: dimensionSchema,
});

const formatShape = {
  format: scoredFormatSchema,
  status: scoreStatusSchema.exclude(["unverified"]),
  value: scoreValueSchema,
  dimensions: dimensionsSchema,
};

/** Layer I: the score of one format, D1 to D4 (`null` for a dimension not computed). */
export const layerIFormatScoreSchema = z
  .strictObject(formatShape)
  .refine(valueMatchesStatus, { message: VALUE_STATUS_MESSAGE });

/** Back office: the format with the provenance of its comparison. */
export const backofficeFormatScoreSchema = z
  .strictObject({
    ...formatShape,
    contentCount: z.number().int().min(0),
    windowDays: z.number().int().positive(),
    cohortLevel: scoreCohortLevelSchema.nullable(),
    priorVersion: z.string().min(1).nullable(),
    signature: z.string().min(1).nullable(),
  })
  .refine(valueMatchesStatus, { message: VALUE_STATUS_MESSAGE });

const pointsSchema = (max: number) => z.number().min(0).max(max);

/** The points of T1 to T6 (creator and back office views only). */
export const trustPointsSchema = z.strictObject({
  t1: pointsSchema(TRUST_COMPONENT_MAXIMA.t1),
  t2: pointsSchema(TRUST_COMPONENT_MAXIMA.t2),
  t3: pointsSchema(TRUST_COMPONENT_MAXIMA.t3),
  t4: pointsSchema(TRUST_COMPONENT_MAXIMA.t4),
  t5: pointsSchema(TRUST_COMPONENT_MAXIMA.t5),
  t6: pointsSchema(TRUST_COMPONENT_MAXIMA.t6),
});

const adviceSchema = z
  .array(scoreAdviceCodeSchema)
  .max(SCORE_ADVICE_MAX)
  .refine((advice) => new Set(advice).size === advice.length, {
    message: "advice is unique",
  });

/** One signal of T6 as the back office reads it; never part of Layer A or Layer I. */
export const integritySignalSchema = z.strictObject({
  code: anomalyCodeSchema,
  windowStart: daySchema,
  windowEnd: daySchema,
  deduction: z.number().min(0).max(TRUST_COMPONENT_MAXIMA.t6),
  reviewState: anomalyReviewStateSchema,
  requiresReview: z.boolean(),
});

const layerANetworkShape = {
  network: scoreNetworkSchema,
  trust: trustScoreSchema,
  performance: performanceScoreSchema,
};
const layerINetworkShape = {
  ...layerANetworkShape,
  formats: z.array(layerIFormatScoreSchema).max(SCORED_FORMATS.length),
};
const creatorNetworkShape = {
  ...layerINetworkShape,
  trustPoints: trustPointsSchema,
  advice: adviceSchema,
};
const backofficeNetworkShape = {
  ...creatorNetworkShape,
  formats: z.array(backofficeFormatScoreSchema).max(SCORED_FORMATS.length),
  signals: z.array(integritySignalSchema),
};

const uniqueBy =
  <T>(key: (item: T) => string) =>
  (items: readonly T[]): boolean =>
    new Set(items.map(key)).size === items.length;

type ViewNetworkEntry = {
  readonly network: string;
  readonly formats?: readonly { readonly format: string }[];
};

const oneEntryPerNetwork = uniqueBy<ViewNetworkEntry>((entry) => entry.network);
const oneEntryPerFormat = uniqueBy<{ readonly format: string }>(
  (format) => format.format,
);

const viewSchema = <S extends z.ZodType<ViewNetworkEntry>>(network: S) =>
  z.strictObject({
    networks: z
      .array(network)
      .max(SCORE_NETWORKS.length)
      .refine(
        (entries: readonly ViewNetworkEntry[]) => oneEntryPerNetwork(entries),
        {
          message: "one entry per network",
        },
      )
      .refine(
        (entries: readonly ViewNetworkEntry[]) =>
          entries.every((entry) => oneEntryPerFormat(entry.formats ?? [])),
        { message: "one entry per format" },
      ),
    composite: compositeScoreSchema.nullable(),
  });

/** Layer A, before the reveal: scores, confidences, periods and codes only (D114, D117). */
export const layerAScoreSchema = viewSchema(z.strictObject(layerANetworkShape));
export type LayerAScore = z.infer<typeof layerAScoreSchema>;

/** Layer I, after the double acceptance: Layer A plus the detail per format. */
export const layerIScoreSchema = viewSchema(z.strictObject(layerINetworkShape));
export type LayerIScore = z.infer<typeof layerIScoreSchema>;

/** The creator's own view: Layer I plus T1 to T6 and the advice. */
export const creatorScoreViewSchema = viewSchema(
  z.strictObject(creatorNetworkShape),
);
export type CreatorScoreView = z.infer<typeof creatorScoreViewSchema>;

/** The back office view: the creator view plus the signals of T6 and each format's provenance. */
export const backofficeScoreViewSchema = viewSchema(
  z.strictObject(backofficeNetworkShape),
);
export type BackofficeScoreView = z.infer<typeof backofficeScoreViewSchema>;
