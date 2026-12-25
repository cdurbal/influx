// The INFLUXX proposal of the backoffice, « proposer à plusieurs créateurs » (docs/mvp/13 RG51 to RG61, CA27 to
// CA33; 17b §3.2; 18 L4E-R1, T1, T16; archives/jalons/l4e/modele.md §3, §6; l4e fiche invariants 1 to 8, 13). Backoffice
// surface: the aal2 guard of server.ts runs first, then each handler reads and writes through the session of the
// request (agent and admin alike); a member never reaches these routes.
//   GET  /v1/bo/campaigns/:id/proposal-context  the panel's facts through matching.proposal_context() (0431): the
//        campaign (title, reference, state, brand's trading name), `disabledReason` where the gesture is off
//        (RG52: not published, a brand the caller holds, the day's cap), the two caps and what is left today,
//        all read in base. Never a budget, a tariff nor an amount (D48, D78).
//   POST /v1/bo/proposals                       {campaignId, creatorIds, reason, personalReasons?}: the batch,
//        through matching.open_introduction('influx_proposal', …) (0407, 0431). The report is closed: the
//        introductions created (reference, alias) and the creators left out (alias, cause of RG60, replayable,
//        its words in both languages); what succeeded stays. The reason (10 to 1 000 characters) is judged here
//        and again by the base: 400 on `reason`. A batch above the cap of the base creates nothing and the
//        door journals the reach; the answer, after the COMMIT, is the 400 `proposal_batch_cap` on `creatorIds`
//        (RG53, CA33). 409 on `campaign` (not published, RG52) or `brand` (unavailable, or held by the caller,
//        13 RG35); 404 for a role the door refuses; 503 for a cap the base lacks.
//   POST /v1/bo/introductions/:id/withdraw  {reason}: the author or an administrator withdraws a proposal not yet
//        revealed, through matching.withdraw_proposal() (0431, RG63, CA37); the reason (10 to 1 000 characters)
//        stays in the case file, never served to a member nor written in the register.
//   POST /v1/bo/introductions/:id/renewal   {reason}: an administrator in aal2 authorises one new proposal of the
//        creator on the campaign of a refusal, through matching.authorise_proposal_renewal() (0431, RG64, CA36).
//        An agent gets the 404 of an address that does not exist (modele §6). For both: 404 for an unknown,
//        masked or foreign introduction, 409 on `introduction` for a state that has passed, 400 on `reason`.
// Nothing here counts a cap, orders a cause nor writes a table: the doors do (fiche, « arrêt si »). The answer
// never carries an amount, a rate nor the reason of a block (04 §5.6). Every answer is `Cache-Control: no-store`.
import {
  authoriseRenewalResponseSchema,
  createProposalRequestSchema,
  createProposalResponseSchema,
  PROPOSAL_BATCH_CAP_ISSUE,
  proposalContextParamsSchema,
  proposalContextResponseSchema,
  proposalIntroductionParamsSchema,
  proposalMotiveRequestSchema,
  withdrawProposalResponseSchema,
  type AuthoriseRenewalResponse,
  type CreateProposalRequest,
  type CreateProposalResponse,
  type ProposalContextParams,
  type ProposalContextResponse,
  type ProposalDisabledReason,
  type ProposalIntroductionParams,
  type ProposalMotiveRequest,
  type WithdrawProposalResponse,
} from "@influx/contracts/backoffice-proposals";
import type { ApiDatabase } from "../../db/index.ts";
import { ApiError } from "../../platform/errors.ts";
import { withBackofficeSession } from "../identity/backoffice-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import {
  failureMessageOf,
  replayableOf,
} from "./proposals/failure-messages.ts";
import {
  authoriseProposalRenewal,
  openProposalBatch,
  readCreatorAliases,
  readDailyProposalCap,
  readProposalContext,
  withdrawProposal,
  type ProposalContext,
} from "./proposals/repository.ts";
import {
  proposalActRefusalOf,
  proposalRefusalOf,
} from "./proposals/refusals.ts";

export type ProposalRoutesDependencies = { database: ApiDatabase };

export const PROPOSAL_CONTEXT_ROUTE = "/v1/bo/campaigns/:id/proposal-context";
export const PROPOSALS_ROUTE = "/v1/bo/proposals";
export const PROPOSAL_WITHDRAW_ROUTE = "/v1/bo/introductions/:id/withdraw";
export const PROPOSAL_RENEWAL_ROUTE = "/v1/bo/introductions/:id/renewal";

/** RG52: the reason written next to the gesture when it is off; the facts are the base's. */
function disabledReasonOf(
  context: ProposalContext,
): ProposalDisabledReason | null {
  if (context.status !== "published") return "campaign_not_published";
  if (context.brand_held) return "brand_held";
  if (context.remaining_today === 0) return "daily_cap_reached";
  return null;
}

const CAP_REACHED = Symbol("cap-reached");

export function registerProposalRoutes(
  app: IdentityApp,
  dependencies: ProposalRoutesDependencies,
): void {
  const { database } = dependencies;

  app.get(
    PROPOSAL_CONTEXT_ROUTE,
    {
      schema: {
        params: proposalContextParamsSchema,
        response: { 200: proposalContextResponseSchema },
      },
    },
    async (request, reply): Promise<ProposalContextResponse> => {
      void reply.header("cache-control", "no-store");
      const { id } = request.params as ProposalContextParams;
      try {
        const context = await withBackofficeSession(
          database,
          request,
          reply,
          (tx) => readProposalContext(tx, id.toLowerCase()),
        );
        return {
          campaign: {
            id: context.campaign_id,
            title: context.title,
            reference: context.reference,
            status: context.status,
            brand: context.brand,
          },
          disabledReason: disabledReasonOf(context),
          caps: {
            perBatch: context.per_batch,
            perDay: context.per_day,
            remainingToday: context.remaining_today,
          },
        };
      } catch (error) {
        throw proposalRefusalOf(error);
      }
    },
  );

  app.post(
    PROPOSALS_ROUTE,
    {
      schema: {
        body: createProposalRequestSchema,
        response: { 200: createProposalResponseSchema },
      },
    },
    async (request, reply): Promise<CreateProposalResponse> => {
      void reply.header("cache-control", "no-store");
      const body = request.body as CreateProposalRequest;
      const personal = Object.entries(body.personalReasons ?? {}).map(
        ([creator, reason]) => [creator.toLowerCase(), reason] as const,
      );
      let answered: CreateProposalResponse | typeof CAP_REACHED;
      try {
        answered = await withBackofficeSession(
          database,
          request,
          reply,
          async (tx) => {
            const answer = await openProposalBatch(tx, {
              campaignId: body.campaignId.toLowerCase(),
              creatorIds: body.creatorIds.map((id) => id.toLowerCase()),
              reason: body.reason,
              personalReasons:
                personal.length === 0 ? null : Object.fromEntries(personal),
            });
            if (answer.state === "cap_reached") return CAP_REACHED;
            const aliases = await readCreatorAliases(tx, [
              ...answer.created.map((line) => line.creator_account_id),
              ...answer.failures.map((line) => line.creator_account_id),
            ]);
            const dailyCap = answer.failures.some(
              (line) => line.code === "proposal_max_per_agent_day",
            )
              ? await readDailyProposalCap(tx)
              : null;
            return {
              proposalBatchId: answer.proposal_batch_id,
              created: answer.created.map((line) => ({
                introductionId: line.introduction_id,
                reference: line.reference,
                alias: aliases.get(line.creator_account_id) ?? null,
              })),
              failures: answer.failures.map((line) => {
                const alias = aliases.get(line.creator_account_id) ?? null;
                return {
                  alias,
                  cause: line.code,
                  replayable: replayableOf(line.code),
                  message: failureMessageOf(line.code, alias, dailyCap),
                };
              }),
            };
          },
        );
      } catch (error) {
        throw proposalRefusalOf(error);
      }
      if (answered === CAP_REACHED) {
        // the line of the reach is committed (RG53, CA33); the answer follows it
        request.log.info({ outcome: "cap_reached" }, "proposal.refused");
        throw new ApiError("validation_failed", [
          { path: "creatorIds", issue: PROPOSAL_BATCH_CAP_ISSUE },
        ]);
      }
      return answered;
    },
  );
  app.post(
    PROPOSAL_WITHDRAW_ROUTE,
    {
      schema: {
        params: proposalIntroductionParamsSchema,
        body: proposalMotiveRequestSchema,
        response: { 200: withdrawProposalResponseSchema },
      },
    },
    async (request, reply): Promise<WithdrawProposalResponse> => {
      void reply.header("cache-control", "no-store");
      const { id } = request.params as ProposalIntroductionParams;
      const { reason } = request.body as ProposalMotiveRequest;
      try {
        const done = await withBackofficeSession(
          database,
          request,
          reply,
          (tx) => withdrawProposal(tx, id.toLowerCase(), reason),
        );
        return { introductionId: done.introduction_id, status: "withdrawn" };
      } catch (error) {
        throw proposalActRefusalOf(error);
      }
    },
  );

  app.post(
    PROPOSAL_RENEWAL_ROUTE,
    {
      schema: {
        params: proposalIntroductionParamsSchema,
        body: proposalMotiveRequestSchema,
        response: { 200: authoriseRenewalResponseSchema },
      },
    },
    async (request, reply): Promise<AuthoriseRenewalResponse> => {
      void reply.header("cache-control", "no-store");
      const { id } = request.params as ProposalIntroductionParams;
      const { reason } = request.body as ProposalMotiveRequest;
      try {
        const done = await withBackofficeSession(
          database,
          request,
          reply,
          (tx) => authoriseProposalRenewal(tx, id.toLowerCase(), reason),
        );
        return {
          introductionId: done.introduction_id,
          renewalId: done.renewal_id,
        };
      } catch (error) {
        throw proposalActRefusalOf(error);
      }
    },
  );
}
