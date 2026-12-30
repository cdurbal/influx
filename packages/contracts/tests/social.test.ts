import { describe, expect, it } from "vitest";
import { z } from "../src/zod.ts";
import {
  AUDIENCE_SHARING_LABEL_VERSIONS,
  CURRENT_AUDIENCE_SHARING_LABEL_VERSION,
  audienceSharingConsentsBodySchema,
  METRIC_AVAILABILITIES,
  NORMALIZED_CONTENT_FORMATS,
  OAUTH_COMPLETE_OUTCOMES,
  OAUTH_RETURN_CONTEXTS,
  SOCIAL_CONNECTION_STATUSES,
  SOCIAL_EXTERNAL_ACCOUNT_TYPES,
  SOCIAL_NETWORK_CODES,
  SOCIAL_SYNC_JOB_KINDS,
  SOCIAL_SYNC_JOB_STATUSES,
  oauthCompleteBodySchema,
  oauthCompleteResponseSchema,
  oauthStartBodySchema,
  oauthStartResponseSchema,
  onDemandSyncResponseSchema,
  socialConnectionListResponseSchema,
  socialConnectionParamsSchema,
  socialConnectionSummarySchema,
  socialNetworkParamsSchema,
  socialProviderPublicSchema,
} from "../src/social.ts";

const ID = "00000000-0000-4000-8000-000000000001";
const SOCIAL_ACCOUNT_ID = "00000000-0000-4000-8000-000000000002";
const INSTANT = "2026-12-16T10:00:00.000Z";

function propertyNames(node: unknown): string[] {
  if (Array.isArray(node)) return node.flatMap(propertyNames);
  if (node === null || typeof node !== "object") return [];
  return Object.entries(node).flatMap(([key, value]) =>
    key === "properties" && value !== null && typeof value === "object"
      ? [...Object.keys(value), ...Object.values(value).flatMap(propertyNames)]
      : propertyNames(value),
  );
}

const VALID_PROVIDER = {
  networkCode: "youtube" as const,
  isEnabled: true,
  apiVersion: "data-v3/analytics-v2",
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
  syncIntervalHours: 24,
  demographicsIntervalHours: 168,
  retentionMaxDays: 30,
};

const VALID_CONNECTION = {
  id: ID,
  socialAccountId: SOCIAL_ACCOUNT_ID,
  networkCode: "youtube" as const,
  externalAccountId: "UC1234567890abcdef",
  externalHandle: "@creator_yt",
  externalDisplayName: "Creator Studio",
  externalProfileUrl: "https://www.youtube.com/@creator_yt",
  externalAccountType: "standard" as const,
  status: "connected" as const,
  grantedScopes: ["https://www.googleapis.com/auth/youtube.readonly"],
  missingScopes: ["https://www.googleapis.com/auth/yt-analytics.readonly"],
  connectedAt: INSTANT,
  lastVerifiedAt: INSTANT,
  lastSyncedAt: INSTANT,
  nextSyncAt: "2026-12-17T10:00:00.000Z",
  disconnectedAt: null,
  consecutiveFailures: 0,
  lastErrorCode: null,
};

describe("social contracts enums", () => {
  it("freezes connection statuses, job kinds, job statuses, metric availabilities, content formats and return contexts", () => {
    expect(SOCIAL_NETWORK_CODES).toEqual([
      "youtube",
      "instagram",
      "tiktok",
      "facebook",
    ]);
    expect(SOCIAL_EXTERNAL_ACCOUNT_TYPES).toEqual([
      "standard",
      "brand_account",
      "business",
      "creator",
      "page",
    ]);
    expect(SOCIAL_CONNECTION_STATUSES).toEqual([
      "connected",
      "partial_scopes",
      "reauth_required",
      "revoked",
      "disconnected",
      "external_unavailable",
      "suspended_by_admin",
    ]);
    expect(SOCIAL_SYNC_JOB_KINDS).toEqual([
      "initial_sync",
      "periodic_sync",
      "on_demand_sync",
      "token_refresh",
      "revocation_cleanup",
    ]);
    expect(SOCIAL_SYNC_JOB_STATUSES).toEqual([
      "pending",
      "processing",
      "succeeded",
      "partial",
      "failed",
      "cancelled",
    ]);
    expect(METRIC_AVAILABILITIES).toEqual([
      "available",
      "unavailable_by_api",
      "restricted_by_threshold",
      "permission_denied",
      "account_type_ineligible",
      "hidden_by_owner",
    ]);
    expect(NORMALIZED_CONTENT_FORMATS).toEqual([
      "long_video",
      "short_video",
      "image",
      "carousel",
      "live",
      "text",
      "unknown",
    ]);
    expect(OAUTH_RETURN_CONTEXTS).toEqual([
      "networks_hub",
      "profile_step3_network",
    ]);
    expect(OAUTH_COMPLETE_OUTCOMES).toEqual([
      "connected",
      "partial_scopes",
      "cancelled",
    ]);
  });
});

describe("social provider and route parameter schemas", () => {
  it("validates public provider descriptors and rejects internal quota fields", () => {
    expect(socialProviderPublicSchema.parse(VALID_PROVIDER)).toEqual(
      VALID_PROVIDER,
    );
    expect(
      socialProviderPublicSchema.safeParse({
        ...VALID_PROVIDER,
        retentionMaxDays: null,
        capabilities: {
          ...VALID_PROVIDER.capabilities,
          maxRetentionDaysWithoutRefresh: null,
        },
      }).success,
    ).toBe(true);
    expect(
      socialProviderPublicSchema.safeParse({
        ...VALID_PROVIDER,
        dailyQuotaBudget: 10_000,
      }).success,
    ).toBe(false);
  });

  it("validates network and connection route params strictly", () => {
    expect(
      socialNetworkParamsSchema.safeParse({ networkCode: "youtube" }).success,
    ).toBe(true);
    expect(
      socialNetworkParamsSchema.safeParse({ networkCode: "snapchat" }).success,
    ).toBe(false);
    expect(
      socialConnectionParamsSchema.safeParse({ connectionId: ID }).success,
    ).toBe(true);
    expect(
      socialConnectionParamsSchema.safeParse({
        connectionId: ID,
        extra: "nope",
      }).success,
    ).toBe(false);
  });
});

describe("OAuth start and complete contracts", () => {
  it("defaults oauthStartBodySchema returnContext to networks_hub and rejects open-redirect values or unknown keys", () => {
    expect(oauthStartBodySchema.parse({})).toEqual({
      returnContext: "networks_hub",
    });
    expect(
      oauthStartBodySchema.parse({
        socialAccountId: SOCIAL_ACCOUNT_ID,
        returnContext: "profile_step3_network",
      }),
    ).toEqual({
      socialAccountId: SOCIAL_ACCOUNT_ID,
      returnContext: "profile_step3_network",
    });
    expect(
      oauthStartBodySchema.safeParse({
        returnContext: "https://evil.example/phish",
      }).success,
    ).toBe(false);
    expect(
      oauthStartBodySchema.safeParse({
        accountId: ID,
      }).success,
    ).toBe(false);
  });

  it("accepts https and loopback dev authorizationUrl in oauthStartResponseSchema, rejecting javascript URLs and extra keys", () => {
    const validStart = {
      networkCode: "youtube" as const,
      authorizationUrl:
        "https://accounts.google.com/o/oauth2/v2/auth?state=abc",
      expiresAt: INSTANT,
      requestedScopes: ["https://www.googleapis.com/auth/youtube.readonly"],
      returnContext: "networks_hub" as const,
    };
    expect(oauthStartResponseSchema.parse(validStart)).toEqual(validStart);
    expect(
      oauthStartResponseSchema.safeParse({
        ...validStart,
        authorizationUrl: "http://127.0.0.1:4099/oauth/authorize?state=abc",
      }).success,
    ).toBe(true);
    expect(
      oauthStartResponseSchema.safeParse({
        ...validStart,
        authorizationUrl: "javascript:alert(1)",
      }).success,
    ).toBe(false);
    expect(
      oauthStartResponseSchema.safeParse({
        ...validStart,
        requestedScopes: [],
      }).success,
    ).toBe(false);
    expect(
      oauthStartResponseSchema.safeParse({
        ...validStart,
        codeVerifier: "secret",
      }).success,
    ).toBe(false);
  });

  it("accepts either code or error with state in oauthCompleteBodySchema, rejecting missing/both or unknown fields", () => {
    expect(
      oauthCompleteBodySchema.parse({ code: "auth-code", state: "opaque" }),
    ).toEqual({ code: "auth-code", state: "opaque" });
    expect(
      oauthCompleteBodySchema.parse({
        error: "access_denied",
        state: "opaque",
      }),
    ).toEqual({ error: "access_denied", state: "opaque" });
    expect(oauthCompleteBodySchema.safeParse({ state: "opaque" }).success).toBe(
      false,
    );
    expect(
      oauthCompleteBodySchema.safeParse({
        code: "auth-code",
        error: "access_denied",
        state: "opaque",
      }).success,
    ).toBe(false);
    expect(
      oauthCompleteBodySchema.safeParse({ code: "auth-code" }).success,
    ).toBe(false);
    expect(
      oauthCompleteBodySchema.safeParse({
        code: "auth-code",
        state: "opaque",
        accessToken: "ya29.secret",
      }).success,
    ).toBe(false);
  });

  it("enforces connection nullability on oauthCompleteResponseSchema", () => {
    const connected = {
      outcome: "connected" as const,
      returnContext: "networks_hub" as const,
      connection: VALID_CONNECTION,
    };
    const cancelled = {
      outcome: "cancelled" as const,
      returnContext: "profile_step3_network" as const,
      connection: null,
    };
    expect(oauthCompleteResponseSchema.parse(connected)).toEqual(connected);
    expect(oauthCompleteResponseSchema.parse(cancelled)).toEqual(cancelled);
    expect(
      oauthCompleteResponseSchema.safeParse({
        outcome: "cancelled",
        returnContext: "networks_hub",
        connection: VALID_CONNECTION,
      }).success,
    ).toBe(false);
    expect(
      oauthCompleteResponseSchema.safeParse({
        outcome: "partial_scopes",
        returnContext: "networks_hub",
        connection: null,
      }).success,
    ).toBe(false);
  });
});

describe("connection summary, list and on-demand sync responses", () => {
  it("validates socialConnectionSummarySchema strictly and rejects non-https URLs or unknown fields", () => {
    expect(socialConnectionSummarySchema.parse(VALID_CONNECTION)).toEqual(
      VALID_CONNECTION,
    );
    expect(
      socialConnectionSummarySchema.safeParse({
        ...VALID_CONNECTION,
        externalProfileUrl: "http://youtube.com/@creator_yt",
      }).success,
    ).toBe(false);
    expect(
      socialConnectionSummarySchema.safeParse({
        ...VALID_CONNECTION,
        consecutiveFailures: -1,
      }).success,
    ).toBe(false);
    expect(
      socialConnectionSummarySchema.safeParse({
        ...VALID_CONNECTION,
        refreshToken: "1//secret",
      }).success,
    ).toBe(false);
  });

  it("validates socialConnectionListResponseSchema strictly", () => {
    const list = {
      connections: [VALID_CONNECTION],
      providers: [VALID_PROVIDER],
    };
    expect(socialConnectionListResponseSchema.parse(list)).toEqual(list);
    expect(
      socialConnectionListResponseSchema.safeParse({
        ...list,
        extra: true,
      }).success,
    ).toBe(false);
  });

  it("validates onDemandSyncResponseSchema strictly", () => {
    const syncResponse = {
      connectionId: ID,
      jobKind: "on_demand_sync" as const,
      status: "pending" as const,
      queuedAt: INSTANT,
      nextAvailableAt: "2026-12-16T16:00:00.000Z",
    };
    expect(onDemandSyncResponseSchema.parse(syncResponse)).toEqual(
      syncResponse,
    );
    expect(
      onDemandSyncResponseSchema.safeParse({
        ...syncResponse,
        jobKind: "unknown_kind",
      }).success,
    ).toBe(false);
    expect(
      onDemandSyncResponseSchema.safeParse({
        ...syncResponse,
        accessToken: "ya29.secret",
      }).success,
    ).toBe(false);
  });

  it("exposes zero token, secret, verifier, nonce or password properties in any social contract schema", () => {
    const schemas = [
      socialProviderPublicSchema,
      oauthStartBodySchema,
      oauthStartResponseSchema,
      oauthCompleteBodySchema,
      oauthCompleteResponseSchema,
      socialConnectionSummarySchema,
      socialConnectionListResponseSchema,
      onDemandSyncResponseSchema,
    ];
    const forbidden = /token|secret|verifier|nonce|hash|password/iu;
    const found = schemas.flatMap((schema) =>
      propertyNames(z.toJSONSchema(schema, { io: "output" })).filter(
        (name) => name !== "supportsTokenRefresh" && forbidden.test(name),
      ),
    );
    expect(found).toEqual([]);
  });
});

describe("sharing consent label versions", () => {
  it("accepts only the closed list and exposes its last element", () => {
    expect(CURRENT_AUDIENCE_SHARING_LABEL_VERSION).toBe(
      AUDIENCE_SHARING_LABEL_VERSIONS[
        AUDIENCE_SHARING_LABEL_VERSIONS.length - 1
      ],
    );
    const body = (labelVersion: string) =>
      audienceSharingConsentsBodySchema.safeParse({
        audienceCountry: true,
        labelVersion,
      }).success;
    expect(body("sae-2026-12")).toBe(true);
    expect(body("sad-2026-12")).toBe(false);
  });
});
