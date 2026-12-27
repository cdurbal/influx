// The reading log and the X4 ranking (0438; docs/mvp/12 RG58 to RG63, RG134; 15 RG23; 04 T5.7; archives/jalons/l4g/modele.md
// §5). Two doors of influx_read_definer, each journaling its own consultation as its LAST statement
// (`conversation.read_log_read`, `conversation.read_ranking_read`): a consultation that could not be journaled
// serves nothing, and none is served without the line. Who may read what is the door's (an administrator every
// line, an agent his own; the ranking an administrator alone, 42501 `forbidden` otherwise). The log holds no text:
// who, when, which thread and channel, why, the screen, the page. Instants are rendered by the base.
import {
  READ_LOG_PAGE_DEFAULT,
  READ_RANKING_WINDOW_DAYS,
  readLogResponseSchema,
  readRankingResponseSchema,
  type ReadLogQuery,
  type ReadLogResponse,
  type ReadRankingResponse,
} from "@influx/contracts/backoffice-conversations";
import { sql } from "drizzle-orm";
import * as z from "zod";
import type { Transaction } from "../../../../db/index.ts";
import { ISO_UTC } from "../../sql-formats.ts";

const logRowSchema = z.strictObject({
  id: z.string(),
  accessed_at: z.string(),
  agent_account_id: z.uuid(),
  agent_role: z.string(),
  agent_first_name: z.string().nullable(),
  conversation_id: z.uuid(),
  channel: z.string(),
  was_participant: z.boolean(),
  reason_code: z.string(),
  reason_comment: z.string().nullable(),
  read_session_id: z.uuid(),
  surface: z.string(),
  request_id: z.string().nullable(),
  page_limit: z.number().int(),
  message_count_returned: z.number().int(),
});

/** GET /v1/bo/conversation-reads: one page of the log, newest first, the consultation journaled by the door. */
export async function readAccessLog(
  tx: Transaction,
  scope: "all" | "own",
  query: ReadLogQuery,
): Promise<ReadLogResponse> {
  const limit = query.limit ?? READ_LOG_PAGE_DEFAULT;
  const rows = await tx.execute(
    sql`select l.id::text as id,
               to_char(l.accessed_at at time zone 'UTC', ${ISO_UTC}::text) as accessed_at,
               l.agent_account_id::text as agent_account_id, l.agent_role, l.agent_first_name,
               l.conversation_id::text as conversation_id, l.channel, l.was_participant,
               l.reason_code, l.reason_comment, l.read_session_id::text as read_session_id,
               l.surface, l.request_id, l.page_limit::integer as page_limit,
               l.message_count_returned
          from messaging.read_access_log(
                 ${query.agentAccountId ?? null}::uuid, ${query.conversationId ?? null}::uuid,
                 ${query.before ?? null}::bigint, ${limit}::integer) l`,
  );
  const entries = rows.map((row) => {
    const r = logRowSchema.parse(row);
    return {
      id: r.id,
      accessedAt: r.accessed_at,
      agentAccountId: r.agent_account_id,
      agentRole: r.agent_role,
      agentFirstName: r.agent_first_name,
      conversationId: r.conversation_id,
      channel: r.channel,
      wasParticipant: r.was_participant,
      reason: r.reason_code,
      reasonComment: r.reason_comment,
      readSessionId: r.read_session_id,
      surface: r.surface,
      requestId: r.request_id,
      pageLimit: r.page_limit,
      messageCount: r.message_count_returned,
    };
  });
  const last = entries[entries.length - 1];
  return readLogResponseSchema.parse({
    entries,
    // a full page may have a next one; the door's order (id, newest first) alone says
    nextBefore: last !== undefined && entries.length === limit ? last.id : null,
    scope,
    consultationLogged: true,
  });
}

const rankingRowSchema = z.strictObject({
  agent_account_id: z.uuid(),
  agent_first_name: z.string().nullable(),
  distinct_conversations: z.number().int(),
  read_sessions: z.number().int(),
  page_reads: z.number().int(),
  non_participant_conversations: z.number().int(),
  private_non_participant_conversations: z.number().int(),
  private_non_participant_reads: z.number().int(),
  reasons: z.record(z.string(), z.number().int()),
  private_non_participant_reasons: z.record(z.string(), z.number().int()),
  last_accessed_at: z.string(),
});

/** The door's `{code: count}` object as a list in code order: a response never carries a map keyed by data. */
function countsOf(
  counts: Record<string, number>,
): { reason: string; count: number }[] {
  return Object.entries(counts)
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => a.reason.localeCompare(b.reason));
}

/** GET /v1/bo/conversation-reads/ranking: the agents over 7 days (X4), an administrator alone, journaled by the door. */
export async function readAccessRanking(
  tx: Transaction,
): Promise<ReadRankingResponse> {
  const rows = await tx.execute(
    sql`select r.agent_account_id::text as agent_account_id, r.agent_first_name,
               r.distinct_conversations, r.read_sessions, r.page_reads,
               r.non_participant_conversations, r.private_non_participant_conversations,
               r.private_non_participant_reads, r.reasons, r.private_non_participant_reasons,
               to_char(r.last_accessed_at at time zone 'UTC', ${ISO_UTC}::text) as last_accessed_at
          from messaging.read_access_ranking() r`,
  );
  return readRankingResponseSchema.parse({
    windowDays: READ_RANKING_WINDOW_DAYS,
    agents: rows.map((row) => {
      const r = rankingRowSchema.parse(row);
      return {
        agentAccountId: r.agent_account_id,
        agentFirstName: r.agent_first_name,
        distinctConversations: r.distinct_conversations,
        readSessions: r.read_sessions,
        pageReads: r.page_reads,
        nonParticipantConversations: r.non_participant_conversations,
        privateNonParticipantConversations:
          r.private_non_participant_conversations,
        privateNonParticipantReads: r.private_non_participant_reads,
        reasons: countsOf(r.reasons),
        privateNonParticipantReasons: countsOf(
          r.private_non_participant_reasons,
        ),
        lastAccessedAt: r.last_accessed_at,
      };
    }),
    consultationLogged: true,
  });
}
