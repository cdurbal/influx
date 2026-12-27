// The state alerts of the leads (docs/mvp/05 RG104, CA62; 15 §F RG63 to RG66, AL21, AL24 to AL27), derived
// at each read from the queue, the delays and the last reconciliation: an alert of state rises and
// falls by itself, it is never stored nor classified (RG64). Thresholds are data (0130, 0134), read
// with the facts; this module only decides, from plain values, which alerts are up. Recipients
// (0130 recipient_roles): AL24 the responsible agent and the admins, AL21 (0321) and AL25 to AL27 the
// admins. No
// alert leaves for Brevo or Apollo (RG70), none sanctions anything (RG65).
import type { Alert } from "@influx/contracts/backoffice-actions";
import type {
  SyncDestination,
  SyncSetting,
} from "@influx/contracts/backoffice-accounts";
import type {
  ConfigurationFailureRow,
  CreatorSearchVolumeRow,
  DestinationHealthRow,
  FailuresPastDelayRow,
  QueueDelayRow,
  ReadCrosscheckRow,
  ReadVolumeRow,
  ReconciliationRow,
} from "./alerts/repository.ts";
import type { CriticalMassAlertRow } from "./search-settings/repository.ts";
import type { ContactDestination } from "./sync-replay/repository.ts";

const DESTINATION: Readonly<Record<ContactDestination, SyncDestination>> = {
  brevo_contact: "brevo",
  apollo_contact: "apollo",
};

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

/** 0129 business_hours: ISO week days (1 = Monday), opening and closing times. */
export type BusinessHours = {
  timeZone: string;
  days: readonly number[];
  opens: string;
  closes: string;
};

/** The shape of 0129, read as data; null for calendar time or an unreadable value. */
export function businessHoursOf(
  value: Record<string, unknown> | null,
): BusinessHours | null {
  if (value === null) {
    return null;
  }
  const { time_zone: timeZone, days, opens, closes } = value;
  if (
    typeof timeZone !== "string" ||
    !Array.isArray(days) ||
    !days.every((day) => Number.isInteger(day) && day >= 1 && day <= 7) ||
    typeof opens !== "string" ||
    typeof closes !== "string" ||
    !/^\d{2}:\d{2}$/.test(opens) ||
    !/^\d{2}:\d{2}$/.test(closes)
  ) {
    return null;
  }
  return { timeZone, days: days as number[], opens, closes };
}

function minutesOfDay(time: string): number {
  const [hours = "0", minutes = "0"] = time.split(":");
  return Number(hours) * 60 + Number(minutes);
}

/**
 * The instant before which an entry has waited more than `minutes` of the queue's time: business
 * minutes within the opening hours of each open day, or calendar minutes. EC-J8-7: the business
 * hours of J8 are UTC; another time zone is read as calendar time (alerts earlier, never later).
 */
export function businessCutoff(
  now: Date,
  minutes: number,
  hours: BusinessHours | null,
): Date {
  if (hours === null || hours.timeZone !== "UTC") {
    return new Date(now.getTime() - minutes * MINUTE_MS);
  }
  const opens = minutesOfDay(hours.opens) * MINUTE_MS;
  const closes = minutesOfDay(hours.closes) * MINUTE_MS;
  if (closes <= opens || hours.days.length === 0) {
    return new Date(now.getTime() - minutes * MINUTE_MS);
  }
  let remaining = minutes * MINUTE_MS;
  let dayStart = Math.floor(now.getTime() / DAY_MS) * DAY_MS;
  // a year of days at most: 525 600 minutes, the bound of 0129, never needs more
  for (let day = 0; day < 400; day += 1) {
    const isoWeekday = ((new Date(dayStart).getUTCDay() + 6) % 7) + 1;
    if (hours.days.includes(isoWeekday)) {
      const start = dayStart + opens;
      const end = Math.min(dayStart + closes, now.getTime());
      if (end > start) {
        const available = end - start;
        if (available >= remaining) {
          return new Date(end - remaining);
        }
        remaining -= available;
      }
    }
    dayStart -= DAY_MS;
  }
  return new Date(dayStart);
}

/** AL24: failed lines waiting past the delay of the queue lead_sync_failures. */
export function failureAlerts(rows: readonly FailuresPastDelayRow[]): Alert[] {
  return rows
    .filter((row) => row.count > 0)
    .map((row) => ({
      code: "AL24",
      cause: "failures_past_delay",
      destination: DESTINATION[row.destination],
      setting: null,
      count: row.count,
      since: row.oldestAt,
    }));
}

/**
 * AL25 (CA62): a refused key, at once; otherwise a destination is down when lines still wait after
 * a failure for longer than the window and nothing of it succeeded within the window. The count is
 * the lines waiting for that destination. A quota error among them names the cause.
 */
export function destinationAlerts(
  rows: readonly DestinationHealthRow[],
): Alert[] {
  const alerts: Alert[] = [];
  for (const row of rows) {
    if (row.keyRefused > 0) {
      alerts.push({
        code: "AL25",
        cause: "access_key_refused",
        destination: DESTINATION[row.destination],
        setting: null,
        count: row.waiting,
        since: row.oldestKeyRefusedAt,
      });
      continue;
    }
    if (row.retryingOld > 0 && !row.recentSuccess) {
      alerts.push({
        code: "AL25",
        cause: row.quotaErrors > 0 ? "quota_exceeded" : "destination_down",
        destination: DESTINATION[row.destination],
        setting: null,
        count: row.waiting,
        since: row.oldestRetryingAt,
      });
    }
  }
  return alerts;
}

/**
 * AL25 for a configuration failure (05 RG160 point 3, CA82): from the first failed line, one alert
 * per setting at fault, named, never its value. It falls by itself once RG161 re-queued the lines.
 */
export function configurationAlerts(
  rows: readonly ConfigurationFailureRow[],
): Alert[] {
  return rows
    .filter((row) => row.count > 0)
    .map((row) => ({
      code: "AL25",
      cause: "configuration_missing",
      destination: DESTINATION[row.destination],
      setting: row.setting satisfies SyncSetting,
      count: row.count,
      since: row.oldestAt,
    }));
}

/** AL26 (RG79): the share of lines in time over one sliding day, below the minimum share. */
export function delayAlerts(
  rows: readonly QueueDelayRow[],
  minShareBasisPoints: number,
): Alert[] {
  return rows
    .filter(
      (row) =>
        row.eligible > 0 &&
        row.inTime * 10_000 < minShareBasisPoints * row.eligible,
    )
    .map((row) => ({
      code: "AL26",
      cause: "queue_late",
      destination: DESTINATION[row.destination],
      setting: null,
      count: row.eligible - row.inTime,
      since: row.oldestLateAt,
    }));
}

/**
 * AL27 (RG90, RG91): the last reconciliation failed, or found more withdrawals than the webhook
 * brought; up until the next run says otherwise. No run yet: nothing to say.
 */
export function reconciliationAlerts(
  run: ReconciliationRow | null,
  maxGap: number,
): Alert[] {
  if (run === null) {
    return [];
  }
  if (run.outcome === "failed") {
    return [
      {
        code: "AL27",
        cause: "reconciliation_failed",
        destination: null,
        setting: null,
        count: 0,
        since: run.finishedAt,
      },
    ];
  }
  return run.gap > maxGap
    ? [
        {
          code: "AL27",
          cause: "unsubscribe_gap",
          destination: null,
          setting: null,
          count: run.gap,
          since: run.finishedAt,
        },
      ]
    : [];
}

/**
 * AL21 (I-9; 10 RG68, CA44): an account whose creators served, searches or refusals are abnormal.
 * The account, the cause and a count: never a filter nor a creator. It falls by itself (RG64).
 */
export function creatorSearchVolumeAlerts(
  rows: readonly CreatorSearchVolumeRow[],
): Alert[] {
  return rows.map((row) => ({
    code: "AL21",
    cause: row.cause,
    destination: null,
    setting: null,
    accountId: row.accountId,
    // RUD-01 (E04-Q10): the trading name, with the account it names, never a record read
    brandName: row.brandName,
    count: row.count,
    since: row.since,
  }));
}

/**
 * AL65 (CA60; 10 RG2; l3g/modele.md §6) and AL22 (15 AL22), for the admins: the critical mass reached or lost
 * with the search in the other state, the counters stale, the searches of the brand view blocked by k. The base
 * computes them (search.critical_mass_alerts(), 0331) from its own thresholds; they PROPOSE, nothing here opens
 * the search (RG2). A count and a date: never an account, a filter nor a creator. It falls by itself (RG64).
 */
export function criticalMassAlerts(
  rows: readonly CriticalMassAlertRow[],
): Alert[] {
  return rows.map((row) => ({
    code: row.code,
    cause: row.cause,
    destination: null,
    setting: null,
    count: row.observed ?? 0,
    since: row.since,
  }));
}

/**
 * AL23 (15 §F; l3g/modele.md §5): requests of queue 9 left open past the deadline frozen at their deposit, for
 * the agents and the admins. The count is the requests past it, the date the oldest deadline; the requests of a
 * brand the caller holds are not counted (15 RG36). It falls by itself once they are taken and closed (RG64).
 */
export function teamSelectionDeadlineAlerts(overdue: {
  count: number;
  since: string | null;
}): Alert[] {
  return overdue.count > 0
    ? [
        {
          code: "AL23",
          cause: "selection_past_deadline",
          destination: null,
          setting: null,
          count: overdue.count,
          since: overdue.since,
        },
      ]
    : [];
}

/**
 * AL1 to AL3 of queue 8 (15 §F A1 to A3; archives/jalons/l4c/modele.md §5; 0421), as the counters door counted them
 * under the mask of 13 RG35: AL1 entries never claimed past their claim target; AL2 entries past their
 * escalation point (the door counts them for the admins only); AL3 claims expired without a release nor a
 * decision: the caller's own for an agent (`lock_holder`), the whole team's for an administrator once past
 * the threshold of the table. A count null (definition inactive, or not the caller's) or zero raises nothing.
 */
export function introductionQueueAlerts(
  counters: {
    neverClaimed: number | null;
    neverClaimedSince: string | null;
    escalated: number | null;
    escalatedSince: string | null;
    orphanedMine: number | null;
    orphanedMineSince: string | null;
    orphaned: number | null;
    orphanedSince: string | null;
  },
  visible: { al1: boolean; al2: boolean; al3: boolean; admin: boolean },
): Alert[] {
  const alerts: Alert[] = [];
  const push = (
    code: "AL1" | "AL2" | "AL3",
    cause:
      | "introduction_never_claimed"
      | "introduction_escalated"
      | "introduction_claim_orphaned",
    count: number | null,
    since: string | null,
  ): void => {
    if (count !== null && count > 0) {
      alerts.push({
        code,
        cause,
        destination: null,
        setting: null,
        count,
        since,
      });
    }
  };
  if (visible.al1) {
    push(
      "AL1",
      "introduction_never_claimed",
      counters.neverClaimed,
      counters.neverClaimedSince,
    );
  }
  if (visible.al2) {
    push(
      "AL2",
      "introduction_escalated",
      counters.escalated,
      counters.escalatedSince,
    );
  }
  if (visible.al3) {
    if (visible.admin) {
      push(
        "AL3",
        "introduction_claim_orphaned",
        counters.orphaned,
        counters.orphanedSince,
      );
    } else {
      push(
        "AL3",
        "introduction_claim_orphaned",
        counters.orphanedMine,
        counters.orphanedMineSince,
      );
    }
  }
  return alerts;
}

/**
 * AL13 (12 RG61, CA33; l4g/modele.md §5), for the admins: an agent who opened more distinct conversations within the
 * window than the threshold of the table allows. The base judges the threshold and answers the agents over it; here
 * the answer is renamed: the agent, how many conversations, since when. Never a thread, a channel, a reason nor a
 * text, and nothing is blocked. It falls by itself once the window no longer holds the count (RG64).
 */
export function readVolumeAlerts(rows: readonly ReadVolumeRow[]): Alert[] {
  return rows.map((row) => ({
    code: "AL13",
    cause: "read_volume_high",
    destination: null,
    setting: null,
    accountId: row.agentAccountId,
    count: row.distinctConversations,
    since: row.since,
  }));
}

const CROSSCHECK_CAUSES = {
  gap: "read_crosscheck_gap",
  direct: "read_crosscheck_direct",
  reset: "read_crosscheck_reset",
  unavailable: "read_crosscheck_unavailable",
} as const satisfies Record<ReadCrosscheckRow["outcome"], Alert["cause"]>;

/**
 * AL74 (03 §5.3 X3; l4g/modele.md §6), for the admins: the last nightly cross-check of the logged reads found a
 * gap between the calls of the door and the log, direct reads of the messages, a reset of the statistics, or could
 * not measure. The count is the gap or the direct calls (0 for the others), the date the run's. It stays up until a
 * run answers ok; it never carries a statement, a role nor a text.
 */
export function readCrosscheckAlerts(
  rows: readonly ReadCrosscheckRow[],
): Alert[] {
  return rows.map((row) => ({
    code: "AL74",
    cause: CROSSCHECK_CAUSES[row.outcome],
    destination: null,
    setting: null,
    count:
      row.outcome === "gap"
        ? Math.max(row.doorGap, 0)
        : row.outcome === "direct"
          ? row.directCalls
          : 0,
    since: row.ranAt,
  }));
}

/** A number of a threshold, or the starting value of its document when absent. */
export function thresholdNumber(
  threshold: Record<string, unknown> | undefined,
  key: string,
  fallback: number,
): number {
  const value = threshold?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** A list of codes of a threshold, or the starting value of its document when absent. */
export function thresholdCodes(
  threshold: Record<string, unknown> | undefined,
  key: string,
  fallback: readonly string[],
): readonly string[] {
  const value = threshold?.[key];
  return Array.isArray(value) &&
    value.every((item): item is string => typeof item === "string")
    ? value
    : fallback;
}
