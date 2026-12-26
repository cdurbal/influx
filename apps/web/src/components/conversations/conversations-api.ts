// Calls of the conversations list (docs/mvp/12 RG118, RG120; 03 C(18); archives/jalons/l4f/modele.md §7). Each one goes through the
// same-origin relay (@influx/web-platform/relay-client) and reads the answer with the schema of packages/contracts. No
// rule lives here: apps/api and the base say which conversations are the member's, which channels it sees, how many
// messages are unread in each and in which order the list stands. The account is always the session's.
import {
  conversationListResponseSchema,
  conversationResponseSchema,
  messagesResponseSchema,
  sentMessageResponseSchema,
  supervisionNoticeResponseSchema,
  type ConversationListResponse,
  type ConversationResponse,
  type MessageChannel,
  type MessagesResponse,
  type SentMessageResponse,
  type SupervisionNoticeResponse,
} from "@influx/contracts/conversations";
import { callRelay, type RelayResult } from "@influx/web-platform/relay-client";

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
 */
export function sendChannelMessage(
  conversationId: string,
  channel: MessageChannel,
  body: string,
  idempotencyKey: string,
): Promise<RelayResult<SentMessageResponse>> {
  return callRelay(
    "POST",
    `${CONVERSATIONS_PATH}/${conversationId}/messages`,
    sentMessageResponseSchema,
    { channel, body, idempotencyKey },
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
