// Routes of the conversations of an INFLUXX agent (docs/mvp/12 RG53 to RG57, RG120, RG153 to RG155; 03 §5 X1 to X3;
// 18 T5, T14, T16; D45 to D48, D78, D132; jalons/l4g/modele.md §1 to §3, §6, §7). Backoffice surface; the aal2 guard
// of server.ts runs first, then each handler goes through withBackofficeSession() (agent and admin alike):
//   GET  /v1/bo/conversations                the session's threads as an active agent participant, 30 a page
//        (`q`, `awaitingReply`, `before`: the key given); dates, authors and unread counts, never an excerpt.
//   GET  …/:id                               the frame, any agent, NOT logged: no message, a fresh read session.
//   GET  …/:id/activity                      per channel, the date of the last message (D132 polling).
//   POST …/:id/reads                         ONE channel through messaging.read_conversation(), the only path to a
//        message's text (X2): the reason of a non-participant before any message, the read session and the request
//        id handed to the door, which journals the read; the door is the LAST statement of the transaction and the
//        answer leaves after the commit (X3).
//   POST …/:id/messages                      {channel, body, idempotencyKey}: 201, 200 when the key of the channel
//        replays; a cap of the base (RG40) is a 429 answered after the commit of its refusal row.
// The answers: an unknown thread or a forbidden caller, ONE 404; a parameter, a reason, a comment or a read session
// the base refuses, 400 on its path; `reason_required`, `not_participant`, `conversation_not_writable`, 409 on `id`;
// over the rate of the account (per minute: list, frame, activity, read 120; send 30), 429 `rate_limited` with
// `Retry-After` and `retryAfterSeconds`. Pause, closure, addition of an agent and the reading log: L4G 06. A log line
// names an outcome, never an account, a reason comment nor a text (D60). Every answer is `Cache-Control: no-store`.
import {
  agentConversationActivityResponseSchema,
  agentConversationListQuerySchema,
  agentConversationListResponseSchema,
  agentConversationResponseSchema,
  agentReadBodySchema,
  agentReadResponseSchema,
  type AgentConversationActivityResponse,
  type AgentConversationListQuery,
  type AgentConversationListResponse,
  type AgentConversationResponse,
  type AgentReadPayload,
  type AgentReadResponse,
} from "@influx/contracts/backoffice-conversations";
import {
  conversationParamsSchema,
  RETRY_AFTER_DETAIL_PATH,
  sendMessageBodySchema,
  sentMessageResponseSchema,
  type ConversationParams,
  type SendMessagePayload,
  type SentMessageResponse,
} from "@influx/contracts/conversations";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApiDatabase, Transaction } from "../../db/index.ts";
import { RetryLaterError } from "../../platform/errors.ts";
import { MinuteCounter } from "../../platform/minute-counter.ts";
import {
  withBackofficeSession,
  type BackofficeContext,
} from "../identity/backoffice-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import {
  AgentMessageRateLimitedError,
  listAgentConversations,
  readAgentConversation,
  readAgentConversationActivity,
  readLoggedChannel,
  sendAgentMessage,
  type AgentSendResult,
} from "./conversations/agent-conversations.ts";
import { agentConversationRefusalOf } from "./conversations/refusals.ts";

export type AgentConversationRoutesDependencies = {
  database: ApiDatabase;
  now: () => Date;
};

export const AGENT_CONVERSATIONS_PATH = "/v1/bo/conversations";
export const AGENT_CONVERSATION_PATH = "/v1/bo/conversations/:id";
export const AGENT_CONVERSATION_ACTIVITY_PATH =
  "/v1/bo/conversations/:id/activity";
export const AGENT_CONVERSATION_READS_PATH = "/v1/bo/conversations/:id/reads";
export const AGENT_CONVERSATION_MESSAGES_PATH =
  "/v1/bo/conversations/:id/messages";

type Gesture = "list" | "frame" | "activity" | "read" | "send";

/** The calls an account may make per minute (modele §7), counted in the process (one instance, EC J4). */
export const AGENT_CONVERSATION_RATES: Readonly<Record<Gesture, number>> = {
  list: 120,
  frame: 120,
  activity: 120,
  read: 120,
  send: 30,
};

function rateLimited(seconds: number): RetryLaterError {
  return new RetryLaterError("rate_limited", seconds, [
    { path: RETRY_AFTER_DETAIL_PATH, issue: String(seconds) },
  ]);
}

export function registerAgentConversationRoutes(
  app: IdentityApp,
  dependencies: AgentConversationRoutesDependencies,
): void {
  const { database } = dependencies;
  const counter = new MinuteCounter(dependencies.now);

  /**
   * Runs `work` in the backoffice transaction once the account is under its rate for the gesture; a refusal of a
   * door is its answer, logged by its code. `cursorPath` names the field a refused page key or cursor came in.
   */
  async function asAgent<T>(
    request: FastifyRequest,
    reply: FastifyReply,
    gesture: Gesture,
    cursorPath: string,
    work: (tx: Transaction, context: BackofficeContext) => Promise<T>,
  ): Promise<T> {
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
  }

  const conversationOf = (request: FastifyRequest): string =>
    (request.params as ConversationParams).id.toLowerCase();

  app.get(
    AGENT_CONVERSATIONS_PATH,
    {
      schema: {
        querystring: agentConversationListQuerySchema,
        response: { 200: agentConversationListResponseSchema },
      },
    },
    async (request, reply): Promise<AgentConversationListResponse> => {
      const query = request.query as AgentConversationListQuery;
      return asAgent(request, reply, "list", "before", (tx) =>
        listAgentConversations(tx, query),
      );
    },
  );

  app.get(
    AGENT_CONVERSATION_PATH,
    {
      schema: {
        params: conversationParamsSchema,
        response: { 200: agentConversationResponseSchema },
      },
    },
    async (request, reply): Promise<AgentConversationResponse> => {
      const id = conversationOf(request);
      return asAgent(request, reply, "frame", "id", (tx) =>
        readAgentConversation(tx, id),
      );
    },
  );

  app.get(
    AGENT_CONVERSATION_ACTIVITY_PATH,
    {
      schema: {
        params: conversationParamsSchema,
        response: { 200: agentConversationActivityResponseSchema },
      },
    },
    async (request, reply): Promise<AgentConversationActivityResponse> => {
      const id = conversationOf(request);
      return asAgent(request, reply, "activity", "id", (tx) =>
        readAgentConversationActivity(tx, id),
      );
    },
  );

  app.post(
    AGENT_CONVERSATION_READS_PATH,
    {
      schema: {
        params: conversationParamsSchema,
        body: agentReadBodySchema,
        response: { 200: agentReadResponseSchema },
      },
    },
    async (request, reply): Promise<AgentReadResponse> => {
      const id = conversationOf(request);
      const body = request.body as AgentReadPayload;
      // the logged door is the last statement of the transaction: the answer leaves after its commit (X3)
      return asAgent(
        request,
        reply,
        "read",
        body.before !== undefined ? "before" : "after",
        (tx) => readLoggedChannel(tx, id, body),
      );
    },
  );

  app.post(
    AGENT_CONVERSATION_MESSAGES_PATH,
    {
      schema: {
        params: conversationParamsSchema,
        body: sendMessageBodySchema,
        response: {
          200: sentMessageResponseSchema,
          201: sentMessageResponseSchema,
        },
      },
    },
    async (request, reply): Promise<SentMessageResponse> => {
      const id = conversationOf(request);
      const body = request.body as SendMessagePayload;
      // a cap is RETURNED by the door and answered after the commit: the refusal row and its audit line stay
      const result = await asAgent(
        request,
        reply,
        "send",
        "idempotencyKey",
        (tx) =>
          sendAgentMessage(
            tx,
            id,
            body.channel,
            body.body,
            body.idempotencyKey,
          ),
      );
      if (result instanceof AgentMessageRateLimitedError) {
        request.log.info(
          { outcome: "rate_limited", gesture: "send" },
          "conversations.agent_gesture.refused",
        );
        throw rateLimited(result.retryAfterSeconds);
      }
      const sent: AgentSendResult = result;
      void reply.code(sent.replayed ? 200 : 201);
      return sent.message;
    },
  );
}
