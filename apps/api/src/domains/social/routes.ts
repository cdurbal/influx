// Routes of the creator's own official social OAuth connections (docs/social-apis/02 §4.2,
// 03 RG-SA04..RG-SA12, 18 T14; sab/04.md). Web surface only, creator session required.
// - POST /v1/me/social/connections/:networkCode/oauth/start
// - POST /v1/me/social/oauth/:networkCode/complete
// Any role other than creator receives 404 (identical to an unknown route, T14.3/T14.4).
// All responses carry `Cache-Control: no-store`.
import {
  oauthCompleteBodySchema,
  oauthCompleteResponseSchema,
  oauthStartBodySchema,
  oauthStartResponseSchema,
  socialNetworkParamsSchema,
  type OAuthCompleteBody,
  type OAuthCompleteResponse,
  type OAuthStartBody,
  type OAuthStartResponse,
  type SocialNetworkParams,
} from "@influx/contracts/social";
import type { FastifyReply, FastifyRequest } from "fastify";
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
  completeOAuthConnection,
  startOAuthConnection,
  type SocialOAuthDependencies,
} from "./oauth-service.ts";
import type { SocialProviderRegistry } from "./registry.ts";

export const SOCIAL_OAUTH_START_ROUTE =
  "/v1/me/social/connections/:networkCode/oauth/start";
export const SOCIAL_OAUTH_COMPLETE_ROUTE =
  "/v1/me/social/oauth/:networkCode/complete";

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
