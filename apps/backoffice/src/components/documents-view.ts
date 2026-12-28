// Queue 11, « documents à contrôler », in words (docs/mvp/12 RG65 to RG75; 15 file 11, RG26 to RG28, RG36, C1 to C5;
// 17b §2, §2.8; jalons/l4i/modele.md §5, §8; L4I-06). Pure functions, outside the components. No rule is decided
// here: apps/api says which documents the session may review, what is overdue, who holds what and whether the
// thread is closed, and the database refuses what is not allowed (a second review, another's claim). This module
// words the list, applies the filters of the screen to the rows the door served, adapts an opening to the frame the
// claimed queues share, checks the decision before it is sent and says what the chain answered. A row carries the
// ROLE of the depositor and never an account, an e-mail nor a phone (D46); the original name of the file is the
// agent's alone and is shown on the screen of the document only (RG69); no amount, no rate (D48, D78). The words are
// French alone (D36).
import {
  DOCUMENT_DECISIONS,
  type DecideDocumentPayload,
  type DocumentDecision,
  type DocumentQueueRow,
  type DocumentsCounters,
  type OpenDocumentReviewResponse,
} from "@influx/contracts/backoffice-documents";
import { messages } from "@/messages/fr";
import { threadHref } from "./agent-conversations-view";
import { documentTitleOf, labelWords } from "./agent-document-view";
import type { ClaimedView } from "./claimed-entry-view";
import type { QueueFigures } from "./queue-view-model";
import { plainText } from "./team-selection-view";
import type { Checked } from "./verification-decision-view";
import { formatDate, formatDateTime } from "./view-model";

const t = messages.documentsQueue;
const r = messages.documentsReview;
const w = messages.agentDocuments;

/** The address of the screen of the queue, and of one of its entries (`${LIST}/${id}`). */
export const DOCUMENTS_LIST = "/files/documents";

// --- The list ------------------------------------------------------------------------------------------------

/** A row as the template reads it: its id is the document's, its deadline the review's, and it has no escalation. */
export type DocumentListRow = DocumentQueueRow & {
  id: string;
  slaDueAt: string;
  escalateAt: null;
};

export function listRowOf(row: DocumentQueueRow): DocumentListRow {
  return {
    ...row,
    id: row.documentId,
    slaDueAt: row.reviewDueAt,
    escalateAt: null,
  };
}

/** The filters the screen offers on the rows the door served (the contract has none). */
export type DocumentsListBody = {
  overdue?: string;
  holder?: string;
  depositor?: string;
  from?: string;
  to?: string;
};

/**
 * Applies the filters of the address to the rows the door served, in the order it served them (the oldest deadline
 * first): the overdue ones, the free or my own, the side of the depositor, the day of the deposit.
 */
export function filterDocuments(
  rows: readonly DocumentQueueRow[],
  body: DocumentsListBody,
): DocumentQueueRow[] {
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
    if (body.depositor !== undefined && row.uploaderRole !== body.depositor) {
      return false;
    }
    const at = Date.parse(row.depositedAt);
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
  counters: DocumentsCounters | null,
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

/** The side of the depositor, as the column writes it: a role, never an account (D46). */
export function depositorWords(role: DocumentQueueRow["uploaderRole"]): string {
  const words = w.roles[role] ?? role;
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export const DEPOSITOR_OPTIONS = (["advertiser", "creator"] as const).map(
  (role) => ({ value: role, label: depositorWords(role) }),
);

/** The reference of the thread: the `MER-…` of its introduction, or a direct exchange. */
export function referenceWords(
  row: Pick<DocumentQueueRow, "introductionReference">,
): string {
  return row.introductionReference === null
    ? t.directExchange
    : plainText(row.introductionReference);
}

/** What the document is, in a title: its label, and the precision of « Autre » once the depositor wrote one. */
export function documentWords(
  row: Pick<DocumentQueueRow, "label" | "comment">,
): string {
  return documentTitleOf(row);
}

/** « Fil clos » or « Fil ouvert »: said in words, never by a colour (WCAG). */
export function threadStateWords(
  row: Pick<DocumentQueueRow, "threadClosed">,
): string {
  return row.threadClosed ? t.threadClosed : t.threadOpen;
}

/** The first column of a row names the document and the thread it belongs to. */
export function entryLabelOf(row: DocumentQueueRow): string {
  return t.openEntryOf(referenceWords(row), labelWords(row.label));
}

/** The thread of the document, in its common channel: an agent who does not take part reads it with a reason (L4G). */
export function threadAddressOf(
  row: Pick<DocumentQueueRow, "conversationId">,
): string {
  return threadHref(row.conversationId, "common");
}

// --- Sizes ---------------------------------------------------------------------------------------------------

/** The weight of the stored image, in kibibytes or mebibytes, as the French write them. */
export function sizeWords(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} Kio`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} Mio`;
}

export function dimensionsWords(
  row: Pick<DocumentQueueRow, "width" | "height">,
): string {
  return `${row.width} × ${row.height} px`;
}

// --- The opening, as the frame of the claimed queues reads it -----------------------------------------------

/**
 * What the decision screen reads of an opening: the frame's view, plus the document itself. `document` is null when
 * the opening says `closed` (the document is decided: no row is served then, 15 C2).
 */
export type DocumentView = ClaimedView & { document: DocumentQueueRow | null };

/**
 * The opening of queue 11 in the shape the claimed queues share. The queue has no version of a dossier to bind a
 * decision to: the database checks the live claim at the decision. `reviewToken` is therefore only the mark of the
 * holder (present when the claim is the caller's), never sent.
 */
export function documentViewOf(
  data: OpenDocumentReviewResponse,
  id: string,
): DocumentView {
  const { document } = data;
  return {
    asOf: data.asOf,
    outcome: document === null ? "closed" : data.outcome,
    reviewToken:
      document !== null &&
      (data.outcome === "claimed" || data.outcome === "held")
        ? id
        : null,
    entry: {
      id,
      state:
        document === null || data.outcome === "closed" ? "decided" : "open",
      slaDueAt: document?.reviewDueAt ?? data.asOf,
      escalateAt: null,
      overdue: document?.overdue ?? false,
      claim: {
        holder: data.holder,
        claimedAt: data.claimedAt,
        claimExpiresAt: data.claimExpiresAt,
        heldByCaller: data.outcome === "claimed" || data.outcome === "held",
      },
      lastForcedRelease: null,
    },
    document,
  };
}

/** The name of the entry at the head of the screen: the label of the document, then the reference of the thread. */
export function entryTitle(view: DocumentView): string {
  return view.document === null
    ? r.closedTitle
    : r.title(documentWords(view.document), referenceWords(view.document));
}

export function entrySubtitle(view: DocumentView): string {
  const { document } = view;
  return document === null
    ? r.closedTitle
    : r.subtitle(
        labelWords(document.label),
        (w.roles[document.uploaderRole] ?? document.uploaderRole).toString(),
        formatDate(document.depositedAt),
      );
}

// --- The decision --------------------------------------------------------------------------------------------

/** « transmis » or « refusé », in a word. */
export function decisionWords(decision: DocumentDecision): string {
  return decision === "approved"
    ? r.decision.approvedWord
    : r.decision.rejectedWord;
}

/** The keys the decision is read from: both come from the closed list of the contract. */
export const DECISIONS: readonly DocumentDecision[] = DOCUMENT_DECISIONS;

/**
 * The decision as the agent typed it, checked before the call: a transmission carries no reason; a refusal carries a
 * reason of the closed list, required. Anything else is the database's to judge (400 on `reasonCode`).
 */
export function decisionCheck(
  decision: DocumentDecision,
  reason: string | null,
  reasons: readonly string[],
): Checked<DecideDocumentPayload> {
  if (decision === "approved") {
    return { ok: true, body: { decision } };
  }
  const picked = reasons.find((code) => code === reason);
  if (picked === undefined) {
    return {
      ok: false,
      problem: { field: "reason", text: r.decision.reasonRequired },
    };
  }
  return {
    ok: true,
    body: {
      decision,
      reasonCode: picked as NonNullable<DecideDocumentPayload["reasonCode"]>,
    },
  };
}

/** The confirmation that stays above the next document (17b §2.6): what was decided, and on which thread. */
export function decidedLines(
  view: DocumentView,
  decision: DocumentDecision,
): string[] {
  const reference = view.document === null ? "" : referenceWords(view.document);
  return [r.decision.decidedNotice(reference, decisionWords(decision))];
}

/** A closed document in a sentence: when the opening was read, and that nothing more is asked of the agent. */
export function closedWordsOf(view: DocumentView): string {
  return r.decided.closed(formatDateTime(view.asOf));
}
