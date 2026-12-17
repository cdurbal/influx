// « Activité » of a record (E06.1-S22, S23; proto-bo-fiche-compte.html; jalons/ruk/modele-archi.md §2, 01): the events
// of the page of the register served with the record, grouped by day, in sentences; the reads of the record
// (`history.account_read`) folded apart, counted per day and per person, without a total (D93, E06-Q03: only the page
// served is known). A closed table of codes: an unknown one says « Autre événement. », never its code (E06.1-CA10).
// Pure functions, without a browser; the register decides what happened, this module only words it.
import type {
  AccountDetailResponse,
  HistoryEvent,
} from "@influx/contracts/backoffice-accounts";
import { messages } from "@/messages/fr";
import { formatTime } from "./view-model";

const t = messages.accountRecord.activity;

/** The line that journals the opening of a record (15 RG40): folded apart, never a sentence of the activity. */
export const RECORD_READ_EVENT = "history.account_read";

const LOCALE = "fr-FR";
const dayMonth = new Intl.DateTimeFormat(LOCALE, {
  day: "numeric",
  month: "long",
});
const dayMonthYear = new Intl.DateTimeFormat(LOCALE, { dateStyle: "long" });

export type ActivityItem = { time: string; actor?: string; text: string };
export type ActivityDay = { day: string; items: ActivityItem[] };
export type ActivityView = {
  days: ActivityDay[];
  reads: { day: string; text: string }[];
};

/** The local calendar day of an instant, as a key. */
function dayKey(iso: string): string {
  const date = new Date(iso);
  return `${String(date.getFullYear())}-${String(date.getMonth() + 1)}-${String(date.getDate())}`;
}

/** « Aujourd’hui », « 23 novembre », or « 23 novembre 2025 » for another year. */
export function dayWords(iso: string, now: Date): string {
  if (dayKey(iso) === dayKey(now.toISOString())) {
    return t.today;
  }
  const date = new Date(iso);
  return date.getFullYear() === now.getFullYear()
    ? dayMonth.format(date)
    : dayMonthYear.format(date);
}

/** Who acted, in words: an agent by first name, the member by its role, nobody for the system. */
export function actorWords(
  event: HistoryEvent,
  role: AccountDetailResponse["account"]["role"],
): string | undefined {
  switch (event.actorType) {
    case "agent":
    case "admin":
      return event.actorDisplayName ?? t.unnamedAgent;
    case "member":
      return role === "advertiser" ? t.brand : t.creator;
    default:
      return undefined;
  }
}

/** One event in a sentence: the actor's form after a name, the standalone form without one. */
export function eventItemOf(
  event: HistoryEvent,
  role: AccountDetailResponse["account"]["role"],
): ActivityItem {
  const words = t.events[event.eventType] ?? t.other;
  const actor = actorWords(event, role);
  const time = formatTime(event.occurredAt);
  return actor === undefined
    ? { time, text: words.alone }
    : { time, actor, text: words.actor };
}

function groupByDay<Value>(
  events: readonly HistoryEvent[],
  now: Date,
  valueOf: (event: HistoryEvent) => Value,
): { day: string; values: Value[] }[] {
  const groups: { key: string; day: string; values: Value[] }[] = [];
  for (const event of events) {
    const key = dayKey(event.occurredAt);
    const last = groups.at(-1);
    if (last?.key === key) {
      last.values.push(valueOf(event));
    } else {
      groups.push({
        key,
        day: dayWords(event.occurredAt, now),
        values: [valueOf(event)],
      });
    }
  }
  return groups.map(({ day, values }) => ({ day, values }));
}

/**
 * The page of events served (the most recent first, as the register orders them): the sentences by day, and the reads
 * of the record by day, « Julien (3), Sami (1) », in the order of their first appearance in the day.
 */
export function activityOf(
  events: readonly HistoryEvent[],
  role: AccountDetailResponse["account"]["role"],
  now: Date,
): ActivityView {
  const reads = events.filter((event) => event.eventType === RECORD_READ_EVENT);
  const others = events.filter(
    (event) => event.eventType !== RECORD_READ_EVENT,
  );
  return {
    days: groupByDay(others, now, (event) => eventItemOf(event, role)).map(
      ({ day, values }) => ({ day, items: values }),
    ),
    reads: groupByDay(
      reads,
      now,
      (event) => actorWords(event, role) ?? t.unnamedAgent,
    ).map(({ day, values }) => {
      const counts = new Map<string, number>();
      for (const name of values) {
        counts.set(name, (counts.get(name) ?? 0) + 1);
      }
      return {
        day,
        text: [...counts]
          .map(([name, count]) => t.readsLine(name, count))
          .join(", "),
      };
    }),
  };
}
