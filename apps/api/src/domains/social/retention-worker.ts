// E-9 `social.purge_retention` worker orchestration (docs/social-apis/02 §4.4, DG-10, 0413/0414;
// sab/07.md). Sole caller of `withElevatedTransaction(..., "social.purge_retention", ...)` (`T6.1`).
// Handles:
// - Targeted `revocation_cleanup` purge (< 24 h SLA after disconnect/revocation);
// - Bounded 30-day expired raw snapshot purge (`retention_expires_at < now()`);
// - Hourly `social.oauth_states` expired state cleanup past the grace window.
// Zero PII, zero raw URLs or handles in logs (D60).
import { randomUUID } from "node:crypto";
import {
  withElevatedTransaction,
  type ElevatedResult,
  type Transaction,
  type WorkerDatabase,
} from "../../db/index.ts";
import { sqlStateOf } from "../../db/sql-state.ts";
import {
  purgeExpiredOAuthStates,
  purgeExpiredRetention,
  type PurgedRetentionRow,
} from "./worker/repository.ts";

/** Maximum rows deleted per table per SQL batch in `social.purge_expired_retention`. */
export const RETENTION_PURGE_BATCH_LIMIT = 1_000;
/** Bounded batches per sweep turn so a large backlog yields across worker cycles. */
export const RETENTION_PURGE_MAX_BATCHES = 20;
/** Grace window before deleting expired `social.oauth_states` rows (1 h, 0414 default). */
export const OAUTH_STATES_GRACE_SECONDS = 3_600;
/** Maximum `social.oauth_states` rows deleted per batch. */
export const OAUTH_STATES_PURGE_LIMIT = 1_000;

const NOT_IN_PREREQUISITE_STATE = "55000";
const NO_DATA_FOUND = "P0002";

export type SocialRetentionLogger = {
  info(object: object, message: string): void;
  warn(object: object, message: string): void;
  error(object: object, message: string): void;
};

export type PurgedRetentionTotals = {
  readonly connectionsAffected: number;
  readonly accountSnapshotsDeleted: number;
  readonly contentItemsDeleted: number;
  readonly contentMetricsDeleted: number;
  readonly demographicsDeleted: number;
};

export type RevocationPurgeOutcome =
  | { readonly kind: "purged"; readonly summary: PurgedRetentionRow }
  | { readonly kind: "skipped_active" }
  | { readonly kind: "not_found" };

export type SocialRetentionWorkerDependencies = {
  readonly database: WorkerDatabase;
  readonly logger: SocialRetentionLogger;
  readonly batchLimit?: number;
  readonly maxBatches?: number;
  readonly oauthStatesGraceSeconds?: number;
  readonly oauthStatesLimit?: number;
};

export type SocialRetentionWorker = {
  purgeRevokedConnection(connectionId: string): Promise<RevocationPurgeOutcome>;
  purgeExpiredSnapshots(signal?: AbortSignal): Promise<PurgedRetentionTotals>;
  purgeExpiredStates(): Promise<number>;
  tick(signal: AbortSignal): Promise<void>;
};

export function createSocialRetentionWorker(
  dependencies: SocialRetentionWorkerDependencies,
): SocialRetentionWorker {
  const { database, logger } = dependencies;
  const batchLimit = dependencies.batchLimit ?? RETENTION_PURGE_BATCH_LIMIT;
  const maxBatches = dependencies.maxBatches ?? RETENTION_PURGE_MAX_BATCHES;
  const oauthStatesGraceSeconds =
    dependencies.oauthStatesGraceSeconds ?? OAUTH_STATES_GRACE_SECONDS;
  const oauthStatesLimit =
    dependencies.oauthStatesLimit ?? OAUTH_STATES_PURGE_LIMIT;

  function elevated<T>(
    body: (tx: Transaction) => Promise<ElevatedResult<T>>,
  ): Promise<T> {
    return withElevatedTransaction(
      database,
      "social.purge_retention",
      randomUUID(),
      body,
    );
  }

  async function purgeRevokedConnection(
    connectionId: string,
  ): Promise<RevocationPurgeOutcome> {
    let rows: PurgedRetentionRow[];
    try {
      rows = await elevated(async (tx) => {
        const deleted = await purgeExpiredRetention(tx, {
          connectionId,
          limit: batchLimit,
        });
        return {
          value: deleted,
          auditSubject: deleted.length > 0 ? connectionId : null,
        };
      });
    } catch (error) {
      const state = sqlStateOf(error);
      if (state === NOT_IN_PREREQUISITE_STATE) {
        logger.info(
          { connectionId, reasonCode: "connection_active" },
          "social.retention.revocation_skipped",
        );
        return { kind: "skipped_active" };
      }
      if (state === NO_DATA_FOUND) {
        logger.info(
          { connectionId, reasonCode: "connection_not_found" },
          "social.retention.revocation_skipped",
        );
        return { kind: "not_found" };
      }
      throw error;
    }

    const summary: PurgedRetentionRow = rows[0] ?? {
      connectionId,
      accountSnapshotsDeleted: 0,
      contentItemsDeleted: 0,
      contentMetricsDeleted: 0,
      demographicsDeleted: 0,
    };
    logger.info(
      {
        connectionId,
        accountSnapshotsDeleted: summary.accountSnapshotsDeleted,
        contentItemsDeleted: summary.contentItemsDeleted,
        contentMetricsDeleted: summary.contentMetricsDeleted,
        demographicsDeleted: summary.demographicsDeleted,
      },
      "social.retention.revocation_purged",
    );
    return { kind: "purged", summary };
  }

  async function purgeExpiredSnapshots(
    signal?: AbortSignal,
  ): Promise<PurgedRetentionTotals> {
    const connections = new Set<string>();
    let accountSnapshotsDeleted = 0;
    let contentItemsDeleted = 0;
    let contentMetricsDeleted = 0;
    let demographicsDeleted = 0;

    for (let batch = 0; batch < maxBatches; batch += 1) {
      if (signal?.aborted) {
        break;
      }
      const rows = await elevated(async (tx) => {
        const deleted = await purgeExpiredRetention(tx, {
          connectionId: null,
          limit: batchLimit,
        });
        return {
          value: deleted,
          auditSubject: deleted[0]?.connectionId ?? null,
        };
      });
      if (rows.length === 0) {
        break;
      }

      let batchAcct = 0;
      let batchItems = 0;
      let batchMetrics = 0;
      let batchDemo = 0;
      for (const row of rows) {
        connections.add(row.connectionId);
        batchAcct += row.accountSnapshotsDeleted;
        batchItems += row.contentItemsDeleted;
        batchMetrics += row.contentMetricsDeleted;
        batchDemo += row.demographicsDeleted;
      }
      accountSnapshotsDeleted += batchAcct;
      contentItemsDeleted += batchItems;
      contentMetricsDeleted += batchMetrics;
      demographicsDeleted += batchDemo;

      const maxTableDeleted = Math.max(
        batchAcct,
        batchItems,
        batchMetrics,
        batchDemo,
      );
      if (maxTableDeleted < batchLimit) {
        break;
      }
    }

    const totals: PurgedRetentionTotals = {
      connectionsAffected: connections.size,
      accountSnapshotsDeleted,
      contentItemsDeleted,
      contentMetricsDeleted,
      demographicsDeleted,
    };
    if (
      accountSnapshotsDeleted +
        contentItemsDeleted +
        contentMetricsDeleted +
        demographicsDeleted >
      0
    ) {
      logger.info(totals, "social.retention.expired_purged");
    }
    return totals;
  }

  async function purgeExpiredStates(): Promise<number> {
    let totalDeleted = 0;
    for (let batch = 0; batch < maxBatches; batch += 1) {
      const deleted = await elevated(async (tx) => ({
        value: await purgeExpiredOAuthStates(tx, {
          graceSeconds: oauthStatesGraceSeconds,
          limit: oauthStatesLimit,
        }),
        auditSubject: null,
      }));
      totalDeleted += deleted;
      if (deleted < oauthStatesLimit) {
        break;
      }
    }
    if (totalDeleted > 0) {
      logger.info({ deleted: totalDeleted }, "social.oauth_states.purged");
    }
    return totalDeleted;
  }

  async function tick(signal: AbortSignal): Promise<void> {
    if (signal.aborted) {
      return;
    }
    try {
      await purgeExpiredSnapshots(signal);
      if (!signal.aborted) {
        await purgeExpiredStates();
      }
    } catch (error) {
      logger.error(
        { sqlState: sqlStateOf(error) },
        "social.retention.sweep_failed",
      );
    }
  }

  return {
    purgeRevokedConnection,
    purgeExpiredSnapshots,
    purgeExpiredStates,
    tick,
  };
}
