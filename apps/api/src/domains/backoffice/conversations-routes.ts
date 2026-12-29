// Routes of the conversations of an INFLUXX agent (docs/mvp/12 RG53 to RG57, RG120, RG153 to RG155; 03 §5 X1 to X3;
// 18 T5, T14, T16; D45 to D48, D78, D132; archives/jalons/l4g/modele.md §1 to §3, §6, §7). Backoffice surface; the aal2 guard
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
//        The body is detected on the server (RG49, 17b): the detections go to the door, both flags false; the agent
//        is never warned of a contact detail nor held back. An amount a party confided in its own aparté (RG162 to
//        RG166, L4J) is a 409 `amount_warning` naming the party, nothing kept, until `amountWarningToken` is sent
//        back with the same body: the send then goes and `amount_warning.overridden` is written
//        (conversations/amount-check.ts). The recaps of a thread: conversation-recaps-routes.ts.
// The answers: an unknown thread or a forbidden caller, ONE 404; a parameter, a reason, a comment or a read session
// the base refuses, 400 on its path; `reason_required`, `not_participant`, `conversation_not_writable`, 409 on `id`;
// over the rate of the account (per minute: list, frame, activity, read 120; send 30), 429 `rate_limited` with
// `Retry-After` and `retryAfterSeconds`; the gestures (pause, resume, close, reopen, archive, add an agent) 20 a
// minute: ONE door each, the reason typed and judged by the base, 409 `state_changed` for the loser of a concurrent
// gesture, `not_participant`, `reopen_forbidden`, `already_participant`. The reading log: conversation-log-routes.ts.
// A log line
// names an outcome, never an account, a reason comment nor a text (D60). Every answer is `Cache-Control: no-store`.
import {
  addAgentBodySchema,
  addAgentResponseSchema,
  agentConversationActivityResponseSchema,
  agentConversationListQuerySchema,
  agentConversationListResponseSchema,
  agentConversationResponseSchema,
  agentGestureBodySchema,
  agentGestureResponseSchema,
  agentReadBodySchema,
  agentReadResponseSchema,
  type AddAgentPayload,
  type AddAgentResponse,
  type AgentConversationActivityResponse,
  type AgentConversationListQuery,
  type AgentConversationListResponse,
  type AgentConversationResponse,
  type AgentGesturePayload,
  type AgentGestureResponse,
  type AgentReadPayload,
  type AgentReadResponse,
} from "@influx/contracts/backoffice-conversations";
import {
  AMOUNT_WARNING_ISSUE,
  sendAgentMessageBodySchema,
  type SendAgentMessagePayload,
} from "@influx/contracts/backoffice-conversations";
import {
  conversationParamsSchema,
  sentMessageResponseSchema,
  type ConversationParams,
  type SentMessageResponse,
} from "@influx/contracts/conversations";
import type { FastifyRequest } from "fastify";
import type { ApiDatabase } from "../../db/index.ts";
import { ApiError } from "../../platform/errors.ts";
import type { IdentityApp } from "../identity/routes.ts";
import { createAmountWarningTokens } from "./conversations/amount-check.ts";
import {
  AgentMessageRateLimitedError,
  listAgentConversations,
  readAgentConversation,
  readAgentConversationActivity,
  readLoggedChannel,
  sendAgentMessage,
  type AgentSendResult,
} from "./conversations/agent-conversations.ts";
import { createAgentGate, rateLimited } from "./conversations/gate.ts";
import {
  addConversationAgent,
  archiveConversation,
  closeConversation,
  pauseConversation,
  reopenConversation,
  resumeConversation,
} from "./conversations/gestures/repository.ts";

export type AgentConversationRoutesDependencies = {
  database: ApiDatabase;
  now: () => Date;
  /** MESSAGE_WARNING_KEY: signs the tokens of the amount warning (prefix `a1`), nothing else. */
  messageWarningKey: string;
};

export const AGENT_CONVERSATIONS_PATH = "/v1/bo/conversations";
export const AGENT_CONVERSATION_PATH = "/v1/bo/conversations/:id";
export const AGENT_CONVERSATION_ACTIVITY_PATH =
  "/v1/bo/conversations/:id/activity";
export const AGENT_CONVERSATION_READS_PATH = "/v1/bo/conversations/:id/reads";
export const AGENT_CONVERSATION_MESSAGES_PATH =
  "/v1/bo/conversations/:id/messages";

export const AGENT_CONVERSATION_AGENTS_PATH = "/v1/bo/conversations/:id/agents";
/** The gestures of a thread that change its state, each its path (modele §7). */
export const AGENT_CONVERSATION_GESTURE_PATHS = {
  pause: "/v1/bo/conversations/:id/pause",
  resume: "/v1/bo/conversations/:id/resume",
  close: "/v1/bo/conversations/:id/close",
  reopen: "/v1/bo/conversations/:id/reopen",
  archive: "/v1/bo/conversations/:id/archive",
} as const;

export { AGENT_CONVERSATION_RATES } from "./conversations/gate.ts";

export function registerAgentConversationRoutes(
  app: IdentityApp,
  dependencies: AgentConversationRoutesDependencies,
): void {
  const asAgent = createAgentGate(dependencies.database, dependencies.now);
  const amountTokens = createAmountWarningTokens(
    dependencies.messageWarningKey,
    dependencies.now,
  );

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
        body: sendAgentMessageBodySchema,
        response: {
          200: sentMessageResponseSchema,
          201: sentMessageResponseSchema,
        },
      },
    },
    async (request, reply): Promise<SentMessageResponse> => {
      const id = conversationOf(request);
      const body = request.body as SendAgentMessagePayload;
      // a cap is RETURNED by the door and answered after the commit: the refusal row and its audit line stay
      let result: Awaited<ReturnType<typeof sendAgentMessage>>;
      try {
        result = await asAgent(
          request,
          reply,
          "send",
          "idempotencyKey",
          (tx, context) =>
            sendAgentMessage(
              tx,
              id,
              body.channel,
              body.body,
              body.idempotencyKey,
              {
                tokens: amountTokens,
                accountId: context.accountId,
                warningToken: body.amountWarningToken,
              },
            ),
        );
      } catch (error) {
        if (
          error instanceof ApiError &&
          error.details?.[0]?.issue === AMOUNT_WARNING_ISSUE
        ) {
          // the outcome alone: never the body, the amount, the party nor the token (D60)
          request.log.info(
            { outcome: "amount_warning", gesture: "send" },
            "conversations.agent_gesture.refused",
          );
        }
        throw error;
      }
      if (result instanceof AgentMessageRateLimitedError) {
        request.log.info(
          { outcome: "rate_limited", gesture: "send" },
          "conversations.agent_gesture.refused",
        );
        throw rateLimited(result.retryAfterSeconds);
      }
      const sent: AgentSendResult = result;
      if (sent.overridden) {
        request.log.info(
          { outcome: "amount_warning_overridden", gesture: "send" },
          "conversations.agent_send",
        );
      }
      void reply.code(sent.replayed ? 200 : 201);
      return sent.message;
    },
  );

  // The gestures (0437): ONE door each, the thread locked, the state, the reason and the participation judged by
  // the base (409 `state_changed` for the loser of a concurrent gesture). The comment never leaves the base.
  for (const [gesture, path] of [
    ["pause", AGENT_CONVERSATION_GESTURE_PATHS.pause],
    ["close", AGENT_CONVERSATION_GESTURE_PATHS.close],
    ["reopen", AGENT_CONVERSATION_GESTURE_PATHS.reopen],
  ] as const) {
    const door =
      gesture === "pause"
        ? pauseConversation
        : gesture === "close"
          ? closeConversation
          : reopenConversation;
    app.post(
      path,
      {
        schema: {
          params: conversationParamsSchema,
          body: agentGestureBodySchema,
          response: { 200: agentGestureResponseSchema },
        },
      },
      async (request, reply): Promise<AgentGestureResponse> => {
        const id = conversationOf(request);
        const body = request.body as AgentGesturePayload;
        return asAgent(request, reply, "gesture", "id", (tx) =>
          door(tx, id, body),
        );
      },
    );
  }

  for (const [gesture, path] of [
    ["resume", AGENT_CONVERSATION_GESTURE_PATHS.resume],
    ["archive", AGENT_CONVERSATION_GESTURE_PATHS.archive],
  ] as const) {
    const door =
      gesture === "resume" ? resumeConversation : archiveConversation;
    app.post(
      path,
      {
        schema: {
          params: conversationParamsSchema,
          response: { 200: agentGestureResponseSchema },
        },
      },
      async (request, reply): Promise<AgentGestureResponse> => {
        const id = conversationOf(request);
        return asAgent(request, reply, "gesture", "id", (tx) => door(tx, id));
      },
    );
  }

  app.post(
    AGENT_CONVERSATION_AGENTS_PATH,
    {
      schema: {
        params: conversationParamsSchema,
        body: addAgentBodySchema,
        response: { 201: addAgentResponseSchema },
      },
    },
    async (request, reply): Promise<AddAgentResponse> => {
      const id = conversationOf(request);
      const body = request.body as AddAgentPayload;
      const added = await asAgent(request, reply, "gesture", "id", (tx) =>
        addConversationAgent(tx, id, body),
      );
      void reply.code(201);
      return added;
    },
  );
}
