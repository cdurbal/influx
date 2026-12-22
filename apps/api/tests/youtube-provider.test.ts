// SAC-T6 (docs/mvp/jalons/sac, invariants 1, 2, 3, 5, 7, 8, 11; 06 §1-4, 02 §2.2, RG-SA02, D123, D124):
// the assembled YouTube provider, registered in the social registry, driven end to end against the
// loopback social API double. Zero external network call (16 RG148).
import {
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
  startSocialApiDouble,
  type SocialApiDouble,
} from "@influx/test-kit/social-api-double";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { SocialYoutubeConfig } from "../src/config/schema.ts";
import type {
  ProviderResult,
  SocialProvider,
} from "../src/domains/social/contracts.ts";
import { ProviderError } from "../src/domains/social/errors.ts";
import {
  createYouTubeProvider,
  YOUTUBE_CAPABILITIES,
  YOUTUBE_RETENTION_MAX_DAYS,
} from "../src/domains/social/providers/youtube/index.ts";
import { createSocialProviderRegistry } from "../src/domains/social/registry.ts";

const FIXED_NOW_MS = Date.UTC(2026, 11, 22, 9, 0, 0);
const WINDOW = { windowStartUtc: "2026-09-23", windowEndUtc: "2026-12-22" };
const SINCE = "2026-09-23T00:00:00.000Z";
const API_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const REPO_ROOT = path.resolve(API_ROOT, "..", "..");

let double: SocialApiDouble;

function configFor(
  overrides: Partial<SocialYoutubeConfig> = {},
): SocialYoutubeConfig {
  return {
    mode: "live",
    oauthClientId: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
    oauthClientSecret: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
    apiBaseUrl: double.baseUrl,
    ...overrides,
  };
}

function providerFor(overrides: Partial<SocialYoutubeConfig> = {}) {
  return createYouTubeProvider(configFor(overrides), {
    now: () => FIXED_NOW_MS,
  });
}

function registryFor(
  provider: SocialProvider,
  mode: "live" | "disabled" = "live",
) {
  return createSocialProviderRegistry({
    modes: { youtube: mode },
    providers: [provider],
  });
}

function need<T>(capability: T | undefined): T {
  if (capability === undefined) {
    throw new Error("expected the capability to be assembled");
  }
  return capability;
}

function expectValue<T>(result: ProviderResult<T>): T {
  if (!result.ok) {
    throw new Error(`unexpected provider error ${result.error.code}`);
  }
  return result.value;
}

function expectError<T>(result: ProviderResult<T>): ProviderError {
  expect(result.ok).toBe(false);
  if (result.ok) {
    throw new Error("expected a failed provider result");
  }
  expect(result.error).toBeInstanceOf(ProviderError);
  return result.error;
}

function daysAgo(days: number): string {
  return new Date(FIXED_NOW_MS - days * 86_400_000).toISOString();
}

function seedFullChannel(channelId: string) {
  return double.seedChannel({
    channelId,
    subscriberCount: 123_000,
    viewCount: 4_500_000,
    videoCount: 2,
    videos: [
      {
        id: "vod_a",
        publishedAt: daysAgo(5),
        duration: "PT12M00S",
        viewCount: 1000,
        likeCount: 80,
        commentCount: 12,
        shares: 7,
        estimatedMinutesWatched: 300,
        averageViewDurationSec: 240,
        averageViewPercentage: 40,
      },
      {
        id: "short_a",
        publishedAt: daysAgo(3),
        duration: "PT45S",
        viewCount: 5000,
        likeCount: 400,
        commentCount: 20,
        shares: 50,
        estimatedMinutesWatched: 120,
        averageViewDurationSec: 30,
        averageViewPercentage: 80,
      },
    ],
    analytics: {
      daily: [
        {
          day: "2026-10-01",
          views: 4000,
          likes: 300,
          comments: 60,
          shares: 25,
          estimatedMinutesWatched: 700,
          averageViewDuration: 100,
          averageViewPercentage: 40,
          subscribersGained: 30,
          subscribersLost: 4,
        },
      ],
      country: [
        { country: "FR", views: 6000 },
        { country: "US", views: 4000 },
      ],
      ageGender: [
        { ageGroup: "age13-17", gender: "female", viewerPercentage: 4.5 },
        { ageGroup: "age18-24", gender: "female", viewerPercentage: 12.25 },
        { ageGroup: "age45-54", gender: "male", viewerPercentage: 4 },
        { ageGroup: "age55-64", gender: "male", viewerPercentage: 2 },
        { ageGroup: "age65-", gender: "male", viewerPercentage: 1.25 },
      ],
    },
  });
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
});

describe("createYouTubeProvider assembly and registration (RG-SA02)", () => {
  it("declares the capabilities seeded in social.providers (0413) and satisfies the registry contract", () => {
    const provider = providerFor();
    expect(provider.networkCode).toBe("youtube");
    expect(provider.isConfigured).toBe(true);
    expect(provider.accountMetrics).toBeDefined();
    expect(provider.contentMetrics).toBeDefined();
    expect(provider.demographics).toBeDefined();
    expect(provider.refreshAccessToken).toBeDefined();
    expect(provider.revokeToken).toBeDefined();
    // The registry refuses a capability descriptor that does not match the assembled methods.
    expect(registryFor(provider).get("youtube")).toBe(provider);

    const sql = readFileSync(
      path.join(
        REPO_ROOT,
        "supabase",
        "migrations",
        "0413_social_core_schema_and_oauth.sql",
      ),
      "utf8",
    );
    const seeded =
      /'(\{"ownershipVerification": true[^']*"maxRetentionDaysWithoutRefresh": 30[^']*\})'::jsonb/.exec(
        sql,
      );
    expect(seeded).not.toBeNull();
    expect(JSON.parse(seeded?.[1] ?? "{}")).toEqual(provider.capabilities);
    expect(YOUTUBE_CAPABILITIES.maxRetentionDaysWithoutRefresh).toBe(
      YOUTUBE_RETENTION_MAX_DAYS,
    );
  });

  it("is live only when configured and the kill-switch is live; disabled answers without any HTTP call", async () => {
    const configured = providerFor();
    expect(registryFor(configured, "live").isLive("youtube")).toBe(true);
    expect(registryFor(configured, "disabled").isLive("youtube")).toBe(false);
    expect(registryFor(configured, "disabled").getLiveProvider("youtube")).toBe(
      null,
    );

    const unconfigured = providerFor({ oauthClientSecret: null });
    expect(unconfigured.isConfigured).toBe(false);
    expect(registryFor(unconfigured, "live").isLive("youtube")).toBe(false);

    const disabledRegistry = registryFor(configured, "disabled");
    const result = await disabledRegistry.execute("youtube", (provider) =>
      provider.fetchConnectedIdentity({
        accessToken: "unused-token",
        grantedScopes: [],
      }),
    );
    expect(expectError(result).reasonCode).toBe("provider_disabled");
    expect(double.requests()).toHaveLength(0);
  });

  it("is wired into both registries (api and worker) and never imported by main.ts (T6.3)", () => {
    const read = (file: string) =>
      readFileSync(path.join(API_ROOT, "src", file), "utf8");
    for (const file of ["server.ts", "worker.ts"]) {
      const source = read(file);
      expect(source).toContain("createYouTubeProvider(config.social.youtube)");
      expect(source).toMatch(/providers: \[createYouTubeProvider\(/);
    }
    expect(read("main.ts")).not.toContain("youtube");
  });
});

describe("YouTube provider end to end through the registry (invariants 1, 3, 5)", () => {
  it("runs identity, account, content and demographics with exact quota and never calls search.list", async () => {
    const seeded = seedFullChannel("UC_prov_full");
    const registry = registryFor(providerFor());
    const tokens = {
      accessToken: seeded.accessToken,
      grantedScopes: seeded.grantedScopes,
    };

    const identity = await registry.execute("youtube", (p) =>
      p.fetchConnectedIdentity(tokens),
    );
    expect(expectValue(identity).externalAccountId).toBe(seeded.channelId);

    const account = await registry.execute("youtube", (p) =>
      need(p.accountMetrics).fetchAccountMetrics({
        ...tokens,
        externalAccountId: seeded.channelId,
        ...WINDOW,
      }),
    );
    const snapshot = expectValue(account);
    expect(snapshot.followersCount).toBe(123_000);
    expect(snapshot.followersIsRounded).toBe(true);
    expect(snapshot.periodReach).toBeNull();
    expect(snapshot.periodImpressions).toBeNull();
    expect(snapshot.periodSaves).toBeNull();
    expect(snapshot.metricAvailability.reach).toBe("unavailable_by_api");

    const contents = await registry.execute("youtube", (p) =>
      need(p.contentMetrics).fetchRecentContents({
        ...tokens,
        externalAccountId: seeded.channelId,
        publishedSinceUtc: SINCE,
        maxItems: 50,
      }),
    );
    const batch = expectValue(contents);
    expect(batch.items.map((item) => item.externalContentId).sort()).toEqual([
      "short_a",
      "vod_a",
    ]);

    const demographics = await registry.execute("youtube", (p) =>
      need(p.demographics).fetchAudienceDemographics({
        ...tokens,
        externalAccountId: seeded.channelId,
        ...WINDOW,
      }),
    );
    expectValue(demographics);

    const spent =
      (identity.quotaUnitsSpent ?? 0) +
      (account.quotaUnitsSpent ?? 0) +
      (contents.quotaUnitsSpent ?? 0) +
      (demographics.quotaUnitsSpent ?? 0);
    expect(spent).toBeGreaterThan(0);
    expect(double.state().quotaUnitsUsed).toBe(spent);
    expect(
      double.requests().some((request) => request.pathname.includes("search")),
    ).toBe(false);
  });

  it("drops age13-17 inside the provider and aggregates 45-54, 55-64 and 65+ into 45_plus (D15)", async () => {
    const seeded = seedFullChannel("UC_prov_demo");
    const registry = registryFor(providerFor());
    const result = await registry.execute("youtube", (p) =>
      need(p.demographics).fetchAudienceDemographics({
        accessToken: seeded.accessToken,
        grantedScopes: seeded.grantedScopes,
        externalAccountId: seeded.channelId,
        ...WINDOW,
      }),
    );
    const slices = expectValue(result).slices;
    const age = slices.find((slice) => slice.dimension === "age");
    expect(age).toBeDefined();
    const codes = age?.distribution.map((bucket) => bucket.code) ?? [];
    expect(codes).toContain("45_plus");
    expect(codes).not.toContain("age13-17");
    expect(codes).not.toContain("13_17");
    expect(JSON.stringify(slices)).not.toContain("13");
  });

  it("keeps the Data part and marks Analytics families permission_denied without the Analytics scope (partial_scopes)", async () => {
    const seeded = double.seedChannel({
      channelId: "UC_prov_partial",
      subscriberCount: 5000,
      grantedScopes: ["https://www.googleapis.com/auth/youtube.readonly"],
    });
    const registry = registryFor(providerFor());
    const account = await registry.execute("youtube", (p) =>
      need(p.accountMetrics).fetchAccountMetrics({
        accessToken: seeded.accessToken,
        grantedScopes: seeded.grantedScopes,
        externalAccountId: seeded.channelId,
        ...WINDOW,
      }),
    );
    const snapshot = expectValue(account);
    expect(snapshot.followersCount).toBe(5000);
    expect(snapshot.periodViews).toBeNull();
    expect(Object.values(snapshot.metricAvailability)).toContain(
      "permission_denied",
    );
    expect(
      double
        .requests()
        .filter((request) => request.pathname === "/youtube/v2/reports"),
    ).toHaveLength(0);
  });
});

describe("YouTube provider closed errors and zero leak (invariants 7, 8)", () => {
  it("maps a revoked refresh token to oauth_invalid_grant, class reauth, after exactly one token call", async () => {
    const seeded = double.seedChannel({ channelId: "UC_prov_revoked" });
    const registry = registryFor(providerFor());
    const revoked = await registry.execute("youtube", (p) =>
      need(p.revokeToken)({
        token: seeded.refreshToken,
        tokenTypeHint: "refresh_token",
      }),
    );
    expect(revoked.ok).toBe(true);

    const refresh = await registry.execute("youtube", (p) =>
      need(p.refreshAccessToken)({ refreshToken: seeded.refreshToken }),
    );
    const error = expectError(refresh);
    expect(error.code).toBe("oauth_invalid_grant");
    expect(error.errorClass).toBe("reauth");
    expect(
      double
        .requests()
        .filter((request) => request.pathname === "/oauth2/token"),
    ).toHaveLength(1);
  });

  it("maps a channel-less account to account_not_found without leaking token or channel id", async () => {
    const seeded = double.seedChannel({
      channelId: "UC_prov_nochannel",
      hasChannel: false,
    });
    const registry = registryFor(providerFor());
    const result = await registry.execute("youtube", (p) =>
      p.fetchConnectedIdentity({
        accessToken: seeded.accessToken,
        grantedScopes: seeded.grantedScopes,
      }),
    );
    const error = expectError(result);
    expect(error.code).toBe("account_not_found");
    const serialized = JSON.stringify(error) + error.message;
    expect(serialized).not.toContain(seeded.accessToken);
    expect(serialized).not.toContain(seeded.refreshToken);
    expect(serialized).not.toContain("UC_prov_nochannel");
  });

  it("returns a closed provider error, never a raw HTTP exception, when Google answers quotaExceeded", async () => {
    const seeded = seedFullChannel("UC_prov_quota");
    double.queueFault("quotaExceeded");
    const registry = registryFor(providerFor());
    const result = await registry.execute("youtube", (p) =>
      need(p.accountMetrics).fetchAccountMetrics({
        accessToken: seeded.accessToken,
        grantedScopes: seeded.grantedScopes,
        externalAccountId: seeded.channelId,
        ...WINDOW,
      }),
    );
    const error = expectError(result);
    expect(error).toBeInstanceOf(ProviderError);
    expect(["quota_exceeded", "rate_limited"]).toContain(error.code);
    expect(JSON.stringify(error)).not.toContain(seeded.accessToken);
  });
});
