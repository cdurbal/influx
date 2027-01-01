// Database access of the social part of the backoffice (SAI line 05; docs/mvp/jalons/sai/modele.md §3 to §5; migration
// 0466), under influx_agent or influx_admin in aal2, in the transaction of the route (withBackofficeSession). Every read
// and write goes through a DOOR of 0466 (SECURITY DEFINER, owned by influx_social_definer): since SA1-JOURNAL the two
// internal roles hold no SELECT on a social.* table, so nothing here can read one directly. The doors write their own
// register row in the same transaction (no row, nothing served). The document of the record is handed back AS IT CAME:
// reading it through a strict schema and shaping it is the work of ./views.ts. Parameterised queries only (S-1).
// Nothing here selects a token, an external account identifier, a handle nor a URL; the doors hold none of them.
import { sql } from "drizzle-orm";
import type { Transaction } from "../../../db/index.ts";
import { ISO_UTC } from "../sql-formats.ts";

type Instant = string | null;

export type AccountSocialDocument = {
  asOf: string;
  connections: unknown;
  jobs: unknown;
  snapshots: unknown;
  scores: unknown;
  signals: unknown;
};

/**
 * social.read_account_social(): the connections, the five last jobs, the last official snapshot of each connection,
 * the current scores and the signals of a creator account, journaled `social.account_social_read` by the door.
 * Null when the door answered nothing (never: it raises 42501 or P0002 instead).
 */
export async function readAccountSocial(
  tx: Transaction,
  accountId: string,
): Promise<AccountSocialDocument | null> {
  const rows = await tx.execute<{
    as_of: string;
    connections: unknown;
    jobs: unknown;
    snapshots: unknown;
    scores: unknown;
    signals: unknown;
  }>(sql`
    select to_char(now() at time zone 'UTC', ${ISO_UTC}) as as_of,
           r.connections, r.jobs, r.snapshots, r.scores, r.signals
      from social.read_account_social(${accountId}::uuid) r`);
  const row = rows[0];
  return row === undefined
    ? null
    : {
        asOf: row.as_of,
        connections: row.connections,
        jobs: row.jobs,
        snapshots: row.snapshots,
        scores: row.scores,
        signals: row.signals,
      };
}

export type SocialHealthRow = {
  network_code: string;
  units_used: number | null;
  units_budget: number | null;
  quota_state: string;
  paused_until: Instant;
  jobs_finished: number;
  jobs_failed: number;
  stale_connections: number;
  last_error_code: string | null;
};

/** social.read_social_health(): the measures of each enabled provider (administrators alone, no register). */
export async function readSocialHealth(
  tx: Transaction,
): Promise<{ asOf: string; rows: SocialHealthRow[] }> {
  const rows = await tx.execute<SocialHealthRow>(sql`
    select h.network_code, h.units_used, h.units_budget, h.quota_state,
           to_char(h.paused_until at time zone 'UTC', ${ISO_UTC}) as paused_until,
           h.jobs_finished, h.jobs_failed, h.stale_connections, h.last_error_code
      from social.read_social_health() h
     order by h.network_code`);
  const clock = await tx.execute<{ as_of: string }>(sql`
    select to_char(now() at time zone 'UTC', ${ISO_UTC}) as as_of`);
  return { asOf: clock[0]?.as_of ?? "", rows: [...rows] };
}

export type AgentSyncResult =
  | { enqueued: true; jobId: string; nextAvailableAt: string }
  | { enqueued: false; retryAfterSeconds: number };

/**
 * social.request_agent_sync(): an `on_demand_sync` job on the queue of the creator (one key, one 6 h cool-down), the
 * register row `social.agent_sync_requested` written by the door when a job is queued; never a call to the provider.
 */
export async function requestAgentSync(
  tx: Transaction,
  connectionId: string,
): Promise<AgentSyncResult> {
  const rows = await tx.execute<{
    enqueued: boolean;
    job_id: string | null;
    next_available_at: string | null;
    retry_after_seconds: number;
  }>(sql`
    select r.enqueued, r.job_id::text as job_id,
           to_char(r.next_available_at at time zone 'UTC', ${ISO_UTC}) as next_available_at,
           r.retry_after_seconds
      from social.request_agent_sync(${connectionId}::uuid) r`);
  const row = rows[0];
  if (row === undefined) {
    throw new Error("social.request_agent_sync returned no row");
  }
  if (!row.enqueued) {
    return {
      enqueued: false,
      retryAfterSeconds: Math.max(1, row.retry_after_seconds),
    };
  }
  if (row.job_id === null || row.next_available_at === null) {
    throw new Error("social.request_agent_sync queued a job without its id");
  }
  return {
    enqueued: true,
    jobId: row.job_id,
    nextAvailableAt: row.next_available_at,
  };
}

export type AnomalyReviewResult = {
  signalId: string;
  status: string;
  reviewedAt: string;
  alertClosed: boolean;
};

/**
 * social.review_anomaly_signal(): the classification of T6, once, a closed reason; its open AL69 acknowledged and
 * closed with it, the register rows written by the door.
 */
export async function reviewAnomalySignal(
  tx: Transaction,
  signalId: string,
  reasonCode: string,
): Promise<AnomalyReviewResult> {
  const rows = await tx.execute<{
    signal_id: string;
    status: string;
    reviewed_at: string;
    alert_closed: boolean;
  }>(sql`
    select r.signal_id::text as signal_id, r.status,
           to_char(r.reviewed_at at time zone 'UTC', ${ISO_UTC}) as reviewed_at,
           r.alert_closed
      from social.review_anomaly_signal(${signalId}::bigint, ${reasonCode}) r`);
  const row = rows[0];
  if (row === undefined) {
    throw new Error("social.review_anomaly_signal returned no row");
  }
  return {
    signalId: row.signal_id,
    status: row.status,
    reviewedAt: row.reviewed_at,
    alertClosed: row.alert_closed,
  };
}
