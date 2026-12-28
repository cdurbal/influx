// The documents of a thread as an agent reads them (docs/mvp/12 RG65 to RG75; 15 file 11, C1 to C3; 17 §4.8; 17b §2.8;
// jalons/l4i/modele.md §5, §8; L4I-06): pure functions, outside the components (CLAUDE.md §5). What apps/api served is
// shown as it came: the state of a document (pending, rejected, available), whether it is the agent's own, its
// channel, the reason of a refusal and who reviewed it are the API's; nothing is deduced here, and the base alone
// judges who may decide (a conflict is announced, never prevented by a guess). The original name of a file is the
// agent's alone (RG69): it is written on the card and is never part of a download name. No account, e-mail or phone
// (D46); no amount (D48, D78). The words are French alone (D36).
import type { AgentConversationFrame } from "@influx/contracts/backoffice-conversations";
import {
  DOCUMENT_ALREADY_DECIDED_ISSUE,
  DOCUMENT_CLAIM_CONFLICT_ISSUES,
  DOCUMENT_DECIDED_AT_PATH,
  DOCUMENT_DECIDED_BY_PATH,
  DOCUMENT_DECIDED_DECISION_PATH,
  DOCUMENT_ENTRY_CLOSED_ISSUE,
  type AgentDocument,
} from "@influx/contracts/backoffice-documents";
import { CONVERSATION_CONFLICT_ISSUES } from "@influx/contracts/conversations";
import {
  DOCUMENT_COMMENT_MAX_LENGTH,
  DOCUMENT_MAX_UPLOAD_BYTES,
  type DocumentLabel,
} from "@influx/contracts/message-document";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { messages } from "@/messages/fr";
import {
  partiesOf,
  type MessageChannel,
  type ThreadEntry,
} from "./agent-thread-view";
import { plainText } from "./team-selection-view";
import { formatDate, formatDateTime, formatTime } from "./view-model";

const t = messages.agentDocuments;

type Failed = Extract<RelayResult<unknown>, { kind: "failed" }>;
type Parties = { brand: string; creator: string };

/** The three types the picker offers; the API reads the real type in the bytes and decides (T9.4). */
export const DOCUMENT_ACCEPT = "image/png,image/jpeg,image/webp";
const DOCUMENT_TYPES: readonly string[] = DOCUMENT_ACCEPT.split(",");

/** The labels in the order of the menu (RG69): `autre` last, with its comment. */
export const DOCUMENT_LABEL_ORDER: readonly DocumentLabel[] = [
  "brief",
  "moodboard",
  "exemple_de_contenu",
  "charte_de_marque",
  "planning",
  "autre",
];

/** The reasons of a refusal, in the order of the list (0444), as the radio buttons draw them. */
export const REFUSAL_REASON_ORDER = [
  "illisible",
  "hors_sujet",
  "coordonnees_dans_le_document",
  "format_non_conforme",
  "contenu_contractuel",
  "autre",
] as const;
export type RefusalReason = (typeof REFUSAL_REASON_ORDER)[number];

/** The longest name of a file sent to the agent who reviews it (RG69): the last element, cut. */
const FILENAME_MAX_CHARACTERS = 120;

// -------------------------------------------------------------------------- the words of a code

export function labelWords(label: string): string {
  return t.labels[label] ?? label;
}

export function reasonWords(reason: string | null): string {
  return t.reasons[reason ?? "autre"] ?? t.reasons.autre ?? "";
}

/** The title of a card: the label, and the comment of `autre` once the depositor wrote one. */
export function documentTitleOf(
  document: Pick<AgentDocument, "label" | "comment">,
): string {
  const label = labelWords(document.label);
  const comment =
    document.comment === null ? null : plainText(document.comment).trim();
  return document.label === "autre" && comment !== null && comment !== ""
    ? t.titleWithComment(label, comment)
    : label;
}

/** The side the other party stands on: who a document of this depositor is transmitted to; never for INFLUXX's own. */
export function recipientOf(
  uploaderRole: AgentDocument["uploaderRole"],
  parties: Parties,
): string | null {
  if (uploaderRole === "advertiser") {
    return parties.creator;
  }
  if (uploaderRole === "creator") {
    return parties.brand;
  }
  return null;
}

/** Who deposited it, in words: the written name of the party, « vous », or « INFLUXX ». */
export function depositorWords(
  document: Pick<AgentDocument, "uploaderRole" | "mine">,
  parties: Parties,
): string {
  if (document.mine) {
    return "vous";
  }
  if (document.uploaderRole === "advertiser") {
    return parties.brand;
  }
  if (document.uploaderRole === "creator") {
    return parties.creator;
  }
  return t.roles.agent ?? "INFLUXX";
}

/** The audience of a deposit by the agent in a space, as « la marque » or « les deux parties » (RG65). */
export function depositAudienceOf(
  channel: MessageChannel,
  parties: Parties,
): string {
  switch (channel) {
    case "common":
      return `${parties.brand} et ${parties.creator}`;
    case "advertiser_private":
      return parties.brand;
    case "creator_private":
      return parties.creator;
  }
}

// -------------------------------------------------------------------------- the cards in the thread

/** One document as a line of the thread (17b §2.8). */
export type AgentDocumentEntry = {
  kind: "document";
  key: string;
  documentId: string;
  channel: MessageChannel;
  state: AgentDocument["state"];
  /** The code of the label: the name of a download is built from it, never from the file's original name. */
  label: string;
  /** « Moodboard »; `autre` followed by its comment. */
  title: string;
  /** « Déposé par Studio Alpha, 11/03/2026 ». */
  by: string;
  /** « Fichier d’origine : brief-v2.png »: the agent's alone (RG69). */
  fileName: string;
  /** The sentence under the title: pending, transmitted, refused or read at once; null when none. */
  status: string | null;
  /** The moment the line stands at: the deposit while it is held, the availability once it is not. */
  at: string;
  /** « À contrôler » is drawn, with the two gestures. */
  toCheck: boolean;
  /** The party a transmission goes to; null when the document is not pending or is INFLUXX's own. */
  transmitTo: string | null;
};

/**
 * Whether « Transmettre » can be pressed on a card (ux.md L4IU-J1): never before the image has been opened in this
 * session, so that a transmission is never decided on a document nobody looked at. `closed`: nothing to decide;
 * `open_first`: the button is unavailable and says why; `ready`: the confirmation panel may open.
 */
export function transmitGateOf(
  entry: Pick<AgentDocumentEntry, "toCheck" | "documentId">,
  opened: ReadonlySet<string>,
): "closed" | "open_first" | "ready" {
  if (!entry.toCheck) {
    return "closed";
  }
  return opened.has(entry.documentId) ? "ready" : "open_first";
}

/** The moment of a document in the thread: availability for an available one, else its deposit. */
export function documentMomentOf(
  document: Pick<AgentDocument, "state" | "availableAt" | "depositedAt">,
): string {
  return document.state === "available"
    ? (document.availableAt ?? document.depositedAt)
    : document.depositedAt;
}

/** The line a document draws in the thread, from what the API served (RG66, RG72 to RG74). */
export function documentEntryOf(
  document: AgentDocument,
  parties: Parties,
): AgentDocumentEntry {
  const at = documentMomentOf(document);
  const recipient = recipientOf(document.uploaderRole, parties);
  const card = t.card;
  let status: string | null = null;
  if (document.state === "pending") {
    status = card.pendingLine(recipient ?? parties.brand);
  } else if (document.state === "rejected") {
    status = card.rejectedLine(
      reasonWords(document.rejectionReason),
      document.reviewedByFirstName,
      document.reviewedAt === null ? null : formatDateTime(document.reviewedAt),
    );
  } else if (document.uploaderRole === "agent") {
    status = card.readableAtOnce;
  } else if (recipient !== null) {
    status = card.transmitted(
      recipient,
      document.reviewedByFirstName,
      formatDateTime(at),
    );
  }
  const name =
    document.originalFilename === null
      ? null
      : plainText(document.originalFilename).trim();
  return {
    kind: "document",
    key: `document-${document.documentId}`,
    documentId: document.documentId,
    channel: document.channel,
    state: document.state,
    label: document.label,
    title: documentTitleOf(document),
    by: card.by(
      depositorWords(document, parties),
      formatDate(document.depositedAt),
    ),
    fileName:
      name === null || name === "" ? card.fileNameUnknown : card.fileName(name),
    status,
    at,
    toCheck: document.state === "pending",
    transmitTo: document.state === "pending" ? recipient : null,
  };
}

/** The documents of one channel as cards, the oldest first. */
export function documentEntriesOf(
  documents: readonly AgentDocument[],
  channel: MessageChannel,
  frame: Pick<AgentConversationFrame, "brandName" | "creatorAlias">,
): AgentDocumentEntry[] {
  const parties = partiesOf(frame);
  return documents
    .filter((document) => document.channel === channel)
    .map((document) => documentEntryOf(document, parties))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

export type ThreadLine = ThreadEntry | AgentDocumentEntry;

/**
 * The messages and the document cards of a space in ONE order, a day line before the first line of each day. The
 * entries of the messages keep their order; each card goes before the first message that is later than its moment.
 * `held` gives the instant of each message line, and a day line is the instant of the first message of its day.
 */
export function threadLinesOf(
  entries: readonly ThreadEntry[],
  held: readonly { messageId: string; createdAt: string }[],
  cards: readonly AgentDocumentEntry[],
): ThreadLine[] {
  if (cards.length === 0) {
    return [...entries];
  }
  const instants = new Map<string, number>();
  for (const message of held) {
    const instant = Date.parse(message.createdAt);
    instants.set(message.messageId, instant);
    instants.set(`day-${message.messageId}`, instant);
  }
  const sorted = [...cards].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const lines: ThreadLine[] = [];
  let lastDay: string | null = null;
  let next = 0;
  const flush = (before: number | null) => {
    while (next < sorted.length) {
      const card = sorted[next];
      if (
        card === undefined ||
        (before !== null && Date.parse(card.at) >= before)
      ) {
        return;
      }
      const label = formatDate(card.at);
      if (label !== lastDay) {
        lines.push({ kind: "day", key: `day-${card.key}`, label });
        lastDay = label;
      }
      lines.push(card);
      next += 1;
    }
  };
  for (const entry of entries) {
    const instant = instants.get(entry.key);
    if (instant !== undefined) {
      flush(instant);
    }
    if (entry.kind === "day") {
      if (entry.label === lastDay) {
        continue;
      }
      lastDay = entry.label;
    }
    lines.push(entry);
  }
  flush(null);
  return lines;
}

// -------------------------------------------------------------------------- the decision on a card

/** What the decision of the thread means when the base refuses it: the sentence, and whether the list is read again. */
export type DecisionRefusal = { text: string; reload: boolean };

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T/;
const KNOWN_WORDS: readonly string[] = [
  DOCUMENT_ALREADY_DECIDED_ISSUE,
  "approved",
  "rejected",
  ...DOCUMENT_CLAIM_CONFLICT_ISSUES,
  DOCUMENT_ENTRY_CLOSED_ISSUE,
];

/**
 * What the loser of two reviews is told (12, edge case 4): the decision, the first name of the winner and the
 * instant, as the base carried them (the details by their path, or the issues when the value is a plain word).
 * Nothing else of the winner is ever served.
 */
export function decidedFactsOf(failed: Failed): {
  decision: "approved" | "rejected" | null;
  by: string | null;
  at: string | null;
} {
  const details = failed.details ?? [];
  const issues = failed.issues ?? [];
  const detail = (path: string) =>
    details.find((each) => each.path === path)?.issue ?? null;
  const decisionWord = detail(DOCUMENT_DECIDED_DECISION_PATH);
  const decision =
    decisionWord === "approved" || decisionWord === "rejected"
      ? decisionWord
      : issues.includes("approved")
        ? "approved"
        : issues.includes("rejected")
          ? "rejected"
          : null;
  const at =
    detail(DOCUMENT_DECIDED_AT_PATH) ??
    issues.find((issue) => ISO_INSTANT.test(issue)) ??
    null;
  const by =
    detail(DOCUMENT_DECIDED_BY_PATH) ??
    issues.find(
      (issue) => !KNOWN_WORDS.includes(issue) && !ISO_INSTANT.test(issue),
    ) ??
    null;
  return {
    decision,
    by: by === null ? null : plainText(by).trim() || null,
    at: at !== null && ISO_INSTANT.test(at) ? at : null,
  };
}

/** The sentence of a refused decision of a document, whichever surface it came from (the card or queue 11). */
export function decisionRefusalOf(failed: Failed): DecisionRefusal {
  const issues = failed.issues ?? [];
  const c = t.conflict;
  if (failed.code === "conflict") {
    if (issues.includes(DOCUMENT_ALREADY_DECIDED_ISSUE)) {
      const facts = decidedFactsOf(failed);
      return {
        text: c.alreadyDecided(
          facts.decision === "rejected" ? c.rejectedWord : c.approvedWord,
          facts.by,
          facts.at === null ? null : formatTime(facts.at),
        ),
        reload: true,
      };
    }
    if (
      DOCUMENT_CLAIM_CONFLICT_ISSUES.some((issue) => issues.includes(issue))
    ) {
      return { text: c.claimedByOther, reload: true };
    }
    if (issues.includes(DOCUMENT_ENTRY_CLOSED_ISSUE)) {
      return { text: c.closed, reload: true };
    }
  }
  if (failed.code === "not_found") {
    return { text: c.closed, reload: true };
  }
  if (failed.code === "validation_failed") {
    return { text: c.reasonInvalid, reload: false };
  }
  return { text: c.unavailable, reload: false };
}

// -------------------------------------------------------------------------- the deposit by the agent

/** Why a document cannot be deposited, as the screen says it: a sentence of its own for each (17 §4.8). */
export type DocumentFailure =
  | { kind: "type" }
  | { kind: "size" }
  | { kind: "dimensions" }
  | { kind: "unreadable" }
  | { kind: "cap" }
  | { kind: "inProgress" }
  | { kind: "retryNew" }
  | { kind: "quota" }
  | { kind: "rate"; seconds: number | null }
  | { kind: "invalid" }
  | { kind: "closed" }
  | { kind: "missing" }
  | { kind: "cancelled" }
  | { kind: "unavailable" };

/** The problem of a file before it leaves: its declared type (when the system gives one) and its size. */
export function documentFileProblemOf(file: {
  type: string;
  size: number;
}): DocumentFailure | null {
  if (file.type !== "" && !DOCUMENT_TYPES.includes(file.type)) {
    return { kind: "type" };
  }
  if (file.size === 0) {
    return { kind: "unreadable" };
  }
  if (file.size > DOCUMENT_MAX_UPLOAD_BYTES) {
    return { kind: "size" };
  }
  return null;
}

function isConversationIssue(value: string): boolean {
  return (CONVERSATION_CONFLICT_ISSUES as readonly string[]).includes(value);
}

/** The failure of a refused or failed deposit; read from its code and its issues, never from a text of the API. */
export function documentFailureOf(failed: Failed): DocumentFailure {
  const issues = failed.issues ?? [];
  switch (failed.code) {
    case "cancelled":
      return { kind: "cancelled" };
    case "payload_too_large":
      return { kind: "size" };
    case "image_rejected":
      if (issues.includes("unsupported_type")) {
        return { kind: "type" };
      }
      if (issues.includes("too_many_pixels")) {
        return { kind: "dimensions" };
      }
      if (issues.includes("output_too_large")) {
        return { kind: "size" };
      }
      return { kind: "unreadable" };
    case "conflict":
      if (issues.includes("document_cap_reached")) {
        return { kind: "cap" };
      }
      if (issues.includes("upload_in_progress")) {
        return { kind: "inProgress" };
      }
      if (issues.includes("upload_failed")) {
        return { kind: "retryNew" };
      }
      return issues.some(isConversationIssue)
        ? { kind: "closed" }
        : { kind: "unavailable" };
    case "upload_quota_exceeded":
      return { kind: "quota" };
    case "rate_limited":
      return { kind: "rate", seconds: failed.retryAfterSeconds ?? null };
    case "validation_failed":
      return { kind: "invalid" };
    case "not_found":
      return { kind: "missing" };
    default:
      return { kind: "unavailable" };
  }
}

/** The sentence of a failure; the saisie is kept in every case. */
export function documentFailureTextOf(failure: DocumentFailure): string {
  if (failure.kind === "rate") {
    return failure.seconds === null
      ? t.failure.rate
      : t.failure.rateWait(Math.max(1, failure.seconds));
  }
  return t.failure[failure.kind];
}

/** Whether the same file is worth sending again by the button: the others need another file, a day, or nothing. */
export function isDocumentRetryable(failure: DocumentFailure): boolean {
  return (
    failure.kind === "unavailable" ||
    failure.kind === "rate" ||
    failure.kind === "cancelled" ||
    failure.kind === "inProgress" ||
    failure.kind === "retryNew"
  );
}

/** A failure that needs a new idempotency key to be tried again (the server wrote the previous one off). */
export function needsNewKey(failure: DocumentFailure): boolean {
  return failure.kind === "retryNew";
}

/** A header value as the relay admits it: percent-encoded UTF-8 of plain characters only. */
export function headerValueOf(text: string): string {
  return encodeURIComponent(text).replace(
    /[!'()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/** The name of the file as sent to the agent who reviews it: its last element, cut; null when there is none. */
export function filenameHeaderOf(name: string): string | null {
  const last = name.split(/[\\/]/).pop()?.trim() ?? "";
  if (last === "") {
    return null;
  }
  return headerValueOf(
    Array.from(last).slice(0, FILENAME_MAX_CHARACTERS).join(""),
  );
}

/** The comment of the label `autre`, once the edges are trimmed; required for `autre` (RG70), null for another label. */
export function documentCommentOf(
  label: DocumentLabel | null,
  comment: string,
): string | null {
  if (label !== "autre") {
    return null;
  }
  const trimmed = comment.trim();
  return trimmed === "" ? null : trimmed;
}

/** What the menu still lacks before it can add the document: nothing, the label, or the comment of `autre`. */
export function documentMenuMissingOf(
  label: DocumentLabel | null,
  comment: string,
): "label" | "comment" | null {
  if (label === null) {
    return "label";
  }
  if (label === "autre") {
    const length = Array.from(comment.trim()).length;
    return length >= 1 && length <= DOCUMENT_COMMENT_MAX_LENGTH
      ? null
      : "comment";
  }
  return null;
}

/** The title of the document being joined: the label, and the comment of `autre` once it is written. */
export function draftTitleOf(label: DocumentLabel, comment: string): string {
  const name = labelWords(label);
  const text = documentCommentOf(label, comment);
  return text === null ? name : t.titleWithComment(name, text);
}

/** The progress as it is written: a whole percentage between 0 and 100. */
export function percentOf(sent: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.floor((sent / total) * 100)));
}

// -------------------------------------------------------------------------- the image in large

/** `<label>-<date>.webp` (modele §8): the name of a download, never the file's original name. */
export function downloadNameOf(label: string, moment: string): string {
  return `${label}-${moment.slice(0, 10)}.webp`;
}

/** The bytes of a base64 string, for a download. */
export function bytesOfBase64(data: string): Uint8Array<ArrayBuffer> {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let at = 0; at < binary.length; at += 1) {
    bytes[at] = binary.charCodeAt(at);
  }
  return bytes;
}
