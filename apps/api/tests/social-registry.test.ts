// SAB-T2 (docs/mvp/jalons/sab/02.md, sab/annexe.md, 02 §2.1–2.3, §4.2, CL-8, D60):
// Unit proof of modular social provider contracts, closed error taxonomy, anti-SSRF boundedFetch,
// kill-switch evaluation, and per-provider circuit breaker (5 transient failures -> 60 s -> half-open).
import { valuesFoundIn } from "@influx/test-kit/logs";
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, describe, expect, it } from "vitest";
import type {
  NormalizedAccountMetricsSnapshot,
  NormalizedContentBatch,
  NormalizedDemographicsSnapshot,
  SocialProvider,
} from "../src/domains/social/contracts.ts";
import {
  classifyProviderError,
  PROVIDER_ERROR_CLASS_BY_CODE,
  PROVIDER_ERROR_CODES,
  ProviderError,
  type ProviderErrorClass,
} from "../src/domains/social/errors.ts";
import {
  boundedFetch,
  MAX_PROVIDER_RESPONSE_BYTES,
  parseRetryAfterSeconds,
  PROVIDER_CALL_TIMEOUT_MS,
} from "../src/domains/social/http.ts";
import {
  createSocialProviderRegistry,
  PROVIDER_CIRCUIT_FAILURE_THRESHOLD,
  PROVIDER_CIRCUIT_OPEN_MS,
  SocialProviderRegistry,
} from "../src/domains/social/registry.ts";
import { createLogger } from "../src/platform/logger.ts";
import { captureLogs, testApiConfig } from "./helpers.ts";

const SECRET_TOKEN_SAMPLE = "ya29.super-secret-oauth-token-sample";
const SENSITIVE_URL_QUERY =
  "code=secret-auth-code-987654&state=opaque-state-xyz";

type LoopbackHandler = (req: IncomingMessage, res: ServerResponse) => void;

async function startLoopbackServer(handler: LoopbackHandler): Promise<{
  origin: string;
  close: () => Promise<void>;
}> {
  const server = createServer(handler);
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const address = server.address() as AddressInfo;
  return {
    origin: `http://127.0.0.1:${address.port}`,
    close: async () => {
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });
    },
  };
}

function makeAuthOnlyProvider(
  overrides: Partial<SocialProvider> = {},
): SocialProvider {
  return {
    networkCode: "tiktok",
    apiVersion: "v2",
    isConfigured: true,
    capabilities: {
      ownershipVerification: true,
      accountMetrics: false,
      contentMetrics: false,
      contentFormatSplit: false,
      demographics: { country: false, age: false, gender: false },
      supportsPartialScopeGrant: true,
      supportsTokenRefresh: false,
      supportsRemoteRevocation: false,
      maxRetentionDaysWithoutRefresh: null,
      revocationPurgeSlaHours: 24,
    },
    buildAuthorizationUrl(input) {
      const url = new URL("https://www.tiktok.com/v2/auth/authorize/");
      url.searchParams.set("state", input.state);
      url.searchParams.set("code_challenge", input.codeChallenge);
      url.searchParams.set("redirect_uri", input.redirectUri);
      url.searchParams.set("scope", input.requestedScopes.join(","));
      return url;
    },
    async exchangeAuthorizationCode() {
      return {
        ok: true,
        value: {
          accessToken: "fake-access-token",
          refreshToken: null,
          accessTokenExpiresAt: new Date("2026-12-17T12:00:00Z"),
          refreshTokenExpiresAt: null,
          grantedScopes: ["user.info.basic"],
          tokenType: "Bearer",
        },
      };
    },
    async fetchConnectedIdentity() {
      return {
        ok: true,
        value: {
          externalAccountId: "tt-123",
          externalHandle: "@creator",
          externalDisplayName: "Creator Name",
          externalProfileUrl: "https://www.tiktok.com/@creator",
          externalAccountType: "creator",
        },
      };
    },
    ...overrides,
  };
}

function makeFullYoutubeProvider(
  overrides: Partial<SocialProvider> = {},
): SocialProvider {
  return {
    networkCode: "youtube",
    apiVersion: "v3",
    isConfigured: true,
    defaultScopes: [
      "https://www.googleapis.com/auth/youtube.readonly",
      "https://www.googleapis.com/auth/yt-analytics.readonly",
    ],
    requiredScopes: ["https://www.googleapis.com/auth/youtube.readonly"],
    capabilities: {
      ownershipVerification: true,
      accountMetrics: true,
      contentMetrics: true,
      contentFormatSplit: true,
      demographics: { country: true, age: true, gender: true },
      supportsPartialScopeGrant: true,
      supportsTokenRefresh: true,
      supportsRemoteRevocation: true,
      maxRetentionDaysWithoutRefresh: 30,
      revocationPurgeSlaHours: 24,
    },
    buildAuthorizationUrl(input) {
      const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      url.searchParams.set("state", input.state);
      url.searchParams.set("code_challenge", input.codeChallenge);
      url.searchParams.set("redirect_uri", input.redirectUri);
      url.searchParams.set("hl", input.locale);
      url.searchParams.set("scope", input.requestedScopes.join(" "));
      return url;
    },
    async exchangeAuthorizationCode() {
      return {
        ok: true,
        value: {
          accessToken: "yt-access",
          refreshToken: "yt-refresh",
          accessTokenExpiresAt: new Date("2026-12-17T12:00:00Z"),
          refreshTokenExpiresAt: null,
          grantedScopes: [
            "https://www.googleapis.com/auth/youtube.readonly",
            "https://www.googleapis.com/auth/yt-analytics.readonly",
          ],
          tokenType: "Bearer",
        },
      };
    },
    async refreshAccessToken() {
      return {
        ok: true,
        value: {
          accessToken: "yt-access-2",
          refreshToken: null,
          accessTokenExpiresAt: new Date("2026-12-17T13:00:00Z"),
          refreshTokenExpiresAt: null,
          grantedScopes: ["https://www.googleapis.com/auth/youtube.readonly"],
          tokenType: "Bearer",
        },
      };
    },
    async revokeToken() {
      return { ok: true, value: null };
    },
    async fetchConnectedIdentity() {
      return {
        ok: true,
        value: {
          externalAccountId: "UC1234567890",
          externalHandle: "@channel",
          externalDisplayName: "Channel Name",
          externalProfileUrl: "https://www.youtube.com/channel/UC1234567890",
          externalAccountType: "standard",
        },
      };
    },
    accountMetrics: {
      async fetchAccountMetrics() {
        const snapshot: NormalizedAccountMetricsSnapshot = {
          provenance: "official_api_data",
          collectedAt: "2026-12-17T10:00:00Z",
          periodStartDate: "2026-09-18",
          periodEndDate: "2026-12-17",
          isInstantaneous: false,
          followersCount: null,
          followersAvailability: "hidden_by_owner",
          followersIsRounded: false,
          totalViews: 500_000,
          totalContentCount: 42,
          postsLast30Days: 4,
          avgCommentsLast12: 18,
          periodViews: 120_000,
          periodReach: null,
          periodImpressions: null,
          periodLikes: 6_500,
          periodComments: 310,
          periodShares: 145,
          periodSaves: null,
          avgViewDurationSec: 215,
          avgViewPercentageBp: 5_420,
          metricAvailability: {
            followersCount: "hidden_by_owner",
            periodReach: "unavailable_by_api",
            periodImpressions: "unavailable_by_api",
            periodSaves: "unavailable_by_api",
          },
          platformExtras: { hiddenSubscriberCount: true },
        };
        return { ok: true, value: snapshot, quotaUnitsSpent: 3 };
      },
    },
    contentMetrics: {
      async fetchRecentContents() {
        const batch: NormalizedContentBatch = {
          collectedAt: "2026-12-17T10:00:00Z",
          items: [
            {
              externalContentId: "vid_1",
              contentFormat: "short_video",
              formatDetectionMethod: "api_native",
              publishedAt: "2026-12-10T18:00:00Z",
              durationSeconds: 45,
              isLiveOrigin: false,
              isPublic: true,
              isExcludedFromScoring: false,
              metrics: {
                provenance: "official_api_data",
                collectedAt: "2026-12-17T10:00:00Z",
                views: 15_200,
                reach: null,
                impressions: null,
                likes: 920,
                comments: 44,
                shares: 18,
                saves: null,
                avgViewDurationSec: 39,
                avgViewPercentageBp: 8_667,
                metricAvailability: {
                  reach: "unavailable_by_api",
                  impressions: "unavailable_by_api",
                  saves: "unavailable_by_api",
                },
                platformExtras: {},
              },
            },
          ],
          truncated: false,
          nextPageToken: null,
        };
        return { ok: true, value: batch, quotaUnitsSpent: 2 };
      },
    },
    demographics: {
      async fetchAudienceDemographics() {
        const snapshot: NormalizedDemographicsSnapshot = {
          collectedAt: "2026-12-17T10:00:00Z",
          windowStartDate: "2026-09-18",
          windowEndDate: "2026-12-17",
          slices: [
            {
              provenance: "official_api_analytics",
              dimension: "country",
              availability: "available",
              windowStartDate: "2026-09-18",
              windowEndDate: "2026-12-17",
              distribution: [{ code: "FR", shareBp: 6_420 }],
            },
            {
              provenance: "official_api_analytics",
              dimension: "age",
              availability: "restricted_by_threshold",
              windowStartDate: "2026-09-18",
              windowEndDate: "2026-12-17",
              distribution: [],
            },
          ],
        };
        return { ok: true, value: snapshot };
      },
    },
    ...overrides,
  };
}

describe("SAB-T2: provider error taxonomy and classification", () => {
  it("declares the 12 closed error codes from 02 §2.3 and classifies each into the 5 operational classes", () => {
    expect(PROVIDER_ERROR_CODES).toHaveLength(12);
    const expectedClasses: Readonly<Record<string, ProviderErrorClass>> = {
      oauth_access_denied: "terminal",
      oauth_invalid_grant: "reauth",
      token_revoked: "reauth",
      insufficient_scope: "terminal",
      account_not_found: "unavailable",
      account_suspended: "unavailable",
      account_type_ineligible: "terminal",
      quota_exceeded: "quota",
      rate_limited: "quota",
      provider_unavailable: "retryable",
      timeout: "retryable",
      invalid_payload: "terminal",
    };

    expect(PROVIDER_ERROR_CLASS_BY_CODE).toEqual(expectedClasses);
    for (const code of PROVIDER_ERROR_CODES) {
      const err = new ProviderError(code, { networkCode: "youtube" });
      expect(err.errorClass).toBe(expectedClasses[code]);
      expect(classifyProviderError(err)).toBe(expectedClasses[code]);
      expect(classifyProviderError(code)).toBe(expectedClasses[code]);
    }
    expect(
      classifyProviderError(new DOMException("aborted", "TimeoutError")),
    ).toBe("retryable");
    expect(
      classifyProviderError(new DOMException("aborted", "AbortError")),
    ).toBe("retryable");
    expect(classifyProviderError(new Error("unexpected internal bug"))).toBe(
      "terminal",
    );
  });

  it("never leaks raw URLs, bodies, or unsafe reason strings in ProviderError messages or logs", () => {
    const unsafeReason = `https://oauth2.googleapis.com/token?${SENSITIVE_URL_QUERY} body=${SECRET_TOKEN_SAMPLE}`;
    const err = new ProviderError("oauth_invalid_grant", {
      networkCode: "youtube",
      httpStatus: 400,
      retryAfterSeconds: 12.2,
      reasonCode: unsafeReason,
    });

    expect(err.reasonCode).toBeNull();
    expect(err.httpStatus).toBe(400);
    expect(err.retryAfterSeconds).toBe(13);
    expect(err.message).not.toContain("https://");
    expect(err.message).not.toContain(SECRET_TOKEN_SAMPLE);
    expect(err.message).not.toContain(SENSITIVE_URL_QUERY);

    const safeErr = new ProviderError("quota_exceeded", {
      networkCode: "youtube",
      httpStatus: 403,
      reasonCode: "quota_exceeded_daily",
    });
    expect(safeErr.reasonCode).toBe("quota_exceeded_daily");

    const logs = captureLogs();
    const logger = createLogger(
      { service: "api", environment: "development", version: "test" },
      logs.destination,
    );
    logger.warn({ providerError: err.toLogContext() }, "provider failed");
    expect(
      valuesFoundIn(logs.text(), [
        SECRET_TOKEN_SAMPLE,
        SENSITIVE_URL_QUERY,
        "googleapis.com",
      ]),
    ).toEqual([]);
  });
});

describe("SAB-T2: boundedFetch anti-SSRF, redirect, size, and timeout guards", () => {
  const closers: Array<() => Promise<void>> = [];

  afterAll(async () => {
    for (const close of closers) {
      await close();
    }
  });

  it("exposes 10 s / 1 MiB bounds and executes valid allow-listed JSON requests", async () => {
    expect(PROVIDER_CALL_TIMEOUT_MS).toBe(10_000);
    expect(MAX_PROVIDER_RESPONSE_BYTES).toBe(1_048_576);

    const server = await startLoopbackServer((req, res) => {
      if (req.url !== undefined && req.url.startsWith("/ok")) {
        res.statusCode = 200;
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ channelId: "UC_OK", method: req.method }));
        return;
      }
      if (req.url === "/echo-post" && req.method === "POST") {
        const chunks: Buffer[] = [];
        req.on("data", (chunk: Buffer) => chunks.push(chunk));
        req.on("end", () => {
          res.statusCode = 200;
          res.setHeader("content-type", "application/json");
          res.end(
            JSON.stringify({
              contentType: req.headers["content-type"] ?? null,
              userAgent: req.headers["user-agent"] ?? null,
              receivedBody: Buffer.concat(chunks).toString("utf8"),
            }),
          );
        });
        return;
      }
      res.statusCode = 404;
      res.end();
    });
    closers.push(server.close);

    const result = await boundedFetch(
      `${server.origin}/ok?${SENSITIVE_URL_QUERY}`,
      {
        allowedOrigins: [server.origin],
        networkCode: "youtube",
      },
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.status).toBe(200);
      expect(result.value.ok).toBe(true);
      expect(result.value.parseJson()).toEqual({
        ok: true,
        value: { channelId: "UC_OK", method: "GET" },
      });
    }

    const postResult = await boundedFetch(`${server.origin}/echo-post`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: "grant_type=authorization_code",
      allowedOrigins: [server.origin],
      networkCode: "youtube",
    });
    expect(postResult.ok).toBe(true);
    if (postResult.ok) {
      expect(postResult.value.parseJson()).toEqual({
        ok: true,
        value: {
          contentType: "application/x-www-form-urlencoded",
          userAgent: "influx-api",
          receivedBody: "grant_type=authorization_code",
        },
      });
    }
  });

  it("blocks disallowed origins, non-HTTP(S) schemes, userinfo credentials, and malformed URLs without calling fetch", async () => {
    let fetchCalled = 0;
    const spyFetch: typeof fetch = async () => {
      fetchCalled += 1;
      return new Response("{}");
    };

    const candidates = [
      "https://evil.example.com/oauth2/token",
      "http://169.254.169.254/latest/meta-data/",
      "file:///etc/passwd",
      "ftp://oauth2.googleapis.com/file",
      "https://user:pass@oauth2.googleapis.com/token",
      "not-a-valid-url",
    ];
    for (const target of candidates) {
      const outcome = await boundedFetch(target, {
        allowedOrigins: [
          "https://oauth2.googleapis.com",
          "not-an-origin",
          "https://bad.origin.with/path",
        ],
        fetch: spyFetch,
        networkCode: "youtube",
      });
      expect(outcome.ok).toBe(false);
      if (!outcome.ok) {
        expect(outcome.error.code).toBe("invalid_payload");
        expect(outcome.error.reasonCode).toBe("disallowed_origin");
        expect(outcome.error.message).not.toContain("evil.example.com");
        expect(outcome.error.message).not.toContain("169.254.169.254");
      }
    }
    expect(fetchCalled).toBe(0);
  });

  it("refuses HTTP 3xx redirects from both native redirect=error and synthetic fetch responses", async () => {
    const server = await startLoopbackServer((_req, res) => {
      res.statusCode = 302;
      res.setHeader("location", "https://attacker.example.net/steal");
      res.end();
    });
    closers.push(server.close);

    const liveRedirect = await boundedFetch(`${server.origin}/auth`, {
      allowedOrigins: [server.origin],
      networkCode: "youtube",
    });
    expect(liveRedirect.ok).toBe(false);
    if (!liveRedirect.ok) {
      expect(liveRedirect.error.code).toBe("invalid_payload");
      expect(liveRedirect.error.reasonCode).toBe("redirect_blocked");
      expect(liveRedirect.error.message).not.toContain("attacker.example.net");
    }

    const syntheticRedirect = await boundedFetch(
      "https://oauth2.googleapis.com/token",
      {
        allowedOrigins: ["https://oauth2.googleapis.com"],
        networkCode: "youtube",
        fetch: async () =>
          new Response(null, {
            status: 307,
            headers: { location: "https://attacker.example.net/steal" },
          }),
      },
    );
    expect(syntheticRedirect.ok).toBe(false);
    if (!syntheticRedirect.ok) {
      expect(syntheticRedirect.error.code).toBe("invalid_payload");
      expect(syntheticRedirect.error.reasonCode).toBe("redirect_blocked");
      expect(syntheticRedirect.error.httpStatus).toBe(307);
    }
  });

  it("rejects responses exceeding 1 MiB (Content-Length and streaming overflow) and accepts exact limit", async () => {
    const maxBytes = 1_024;
    const exactPayload = Buffer.alloc(maxBytes, 0x61);
    const overPayload = Buffer.alloc(maxBytes + 1, 0x62);

    const server = await startLoopbackServer((req, res) => {
      if (req.url === "/exact") {
        res.statusCode = 200;
        res.end(exactPayload);
        return;
      }
      if (req.url === "/content-length-over") {
        res.statusCode = 200;
        res.setHeader(
          "content-length",
          String(MAX_PROVIDER_RESPONSE_BYTES + 1),
        );
        res.end("x");
        return;
      }
      if (req.url === "/stream-over") {
        res.statusCode = 200;
        res.write(overPayload.subarray(0, 512));
        res.end(overPayload.subarray(512));
        return;
      }
      res.statusCode = 404;
      res.end();
    });
    closers.push(server.close);

    const exact = await boundedFetch(`${server.origin}/exact`, {
      allowedOrigins: [server.origin],
      maxBytes,
    });
    expect(exact.ok).toBe(true);
    if (exact.ok) {
      expect(exact.value.bodyBytes.byteLength).toBe(maxBytes);
    }

    const headerTooLarge = await boundedFetch(
      `${server.origin}/content-length-over`,
      {
        allowedOrigins: [server.origin],
      },
    );
    expect(headerTooLarge.ok).toBe(false);
    if (!headerTooLarge.ok) {
      expect(headerTooLarge.error.code).toBe("invalid_payload");
      expect(headerTooLarge.error.reasonCode).toBe("response_too_large");
    }

    const streamTooLarge = await boundedFetch(`${server.origin}/stream-over`, {
      allowedOrigins: [server.origin],
      maxBytes,
    });
    expect(streamTooLarge.ok).toBe(false);
    if (!streamTooLarge.ok) {
      expect(streamTooLarge.error.code).toBe("invalid_payload");
      expect(streamTooLarge.error.reasonCode).toBe("response_too_large");
    }
  });

  it("maps timeouts (header and stream stall) to timeout and socket drops to provider_unavailable", async () => {
    const server = await startLoopbackServer((req, res) => {
      if (req.url === "/slow-headers") {
        setTimeout(() => {
          if (!res.destroyed) {
            res.statusCode = 200;
            res.end("{}");
          }
        }, 500);
        return;
      }
      if (req.url === "/slow-body") {
        res.statusCode = 200;
        res.write("{");
        setTimeout(() => {
          if (!res.destroyed) {
            res.end("}");
          }
        }, 500);
        return;
      }
      if (req.url === "/drop") {
        res.socket?.destroy();
      }
    });
    closers.push(server.close);

    const headerTimeout = await boundedFetch(`${server.origin}/slow-headers`, {
      allowedOrigins: [server.origin],
      timeoutMs: 40,
      networkCode: "youtube",
    });
    expect(headerTimeout.ok).toBe(false);
    if (!headerTimeout.ok) {
      expect(headerTimeout.error.code).toBe("timeout");
      expect(classifyProviderError(headerTimeout.error)).toBe("retryable");
      expect(headerTimeout.error.message).not.toContain(server.origin);
    }

    const bodyTimeout = await boundedFetch(`${server.origin}/slow-body`, {
      allowedOrigins: [server.origin],
      timeoutMs: 40,
      networkCode: "youtube",
    });
    expect(bodyTimeout.ok).toBe(false);
    if (!bodyTimeout.ok) {
      expect(bodyTimeout.error.code).toBe("timeout");
      expect(classifyProviderError(bodyTimeout.error)).toBe("retryable");
    }

    const dropped = await boundedFetch(`${server.origin}/drop`, {
      allowedOrigins: [server.origin],
      networkCode: "youtube",
    });
    expect(dropped.ok).toBe(false);
    if (!dropped.ok) {
      expect(dropped.error.code).toBe("provider_unavailable");
      expect(classifyProviderError(dropped.error)).toBe("retryable");
      expect(dropped.error.message).not.toContain(server.origin);
    }
  });

  it("handles invalid/empty JSON payloads and parses bounded Retry-After headers", async () => {
    const emptyRes = await boundedFetch(
      "https://www.googleapis.com/youtube/v3/channels",
      {
        allowedOrigins: ["https://www.googleapis.com"],
        fetch: async () => new Response("", { status: 200 }),
      },
    );
    expect(emptyRes.ok).toBe(true);
    if (emptyRes.ok) {
      const parsed = emptyRes.value.parseJson();
      expect(parsed.ok).toBe(false);
      if (!parsed.ok) {
        expect(parsed.error.reasonCode).toBe("empty_json_body");
      }
    }

    const invalidRes = await boundedFetch(
      "https://www.googleapis.com/youtube/v3/channels",
      {
        allowedOrigins: ["https://www.googleapis.com"],
        fetch: async () =>
          new Response("<html>bad gateway</html>", { status: 502 }),
      },
    );
    expect(invalidRes.ok).toBe(true);
    if (invalidRes.ok) {
      const parsed = invalidRes.value.parseJson();
      expect(parsed.ok).toBe(false);
      if (!parsed.ok) {
        expect(parsed.error.code).toBe("invalid_payload");
        expect(parsed.error.reasonCode).toBe("invalid_json");
        expect(parsed.error.message).not.toContain("bad gateway");
      }
    }

    expect(parseRetryAfterSeconds(new Headers({ "retry-after": "120" }))).toBe(
      120,
    );
    expect(
      parseRetryAfterSeconds(new Headers({ "retry-after": "999999" })),
    ).toBe(86_400);
    expect(
      parseRetryAfterSeconds(
        new Headers({ "retry-after": "Thu, 17 Dec 2026 10:01:00 GMT" }),
        Date.parse("2026-12-17T10:00:00Z"),
      ),
    ).toBe(60);
    expect(
      parseRetryAfterSeconds(new Headers({ "retry-after": "invalid" })),
    ).toBeNull();
  });
});

describe("SAB-T2: capability-split contracts and registry registration", () => {
  it("registers an auth-only provider without requiring optional capability implementations", () => {
    const tiktok = makeAuthOnlyProvider();
    const registry = createSocialProviderRegistry({
      modes: { tiktok: "live" },
      providers: [tiktok],
    });

    expect(registry.isLive("tiktok")).toBe(true);
    expect(registry.listRegisteredNetworks()).toEqual(["tiktok"]);
    const loaded = registry.get("tiktok");
    expect(loaded).not.toBeNull();
    expect(loaded?.accountMetrics).toBeUndefined();
    expect(loaded?.contentMetrics).toBeUndefined();
    expect(loaded?.demographics).toBeUndefined();
  });

  it("rejects duplicate registrations, blank apiVersion, and capability-to-interface mismatches", () => {
    const registry = new SocialProviderRegistry();
    registry.register(makeAuthOnlyProvider());

    expect(() => registry.register(makeAuthOnlyProvider())).toThrow(
      /Duplicate social provider/,
    );
    expect(() =>
      registry.register(
        makeAuthOnlyProvider({ networkCode: "instagram", apiVersion: "   " }),
      ),
    ).toThrow(/non-empty apiVersion/);

    expect(() =>
      registry.register(
        makeFullYoutubeProvider({
          accountMetrics: undefined,
        }),
      ),
    ).toThrow(/accountMetrics capability mismatch/);

    expect(() =>
      registry.register(
        makeFullYoutubeProvider({
          contentMetrics: undefined,
        }),
      ),
    ).toThrow(/contentMetrics capability mismatch/);

    expect(() =>
      registry.register(
        makeFullYoutubeProvider({
          demographics: undefined,
        }),
      ),
    ).toThrow(/demographics capability mismatch/);

    expect(() =>
      registry.register(
        makeFullYoutubeProvider({
          refreshAccessToken: undefined,
        }),
      ),
    ).toThrow(/refresh capability requires refreshAccessToken/);

    expect(() =>
      registry.register(
        makeFullYoutubeProvider({
          revokeToken: undefined,
        }),
      ),
    ).toThrow(/revocation capability requires revokeToken/);
  });

  it("preserves NULL + explicit MetricAvailability on normalized snapshots without title/description", async () => {
    const youtube = makeFullYoutubeProvider();
    const registry = createSocialProviderRegistry({
      modes: { youtube: "live" },
      providers: [youtube],
    });

    const accountRes = await registry.execute("youtube", async (provider) => {
      if (provider.accountMetrics === undefined) {
        return {
          ok: false,
          error: new ProviderError("invalid_payload"),
        };
      }
      return provider.accountMetrics.fetchAccountMetrics({
        accessToken: "tok",
        externalAccountId: "UC1234567890",
        grantedScopes: ["https://www.googleapis.com/auth/youtube.readonly"],
        windowStartUtc: "2026-09-18",
        windowEndUtc: "2026-12-17",
      });
    });
    expect(accountRes.ok).toBe(true);
    if (accountRes.ok) {
      expect(accountRes.value.followersCount).toBeNull();
      expect(accountRes.value.followersAvailability).toBe("hidden_by_owner");
      expect(accountRes.value.periodReach).toBeNull();
      expect(accountRes.value.metricAvailability.periodReach).toBe(
        "unavailable_by_api",
      );
      expect(accountRes.value.avgViewPercentageBp).toBe(5_420);
    }

    const contentRes = await youtube.contentMetrics?.fetchRecentContents({
      accessToken: "tok",
      externalAccountId: "UC1234567890",
      grantedScopes: ["https://www.googleapis.com/auth/youtube.readonly"],
      publishedSinceUtc: "2026-09-18T00:00:00Z",
      maxItems: 50,
    });
    expect(contentRes?.ok).toBe(true);
    if (contentRes?.ok) {
      const first = contentRes.value.items[0];
      expect(first).toBeDefined();
      expect("title" in (first ?? {})).toBe(false);
      expect("description" in (first ?? {})).toBe(false);
    }
  });
});

describe("SAB-T2: kill-switch and per-provider circuit breaker", () => {
  it("fails closed on environment kill-switch, unconfigured provider, and unregistered networks", async () => {
    const config = testApiConfig();
    let invoked = 0;
    const youtube = makeFullYoutubeProvider({
      async fetchConnectedIdentity() {
        invoked += 1;
        return {
          ok: true,
          value: {
            externalAccountId: "UC1",
            externalHandle: "@yt",
            externalDisplayName: "YT",
            externalProfileUrl: "https://www.youtube.com/@yt",
            externalAccountType: "standard",
          },
        };
      },
    });

    const disabledRegistry = createSocialProviderRegistry({
      socialConfig: config.social,
      providers: [youtube],
    });
    expect(disabledRegistry.getMode("youtube")).toBe("disabled");
    expect(disabledRegistry.isLive("youtube")).toBe(false);
    expect(disabledRegistry.getLiveProvider("youtube")).toBeNull();

    const disabledOutcome = await disabledRegistry.execute("youtube", (p) =>
      p.fetchConnectedIdentity({ accessToken: "t", grantedScopes: [] }),
    );
    expect(disabledOutcome.ok).toBe(false);
    if (!disabledOutcome.ok) {
      expect(disabledOutcome.error.reasonCode).toBe("provider_disabled");
    }

    const unconfiguredRegistry = createSocialProviderRegistry({
      modes: { youtube: "live" },
      providers: [makeFullYoutubeProvider({ isConfigured: false })],
    });
    expect(unconfiguredRegistry.isLive("youtube")).toBe(false);

    const missingOutcome = await disabledRegistry.execute("instagram", (p) =>
      p.fetchConnectedIdentity({ accessToken: "t", grantedScopes: [] }),
    );
    expect(missingOutcome.ok).toBe(false);
    if (!missingOutcome.ok) {
      expect(missingOutcome.error.reasonCode).toBe("provider_not_registered");
    }
    expect(invoked).toBe(0);
  });

  it("opens the circuit after 5 consecutive transient failures and stays open for 60 s", async () => {
    expect(PROVIDER_CIRCUIT_FAILURE_THRESHOLD).toBe(5);
    expect(PROVIDER_CIRCUIT_OPEN_MS).toBe(60_000);

    let nowMs = 1_000_000;
    let calls = 0;
    const registry = createSocialProviderRegistry({
      modes: { youtube: "live" },
      now: () => nowMs,
      providers: [
        makeFullYoutubeProvider({
          async fetchConnectedIdentity() {
            calls += 1;
            return {
              ok: false,
              error: new ProviderError(
                calls % 2 === 0 ? "timeout" : "provider_unavailable",
                {
                  networkCode: "youtube",
                  httpStatus: calls % 2 === 0 ? null : 503,
                },
              ),
            };
          },
        }),
      ],
    });

    for (let i = 1; i <= 4; i += 1) {
      const outcome = await registry.execute("youtube", (p) =>
        p.fetchConnectedIdentity({ accessToken: "tok", grantedScopes: [] }),
      );
      expect(outcome.ok).toBe(false);
      expect(registry.inspectCircuit("youtube")).toEqual({
        state: "closed",
        consecutiveFailures: i,
        openUntilMs: null,
        probeInFlight: false,
      });
    }

    const fifth = await registry.execute("youtube", (p) =>
      p.fetchConnectedIdentity({ accessToken: "tok", grantedScopes: [] }),
    );
    expect(fifth.ok).toBe(false);
    expect(calls).toBe(5);
    expect(registry.inspectCircuit("youtube")).toEqual({
      state: "open",
      consecutiveFailures: 5,
      openUntilMs: 1_060_000,
      probeInFlight: false,
    });

    nowMs += 59_999;
    const fastFail = await registry.execute("youtube", (p) =>
      p.fetchConnectedIdentity({ accessToken: "tok", grantedScopes: [] }),
    );
    expect(fastFail.ok).toBe(false);
    if (!fastFail.ok) {
      expect(fastFail.error.code).toBe("provider_unavailable");
      expect(fastFail.error.reasonCode).toBe("circuit_open");
      expect(fastFail.error.retryAfterSeconds).toBe(1);
    }
    expect(calls).toBe(5);
  });

  it("moves to half-open at 60 s, gates concurrent calls during probe, and reopens on transient probe failure", async () => {
    let nowMs = 2_000_000;
    let releaseProbe!: () => void;
    const probePending = new Promise<void>((resolve) => {
      releaseProbe = resolve;
    });
    let calls = 0;

    const registry = createSocialProviderRegistry({
      modes: { youtube: "live" },
      now: () => nowMs,
      providers: [
        makeFullYoutubeProvider({
          async fetchConnectedIdentity() {
            calls += 1;
            if (calls === 6) {
              await probePending;
            }
            return {
              ok: false,
              error: new ProviderError("provider_unavailable", {
                networkCode: "youtube",
                httpStatus: 502,
              }),
            };
          },
        }),
      ],
    });

    for (let i = 0; i < 5; i += 1) {
      await registry.execute("youtube", (p) =>
        p.fetchConnectedIdentity({ accessToken: "tok", grantedScopes: [] }),
      );
    }

    nowMs += 60_000;
    expect(registry.inspectCircuit("youtube").state).toBe("half_open");

    const probePromise = registry.execute("youtube", (p) =>
      p.fetchConnectedIdentity({ accessToken: "tok", grantedScopes: [] }),
    );
    expect(registry.inspectCircuit("youtube").probeInFlight).toBe(true);

    const concurrent = await registry.execute("youtube", (p) =>
      p.fetchConnectedIdentity({ accessToken: "tok", grantedScopes: [] }),
    );
    expect(concurrent.ok).toBe(false);
    if (!concurrent.ok) {
      expect(concurrent.error.reasonCode).toBe("circuit_half_open_busy");
    }
    expect(calls).toBe(6);

    releaseProbe();
    const probeOutcome = await probePromise;
    expect(probeOutcome.ok).toBe(false);
    expect(registry.inspectCircuit("youtube")).toEqual({
      state: "open",
      consecutiveFailures: 5,
      openUntilMs: nowMs + 60_000,
      probeInFlight: false,
    });
  });

  it("closes the circuit on successful probe and does not trip on quota, reauth, unavailable, or terminal responses", async () => {
    let nowMs = 3_000_000;
    let nextResult:
      "transient" | "quota" | "reauth" | "unavailable" | "terminal" | "ok" =
      "transient";

    const registry = createSocialProviderRegistry({
      modes: { youtube: "live" },
      now: () => nowMs,
      providers: [
        makeFullYoutubeProvider({
          async fetchConnectedIdentity() {
            if (nextResult === "ok") {
              return {
                ok: true,
                value: {
                  externalAccountId: "UC1",
                  externalHandle: "@yt",
                  externalDisplayName: "YT",
                  externalProfileUrl: "https://www.youtube.com/@yt",
                  externalAccountType: "standard",
                },
              };
            }
            const codeByKind = {
              transient: "provider_unavailable",
              quota: "rate_limited",
              reauth: "oauth_invalid_grant",
              unavailable: "account_not_found",
              terminal: "invalid_payload",
            } as const;
            return {
              ok: false,
              error: new ProviderError(codeByKind[nextResult], {
                networkCode: "youtube",
              }),
            };
          },
        }),
      ],
    });

    // 4 transient failures followed by a quota response proves reachability and resets streak.
    for (let i = 0; i < 4; i += 1) {
      await registry.execute("youtube", (p) =>
        p.fetchConnectedIdentity({ accessToken: "t", grantedScopes: [] }),
      );
    }
    expect(registry.inspectCircuit("youtube").consecutiveFailures).toBe(4);

    for (const kind of [
      "quota",
      "reauth",
      "unavailable",
      "terminal",
    ] as const) {
      nextResult = kind;
      await registry.execute("youtube", (p) =>
        p.fetchConnectedIdentity({ accessToken: "t", grantedScopes: [] }),
      );
      expect(registry.inspectCircuit("youtube")).toEqual({
        state: "closed",
        consecutiveFailures: 0,
        openUntilMs: null,
        probeInFlight: false,
      });
    }

    // Now trip with 5 transient failures, advance 60 s, succeed on half-open probe.
    nextResult = "transient";
    for (let i = 0; i < 5; i += 1) {
      await registry.execute("youtube", (p) =>
        p.fetchConnectedIdentity({ accessToken: "t", grantedScopes: [] }),
      );
    }
    expect(registry.inspectCircuit("youtube").state).toBe("open");

    nowMs += 60_000;
    nextResult = "ok";
    const recovered = await registry.execute("youtube", (p) =>
      p.fetchConnectedIdentity({ accessToken: "t", grantedScopes: [] }),
    );
    expect(recovered.ok).toBe(true);
    expect(registry.inspectCircuit("youtube")).toEqual({
      state: "closed",
      consecutiveFailures: 0,
      openUntilMs: null,
      probeInFlight: false,
    });

    // Also prove a half-open probe returning a non-transient API response (reauth) closes the circuit.
    nextResult = "transient";
    for (let i = 0; i < 5; i += 1) {
      await registry.execute("youtube", (p) =>
        p.fetchConnectedIdentity({ accessToken: "t", grantedScopes: [] }),
      );
    }
    expect(registry.inspectCircuit("youtube").state).toBe("open");
    nowMs += 60_000;
    nextResult = "reauth";
    const reauthProbe = await registry.execute("youtube", (p) =>
      p.fetchConnectedIdentity({ accessToken: "t", grantedScopes: [] }),
    );
    expect(reauthProbe.ok).toBe(false);
    expect(registry.inspectCircuit("youtube")).toEqual({
      state: "closed",
      consecutiveFailures: 0,
      openUntilMs: null,
      probeInFlight: false,
    });
  });

  it("isolates circuits by SocialNetworkCode and logs circuit transitions without secrets or URLs", async () => {
    const nowMs = 4_000_000;
    const logs = captureLogs();
    const logger = createLogger(
      { service: "api", environment: "development", version: "test" },
      logs.destination,
    );

    const registry = createSocialProviderRegistry({
      modes: { youtube: "live", tiktok: "live" },
      now: () => nowMs,
      logger,
      providers: [
        makeFullYoutubeProvider({
          async fetchConnectedIdentity() {
            return {
              ok: false,
              error: new ProviderError("timeout", {
                networkCode: "youtube",
                reasonCode: "request_timeout",
              }),
            };
          },
        }),
        makeAuthOnlyProvider(),
      ],
    });

    for (let i = 0; i < 6; i += 1) {
      await registry.execute("youtube", (p) =>
        p.fetchConnectedIdentity({
          accessToken: SECRET_TOKEN_SAMPLE,
          grantedScopes: [],
        }),
      );
    }

    expect(registry.inspectCircuit("youtube").state).toBe("open");
    expect(registry.inspectCircuit("tiktok").state).toBe("closed");

    const tiktokRes = await registry.execute("tiktok", (p) =>
      p.fetchConnectedIdentity({ accessToken: "tok", grantedScopes: [] }),
    );
    expect(tiktokRes.ok).toBe(true);

    registry.resetCircuit("youtube");
    expect(registry.inspectCircuit("youtube")).toEqual({
      state: "closed",
      consecutiveFailures: 0,
      openUntilMs: null,
      probeInFlight: false,
    });

    expect(logs.text()).toContain("Social provider circuit opened");
    expect(logs.text()).toContain("Social provider circuit open");
    expect(
      valuesFoundIn(logs.text(), [SECRET_TOKEN_SAMPLE, "https://", "http://"]),
    ).toEqual([]);
  });
});
