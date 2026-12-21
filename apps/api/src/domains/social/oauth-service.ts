// OAuth 2.0 PKCE S256 orchestration for creator social connections (docs/social-apis/02 §4.2,
// 03 RG-SA01..RG-SA12, CL-1..CL-6; sab/04.md).
// Enforces the strict 3-step boundary:
//   1. Tx 1 (asCreator): verify signed __Host-influx-social-oauth cookie, clear it, atomically
//      consume social.oauth_states, and decrypt pkce_verifier.
//   2. Outside tx: exchangeAuthorizationCode + fetchConnectedIdentity through circuit-broken registry
//      (best-effort remote token revocation on any downstream failure).
//   3. Tx 2 (asCreator): complete_oauth_connection; on duplicate_claim_blocked commits AL71 audit
//      then revokes outside tx, logs AL71 and returns 409 external_account_already_linked; on
//      success binds AES-256-GCM AAD to the resolved socialAccountId and calls upsert_tokens.
import {
  oauthCompleteResponseSchema,
  oauthStartResponseSchema,
  socialExternalAccountTypeSchema,
  type OAuthCompleteBody,
  type OAuthCompleteResponse,
  type OAuthReturnContext,
  type OAuthStartBody,
  type OAuthStartResponse,
  type SocialNetworkCode,
} from "@influx/contracts/social";
import * as z from "zod";
import type { Transaction } from "../../db/index.ts";
import { sqlDetailOf, sqlStateOf } from "../../db/sql-state.ts";
import {
  SOCIAL_OAUTH_TOKEN_TTL_SECONDS,
  type AuthTokenCodec,
} from "../../platform/auth-tokens.ts";
import {
  ApiError,
  RequestValidationError,
  RetryLaterError,
} from "../../platform/errors.ts";
import {
  TokenDecryptionError,
  type TokenCipher,
} from "../../platform/token-cipher.ts";
import type { MemberContext } from "../identity/member-session.ts";
import type {
  ConnectedExternalIdentity,
  OAuthTokenSet,
  SocialProvider,
} from "./contracts.ts";
import type { ProviderError } from "./errors.ts";
import {
  buildOAuthRedirectUri,
  consumeOAuthState,
  createOAuthState,
  type ConsumedOAuthState,
} from "./oauth-state.ts";
import type { SocialProviderRegistry } from "./registry.ts";
import {
  completeOAuthConnectionRow,
  readCreatorPreferredLocale,
  readSocialProviderStatus,
  upsertSocialTokens,
  type CompletedOAuthConnectionResult,
} from "./repository.ts";

const INSUFFICIENT_PRIVILEGE = "42501";
const NO_DATA_FOUND = "P0002";
const INVALID_PARAMETER_VALUE = "22023";
const NOT_IN_PREREQUISITE_STATE = "55000";

/** Runs one creator-authenticated database transaction (`asCreator` in routes.ts). */
export type InCreatorTransaction = <T>(
  work: (tx: Transaction, context: MemberContext) => Promise<T>,
) => Promise<T>;

export type SocialOAuthLogger = {
  info(object: object, message: string): void;
  warn(object: object, message: string): void;
  error(object: object, message: string): void;
};

export type SocialOAuthDependencies = {
  readonly inTransaction: InCreatorTransaction;
  readonly registry: SocialProviderRegistry;
  readonly cipher: TokenCipher | null;
  readonly tokens: AuthTokenCodec;
  readonly publicWebOrigin: string;
  readonly now: () => Date;
  readonly logger: SocialOAuthLogger;
};

export type StartOAuthResult = {
  readonly response: OAuthStartResponse;
  readonly oauthCookieValue: string;
};

function hasControlChar(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

const connectedExternalIdentitySchema = z.strictObject({
  externalAccountId: z
    .string()
    .min(1)
    .max(200)
    .regex(/[^\s]/)
    .refine((value) => !hasControlChar(value)),
  externalHandle: z
    .string()
    .min(1)
    .max(150)
    .regex(/[^\s]/)
    .refine((value) => !hasControlChar(value))
    .nullable(),
  externalDisplayName: z
    .string()
    .min(1)
    .max(200)
    .regex(/[^\s]/)
    .refine((value) => !hasControlChar(value))
    .nullable(),
  externalProfileUrl: z
    .url({ protocol: /^https$/ })
    .max(500)
    .refine((value) => !/\s/.test(value) && !hasControlChar(value))
    .nullable(),
  externalAccountType: socialExternalAccountTypeSchema,
});

export function dedupeScopes(scopes: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of scopes) {
    const trimmed = raw.trim();
    if (trimmed.length > 0 && !seen.has(trimmed)) {
      seen.add(trimmed);
      result.push(trimmed);
    }
  }
  return result;
}

export function requestedScopesForProvider(provider: SocialProvider): string[] {
  return dedupeScopes([
    ...(provider.requiredScopes ?? []),
    ...(provider.defaultScopes ?? []),
  ]);
}

const INACTIVE_CONNECTION_DETAILS: ReadonlySet<string> = new Set([
  "reauth_required",
  "revoked",
  "disconnected",
  "external_unavailable",
  "suspended_by_admin",
]);

/** Maps 0413/0415 SQLSTATE errors to closed HTTP API errors without leaking database details. */
export function mapSocialDoorError(error: unknown): unknown {
  if (error instanceof ApiError || error instanceof RequestValidationError) {
    return error;
  }
  const state = sqlStateOf(error);
  const detail = sqlDetailOf(error);
  switch (state) {
    case INSUFFICIENT_PRIVILEGE:
    case NO_DATA_FOUND:
      return new ApiError("not_found");
    case NOT_IN_PREREQUISITE_STATE:
      if (detail === "social_provider_disabled") {
        return new ApiError("social_provider_disabled");
      }
      if (detail === "suspended") {
        return new ApiError("conflict", [
          { path: "connection", issue: "suspended" },
        ]);
      }
      if (detail !== null && INACTIVE_CONNECTION_DETAILS.has(detail)) {
        return new ApiError("conflict", [
          { path: "connection", issue: detail },
        ]);
      }
      return new ApiError("conflict");
    case INVALID_PARAMETER_VALUE:
      if (detail === "network_code") {
        return new RequestValidationError([
          { path: "socialAccountId", issue: "network_mismatch" },
        ]);
      }
      return error;
    default:
      return error;
  }
}

function mapProviderErrorToApiError(error: ProviderError): ApiError {
  switch (error.code) {
    case "oauth_invalid_grant":
    case "token_revoked":
      return new ApiError("oauth_state_mismatch");
    case "account_not_found":
      return new ApiError("not_found", [
        { path: "connection", issue: "account_not_found" },
      ]);
    case "account_type_ineligible":
      return new ApiError("account_type_ineligible");
    case "account_suspended":
      return new ApiError("account_type_ineligible", [
        { path: "connection", issue: "account_suspended" },
      ]);
    case "insufficient_scope":
      return new ApiError("account_type_ineligible", [
        { path: "connection", issue: "insufficient_scope" },
      ]);
    case "provider_unavailable":
      if (
        error.reasonCode === "provider_disabled" ||
        error.reasonCode === "provider_not_registered"
      ) {
        return new ApiError("social_provider_disabled");
      }
      return error.retryAfterSeconds === null
        ? new ApiError("service_unavailable")
        : new RetryLaterError("service_unavailable", error.retryAfterSeconds);
    case "timeout":
    case "quota_exceeded":
    case "rate_limited":
      return error.retryAfterSeconds === null
        ? new ApiError("service_unavailable")
        : new RetryLaterError("service_unavailable", error.retryAfterSeconds);
    case "invalid_payload":
    case "oauth_access_denied":
      return new ApiError("service_unavailable");
  }
}

/**
 * Best-effort OAuth token revocation executed strictly outside SQL transactions (03 RG-SA08).
 * Never throws and never logs token material.
 */
export async function bestEffortRevoke(
  registry: SocialProviderRegistry,
  networkCode: SocialNetworkCode,
  tokenSet: OAuthTokenSet,
  logger: SocialOAuthLogger,
): Promise<void> {
  const provider = registry.get(networkCode);
  if (
    provider === null ||
    !provider.capabilities.supportsRemoteRevocation ||
    provider.revokeToken === undefined
  ) {
    return;
  }
  const hasRefresh =
    tokenSet.refreshToken !== null && tokenSet.refreshToken.length > 0;
  const token =
    hasRefresh && tokenSet.refreshToken !== null
      ? tokenSet.refreshToken
      : tokenSet.accessToken;
  if (token.length === 0) {
    return;
  }
  const tokenTypeHint = hasRefresh ? "refresh_token" : "access_token";

  const result = await registry.execute(networkCode, async (live) => {
    if (live.revokeToken === undefined) {
      return { ok: true as const, value: null };
    }
    return live.revokeToken({ token, tokenTypeHint });
  });
  if (!result.ok) {
    logger.warn(
      { ...result.error.toLogContext(), tokenTypeHint },
      "social.oauth.revoke_failed",
    );
  }
}

/**
 * `POST /v1/me/social/connections/:networkCode/oauth/start` (03 RG-SA04/RG-SA05):
 * Checks DB + env kill-switches inside creator tx, persists PKCE S256 state (10 min),
 * issues signed cookie payload (`SameSite=Lax`, 600 s), and builds provider authorization URL.
 */
export async function startOAuthConnection(
  deps: SocialOAuthDependencies,
  input: {
    readonly networkCode: SocialNetworkCode;
    readonly body: OAuthStartBody;
  },
): Promise<StartOAuthResult> {
  const { networkCode, body } = input;
  const socialAccountId = body.socialAccountId?.toLowerCase() ?? null;

  const prepared = await deps.inTransaction(async (tx, context) => {
    const cipher = deps.cipher;
    const provider = deps.registry.getLiveProvider(networkCode);
    const providerStatus = await readSocialProviderStatus(tx, networkCode);
    if (
      cipher === null ||
      provider === null ||
      providerStatus === null ||
      !providerStatus.isEnabled
    ) {
      throw new ApiError("social_provider_disabled");
    }

    const requestedScopes = requestedScopesForProvider(provider);
    if (requestedScopes.length === 0) {
      deps.logger.error(
        { networkCode },
        "social.oauth.provider_missing_scopes",
      );
      throw new ApiError("social_provider_disabled");
    }

    const locale = await readCreatorPreferredLocale(tx);

    try {
      const created = await createOAuthState(tx, cipher, {
        accountId: context.accountId,
        networkCode,
        socialAccountId,
        requestedScopes,
        returnContext: body.returnContext,
        ttlSeconds: SOCIAL_OAUTH_TOKEN_TTL_SECONDS,
      });
      return { created, locale, provider };
    } catch (error) {
      throw mapSocialDoorError(error);
    }
  });

  const redirectUri = buildOAuthRedirectUri(deps.publicWebOrigin, networkCode);
  const authorizationUrl = prepared.provider.buildAuthorizationUrl({
    state: prepared.created.state,
    codeChallenge: prepared.created.codeChallenge,
    redirectUri,
    locale: prepared.locale,
    requestedScopes: prepared.created.requestedScopes,
  });

  const oauthCookieValue = deps.tokens.issueSocialOauth(
    { nonce: prepared.created.nonce, network: networkCode },
    deps.now(),
  );

  const response = oauthStartResponseSchema.parse({
    networkCode,
    authorizationUrl: authorizationUrl.toString(),
    expiresAt: prepared.created.expiresAt,
    requestedScopes: [...prepared.created.requestedScopes],
    returnContext: prepared.created.returnContext,
  });

  return { response, oauthCookieValue };
}

type Step1Outcome =
  | {
      readonly kind: "cancelled";
      readonly returnContext: OAuthReturnContext;
    }
  | {
      readonly kind: "provider_error";
      readonly returnContext: OAuthReturnContext;
    }
  | {
      readonly kind: "ready";
      readonly consumed: ConsumedOAuthState;
    };

function evaluateScopeGrant(
  provider: SocialProvider,
  requestedScopes: readonly string[],
  grantedScopes: readonly string[],
):
  | {
      readonly ok: true;
      readonly status: "connected" | "partial_scopes";
      readonly missingScopes: string[];
    }
  | { readonly ok: false } {
  const grantedSet = new Set(grantedScopes);
  const requiredScopes = dedupeScopes(provider.requiredScopes ?? []);
  const hasAllRequired =
    requiredScopes.length > 0
      ? requiredScopes.every((scope) => grantedSet.has(scope))
      : grantedSet.size > 0;
  if (!hasAllRequired) {
    return { ok: false };
  }
  const missingScopes = requestedScopes.filter(
    (scope) => !grantedSet.has(scope),
  );
  if (
    missingScopes.length > 0 &&
    !provider.capabilities.supportsPartialScopeGrant
  ) {
    return { ok: false };
  }
  return {
    ok: true,
    status: missingScopes.length > 0 ? "partial_scopes" : "connected",
    missingScopes,
  };
}

/**
 * `POST /v1/me/social/oauth/:networkCode/complete` (03 RG-SA06..RG-SA12, CL-1..CL-6):
 * Executes strictly in 3 steps without any HTTP call inside SQL transactions.
 */
export async function completeOAuthConnection(
  deps: SocialOAuthDependencies,
  input: {
    readonly networkCode: SocialNetworkCode;
    readonly body: OAuthCompleteBody;
    readonly oauthCookie: string | null;
    readonly clearOAuthCookie: () => void;
  },
): Promise<OAuthCompleteResponse> {
  const { networkCode, body, oauthCookie, clearOAuthCookie } = input;

  // Step 1 (Tx 1, asCreator): validate/clear cookie, consume state atomically, decrypt PKCE.
  const step1: Step1Outcome = await deps.inTransaction(async (tx, context) => {
    clearOAuthCookie();

    const oauthToken = deps.tokens.readSocialOauth(
      oauthCookie ?? undefined,
      deps.now(),
    );
    if (oauthToken === null || oauthToken.network !== networkCode) {
      throw new ApiError("oauth_state_mismatch");
    }

    const cipher = deps.cipher;
    if (cipher === null) {
      throw new ApiError("social_provider_disabled");
    }

    let consumed: ConsumedOAuthState | null;
    try {
      consumed = await consumeOAuthState(tx, cipher, {
        accountId: context.accountId,
        networkCode,
        state: body.state,
        nonce: oauthToken.nonce,
      });
    } catch (error) {
      if (error instanceof TokenDecryptionError) {
        deps.logger.warn(
          { networkCode, reasonCode: "pkce_decryption_failed" },
          "social.oauth.state_rejected",
        );
        throw new ApiError("oauth_state_mismatch");
      }
      throw mapSocialDoorError(error);
    }

    if (consumed === null) {
      throw new ApiError("oauth_state_mismatch");
    }

    if (typeof body.error === "string" && body.error.length > 0) {
      return body.error === "access_denied"
        ? { kind: "cancelled", returnContext: consumed.returnContext }
        : { kind: "provider_error", returnContext: consumed.returnContext };
    }

    return { kind: "ready", consumed };
  });

  if (step1.kind === "cancelled") {
    deps.logger.info(
      { networkCode, outcome: "cancelled" },
      "social.oauth.completed",
    );
    return oauthCompleteResponseSchema.parse({
      outcome: "cancelled",
      returnContext: step1.returnContext,
      connection: null,
    });
  }
  if (step1.kind === "provider_error") {
    deps.logger.warn(
      { networkCode, errorCode: "oauth_provider_error" },
      "social.oauth.provider_rejected",
    );
    throw new ApiError("service_unavailable");
  }

  const { consumed } = step1;
  const authorizationCode = body.code;
  if (typeof authorizationCode !== "string" || authorizationCode.length === 0) {
    throw new ApiError("validation_failed");
  }

  // Step 2 (outside ANY tx): exchange authorization code + fetch connected external identity.
  const liveProvider = deps.registry.getLiveProvider(networkCode);
  if (liveProvider === null) {
    throw new ApiError("social_provider_disabled");
  }

  const redirectUri = buildOAuthRedirectUri(deps.publicWebOrigin, networkCode);
  const exchangeResult = await deps.registry.execute(networkCode, (provider) =>
    provider.exchangeAuthorizationCode({
      code: authorizationCode,
      codeVerifier: consumed.codeVerifier,
      redirectUri,
    }),
  );
  if (!exchangeResult.ok) {
    if (exchangeResult.error.code === "oauth_access_denied") {
      deps.logger.info(
        { networkCode, outcome: "cancelled" },
        "social.oauth.completed",
      );
      return oauthCompleteResponseSchema.parse({
        outcome: "cancelled",
        returnContext: consumed.returnContext,
        connection: null,
      });
    }
    deps.logger.warn(
      { ...exchangeResult.error.toLogContext(), step: "exchange_code" },
      "social.oauth.provider_failed",
    );
    throw mapProviderErrorToApiError(exchangeResult.error);
  }

  const tokenSet = exchangeResult.value;
  if (
    typeof tokenSet.accessToken !== "string" ||
    tokenSet.accessToken.length === 0
  ) {
    deps.logger.warn(
      { networkCode, reasonCode: "empty_access_token", step: "exchange_code" },
      "social.oauth.provider_failed",
    );
    throw new ApiError("service_unavailable");
  }

  const grantedScopes = dedupeScopes(tokenSet.grantedScopes);
  const requestedScopes = dedupeScopes(consumed.requestedScopes);
  const scopeDecision = evaluateScopeGrant(
    liveProvider,
    requestedScopes,
    grantedScopes,
  );
  if (!scopeDecision.ok) {
    await bestEffortRevoke(deps.registry, networkCode, tokenSet, deps.logger);
    deps.logger.warn(
      { networkCode, reasonCode: "insufficient_scope", step: "scope_check" },
      "social.oauth.provider_failed",
    );
    throw new ApiError("account_type_ineligible", [
      { path: "connection", issue: "insufficient_scope" },
    ]);
  }

  const identityResult = await deps.registry.execute(networkCode, (provider) =>
    provider.fetchConnectedIdentity({
      accessToken: tokenSet.accessToken,
      grantedScopes,
    }),
  );
  if (!identityResult.ok) {
    await bestEffortRevoke(deps.registry, networkCode, tokenSet, deps.logger);
    deps.logger.warn(
      { ...identityResult.error.toLogContext(), step: "fetch_identity" },
      "social.oauth.provider_failed",
    );
    throw mapProviderErrorToApiError(identityResult.error);
  }

  const parsedIdentity = connectedExternalIdentitySchema.safeParse(
    identityResult.value,
  );
  if (!parsedIdentity.success) {
    await bestEffortRevoke(deps.registry, networkCode, tokenSet, deps.logger);
    deps.logger.warn(
      {
        networkCode,
        reasonCode: "invalid_identity_payload",
        step: "fetch_identity",
      },
      "social.oauth.provider_failed",
    );
    throw new ApiError("service_unavailable");
  }
  const identity: ConnectedExternalIdentity = parsedIdentity.data;

  // Step 3 (Tx 2, asCreator): persist connection/line/audit; on success encrypt tokens with
  // resolved socialAccountId AAD and store via upsert_tokens.
  let persisted: CompletedOAuthConnectionResult;
  try {
    persisted = await deps.inTransaction(async (tx, context) => {
      const cipher = deps.cipher;
      if (cipher === null) {
        throw new ApiError("social_provider_disabled");
      }

      const result = await completeOAuthConnectionRow(tx, {
        networkCode,
        socialAccountId: consumed.socialAccountId,
        externalAccountId: identity.externalAccountId,
        externalHandle: identity.externalHandle,
        externalDisplayName: identity.externalDisplayName,
        externalProfileUrl: identity.externalProfileUrl,
        externalAccountType: identity.externalAccountType,
        status: scopeDecision.status,
        grantedScopes,
      });

      if (result.outcome !== "created" && result.outcome !== "reconnected") {
        return result;
      }

      const accessEncrypted = cipher.encrypt(tokenSet.accessToken, {
        accountId: context.accountId,
        socialAccountId: result.socialAccountId,
        networkCode,
        tokenKind: "access_token",
      });
      const refreshPlain =
        tokenSet.refreshToken !== null && tokenSet.refreshToken.length > 0
          ? tokenSet.refreshToken
          : null;
      const refreshEncrypted =
        refreshPlain === null
          ? null
          : cipher.encrypt(refreshPlain, {
              accountId: context.accountId,
              socialAccountId: result.socialAccountId,
              networkCode,
              tokenKind: "refresh_token",
            });

      await upsertSocialTokens(tx, {
        connectionId: result.connectionId,
        keyVersion: accessEncrypted.keyVersion,
        accessTokenIv: accessEncrypted.iv,
        accessTokenCiphertext: accessEncrypted.ciphertext,
        accessTokenTag: accessEncrypted.authTag,
        accessTokenExpiresAt:
          tokenSet.accessTokenExpiresAt?.toISOString() ?? null,
        refreshTokenIv: refreshEncrypted?.iv ?? null,
        refreshTokenCiphertext: refreshEncrypted?.ciphertext ?? null,
        refreshTokenTag: refreshEncrypted?.authTag ?? null,
        refreshTokenExpiresAt:
          refreshEncrypted === null
            ? null
            : (tokenSet.refreshTokenExpiresAt?.toISOString() ?? null),
        tokenScopes: grantedScopes,
      });

      return result;
    });
  } catch (error) {
    await bestEffortRevoke(deps.registry, networkCode, tokenSet, deps.logger);
    throw mapSocialDoorError(error);
  }

  // Post-Tx 2 (outside tx): revoke and reject when anti-usurpation / mismatch / cap fired.
  const outcomeResult = persisted;
  if (
    outcomeResult.outcome !== "created" &&
    outcomeResult.outcome !== "reconnected"
  ) {
    await bestEffortRevoke(deps.registry, networkCode, tokenSet, deps.logger);
    switch (outcomeResult.outcome) {
      case "duplicate_claim_blocked":
        deps.logger.warn(
          { alertCode: "AL71", networkCode },
          "social.duplicate_claim_blocked",
        );
        throw new ApiError("external_account_already_linked");
      case "external_account_mismatch":
        throw new ApiError("external_account_mismatch");
      case "connection_limit_reached":
        throw new ApiError("conflict", [
          { path: "connection", issue: "connection_limit_reached" },
        ]);
    }
  }

  deps.logger.info(
    {
      networkCode,
      outcome: outcomeResult.outcome,
      status: outcomeResult.status,
    },
    "social.oauth.completed",
  );

  return oauthCompleteResponseSchema.parse({
    outcome: scopeDecision.status,
    returnContext: consumed.returnContext,
    connection: {
      id: outcomeResult.connectionId,
      socialAccountId: outcomeResult.socialAccountId,
      networkCode,
      externalAccountId: identity.externalAccountId,
      externalHandle: identity.externalHandle,
      externalDisplayName: identity.externalDisplayName,
      externalProfileUrl: identity.externalProfileUrl,
      externalAccountType: identity.externalAccountType,
      status: outcomeResult.status,
      grantedScopes,
      missingScopes: scopeDecision.missingScopes,
      connectedAt: outcomeResult.connectedAt,
      lastVerifiedAt: outcomeResult.lastVerifiedAt,
      lastSyncedAt: outcomeResult.lastSyncedAt,
      nextSyncAt: outcomeResult.nextSyncAt,
      disconnectedAt: null,
      consecutiveFailures: outcomeResult.consecutiveFailures,
      lastErrorCode: outcomeResult.lastErrorCode,
    },
  });
}
