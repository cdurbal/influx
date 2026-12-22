// Native Google OAuth 2.0 client and channel identity verification for the YouTube connector
// (docs/social-apis/06-etude-technique-youtube.md §1, 03 §4 CL-3/CL-4/CL-6/CL-7, 02 §2.2–2.3, D124).
// - Every call goes through boundedFetch on the closed endpoint map (10 s, 1 MiB, no redirect).
// - Every operation returns a ProviderResult with an exact `quotaUnitsSpent` (OAuth calls cost 0
//   Data API units, `channels.list` costs 1 once Google has evaluated it).
// - Error values carry fixed codes and reason codes only: never a token, an authorization code, a
//   handle, a URL or a third-party body.
import type { SocialYoutubeConfig } from "../../../../config/schema.ts";
import type {
  ConnectedExternalIdentity,
  OAuthTokenSet,
  ProviderResult,
  SocialAuthProvider,
} from "../../contracts.ts";
import { ProviderError, type ProviderErrorCode } from "../../errors.ts";
import {
  boundedFetch,
  parseRetryAfterSeconds,
  type BoundedHttpResponse,
} from "../../http.ts";
import {
  resolveYouTubeEndpoints,
  sanitizeRequestedYouTubeScopes,
  YOUTUBE_DEFAULT_SCOPES,
  YOUTUBE_PUBLIC_CHANNEL_URL_PREFIX,
  YOUTUBE_REQUIRED_SCOPES,
  YOUTUBE_SCOPE_READONLY,
  type YouTubeEndpoints,
} from "./endpoints.ts";

const NETWORK_CODE = "youtube";

/** Data API v3 quota cost of one `channels.list` call (06 §3). */
export const YOUTUBE_CHANNELS_LIST_QUOTA_UNITS = 1;

const FORM_CONTENT_TYPE = "application/x-www-form-urlencoded";
const CHANNEL_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_ACCESS_TOKEN_LENGTH = 4096;
const MAX_HANDLE_LENGTH = 150;
const MAX_DISPLAY_NAME_LENGTH = 200;

const QUOTA_REASONS: ReadonlySet<string> = new Set([
  "quotaExceeded",
  "dailyLimitExceeded",
  "dailyLimitExceededUnreg",
]);
const RATE_LIMIT_REASONS: ReadonlySet<string> = new Set([
  "rateLimitExceeded",
  "userRateLimitExceeded",
]);
const SCOPE_REASONS: ReadonlySet<string> = new Set([
  "insufficientPermissions",
  "ACCESS_TOKEN_SCOPE_INSUFFICIENT",
]);
const SUSPENDED_REASONS: ReadonlySet<string> = new Set([
  "accountClosed",
  "accountSuspended",
]);
const NOT_FOUND_REASONS: ReadonlySet<string> = new Set([
  "channelNotFound",
  "playlistNotFound",
  "videoNotFound",
]);
/** Error codes Google returns after evaluating (and billing) a `channels.list` request. */
export const BILLED_CHANNEL_ERROR_CODES: ReadonlySet<ProviderErrorCode> =
  new Set([
    "account_type_ineligible",
    "account_not_found",
    "account_suspended",
  ]);

/** Which Google surface answered, so a bare `403 forbidden` maps to the right closed code. */
export type GoogleApiErrorContext = "oauth" | "channels" | "data" | "analytics";

export type YouTubeAuthClientOptions = {
  readonly config: Pick<
    SocialYoutubeConfig,
    "oauthClientId" | "oauthClientSecret" | "apiBaseUrl"
  >;
  readonly fetch?: typeof fetch;
  readonly now?: () => number;
};

/** OAuth and identity half of the YouTube provider, assembled with the other clients at line 07. */
export type YouTubeAuthClient = Pick<
  SocialAuthProvider,
  "isConfigured" | "buildAuthorizationUrl" | "exchangeAuthorizationCode"
> & {
  readonly endpoints: YouTubeEndpoints;
  readonly requiredScopes: readonly string[];
  readonly defaultScopes: readonly string[];
  refreshAccessToken: NonNullable<SocialAuthProvider["refreshAccessToken"]>;
  revokeToken: NonNullable<SocialAuthProvider["revokeToken"]>;
  fetchConnectedIdentity: SocialAuthProvider["fetchConnectedIdentity"];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasControlOrSpace(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function hasControlChar(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function providerError(
  code: ProviderErrorCode,
  reasonCode: string,
  extra: { httpStatus?: number; retryAfterSeconds?: number | null } = {},
): ProviderError {
  return new ProviderError(code, {
    networkCode: NETWORK_CODE,
    reasonCode,
    httpStatus: extra.httpStatus ?? null,
    retryAfterSeconds: extra.retryAfterSeconds ?? null,
  });
}

function readJsonSafely(response: BoundedHttpResponse): unknown {
  const parsed = response.parseJson();
  return parsed.ok ? parsed.value : null;
}

function readGoogleApiReason(body: unknown): string | null {
  if (!isRecord(body) || !isRecord(body.error)) {
    return null;
  }
  const { errors, status } = body.error;
  if (Array.isArray(errors)) {
    const first: unknown = errors[0];
    if (isRecord(first) && typeof first.reason === "string") {
      return first.reason;
    }
  }
  return typeof status === "string" ? status : null;
}

function readOAuthErrorCode(body: unknown): string | null {
  if (isRecord(body) && typeof body.error === "string") {
    return body.error;
  }
  return null;
}

/**
 * Maps a non-2xx Google API response (`{ error: { errors: [{ reason }] } }`) into the closed taxonomy.
 * Only fixed reason codes are emitted; the third-party reason string itself never leaves.
 */
export function mapGoogleApiErrorResponse(
  response: BoundedHttpResponse,
  context: GoogleApiErrorContext,
  nowMs: number = Date.now(),
): ProviderError {
  const status = response.status;
  const retryAfterSeconds = parseRetryAfterSeconds(response.headers, nowMs);
  const reason = readGoogleApiReason(readJsonSafely(response));
  const extra = { httpStatus: status, retryAfterSeconds };

  if (status === 401) {
    return providerError("token_revoked", "access_token_rejected", extra);
  }
  if (status === 429 || (reason !== null && RATE_LIMIT_REASONS.has(reason))) {
    return providerError("rate_limited", "rate_limit_exceeded", extra);
  }
  if (reason !== null && QUOTA_REASONS.has(reason)) {
    return providerError("quota_exceeded", "quota_exceeded", extra);
  }
  if (status === 403) {
    if (reason !== null && SCOPE_REASONS.has(reason)) {
      return providerError(
        "insufficient_scope",
        "insufficient_permissions",
        extra,
      );
    }
    if (reason !== null && SUSPENDED_REASONS.has(reason)) {
      return providerError("account_suspended", "account_suspended", extra);
    }
    // CL-6: a YouTube Studio delegated role (non primary owner) is refused with a bare 403.
    return providerError(
      "account_type_ineligible",
      context === "channels" ? "studio_delegated_forbidden" : "forbidden",
      extra,
    );
  }
  if (status === 404 && reason !== null && NOT_FOUND_REASONS.has(reason)) {
    return providerError("account_not_found", "resource_not_found", extra);
  }
  if (status >= 500) {
    return providerError("provider_unavailable", "upstream_unavailable", extra);
  }
  return providerError("invalid_payload", "unexpected_status", extra);
}

/** Maps a non-2xx OAuth token/revocation response (`{ error: "invalid_grant" }`) into the taxonomy. */
export function mapGoogleOAuthErrorResponse(
  response: BoundedHttpResponse,
  nowMs: number = Date.now(),
): ProviderError {
  const status = response.status;
  const retryAfterSeconds = parseRetryAfterSeconds(response.headers, nowMs);
  const extra = { httpStatus: status, retryAfterSeconds };
  if (status === 429) {
    return providerError("rate_limited", "rate_limit_exceeded", extra);
  }
  if (status >= 500) {
    return providerError("provider_unavailable", "upstream_unavailable", extra);
  }
  const oauthCode = readOAuthErrorCode(readJsonSafely(response));
  switch (oauthCode) {
    case "invalid_grant":
      // CL-7: revoked or expired grant; class `reauth`, never retried.
      return providerError("oauth_invalid_grant", "invalid_grant", extra);
    case "access_denied":
      return providerError("oauth_access_denied", "access_denied", extra);
    case "invalid_scope":
      return providerError("insufficient_scope", "invalid_scope", extra);
    case "invalid_client":
    case "unauthorized_client":
      return providerError("invalid_payload", "oauth_invalid_client", extra);
    case "redirect_uri_mismatch":
      return providerError(
        "invalid_payload",
        "oauth_redirect_uri_mismatch",
        extra,
      );
    case null:
      return mapGoogleApiErrorResponse(response, "oauth", nowMs);
    default:
      return providerError("invalid_payload", "oauth_invalid_request", extra);
  }
}

function parseLifetimeSeconds(value: unknown): number | null {
  const seconds =
    typeof value === "number"
      ? value
      : typeof value === "string" && /^\d{1,10}$/.test(value)
        ? Number(value)
        : Number.NaN;
  return Number.isFinite(seconds) && seconds > 0 ? seconds : null;
}

function parseGrantedScopes(value: unknown): string[] {
  if (typeof value !== "string") {
    return [];
  }
  const seen = new Set<string>();
  for (const scope of value.split(/\s+/)) {
    if (scope.length > 0 && !hasControlOrSpace(scope)) {
      seen.add(scope);
    }
  }
  return [...seen];
}

function parseTokenSet(
  body: unknown,
  nowMs: number,
  httpStatus: number,
): ProviderResult<OAuthTokenSet> {
  if (
    !isRecord(body) ||
    typeof body.access_token !== "string" ||
    body.access_token.length === 0 ||
    body.access_token.length > MAX_ACCESS_TOKEN_LENGTH ||
    hasControlOrSpace(body.access_token)
  ) {
    return {
      ok: false,
      error: providerError("invalid_payload", "invalid_token_response", {
        httpStatus,
      }),
      quotaUnitsSpent: 0,
    };
  }
  const accessLifetime = parseLifetimeSeconds(body.expires_in);
  const refreshLifetime = parseLifetimeSeconds(body.refresh_token_expires_in);
  const refreshToken =
    typeof body.refresh_token === "string" &&
    body.refresh_token.length > 0 &&
    body.refresh_token.length <= MAX_ACCESS_TOKEN_LENGTH &&
    !hasControlOrSpace(body.refresh_token)
      ? body.refresh_token
      : null;
  return {
    ok: true,
    value: {
      accessToken: body.access_token,
      refreshToken,
      accessTokenExpiresAt:
        accessLifetime === null
          ? null
          : new Date(nowMs + accessLifetime * 1000),
      refreshTokenExpiresAt:
        refreshToken === null || refreshLifetime === null
          ? null
          : new Date(nowMs + refreshLifetime * 1000),
      // Granted scopes are read from the token response, never assumed from the request (RG-SA03).
      grantedScopes: parseGrantedScopes(body.scope),
      tokenType:
        typeof body.token_type === "string" && body.token_type.length > 0
          ? body.token_type
          : null,
    },
    quotaUnitsSpent: 0,
  };
}

function sanitizeHandle(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > MAX_HANDLE_LENGTH ||
    hasControlOrSpace(trimmed)
  ) {
    return null;
  }
  return trimmed;
}

function sanitizeDisplayName(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > MAX_DISPLAY_NAME_LENGTH ||
    hasControlChar(trimmed)
  ) {
    return null;
  }
  return trimmed;
}

function parseChannelIdentity(
  body: unknown,
  httpStatus: number,
): ProviderResult<ConnectedExternalIdentity> {
  const billed = { quotaUnitsSpent: YOUTUBE_CHANNELS_LIST_QUOTA_UNITS };
  if (!isRecord(body) || !Array.isArray(body.items)) {
    return {
      ok: false,
      error: providerError("invalid_payload", "invalid_channel_list", {
        httpStatus,
      }),
      ...billed,
    };
  }
  if (body.items.length === 0) {
    // CL-3 (and CL-6 when Google answers a delegated role with an empty list): no token is kept.
    return {
      ok: false,
      error: providerError(
        "account_not_found",
        "no_channel_on_google_account",
        {
          httpStatus,
        },
      ),
      ...billed,
    };
  }
  if (body.items.length > 1) {
    return {
      ok: false,
      error: providerError("invalid_payload", "ambiguous_channel_list", {
        httpStatus,
      }),
      ...billed,
    };
  }
  const item: unknown = body.items[0];
  if (
    !isRecord(item) ||
    typeof item.id !== "string" ||
    !CHANNEL_ID_PATTERN.test(item.id)
  ) {
    return {
      ok: false,
      error: providerError("invalid_payload", "invalid_channel_id", {
        httpStatus,
      }),
      ...billed,
    };
  }
  const snippet = isRecord(item.snippet) ? item.snippet : {};
  return {
    ok: true,
    value: {
      externalAccountId: item.id,
      externalHandle: sanitizeHandle(snippet.customUrl),
      externalDisplayName: sanitizeDisplayName(snippet.title),
      externalProfileUrl: `${YOUTUBE_PUBLIC_CHANNEL_URL_PREFIX}${item.id}`,
      // The Data API does not tell a Brand Account from a personal channel: an owner of either
      // proves ownership the same way (06 §1.3), so both are recorded as `standard`.
      externalAccountType: "standard",
    },
    ...billed,
  };
}

/** Builds the YouTube OAuth/identity client on the closed Google endpoint map (D124). */
export function createYouTubeAuthClient(
  options: YouTubeAuthClientOptions,
): YouTubeAuthClient {
  const { config } = options;
  const endpoints = resolveYouTubeEndpoints(config.apiBaseUrl);
  const doFetch = options.fetch;
  const now = options.now ?? (() => Date.now());
  const clientId =
    config.oauthClientId !== null && config.oauthClientId.trim() !== ""
      ? config.oauthClientId
      : null;
  const clientSecret =
    config.oauthClientSecret !== null && config.oauthClientSecret.trim() !== ""
      ? config.oauthClientSecret
      : null;
  const isConfigured = clientId !== null && clientSecret !== null;

  function notConfigured<T>(): ProviderResult<T> {
    return {
      ok: false,
      error: providerError("provider_unavailable", "provider_disabled"),
      quotaUnitsSpent: 0,
    };
  }

  function send(
    url: string | URL,
    init: {
      readonly method: "GET" | "POST";
      readonly headers: Readonly<Record<string, string>>;
      readonly body?: string;
    },
  ): Promise<ProviderResult<BoundedHttpResponse>> {
    return boundedFetch(url, {
      method: init.method,
      headers: init.headers,
      ...(init.body === undefined ? {} : { body: init.body }),
      allowedOrigins: endpoints.allowedOrigins,
      networkCode: NETWORK_CODE,
      ...(doFetch === undefined ? {} : { fetch: doFetch }),
    });
  }

  async function postTokenEndpoint(
    form: Record<string, string>,
  ): Promise<ProviderResult<OAuthTokenSet>> {
    const sent = await send(endpoints.tokenUrl, {
      method: "POST",
      headers: {
        "content-type": FORM_CONTENT_TYPE,
        accept: "application/json",
      },
      body: new URLSearchParams(form).toString(),
    });
    if (!sent.ok) {
      return { ok: false, error: sent.error, quotaUnitsSpent: 0 };
    }
    const response = sent.value;
    if (response.status !== 200) {
      return {
        ok: false,
        error: mapGoogleOAuthErrorResponse(response, now()),
        quotaUnitsSpent: 0,
      };
    }
    const parsed = response.parseJson();
    if (!parsed.ok) {
      return { ok: false, error: parsed.error, quotaUnitsSpent: 0 };
    }
    return parseTokenSet(parsed.value, now(), response.status);
  }

  return {
    endpoints,
    isConfigured,
    requiredScopes: YOUTUBE_REQUIRED_SCOPES,
    defaultScopes: YOUTUBE_DEFAULT_SCOPES,

    buildAuthorizationUrl(input) {
      if (clientId === null) {
        throw new Error("YouTube OAuth client is not configured");
      }
      const url = new URL(endpoints.authorizationUrl);
      const params = url.searchParams;
      params.set("client_id", clientId);
      params.set("redirect_uri", input.redirectUri);
      params.set("response_type", "code");
      params.set(
        "scope",
        sanitizeRequestedYouTubeScopes(input.requestedScopes).join(" "),
      );
      params.set("access_type", "offline");
      params.set("prompt", "consent select_account");
      params.set("include_granted_scopes", "false");
      params.set("state", input.state);
      params.set("code_challenge", input.codeChallenge);
      params.set("code_challenge_method", "S256");
      params.set("hl", input.locale);
      return url;
    },

    async exchangeAuthorizationCode(input) {
      if (clientId === null || clientSecret === null) {
        return notConfigured();
      }
      return postTokenEndpoint({
        grant_type: "authorization_code",
        code: input.code,
        code_verifier: input.codeVerifier,
        redirect_uri: input.redirectUri,
        client_id: clientId,
        client_secret: clientSecret,
      });
    },

    async refreshAccessToken(input) {
      if (clientId === null || clientSecret === null) {
        return notConfigured();
      }
      return postTokenEndpoint({
        grant_type: "refresh_token",
        refresh_token: input.refreshToken,
        client_id: clientId,
        client_secret: clientSecret,
      });
    },

    async revokeToken(input) {
      if (clientId === null || clientSecret === null) {
        return notConfigured();
      }
      const sent = await send(endpoints.revocationUrl, {
        method: "POST",
        headers: {
          "content-type": FORM_CONTENT_TYPE,
          accept: "application/json",
        },
        body: new URLSearchParams({ token: input.token }).toString(),
      });
      if (!sent.ok) {
        return { ok: false, error: sent.error, quotaUnitsSpent: 0 };
      }
      const response = sent.value;
      if (response.status === 200) {
        return { ok: true, value: null, quotaUnitsSpent: 0 };
      }
      // An already revoked or expired token is the goal of a revocation: idempotent success.
      if (
        response.status === 400 &&
        readOAuthErrorCode(readJsonSafely(response)) === "invalid_token"
      ) {
        return { ok: true, value: null, quotaUnitsSpent: 0 };
      }
      return {
        ok: false,
        error: mapGoogleOAuthErrorResponse(response, now()),
        quotaUnitsSpent: 0,
      };
    },

    async fetchConnectedIdentity(input) {
      if (!input.grantedScopes.includes(YOUTUBE_SCOPE_READONLY)) {
        return {
          ok: false,
          error: providerError("insufficient_scope", "missing_readonly_scope"),
          quotaUnitsSpent: 0,
        };
      }
      const url = new URL(`${endpoints.dataApiBaseUrl}/channels`);
      url.searchParams.set("part", "id,snippet");
      url.searchParams.set("mine", "true");
      const sent = await send(url, {
        method: "GET",
        headers: {
          authorization: `Bearer ${input.accessToken}`,
          accept: "application/json",
        },
      });
      if (!sent.ok) {
        return { ok: false, error: sent.error, quotaUnitsSpent: 0 };
      }
      const response = sent.value;
      if (response.status !== 200) {
        const error = mapGoogleApiErrorResponse(response, "channels", now());
        return {
          ok: false,
          error,
          quotaUnitsSpent: BILLED_CHANNEL_ERROR_CODES.has(error.code)
            ? YOUTUBE_CHANNELS_LIST_QUOTA_UNITS
            : 0,
        };
      }
      const parsed = response.parseJson();
      if (!parsed.ok) {
        return {
          ok: false,
          error: parsed.error,
          quotaUnitsSpent: YOUTUBE_CHANNELS_LIST_QUOTA_UNITS,
        };
      }
      return parseChannelIdentity(parsed.value, response.status);
    },
  };
}
