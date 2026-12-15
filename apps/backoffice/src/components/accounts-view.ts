// What the list of the registered members shows (docs/mvp/05 RG97 to RG100; 15 RG34, RG121; 17b §2.2, §3.11;
// E16.2 and jalons/ruj/modele-po.md E16-Q08, E16-Q11, E16-Q15, §6; modele-secu.md §4). Pure functions, outside the
// components: the filters the address bar may carry, the words of a cell, the line of the count. Never an address,
// even masked (D93): a row is named by its public name, or by the one gesture that opens its record. The name served
// is the one of the answer that carries the row, never completed by another (S-2): an answer searched by address
// carries none, and the list does not look for one.
import type {
  AccountRow,
  SyncStatus,
} from "@influx/contracts/backoffice-accounts";
import { SYNC_DESTINATIONS } from "@influx/contracts/backoffice-accounts";
import { SIGNUP_DOORS, UI_LOCALES } from "@influx/contracts/auth";
import { DECLARED_STATUSES } from "@influx/contracts/signup";
import { messages } from "@/messages/fr";
import {
  PERIOD_KEYS,
  type OwnFilter,
  type QueueFilters,
} from "./queue-view-model";
import { countryOptions, formatDate } from "./view-model";

const t = messages.accounts;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The destination filter, offered once a state of synchronisation is chosen (05 RG97). */
export const DESTINATION_KEY = "syncDestination";
export const SYNC_STATE_KEY = "syncState";

/** The lists of the bar, in the order of the mockup, then the two that RU-26 keeps (« Synchronisation », « Destination »). */
export function accountFilterLists(): readonly OwnFilter[] {
  return [
    {
      key: "role",
      label: t.role,
      options: SIGNUP_DOORS.map((value) => ({
        value,
        label: messages.roles[value],
      })),
    },
    {
      key: "country",
      label: t.country,
      options: countryOptions().map((country) => ({
        value: country.code,
        label: country.name,
      })),
    },
    {
      key: "language",
      label: t.language,
      emptyLabel: t.allFeminine,
      options: UI_LOCALES.map((value) => ({
        value,
        label: messages.languages[value],
      })),
    },
    {
      key: "declaredStatus",
      label: t.declaredStatus,
      options: DECLARED_STATUSES.map((value) => ({
        value,
        label: messages.declaredStatus[value],
      })),
    },
    {
      key: "consent",
      label: t.consent,
      options: [
        { value: "granted", label: t.consentGranted },
        { value: "withdrawn", label: t.consentWithdrawn },
      ],
    },
    {
      key: SYNC_STATE_KEY,
      label: t.sync,
      emptyLabel: t.allFeminine,
      options: [
        { value: "failed", label: t.syncOptions.failed },
        { value: "skipped", label: t.syncOptions.skipped },
      ],
    },
    {
      key: DESTINATION_KEY,
      label: t.destination,
      emptyLabel: t.allFeminine,
      options: SYNC_DESTINATIONS.map((value) => ({
        value,
        label: messages.destinations[value],
      })),
    },
  ];
}

/**
 * The filters of an address (05 RG97): each kept only when its value is one the bar offers; the destination only
 * with a state (the contract refuses it otherwise); the period as two days. Anything else is dropped, never sent.
 */
export function accountFiltersOf(
  read: (name: string) => string | null,
  lists: readonly OwnFilter[],
): QueueFilters {
  const found: Record<string, string> = {};
  for (const list of lists) {
    const raw = read(list.key);
    if (raw !== null && list.options.some((option) => option.value === raw)) {
      found[list.key] = raw;
    }
  }
  if (found[SYNC_STATE_KEY] === undefined) {
    delete found[DESTINATION_KEY];
  }
  for (const key of PERIOD_KEYS) {
    const raw = read(key);
    if (raw !== null && DAY.test(raw)) {
      found[key] = raw;
    }
  }
  return found;
}

/** A change of filters: a destination goes with its state, so it is dropped when no state is left. */
export function withDestinationRule(filters: QueueFilters): QueueFilters {
  if (filters[SYNC_STATE_KEY] !== undefined) {
    return filters;
  }
  return Object.fromEntries(
    Object.entries(filters).filter(([key]) => key !== DESTINATION_KEY),
  );
}

/** The provisional view of the failures (jalons/ruj/modele-archi.md §3): the one address the rail and the line lead to. */
export function isFailuresView(filters: QueueFilters): boolean {
  return filters[SYNC_STATE_KEY] === "failed";
}

/** The first cell: the name served, and what is said of an account that is not an active one. */
export function memberOf(
  row: Pick<AccountRow, "publicName" | "status">,
  searched: boolean,
): { name: string; mention: string | null; label: string } {
  // an answer searched by address names nobody (S-2): the record opens by its one gesture
  const name = searched ? t.openRecord : (row.publicName ?? t.noProfile);
  const mention = row.status === "active" ? null : t.notActive[row.status];
  return {
    name,
    mention,
    label: mention === null ? name : `${name} — ${mention}`,
  };
}

/** « Marque · professionnel », « Créateur · particulier »: the role, then the declared status in the quiet tone. */
export function roleOf(row: Pick<AccountRow, "role" | "declaredStatus">): {
  role: string;
  declared: string;
} {
  return {
    role: messages.roles[row.role],
    declared: messages.declaredStatus[row.declaredStatus].toLowerCase(),
  };
}

/** The consent of the row: « accordé », « retiré », or « — » in the quiet tone when none was recorded. */
export function consentOf(row: Pick<AccountRow, "consent">): {
  text: string;
  quiet: boolean;
} {
  if (row.consent === null) {
    return { text: messages.common.none, quiet: true };
  }
  return {
    text: row.consent.granted ? t.consentGranted : t.consentWithdrawn,
    quiet: false,
  };
}

/** How a synchronisation is drawn (E16.2-S10): a failure in red and bold, a wait with its hourglass, the rest quiet. */
export type SyncTone = "failed" | "wait" | "plain" | "quiet";

/**
 * The state written, never a colour alone (E16-Q11): « synchronisé », « en file », « échec », « non tenté »; a normal case
 * says its cause, short. The word is the state of the row; the icon and the tone only underline it.
 */
export function syncOf(status: SyncStatus): { tone: SyncTone; text: string } {
  switch (status.state) {
    case "synced":
      return { tone: "plain", text: messages.syncState.synced };
    case "pending":
      return { tone: "wait", text: t.syncPending };
    case "failed":
      return { tone: "failed", text: messages.syncState.failed };
    case "not_attempted":
      return { tone: "quiet", text: messages.syncState.not_attempted };
    case "skipped": {
      const causes: Readonly<Record<string, string>> = t.skippedCauses;
      return {
        tone: "quiet",
        text: causes[status.cause] ?? t.skippedCauses.other_normal_case,
      };
    }
  }
}

/** The cause in clear under a state, in the provisional view of the failures (05 RG99; CA57): never a code. */
export function causeWords(status: SyncStatus): string {
  const cause = messages.syncCause[status.cause];
  return status.setting === null
    ? cause
    : messages.syncCauseWithSetting(
        cause,
        messages.syncSetting[status.setting],
      );
}

/** The date of the sign-up: « 24/11/2026 ». */
export function signupDay(row: Pick<AccountRow, "createdAt">): string {
  return formatDate(row.createdAt);
}

/**
 * The line over the table (E16.2-S06): the count when the list is on one page, none otherwise (the API serves a cursor,
 * 15 RG34), « les plus récents d'abord », and for a search what it was, never its term (E16-Q15).
 */
export function countLineOf(state: {
  count: number;
  /** The first page and no next one: the count is the list's. */
  whole: boolean;
  filtered: boolean;
  search: "none" | "exact" | "partial";
}): string {
  if (state.search !== "none") {
    const kind = state.search === "exact" ? t.searchExact : t.searchJournaled;
    return `${state.whole ? t.countFor(state.count, state.search) : t.recentFirst} · ${kind}`;
  }
  return state.whole
    ? `${state.filtered ? t.countFiltered(state.count) : t.count(state.count)} · ${t.sortedByRecent}`
    : t.recentFirst;
}
