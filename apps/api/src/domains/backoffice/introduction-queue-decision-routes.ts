// The decisions of queue 8 of the backoffice, « mises en relation à valider » (docs/mvp/13 RG39 to RG47, RG83,
// RG109.4; 11 RG92; 15 RG36; 18 TM3.6, T16; archives/jalons/l4c/modele.md §6, §7; l4c-fiche invariants 1 to 4, 6 to 8).
// Backoffice surface; the aal2 guard of server.ts runs first, then each handler reads and writes through the
// session of the request (agent and admin alike); a member never reaches these routes.
//   POST …/:id/approve                  the holder of the live claim. Both acceptances there (RG43): without
//        `confirmReveal` the base refuses before any write (409 `reveal` / reveal_confirmation_required); with
//        it, the door judges the second factor of THIS session (`context.sessionId`, never the body) and its
//        refusal is told apart by withSensitiveAction(): no fresh R -> 403 reauthentication_required.
//   POST …/:id/reject                   the holder; a reason of the list of the entry's origin (13 RG83, 11
//        RG92), a comment where the reason asks one (`other`); the initiator reads the neutral sentence.
//   POST …/:id/reassign                 an approved introduction, a typed reason (13 RG47), a comment for
//        `other`; no second factor, no peer (D84); the history of its owners keeps both lines.
//   GET  …/:id/reassign-candidates      the agents it may be handed to (never its owner nor a party's, 15 RG36).
//   GET  /v1/bo/introductions/reasons   the active reasons by origin, correctable or not, with the sentence the
//        initiator reads (FR and EN: the agent does not choose the member's language, EC-L4C-03-1).
// An entry the caller may not see (unknown, a party, masked by 13 RG35) answers the one 404 of an address that
// does not exist BEFORE any door could answer otherwise (0410 reassign does not read the mask). Every refusal of
// a door is mapped by introduction-queue/refusals.ts into the envelope: no SQL text is ever served. No amount,
// rate nor tariff (D48, D78). Every answer is `Cache-Control: no-store`.
import {
  entryParamsSchema,
  type EntryParams,
} from "@influx/contracts/backoffice-queues";
import {
  approveIntroductionRequestSchema,
  approveIntroductionResponseSchema,
  introductionReasonsQuerySchema,
  introductionReasonsResponseSchema,
  introductionReassignCandidatesResponseSchema,
  reassignIntroductionRequestSchema,
  reassignIntroductionResponseSchema,
  rejectIntroductionRequestSchema,
  rejectIntroductionResponseSchema,
  type ApproveIntroductionRequest,
  type ApproveIntroductionResponse,
  type IntroductionReasonsQuery,
  type IntroductionReasonsResponse,
  type IntroductionReassignCandidatesResponse,
  type ReassignIntroductionRequest,
  type ReassignIntroductionResponse,
  type RejectIntroductionRequest,
  type RejectIntroductionResponse,
} from "@influx/contracts/backoffice-introductions";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApiDatabase, Transaction } from "../../db/index.ts";
import {
  withBackofficeSession,
  withSensitiveAction,
  type BackofficeContext,
} from "../identity/backoffice-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import { isForbidden } from "./action-guards.ts";
import {
  approveIntroduction,
  reassignCandidatesOf,
  reassignIntroduction,
  rejectIntroduction,
  rejectionReasonsOf,
} from "./introduction-queue/decisions/repository.ts";
import { refusalMessageOf } from "./introduction-queue/reason-messages.ts";
import { introductionRefusalOf } from "./introduction-queue/refusals.ts";
import { readIntroductionContext } from "./introduction-queue/repository.ts";
import { INTRODUCTIONS_PATH } from "./introduction-queue-routes.ts";
import { displayNameOf } from "./queues/decisions/repository.ts";

export type IntroductionQueueDecisionDependencies = { database: ApiDatabase };

function commentOf(comment: string | undefined): string | null {
  return comment === undefined || comment === "" ? null : comment;
}

export function registerIntroductionQueueDecisionRoutes(
  app: IdentityApp,
  dependencies: IntroductionQueueDecisionDependencies,
): void {
  const { database } = dependencies;

  function inSession<T>(
    request: FastifyRequest,
    reply: FastifyReply,
    work: (tx: Transaction, context: BackofficeContext) => Promise<T>,
  ): Promise<T> {
    void reply.header("cache-control", "no-store");
    return withBackofficeSession(database, request, reply, work);
  }

  /** One door, in a savepoint: its refusal leaves the transaction readable and becomes the answer. */
  async function act<T>(
    tx: Transaction,
    introductionId: string,
    door: (savepoint: Transaction) => Promise<T>,
  ): Promise<T> {
    try {
      return await tx.transaction(door);
    } catch (error) {
      throw await introductionRefusalOf(tx, error, introductionId);
    }
  }

  /** 13 RG35, no oracle: an entry the caller may not see answers the 404 of the opening first. */
  async function visibleOrNotFound(
    tx: Transaction,
    introductionId: string,
  ): Promise<void> {
    await act(tx, introductionId, (savepoint) =>
      readIntroductionContext(savepoint, introductionId),
    );
  }

  app.post(
    `${INTRODUCTIONS_PATH}/:id/approve`,
    {
      schema: {
        params: entryParamsSchema,
        body: approveIntroductionRequestSchema,
        response: { 200: approveIntroductionResponseSchema },
      },
    },
    async (request, reply): Promise<ApproveIntroductionResponse> => {
      const id = (request.params as EntryParams).id.toLowerCase();
      const body = request.body as ApproveIntroductionRequest;
      if (body?.confirmReveal !== true) {
        // RG43: without the gesture, two acceptances are refused before any write (409 `reveal`)
        return inSession(request, reply, async (tx, context) => {
          await visibleOrNotFound(tx, id);
          return act(tx, id, (savepoint) =>
            approveIntroduction(savepoint, id, context.sessionId, false),
          );
        });
      }
      void reply.header("cache-control", "no-store");
      return withSensitiveAction(
        database,
        request,
        reply,
        async (tx, context) => {
          await visibleOrNotFound(tx, id);
          try {
            return await tx.transaction((savepoint) =>
              approveIntroduction(savepoint, id, context.sessionId, true),
            );
          } catch (error) {
            // the refusal of the second factor (42501) reaches withSensitiveAction() as the base said it:
            // after the rollback, no fresh R on this session -> 403 reauthentication_required
            if (isForbidden(error)) throw error;
            throw await introductionRefusalOf(tx, error, id);
          }
        },
      );
    },
  );

  app.post(
    `${INTRODUCTIONS_PATH}/:id/reject`,
    {
      schema: {
        params: entryParamsSchema,
        body: rejectIntroductionRequestSchema,
        response: { 200: rejectIntroductionResponseSchema },
      },
    },
    async (request, reply): Promise<RejectIntroductionResponse> => {
      const id = (request.params as EntryParams).id.toLowerCase();
      const body = request.body as RejectIntroductionRequest;
      return inSession(request, reply, async (tx) => {
        await visibleOrNotFound(tx, id);
        await act(tx, id, (savepoint) =>
          rejectIntroduction(
            savepoint,
            id,
            body.reasonCode,
            commentOf(body.comment),
          ),
        );
        return { outcome: "rejected" as const, reasonCode: body.reasonCode };
      });
    },
  );

  app.post(
    `${INTRODUCTIONS_PATH}/:id/reassign`,
    {
      schema: {
        params: entryParamsSchema,
        body: reassignIntroductionRequestSchema,
        response: { 200: reassignIntroductionResponseSchema },
      },
    },
    async (request, reply): Promise<ReassignIntroductionResponse> => {
      const id = (request.params as EntryParams).id.toLowerCase();
      const body = request.body as ReassignIntroductionRequest;
      return inSession(request, reply, async (tx) => {
        await visibleOrNotFound(tx, id);
        const reassigned = await act(tx, id, (savepoint) =>
          reassignIntroduction(
            savepoint,
            id,
            body.newOwnerId.toLowerCase(),
            body.reasonCode,
            commentOf(body.comment),
          ),
        );
        return {
          owner: {
            accountId: reassigned.ownerAgentId,
            displayName: await displayNameOf(tx, reassigned.ownerAgentId),
          },
          dealId: reassigned.dealId,
          conversationId: reassigned.conversationId,
        };
      });
    },
  );

  app.get(
    `${INTRODUCTIONS_PATH}/:id/reassign-candidates`,
    {
      schema: {
        params: entryParamsSchema,
        response: { 200: introductionReassignCandidatesResponseSchema },
      },
    },
    async (request, reply): Promise<IntroductionReassignCandidatesResponse> => {
      const id = (request.params as EntryParams).id.toLowerCase();
      return inSession(request, reply, async (tx) => {
        await visibleOrNotFound(tx, id);
        return {
          candidates: await act(tx, id, (savepoint) =>
            reassignCandidatesOf(savepoint, id),
          ),
        };
      });
    },
  );

  app.get(
    `${INTRODUCTIONS_PATH}/reasons`,
    {
      schema: {
        querystring: introductionReasonsQuerySchema,
        response: { 200: introductionReasonsResponseSchema },
      },
    },
    async (request, reply): Promise<IntroductionReasonsResponse> => {
      const { origin } = request.query as IntroductionReasonsQuery;
      const rows = await inSession(request, reply, async (tx) =>
        // an INFLUXX proposal is never refused through list A (L4E): no reason
        origin === "influx_proposal"
          ? []
          : rejectionReasonsOf(tx, origin ?? null),
      );
      return {
        reasons: rows.map((row) => ({
          ...row,
          message: refusalMessageOf(row.origin, row.code),
        })),
      };
    },
  );
}
