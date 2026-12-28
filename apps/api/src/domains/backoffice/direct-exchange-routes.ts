// Routes of the direct exchange with INFLUXX for an agent, and of queue 16 « Messages sans commercial » (docs/mvp/12
// RG147 to RG152; 15 file 16; 18 T5, T14, T15; D45 to D48, D78; jalons/l4j/modele.md §1, §2, §8). Backoffice surface;
// the aal2 guard of server.ts runs first, then each handler goes through the agent gate (withBackofficeSession, the
// rate of the account per minute, the refusals of the doors as answers; conversations/gate.ts):
//   POST /v1/bo/accounts/:id/direct-exchange     {subject}: an agent opens, for an active member account, the exchange the
//        member would open himself (201 born, 200 returned), owned by the commercial of the latest approved
//        introduction, else by the queue.
//   GET  /v1/bo/direct-queue                     the entries of queue 16, the oldest wait first, with the counters: the
//        member's account and role, the subject (plain text), the delays; never a message text.
//   POST /v1/bo/direct-queue/:conversationId/take  the exchange becomes the caller's (exclusive: the loser reads a 409
//        `already_taken` on `id`; an exchange no longer waiting, 409 `entry_closed`; unknown, the one 404).
// The doors decide and journal (the opening, the take); nothing is worked out here. The take is permanent at the MVP:
// there is no « libération », a reassignment is the Lot 5's (EC-L4J-06-1). A log line names an outcome, never the
// subject, an account nor a text (D60). No amount, no rate (D48, D78). Every answer is `Cache-Control: no-store`.
import {
  DIRECT_QUEUE,
  accountParamsSchema,
  directQueueParamsSchema,
  directQueueResponseSchema,
  openDirectFromAccountBodySchema,
  openDirectFromAccountResponseSchema,
  takeDirectExchangeResponseSchema,
  type AccountParams,
  type DirectQueueParams,
  type DirectQueueResponse,
  type OpenDirectFromAccountPayload,
  type OpenDirectFromAccountResponse,
  type TakeDirectExchangeResponse,
} from "@influx/contracts/backoffice-conversations";
import type { FastifyRequest } from "fastify";
import * as z from "zod";
import type { ApiDatabase } from "../../db/index.ts";
import type { IdentityApp } from "../identity/routes.ts";
import { createAgentGate } from "./conversations/gate.ts";
import {
  callDirectQueueCounters,
  callListDirectQueue,
  callOpenDirectFromAccount,
  callTakeDirectExchange,
} from "./direct-exchange/repository.ts";
import { plainTextOf } from "./team-selection-queue/plain-text.ts";

export type DirectExchangeRoutesDependencies = {
  database: ApiDatabase;
  now: () => Date;
};

export const ACCOUNT_DIRECT_EXCHANGE_PATH =
  "/v1/bo/accounts/:id/direct-exchange";
export const DIRECT_QUEUE_PATH = "/v1/bo/direct-queue";
export const DIRECT_QUEUE_TAKE_PATH =
  "/v1/bo/direct-queue/:conversationId/take";

/** The member's subject served to an agent as plain text; nothing left of it is no subject at all. */
function plainOrNull(value: string | null): string | null {
  if (value === null) {
    return null;
  }
  const plain = plainTextOf(value).trim();
  return plain === "" ? null : plain;
}

const entryRowSchema = z.strictObject({
  conversation_id: z.uuid(),
  member_account_id: z.uuid(),
  member_role: z.enum(["advertiser", "creator"]),
  subject: z.string().nullable(),
  state: z.string(),
  opened_at: z.string(),
  previous_owner_agent_id: z.uuid().nullable(),
  awaiting_reply: z.boolean(),
  waiting_since: z.string().nullable(),
  claim_due_at: z.string().nullable(),
  last_message_at: z.string().nullable(),
  dormant: z.boolean(),
});

export function registerDirectExchangeRoutes(
  app: IdentityApp,
  dependencies: DirectExchangeRoutesDependencies,
): void {
  const asAgent = createAgentGate(dependencies.database, dependencies.now);

  app.post(
    ACCOUNT_DIRECT_EXCHANGE_PATH,
    {
      schema: {
        params: accountParamsSchema,
        body: openDirectFromAccountBodySchema,
        response: {
          200: openDirectFromAccountResponseSchema,
          201: openDirectFromAccountResponseSchema,
        },
      },
    },
    async (request, reply): Promise<OpenDirectFromAccountResponse> => {
      const accountId = (request.params as AccountParams).id.toLowerCase();
      const body = request.body as OpenDirectFromAccountPayload;
      return asAgent(request, reply, "direct_open", "id", async (tx) => {
        const opened = await callOpenDirectFromAccount(
          tx,
          accountId,
          body.subject,
        );
        if (opened === null) {
          throw new Error("open_direct returned nothing");
        }
        void reply.code(opened.created ? 201 : 200);
        return {
          conversationId: opened.conversation_id,
          created: opened.created,
        };
      });
    },
  );

  app.get(
    DIRECT_QUEUE_PATH,
    { schema: { response: { 200: directQueueResponseSchema } } },
    async (request, reply): Promise<DirectQueueResponse> =>
      asAgent(request, reply, "direct_queue", "id", async (tx) => {
        const rows = await callListDirectQueue(tx);
        const counters = await callDirectQueueCounters(tx);
        if (counters === null) {
          throw new Error("direct_queue_counters returned nothing");
        }
        return {
          asOf: counters.as_of,
          counters: {
            queue: DIRECT_QUEUE,
            pending: counters.pending,
            oldestWaitingSince: counters.oldest_waiting_since,
            awaitingReply: counters.awaiting_reply,
            neverClaimed: counters.never_claimed,
            neverClaimedSince: counters.never_claimed_since,
            dormant: counters.dormant,
            policy: {
              claimTargetMinutes: counters.claim_target_minutes,
              decisionMinutes: counters.decision_minutes,
            },
          },
          items: rows.map((row) => {
            const r = entryRowSchema.parse(row);
            return {
              conversationId: r.conversation_id,
              memberAccountId: r.member_account_id,
              memberRole: r.member_role,
              subject: plainOrNull(r.subject),
              state: r.state as DirectQueueResponse["items"][number]["state"],
              openedAt: r.opened_at,
              previousOwnerAgentId: r.previous_owner_agent_id,
              awaitingReply: r.awaiting_reply,
              waitingSince: r.waiting_since,
              claimDueAt: r.claim_due_at,
              lastMessageAt: r.last_message_at,
              dormant: r.dormant,
            };
          }),
        };
      }),
  );

  app.post(
    DIRECT_QUEUE_TAKE_PATH,
    {
      schema: {
        params: directQueueParamsSchema,
        response: { 200: takeDirectExchangeResponseSchema },
      },
    },
    async (
      request: FastifyRequest,
      reply,
    ): Promise<TakeDirectExchangeResponse> => {
      const conversationId = (
        request.params as DirectQueueParams
      ).conversationId.toLowerCase();
      return asAgent(request, reply, "direct_take", "id", async (tx) => {
        const taken = await callTakeDirectExchange(tx, conversationId);
        if (taken === null) {
          throw new Error("take_direct_exchange returned nothing");
        }
        return {
          conversationId: taken.conversation_id,
          ownerAssignedAt: taken.owner_assigned_at,
        };
      });
    },
  );
}
