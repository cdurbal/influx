// Database access of E-4 `maintenance.run_periodic` (decision 3 of the J7 start; migrations 0116 and
// 0117): the functions of influx_maintenance_definer and leads.record_brevo_reconciliation_event(),
// all executable by influx_worker only. Every value is a bound parameter (S-1); the caller holds
// the elevated transaction (periodic.ts).
import { sql } from "drizzle-orm";
import type { Transaction } from "../../db/index.ts";
import { STORAGE_BUCKETS, type StorageBucket } from "../../platform/storage.ts";

/**
 * The closed list of ops.periodic_task (0117; data_export_purge: 0136, J8 commit 8; ops_retention:
 * 0147, J9 commit 8; storage_purge: 0205, L2B commit 09; verification_expiry: 0223, L2E commit 07;
 * badge_lifecycle: 0230, L2F commit 05; campaign_closure: 0309, L3C commit 04, its runner L3C
 * commit 06; supply_counters: 0331, L3G commit 07; application_draft_purge: 0418, L4B line 01;
 * introduction_acceptance_deadlines: 0428, L4D line 03, its runner L4D line 05; message_reminders:
 * 0434, L4F line 02, its runner L4F line 04; read_crosscheck and conversation_archive: 0438, L4G
 * line 04, their runners L4G line 06; audit_chain_check and audit_head_publication: 0441, L4H line 04).
 */
export const PERIODIC_TASKS = [
  "brevo_reconciliation",
  "auth_orphan_purge",
  "brevo_inbound_purge",
  "data_export_purge",
  "ops_retention",
  "storage_purge",
  "verification_expiry",
  "badge_lifecycle",
  "campaign_closure",
  "supply_counters",
  "application_draft_purge",
  "introduction_acceptance_deadlines",
  "message_reminders",
  "read_crosscheck",
  "conversation_archive",
  "audit_chain_check",
  "audit_head_publication",
] as const;
export type PeriodicTask = (typeof PERIODIC_TASKS)[number];

/** A claimed run: its id (the register subject) and its attempt (the fencing token). */
export type PeriodicRun = {
  runId: string;
  attempt: number;
};

/** Counts of a run: non-negative integers keyed by snake_case names (0117). */
export type PeriodicCounts = Record<string, number>;

/** Claims the current period of a task; null when it is finished or running elsewhere. */
export async function claimPeriodicRun(
  tx: Transaction,
  task: PeriodicTask,
  periodKey: string,
): Promise<PeriodicRun | null> {
  const rows = await tx.execute<{ run_id: string; attempt: number }>(
    sql`select run_id::text as run_id, attempt
          from ops.claim_periodic_run(${task}::ops.periodic_task, ${periodKey})`,
  );
  const row = rows[0];
  return row === undefined
    ? null
    : { runId: row.run_id, attempt: Number(row.attempt) };
}

/** Closes the run of this attempt; false when it was taken back meanwhile (nothing written). */
export async function finishPeriodicRun(
  tx: Transaction,
  run: PeriodicRun,
  outcome: "succeeded" | "failed",
  counts: PeriodicCounts,
): Promise<boolean> {
  const rows = await tx.execute<{ done: boolean }>(
    sql`select ops.finish_periodic_run(${run.runId}::uuid, ${run.attempt}::smallint,
                 ${outcome}::ops.periodic_run_outcome, ${JSON.stringify(counts)}::text::jsonb)
                 as done`,
  );
  return rows[0]?.done === true;
}

/** A finding of the reconciliation, written as a raw line (origin reconciliation). */
export type ReconciliationFinding = {
  event: "unsubscribed" | "spam";
  /** ISO 8601, UTC, whole seconds. */
  occurredAt: string;
  messageId: string | null;
  email: string;
  /** INFLUX_ACCOUNT_ID of the Brevo contact, when it holds a valid one. */
  accountRef: string | null;
};

/** The new raw line's id; null when the event is already known (RG146-5). 22023 is thrown. */
export async function recordReconciliationEvent(
  tx: Transaction,
  finding: ReconciliationFinding,
): Promise<string | null> {
  const rows = await tx.execute<{ id: string | null }>(
    sql`select leads.record_brevo_reconciliation_event(
          ${finding.event}, ${finding.occurredAt}::timestamptz, ${finding.messageId},
          ${finding.email}, ${finding.accountRef}::uuid, null::bigint, null::bigint,
          null::text)::text as id`,
  );
  return rows[0]?.id ?? null;
}

/** 04 §9: those of the GoTrue ids (at most 1000) no account references, on auth_user_id only. */
export async function filterAuthOrphans(
  tx: Transaction,
  run: PeriodicRun,
  authUserIds: readonly string[],
): Promise<string[]> {
  const rows = await tx.execute<{ auth_user_id: string }>(
    sql`select auth_user_id::text as auth_user_id
          from ops.filter_auth_orphans(${run.runId}::uuid, ${run.attempt}::smallint,
                 ${`{${authUserIds.join(",")}}`}::uuid[])`,
  );
  return rows.map((row) => row.auth_user_id);
}

/** The register line retention.purged of the GoTrue purge (category auth_orphan_users). */
export async function recordAuthOrphanPurge(
  tx: Transaction,
  run: PeriodicRun,
  count: number,
): Promise<void> {
  await tx.execute(
    sql`select ops.record_retention_purge(${run.runId}::uuid, ${run.attempt}::smallint,
                 'auth_orphan_users', ${count}::integer)`,
  );
}

/** Decision 2: raw Brevo lines 30 days after their outcome, at most `limit`; the count deleted. */
export async function purgeBrevoInboundEvents(
  tx: Transaction,
  run: PeriodicRun,
  limit: number,
): Promise<number> {
  const rows = await tx.execute<{ count: number }>(
    sql`select ops.purge_brevo_inbound_events(${run.runId}::uuid, ${run.attempt}::smallint,
                 ${limit}::integer) as count`,
  );
  return Number(rows[0]?.count ?? 0);
}

/**
 * Runbook demandes-rgpd §4 (0136): the content of the exports expired or downloaded three times is
 * erased, their digest kept; at most `limit` per call. retention.purged written by the database.
 */
export async function purgeDataExports(
  tx: Transaction,
  run: PeriodicRun,
  limit: number,
): Promise<number> {
  const rows = await tx.execute<{ count: number }>(
    sql`select ops.purge_data_exports(${run.runId}::uuid, ${run.attempt}::smallint,
                 ${limit}::integer) as count`,
  );
  return Number(rows[0]?.count ?? 0);
}

/**
 * 0147 (02 §20.5, §20.8): one bounded step of the retention of ops — the closed hours rolled up,
 * the minutes after 14 days, the occurrences after 30 days, the hours after 13 months… Its counts,
 * with `more` = 1 when a bound was reached (call again, in a new transaction). retention.purged is
 * written by the database.
 */
export async function runOpsRetention(
  tx: Transaction,
  run: PeriodicRun,
): Promise<PeriodicCounts> {
  const rows = await tx.execute<{ counts: unknown }>(
    sql`select ops.run_ops_retention(${run.runId}::uuid, ${run.attempt}::smallint) as counts`,
  );
  const counts = rows[0]?.counts;
  if (typeof counts !== "object" || counts === null || Array.isArray(counts)) {
    throw new Error("ops.run_ops_retention answered no counts");
  }
  const result: PeriodicCounts = {};
  for (const [name, value] of Object.entries(counts)) {
    if (typeof value === "number" && Number.isInteger(value) && value >= 0) {
      result[name] = value;
    }
  }
  return result;
}

/**
 * A row of the purge (0205, 0223, 0242, 0340, 0446): its id, its bucket (a logo, an evidence, a
 * visual or a photo of a campaign in portfolio, an upload of a document in message-documents) and
 * the key of its object in the storage.
 */
export type StoragePurgeCandidate = {
  objectId: string;
  bucket: StorageBucket;
  objectKey: string;
};

/**
 * 0205, 0223, 0242, 0340, 0446 (stockage.md §7; modele §4): the uploads left over 15 minutes (an
 * upload of a document with its free texts emptied), the evidence, the visuals and the photos past
 * their date to purging, then at most `limit` purging rows not tried in the last 30 minutes, their
 * attempt counted. A bucket outside the closed list of storage.ts is an error (never removed
 * blindly).
 */
export async function claimStoragePurges(
  tx: Transaction,
  run: PeriodicRun,
  limit: number,
): Promise<StoragePurgeCandidate[]> {
  const rows = await tx.execute<{
    object_id: string;
    bucket_id: string;
    object_key: string;
  }>(
    sql`select object_id::text as object_id, bucket_id, object_key
          from ops.claim_storage_purges(${run.runId}::uuid, ${run.attempt}::smallint,
                 ${limit}::integer)`,
  );
  return rows.map((row) => {
    const bucket = STORAGE_BUCKETS.find((known) => known === row.bucket_id);
    if (bucket === undefined) {
      throw new Error("ops.claim_storage_purges answered an unknown bucket");
    }
    return { objectId: row.object_id, bucket, objectKey: row.object_key };
  });
}

/**
 * 0205, 0223, 0242, 0340, 0446: the rows whose object is removed — a logo row deleted; an evidence
 * row, a visual, a photo and an upload of a document purged and kept; retention.purged written by
 * the database.
 */
export async function completeStoragePurges(
  tx: Transaction,
  run: PeriodicRun,
  objectIds: readonly string[],
): Promise<number> {
  const rows = await tx.execute<{ count: number }>(
    sql`select ops.complete_storage_purges(${run.runId}::uuid, ${run.attempt}::smallint,
                 ${`{${objectIds.join(",")}}`}::uuid[]) as count`,
  );
  return Number(rows[0]?.count ?? 0);
}

/** 0223: draft requests expired per call of ops.expire_verification_requests() at most. */
export const VERIFICATION_EXPIRY_BATCH = 500;

/**
 * 0223 (08 edge case 1): the draft requests whose live code has expired become expired, their
 * e-mail queued and their register line written by the database; the count (at most
 * VERIFICATION_EXPIRY_BATCH: call again).
 */
export async function expireVerificationRequests(
  tx: Transaction,
  run: PeriodicRun,
): Promise<number> {
  const rows = await tx.execute<{ count: number }>(
    sql`select ops.expire_verification_requests(${run.runId}::uuid, ${run.attempt}::smallint)
                 as count`,
  );
  return Number(rows[0]?.count ?? 0);
}

/** 0230: badges moved per call of ops.run_badge_lifecycle(), and rows purged per call of the purge. */
export const BADGE_LIFECYCLE_BATCH = 500;

/**
 * 0230 (08 RG69 to RG71; modele §3): the reminder, « à rafraîchir » and expiry of the badges due,
 * their e-mails, lead.updated and public rows written by the database; the count (at most
 * BADGE_LIFECYCLE_BATCH: call again).
 */
export async function runBadgeLifecycle(
  tx: Transaction,
  run: PeriodicRun,
): Promise<number> {
  const rows = await tx.execute<{ count: number }>(
    sql`select ops.run_badge_lifecycle(${run.runId}::uuid, ${run.attempt}::smallint) as count`,
  );
  return Number(rows[0]?.count ?? 0);
}

/**
 * 0230 (08 RG100; modele point 3): the findings kept past their retention erased; the count (about
 * BADGE_LIFECYCLE_BATCH per call: call again while it is full).
 */
export async function purgeVerificationFindings(
  tx: Transaction,
  run: PeriodicRun,
): Promise<number> {
  const rows = await tx.execute<{ count: number }>(
    sql`select ops.purge_verification_findings(${run.runId}::uuid, ${run.attempt}::smallint)
                 as count`,
  );
  return Number(rows[0]?.count ?? 0);
}

/** 0309: campaigns closed per call of ops.close_ended_campaigns() at most. */
export const CAMPAIGN_CLOSURE_BATCH = 500;

/**
 * 0309 (09 RG9; modele §5): the published or paused campaigns whose UTC day reached ends_on +
 * campaign_auto_close_days closed, by the system (no actor), their e-mail queued and their register
 * line written by the database; the count (at most CAMPAIGN_CLOSURE_BATCH: call again). Only inside
 * the open campaign_closure run of this attempt (55000 otherwise).
 */
export async function closeEndedCampaigns(
  tx: Transaction,
  run: PeriodicRun,
): Promise<number> {
  const rows = await tx.execute<{ count: number }>(
    sql`select ops.close_ended_campaigns(${run.runId}::uuid, ${run.attempt}::smallint) as count`,
  );
  return Number(rows[0]?.count ?? 0);
}

/**
 * 0331 (10 RG2, D38; l3g/modele.md §6): the rows of the UTC day of search.supply_counters replaced
 * (global, topic, country; published and searchable), never search_settings; the rows written. Only
 * inside the open supply_counters run of this attempt (55000 otherwise).
 */
export async function computeSupplyCounters(
  tx: Transaction,
  run: PeriodicRun,
): Promise<number> {
  const rows = await tx.execute<{ count: number }>(
    sql`select ops.compute_supply_counters(${run.runId}::uuid, ${run.attempt}::smallint) as count`,
  );
  return Number(rows[0]?.count ?? 0);
}

/** 0418: application drafts deleted per call of ops.purge_application_drafts() at most. */
export const APPLICATION_DRAFT_PURGE_BATCH = 1000;

/**
 * 0418 (l4b/modele.md §3): the application drafts of a closed, rejected or erased campaign, or
 * untouched for application_draft_retention_days, deleted with their formats; the count (at most
 * APPLICATION_DRAFT_PURGE_BATCH: call again). Only inside the open application_draft_purge run of
 * this attempt (55000 otherwise).
 */
export async function purgeApplicationDrafts(
  tx: Transaction,
  run: PeriodicRun,
): Promise<number> {
  const rows = await tx.execute<{ count: number }>(
    sql`select ops.purge_application_drafts(${run.runId}::uuid, ${run.attempt}::smallint) as count`,
  );
  return Number(rows[0]?.count ?? 0);
}

/** 0434: reminders queued per call of the door at most (200: call again). */
export const MESSAGE_REMINDER_BATCH = 200;

/**
 * 0434 (12 RG93, RG94, RG136; l4f/modele.md §4): each immediate message e-mail of 24 to 48 h whose cycle of
 * non-lecture still holds receives its single reminder, then the send keys of 0433 older than 24 h are
 * purged; the count of the reminders queued (at most MESSAGE_REMINDER_BATCH: call again). The delays and the
 * clock are the database's. Only inside the open message_reminders run of this attempt (55000 otherwise).
 */
export async function sendMessageReminders(
  tx: Transaction,
  run: PeriodicRun,
): Promise<number> {
  const rows = await tx.execute<{ count: number }>(
    sql`select messaging.send_message_reminders(${run.runId}::uuid, ${run.attempt}::smallint) as count`,
  );
  return Number(rows[0]?.count ?? 0);
}

/** 0438: conversations archived per call of the door at most (200: call again). */
export const CONVERSATION_ARCHIVE_BATCH = 200;

/** The outcomes of one run of the X3 cross-check (0438 messaging.read_crosscheck_runs.outcome). */
export const READ_CROSSCHECK_OUTCOMES = [
  "ok",
  "gap",
  "direct",
  "reset",
  "unavailable",
] as const;
export type ReadCrosscheckOutcome = (typeof READ_CROSSCHECK_OUTCOMES)[number];

/**
 * 0438 (03 §5.3 X3; l4g/modele.md §6): the calls of messaging.read_conversation() since the reset of the statistics
 * against the rows of the log, and the direct reads of the messages by role, written as ONE report (its outcome is
 * the answer); the text of a statement is matched in the base, never kept. Only inside the open read_crosscheck run
 * of this attempt (55000 otherwise); influx_worker alone holds the right, through influx_stats_definer.
 */
export async function runReadCrosscheck(
  tx: Transaction,
  run: PeriodicRun,
): Promise<ReadCrosscheckOutcome> {
  const rows = await tx.execute<{ outcome: string }>(
    sql`select messaging.run_read_crosscheck(${run.runId}::uuid, ${run.attempt}::smallint) as outcome`,
  );
  const outcome = rows[0]?.outcome;
  const known = READ_CROSSCHECK_OUTCOMES.find((item) => item === outcome);
  if (known === undefined) {
    throw new Error("run_read_crosscheck answered an unknown outcome");
  }
  return known;
}

/**
 * 0438 (12 RG23; l4g/modele.md §6): every conversation closed for conversation_archive_after_days (read in the
 * table by the base) moves to `archived`, the closure kept, no message; the count (at most
 * CONVERSATION_ARCHIVE_BATCH, the oldest first: call again). Only inside the open conversation_archive run of
 * this attempt (55000 otherwise).
 */
export async function archiveClosedConversations(
  tx: Transaction,
  run: PeriodicRun,
): Promise<number> {
  const rows = await tx.execute<{ count: number }>(
    sql`select messaging.archive_closed_conversations(${run.runId}::uuid, ${run.attempt}::smallint) as count`,
  );
  return Number(rows[0]?.count ?? 0);
}

/** 0428: parties reminded, and introductions expired, per call of the two doors at most. */
export const INTRODUCTION_ACCEPTANCE_BATCH = 200;

/**
 * 0428 (13 RG92, RG95; l4d/modele.md §4): the silent party of an approved introduction reminded at
 * its stage (J+3, J+6), once per stage; the count (at most INTRODUCTION_ACCEPTANCE_BATCH: call
 * again). The delays and the clock are the database's. Only inside the open
 * introduction_acceptance_deadlines run of this attempt (55000 otherwise).
 */
export async function sendAcceptanceReminders(
  tx: Transaction,
  run: PeriodicRun,
): Promise<number> {
  const rows = await tx.execute<{ count: number }>(
    sql`select matching.send_acceptance_reminders(${run.runId}::uuid, ${run.attempt}::smallint) as count`,
  );
  return Number(rows[0]?.count ?? 0);
}

/**
 * 0428 (13 RG94, RG95, RG111; l4d/modele.md §4): the approved introductions whose silent party
 * reached the deadline closed `expired`, with their sub-reason; the count (at most
 * INTRODUCTION_ACCEPTANCE_BATCH: call again). Only inside the open
 * introduction_acceptance_deadlines run of this attempt (55000 otherwise).
 */
export async function expireUnansweredIntroductions(
  tx: Transaction,
  run: PeriodicRun,
): Promise<number> {
  const rows = await tx.execute<{ count: number }>(
    sql`select matching.expire_unanswered_introductions(${run.runId}::uuid, ${run.attempt}::smallint) as count`,
  );
  return Number(rows[0]?.count ?? 0);
}

/** 0205: the daily usage of the buckets older than 7 days, deleted. */
export async function purgeStorageUsage(
  tx: Transaction,
  run: PeriodicRun,
): Promise<number> {
  const rows = await tx.execute<{ count: number }>(
    sql`select ops.purge_storage_usage(${run.runId}::uuid, ${run.attempt}::smallint) as count`,
  );
  return Number(rows[0]?.count ?? 0);
}

/** C5.b (0125): an account to realign at GoTrue, with its address in force (never logged). */
export type RealignmentCandidate = {
  accountId: string;
  authUserId: string;
  email: string;
};

/**
 * The accounts whose GoTrue user may not hold the address in force (an address change confirmed in
 * the last 72 hours, none in the last 15 minutes); all of them, or the one named, read again just
 * before a write.
 */
export async function gotrueRealignmentCandidates(
  tx: Transaction,
  run: PeriodicRun,
  accountId: string | null,
): Promise<RealignmentCandidate[]> {
  const rows = await tx.execute<{
    account_id: string;
    auth_user_id: string;
    email: string;
  }>(
    sql`select account_id::text as account_id, auth_user_id::text as auth_user_id, email
          from ops.gotrue_realignment_candidates(${run.runId}::uuid, ${run.attempt}::smallint,
                 ${accountId}::uuid)`,
  );
  return rows.map((row) => ({
    accountId: row.account_id,
    authUserId: row.auth_user_id,
    email: row.email,
  }));
}

/** The statuses of audit.chain_checks (0006). */
export const CHAIN_CHECK_STATUSES = ["ok", "broken", "gap"] as const;
export type ChainCheckStatus = (typeof CHAIN_CHECK_STATUSES)[number];

/** What the doors of 0441 return: never a register row. */
export type ChainHead = {
  status: ChainCheckStatus;
  /** The last sequence of the chain at check time (a bigint, as text). */
  sequence: string;
  /** Its row hash, 64 hexadecimal characters. */
  hashHex: string;
  checkedAt: Date;
};

type ChainHeadRow = {
  status: string;
  seq: string;
  hash_hex: string;
  checked_at: string;
};

function chainHeadOf(row: ChainHeadRow): ChainHead {
  if (!(CHAIN_CHECK_STATUSES as readonly string[]).includes(row.status)) {
    throw new Error("unexpected chain check status");
  }
  return {
    status: row.status as ChainCheckStatus,
    sequence: row.seq,
    hashHex: row.hash_hex,
    checkedAt: new Date(row.checked_at),
  };
}

/**
 * 0441 (03 I-3; l4h/modele.md §7): the verification of the global chain of the run, recorded once per
 * run (a run taken back returns the same check), AL36 opened by the base when it is not ok.
 */
export async function runNightlyChainCheck(
  tx: Transaction,
  run: PeriodicRun,
): Promise<ChainHead> {
  const rows = await tx.execute<ChainHeadRow>(
    sql`select status, seq::text as seq, encode(head_row_hash, 'hex') as hash_hex,
               to_char(checked_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as checked_at
          from audit.run_nightly_chain_check(${run.runId}::uuid, ${run.attempt}::smallint)`,
  );
  const row = rows[0];
  if (row === undefined) {
    throw new Error("the nightly chain check returned no row");
  }
  return chainHeadOf(row);
}

/**
 * 0441: the head to publish (the last ok check, with the status of the last check); null when no
 * check was ever ok.
 */
export async function latestOkChainHead(
  tx: Transaction,
  run: PeriodicRun,
): Promise<ChainHead | null> {
  const rows = await tx.execute<ChainHeadRow>(
    sql`select status, seq::text as seq, encode(head_row_hash, 'hex') as hash_hex,
               to_char(checked_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as checked_at
          from audit.latest_ok_chain_head(${run.runId}::uuid, ${run.attempt}::smallint)`,
  );
  const row = rows[0];
  return row === undefined ? null : chainHeadOf(row);
}

/**
 * 0147: the active admins to alert of an AL36, the break-glass account excluded (the door of the
 * technical alerts, EXECUTE for influx_worker); addresses read for one sending, never written.
 */
export async function auditAlertAdmins(tx: Transaction): Promise<string[]> {
  const rows = await tx.execute<{ email: string }>(
    sql`select email from ops.admin_alert_recipients() order by account_id`,
  );
  return rows.map((row) => row.email);
}
