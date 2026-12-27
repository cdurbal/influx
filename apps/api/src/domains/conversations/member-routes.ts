// Routes of the conversations of a member (docs/mvp/12 RG5 to RG7, RG35, RG39, RG40, RG51 to RG53, RG120,
// RG129, RG133; 03 C(18); 18 T14, T16; D45 to D48, D78; archives/jalons/l4f/modele.md §1, §2, §3, §7). Web surface
// only, member session required, both roles:
// - GET  /v1/me/conversations                      its conversations, 30 a page (`before`: the key given);
// - GET  /v1/me/conversations/:id                  the frame of a thread;
// - GET  /v1/me/conversations/:id/messages         a channel's messages, `channel` mandatory, `after` or `before`;
// - PUT  /v1/me/conversations/:id/read             {channel, messageId}: the cursor, forward only (204);
// - POST /v1/me/conversations/:id/messages         {channel, body, idempotencyKey, warningToken?}: 201, 200 when it
//                                                  replays; a body holding contact details is a 409 with its
//                                                  warning until the token is sent back (contact-check.ts);
// - GET  /v1/me/supervision-notice                 {required, version}: due before the first message or not, the
//                                                  text of the version in force in the member's language (0434);
// - POST /v1/me/supervision-notice/acknowledgement {versionId}: the acknowledgement, idempotent (204); a version not
//                                                  in force is a 400 on `versionId`.
// Through the five doors of 0433 and nothing else: no table is read, no count, cap or state is worked out
// in Node. The answers:
// - an unknown thread, one of another member, the other party's aparté, a thread of another role or surface,
//   a suspended caller whose session the guard refuses: 404 `not_found`, ONE body (T14.3, T14.4), never a
//   403; an attempt on the other party's aparté is also a line `security.message_channel_forbidden`, without
//   any account nor text (RG120, cas limite 5);
// - a channel absent or off the list, a body the base refuses, a cursor that names no message: 400 with its
//   path, before the session when the contract refuses it;
// - a body that holds contact details, first time: 409 `contact_warning` (types, positions, token), nothing
//   written; the same body with the token goes through, detections written by the door (L4H, RG42 to RG45);
// - a write the matrix of RG39 refuses (pause, block, closure, suspension) or the notice not yet
//   acknowledged: 409 on `id` with a closed issue, the draft is the screen's;
// - a cap reached (RG40): 429 `rate_limited` with `Retry-After` and `retryAfterSeconds` in `details`, the
//   refusal and its alert written by the door before the answer.
// A log line names an outcome, never an account nor a text (D60). Every answer is `no-store`; the rate per
// client address is server.ts's (platform/member-rate.ts), before the session.
import {
  conversationListQuerySchema,
  conversationListResponseSchema,
  conversationParamsSchema,
  conversationResponseSchema,
  CURSOR_NOT_FOUND_ISSUE,
  acknowledgeNoticeBodySchema,
  messagesQuerySchema,
  messagesResponseSchema,
  MESSAGE_BODY_INVALID_ISSUE,
  NOTICE_VERSION_NOT_IN_FORCE_ISSUE,
  PAGE_KEY_INVALID_ISSUE,
  readCursorBodySchema,
  RETRY_AFTER_DETAIL_PATH,
  sendMemberMessageBodySchema,
  sentMessageResponseSchema,
  supervisionNoticeResponseSchema,
  type AcknowledgeNoticePayload,
  type ConversationConflictIssue,
  type ConversationListQuery,
  type ConversationListResponse,
  type ConversationParams,
  type ConversationResponse,
  type MessagesQuery,
  type MessagesResponse,
  type ReadCursorPayload,
  type SendMemberMessagePayload,
  type SentMessageResponse,
  type SupervisionNoticeResponse,
} from "@influx/contracts/conversations";
import type { FastifyReply, FastifyRequest } from "fastify";
import * as z from "zod";
import type { ApiDatabase, Transaction } from "../../db/index.ts";
import { sqlDetailOf, sqlStateOf } from "../../db/sql-state.ts";
import { ApiError, RetryLaterError } from "../../platform/errors.ts";
import {
  withMemberSession,
  type MemberContext,
} from "../identity/member-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import { checkMemberBody, createWarningTokens } from "./contact-check.ts";
import {
  acknowledgeSupervisionNotice,
  listConversations,
  markRead,
  MessageRateLimitedError,
  readConversation,
  readMessages,
  readSupervisionNotice,
  sendMessage,
  type SendResult,
} from "./conversations.ts";

export type ConversationRoutesDependencies = {
  database: ApiDatabase;
  now: () => Date;
  /** MESSAGE_WARNING_KEY: signs the tokens of the contact warning, nothing else. */
  messageWarningKey: string;
};

export const CONVERSATIONS_ROUTE = "/v1/me/conversations";
export const CONVERSATION_ROUTE = "/v1/me/conversations/:id";
export const MESSAGES_ROUTE = "/v1/me/conversations/:id/messages";
export const READ_ROUTE = "/v1/me/conversations/:id/read";
export const NOTICE_ROUTE = "/v1/me/supervision-notice";
export const NOTICE_ACKNOWLEDGEMENT_ROUTE =
  "/v1/me/supervision-notice/acknowledgement";

const MEMBER_ROLES: readonly string[] = ["advertiser", "creator"];

/** The 409 of the matrix of RG39 and of the notice, by the base's own detail. */
const CONFLICT_DETAILS: ReadonlySet<string> =
  new Set<ConversationConflictIssue>([
    "conversation_paused",
    "pair_blocked",
    "conversation_not_writable",
    "notice_required",
  ]);

type Gesture = "read" | "send" | "acknowledge";

/** A refusal a door raised, as the answer of the API, with the outcome it logs; else null (a fault). */
function refusalOf(
  error: unknown,
  gesture: Gesture,
  cursorPath: string,
): { answer: Error; outcome: string; forbiddenChannel: boolean } | null {
  const state = sqlStateOf(error);
  const detail = sqlDetailOf(error);
  if (state === null || detail === null) {
    // a missing GRANT is 42501 too, without a DETAIL: a fault, never a refusal
    return null;
  }
  const notFound = (forbiddenChannel: boolean) => ({
    answer: new ApiError("not_found"),
    outcome: detail,
    forbiddenChannel,
  });
  const invalid = (path: string, issue: string) => ({
    answer: new ApiError("validation_failed", [{ path, issue }]),
    outcome: detail,
    forbiddenChannel: false,
  });
  const conflict = (issue: ConversationConflictIssue) => ({
    answer: new ApiError("conflict", [{ path: "id", issue }]),
    outcome: detail,
    forbiddenChannel: false,
  });
  if (state === "42501") {
    if (detail === "channel_forbidden") {
      return notFound(true);
    }
    if (detail === "conversation_not_found") {
      return notFound(false);
    }
    if (gesture === "send" && detail === "account_suspended") {
      return conflict("account_suspended");
    }
    if (gesture === "send" && detail === "message_not_allowed") {
      // a party that left the thread: it can no longer write (RG39), it is no stranger to it
      return conflict("conversation_not_writable");
    }
    if (detail === "account_suspended") {
      // the session guard refuses a suspended caller first; the same answer as an unknown thread
      return notFound(false);
    }
    return null;
  }
  if (state === "55000" && CONFLICT_DETAILS.has(detail)) {
    return conflict(detail as ConversationConflictIssue);
  }
  if (state === "22023") {
    switch (detail) {
      case "channel_required":
        return invalid("channel", detail);
      case "body_invalid":
        return invalid("body", MESSAGE_BODY_INVALID_ISSUE);
      case "idempotency_key_required":
        return invalid("idempotencyKey", detail);
      case "limit_invalid":
        return invalid("limit", detail);
      case "page_key_invalid":
        return invalid(cursorPath, PAGE_KEY_INVALID_ISSUE);
      case "cursor_not_found":
        return invalid(cursorPath, CURSOR_NOT_FOUND_ISSUE);
      case "notice_version_not_in_force":
        return invalid("versionId", NOTICE_VERSION_NOT_IN_FORCE_ISSUE);
      default:
        return null;
    }
  }
  return null;
}

export function registerConversationRoutes(
  app: IdentityApp,
  dependencies: ConversationRoutesDependencies,
): void {
  const { database, now, messageWarningKey } = dependencies;
  const warningTokens = createWarningTokens(messageWarningKey, now);

  /**
   * Runs `work` in the transaction of a member: another role is "no such route", before any door and
   * before the terms gate; a refusal of a door is its answer. `cursorPath` names the field a refused
   * cursor is reported on.
   */
  async function asParty<T>(
    request: FastifyRequest,
    reply: FastifyReply,
    gesture: Gesture,
    cursorPath: string,
    work: (tx: Transaction, context: MemberContext) => Promise<T>,
  ): Promise<T> {
    void reply.header("cache-control", "no-store");
    try {
      return await withMemberSession(
        database,
        request,
        reply,
        now,
        async (tx, context: MemberContext) => {
          if (!MEMBER_ROLES.includes(context.role)) {
            throw new ApiError("not_found");
          }
          if (context.termsToAccept !== null) {
            throw new ApiError("terms_acceptance_required");
          }
          return work(tx, context);
        },
        { terms: "exempt" },
      );
    } catch (error) {
      const refusal = refusalOf(error, gesture, cursorPath);
      if (refusal === null) {
        throw error;
      }
      if (refusal.forbiddenChannel) {
        // RG120, cas limite 5: the attempt on the other party's aparté, without an account nor a text
        request.log.warn(
          { route: request.routeOptions.url, gesture },
          "security.message_channel_forbidden",
        );
      } else {
        request.log.info(
          { outcome: refusal.outcome },
          "conversations.member_gesture.refused",
        );
      }
      throw refusal.answer;
    }
  }

  const conversationOf = (request: FastifyRequest): string =>
    (request.params as ConversationParams).id.toLowerCase();

  app.get(
    CONVERSATIONS_ROUTE,
    {
      schema: {
        querystring: conversationListQuerySchema,
        response: { 200: conversationListResponseSchema },
      },
    },
    async (request, reply): Promise<ConversationListResponse> => {
      const query = request.query as ConversationListQuery;
      return asParty(request, reply, "read", "before", (tx) =>
        listConversations(tx, query.before),
      );
    },
  );

  app.get(
    CONVERSATION_ROUTE,
    {
      schema: {
        params: conversationParamsSchema,
        response: { 200: conversationResponseSchema },
      },
    },
    async (request, reply): Promise<ConversationResponse> => {
      const id = conversationOf(request);
      return asParty(request, reply, "read", "id", (tx) =>
        readConversation(tx, id),
      );
    },
  );

  app.get(
    MESSAGES_ROUTE,
    {
      schema: {
        params: conversationParamsSchema,
        querystring: messagesQuerySchema,
        response: { 200: messagesResponseSchema },
      },
    },
    async (request, reply): Promise<MessagesResponse> => {
      const id = conversationOf(request);
      const query = request.query as MessagesQuery;
      return asParty(
        request,
        reply,
        "read",
        query.before !== undefined ? "before" : "after",
        (tx) => readMessages(tx, id, query),
      );
    },
  );

  app.put(
    READ_ROUTE,
    {
      schema: {
        params: conversationParamsSchema,
        body: readCursorBodySchema,
        response: { 204: z.undefined() },
      },
    },
    async (request, reply): Promise<void> => {
      const id = conversationOf(request);
      const body = request.body as ReadCursorPayload;
      await asParty(request, reply, "read", "messageId", (tx) =>
        markRead(tx, id, body.channel, body.messageId),
      );
      await reply.code(204).send();
    },
  );

  app.post(
    MESSAGES_ROUTE,
    {
      schema: {
        params: conversationParamsSchema,
        body: sendMemberMessageBodySchema,
        response: {
          200: sentMessageResponseSchema,
          201: sentMessageResponseSchema,
        },
      },
    },
    async (request, reply): Promise<SentMessageResponse> => {
      const id = conversationOf(request);
      const body = request.body as SendMemberMessagePayload;
      // a cap is RETURNED by the door and answered after the commit: the refusal row and its audit line stay
      const result = await asParty(
        request,
        reply,
        "send",
        "idempotencyKey",
        async (tx, context) => {
          // the contact check is the server's, before the door: a warning is answered with nothing written
          const detections = await checkMemberBody(
            tx,
            warningTokens,
            {
              accountId: context.accountId,
              conversationId: id,
              channel: body.channel,
              body: body.body,
            },
            body.warningToken,
          );
          return sendMessage(
            tx,
            id,
            body.channel,
            body.body,
            body.idempotencyKey,
            detections,
          );
        },
      );
      if (result instanceof MessageRateLimitedError) {
        request.log.info({ outcome: "rate_limited" }, "conversations.send");
        throw new RetryLaterError("rate_limited", result.retryAfterSeconds, [
          {
            path: RETRY_AFTER_DETAIL_PATH,
            issue: String(result.retryAfterSeconds),
          },
        ]);
      }
      const sent: SendResult = result;
      void reply.code(sent.replayed ? 200 : 201);
      return sent.message;
    },
  );

  app.get(
    NOTICE_ROUTE,
    { schema: { response: { 200: supervisionNoticeResponseSchema } } },
    async (request, reply): Promise<SupervisionNoticeResponse> =>
      asParty(request, reply, "read", "id", (tx) => readSupervisionNotice(tx)),
  );

  app.post(
    NOTICE_ACKNOWLEDGEMENT_ROUTE,
    {
      schema: {
        body: acknowledgeNoticeBodySchema,
        response: { 204: z.undefined() },
      },
    },
    async (request, reply): Promise<void> => {
      const body = request.body as AcknowledgeNoticePayload;
      await asParty(request, reply, "acknowledge", "versionId", (tx) =>
        acknowledgeSupervisionNotice(tx, body.versionId),
      );
      await reply.code(204).send();
    },
  );
}
