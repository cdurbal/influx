// Worker-only SQL repository for schema `social` (docs/social-apis/02 §3.1–3.2, 03 §3.C–E,
// 0413/0415/0417; sab/07.md). Calls only the 8 SECURITY DEFINER worker doors of 0415/0417 and the
// 3 SECURITY DEFINER token vault doors of 0413 under `influx_worker_login`, plus the 5 E-8 score
// doors of 0460/0461 (SAG-05) — zero direct table privileges and zero elevated operation literals
// (`T6.3`).
// Placed at `worker/repository.ts` to obey the ESLint `**/repository.ts` Drizzle boundary
// (`EC-SAB-03-1`, 02 §5 rule 6).
import type {
  SocialConnectionStatus,
  SocialNetworkCode,
  SocialSyncJobKind,
  SocialSyncJobStatus,
} from "@influx/contracts/social";
import { sql } from "drizzle-orm";
import type { Transaction } from "../../../db/index.ts";
import type {
  NormalizedAccountMetricsSnapshot,
  NormalizedContentItem,
  NormalizedDemographicSlice,
} from "../contracts.ts";
import type { UpsertSocialTokensParams } from "../repository.ts";

const ISO_UTC = 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"';

function textArray(values: readonly string[]): string {
  return `{${values
    .map((value) => `"${value.replace(/["\\]/g, "\\$&")}"`)
    .join(",")}}`;
}

export type RecoveredSyncJob = {
  readonly jobId: string;
  readonly connectionId: string;
  readonly writtenStatus: "pending" | "failed";
};

export type ScheduledPeriodicSync = {
  readonly jobId: string;
  readonly connectionId: string;
  readonly networkCode: SocialNetworkCode;
};

export type ClaimedSyncJob = {
  readonly jobId: string;
  readonly connectionId: string;
  readonly accountId: string;
  readonly networkCode: SocialNetworkCode;
  readonly jobKind: SocialSyncJobKind;
  readonly priority: number;
  readonly attempts: number;
  readonly maxAttempts: number;
  readonly idempotencyKey: string;
};

export type QuotaUsageBucketState = {
  readonly networkCode: SocialNetworkCode;
  readonly bucketKey: string;
  readonly unitsUsed: number;
  readonly unitsBudget: number;
  readonly pausedUntil: string | null;
  readonly isReserved: boolean;
};

export type CompleteSyncJobOutcome =
  "succeeded" | "partial" | "retry" | "failed" | "cancelled";

export type CompleteSyncJobConnectionStatus =
  | "connected"
  | "partial_scopes"
  | "reauth_required"
  | "revoked"
  | "external_unavailable";

export type CompleteSyncJobParams = {
  readonly jobId: string;
  readonly worker: string;
  readonly outcome: CompleteSyncJobOutcome;
  readonly quotaUnitsSpent: number;
  readonly errorCode: string | null;
  readonly retryInSeconds: number | null;
  readonly consumeAttempt: boolean;
  readonly counts: Readonly<Record<string, number>>;
  readonly newConnectionStatus: CompleteSyncJobConnectionStatus | null;
};

export type CompletedSyncJobResult = {
  readonly jobId: string;
  readonly connectionId: string;
  readonly writtenStatus: SocialSyncJobStatus;
  readonly connectionStatus: SocialConnectionStatus;
};

export type PersistAccountSnapshotPayload = Omit<
  NormalizedAccountMetricsSnapshot,
  "collectedAt"
>;

export type PersistContentItemPayload = Omit<
  NormalizedContentItem,
  "metrics"
> & {
  readonly metrics: Omit<
    NonNullable<NormalizedContentItem["metrics"]>,
    "collectedAt"
  > | null;
};

export type PersistDemographicsSlicePayload = NormalizedDemographicSlice;

export type PersistSyncSnapshotsParams = {
  readonly connectionId: string;
  readonly collectedAt: string;
  readonly accountSnapshot: PersistAccountSnapshotPayload | null;
  readonly contentItems: readonly PersistContentItemPayload[];
  readonly demographics: readonly PersistDemographicsSlicePayload[];
};

export type PersistedSyncSnapshotsResult = {
  readonly persisted: boolean;
  readonly accountSnapshotId: string | null;
  readonly contentItemsUpserted: number;
  readonly contentMetricsInserted: number;
  readonly demographicsInserted: number;
};

export type PurgedRetentionRow = {
  readonly connectionId: string;
  readonly accountSnapshotsDeleted: number;
  readonly contentItemsDeleted: number;
  readonly contentMetricsDeleted: number;
  readonly demographicsDeleted: number;
};

export type StoredSyncTokensRow = {
  readonly connectionId: string;
  readonly accountId: string;
  readonly socialAccountId: string;
  readonly networkCode: SocialNetworkCode;
  readonly externalAccountId: string;
  readonly connectionStatus: SocialConnectionStatus;
  readonly grantedScopes: readonly string[];
  readonly keyVersion: number;
  readonly accessTokenIv: Uint8Array;
  readonly accessTokenCiphertext: Uint8Array;
  readonly accessTokenTag: Uint8Array;
  readonly accessTokenExpiresAt: string | null;
  readonly refreshTokenIv: Uint8Array | null;
  readonly refreshTokenCiphertext: Uint8Array | null;
  readonly refreshTokenTag: Uint8Array | null;
  readonly refreshTokenExpiresAt: string | null;
  readonly tokenScopes: readonly string[];
};

/** 0415/0417 §4.1: recovers sync jobs stuck in `processing` beyond `staleAfterSeconds` (> 10 min). */
export async function recoverStaleSyncJobs(
  tx: Transaction,
  staleAfterSeconds: number,
): Promise<RecoveredSyncJob[]> {
  const rows = await tx.execute<{
    job_id: string;
    connection_id: string;
    written_status: string;
  }>(
    sql`select job_id::text as job_id,
               connection_id::text as connection_id,
               written_status::text as written_status
          from social.recover_stale_sync_jobs(${staleAfterSeconds}::integer)`,
  );
  return rows.map((row) => ({
    jobId: row.job_id,
    connectionId: row.connection_id,
    writtenStatus: row.written_status as "pending" | "failed",
  }));
}

/** 0415 §4.2: enqueues due hourly `periodic_sync` jobs and advances `next_sync_at`. */
export async function scheduleDuePeriodicSyncs(
  tx: Transaction,
  limit: number,
): Promise<ScheduledPeriodicSync[]> {
  const rows = await tx.execute<{
    job_id: string;
    connection_id: string;
    network_code: string;
  }>(
    sql`select job_id::text as job_id,
               connection_id::text as connection_id,
               network_code::text as network_code
          from social.schedule_due_periodic_syncs(${limit}::integer)`,
  );
  return rows.map((row) => ({
    jobId: row.job_id,
    connectionId: row.connection_id,
    networkCode: row.network_code as SocialNetworkCode,
  }));
}

/** 0415 §4.3: claims pending jobs via `FOR UPDATE SKIP LOCKED`, obeying 80% quota reserve & pause. */
export async function claimSyncJobs(
  tx: Transaction,
  params: {
    readonly worker: string;
    readonly limit: number;
    readonly bucketKeys: Partial<Record<SocialNetworkCode, string>>;
  },
): Promise<ClaimedSyncJob[]> {
  const rows = await tx.execute<{
    job_id: string;
    connection_id: string;
    account_id: string;
    network_code: string;
    job_kind: string;
    priority: number;
    attempts: number;
    max_attempts: number;
    idempotency_key: string;
  }>(
    sql`select job_id::text as job_id,
               connection_id::text as connection_id,
               account_id::text as account_id,
               network_code::text as network_code,
               job_kind::text as job_kind,
               priority,
               attempts,
               max_attempts,
               idempotency_key::text as idempotency_key
          from social.claim_sync_jobs(
            ${params.worker}::text,
            ${params.limit}::integer,
            ${JSON.stringify(params.bucketKeys)}::text::jsonb
          )`,
  );
  return rows.map((row) => ({
    jobId: row.job_id,
    connectionId: row.connection_id,
    accountId: row.account_id,
    networkCode: row.network_code as SocialNetworkCode,
    jobKind: row.job_kind as SocialSyncJobKind,
    priority: row.priority,
    attempts: row.attempts,
    maxAttempts: row.max_attempts,
    idempotencyKey: row.idempotency_key,
  }));
}

/** 0415/0417 §4.4: atomically increments provider quota consumption and sets any `paused_until`. */
export async function recordQuotaUsage(
  tx: Transaction,
  params: {
    readonly networkCode: SocialNetworkCode;
    readonly bucketKey: string;
    readonly unitsDelta: number;
    readonly unitsBudget: number;
    readonly pausedUntil: string | null;
  },
): Promise<QuotaUsageBucketState> {
  const rows = await tx.execute<{
    network_code: string;
    bucket_key: string;
    units_used: number;
    units_budget: number;
    paused_until: string | null;
    is_reserved: boolean;
  }>(
    sql`select network_code::text as network_code,
               bucket_key::text as bucket_key,
               units_used,
               units_budget,
               case when paused_until is null then null
                    else to_char(paused_until at time zone 'UTC', ${ISO_UTC})
               end as paused_until,
               is_reserved
          from social.record_quota_usage(
            ${params.networkCode}::text,
            ${params.bucketKey}::text,
            ${params.unitsDelta}::integer,
            ${params.unitsBudget}::integer,
            ${params.pausedUntil}::timestamptz
          )`,
  );
  const row = rows[0];
  if (row === undefined) {
    throw new Error("social.record_quota_usage returned no row");
  }
  return {
    networkCode: row.network_code as SocialNetworkCode,
    bucketKey: row.bucket_key,
    unitsUsed: row.units_used,
    unitsBudget: row.units_budget,
    pausedUntil: row.paused_until,
    isReserved: row.is_reserved,
  };
}

/** 0415/0417 §4.5: closes or reschedules a claimed sync job under worker lock fencing. */
export async function completeSyncJob(
  tx: Transaction,
  params: CompleteSyncJobParams,
): Promise<CompletedSyncJobResult> {
  const rows = await tx.execute<{
    job_id: string;
    connection_id: string;
    written_status: string;
    connection_status: string;
  }>(
    sql`select job_id::text as job_id,
               connection_id::text as connection_id,
               written_status::text as written_status,
               connection_status::text as connection_status
          from social.complete_sync_job(
            ${params.jobId}::bigint,
            ${params.worker}::text,
            ${params.outcome}::text,
            ${params.quotaUnitsSpent}::integer,
            ${params.errorCode}::text,
            ${params.retryInSeconds}::integer,
            ${params.consumeAttempt}::boolean,
            ${JSON.stringify(params.counts)}::text::jsonb,
            ${params.newConnectionStatus}::text
          )`,
  );
  const row = rows[0];
  if (row === undefined) {
    throw new Error("social.complete_sync_job returned no row");
  }
  return {
    jobId: row.job_id,
    connectionId: row.connection_id,
    writtenStatus: row.written_status as SocialSyncJobStatus,
    connectionStatus: row.connection_status as SocialConnectionStatus,
  };
}

/** 0415/0417 §4.6: persists normalized account, content and adult-only demographic snapshots. */
export async function persistSyncSnapshots(
  tx: Transaction,
  params: PersistSyncSnapshotsParams,
): Promise<PersistedSyncSnapshotsResult> {
  const rows = await tx.execute<{
    persisted: boolean;
    account_snapshot_id: string | null;
    content_items_upserted: number;
    content_metrics_inserted: number;
    demographics_inserted: number;
  }>(
    sql`select persisted,
               account_snapshot_id::text as account_snapshot_id,
               content_items_upserted,
               content_metrics_inserted,
               demographics_inserted
          from social.persist_sync_snapshots(
            ${params.connectionId}::uuid,
            ${params.collectedAt}::timestamptz,
            ${params.accountSnapshot === null ? null : JSON.stringify(params.accountSnapshot)}::text::jsonb,
            ${JSON.stringify(params.contentItems)}::text::jsonb,
            ${JSON.stringify(params.demographics)}::text::jsonb
          )`,
  );
  const row = rows[0];
  if (row === undefined) {
    throw new Error("social.persist_sync_snapshots returned no row");
  }
  return {
    persisted: row.persisted,
    accountSnapshotId: row.account_snapshot_id,
    contentItemsUpserted: row.content_items_upserted,
    contentMetricsInserted: row.content_metrics_inserted,
    demographicsInserted: row.demographics_inserted,
  };
}

/**
 * 0423 (SAC 06, sac/modele.md §2): projects the just-persisted account snapshot on the official
 * badges and the D61 figures, in the same transaction as `persistSyncSnapshots`. The door never
 * raises on a business condition (unknown connection, foreign snapshot: nothing happens).
 */
export async function applyOfficialProjection(
  tx: Transaction,
  params: {
    readonly connectionId: string;
    readonly accountSnapshotId: string;
  },
): Promise<void> {
  await tx.execute(
    sql`select social.apply_official_projection(
            ${params.connectionId}::uuid,
            ${params.accountSnapshotId}::bigint
          )`,
  );
}

/** 0415 §4.7: targeted `revocation_cleanup` purge or bounded 30-day retention expiration sweep. */
export async function purgeExpiredRetention(
  tx: Transaction,
  params: { readonly connectionId: string | null; readonly limit: number },
): Promise<PurgedRetentionRow[]> {
  const rows = await tx.execute<{
    connection_id: string;
    account_snapshots_deleted: number;
    content_items_deleted: number;
    content_metrics_deleted: number;
    demographics_deleted: number;
  }>(
    sql`select connection_id::text as connection_id,
               account_snapshots_deleted,
               content_items_deleted,
               content_metrics_deleted,
               demographics_deleted
          from social.purge_expired_retention(
            ${params.connectionId}::uuid,
            ${params.limit}::integer
          )`,
  );
  return rows.map((row) => ({
    connectionId: row.connection_id,
    accountSnapshotsDeleted: row.account_snapshots_deleted,
    contentItemsDeleted: row.content_items_deleted,
    contentMetricsDeleted: row.content_metrics_deleted,
    demographicsDeleted: row.demographics_deleted,
  }));
}

/** 0415 §4.8: deletes expired `social.oauth_states` rows past the grace window. */
export async function purgeExpiredOAuthStates(
  tx: Transaction,
  params: { readonly graceSeconds: number; readonly limit: number },
): Promise<number> {
  const rows = await tx.execute<{ deleted: number }>(
    sql`select social.purge_expired_oauth_states(
          ${params.graceSeconds}::integer,
          ${params.limit}::integer
        ) as deleted`,
  );
  const row = rows[0];
  if (row === undefined) {
    throw new Error("social.purge_expired_oauth_states returned no row");
  }
  return row.deleted;
}

/**
 * 0413 §9: reads encrypted OAuth tokens and AAD binding fields for an active connection.
 * `granted_scopes` and `token_scopes` are converted via `to_jsonb` because `ConnectionPool` uses
 * `fetch_types: false` (so raw `text[]` columns would otherwise be returned as `"{...}"` text).
 */
export async function readSocialTokensForSync(
  tx: Transaction,
  connectionId: string,
): Promise<StoredSyncTokensRow | null> {
  const rows = await tx.execute<{
    connection_id: string;
    account_id: string;
    social_account_id: string;
    network_code: string;
    external_account_id: string;
    connection_status: string;
    granted_scopes: string[];
    key_version: number;
    access_token_iv: Uint8Array;
    access_token_ciphertext: Uint8Array;
    access_token_tag: Uint8Array;
    access_token_expires_at: string | null;
    refresh_token_iv: Uint8Array | null;
    refresh_token_ciphertext: Uint8Array | null;
    refresh_token_tag: Uint8Array | null;
    refresh_token_expires_at: string | null;
    token_scopes: string[];
  }>(
    sql`select connection_id::text as connection_id,
               account_id::text as account_id,
               social_account_id::text as social_account_id,
               network_code::text as network_code,
               external_account_id::text as external_account_id,
               connection_status::text as connection_status,
               pg_catalog.to_jsonb(granted_scopes) as granted_scopes,
               key_version,
               access_token_iv,
               access_token_ciphertext,
               access_token_tag,
               case when access_token_expires_at is null then null
                    else to_char(access_token_expires_at at time zone 'UTC', ${ISO_UTC})
               end as access_token_expires_at,
               refresh_token_iv,
               refresh_token_ciphertext,
               refresh_token_tag,
               case when refresh_token_expires_at is null then null
                    else to_char(refresh_token_expires_at at time zone 'UTC', ${ISO_UTC})
               end as refresh_token_expires_at,
               pg_catalog.to_jsonb(token_scopes) as token_scopes
          from social.read_for_sync(${connectionId}::uuid)`,
  );
  const row = rows[0];
  if (row === undefined) {
    return null;
  }
  return {
    connectionId: row.connection_id,
    accountId: row.account_id,
    socialAccountId: row.social_account_id,
    networkCode: row.network_code as SocialNetworkCode,
    externalAccountId: row.external_account_id,
    connectionStatus: row.connection_status as SocialConnectionStatus,
    grantedScopes: row.granted_scopes,
    keyVersion: row.key_version,
    accessTokenIv: row.access_token_iv,
    accessTokenCiphertext: row.access_token_ciphertext,
    accessTokenTag: row.access_token_tag,
    accessTokenExpiresAt: row.access_token_expires_at,
    refreshTokenIv: row.refresh_token_iv,
    refreshTokenCiphertext: row.refresh_token_ciphertext,
    refreshTokenTag: row.refresh_token_tag,
    refreshTokenExpiresAt: row.refresh_token_expires_at,
    tokenScopes: row.token_scopes,
  };
}

/** 0413 §9: rotates or updates encrypted AES-256-GCM tokens in `social.oauth_tokens` as worker. */
export async function upsertSocialTokensAsWorker(
  tx: Transaction,
  params: UpsertSocialTokensParams,
): Promise<void> {
  await tx.execute(
    sql`select social.upsert_tokens(
          ${params.connectionId}::uuid,
          ${params.keyVersion}::smallint,
          ${params.accessTokenIv}::bytea,
          ${params.accessTokenCiphertext}::bytea,
          ${params.accessTokenTag}::bytea,
          ${params.accessTokenExpiresAt}::timestamptz,
          ${params.refreshTokenIv}::bytea,
          ${params.refreshTokenCiphertext}::bytea,
          ${params.refreshTokenTag}::bytea,
          ${params.refreshTokenExpiresAt}::timestamptz,
          ${textArray(params.tokenScopes)}::text[]
        )`,
  );
}

/** 0413 §9: wipes `social.oauth_tokens` for a connection as worker (idempotent). */
export async function wipeSocialTokens(
  tx: Transaction,
  connectionId: string,
): Promise<boolean> {
  const rows = await tx.execute<{ wiped: boolean }>(
    sql`select social.wipe_tokens(${connectionId}::uuid) as wiped`,
  );
  return rows[0]?.wiped ?? false;
}

// E-8 `social.compute_scores` (SAG-05, 0460/0461, sag/modele.md §2-§3): the five worker doors of the
// score queue. The documents are returned as they come (jsonb, parsed by the driver); the worker maps
// them explicitly into the engine input (score-worker.ts), a missing field never becoming a 0.

export type ClaimedScoreJob = {
  readonly socialAccountId: string;
  readonly accountId: string;
  readonly networkCode: string;
  /** `bigint` kept as its decimal text, handed back unchanged to `persist_scores`. */
  readonly generation: string;
  readonly reasons: readonly string[];
  readonly attempts: number;
};

export type PersistScoresResult = {
  readonly persisted: boolean;
  readonly settled: boolean;
  readonly newSignals: number;
};

function jsonDocument(value: unknown): unknown {
  return typeof value === "string" ? (JSON.parse(value) as unknown) : value;
}

/** 0460 §10.2: claims due score jobs (FOR UPDATE SKIP LOCKED, stale locks taken over). */
export async function claimScoreJobs(
  tx: Transaction,
  params: {
    readonly worker: string;
    readonly limit: number;
    readonly staleAfterSeconds: number;
  },
): Promise<ClaimedScoreJob[]> {
  const rows = await tx.execute<{
    social_account_id: string;
    account_id: string;
    network_code: string;
    generation: string;
    reasons: string[] | null;
    attempts: number;
  }>(
    sql`select social_account_id::text as social_account_id,
               account_id::text as account_id,
               network_code,
               generation::text as generation,
               pg_catalog.to_jsonb(reasons) as reasons,
               attempts::integer as attempts
          from social.claim_score_jobs(
            ${params.worker}::text,
            ${params.limit}::integer,
            ${params.staleAfterSeconds}::integer
          )`,
  );
  return rows.map((row) => ({
    socialAccountId: row.social_account_id,
    accountId: row.account_id,
    networkCode: row.network_code,
    generation: row.generation,
    reasons: row.reasons ?? [],
    attempts: row.attempts,
  }));
}

/** 0460 §10.3: the inputs of the engine for one line, one document (`null`: unknown line). */
export async function readScoringInputs(
  tx: Transaction,
  params: {
    readonly socialAccountId: string;
    readonly contentDays: number;
    readonly snapshotDays: number;
  },
): Promise<unknown> {
  const rows = await tx.execute<{ document: unknown }>(
    sql`select social.read_scoring_inputs(
            ${params.socialAccountId}::uuid,
            ${params.contentDays}::integer,
            ${params.snapshotDays}::integer
          ) as document`,
  );
  return jsonDocument(rows[0]?.document ?? null);
}

/** 0460 §10.4: the active priors and the cohort groups of at least `minSample` values. */
export async function readBenchmarks(
  tx: Transaction,
  params: { readonly networkCode: string; readonly minSample: number },
): Promise<unknown> {
  const rows = await tx.execute<{ document: unknown }>(
    sql`select social.read_benchmarks(
            ${params.networkCode}::text,
            ${params.minSample}::integer
          ) as document`,
  );
  return jsonDocument(rows[0]?.document ?? null);
}

/** 0460 §10.5 / 0461: scores, composite, signals, layer A, audit and queue in one call. */
export async function persistScores(
  tx: Transaction,
  params: {
    readonly socialAccountId: string;
    readonly generation: string;
    readonly payload: object;
  },
): Promise<PersistScoresResult> {
  const rows = await tx.execute<{ result: unknown }>(
    sql`select social.persist_scores(
            ${params.socialAccountId}::uuid,
            ${params.generation}::bigint,
            ${JSON.stringify(params.payload)}::text::jsonb
          ) as result`,
  );
  const result = jsonDocument(rows[0]?.result ?? null);
  if (typeof result !== "object" || result === null) {
    throw new Error("social.persist_scores returned no row");
  }
  const fields = result as Record<string, unknown>;
  return {
    persisted: fields.persisted === true,
    settled: fields.settled === true,
    newSignals: typeof fields.newSignals === "number" ? fields.newSignals : 0,
  };
}

/** 0460 §10.6: releases a score job with its error code, due again after a delay. */
export async function failScoreJob(
  tx: Transaction,
  params: {
    readonly socialAccountId: string;
    readonly errorCode: string;
    readonly retryAfterSeconds: number;
  },
): Promise<boolean> {
  const rows = await tx.execute<{ failed: boolean }>(
    sql`select social.fail_score_job(
            ${params.socialAccountId}::uuid,
            ${params.errorCode}::text,
            ${params.retryAfterSeconds}::integer
          ) as failed`,
  );
  return rows[0]?.failed ?? false;
}

/** One value a line feeds a peer group with (0460 §10.7: tier and topic are taken from the base). */
export type CohortSampleRow = {
  readonly format: string;
  readonly metric: string;
  readonly signature: string;
  readonly value: number;
};

/** 0460 §10.7: replaces the cohort values of a line (empty: the line feeds no cohort any more). */
export async function replaceCohortSamples(
  tx: Transaction,
  params: {
    readonly socialAccountId: string;
    readonly samples: readonly CohortSampleRow[];
  },
): Promise<number> {
  const rows = await tx.execute<{ stored: number }>(
    sql`select social.replace_cohort_samples(
            ${params.socialAccountId}::uuid,
            ${JSON.stringify(params.samples)}::text::jsonb
          )::integer as stored`,
  );
  return rows[0]?.stored ?? 0;
}

/** 0460 §10.8: enqueues every scorable line for a reason, idempotent per line; returns the count. */
export async function enqueueAllScoreJobs(
  tx: Transaction,
  params: { readonly reason: "recompute" | "benchmark_refresh" },
): Promise<number> {
  const rows = await tx.execute<{ enqueued: number }>(
    sql`select social.enqueue_all_score_jobs(${params.reason}::text)::integer as enqueued`,
  );
  return rows[0]?.enqueued ?? 0;
}
