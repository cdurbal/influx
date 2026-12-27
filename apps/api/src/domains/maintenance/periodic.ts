// E-4 `maintenance.run_periodic` in the loop of the worker (decision 3 of the J7 start; 03 P7; 05
// RG91, 16 RG113, 04 §9; decision 2 for the 30-day purge). Between two turns of the drain, at most
// once a minute, each task whose period is due is CLAIMED: ops.claim_periodic_run() keeps one line
// per (task, period), so a period runs once whatever the number of worker instances; a run left
// unfinished for an hour is taken back by any instance (attempt + 1, the fencing token of every
// later call).
//
//   brevo_reconciliation   daily (UTC), from 03:00 UTC (brevo-reconciliation.ts)
//   auth_orphan_purge      hourly (auth-orphan-purge.ts)
//   brevo_inbound_purge    daily: the raw Brevo lines 30 days after their outcome
//   data_export_purge      hourly: the content of an export expired or downloaded three times
//                          (runbook demandes-rgpd §4, J8 commit 8), its digest kept
//   ops_retention          daily: the hourly roll-up of the metrics of D60 and the purges of ops
//                          (02 §20.5, §20.8; 0147, J9 commit 8), by bounded steps
//   storage_purge          hourly: the objects of Storage of the logo and evidence rows to purge,
//                          then the rows (0205, L2B commit 09; 0223, L2E commit 07; storage-purge.ts)
//   verification_expiry    hourly: the draft verification requests whose code expired (0223)
//   badge_lifecycle        daily: the reminder, « à rafraîchir » and expiry of the badges (a SYSTEM
//                          event, no agent), then the retention of the findings (0230, L2F commit 12)
//   campaign_closure       daily: the campaigns whose period ended campaign_auto_close_days ago are
//                          closed by the system (09 RG9; 0309, L3C commit 06)
//   supply_counters        daily: the counters of critical mass of the UTC day, replaced (10 RG2,
//                          D38; 0331, L3G commit 07); they propose the opening, never flip it
//   application_draft_purge daily: the application drafts of a closed, rejected or erased campaign,
//                          or inactive for application_draft_retention_days (0418, l4b/modele.md §3)
//   introduction_acceptance_deadlines hourly: the reminders of J+3 and J+6 to the silent party, then
//                          the closure `expired` at J+7 (13 RG92 to RG95; 0428, l4d/modele.md §4)
//   message_reminders      hourly: the single reminder at 24 h of an unread message e-mail, by channel,
//                          then the purge of the send keys older than 24 h (12 RG93, RG136; 0434, L4F line 04)
//   read_crosscheck        daily: the X3 cross-check of the logged reads of an agent, one report; the alert AL74
//                          rises while its outcome is not ok (03 §5.3; 0438, L4G line 04; its runner, line 06)
//   conversation_archive   daily: the conversations closed for conversation_archive_after_days (90) move to
//                          archived, the closure kept, no message (12 RG23; 0438; its runner, line 06)
//   audit_chain_check      daily from 02:00 UTC: the verification of the audit chain, AL36 when it is not ok
//                          (03 I-3; 0441, L4H line 04; its store here, its runner in audit-head.ts)
//   audit_head_publication daily from 02:30 UTC: the head of the last ok check e-mailed to AUDIT_HEAD_RECIPIENTS,
//                          never claimed without one (03 I-3; 0441, L4H line 04; audit-head.ts)
//
// A task without its key in this process (no Brevo key, no GoTrue key) is never claimed. A task
// that fails closes its run `failed` with the counts reached and a closed code in pino (D60): the
// next period runs again (the 48-hour window of the reconciliation covers a missed day). A stop
// requested during a run leaves it open: another instance takes it back after an hour.
// Register (decision 1): one elevated.maintenance.run_periodic line on the run per transaction with
// an effect (the claim, new raw lines, a purge); none for a read or the closing of the run (EC-52).
import { randomUUID } from "node:crypto";
import {
  withElevatedTransaction,
  type ElevatedResult,
  type Transaction,
  type WorkerDatabase,
} from "../../db/index.ts";
import { sqlStateOf } from "../../db/sql-state.ts";
import {
  APPLICATION_DRAFT_PURGE_BATCH,
  CAMPAIGN_CLOSURE_BATCH,
  claimPeriodicRun,
  closeEndedCampaigns,
  computeSupplyCounters,
  filterAuthOrphans,
  finishPeriodicRun,
  gotrueRealignmentCandidates,
  PERIODIC_TASKS,
  BADGE_LIFECYCLE_BATCH,
  archiveClosedConversations,
  CONVERSATION_ARCHIVE_BATCH,
  runReadCrosscheck,
  claimStoragePurges,
  auditAlertAdmins,
  latestOkChainHead,
  runNightlyChainCheck,
  type ChainHead,
  completeStoragePurges,
  expireUnansweredIntroductions,
  expireVerificationRequests,
  INTRODUCTION_ACCEPTANCE_BATCH,
  MESSAGE_REMINDER_BATCH,
  purgeApplicationDrafts,
  purgeBrevoInboundEvents,
  purgeDataExports,
  purgeStorageUsage,
  purgeVerificationFindings,
  recordAuthOrphanPurge,
  runBadgeLifecycle,
  runOpsRetention,
  recordReconciliationEvent,
  sendAcceptanceReminders,
  sendMessageReminders,
  type PeriodicCounts,
  type PeriodicRun,
  type PeriodicTask,
  type ReadCrosscheckOutcome,
  type RealignmentCandidate,
  type ReconciliationFinding,
  type StoragePurgeCandidate,
  VERIFICATION_EXPIRY_BATCH,
} from "./repository.ts";

export {
  APPLICATION_DRAFT_PURGE_BATCH,
  BADGE_LIFECYCLE_BATCH,
  CAMPAIGN_CLOSURE_BATCH,
  CONVERSATION_ARCHIVE_BATCH,
  INTRODUCTION_ACCEPTANCE_BATCH,
  MESSAGE_REMINDER_BATCH,
  PERIODIC_TASKS,
  type PeriodicCounts,
  type PeriodicRun,
  type PeriodicTask,
  type ReadCrosscheckOutcome,
  type RealignmentCandidate,
  type ReconciliationFinding,
  type StoragePurgeCandidate,
  VERIFICATION_EXPIRY_BATCH,
} from "./repository.ts";

/** How often the loop looks for a due period. */
export const PERIODIC_CHECK_INTERVAL_MS = 60_000;
/** Decision 3: the reconciliation starts after 03:00 UTC. */
export const RECONCILIATION_START_HOUR_UTC = 3;
/** A period claimed elsewhere (running or finished) is looked at again after this delay. */
export const CLAIMED_ELSEWHERE_BACKOFF_MS = 15 * 60_000;
/** Raw lines written per transaction of the reconciliation. */
export const FINDINGS_PER_TRANSACTION = 500;
/** Decision 2: raw lines deleted per call, and calls per run at most. */
export const INBOUND_PURGE_BATCH = 1_000;
export const INBOUND_PURGE_MAX_BATCHES = 20;
/** Exports emptied per call, and calls per run at most (a handful a day at the Lot 1). */
export const EXPORT_PURGE_BATCH = 100;
export const EXPORT_PURGE_MAX_BATCHES = 10;
/** Bounded steps of the retention of ops per run; beyond, the next day goes on (0147). */
export const OPS_RETENTION_MAX_STEPS = 50;
/** Calls of ops.expire_verification_requests() per run at most; beyond, the next hour goes on. */
export const VERIFICATION_EXPIRY_MAX_BATCHES = 10;
/** Calls of the cycle of the badges, and of the retention of their findings, per run at most. */
export const BADGE_LIFECYCLE_MAX_BATCHES = 20;
/** Calls of ops.close_ended_campaigns() per run at most; beyond, the next day goes on. */
export const CAMPAIGN_CLOSURE_MAX_BATCHES = 20;
/** Calls of ops.purge_application_drafts() per run at most; beyond, the next day goes on. */
export const APPLICATION_DRAFT_PURGE_MAX_BATCHES = 20;
/** Calls of each door of the acceptance deadlines per run at most; beyond, the next hour goes on. */
export const INTRODUCTION_ACCEPTANCE_MAX_BATCHES = 20;
/** Calls of the door of the message reminders per run at most; beyond, the next hour goes on. */
export const MESSAGE_REMINDER_MAX_BATCHES = 20;
/** Calls of the door of the archive at 90 days per run at most; beyond, the next day goes on. */
export const CONVERSATION_ARCHIVE_MAX_BATCHES = 20;

const INVALID_PARAMETER_VALUE = "22023";

/** The E-4 calls of the worker, each its own short elevated transaction. */
export type PeriodicStore = {
  claim(task: PeriodicTask, periodKey: string): Promise<PeriodicRun | null>;
  finish(
    run: PeriodicRun,
    outcome: "succeeded" | "failed",
    counts: PeriodicCounts,
  ): Promise<boolean>;
  /** Raw lines of the reconciliation; a value the database refuses (22023) is counted, skipped. */
  recordFindings(
    run: PeriodicRun,
    findings: readonly ReconciliationFinding[],
  ): Promise<{ recorded: number; refused: number }>;
  filterAuthOrphans(
    run: PeriodicRun,
    authUserIds: readonly string[],
  ): Promise<string[]>;
  recordAuthOrphanPurge(run: PeriodicRun, count: number): Promise<void>;
  /** C5.b (0125): the accounts to realign at GoTrue, or the one named, read again. */
  realignmentCandidates(
    run: PeriodicRun,
    accountId: string | null,
  ): Promise<RealignmentCandidate[]>;
  purgeBrevoInbound(run: PeriodicRun, limit: number): Promise<number>;
  purgeDataExports(run: PeriodicRun, limit: number): Promise<number>;
  /** One bounded step of ops.run_ops_retention() (0147): its counts, `more` = 1 to go on. */
  opsRetentionStep(run: PeriodicRun): Promise<PeriodicCounts>;
  /** 0205, 0223: logo and evidence rows whose object is to remove (their attempt counted). */
  claimStoragePurges(
    run: PeriodicRun,
    limit: number,
  ): Promise<StoragePurgeCandidate[]>;
  /** 0205, 0223: the rows whose object is removed, forgotten (logo) or purged (evidence). */
  completeStoragePurges(
    run: PeriodicRun,
    objectIds: readonly string[],
  ): Promise<number>;
  /** 0205: the daily usage older than 7 days, deleted; the count. */
  purgeStorageUsage(run: PeriodicRun): Promise<number>;
  /** 0223: the draft requests whose code expired, expired; the count (one call). */
  expireVerificationRequests(run: PeriodicRun): Promise<number>;
  /** 0230: one call of ops.run_badge_lifecycle() (at most BADGE_LIFECYCLE_BATCH badges); the count. */
  runBadgeLifecycle(run: PeriodicRun): Promise<number>;
  /** 0230: one call of ops.purge_verification_findings(); the count. */
  purgeVerificationFindings(run: PeriodicRun): Promise<number>;
  /** 0309: one call of ops.close_ended_campaigns() (at most CAMPAIGN_CLOSURE_BATCH campaigns); the count. */
  closeEndedCampaigns(run: PeriodicRun): Promise<number>;
  /** 0331: one call of ops.compute_supply_counters(), the day replaced; the rows written. */
  computeSupplyCounters(run: PeriodicRun): Promise<number>;
  /** 0418: one call of ops.purge_application_drafts() (at most APPLICATION_DRAFT_PURGE_BATCH drafts); the count. */
  purgeApplicationDrafts(run: PeriodicRun): Promise<number>;
  /** 0428: one call of matching.send_acceptance_reminders() (at most INTRODUCTION_ACCEPTANCE_BATCH parties); the count. */
  sendAcceptanceReminders(run: PeriodicRun): Promise<number>;
  /** 0428: one call of matching.expire_unanswered_introductions() (at most INTRODUCTION_ACCEPTANCE_BATCH); the count. */
  expireUnansweredIntroductions(run: PeriodicRun): Promise<number>;
  /** 0434: one call of messaging.send_message_reminders() (at most MESSAGE_REMINDER_BATCH reminders); the count. */
  sendMessageReminders(run: PeriodicRun): Promise<number>;
  /** 0438: one call of messaging.run_read_crosscheck(), one report written; its outcome. */
  runReadCrosscheck(run: PeriodicRun): Promise<ReadCrosscheckOutcome>;
  /** 0438: one call of messaging.archive_closed_conversations() (at most CONVERSATION_ARCHIVE_BATCH); the count. */
  archiveClosedConversations(run: PeriodicRun): Promise<number>;
};

export function createPeriodicStore(database: WorkerDatabase): PeriodicStore {
  function elevated<T>(
    body: (tx: Transaction) => Promise<ElevatedResult<T>>,
  ): Promise<T> {
    return withElevatedTransaction(
      database,
      "maintenance.run_periodic",
      randomUUID(),
      body,
    );
  }

  return {
    claim: (task, periodKey) =>
      elevated(async (tx) => {
        const run = await claimPeriodicRun(tx, task, periodKey);
        return { value: run, auditSubject: run?.runId ?? null };
      }),

    finish: (run, outcome, counts) =>
      elevated(async (tx) => ({
        value: await finishPeriodicRun(tx, run, outcome, counts),
        auditSubject: null,
      })),

    async recordFindings(run, findings) {
      let recorded = 0;
      let refused = 0;
      for (
        let start = 0;
        start < findings.length;
        start += FINDINGS_PER_TRANSACTION
      ) {
        const batch = findings.slice(start, start + FINDINGS_PER_TRANSACTION);
        const written = await elevated(async (tx) => {
          let batchRecorded = 0;
          for (const finding of batch) {
            try {
              // A savepoint per line: a refused value leaves the others standing.
              const id = await tx.transaction((savepoint) =>
                recordReconciliationEvent(savepoint, finding),
              );
              if (id !== null) {
                batchRecorded += 1;
              }
            } catch (error) {
              if (sqlStateOf(error) !== INVALID_PARAMETER_VALUE) {
                throw error;
              }
              refused += 1;
            }
          }
          return {
            value: batchRecorded,
            auditSubject: batchRecorded > 0 ? run.runId : null,
          };
        });
        recorded += written;
      }
      return { recorded, refused };
    },

    filterAuthOrphans: (run, authUserIds) =>
      elevated(async (tx) => ({
        value: await filterAuthOrphans(tx, run, authUserIds),
        auditSubject: null,
      })),

    recordAuthOrphanPurge: (run, count) =>
      elevated(async (tx) => {
        await recordAuthOrphanPurge(tx, run, count);
        return { value: undefined, auditSubject: run.runId };
      }),

    realignmentCandidates: (run, accountId) =>
      elevated(async (tx) => ({
        value: await gotrueRealignmentCandidates(tx, run, accountId),
        auditSubject: null,
      })),

    purgeBrevoInbound: (run, limit) =>
      elevated(async (tx) => {
        const count = await purgeBrevoInboundEvents(tx, run, limit);
        return { value: count, auditSubject: count > 0 ? run.runId : null };
      }),

    purgeDataExports: (run, limit) =>
      elevated(async (tx) => {
        const count = await purgeDataExports(tx, run, limit);
        return { value: count, auditSubject: count > 0 ? run.runId : null };
      }),

    opsRetentionStep: (run) =>
      elevated(async (tx) => {
        const counts = await runOpsRetention(tx, run);
        const effect = Object.entries(counts).some(
          ([name, value]) => name !== "more" && value > 0,
        );
        return { value: counts, auditSubject: effect ? run.runId : null };
      }),

    claimStoragePurges: (run, limit) =>
      elevated(async (tx) => {
        const claimed = await claimStoragePurges(tx, run, limit);
        return {
          value: claimed,
          auditSubject: claimed.length > 0 ? run.runId : null,
        };
      }),

    completeStoragePurges: (run, objectIds) =>
      elevated(async (tx) => {
        const count = await completeStoragePurges(tx, run, objectIds);
        return { value: count, auditSubject: count > 0 ? run.runId : null };
      }),

    purgeStorageUsage: (run) =>
      elevated(async (tx) => {
        const count = await purgeStorageUsage(tx, run);
        return { value: count, auditSubject: count > 0 ? run.runId : null };
      }),

    expireVerificationRequests: (run) =>
      elevated(async (tx) => {
        const count = await expireVerificationRequests(tx, run);
        return { value: count, auditSubject: count > 0 ? run.runId : null };
      }),

    // the database writes the register lines of the cycle itself (system events, no actor)
    runBadgeLifecycle: (run) =>
      elevated(async (tx) => {
        const count = await runBadgeLifecycle(tx, run);
        return { value: count, auditSubject: count > 0 ? run.runId : null };
      }),

    purgeVerificationFindings: (run) =>
      elevated(async (tx) => {
        const count = await purgeVerificationFindings(tx, run);
        return { value: count, auditSubject: count > 0 ? run.runId : null };
      }),

    // the database writes the register lines of the closure itself (system events, no actor)
    closeEndedCampaigns: (run) =>
      elevated(async (tx) => {
        const count = await closeEndedCampaigns(tx, run);
        return { value: count, auditSubject: count > 0 ? run.runId : null };
      }),

    // the rows of the day are always rewritten (at least the global one): an effect on the run
    computeSupplyCounters: (run) =>
      elevated(async (tx) => {
        const count = await computeSupplyCounters(tx, run);
        return { value: count, auditSubject: run.runId };
      }),

    // l4b/modele.md §3: the elevated line of the run and its counts, never an identifier of a draft
    purgeApplicationDrafts: (run) =>
      elevated(async (tx) => {
        const count = await purgeApplicationDrafts(tx, run);
        return { value: count, auditSubject: count > 0 ? run.runId : null };
      }),

    // l4d/modele.md §4: the database queues the e-mails and journals each reminder itself
    sendAcceptanceReminders: (run) =>
      elevated(async (tx) => {
        const count = await sendAcceptanceReminders(tx, run);
        return { value: count, auditSubject: count > 0 ? run.runId : null };
      }),

    // l4d/modele.md §4: the database expires, queues the neutral e-mails and journals each closure
    expireUnansweredIntroductions: (run) =>
      elevated(async (tx) => {
        const count = await expireUnansweredIntroductions(tx, run);
        return { value: count, auditSubject: count > 0 ? run.runId : null };
      }),

    // l4f/modele.md §4: the database queues each reminder (one per key) and purges the send keys itself
    sendMessageReminders: (run) =>
      elevated(async (tx) => {
        const count = await sendMessageReminders(tx, run);
        return { value: count, auditSubject: count > 0 ? run.runId : null };
      }),

    // l4g/modele.md §6: the base compares the door's calls with the log and writes ONE report
    runReadCrosscheck: (run) =>
      elevated(async (tx) => ({
        value: await runReadCrosscheck(tx, run),
        auditSubject: run.runId,
      })),

    // l4g/modele.md §6: the base reads the delay in its table and writes each transition to the register itself
    archiveClosedConversations: (run) =>
      elevated(async (tx) => {
        const count = await archiveClosedConversations(tx, run);
        return { value: count, auditSubject: count > 0 ? run.runId : null };
      }),
  };
}

/** The codes of the breaker of the GoTrue purge (auth-orphan-purge.ts, J7S-2). */
const BREAKER_CODE_PREFIX = "breaker.";

/** A task that stops: its closed code goes to pino, the run is closed `failed`. */
export class PeriodicTaskError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.name = "PeriodicTaskError";
    this.code = code;
  }
}

/** A stop requested during a run: the run is left open, taken back after an hour. */
export class PeriodicRunInterrupted extends Error {
  constructor() {
    super("periodic run interrupted");
    this.name = "PeriodicRunInterrupted";
  }
}

/** Throws PeriodicRunInterrupted once a stop is requested; called between two steps of a task. */
export function checkNotStopped(signal: AbortSignal): void {
  if (signal.aborted) {
    throw new PeriodicRunInterrupted();
  }
}

/**
 * One task: runs the claimed `run`, writing its counts into `counts` as it goes (they are kept
 * when it fails).
 */
export type PeriodicTaskRunner = (
  run: PeriodicRun,
  counts: PeriodicCounts,
  signal: AbortSignal,
) => Promise<void>;

/** The hourly tasks; the others run once a day. */
const HOURLY_TASKS: ReadonlySet<PeriodicTask> = new Set([
  "auth_orphan_purge",
  "data_export_purge",
  "storage_purge",
  "verification_expiry",
  "introduction_acceptance_deadlines",
  "message_reminders",
]);

/** The UTC period of a task at `now`: YYYY-MM-DD, or YYYY-MM-DDTHH for an hourly purge (0117). */
export function periodKeyOf(task: PeriodicTask, now: number): string {
  const iso = new Date(now).toISOString();
  return HOURLY_TASKS.has(task) ? iso.slice(0, 13) : iso.slice(0, 10);
}

/**
 * 0441 (l4h/modele.md §7): the minute of the UTC day from which a nightly audit task runs: the
 * verification at 02:00, the publication of the head at 02:30, after it.
 */
export const AUDIT_TASK_START_MINUTE_UTC: Readonly<
  Partial<Record<PeriodicTask, number>>
> = {
  audit_chain_check: 2 * 60,
  audit_head_publication: 2 * 60 + 30,
};

/**
 * The E-4 calls of the two audit tasks (0441), each its own short elevated transaction; their runners
 * live in audit-head.ts.
 */
export type AuditHeadStore = {
  /** 0441: the check of the run (recorded once), AL36 opened by the base when it is not ok. */
  runNightlyChainCheck(run: PeriodicRun): Promise<ChainHead>;
  /** 0441: the head of the last ok check, with the status of the last check; null: never ok. */
  latestOkChainHead(run: PeriodicRun): Promise<ChainHead | null>;
  /** 0147: the active admins, the break-glass account excluded; kept for one sending only. */
  adminRecipients(): Promise<string[]>;
};

export function createAuditHeadStore(database: WorkerDatabase): AuditHeadStore {
  return {
    runNightlyChainCheck: (run) =>
      withElevatedTransaction(
        database,
        "maintenance.run_periodic",
        randomUUID(),
        async (tx) => ({
          value: await runNightlyChainCheck(tx, run),
          // a check is written: the register line of the run (EC-52)
          auditSubject: run.runId,
        }),
      ),
    latestOkChainHead: (run) =>
      withElevatedTransaction(
        database,
        "maintenance.run_periodic",
        randomUUID(),
        async (tx) => ({
          value: await latestOkChainHead(tx, run),
          auditSubject: null,
        }),
      ),
    adminRecipients: () =>
      withElevatedTransaction(
        database,
        "maintenance.run_periodic",
        randomUUID(),
        async (tx) => ({
          value: await auditAlertAdmins(tx),
          auditSubject: null,
        }),
      ),
  };
}

/** Whether a task may run at `now` (the reconciliation and the audit tasks wait for their time). */
export function isDue(
  task: PeriodicTask,
  now: number,
  reconciliationStartHourUtc: number,
): boolean {
  const at = new Date(now);
  if (task === "brevo_reconciliation") {
    return at.getUTCHours() >= reconciliationStartHourUtc;
  }
  const startMinute = AUDIT_TASK_START_MINUTE_UTC[task];
  return (
    startMinute === undefined ||
    at.getUTCHours() * 60 + at.getUTCMinutes() >= startMinute
  );
}

/** The closed code of a failure (D60: never a message nor a value). */
function failureCodeOf(error: unknown): string {
  if (error instanceof PeriodicTaskError) {
    return error.code;
  }
  if (
    error instanceof Error &&
    "code" in error &&
    typeof error.code === "string" &&
    /^[a-z_]+\.[a-z_]+$/.test(error.code)
  ) {
    return error.code;
  }
  return "internal";
}

export type PeriodicLogger = {
  info(object: object, message: string): void;
  warn(object: object, message: string): void;
  error(object: object, message: string): void;
};

export type PeriodicScheduler = {
  /** Every due task of this process, one after the other; never throws. */
  tick(signal: AbortSignal): Promise<void>;
};

export function createPeriodicScheduler(dependencies: {
  store: PeriodicStore;
  /** The tasks this process can run; a missing one is never claimed. */
  runners: Partial<Record<PeriodicTask, PeriodicTaskRunner>>;
  logger: PeriodicLogger;
  now: () => number;
  reconciliationStartHourUtc?: number;
}): PeriodicScheduler {
  const { store, runners, logger, now } = dependencies;
  const startHour =
    dependencies.reconciliationStartHourUtc ?? RECONCILIATION_START_HOUR_UTC;
  /** Per task: the period this process closed, or until when a period claimed elsewhere waits. */
  const settled = new Map<PeriodicTask, string>();
  const waitUntil = new Map<PeriodicTask, number>();

  async function runTask(
    task: PeriodicTask,
    runner: PeriodicTaskRunner,
    signal: AbortSignal,
  ): Promise<void> {
    const at = now();
    const periodKey = periodKeyOf(task, at);
    if (
      settled.get(task) === periodKey ||
      (waitUntil.get(task) ?? 0) > at ||
      !isDue(task, at, startHour)
    ) {
      return;
    }
    const run = await store.claim(task, periodKey);
    if (run === null) {
      waitUntil.set(task, at + CLAIMED_ELSEWHERE_BACKOFF_MS);
      return;
    }
    const counts: PeriodicCounts = {};
    let outcome: "succeeded" | "failed" = "succeeded";
    try {
      await runner(run, counts, signal);
    } catch (error) {
      if (error instanceof PeriodicRunInterrupted) {
        logger.warn(
          { task, runId: run.runId, attempt: run.attempt },
          "maintenance.periodic.interrupted",
        );
        return;
      }
      outcome = "failed";
      const errorCode = failureCodeOf(error);
      // AL60 (15 RG165): a stop by the breaker of the GoTrue purge (J7S-2) is counted on its run,
      // the trace the base keeps of it (0117 counts are snake_case: breaker.x is breaker_x).
      if (errorCode.startsWith(BREAKER_CODE_PREFIX)) {
        counts[`breaker_${errorCode.slice(BREAKER_CODE_PREFIX.length)}`] = 1;
      }
      logger.error(
        {
          task,
          runId: run.runId,
          attempt: run.attempt,
          errorCode,
        },
        "maintenance.periodic.failed",
      );
    }
    const closed = await store.finish(run, outcome, counts);
    settled.set(task, periodKey);
    if (!closed) {
      // Taken back by another instance meanwhile: its attempt writes the outcome.
      logger.warn(
        { task, runId: run.runId, attempt: run.attempt },
        "maintenance.periodic.taken_back",
      );
      return;
    }
    logger.info(
      { task, runId: run.runId, attempt: run.attempt, outcome, counts },
      "maintenance.periodic.finished",
    );
  }

  return {
    async tick(signal) {
      for (const task of PERIODIC_TASKS) {
        const runner = runners[task];
        if (runner === undefined || signal.aborted) {
          continue;
        }
        try {
          await runTask(task, runner, signal);
        } catch (error) {
          // The claim or the closing failed (database): the next tick tries again.
          logger.error(
            { task, err: error },
            "maintenance.periodic.tick_failed",
          );
        }
      }
    },
  };
}

/** Runbook §4: the exports past their first deadline (7 days, or 3 downloads), by batches. */
export function createDataExportPurge(
  store: PeriodicStore,
): PeriodicTaskRunner {
  return async (run, counts, signal) => {
    counts.purged = 0;
    for (let batch = 0; batch < EXPORT_PURGE_MAX_BATCHES; batch += 1) {
      checkNotStopped(signal);
      const purged = await store.purgeDataExports(run, EXPORT_PURGE_BATCH);
      counts.purged += purged;
      if (purged < EXPORT_PURGE_BATCH) {
        return;
      }
    }
  };
}

/**
 * 0147: the retention of ops (02 §20.5, §20.8), by bounded steps, each in its own transaction, until
 * the database says there is no more; the counts of the steps are added up.
 */
export function createOpsRetention(store: PeriodicStore): PeriodicTaskRunner {
  return async (run, counts, signal) => {
    for (let step = 0; step < OPS_RETENTION_MAX_STEPS; step += 1) {
      checkNotStopped(signal);
      const stepCounts = await store.opsRetentionStep(run);
      for (const [name, value] of Object.entries(stepCounts)) {
        if (name !== "more") {
          counts[name] = (counts[name] ?? 0) + value;
        }
      }
      if ((stepCounts.more ?? 0) === 0) {
        return;
      }
    }
  };
}

/** Decision 2: the raw Brevo lines processed over 30 days ago, by batches. */
export function createBrevoInboundPurge(
  store: PeriodicStore,
): PeriodicTaskRunner {
  return async (run, counts, signal) => {
    counts.purged = 0;
    for (let batch = 0; batch < INBOUND_PURGE_MAX_BATCHES; batch += 1) {
      checkNotStopped(signal);
      const purged = await store.purgeBrevoInbound(run, INBOUND_PURGE_BATCH);
      counts.purged += purged;
      if (purged < INBOUND_PURGE_BATCH) {
        return;
      }
    }
  };
}

/**
 * 0223 (08 edge case 1): the draft verification requests whose code expired, by batches, each in
 * its own transaction; their e-mail and register line written by the database.
 */
export function createVerificationExpiry(
  store: PeriodicStore,
): PeriodicTaskRunner {
  return async (run, counts, signal) => {
    counts.expired = 0;
    for (let batch = 0; batch < VERIFICATION_EXPIRY_MAX_BATCHES; batch += 1) {
      checkNotStopped(signal);
      const expired = await store.expireVerificationRequests(run);
      counts.expired += expired;
      if (expired < VERIFICATION_EXPIRY_BATCH) {
        return;
      }
    }
  };
}

/**
 * 0230 (08 RG69 to RG71, RG100): the cycle of the badges by batches, each in its own transaction
 * (the reminder, « à rafraîchir », expiry, their e-mails and lead.updated written by the database),
 * then the retention of the findings, by batches too; a stop requested leaves the run open for
 * another instance to take back. The dates are the database's: nothing here reads a clock.
 */
export function createBadgeLifecycle(store: PeriodicStore): PeriodicTaskRunner {
  return async (run, counts, signal) => {
    counts.moved = 0;
    for (let batch = 0; batch < BADGE_LIFECYCLE_MAX_BATCHES; batch += 1) {
      checkNotStopped(signal);
      const moved = await store.runBadgeLifecycle(run);
      counts.moved += moved;
      if (moved < BADGE_LIFECYCLE_BATCH) {
        break;
      }
    }
    counts.purged = 0;
    for (let batch = 0; batch < BADGE_LIFECYCLE_MAX_BATCHES; batch += 1) {
      checkNotStopped(signal);
      const purged = await store.purgeVerificationFindings(run);
      counts.purged += purged;
      if (purged < BADGE_LIFECYCLE_BATCH) {
        return;
      }
    }
  };
}

/**
 * 0309 (09 RG9; modele §5): the campaigns whose period ended campaign_auto_close_days ago closed by
 * the system, by batches, each in its own transaction (their e-mail and register line written by the
 * database, the oldest end first, a campaign another transaction holds waiting for the next call); a
 * stop requested leaves the run open for another instance to take back. The day and the delay are the
 * database's: nothing here reads a clock.
 */
export function createCampaignClosure(
  store: PeriodicStore,
): PeriodicTaskRunner {
  return async (run, counts, signal) => {
    counts.closed = 0;
    for (let batch = 0; batch < CAMPAIGN_CLOSURE_MAX_BATCHES; batch += 1) {
      checkNotStopped(signal);
      const closed = await store.closeEndedCampaigns(run);
      counts.closed += closed;
      if (closed < CAMPAIGN_CLOSURE_BATCH) {
        return;
      }
    }
  };
}

/**
 * 0331 (10 RG2, CA60, D38; l3g/modele.md §6): the counters of critical mass of the UTC day, in one
 * transaction (the rows of the day replaced, a replay idempotent). A failure leaves the day before
 * in place, and AL65 (counters_stale) says so. The day is the database's: nothing here reads a clock,
 * nothing here touches the opening of the search.
 */
export function createSupplyCounters(store: PeriodicStore): PeriodicTaskRunner {
  return async (run, counts, signal) => {
    checkNotStopped(signal);
    counts.rows = await store.computeSupplyCounters(run);
  };
}

/**
 * 0418 (l4b/modele.md §3): the application drafts of a closed, rejected or erased campaign (never a
 * paused one), or untouched for application_draft_retention_days, deleted by batches, each in its own
 * transaction; a submission is never touched. The delay is the database's: nothing here reads a clock.
 */
export function createApplicationDraftPurge(
  store: PeriodicStore,
): PeriodicTaskRunner {
  return async (run, counts, signal) => {
    counts.purged = 0;
    for (
      let batch = 0;
      batch < APPLICATION_DRAFT_PURGE_MAX_BATCHES;
      batch += 1
    ) {
      checkNotStopped(signal);
      const purged = await store.purgeApplicationDrafts(run);
      counts.purged += purged;
      if (purged < APPLICATION_DRAFT_PURGE_BATCH) {
        return;
      }
    }
  };
}

/**
 * 0428 (13 RG92 to RG95, RG111; l4d/modele.md §4): the reminders of J+3 and J+6 to the silent party
 * of an approved introduction, then the closure `expired` of those that reached J+7, each door by
 * bounded calls, each in its own transaction (a full batch: call again). A second pass finds nothing
 * more to do: a reminder is unique by its stage key and a closed introduction leaves the candidates.
 * The days and the clock are the database's: nothing here reads a clock or a delay. A stop requested
 * leaves the run open for another instance to take back.
 */
export function createIntroductionAcceptanceDeadlines(
  store: PeriodicStore,
): PeriodicTaskRunner {
  return async (run, counts, signal) => {
    counts.reminded = 0;
    for (
      let batch = 0;
      batch < INTRODUCTION_ACCEPTANCE_MAX_BATCHES;
      batch += 1
    ) {
      checkNotStopped(signal);
      const reminded = await store.sendAcceptanceReminders(run);
      counts.reminded += reminded;
      if (reminded < INTRODUCTION_ACCEPTANCE_BATCH) {
        break;
      }
    }
    counts.expired = 0;
    for (
      let batch = 0;
      batch < INTRODUCTION_ACCEPTANCE_MAX_BATCHES;
      batch += 1
    ) {
      checkNotStopped(signal);
      const expired = await store.expireUnansweredIntroductions(run);
      counts.expired += expired;
      if (expired < INTRODUCTION_ACCEPTANCE_BATCH) {
        return;
      }
    }
  };
}

/**
 * 0434 (12 RG93, RG94, RG136; l4f/modele.md §4): the single reminder at 24 h of an unread message e-mail,
 * by channel and by cycle, then the purge of the send keys of 0433 older than 24 h, by bounded calls, each
 * in its own transaction (a full batch: call again). A second pass finds nothing more to do: a reminder is
 * unique by its key, so a third e-mail of a cycle cannot exist (TA8). The delays and the clock are the
 * database's: nothing here reads a clock or a delay. A stop requested leaves the run open for another
 * instance to take back.
 */
export function createMessageReminders(
  store: PeriodicStore,
): PeriodicTaskRunner {
  return async (run, counts, signal) => {
    counts.reminded = 0;
    for (let batch = 0; batch < MESSAGE_REMINDER_MAX_BATCHES; batch += 1) {
      checkNotStopped(signal);
      const reminded = await store.sendMessageReminders(run);
      counts.reminded += reminded;
      if (reminded < MESSAGE_REMINDER_BATCH) {
        return;
      }
    }
  };
}

/**
 * 0438 (03 §5.3 X3; l4g/modele.md §6): the nightly cross-check of the logged reads of an agent. One call writes
 * ONE report; the run counts it by its outcome (`checked`, then the outcome's own key, so an anomaly is visible in
 * the counts of the run) and the alert AL74 rises from the report until a run answers ok. It signals, never fails
 * the run: an `unavailable`, a `gap`, a `direct` or a `reset` is a finding, not a fault of the task. The period of
 * the claim (one run a day) keeps a replay from writing a second report; a run taken back after an hour starts
 * from the same door. A stop requested leaves the run open for another instance to take back.
 */
export function createReadCrosscheck(store: PeriodicStore): PeriodicTaskRunner {
  return async (run, counts, signal) => {
    checkNotStopped(signal);
    const outcome = await store.runReadCrosscheck(run);
    counts.checked = 1;
    counts[outcome] = 1;
  };
}

/**
 * 0438 (12 RG23; l4g/modele.md §6): the conversations closed for conversation_archive_after_days move to
 * `archived`, by bounded calls of 200 at most, each in its own transaction (a full batch: call again). The delay
 * and the clock are the database's, the archived thread leaves the selection at once and a second pass finds
 * nothing more to do, so the task replays without a duplicate. No message is written (EC-L4G-A-3). A stop
 * requested leaves the run open for another instance to take back.
 */
export function createConversationArchive(
  store: PeriodicStore,
): PeriodicTaskRunner {
  return async (run, counts, signal) => {
    counts.archived = 0;
    for (let batch = 0; batch < CONVERSATION_ARCHIVE_MAX_BATCHES; batch += 1) {
      checkNotStopped(signal);
      const archived = await store.archiveClosedConversations(run);
      counts.archived += archived;
      if (archived < CONVERSATION_ARCHIVE_BATCH) {
        return;
      }
    }
  };
}
