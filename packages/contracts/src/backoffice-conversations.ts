// Contract of the conversations of an INFLUXX agent (docs/mvp/12 RG53 to RG57, RG120, RG153 to RG155; 03 §5 X1, X2;
// 18 T5, T14, T16; D45 to D48, D78, D132; jalons/l4g/modele.md §1 to §3, §7). Shared by apps/api and apps/backoffice.
// Backoffice surface, agent or administrator in aal2:
// - GET  /v1/bo/conversations?q=&awaitingReply=&before=   the threads where the session is an active agent participant,
//                                                         30 a page, never an excerpt of a message;
// - GET  /v1/bo/conversations/:id                         the frame: any agent, not logged, a fresh `readSessionId`;
// - GET  /v1/bo/conversations/:id/activity                per channel, the date of the last message (D132 polling);
// - POST /v1/bo/conversations/:id/reads                   ONE channel, read through the logged door (0435): the reason
//                                                         is asked of a non-participant before any message;
// - POST /v1/bo/conversations/:id/messages                {channel, body, idempotencyKey}: 201, 200 when it replays.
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
