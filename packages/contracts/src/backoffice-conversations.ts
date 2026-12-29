// Contract of the conversations of an INFLUXX agent (docs/mvp/12 RG53 to RG57, RG120, RG153 to RG155; 03 §5 X1, X2;
// 18 T5, T14, T16; D45 to D48, D78, D132; archives/jalons/l4g/modele.md §1 to §3, §7). Shared by apps/api and apps/backoffice.
// Backoffice surface, agent or administrator in aal2:
// - GET  /v1/bo/conversations?q=&awaitingReply=&before=   the threads where the session is an active agent participant,
//                                                         30 a page, never an excerpt of a message;
// - GET  /v1/bo/conversations/:id                         the frame: any agent, not logged, a fresh `readSessionId`;
// - GET  /v1/bo/conversations/:id/activity                per channel, the date of the last message (D132 polling);
// - POST /v1/bo/conversations/:id/reads                   ONE channel, read through the logged door (0435): the reason
//                                                         is asked of a non-participant before any message;
// - POST /v1/bo/conversations/:id/messages                {channel, body, idempotencyKey}: 201, 200 when it replays;
// - POST /v1/bo/conversations/:id/{pause,close,reopen}    {reason, comment?}: the gesture, a typed reason (modele §4);
// - POST /v1/bo/conversations/:id/{resume,archive}        no body;
// - POST /v1/bo/conversations/:id/agents                  {agentAccountId, reason, comment?}: an agent joins (201);
// - GET  /v1/bo/conversation-reads?agentAccountId=&conversationId=&before=&limit=
//                                                         the reading log: an administrator every line, an agent his own;
// - GET  /v1/bo/conversation-reads/ranking                the X4 ranking over 7 days, an administrator alone.
// A consultation of the log or of the ranking is itself journaled and the answer says so (12 RG59, 15 RG23).
// The channel is a field of every read and send and has no default (D47, RG120). A message names its author by its
// side (`advertiser`, `creator`), `agent` with a first name, or `self`; never an e-mail, a phone, an amount, a rate
// nor a net (D46, D48, D78). Every object is closed (strict).
import { z } from "./zod.ts";
import {
  CONVERSATION_STATES,
  MESSAGE_PAGE_MAX,
  RECAP_FIELD_MAX_LENGTH,
  conversationKindSchema,
  messageChannelSchema,
  sendMessageBodySchema,
} from "./conversations.ts";

const instantSchema = z.iso.datetime();

/** The screens a logged read starts from (0435 messaging.access_surface): named by the caller, no default. */
export const ACCESS_SURFACES = [
  "backoffice_conversations",
  "backoffice_introduction",
  "backoffice_account",
  "backoffice_deal",
  "backoffice_reports",
] as const;
export const accessSurfaceSchema = z.enum(ACCESS_SURFACES);
export type AccessSurface = z.infer<typeof accessSurfaceSchema>;

/**
 * The reasons of 04 `messaging.access_reasons` as of 0435: data in the base, which alone judges a reason (an
 * inactive one, a participant's one given by a non-participant: 400 `reason_not_allowed`). Listed for the screens.
 */
export const ACCESS_REASON_CODES = [
  "suivi_de_l_affaire",
  "continuite_de_service",
  "reprise_de_dossier",
  "instruction_signalement",
  "litige_ou_contestation",
  "controle_qualite",
  "demande_rgpd",
  "incident_de_securite",
  "autre",
] as const;

/** The comment of a read, kept trimmed by the base, 1 000 characters at most (EC-L4G-01-5). */
export const ACCESS_COMMENT_MAX_LENGTH = 1000;
/** The search of the list: trimmed by the base, 100 characters at most (0436 query_invalid). */
export const AGENT_CONVERSATION_QUERY_MAX_LENGTH = 100;

/** The issues of a 400 of a read the base refuses (modele §7), each on its path. */
export const READ_REASON_NOT_ALLOWED_ISSUE = "reason_not_allowed";
export const READ_COMMENT_REQUIRED_ISSUE = "comment_required";
export const READ_SESSION_MISMATCH_ISSUE = "read_session_mismatch";

/** The issues of a 409 on `id` (modele §7): a state the screen reads and says. */
export const AGENT_CONVERSATION_CONFLICT_ISSUES = [
  "reason_required",
  "not_participant",
  "conversation_not_writable",
  // the gestures (0437): the state a gesture leaves is no longer the thread's (the loser of a concurrent gesture),
  // a reopening refused after `compte_supprime`, an agent already taking part
  "state_changed",
  "reopen_forbidden",
  "already_participant",
  // L4J (0447): the direct exchange doors. `already_taken` the loser of a concurrent take, `entry_closed` a take of an
  // exchange no longer waiting, `account_not_active` an opening for an account the member no longer holds,
  // `direct_exchange_open` a reopening while the member has another not closed, `direct_exchange_retry` the winner of a
  // concurrent opening closed before it could be read back
  "already_taken",
  "entry_closed",
  "account_not_active",
  "direct_exchange_open",
  "direct_exchange_retry",
  // L4J (0451): a recap proposed on a paused thread; the recaps read by a non-participant without a logged read of
  // the common thread
  "conversation_paused",
  "read_log_required",
] as const;
export type AgentConversationConflictIssue =
  (typeof AGENT_CONVERSATION_CONFLICT_ISSUES)[number];

/** The refusal an agent's message would meet (0436 read_agent_conversation.write_refusal). */
export const AGENT_WRITE_REFUSALS = [
  "not_participant",
  "conversation_not_writable",
] as const;

/** Who wrote the last message of a channel, from the session's point of view (0436 agent_channel_metadata). */
export const AGENT_MESSAGE_AUTHORS = [
  "self",
  "agent",
  "advertiser",
  "creator",
] as const;

/** The page key of the list: opaque to the client, handed back as it came. */
const pageCursorSchema = z
  .string()
  .max(200)
  .regex(/^[A-Za-z0-9_-]+$/);

export const agentConversationListQuerySchema = z.strictObject({
  q: z.string().max(200).optional(),
  awaitingReply: z.enum(["true", "false"]).optional(),
  before: pageCursorSchema.optional(),
});
export type AgentConversationListQuery = z.infer<
  typeof agentConversationListQuerySchema
>;

/** The unread messages of a line, by space in the selector's order (brand, with three, creator). */
const unreadBySpaceSchema = z.strictObject({
  advertiserPrivate: z.number().int().min(0),
  common: z.number().int().min(0),
  creatorPrivate: z.number().int().min(0),
});

/** The last message of a thread: its date, channel and author, never its text (RG154). */
const lastMessageSchema = z.strictObject({
  at: instantSchema,
  channel: messageChannelSchema,
  author: z.enum(AGENT_MESSAGE_AUTHORS).nullable(),
  agentFirstName: z.string().nullable(),
});

export const agentConversationSummarySchema = z.strictObject({
  conversationId: z.uuid(),
  // null for a direct exchange (no introduction)
  introductionId: z.uuid().nullable(),
  kind: conversationKindSchema,
  // the member's own subject of a direct exchange, plain text, null for an introduction
  subject: z.string().nullable(),
  // a direct exchange without a word of the member for the dormancy delay (AL77), null for an introduction
  dormant: z.boolean().nullable(),
  reference: z.string().nullable(),
  campaignId: z.uuid().nullable(),
  campaignTitle: z.string().nullable(),
  campaignReference: z.string().nullable(),
  brandName: z.string().nullable(),
  creatorAlias: z.string().nullable(),
  state: z.enum(CONVERSATION_STATES),
  lastActivityAt: instantSchema,
  lastMessage: lastMessageSchema.nullable(),
  unread: unreadBySpaceSchema,
  awaitingReply: z.boolean(),
  awaitingSince: instantSchema.nullable(),
});
export type AgentConversationSummary = z.infer<
  typeof agentConversationSummarySchema
>;

/** GET /v1/bo/conversations, 200; `nextBefore` is null on the last page. */
export const agentConversationListResponseSchema = z.strictObject({
  conversations: z.array(agentConversationSummarySchema),
  nextBefore: pageCursorSchema.nullable(),
});
export type AgentConversationListResponse = z.infer<
  typeof agentConversationListResponseSchema
>;

/** The frame of a thread for any agent: not logged, no message, a fresh read session (modele §2). */
export const agentConversationFrameSchema = z.strictObject({
  conversationId: z.uuid(),
  introductionId: z.uuid().nullable(),
  kind: conversationKindSchema,
  subject: z.string().nullable(),
  reference: z.string().nullable(),
  campaignId: z.uuid().nullable(),
  campaignTitle: z.string().nullable(),
  campaignReference: z.string().nullable(),
  brandName: z.string().nullable(),
  creatorAlias: z.string().nullable(),
  ownerAgentFirstName: z.string().nullable(),
  agents: z.array(
    z.strictObject({
      accountId: z.uuid(),
      firstName: z.string().nullable(),
    }),
  ),
  state: z.enum(CONVERSATION_STATES),
  openedAt: instantSchema,
  lastActivityAt: instantSchema,
  isParticipant: z.boolean(),
  readReasonRequired: z.boolean(),
  readSessionId: z.uuid(),
  writeRefusal: z.enum(AGENT_WRITE_REFUSALS).nullable(),
});
export type AgentConversationFrame = z.infer<
  typeof agentConversationFrameSchema
>;

/** GET /v1/bo/conversations/:id, 200. */
export const agentConversationResponseSchema = z.strictObject({
  conversation: agentConversationFrameSchema,
});
export type AgentConversationResponse = z.infer<
  typeof agentConversationResponseSchema
>;

/** GET /v1/bo/conversations/:id/activity, 200: three channels in the selector's order; counts are a participant's. */
export const agentConversationActivityResponseSchema = z.strictObject({
  channels: z.array(
    z.strictObject({
      channel: messageChannelSchema,
      lastMessageAt: instantSchema.nullable(),
      unreadCount: z.number().int().min(0).nullable(),
      awaitingSince: instantSchema.nullable(),
    }),
  ),
});
export type AgentConversationActivityResponse = z.infer<
  typeof agentConversationActivityResponseSchema
>;

/**
 * POST /v1/bo/conversations/:id/reads: ONE channel, the screen it starts from, the read session of the frame; a
 * reason (and its comment for `autre`) for a non-participant, the base judges it; `after` or `before` a message.
 */
export const agentReadBodySchema = z.strictObject({
  channel: messageChannelSchema,
  surface: accessSurfaceSchema,
  readSessionId: z.uuid(),
  reason: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-z_]+$/)
    .optional(),
  comment: z.string().max(ACCESS_COMMENT_MAX_LENGTH).optional(),
  after: z.uuid().optional(),
  before: z.uuid().optional(),
  limit: z.number().int().min(1).max(MESSAGE_PAGE_MAX).optional(),
});
export type AgentReadPayload = z.infer<typeof agentReadBodySchema>;

/** The parameters of a system message the backoffice renders; any other key is not served. */
export const agentSystemParamsSchema = z.strictObject({
  agentId: z.uuid().nullable().optional(),
  side: z.enum(["advertiser", "creator"]).nullable().optional(),
});
export type AgentSystemParams = z.infer<typeof agentSystemParamsSchema>;

/** A message as the logged door serves it: its author by side, an agent by first name, never an account id. */
export const agentThreadMessageSchema = z.strictObject({
  messageId: z.uuid(),
  kind: z.enum(["member", "system"]),
  author: z.enum(["self", "advertiser", "creator", "agent"]).nullable(),
  agentFirstName: z.string().nullable(),
  body: z.string().nullable(),
  systemEventCode: z.string().nullable(),
  systemParams: agentSystemParamsSchema.nullable(),
  createdAt: instantSchema,
});
export type AgentThreadMessage = z.infer<typeof agentThreadMessageSchema>;

/** POST /v1/bo/conversations/:id/reads, 200: the channel read, in server order, oldest first. */
export const agentReadResponseSchema = z.strictObject({
  channel: messageChannelSchema,
  readSessionId: z.uuid(),
  messages: z.array(agentThreadMessageSchema),
});
export type AgentReadResponse = z.infer<typeof agentReadResponseSchema>;

// ---------------------------------------------------------------------------------------------
// Gestures on a thread and the addition of an agent (0437; archives/jalons/l4g/modele.md §4)
// ---------------------------------------------------------------------------------------------

/** A reason code of a gesture (pause, closure, reopening, addition): data of the base, which alone judges it. */
const gestureReasonSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z_]+$/);

/** The comment of a gesture: trimmed by the base, required for `autre`, 1 000 characters at most, never served. */
const gestureCommentSchema = z.string().max(ACCESS_COMMENT_MAX_LENGTH);

/** POST …/:id/{pause,close,reopen}: a typed reason, a comment when the reason asks for one. */
export const agentGestureBodySchema = z.strictObject({
  reason: gestureReasonSchema,
  comment: gestureCommentSchema.optional(),
});
export type AgentGesturePayload = z.infer<typeof agentGestureBodySchema>;

/** POST …/:id/{pause,resume,close,reopen,archive}, 200: the state the thread is in and when it changed. */
export const agentGestureResponseSchema = z.strictObject({
  state: z.enum(CONVERSATION_STATES),
  changedAt: instantSchema,
});
export type AgentGestureResponse = z.infer<typeof agentGestureResponseSchema>;

/** POST …/:id/agents: the account to add, a typed reason (`autre` with its comment). */
export const addAgentBodySchema = z.strictObject({
  agentAccountId: z.uuid(),
  reason: gestureReasonSchema,
  comment: gestureCommentSchema.optional(),
});
export type AddAgentPayload = z.infer<typeof addAgentBodySchema>;

/** POST …/:id/agents, 201. */
export const addAgentResponseSchema = z.strictObject({
  agentAccountId: z.uuid(),
  joinedAt: instantSchema,
});
export type AddAgentResponse = z.infer<typeof addAgentResponseSchema>;

// ---------------------------------------------------------------------------------------------
// The reading log and the X4 ranking (0438; archives/jalons/l4g/modele.md §5)
// ---------------------------------------------------------------------------------------------

/** The lines of a page of the log: 50 by default, 100 at most (0438 limit_invalid). */
export const READ_LOG_PAGE_DEFAULT = 50;
export const READ_LOG_PAGE_MAX = 100;
/** The window of the ranking, in days (12 RG60: a week). */
export const READ_RANKING_WINDOW_DAYS = 7;

/** The page key of the log: the id of the last line, as digits (a bigint, never a number). */
const logCursorSchema = z
  .string()
  .max(19)
  .regex(/^[1-9][0-9]*$/);

/** GET /v1/bo/conversation-reads: filters an administrator uses; an agent's own filter is his account alone. */
export const readLogQuerySchema = z.strictObject({
  agentAccountId: z.uuid().optional(),
  conversationId: z.uuid().optional(),
  before: logCursorSchema.optional(),
  limit: z.coerce.number().int().min(1).max(READ_LOG_PAGE_MAX).optional(),
});
export type ReadLogQuery = z.infer<typeof readLogQuerySchema>;

/** One line of the log: who, when, which thread and channel, why, the screen, the page; never a text (T5.4). */
export const readLogEntrySchema = z.strictObject({
  id: logCursorSchema,
  accessedAt: instantSchema,
  agentAccountId: z.uuid(),
  agentRole: z.enum(["agent", "admin"]),
  agentFirstName: z.string().nullable(),
  conversationId: z.uuid(),
  channel: messageChannelSchema,
  wasParticipant: z.boolean(),
  reason: z.string(),
  reasonComment: z.string().nullable(),
  readSessionId: z.uuid(),
  surface: accessSurfaceSchema,
  requestId: z.string().nullable(),
  pageLimit: z.number().int().min(0),
  messageCount: z.number().int().min(0),
});
export type ReadLogEntry = z.infer<typeof readLogEntrySchema>;

/** GET /v1/bo/conversation-reads, 200: newest first; the consultation is journaled and the answer says so. */
export const readLogResponseSchema = z.strictObject({
  entries: z.array(readLogEntrySchema),
  nextBefore: logCursorSchema.nullable(),
  scope: z.enum(["all", "own"]),
  consultationLogged: z.literal(true),
});
export type ReadLogResponse = z.infer<typeof readLogResponseSchema>;

/** The reasons of the reads of a window: how many reads each, by code, in code order (a list, not a keyed map). */
const reasonCountsSchema = z.array(
  z.strictObject({ reason: z.string(), count: z.number().int().min(0) }),
);

/** One agent of the X4 ranking (15 RG23; 12 RG134): conversations, sessions and pages; the apartés read outside. */
export const readRankingEntrySchema = z.strictObject({
  agentAccountId: z.uuid(),
  agentFirstName: z.string().nullable(),
  distinctConversations: z.number().int().min(0),
  readSessions: z.number().int().min(0),
  pageReads: z.number().int().min(0),
  nonParticipantConversations: z.number().int().min(0),
  privateNonParticipantConversations: z.number().int().min(0),
  privateNonParticipantReads: z.number().int().min(0),
  reasons: reasonCountsSchema,
  privateNonParticipantReasons: reasonCountsSchema,
  lastAccessedAt: instantSchema,
});
export type ReadRankingEntry = z.infer<typeof readRankingEntrySchema>;

/** GET /v1/bo/conversation-reads/ranking, 200: an administrator alone, 7 days; itself journaled. */
export const readRankingResponseSchema = z.strictObject({
  windowDays: z.literal(READ_RANKING_WINDOW_DAYS),
  agents: z.array(readRankingEntrySchema),
  consultationLogged: z.literal(true),
});
export type ReadRankingResponse = z.infer<typeof readRankingResponseSchema>;

// ---------------------------------------------------------------------------------------------------------------------
// L4J: the direct exchange with INFLUXX (docs/mvp/12 RG147 to RG150; 15 file 16; 18 T5, T14, T15; jalons/l4j/modele.md §8)
// ---------------------------------------------------------------------------------------------------------------------

/** The queue 16 of the backoffice: « Messages sans commercial » (15 file 16). */
export const DIRECT_QUEUE = 16;

/** POST /v1/bo/accounts/:id/direct-exchange: an agent opens, for an active member account, with a subject. */
export const openDirectFromAccountBodySchema = z.strictObject({
  subject: z.string().max(400),
});
export type OpenDirectFromAccountPayload = z.infer<
  typeof openDirectFromAccountBodySchema
>;

export const accountParamsSchema = z.strictObject({ id: z.uuid() });
export type AccountParams = z.infer<typeof accountParamsSchema>;

/** 201 when born, 200 when the exchange not closed of the account is returned (nothing written). */
export const openDirectFromAccountResponseSchema = z.strictObject({
  conversationId: z.uuid(),
  created: z.boolean(),
});
export type OpenDirectFromAccountResponse = z.infer<
  typeof openDirectFromAccountResponseSchema
>;

/** One entry of queue 16: a direct exchange nobody owns (or whose owner left), with its delays. */
export const directQueueRowSchema = z.strictObject({
  conversationId: z.uuid(),
  memberAccountId: z.uuid(),
  memberRole: z.enum(["advertiser", "creator"]),
  // the member's own words, served as plain text (bidirectional controls removed)
  subject: z.string().nullable(),
  state: z.enum(CONVERSATION_STATES),
  openedAt: instantSchema,
  previousOwnerAgentId: z.uuid().nullable(),
  awaitingReply: z.boolean(),
  waitingSince: instantSchema.nullable(),
  claimDueAt: instantSchema.nullable(),
  lastMessageAt: instantSchema.nullable(),
  dormant: z.boolean(),
});
export type DirectQueueRow = z.infer<typeof directQueueRowSchema>;

/** The counters of the queue (15 file 16): a counter of an inactive alert definition is null. */
export const directQueueCountersSchema = z.strictObject({
  queue: z.literal(DIRECT_QUEUE),
  pending: z.number().int().min(0),
  oldestWaitingSince: instantSchema.nullable(),
  awaitingReply: z.number().int().min(0),
  // null while the alert definition (AL1) is inactive
  neverClaimed: z.number().int().min(0).nullable(),
  neverClaimedSince: instantSchema.nullable(),
  // null while the alert definition (AL77) is inactive
  dormant: z.number().int().min(0).nullable(),
  policy: z.strictObject({
    claimTargetMinutes: z.number().int().nullable(),
    decisionMinutes: z.number().int().nullable(),
  }),
});
export type DirectQueueCounters = z.infer<typeof directQueueCountersSchema>;

/** GET /v1/bo/direct-queue, 200. */
export const directQueueResponseSchema = z.strictObject({
  asOf: instantSchema,
  counters: directQueueCountersSchema,
  items: z.array(directQueueRowSchema),
});
export type DirectQueueResponse = z.infer<typeof directQueueResponseSchema>;

export const directQueueParamsSchema = z.strictObject({
  conversationId: z.uuid(),
});
export type DirectQueueParams = z.infer<typeof directQueueParamsSchema>;

/** POST /v1/bo/direct-queue/:conversationId/take, 200: the caller owns the exchange (exclusive; the loser reads a 409). */
export const takeDirectExchangeResponseSchema = z.strictObject({
  conversationId: z.uuid(),
  ownerAssignedAt: instantSchema,
});
export type TakeDirectExchangeResponse = z.infer<
  typeof takeDirectExchangeResponseSchema
>;

/**
 * An agent's send (L4J; 12 RG162 to RG166; l4j/modele.md §6): the body of a member's send, and the token of an amount
 * warning once it was given. Before the send leaves, the server looks for an amount of the body that a party
 * confided in its own aparté, unread by the readers of the channel: if one is found and no valid token is sent
 * back, the answer is a 409 `conflict` whose details are `{path: "body", issue: "amount_warning"}`, one
 * `{path: "party", issue: "advertiser" | "creator"}` per party, and `{path: "amountWarningToken", issue: <token>}`;
 * NOTHING is written. The same body with that token is sent (« Envoyer quand même ») and the register keeps
 * `amount_warning.overridden` (agent, conversation, channel), never the amount. Neither the amount nor the text of
 * the aparté is ever served. An agent is never warned of a contact detail (17b): the detections go through.
 */
export const AMOUNT_WARNING_ISSUE = "amount_warning";
export const AMOUNT_WARNING_BODY_PATH = "body";
export const AMOUNT_WARNING_PARTY_PATH = "party";
export const AMOUNT_WARNING_TOKEN_PATH = "amountWarningToken";
export const AMOUNT_WARNING_PARTIES = ["advertiser", "creator"] as const;
export type AmountWarningParty = (typeof AMOUNT_WARNING_PARTIES)[number];

export const sendAgentMessageBodySchema = sendMessageBodySchema.extend({
  amountWarningToken: z.string().min(1).max(400).optional(),
});
export type SendAgentMessagePayload = z.infer<
  typeof sendAgentMessageBodySchema
>;

/**
 * The agreement recap of a conversation of an introduction (L4J; 12 RG156 to RG161; l4j/modele.md §7, §8):
 * - GET  /v1/bo/conversations/:id/recaps?readSessionId=   the history, the one in force first: an active agent
 *        participant, or another agent with the read session of his logged read of the common thread (409
 *        `read_log_required` otherwise);
 * - POST /v1/bo/conversations/:id/recaps                  an active agent participant proposes, in the common thread
 *        of an introduction open or active (201; 10 a minute); `deliverables` and `schedule` required, the four
 *        texts 500 characters at most once trimmed (400 `recap_invalid` on `recap`); a field holding an amount: 422
 *        `amount_forbidden` on its path with the issue RECAP_AMOUNT_FORBIDDEN_LABEL; a contact detail: 422
 *        `contact_forbidden` on its path; a direct exchange: 400 `recap_not_applicable` on `id`;
 * - GET  /v1/bo/conversations/:id/recap-draft             the prefill of a proposal from the campaign's published
 *        version: deliverables, dates, review delay, usage rights; never a budget nor a currency (D48, D78).
 * A recap is never modified: the next one replaces it. An agent never agrees.
 */
export const RECAP_INVALID_ISSUE = "recap_invalid";
export const RECAP_NOT_APPLICABLE_ISSUE = "recap_not_applicable";
/** The label of 12 RG157, the issue of a field refused for an amount: « La rémunération se voit en privé avec INFLUXX. » */
export const RECAP_AMOUNT_FORBIDDEN_LABEL =
  "bo.conversation.recap.amountForbidden";
/** The issue of a field refused for a contact detail. */
export const RECAP_CONTACT_FORBIDDEN_ISSUE = "contact_forbidden";
/** The four texts of a recap, as the request names them (the paths of a refusal). */
export const RECAP_FIELDS = [
  "deliverables",
  "schedule",
  "validation",
  "usageRights",
] as const;
export type RecapField = (typeof RECAP_FIELDS)[number];

const recapTextSchema = z.string().max(RECAP_FIELD_MAX_LENGTH);

export const proposeRecapBodySchema = z.strictObject({
  deliverables: recapTextSchema,
  schedule: recapTextSchema,
  validation: recapTextSchema.nullable().optional(),
  usageRights: recapTextSchema.nullable().optional(),
});
export type ProposeRecapPayload = z.infer<typeof proposeRecapBodySchema>;

/** POST /v1/bo/conversations/:id/recaps, 201: the rank of the recap, now in force. */
export const proposeRecapResponseSchema = z.strictObject({
  recapSeq: z.number().int().min(1),
  proposedAt: instantSchema,
});
export type ProposeRecapResponse = z.infer<typeof proposeRecapResponseSchema>;

export const agentRecapsQuerySchema = z.strictObject({
  readSessionId: z.uuid().optional(),
});
export type AgentRecapsQuery = z.infer<typeof agentRecapsQuerySchema>;

/** One recap, read by an agent: the proposing agent's account and first name. */
export const agentRecapSchema = z.strictObject({
  recapSeq: z.number().int().min(1),
  inForce: z.boolean(),
  deliverables: z.string(),
  schedule: z.string(),
  validation: z.string().nullable(),
  usageRights: z.string().nullable(),
  proposedByAccountId: z.uuid(),
  proposedByFirstName: z.string().nullable(),
  proposedAt: instantSchema,
  advertiserAgreedAt: instantSchema.nullable(),
  creatorAgreedAt: instantSchema.nullable(),
});
export type AgentRecap = z.infer<typeof agentRecapSchema>;

/** GET /v1/bo/conversations/:id/recaps, 200: by rank descending, the one in force first. */
export const agentRecapsResponseSchema = z.strictObject({
  recaps: z.array(agentRecapSchema),
});
export type AgentRecapsResponse = z.infer<typeof agentRecapsResponseSchema>;

export const recapDraftDeliverableSchema = z.strictObject({
  networkCode: z.string().nullable(),
  formatCode: z.string().nullable(),
  quantity: z.number().nullable(),
});

/** GET /v1/bo/conversations/:id/recap-draft, 200: what the campaign published; null when it says nothing. */
export const recapDraftResponseSchema = z.strictObject({
  draft: z.strictObject({
    deliverables: z.array(recapDraftDeliverableSchema),
    contentDueOn: z.string().nullable(),
    startsOn: z.string().nullable(),
    endsOn: z.string().nullable(),
    contentReviewDelay: z.string().nullable(),
    usageRightsCode: z.string().nullable(),
    usageRightsDuration: z.string().nullable(),
    usageRightsTerritoryScope: z.string().nullable(),
    usageRightsTerritories: z.array(z.string()),
  }),
});
export type RecapDraftResponse = z.infer<typeof recapDraftResponseSchema>;
