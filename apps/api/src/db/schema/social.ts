// Schema `social`, migrations 0413 (SAA-01), 0414 (SAA-02) and 0456 (SAD-02). The SQL is the source of truth:
// this file is aligned by hand, never generated, and held to the PostgreSQL catalogue by
// db-tests/tm11-drizzle-parity.test.ts (SAA-05).
// Declaring a column here grants nothing: influx_advertiser holds ZERO privilege on schema `social`
// (DG-5, 03 P1–P7), `oauth_tokens` and `oauth_states` are forced RLS USING(false) for all execution
// roles, and vault access happens solely via SECURITY DEFINER functions owned by `influx_social_definer`.
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  date,
  integer,
  jsonb,
  numeric,
  pgSchema,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { bytea } from "./column-types.ts";

export const socialSchema = pgSchema("social");

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

/** 0413: configured social OAuth providers, capabilities and kill-switches (02 §3.2, RG-SA01/02). */
export const providers = socialSchema.table("providers", {
  networkCode: text("network_code").primaryKey(),
  isEnabled: boolean("is_enabled").notNull().default(false),
  apiVersion: text("api_version").notNull(),
  capabilities: jsonb("capabilities").notNull(),
  dailyQuotaBudget: integer("daily_quota_budget"),
  syncIntervalHours: smallint("sync_interval_hours").notNull().default(24),
  demographicsIntervalHours: smallint("demographics_interval_hours")
    .notNull()
    .default(168),
  retentionMaxDays: smallint("retention_max_days"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

/** 0413: single-use anti-CSRF, nonce binding and encrypted PKCE S256 verifier store (RG-SA05/06). */
export const oauthStates = socialSchema.table("oauth_states", {
  stateHash: bytea("state_hash").primaryKey(),
  accountId: uuid("account_id").notNull(),
  socialAccountId: uuid("social_account_id"),
  networkCode: text("network_code").notNull(),
  pkceKeyVersion: smallint("pkce_key_version"),
  pkceIv: bytea("pkce_iv"),
  pkceVerifierCiphertext: bytea("pkce_verifier_ciphertext"),
  pkceTag: bytea("pkce_tag"),
  nonceHash: bytea("nonce_hash").notNull(),
  requestedScopes: text("requested_scopes").array().notNull(),
  returnContext: text("return_context").notNull(),
  expiresAt: timestamptz("expires_at")
    .notNull()
    .default(sql`now() + interval '10 minutes'`),
  consumedAt: timestamptz("consumed_at"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

/** 0413: official OAuth connection pivot, 1:1 with profiles.creator_social_accounts (Layer I/N). */
export const connections = socialSchema.table("connections", {
  id: uuid("id").primaryKey().defaultRandom(),
  accountId: uuid("account_id").notNull(),
  socialAccountId: uuid("social_account_id").notNull().unique(),
  networkCode: text("network_code").notNull(),
  externalAccountId: text("external_account_id").notNull(),
  externalHandle: text("external_handle"),
  externalDisplayName: text("external_display_name"),
  externalProfileUrl: text("external_profile_url"),
  externalAccountType: text("external_account_type")
    .notNull()
    .default("standard"),
  status: text("status").notNull(),
  grantedScopes: text("granted_scopes")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  connectedAt: timestamptz("connected_at").notNull().defaultNow(),
  lastVerifiedAt: timestamptz("last_verified_at"),
  lastSyncedAt: timestamptz("last_synced_at"),
  nextSyncAt: timestamptz("next_sync_at"),
  disconnectedAt: timestamptz("disconnected_at"),
  disconnectReason: text("disconnect_reason"),
  consecutiveFailures: smallint("consecutive_failures").notNull().default(0),
  lastErrorCode: text("last_error_code"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

/** 0413: append-only OAuth connection lifecycle log (Layer N). */
export const connectionHistory = socialSchema.table("connection_history", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  connectionId: uuid("connection_id").notNull(),
  accountId: uuid("account_id").notNull(),
  networkCode: text("network_code").notNull(),
  eventKind: text("event_kind").notNull(),
  actorType: text("actor_type").notNull(),
  actorAccountId: uuid("actor_account_id"),
  reasonCode: text("reason_code"),
  metadata: jsonb("metadata").notNull().default({}),
  occurredAt: timestamptz("occurred_at").notNull().defaultNow(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

/** 0413: isolated AES-256-GCM encrypted OAuth token vault (RLS USING(false) for execution roles). */
export const oauthTokens = socialSchema.table("oauth_tokens", {
  connectionId: uuid("connection_id").primaryKey(),
  keyVersion: smallint("key_version").notNull(),
  accessTokenIv: bytea("access_token_iv").notNull(),
  accessTokenCiphertext: bytea("access_token_ciphertext").notNull(),
  accessTokenTag: bytea("access_token_tag").notNull(),
  accessTokenExpiresAt: timestamptz("access_token_expires_at"),
  refreshTokenIv: bytea("refresh_token_iv"),
  refreshTokenCiphertext: bytea("refresh_token_ciphertext"),
  refreshTokenTag: bytea("refresh_token_tag"),
  refreshTokenExpiresAt: timestamptz("refresh_token_expires_at"),
  tokenScopes: text("token_scopes")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

/** 0414: asynchronous social sync and cleanup job queue claimed with FOR UPDATE SKIP LOCKED. */
export const syncJobs = socialSchema.table("sync_jobs", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  connectionId: uuid("connection_id").notNull(),
  accountId: uuid("account_id").notNull(),
  networkCode: text("network_code").notNull(),
  jobKind: text("job_kind").notNull(),
  priority: smallint("priority").notNull().default(50),
  status: text("status").notNull().default("pending"),
  idempotencyKey: text("idempotency_key").notNull(),
  attempts: smallint("attempts").notNull().default(0),
  maxAttempts: smallint("max_attempts").notNull().default(5),
  availableAt: timestamptz("available_at").notNull().defaultNow(),
  lockedBy: text("locked_by"),
  lockedAt: timestamptz("locked_at"),
  startedAt: timestamptz("started_at"),
  finishedAt: timestamptz("finished_at"),
  quotaUnitsSpent: integer("quota_units_spent").notNull().default(0),
  errorCode: text("error_code"),
  counts: jsonb("counts").notNull().default({}),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

/** 0414: provider API quota usage per reset window (03 RG-SA22, AL66). */
export const quotaUsageBuckets = socialSchema.table(
  "quota_usage_buckets",
  {
    networkCode: text("network_code").notNull(),
    bucketKey: text("bucket_key").notNull(),
    unitsUsed: integer("units_used").notNull().default(0),
    unitsBudget: integer("units_budget").notNull(),
    pausedUntil: timestamptz("paused_until"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.networkCode, table.bucketKey] })],
);

/** 0414: normalized append-only account metric snapshots (Layer I/N, bp 0..10000, retention 30d). */
export const accountSnapshots = socialSchema.table("account_snapshots", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  connectionId: uuid("connection_id").notNull(),
  accountId: uuid("account_id").notNull(),
  socialAccountId: uuid("social_account_id").notNull(),
  networkCode: text("network_code").notNull(),
  provenance: text("provenance").notNull().default("official_api_data"),
  collectedAt: timestamptz("collected_at").notNull(),
  periodStartDate: date("period_start_date"),
  periodEndDate: date("period_end_date"),
  isInstantaneous: boolean("is_instantaneous").notNull().default(false),
  followersCount: bigint("followers_count", { mode: "number" }),
  followersAvailability: text("followers_availability").notNull(),
  followersIsRounded: boolean("followers_is_rounded").notNull().default(false),
  totalViews: bigint("total_views", { mode: "number" }),
  totalContentCount: integer("total_content_count"),
  postsLast30Days: integer("posts_last_30_days"),
  avgCommentsLast12: integer("avg_comments_last_12"),
  periodViews: bigint("period_views", { mode: "number" }),
  periodReach: bigint("period_reach", { mode: "number" }),
  periodImpressions: bigint("period_impressions", { mode: "number" }),
  periodLikes: bigint("period_likes", { mode: "number" }),
  periodComments: bigint("period_comments", { mode: "number" }),
  periodShares: bigint("period_shares", { mode: "number" }),
  periodSaves: bigint("period_saves", { mode: "number" }),
  avgViewDurationSec: integer("avg_view_duration_sec"),
  avgViewPercentageBp: integer("avg_view_percentage_bp"),
  metricAvailability: jsonb("metric_availability").notNull().default({}),
  platformExtras: jsonb("platform_extras").notNull().default({}),
  retentionExpiresAt: timestamptz("retention_expires_at"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

/** 0414: normalized catalog of analyzed creator publications (Layer N, minimized metadata). */
export const contentItems = socialSchema.table("content_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  connectionId: uuid("connection_id").notNull(),
  accountId: uuid("account_id").notNull(),
  networkCode: text("network_code").notNull(),
  externalContentId: text("external_content_id").notNull(),
  contentFormat: text("content_format").notNull(),
  formatDetectionMethod: text("format_detection_method")
    .notNull()
    .default("unknown"),
  publishedAt: timestamptz("published_at").notNull(),
  durationSeconds: integer("duration_seconds"),
  isLiveOrigin: boolean("is_live_origin").notNull().default(false),
  isPublic: boolean("is_public").notNull().default(true),
  isExcludedFromScoring: boolean("is_excluded_from_scoring")
    .notNull()
    .default(false),
  firstSeenAt: timestamptz("first_seen_at").notNull().defaultNow(),
  lastSeenAt: timestamptz("last_seen_at").notNull().defaultNow(),
  retentionExpiresAt: timestamptz("retention_expires_at"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});

/** 0414: time-series normalized per-content metric snapshots (Layer N). */
export const contentMetricSnapshots = socialSchema.table(
  "content_metric_snapshots",
  {
    id: bigint("id", { mode: "number" })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    contentItemId: uuid("content_item_id").notNull(),
    provenance: text("provenance").notNull().default("official_api_data"),
    collectedAt: timestamptz("collected_at").notNull(),
    views: bigint("views", { mode: "number" }),
    reach: bigint("reach", { mode: "number" }),
    impressions: bigint("impressions", { mode: "number" }),
    likes: bigint("likes", { mode: "number" }),
    comments: bigint("comments", { mode: "number" }),
    shares: bigint("shares", { mode: "number" }),
    saves: bigint("saves", { mode: "number" }),
    avgViewDurationSec: integer("avg_view_duration_sec"),
    avgViewPercentageBp: integer("avg_view_percentage_bp"),
    metricAvailability: jsonb("metric_availability").notNull().default({}),
    platformExtras: jsonb("platform_extras").notNull().default({}),
    retentionExpiresAt: timestamptz("retention_expires_at"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
);

/** 0414: aggregated API audience demographics (Layer I/N, D15 adult-only). */
export const audienceDemographicsSnapshots = socialSchema.table(
  "audience_demographics_snapshots",
  {
    id: bigint("id", { mode: "number" })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    connectionId: uuid("connection_id").notNull(),
    accountId: uuid("account_id").notNull(),
    socialAccountId: uuid("social_account_id").notNull(),
    networkCode: text("network_code").notNull(),
    provenance: text("provenance").notNull().default("official_api_analytics"),
    collectedAt: timestamptz("collected_at").notNull(),
    windowStartDate: date("window_start_date").notNull(),
    windowEndDate: date("window_end_date").notNull(),
    dimension: text("dimension").notNull(),
    availability: text("availability").notNull(),
    distribution: jsonb("distribution").notNull().default([]),
    retentionExpiresAt: timestamptz("retention_expires_at"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
);

/** 0456 (SAD): probatory log of the demographic display consents, append-only (RG-CONF20). */
export const audienceSharingConsentEvents = socialSchema.table(
  "audience_sharing_consent_events",
  {
    id: bigint("id", { mode: "number" })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    accountId: uuid("account_id").notNull(),
    socialAccountId: uuid("social_account_id").notNull(),
    networkCode: text("network_code").notNull(),
    dimension: text("dimension").notNull(),
    isSharedWithBrands: boolean("is_shared_with_brands").notNull(),
    includesOfficialApi: boolean("includes_official_api").notNull(),
    source: text("source").notNull(),
    labelVersion: text("label_version"),
    requestId: uuid("request_id"),
    occurredAt: timestamptz("occurred_at").notNull().defaultNow(),
  },
);

/** 0456 (SAD): current demographic display consent of a line, per dimension; absent row = false. */
export const audienceSharingConsents = socialSchema.table(
  "audience_sharing_consents",
  {
    socialAccountId: uuid("social_account_id").notNull(),
    accountId: uuid("account_id").notNull(),
    dimension: text("dimension").notNull(),
    isSharedWithBrands: boolean("is_shared_with_brands")
      .notNull()
      .default(false),
    includesOfficialApi: boolean("includes_official_api")
      .notNull()
      .default(false),
    labelVersion: text("label_version"),
    lastEventId: bigint("last_event_id", { mode: "number" }).notNull(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.socialAccountId, table.dimension] }),
  ],
);

/** 0460 (SAG): history of the Trust and Performance scores of a line and of the account composite. */
export const scoreSnapshots = socialSchema.table("score_snapshots", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  accountId: uuid("account_id").notNull(),
  socialAccountId: uuid("social_account_id"),
  networkCode: text("network_code"),
  scoreType: text("score_type").notNull(),
  formulaVersion: text("formula_version").notNull(),
  status: text("status").notNull(),
  value: smallint("value"),
  confidence: text("confidence").notNull(),
  periodStart: date("period_start").notNull(),
  periodEnd: date("period_end").notNull(),
  asOf: date("as_of").notNull(),
  computedAt: timestamptz("computed_at").notNull().defaultNow(),
  subScores: jsonb("sub_scores").notNull().default({}),
  formatBreakdown: jsonb("format_breakdown").notNull().default([]),
  explanationCodes: text("explanation_codes")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  adviceCodes: text("advice_codes")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  disparity: boolean("disparity"),
  isCurrent: boolean("is_current").notNull().default(true),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

/** 0460 (SAG, SAFS-6): integrity signals of a line, one per domain key, review status kept. */
export const anomalySignals = socialSchema.table("anomaly_signals", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  accountId: uuid("account_id").notNull(),
  socialAccountId: uuid("social_account_id").notNull(),
  networkCode: text("network_code").notNull(),
  signalCode: text("signal_code").notNull(),
  signalKey: text("signal_key").notNull(),
  windowStart: date("window_start").notNull(),
  windowEnd: date("window_end").notNull(),
  deduction: numeric("deduction", { precision: 6, scale: 2 }).notNull(),
  requiresReview: boolean("requires_review").notNull(),
  status: text("status").notNull().default("open"),
  detectedAt: timestamptz("detected_at").notNull().defaultNow(),
  lastDetectedAt: timestamptz("last_detected_at").notNull().defaultNow(),
  reviewedByAccountId: uuid("reviewed_by_account_id"),
  reviewedAt: timestamptz("reviewed_at"),
});

/** 0460 (SAG, RG-SC02): versioned prior curves, six anchors p10..p95, one active version per cell. */
export const benchmarkPriors = socialSchema.table("benchmark_priors", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  networkCode: text("network_code").notNull(),
  contentFormat: text("content_format").notNull(),
  audienceTier: text("audience_tier").notNull(),
  metric: text("metric").notNull(),
  signature: text("signature").notNull(),
  priorVersion: text("prior_version").notNull(),
  p10: numeric("p10").notNull(),
  p25: numeric("p25").notNull(),
  p50: numeric("p50").notNull(),
  p75: numeric("p75").notNull(),
  p90: numeric("p90").notNull(),
  p95: numeric("p95").notNull(),
  source: text("source").notNull(),
  isActive: boolean("is_active").notNull().default(false),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

/** 0460 (SAG, D123): cohort values of a line, never read with their identifier, erased at disconnection. */
export const benchmarkCohortSamples = socialSchema.table(
  "benchmark_cohort_samples",
  {
    socialAccountId: uuid("social_account_id").notNull(),
    accountId: uuid("account_id").notNull(),
    networkCode: text("network_code").notNull(),
    contentFormat: text("content_format").notNull(),
    audienceTier: text("audience_tier").notNull(),
    topicCode: text("topic_code"),
    metric: text("metric").notNull(),
    signature: text("signature").notNull(),
    value: numeric("value").notNull(),
    refreshedAt: timestamptz("refreshed_at").notNull().defaultNow(),
  },
  (table) => [
    primaryKey({
      columns: [
        table.socialAccountId,
        table.contentFormat,
        table.metric,
        table.signature,
      ],
    }),
  ],
);

/** 0460 (SAG, RG-SC03): the score queue, one row per line, settled when its generation is unchanged. */
export const scoreJobs = socialSchema.table("score_jobs", {
  socialAccountId: uuid("social_account_id").primaryKey(),
  accountId: uuid("account_id").notNull(),
  networkCode: text("network_code").notNull(),
  reasons: text("reasons").array().notNull(),
  generation: bigint("generation", { mode: "number" }).notNull().default(1),
  availableAt: timestamptz("available_at").notNull().defaultNow(),
  attempts: smallint("attempts").notNull().default(0),
  lockedBy: text("locked_by"),
  lockedAt: timestamptz("locked_at"),
  lastErrorCode: text("last_error_code"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
});
