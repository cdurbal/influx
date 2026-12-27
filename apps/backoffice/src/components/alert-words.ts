// An alert in words and the screen it leads to (docs/mvp/05 RG104, CA62; 15 §F RG63 to RG68, AL22, AL23, AL65;
// L3G-13): shared by the home and the settings of the search, so that an alert reads the same everywhere. Pure
// functions. The cause says why (never the colour alone, RG66); the count is the one apps/api derived.
import type { Alert } from "@influx/contracts/backoffice-actions";
import { messages } from "@/messages/fr";
import { INTRODUCTION_LIST } from "./introduction-queue-view";
import { RANKING_VIEW, READING_LOG_HREF, VIEW_KEY } from "./reading-log-view";
import { SEARCH_SETTINGS_HREF } from "./search-settings-view";
import { TEAM_SELECTION_LIST } from "./team-selection-view";
import { formatDateTime } from "./view-model";

/** The sentence of an alert, without its code nor its date; a cause without words says its code. */
export function alertSentence(alert: Alert, count = alert.count): string {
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

/** The screen an alert of queues 8 and 9 or of the search leads to; null for the others. */
export function alertLink(
  alert: Pick<Alert, "code">,
): { href: string; label: string } | null {
  switch (alert.code) {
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
