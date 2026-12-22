// SAC-T1 (docs/mvp/jalons/sac, invariants 1, 2, 3, 7, 8; 06 §1, 03 CL-3/CL-4/CL-6/CL-7, D124):
// YouTube OAuth client and channel identity verification against the loopback social API double.
// Zero external network call (16 RG148): Google origins are only reached through a fetch stub.
import {
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
  startSocialApiDouble,
  type SocialApiDouble,
} from "@influx/test-kit/social-api-double";
import { createHash, randomBytes } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ProviderError } from "../src/domains/social/errors.ts";
import type { ProviderResult } from "../src/domains/social/contracts.ts";
import {
  createYouTubeAuthClient,
  type YouTubeAuthClient,
} from "../src/domains/social/providers/youtube/auth.ts";
import {
  GOOGLE_OFFICIAL_ORIGINS,
  resolveYouTubeEndpoints,
  sanitizeRequestedYouTubeScopes,
  YOUTUBE_ALLOWED_SCOPES,
  YOUTUBE_DEFAULT_SCOPES,
  YOUTUBE_FORBIDDEN_SCOPES,
  YOUTUBE_REQUIRED_SCOPES,
  YOUTUBE_SCOPE_ANALYTICS_READONLY,
  YOUTUBE_SCOPE_READONLY,
} from "../src/domains/social/providers/youtube/endpoints.ts";

const REDIRECT_URI = "https://app.example.test/v1/me/social/oauth/callback";
const FIXED_NOW_MS = Date.UTC(2026, 11, 22, 9, 0, 0);

let double: SocialApiDouble;
let client: YouTubeAuthClient;

function pkcePair(): { verifier: string; challenge: string } {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

function clientFor(
  overrides: {
    oauthClientId?: string | null;
    oauthClientSecret?: string | null;
    apiBaseUrl?: string | null;
    fetch?: typeof fetch;
  } = {},
): YouTubeAuthClient {
  return createYouTubeAuthClient({
    config: {
      oauthClientId:
        overrides.oauthClientId === undefined
          ? SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID
          : overrides.oauthClientId,
      oauthClientSecret:
        overrides.oauthClientSecret === undefined
          ? SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET
          : overrides.oauthClientSecret,
      apiBaseUrl:
        overrides.apiBaseUrl === undefined
          ? double.baseUrl
          : overrides.apiBaseUrl,
    },
    now: () => FIXED_NOW_MS,
    ...(overrides.fetch === undefined ? {} : { fetch: overrides.fetch }),
  });
}

function expectError<T>(result: ProviderResult<T>): ProviderError {
  expect(result.ok).toBe(false);
  if (result.ok) {
    throw new Error("expected a failed provider result");
  }
  expect(result.error).toBeInstanceOf(ProviderError);
  return result.error;
}

function expectValue<T>(result: ProviderResult<T>): T {
  if (!result.ok) {
    throw new Error(`unexpected provider error ${result.error.code}`);
  }
  return result.value;
}

async function authorizeThroughDouble(
  scopes: readonly string[] = [
    ...YOUTUBE_REQUIRED_SCOPES,
    ...YOUTUBE_DEFAULT_SCOPES,
  ],
): Promise<{ code: string; verifier: string }> {
  const { verifier, challenge } = pkcePair();
  const url = client.buildAuthorizationUrl({
    state: "opaque-state-value",
    codeChallenge: challenge,
    redirectUri: REDIRECT_URI,
    locale: "fr",
    requestedScopes: scopes,
  });
  const response = await fetch(url, { redirect: "manual" });
  expect(response.status).toBe(302);
  const location = new URL(response.headers.get("location") ?? "");
  expect(location.searchParams.get("state")).toBe("opaque-state-value");
  const code = location.searchParams.get("code");
  if (code === null) {
    throw new Error("double did not issue an authorization code");
  }
  return { code, verifier };
}

beforeAll(async () => {
  double = await startSocialApiDouble({
    clientId: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
    clientSecret: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
  });
});

afterAll(async () => {
  await double.close();
});

beforeEach(() => {
  double.reset();
  client = clientFor();
});

describe("YouTube endpoints and scopes (invariants 1, 2)", () => {
  it("serves every route from the closed list of official Google origins", () => {
    const endpoints = resolveYouTubeEndpoints(null);
    const official = Object.values(GOOGLE_OFFICIAL_ORIGINS);
    expect([...endpoints.allowedOrigins].sort()).toEqual([...official].sort());
    expect(endpoints.authorizationUrl).toBe(
      "https://accounts.google.com/o/oauth2/v2/auth",
    );
    expect(endpoints.tokenUrl).toBe("https://oauth2.googleapis.com/token");
    expect(endpoints.revocationUrl).toBe(
      "https://oauth2.googleapis.com/revoke",
    );
    expect(endpoints.dataApiBaseUrl).toBe(
      "https://www.googleapis.com/youtube/v3",
    );
    expect(endpoints.analyticsReportsUrl).toBe(
      "https://youtubeanalytics.googleapis.com/v2/reports",
    );
    expect(endpoints.usesOverride).toBe(false);
  });

  it("routes everything to the apiBaseUrl origin alone when it is set", () => {
    const endpoints = resolveYouTubeEndpoints(double.baseUrl);
    expect(endpoints.allowedOrigins).toEqual([double.baseUrl]);
    for (const url of [
      endpoints.authorizationUrl,
      endpoints.tokenUrl,
      endpoints.revocationUrl,
      endpoints.dataApiBaseUrl,
      endpoints.analyticsReportsUrl,
    ]) {
      expect(new URL(url).origin).toBe(double.baseUrl);
    }
    expect(endpoints.usesOverride).toBe(true);
    expect(() => resolveYouTubeEndpoints(`${double.baseUrl}/path`)).toThrow();
    expect(() => resolveYouTubeEndpoints("ftp://127.0.0.1")).toThrow();
  });

  it("requests read-only scopes only, youtube.readonly always included", () => {
    expect(YOUTUBE_REQUIRED_SCOPES).toEqual([YOUTUBE_SCOPE_READONLY]);
    expect(YOUTUBE_DEFAULT_SCOPES).toEqual([YOUTUBE_SCOPE_ANALYTICS_READONLY]);
    for (const scope of YOUTUBE_FORBIDDEN_SCOPES) {
      expect(YOUTUBE_ALLOWED_SCOPES).not.toContain(scope);
    }
    expect(
      sanitizeRequestedYouTubeScopes([
        ...YOUTUBE_FORBIDDEN_SCOPES,
        "https://www.googleapis.com/auth/userinfo.email",
        YOUTUBE_SCOPE_ANALYTICS_READONLY,
      ]),
    ).toEqual([YOUTUBE_SCOPE_READONLY, YOUTUBE_SCOPE_ANALYTICS_READONLY]);
    expect(sanitizeRequestedYouTubeScopes([])).toEqual([
      YOUTUBE_SCOPE_READONLY,
    ]);
  });

  it("builds the authorization URL with offline access, consent, PKCE S256 and no forbidden scope", () => {
    const url = client.buildAuthorizationUrl({
      state: "state-123",
      codeChallenge: "challenge-abc",
      redirectUri: REDIRECT_URI,
      locale: "en",
      requestedScopes: [
        YOUTUBE_SCOPE_READONLY,
        YOUTUBE_SCOPE_ANALYTICS_READONLY,
        "https://www.googleapis.com/auth/youtube.upload",
      ],
    });
    expect(url.origin).toBe(double.baseUrl);
    expect(url.pathname).toBe("/o/oauth2/v2/auth");
    const params = url.searchParams;
    expect(params.get("client_id")).toBe(SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID);
    expect(params.get("redirect_uri")).toBe(REDIRECT_URI);
    expect(params.get("response_type")).toBe("code");
    expect(params.get("access_type")).toBe("offline");
    expect(params.get("prompt")).toBe("consent select_account");
    expect(params.get("include_granted_scopes")).toBe("false");
    expect(params.get("state")).toBe("state-123");
    expect(params.get("code_challenge")).toBe("challenge-abc");
    expect(params.get("code_challenge_method")).toBe("S256");
    expect(params.get("hl")).toBe("en");
    expect(params.get("scope")).toBe(
      `${YOUTUBE_SCOPE_READONLY} ${YOUTUBE_SCOPE_ANALYTICS_READONLY}`,
    );
    expect(params.has("client_secret")).toBe(false);
  });

  it("is not configured without an OAuth client and then sends no request", async () => {
    for (const unconfigured of [
      clientFor({ oauthClientId: null }),
      clientFor({ oauthClientSecret: null }),
      clientFor({ oauthClientId: "  " }),
    ]) {
      expect(unconfigured.isConfigured).toBe(false);
      const exchanged = expectError(
        await unconfigured.exchangeAuthorizationCode({
          code: "4/any",
          codeVerifier: pkcePair().verifier,
          redirectUri: REDIRECT_URI,
        }),
      );
      expect(exchanged.code).toBe("provider_unavailable");
      expect(exchanged.reasonCode).toBe("provider_disabled");
      expect(
        expectError(
          await unconfigured.refreshAccessToken({ refreshToken: "1//x" }),
        ).reasonCode,
      ).toBe("provider_disabled");
      expect(
        expectError(
          await unconfigured.revokeToken({
            token: "1//x",
            tokenTypeHint: "refresh_token",
          }),
        ).reasonCode,
      ).toBe("provider_disabled");
    }
    expect(() =>
      clientFor({ oauthClientId: null }).buildAuthorizationUrl({
        state: "s",
        codeChallenge: "c",
        redirectUri: REDIRECT_URI,
        locale: "fr",
        requestedScopes: [YOUTUBE_SCOPE_READONLY],
      }),
    ).toThrow();
    expect(client.isConfigured).toBe(true);
    expect(double.requests()).toHaveLength(0);
  });
});

describe("YouTube OAuth token lifecycle (invariants 2, 7)", () => {
  it("exchanges the code with PKCE and reads granted scopes from the token response", async () => {
    double.seedChannel();
    const { code, verifier } = await authorizeThroughDouble();
    const result = await client.exchangeAuthorizationCode({
      code,
      codeVerifier: verifier,
      redirectUri: REDIRECT_URI,
    });
    const tokenSet = expectValue(result);
    expect(result.quotaUnitsSpent).toBe(0);
    expect(tokenSet.accessToken.length).toBeGreaterThan(0);
    expect(tokenSet.refreshToken).not.toBeNull();
    expect(tokenSet.tokenType).toBe("Bearer");
    expect(tokenSet.accessTokenExpiresAt?.getTime()).toBe(
      FIXED_NOW_MS + 3600 * 1000,
    );
    expect(tokenSet.refreshTokenExpiresAt).toBeNull();
    expect(tokenSet.grantedScopes).toEqual([
      YOUTUBE_SCOPE_READONLY,
      YOUTUBE_SCOPE_ANALYTICS_READONLY,
    ]);
    const tokenCalls = double
      .requests()
      .filter((request) => request.pathname === "/oauth2/token");
    expect(tokenCalls).toHaveLength(1);
    expect(tokenCalls[0]?.method).toBe("POST");
    expect(tokenCalls[0]?.body).toMatchObject({
      grant_type: "authorization_code",
      code_verifier: verifier,
      redirect_uri: REDIRECT_URI,
    });
  });

  it("reports only the scopes Google granted when Analytics is unticked (partial_scopes input)", async () => {
    double.seedChannel({ grantedScopes: [YOUTUBE_SCOPE_READONLY] });
    const { code, verifier } = await authorizeThroughDouble();
    const tokenSet = expectValue(
      await client.exchangeAuthorizationCode({
        code,
        codeVerifier: verifier,
        redirectUri: REDIRECT_URI,
      }),
    );
    expect(tokenSet.grantedScopes).toEqual([YOUTUBE_SCOPE_READONLY]);
  });

  it("maps a bad code or verifier to oauth_invalid_grant with a single attempt", async () => {
    double.seedChannel();
    const unknown = expectError(
      await client.exchangeAuthorizationCode({
        code: "4/never-issued",
        codeVerifier: pkcePair().verifier,
        redirectUri: REDIRECT_URI,
      }),
    );
    expect(unknown.code).toBe("oauth_invalid_grant");
    expect(unknown.errorClass).toBe("reauth");
    expect(unknown.httpStatus).toBe(400);

    const { code } = await authorizeThroughDouble();
    const mismatch = expectError(
      await client.exchangeAuthorizationCode({
        code,
        codeVerifier: pkcePair().verifier,
        redirectUri: REDIRECT_URI,
      }),
    );
    expect(mismatch.code).toBe("oauth_invalid_grant");
    expect(
      double
        .requests()
        .filter((request) => request.pathname === "/oauth2/token"),
    ).toHaveLength(2);
  });

  it("refreshes the access token without a rotated refresh token", async () => {
    const seeded = double.seedChannel();
    const result = await client.refreshAccessToken({
      refreshToken: seeded.refreshToken,
    });
    const tokenSet = expectValue(result);
    expect(result.quotaUnitsSpent).toBe(0);
    expect(tokenSet.accessToken).not.toBe(seeded.accessToken);
    expect(tokenSet.refreshToken).toBeNull();
    expect(tokenSet.grantedScopes).toEqual(seeded.grantedScopes);
    const identity = expectValue(
      await client.fetchConnectedIdentity({
        accessToken: tokenSet.accessToken,
        grantedScopes: tokenSet.grantedScopes,
      }),
    );
    expect(identity.externalAccountId).toBe(seeded.channelId);
  });

  it("revokes remotely, idempotently, after which refresh is invalid_grant and access is rejected", async () => {
    const seeded = double.seedChannel();
    const revoked = await client.revokeToken({
      token: seeded.refreshToken,
      tokenTypeHint: "refresh_token",
    });
    expect(revoked).toEqual({ ok: true, value: null, quotaUnitsSpent: 0 });
    expect(
      await client.revokeToken({
        token: seeded.refreshToken,
        tokenTypeHint: "refresh_token",
      }),
    ).toEqual({ ok: true, value: null, quotaUnitsSpent: 0 });

    const refreshed = expectError(
      await client.refreshAccessToken({ refreshToken: seeded.refreshToken }),
    );
    expect(refreshed.code).toBe("oauth_invalid_grant");

    const identity = expectError(
      await client.fetchConnectedIdentity({
        accessToken: seeded.accessToken,
        grantedScopes: seeded.grantedScopes,
      }),
    );
    expect(identity.code).toBe("token_revoked");
    expect(identity.errorClass).toBe("reauth");
  });

  it("maps an invalid_grant fault on refresh to the reauth class without retry", async () => {
    const seeded = double.seedChannel();
    double.queueFault({
      kind: "invalid_grant",
      match: { pathPrefix: "/oauth2/token" },
    });
    const error = expectError(
      await client.refreshAccessToken({ refreshToken: seeded.refreshToken }),
    );
    expect(error.code).toBe("oauth_invalid_grant");
    expect(
      double
        .requests()
        .filter((request) => request.pathname === "/oauth2/token"),
    ).toHaveLength(1);
  });
});

describe("YouTube channel identity (channels.list?mine=true, CL-3, CL-4, CL-6)", () => {
  it("returns the canonical channel identity for 1 quota unit", async () => {
    const seeded = double.seedChannel({
      title: "Ma Chaîne",
      customUrl: "@ma_chaine",
    });
    const result = await client.fetchConnectedIdentity({
      accessToken: seeded.accessToken,
      grantedScopes: seeded.grantedScopes,
    });
    expect(expectValue(result)).toEqual({
      externalAccountId: seeded.channelId,
      externalHandle: "@ma_chaine",
      externalDisplayName: "Ma Chaîne",
      externalProfileUrl: `https://www.youtube.com/channel/${seeded.channelId}`,
      externalAccountType: "standard",
    });
    expect(result.quotaUnitsSpent).toBe(1);
    expect(double.state().quotaUnitsUsed).toBe(1);
    const requests = double.requests();
    expect(requests).toHaveLength(1);
    expect(requests[0]?.pathname).toBe("/youtube/v3/channels");
    expect(requests[0]?.query).toEqual({ part: "id,snippet", mine: "true" });
    expect(requests[0]?.headers.authorization).toBe(
      `Bearer ${seeded.accessToken}`,
    );
  });

  it("accepts a channel with hidden subscribers and a Brand Account owned channel", async () => {
    for (const input of [
      { hiddenSubscriberCount: true },
      { accountType: "brand_account" as const },
    ]) {
      const seeded = double.seedChannel(input);
      const identity = expectValue(
        await client.fetchConnectedIdentity({
          accessToken: seeded.accessToken,
          grantedScopes: seeded.grantedScopes,
        }),
      );
      expect(identity.externalAccountId).toBe(seeded.channelId);
      expect(identity.externalAccountType).toBe("standard");
    }
  });

  it("maps a Google account without a channel (items: []) to account_not_found", async () => {
    const seeded = double.seedChannel({ hasChannel: false });
    const result = await client.fetchConnectedIdentity({
      accessToken: seeded.accessToken,
      grantedScopes: seeded.grantedScopes,
    });
    const error = expectError(result);
    expect(error.code).toBe("account_not_found");
    expect(error.reasonCode).toBe("no_channel_on_google_account");
    expect(result.quotaUnitsSpent).toBe(1);
    expect(double.state().quotaUnitsUsed).toBe(1);
  });

  it("maps a YouTube Studio delegated role to account_type_ineligible (403) or account_not_found (empty)", async () => {
    const forbidden = double.seedChannel({ accountType: "studio_delegated" });
    const forbiddenResult = await client.fetchConnectedIdentity({
      accessToken: forbidden.accessToken,
      grantedScopes: forbidden.grantedScopes,
    });
    const forbiddenError = expectError(forbiddenResult);
    expect(forbiddenError.code).toBe("account_type_ineligible");
    expect(forbiddenError.errorClass).toBe("terminal");
    expect(forbiddenError.reasonCode).toBe("studio_delegated_forbidden");
    expect(forbiddenError.httpStatus).toBe(403);
    expect(forbiddenResult.quotaUnitsSpent).toBe(1);

    const empty = double.seedChannel({
      accountType: "studio_delegated",
      studioDelegatedMode: "empty_items",
    });
    const emptyError = expectError(
      await client.fetchConnectedIdentity({
        accessToken: empty.accessToken,
        grantedScopes: empty.grantedScopes,
      }),
    );
    expect(emptyError.code).toBe("account_not_found");
    expect(double.state().quotaUnitsUsed).toBe(2);
  });

  it("refuses without youtube.readonly granted and calls nothing", async () => {
    const seeded = double.seedChannel();
    const result = await client.fetchConnectedIdentity({
      accessToken: seeded.accessToken,
      grantedScopes: [YOUTUBE_SCOPE_ANALYTICS_READONLY],
    });
    expect(expectError(result).code).toBe("insufficient_scope");
    expect(result.quotaUnitsSpent).toBe(0);
    expect(double.requests()).toHaveLength(0);
  });

  it("classifies quotaExceeded, 429 and 5xx faults without counting quota", async () => {
    const seeded = double.seedChannel();
    double.queueFault(
      "quotaExceeded",
      { kind: "429", retryAfterSeconds: 120 },
      "500",
    );
    const input = {
      accessToken: seeded.accessToken,
      grantedScopes: seeded.grantedScopes,
    };
    const quota = await client.fetchConnectedIdentity(input);
    expect(expectError(quota).code).toBe("quota_exceeded");
    expect(expectError(quota).errorClass).toBe("quota");
    expect(quota.quotaUnitsSpent).toBe(0);

    const limited = expectError(await client.fetchConnectedIdentity(input));
    expect(limited.code).toBe("rate_limited");
    expect(limited.errorClass).toBe("quota");
    expect(limited.retryAfterSeconds).toBe(120);

    const unavailable = expectError(await client.fetchConnectedIdentity(input));
    expect(unavailable.code).toBe("provider_unavailable");
    expect(unavailable.errorClass).toBe("retryable");
    expect(double.state().quotaUnitsUsed).toBe(0);
  });

  it("maps malformed channel payloads to invalid_payload", async () => {
    const seeded = double.seedChannel();
    const input = {
      accessToken: seeded.accessToken,
      grantedScopes: seeded.grantedScopes,
    };
    double.queueFault(
      {
        kind: "custom",
        status: 200,
        body: { kind: "youtube#channelListResponse" },
      },
      {
        kind: "custom",
        status: 200,
        body: { items: [{ id: "bad id with spaces" }] },
      },
      {
        kind: "custom",
        status: 200,
        body: { items: [{ id: "UC_a" }, { id: "UC_b" }] },
      },
    );
    expect(
      expectError(await client.fetchConnectedIdentity(input)).reasonCode,
    ).toBe("invalid_channel_list");
    expect(
      expectError(await client.fetchConnectedIdentity(input)).reasonCode,
    ).toBe("invalid_channel_id");
    expect(
      expectError(await client.fetchConnectedIdentity(input)).reasonCode,
    ).toBe("ambiguous_channel_list");
  });
});

describe("YouTube official mode and zero leak (invariants 1, 8)", () => {
  it("calls the official Google origins only, and refuses redirects", async () => {
    const calls: string[] = [];
    const stub: typeof fetch = async (input) => {
      const target = input instanceof Request ? input.url : String(input);
      calls.push(target);
      if (target.startsWith("https://oauth2.googleapis.com/token")) {
        return new Response(
          JSON.stringify({
            access_token: "ya29.stub",
            expires_in: 3599,
            scope: YOUTUBE_SCOPE_READONLY,
            token_type: "Bearer",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(null, {
        status: 302,
        headers: { location: "https://evil.example/" },
      });
    };
    const official = clientFor({ apiBaseUrl: null, fetch: stub });
    expect(official.endpoints.usesOverride).toBe(false);
    const tokenSet = expectValue(
      await official.refreshAccessToken({ refreshToken: "1//stub" }),
    );
    expect(tokenSet.grantedScopes).toEqual([YOUTUBE_SCOPE_READONLY]);
    const redirected = expectError(
      await official.fetchConnectedIdentity({
        accessToken: tokenSet.accessToken,
        grantedScopes: tokenSet.grantedScopes,
      }),
    );
    expect(redirected.code).toBe("invalid_payload");
    expect(redirected.reasonCode).toBe("redirect_blocked");
    expect(
      calls.map((url) => new URL(url).origin + new URL(url).pathname),
    ).toEqual([
      "https://oauth2.googleapis.com/token",
      "https://www.googleapis.com/youtube/v3/channels",
    ]);
  });

  it("never puts a token, a code, a handle or a URL in an error", async () => {
    const seeded = double.seedChannel({ customUrl: "@secret_handle_42" });
    const secretCode = "4/secret-authorization-code-777";
    const errors: ProviderError[] = [];
    errors.push(
      expectError(
        await client.exchangeAuthorizationCode({
          code: secretCode,
          codeVerifier: pkcePair().verifier,
          redirectUri: REDIRECT_URI,
        }),
      ),
    );
    double.queueFault({
      kind: "custom",
      status: 403,
      body: {
        error: {
          errors: [{ reason: `leak ${seeded.accessToken} @secret_handle_42` }],
        },
      },
    });
    errors.push(
      expectError(
        await client.fetchConnectedIdentity({
          accessToken: seeded.accessToken,
          grantedScopes: seeded.grantedScopes,
        }),
      ),
    );
    await client.revokeToken({
      token: seeded.refreshToken,
      tokenTypeHint: "refresh_token",
    });
    errors.push(
      expectError(
        await client.refreshAccessToken({ refreshToken: seeded.refreshToken }),
      ),
    );
    expect(errors.map((error) => error.code)).toEqual([
      "oauth_invalid_grant",
      "account_type_ineligible",
      "oauth_invalid_grant",
    ]);
    for (const error of errors) {
      const serialized = `${error.message} ${JSON.stringify(error.toLogContext())} ${JSON.stringify(error)}`;
      for (const secret of [
        seeded.accessToken,
        seeded.refreshToken,
        secretCode,
        "secret_handle_42",
        double.baseUrl,
        "127.0.0.1",
        "googleapis",
      ]) {
        expect(serialized).not.toContain(secret);
      }
    }
  });
});
