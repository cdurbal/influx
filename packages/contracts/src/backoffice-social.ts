// Contract of the social part of the backoffice (SAI line 05; docs/mvp/jalons/sai/modele.md §3 to §5; 15 RG63 to
// RG70; D60, D84, D125; SAFS-2; SA1-JOURNAL). Shared by apps/api and apps/backoffice. Backoffice surface, agent or
// administrator in aal2:
// - GET  /v1/bo/social/health                       « Connecteurs sociaux et quotas » (administrator alone): per enabled
//                                                    provider the quota slice, the jobs of the last hour, the stale
//                                                    connections and the last error code of a job;
// - GET  /v1/bo/accounts/:id/social                 the social block of a creator record, logged by its door: the
//                                                    connections, the five last jobs, the last official snapshot of each
//                                                    connection, the current scores (layer A's schema, the only
//                                                    mapping) and the signals of T6;
// - POST /v1/bo/social/connections/:id/sync         202: a resync queued on the creator's own queue (one job, one
//                                                    cool-down); 409 `sync_unavailable`, 429 with Retry-After;
// - POST /v1/bo/social/anomalies/:id/review         {reasonCode}: the classification of T6, once, a closed reason.
// Never a token, an encrypted column, an OAuth identifier (`external_account_id`), a handle, a display name, a URL nor
// a count of followers of a demographic: the exact figures served are the account-level counters of the last official
// snapshot, dated and with their provenance (invariants 7 and 8 of the jalon). No amount, no rate (D48, D78). Every
// object is closed (strict).
import { z } from "./zod.ts";
import {
  anomalyCodeSchema,
  layerAScoreSchema,
  scoreNetworkSchema,
} from "./scoring.ts";
import {
  socialConnectionStatusSchema,
  socialExternalAccountTypeSchema,
  socialNetworkCodeSchema,
  socialSyncJobKindSchema,
  socialSyncJobStatusSchema,
} from "./social.ts";

const instantSchema = z.iso.datetime();
const daySchema = z.iso.date();
const countSchema = z.number().int().nonnegative();

/** A code of a job or of a connection, as the workers write it (closed vocabulary of the connectors, never a text). */
export const socialErrorCodeSchema = z.string().regex(/^[a-z0-9_]{1,64}$/);

// Parameters ------------------------------------------------------------------------------------------------

export const boSocialAccountParamsSchema = z.strictObject({ id: z.uuid() });
export type BoSocialAccountParams = z.infer<typeof boSocialAccountParamsSchema>;

export const boSocialConnectionParamsSchema = z.strictObject({ id: z.uuid() });
export type BoSocialConnectionParams = z.infer<
  typeof boSocialConnectionParamsSchema
>;

/** The identifier of a signal is a bigint of the base: digits, no leading zero, at most 18 of them. */
export const boSocialAnomalyParamsSchema = z.strictObject({
  id: z.string().regex(/^[1-9][0-9]{0,17}$/),
});
export type BoSocialAnomalyParams = z.infer<typeof boSocialAnomalyParamsSchema>;

// Health panel ----------------------------------------------------------------------------------------------

/** The state of the current quota slice of a provider (AL66): `saturated` is in pause, `warning` at the threshold. */
export const SOCIAL_QUOTA_STATES = ["normal", "warning", "saturated"] as const;
export const socialQuotaStateSchema = z.enum(SOCIAL_QUOTA_STATES);
export type SocialQuotaState = z.infer<typeof socialQuotaStateSchema>;

export const socialHealthProviderSchema = z.strictObject({
  networkCode: socialNetworkCodeSchema,
  /** Units used on the current slice; null when no slice exists yet. */
  unitsUsed: countSchema.nullable(),
  unitsBudget: countSchema.nullable(),
  quotaState: socialQuotaStateSchema,
  pausedUntil: instantSchema.nullable(),
  /** The jobs finished, and the ones failed, over the window of AL67 (quota codes excluded). */
  jobsFinished: countSchema,
  jobsFailed: countSchema,
  /** The connections without a synchronisation beyond the threshold of AL72 (a count, never an identifier). */
  staleConnections: countSchema,
  lastErrorCode: socialErrorCodeSchema.nullable(),
});
export type SocialHealthProvider = z.infer<typeof socialHealthProviderSchema>;

export const socialHealthResponseSchema = z.strictObject({
  asOf: instantSchema,
  providers: z.array(socialHealthProviderSchema),
});
export type SocialHealthResponse = z.infer<typeof socialHealthResponseSchema>;

// The social block of a creator record ---------------------------------------------------------------------

export const socialRecordConnectionSchema = z.strictObject({
  connectionId: z.uuid(),
  networkCode: socialNetworkCodeSchema,
  status: socialConnectionStatusSchema,
  accountType: socialExternalAccountTypeSchema.nullable(),
  connectedAt: instantSchema.nullable(),
  lastVerifiedAt: instantSchema.nullable(),
  lastSyncedAt: instantSchema.nullable(),
  nextSyncAt: instantSchema.nullable(),
  disconnectedAt: instantSchema.nullable(),
  consecutiveFailures: countSchema,
  lastErrorCode: socialErrorCodeSchema.nullable(),
});
export type SocialRecordConnection = z.infer<
  typeof socialRecordConnectionSchema
>;

export const socialRecordJobSchema = z.strictObject({
  jobId: z.string().regex(/^[1-9][0-9]{0,17}$/),
  connectionId: z.uuid().nullable(),
  networkCode: socialNetworkCodeSchema,
  jobKind: socialSyncJobKindSchema,
  status: socialSyncJobStatusSchema,
  attempts: countSchema,
  createdAt: instantSchema,
  finishedAt: instantSchema.nullable(),
  errorCode: socialErrorCodeSchema.nullable(),
});
export type SocialRecordJob = z.infer<typeof socialRecordJobSchema>;

/** The provenances of an official snapshot, as the fiche shows them beside the declared figures. */
export const SOCIAL_SNAPSHOT_PROVENANCES = [
  "official_api_data",
  "official_api_analytics",
] as const;
export const socialSnapshotProvenanceSchema = z.enum(
  SOCIAL_SNAPSHOT_PROVENANCES,
);
export type SocialSnapshotProvenance = z.infer<
  typeof socialSnapshotProvenanceSchema
>;

/** The last official snapshot of a connection: exact figures of the identified view, dated, with their source. */
export const socialRecordSnapshotSchema = z.strictObject({
  connectionId: z.uuid(),
  networkCode: socialNetworkCodeSchema,
  provenance: socialSnapshotProvenanceSchema,
  collectedAt: instantSchema,
  followersCount: countSchema.nullable(),
  postsLast30Days: countSchema.nullable(),
  avgCommentsLast12: z.number().nonnegative().nullable(),
});
export type SocialRecordSnapshot = z.infer<typeof socialRecordSnapshotSchema>;

/** The state of a signal of T6; only `reviewed_actioned` brings its deduction into the score (SAFS-2). */
export const SOCIAL_SIGNAL_STATUSES = [
  "open",
  "reviewed_benign",
  "reviewed_actioned",
] as const;
export const socialSignalStatusSchema = z.enum(SOCIAL_SIGNAL_STATUSES);
export type SocialSignalStatus = z.infer<typeof socialSignalStatusSchema>;

/** A signal of T6 as the record reads it: its code, its window and its classification; never its deduction. */
export const socialRecordSignalSchema = z.strictObject({
  signalId: z.string().regex(/^[1-9][0-9]{0,17}$/),
  networkCode: scoreNetworkSchema,
  signalCode: anomalyCodeSchema,
  windowStart: daySchema,
  windowEnd: daySchema,
  requiresReview: z.boolean(),
  status: socialSignalStatusSchema,
  detectedAt: instantSchema,
  lastDetectedAt: instantSchema,
  reviewedByAccountId: z.uuid().nullable(),
  reviewedAt: instantSchema.nullable(),
});
export type SocialRecordSignal = z.infer<typeof socialRecordSignalSchema>;

export const accountSocialResponseSchema = z.strictObject({
  accountId: z.uuid(),
  asOf: instantSchema,
  connections: z.array(socialRecordConnectionSchema),
  /** The five last jobs of the account, the newest first. */
  jobs: z.array(socialRecordJobSchema).max(5),
  snapshots: z.array(socialRecordSnapshotSchema),
  /** The current scores: the schema of layer A, the mapping of apps/api is the only one (invariant 7). */
  scores: layerAScoreSchema,
  signals: z.array(socialRecordSignalSchema),
});
export type AccountSocialResponse = z.infer<typeof accountSocialResponseSchema>;

// Resync ---------------------------------------------------------------------------------------------------

/** 202: the job queued on the queue the creator's own door uses; the next request is possible after the instant. */
export const socialSyncResponseSchema = z.strictObject({
  enqueued: z.literal(true),
  jobId: z.string().regex(/^[1-9][0-9]{0,17}$/),
  nextAvailableAt: instantSchema,
});
export type SocialSyncResponse = z.infer<typeof socialSyncResponseSchema>;

// Classification of a signal (T6) ---------------------------------------------------------------------------

/**
 * The closed reasons of the classification (modele §2): `traitee` makes the deduction enter the score (SAFS-2,
 * `reviewed_actioned`); the three others retire nothing (`reviewed_benign`). No `other`, no comment.
 */
export const ANOMALY_REVIEW_REASON_CODES = [
  "traitee",
  "faux_positif",
  "sans_suite",
  "doublon",
] as const;
export const anomalyReviewReasonCodeSchema = z.enum(
  ANOMALY_REVIEW_REASON_CODES,
);
export type AnomalyReviewReasonCode = z.infer<
  typeof anomalyReviewReasonCodeSchema
>;

export const reviewAnomalyBodySchema = z.strictObject({
  reasonCode: anomalyReviewReasonCodeSchema,
});
export type ReviewAnomalyBody = z.infer<typeof reviewAnomalyBodySchema>;

export const reviewAnomalyResponseSchema = z.strictObject({
  signalId: z.string().regex(/^[1-9][0-9]{0,17}$/),
  status: socialSignalStatusSchema.exclude(["open"]),
  reviewedAt: instantSchema,
  /** True when the open AL69 of the signal was acknowledged and closed with it. */
  alertClosed: z.boolean(),
});
export type ReviewAnomalyResponse = z.infer<typeof reviewAnomalyResponseSchema>;
