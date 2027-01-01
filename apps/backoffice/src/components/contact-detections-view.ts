// The detections of a contact and the event alerts, in words (docs/mvp/12 RG45 to RG50; 17b §3.4.b « Coordonnées
// détectées »; 03 C(26); 15 RG64, RG69, RG70; jalons/l4h/modele.md §3, §4, §8; l4h fiche invariants 3, 5, 6, 11, 13;
// L4H-10). Pure functions, outside the components. No rule is decided here: apps/api says which messages the session
// may read the detections of (an agent those of the threads he follows, an administrator all of them and alone those
// of an agent's message, RG49) and which alerts it receives; the database refuses the rest. This module words a
// detection by its type and its position, never by a copy of what it covers (C(26)): the text of a message is read in
// the thread, where nothing is masked (D30). It orders the list (the ones sent despite the warning first, RG47), plans
// which messages of a thread are asked for, checks the closure of an alert before it is sent and says what the
// door answered. A detection is never told to the author nor to the reader of the message (RG50). The words are French
// alone (D36). No amount, no rate (D48, D78).
import type { AgentThreadMessage } from "@influx/contracts/backoffice-conversations";
import type { MessageChannel } from "@influx/contracts/conversations";
import {
  ALERT_CLOSURE_REASON_CODES,
  DETECTION_REVIEW_OUTCOMES,
  type AlertClosureReasonCode,
  type CloseEventAlertPayload,
  type DetectionReviewOutcome,
  type DetectionRow,
  type EventAlertRow,
} from "@influx/contracts/backoffice-safety";
import { messages } from "@/messages/fr";
import { threadHref } from "./agent-conversations-view";
import { accountHref } from "./campaign-record-view";
import { anchoredHref } from "./message-anchor-view";
import { plainText } from "./team-selection-view";

const t = messages.contactDetections;
const a = messages.eventAlertsScreen;

/** The screens that decide what an alert is about (AL9 and AL11 close there, not by the generic closure). */
export const DETECTIONS_LIST = "/files/detections";
export const EVENT_ALERTS_LIST = "/alertes";
export const REPORTS_LIST_HREF = "/files/signalements";

/** The longest comment of an alert closure on screen (the contract takes 4 000, the base bounds it). */
export const ALERT_COMMENT_MAX = 1000;

/** The most messages the list of the detections to classify reads in one go (one read, journaled, each). */
export const DETECTION_MESSAGES_MAX = 50;

// --- A detection in words ------------------------------------------------------------------------------------

export function typeWords(type: string): string {
  return t.types[type] ?? type;
}

/**
 * The position of a match in the message, in characters, the first being the first of the message. The range of the
 * contract is `[matchStart, matchEnd)` counted from zero; it is written from one, as a person counts.
 */
export function positionWords(
  row: Pick<DetectionRow, "matchStart" | "matchEnd">,
): string {
  return t.position(
    row.matchStart + 1,
    Math.max(row.matchEnd, row.matchStart + 1),
  );
}

/** « numéro de téléphone, caractères 12 à 31 »: the type and the position, never the text they cover. */
export function detectionLine(
  row: Pick<DetectionRow, "type" | "matchStart" | "matchEnd">,
): string {
  return t.line(typeWords(row.type), positionWords(row));
}

/** What the author was told before sending: the warning, and whether he sent despite it (RG47). */
export function warningWords(
  row: Pick<DetectionRow, "warnedBeforeSend" | "sentDespiteWarning">,
): string {
  if (row.sentDespiteWarning) {
    return t.sentDespite;
  }
  return row.warnedBeforeSend ? t.warned : t.notWarned;
}

export function outcomeWords(outcome: string): string {
  return t.outcomes[outcome] ?? outcome;
}

export const REVIEW_OPTIONS: readonly {
  value: DetectionReviewOutcome;
  label: string;
}[] = DETECTION_REVIEW_OUTCOMES.map((value) => ({
  value,
  label: outcomeWords(value),
}));

/** « Classé « Légitime » le 12/03/2026 à 10 h 12 », or null while the detection is not classified. */
export function reviewedWords(
  review: DetectionRow["review"],
  formatDateTime: (iso: string) => string,
): string | null {
  return review === null
    ? null
    : t.reviewed(
        outcomeWords(review.outcome),
        formatDateTime(review.reviewedAt),
      );
}

/** The detections of a message, the ones sent despite the warning first, then the oldest first (RG47). */
export function sortedDetections(
  rows: readonly DetectionRow[],
): DetectionRow[] {
  return [...rows].sort((left, right) => {
    if (left.sentDespiteWarning !== right.sentDespiteWarning) {
      return left.sentDespiteWarning ? -1 : 1;
    }
    const byDate = Date.parse(left.detectedAt) - Date.parse(right.detectedAt);
    return byDate !== 0 ? byDate : left.matchStart - right.matchStart;
  });
}

/** The detections of a message that wait for a classification (the one that closes its AL9 is the last of them). */
export function toClassify(rows: readonly DetectionRow[]): DetectionRow[] {
  return sortedDetections(rows.filter((row) => row.review === null));
}

/** The detection after its classification, as the door confirmed it. */
export function reviewedRow(
  row: DetectionRow,
  outcome: DetectionReviewOutcome,
  reviewedAt: string,
): DetectionRow {
  return { ...row, review: { outcome, reviewedAt, reviewedBy: null } };
}

// --- Which messages of a thread are asked for ----------------------------------------------------------------

/**
 * The messages of a thread the screen asks the detections of: what a member wrote (the brand or the creator) for
 * every reader; what an agent wrote only for an administrator, who alone reads it (RG49). A system message has none.
 * The door answers an address that does not exist for the rest: nothing is asked that it would refuse.
 */
export function detectableIds(
  held: readonly Pick<AgentThreadMessage, "messageId" | "kind" | "author">[],
  role: "agent" | "admin",
): string[] {
  return held
    .filter((message) => {
      if (message.kind !== "member") {
        return false;
      }
      if (message.author === "advertiser" || message.author === "creator") {
        return true;
      }
      return role === "admin" && message.author !== null;
    })
    .map((message) => message.messageId);
}

/** The messages the list of the detections reads: those of the open AL9 alerts, the newest first, bounded. */
export function detectionMessagesOf(
  alerts: readonly EventAlertRow[],
  max = DETECTION_MESSAGES_MAX,
): { ids: string[]; capped: boolean } {
  const ids = alerts
    .filter(
      (alert) => alert.alertCode === "AL9" && alert.subjectType === "message",
    )
    .map((alert) => alert.subjectId);
  const unique = [...new Set(ids)];
  return { ids: unique.slice(0, max), capped: unique.length > max };
}

/** Where a message is, by identifiers alone (RG70): the thread, its reference (MER-…) and the space of the message. */
export type MessagePlace = {
  conversationId: string;
  introductionReference: string | null;
  channel: MessageChannel;
};

/** The thread of a detection as the list shows it: the reference as the link text, the address anchored on the message. */
export type DetectionThread = { reference: string | null; href: string };

/** One line of the list of the detections to classify: the detection, the message it belongs to and the thread it is in. */
export type DetectionListRow = DetectionRow & {
  messageId: string;
  thread: DetectionThread | null;
};

/** The place of the message of each open AL9 (a message the alerts do not place has none: its line has no link). */
export function messagePlacesOf(
  alerts: readonly EventAlertRow[],
): Record<string, MessagePlace> {
  const places: Record<string, MessagePlace> = {};
  for (const alert of alerts) {
    if (
      alert.alertCode === "AL9" &&
      alert.subjectType === "message" &&
      alert.conversationId !== null
    ) {
      places[alert.subjectId] = {
        conversationId: alert.conversationId,
        introductionReference: alert.introductionReference,
        channel: alert.messageChannel ?? "common",
      };
    }
  }
  return places;
}

/** The thread of a message and its address, ending on the message in the space it was written in (L4HU-B1). */
export function detectionThreadOf(
  messageId: string,
  places: Readonly<Record<string, MessagePlace>>,
): DetectionThread | null {
  const place = places[messageId];
  if (place === undefined) {
    return null;
  }
  return {
    reference:
      place.introductionReference === null
        ? null
        : plainText(place.introductionReference),
    href: anchoredHref(
      threadHref(place.conversationId, place.channel),
      messageId,
      "detection",
    ),
  };
}

/** The detections still to classify of every message read, the ones sent despite the warning first. */
export function listRowsOf(
  reads: readonly { messageId: string; detections: readonly DetectionRow[] }[],
  places: Readonly<Record<string, MessagePlace>> = {},
): DetectionListRow[] {
  const rows = reads.flatMap((read) =>
    toClassify(read.detections).map((row) => ({
      ...row,
      messageId: read.messageId,
      thread: detectionThreadOf(read.messageId, places),
    })),
  );
  return rows.sort((left, right) => {
    if (left.sentDespiteWarning !== right.sentDespiteWarning) {
      return left.sentDespiteWarning ? -1 : 1;
    }
    return Date.parse(left.detectedAt) - Date.parse(right.detectedAt);
  });
}

export function despiteCountOf(rows: readonly DetectionRow[]): number {
  return rows.filter((row) => row.sentDespiteWarning).length;
}

/** The sentence that says an AL9 closed with the last classification of its message; null when it did not. */
export function alertClosedWords(reason: string | null): string | null {
  return reason === null ? null : (t.closedAlert[reason] ?? null);
}

/** What a refused read or classification says: the code of the answer picks the sentence. */
export function failureWords(
  result: { code?: string; issues?: readonly string[] },
  fallback: string,
): string {
  switch (result.code) {
    case "rate_limited":
      return t.rateLimited;
    case "not_found":
      return t.refused;
    case "conflict":
      return result.issues?.includes("already_reviewed") === true
        ? t.alreadyReviewed
        : fallback;
    default:
      return fallback;
  }
}

// --- The event alerts ----------------------------------------------------------------------------------------

export function alertTitle(code: string): string {
  return a.codes[code] ?? a.unknownCode;
}

export function subjectWords(subjectType: string): string {
  return a.subjects[subjectType] ?? subjectType;
}

/** The screen an alert is decided on, for the two that close by the decision of their subject; null for the others. */
export function alertDecisionLink(
  row: Pick<EventAlertRow, "alertCode" | "closedByDecisionOnly"> &
    Partial<Pick<EventAlertRow, "creatorAccountId">>,
): { href: string; label: string } | null {
  if (!row.closedByDecisionOnly) {
    return null;
  }
  switch (row.alertCode) {
    case "AL9":
      return { href: DETECTIONS_LIST, label: a.openDetections };
    case "AL11":
      return { href: REPORTS_LIST_HREF, label: a.openReports };
    case "AL69":
      return socialRecordLink(
        row.creatorAccountId ?? null,
        messages.alert.openSignal,
        SOCIAL_SIGNALS_ANCHOR,
      );
    default:
      return null;
  }
}

/** The social block of a creator's record (`#social`), the screen that answers AL68 to AL71 (SAI-07); null without its account. */
export const SOCIAL_RECORD_ANCHOR = "#social";

/** The signals of T6 in that block (`#social-signaux`), the screen that answers AL69 (SAIU-1). */
export const SOCIAL_SIGNALS_ANCHOR = "#social-signaux";

function socialRecordLink(
  accountId: string | null,
  label: string,
  anchor: string = SOCIAL_RECORD_ANCHOR,
): { href: string; label: string } | null {
  return accountId === null
    ? null
    : { href: `${accountHref(accountId)}${anchor}`, label };
}

/** AL68 to AL71: where to look at the creator's connections, by the identifier of the account alone (RG70). */
export function alertRecordLink(
  row: Pick<EventAlertRow, "alertCode"> &
    Partial<Pick<EventAlertRow, "creatorAccountId">>,
): { href: string; label: string } | null {
  switch (row.alertCode) {
    case "AL68":
    case "AL70":
    case "AL71":
      return socialRecordLink(
        row.creatorAccountId ?? null,
        messages.alert.openRecord,
      );
    default:
      return null;
  }
}

export function alertByDecisionWords(code: string): string {
  return a.byDecision[code] ?? a.closedByDecision;
}

export function closureReasonWords(code: string): string {
  return a.panel.reasons[code] ?? code;
}

export const CLOSURE_OPTIONS = ALERT_CLOSURE_REASON_CODES.map((code) => ({
  code,
  label: closureReasonWords(code),
}));

/**
 * What an alert is about, in words and, when it has one, the thread it opens (L4HU-J1): identifiers served by the door,
 * never a content (RG70) and never a truncated identifier. AL9 opens the message in its space, AL75 the common thread
 * of the pair; AL11 and AL36 name their subject and open nothing here (the decision screen, or no thread).
 */
export function alertSubjectOf(
  row: Pick<
    EventAlertRow,
    | "alertCode"
    | "subjectType"
    | "subjectId"
    | "conversationId"
    | "introductionReference"
    | "messageChannel"
  >,
): { text: string; href: string | null } {
  const reference =
    row.introductionReference === null
      ? null
      : plainText(row.introductionReference);
  const named = (words: string) =>
    reference === null ? words : `${words} · ${reference}`;
  switch (row.subjectType) {
    case "chain_check":
      return { text: a.chainSubject, href: null };
    case "party_block":
      return {
        text: named(a.blockSubject),
        href:
          row.conversationId === null
            ? null
            : threadHref(row.conversationId, row.messageChannel ?? "common"),
      };
    case "message":
      return {
        text: named(a.messageSubject),
        href:
          row.conversationId === null
            ? null
            : anchoredHref(
                threadHref(row.conversationId, row.messageChannel ?? "common"),
                row.subjectId,
                "detection",
              ),
      };
    case "report":
      return { text: named(a.reportSubject), href: null };
    default:
      return { text: subjectWords(row.subjectType), href: null };
  }
}

export type ClosureProblem = { field: "reason" | "comment"; text: string };
export type ClosureChecked =
  | { ok: true; body: CloseEventAlertPayload }
  | { ok: false; problem: ClosureProblem };

/**
 * The closure as the agent typed it, checked before the call: a reason of the closed list; the comment required for
 * « Autre » and bounded. A comment typed for another reason is kept (it is internal), the base judges the rest.
 */
export function closureCheck(
  reason: AlertClosureReasonCode | null,
  comment: string,
): ClosureChecked {
  const p = a.panel;
  if (reason === null) {
    return { ok: false, problem: { field: "reason", text: p.reasonRequired } };
  }
  const trimmed = plainText(comment).trim();
  if (reason === "other" && trimmed === "") {
    return {
      ok: false,
      problem: { field: "comment", text: p.commentRequired },
    };
  }
  if (trimmed.length > ALERT_COMMENT_MAX) {
    return {
      ok: false,
      problem: { field: "comment", text: p.commentTooLong(ALERT_COMMENT_MAX) },
    };
  }
  return {
    ok: true,
    body: {
      reasonCode: reason,
      ...(trimmed === "" ? {} : { comment: trimmed }),
    },
  };
}

/** What a refused closure says. */
export function closureFailureWords(result: {
  code?: string;
  issues?: readonly string[];
}): string {
  if (result.code === "rate_limited") {
    return t.rateLimited;
  }
  if (result.code === "conflict") {
    return result.issues?.includes("alert_closed_by_decision") === true
      ? a.closedByDecision
      : a.alreadyClosed;
  }
  if (result.code === "not_found") {
    return t.refused;
  }
  return a.closeFailed;
}
