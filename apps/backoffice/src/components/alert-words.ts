// An alert in words and the screen it leads to (docs/mvp/05 RG104, CA62; 15 §F RG63 to RG68, AL22, AL23, AL65;
// L3G-13): shared by the home and the settings of the search, so that an alert reads the same everywhere. Pure
// functions. The cause says why (never the colour alone, RG66); the count is the one apps/api derived.
import type { Alert } from "@influx/contracts/backoffice-actions";
import { messages } from "@/messages/fr";
import { accountHref } from "./campaign-record-view";
import {
  SOCIAL_RECORD_ANCHOR,
  SOCIAL_SIGNALS_ANCHOR,
} from "./contact-detections-view";
import { INTRODUCTION_LIST } from "./introduction-queue-view";
import { RANKING_VIEW, READING_LOG_HREF, VIEW_KEY } from "./reading-log-view";
import { SEARCH_SETTINGS_HREF } from "./search-settings-view";
import { TEAM_SELECTION_LIST } from "./team-selection-view";
import { formatDateTime } from "./view-model";

/** What the sentence of an alert reads: the cause, the destination and the setting (a social cause has neither). */
type SentenceSource = Pick<Alert, "destination" | "setting"> & {
  cause: string;
  count: number;
};

/** The sentence of an alert, without its code nor its date; a cause without words says its code. */
export function alertSentence(
  alert: SentenceSource,
  count = alert.count,
): string {
  const destination =
    alert.destination === null ? "" : messages.destinations[alert.destination];
  const words = messages.alert.cause[alert.cause];
  return words === undefined
    ? alert.cause
    : words(
        destination,
        count,
        alert.setting === null
          ? undefined
          : messages.syncSetting[alert.setting],
      );
}

/** « Alerte AL65 — … (depuis le …) ». */
export function alertText(alert: Alert): string {
  return messages.alert.line(
    alert.code,
    alertSentence(alert),
    alert.since === null ? null : formatDateTime(alert.since),
  );
}

/** The health screen, where the quotas and the errors of the social connectors are read (administrators alone). */
export const HEALTH_HREF = "/sante-technique";

/**
 * The screen an alert of queues 8 and 9, of the search or of the social connectors leads to; null for the others.
 * AL66, AL67 and AL72 lead to the health screen, an administrator's: an agent reads the text alone (SAI-07). AL68 to
 * AL71 lead to the social block of the creator's record, by the account the alert names.
 */
export function alertLink(
  alert: { code: string; accountId?: string | undefined },
  role?: string,
): { href: string; label: string } | null {
  switch (alert.code) {
    case "AL66":
    case "AL67":
    case "AL72":
      return role === "admin"
        ? { href: HEALTH_HREF, label: messages.alert.openHealth }
        : null;
    case "AL68":
    case "AL70":
    case "AL71":
    case "AL69":
      return alert.accountId === undefined
        ? null
        : {
            href: `${accountHref(alert.accountId)}${
              alert.code === "AL69"
                ? SOCIAL_SIGNALS_ANCHOR
                : SOCIAL_RECORD_ANCHOR
            }`,
            label:
              alert.code === "AL69"
                ? messages.alert.openSignal
                : messages.alert.openRecord,
          };
    case "AL23":
      return {
        href: TEAM_SELECTION_LIST,
        label: messages.alert.openTeamSelection,
      };
    case "AL1":
    case "AL2":
    case "AL3":
      return {
        href: INTRODUCTION_LIST,
        label: messages.alert.openIntroductionQueue,
      };
    case "AL22":
    case "AL65":
      return {
        href: SEARCH_SETTINGS_HREF,
        label: messages.alert.openSearchSettings,
      };
    case "AL13":
      return {
        href: `${READING_LOG_HREF}?${VIEW_KEY}=${RANKING_VIEW}`,
        label: messages.alert.openReadRanking,
      };
    case "AL74":
      return { href: READING_LOG_HREF, label: messages.alert.openReadingLog };
    default:
      return null;
  }
}
