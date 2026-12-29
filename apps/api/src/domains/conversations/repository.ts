// SQL of the conversations of a member (0433; archives/jalons/l4f/modele.md §2, §3). Each statement runs in the
// member's transaction, as influx_advertiser or influx_creator, which hold NO right on a table of
// `messaging` but EXECUTE on five doors. The account, the role and the channels it reads are the
// session's, never a parameter: the doors read them. Nothing is counted, ordered or judged here: the
// unread counts, the order, the refusals a write would meet, the caps and the idempotency are the doors'.
// Instants are rendered by the base, in ISO 8601 UTC with milliseconds.
import { sql } from "drizzle-orm";
import type { Transaction } from "../../db/index.ts";

const ISO_UTC = 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"';

export type ConversationRow = {
  conversation_id: string;
  // null for a direct exchange (0448)
  introduction_id: string | null;
  conversation_kind: string;
  subject: string | null;
  reference: string | null;
  campaign_title: string | null;
  other_party_name: string | null;
  state: string;
  last_activity_at: string;
  unread_common: number;
  unread_private: number;
};

/** messaging.list_my_conversations(): 30 rows at most, strictly before the key when one is given. */
export async function callListMyConversations(
  tx: Transaction,
  before: { activityAt: string; conversationId: string } | null,
): Promise<ConversationRow[]> {
  const activityAt = before?.activityAt ?? null;
  const conversationId = before?.conversationId ?? null;
  const rows = await tx.execute<ConversationRow>(
    sql`select c.conversation_id::text as conversation_id,
               c.introduction_id::text as introduction_id,
               c.reference, c.campaign_title, c.other_party_name,
               c.state::text as state,
               to_char(c.last_activity_at at time zone 'UTC', ${ISO_UTC}::text) as last_activity_at,
               c.unread_common, c.unread_private,
               c.conversation_kind::text as conversation_kind, c.subject
          from messaging.list_my_conversations(
                 ${activityAt}::timestamptz, ${conversationId}::uuid) c`,
  );
  return [...rows];
}

export type FrameRow = {
  conversation_id: string;
  introduction_id: string | null;
  conversation_kind: string;
  subject: string | null;
  reference: string | null;
  campaign_title: string | null;
  revealed_at: string | null;
  other_party_name: string | null;
  owner_agent_first_name: string | null;
  agent_first_names: string[];
  state: string;
  private_channel: string;
  last_activity_at: string;
  unread_common: number;
  unread_private: number;
  common_write_refusal: string | null;
  private_write_refusal: string | null;
  other_party_read_message_id: string | null;
  notice_required: boolean;
};

/** messaging.read_my_conversation(): the frame, or the door's one refusal. */
export async function callReadMyConversation(
  tx: Transaction,
  conversationId: string,
): Promise<FrameRow | null> {
  const rows = await tx.execute<FrameRow>(
    sql`select f.conversation_id::text as conversation_id,
               f.introduction_id::text as introduction_id,
               f.reference, f.campaign_title,
               to_char(f.revealed_at at time zone 'UTC', ${ISO_UTC}::text) as revealed_at,
               f.other_party_name, f.owner_agent_first_name, to_jsonb(f.agent_first_names) as agent_first_names,
               f.state::text as state, f.private_channel::text as private_channel,
               to_char(f.last_activity_at at time zone 'UTC', ${ISO_UTC}::text) as last_activity_at,
               f.unread_common, f.unread_private,
               f.common_write_refusal, f.private_write_refusal,
               f.other_party_read_message_id::text as other_party_read_message_id,
               f.notice_required,
               f.conversation_kind::text as conversation_kind, f.subject
          from messaging.read_my_conversation(${conversationId}::uuid) f`,
  );
  return rows[0] ?? null;
}

export type MessageRow = {
  message_id: string;
  kind: string;
  author: string | null;
  agent_first_name: string | null;
  body: string | null;
  system_event_code: string | null;
  system_params: unknown;
  created_at: string;
};

export type MessagesArguments = {
  conversationId: string;
  channel: string;
  after: string | null;
  before: string | null;
  limit: number;
};

/** messaging.read_channel_messages(): the page of a channel, in server order. */
export async function callReadChannelMessages(
  tx: Transaction,
  args: MessagesArguments,
): Promise<MessageRow[]> {
  const rows = await tx.execute<MessageRow>(
    sql`select m.message_id::text as message_id, m.kind::text as kind, m.author,
               m.agent_first_name, m.body, m.system_event_code, m.system_params,
               to_char(m.created_at at time zone 'UTC', ${ISO_UTC}::text) as created_at
          from messaging.read_channel_messages(
                 ${args.conversationId}::uuid,
                 ${args.channel}::messaging.message_channel,
                 ${args.after}::uuid, ${args.before}::uuid, ${args.limit}::integer) m`,
  );
  return [...rows];
}

/** messaging.mark_channel_read(): the cursor moves forward only; the answer is not served. */
export async function callMarkChannelRead(
  tx: Transaction,
  conversationId: string,
  channel: string,
  messageId: string,
): Promise<void> {
  await tx.execute(
    sql`select r.last_read_message_id
          from messaging.mark_channel_read(
                 ${conversationId}::uuid,
                 ${channel}::messaging.message_channel,
                 ${messageId}::uuid) r`,
  );
}

export type BrandContextRow = {
  website_domain: string | null;
  legal_name: string | null;
};

/**
 * messaging.message_brand_context(): the website domain and the legal name of the brand of a thread (0442), for
 * the contact detector; no row for a thread the session does not see.
 */
export async function callMessageBrandContext(
  tx: Transaction,
  conversationId: string,
): Promise<BrandContextRow | null> {
  const rows = await tx.execute<BrandContextRow>(
    sql`select b.website_domain, b.legal_name
          from messaging.message_brand_context(${conversationId}::uuid) b`,
  );
  return rows[0] ?? null;
}

export type SendRow = {
  outcome: string;
  message_id: string | null;
  created_at: string | null;
  retry_after_seconds: number | null;
};

/** messaging.send_message(): sent, replayed, or rate_limited (returned, never raised: modele §3), with the detections of the body (0439). */
export async function callSendMessage(
  tx: Transaction,
  conversationId: string,
  channel: string,
  body: string,
  idempotencyKey: string,
  detections: { json: string; warned: boolean },
): Promise<SendRow | null> {
  const rows = await tx.execute<SendRow>(
    sql`select s.outcome, s.message_id::text as message_id,
               to_char(s.created_at at time zone 'UTC', ${ISO_UTC}::text) as created_at,
               s.retry_after_seconds
          from messaging.send_message(
                 ${conversationId}::uuid,
                 ${channel}::messaging.message_channel,
                 ${body}::text, ${idempotencyKey}::uuid,
                 ${detections.json}::jsonb, ${detections.warned}::boolean) s`,
  );
  return rows[0] ?? null;
}

export type NoticeRow = {
  required: boolean;
  version_id: string | null;
  version_label: string | null;
  locale: string | null;
  content: string | null;
};

/** messaging.read_supervision_notice(): the version in force of the session's language; no row while none is. */
export async function callReadSupervisionNotice(
  tx: Transaction,
): Promise<NoticeRow | null> {
  const rows = await tx.execute<NoticeRow>(
    sql`select n.required, n.version_id::text as version_id, n.version_label, n.locale, n.content
          from messaging.read_supervision_notice() n`,
  );
  return rows[0] ?? null;
}

/** messaging.acknowledge_supervision_notice(): idempotent; a version not in force is 22023. */
export async function callAcknowledgeSupervisionNotice(
  tx: Transaction,
  versionId: string,
): Promise<void> {
  await tx.execute(
    sql`select messaging.acknowledge_supervision_notice(${versionId}::uuid)`,
  );
}

export type ReportCreatedRow = { report_id: string; created_at: string };

/** messaging.report_conversation(): a thread, or one member message, with a closed reason (0440). */
export async function callReportConversation(
  tx: Transaction,
  conversationId: string,
  messageId: string | null,
  reasonCode: string,
  comment: string | null,
): Promise<ReportCreatedRow | null> {
  const rows = await tx.execute<ReportCreatedRow>(
    sql`select r.report_id::text as report_id,
               to_char(r.created_at at time zone 'UTC', ${ISO_UTC}::text) as created_at
          from messaging.report_conversation(
                 ${conversationId}::uuid, ${messageId}::uuid, ${reasonCode}::text, ${comment}::text) r`,
  );
  return rows[0] ?? null;
}

export type OwnReportRow = {
  report_id: string;
  conversation_id: string;
  message_id: string | null;
  reason_code: string;
  state: string;
  created_at: string;
  handled_at: string | null;
};

/** messaging.list_my_reports(): the session's own, handled or pending, never the outcome. */
export async function callListMyReports(
  tx: Transaction,
): Promise<OwnReportRow[]> {
  const rows = await tx.execute<OwnReportRow>(
    sql`select r.report_id::text as report_id, r.conversation_id::text as conversation_id,
               r.message_id::text as message_id, r.reason_code, r.state,
               to_char(r.created_at at time zone 'UTC', ${ISO_UTC}::text) as created_at,
               to_char(r.handled_at at time zone 'UTC', ${ISO_UTC}::text) as handled_at
          from messaging.list_my_reports() r`,
  );
  return [...rows];
}

export type SafetyReasonRow = {
  list: string;
  code: string;
  requires_comment: boolean;
};

/** messaging.list_safety_reasons(): the active reasons of the reports, the blocks of the side, the lifts. */
export async function callListSafetyReasons(
  tx: Transaction,
): Promise<SafetyReasonRow[]> {
  const rows = await tx.execute<SafetyReasonRow>(
    sql`select s.list, s.code, s.requires_comment
          from messaging.list_safety_reasons() s`,
  );
  return [...rows];
}

export type BlockCreatedRow = { created_at: string };

/** messaging.block_conversation_pair(): the pair of the thread, with a reason of the party's side. */
export async function callBlockConversationPair(
  tx: Transaction,
  conversationId: string,
  reasonCode: string,
  comment: string | null,
): Promise<BlockCreatedRow | null> {
  const rows = await tx.execute<BlockCreatedRow>(
    sql`select to_char(b.created_at at time zone 'UTC', ${ISO_UTC}::text) as created_at
          from messaging.block_conversation_pair(
                 ${conversationId}::uuid, ${reasonCode}::text, ${comment}::text) b`,
  );
  return rows[0] ?? null;
}

/** messaging.lift_conversation_block(): the party's own block, with a lift reason; the answer is not served. */
export async function callLiftConversationBlock(
  tx: Transaction,
  conversationId: string,
  liftReasonCode: string,
): Promise<void> {
  await tx.execute(
    sql`select l.lifted_at
          from messaging.lift_conversation_block(
                 ${conversationId}::uuid, ${liftReasonCode}::text) l`,
  );
}

export type BlockStateRow = { blocked: boolean; lift_allowed: boolean };

/** messaging.read_conversation_block(): blocked or not, may lift or not; a party reads nothing else. */
export async function callReadConversationBlock(
  tx: Transaction,
  conversationId: string,
): Promise<BlockStateRow | null> {
  const rows = await tx.execute<BlockStateRow>(
    sql`select b.blocked, b.lift_allowed
          from messaging.read_conversation_block(${conversationId}::uuid) b`,
  );
  return rows[0] ?? null;
}

// The documents of a member (0444; jalons/l4i/modele.md §3, §5). The key of an object is the base's, read here to
// reach the bucket only: it never leaves apps/api (T9.2, T9.9). The original name is written, never read back.

export type DocumentUploadRow = {
  outcome: "begun" | "replayed";
  upload_id: string;
  object_key: string;
  document_id: string | null;
};

/** messaging.begin_document_upload(): the quota counted, the cap checked, the line before the object. */
export async function callBeginDocumentUpload(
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
): Promise<DocumentUploadRow | null> {
  const rows = await tx.execute<DocumentUploadRow>(
    sql`select b.outcome, b.upload_id::text as upload_id, b.object_key,
               b.document_id::text as document_id
          from messaging.begin_document_upload(
                 ${input.conversationId}::uuid, ${input.channel}::messaging.message_channel,
                 ${input.label}::text, ${input.comment}::text, ${input.originalFilename}::text,
                 ${input.receivedBytes}::integer, ${input.idempotencyKey}::uuid) b`,
  );
  return rows[0] ?? null;
}

/** messaging.discard_document_upload(): the bytes refused, the line deleted (the quota stays counted). */
export async function callDiscardDocumentUpload(
  tx: Transaction,
  uploadId: string,
): Promise<void> {
  await tx.execute(
    sql`select messaging.discard_document_upload(${uploadId}::uuid)`,
  );
}

/** messaging.fail_document_upload(): the write failed, or may have: purging, the worker purges it. */
export async function callFailDocumentUpload(
  tx: Transaction,
  uploadId: string,
): Promise<void> {
  await tx.execute(
    sql`select messaging.fail_document_upload(${uploadId}::uuid)`,
  );
}

/** messaging.store_document(): the document born from the WebP written (type received, sides, SHA-256). */
export async function callStoreDocument(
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
          from messaging.store_document(
                 ${uploadId}::uuid, ${stored.contentType}::text, ${stored.byteSize}::integer,
                 ${stored.width}::integer, ${stored.height}::integer, ${stored.sha256}::text) s`,
  );
}

export type MemberDocumentRow = {
  document_id: string;
  channel: string;
  uploader_role: string;
  is_mine: boolean;
  state: string;
  label_code: string;
  label_comment: string | null;
  rejection_reason_code: string | null;
  byte_size: number;
  width: number;
  height: number;
  deposited_at: string | null;
  available_at: string | null;
};

/** messaging.list_my_documents(): its own deposits, another's once available, in the session's channels. */
export async function callListMyDocuments(
  tx: Transaction,
  conversationId: string,
  channel: string | null,
): Promise<MemberDocumentRow[]> {
  const rows = await tx.execute<MemberDocumentRow>(
    sql`select d.document_id::text as document_id, d.channel::text as channel,
               d.uploader_role::text as uploader_role, d.is_mine, d.state, d.label_code,
               d.label_comment, d.rejection_reason_code, d.byte_size, d.width, d.height,
               to_char(d.deposited_at at time zone 'UTC', ${ISO_UTC}::text) as deposited_at,
               to_char(d.available_at at time zone 'UTC', ${ISO_UTC}::text) as available_at
          from messaging.list_my_documents(
                 ${conversationId}::uuid, ${channel}::messaging.message_channel) d`,
  );
  return [...rows];
}

export type OpenedDocumentRow = {
  object_key: string;
  byte_size: number;
  width: number;
  height: number;
};

/** messaging.open_my_document(): the download line written FIRST, then the key of the object. */
export async function callOpenMyDocument(
  tx: Transaction,
  documentId: string,
): Promise<OpenedDocumentRow | null> {
  const rows = await tx.execute<OpenedDocumentRow>(
    sql`select o.object_key, o.byte_size, o.width, o.height
          from messaging.open_my_document(${documentId}::uuid) o`,
  );
  return rows[0] ?? null;
}

export type OpenDirectRow = { conversation_id: string; created: boolean };

/**
 * messaging.open_direct(subject): the member's exchange with INFLUXX, born or returned (0447 / L4J line 02). The
 * account is the session's (a member opens for himself only); the base trims and judges the subject, owns the
 * exchange (the commercial of the latest approved introduction, else the queue) and journals the opening.
 */
export async function callOpenDirect(
  tx: Transaction,
  subject: string,
): Promise<OpenDirectRow | null> {
  const rows = await tx.execute<OpenDirectRow>(
    sql`select o.conversation_id::text as conversation_id, o.created
          from messaging.open_direct(${subject}::text, null::uuid) o`,
  );
  return rows[0] ?? null;
}

/** messaging.read_my_recaps() (0451, L4J): the recaps of a thread of the session, the one in force first. */
export async function callReadMyRecaps(
  tx: Transaction,
  conversationId: string,
): Promise<Record<string, unknown>[]> {
  const rows = await tx.execute<Record<string, unknown>>(
    sql`select r.recap_seq, r.in_force, r.deliverables, r.schedule, r.validation, r.usage_rights,
               r.proposed_by_first_name,
               to_char(r.proposed_at at time zone 'UTC', ${ISO_UTC}::text) as proposed_at,
               to_char(r.advertiser_agreed_at at time zone 'UTC', ${ISO_UTC}::text) as advertiser_agreed_at,
               to_char(r.creator_agreed_at at time zone 'UTC', ${ISO_UTC}::text) as creator_agreed_at
          from messaging.read_my_recaps(${conversationId}::uuid) r`,
  );
  return [...rows];
}

/** messaging.agree_recap() (0451, L4J): the session's own side, once, on the recap in force. */
export async function callAgreeRecap(
  tx: Transaction,
  conversationId: string,
  recapSeq: number,
): Promise<Record<string, unknown> | null> {
  const rows = await tx.execute<Record<string, unknown>>(
    sql`select a.recap_seq, a.participant_role::text as participant_role,
               to_char(a.agreed_at at time zone 'UTC', ${ISO_UTC}::text) as agreed_at,
               a.agreed_by_both
          from messaging.agree_recap(${conversationId}::uuid, ${recapSeq}::integer) a`,
  );
  return rows[0] ?? null;
}
