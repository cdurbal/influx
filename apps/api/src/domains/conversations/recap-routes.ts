// Routes of the agreement recap of a party, from a thread (docs/mvp/12 RG156 to RG161, CA89; 03 C(52); 18 T14;
// jalons/l4j/modele.md §7, §8). Web surface only, member session required, both roles:
// - GET  /v1/me/conversations/:id/recaps                 the history, the one in force first;
// - POST /v1/me/conversations/:id/recaps/:seq/agreement  the session's own agreement on the recap in force: 201
//                                                        {recapSeq, side, agreedAt, agreedByBoth}; 409 on `id`
//                                                        `recap_replaced`, `already_agreed` or a conflict of the
//                                                        thread (paused, blocked, closed, suspended).
// A thread of another, a direct exchange, an unknown recap: ONE 404 (T14). A party never proposes and never reads
// the alert of an amount: those are the backoffice's alone. Every answer is `no-store`; the rate per client
// address is server.ts's (platform/member-rate.ts), before the session.
import {
  conversationParamsSchema,
  memberRecapsResponseSchema,
  recapAgreementParamsSchema,
  recapAgreementResponseSchema,
  type ConversationParams,
  type MemberRecapsResponse,
  type RecapAgreementParams,
  type RecapAgreementResponse,
} from "@influx/contracts/conversations";
import type { IdentityApp } from "../identity/routes.ts";
import type { PartyRunner } from "./party-session.ts";
import { agreeRecap, readMyRecaps } from "./recaps.ts";

export const RECAPS_ROUTE = "/v1/me/conversations/:id/recaps";
export const RECAP_AGREEMENT_ROUTE =
  "/v1/me/conversations/:id/recaps/:seq/agreement";

export function registerRecapRoutes(
  app: IdentityApp,
  asParty: PartyRunner,
): void {
  app.get(
    RECAPS_ROUTE,
    {
      schema: {
        params: conversationParamsSchema,
        response: { 200: memberRecapsResponseSchema },
      },
    },
    async (request, reply): Promise<MemberRecapsResponse> => {
      const id = (request.params as ConversationParams).id.toLowerCase();
      return asParty(request, reply, "recap_read", "id", (tx) =>
        readMyRecaps(tx, id),
      );
    },
  );

  app.post(
    RECAP_AGREEMENT_ROUTE,
    {
      schema: {
        params: recapAgreementParamsSchema,
        response: { 201: recapAgreementResponseSchema },
      },
    },
    async (request, reply): Promise<RecapAgreementResponse> => {
      const params = request.params as RecapAgreementParams;
      const agreed = await asParty(request, reply, "recap_agree", "id", (tx) =>
        agreeRecap(tx, params.id.toLowerCase(), params.seq),
      );
      void reply.code(201);
      return agreed;
    },
  );
}
