// What the dashboard E04.1 shows, computed from the answers of apps/api (docs/mvp/jalons/ruj: modele-po.md
// §1, modele-archi.md §1; 15 RG15 to RG24; 05 RG79). Pure functions, outside the components. No rule is
// decided here: apps/api counts, filters by role and decides; this words, groups and compares. A figure
// apps/api does not serve is null, never a zero made up.
import type {
  Alert,
  AlertsResponse,
} from "@influx/contracts/backoffice-actions";
import type { QueueOverviewResponse } from "@influx/contracts/backoffice-queues";
import { messages } from "@/messages/fr";
import {
  hrefOfSection,
  railCountersOf,
  isRailQueue,
  sectionOfQueue,
  type RailQueueCode,
  type SectionKey,
} from "./bo-nav";
import { durationWords, minutesBetween, policyWords } from "./queue-view-model";
import { formatShortDate } from "./view-model";

const t = messages.home;

const DAY_MINUTES = 24 * 60;

/** A time elapsed, as the dashboard writes it: "49 min", "9 h 55", then in days: "1 j 2 h". */
export function ageWords(from: string, to: string): string {
  const minutes = Math.max(0, minutesBetween(from, to));
  if (minutes < DAY_MINUTES) {
    return durationWords(minutes);
  }
  const days = Math.floor(minutes / DAY_MINUTES);
  const hours = Math.floor((minutes % DAY_MINUTES) / 60);
  return hours === 0 ? `${days} j` : `${days} j ${hours} h`;
}

/** The oldest of the instants served (« Arrêté à », E04-Q12); null when none is. */
export function oldestOf(
  instants: readonly (string | null | undefined)[],
): string | null {
  const served = instants.filter(
    (instant): instant is string => typeof instant === "string",
  );
  return served.sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null;
}

/** The sections that have a line in « Files ». */
type FileSection = keyof typeof t.files.names;

export type FileRow = {
  section: FileSection;
  name: string;
  href: string;
  pending: number;
  /** The age of the oldest entry; null when there is none. */
  oldest: string | null;
  overdue: number | null;
  unclaimed: number | null;
};

function fileRow(
  section: SectionKey,
  figures: Pick<FileRow, "pending" | "oldest" | "overdue" | "unclaimed">,
): FileRow {
  const key = section as FileSection;
  return {
    section: key,
    name: t.files.names[key],
    href: hrefOfSection(section),
    ...figures,
  };
}

/**
 * The lines of « Files » (E04.1-S32), in the order of the rail: the queues served to the role, the
 * failures of synchronisation, then the actions awaiting when the answer holds them (CA63). Nothing
 * serves the late entries nor the claims of the last two.
 */
/** The queues of the overview that have a screen of the rail (the nine, queue 8 since L4C-04). */
function railQueuesOf(
  queues: QueueOverviewResponse["queues"],
): (QueueOverviewResponse["queues"][number] & { queue: RailQueueCode })[] {
  return queues.flatMap((queue) => {
    const code = queue.queue;
    return isRailQueue(code) ? [{ ...queue, queue: code }] : [];
  });
}

export function fileRowsOf(overview: QueueOverviewResponse): FileRow[] {
  const { asOf, syncFailures, dualControl } = overview;
  const age = (instant: string | null) =>
    instant === null ? null : ageWords(instant, asOf);
  const rows = railQueuesOf(overview.queues).map((queue) =>
    fileRow(sectionOfQueue(queue.queue), {
      pending: queue.pending,
      oldest: age(queue.oldestCreatedAt),
      overdue: queue.overdue,
      unclaimed: queue.unclaimed,
    }),
  );
  rows.push(
    fileRow("syncFailures", {
      // the one sum of the screen, made once, by the rule of the served total (05 RG100)
      pending: railCountersOf(overview).sections.syncFailures?.count ?? 0,
      oldest: age(syncFailures.oldestAt),
      overdue: null,
      unclaimed: null,
    }),
  );
  if (dualControl !== null) {
    rows.push(
      fileRow("dualControl", {
        pending: dualControl.pending,
        oldest: age(dualControl.oldestRequestedAt),
        overdue: null,
        unclaimed: null,
      }),
    );
  }
  return rows;
}

/**
 * The delay written beside « Files » (E04-Q14): the one the queues share; else the most frequent, then
 * each exception by name, never a wrong delay. Null without a queue.
 */
export function delayLineOf(
  queues: QueueOverviewResponse["queues"],
): string | null {
  const delays = railQueuesOf(queues).map((queue) => ({
    section: sectionOfQueue(queue.queue) as FileSection,
    words: policyWords(
      queue.policy.decisionMinutes,
      queue.policy.businessHours,
    ),
  }));
  const count = (words: string) =>
    delays.filter((delay) => delay.words === words).length;
  const [common] = [...delays].sort((a, b) => count(b.words) - count(a.words));
  if (common === undefined) {
    return null;
  }
  const exceptions = delays
    .filter((delay) => delay.words !== common.words)
    .map((delay) =>
      t.files.delayException(t.files.names[delay.section], delay.words),
    );
  return `${t.files.delay(common.words)}${exceptions.join("")}`;
}

/** The order of the lines of alerts: AL21 first as drawn, then as apps/api evaluates them. */
const ALERT_ORDER: readonly Alert["code"][] = [
  "AL21",
  "AL24",
  "AL25",
  "AL26",
  "AL27",
  "AL23",
  // queue 8 (L4C 02): never claimed, escalated, a claim left to expire
  "AL1",
  "AL2",
  "AL3",
  "AL22",
  "AL65",
  // the reads of the conversations (12 RG61; 03 §5.3 X3)
  "AL13",
  "AL74",
];

export type AlertGroup = {
  key: string;
  /** One of the alerts of the group: its code, cause, destination and setting are those of all. */
  alert: Alert;
  count: number;
  since: string | null;
  /** AL21: the accounts concerned, under the name served. */
  accounts: { id: string; name: string | null }[];
};

/** The causes whose counts add up across accounts; the others measure one account: the largest is said. */
const SUMMED_CAUSES: readonly Alert["cause"][] = ["rate_limited"];

/** One line per code and sentence (E04.1-CA17): the alerts of several accounts make one group. */
export function alertGroupsOf(alerts: readonly Alert[]): AlertGroup[] {
  const groups = new Map<string, AlertGroup>();
  for (const alert of alerts) {
    const key = [
      alert.code,
      alert.cause,
      alert.destination ?? "",
      alert.setting ?? "",
    ].join("|");
    const group = groups.get(key) ?? {
      key,
      alert,
      count: 0,
      since: null,
      accounts: [],
    };
    group.count = SUMMED_CAUSES.includes(alert.cause)
      ? group.count + alert.count
      : Math.max(group.count, alert.count);
    group.since = oldestOf([group.since, alert.since]);
    // AL13's account is an agent, not a member account: no link to a member record
    if (alert.accountId !== undefined && alert.code !== "AL13") {
      group.accounts.push({
        id: alert.accountId,
        name: alert.brandName ?? null,
      });
    }
    groups.set(key, group);
  }
  return [...groups.values()].sort(
    (a, b) =>
      ALERT_ORDER.indexOf(a.alert.code) - ALERT_ORDER.indexOf(b.alert.code),
  );
}

/** The numbers of the title (E04.1-S37): every alert, and the lines that hold them. */
export function alertCountsOf(data: AlertsResponse): {
  total: number;
  groups: number;
} {
  const events = data.newBrowserSignIns.length + data.adminRoleGrants.length;
  return {
    total: data.alerts.length + events,
    groups: alertGroupsOf(data.alerts).length + events,
  };
}

/** Past this age an alert says its day rather than a duration. */
const SINCE_DAY_MINUTES = 7 * DAY_MINUTES;

export function sinceWords(since: string, asOf: string): string {
  return minutesBetween(since, asOf) < SINCE_DAY_MINUTES
    ? t.since(ageWords(since, asOf))
    : t.sinceDay(formatShortDate(since));
}

/** 05 RG79: at least 99 % of the eligible sign-ups within the delay. */
const SHARE_OBJECTIVE_PERCENT = 99;

export function belowObjective(share: {
  synced: number;
  eligible: number;
}): boolean {
  return share.synced * 100 < share.eligible * SHARE_OBJECTIVE_PERCENT;
}

export type OverviewChanges = {
  /** The figures that changed: "total.pending", "⟨section⟩.overdue"… */
  keys: ReadonlySet<string>;
  /** The files with a changed figure, and the entries each gained. */
  files: { name: string; gained: number }[];
};

/** What « Actualiser » changed between two answers: the numbers alone, an age always moves. */
export function changesOf(
  before: QueueOverviewResponse,
  after: QueueOverviewResponse,
): OverviewChanges {
  const keys = new Set<string>();
  const files: OverviewChanges["files"] = [];
  const earlier = new Map(
    fileRowsOf(before).map((row) => [row.section, row] as const),
  );
  for (const row of fileRowsOf(after)) {
    const old = earlier.get(row.section);
    const changed = (["pending", "overdue", "unclaimed"] as const).filter(
      (figure) => old?.[figure] !== row[figure],
    );
    for (const figure of changed) {
      keys.add(`${row.section}.${figure}`);
    }
    if (changed.length > 0) {
      files.push({ name: row.name, gained: row.pending - (old?.pending ?? 0) });
    }
  }
  for (const figure of ["pending", "overdue"] as const) {
    if (before.totals[figure] !== after.totals[figure]) {
      keys.add(`total.${figure}`);
    }
  }
  return { keys, files };
}

/** The announcement of a refresh (E04-Q15): nothing, the one new entry, or how many files moved. */
export function changeWords(changes: OverviewChanges): string {
  const [first, ...others] = changes.files;
  if (first === undefined) {
    return t.unchanged;
  }
  return others.length === 0 && first.gained === 1
    ? t.newEntry(first.name)
    : t.changedFiles(changes.files.length);
}
