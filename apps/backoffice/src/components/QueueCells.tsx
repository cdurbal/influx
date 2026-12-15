// The cells every queue shares (docs/mvp/17b §2.2; 15 RG27 C2 C5, RG119; L2C-16): the state, the
// deadline and the lock of an entry. Each carries a written label: the icon has its own shape and
// the colour only underlines, it never carries the state alone.
import { messages } from "@/messages/fr";
import { cn } from "./auth-classes";
import { CircleIcon, FlagIcon, LockIcon } from "./ui/icons";
import { ICON_CLASSES, LATE_CLASSES } from "./home-classes";
import { LOCK_CLASSES, QUIET_CLASSES } from "./queue-classes";
import {
  dueShort,
  dueWords,
  isEscalated,
  lockShort,
  lockWords,
  rowStateOf,
  type RowState,
} from "./queue-view-model";
import type { QueueEntryRow } from "@influx/contracts/backoffice-queues";

const t = messages.queueList;

type RowFacts = Pick<
  QueueEntryRow,
  "overdue" | "claim" | "slaDueAt" | "escalateAt"
>;

const STATE_ICONS: Record<RowState, typeof FlagIcon> = {
  overdue: FlagIcon,
  held: LockIcon,
  free: CircleIcon,
};

const STATE_ICON_CLASSES: Record<RowState, string> = {
  overdue: "text-bo-sla-overdue-text",
  held: "text-text-secondary",
  free: "text-text-tertiary",
};

/** Column 1: a flag, a lock or an empty circle, and the state written for a screen reader. */
export function StateCell({ row }: { row: RowFacts }) {
  const state = rowStateOf(row);
  const Icon = STATE_ICONS[state];
  return (
    <>
      <Icon
        aria-hidden="true"
        className={cn("size-(--size-icon-md)", STATE_ICON_CLASSES[state])}
      />
      <span className="sr-only">{t.state[state]}</span>
    </>
  );
}

/**
 * "HORS DÉLAI depuis 3 h 12" or "dans 2 h 05", then the date, on the one line of the cell (02b C58);
 * a decision stays possible (C8).
 */
export function DueCell({ row, asOf }: { row: RowFacts; asOf: string }) {
  const due = dueWords(row, asOf);
  return (
    <span className="inline-flex items-center gap-3">
      <span
        className={cn(
          "tabular-nums",
          due.overdue && "font-bold text-bo-sla-overdue-text",
        )}
      >
        {due.text}
      </span>
      <span className="text-text-secondary tabular-nums">{due.at}</span>
      {isEscalated(row, asOf) ? (
        <span className="font-semibold text-feedback-warning-text">
          {t.escalated}
        </span>
      ) : null}
    </span>
  );
}

/** "libre", or the name of the holder and the hour: never a technical identifier (C2). */
export function LockCell({ row }: { row: RowFacts }) {
  return <span className="tabular-nums">{lockWords(row)}</span>;
}

/**
 * The deadline of the mockup (E16.1-S14): a duration alone, « dans 2 h 56 », or the flag and « hors délai · 49 min »
 * in red; the words say it, the flag and the colour only underline it (D91, RG119).
 */
export function DueText({ row, asOf }: { row: RowFacts; asOf: string }) {
  const due = dueShort(row, asOf);
  return due.late ? (
    <span className={cn(LATE_CLASSES, "tabular-nums")}>
      <FlagIcon
        aria-hidden="true"
        className={cn(ICON_CLASSES, "text-bo-sla-overdue-text")}
      />
      {due.text}
    </span>
  ) : (
    <span className="tabular-nums">{due.text}</span>
  );
}

/** « libre » in tertiary, or the lock and « Sofia R. · 09 h 28 » (E16.1-S17): never an identifier (C2). */
export function LockText({ row }: { row: RowFacts }) {
  const words = lockShort(row);
  return words === null ? (
    <span className={QUIET_CLASSES}>{t.lockFree}</span>
  ) : (
    <span className={LOCK_CLASSES}>
      <LockIcon aria-hidden="true" className={ICON_CLASSES} />
      {words}
    </span>
  );
}
