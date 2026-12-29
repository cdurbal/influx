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
  // L4J: a concurrent opening of a direct exchange whose winner was closed before it could be read back
  "direct_exchange_retry",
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

/**
 * The two kinds of thread a member reads (L4J, 12 RG147): a thread of an introduction, or a direct exchange with
 * INFLUXX outside any campaign, which has no introduction, no reference, no campaign, no other party and no common
 * channel (its one channel is the member's own private one, 12 RG150).
 */
export const CONVERSATION_KINDS = ["introduction", "direct"] as const;
export const conversationKindSchema = z.enum(CONVERSATION_KINDS);
export type ConversationKind = z.infer<typeof conversationKindSchema>;

/**
 * The subject of a direct exchange: 3 to 80 characters once trimmed, judged by the base (12 RG148); the bound
 * above only keeps an absurd body out of the door. The subject is the member's own text: it is read back to him
 * and to the agents, and goes nowhere else (no e-mail, no register, no journal, no log line).
 */
export const DIRECT_SUBJECT_MIN_LENGTH = 3;
export const DIRECT_SUBJECT_MAX_LENGTH = 80;
export const SUBJECT_INVALID_ISSUE = "subject_invalid";
/** The refusal a write to the common channel of a direct exchange would meet (0448, EC-L4J-03-2). */
export const DIRECT_CHANNEL_FORBIDDEN = "direct_channel_forbidden";

/** One line of the list: only what the session's two channels hold (RG118, RG146). */
export const conversationSummarySchema = z.strictObject({
  conversationId: z.uuid(),
  // null for a direct exchange (no introduction)
  introductionId: z.uuid().nullable(),
  kind: conversationKindSchema,
  // the member's own subject of a direct exchange, null for an introduction
  subject: z.string().nullable(),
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
  introductionId: z.uuid().nullable(),
  kind: conversationKindSchema,
  subject: z.string().nullable(),
  reference: z.string().nullable(),
  campaignTitle: z.string().nullable(),
  revealedAt: z.iso.datetime().nullable(),
  otherPartyName: z.string().nullable(),
  ownerAgentFirstName: z.string().nullable(),
  agentFirstNames: z.array(z.string()),
  state: z.enum(CONVERSATION_STATES),
  privateChannel: z.enum(["advertiser_private", "creator_private"]),
  lastActivityAt: z.iso.datetime(),
  unreadCommon: z.number().int().min(0),
  unreadPrivate: z.number().int().min(0),
  commonWriteRefusal: z
    .enum([...WRITE_REFUSALS, DIRECT_CHANNEL_FORBIDDEN])
    .nullable(),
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

/** GET /v1/me/conversations/direct, 200: the direct exchange of the member not closed, or null (12 RG148). */
export const directExchangeResponseSchema = z.strictObject({
  conversationId: z.uuid().nullable(),
});
export type DirectExchangeResponse = z.infer<
  typeof directExchangeResponseSchema
>;

/** POST /v1/me/conversations/direct: « Écrire à INFLUXX », with its subject (the base trims and judges it). */
export const openDirectBodySchema = z.strictObject({
  subject: z.string().max(400),
});
export type OpenDirectPayload = z.infer<typeof openDirectBodySchema>;

/** POST /v1/me/conversations/direct, 201 when born, 200 when the exchange not closed is returned (nothing written). */
export const openDirectResponseSchema = z.strictObject({
  conversationId: z.uuid(),
  created: z.boolean(),
});
export type OpenDirectResponse = z.infer<typeof openDirectResponseSchema>;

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

// ---------------------------------------------------------------------------------------------------------
// Reports and blocks from a thread (L4H, docs/mvp/12 RG79 to RG89; 04 §5.7.1; jalons/l4h/modele.md §5, §6, §8).
// Through the doors of 0440 and nothing else. The person reported is never told that a report exists (RG83): no
// route of hers names one, and the answers she reads are those of a thread with none. A reporter learns that a
// report is `handled`, never the measure taken, the agent, nor the author of a reported agent message (RG84).
// ---------------------------------------------------------------------------------------------------------

/** The closed list of the reasons of a report (12 RG80); `autre` needs a comment. */
export const REPORT_REASON_CODES = [
  "contenu_deplace_ou_agressif",
  "tentative_de_sortie_de_plateforme",
  "soupcon_usurpation",
  "contenu_illicite",
  "autre",
] as const;
export const reportReasonCodeSchema = z.enum(REPORT_REASON_CODES);
export type ReportReasonCode = z.infer<typeof reportReasonCodeSchema>;

/** The reasons a party blocks for, and those INFLUXX alone may give (0440; the door filters by side). */
export const BLOCK_REASON_CODES = [
  "inappropriate_behaviour",
  "off_platform_request",
  "not_interested",
  "other",
  "policy_breach",
  "fraud_suspicion",
] as const;
export const blockReasonCodeSchema = z.enum(BLOCK_REASON_CODES);
export type BlockReasonCode = z.infer<typeof blockReasonCodeSchema>;

export const LIFT_REASON_CODES = [
  "resolved",
  "posed_in_error",
  "mediation_succeeded",
] as const;
export const liftReasonCodeSchema = z.enum(LIFT_REASON_CODES);
export type LiftReasonCode = z.infer<typeof liftReasonCodeSchema>;

/** The comment of a report or a block: trimmed and bounded (1 000 characters) by the base, plain text. */
const safetyCommentSchema = z.string().max(4000);

/** The issues of the 409 of a report or a block, on `id`: a closed list, each with its own sentence. */
export const SAFETY_CONFLICT_ISSUES = [
  "report_limit",
  "already_blocked",
  "not_blocked",
] as const;
export type SafetyConflictIssue = (typeof SAFETY_CONFLICT_ISSUES)[number];
/** The issues of a 400 on `comment` or `messageId` the base names. */
export const COMMENT_REQUIRED_ISSUE = "comment_required";
export const COMMENT_TOO_LONG_ISSUE = "comment_too_long";
export const REASON_INVALID_ISSUE = "reason_invalid";
export const REPORT_OWN_MESSAGE_ISSUE = "report_own_message";

/** POST /v1/me/conversations/:id/reports: the thread, or one member message of a channel the party reads. */
export const reportBodySchema = z.strictObject({
  messageId: z.uuid().optional(),
  reasonCode: reportReasonCodeSchema,
  comment: safetyCommentSchema.optional(),
});
export type ReportPayload = z.infer<typeof reportBodySchema>;

/**
 * 201: the confirmation of RG81 (the sentence, with the reminder that the thread is supervised, is the
 * screen's). Never an instant of examination, a measure nor a queue.
 */
export const reportCreatedResponseSchema = z.strictObject({
  reportId: z.uuid(),
  createdAt: z.iso.datetime(),
  state: z.literal("pending"),
});
export type ReportCreatedResponse = z.infer<typeof reportCreatedResponseSchema>;

export const reportStateSchema = z.enum(["pending", "handled"]);

/** One report of the session's own: handled or not, never the outcome (RG84). */
export const ownReportSchema = z.strictObject({
  reportId: z.uuid(),
  conversationId: z.uuid(),
  messageId: z.uuid().nullable(),
  reasonCode: reportReasonCodeSchema,
  state: reportStateSchema,
  createdAt: z.iso.datetime(),
  handledAt: z.iso.datetime().nullable(),
});
export type OwnReport = z.infer<typeof ownReportSchema>;

/** GET /v1/me/reports, 200: the 200 most recent, newest first. */
export const ownReportsResponseSchema = z.strictObject({
  reports: z.array(ownReportSchema),
});
export type OwnReportsResponse = z.infer<typeof ownReportsResponseSchema>;

/** POST /v1/me/conversations/:id/block: the reason of the side of the party; `other` needs a comment. */
export const blockBodySchema = z.strictObject({
  reasonCode: blockReasonCodeSchema,
  comment: safetyCommentSchema.optional(),
});
export type BlockPayload = z.infer<typeof blockBodySchema>;

/** 201: the pair is blocked; the party learns nothing else, nobody is told who nor why (RG86, RG87). */
export const blockCreatedResponseSchema = z.strictObject({
  createdAt: z.iso.datetime(),
});
export type BlockCreatedResponse = z.infer<typeof blockCreatedResponseSchema>;

/** POST /v1/me/conversations/:id/block/lift: 204, the party's own block only. */
export const liftBlockBodySchema = z.strictObject({
  liftReasonCode: liftReasonCodeSchema,
});
export type LiftBlockPayload = z.infer<typeof liftBlockBodySchema>;

/**
 * GET /v1/me/conversations/:id/block, 200: whether the pair is blocked, and whether the session may lift it.
 * A party never learns the side, the reason nor the date (modele §6).
 */
export const blockStateResponseSchema = z.strictObject({
  blocked: z.boolean(),
  liftAllowed: z.boolean(),
});
export type BlockStateResponse = z.infer<typeof blockStateResponseSchema>;

export const safetyReasonSchema = z.strictObject({
  code: z.string().min(1),
  commentRequired: z.boolean(),
});

/** GET /v1/me/safety-reasons, 200: the active reasons of each list for the session's side, in screen order. */
export const safetyReasonsResponseSchema = z.strictObject({
  report: z.array(safetyReasonSchema),
  block: z.array(safetyReasonSchema),
  lift: z.array(safetyReasonSchema),
});
export type SafetyReasonsResponse = z.infer<typeof safetyReasonsResponseSchema>;

/**
 * The agreement recap of a conversation of an introduction (L4J; 12 RG156 to RG161; l4j/modele.md §7), as a party
 * reads it: proposed by an agent in the common thread, never modified (the next one replaces it), agreed once by
 * each party on the one in force. An agreement in principle, never a contract: no amount, no rate, no signature.
 * - GET  /v1/me/conversations/:id/recaps                    the history, the one in force first;
 * - POST /v1/me/conversations/:id/recaps/:seq/agreement     the session's own agreement, on its own side (201);
 *   30 a minute per client address. A thread of another, a direct exchange and an unknown one: ONE 404 (T14).
 * The 409 on `id`: the conflicts of the thread (paused, blocked, closed, suspended) or those of RECAP_CONFLICT_ISSUES.
 */
export const RECAP_FIELD_MAX_LENGTH = 500;
export const RECAP_CONFLICT_ISSUES = [
  "recap_replaced",
  "already_agreed",
] as const;
export type RecapConflictIssue = (typeof RECAP_CONFLICT_ISSUES)[number];

/** The sides of an introduction a recap is agreed by. */
export const RECAP_SIDES = ["advertiser", "creator"] as const;

/** One recap, read by a party: the proposing agent by his first name alone, never an identifier. */
export const memberRecapSchema = z.strictObject({
  recapSeq: z.number().int().min(1),
  inForce: z.boolean(),
  deliverables: z.string(),
  schedule: z.string(),
  validation: z.string().nullable(),
  usageRights: z.string().nullable(),
  proposedByFirstName: z.string().nullable(),
  proposedAt: z.iso.datetime(),
  advertiserAgreedAt: z.iso.datetime().nullable(),
  creatorAgreedAt: z.iso.datetime().nullable(),
});
export type MemberRecap = z.infer<typeof memberRecapSchema>;

/** GET /v1/me/conversations/:id/recaps, 200: by rank descending, the one in force first. */
export const memberRecapsResponseSchema = z.strictObject({
  recaps: z.array(memberRecapSchema),
});
export type MemberRecapsResponse = z.infer<typeof memberRecapsResponseSchema>;

export const recapAgreementParamsSchema = z.strictObject({
  id: z.uuid(),
  seq: z.coerce.number().int().min(1).max(2_147_483_647),
});
export type RecapAgreementParams = z.infer<typeof recapAgreementParamsSchema>;

/** POST /v1/me/conversations/:id/recaps/:seq/agreement, 201: `agreedByBoth` once the second side agreed. */
export const recapAgreementResponseSchema = z.strictObject({
  recapSeq: z.number().int().min(1),
  side: z.enum(RECAP_SIDES),
  agreedAt: z.iso.datetime(),
  agreedByBoth: z.boolean(),
});
export type RecapAgreementResponse = z.infer<
  typeof recapAgreementResponseSchema
>;
