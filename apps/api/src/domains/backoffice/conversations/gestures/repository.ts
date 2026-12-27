// The gestures an agent makes on a thread, and the addition of an agent (0437; docs/mvp/12 RG8, RG9, RG17 to RG25;
// 13 RG48; archives/jalons/l4g/modele.md §4). Each gesture is ONE door of influx_intro_owner: it locks the thread, judges the
// state, the reason and its comment, writes the gesture, the system message (never the comment) and, last, the
// register. Nothing is decided here: the state, the reason and the participation are the door's, a refusal is its
// SQLSTATE read by refusals.ts. Instants are rendered by the base, in ISO 8601 UTC with milliseconds.
import {
  addAgentResponseSchema,
  agentGestureResponseSchema,
  type AddAgentPayload,
  type AddAgentResponse,
  type AgentGesturePayload,
  type AgentGestureResponse,
} from "@influx/contracts/backoffice-conversations";
import { sql, type SQL } from "drizzle-orm";
import * as z from "zod";
import type { Transaction } from "../../../../db/index.ts";
import { ISO_UTC } from "../../sql-formats.ts";

const gestureRowSchema = z.strictObject({
  state: z.string(),
  changed_at: z.string(),
});

const joinedRowSchema = z.strictObject({
  agent_account_id: z.uuid(),
  joined_at: z.string(),
});

/** One door of 0437 answering (state, changed_at): `door` is the call, the select of its row is common. */
async function callGesture(
  tx: Transaction,
  door: SQL,
  name: string,
): Promise<AgentGestureResponse> {
  const rows = await tx.execute(
    sql`select g.conversation_state::text as state,
               to_char(g.changed_at at time zone 'UTC', ${ISO_UTC}::text) as changed_at
          from ${door} g`,
  );
  const row = rows[0];
  if (row === undefined) {
    throw new Error(`${name} returned nothing`);
  }
  const parsed = gestureRowSchema.parse(row);
  return agentGestureResponseSchema.parse({
    state: parsed.state,
    changedAt: parsed.changed_at,
  });
}

const commentOf = (body: AgentGesturePayload): string | null =>
  body.comment ?? null;

/** POST …/:id/pause: open or active -> paused. */
export const pauseConversation = (
  tx: Transaction,
  id: string,
  body: AgentGesturePayload,
): Promise<AgentGestureResponse> =>
  callGesture(
    tx,
    sql`messaging.pause_conversation(${id}::uuid, ${body.reason}::text, ${commentOf(body)}::text)`,
    "pause_conversation",
  );

/** POST …/:id/resume: paused -> active. */
export const resumeConversation = (
  tx: Transaction,
  id: string,
): Promise<AgentGestureResponse> =>
  callGesture(
    tx,
    sql`messaging.resume_conversation(${id}::uuid)`,
    "resume_conversation",
  );

/** POST …/:id/close: open, active or paused -> closed. */
export const closeConversation = (
  tx: Transaction,
  id: string,
  body: AgentGesturePayload,
): Promise<AgentGestureResponse> =>
  callGesture(
    tx,
    sql`messaging.close_conversation(${id}::uuid, ${body.reason}::text, ${commentOf(body)}::text)`,
    "close_conversation",
  );

/** POST …/:id/reopen: closed -> active (P9: after `affaire_signee`, `nouvelle_affaire` or `autre` alone). */
export const reopenConversation = (
  tx: Transaction,
  id: string,
  body: AgentGesturePayload,
): Promise<AgentGestureResponse> =>
  callGesture(
    tx,
    sql`messaging.reopen_conversation(${id}::uuid, ${body.reason}::text, ${commentOf(body)}::text)`,
    "reopen_conversation",
  );

/** POST …/:id/archive: closed -> archived, the closure kept. */
export const archiveConversation = (
  tx: Transaction,
  id: string,
): Promise<AgentGestureResponse> =>
  callGesture(
    tx,
    sql`messaging.archive_conversation(${id}::uuid)`,
    "archive_conversation",
  );

/** POST …/:id/agents: an active internal account joins, named to both parties by a system message. */
export async function addConversationAgent(
  tx: Transaction,
  id: string,
  body: AddAgentPayload,
): Promise<AddAgentResponse> {
  const rows = await tx.execute(
    sql`select a.agent_account_id::text as agent_account_id,
               to_char(a.joined_at at time zone 'UTC', ${ISO_UTC}::text) as joined_at
          from messaging.add_conversation_agent(
                 ${id}::uuid, ${body.agentAccountId}::uuid,
                 ${body.reason}::text, ${body.comment ?? null}::text) a`,
  );
  const row = rows[0];
  if (row === undefined) {
    throw new Error("add_conversation_agent returned nothing");
  }
  const parsed = joinedRowSchema.parse(row);
  return addAgentResponseSchema.parse({
    agentAccountId: parsed.agent_account_id,
    joinedAt: parsed.joined_at,
  });
}
