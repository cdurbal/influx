// The documents of a thread as the screen shows them (docs/mvp/12 RG65 to RG75; 17 §4.8; 18 T9; jalons/l4i/modele.md §8):
// pure functions, outside the components (CLAUDE.md §5). What the API served is shown as it came: the state of a
// document (pending, rejected, available), whether it is the reader's, its channel and the reason of a refusal are
// its own; nothing is deduced here. The original name of a file is never read back, shown or kept: the card is named by
// its label and its date, a download by `<label>-<date>.webp` (modele §8).
import {
  DOCUMENT_COMMENT_MAX_LENGTH,
  DOCUMENT_MAX_UPLOAD_BYTES,
  type DocumentLabel,
  type MemberDocument,
} from "@influx/contracts/message-document";
import {
  CONVERSATION_CONFLICT_ISSUES,
  type MessageChannel,
} from "@influx/contracts/conversations";
import type { RelayResult } from "@influx/web-platform/relay-client";
import type { ConversationSpace } from "./conversations-view";

/** A translation function of the screen, as the pure functions take it (the same as thread-view.ts). */
type Say = (key: string, values?: Record<string, string | number>) => string;

/** The three types the picker offers; the API reads the real type in the bytes and decides (T9.4). */
export const DOCUMENT_ACCEPT = "image/png,image/jpeg,image/webp";
const DOCUMENT_TYPES: readonly string[] = DOCUMENT_ACCEPT.split(",");

/** The ten documents one depositor may leave in a conversation, as the base holds them (RG68). */
export const DOCUMENTS_BY_DEPOSITOR_MAX = 10;

/** The labels in the order of the menu (RG69): `autre` last, with its comment. */
export const DOCUMENT_LABEL_ORDER: readonly DocumentLabel[] = [
  "brief",
  "moodboard",
  "exemple_de_contenu",
  "charte_de_marque",
  "planning",
  "autre",
];

/** The longest name of a file sent to the agent who reviews it; never shown to anyone (RG69). */
const FILENAME_MAX_CHARACTERS = 120;

/** Why a document cannot be deposited, as the screen says it: a sentence of its own for each (17 §4.8). */
export type DocumentFailure =
  /** Not a PNG, a JPEG or a WebP (a PDF included). */
  | { kind: "type" }
  /** More than 8 MiB (written « 8 Mo » / « 8 MB » on the screen). */
  | { kind: "size" }
  /** More than 4 096 pixels a side. */
  | { kind: "dimensions" }
  /** The bytes are not an image the server can read, or there are none. */
  | { kind: "unreadable" }
  /** The ten documents of the depositor are there (RG68): said without a word of the other party. */
  | { kind: "cap" }
  /** The same deposit is still running. */
  | { kind: "inProgress" }
  /** The previous deposit failed on the server: this one goes under a new key. */
  | { kind: "retryNew" }
  /** The daily quota of deposits. */
  | { kind: "quota" }
  /** Too many deposits in a minute: wait, `seconds` when the API said how long. */
  | { kind: "rate"; seconds: number | null }
  /** The label or its comment were refused by the base. */
  | { kind: "invalid" }
  /** The state of the thread forbids it now (pause, closure, block, suspension, the notice to read first). */
  | { kind: "closed" }
  /** The thread is not there any more. */
  | { kind: "missing" }
  /** The upload was stopped by the writer. */
  | { kind: "cancelled" }
  /** Anything else: the network, a fault; the same file can be sent again. */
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

/** The failure of a refused or failed deposit; never read from a text of the API, only from its code and its issues. */
export function documentFailureOf(
  failed: Extract<RelayResult<unknown>, { kind: "failed" }>,
): DocumentFailure {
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

/** The sentence of a failure; the saisie is kept in every case, and the sentence says it where it is worth it. */
export function documentFailureTextOf(
  failure: DocumentFailure,
  say: Say,
): string {
  if (failure.kind === "rate") {
    return failure.seconds === null
      ? say("documents.failure.rate")
      : say("documents.failure.rateWait", {
          seconds: Math.max(1, failure.seconds),
        });
  }
  return say(`documents.failure.${failure.kind}`);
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

/** The comment of the label `autre`, once the edges are trimmed: 1 to 500 characters, required for `autre` (RG70). */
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
    const trimmed = Array.from(comment.trim());
    return trimmed.length >= 1 && trimmed.length <= DOCUMENT_COMMENT_MAX_LENGTH
      ? null
      : "comment";
  }
  return null;
}

/** The phrase said before a document is joined (RG65): not the same in the common space and in an aparté. */
export function documentPhraseKeyOf(space: ConversationSpace): string {
  return space === "common"
    ? "documents.phrase.common"
    : "documents.phrase.private";
}

/** The progress as it is written: a whole percentage between 0 and 100. */
export function percentOf(sent: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.floor((sent / total) * 100)));
}

// -------------------------------------------------------------------------- what is announced (L4IU-J2)

/** The phase of the document held in a space, as the composer reads it. */
export type DocumentDraftPhase = "none" | "chosen" | "uploading" | "failed";

/** What the writer has just done with the document held: deposited it, or taken it off the field. */
export type DocumentOutcome = "deposited" | "removed";

/**
 * The outcome of a change of phase. The preview that carried the focus goes away with it: a running upload that ends
 * with nothing held is a deposit accepted; a choice or a failure that ends with nothing held is a removal.
 */
export function documentOutcomeOf(
  before: DocumentDraftPhase,
  after: DocumentDraftPhase,
): DocumentOutcome | null {
  if (after !== "none" || before === "none") {
    return null;
  }
  return before === "uploading" ? "deposited" : "removed";
}

/** The key of the sentence (under `documents.notice`) that says an outcome, by space: nothing about the other party. */
export function documentOutcomeKeyOf(
  outcome: DocumentOutcome,
  space: ConversationSpace,
): "depositedCommon" | "depositedPrivate" | "removed" {
  if (outcome === "removed") {
    return "removed";
  }
  return space === "common" ? "depositedCommon" : "depositedPrivate";
}

/**
 * How many of the reader's own documents went from « en cours de contrôle » to « transmis » between two readings of
 * the list; none when the first reading is not known (a document already available when the page opens is not news).
 */
export function transmittedCountOf(
  before: readonly MemberDocument[] | null,
  after: readonly MemberDocument[] | null,
): number {
  if (before === null || after === null) {
    return 0;
  }
  const pending = new Set(
    before
      .filter((document) => document.mine && document.state === "pending")
      .map((document) => document.documentId),
  );
  return after.filter(
    (document) =>
      document.mine &&
      document.state === "available" &&
      pending.has(document.documentId),
  ).length;
}

// -------------------------------------------------------------------------- cards in the thread

/** One document as a line of the thread (17 §4.8): never a file name, an address or an account. */
export type DocumentEntry = {
  kind: "document";
  key: string;
  documentId: string;
  channel: MessageChannel;
  label: DocumentLabel;
  mine: boolean;
  state: MemberDocument["state"];
  /** « Moodboard »; `autre` is followed by its comment when the reader is the depositor. */
  title: string;
  /** « vous, 12 mars » / « Marque Alpha, 11 mars » / « INFLUXX, 11 mars ». */
  by: string;
  /** The sentence under the title: « INFLUXX le contrôle… », « Non transmis : … », « lisible aussitôt »; null when none. */
  status: string | null;
  /** The moment the line stands at in the thread: the deposit while it is held, the availability once it is not. */
  at: string;
  /** Whether the image can be opened: the reader's own, or another's once available. */
  openable: boolean;
};

/** The moment of a document in the thread: availability for an available one, else its deposit (the depositor's own). */
export function documentMomentOf(document: MemberDocument): string | null {
  return document.state === "available"
    ? (document.availableAt ?? document.depositedAt)
    : document.depositedAt;
}

export type DocumentContext = {
  say: Say;
  /** The other party's name as the screen writes it (erased accounts included). */
  other: string;
  day: (iso: string) => string;
};

/** The title of a card: the label, and the comment of `autre` for the depositor alone (it is null for anyone else). */
export function documentTitleOf(document: MemberDocument, say: Say): string {
  const label = say(`documents.label.${document.label}`);
  return document.label === "autre" && document.comment !== null
    ? say("documents.titleWithComment", {
        label,
        comment: document.comment,
      })
    : label;
}

/** The title of the document being joined: the label, and the comment of `autre` once it is written. */
export function draftTitleOf(
  label: DocumentLabel,
  comment: string,
  say: Say,
): string {
  const name = say(`documents.label.${label}`);
  const text = documentCommentOf(label, comment);
  return text === null
    ? name
    : say("documents.titleWithComment", { label: name, comment: text });
}

/** The line a document draws in the thread, from what the API served (RG66, RG72, RG73, RG74); null without a date. */
export function documentEntryOf(
  document: MemberDocument,
  context: DocumentContext,
): DocumentEntry | null {
  const at = documentMomentOf(document);
  if (at === null) {
    return null;
  }
  const { say, other } = context;
  const who = document.mine
    ? say("documents.byYou")
    : document.uploaderRole === "agent"
      ? say("bubble.roleAgent")
      : other;
  let status: string | null = null;
  if (document.state === "pending") {
    // the depositor alone ever receives a pending document (RG72): the other party's is never served
    status = say("documents.pending", { other });
  } else if (document.state === "rejected") {
    status = say("documents.rejected", {
      reason: say(`documents.reason.${document.rejectionReason ?? "autre"}`),
    });
  } else if (document.mine && document.channel !== "common") {
    status = say("documents.readableAtOnce");
  }
  return {
    kind: "document",
    key: `document-${document.documentId}`,
    documentId: document.documentId,
    channel: document.channel,
    label: document.label,
    mine: document.mine,
    state: document.state,
    title: documentTitleOf(document, say),
    by: say("documents.by", { who, day: context.day(at) }),
    status,
    at,
    openable: document.mine || document.state === "available",
  };
}

/** The documents of one channel, the oldest first: the lines of a space. */
export function documentsOfChannel(
  documents: readonly MemberDocument[],
  channel: MessageChannel,
): MemberDocument[] {
  return documents
    .filter((document) => document.channel === channel)
    .sort((a, b) =>
      (documentMomentOf(a) ?? "").localeCompare(documentMomentOf(b) ?? ""),
    );
}

/** The space a channel is read in, for the audience of a card: the common channel, else the reader's aparté. */
export function spaceOfChannel(channel: MessageChannel): ConversationSpace {
  return channel === "common" ? "common" : "private";
}

// -------------------------------------------------------------------------- the image in large

/** `<label>-<date>.webp` (modele §8): the name of a download, never the file's original name. */
export function downloadNameOf(label: DocumentLabel, moment: string): string {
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
