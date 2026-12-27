// Contract of the conversations of a member (docs/mvp/12 RG5 to RG7, RG28, RG35, RG39, RG40, RG51 to RG53,
// RG120, RG129, RG133; 03 C(18); 18 T14, T16; D45 to D48, D78; archives/jalons/l4f/modele.md §1, §2, §3, §7).
// Shared by apps/api and apps/web. Eight routes, a member session of a brand or a creator, the doors of 0433
// behind (nothing is computed here):
// - GET  /v1/me/conversations?before=            its conversations, 30 a page, most recent activity first;
// - GET  /v1/me/conversations/:id                the frame of a thread: header, state, per channel the
//                                                unread count and the refusal a write would meet;
// - GET  /v1/me/conversations/:id/messages?channel=&after=|before=&limit=
//                                                a channel's messages, in server order;
// - PUT  /v1/me/conversations/:id/read           the read cursor of a channel, forward only (204);
// - POST /v1/me/conversations/:id/messages       a message in a channel, 201, or 200 when the key replays;
// - GET  /v1/me/supervision-notice               the notice of the supervision in force: due or not, its text;
// - POST /v1/me/supervision-notice/acknowledgement  the acknowledgement of a version, once per account (204).
// The channel is a field of every call and has no default (RG120). A member reads two channels only: the
// common one and its own private one; the other party's aparté, a thread of another and an unknown thread
// all answer 404, in the same body (T14.3, T14.4). A message never carries the account id of its author
// (RG5 to RG7): `self`, `other_party`, or an agent by its first name. No e-mail, phone, amount, rate nor net
// anywhere (D46, D48, D78).
import { z } from "./zod.ts";

/** The channels a member names, always (12 RG120): the common one and the two apartés. */
export const MESSAGE_CHANNELS = [
  "common",
  "advertiser_private",
  "creator_private",
] as const;
export const messageChannelSchema = z.enum(MESSAGE_CHANNELS);
export type MessageChannel = z.infer<typeof messageChannelSchema>;

/** The states of a conversation a member reads (04 §5.7). */
export const CONVERSATION_STATES = [
  "open",
  "active",
  "paused",
  "closed",
  "archived",
] as const;

/** The refusals a write meets, the base's own names (0405, 0433 member_write_refusal). */
export const WRITE_REFUSALS = [
  "message_not_allowed",
  "conversation_not_writable",
  "account_suspended",
  "conversation_paused",
  "pair_blocked",
] as const;
export type WriteRefusal = (typeof WRITE_REFUSALS)[number];

/** The issues of a 409 on `id`, a closed list: each has its own sentence on the screen (RG39). */
export const CONVERSATION_CONFLICT_ISSUES = [
  "conversation_paused",
  "pair_blocked",
  "conversation_not_writable",
  "account_suspended",
  "notice_required",
] as const;
export type ConversationConflictIssue =
  (typeof CONVERSATION_CONFLICT_ISSUES)[number];

/** The issue of `body` the base refuses (empty once trimmed, over 10 000 characters; RG38). */
export const MESSAGE_BODY_INVALID_ISSUE = "body_invalid";
/** The issue of a cursor (`before`, `after`, `messageId`) that names no message of the channel. */
export const CURSOR_NOT_FOUND_ISSUE = "cursor_not_found";
/** The issue of a page key that cannot be read, or of both `after` and `before` given. */
export const PAGE_KEY_INVALID_ISSUE = "page_key_invalid";
/** The path of the seconds a 429 asks to wait, besides its `Retry-After` header (modele §7). */
export const RETRY_AFTER_DETAIL_PATH = "retryAfterSeconds";

/** The page size of the list (modele §2) and the bounds of a thread's page. */
export const CONVERSATION_PAGE_SIZE = 30;
export const MESSAGE_PAGE_MAX = 50;

export const conversationParamsSchema = z.strictObject({ id: z.uuid() });
export type ConversationParams = z.infer<typeof conversationParamsSchema>;

/** The page key of the list: opaque to the client, handed back as it came. */
const pageCursorSchema = z
  .string()
  .max(200)
  .regex(/^[A-Za-z0-9_-]+$/);

export const conversationListQuerySchema = z.strictObject({
  before: pageCursorSchema.optional(),
});
export type ConversationListQuery = z.infer<typeof conversationListQuerySchema>;

export const messagesQuerySchema = z.strictObject({
  channel: messageChannelSchema,
  after: z.uuid().optional(),
  before: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(MESSAGE_PAGE_MAX).optional(),
});
export type MessagesQuery = z.infer<typeof messagesQuerySchema>;

export const readCursorBodySchema = z.strictObject({
  channel: messageChannelSchema,
  messageId: z.uuid(),
});
export type ReadCursorPayload = z.infer<typeof readCursorBodySchema>;

/** The text is trimmed and judged by the base: 1 to 10 000 characters (RG38). */
export const sendMessageBodySchema = z.strictObject({
  channel: messageChannelSchema,
  body: z.string(),
  idempotencyKey: z.uuid(),
});
export type SendMessagePayload = z.infer<typeof sendMessageBodySchema>;

/**
 * A member's send: the same body, and the token of a contact warning once it was given (L4H, l4h/modele.md
 * §2). The token only proves the warning; the detection is the server's, never the client's.
 */
export const sendMemberMessageBodySchema = sendMessageBodySchema.extend({
  warningToken: z.string().min(1).max(400).optional(),
});
export type SendMemberMessagePayload = z.infer<
  typeof sendMemberMessageBodySchema
>;

/**
 * The 409 of a body that holds contact details (12 RG42, RG43), in the details of the error envelope:
 * `{path: "body", issue: "contact_warning"}`, one `{path: "detections.<n>", issue: "<type>:<start>:<end>"}` per
 * passage (UTF-16 units of the body as sent, never the text), and `{path: "warningToken", issue: <token>}`
 * to send back with the same body to send it anyway.
 */
export const CONTACT_WARNING_ISSUE = "contact_warning";
export const CONTACT_WARNING_BODY_PATH = "body";
export const CONTACT_WARNING_TOKEN_PATH = "warningToken";
export const CONTACT_WARNING_DETECTION_PATH_PREFIX = "detections.";

/** One line of the list: only what the session's two channels hold (RG118, RG146). */
export const conversationSummarySchema = z.strictObject({
  conversationId: z.uuid(),
  introductionId: z.uuid(),
  reference: z.string().nullable(),
  campaignTitle: z.string().nullable(),
  otherPartyName: z.string().nullable(),
  state: z.enum(CONVERSATION_STATES),
  lastActivityAt: z.iso.datetime(),
  unreadCommon: z.number().int().min(0),
  unreadPrivate: z.number().int().min(0),
});
export type ConversationSummary = z.infer<typeof conversationSummarySchema>;

/** GET /v1/me/conversations, 200; `nextBefore` is null on the last page. */
export const conversationListResponseSchema = z.strictObject({
  conversations: z.array(conversationSummarySchema),
  nextBefore: pageCursorSchema.nullable(),
});
export type ConversationListResponse = z.infer<
  typeof conversationListResponseSchema
>;

/** The frame of a thread (12 RG28, RG53, RG129, RG133). */
export const conversationFrameSchema = z.strictObject({
  conversationId: z.uuid(),
  introductionId: z.uuid(),
  reference: z.string().nullable(),
  campaignTitle: z.string().nullable(),
  revealedAt: z.iso.datetime(),
  otherPartyName: z.string().nullable(),
  ownerAgentFirstName: z.string().nullable(),
  agentFirstNames: z.array(z.string()),
  state: z.enum(CONVERSATION_STATES),
  privateChannel: z.enum(["advertiser_private", "creator_private"]),
  lastActivityAt: z.iso.datetime(),
  unreadCommon: z.number().int().min(0),
  unreadPrivate: z.number().int().min(0),
  commonWriteRefusal: z.enum(WRITE_REFUSALS).nullable(),
  privateWriteRefusal: z.enum(WRITE_REFUSALS).nullable(),
  otherPartyReadMessageId: z.uuid().nullable(),
  noticeRequired: z.boolean(),
});
export type ConversationFrame = z.infer<typeof conversationFrameSchema>;

/** GET /v1/me/conversations/:id, 200. */
export const conversationResponseSchema = z.strictObject({
  conversation: conversationFrameSchema,
});
export type ConversationResponse = z.infer<typeof conversationResponseSchema>;

/**
 * The parameters of a system message a screen may name: the first names of agents, never an identifier
 * (EC-L4F-01-7). A key the screens do not render yet is not served.
 */
export const systemParamsSchema = z.strictObject({
  agentFirstName: z.string().nullable().optional(),
  fromAgentFirstName: z.string().nullable().optional(),
  toAgentFirstName: z.string().nullable().optional(),
});
export type SystemParams = z.infer<typeof systemParamsSchema>;

/** A message of a thread: its author as `self`, `other_party` or `agent` (first name), never an id. */
export const threadMessageSchema = z.strictObject({
  messageId: z.uuid(),
  kind: z.enum(["member", "system"]),
  author: z.enum(["self", "other_party", "agent"]).nullable(),
  agentFirstName: z.string().nullable(),
  body: z.string().nullable(),
  systemEventCode: z.string().nullable(),
  systemParams: systemParamsSchema.nullable(),
  createdAt: z.iso.datetime(),
});
export type ThreadMessage = z.infer<typeof threadMessageSchema>;

/** GET /v1/me/conversations/:id/messages, 200: in server order, oldest first. */
export const messagesResponseSchema = z.strictObject({
  channel: messageChannelSchema,
  messages: z.array(threadMessageSchema),
});
export type MessagesResponse = z.infer<typeof messagesResponseSchema>;

/** POST /v1/me/conversations/:id/messages, 201 (200 when the key of the channel replays). */
export const sentMessageResponseSchema = z.strictObject({
  messageId: z.uuid(),
  createdAt: z.iso.datetime(),
});
export type SentMessageResponse = z.infer<typeof sentMessageResponseSchema>;

/** The issue of `versionId` when the version is not the one in force (or not a supervision notice). */
export const NOTICE_VERSION_NOT_IN_FORCE_ISSUE = "notice_version_not_in_force";

/**
 * The text of the supervision notice in force, in the member's language (English otherwise): the version's
 * id, label and language, its content as the published file holds it (12 RG103, RG141, D112). No row
 * of an acknowledgement, no hash, no other account.
 */
export const supervisionNoticeVersionSchema = z.strictObject({
  versionId: z.uuid(),
  label: z.string().min(1),
  locale: z.enum(["fr", "en"]),
  content: z.string().min(1),
});
export type SupervisionNoticeVersion = z.infer<
  typeof supervisionNoticeVersionSchema
>;

/**
 * GET /v1/me/supervision-notice, 200: `required` says whether the screen is due before the first message
 * (no acknowledgement of the version in force by this account, 12 RG104); `version` is null while none is
 * in force, and then nothing is due.
 */
export const supervisionNoticeResponseSchema = z.strictObject({
  required: z.boolean(),
  version: supervisionNoticeVersionSchema.nullable(),
});
export type SupervisionNoticeResponse = z.infer<
  typeof supervisionNoticeResponseSchema
>;

/** POST /v1/me/supervision-notice/acknowledgement: no checkbox, no refusal, only the version read. */
export const acknowledgeNoticeBodySchema = z.strictObject({
  versionId: z.uuid(),
});
export type AcknowledgeNoticePayload = z.infer<
  typeof acknowledgeNoticeBodySchema
>;
