// SQL of the conversations of an INFLUXX agent (0435, 0436; archives/jalons/l4g/modele.md §1 to §3). Each statement runs in
// the backoffice transaction, as influx_agent or influx_admin, which hold NO right on `messaging.messages`,
// `conversations` nor their participants (X1) but EXECUTE on the doors. This file is the ONLY caller of
// `messaging.read_conversation()`, the one door that serves the text of a message to an agent, and journals it
// (X2, 18 T5.5: tests/message-read-path.test.ts). The account, the role, the participation and the caps are the
// session's, read by the doors: nothing is counted, ordered nor judged here. The request id reaches the journal
// through `influx.request_id`, set by the transaction (withUserTransaction). Instants are rendered by the base,
// in ISO 8601 UTC with milliseconds.
import { sql } from "drizzle-orm";
import type { Transaction } from "../../../db/index.ts";
import { ISO_UTC } from "../sql-formats.ts";

export type AgentConversationRow = {
  conversation_id: string;
  // null for a direct exchange (0449)
  introduction_id: string | null;
  conversation_kind: string;
  subject: string | null;
  dormant: boolean | null;
  reference: string | null;
  campaign_id: string | null;
  campaign_title: string | null;
  campaign_reference: string | null;
  brand_name: string | null;
  creator_alias: string | null;
  state: string;
  last_activity_at: string;
  last_message_at: string | null;
  last_message_channel: string | null;
  last_message_author: string | null;
  last_message_agent_first_name: string | null;
  unread_advertiser_private: number;
  unread_common: number;
  unread_creator_private: number;
  awaiting_reply: boolean;
  awaiting_since: string | null;
};

export type ListArguments = {
  query: string | null;
  awaitingReply: boolean;
  before: { activityAt: string; conversationId: string } | null;
};

/** messaging.list_agent_conversations(): 30 rows at most, strictly before the key when one is given. */
export async function callListAgentConversations(
  tx: Transaction,
  args: ListArguments,
): Promise<AgentConversationRow[]> {
  const activityAt = args.before?.activityAt ?? null;
  const conversationId = args.before?.conversationId ?? null;
  const rows = await tx.execute<AgentConversationRow>(
    sql`select c.conversation_id::text as conversation_id,
               c.introduction_id::text as introduction_id,
               c.reference, c.campaign_id::text as campaign_id,
               c.campaign_title, c.campaign_reference, c.brand_name, c.creator_alias,
               c.state::text as state,
               to_char(c.last_activity_at at time zone 'UTC', ${ISO_UTC}::text) as last_activity_at,
               to_char(c.last_message_at at time zone 'UTC', ${ISO_UTC}::text) as last_message_at,
               c.last_message_channel::text as last_message_channel,
               c.last_message_author, c.last_message_agent_first_name,
               c.unread_advertiser_private, c.unread_common, c.unread_creator_private,
               c.awaiting_reply,
               to_char(c.awaiting_since at time zone 'UTC', ${ISO_UTC}::text) as awaiting_since,
               c.conversation_kind::text as conversation_kind, c.subject, c.dormant
          from messaging.list_agent_conversations(
                 ${args.query}::text, ${args.awaitingReply}::boolean,
                 ${activityAt}::timestamptz, ${conversationId}::uuid) c`,
  );
  return [...rows];
}

export type AgentFrameRow = {
  conversation_id: string;
  introduction_id: string | null;
  conversation_kind: string;
  subject: string | null;
  reference: string | null;
  campaign_id: string | null;
  campaign_title: string | null;
  campaign_reference: string | null;
  brand_name: string | null;
  creator_alias: string | null;
  owner_agent_first_name: string | null;
  agent_account_ids: string[];
  agent_first_names: (string | null)[];
  state: string;
  opened_at: string;
  last_activity_at: string;
  is_participant: boolean;
  read_reason_required: boolean;
  read_session_id: string;
  write_refusal: string | null;
};

/** messaging.read_agent_conversation(): the frame, not logged, or the door's one refusal. */
export async function callReadAgentConversation(
  tx: Transaction,
  conversationId: string,
): Promise<AgentFrameRow | null> {
  const rows = await tx.execute<AgentFrameRow>(
    sql`select f.conversation_id::text as conversation_id,
               f.introduction_id::text as introduction_id,
               f.reference, f.campaign_id::text as campaign_id,
               f.campaign_title, f.campaign_reference, f.brand_name, f.creator_alias,
               f.owner_agent_first_name,
               to_jsonb(f.agent_account_ids) as agent_account_ids,
               to_jsonb(f.agent_first_names) as agent_first_names,
               f.state::text as state,
               to_char(f.opened_at at time zone 'UTC', ${ISO_UTC}::text) as opened_at,
               to_char(f.last_activity_at at time zone 'UTC', ${ISO_UTC}::text) as last_activity_at,
               f.is_participant, f.read_reason_required,
               f.read_session_id::text as read_session_id,
               f.write_refusal,
               f.conversation_kind::text as conversation_kind, f.subject
          from messaging.read_agent_conversation(${conversationId}::uuid) f`,
  );
  return rows[0] ?? null;
}

export type AgentActivityRow = {
  channel: string;
  last_message_at: string | null;
  unread_count: number | null;
  awaiting_since: string | null;
};

/** messaging.read_agent_conversation_activity(): three rows, the selector's order; dates, never a text. */
export async function callReadAgentConversationActivity(
  tx: Transaction,
  conversationId: string,
): Promise<AgentActivityRow[]> {
  const rows = await tx.execute<AgentActivityRow>(
    sql`select a.channel::text as channel,
               to_char(a.last_message_at at time zone 'UTC', ${ISO_UTC}::text) as last_message_at,
               a.unread_count,
               to_char(a.awaiting_since at time zone 'UTC', ${ISO_UTC}::text) as awaiting_since
          from messaging.read_agent_conversation_activity(${conversationId}::uuid) a`,
  );
  return [...rows];
}

export type LoggedReadArguments = {
  conversationId: string;
  channel: string;
  surface: string;
  readSessionId: string;
  reason: string | null;
  comment: string | null;
  after: string | null;
  before: string | null;
  limit: number;
};

export type LoggedMessageRow = {
  message_id: string;
  kind: string;
  author: string | null;
  agent_first_name: string | null;
  body: string | null;
  system_event_code: string | null;
  system_params: unknown;
  created_at: string;
};

/**
 * messaging.read_conversation(): ONE channel, its journal line written by the door in the same statement, the
 * participant's cursor moved. The caller makes it the LAST statement of its transaction and answers after the
 * commit (modele §6, X3): a read that could not be journaled serves nothing.
 */
export async function callReadConversation(
  tx: Transaction,
  args: LoggedReadArguments,
): Promise<LoggedMessageRow[]> {
  const rows = await tx.execute<LoggedMessageRow>(
    sql`select m.message_id::text as message_id, m.kind::text as kind, m.author,
               m.agent_first_name, m.body, m.system_event_code, m.system_params,
               to_char(m.created_at at time zone 'UTC', ${ISO_UTC}::text) as created_at
          from messaging.read_conversation(
                 ${args.conversationId}::uuid,
                 ${args.channel}::messaging.message_channel,
                 ${args.surface}::messaging.access_surface,
                 ${args.readSessionId}::uuid,
                 ${args.reason}::text, ${args.comment}::text,
                 ${args.after}::uuid, ${args.before}::uuid, ${args.limit}::integer) m`,
  );
  return [...rows];
}

export type AgentSendRow = {
  outcome: string;
  message_id: string | null;
  created_at: string | null;
  retry_after_seconds: number | null;
};

/** messaging.send_agent_message(): sent, replayed (by channel and key), or rate_limited (returned, never raised). */
export async function callSendAgentMessage(
  tx: Transaction,
  conversationId: string,
  channel: string,
  body: string,
  idempotencyKey: string,
  detections: { json: string; warned: boolean },
): Promise<AgentSendRow | null> {
  const rows = await tx.execute<AgentSendRow>(
    sql`select s.outcome, s.message_id::text as message_id,
               to_char(s.created_at at time zone 'UTC', ${ISO_UTC}::text) as created_at,
               s.retry_after_seconds
          from messaging.send_agent_message(
                 ${conversationId}::uuid,
                 ${channel}::messaging.message_channel,
                 ${body}::text, ${idempotencyKey}::uuid,
                 ${detections.json}::jsonb, ${detections.warned}::boolean) s`,
  );
  return rows[0] ?? null;
}
