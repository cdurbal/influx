// The cells every queue shares (docs/mvp/17b §2.2; 15 RG27 C2 C5, RG119; L2C-16; E16.1; jalons/ruj/modele-ux.md §3): the
// name with what stands beside it, the deadline, the origin, the responsible and the lock of an entry. Each carries
// a written label: the icon has its own shape and the colour only underlines, it never carries the state alone.
import type { QueueEntryRow } from "@influx/contracts/backoffice-queues";
import type { ReactNode } from "react";
import { messages } from "@/messages/fr";
import { cn } from "./auth-classes";
import { ICON_CLASSES, LATE_CLASSES } from "./home-classes";
import {
  LOCK_CLASSES,
  NAME_CELL_CLASSES,
  NAME_CLASSES,
  NOTE_CLASSES,
  NOTE_ICON_CLASSES,
  QUIET_CLASSES,
  WRAP_CELL_CLASSES,
} from "./queue-classes";
import { dueShort, lockShort, modifiedWords } from "./queue-view-model";
import { FlagIcon, LockIcon, TriangleAlertIcon } from "./ui/icons";

const t = messages.queueList;

type RowFacts = Pick<
  QueueEntryRow,
  "overdue" | "claim" | "slaDueAt" | "escalateAt"
>;

/** One mention beside the name: the triangle and the words, 12 px, never the colour alone (E16.1-S13). */
export function QueueNote({ words }: { words: string }) {
  return (
    <span className={NOTE_CLASSES}>
      <TriangleAlertIcon aria-hidden="true" className={NOTE_ICON_CLASSES} />
      {words}
    </span>
  );
}

/**
 * The first cell of a queue (E16.1-S13): the name bold, what is known of it beside it (a registered name), then its
 * alerts and the age beyond the threshold, each a mention of its own.
 */
export function NameCell({
  name,
  sub = null,
  notes,
}: {
  name: string;
  sub?: string | null;
  notes: readonly string[];
}) {
  return (
    <span className={NAME_CELL_CLASSES}>
      <span className={NAME_CLASSES}>{name}</span>
      {sub === null ? null : (
        <span className="text-xs text-text-secondary">{sub}</span>
      )}
      {notes.map((words) => (
        <QueueNote key={words} words={words} />
      ))}
    </span>
  );
}

/**
 * The origin of an entry of queues 1 and 2 (E16.1-S14): « Modification · présentation, logo », or the first
 * submission, which carries the whole profile.
 */
export function OriginText({
  revision,
  submission,
  fields,
}: {
  revision: string;
  submission: string;
  /** The fields a revision changed, in words; null for a first submission. */
  fields: readonly string[] | null;
}) {
  return fields === null ? (
    submission
  ) : (
    <span>
      {revision}
      {fields.length === 0 ? null : (
        <span className={QUIET_CLASSES}>{modifiedWords(fields)}</span>
      )}
    </span>
  );
}

/** A cell that holds several values (fields, networks, badges, a reason): it wraps, it is never cut (U-P1). */
export function WrapText({ children }: { children: ReactNode }) {
  return <span className={WRAP_CELL_CLASSES}>{children}</span>;
}

/** The commercial responsible, or « aucun » in tertiary (E16.1-S16). */
export function OwnerText({
  owner,
}: {
  owner: { displayName: string | null } | null;
}) {
  return owner === null || owner.displayName === null ? (
    <span className={QUIET_CLASSES}>{t.none}</span>
  ) : (
    owner.displayName
  );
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
export function LockText({ row }: { row: Pick<RowFacts, "claim"> }) {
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
