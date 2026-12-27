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

/** One line of the list of the detections to classify: the detection and the message it belongs to. */
export type DetectionListRow = DetectionRow & { messageId: string };

/** The detections still to classify of every message read, the ones sent despite the warning first. */
export function listRowsOf(
  reads: readonly { messageId: string; detections: readonly DetectionRow[] }[],
): DetectionListRow[] {
  const rows = reads.flatMap((read) =>
    toClassify(read.detections).map((row) => ({
      ...row,
      messageId: read.messageId,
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
  row: Pick<EventAlertRow, "alertCode" | "closedByDecisionOnly">,
): { href: string; label: string } | null {
  if (!row.closedByDecisionOnly) {
    return null;
  }
  switch (row.alertCode) {
    case "AL9":
      return { href: DETECTIONS_LIST, label: a.openDetections };
    case "AL11":
      return { href: REPORTS_LIST_HREF, label: a.openReports };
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

/** The identifier of an alert is shown as its short form, enough to tell two apart on a screen reader's list. */
export function subjectShort(subjectId: string): string {
  const clean = plainText(subjectId);
  return clean.length > 8 ? clean.slice(0, 8) : clean;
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
