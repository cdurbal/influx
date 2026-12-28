// Contract of the documents of a conversation, for a member (docs/mvp/12 RG65 to RG75; 03 E1-1 to E1-11; 18 T9;
// D46, D90, D112; jalons/l4i/modele.md §1 to §3, §5, §8). Shared by apps/api and apps/web:
// - PUT  /v1/me/conversations/:id/documents?channel=&label=&key=   the raw bytes of ONE image (PNG, JPEG, WebP),
//        8 MiB at most; the comment of `autre` and the original name in the headers COMMENT_HEADER and
//        FILENAME_HEADER, percent-encoded UTF-8, never in the URL; 201 (200 when the key replays);
// - GET  /v1/me/conversations/:id/documents[?channel=]               the documents of the session's channels;
// - GET  /v1/me/documents/:documentId/image                          one document relayed as JSON (base64).
// A document is never an address: no URL, no host, no object key, no checksum, no account, and never its
// original name, not even to its depositor (RG69, CA38, T9.9). Another's document exists for a member only
// once it is available (RG72): before, it answers as one never deposited. No amount, rate nor net (D48, D78).
import { z } from "./zod.ts";
import { messageChannelSchema } from "./conversations.ts";

/** The header of the comment of a label (`autre`), percent-encoded UTF-8 (modele §8). */
export const DOCUMENT_COMMENT_HEADER = "x-influx-document-comment";
/** The header of the original name of the file, percent-encoded UTF-8: kept for the agent who reviews it only. */
export const DOCUMENT_FILENAME_HEADER = "x-influx-document-filename";

/** The deposit: the raw bytes of ONE image, 8 MiB at most (modele §2, D82: the route's own limit). */
export const DOCUMENT_MAX_UPLOAD_BYTES = 8_388_608;
/** The stored WebP, at most (modele §2). */
export const DOCUMENT_MAX_STORED_BYTES = 8_388_608;
/** Base64 of the largest stored WebP. */
export const DOCUMENT_MAX_BASE64_LENGTH =
  Math.ceil(DOCUMENT_MAX_STORED_BYTES / 3) * 4;
/** The longest side WebP can hold (the base's documents_dimensions, 0444). */
export const DOCUMENT_MAX_SIDE = 16_383;
/** EC-L4I-03-1: no smallest side is named by the model; any decoded image of one pixel or more is taken. */
export const DOCUMENT_MIN_SIDE = 1;
/** The comment of a label, 1 to 500 characters once trimmed (0444, EC-L4I-01-1). */
export const DOCUMENT_COMMENT_MAX_LENGTH = 500;
/** The documents one thread may hold, every depositor and channel: 10 by depositor (RG68), agents included. */
export const DOCUMENT_LIST_MAX = 1000;

/** The closed list of labels (RG69, RG70, CA41): never contrat, devis nor facture; `autre` with a comment. */
export const DOCUMENT_LABELS = [
  "brief",
  "moodboard",
  "exemple_de_contenu",
  "charte_de_marque",
  "planning",
  "autre",
] as const;
export const documentLabelSchema = z.enum(DOCUMENT_LABELS);
export type DocumentLabel = z.infer<typeof documentLabelSchema>;

/** The reasons of a refusal by an agent (0444 document_rejection_reasons), read by the depositor alone. */
export const DOCUMENT_REJECTION_REASONS = [
  "illisible",
  "hors_sujet",
  "coordonnees_dans_le_document",
  "format_non_conforme",
  "contenu_contractuel",
  "autre",
] as const;
export const documentRejectionReasonSchema = z.enum(DOCUMENT_REJECTION_REASONS);

/** What a member reads of a document: `pending` and `rejected` are its own deposits only. */
export const DOCUMENT_STATES = ["pending", "rejected", "available"] as const;
export const documentStateSchema = z.enum(DOCUMENT_STATES);
export type DocumentState = z.infer<typeof documentStateSchema>;

/** Who deposited it, as a role: never an account (RG5 to RG7). */
export const documentUploaderRoleSchema = z.enum([
  "advertiser",
  "creator",
  "agent",
]);

/**
 * The reasons of an `image_rejected` on the deposit (path `document`): no bytes, a type other than PNG, JPEG
 * or WebP by the first bytes and the decoder (PDF, SVG, GIF, HEIC included, T9.4), bytes that do not decode,
 * more than 4 096² pixels or a side over 16 383, a WebP over 8 MiB. `too_small` is the shared chain's and
 * never met here (DOCUMENT_MIN_SIDE).
 */
export const DOCUMENT_UPLOAD_REJECTIONS = [
  "empty",
  "unsupported_type",
  "undecodable",
  "too_many_pixels",
  "too_small",
  "output_too_large",
] as const;
export type DocumentUploadRejection =
  (typeof DOCUMENT_UPLOAD_REJECTIONS)[number];

/** The path of the issue of an `image_rejected` on the deposit. */
export const DOCUMENT_REJECTION_PATH = "document";

/**
 * The issues of a 409 `conflict` on the deposit, path `documents` (the base's own DETAIL, 0444): the ten
 * documents of the depositor in this conversation (RG68, CA84), a deposit of the same key still in progress,
 * or one that failed (a new key is needed). The refusals of a write (pause, block, closure, suspension, the
 * notice) are those of a message, on `id` (CONVERSATION_CONFLICT_ISSUES).
 */
export const DOCUMENT_CONFLICT_ISSUES = [
  "document_cap_reached",
  "upload_in_progress",
  "upload_failed",
] as const;
export type DocumentConflictIssue = (typeof DOCUMENT_CONFLICT_ISSUES)[number];
export const DOCUMENT_CONFLICT_PATH = "documents";

/** The issues of a 400 the base names on the deposit: `label`, `comment`, `key`. */
export const LABEL_INVALID_ISSUE = "label_invalid";
export const LABEL_COMMENT_REQUIRED_ISSUE = "label_comment_required";
export const LABEL_COMMENT_INVALID_ISSUE = "label_comment_invalid";
export const IDEMPOTENCY_KEY_CONFLICT_ISSUE = "idempotency_key_conflict";

export const documentUploadParamsSchema = z.strictObject({ id: z.uuid() });

/** The query of the deposit: the channel (no default, RG120), the label, and the idempotency key. */
export const documentUploadQuerySchema = z.strictObject({
  channel: messageChannelSchema,
  label: documentLabelSchema,
  key: z.uuid(),
});
export type DocumentUploadQuery = z.infer<typeof documentUploadQuerySchema>;

/** The query of the list: one channel, or both of the session's when none is named. */
export const documentListQuerySchema = z.strictObject({
  channel: messageChannelSchema.optional(),
});
export type DocumentListQuery = z.infer<typeof documentListQuerySchema>;

export const documentParamsSchema = z.strictObject({ documentId: z.uuid() });
export type DocumentParams = z.infer<typeof documentParamsSchema>;

/**
 * One document as a member reads it. `mine`: deposited by the session. On its own deposit only: the state
 * `pending` or `rejected`, the reason of a refusal, the comment and the date of the deposit; another's
 * document is `available`, dated by `availableAt` alone, without comment (a free text the contact check never
 * read, EC-L4I-03-2). The bytes are read by `/v1/me/documents/:documentId/image`, never here.
 */
export const memberDocumentSchema = z.strictObject({
  documentId: z.uuid(),
  channel: messageChannelSchema,
  uploaderRole: documentUploaderRoleSchema,
  mine: z.boolean(),
  state: documentStateSchema,
  label: documentLabelSchema,
  comment: z.string().min(1).max(DOCUMENT_COMMENT_MAX_LENGTH).nullable(),
  rejectionReason: documentRejectionReasonSchema.nullable(),
  byteSize: z.number().int().positive().max(DOCUMENT_MAX_STORED_BYTES),
  width: z.number().int().positive().max(DOCUMENT_MAX_SIDE),
  height: z.number().int().positive().max(DOCUMENT_MAX_SIDE),
  depositedAt: z.iso.datetime().nullable(),
  availableAt: z.iso.datetime().nullable(),
});
export type MemberDocument = z.infer<typeof memberDocumentSchema>;

/** The answer of the deposit: the document, `pending` in common, `available` in an aparté (RG71, RG72). */
export const documentUploadResponseSchema = z.strictObject({
  document: memberDocumentSchema,
});
export type DocumentUploadResponse = z.infer<
  typeof documentUploadResponseSchema
>;

export const documentListResponseSchema = z.strictObject({
  documents: z.array(memberDocumentSchema).max(DOCUMENT_LIST_MAX),
});
export type DocumentListResponse = z.infer<typeof documentListResponseSchema>;

/**
 * GET /v1/me/documents/:documentId/image: the WebP relayed as JSON (23 A4), its sides and its bytes in base64,
 * for the screen to draw from a `blob:` and to name `<label>-<date>.webp` itself (modele §8). Never a key, an
 * address of storage, a token nor a name.
 */
export const documentImageResponseSchema = z.strictObject({
  contentType: z.literal("image/webp"),
  width: z.number().int().positive().max(DOCUMENT_MAX_SIDE),
  height: z.number().int().positive().max(DOCUMENT_MAX_SIDE),
  byteSize: z.number().int().positive().max(DOCUMENT_MAX_STORED_BYTES),
  data: z.base64().max(DOCUMENT_MAX_BASE64_LENGTH),
});
export type DocumentImageResponse = z.infer<typeof documentImageResponseSchema>;
