// Routes of the creator's own official social OAuth connections (docs/social-apis/02 §4.2,
// 03 RG-SA01..RG-SA20, 18 T14; sab/04.md & sab/05.md). Web surface only, creator session required.
// - POST   /v1/me/social/connections/:networkCode/oauth/start
// - POST   /v1/me/social/oauth/:networkCode/complete
// - GET    /v1/me/social/connections
// - DELETE /v1/me/social/connections/:connectionId       (204, bodiless C-3)
// - POST   /v1/me/social/connections/:connectionId/sync  (202)
// - GET    /v1/me/social/accounts/:socialAccountId/sharing-consents
// - PATCH  /v1/me/social/accounts/:socialAccountId/sharing-consents
// - GET    /v1/me/social/scores                           (SAG 08: his own scores, creatorScoreViewSchema)
// Any role other than creator receives 404 (identical to an unknown route, T14.3/T14.4).
// All responses carry `Cache-Control: no-store`.
import {
  audienceSharingConsentsBodySchema,
  audienceSharingConsentsResponseSchema,
  oauthCompleteBodySchema,
  oauthCompleteResponseSchema,
  oauthStartBodySchema,
  oauthStartResponseSchema,
  onDemandSyncResponseSchema,
  socialAccountParamsSchema,
  socialConnectionListResponseSchema,
  socialConnectionParamsSchema,
  socialNetworkParamsSchema,
  type AudienceSharingConsentsBody,
  type AudienceSharingConsentsResponse,
  type OAuthCompleteBody,
  type OAuthCompleteResponse,
  type OAuthStartBody,
  type OAuthStartResponse,
  type OnDemandSyncResponse,
  type SocialAccountParams,
  type SocialConnectionListResponse,
  type SocialConnectionParams,
  type SocialNetworkParams,
} from "@influx/contracts/social";
import {
  creatorScoreViewSchema,
  type CreatorScoreView,
} from "@influx/contracts/scoring";
import type { FastifyReply, FastifyRequest } from "fastify";
import * as z from "zod";
import type { ApiDatabase, Transaction } from "../../db/index.ts";
import {
  clearAuthCookie,
  readAuthCookie,
  setAuthCookie,
} from "../../platform/auth-cookies.ts";
import {
  SOCIAL_OAUTH_TOKEN_TTL_SECONDS,
  type AuthTokenCodec,
} from "../../platform/auth-tokens.ts";
import { ApiError } from "../../platform/errors.ts";
import type { TokenCipher } from "../../platform/token-cipher.ts";
import {
  withMemberSession,
  type MemberContext,
} from "../identity/member-session.ts";
import type { IdentityApp } from "../identity/routes.ts";
import {
  disconnectCreatorSocialConnection,
  listCreatorSocialConnections,
  readAudienceSharingConsents,
  requestOnDemandSocialSync,
  revokeDisconnectedTokens,
  updateAudienceSharingConsents,
} from "./connections-service.ts";
import {
  completeOAuthConnection,
  startOAuthConnection,
  type SocialOAuthDependencies,
} from "./oauth-service.ts";
import type { SocialProviderRegistry } from "./registry.ts";
import { readCreatorScoreView } from "./score-views.ts";

export const SOCIAL_CONNECTIONS_ROUTE = "/v1/me/social/connections";
export const SOCIAL_CONNECTION_ROUTE = `${SOCIAL_CONNECTIONS_ROUTE}/:connectionId`;
export const SOCIAL_CONNECTION_SYNC_ROUTE = `${SOCIAL_CONNECTION_ROUTE}/sync`;
export const SOCIAL_SHARING_CONSENTS_ROUTE =
  "/v1/me/social/accounts/:socialAccountId/sharing-consents";
export const SOCIAL_OAUTH_START_ROUTE =
  "/v1/me/social/connections/:networkCode/oauth/start";
export const SOCIAL_OAUTH_COMPLETE_ROUTE =
  "/v1/me/social/oauth/:networkCode/complete";
/** SAG 08 (sag/modele.md §8): the creator's own Trust and Performance scores, read only (RG-SC03). */
export const SOCIAL_SCORES_ROUTE = "/v1/me/social/scores";

export type SocialRoutesDependencies = {
  readonly database: ApiDatabase;
  readonly registry: SocialProviderRegistry;
  readonly cipher: TokenCipher | null;
  readonly tokens: AuthTokenCodec;
  readonly publicWebOrigin: string;
  readonly now: () => Date;
};

export function registerSocialRoutes(
  app: IdentityApp,
  dependencies: SocialRoutesDependencies,
): void {
  const { database, registry, cipher, tokens, publicWebOrigin, now } =
    dependencies;

  /** Creator member session guard; any other role answers 404 (T14.3, T14.4). */
  function asCreator<T>(
    request: FastifyRequest,
    reply: FastifyReply,
    work: (tx: Transaction, context: MemberContext) => Promise<T>,
  ): Promise<T> {
    void reply.header("cache-control", "no-store");
    return withMemberSession(
      database,
      request,
      reply,
      now,
      async (tx, context: MemberContext) => {
        if (context.role !== "creator") {
          throw new ApiError("not_found");
        }
        if (context.termsToAccept !== null) {
          throw new ApiError("terms_acceptance_required");
        }
        return work(tx, context);
      },
      { terms: "exempt" },
    );
  }

  function oauthServiceOf(
    request: FastifyRequest,
    reply: FastifyReply,
  ): SocialOAuthDependencies {
    return {
      inTransaction: (work) => asCreator(request, reply, work),
      registry,
      cipher,
      tokens,
      publicWebOrigin,
      now,
      logger: request.log,
    };
  }

  app.get(
    SOCIAL_CONNECTIONS_ROUTE,
    {
      schema: {
        response: { 200: socialConnectionListResponseSchema },
      },
    },
    async (request, reply): Promise<SocialConnectionListResponse> =>
      asCreator(request, reply, (tx) =>
        listCreatorSocialConnections(tx, registry),
      ),
  );

  // SAG 08: his current rows alone (RLS), passage P (SAFS-2); never a recomputation in a route
  app.get(
    SOCIAL_SCORES_ROUTE,
    {
      schema: {
        response: { 200: creatorScoreViewSchema },
      },
    },
    async (request, reply): Promise<CreatorScoreView> =>
      asCreator(request, reply, (tx) => readCreatorScoreView(tx)),
  );

  app.delete(
    SOCIAL_CONNECTION_ROUTE,
    {
      schema: {
        params: socialConnectionParamsSchema,
        response: { 204: z.undefined() },
      },
    },
    async (request, reply): Promise<void> => {
      const { connectionId } = request.params as SocialConnectionParams;
      const { result, accountId } = await asCreator(
        request,
        reply,
        async (tx, context) => ({
          result: await disconnectCreatorSocialConnection(tx, connectionId),
          accountId: context.accountId,
        }),
      );
      request.log.info(
        {
          networkCode: result.networkCode,
          previousStatus: result.previousStatus,
          tokensWiped: result.tokensWiped,
        },
        "social.connection.disconnected",
      );
      // RG-SA15: the commit is done; revoke at the provider before answering, best effort.
      await revokeDisconnectedTokens({
        registry,
        cipher,
        accountId,
        disconnected: result,
        logger: request.log,
      });
      await reply.code(204).send();
    },
  );

  app.post(
    SOCIAL_CONNECTION_SYNC_ROUTE,
    {
      schema: {
        params: socialConnectionParamsSchema,
        response: { 202: onDemandSyncResponseSchema },
      },
    },
    async (request, reply): Promise<OnDemandSyncResponse> => {
      const { connectionId } = request.params as SocialConnectionParams;
      const result = await asCreator(request, reply, (tx) =>
        requestOnDemandSocialSync(tx, registry, connectionId, now),
      );
      void reply.code(202);
      return result;
    },
  );

  app.get(
    SOCIAL_SHARING_CONSENTS_ROUTE,
    {
      schema: {
        params: socialAccountParamsSchema,
        response: { 200: audienceSharingConsentsResponseSchema },
      },
    },
    async (request, reply): Promise<AudienceSharingConsentsResponse> => {
      const { socialAccountId } = request.params as SocialAccountParams;
      return asCreator(request, reply, (tx) =>
        readAudienceSharingConsents(tx, socialAccountId),
      );
    },
  );

  app.patch(
    SOCIAL_SHARING_CONSENTS_ROUTE,
    {
      schema: {
        params: socialAccountParamsSchema,
        body: audienceSharingConsentsBodySchema,
        response: { 200: audienceSharingConsentsResponseSchema },
      },
    },
    async (request, reply): Promise<AudienceSharingConsentsResponse> => {
      const { socialAccountId } = request.params as SocialAccountParams;
      const body = request.body as AudienceSharingConsentsBody;
      return asCreator(request, reply, (tx) =>
        updateAudienceSharingConsents(tx, socialAccountId, body, request.id),
      );
    },
  );

  app.post(
    SOCIAL_OAUTH_START_ROUTE,
    {
      schema: {
        params: socialNetworkParamsSchema,
        body: oauthStartBodySchema,
        response: { 200: oauthStartResponseSchema },
      },
    },
    async (request, reply): Promise<OAuthStartResponse> => {
      const { networkCode } = request.params as SocialNetworkParams;
      const body = request.body as OAuthStartBody;
      const result = await startOAuthConnection(
        oauthServiceOf(request, reply),
        {
          networkCode,
          body,
        },
      );
      setAuthCookie(
        reply,
        "socialOauth",
        result.oauthCookieValue,
        SOCIAL_OAUTH_TOKEN_TTL_SECONDS,
      );
      return result.response;
    },
  );

  app.post(
    SOCIAL_OAUTH_COMPLETE_ROUTE,
    {
      schema: {
        params: socialNetworkParamsSchema,
        body: oauthCompleteBodySchema,
        response: { 200: oauthCompleteResponseSchema },
      },
    },
    async (request, reply): Promise<OAuthCompleteResponse> => {
      const { networkCode } = request.params as SocialNetworkParams;
      const body = request.body as OAuthCompleteBody;
      const oauthCookie = readAuthCookie(request, "socialOauth");
      return completeOAuthConnection(oauthServiceOf(request, reply), {
        networkCode,
        body,
        oauthCookie,
        clearOAuthCookie: () => {
          clearAuthCookie(reply, "socialOauth");
        },
      });
    },
  );
}
