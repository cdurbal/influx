// Routes of the social part of the backoffice (SAI line 05; docs/mvp/jalons/sai/modele.md §3 to §5; 15 RG63 to RG70; D60,
// D84, D125; SAFS-2; SA1-JOURNAL; 18 T14, T15). Backoffice surface; the aal2 guard of server.ts runs first, then each
// handler goes through withBackofficeSession() (agent and admin alike) and a DOOR of 0466 (./social-doors/repository.ts):
// the two internal roles hold no direct read of a social table, each door writes its register row in the transaction, and the
// answer leaves after the COMMIT.
//   GET  /v1/bo/social/health                  the quotas and errors per provider (ADMIN alone): an agent is refused AND
//        journaled (`backoffice.action_refused`, `social.read_health`), committed, then answered 403, as ops.read_health;
//   GET  /v1/bo/accounts/:id/social            the social block of a creator record, journaled `social.account_social_read`;
//        an account that is no creator, an unknown one and the caller's own answer the same 404 (T14.3, T14.4);
//   POST /v1/bo/social/connections/:id/sync    202 {enqueued, jobId, nextAvailableAt}: an `on_demand_sync` job on the creator's
//        own queue, never a call to the provider; 409 `sync_unavailable` (provider off, connection inactive, quota reserved),
//        429 with Retry-After during the shared 6 h cool-down, 10 a minute per address (member-rate.ts);
//   POST /v1/bo/social/anomalies/:id/review    {reasonCode} 200: the classification of T6, once (409 `already_reviewed`), an
//        agent only on a creator he holds (else the 404 of an unknown signal); `traitee` alone brings the deduction into the
//        score (SAFS-2): nothing here suspends, withdraws a badge or changes a note (RG65, D125).
// Every answer is `Cache-Control: no-store`. No token, external identifier, handle nor URL is in an answer (invariant 8).
import {
  accountSocialResponseSchema,
  boSocialAccountParamsSchema,
  boSocialAnomalyParamsSchema,
  boSocialConnectionParamsSchema,
  reviewAnomalyBodySchema,
  reviewAnomalyResponseSchema,
  socialHealthResponseSchema,
  socialSyncResponseSchema,
  type AccountSocialResponse,
  type BoSocialAccountParams,
  type BoSocialAnomalyParams,
  type BoSocialConnectionParams,
  type ReviewAnomalyBody,
  type ReviewAnomalyResponse,
  type SocialHealthResponse,
  type SocialSyncResponse,
} from "@influx/contracts/backoffice-social";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { ApiDatabase, Transaction } from "../../db/index.ts";
import { ApiError, RetryLaterError } from "../../platform/errors.ts";
import { withBackofficeSession } from "../identity/backoffice-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import { adminOnly, unlessRefused } from "./action-guards.ts";
import { throughDoor } from "./social-doors/refusals.ts";
import {
  readAccountSocial,
  readSocialHealth,
  requestAgentSync,
  reviewAnomalySignal,
} from "./social-doors/repository.ts";
import {
  accountSocialViewOf,
  socialHealthViewOf,
} from "./social-doors/views.ts";

export type BackofficeSocialDependencies = { database: ApiDatabase };

export const SOCIAL_HEALTH_PATH = "/v1/bo/social/health";
export const ACCOUNT_SOCIAL_PATH = "/v1/bo/accounts/:id/social";
export const SOCIAL_SYNC_PATH = "/v1/bo/social/connections/:id/sync";
export const SOCIAL_REVIEW_PATH = "/v1/bo/social/anomalies/:id/review";

export function registerBackofficeSocialRoutes(
  app: IdentityApp,
  dependencies: BackofficeSocialDependencies,
): void {
  const { database } = dependencies;

  function inSession<T>(
    request: FastifyRequest,
    reply: FastifyReply,
    work: (tx: Transaction) => Promise<T>,
  ): Promise<T> {
    void reply.header("cache-control", "no-store");
    return withBackofficeSession(database, request, reply, (tx) => work(tx));
  }

  app.get(
    SOCIAL_HEALTH_PATH,
    { schema: { response: { 200: socialHealthResponseSchema } } },
    async (request, reply): Promise<SocialHealthResponse> => {
      void reply.header("cache-control", "no-store");
      return unlessRefused(
        await withBackofficeSession(database, request, reply, (tx, context) =>
          adminOnly(tx, context, "social.read_health", async () => {
            const health = await throughDoor(tx, (savepoint) =>
              readSocialHealth(savepoint),
            );
            return socialHealthViewOf(health.asOf, health.rows);
          }),
        ),
      );
    },
  );

  app.get(
    ACCOUNT_SOCIAL_PATH,
    {
      schema: {
        params: boSocialAccountParamsSchema,
        response: { 200: accountSocialResponseSchema },
      },
    },
    (request, reply): Promise<AccountSocialResponse> => {
      const accountId = (
        request.params as BoSocialAccountParams
      ).id.toLowerCase();
      return inSession(request, reply, async (tx) => {
        const document = await throughDoor(tx, (savepoint) =>
          readAccountSocial(savepoint, accountId),
        );
        if (document === null) {
          throw new ApiError("not_found");
        }
        return accountSocialViewOf(accountId, document);
      });
    },
  );

  app.post(
    SOCIAL_SYNC_PATH,
    {
      schema: {
        params: boSocialConnectionParamsSchema,
        response: { 202: socialSyncResponseSchema },
      },
    },
    async (request, reply): Promise<SocialSyncResponse> => {
      const connectionId = (
        request.params as BoSocialConnectionParams
      ).id.toLowerCase();
      const queued = await inSession(request, reply, async (tx) => {
        const result = await throughDoor(tx, (savepoint) =>
          requestAgentSync(savepoint, connectionId),
        );
        // the shared cool-down: nothing was written, the transaction ends with the answer
        if (!result.enqueued) {
          throw new RetryLaterError("rate_limited", result.retryAfterSeconds);
        }
        return result;
      });
      void reply.code(202);
      return {
        enqueued: true,
        jobId: queued.jobId,
        nextAvailableAt: queued.nextAvailableAt,
      };
    },
  );

  app.post(
    SOCIAL_REVIEW_PATH,
    {
      schema: {
        params: boSocialAnomalyParamsSchema,
        body: reviewAnomalyBodySchema,
        response: { 200: reviewAnomalyResponseSchema },
      },
    },
    (request, reply): Promise<ReviewAnomalyResponse> => {
      const signalId = (request.params as BoSocialAnomalyParams).id;
      const body = request.body as ReviewAnomalyBody;
      return inSession(request, reply, async (tx) => {
        const reviewed = await throughDoor(tx, (savepoint) =>
          reviewAnomalySignal(savepoint, signalId, body.reasonCode),
        );
        return {
          signalId: reviewed.signalId,
          status: reviewed.status as ReviewAnomalyResponse["status"],
          reviewedAt: reviewed.reviewedAt,
          alertClosed: reviewed.alertClosed,
        };
      });
    },
  );
}
