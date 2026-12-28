// Contract of the documents for an agent or an administrator (L4I line 04; docs/mvp/12 RG65 to RG75, RG120; 15 file 11;
// 03 C(23), C(24), C(51), E1-1 to E1-11; 18 T9, T14; jalons/l4i/modele.md §5, §7, §8). Shared by apps/api and
// apps/backoffice. Backoffice surface, agent or administrator in aal2:
// - PUT  /v1/bo/conversations/:id/documents?channel=&label=&key=   the raw bytes of ONE image, as a member's, by an
//        agent who is a participant of the thread, in any of its channels; available at once, never reviewed;
// - GET  /v1/bo/conversations/:id/documents?channel=[&readSessionId=]   the documents of ONE channel, every state, with
//        the original name (the agent alone reads it) and the review; a non-participant names the read session of
//        a logged read of this channel (`reads`, L4G): the same reason, the same session (C(24), C(51));
// - GET  /v1/bo/documents/:documentId/image[?readSessionId=]       the WebP as JSON, base64; the line of download is
//        written first; the holder of the review reads it as such, a participant as `suivi_de_l_affaire`;
// - GET  /v1/bo/documents                                          queue 11, « documents à contrôler » (15 file 11);
// - POST /v1/bo/documents/:documentId/claim | release              the exclusive claim (15 C1 to C3);
// - POST /v1/bo/documents/:documentId/decision                     {decision, reasonCode?}: once; the loser of two
//        concurrent reviews gets a 409 that names the agent and the instant (12, edge case 4).
// A document is never an address: no URL, no host, no object key, no checksum, no account (D46, D90). Another's
// document is served to an agent under the rule of a message: participant, or a logged read with its reason. No amount,
// rate nor net (D48, D78). Every object is closed (strict).
import { z } from "./zod.ts";
import { accountOwnerSchema } from "./backoffice-accounts.ts";
import { openOutcomeSchema, queuePolicySchema } from "./backoffice-queues.ts";
import { messageChannelSchema } from "./conversations.ts";
import {
  DOCUMENT_COMMENT_MAX_LENGTH,
  DOCUMENT_MAX_SIDE,
  DOCUMENT_MAX_STORED_BYTES,
  documentLabelSchema,
  documentParamsSchema,
  documentRejectionReasonSchema,
  documentStateSchema,
  documentUploaderRoleSchema,
} from "./message-document.ts";

const instantSchema = z.iso.datetime();

/** The code of the queue in `backoffice.queues` and in the register (0445). */
export const DOCUMENTS_QUEUE = "documents";

/** The original name of a file, plain text, 255 characters at most (0444): the agent's alone (RG69, CA38). */
export const DOCUMENT_ORIGINAL_FILENAME_MAX_LENGTH = 255;

/** 409 on `readSessionId`: a non-participant needs the logged read of this channel first (C(24), C(51)). */
export const DOCUMENT_READ_LOG_PATH = "readSessionId";
export const DOCUMENT_READ_LOG_REQUIRED_ISSUE = "read_log_required";

/** The path and issues of a 409 on the claim of a document of queue 11 (15 C2, C3). */
export const DOCUMENT_CLAIM_CONFLICT_PATH = "claim";
export const DOCUMENT_CLAIM_CONFLICT_ISSUES = [
  "claimed_by_other",
  "claim_not_held",
] as const;
/** 409 on `entry`: the document is no longer pending (decided). */
export const DOCUMENT_ENTRY_CONFLICT_PATH = "entry";
export const DOCUMENT_ENTRY_CLOSED_ISSUE = "entry_closed";
/**
 * The loser of two reviews (12, edge case 4): 409 on `entry`, issue `already_decided`, with the details
 * `decision` (approved or rejected), `decidedBy` (the first name of the winner, issue = the name) and `decidedAt`
 * (issue = the instant, ISO 8601 UTC), as the 429 carries its delay. Nothing else of the winner.
 */
export const DOCUMENT_ALREADY_DECIDED_ISSUE = "already_decided";
export const DOCUMENT_DECIDED_DECISION_PATH = "decision";
export const DOCUMENT_DECIDED_BY_PATH = "decidedBy";
export const DOCUMENT_DECIDED_AT_PATH = "decidedAt";

// ---------------------------------------------------------------------------------------------
// The documents of a thread, for an agent
// ---------------------------------------------------------------------------------------------

/** The list of ONE channel: a logged read of it for a non-participant (the same read session as `reads`). */
export const agentDocumentListQuerySchema = z.strictObject({
  channel: messageChannelSchema,
  readSessionId: z.uuid().optional(),
});
export type AgentDocumentListQuery = z.infer<
  typeof agentDocumentListQuerySchema
>;

export const agentDocumentImageQuerySchema = z.strictObject({
  readSessionId: z.uuid().optional(),
});
export type AgentDocumentImageQuery = z.infer<
  typeof agentDocumentImageQuerySchema
>;

export const agentDocumentParamsSchema = documentParamsSchema;

/**
 * One document as an agent reads it: every state (`pending`, `rejected`, `available`), the comment of the label, the
 * original name of the file (plain text; absent for a stored deposit of the agent's own that carried none), the
 * review (its instant and the first name of the agent who made it) and the dates. `mine`: deposited by the session.
 * The bytes are read by `/v1/bo/documents/:documentId/image`, never here.
 */
export const agentDocumentSchema = z.strictObject({
  documentId: z.uuid(),
  channel: messageChannelSchema,
  uploaderRole: documentUploaderRoleSchema,
  mine: z.boolean(),
  state: documentStateSchema,
  label: documentLabelSchema,
  comment: z.string().min(1).max(DOCUMENT_COMMENT_MAX_LENGTH).nullable(),
  originalFilename: z
    .string()
    .min(1)
    .max(DOCUMENT_ORIGINAL_FILENAME_MAX_LENGTH)
    .nullable(),
  rejectionReason: documentRejectionReasonSchema.nullable(),
  byteSize: z.number().int().positive().max(DOCUMENT_MAX_STORED_BYTES),
  width: z.number().int().positive().max(DOCUMENT_MAX_SIDE),
  height: z.number().int().positive().max(DOCUMENT_MAX_SIDE),
  depositedAt: instantSchema,
  reviewedAt: instantSchema.nullable(),
  reviewedByFirstName: z.string().nullable(),
  availableAt: instantSchema.nullable(),
});
export type AgentDocument = z.infer<typeof agentDocumentSchema>;

export const agentDocumentUploadResponseSchema = z.strictObject({
  document: agentDocumentSchema,
});
export type AgentDocumentUploadResponse = z.infer<
  typeof agentDocumentUploadResponseSchema
>;

export const agentDocumentListResponseSchema = z.strictObject({
  documents: z.array(agentDocumentSchema).max(1000),
});
export type AgentDocumentListResponse = z.infer<
  typeof agentDocumentListResponseSchema
>;

// ---------------------------------------------------------------------------------------------
// Queue 11, « documents à contrôler »
// ---------------------------------------------------------------------------------------------

/** The counters of queue 11 (15 RG28, RG36; AL1 to AL3 read as queue 8). */
export const documentsCountersSchema = z.strictObject({
  queue: z.literal(DOCUMENTS_QUEUE),
  pending: z.number().int().nonnegative(),
  oldestCreatedAt: instantSchema.nullable(),
  overdue: z.number().int().nonnegative(),
  unclaimed: z.number().int().nonnegative(),
  /** « Fil clos »: the pending documents of a closed or archived thread (12, edge cases). */
  inClosedThreads: z.number().int().nonnegative(),
  policy: queuePolicySchema,
});
export type DocumentsCounters = z.infer<typeof documentsCountersSchema>;

export const documentQueueRowSchema = z.strictObject({
  documentId: z.uuid(),
  conversationId: z.uuid(),
  /** The reference of the introduction (MER-…). */
  introductionReference: z.string().nullable(),
  /** The side of the depositor, as a role; never its account (D46). */
  uploaderRole: documentUploaderRoleSchema,
  label: documentLabelSchema,
  comment: z.string().min(1).max(DOCUMENT_COMMENT_MAX_LENGTH).nullable(),
  /** The agent's alone (RG69): plain text, bidirectional controls and control characters removed. */
  originalFilename: z
    .string()
    .min(1)
    .max(DOCUMENT_ORIGINAL_FILENAME_MAX_LENGTH)
    .nullable(),
  byteSize: z.number().int().positive().max(DOCUMENT_MAX_STORED_BYTES),
  width: z.number().int().positive().max(DOCUMENT_MAX_SIDE),
  height: z.number().int().positive().max(DOCUMENT_MAX_SIDE),
  depositedAt: instantSchema,
  /** The deadline of the SLA (RG71, 1 business day): said in clear, never by colour alone (15 RG27 C5). */
  reviewDueAt: instantSchema,
  overdue: z.boolean(),
  /** « Fil clos »: the thread is closed or archived; an accepted document is still made available (12). */
  threadClosed: z.boolean(),
  claim: z.strictObject({
    holder: accountOwnerSchema.nullable(),
    claimedAt: instantSchema.nullable(),
    claimExpiresAt: instantSchema.nullable(),
    heldByCaller: z.boolean(),
  }),
});
export type DocumentQueueRow = z.infer<typeof documentQueueRowSchema>;

export const documentsQueueResponseSchema = z.strictObject({
  asOf: instantSchema,
  counters: documentsCountersSchema.nullable(),
  items: z.array(documentQueueRowSchema),
});
export type DocumentsQueueResponse = z.infer<
  typeof documentsQueueResponseSchema
>;

export const documentQueueParamsSchema = documentParamsSchema;
export type DocumentQueueParams = z.infer<typeof documentQueueParamsSchema>;

/** Opening is claiming (15 C1, C2): `closed` when the document is already decided (no row then). */
export const openDocumentReviewResponseSchema = z.strictObject({
  asOf: instantSchema,
  outcome: openOutcomeSchema,
  holder: accountOwnerSchema.nullable(),
  claimedAt: instantSchema.nullable(),
  claimExpiresAt: instantSchema.nullable(),
  document: documentQueueRowSchema.nullable(),
});
export type OpenDocumentReviewResponse = z.infer<
  typeof openDocumentReviewResponseSchema
>;

export const releaseDocumentReviewResponseSchema = z.strictObject({
  released: z.literal(true),
});
export type ReleaseDocumentReviewResponse = z.infer<
  typeof releaseDocumentReviewResponseSchema
>;

export const DOCUMENT_DECISIONS = ["approved", "rejected"] as const;
export const documentDecisionSchema = z.enum(DOCUMENT_DECISIONS);
export type DocumentDecision = z.infer<typeof documentDecisionSchema>;

/**
 * The review: « Mettre à disposition » (`approved`) or « Refuser » (`rejected`, a typed reason of the closed list,
 * `autre` included). The base judges the pair (a refusal without a reason, a reason with an acceptance: 400 on
 * `reasonCode`). No free comment is kept (EC-L4I-04-1): the depositor reads the typed reason alone.
 */
export const decideDocumentBodySchema = z.strictObject({
  decision: documentDecisionSchema,
  reasonCode: documentRejectionReasonSchema.optional(),
});
export type DecideDocumentPayload = z.infer<typeof decideDocumentBodySchema>;

export const decideDocumentResponseSchema = z.strictObject({
  documentId: z.uuid(),
  decision: documentDecisionSchema,
  decidedAt: instantSchema,
  decidedByFirstName: z.string().nullable(),
  /** Set on an acceptance: the instant the other party could first read it; null on a refusal. */
  availableAt: instantSchema.nullable(),
});
export type DecideDocumentResponse = z.infer<
  typeof decideDocumentResponseSchema
>;
