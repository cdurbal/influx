// Routes of the invitation of an introduction, its acceptance, its decline and the revealed reads
// (docs/mvp/13 RG61, RG68 to RG70, RG73, RG76, RG77, RG88, RG89; 17 §7.2; 18 T16, T18 d to g; D46, D48,
// D78, D128; archives/jalons/l4d/modele.md §1 to §3, §7). Web surface only, member session required, both roles:
// - GET  /v1/me/introductions/:id/invitation  a party of an approved introduction not revealed, whose
//                                             own acceptance is not valid (RG73);
// - POST /v1/me/introductions/:id/acceptance  {confirmed: true, termsVersionId}: the box and the CGU
//                                             version in force, checked again by the door (RG68, RG70);
// - POST /v1/me/introductions/:id/decline     {reasonCode}: list B, `other` without a comment (RG89);
// - GET  /v1/me/introductions/:id/revealed    once revealed: the brand reads the creator's lines (layer
//                                             I), the creator the first name of the brand's contact.
// Through four doors (0408, 0426, 0427) and the projection of 0419: no table is read, nothing is filtered
// in Node, and the reveal is the door's alone (identity_revealed_at, the conversation, the e-mails). The
// answers:
// - every `introduction_forbidden` of a read, an id unknown or of another member, and any other role or
//   surface (an agent, an administrator): 404 `not_found`, the body of an address that does not exist
//   (T18 e);
// - an act on an introduction the caller still sees but whose state moved on (pending, refused, expired,
//   declined, revealed): 409 on `id` (`introduction_unavailable`), as when the other party is no longer
//   active; a CGU version no longer in force: 409 on `termsVersionId` (`stale_terms`); nothing written;
// - a box not ticked or a reason the base refuses: 400 with its path; a body the contract refuses: 400
//   before the session.
// A log line names an outcome, never an account nor a text (D60). Every answer is `no-store`; the rate
// per client address is server.ts's (platform/member-rate.ts), before the session.
import {
  ACCEPTANCE_NOT_CONFIRMED_ISSUE,
  acceptanceBodySchema,
  DECLINE_REASON_INVALID_ISSUE,
  declineBodySchema,
  INTRODUCTION_UNAVAILABLE_ISSUE,
  introductionParamsSchema,
  introductionResponseSchema,
  invitationResponseSchema,
  STALE_TERMS_ISSUE,
  type AcceptancePayload,
  type DeclinePayload,
  type IntroductionParams,
  type IntroductionResponse,
  type InvitationResponse,
} from "@influx/contracts/introductions";
import {
  revealedPartyResponseSchema,
  type RevealedPartyResponse,
} from "@influx/contracts/introduction-reveal";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApiDatabase, Transaction } from "../../db/index.ts";
import { sqlDetailOf, sqlStateOf } from "../../db/sql-state.ts";
import { ApiError } from "../../platform/errors.ts";
import {
  withMemberSession,
  type MemberContext,
} from "../identity/member-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import { IntroductionNotVisibleError } from "./introductions.ts";
import {
  accept,
  decline,
  IntroductionUnavailableError,
  readInvitation,
  readRevealedParty,
} from "./invitations.ts";

export type InvitationRoutesDependencies = {
  database: ApiDatabase;
  now: () => Date;
};

export const INVITATION_ROUTE = "/v1/me/introductions/:id/invitation";
export const ACCEPTANCE_ROUTE = "/v1/me/introductions/:id/acceptance";
export const DECLINE_ROUTE = "/v1/me/introductions/:id/decline";
export const REVEALED_ROUTE = "/v1/me/introductions/:id/revealed";

const MEMBER_ROLES: readonly string[] = ["advertiser", "creator"];

/** A refusal a door raised, as the answer of the API, with the outcome it logs; else null (a fault). */
function refusalOf(error: unknown): { answer: Error; outcome: string } | null {
  if (error instanceof IntroductionUnavailableError) {
    return {
      answer: new ApiError("conflict", [
        { path: "id", issue: INTRODUCTION_UNAVAILABLE_ISSUE },
      ]),
      outcome: INTRODUCTION_UNAVAILABLE_ISSUE,
    };
  }
  if (error instanceof IntroductionNotVisibleError) {
    return { answer: new ApiError("not_found"), outcome: "not_visible" };
  }
  const state = sqlStateOf(error);
  const detail = sqlDetailOf(error);
  if (detail === null) {
    // a missing GRANT is 42501 too, without a DETAIL: a fault, never a refusal
    return null;
  }
  // T18 e: unknown, foreign, not approved, revealed; and a suspended caller, whose session the guard of
  // the session refuses first (EC-L4D-06-2)
  if (
    (state === "42501" &&
      (detail === "introduction_forbidden" ||
        detail === "account_suspended")) ||
    (state === "P0002" && detail === "introduction_not_found")
  ) {
    return { answer: new ApiError("not_found"), outcome: detail };
  }
  if (state === "55000" && detail === "stale_terms") {
    return {
      answer: new ApiError("conflict", [
        { path: "termsVersionId", issue: STALE_TERMS_ISSUE },
      ]),
      outcome: detail,
    };
  }
  if (state === "55000" && detail === "introduction_unavailable") {
    // the other party is no longer active (0408): the act is no longer possible
    return {
      answer: new ApiError("conflict", [
        { path: "id", issue: INTRODUCTION_UNAVAILABLE_ISSUE },
      ]),
      outcome: detail,
    };
  }
  if (state === "22023" && detail === "acceptance_not_confirmed") {
    return {
      answer: new ApiError("validation_failed", [
        { path: "confirmed", issue: ACCEPTANCE_NOT_CONFIRMED_ISSUE },
      ]),
      outcome: detail,
    };
  }
  if (
    state === "22023" &&
    (detail === "decline_reason_invalid" ||
      detail === "decline_comment_required" ||
      detail === "decline_comment_too_long")
  ) {
    return {
      answer: new ApiError("validation_failed", [
        { path: "reasonCode", issue: DECLINE_REASON_INVALID_ISSUE },
      ]),
      outcome: detail,
    };
  }
  return null;
}

export function registerInvitationRoutes(
  app: IdentityApp,
  dependencies: InvitationRoutesDependencies,
): void {
  const { database, now } = dependencies;

  /**
   * Runs `work` in the transaction of a member: another role is "no such route" (T18 e), before any door
   * and before the terms gate; a refusal of a door is its answer.
   */
  async function asParty<T>(
    request: FastifyRequest,
    reply: FastifyReply,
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
      const refusal = refusalOf(error);
      if (refusal === null) {
        throw error;
      }
      request.log.info(
        { outcome: refusal.outcome },
        "introductions.invitation_gesture.refused",
      );
      throw refusal.answer;
    }
  }

  /** The introduction of the path, lower case as the base writes it. */
  const introductionOf = (request: FastifyRequest): string =>
    (request.params as IntroductionParams).id.toLowerCase();

  app.get(
    INVITATION_ROUTE,
    {
      schema: {
        params: introductionParamsSchema,
        response: { 200: invitationResponseSchema },
      },
    },
    async (request, reply): Promise<InvitationResponse> => {
      const id = introductionOf(request);
      return asParty(request, reply, (tx) => readInvitation(tx, id));
    },
  );

  app.post(
    ACCEPTANCE_ROUTE,
    {
      schema: {
        params: introductionParamsSchema,
        body: acceptanceBodySchema,
        response: { 200: introductionResponseSchema },
      },
    },
    async (request, reply): Promise<IntroductionResponse> => {
      const id = introductionOf(request);
      const body = request.body as AcceptancePayload;
      const introduction = await asParty(request, reply, (tx) =>
        accept(tx, id, body),
      );
      return { introduction };
    },
  );

  app.post(
    DECLINE_ROUTE,
    {
      schema: {
        params: introductionParamsSchema,
        body: declineBodySchema,
        response: { 200: introductionResponseSchema },
      },
    },
    async (request, reply): Promise<IntroductionResponse> => {
      const id = introductionOf(request);
      const body = request.body as DeclinePayload;
      const introduction = await asParty(request, reply, (tx) =>
        decline(tx, id, body),
      );
      return { introduction };
    },
  );

  app.get(
    REVEALED_ROUTE,
    {
      schema: {
        params: introductionParamsSchema,
        response: { 200: revealedPartyResponseSchema },
      },
    },
    async (request, reply): Promise<RevealedPartyResponse> => {
      const id = introductionOf(request);
      return asParty(request, reply, (tx, context) =>
        readRevealedParty(tx, id, context.role),
      );
    },
  );
}
