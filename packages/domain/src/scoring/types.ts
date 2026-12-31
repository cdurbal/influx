// The closed vocabularies and the input of the scoring engine (archives/jalons/saf/modele.md §1, §7; 05).
// The input carries NO demographic or consent field (05 l.20): privacy choices never move a score.
// Dates are ISO strings (a day "YYYY-MM-DD" or an instant ending in `Z`); the engine reads UTC days.
// A metric that is not available is `null`, never 0 (05 l.18).

/** Statuses of a score (05 §2.3, §3.2). `insufficient_data` is the performance-only one. */
export const SCORE_STATUSES = [
  "unverified",
  "partial",
  "computed",
  "stale",
  "insufficient_data",
] as const;
export type ScoreStatus = (typeof SCORE_STATUSES)[number];

/** Confidence levels, from the least to the most. */
export const CONFIDENCE_LEVELS = ["none", "low", "medium", "high"] as const;
export type ConfidenceLevel = (typeof CONFIDENCE_LEVELS)[number];

/** Statistical signals of `T6` (05 §2.2); neutral names, never an accusation (D34). */
export const ANOMALY_CODES = [
  "ANOM_SUB_SPIKE",
  "ANOM_SUB_DROP",
  "ANOM_ENG_OUTLIER",
  "ANOM_IDENTITY_DRIFT",
] as const;
export type AnomalyCode = (typeof ANOMALY_CODES)[number];

/** Review state of a signal: `reviewed_benign` removes its deduction at once (05 l.55). */
export const ANOMALY_REVIEW_STATES = ["open", "reviewed_benign"] as const;
export type AnomalyReviewState = (typeof ANOMALY_REVIEW_STATES)[number];

/** `social.connections.status` (0413), repeated here: the domain imports no other package. */
export const CONNECTION_STATUSES = [
  "connected",
  "partial_scopes",
  "reauth_required",
  "revoked",
  "disconnected",
  "external_unavailable",
  "suspended_by_admin",
] as const;
export type ConnectionStatus = (typeof CONNECTION_STATUSES)[number];

/** `social.*snapshots.provenance` (0414). Only the first three count as verified. */
export const SNAPSHOT_PROVENANCES = [
  "official_api_data",
  "official_api_analytics",
  "agent_observed",
  "declared",
] as const;
export type SnapshotProvenance = (typeof SNAPSHOT_PROVENANCES)[number];

/** The statements that count as verified, and among them the ones read from an official API. */
export const VERIFIED_PROVENANCES = [
  "official_api_data",
  "official_api_analytics",
  "agent_observed",
] as const satisfies readonly SnapshotProvenance[];
export const OFFICIAL_PROVENANCES = [
  "official_api_data",
  "official_api_analytics",
] as const satisfies readonly SnapshotProvenance[];

export const SCORING_NETWORKS = [
  "youtube",
  "instagram",
  "tiktok",
  "facebook",
] as const;
export type ScoringNetwork = (typeof SCORING_NETWORKS)[number];

/** The formats that are scored, each against its own cohort (RG: a long video never meets a Short). */
export const SCORED_FORMATS = [
  "long_video",
  "short_video",
  "image",
  "carousel",
] as const;
export type ScoredFormat = (typeof SCORED_FORMATS)[number];

export const AUDIENCE_TIERS = [
  "nano",
  "micro",
  "mid",
  "macro",
  "mega",
] as const;
export type AudienceTier = (typeof AUDIENCE_TIERS)[number];

/** Badge levels and the states under which a badge is displayed (verification RG11, RG70). */
export const BADGE_LEVELS = [
  "account_verified",
  "audience_verified",
  "brand_verified",
] as const;
export type BadgeLevel = (typeof BADGE_LEVELS)[number];
export const DISPLAYED_BADGE_STATES = [
  "active",
  "to_refresh",
  "to_reconfirm",
] as const;

/** Metrics of the peer groups (modele §1). */
export const COHORT_METRICS = [
  "views",
  "activation",
  "engagement",
  "comment_ratio",
] as const;
export type CohortMetric = (typeof COHORT_METRICS)[number];

/** Comparable figures of a check; each is `null` when the source does not give it. */
export type CheckFigures = {
  readonly followers: number | null;
  readonly averageComments: number | null;
};

export type ScoringConnection = {
  readonly status: ConnectionStatus;
  readonly connectedAt: string;
  /** Since when the connection is in `status` (drives the 14 days of `reauth_required`). */
  readonly statusSince: string;
  readonly analyticsGranted: boolean;
};

export type ScoringBadge = {
  readonly level: BadgeLevel;
  readonly state: string;
  readonly verifiedAt: string | null;
};

export type ScoringSnapshot = {
  readonly collectedAt: string;
  readonly provenance: SnapshotProvenance;
  readonly followers: number | null;
};

export type ContentMetrics = {
  readonly collectedAt: string;
  readonly views: number | null;
  readonly reach: number | null;
  readonly likes: number | null;
  readonly comments: number | null;
  readonly shares: number | null;
  readonly saves: number | null;
};

export type ScoringContent = {
  readonly id: string;
  readonly format: ScoredFormat | "live" | "text" | "unknown";
  readonly publishedAt: string;
  readonly isPublic: boolean;
  readonly excluded: boolean;
  readonly metrics: ContentMetrics | null;
};

/** A declared / observed comparison (08 RG41); the last one is the one that counts. */
export type ScoringCheck = {
  readonly checkedAt: string;
  readonly declared: CheckFigures | null;
  readonly official: CheckFigures | null;
};

/** A change of identifier or a competing attachment; only an unresolved one counts. */
export type IdentityAlert = {
  readonly detectedAt: string;
  readonly resolvedAt: string | null;
};

export type ScoringAccount = {
  readonly network: ScoringNetwork;
  readonly audienceTier: AudienceTier;
  readonly primaryTopicCode: string;
  readonly connection: ScoringConnection | null;
  readonly badges: readonly ScoringBadge[];
  readonly snapshots: readonly ScoringSnapshot[];
  readonly contents: readonly ScoringContent[];
  readonly checks: readonly ScoringCheck[];
  readonly identityAlerts: readonly IdentityAlert[];
  /** Keys `CODE:endDay` of the signals an agent classed `reviewed_benign`. */
  readonly benignKeys: readonly string[];
};

export type CohortSample = {
  readonly network: ScoringNetwork;
  readonly format: ScoredFormat;
  readonly tier: AudienceTier;
  readonly topic: string;
  readonly metric: CohortMetric;
  readonly signature: string;
  readonly values: readonly number[];
};

export type CohortPrior = {
  readonly network: ScoringNetwork;
  readonly format: ScoredFormat;
  readonly tier: AudienceTier;
  readonly metric: CohortMetric;
  readonly signature: string;
  readonly version: string;
  /** p10, p25, p50, p75, p90, p95. */
  readonly anchors: readonly number[];
};

export type ScoringCohorts = {
  readonly samples: readonly CohortSample[];
  readonly priors: readonly CohortPrior[];
};

/** The topic of a transversal sample (all topics). */
export const ALL_TOPICS = "all";
