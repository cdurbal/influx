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
  messageChannelSchema,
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
  introductionId: z.uuid(),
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
  introductionId: z.uuid(),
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
