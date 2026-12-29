// What an INFLUXX agent reads and writes of the conversations (docs/mvp/12 RG53 to RG57, RG153 to RG155; 18 T5,
// T14, T16; D46 to D48, D78; archives/jalons/l4g/modele.md §1 to §3, §7). The doors of 0435 and 0436 answer, and each answer is
// checked WHOLE and strict before anything is served: a row is renamed and given its contract, no state, count,
// cap nor reason is worked out here. Nothing here reads an e-mail, a phone, an amount nor a rate.
import {
  agentConversationActivityResponseSchema,
  agentConversationListResponseSchema,
  agentConversationResponseSchema,
  agentReadResponseSchema,
  type AgentConversationActivityResponse,
  type AgentConversationListResponse,
  type AgentConversationResponse,
  type AgentReadPayload,
  type AgentReadResponse,
  type AgentSystemParams,
} from "@influx/contracts/backoffice-conversations";
import {
  CONVERSATION_PAGE_SIZE,
  MESSAGE_PAGE_MAX,
  PAGE_KEY_INVALID_ISSUE,
  sentMessageResponseSchema,
  type SentMessageResponse,
} from "@influx/contracts/conversations";
import * as z from "zod";
import type { Transaction } from "../../../db/index.ts";
import { ApiError } from "../../../platform/errors.ts";
import {
  detectAgentBody,
  type WarningTokens,
} from "../../conversations/contact-check.ts";
import { checkAgentAmounts } from "./amount-check.ts";
import { plainTextOf } from "../team-selection-queue/plain-text.ts";
import {
  callListAgentConversations,
  callReadAgentConversation,
  callReadAgentConversationActivity,
  callReadConversation,
  callSendAgentMessage,
  type AgentConversationRow,
} from "./repository.ts";

/** A send the base returned as over a cap: the commit is done, the answer is a 429 (modele §3). */
export class AgentMessageRateLimitedError extends Error {
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    super("agent_message_rate_limited");
    this.name = "AgentMessageRateLimitedError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/** The member's subject served to an agent as plain text (bidirectional controls removed); nothing left, no subject. */
function plainOrNull(value: string | null): string | null {
  if (value === null) {
    return null;
  }
  const plain = plainTextOf(value).trim();
  return plain === "" ? null : plain;
}

/** The page key of the list: the last row's (activity instant, conversation id), in base64url. */
function encodeCursor(row: AgentConversationRow): string {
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
  dormant: z.boolean().nullable(),
  reference: z.string().nullable(),
  campaign_id: z.uuid().nullable(),
  campaign_title: z.string().nullable(),
  campaign_reference: z.string().nullable(),
  brand_name: z.string().nullable(),
  creator_alias: z.string().nullable(),
  state: z.string(),
  last_activity_at: z.string(),
  last_message_at: z.string().nullable(),
  last_message_channel: z.string().nullable(),
  last_message_author: z.string().nullable(),
  last_message_agent_first_name: z.string().nullable(),
  unread_advertiser_private: z.number().int(),
  unread_common: z.number().int(),
  unread_creator_private: z.number().int(),
  awaiting_reply: z.boolean(),
  awaiting_since: z.string().nullable(),
});

export type AgentListRequest = {
  q?: string | undefined;
  awaitingReply?: "true" | "false" | undefined;
  before?: string | undefined;
};

/** GET /v1/bo/conversations: one page of the session's conversations, no excerpt. */
export async function listAgentConversations(
  tx: Transaction,
  request: AgentListRequest,
): Promise<AgentConversationListResponse> {
  const query = request.q?.trim() ?? "";
  const rows = await callListAgentConversations(tx, {
    query: query === "" ? null : query,
    awaitingReply: request.awaitingReply === "true",
    before: request.before === undefined ? null : decodeCursor(request.before),
  });
  const last = rows[rows.length - 1];
  return agentConversationListResponseSchema.parse({
    conversations: rows.map((row) => {
      const r = summaryRowSchema.parse(row);
      return {
        conversationId: r.conversation_id,
        introductionId: r.introduction_id,
        kind: r.conversation_kind,
        subject: plainOrNull(r.subject),
        dormant: r.dormant,
        reference: r.reference,
        campaignId: r.campaign_id,
        campaignTitle: r.campaign_title,
        campaignReference: r.campaign_reference,
        brandName: r.brand_name,
        creatorAlias: r.creator_alias,
        state: r.state,
        lastActivityAt: r.last_activity_at,
        lastMessage:
          r.last_message_at === null || r.last_message_channel === null
            ? null
            : {
                at: r.last_message_at,
                channel: r.last_message_channel,
                author: r.last_message_author,
                agentFirstName: r.last_message_agent_first_name,
              },
        unread: {
          advertiserPrivate: r.unread_advertiser_private,
          common: r.unread_common,
          creatorPrivate: r.unread_creator_private,
        },
        awaitingReply: r.awaiting_reply,
        awaitingSince: r.awaiting_since,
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
  campaign_id: z.uuid().nullable(),
  campaign_title: z.string().nullable(),
  campaign_reference: z.string().nullable(),
  brand_name: z.string().nullable(),
  creator_alias: z.string().nullable(),
  owner_agent_first_name: z.string().nullable(),
  agent_account_ids: z.array(z.uuid()),
  agent_first_names: z.array(z.string().nullable()),
  state: z.string(),
  opened_at: z.string(),
  last_activity_at: z.string(),
  is_participant: z.boolean(),
  read_reason_required: z.boolean(),
  read_session_id: z.uuid(),
  write_refusal: z.string().nullable(),
});

/** GET /v1/bo/conversations/:id: the frame, not logged, a fresh read session. */
export async function readAgentConversation(
  tx: Transaction,
  conversationId: string,
): Promise<AgentConversationResponse> {
  const row = await callReadAgentConversation(tx, conversationId);
  if (row === null) {
    throw new Error("read_agent_conversation returned nothing");
  }
  const f = frameRowSchema.parse(row);
  return agentConversationResponseSchema.parse({
    conversation: {
      conversationId: f.conversation_id,
      introductionId: f.introduction_id,
      kind: f.conversation_kind,
      subject: plainOrNull(f.subject),
      reference: f.reference,
      campaignId: f.campaign_id,
      campaignTitle: f.campaign_title,
      campaignReference: f.campaign_reference,
      brandName: f.brand_name,
      creatorAlias: f.creator_alias,
      ownerAgentFirstName: f.owner_agent_first_name,
      agents: f.agent_account_ids.map((accountId, index) => ({
        accountId,
        firstName: f.agent_first_names[index] ?? null,
      })),
      state: f.state,
      openedAt: f.opened_at,
      lastActivityAt: f.last_activity_at,
      isParticipant: f.is_participant,
      readReasonRequired: f.read_reason_required,
      readSessionId: f.read_session_id,
      writeRefusal: f.write_refusal,
    },
  });
}

const activityRowSchema = z.strictObject({
  channel: z.string(),
  last_message_at: z.string().nullable(),
  unread_count: z.number().int().nullable(),
  awaiting_since: z.string().nullable(),
});

/** GET /v1/bo/conversations/:id/activity: per channel, dates and a participant's counts (D132). */
export async function readAgentConversationActivity(
  tx: Transaction,
  conversationId: string,
): Promise<AgentConversationActivityResponse> {
  const rows = await callReadAgentConversationActivity(tx, conversationId);
  return agentConversationActivityResponseSchema.parse({
    channels: rows.map((row) => {
      const a = activityRowSchema.parse(row);
      return {
        channel: a.channel,
        lastMessageAt: a.last_message_at,
        unreadCount: a.unread_count,
        awaitingSince: a.awaiting_since,
      };
    }),
  });
}

const messageRowSchema = z.strictObject({
  message_id: z.uuid(),
  kind: z.enum(["member", "system"]),
  author: z.enum(["self", "advertiser", "creator", "agent"]).nullable(),
  agent_first_name: z.string().nullable(),
  body: z.string().nullable(),
  system_event_code: z.string().nullable(),
  system_params: z.unknown(),
  created_at: z.string(),
});

const SYSTEM_PARAM_KEYS: Readonly<Record<string, keyof AgentSystemParams>> = {
  agent_id: "agentId",
  side: "side",
};

/** The parameters of a system message the backoffice renders, renamed; any other key is not served. */
function systemParamsOf(value: unknown): AgentSystemParams | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  const served: Record<string, string | null> = {};
  for (const [key, name] of Object.entries(SYSTEM_PARAM_KEYS)) {
    const entry = (value as Record<string, unknown>)[key];
    if (typeof entry === "string" || entry === null) {
      served[name] = entry;
    }
  }
  return served as AgentSystemParams;
}

/**
 * POST /v1/bo/conversations/:id/reads: ONE channel through the logged door. The caller runs it LAST in its
 * transaction and serves it after the commit (X3).
 */
export async function readLoggedChannel(
  tx: Transaction,
  conversationId: string,
  request: AgentReadPayload,
): Promise<AgentReadResponse> {
  const rows = await callReadConversation(tx, {
    conversationId,
    channel: request.channel,
    surface: request.surface,
    readSessionId: request.readSessionId,
    reason: request.reason ?? null,
    comment: request.comment ?? null,
    after: request.after ?? null,
    before: request.before ?? null,
    limit: request.limit ?? MESSAGE_PAGE_MAX,
  });
  return agentReadResponseSchema.parse({
    channel: request.channel,
    readSessionId: request.readSessionId,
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

const sendRowSchema = z.strictObject({
  outcome: z.enum(["sent", "replayed", "rate_limited"]),
  message_id: z.uuid().nullable(),
  created_at: z.string().nullable(),
  retry_after_seconds: z.number().int().nullable(),
});

export type AgentSendResult = {
  replayed: boolean;
  /** True when the send went despite an amount warning, recorded in base (RG165). */
  overridden: boolean;
  message: SentMessageResponse;
};

/** The amount warning of the send (amount-check.ts): the tokens, the account and the token sent back, if any. */
export type AgentAmountCheck = {
  tokens: WarningTokens;
  accountId: string;
  warningToken: string | undefined;
};

/**
 * POST /v1/bo/conversations/:id/messages. A cap reached is returned by the door, its refusal row and audit line
 * written: the caller commits first, then answers (the error is carried out as the transaction's result).
 */
export async function sendAgentMessage(
  tx: Transaction,
  conversationId: string,
  channel: string,
  body: string,
  idempotencyKey: string,
  amountCheck?: AgentAmountCheck,
): Promise<AgentSendResult | AgentMessageRateLimitedError> {
  // RG49, 17b: the agent's body is detected like a member's, never warned and never held back
  const detections = await detectAgentBody(tx, conversationId, body);
  const row = await callSendAgentMessage(
    tx,
    conversationId,
    channel,
    body,
    idempotencyKey,
    detections,
  );
  if (row === null) {
    throw new Error("send_agent_message returned nothing");
  }
  const parsed = sendRowSchema.parse(row);
  if (parsed.outcome === "rate_limited") {
    return new AgentMessageRateLimitedError(parsed.retry_after_seconds ?? 1);
  }
  const message = sentMessageResponseSchema.parse({
    messageId: parsed.message_id,
    createdAt: parsed.created_at,
  });
  const replayed = parsed.outcome === "replayed";
  // RG162 to RG165: once the door has written (its refusals and replays answer first), an amount a party confided
  // in private is a 409 that rolls this transaction back, unless its token is sent back; never a text nor an amount
  const overridden =
    !replayed && amountCheck !== undefined
      ? await checkAgentAmounts(
          tx,
          amountCheck.tokens,
          {
            accountId: amountCheck.accountId,
            conversationId,
            channel,
            body,
          },
          amountCheck.warningToken,
          message.messageId,
        )
      : false;
  return { replayed, overridden, message };
}
