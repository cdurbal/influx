// Routes of the agreement recap of a thread for an INFLUXX agent (docs/mvp/12 RG156 to RG161, CA88, CA89; 03 C(52);
// 18 T14; l4j/modele.md §7, §8). Backoffice surface; the aal2 guard of server.ts runs first, then the gate of the
// conversation routes (conversations/gate.ts), agent and administrator alike:
//   GET  /v1/bo/conversations/:id/recaps?readSessionId=   the history, the one in force first (120 a minute);
//   POST /v1/bo/conversations/:id/recaps                  {deliverables, schedule, validation?, usageRights?}: 201
//        {recapSeq, proposedAt} (10 a minute); an amount 422 `amount_forbidden`, a contact detail 422
//        `contact_forbidden`, each on the field's path, nothing written;
//   GET  /v1/bo/conversations/:id/recap-draft             the prefill from the published campaign (120 a minute).
// An unknown thread or a forbidden caller: ONE 404; `not_participant`, `conversation_paused`,
// `conversation_not_writable`, `read_log_required`: 409 on `id`; a direct exchange 400 `recap_not_applicable`.
// An agent never agrees: the agreement is a member's route alone (member-routes.ts). A log line names an outcome,
// never an account nor a text (D60); every answer is `no-store`.
import {
  agentRecapsQuerySchema,
  agentRecapsResponseSchema,
  proposeRecapBodySchema,
  proposeRecapResponseSchema,
  recapDraftResponseSchema,
  type AgentRecapsQuery,
  type AgentRecapsResponse,
  type ProposeRecapPayload,
  type ProposeRecapResponse,
  type RecapDraftResponse,
} from "@influx/contracts/backoffice-conversations";
import {
  conversationParamsSchema,
  type ConversationParams,
} from "@influx/contracts/conversations";
import type { FastifyRequest } from "fastify";
import type { ApiDatabase } from "../../db/index.ts";
import { ApiError } from "../../platform/errors.ts";
import type { IdentityApp } from "../identity/routes.ts";
import { createAgentGate } from "./conversations/gate.ts";
import {
  proposeRecap,
  readAgentRecaps,
  readRecapDraft,
} from "./conversations/recaps.ts";

export type AgentRecapRoutesDependencies = {
  database: ApiDatabase;
  now: () => Date;
};

export const AGENT_RECAPS_PATH = "/v1/bo/conversations/:id/recaps";
export const AGENT_RECAP_DRAFT_PATH = "/v1/bo/conversations/:id/recap-draft";

export function registerAgentRecapRoutes(
  app: IdentityApp,
  dependencies: AgentRecapRoutesDependencies,
): void {
  const asAgent = createAgentGate(dependencies.database, dependencies.now);

  const conversationOf = (request: FastifyRequest): string =>
    (request.params as ConversationParams).id.toLowerCase();

  app.get(
    AGENT_RECAPS_PATH,
    {
      schema: {
        params: conversationParamsSchema,
        querystring: agentRecapsQuerySchema,
        response: { 200: agentRecapsResponseSchema },
      },
    },
    async (request, reply): Promise<AgentRecapsResponse> => {
      const id = conversationOf(request);
      const query = request.query as AgentRecapsQuery;
      return asAgent(request, reply, "recap_read", "readSessionId", (tx) =>
        readAgentRecaps(tx, id, query.readSessionId?.toLowerCase()),
      );
    },
  );

  app.post(
    AGENT_RECAPS_PATH,
    {
      schema: {
        params: conversationParamsSchema,
        body: proposeRecapBodySchema,
        response: { 201: proposeRecapResponseSchema },
      },
    },
    async (request, reply): Promise<ProposeRecapResponse> => {
      const id = conversationOf(request);
      const body = request.body as ProposeRecapPayload;
      try {
        const proposed = await asAgent(
          request,
          reply,
          "recap_propose",
          "id",
          (tx) => proposeRecap(tx, id, body),
        );
        void reply.code(201);
        return proposed;
      } catch (error) {
        if (
          error instanceof ApiError &&
          (error.code === "amount_forbidden" ||
            error.code === "contact_forbidden")
        ) {
          // the outcome alone: never a text of the recap (D60)
          request.log.info(
            { outcome: error.code, gesture: "recap_propose" },
            "conversations.agent_gesture.refused",
          );
        }
        throw error;
      }
    },
  );

  app.get(
    AGENT_RECAP_DRAFT_PATH,
    {
      schema: {
        params: conversationParamsSchema,
        response: { 200: recapDraftResponseSchema },
      },
    },
    async (request, reply): Promise<RecapDraftResponse> => {
      const id = conversationOf(request);
      return asAgent(request, reply, "recap_draft", "id", (tx) =>
        readRecapDraft(tx, id),
      );
    },
  );
}
