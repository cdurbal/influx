// The gate of the agent's conversation routes (archives/jalons/l4g/modele.md §7): the backoffice session, the rate of the
// account per minute and the refusals of the doors read as answers. Shared by the routes of the threads and those of
// the reading log, so the two count and refuse the same way.
import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApiDatabase, Transaction } from "../../../db/index.ts";
import { RetryLaterError } from "../../../platform/errors.ts";
import { MinuteCounter } from "../../../platform/minute-counter.ts";
import { RETRY_AFTER_DETAIL_PATH } from "@influx/contracts/conversations";
import {
  withBackofficeSession,
  type BackofficeContext,
} from "../../identity/backoffice-session.ts";
import { agentConversationRefusalOf } from "./refusals.ts";

export type Gesture =
  | "list"
  | "frame"
  | "activity"
  | "read"
  | "send"
  | "gesture"
  | "log"
  | "deposit"
  | "deposit_step"
  | "documents"
  | "document_image"
  // L4J 06 (l4j/modele.md §8): the opening from an account, the queue 16 and its take
  | "direct_open"
  | "direct_queue"
  | "direct_take"
  // L4J 07 (l4j/modele.md §8): the recaps of a thread, read, proposed, and the prefill of a proposal
  | "recap_read"
  | "recap_propose"
  | "recap_draft";

/** The calls an account may make per minute (modele §7), counted in the process (one instance, EC J4). */
export const AGENT_CONVERSATION_RATES: Readonly<Record<Gesture, number>> = {
  list: 120,
  frame: 120,
  activity: 120,
  read: 120,
  send: 30,
  gesture: 20,
  log: 30,
  // L4I 04 (l4i/modele.md §8): the deposit, as a member's (10 a minute, counted ONCE: its follow-up transactions are
  // `deposit_step`, which the deposit's own gesture bounds), the list of a channel, the image a screen asks for once a view
  deposit: 10,
  deposit_step: 10_000,
  documents: 60,
  document_image: 240,
  direct_open: 30,
  direct_queue: 120,
  direct_take: 30,
  // the proposal 10 a minute (modele §8); its reads as a frame's, the prefill 120
  recap_read: 120,
  recap_propose: 10,
  recap_draft: 120,
};

export function rateLimited(seconds: number): RetryLaterError {
  return new RetryLaterError("rate_limited", seconds, [
    { path: RETRY_AFTER_DETAIL_PATH, issue: String(seconds) },
  ]);
}

export type AgentGate = <T>(
  request: FastifyRequest,
  reply: FastifyReply,
  gesture: Gesture,
  cursorPath: string,
  work: (tx: Transaction, context: BackofficeContext) => Promise<T>,
) => Promise<T>;

/**
 * Runs `work` in the backoffice transaction once the account is under its rate for the gesture; a refusal of a
 * door is its answer, logged by its code. `cursorPath` names the field a refused page key or cursor came in.
 */
export function createAgentGate(
  database: ApiDatabase,
  now: () => Date,
): AgentGate {
  const counter = new MinuteCounter(now);
  return async (request, reply, gesture, cursorPath, work) => {
    void reply.header("cache-control", "no-store");
    try {
      return await withBackofficeSession(
        database,
        request,
        reply,
        async (tx, context) => {
          if (
            !counter.take(
              `${gesture}:${context.accountId}`,
              AGENT_CONVERSATION_RATES[gesture],
            )
          ) {
            request.log.info(
              { outcome: "rate_limited", gesture },
              "conversations.agent_gesture.refused",
            );
            throw rateLimited(counter.secondsLeft());
          }
          return work(tx, context);
        },
      );
    } catch (error) {
      const refusal = agentConversationRefusalOf(error, cursorPath);
      if (refusal === null) {
        throw error;
      }
      request.log.info(
        { outcome: refusal.outcome, gesture },
        "conversations.agent_gesture.refused",
      );
      throw refusal.answer;
    }
  };
}
