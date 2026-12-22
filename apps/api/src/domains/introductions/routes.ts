// Routes of the members' own introductions (docs/mvp/13 RG14, RG15, RG63, RG67, RG70; 11 RG47, RG51, RG76;
// 03 C(18); 18 T14, TM3.3; D45, D46, D48, D78; jalons/l4b/modele.md §4, §7, §8; fiche invariants 1 to 4,
// 7, 10, 11). Web surface only, member session required:
// - POST /v1/me/contact-requests            a brand, by alias (1 to 25), one door call per alias;
// - POST /v1/me/applications                a creator, the exact fields of RG47 (no price, D78);
// - GET  /v1/me/introductions               both member roles, their own, by the projection alone;
// - GET  /v1/me/introductions/:id           the one;
// - POST /v1/me/introductions/:id/withdraw  its initiator, before the reveal.
// The writes go through matching.open_introduction() and matching.withdraw_introduction(), the reads
// through matching.read_own_introduction_cards(): no table of `matching` is read. A gesture of a member
// creates a queue entry and nothing else: no conversation, no participant, no deal (TM3.3); nothing is
// sent to the other party, which sees nothing before approval (C(18)). The answers:
// - an opening: 200 with a state; every refusal merged into `unavailable`, a cap of the caller's own
//   into `cap_reached` with its key (11 RG62); `stale_terms` (the CGU version shown is no longer in
//   force): 409 on `termsVersionId`; a body the contract refuses: 400 before the session;
// - an identifier unknown, of another member, invisible, revealed or closed (withdrawal), and any other
//   role: 404 `not_found`, the same code and body as an address that does not exist (T14.3 to T14.5);
// - the door's lock contended (40001): 429 with Retry-After, nothing written.
// The texts reach the base as typed; their contact signals are given back to their author and never
// stored nor logged (RG51). A log line names an outcome, never an account, an alias nor a text (D60).
// Every answer is `no-store`. The rate per client address of the two openings is server.ts's
// (platform/member-rate.ts), before the session; the caps are the base's (P1, P2, P5).
import {
  applicationBodySchema,
  applicationResponseSchema,
  contactRequestBodySchema,
  contactRequestResponseSchema,
  introductionListResponseSchema,
  introductionParamsSchema,
  introductionResponseSchema,
  introductionWithdrawalResponseSchema,
  STALE_TERMS_ISSUE,
  type ApplicationPayload,
  type ApplicationResponse,
  type ContactRequestPayload,
  type ContactRequestResponse,
  type IntroductionListResponse,
  type IntroductionParams,
  type IntroductionResponse,
  type IntroductionWithdrawalResponse,
} from "@influx/contracts/introductions";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApiDatabase, Transaction } from "../../db/index.ts";
import { sqlDetailOf, sqlStateOf } from "../../db/sql-state.ts";
import { ApiError, RetryLaterError } from "../../platform/errors.ts";
import {
  withMemberSession,
  type MemberContext,
} from "../identity/member-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import {
  apply,
  IntroductionNotVisibleError,
  readOwnIntroduction,
  readOwnIntroductions,
  requestContacts,
  withdraw,
} from "./introductions.ts";

export type IntroductionRoutesDependencies = {
  database: ApiDatabase;
  now: () => Date;
};

export const CONTACT_REQUESTS_ROUTE = "/v1/me/contact-requests";
export const APPLICATIONS_ROUTE = "/v1/me/applications";
export const INTRODUCTIONS_ROUTE = "/v1/me/introductions";
export const INTRODUCTION_ROUTE = "/v1/me/introductions/:id";
export const INTRODUCTION_WITHDRAW_ROUTE = "/v1/me/introductions/:id/withdraw";

/** Seconds a client is asked to wait when the door's births contended three times (40001). */
const CONTENTION_RETRY_AFTER_SECONDS = 1;

type MemberRole = "advertiser" | "creator";

/** A refusal the door raised, as the answer of the API; else null (a fault, answered as 500). */
function doorRefusalOf(error: unknown): Error | null {
  if (error instanceof IntroductionNotVisibleError) {
    return new ApiError("not_found");
  }
  const state = sqlStateOf(error);
  const detail = sqlDetailOf(error);
  // T14.3, T14.4, T14.5: unknown, foreign, invisible (a refused request of a brand to its creator),
  // revealed or closed answer as an address that does not exist. A missing GRANT is 42501 too, without
  // this DETAIL: a fault, never this answer.
  if (
    (state === "42501" && detail === "introduction_forbidden") ||
    (state === "P0002" && detail === "introduction_not_found")
  ) {
    return new ApiError("not_found");
  }
  if (state === "55000" && detail === "stale_terms") {
    return new ApiError("conflict", [
      { path: "termsVersionId", issue: STALE_TERMS_ISSUE },
    ]);
  }
  if (state === "22023" && detail === "introduction_arguments") {
    // a format the reference lists do not hold (or no longer hold): the contract checked the rest
    return new ApiError("validation_failed", [
      { path: "formats", issue: "introduction_arguments" },
    ]);
  }
  if (state === "40001" && detail === "introduction_contention") {
    return new RetryLaterError("rate_limited", CONTENTION_RETRY_AFTER_SECONDS);
  }
  return null;
}

export function registerIntroductionRoutes(
  app: IdentityApp,
  dependencies: IntroductionRoutesDependencies,
): void {
  const { database, now } = dependencies;

  /**
   * Runs `work` in the transaction of a member of one of `roles`: another role is "no such route"
   * (T14.3), before any door and before the terms gate; a refusal of a door is its answer.
   */
  async function asMember<T>(
    roles: readonly MemberRole[],
    request: FastifyRequest,
    reply: FastifyReply,
    work: (tx: Transaction) => Promise<T>,
  ): Promise<T> {
    void reply.header("cache-control", "no-store");
    try {
      return await withMemberSession(
        database,
        request,
        reply,
        now,
        async (tx, context: MemberContext) => {
          if (!(roles as readonly string[]).includes(context.role)) {
            throw new ApiError("not_found");
          }
          if (context.termsToAccept !== null) {
            throw new ApiError("terms_acceptance_required");
          }
          return work(tx);
        },
        { terms: "exempt" },
      );
    } catch (error) {
      const refusal = doorRefusalOf(error);
      if (refusal === null) {
        throw error;
      }
      request.log.info(
        { outcome: sqlDetailOf(error) ?? "not_visible" },
        "introductions.member_gesture.refused",
      );
      throw refusal;
    }
  }

  /** The introduction of the path, lower case as the base writes it. */
  const introductionOf = (request: FastifyRequest): string =>
    (request.params as IntroductionParams).id.toLowerCase();

  app.post(
    CONTACT_REQUESTS_ROUTE,
    {
      schema: {
        body: contactRequestBodySchema,
        response: { 200: contactRequestResponseSchema },
      },
    },
    async (request, reply): Promise<ContactRequestResponse> => {
      const body = request.body as ContactRequestPayload;
      return asMember(["advertiser"], request, reply, (tx) =>
        requestContacts(tx, body),
      );
    },
  );

  app.post(
    APPLICATIONS_ROUTE,
    {
      schema: {
        body: applicationBodySchema,
        response: { 200: applicationResponseSchema },
      },
    },
    async (request, reply): Promise<ApplicationResponse> => {
      const body = request.body as ApplicationPayload;
      return asMember(["creator"], request, reply, (tx) => apply(tx, body));
    },
  );

  app.get(
    INTRODUCTIONS_ROUTE,
    { schema: { response: { 200: introductionListResponseSchema } } },
    async (request, reply): Promise<IntroductionListResponse> => {
      const introductions = await asMember(
        ["advertiser", "creator"],
        request,
        reply,
        (tx) => readOwnIntroductions(tx),
      );
      return { introductions };
    },
  );

  app.get(
    INTRODUCTION_ROUTE,
    {
      schema: {
        params: introductionParamsSchema,
        response: { 200: introductionResponseSchema },
      },
    },
    async (request, reply): Promise<IntroductionResponse> => {
      const id = introductionOf(request);
      const introduction = await asMember(
        ["advertiser", "creator"],
        request,
        reply,
        (tx) => readOwnIntroduction(tx, id),
      );
      return { introduction };
    },
  );

  app.post(
    INTRODUCTION_WITHDRAW_ROUTE,
    {
      schema: {
        params: introductionParamsSchema,
        response: { 200: introductionWithdrawalResponseSchema },
      },
    },
    async (request, reply): Promise<IntroductionWithdrawalResponse> => {
      const id = introductionOf(request);
      return asMember(["advertiser", "creator"], request, reply, (tx) =>
        withdraw(tx, id),
      );
    },
  );
}
