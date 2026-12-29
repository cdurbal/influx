// Routes of the conversations of a member (docs/mvp/12 RG5 to RG7, RG35, RG39, RG40, RG51 to RG53, RG120,
// RG129, RG133; 03 C(18); 18 T14, T16; D45 to D48, D78; archives/jalons/l4f/modele.md §1, §2, §3, §7). Web surface
// only, member session required, both roles:
// - GET  /v1/me/conversations                      its conversations, 30 a page (`before`: the key given);
// - GET  /v1/me/conversations/direct               {conversationId | null}: its exchange with INFLUXX not closed (L4J);
// - POST /v1/me/conversations/direct               {subject}: « Écrire à INFLUXX », 201 born, 200 the exchange returned
//                                                  (nothing written); 5 an hour per account, 3 to 80 characters of
//                                                  subject judged by the base (12 RG148 to RG150);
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
// The reports and the blocks of a party, from a thread, are safety-routes.ts's (L4H 06); its documents are
// documents-routes.ts's (L4I 03); its agreement recap, recap-routes.ts's (L4J 07).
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
  acknowledgeNoticeBodySchema,
  directExchangeResponseSchema,
  openDirectBodySchema,
  openDirectResponseSchema,
  messagesQuerySchema,
  messagesResponseSchema,
  readCursorBodySchema,
  RETRY_AFTER_DETAIL_PATH,
  sendMemberMessageBodySchema,
  sentMessageResponseSchema,
  supervisionNoticeResponseSchema,
  type AcknowledgeNoticePayload,
  type ConversationListQuery,
  type ConversationListResponse,
  type ConversationParams,
  type ConversationResponse,
  type DirectExchangeResponse,
  type MessagesQuery,
  type MessagesResponse,
  type OpenDirectPayload,
  type OpenDirectResponse,
  type ReadCursorPayload,
  type SendMemberMessagePayload,
  type SentMessageResponse,
  type SupervisionNoticeResponse,
} from "@influx/contracts/conversations";
import type { FastifyRequest } from "fastify";
import * as z from "zod";
import type { ApiDatabase } from "../../db/index.ts";
import { RetryLaterError } from "../../platform/errors.ts";
import { HourCounter } from "../../platform/hour-counter.ts";
import type { IdentityApp } from "../identity/routes.ts";
import { checkMemberBody, createWarningTokens } from "./contact-check.ts";
import {
  acknowledgeSupervisionNotice,
  listConversations,
  markRead,
  MessageRateLimitedError,
  openMyDirectExchange,
  readConversation,
  readMyDirectExchange,
  readMessages,
  readSupervisionNotice,
  sendMessage,
  type SendResult,
} from "./conversations.ts";
import type { ImageSlots } from "../../platform/images.ts";
import type { ObjectStore } from "../../platform/storage.ts";
import { registerDocumentRoutes } from "./documents-routes.ts";
import { createPartyRunner } from "./party-session.ts";
import { registerRecapRoutes } from "./recap-routes.ts";
import { registerSafetyRoutes } from "./safety-routes.ts";

export type ConversationRoutesDependencies = {
  database: ApiDatabase;
  now: () => Date;
  /** MESSAGE_WARNING_KEY: signs the tokens of the contact warning, nothing else. */
  messageWarningKey: string;
  /** The bucket message-documents, with the api service's own token (D90). */
  store: ObjectStore;
  /** The two slots of re-encoding of the process, shared with the logo, the pieces and the visuals. */
  slots: ImageSlots;
};

export const CONVERSATIONS_ROUTE = "/v1/me/conversations";
export const DIRECT_EXCHANGE_ROUTE = "/v1/me/conversations/direct";
export const CONVERSATION_ROUTE = "/v1/me/conversations/:id";
/** The openings of a direct exchange a member account makes an hour (18 T15), counted in the process. */
export const DIRECT_OPENINGS_PER_HOUR = 5;
export const MESSAGES_ROUTE = "/v1/me/conversations/:id/messages";
export const READ_ROUTE = "/v1/me/conversations/:id/read";
export const NOTICE_ROUTE = "/v1/me/supervision-notice";
export const NOTICE_ACKNOWLEDGEMENT_ROUTE =
  "/v1/me/supervision-notice/acknowledgement";

export function registerConversationRoutes(
  app: IdentityApp,
  dependencies: ConversationRoutesDependencies,
): void {
  const { database, now, messageWarningKey, store, slots } = dependencies;
  const warningTokens = createWarningTokens(messageWarningKey, now);
  const asParty = createPartyRunner(database, now);

  // the reports and the blocks of a thread, neighbours of these routes (safety-routes.ts)
  registerSafetyRoutes(app, asParty);
  // the documents of a thread, its images deposited and read (documents-routes.ts, L4I 03)
  registerDocumentRoutes(app, asParty, { store, slots, now });
  // the agreement recap of a thread, read and agreed by its parties (recap-routes.ts, L4J 07)
  registerRecapRoutes(app, asParty);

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

  const openings = new HourCounter(now);

  app.get(
    DIRECT_EXCHANGE_ROUTE,
    { schema: { response: { 200: directExchangeResponseSchema } } },
    async (request, reply): Promise<DirectExchangeResponse> =>
      asParty(request, reply, "direct", "before", (tx) =>
        readMyDirectExchange(tx),
      ),
  );

  app.post(
    DIRECT_EXCHANGE_ROUTE,
    {
      schema: {
        body: openDirectBodySchema,
        response: {
          200: openDirectResponseSchema,
          201: openDirectResponseSchema,
        },
      },
    },
    async (request, reply): Promise<OpenDirectResponse> => {
      const body = request.body as OpenDirectPayload;
      return asParty(
        request,
        reply,
        "open_direct",
        "id",
        async (tx, context) => {
          if (
            !openings.take(
              `open_direct:${context.accountId}`,
              DIRECT_OPENINGS_PER_HOUR,
            )
          ) {
            const seconds = openings.secondsLeft();
            request.log.info(
              { outcome: "rate_limited" },
              "conversations.direct_open",
            );
            throw new RetryLaterError("rate_limited", seconds, [
              { path: RETRY_AFTER_DETAIL_PATH, issue: String(seconds) },
            ]);
          }
          const opened = await openMyDirectExchange(tx, body.subject);
          void reply.code(opened.created ? 201 : 200);
          return opened;
        },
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
