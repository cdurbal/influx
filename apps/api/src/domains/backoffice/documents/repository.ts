// SQL of queue 11, « documents à contrôler » (0445; docs/mvp/12 RG71 to RG73; 15 file 11; jalons/l4i/modele.md §5, §7).
// Each statement runs in the transaction of an internal session in aal2, as influx_agent or influx_admin, which hold NO
// right on a table of `messaging` but EXECUTE on the doors. The rules are the base's: the doors lock what they decide,
// check the live claim of the caller, judge the typed reason and journal. Nothing is counted, ordered nor judged here.
// Instants are rendered by the base, in ISO 8601 UTC with milliseconds.
import { sql } from "drizzle-orm";
import type { Transaction } from "../../../db/index.ts";
import { ISO_UTC } from "../sql-formats.ts";

type Instant = string | null;

export type DocumentReviewRow = {
  document_id: string;
  conversation_id: string;
  introduction_reference: string | null;
  uploader_role: string;
  label_code: string;
  label_comment: string | null;
  original_filename: string | null;
  byte_size: number;
  width: number;
  height: number;
  deposited_at: string;
  review_due_at: string;
  overdue: boolean;
  claimed_by_agent_id: string | null;
  claimed_by_first_name: string | null;
  claimed_at: Instant;
  claim_expires_at: Instant;
  thread_closed: boolean;
};

/** messaging.list_document_reviews(): the pending documents of the common channel, the oldest deadline first. */
export async function listDocumentReviews(
  tx: Transaction,
): Promise<DocumentReviewRow[]> {
  const rows = await tx.execute<DocumentReviewRow>(sql`
    select r.document_id::text as document_id, r.conversation_id::text as conversation_id,
           r.introduction_reference, r.uploader_role::text as uploader_role, r.label_code,
           r.label_comment, r.original_filename, r.byte_size, r.width, r.height,
           to_char(r.deposited_at at time zone 'UTC', ${ISO_UTC}::text) as deposited_at,
           to_char(r.review_due_at at time zone 'UTC', ${ISO_UTC}::text) as review_due_at,
           (r.review_due_at < now()) as overdue,
           r.claimed_by_agent_id::text as claimed_by_agent_id, r.claimed_by_first_name,
           to_char(r.claimed_at at time zone 'UTC', ${ISO_UTC}::text) as claimed_at,
           to_char(r.claim_expires_at at time zone 'UTC', ${ISO_UTC}::text) as claim_expires_at,
           r.thread_closed
      from messaging.list_document_reviews() r`);
  return [...rows];
}

export type DocumentCountersRow = {
  as_of: string;
  pending: number;
  oldest_created_at: Instant;
  overdue: number;
  unclaimed: number;
  in_closed_threads: number;
  claim_target_minutes: number | null;
  decision_minutes: number | null;
  escalate_after_minutes: number | null;
  business_hours: boolean;
};

/** messaging.document_queue_counters() and the calendar of the policy of the queue (business hours or not). */
export async function readDocumentCounters(
  tx: Transaction,
): Promise<DocumentCountersRow | null> {
  const rows = await tx.execute<DocumentCountersRow>(sql`
    select to_char(c.as_of at time zone 'UTC', ${ISO_UTC}::text) as as_of, c.pending,
           to_char(c.oldest_created_at at time zone 'UTC', ${ISO_UTC}::text) as oldest_created_at,
           c.overdue, c.unclaimed, c.in_closed_threads, c.claim_target_minutes,
           c.decision_minutes, c.escalate_after_minutes,
           coalesce((select (p.business_hours is not null) from backoffice.sla_policies p
                      where p.queue_code = 'documents' and p.is_active), true) as business_hours
      from messaging.document_queue_counters() c`);
  return rows[0] ?? null;
}

export type DocumentOpening = {
  outcome: string;
  holder_account_id: string | null;
  claimed_at: Instant;
  claim_expires_at: Instant;
};

/** messaging.open_document_review(): opening is claiming (15 C1, C2). */
export async function openDocumentReview(
  tx: Transaction,
  documentId: string,
): Promise<DocumentOpening> {
  const rows = await tx.execute<DocumentOpening>(sql`
    select o.outcome, o.holder_account_id::text as holder_account_id,
           to_char(o.claimed_at at time zone 'UTC', ${ISO_UTC}::text) as claimed_at,
           to_char(o.claim_expires_at at time zone 'UTC', ${ISO_UTC}::text) as claim_expires_at
      from messaging.open_document_review(${documentId}::uuid) o`);
  const row = rows[0];
  if (row === undefined) {
    throw new Error("open_document_review returned no row");
  }
  return row;
}

/** messaging.release_document_review(): the holder gives the document back (15 C3). */
export async function releaseDocumentReview(
  tx: Transaction,
  documentId: string,
): Promise<void> {
  await tx.execute(
    sql`select messaging.release_document_review(${documentId}::uuid)`,
  );
}

export type DocumentDecisionRow = {
  outcome: "decided" | "already_decided";
  document_id: string;
  decision: string;
  decided_at: string;
  decided_by_first_name: string | null;
  available_at: Instant;
};

/** messaging.decide_document(): once, under the row lock; the second reviewer reads the first's decision. */
export async function decideDocument(
  tx: Transaction,
  documentId: string,
  decision: string,
  reasonCode: string | null,
): Promise<DocumentDecisionRow> {
  const rows = await tx.execute<DocumentDecisionRow>(sql`
    select d.outcome, d.document_id::text as document_id, d.decision,
           to_char(d.decided_at at time zone 'UTC', ${ISO_UTC}::text) as decided_at,
           d.decided_by_first_name,
           to_char(d.available_at at time zone 'UTC', ${ISO_UTC}::text) as available_at
      from messaging.decide_document(${documentId}::uuid, ${decision}::text, ${reasonCode}::text) d`);
  const row = rows[0];
  if (row === undefined) {
    throw new Error("decide_document returned no row");
  }
  return row;
}

// The agent's side of the documents of a thread (0445; jalons/l4i/modele.md §3, §5): the SAME doors and shapes as the
// member's (conversations/repository.ts), through the session of an agent. Nothing is judged here: the participation,
// the logged read and the review are the base's.
export type AgentUploadRow = {
  outcome: "begun" | "replayed";
  upload_id: string;
  object_key: string;
  document_id: string | null;
};

export type AgentOpenedRow = {
  object_key: string;
  byte_size: number;
  width: number;
  height: number;
};

/** messaging.begin_agent_document_upload(): an agent participant's reservation, in any channel of its thread. */
export async function callBeginAgentDocumentUpload(
  tx: Transaction,
  input: {
    conversationId: string;
    channel: string;
    label: string;
    comment: string | null;
    originalFilename: string | null;
    receivedBytes: number;
    idempotencyKey: string;
  },
): Promise<AgentUploadRow | null> {
  const rows = await tx.execute<AgentUploadRow>(
    sql`select b.outcome, b.upload_id::text as upload_id, b.object_key,
               b.document_id::text as document_id
          from messaging.begin_agent_document_upload(
                 ${input.conversationId}::uuid, ${input.channel}::messaging.message_channel,
                 ${input.label}::text, ${input.comment}::text, ${input.originalFilename}::text,
                 ${input.receivedBytes}::integer, ${input.idempotencyKey}::uuid) b`,
  );
  return rows[0] ?? null;
}

/** messaging.discard_agent_document_upload(): the bytes refused, the line deleted. */
export async function callDiscardAgentDocumentUpload(
  tx: Transaction,
  uploadId: string,
): Promise<void> {
  await tx.execute(
    sql`select messaging.discard_agent_document_upload(${uploadId}::uuid)`,
  );
}

/** messaging.fail_agent_document_upload(): the write failed, or may have: purging. */
export async function callFailAgentDocumentUpload(
  tx: Transaction,
  uploadId: string,
): Promise<void> {
  await tx.execute(
    sql`select messaging.fail_agent_document_upload(${uploadId}::uuid)`,
  );
}

/** messaging.store_agent_document(): the document born available, its card written at once. */
export async function callStoreAgentDocument(
  tx: Transaction,
  uploadId: string,
  stored: {
    contentType: string;
    byteSize: number;
    width: number;
    height: number;
    sha256: string;
  },
): Promise<void> {
  await tx.execute(
    sql`select s.outcome
          from messaging.store_agent_document(
                 ${uploadId}::uuid, ${stored.contentType}::text, ${stored.byteSize}::integer,
                 ${stored.width}::integer, ${stored.height}::integer, ${stored.sha256}::text) s`,
  );
}

export type AgentDocumentRow = {
  document_id: string;
  channel: string;
  uploader_role: string;
  is_mine: boolean;
  state: string;
  label_code: string;
  label_comment: string | null;
  original_filename: string | null;
  rejection_reason_code: string | null;
  byte_size: number;
  width: number;
  height: number;
  deposited_at: string;
  moderated_at: string | null;
  moderated_by_first_name: string | null;
  available_at: string | null;
};

/** messaging.list_agent_documents(): one channel, every state; a non-participant names its logged read session. */
export async function callListAgentDocuments(
  tx: Transaction,
  conversationId: string,
  channel: string,
  readSessionId: string | null,
): Promise<AgentDocumentRow[]> {
  const rows = await tx.execute<AgentDocumentRow>(
    sql`select d.document_id::text as document_id, d.channel::text as channel,
               d.uploader_role::text as uploader_role, d.is_mine, d.state, d.label_code,
               d.label_comment, d.original_filename, d.rejection_reason_code, d.byte_size,
               d.width, d.height,
               to_char(d.deposited_at at time zone 'UTC', ${ISO_UTC}::text) as deposited_at,
               to_char(d.moderated_at at time zone 'UTC', ${ISO_UTC}::text) as moderated_at,
               d.moderated_by_first_name,
               to_char(d.available_at at time zone 'UTC', ${ISO_UTC}::text) as available_at
          from messaging.list_agent_documents(
                 ${conversationId}::uuid, ${channel}::messaging.message_channel,
                 ${readSessionId}::uuid) d`,
  );
  return [...rows];
}

/** messaging.open_agent_document(): the download line written FIRST, then the key of the object. */
export async function callOpenAgentDocument(
  tx: Transaction,
  documentId: string,
  readSessionId: string | null,
): Promise<AgentOpenedRow | null> {
  const rows = await tx.execute<AgentOpenedRow>(
    sql`select o.object_key, o.byte_size, o.width, o.height
          from messaging.open_agent_document(${documentId}::uuid, ${readSessionId}::uuid) o`,
  );
  return rows[0] ?? null;
}
