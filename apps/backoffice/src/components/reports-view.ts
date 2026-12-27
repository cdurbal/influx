// Queue 10, « signalements », in words (docs/mvp/12 RG79 to RG85, RG140; 15 file 10, RG26 to RG28, C1 to C3, C5; 17b
// §2, §2.7, §2.8; 03 C(27); jalons/l4h/modele.md §5, §8; l4h fiche invariants 8, 9, 13; L4H-09). Pure functions,
// outside the components. No rule is decided here: apps/api says which reports the session may instruct (a report on
// an agent's message is not served to an agent, nor to the administrator who wrote it, C(27)), what is overdue and who
// holds what, and the database refuses what is not allowed. This module words the list, applies the filters of the
// screen to the rows the door served, adapts an opening to the frame the claimed queues share, checks the decision
// before it is sent and says what the chain answered. A row carries the SIDE of the reporter and never an account, an
// e-mail nor a phone (D46); it carries no author of a message of an agent (C(27)); the decision is never told to the
// reporter beyond « traité » (RG84). No amount, no rate anywhere (D48, D78). The words are French alone (D36).
import {
  REPORT_OUTCOME_CODES,
  type DecideReportPayload,
  type OpenReportResponse,
  type ReportOutcomeCode,
  type ReportRow,
  type ReportsCounters,
} from "@influx/contracts/backoffice-safety";
import { REPORT_REASON_CODES } from "@influx/contracts/conversations";
import { messages } from "@/messages/fr";
import type { ClaimedView } from "./claimed-entry-view";
import { threadHref } from "./agent-conversations-view";
import { anchoredHref } from "./message-anchor-view";
import type { QueueFigures } from "./queue-view-model";
import { plainText } from "./team-selection-view";
import type { Checked } from "./verification-decision-view";
import { formatDate, formatDateTime } from "./view-model";

const t = messages.reportsQueue;
const r = messages.reportsReview;

/** The address of the screen of the queue, and of one of its entries (`${LIST}/${id}`). */
export const REPORTS_LIST = "/files/signalements";

/** The reasons an INFLUXX block may carry from a decision (0440: `policy_breach`, `fraud_suspicion`, `other`). */
export const INFLUX_BLOCK_REASONS = [
  "policy_breach",
  "fraud_suspicion",
  "other",
] as const;
export type InfluxBlockReason = (typeof INFLUX_BLOCK_REASONS)[number];

/** The longest comment of the block, bounded by the base. */
export const BLOCK_COMMENT_MAX = 1000;

// --- The list ------------------------------------------------------------------------------------------------

/** A row as the template reads it: the report has no stage of escalation of its own, and its claim has no hour. */
export type ReportListRow = Omit<ReportRow, "claim"> & {
  claim: ReportRow["claim"] & { claimedAt: null };
  escalateAt: null;
};

export function listRowOf(row: ReportRow): ReportListRow {
  return {
    ...row,
    claim: { ...row.claim, claimedAt: null },
    escalateAt: null,
  };
}

/** The filters the screen offers on the rows the door served (the contract has none but `decided`). */
export type ReportsListBody = {
  overdue?: string;
  holder?: string;
  reason?: string;
  side?: string;
  from?: string;
  to?: string;
};

/**
 * Applies the filters of the address to the rows the door served, in the order it served them (the oldest deadline
 * first): the overdue ones, the free or my own, the reason, the side of the reporter, the day of the report.
 */
export function filterReports(
  rows: readonly ReportRow[],
  body: ReportsListBody,
): ReportRow[] {
  return rows.filter((row) => {
    if (body.overdue === "true" && !row.overdue) {
      return false;
    }
    if (body.holder === "free" && row.claim.holder !== null) {
      return false;
    }
    if (body.holder === "me" && !row.claim.heldByCaller) {
      return false;
    }
    if (body.reason !== undefined && row.reasonCode !== body.reason) {
      return false;
    }
    if (body.side !== undefined && row.reporterSide !== body.side) {
      return false;
    }
    const at = Date.parse(row.createdAt);
    if (body.from !== undefined && at < Date.parse(body.from)) {
      return false;
    }
    if (body.to !== undefined && at >= Date.parse(body.to)) {
      return false;
    }
    return true;
  });
}

/** The counters the template reads: the door's own, never recomputed here; no last decision is served. */
export function figuresOf(
  counters: ReportsCounters | null,
): QueueFigures | null {
  return counters === null
    ? null
    : {
        pending: counters.pending,
        oldestCreatedAt: counters.oldestCreatedAt,
        overdue: counters.overdue,
        unclaimed: counters.unclaimed,
        lastDecidedAt: null,
        policy: counters.policy,
      };
}

export function reasonWords(code: string): string {
  return (t.reasons as Readonly<Record<string, string>>)[code] ?? code;
}

export const REASON_OPTIONS = REPORT_REASON_CODES.map((code) => ({
  value: code,
  label: reasonWords(code),
}));

/** The side the reporter takes in the thread, in a word; never an account (D46). */
export function sideWords(side: ReportRow["reporterSide"]): string {
  return side === null ? t.sideUnknown : t.sides[side];
}

export const SIDE_OPTIONS = (["advertiser", "creator"] as const).map(
  (side) => ({ value: side, label: t.sides[side] }),
);

/** The reference of the thread: the `MER-…` of its introduction, or a direct exchange. */
export function referenceWords(
  row: Pick<ReportRow, "introductionReference">,
): string {
  return row.introductionReference === null
    ? t.directExchange
    : plainText(row.introductionReference);
}

/** What is reported: the thread, or one message of it; never who wrote the message (C(27)). */
export function targetWords(row: Pick<ReportRow, "messageId">): string {
  return row.messageId === null ? t.targetThread : t.targetMessage;
}

/**
 * The thread of the report: the opening of an agent in three spaces, whose read is journaled (12 RG58). A report on a
 * message ends on that message (`#reported-message-<id>`: the thread scrolls to it and says « Message signalé »,
 * L4HU-J2); a report on the whole thread has no anchor.
 */
export function threadAddressOf(
  row: Pick<ReportRow, "conversationId" | "messageId">,
): string {
  return anchoredHref(
    threadHref(row.conversationId, "common"),
    row.messageId,
    "report",
  );
}

/** The first column of a row: the reference of the thread, then what is reported. */
export function entryLabelOf(row: ReportRow): string {
  return t.openEntryOf(referenceWords(row), reasonWords(row.reasonCode));
}

// --- The opening, as the frame of the claimed queues reads it -----------------------------------------------

/** What the decision screen reads of an opening: the frame's view, plus the report itself. */
export type ReportView = ClaimedView & { report: ReportRow };

/**
 * The opening of queue 10 in the shape the claimed queues share. The queue has no version of a dossier to bind a
 * decision to: the database checks the live claim at the decision (55P03). `reviewToken` is therefore only the mark
 * of the holder (present when the claim is the caller's), never sent.
 */
export function reportViewOf(data: OpenReportResponse): ReportView {
  const { report } = data;
  return {
    asOf: data.asOf,
    outcome: data.outcome,
    reviewToken:
      data.outcome === "claimed" || data.outcome === "held" ? report.id : null,
    entry: {
      id: report.id,
      state: report.status === "decided" ? "decided" : "open",
      slaDueAt: report.slaDueAt,
      escalateAt: null,
      overdue: report.overdue,
      claim: {
        holder: data.holder,
        claimedAt: data.claimedAt,
        claimExpiresAt: data.claimExpiresAt,
        heldByCaller: data.outcome === "claimed" || data.outcome === "held",
      },
      lastForcedRelease: null,
    },
    report,
  };
}

/** The name of the entry at the head of the screen: the reference of the thread. */
export function entryTitle(view: ReportView): string {
  return referenceWords(view.report);
}

export function entrySubtitle(view: ReportView): string {
  const { report } = view;
  return r.subtitle(
    reasonWords(report.reasonCode),
    sideWords(report.reporterSide),
    formatDate(report.createdAt),
  );
}

/** The comment of the reporter, plain text, line breaks kept; null when it wrote none. */
export function commentOf(report: Pick<ReportRow, "comment">): string | null {
  if (report.comment === null) {
    return null;
  }
  const text = plainText(report.comment).trim();
  return text === "" ? null : text;
}

// --- The decision --------------------------------------------------------------------------------------------

export function outcomeWords(code: string): string {
  return (
    (r.decision.outcomes as Readonly<Record<string, string>>)[code] ?? code
  );
}

export const OUTCOME_CODES: readonly ReportOutcomeCode[] = REPORT_OUTCOME_CODES;

export function blockReasonWords(code: string): string {
  return (
    (r.decision.blockReasons as Readonly<Record<string, string>>)[code] ?? code
  );
}

/**
 * The decision as the agent typed it, checked before the call: an outcome of the closed list; for `blocage_impose`
 * alone, a reason of INFLUXX's side and a comment (required for « Autre »). Anything typed for another outcome is
 * not sent (RG84; the base judges the rest).
 */
export function decisionCheck(
  outcome: ReportOutcomeCode | null,
  blockReason: InfluxBlockReason | null,
  comment: string,
): Checked<DecideReportPayload> {
  const d = r.decision;
  if (outcome === null) {
    return { ok: false, problem: { field: "reason", text: d.outcomeRequired } };
  }
  if (outcome !== "blocage_impose") {
    return { ok: true, body: { outcomeCode: outcome } };
  }
  if (blockReason === null) {
    return {
      ok: false,
      problem: { field: "blockReason", text: d.blockReasonRequired },
    };
  }
  const trimmed = plainText(comment).trim();
  if (blockReason === "other" && trimmed === "") {
    return { ok: false, problem: { field: "note", text: d.commentRequired } };
  }
  if (trimmed.length > BLOCK_COMMENT_MAX) {
    return {
      ok: false,
      problem: { field: "note", text: d.commentTooLong(BLOCK_COMMENT_MAX) },
    };
  }
  return {
    ok: true,
    body: {
      outcomeCode: outcome,
      blockReasonCode: blockReason,
      ...(trimmed === "" ? {} : { blockComment: trimmed }),
    },
  };
}

/** The confirmation that stays above the next report (17b §2.6): what was decided, and on which thread. */
export function decidedLines(
  view: ReportView,
  outcome: ReportOutcomeCode,
): string[] {
  return [
    r.decision.decidedNotice(
      referenceWords(view.report),
      outcomeWords(outcome).toLowerCase(),
    ),
  ];
}

/** A report already decided, in a sentence: when and which decision; never a word of the reporter's account. */
export function decidedWordsOf(
  report: Pick<ReportRow, "decidedAt" | "outcomeCode">,
): string | null {
  if (report.decidedAt === null || report.outcomeCode === null) {
    return null;
  }
  return r.decided.line(
    formatDateTime(report.decidedAt),
    outcomeWords(report.outcomeCode),
  );
}
