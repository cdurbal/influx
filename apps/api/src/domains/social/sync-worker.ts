// E-7 `social.sync_accounts` worker orchestration (docs/social-apis/02 §4.1–4.4, 03 §3.C–E,
// RG-SA14, RG-SA20..RG-SA24, RG-SA34, CL-8, CL-9, DG-6, DG-10; 0413/0415/0417; sab/07.md).
// Sole caller of `withElevatedTransaction(..., "social.sync_accounts", ...)` (`T6.1`).
// Strict transaction boundary (02 §18.4 G4): ZERO outbound HTTP calls inside SQL transactions.
// Never logs tokens, code verifiers, raw handles, external URLs or raw provider payloads (D60, T13).
import type { SocialNetworkCode } from "@influx/contracts/social";
import { randomUUID } from "node:crypto";
import {
  withElevatedTransaction,
  type ElevatedResult,
  type Transaction,
  type WorkerDatabase,
} from "../../db/index.ts";
import { sqlStateOf } from "../../db/sql-state.ts";
import {
  TokenDecryptionError,
  type TokenCipher,
} from "../../platform/token-cipher.ts";
import type {
  NormalizedDemographicSlice,
  OAuthTokenSet,
  ProviderResult,
  SocialProvider,
} from "./contracts.ts";
import {
  computeAvgCommentsLast12FromBatch,
  computePostsLast30DaysFromBatch,
} from "./derived-metrics.ts";
import { classifyProviderError, ProviderError } from "./errors.ts";
import { dedupeScopes } from "./oauth-service.ts";
import type { SocialProviderRegistry } from "./registry.ts";
import type { RevocationPurgeOutcome } from "./retention-worker.ts";
import {
  applyOfficialProjection,
  claimSyncJobs,
  completeSyncJob,
  persistSyncSnapshots,
  recordQuotaUsage,
  recoverStaleSyncJobs,
  scheduleDuePeriodicSyncs,
  upsertSocialTokensAsWorker,
  wipeSocialTokens,
  readSocialTokensForSync,
  type ClaimedSyncJob,
  type CompleteSyncJobConnectionStatus,
  type CompleteSyncJobOutcome,
  type PersistAccountSnapshotPayload,
  type PersistContentItemPayload,
  type PersistDemographicsSlicePayload,
  type QuotaUsageBucketState,
  type RecoveredSyncJob,
  type ScheduledPeriodicSync,
  type StoredSyncTokensRow,
} from "./worker/repository.ts";

/** Active polling delay when at least one sync job was claimed in the previous turn. */
export const SOCIAL_ACTIVE_INTERVAL_MS = 2_000;
/** Idle polling delay when no sync job was claimed. */
export const SOCIAL_IDLE_INTERVAL_MS = 5_000;
/** Stale processing job recovery cadence (60 s). */
export const SOCIAL_RECOVER_INTERVAL_MS = 60_000;
/** Hourly `periodic_sync` scheduler cadence (1 h, 03 RG-SA20). */
export const SOCIAL_SCHEDULE_INTERVAL_MS = 3_600_000;
/** Hourly retention & expired OAuth state purge cadence (1 h, DG-10). */
export const SOCIAL_RETENTION_SWEEP_INTERVAL_MS = 3_600_000;
/** Crash recovery threshold for jobs stuck in `processing` (10 min, RG-SA23). */
export const SOCIAL_STALE_JOB_SECONDS = 600;
/** Proactive access token refresh lead time (5 min, RG-SA14). */
export const SOCIAL_TOKEN_REFRESH_LEAD_MS = 5 * 60_000;
/** Exponential backoff delays in seconds before jitter: 1m, 5m, 15m, 1h, 6h (RG-SA23, max 5). */
export const SOCIAL_RETRY_BACKOFF_SECONDS = [
  60, 300, 900, 3_600, 21_600,
] as const;
/** Symmetric jitter factor (±20%) applied to transient retry delays. */
export const SOCIAL_RETRY_JITTER_RATIO = 0.2;
/** Default fallback pause in seconds when a provider omits `Retry-After` on 429/quotaExceeded. */
export const DEFAULT_QUOTA_PAUSE_SECONDS = 900;
/** Deferral delay in seconds when a provider kill-switch is off in the process environment. */
export const PROVIDER_DISABLED_RETRY_SECONDS = 3_600;

const DEFAULT_CLAIM_LIMIT = 10;
const DEFAULT_SCHEDULE_LIMIT = 100;
const DEFAULT_ACCOUNT_WINDOW_DAYS = 90;
const DEFAULT_CONTENT_LOOKBACK_DAYS = 180;
const DEFAULT_CONTENT_MAX_ITEMS = 150;
const FALLBACK_QUOTA_BUDGET = 10_000;
const MAX_RETRY_DELAY_SECONDS = 86_400;
const NO_DATA_FOUND = "P0002";

const DEFAULT_QUOTA_BUDGETS: Partial<Record<SocialNetworkCode, number>> = {
  youtube: 10_000,
};

const KNOWN_BUCKET_NETWORKS: readonly SocialNetworkCode[] = [
  "youtube",
  "instagram",
  "tiktok",
  "facebook",
];

const PACIFIC_DATE_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export type SocialSyncWorkerLogger = {
  info(object: object, message: string): void;
  warn(object: object, message: string): void;
  error(object: object, message: string): void;
};

export type SocialRetentionDelegate = {
  purgeRevokedConnection(connectionId: string): Promise<RevocationPurgeOutcome>;
  tick?(signal: AbortSignal): Promise<void>;
};

export type SocialSyncWorkerDependencies = {
  readonly database: WorkerDatabase;
  readonly registry: SocialProviderRegistry;
  readonly cipher: TokenCipher;
  readonly retention: SocialRetentionDelegate;
  readonly worker: string;
  readonly logger: SocialSyncWorkerLogger;
  readonly now: () => number;
  readonly sleep: (ms: number, signal?: AbortSignal) => Promise<void>;
  readonly random?: () => number;
  readonly quotaBudgets?: Partial<Record<SocialNetworkCode, number>>;
  readonly claimLimit?: number;
  readonly scheduleLimit?: number;
  readonly staleAfterSeconds?: number;
  readonly activeIntervalMs?: number;
  readonly idleIntervalMs?: number;
  readonly recoverIntervalMs?: number;
  readonly scheduleIntervalMs?: number;
  readonly retentionIntervalMs?: number;
};

export type SocialSyncWorker = {
  recoverStale(): Promise<RecoveredSyncJob[]>;
  scheduleDue(): Promise<ScheduledPeriodicSync[]>;
  turn(signal: AbortSignal): Promise<number>;
  run(signal: AbortSignal): Promise<void>;
};

/**
 * Computes the quota bucket key for `networkCode` at `nowMs`.
 * YouTube resets daily at midnight Pacific Time (`YYYY-MM-DD-PT`, 06 §3.2); other providers use UTC.
 */
export function quotaBucketKeyFor(
  networkCode: SocialNetworkCode,
  nowMs: number,
): string {
  if (networkCode === "youtube") {
    const parts = PACIFIC_DATE_FORMAT.formatToParts(new Date(nowMs));
    const year = parts.find((part) => part.type === "year")?.value ?? "1970";
    const month = parts.find((part) => part.type === "month")?.value ?? "01";
    const day = parts.find((part) => part.type === "day")?.value ?? "01";
    return `${year}-${month}-${day}-PT`;
  }
  return `${new Date(nowMs).toISOString().slice(0, 10)}-UTC`;
}

/**
 * Computes exponential backoff with ±20% jitter on `[1m, 5m, 15m, 1h, 6h]` (`03 RG-SA23`).
 * `randomUnit` in `[0, 1]` is injectable for deterministic tests.
 */
export function computeRetryDelaySeconds(
  attemptNumber: number,
  randomUnit: number = Math.random(),
): number {
  const index = Math.max(
    0,
    Math.min(attemptNumber - 1, SOCIAL_RETRY_BACKOFF_SECONDS.length - 1),
  );
  const base = SOCIAL_RETRY_BACKOFF_SECONDS[index] ?? 60;
  const clampedRandom = Number.isFinite(randomUnit)
    ? Math.max(0, Math.min(1, randomUnit))
    : 0.5;
  const multiplier = 1 + (clampedRandom * 2 - 1) * SOCIAL_RETRY_JITTER_RATIO;
  return Math.max(
    1,
    Math.min(MAX_RETRY_DELAY_SECONDS, Math.round(base * multiplier)),
  );
}

function isMinorAgeBandCode(code: string): boolean {
  const normalized = code.trim().toLowerCase();
  if (
    normalized === "13_17" ||
    normalized === "age13-17" ||
    normalized === "0_17" ||
    normalized === "under_18"
  ) {
    return true;
  }
  return /^(?:age)?(?:0|1[0-7])(?:[-_](?:1[0-7]|18))?$/.test(normalized);
}

/**
 * Defense-in-depth enforcement of `03 RG-SA34` / `D15`: drops any `< 18` age band before DB
 * persistence without renormalizing the remaining adult shares.
 */
export function filterAdultDemographics(
  slices: readonly NormalizedDemographicSlice[],
): PersistDemographicsSlicePayload[] {
  return slices.map((slice) => {
    if (slice.dimension !== "age") {
      return slice;
    }
    return {
      ...slice,
      distribution: slice.distribution.filter(
        (bucket) => !isMinorAgeBandCode(bucket.code),
      ),
    };
  });
}

function formatIsoDateUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function needsAccessTokenRefresh(
  jobKind: ClaimedSyncJob["jobKind"],
  accessTokenExpiresAt: string | null,
  nowMs: number,
): boolean {
  if (jobKind === "token_refresh") {
    return true;
  }
  if (accessTokenExpiresAt === null) {
    return false;
  }
  const expiresMs = Date.parse(accessTokenExpiresAt);
  if (Number.isNaN(expiresMs)) {
    return false;
  }
  return expiresMs <= nowMs + SOCIAL_TOKEN_REFRESH_LEAD_MS;
}

function isAccessTokenExpired(
  accessTokenExpiresAt: string | null,
  nowMs: number,
): boolean {
  if (accessTokenExpiresAt === null) {
    return false;
  }
  const expiresMs = Date.parse(accessTokenExpiresAt);
  return !Number.isNaN(expiresMs) && expiresMs <= nowMs;
}

export function createSocialSyncWorker(
  dependencies: SocialSyncWorkerDependencies,
): SocialSyncWorker {
  const { database, registry, cipher, retention, worker, logger, now, sleep } =
    dependencies;
  const random = dependencies.random ?? (() => Math.random());
  const claimLimit = dependencies.claimLimit ?? DEFAULT_CLAIM_LIMIT;
  const scheduleLimit = dependencies.scheduleLimit ?? DEFAULT_SCHEDULE_LIMIT;
  const staleAfterSeconds =
    dependencies.staleAfterSeconds ?? SOCIAL_STALE_JOB_SECONDS;
  const activeIntervalMs =
    dependencies.activeIntervalMs ?? SOCIAL_ACTIVE_INTERVAL_MS;
  const idleIntervalMs = dependencies.idleIntervalMs ?? SOCIAL_IDLE_INTERVAL_MS;
  const recoverIntervalMs =
    dependencies.recoverIntervalMs ?? SOCIAL_RECOVER_INTERVAL_MS;
  const scheduleIntervalMs =
    dependencies.scheduleIntervalMs ?? SOCIAL_SCHEDULE_INTERVAL_MS;
  const retentionIntervalMs =
    dependencies.retentionIntervalMs ?? SOCIAL_RETENTION_SWEEP_INTERVAL_MS;

  const quotaBudgets: Partial<Record<SocialNetworkCode, number>> = {
    ...DEFAULT_QUOTA_BUDGETS,
    ...dependencies.quotaBudgets,
  };

  function elevated<T>(
    body: (tx: Transaction) => Promise<ElevatedResult<T>>,
  ): Promise<T> {
    return withElevatedTransaction(
      database,
      "social.sync_accounts",
      randomUUID(),
      body,
    );
  }

  function budgetFor(networkCode: SocialNetworkCode): number {
    return quotaBudgets[networkCode] ?? FALLBACK_QUOTA_BUDGET;
  }

  function currentBucketKeys(): Partial<Record<SocialNetworkCode, string>> {
    const nowMs = now();
    const keys: Partial<Record<SocialNetworkCode, string>> = {};
    const networks = new Set<SocialNetworkCode>([
      ...KNOWN_BUCKET_NETWORKS,
      ...registry.listRegisteredNetworks(),
    ]);
    for (const network of networks) {
      keys[network] = quotaBucketKeyFor(network, nowMs);
    }
    return keys;
  }

  function logQuotaWarningIfReserved(
    quota: QuotaUsageBucketState,
    pausedUntil: string | null,
  ): void {
    if (!quota.isReserved && pausedUntil === null) {
      return;
    }
    logger.warn(
      {
        alertCode: "AL66",
        networkCode: quota.networkCode,
        bucketKey: quota.bucketKey,
        unitsUsed: quota.unitsUsed,
        unitsBudget: quota.unitsBudget,
        isReserved: quota.isReserved,
        pausedUntil,
      },
      "social.quota.reserve_or_paused",
    );
  }

  async function finalizeJob(params: {
    readonly job: ClaimedSyncJob;
    readonly outcome: CompleteSyncJobOutcome;
    readonly quotaUnitsSpent: number;
    readonly errorCode: string | null;
    readonly retryInSeconds: number | null;
    readonly consumeAttempt: boolean;
    readonly counts: Readonly<Record<string, number>>;
    readonly newConnectionStatus: CompleteSyncJobConnectionStatus | null;
    readonly pausedUntil?: string | null;
    readonly auditOnConnection?: boolean;
  }): Promise<void> {
    const { job } = params;
    const shouldRecordQuota =
      params.quotaUnitsSpent > 0 || (params.pausedUntil ?? null) !== null;
    const bucketKey = quotaBucketKeyFor(job.networkCode, now());
    const unitsBudget = budgetFor(job.networkCode);

    const { completed, quota } = await elevated(async (tx) => {
      let recordedQuota: QuotaUsageBucketState | null = null;
      if (shouldRecordQuota) {
        recordedQuota = await recordQuotaUsage(tx, {
          networkCode: job.networkCode,
          bucketKey,
          unitsDelta: params.quotaUnitsSpent,
          unitsBudget,
          pausedUntil: params.pausedUntil ?? null,
        });
      }
      const completedRow = await completeSyncJob(tx, {
        jobId: job.jobId,
        worker,
        outcome: params.outcome,
        quotaUnitsSpent: params.quotaUnitsSpent,
        errorCode: params.errorCode,
        retryInSeconds: params.retryInSeconds,
        consumeAttempt: params.consumeAttempt,
        counts: params.counts,
        newConnectionStatus: params.newConnectionStatus,
      });
      const writesConnectionEffect =
        (params.auditOnConnection ?? false) ||
        params.newConnectionStatus === "reauth_required" ||
        params.newConnectionStatus === "revoked" ||
        params.newConnectionStatus === "external_unavailable" ||
        (params.newConnectionStatus !== null &&
          (completedRow.writtenStatus === "succeeded" ||
            completedRow.writtenStatus === "partial"));
      return {
        value: { completed: completedRow, quota: recordedQuota },
        auditSubject: writesConnectionEffect ? job.connectionId : null,
      };
    });

    if (quota !== null) {
      logQuotaWarningIfReserved(quota, params.pausedUntil ?? null);
    }

    if (
      completed.connectionStatus === "external_unavailable" &&
      params.newConnectionStatus === "external_unavailable"
    ) {
      logger.warn(
        {
          alertCode: "AL70",
          jobId: job.jobId,
          connectionId: job.connectionId,
          networkCode: job.networkCode,
          errorCode: params.errorCode,
        },
        "social.sync.external_unavailable",
      );
    }
  }

  async function releaseUnstarted(
    job: ClaimedSyncJob,
    errorCode: string,
    retryInSeconds: number,
  ): Promise<void> {
    await finalizeJob({
      job,
      outcome: "retry",
      quotaUnitsSpent: 0,
      errorCode,
      retryInSeconds,
      consumeAttempt: false,
      counts: {},
      newConnectionStatus: null,
    });
    logger.info(
      {
        jobId: job.jobId,
        connectionId: job.connectionId,
        networkCode: job.networkCode,
        jobKind: job.jobKind,
        errorCode,
        retryInSeconds,
      },
      "social.sync.job_released",
    );
  }

  async function handleProviderFailure(
    job: ClaimedSyncJob,
    error: ProviderError,
    quotaUnitsSpent: number,
  ): Promise<void> {
    const errorClass = classifyProviderError(error);
    switch (errorClass) {
      case "reauth":
        await finalizeJob({
          job,
          outcome: "failed",
          quotaUnitsSpent,
          errorCode: error.code,
          retryInSeconds: null,
          consumeAttempt: true,
          counts: {},
          newConnectionStatus: "reauth_required",
        });
        logger.warn(
          {
            jobId: job.jobId,
            connectionId: job.connectionId,
            networkCode: job.networkCode,
            errorCode: error.code,
          },
          "social.sync.reauth_required",
        );
        return;

      case "unavailable":
        await finalizeJob({
          job,
          outcome: "failed",
          quotaUnitsSpent,
          errorCode: error.code,
          retryInSeconds: null,
          consumeAttempt: true,
          counts: {},
          newConnectionStatus: "external_unavailable",
        });
        return;

      case "quota": {
        const pauseSeconds = Math.max(
          1,
          Math.min(
            MAX_RETRY_DELAY_SECONDS,
            error.retryAfterSeconds ?? DEFAULT_QUOTA_PAUSE_SECONDS,
          ),
        );
        const pausedUntil = new Date(
          now() + pauseSeconds * 1_000,
        ).toISOString();
        await finalizeJob({
          job,
          outcome: "retry",
          quotaUnitsSpent,
          errorCode: error.code,
          retryInSeconds: pauseSeconds,
          consumeAttempt: false,
          counts: {},
          newConnectionStatus: null,
          pausedUntil,
        });
        return;
      }

      case "retryable": {
        const retryInSeconds = computeRetryDelaySeconds(job.attempts, random());
        await finalizeJob({
          job,
          outcome: "retry",
          quotaUnitsSpent,
          errorCode: error.code,
          retryInSeconds,
          consumeAttempt: true,
          counts: {},
          newConnectionStatus: null,
        });
        logger.warn(
          {
            jobId: job.jobId,
            connectionId: job.connectionId,
            networkCode: job.networkCode,
            attempt: job.attempts,
            maxAttempts: job.maxAttempts,
            errorCode: error.code,
            retryInSeconds,
          },
          "social.sync.retry_scheduled",
        );
        return;
      }

      case "terminal": {
        const newConnectionStatus =
          error.code === "insufficient_scope" ? "reauth_required" : null;
        await finalizeJob({
          job,
          outcome: "failed",
          quotaUnitsSpent,
          errorCode: error.code,
          retryInSeconds: null,
          consumeAttempt: true,
          counts: {},
          newConnectionStatus,
        });
        logger.warn(
          {
            jobId: job.jobId,
            connectionId: job.connectionId,
            networkCode: job.networkCode,
            errorCode: error.code,
          },
          "social.sync.failed",
        );
        return;
      }
    }
  }

  async function processRevocationCleanup(job: ClaimedSyncJob): Promise<void> {
    await elevated(async (tx) => {
      const wiped = await wipeSocialTokens(tx, job.connectionId);
      return { value: wiped, auditSubject: wiped ? job.connectionId : null };
    });

    const outcome = await retention.purgeRevokedConnection(job.connectionId);
    if (outcome.kind === "skipped_active") {
      await finalizeJob({
        job,
        outcome: "cancelled",
        quotaUnitsSpent: 0,
        errorCode: "connection_reconnected",
        retryInSeconds: null,
        consumeAttempt: true,
        counts: {},
        newConnectionStatus: null,
      });
      return;
    }
    if (outcome.kind === "not_found") {
      await finalizeJob({
        job,
        outcome: "cancelled",
        quotaUnitsSpent: 0,
        errorCode: "connection_not_found",
        retryInSeconds: null,
        consumeAttempt: true,
        counts: {},
        newConnectionStatus: null,
      });
      return;
    }

    await finalizeJob({
      job,
      outcome: "succeeded",
      quotaUnitsSpent: 0,
      errorCode: null,
      retryInSeconds: null,
      consumeAttempt: true,
      counts: {
        accountSnapshotsDeleted: outcome.summary.accountSnapshotsDeleted,
        contentItemsDeleted: outcome.summary.contentItemsDeleted,
        contentMetricsDeleted: outcome.summary.contentMetricsDeleted,
        demographicsDeleted: outcome.summary.demographicsDeleted,
      },
      newConnectionStatus: null,
      auditOnConnection: true,
    });
  }

  async function refreshConnectionTokens(
    job: ClaimedSyncJob,
    row: StoredSyncTokensRow,
    refreshToken: string | null,
    provider: SocialProvider,
    quotaSpentSoFar: number,
  ): Promise<
    | {
        readonly ok: true;
        readonly accessToken: string;
        readonly grantedScopes: readonly string[];
        readonly quotaUnitsSpent: number;
      }
    | { readonly ok: false }
  > {
    if (
      !provider.capabilities.supportsTokenRefresh ||
      provider.refreshAccessToken === undefined
    ) {
      if (job.jobKind === "token_refresh") {
        await finalizeJob({
          job,
          outcome: "failed",
          quotaUnitsSpent: quotaSpentSoFar,
          errorCode: "refresh_unsupported",
          retryInSeconds: null,
          consumeAttempt: true,
          counts: {},
          newConnectionStatus: null,
        });
        return { ok: false };
      }
      if (isAccessTokenExpired(row.accessTokenExpiresAt, now())) {
        await finalizeJob({
          job,
          outcome: "failed",
          quotaUnitsSpent: quotaSpentSoFar,
          errorCode: "token_expired",
          retryInSeconds: null,
          consumeAttempt: true,
          counts: {},
          newConnectionStatus: "reauth_required",
        });
        return { ok: false };
      }
      return {
        ok: true,
        accessToken: "",
        grantedScopes: row.grantedScopes,
        quotaUnitsSpent: quotaSpentSoFar,
      };
    }

    if (refreshToken === null || refreshToken.length === 0) {
      await finalizeJob({
        job,
        outcome: "failed",
        quotaUnitsSpent: quotaSpentSoFar,
        errorCode: "missing_refresh_token",
        retryInSeconds: null,
        consumeAttempt: true,
        counts: {},
        newConnectionStatus: "reauth_required",
      });
      return { ok: false };
    }

    const refreshResult: ProviderResult<OAuthTokenSet> = await registry.execute(
      job.networkCode,
      (live) => {
        if (live.refreshAccessToken === undefined) {
          return Promise.resolve({
            ok: false as const,
            error: new ProviderError("invalid_payload", {
              networkCode: job.networkCode,
              reasonCode: "refresh_unsupported",
            }),
          });
        }
        return live.refreshAccessToken({ refreshToken });
      },
    );

    const totalQuota = quotaSpentSoFar + (refreshResult.quotaUnitsSpent ?? 0);
    if (!refreshResult.ok) {
      await handleProviderFailure(job, refreshResult.error, totalQuota);
      return { ok: false };
    }

    const tokenSet = refreshResult.value;
    if (
      typeof tokenSet.accessToken !== "string" ||
      tokenSet.accessToken.length === 0
    ) {
      await handleProviderFailure(
        job,
        new ProviderError("invalid_payload", {
          networkCode: job.networkCode,
          reasonCode: "empty_access_token",
        }),
        totalQuota,
      );
      return { ok: false };
    }

    const nextRefreshToken =
      tokenSet.refreshToken !== null && tokenSet.refreshToken.length > 0
        ? tokenSet.refreshToken
        : refreshToken;
    const nextScopes =
      tokenSet.grantedScopes.length > 0
        ? dedupeScopes(tokenSet.grantedScopes)
        : [...row.grantedScopes];

    // DG-6 / RG-SA14: fresh random 96-bit IV + AAD bound to resolved socialAccountId.
    const accessEncrypted = cipher.encrypt(tokenSet.accessToken, {
      accountId: row.accountId,
      socialAccountId: row.socialAccountId,
      networkCode: row.networkCode,
      tokenKind: "access_token",
    });
    const refreshEncrypted = cipher.encrypt(nextRefreshToken, {
      accountId: row.accountId,
      socialAccountId: row.socialAccountId,
      networkCode: row.networkCode,
      tokenKind: "refresh_token",
    });

    try {
      await elevated(async (tx) => {
        await upsertSocialTokensAsWorker(tx, {
          connectionId: row.connectionId,
          keyVersion: accessEncrypted.keyVersion,
          accessTokenIv: accessEncrypted.iv,
          accessTokenCiphertext: accessEncrypted.ciphertext,
          accessTokenTag: accessEncrypted.authTag,
          accessTokenExpiresAt:
            tokenSet.accessTokenExpiresAt?.toISOString() ?? null,
          refreshTokenIv: refreshEncrypted.iv,
          refreshTokenCiphertext: refreshEncrypted.ciphertext,
          refreshTokenTag: refreshEncrypted.authTag,
          refreshTokenExpiresAt:
            tokenSet.refreshTokenExpiresAt?.toISOString() ??
            row.refreshTokenExpiresAt,
          tokenScopes: nextScopes,
        });
        return { value: undefined, auditSubject: row.connectionId };
      });
    } catch (error) {
      if (sqlStateOf(error) === NO_DATA_FOUND) {
        await finalizeJob({
          job,
          outcome: "cancelled",
          quotaUnitsSpent: totalQuota,
          errorCode: "connection_inactive",
          retryInSeconds: null,
          consumeAttempt: true,
          counts: {},
          newConnectionStatus: null,
        });
        return { ok: false };
      }
      throw error;
    }

    return {
      ok: true,
      accessToken: tokenSet.accessToken,
      grantedScopes: nextScopes,
      quotaUnitsSpent: totalQuota,
    };
  }

  async function processSyncOrRefreshJob(job: ClaimedSyncJob): Promise<void> {
    if (!registry.isLive(job.networkCode)) {
      await releaseUnstarted(
        job,
        "provider_disabled",
        PROVIDER_DISABLED_RETRY_SECONDS,
      );
      return;
    }
    const provider = registry.getLiveProvider(job.networkCode);
    if (provider === null) {
      await releaseUnstarted(
        job,
        "provider_disabled",
        PROVIDER_DISABLED_RETRY_SECONDS,
      );
      return;
    }

    // Step 1 (short E-7 tx): read encrypted tokens & AAD metadata.
    const tokenRow = await elevated(async (tx) => {
      const row = await readSocialTokensForSync(tx, job.connectionId);
      return {
        value: row,
        auditSubject: row === null ? null : job.connectionId,
      };
    });
    if (tokenRow === null) {
      await finalizeJob({
        job,
        outcome: "cancelled",
        quotaUnitsSpent: 0,
        errorCode: "connection_inactive",
        retryInSeconds: null,
        consumeAttempt: true,
        counts: {},
        newConnectionStatus: null,
      });
      return;
    }

    // Step 2 (CPU outside tx): decrypt access & refresh tokens with canonical AAD.
    let activeAccessToken: string;
    let decryptedRefreshToken: string | null = null;
    try {
      activeAccessToken = cipher.decrypt(
        {
          keyVersion: tokenRow.keyVersion,
          iv: tokenRow.accessTokenIv,
          ciphertext: tokenRow.accessTokenCiphertext,
          authTag: tokenRow.accessTokenTag,
        },
        {
          accountId: tokenRow.accountId,
          socialAccountId: tokenRow.socialAccountId,
          networkCode: tokenRow.networkCode,
          tokenKind: "access_token",
        },
      );
      if (
        tokenRow.refreshTokenIv !== null &&
        tokenRow.refreshTokenCiphertext !== null &&
        tokenRow.refreshTokenTag !== null
      ) {
        decryptedRefreshToken = cipher.decrypt(
          {
            keyVersion: tokenRow.keyVersion,
            iv: tokenRow.refreshTokenIv,
            ciphertext: tokenRow.refreshTokenCiphertext,
            authTag: tokenRow.refreshTokenTag,
          },
          {
            accountId: tokenRow.accountId,
            socialAccountId: tokenRow.socialAccountId,
            networkCode: tokenRow.networkCode,
            tokenKind: "refresh_token",
          },
        );
      }
    } catch (error) {
      if (error instanceof TokenDecryptionError) {
        logger.error(
          {
            jobId: job.jobId,
            connectionId: job.connectionId,
            networkCode: job.networkCode,
            errorCode: "token_decryption_failed",
          },
          "social.sync.token_decryption_failed",
        );
        await finalizeJob({
          job,
          outcome: "failed",
          quotaUnitsSpent: 0,
          errorCode: "token_decryption_failed",
          retryInSeconds: null,
          consumeAttempt: true,
          counts: {},
          newConnectionStatus: "reauth_required",
        });
        return;
      }
      throw error;
    }

    let quotaUnitsSpent = 0;
    let effectiveScopes = [...tokenRow.grantedScopes];

    // Step 3 (RG-SA14): proactive refresh when <= 5 min before expiry (outside tx, short upsert tx).
    if (
      needsAccessTokenRefresh(job.jobKind, tokenRow.accessTokenExpiresAt, now())
    ) {
      const refreshed = await refreshConnectionTokens(
        job,
        tokenRow,
        decryptedRefreshToken,
        provider,
        quotaUnitsSpent,
      );
      if (!refreshed.ok) {
        return;
      }
      quotaUnitsSpent = refreshed.quotaUnitsSpent;
      effectiveScopes = [...refreshed.grantedScopes];
      if (refreshed.accessToken.length > 0) {
        activeAccessToken = refreshed.accessToken;
      }
      if (job.jobKind === "token_refresh") {
        await finalizeJob({
          job,
          outcome: "succeeded",
          quotaUnitsSpent,
          errorCode: null,
          retryInSeconds: null,
          consumeAttempt: true,
          counts: { tokenRefreshed: 1 },
          newConnectionStatus:
            tokenRow.connectionStatus === "reauth_required"
              ? "connected"
              : null,
          auditOnConnection: true,
        });
        return;
      }
    }

    // Step 4 (strictly outside any SQL tx): collect account, content, demographics.
    const nowMs = now();
    const windowEndUtc = formatIsoDateUtc(nowMs);
    const windowStartUtc = formatIsoDateUtc(
      nowMs - DEFAULT_ACCOUNT_WINDOW_DAYS * 86_400_000,
    );
    const publishedSinceUtc = new Date(
      nowMs - DEFAULT_CONTENT_LOOKBACK_DAYS * 86_400_000,
    ).toISOString();

    let collectedAt: string | null = null;
    let accountSnapshot: PersistAccountSnapshotPayload | null = null;
    let contentItems: PersistContentItemPayload[] = [];
    let demographics: PersistDemographicsSlicePayload[] = [];
    const partialFailureCodes: string[] = [];
    let hasInsufficientScope = false;

    const recordPartialOrAbort = async (
      error: ProviderError,
      family: "account" | "content" | "demographics",
      hasAnySuccess: boolean,
    ): Promise<boolean> => {
      const errorClass = classifyProviderError(error);
      if (
        errorClass === "reauth" ||
        errorClass === "unavailable" ||
        errorClass === "quota"
      ) {
        await handleProviderFailure(job, error, quotaUnitsSpent);
        return false;
      }
      if (!hasAnySuccess) {
        await handleProviderFailure(job, error, quotaUnitsSpent);
        return false;
      }
      // RG-SA24: account metrics obtained -> keep partial data and record explicit availability.
      partialFailureCodes.push(error.code);
      if (error.code === "insufficient_scope") {
        hasInsufficientScope = true;
      }
      if (accountSnapshot !== null) {
        const key = family === "content" ? "content_metrics" : "demographics";
        if (accountSnapshot.metricAvailability[key] === undefined) {
          accountSnapshot = {
            ...accountSnapshot,
            metricAvailability: {
              ...accountSnapshot.metricAvailability,
              [key]:
                error.code === "insufficient_scope"
                  ? "permission_denied"
                  : "unavailable_by_api",
            },
          };
        }
      }
      return true;
    };

    if (provider.accountMetrics !== undefined) {
      const accountMetrics = provider.accountMetrics;
      const res = await registry.execute(job.networkCode, () =>
        accountMetrics.fetchAccountMetrics({
          accessToken: activeAccessToken,
          externalAccountId: tokenRow.externalAccountId,
          grantedScopes: effectiveScopes,
          windowStartUtc,
          windowEndUtc,
        }),
      );
      quotaUnitsSpent += res.quotaUnitsSpent ?? 0;
      if (!res.ok) {
        await handleProviderFailure(job, res.error, quotaUnitsSpent);
        return;
      }
      const { collectedAt: snapCollectedAt, ...rest } = res.value;
      collectedAt = snapCollectedAt;
      accountSnapshot = rest;
    }

    if (provider.contentMetrics !== undefined) {
      const contentMetrics = provider.contentMetrics;
      const res = await registry.execute(job.networkCode, () =>
        contentMetrics.fetchRecentContents({
          accessToken: activeAccessToken,
          externalAccountId: tokenRow.externalAccountId,
          grantedScopes: effectiveScopes,
          publishedSinceUtc,
          maxItems: DEFAULT_CONTENT_MAX_ITEMS,
        }),
      );
      quotaUnitsSpent += res.quotaUnitsSpent ?? 0;
      if (!res.ok) {
        const cont = await recordPartialOrAbort(
          res.error,
          "content",
          accountSnapshot !== null,
        );
        if (!cont) {
          return;
        }
      } else {
        collectedAt ??= res.value.collectedAt;
        // RG-SA35: the foundation derives the D61 figures a provider left `NULL` from the contents of
        // this very sync, at the snapshot instant. A provider value is kept; failed contents (branch
        // above) leave both fields untouched, never 0. A truncated batch (older uploads dropped) derives
        // posts only if its oldest item predates the 30-day window, comments only from 12 public
        // scored items; otherwise null (SAC-fix-2, EC-SAC-R-1).
        if (accountSnapshot !== null && collectedAt !== null) {
          const snapshotMs = Date.parse(collectedAt);
          if (Number.isFinite(snapshotMs)) {
            const { postsLast30Days, avgCommentsLast12 } = accountSnapshot;
            accountSnapshot = {
              ...accountSnapshot,
              postsLast30Days:
                postsLast30Days ??
                computePostsLast30DaysFromBatch(res.value, snapshotMs),
              avgCommentsLast12:
                avgCommentsLast12 ??
                computeAvgCommentsLast12FromBatch(res.value),
            };
          }
        }
        contentItems = res.value.items.map((item) => ({
          externalContentId: item.externalContentId,
          contentFormat: item.contentFormat,
          formatDetectionMethod: item.formatDetectionMethod,
          publishedAt: item.publishedAt,
          durationSeconds: item.durationSeconds,
          isLiveOrigin: item.isLiveOrigin,
          isPublic: item.isPublic,
          isExcludedFromScoring: item.isExcludedFromScoring,
          metrics:
            item.metrics === null
              ? null
              : {
                  provenance: item.metrics.provenance,
                  views: item.metrics.views,
                  reach: item.metrics.reach,
                  impressions: item.metrics.impressions,
                  likes: item.metrics.likes,
                  comments: item.metrics.comments,
                  shares: item.metrics.shares,
                  saves: item.metrics.saves,
                  avgViewDurationSec: item.metrics.avgViewDurationSec,
                  avgViewPercentageBp: item.metrics.avgViewPercentageBp,
                  metricAvailability: item.metrics.metricAvailability,
                  platformExtras: item.metrics.platformExtras,
                },
        }));
      }
    }

    if (provider.demographics !== undefined) {
      const demoProvider = provider.demographics;
      const res = await registry.execute(job.networkCode, () =>
        demoProvider.fetchAudienceDemographics({
          accessToken: activeAccessToken,
          externalAccountId: tokenRow.externalAccountId,
          grantedScopes: effectiveScopes,
          windowStartUtc,
          windowEndUtc,
        }),
      );
      quotaUnitsSpent += res.quotaUnitsSpent ?? 0;
      if (!res.ok) {
        const cont = await recordPartialOrAbort(
          res.error,
          "demographics",
          accountSnapshot !== null || contentItems.length > 0,
        );
        if (!cont) {
          return;
        }
      } else {
        collectedAt ??= res.value.collectedAt;
        demographics = filterAdultDemographics(res.value.slices);
      }
    }

    // Step 5 (one short E-7 tx): persist snapshots (with CL-9 guard), quota usage, & complete job.
    const effectiveCollectedAt = collectedAt ?? new Date(now()).toISOString();
    const hasSnapshotsToPersist =
      accountSnapshot !== null ||
      contentItems.length > 0 ||
      demographics.length > 0;
    const jobOutcome: CompleteSyncJobOutcome =
      partialFailureCodes.length > 0 ? "partial" : "succeeded";
    const newConnectionStatus: CompleteSyncJobConnectionStatus | null =
      hasInsufficientScope
        ? "partial_scopes"
        : tokenRow.connectionStatus === "reauth_required"
          ? "connected"
          : null;
    const bucketKey = quotaBucketKeyFor(job.networkCode, now());
    const unitsBudget = budgetFor(job.networkCode);

    const { persisted, quota } = await elevated(async (tx) => {
      const persistRes = hasSnapshotsToPersist
        ? await persistSyncSnapshots(tx, {
            connectionId: job.connectionId,
            collectedAt: effectiveCollectedAt,
            accountSnapshot,
            contentItems,
            demographics,
          })
        : null;

      if (persistRes !== null && !persistRes.persisted) {
        // CL-9: account erased/suspended or connection disconnected while HTTP calls ran.
        if (quotaUnitsSpent > 0) {
          await recordQuotaUsage(tx, {
            networkCode: job.networkCode,
            bucketKey,
            unitsDelta: quotaUnitsSpent,
            unitsBudget,
            pausedUntil: null,
          });
        }
        await completeSyncJob(tx, {
          jobId: job.jobId,
          worker,
          outcome: "cancelled",
          quotaUnitsSpent,
          errorCode: "connection_inactive",
          retryInSeconds: null,
          consumeAttempt: true,
          counts: {},
          newConnectionStatus: null,
        });
        return { value: { persisted: false, quota: null }, auditSubject: null };
      }

      const recordedQuota =
        quotaUnitsSpent > 0
          ? await recordQuotaUsage(tx, {
              networkCode: job.networkCode,
              bucketKey,
              unitsDelta: quotaUnitsSpent,
              unitsBudget,
              pausedUntil: null,
            })
          : null;

      const counts: Record<string, number> = {
        accountSnapshots:
          persistRes !== null && persistRes.accountSnapshotId !== null ? 1 : 0,
        contentItems: persistRes?.contentItemsUpserted ?? 0,
        contentMetrics: persistRes?.contentMetricsInserted ?? 0,
        demographics: persistRes?.demographicsInserted ?? 0,
      };
      await completeSyncJob(tx, {
        jobId: job.jobId,
        worker,
        outcome: jobOutcome,
        quotaUnitsSpent,
        errorCode: partialFailureCodes[0] ?? null,
        retryInSeconds: null,
        consumeAttempt: true,
        counts,
        newConnectionStatus,
      });

      // SAC-07 (0421, sac/modele.md §2): D61 projection and automatic badges, same transaction and
      // after the job wrote the connection status, so the door reads the final status. No HTTP here;
      // the door never raises on a business condition and writes no figure into the logs.
      if (persistRes !== null && persistRes.accountSnapshotId !== null) {
        await applyOfficialProjection(tx, {
          connectionId: job.connectionId,
          accountSnapshotId: persistRes.accountSnapshotId,
        });
      }

      return {
        value: { persisted: true, quota: recordedQuota },
        auditSubject:
          persistRes !== null || newConnectionStatus !== null
            ? job.connectionId
            : null,
      };
    });

    if (quota !== null) {
      logQuotaWarningIfReserved(quota, null);
    }

    logger.info(
      {
        jobId: job.jobId,
        connectionId: job.connectionId,
        networkCode: job.networkCode,
        jobKind: job.jobKind,
        status: persisted ? jobOutcome : "cancelled",
        quotaUnitsSpent,
        ...(partialFailureCodes.length > 0
          ? { errorCode: partialFailureCodes[0] }
          : {}),
      },
      "social.sync.job_completed",
    );
  }

  async function processClaimedJob(job: ClaimedSyncJob): Promise<void> {
    if (job.jobKind === "revocation_cleanup") {
      await processRevocationCleanup(job);
      return;
    }
    await processSyncOrRefreshJob(job);
  }

  async function recoverStale(): Promise<RecoveredSyncJob[]> {
    const recovered = await elevated(async (tx) => ({
      value: await recoverStaleSyncJobs(tx, staleAfterSeconds),
      auditSubject: null,
    }));
    if (recovered.length > 0) {
      logger.info(
        {
          count: recovered.length,
          failed: recovered.filter((row) => row.writtenStatus === "failed")
            .length,
        },
        "social.sync.stale_recovered",
      );
    }
    return recovered;
  }

  async function scheduleDue(): Promise<ScheduledPeriodicSync[]> {
    const scheduled = await elevated(async (tx) => ({
      value: await scheduleDuePeriodicSyncs(tx, scheduleLimit),
      auditSubject: null,
    }));
    if (scheduled.length > 0) {
      logger.info(
        { count: scheduled.length },
        "social.sync.periodic_scheduled",
      );
    }
    return scheduled;
  }

  async function turn(signal: AbortSignal): Promise<number> {
    if (signal.aborted) {
      return 0;
    }
    const bucketKeys = currentBucketKeys();
    const claimed = await elevated(async (tx) => ({
      value: await claimSyncJobs(tx, {
        worker,
        limit: claimLimit,
        bucketKeys,
      }),
      auditSubject: null,
    }));

    for (const job of claimed) {
      if (signal.aborted) {
        await releaseUnstarted(job, "worker_stopping", 0);
        continue;
      }
      try {
        await processClaimedJob(job);
      } catch (error) {
        logger.error(
          {
            jobId: job.jobId,
            connectionId: job.connectionId,
            networkCode: job.networkCode,
            jobKind: job.jobKind,
            sqlState: sqlStateOf(error),
          },
          "social.sync.job_error",
        );
        try {
          await finalizeJob({
            job,
            outcome: "retry",
            quotaUnitsSpent: 0,
            errorCode: "unexpected_worker_error",
            retryInSeconds: computeRetryDelaySeconds(job.attempts, random()),
            consumeAttempt: true,
            counts: {},
            newConnectionStatus: null,
          });
        } catch (releaseError) {
          logger.error(
            {
              jobId: job.jobId,
              sqlState: sqlStateOf(releaseError),
            },
            "social.sync.job_release_failed",
          );
        }
      }
    }

    return claimed.length;
  }

  async function safeRecover(): Promise<void> {
    try {
      await recoverStale();
    } catch (error) {
      logger.error(
        { sqlState: sqlStateOf(error) },
        "social.sync.recover_failed",
      );
    }
  }

  async function safeSchedule(): Promise<void> {
    try {
      await scheduleDue();
    } catch (error) {
      logger.error(
        { sqlState: sqlStateOf(error) },
        "social.sync.schedule_failed",
      );
    }
  }

  async function safeRetentionTick(signal: AbortSignal): Promise<void> {
    if (retention.tick === undefined || signal.aborted) {
      return;
    }
    try {
      await retention.tick(signal);
    } catch (error) {
      logger.error(
        { sqlState: sqlStateOf(error) },
        "social.retention.tick_failed",
      );
    }
  }

  async function run(signal: AbortSignal): Promise<void> {
    await safeRecover();
    let lastRecover = now();
    await safeSchedule();
    let lastSchedule = now();
    await safeRetentionTick(signal);
    let lastRetention = now();

    while (!signal.aborted) {
      let claimedCount = 0;
      try {
        claimedCount = await turn(signal);
      } catch (error) {
        logger.error(
          { sqlState: sqlStateOf(error) },
          "social.sync.turn_failed",
        );
      }
      if (signal.aborted) {
        break;
      }
      await sleep(claimedCount > 0 ? activeIntervalMs : idleIntervalMs, signal);
      if (signal.aborted) {
        break;
      }
      if (now() - lastRecover >= recoverIntervalMs) {
        await safeRecover();
        lastRecover = now();
      }
      if (!signal.aborted && now() - lastSchedule >= scheduleIntervalMs) {
        await safeSchedule();
        lastSchedule = now();
      }
      if (!signal.aborted && now() - lastRetention >= retentionIntervalMs) {
        await safeRetentionTick(signal);
        lastRetention = now();
      }
    }
  }

  return {
    recoverStale,
    scheduleDue,
    turn,
    run,
  };
}
