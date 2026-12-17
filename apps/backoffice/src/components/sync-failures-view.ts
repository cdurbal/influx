// What the queue of the synchronisation failures shows (E21.1; jalons/ruk/modele-archi.md §1; docs/mvp/05 RG99 to
// RG103 and RG160 point 4). Pure functions, outside the components: what the address bar may carry, the words of a
// line, the selection of a replay. The failures and the normal cases are two views, never one figure (RG100). No rule
// is decided here: apps/api and the database decide, this module only words and gathers.
import {
  SYNC_DESTINATIONS,
  type AccountRow,
  type SyncStatus,
} from "@influx/contracts/backoffice-accounts";
import { syncFailureCauseSchema } from "@influx/contracts/backoffice-actions";
import { messages } from "@/messages/fr";
import type { QueueFilters } from "./queue-view-model";
import {
  formatDate,
  formatShortDateTime,
  formatTime,
  REPLAY_CAP,
  type ReplayPair,
} from "./view-model";

const t = messages.syncFailures;

export const VIEW_KEY = "vue";
export const NORMAL_CASES = "cas-normaux";

/** The two views of the queue: « À traiter » and « Cas normaux ». */
export type FailuresView = "failures" | "normal";

export function viewOf(read: (name: string) => string | null): FailuresView {
  return read(VIEW_KEY) === NORMAL_CASES ? "normal" : "failures";
}

export function destinationOptions(): { value: string; label: string }[] {
  return SYNC_DESTINATIONS.map((value) => ({
    value,
    label: messages.destinations[value],
  }));
}

export function causeOptions(): { value: string; label: string }[] {
  return syncFailureCauseSchema.options.map((value) => ({
    value,
    label: messages.syncCause[value],
  }));
}

/** The filters of « À traiter »: codes of the contract only, any other value is dropped and never sent. */
export function failureFiltersOf(
  read: (name: string) => string | null,
): QueueFilters {
  const found: Record<string, string> = {};
  const lists = [
    ["destination", destinationOptions()],
    ["cause", causeOptions()],
  ] as const;
  for (const [key, options] of lists) {
    const raw = read(key);
    if (raw !== null && options.some((option) => option.value === raw)) {
      found[key] = raw;
    }
  }
  return found;
}

/** The cause in clear, with the missing setting of an incident (05 RG99, RG160 point 4): never a code. */
export function causeWords(
  status: Pick<SyncStatus, "cause" | "setting">,
): string {
  const cause = messages.syncCause[status.cause];
  return status.setting === null
    ? cause
    : messages.syncCauseWithSetting(
        cause,
        messages.syncSetting[status.setting],
      );
}

/** The name of a line: the one served (the trading name of a brand, the alias of a creator), or that there is none. */
export function lineNameOf(publicName: string | null): string {
  return publicName ?? messages.accounts.noProfile;
}

/**
 * The last attempt: its hour when it is the day of the read (« 08 h 12 »), its day too otherwise, so that an hour of
 * another day is never read as today's; « — » when none is kept.
 */
export function attemptWords(
  lastAttemptAt: string | null,
  asOf: string,
): string {
  if (lastAttemptAt === null) {
    return messages.common.none;
  }
  return formatDate(lastAttemptAt) === formatDate(asOf)
    ? formatTime(lastAttemptAt)
    : formatShortDateTime(lastAttemptAt);
}

export function pairKeyOf(pair: ReplayPair): string {
  return `${pair.accountId}:${pair.destination}`;
}

/**
 * The names of the boxes of a page, by pair: « Sélectionner Vélo Urbain », and the destination too when the page holds
 * two lines of one account, so that two boxes never share a name.
 */
export function selectLabelsOf(
  lines: readonly (ReplayPair & { publicName: string | null })[],
): ReadonlyMap<string, string> {
  return new Map(
    lines.map((line) => {
      const name = lineNameOf(line.publicName);
      const twice =
        lines.filter((other) => other.accountId === line.accountId).length > 1;
      return [
        pairKeyOf(line),
        twice
          ? t.selectPair(name, messages.destinations[line.destination])
          : t.selectRow(name),
      ];
    }),
  );
}

/** The selection of a replay, by pair: kept from page to page, never past the cap of a batch (05 RG101). */
export type Selection = ReadonlyMap<string, ReplayPair>;

export function toggledSelection(
  selection: Selection,
  pair: ReplayPair,
  checked: boolean,
): Selection {
  const next = new Map(selection);
  if (!checked) {
    next.delete(pairKeyOf(pair));
  } else if (next.size < REPLAY_CAP) {
    next.set(pairKeyOf(pair), {
      accountId: pair.accountId,
      destination: pair.destination,
    });
  }
  return next;
}

export type NormalLine = ReplayPair & {
  publicName: string | null;
  reason: string;
};

/**
 * One line by destination that is not sent and is meant not to be (05 RG100, RG103), from the rows of the accounts
 * filtered on the skipped state: an incident of configuration is not a normal case, and has no line here.
 */
export function normalLinesOf(rows: readonly AccountRow[]): NormalLine[] {
  return rows.flatMap((row) =>
    SYNC_DESTINATIONS.filter(
      (destination) =>
        row.sync[destination].state === "skipped" &&
        row.sync[destination].nature === "normal_case",
    ).map((destination) => ({
      accountId: row.id,
      destination,
      publicName: row.publicName,
      reason: causeWords(row.sync[destination]),
    })),
  );
}
