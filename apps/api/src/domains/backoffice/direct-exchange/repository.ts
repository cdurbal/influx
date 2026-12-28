// SQL of the direct exchange with INFLUXX for an agent (0447; jalons/l4j/modele.md §1, §2). Each statement runs in the
// backoffice transaction, as influx_agent or influx_admin, which hold EXECUTE on the four doors and no right on a
// table. The account, the role, the owner, the queue's rule, the delays and the counters are the doors': nothing is
// counted, ordered nor judged here, and no message text is read. Instants are rendered by the base, ISO 8601 UTC.
import { sql } from "drizzle-orm";
import type { Transaction } from "../../../db/index.ts";
import { ISO_UTC } from "../sql-formats.ts";

export type OpenDirectFromAccountRow = {
  conversation_id: string;
  created: boolean;
};

/** messaging.open_direct(subject, account): an agent opens, for an active member account, or gets its exchange back. */
export async function callOpenDirectFromAccount(
  tx: Transaction,
  accountId: string,
  subject: string,
): Promise<OpenDirectFromAccountRow | null> {
  const rows = await tx.execute<OpenDirectFromAccountRow>(
    sql`select o.conversation_id::text as conversation_id, o.created
          from messaging.open_direct(${subject}::text, ${accountId}::uuid) o`,
  );
  return rows[0] ?? null;
}

export type DirectQueueEntryRow = {
  conversation_id: string;
  member_account_id: string;
  member_role: string;
  subject: string | null;
  state: string;
  opened_at: string;
  previous_owner_agent_id: string | null;
  awaiting_reply: boolean;
  waiting_since: string | null;
  claim_due_at: string | null;
  last_message_at: string | null;
  dormant: boolean;
};

/** messaging.list_direct_queue(): the derived entries of queue 16, the oldest wait first. */
export async function callListDirectQueue(
  tx: Transaction,
): Promise<DirectQueueEntryRow[]> {
  const rows = await tx.execute<DirectQueueEntryRow>(
    sql`select q.conversation_id::text as conversation_id,
               q.member_account_id::text as member_account_id,
               q.member_role::text as member_role, q.subject,
               q.state::text as state,
               to_char(q.opened_at at time zone 'UTC', ${ISO_UTC}::text) as opened_at,
               q.previous_owner_agent_id::text as previous_owner_agent_id,
               q.awaiting_reply,
               to_char(q.waiting_since at time zone 'UTC', ${ISO_UTC}::text) as waiting_since,
               to_char(q.claim_due_at at time zone 'UTC', ${ISO_UTC}::text) as claim_due_at,
               to_char(q.last_message_at at time zone 'UTC', ${ISO_UTC}::text) as last_message_at,
               q.dormant
          from messaging.list_direct_queue() q`,
  );
  return [...rows];
}

export type DirectQueueCountersRow = {
  as_of: string;
  pending: number;
  oldest_waiting_since: string | null;
  awaiting_reply: number;
  claim_target_minutes: number | null;
  decision_minutes: number | null;
  never_claimed: number | null;
  never_claimed_since: string | null;
  dormant: number | null;
};

/** messaging.direct_queue_counters(): one row of counters, a counter of an inactive alert definition null. */
export async function callDirectQueueCounters(
  tx: Transaction,
): Promise<DirectQueueCountersRow | null> {
  const rows = await tx.execute<DirectQueueCountersRow>(
    sql`select to_char(k.as_of at time zone 'UTC', ${ISO_UTC}::text) as as_of,
               k.pending, 
               to_char(k.oldest_waiting_since at time zone 'UTC', ${ISO_UTC}::text) as oldest_waiting_since,
               k.awaiting_reply, k.claim_target_minutes, k.decision_minutes, k.never_claimed,
               to_char(k.never_claimed_since at time zone 'UTC', ${ISO_UTC}::text) as never_claimed_since,
               k.dormant
          from messaging.direct_queue_counters() k`,
  );
  return rows[0] ?? null;
}

export type TakeDirectExchangeRow = {
  conversation_id: string;
  owner_agent_id: string;
  owner_assigned_at: string;
};

/** messaging.take_direct_exchange(): the caller owns the exchange; the loser of a concurrent take is refused. */
export async function callTakeDirectExchange(
  tx: Transaction,
  conversationId: string,
): Promise<TakeDirectExchangeRow | null> {
  const rows = await tx.execute<TakeDirectExchangeRow>(
    sql`select t.conversation_id::text as conversation_id,
               t.owner_agent_id::text as owner_agent_id,
               to_char(t.owner_assigned_at at time zone 'UTC', ${ISO_UTC}::text) as owner_assigned_at
          from messaging.take_direct_exchange(${conversationId}::uuid) t`,
  );
  return rows[0] ?? null;
}
