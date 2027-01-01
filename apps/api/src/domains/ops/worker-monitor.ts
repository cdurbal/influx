// The active monitoring of the worker (02 §11.3, §20.5, §20.6; 15 RG165), under E-4
// `maintenance.run_periodic` (influx_worker, by the functions of ops of 0147, no audit line: no
// business subject is written):
//
//   heartbeat  a line per process, at each turn of the drain (at most every 10 s), and every 15 s
//              while a long step runs (the periodic tasks): the api reads it (AL50);
//   probe      every minute, the four targets (probe.ts), kept in memory (AL49, AL54 work without
//              the base) and written to ops.probe_results (buffered while the base is away);
//   alerts     every minute, under the advisory lock of the scope `worker` (one instance at a time):
//              the snapshot of the base, the conditions of AL48, AL49, AL51 to AL63, those of the
//              social connectors AL66, AL67, AL72 (social.technical_alert_measures()), the opening
//              of the social event alerts AL68 to AL71 (no e-mail), the states
//              (dedup, "resolved"), then the e-mails AFTER the transaction (G4), directly to Brevo
//              with the worker's own key, never through the queue: a critical alert at once, every
//              other one in the single e-mail of the day (D108).
//
// Base unreachable: AL49 alone (the /health of the api checks the base), on the last definition
// read (its starting value before any read), to the on-call addresses of OPS_ALERT_RECIPIENTS, its
// states kept in memory and handed to the base when it comes back. Never throws; log lines carry
// codes and counts only (D60).
import { randomUUID } from "node:crypto";
import type { ProbeOrigins } from "../../config/schema.ts";
import {
  withElevatedTransaction,
  type Transaction,
  type WorkerDatabase,
} from "../../db/index.ts";
import type { TransactionalSender } from "../../platform/brevo-transactional.ts";
import {
  deliverAlertDigest,
  deliverTechnicalAlert,
  type AlertDeliveryLogger,
} from "./alert-delivery.ts";
import {
  adminAlertRecipients,
  beginAlertRound,
  openSocialEventAlerts,
  recordDatabaseSample,
  recordProbeResults,
  recordWorkerHeartbeat,
  saveAlertStates,
  socialAlertMeasures,
  technicalAlertSnapshot,
} from "./repository.ts";
import type { NewErrorGroups } from "./technical-alert-email.ts";
import {
  applyRound,
  dailyDigestDue,
  DEFAULT_AL49_DEFINITION,
  digestAudiences,
  digestItems,
  evaluateSnapshot,
  evaluateSocialAlerts,
  NEW_ERRORS_CODE,
  newErrorsSince,
  PROBE_HISTORY_LENGTH,
  recipientsOf,
  saidInDigest,
  siteUnreachableConditions,
  slowPageConditions,
  undelivered,
  type AlertCondition,
  type AlertDefinition,
  type AlertNotification,
  type DigestItem,
  type Evaluation,
  type ProbeResult,
  type ProbeTarget,
  type StoredAlertState,
} from "./technical-alerts.ts";
import { probeAll } from "./probe.ts";

/** 02 §20.5: the probe and the alerts, every minute. */
export const MONITOR_INTERVAL_MS = 60_000;
/** The beat of the drain, at most this often (02 §11.3: a beat at each turn, 60 s of tolerance). */
export const HEARTBEAT_MIN_INTERVAL_MS = 10_000;
/** The beat while a long step runs. */
export const HEARTBEAT_KEEPALIVE_MS = 15_000;
/** Results kept for the base while it is away: an hour of rounds (0147 refuses older ones). */
export const PENDING_PROBE_RESULTS_MAX = 240;
const PENDING_PROBE_MAX_AGE_MS = 55 * 60_000;
/** The bookkeeping line of the e-mail of the day, under AL51 (0147): no alert of its own. */
const DIGEST_SUBJECT = "digest";

export type MonitorLogger = AlertDeliveryLogger;

// ---------------------------------------------------------------------------------------------
// Heartbeat
// ---------------------------------------------------------------------------------------------

export type Heartbeat = {
  /** After a turn of the drain; at most every HEARTBEAT_MIN_INTERVAL_MS. Never throws. */
  turned(): Promise<void>;
  /** Beats every HEARTBEAT_KEEPALIVE_MS while `work` runs (a long step is no stopped worker). */
  during<T>(work: () => Promise<T>): Promise<T>;
};

export type HeartbeatDependencies = {
  database: WorkerDatabase;
  workerId: string;
  instance: string;
  version: string;
  startedAt: string;
  logger: MonitorLogger;
  /** Milliseconds since an arbitrary origin. */
  elapsed: () => number;
};

export function createHeartbeat(
  dependencies: HeartbeatDependencies,
): Heartbeat {
  let lastTurnBeat = Number.NEGATIVE_INFINITY;
  let failing = false;

  async function beat(loopTurned: boolean): Promise<void> {
    try {
      await withElevatedTransaction(
        dependencies.database,
        "maintenance.run_periodic",
        randomUUID(),
        async (tx) => {
          await recordWorkerHeartbeat(tx, {
            workerId: dependencies.workerId,
            instance: dependencies.instance,
            version: dependencies.version,
            startedAt: dependencies.startedAt,
            loopTurned,
          });
          return { value: undefined, auditSubject: null };
        },
      );
      if (failing) {
        failing = false;
        dependencies.logger.info({}, "ops.heartbeat.restored");
      }
    } catch {
      if (!failing) {
        failing = true;
        dependencies.logger.warn(
          { failureCode: "database_unavailable" },
          "ops.heartbeat.failed",
        );
      }
    }
  }

  return {
    async turned() {
      const at = dependencies.elapsed();
      if (at - lastTurnBeat < HEARTBEAT_MIN_INTERVAL_MS) {
        return;
      }
      lastTurnBeat = at;
      await beat(true);
    },
    async during(work) {
      let beating: Promise<void> = Promise.resolve();
      const timer = setInterval(() => {
        beating = beating.then(() => beat(false));
      }, HEARTBEAT_KEEPALIVE_MS);
      try {
        return await work();
      } finally {
        clearInterval(timer);
        await beating;
      }
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Probe and alerts
// ---------------------------------------------------------------------------------------------

export type WorkerMonitorDependencies = {
  database: WorkerDatabase;
  /** The targets of the probe; null in development when unset (no probe, no AL49 nor AL54). */
  probe: ProbeOrigins | null;
  sender: TransactionalSender;
  onCallRecipients: readonly string[];
  instance: string;
  logger: MonitorLogger;
  fetch?: typeof fetch;
  now?: () => Date;
  elapsed?: () => number;
  /** Resolves after `ms`, or as soon as `signal` aborts; never rejects. */
  sleep: (ms: number, signal?: AbortSignal) => Promise<void>;
};

export type WorkerMonitor = {
  /** One round: probe, base, alerts. Never throws. */
  tick(): Promise<void>;
  /** A round every minute until `signal` aborts. */
  run(signal: AbortSignal): Promise<void>;
};

/** A planned e-mail, with what to write back when it reaches nobody. */
type PlannedDelivery = {
  notification: AlertNotification;
  definition: AlertDefinition;
  /** The state written for it, and the one before (undelivered: written back). */
  saved?: StoredAlertState;
  before?: StoredAlertState;
};

/** The e-mail of the day, with the states to write back when it reaches nobody. */
type PlannedDigest = {
  day: string;
  items: DigestItem[];
  newErrors: { groups: NewErrorGroups; definition: AlertDefinition } | null;
  unsaid: StoredAlertState[];
};

type DatabaseRound =
  | { kind: "elsewhere" }
  | {
      kind: "planned";
      deliveries: PlannedDelivery[];
      digest: PlannedDigest | null;
      admins: string[];
    };

function keyOf(state: { code: string; subjectKey: string }): string {
  return `${state.code}\u0000${state.subjectKey}`;
}

/** Hands the states decided without the base to those of the base (the later notification wins). */
export function mergeMemoryStates(
  previous: readonly StoredAlertState[],
  memory: readonly StoredAlertState[],
): StoredAlertState[] {
  const merged = new Map(previous.map((state) => [keyOf(state), state]));
  for (const state of memory) {
    const known = merged.get(keyOf(state));
    if (
      known === undefined ||
      Date.parse(state.lastNotifiedAt ?? state.openedAt) >
        Date.parse(known.lastNotifiedAt ?? known.openedAt)
    ) {
      merged.set(keyOf(state), state);
    }
  }
  return [...merged.values()];
}

function scalarOf(
  state: StoredAlertState | undefined,
  member: string,
): string | null {
  const value = state?.lastValue?.[member];
  return typeof value === "string" ? value : null;
}

export function createWorkerMonitor(
  dependencies: WorkerMonitorDependencies,
): WorkerMonitor {
  const now = dependencies.now ?? (() => new Date());
  const elapsed = dependencies.elapsed ?? (() => performance.now());
  const history: Partial<Record<ProbeTarget, ProbeResult[]>> = {};
  let pending: ProbeResult[] = [];
  let memoryStates: StoredAlertState[] = [];
  let al49Definition: AlertDefinition = DEFAULT_AL49_DEFINITION;
  let databaseAway = false;
  // The definitions of AL66, AL67 and AL72 as last read: they name the alerts of the e-mail of the
  // day when a round cannot read the social measures (EC-SAI-04-1).
  let socialDefinitions: Record<string, AlertDefinition> = {};
  let socialAway = false;

  /**
   * The social part of the round, each door under its own savepoint: a social schema that cannot be
   * read (or switched off) leaves the other alerts of the round untouched. The event alerts are
   * opened from the facts already written (no double write); only codes and counts are logged.
   */
  async function socialRound(tx: Transaction, at: Date): Promise<Evaluation[]> {
    let evaluations: Evaluation[] = [];
    let failed = false;
    try {
      const measures = await tx.transaction((savepoint) =>
        socialAlertMeasures(savepoint),
      );
      const social = evaluateSocialAlerts(measures, at);
      if (Object.keys(social.definitions).length > 0) {
        socialDefinitions = social.definitions;
      }
      evaluations = social.evaluations;
    } catch {
      failed = true;
    }
    try {
      const opened = await tx.transaction((savepoint) =>
        openSocialEventAlerts(savepoint),
      );
      if (Object.values(opened).some((count) => count > 0)) {
        dependencies.logger.info({ opened }, "ops.monitor.social_event_alerts");
      }
    } catch {
      failed = true;
    }
    if (failed && !socialAway) {
      dependencies.logger.warn(
        { failureCode: "social_unavailable" },
        "ops.monitor.social_unavailable",
      );
    } else if (!failed && socialAway) {
      dependencies.logger.info({}, "ops.monitor.social_restored");
    }
    socialAway = failed;
    return evaluations;
  }

  function remember(results: readonly ProbeResult[]): void {
    for (const result of results) {
      const kept = [...(history[result.target] ?? []), result];
      history[result.target] = kept.slice(-PROBE_HISTORY_LENGTH);
    }
    const oldest = now().getTime() - PENDING_PROBE_MAX_AGE_MS;
    pending = [...pending, ...results]
      .filter((result) => Date.parse(result.checkedAt) >= oldest)
      .slice(-PENDING_PROBE_RESULTS_MAX);
  }

  async function databaseRound(): Promise<DatabaseRound> {
    const recorded = pending.length;
    const round = await withElevatedTransaction(
      dependencies.database,
      "maintenance.run_periodic",
      randomUUID(),
      async (tx): Promise<{ value: DatabaseRound; auditSubject: null }> => {
        if (recorded > 0) {
          await recordProbeResults(
            tx,
            dependencies.instance,
            pending.slice(0, recorded),
          );
        }
        await recordDatabaseSample(tx);
        const stored = await beginAlertRound(tx, "worker");
        if (stored === null) {
          return { value: { kind: "elsewhere" }, auditSubject: null };
        }
        const previous = mergeMemoryStates(stored, memoryStates);
        // The new errors are read once a day, for the e-mail of the day (planDigest).
        const snapshot = await technicalAlertSnapshot(tx, now().toISOString());
        const at = new Date(snapshot.now);
        const social = await socialRound(tx, at);
        const definitions = { ...snapshot.definitions, ...socialDefinitions };
        al49Definition = definitions.AL49 ?? al49Definition;

        const conditions: AlertCondition[] = [];
        const evaluated = new Set<string>();
        for (const [code, list] of [
          ["AL49", siteUnreachableConditions(al49Definition, history)],
          [
            "AL54",
            definitions.AL54 === undefined
              ? null
              : slowPageConditions(definitions.AL54, history),
          ],
        ] as const) {
          if (list !== null && dependencies.probe !== null) {
            evaluated.add(code);
            conditions.push(...list);
          }
        }
        for (const evaluation of [...evaluateSnapshot(snapshot), ...social]) {
          evaluated.add(evaluation.code);
          conditions.push(...evaluation.conditions);
        }
        const outcome = applyRound(
          previous,
          conditions,
          { ...definitions, AL49: al49Definition },
          evaluated,
          at,
        );
        const savedByKey = new Map(
          outcome.states.map((state) => [keyOf(state), state]),
        );
        const beforeByKey = new Map(
          previous.map((state) => [keyOf(state), state]),
        );
        const deliveries: PlannedDelivery[] = outcome.notifications.flatMap(
          (notification) => {
            const definition =
              notification.code === "AL49"
                ? al49Definition
                : definitions[notification.code];
            if (definition === undefined) {
              return [];
            }
            const saved = savedByKey.get(keyOf(notification));
            const before = beforeByKey.get(keyOf(notification));
            return [
              {
                notification,
                definition,
                ...(saved === undefined ? {} : { saved }),
                ...(before === undefined ? {} : { before }),
              },
            ];
          },
        );
        const digest = await planDigest(
          tx,
          new Map([...beforeByKey, ...savedByKey]),
          definitions,
          at,
        );
        // Said in the e-mail of the day, an alert is written once, with it.
        const written = new Map(savedByKey);
        for (const state of digest?.states ?? []) {
          written.set(keyOf(state), state);
        }
        await saveAlertStates(tx, "worker", [...written.values()]);
        const planned = digest?.planned ?? null;
        const needsAdmins = [
          ...deliveries.map((delivery) => delivery.definition),
          ...(planned?.items.map((item) => item.definition) ?? []),
          ...(planned?.newErrors ? [planned.newErrors.definition] : []),
        ].some((definition) => definition.recipientRoles.includes("admin"));
        const admins = needsAdmins ? await adminAlertRecipients(tx) : [];
        return {
          value: { kind: "planned", deliveries, digest: planned, admins },
          auditSubject: null,
        };
      },
    );
    // Written and committed: these results are in the base.
    pending = pending.slice(recorded);
    memoryStates = [];
    return round;
  }

  /**
   * The e-mail of the day when it is due (D108): what to send, null when nothing happened, and the
   * states to write, its own included so that it is not made twice.
   */
  async function planDigest(
    tx: Transaction,
    current: ReadonlyMap<string, StoredAlertState>,
    definitions: Readonly<Record<string, AlertDefinition | undefined>>,
    at: Date,
  ): Promise<{
    planned: PlannedDigest | null;
    states: StoredAlertState[];
  } | null> {
    const before = current.get(
      keyOf({ code: NEW_ERRORS_CODE, subjectKey: DIGEST_SUBJECT }),
    );
    const al51 = definitions[NEW_ERRORS_CODE];
    if (!dailyDigestDue(al51, scalarOf(before, "lastDigestDay"), at)) {
      return null;
    }
    const said = at.toISOString();
    const day = said.slice(0, 10);
    const items = digestItems([...current.values()], definitions);
    const groups =
      al51?.isActive === true
        ? (
            await technicalAlertSnapshot(
              tx,
              newErrorsSince(al51, before?.lastNotifiedAt ?? null, at),
            )
          ).measures.AL51
        : undefined;
    const newErrors =
      al51 !== undefined &&
      groups !== undefined &&
      groups.newGroups.length + groups.regressions.length > 0
        ? { groups, definition: al51 }
        : null;
    const own: StoredAlertState = {
      code: NEW_ERRORS_CODE,
      subjectKey: DIGEST_SUBJECT,
      state: "open",
      openedAt: before?.openedAt ?? said,
      lastNotifiedAt: said,
      notifiedCount: (before?.notifiedCount ?? 0) + 1,
      resolvedAt: null,
      lastValue: { lastDigestDay: day },
    };
    return {
      planned:
        items.length === 0 && newErrors === null
          ? null
          : {
              day,
              items,
              newErrors,
              unsaid: [
                ...items.map((item) => item.state),
                before ?? { ...undelivered(own, undefined), lastValue: {} },
              ],
            },
      states: [...items.map((item) => saidInDigest(item.state, said)), own],
    };
  }

  /** Sends the e-mail of the day; false when it reached nobody. */
  async function deliverDigest(
    digest: PlannedDigest,
    admins: readonly string[],
    observedAt: Date,
  ): Promise<boolean> {
    let delivered = false;
    for (const audience of digestAudiences(
      digest.items,
      digest.newErrors?.definition ?? null,
      dependencies.onCallRecipients,
      admins,
    )) {
      const accepted = await deliverAlertDigest(
        dependencies,
        {
          observedAt,
          items: audience.items,
          newErrors: audience.includesNewErrors
            ? (digest.newErrors?.groups ?? null)
            : null,
        },
        digest.day,
        audience.recipients,
      );
      delivered = delivered || accepted;
    }
    return delivered;
  }

  /** AL49 alone, on the probe in memory, to the on-call addresses (02 §20.9, "Base injoignable"). */
  async function roundWithoutDatabase(at: Date): Promise<void> {
    const conditions = siteUnreachableConditions(al49Definition, history);
    if (conditions === null || dependencies.probe === null) {
      return;
    }
    const outcome = applyRound(
      memoryStates,
      conditions,
      { AL49: al49Definition },
      new Set(["AL49"]),
      at,
    );
    const before = new Map(memoryStates.map((state) => [keyOf(state), state]));
    const next = new Map(before);
    for (const state of outcome.states) {
      next.set(keyOf(state), state);
    }
    for (const notification of outcome.notifications) {
      const delivered = await deliver(
        { notification, definition: al49Definition },
        dependencies.onCallRecipients,
        at,
      );
      const saved = next.get(keyOf(notification));
      if (
        !delivered &&
        notification.kind !== "resolved" &&
        saved !== undefined
      ) {
        next.set(keyOf(saved), undelivered(saved, before.get(keyOf(saved))));
      }
    }
    memoryStates = [...next.values()];
  }

  async function deliver(
    delivery: PlannedDelivery,
    recipients: readonly string[],
    observedAt: Date,
  ): Promise<boolean> {
    const { notification } = delivery;
    return deliverTechnicalAlert(
      dependencies,
      {
        code: notification.code,
        kind: notification.kind,
        sequence: notification.sequence,
        openedAt: new Date(notification.openedAt),
        observedAt,
        value: notification.value,
      },
      notification.subjectKey,
      recipients,
    );
  }

  /** The states of the e-mails that reached nobody go back, to be sent at the next round. */
  async function keepUndelivered(
    states: readonly StoredAlertState[],
  ): Promise<void> {
    if (states.length === 0) {
      return;
    }
    try {
      await withElevatedTransaction(
        dependencies.database,
        "maintenance.run_periodic",
        randomUUID(),
        async (tx) => {
          if ((await beginAlertRound(tx, "worker")) !== null) {
            await saveAlertStates(tx, "worker", states);
          }
          return { value: undefined, auditSubject: null };
        },
      );
    } catch {
      dependencies.logger.warn(
        { failureCode: "database_unavailable" },
        "ops.monitor.undelivered_not_kept",
      );
    }
  }

  async function tick(): Promise<void> {
    try {
      if (dependencies.probe !== null) {
        remember(
          await probeAll(dependencies.probe, {
            fetch: dependencies.fetch ?? fetch,
            now,
            elapsed,
          }),
        );
      }
      let round: DatabaseRound;
      try {
        round = await databaseRound();
        if (databaseAway) {
          databaseAway = false;
          dependencies.logger.info({}, "ops.monitor.database_restored");
        }
      } catch {
        if (!databaseAway) {
          databaseAway = true;
          dependencies.logger.warn(
            { failureCode: "database_unavailable" },
            "ops.monitor.database_unavailable",
          );
        }
        await roundWithoutDatabase(now());
        return;
      }
      if (round.kind === "elsewhere") {
        return;
      }
      const undeliveredStates: StoredAlertState[] = [];
      const observedAt = now();
      for (const delivery of round.deliveries) {
        const delivered = await deliver(
          delivery,
          recipientsOf(
            delivery.definition,
            dependencies.onCallRecipients,
            round.admins,
          ),
          observedAt,
        );
        if (
          !delivered &&
          delivery.notification.kind !== "resolved" &&
          delivery.saved !== undefined
        ) {
          undeliveredStates.push(undelivered(delivery.saved, delivery.before));
        }
      }
      if (
        round.digest !== null &&
        !(await deliverDigest(round.digest, round.admins, observedAt))
      ) {
        undeliveredStates.push(...round.digest.unsaid);
      }
      await keepUndelivered(undeliveredStates);
    } catch (error) {
      // Unreachable by construction (every step catches); kept so that the loop never stops.
      dependencies.logger.warn(
        { failureCode: error instanceof Error ? error.name : "unknown" },
        "ops.monitor.round_failed",
      );
    }
  }

  return {
    tick,
    async run(signal) {
      while (!signal.aborted) {
        await tick();
        await dependencies.sleep(MONITOR_INTERVAL_MS, signal);
      }
    },
  };
}
