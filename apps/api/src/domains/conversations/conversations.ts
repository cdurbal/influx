// What a member reads and writes of its conversations (docs/mvp/12 RG5 to RG7, RG39, RG120; 18 T14, T16;
// D46, D48, D78; archives/jalons/l4f/modele.md §2, §3, §7). The doors of 0433 answer, and each answer is checked
// WHOLE and strict before anything is served: no state, count or cap is worked out here, a row is renamed
// and given its contract. Nothing here reads an account id of an author, an e-mail, a phone or an amount.
import {
  CONVERSATION_PAGE_SIZE,
  conversationListResponseSchema,
  conversationResponseSchema,
  directExchangeResponseSchema,
  messagesResponseSchema,
  openDirectResponseSchema,
  PAGE_KEY_INVALID_ISSUE,
  sentMessageResponseSchema,
  supervisionNoticeResponseSchema,
  type ConversationListResponse,
  type ConversationResponse,
  type DirectExchangeResponse,
  type MessagesResponse,
  type OpenDirectResponse,
  type SentMessageResponse,
  type SupervisionNoticeResponse,
  type SystemParams,
} from "@influx/contracts/conversations";
import * as z from "zod";
import type { Transaction } from "../../db/index.ts";
import { ApiError } from "../../platform/errors.ts";
import type { SendDetections } from "./contact-check.ts";
import {
  callAcknowledgeSupervisionNotice,
  callListMyConversations,
  callMarkChannelRead,
  callOpenDirect,
  callReadChannelMessages,
  callReadMyConversation,
  callReadSupervisionNotice,
  callSendMessage,
  type ConversationRow,
} from "./repository.ts";

/** The door refused the thread: unknown, of another member, or a channel the session does not read. */
export class ConversationNotVisibleError extends Error {
  readonly channelForbidden: boolean;

  constructor(channelForbidden: boolean) {
    super("conversation_not_visible");
    this.name = "ConversationNotVisibleError";
    this.channelForbidden = channelForbidden;
  }
}

/** A send the base returned as over a cap: the commit is done, the answer is a 429 (modele §3). */
export class MessageRateLimitedError extends Error {
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    super("message_rate_limited");
    this.name = "MessageRateLimitedError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/** The page key of the list: the last row's (activity instant, conversation id), in base64url. */
function encodeCursor(row: ConversationRow): string {
  return Buffer.from(
    `${row.last_activity_at}|${row.conversation_id}`,
    "utf8",
  ).toString("base64url");
}

const cursorPartsSchema = z.tuple([z.iso.datetime(), z.uuid()]);

function decodeCursor(cursor: string): {
  activityAt: string;
  conversationId: string;
} {
  const parts = cursorPartsSchema.safeParse(
    Buffer.from(cursor, "base64url").toString("utf8").split("|"),
  );
  if (!parts.success) {
    throw new ApiError("validation_failed", [
      { path: "before", issue: PAGE_KEY_INVALID_ISSUE },
    ]);
  }
  return { activityAt: parts.data[0], conversationId: parts.data[1] };
}

const summaryRowSchema = z.strictObject({
  conversation_id: z.uuid(),
  introduction_id: z.uuid().nullable(),
  conversation_kind: z.enum(["introduction", "direct"]),
  subject: z.string().nullable(),
  reference: z.string().nullable(),
  campaign_title: z.string().nullable(),
  other_party_name: z.string().nullable(),
  state: z.string(),
  last_activity_at: z.string(),
  unread_common: z.number().int(),
  unread_private: z.number().int(),
});

/** GET /v1/me/conversations: one page of the session's conversations. */
export async function listConversations(
  tx: Transaction,
  before: string | undefined,
): Promise<ConversationListResponse> {
  const rows = await callListMyConversations(
    tx,
    before === undefined ? null : decodeCursor(before),
  );
  const last = rows[rows.length - 1];
  return conversationListResponseSchema.parse({
    conversations: rows.map((row) => {
      const parsed = summaryRowSchema.parse(row);
      return {
        conversationId: parsed.conversation_id,
        introductionId: parsed.introduction_id,
        kind: parsed.conversation_kind,
        subject: parsed.subject,
        reference: parsed.reference,
        campaignTitle: parsed.campaign_title,
        otherPartyName: parsed.other_party_name,
        state: parsed.state,
        lastActivityAt: parsed.last_activity_at,
        unreadCommon: parsed.unread_common,
        unreadPrivate: parsed.unread_private,
      };
    }),
    // a full page may have a next one; the door's order alone says (modele §2)
    nextBefore:
      last !== undefined && rows.length === CONVERSATION_PAGE_SIZE
        ? encodeCursor(last)
        : null,
  });
}

const frameRowSchema = z.strictObject({
  conversation_id: z.uuid(),
  introduction_id: z.uuid().nullable(),
  conversation_kind: z.enum(["introduction", "direct"]),
  subject: z.string().nullable(),
  reference: z.string().nullable(),
  campaign_title: z.string().nullable(),
  revealed_at: z.string().nullable(),
  other_party_name: z.string().nullable(),
  owner_agent_first_name: z.string().nullable(),
  agent_first_names: z.array(z.string()),
  state: z.string(),
  private_channel: z.string(),
  last_activity_at: z.string(),
  unread_common: z.number().int(),
  unread_private: z.number().int(),
  common_write_refusal: z.string().nullable(),
  private_write_refusal: z.string().nullable(),
  other_party_read_message_id: z.uuid().nullable(),
  notice_required: z.boolean(),
});

/** GET /v1/me/conversations/:id: the frame of a thread. */
export async function readConversation(
  tx: Transaction,
  conversationId: string,
): Promise<ConversationResponse> {
  const row = await callReadMyConversation(tx, conversationId);
  if (row === null) {
    throw new Error("read_my_conversation returned nothing");
  }
  const f = frameRowSchema.parse(row);
  return conversationResponseSchema.parse({
    conversation: {
      conversationId: f.conversation_id,
      introductionId: f.introduction_id,
      kind: f.conversation_kind,
      subject: f.subject,
      reference: f.reference,
      campaignTitle: f.campaign_title,
      revealedAt: f.revealed_at,
      otherPartyName: f.other_party_name,
      ownerAgentFirstName: f.owner_agent_first_name,
      agentFirstNames: f.agent_first_names,
      state: f.state,
      privateChannel: f.private_channel,
      lastActivityAt: f.last_activity_at,
      unreadCommon: f.unread_common,
      unreadPrivate: f.unread_private,
      commonWriteRefusal: f.common_write_refusal,
      privateWriteRefusal: f.private_write_refusal,
      otherPartyReadMessageId: f.other_party_read_message_id,
      noticeRequired: f.notice_required,
    },
  });
}

/** The pages the search of the member's direct exchange reads at most (30 a page): far beyond any real list. */
const DIRECT_SEARCH_PAGES = 10;
const CLOSED_STATES: ReadonlySet<string> = new Set(["closed", "archived"]);

/**
 * GET /v1/me/conversations/direct: the member's direct exchange not closed, or null (12 RG148: one at a time). The
 * list door serves it with the others, newest activity first; there is no door of its own, so the list is paged
 * (bounded) until the exchange is met. Nothing is worked out here but the kind and the state the door gave.
 */
export async function readMyDirectExchange(
  tx: Transaction,
): Promise<DirectExchangeResponse> {
  let before: { activityAt: string; conversationId: string } | null = null;
  for (let page = 0; page < DIRECT_SEARCH_PAGES; page += 1) {
    const rows = await callListMyConversations(tx, before);
    for (const row of rows) {
      const parsed = summaryRowSchema.parse(row);
      if (
        parsed.conversation_kind === "direct" &&
        !CLOSED_STATES.has(parsed.state)
      ) {
        return directExchangeResponseSchema.parse({
          conversationId: parsed.conversation_id,
        });
      }
    }
    const last = rows[rows.length - 1];
    if (last === undefined || rows.length < CONVERSATION_PAGE_SIZE) {
      break;
    }
    before = {
      activityAt: last.last_activity_at,
      conversationId: last.conversation_id,
    };
  }
  return directExchangeResponseSchema.parse({ conversationId: null });
}

/** The pages the count of unread threads reads at most (30 a page): far beyond any real list. */
const UNREAD_COUNT_PAGES = 20;

/**
 * How many threads of the member hold an unread message, in either of its two channels (L4K 04, l4k/modele.md §4):
 * the door's own unread counts of the list, read page by page and never recounted. Only a number leaves: no text,
 * no name, no identifier of a thread.
 */
export async function countUnreadConversations(
  tx: Transaction,
): Promise<number> {
  let before: { activityAt: string; conversationId: string } | null = null;
  let unread = 0;
  for (let page = 0; page < UNREAD_COUNT_PAGES; page += 1) {
    const rows = await callListMyConversations(tx, before);
    for (const row of rows) {
      const parsed = summaryRowSchema.parse(row);
      if (parsed.unread_common + parsed.unread_private > 0) {
        unread += 1;
      }
    }
    const last = rows[rows.length - 1];
    if (last === undefined || rows.length < CONVERSATION_PAGE_SIZE) {
      break;
    }
    before = {
      activityAt: last.last_activity_at,
      conversationId: last.conversation_id,
    };
  }
  return unread;
}

/** POST /v1/me/conversations/direct: the exchange born (created) or returned as it stands (nothing written). */
export async function openMyDirectExchange(
  tx: Transaction,
  subject: string,
): Promise<OpenDirectResponse> {
  const row = await callOpenDirect(tx, subject);
  if (row === null) {
    throw new Error("open_direct returned nothing");
  }
  return openDirectResponseSchema.parse({
    conversationId: row.conversation_id,
    created: row.created,
  });
}

const messageRowSchema = z.strictObject({
  message_id: z.uuid(),
  kind: z.enum(["member", "system"]),
  author: z.enum(["self", "other_party", "agent"]).nullable(),
  agent_first_name: z.string().nullable(),
  body: z.string().nullable(),
  system_event_code: z.string().nullable(),
  system_params: z.unknown(),
  created_at: z.string(),
});

const AGENT_NAME_KEYS: Readonly<Record<string, keyof SystemParams>> = {
  agent_first_name: "agentFirstName",
  from_agent_first_name: "fromAgentFirstName",
  to_agent_first_name: "toAgentFirstName",
};

/**
 * The parameters of a system message a screen renders: the first names the door gave, renamed; any other
 * key is not served (the contract is closed, a later line adds a name when its screen renders it).
 */
function systemParamsOf(value: unknown): SystemParams | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  const served: SystemParams = {};
  for (const [key, name] of Object.entries(AGENT_NAME_KEYS)) {
    const entry = (value as Record<string, unknown>)[key];
    if (typeof entry === "string" || entry === null) {
      served[name] = entry;
    }
  }
  return served;
}

export type MessagesRequest = {
  channel: "common" | "advertiser_private" | "creator_private";
  after?: string | undefined;
  before?: string | undefined;
  limit?: number | undefined;
};

/** GET /v1/me/conversations/:id/messages: a channel's page, in server order. */
export async function readMessages(
  tx: Transaction,
  conversationId: string,
  request: MessagesRequest,
): Promise<MessagesResponse> {
  const rows = await callReadChannelMessages(tx, {
    conversationId,
    channel: request.channel,
    after: request.after ?? null,
    before: request.before ?? null,
    limit: request.limit ?? 50,
  });
  return messagesResponseSchema.parse({
    channel: request.channel,
    messages: rows.map((row) => {
      const parsed = messageRowSchema.parse(row);
      return {
        messageId: parsed.message_id,
        kind: parsed.kind,
        author: parsed.author,
        agentFirstName: parsed.agent_first_name,
        body: parsed.body,
        systemEventCode: parsed.system_event_code,
        systemParams:
          parsed.kind === "system"
            ? systemParamsOf(parsed.system_params)
            : null,
        createdAt: parsed.created_at,
      };
    }),
  });
}

/** PUT /v1/me/conversations/:id/read: the cursor of a channel, forward only. */
export async function markRead(
  tx: Transaction,
  conversationId: string,
  channel: string,
  messageId: string,
): Promise<void> {
  await callMarkChannelRead(tx, conversationId, channel, messageId);
}

const sendRowSchema = z.strictObject({
  outcome: z.enum(["sent", "replayed", "rate_limited"]),
  message_id: z.uuid().nullable(),
  created_at: z.string().nullable(),
  retry_after_seconds: z.number().int().nullable(),
});

export type SendResult = {
  replayed: boolean;
  message: SentMessageResponse;
};

/**
 * POST /v1/me/conversations/:id/messages. A cap reached is returned by the door, its refusal row and its
 * audit line written: the caller commits first, then answers (`MessageRateLimitedError` carries it out of
 * the transaction's result, never through a rollback).
 */
export async function sendMessage(
  tx: Transaction,
  conversationId: string,
  channel: string,
  body: string,
  idempotencyKey: string,
  detections: SendDetections,
): Promise<SendResult | MessageRateLimitedError> {
  const row = await callSendMessage(
    tx,
    conversationId,
    channel,
    body,
    idempotencyKey,
    detections,
  );
  if (row === null) {
    throw new Error("send_message returned nothing");
  }
  const parsed = sendRowSchema.parse(row);
  if (parsed.outcome === "rate_limited") {
    return new MessageRateLimitedError(parsed.retry_after_seconds ?? 1);
  }
  return {
    replayed: parsed.outcome === "replayed",
    message: sentMessageResponseSchema.parse({
      messageId: parsed.message_id,
      createdAt: parsed.created_at,
    }),
  };
}

const noticeRowSchema = z.strictObject({
  required: z.boolean(),
  version_id: z.uuid().nullable(),
  version_label: z.string().nullable(),
  locale: z.string().nullable(),
  content: z.string().nullable(),
});

/**
 * GET /v1/me/supervision-notice: whether the screen is due, and the text of the version in force in the
 * member's language (12 RG103, RG104). No row from the door means no version in force: nothing is due.
 */
export async function readSupervisionNotice(
  tx: Transaction,
): Promise<SupervisionNoticeResponse> {
  const row = await callReadSupervisionNotice(tx);
  if (row === null) {
    return supervisionNoticeResponseSchema.parse({
      required: false,
      version: null,
    });
  }
  const parsed = noticeRowSchema.parse(row);
  return supervisionNoticeResponseSchema.parse({
    required: parsed.required,
    version: {
      versionId: parsed.version_id,
      label: parsed.version_label,
      locale: parsed.locale,
      content: parsed.content,
    },
  });
}

/** POST /v1/me/supervision-notice/acknowledgement: the version read, once per account (idempotent). */
export async function acknowledgeSupervisionNotice(
  tx: Transaction,
  versionId: string,
): Promise<void> {
  await callAcknowledgeSupervisionNotice(tx, versionId);
}
