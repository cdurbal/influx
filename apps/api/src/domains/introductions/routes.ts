// Routes of the members' own introductions (docs/mvp/13 RG14, RG15, RG63, RG67, RG70; 11 RG47, RG51, RG76;
// 03 C(18); 18 T14, TM3.3; D45, D46, D48, D78; jalons/l4b/modele.md §4, §7, §8; fiche invariants 1 to 4,
// 7, 10, 11; L4B line 04: 10 RG53, 11 RG46, RG52, RG63, jalons/l4b/modele.md §2, §3, §6). Web surface only,
// member session required:
// - POST /v1/me/contact-requests            a brand, by alias (1 to 25), one door call per alias;
// - POST /v1/me/applications                a creator, the exact fields of RG47 (no price, D78);
// - GET  /v1/me/introductions               both member roles, their own, by the projection alone;
// - GET  /v1/me/introductions/:id           the one;
// - POST /v1/me/introductions/:id/withdraw  its initiator, before the reveal;
// - GET  /v1/me/counters                    its caps (a creator P1, P2; a brand P5), never P3 nor P4;
// - GET|PUT|DELETE /v1/me/application-drafts/:campaignId   a creator's draft of an application (RG52);
// - GET  /v1/me/application-eligibility/:campaignId        a creator's five conditions of RG46;
// - GET  /v1/me/contact-requests/pair/:alias               a brand's state for a pair (10 RG53).
// The campaign of a draft or an eligibility the creator may not reach (unknown, closed, invisible) answers
// as an address that does not exist, like every identifier of another (T14); the door of the record
// journals and refuses as for the page, the refusal answered after the COMMIT. No amount anywhere (D78).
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
  applicationDraftBodySchema,
  applicationDraftDeletedResponseSchema,
  applicationDraftResponseSchema,
  applicationDraftSavedResponseSchema,
  applicationEligibilityResponseSchema,
  campaignParamsSchema,
  counterListResponseSchema,
  FORMAT_NOT_OFFERED_ISSUE,
  pairParamsSchema,
  pairStateResponseSchema,
  applicationResponseSchema,
  contactRequestBodySchema,
  contactRequestResponseSchema,
  introductionListResponseSchema,
  introductionParamsSchema,
  introductionResponseSchema,
  introductionWithdrawalResponseSchema,
  STALE_TERMS_ISSUE,
  type ApplicationDraftDeletedResponse,
  type ApplicationDraftPayload,
  type ApplicationDraftResponse,
  type ApplicationDraftSavedResponse,
  type ApplicationEligibilityResponse,
  type ApplicationPayload,
  type ApplicationResponse,
  type CampaignParams,
  type ContactRequestPayload,
  type ContactRequestResponse,
  type CounterListResponse,
  type IntroductionListResponse,
  type IntroductionParams,
  type IntroductionResponse,
  type IntroductionWithdrawalResponse,
  type PairParams,
  type PairStateResponse,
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
import type { OpenCampaignRefusal } from "../search/open-campaigns/open-campaigns.ts";
import {
  apply,
  IntroductionNotVisibleError,
  readOwnIntroduction,
  readOwnIntroductions,
  requestContacts,
  withdraw,
} from "./introductions.ts";
import {
  discardDraft,
  readDraft,
  readEligibility,
  readOwnCounters,
  readPairState,
  saveDraft,
} from "./member-reads.ts";

export type IntroductionRoutesDependencies = {
  database: ApiDatabase;
  now: () => Date;
};

export const CONTACT_REQUESTS_ROUTE = "/v1/me/contact-requests";
export const APPLICATIONS_ROUTE = "/v1/me/applications";
export const INTRODUCTIONS_ROUTE = "/v1/me/introductions";
export const INTRODUCTION_ROUTE = "/v1/me/introductions/:id";
export const INTRODUCTION_WITHDRAW_ROUTE = "/v1/me/introductions/:id/withdraw";
export const COUNTERS_ROUTE = "/v1/me/counters";
export const APPLICATION_DRAFT_ROUTE = "/v1/me/application-drafts/:campaignId";
export const APPLICATION_ELIGIBILITY_ROUTE =
  "/v1/me/application-eligibility/:campaignId";
export const PAIR_STATE_ROUTE = "/v1/me/contact-requests/pair/:alias";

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
  // 0418: a draft of a campaign not in the creator's feed with its applications open, or a session whose
  // role is not held: the answer of an address that does not exist (EC-L4A-02-6)
  if (
    (state === "P0002" && detail === "application_draft_not_found") ||
    (state === "42501" && detail === "application_draft_forbidden")
  ) {
    return new ApiError("not_found");
  }
  if (state === "22023" && detail === "application_draft_arguments") {
    return new ApiError("validation_failed", [
      { path: "formats", issue: "application_draft_arguments" },
    ]);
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
          if (!(roles as readonly string[]).includes(context.role)) {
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

  /** A refusal of the door of the record the base committed, answered after the COMMIT (l3d modele §7). */
  function refuse(
    request: FastifyRequest,
    refusal: OpenCampaignRefusal,
  ): never {
    request.log.info(
      { outcome: refusal.outcome },
      "introductions.member_read.refused",
    );
    if (refusal.outcome === "rate_limited") {
      throw new RetryLaterError("rate_limited", refusal.retryAfterSeconds);
    }
    throw new ApiError("not_found");
  }

  /** The campaign of the path, lower case as the base writes it. */
  const campaignOf = (request: FastifyRequest): string =>
    (request.params as CampaignParams).campaignId.toLowerCase();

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

  app.get(
    COUNTERS_ROUTE,
    { schema: { response: { 200: counterListResponseSchema } } },
    async (request, reply): Promise<CounterListResponse> =>
      asMember(["advertiser", "creator"], request, reply, (tx) =>
        readOwnCounters(tx),
      ),
  );

  app.get(
    PAIR_STATE_ROUTE,
    {
      schema: {
        params: pairParamsSchema,
        response: { 200: pairStateResponseSchema },
      },
    },
    async (request, reply): Promise<PairStateResponse> => {
      const { alias } = request.params as PairParams;
      return asMember(["advertiser"], request, reply, (tx) =>
        readPairState(tx, alias),
      );
    },
  );

  app.get(
    APPLICATION_DRAFT_ROUTE,
    {
      schema: {
        params: campaignParamsSchema,
        response: { 200: applicationDraftResponseSchema },
      },
    },
    async (request, reply): Promise<ApplicationDraftResponse> => {
      const campaignId = campaignOf(request);
      const draft = await asMember(["creator"], request, reply, (tx) =>
        readDraft(tx, campaignId),
      );
      return { draft };
    },
  );

  app.put(
    APPLICATION_DRAFT_ROUTE,
    {
      schema: {
        params: campaignParamsSchema,
        body: applicationDraftBodySchema,
        response: { 200: applicationDraftSavedResponseSchema },
      },
    },
    async (request, reply): Promise<ApplicationDraftSavedResponse> => {
      const campaignId = campaignOf(request);
      const body = request.body as ApplicationDraftPayload;
      const outcome = await asMember(["creator"], request, reply, (tx) =>
        saveDraft(tx, campaignId, body),
      );
      switch (outcome.kind) {
        case "refused":
          return refuse(request, outcome.refusal);
        case "formats_not_offered":
          throw new ApiError("validation_failed", [
            { path: "formats", issue: FORMAT_NOT_OFFERED_ISSUE },
          ]);
        case "saved":
          return outcome.response;
      }
    },
  );

  app.delete(
    APPLICATION_DRAFT_ROUTE,
    {
      schema: {
        params: campaignParamsSchema,
        response: { 200: applicationDraftDeletedResponseSchema },
      },
    },
    async (request, reply): Promise<ApplicationDraftDeletedResponse> => {
      const campaignId = campaignOf(request);
      const deleted = await asMember(["creator"], request, reply, (tx) =>
        discardDraft(tx, campaignId),
      );
      return { deleted };
    },
  );

  app.get(
    APPLICATION_ELIGIBILITY_ROUTE,
    {
      schema: {
        params: campaignParamsSchema,
        response: { 200: applicationEligibilityResponseSchema },
      },
    },
    async (request, reply): Promise<ApplicationEligibilityResponse> => {
      const campaignId = campaignOf(request);
      const outcome = await asMember(
        ["creator"],
        request,
        reply,
        (tx, context) => readEligibility(tx, campaignId, context.accountId),
      );
      return outcome.kind === "refused"
        ? refuse(request, outcome.refusal)
        : outcome.response;
    },
  );
}
