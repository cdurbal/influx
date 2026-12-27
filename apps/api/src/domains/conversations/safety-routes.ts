// Routes of the reports and the blocks of a party, from a thread (docs/mvp/12 RG79 to RG89; 03 C(27); 18 T14;
// D46; jalons/l4h/modele.md §5, §6, §8). Web surface only, member session required, both roles:
// - POST /v1/me/conversations/:id/reports      {messageId?, reasonCode, comment?}: 201, the confirmation of RG81; a
//                                              reason of the closed list (`autre`: a comment), 409 `report_limit`
//                                              beyond the cap of the base (5 active), 404 on a thread or a message
//                                              the party does not see;
// - GET  /v1/me/reports                        its own reports: pending or handled, never the measure (RG84);
// - POST /v1/me/conversations/:id/block        {reasonCode, comment?}: 201, 409 `already_blocked`;
// - POST /v1/me/conversations/:id/block/lift   {liftReasonCode}: 204, its own block only (403 otherwise), 409
//                                              `not_blocked`;
// - GET  /v1/me/conversations/:id/block        {blocked, liftAllowed}: nothing of the side, the reason nor the date;
// - GET  /v1/me/safety-reasons                 the closed lists of reasons of the session's side.
// Through the doors of 0440 and nothing else. The person reported is never told that a report exists (RG83): no
// route of hers reads one, and the answers she reads (the frame, the messages) are those of a thread with none. A
// write after a block is the 409 `pair_blocked` of the send, distinct from a pause or a closure (RG39). The
// comment is the party's own words and is never logged (D60). Every answer is `no-store`; the rate per client
// address is server.ts's (platform/member-rate.ts), before the session.
import {
  blockBodySchema,
  blockCreatedResponseSchema,
  blockStateResponseSchema,
  conversationParamsSchema,
  liftBlockBodySchema,
  ownReportsResponseSchema,
  reportBodySchema,
  reportCreatedResponseSchema,
  safetyReasonsResponseSchema,
  type BlockCreatedResponse,
  type BlockPayload,
  type BlockStateResponse,
  type ConversationParams,
  type LiftBlockPayload,
  type OwnReportsResponse,
  type ReportCreatedResponse,
  type ReportPayload,
  type SafetyReasonsResponse,
} from "@influx/contracts/conversations";
import type { FastifyRequest } from "fastify";
import * as z from "zod";
import type { IdentityApp } from "../identity/routes.ts";
import type { PartyRunner } from "./party-session.ts";
import {
  blockConversation,
  liftConversationBlock,
  listOwnReports,
  readBlockState,
  readSafetyReasons,
  reportConversation,
} from "./safety.ts";

export const REPORTS_ROUTE = "/v1/me/conversations/:id/reports";
export const OWN_REPORTS_ROUTE = "/v1/me/reports";
export const BLOCK_ROUTE = "/v1/me/conversations/:id/block";
export const BLOCK_LIFT_ROUTE = "/v1/me/conversations/:id/block/lift";
export const SAFETY_REASONS_ROUTE = "/v1/me/safety-reasons";

const conversationOf = (request: FastifyRequest): string =>
  (request.params as ConversationParams).id.toLowerCase();

export function registerSafetyRoutes(
  app: IdentityApp,
  asParty: PartyRunner,
): void {
  app.post(
    REPORTS_ROUTE,
    {
      schema: {
        params: conversationParamsSchema,
        body: reportBodySchema,
        response: { 201: reportCreatedResponseSchema },
      },
    },
    async (request, reply): Promise<ReportCreatedResponse> => {
      const id = conversationOf(request);
      const body = request.body as ReportPayload;
      const created = await asParty(request, reply, "report", "id", (tx) =>
        reportConversation(
          tx,
          id,
          body.messageId?.toLowerCase(),
          body.reasonCode,
          body.comment,
        ),
      );
      request.log.info({ outcome: "reported" }, "conversations.report");
      void reply.code(201);
      return created;
    },
  );

  app.get(
    OWN_REPORTS_ROUTE,
    { schema: { response: { 200: ownReportsResponseSchema } } },
    async (request, reply): Promise<OwnReportsResponse> =>
      asParty(request, reply, "read", "id", (tx) => listOwnReports(tx)),
  );

  app.get(
    SAFETY_REASONS_ROUTE,
    { schema: { response: { 200: safetyReasonsResponseSchema } } },
    async (request, reply): Promise<SafetyReasonsResponse> =>
      asParty(request, reply, "read", "id", (tx) => readSafetyReasons(tx)),
  );

  app.get(
    BLOCK_ROUTE,
    {
      schema: {
        params: conversationParamsSchema,
        response: { 200: blockStateResponseSchema },
      },
    },
    async (request, reply): Promise<BlockStateResponse> => {
      const id = conversationOf(request);
      return asParty(request, reply, "read", "id", (tx) =>
        readBlockState(tx, id),
      );
    },
  );

  app.post(
    BLOCK_ROUTE,
    {
      schema: {
        params: conversationParamsSchema,
        body: blockBodySchema,
        response: { 201: blockCreatedResponseSchema },
      },
    },
    async (request, reply): Promise<BlockCreatedResponse> => {
      const id = conversationOf(request);
      const body = request.body as BlockPayload;
      const created = await asParty(request, reply, "block", "id", (tx) =>
        blockConversation(tx, id, body.reasonCode, body.comment),
      );
      request.log.info({ outcome: "blocked" }, "conversations.block");
      void reply.code(201);
      return created;
    },
  );

  app.post(
    BLOCK_LIFT_ROUTE,
    {
      schema: {
        params: conversationParamsSchema,
        body: liftBlockBodySchema,
        response: { 204: z.undefined() },
      },
    },
    async (request, reply): Promise<void> => {
      const id = conversationOf(request);
      const body = request.body as LiftBlockPayload;
      await asParty(request, reply, "lift", "id", (tx) =>
        liftConversationBlock(tx, id, body.liftReasonCode),
      );
      request.log.info({ outcome: "lifted" }, "conversations.block_lift");
      await reply.code(204).send();
    },
  );
}
