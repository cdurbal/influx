// Calls of the conversations list (docs/mvp/12 RG118, RG120; 03 C(18); archives/jalons/l4f/modele.md §7). Each one goes through the
// same-origin relay (@influx/web-platform/relay-client) and reads the answer with the schema of packages/contracts. No
// rule lives here: apps/api and the base say which conversations are the member's, which channels it sees, how many
// messages are unread in each and in which order the list stands. The account is always the session's.
import {
  blockCreatedResponseSchema,
  blockStateResponseSchema,
  conversationListResponseSchema,
  conversationResponseSchema,
  memberRecapsResponseSchema,
  messagesResponseSchema,
  openDirectResponseSchema,
  recapAgreementResponseSchema,
  ownReportsResponseSchema,
  reportCreatedResponseSchema,
  safetyReasonsResponseSchema,
  sentMessageResponseSchema,
  supervisionNoticeResponseSchema,
  type BlockCreatedResponse,
  type BlockPayload,
  type BlockStateResponse,
  type ConversationListResponse,
  type ConversationResponse,
  type MessageChannel,
  type MemberRecapsResponse,
  type MessagesResponse,
  type OpenDirectResponse,
  type RecapAgreementResponse,
  type LiftBlockPayload,
  type OwnReportsResponse,
  type ReportCreatedResponse,
  type ReportPayload,
  type SafetyReasonsResponse,
  type SentMessageResponse,
  type SupervisionNoticeResponse,
} from "@influx/contracts/conversations";
import {
  DOCUMENT_COMMENT_HEADER,
  DOCUMENT_FILENAME_HEADER,
  documentImageResponseSchema,
  documentListResponseSchema,
  documentUploadResponseSchema,
  type DocumentImageResponse,
  type DocumentLabel,
  type DocumentListResponse,
  type DocumentUploadResponse,
} from "@influx/contracts/message-document";
import { filenameHeaderOf, headerValueOf } from "./document-card-view";
import {
  callRelay,
  uploadRelay,
  type RelayResult,
  type UploadProgress,
} from "@influx/web-platform/relay-client";

const CONVERSATIONS_PATH = "/v1/me/conversations";

/**
 * The first page of the member's conversations, most recent activity first (30). The page key of a next page is not
 * followed: the relay lets a query value hold 64 characters at most, the API's key holds more (EC-L4F-05-1).
 */
export function readConversations(): Promise<
  RelayResult<ConversationListResponse>
> {
  return callRelay("GET", CONVERSATIONS_PATH, conversationListResponseSchema);
}

/** The frame of a thread: its header, its state, per space the unread messages and the refusal a write would meet. */
export function readConversationFrame(
  conversationId: string,
): Promise<RelayResult<ConversationResponse>> {
  return callRelay(
    "GET",
    `${CONVERSATIONS_PATH}/${conversationId}`,
    conversationResponseSchema,
  );
}

/**
 * The last messages of one channel, oldest first (50 at most, the API's page): the channel is always named (RG120).
 * `before` is the id of the first message already held, for the page of older ones.
 */
export function readChannelMessages(
  conversationId: string,
  channel: MessageChannel,
  before?: string,
): Promise<RelayResult<MessagesResponse>> {
  return callRelay(
    "GET",
    `${CONVERSATIONS_PATH}/${conversationId}/messages`,
    messagesResponseSchema,
    undefined,
    before === undefined ? { channel } : { channel, before },
  );
}

/** What a gesture without an answer body gives back: nothing, which the relay reads as success (204). */
const noBodySchema = {
  safeParse: (value: unknown) =>
    value === undefined
      ? { success: true as const, data: undefined }
      : { success: false as const },
};

/** The read cursor of a channel, forward only: the last message the member has on screen (RG52). */
export function markChannelRead(
  conversationId: string,
  channel: MessageChannel,
  messageId: string,
): Promise<RelayResult<undefined>> {
  return callRelay(
    "PUT",
    `${CONVERSATIONS_PATH}/${conversationId}/read`,
    noBodySchema,
    { channel, messageId },
  );
}

/**
 * A message sent in one channel (RG35, RG37, RG120): the channel is always named, the key is the attempt's (the same key
 * replays the same message, a new one never does). The text goes as typed; the base trims it and judges its length.
 * `warningToken` is the one the API gave with a contact warning, sent back with the same body to send it anyway (RG43):
 * it only proves the warning, the screen never says what was detected.
 */
export function sendChannelMessage(
  conversationId: string,
  channel: MessageChannel,
  body: string,
  idempotencyKey: string,
  warningToken?: string,
): Promise<RelayResult<SentMessageResponse>> {
  return callRelay(
    "POST",
    `${CONVERSATIONS_PATH}/${conversationId}/messages`,
    sentMessageResponseSchema,
    warningToken === undefined
      ? { channel, body, idempotencyKey }
      : { channel, body, idempotencyKey, warningToken },
  );
}

/** The closed lists of reasons (report, block, lift) of the session's side, in screen order (modele §6). */
export function readSafetyReasons(): Promise<
  RelayResult<SafetyReasonsResponse>
> {
  return callRelay("GET", "/v1/me/safety-reasons", safetyReasonsResponseSchema);
}

/** The session's own reports: pending or handled, never the measure (RG84). */
export function readOwnReports(): Promise<RelayResult<OwnReportsResponse>> {
  return callRelay("GET", "/v1/me/reports", ownReportsResponseSchema);
}

/** A report of the thread, or of one message of it (RG79 to RG81); 201 is the confirmation. */
export function reportThread(
  conversationId: string,
  payload: ReportPayload,
): Promise<RelayResult<ReportCreatedResponse>> {
  return callRelay(
    "POST",
    `${CONVERSATIONS_PATH}/${conversationId}/reports`,
    reportCreatedResponseSchema,
    payload,
  );
}

/** Whether the pair is blocked, and whether the session may lift it: nothing of the side, the reason, the date. */
export function readBlockState(
  conversationId: string,
): Promise<RelayResult<BlockStateResponse>> {
  return callRelay(
    "GET",
    `${CONVERSATIONS_PATH}/${conversationId}/block`,
    blockStateResponseSchema,
  );
}

/** The block of a thread by a party (RG86, RG87): 201. */
export function blockThread(
  conversationId: string,
  payload: BlockPayload,
): Promise<RelayResult<BlockCreatedResponse>> {
  return callRelay(
    "POST",
    `${CONVERSATIONS_PATH}/${conversationId}/block`,
    blockCreatedResponseSchema,
    payload,
  );
}

/** The lifting of the party's own block: 204. */
export function liftThreadBlock(
  conversationId: string,
  payload: LiftBlockPayload,
): Promise<RelayResult<undefined>> {
  return callRelay(
    "POST",
    `${CONVERSATIONS_PATH}/${conversationId}/block/lift`,
    noBodySchema,
    payload,
  );
}

/** The supervision notice in force, and whether this account still has to take note of it (RG103, RG104). */
export function readSupervisionNotice(): Promise<
  RelayResult<SupervisionNoticeResponse>
> {
  return callRelay(
    "GET",
    "/v1/me/supervision-notice",
    supervisionNoticeResponseSchema,
  );
}

/** The taking note of a version: no checkbox, no refusal, only the version read; idempotent (204). */
export function acknowledgeSupervisionNotice(
  versionId: string,
): Promise<RelayResult<undefined>> {
  return callRelay(
    "POST",
    "/v1/me/supervision-notice/acknowledgement",
    noBodySchema,
    { versionId },
  );
}

/**
 * The documents of the session's two channels (RG66, RG72): the reader's own at every state, another's once available.
 * The state, the channel and the reason of a refusal are the API's; the bytes are read one at a time, never here.
 */
export function readDocuments(
  conversationId: string,
): Promise<RelayResult<DocumentListResponse>> {
  return callRelay(
    "GET",
    `${CONVERSATIONS_PATH}/${conversationId}/documents`,
    documentListResponseSchema,
  );
}

/** One document relayed as JSON in base64 (23 A4): read when the reader opens it, logged by the API (RG75). */
export function readDocumentImage(
  documentId: string,
): Promise<RelayResult<DocumentImageResponse>> {
  return callRelay(
    "GET",
    `/v1/me/documents/${documentId}/image`,
    documentImageResponseSchema,
  );
}

/**
 * The deposit of ONE image in ONE channel (RG66, RG120): the raw bytes as they are, the label and the key in the query,
 * the comment of `autre` and the original name (for the agent who reviews it, never shown) percent-encoded in headers.
 * The key is the attempt's: the same key replays the same deposit.
 */
export function depositDocument(
  conversationId: string,
  deposit: {
    channel: MessageChannel;
    label: DocumentLabel;
    key: string;
    file: Blob;
    comment: string | null;
    /** The name of the file as the system gave it: cut and encoded here, sent to the agent who reviews it only. */
    filename: string;
  },
  options: { onProgress: UploadProgress; signal: AbortSignal },
): Promise<RelayResult<DocumentUploadResponse>> {
  const headers: Record<string, string> = {};
  if (deposit.comment !== null) {
    headers[DOCUMENT_COMMENT_HEADER] = headerValueOf(deposit.comment);
  }
  const filename = filenameHeaderOf(deposit.filename);
  if (filename !== null) {
    headers[DOCUMENT_FILENAME_HEADER] = filename;
  }
  return uploadRelay(
    "PUT",
    `${CONVERSATIONS_PATH}/${conversationId}/documents`,
    documentUploadResponseSchema,
    deposit.file,
    {
      query: {
        channel: deposit.channel,
        label: deposit.label,
        key: deposit.key,
      },
      headers,
      onProgress: options.onProgress,
      signal: options.signal,
    },
  );
}

/**
 * « Écrire à INFLUXX » (12 RG148): the subject goes as typed, the base trims and judges it (3 to 80 characters). 201 when
 * the exchange is born, 200 when the one not closed is returned (nothing written): the screen goes to it either way.
 */
export function openDirectExchange(
  subject: string,
): Promise<RelayResult<OpenDirectResponse>> {
  return callRelay(
    "POST",
    `${CONVERSATIONS_PATH}/direct`,
    openDirectResponseSchema,
    { subject },
  );
}

/** The recaps of a conversation of an introduction, the one in force first (12 RG156, RG159). */
export function readRecaps(
  conversationId: string,
): Promise<RelayResult<MemberRecapsResponse>> {
  return callRelay(
    "GET",
    `${CONVERSATIONS_PATH}/${conversationId}/recaps`,
    memberRecapsResponseSchema,
  );
}

/** The session's own agreement on the recap `seq`, once (RG158): the side is the session's, never sent. */
export function agreeToRecap(
  conversationId: string,
  recapSeq: number,
): Promise<RelayResult<RecapAgreementResponse>> {
  return callRelay(
    "POST",
    `${CONVERSATIONS_PATH}/${conversationId}/recaps/${recapSeq}/agreement`,
    recapAgreementResponseSchema,
    {},
  );
}
