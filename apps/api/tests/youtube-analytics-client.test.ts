// SAC-T3 (docs/mvp/jalons/sac, invariants 3, 4, 7, 8; 06 §2–4, 03 RG-SA24/RG-SA30/RG-SA31, D124):
// YouTube Analytics API v2 performance, Shorts/VOD/Live split and the Data merge against the loopback
// social API double. Zero external network call (16 RG148).
import {
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
  startSocialApiDouble,
  type SeedSocialVideoInput,
  type SocialApiDouble,
} from "@influx/test-kit/social-api-double";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { ProviderResult } from "../src/domains/social/contracts.ts";
import { ProviderError } from "../src/domains/social/errors.ts";
import {
  createYouTubeAnalyticsClient,
  createYouTubeMetricsClient,
  type YouTubeAnalyticsClient,
  type YouTubeMetricsClient,
} from "../src/domains/social/providers/youtube/analytics-client.ts";
import { YOUTUBE_SCOPE_READONLY } from "../src/domains/social/providers/youtube/endpoints.ts";

const FIXED_NOW_MS = Date.UTC(2026, 11, 22, 9, 0, 0);
const WINDOW = {
  windowStartUtc: "2026-09-23",
  windowEndUtc: "2026-12-22",
};
const SINCE = "2026-09-23T00:00:00.000Z";

let double: SocialApiDouble;
let metrics: YouTubeMetricsClient;
let analytics: YouTubeAnalyticsClient;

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

function daysAgo(days: number): string {
  return new Date(FIXED_NOW_MS - days * 86_400_000).toISOString();
}

function video(
  id: string,
  days: number,
  extra: Partial<SeedSocialVideoInput> = {},
): SeedSocialVideoInput {
  return { id, publishedAt: daysAgo(days), ...extra };
}

function seedPerformanceChannel(channelId: string) {
  return double.seedChannel({
    channelId,
    subscriberCount: 123_000,
    viewCount: 4_500_000,
    videoCount: 3,
    videos: [
      video("vod_a", 5, {
        duration: "PT12M00S",
        viewCount: 1000,
        likeCount: 80,
        commentCount: 12,
        shares: 7,
        estimatedMinutesWatched: 300,
        averageViewDurationSec: 240,
        averageViewPercentage: 40,
      }),
      video("short_a", 3, {
        duration: "PT45S",
        viewCount: 5000,
        likeCount: 400,
        commentCount: 20,
        shares: 50,
        estimatedMinutesWatched: 120,
        averageViewDurationSec: 30,
        averageViewPercentage: 80,
      }),
      video("live_a", 9, {
        duration: "PT1H30M00S",
        liveStreamingDetails: { actualStartTime: daysAgo(9) },
        viewCount: 800,
        likeCount: 30,
        commentCount: 90,
        shares: 4,
        estimatedMinutesWatched: 900,
        averageViewDurationSec: 1200,
        averageViewPercentage: 22.5,
      }),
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
        {
          day: "2026-11-01",
          views: 2800,
          likes: 210,
          comments: 62,
          shares: 36,
          estimatedMinutesWatched: 620,
          averageViewDuration: 120,
          averageViewPercentage: 45,
          subscribersGained: 20,
          subscribersLost: 6,
        },
      ],
    },
  });
}

function reportRequests() {
  return double
    .requests()
    .filter((request) => request.pathname === "/youtube/v2/reports");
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
  metrics = createYouTubeMetricsClient({
    config: { apiBaseUrl: double.baseUrl },
    now: () => FIXED_NOW_MS,
  });
  analytics = metrics.analytics;
});

describe("queryPerformance (06 §4, RG-SA31, invariant 3)", () => {
  it("returns the 90-day totals in counters, whole seconds and basis points, at 0 Data unit", async () => {
    const seeded = seedPerformanceChannel("UC_an_perf");
    const result = await analytics.queryPerformance({
      accessToken: seeded.accessToken,
      grantedScopes: seeded.grantedScopes,
      ...WINDOW,
    });
    const report = expectValue(result);
    expect(result.quotaUnitsSpent).toBe(0);
    expect(double.state().quotaUnitsUsed).toBe(0);
    expect(report).toEqual({
      views: 6800,
      likes: 510,
      comments: 122,
      shares: 61,
      estimatedMinutesWatched: 1320,
      avgViewDurationSec: 110,
      avgViewPercentageBp: 4250,
      subscribersGained: 50,
      subscribersLost: 10,
    });
    const requests = reportRequests();
    expect(requests).toHaveLength(1);
    expect(requests[0]?.query).toMatchObject({
      ids: "channel==MINE",
      startDate: WINDOW.windowStartUtc,
      endDate: WINDOW.windowEndUtc,
    });
    expect(requests[0]?.query.metrics?.split(",")).toEqual([
      "views",
      "likes",
      "comments",
      "shares",
      "estimatedMinutesWatched",
      "averageViewDuration",
      "averageViewPercentage",
      "subscribersGained",
      "subscribersLost",
    ]);
  });

  it("returns null, never a zero, when Google answers without a row", async () => {
    const seeded = double.seedChannel({ channelId: "UC_an_empty" });
    const result = await analytics.queryPerformance({
      accessToken: seeded.accessToken,
      grantedScopes: seeded.grantedScopes,
      ...WINDOW,
    });
    expect(expectValue(result)).toBeNull();
    expect(reportRequests()).toHaveLength(1);
  });

  it("refuses without the Analytics scope, on a bad window and on a bad token, before any call", async () => {
    const seeded = seedPerformanceChannel("UC_an_guard");
    const noScope = await analytics.queryPerformance({
      accessToken: seeded.accessToken,
      grantedScopes: [YOUTUBE_SCOPE_READONLY],
      ...WINDOW,
    });
    expect(expectError(noScope).code).toBe("insufficient_scope");
    const badWindow = await analytics.queryPerformance({
      accessToken: seeded.accessToken,
      grantedScopes: seeded.grantedScopes,
      windowStartUtc: "2026-12-22",
      windowEndUtc: "2026-09-23",
    });
    expect(expectError(badWindow).reasonCode).toBe("invalid_window");
    const badToken = await analytics.queryPerformance({
      accessToken: "bad token",
      grantedScopes: seeded.grantedScopes,
      ...WINDOW,
    });
    expect(expectError(badToken).reasonCode).toBe("invalid_access_token");
    expect(double.requests()).toHaveLength(0);
  });
});

describe("queryFormatSplit (06 §2, invariant 5 split rule)", () => {
  it("sends one distinct request per creatorContentType, never combined with another dimension", async () => {
    const seeded = seedPerformanceChannel("UC_an_split");
    const result = await analytics.queryFormatSplit({
      accessToken: seeded.accessToken,
      grantedScopes: seeded.grantedScopes,
      ...WINDOW,
    });
    const split = expectValue(result);
    expect(result.quotaUnitsSpent).toBe(0);
    const requests = reportRequests();
    expect(requests).toHaveLength(3);
    expect(requests.map((request) => request.query.filters)).toEqual([
      "creatorContentType==VIDEO_ON_DEMAND",
      "creatorContentType==SHORTS",
      "creatorContentType==LIVE_STREAM",
    ]);
    for (const request of requests) {
      expect(request.query.dimensions).toBe("creatorContentType");
      expect(request.answeredStatus).toBe(200);
    }
    expect(split.long_video).toMatchObject({
      views: 1000,
      likes: 80,
      shares: 7,
      avgViewDurationSec: 240,
      avgViewPercentageBp: 4000,
    });
    expect(split.short_video).toMatchObject({
      views: 5000,
      avgViewPercentageBp: 8000,
    });
    expect(split.live).toMatchObject({
      views: 800,
      comments: 90,
      avgViewPercentageBp: 2250,
    });
  });

  it("leaves a format without any report row absent instead of inventing a zero", async () => {
    const seeded = double.seedChannel({
      channelId: "UC_an_split_vod_only",
      videos: [video("only_vod", 4, { viewCount: 10, likeCount: 1 })],
    });
    const split = expectValue(
      await analytics.queryFormatSplit({
        accessToken: seeded.accessToken,
        grantedScopes: seeded.grantedScopes,
        ...WINDOW,
      }),
    );
    expect(Object.keys(split)).toEqual(["long_video"]);
    expect(split.short_video).toBeUndefined();
    expect(split.live).toBeUndefined();
  });
});

describe("fetchAccountMetrics merged with the Data part (RG-SA30, RG-SA31, invariant 4)", () => {
  it("merges followers (Data) and 90-day period figures (Analytics) for exactly the Data units", async () => {
    const seeded = seedPerformanceChannel("UC_an_merge");
    const result = await metrics.accountMetrics.fetchAccountMetrics({
      accessToken: seeded.accessToken,
      externalAccountId: seeded.channelId,
      grantedScopes: seeded.grantedScopes,
      ...WINDOW,
    });
    const snapshot = expectValue(result);
    // channels.list only: Analytics adds no unit (06 §3.1).
    expect(result.quotaUnitsSpent).toBe(1);
    expect(double.state().quotaUnitsUsed).toBe(1);
    expect(snapshot).toMatchObject({
      provenance: "official_api_analytics",
      isInstantaneous: false,
      periodStartDate: WINDOW.windowStartUtc,
      periodEndDate: WINDOW.windowEndUtc,
      followersCount: 123_000,
      followersAvailability: "available",
      followersIsRounded: true,
      totalViews: 4_500_000,
      totalContentCount: 3,
      periodViews: 6800,
      periodLikes: 510,
      periodComments: 122,
      periodShares: 61,
      avgViewDurationSec: 110,
      avgViewPercentageBp: 4250,
    });
    expect(snapshot.platformExtras).toMatchObject({
      hiddenSubscriberCount: false,
      subscriberCountIsRounded: true,
      estimatedMinutesWatched: 1320,
      subscribersGained: 50,
      subscribersLost: 10,
    });
    expect(snapshot.platformExtras.formatSplit).toMatchObject({
      long_video: { views: 1000 },
      short_video: { views: 5000 },
      live: { views: 800 },
    });
    expect(snapshot.metricAvailability).toMatchObject({
      followers_count: "available",
      views_period: "available",
      shares_period: "available",
      avg_view_percentage_bp: "available",
      format_split: "available",
    });
  });

  it("keeps reach, impressions and saves NULL with unavailable_by_api, never a zero or a copy of views", async () => {
    const seeded = seedPerformanceChannel("UC_an_never_zero");
    const snapshot = expectValue(
      await metrics.accountMetrics.fetchAccountMetrics({
        accessToken: seeded.accessToken,
        externalAccountId: seeded.channelId,
        grantedScopes: seeded.grantedScopes,
        ...WINDOW,
      }),
    );
    expect(snapshot.periodViews).toBeGreaterThan(0);
    expect(snapshot.periodReach).toBeNull();
    expect(snapshot.periodImpressions).toBeNull();
    expect(snapshot.periodSaves).toBeNull();
    expect(snapshot.metricAvailability).toMatchObject({
      reach: "unavailable_by_api",
      impressions: "unavailable_by_api",
      saves: "unavailable_by_api",
    });
  });

  it("returns the Data part with permission_denied families when yt-analytics.readonly is missing (RG-SA24)", async () => {
    const seeded = double.seedChannel({
      channelId: "UC_an_partial",
      subscriberCount: 999,
      grantedScopes: [YOUTUBE_SCOPE_READONLY],
    });
    const result = await metrics.accountMetrics.fetchAccountMetrics({
      accessToken: seeded.accessToken,
      externalAccountId: seeded.channelId,
      grantedScopes: seeded.grantedScopes,
      ...WINDOW,
    });
    const snapshot = expectValue(result);
    expect(result.quotaUnitsSpent).toBe(1);
    expect(reportRequests()).toHaveLength(0);
    expect(snapshot).toMatchObject({
      provenance: "official_api_data",
      isInstantaneous: true,
      periodStartDate: null,
      periodEndDate: null,
      followersCount: 999,
      followersAvailability: "available",
      periodViews: null,
      periodLikes: null,
      periodComments: null,
      periodShares: null,
      avgViewDurationSec: null,
      avgViewPercentageBp: null,
    });
    expect(snapshot.metricAvailability).toMatchObject({
      followers_count: "available",
      views_period: "permission_denied",
      shares_period: "permission_denied",
      avg_view_duration_sec: "permission_denied",
      subscribers_gained: "permission_denied",
      format_split: "permission_denied",
      reach: "unavailable_by_api",
    });
    expect(snapshot.platformExtras).not.toHaveProperty("subscribersGained");
  });

  it("degrades to permission_denied when Google refuses the scope although the grant claims it", async () => {
    const seeded = double.seedChannel({
      channelId: "UC_an_scope_stale",
      grantedScopes: [YOUTUBE_SCOPE_READONLY],
    });
    const result = await metrics.accountMetrics.fetchAccountMetrics({
      accessToken: seeded.accessToken,
      externalAccountId: seeded.channelId,
      grantedScopes: [
        YOUTUBE_SCOPE_READONLY,
        "https://www.googleapis.com/auth/yt-analytics.readonly",
      ],
      ...WINDOW,
    });
    const snapshot = expectValue(result);
    expect(reportRequests()).toHaveLength(1);
    expect(reportRequests()[0]?.answeredStatus).toBe(403);
    expect(snapshot.isInstantaneous).toBe(true);
    expect(snapshot.metricAvailability.views_period).toBe("permission_denied");
    expect(result.quotaUnitsSpent).toBe(1);
  });

  it("flags the families unavailable and invents no zero when the report has no row", async () => {
    const seeded = double.seedChannel({
      channelId: "UC_an_no_row",
      subscriberCount: 5000,
    });
    const snapshot = expectValue(
      await metrics.accountMetrics.fetchAccountMetrics({
        accessToken: seeded.accessToken,
        externalAccountId: seeded.channelId,
        grantedScopes: seeded.grantedScopes,
        ...WINDOW,
      }),
    );
    expect(snapshot.followersCount).toBe(5000);
    expect(snapshot.periodViews).toBeNull();
    expect(snapshot.periodLikes).toBeNull();
    expect(snapshot.avgViewPercentageBp).toBeNull();
    expect(snapshot.metricAvailability.views_period).toBe("unavailable_by_api");
  });

  it("handles a forbidden-combination 400 on the split by keeping the totals and flagging format_split", async () => {
    const seeded = seedPerformanceChannel("UC_an_400");
    // First report (totals) passes; the first split request is refused with a 400.
    let reportsSeen = 0;
    const baseFetch = globalThis.fetch;
    const guardedMetrics = createYouTubeMetricsClient({
      config: { apiBaseUrl: double.baseUrl },
      now: () => FIXED_NOW_MS,
      fetch: async (input, init) => {
        if (String(input).includes("/youtube/v2/reports")) {
          reportsSeen += 1;
          if (reportsSeen === 2) {
            double.queueFault({
              kind: "custom",
              status: 400,
              errorCode: "invalidQuery",
              match: { pathPrefix: "/youtube/v2/reports" },
              body: {
                error: {
                  code: 400,
                  errors: [
                    { domain: "youtubeAnalytics", reason: "badRequest" },
                  ],
                  status: "INVALID_ARGUMENT",
                },
              },
            });
          }
        }
        return baseFetch(input, init);
      },
    });
    const result = await guardedMetrics.accountMetrics.fetchAccountMetrics({
      accessToken: seeded.accessToken,
      externalAccountId: seeded.channelId,
      grantedScopes: seeded.grantedScopes,
      ...WINDOW,
    });
    const snapshot = expectValue(result);
    expect(snapshot.periodViews).toBe(6800);
    expect(snapshot.metricAvailability.views_period).toBe("available");
    expect(snapshot.metricAvailability.format_split).toBe("unavailable_by_api");
    expect(snapshot.platformExtras).not.toHaveProperty("formatSplit");
    expect(result.quotaUnitsSpent).toBe(1);
  });

  it("surfaces quota, revocation and outage classes with the Data units already spent", async () => {
    const seeded = seedPerformanceChannel("UC_an_errors");
    const input = {
      accessToken: seeded.accessToken,
      externalAccountId: seeded.channelId,
      grantedScopes: seeded.grantedScopes,
      ...WINDOW,
    };
    const reportsFault = { match: { pathPrefix: "/youtube/v2/reports" } };

    double.queueFault({ kind: "quotaExceeded", ...reportsFault });
    const quota = await metrics.accountMetrics.fetchAccountMetrics(input);
    expect(expectError(quota).code).toBe("quota_exceeded");
    expect(quota.quotaUnitsSpent).toBe(1);

    double.queueFault({ kind: "429", ...reportsFault });
    const limited = await metrics.accountMetrics.fetchAccountMetrics(input);
    expect(expectError(limited).code).toBe("rate_limited");
    expect(expectError(limited).retryAfterSeconds).not.toBeNull();

    double.queueFault({ kind: "500", ...reportsFault });
    const outage = await metrics.accountMetrics.fetchAccountMetrics(input);
    expect(expectError(outage).code).toBe("provider_unavailable");
    expect(outage.quotaUnitsSpent).toBe(1);
  });

  it("fails on a Data error before any Analytics call and never leaks the token", async () => {
    const seeded = double.seedChannel({ channelId: "UC_an_other" });
    const result = await metrics.accountMetrics.fetchAccountMetrics({
      accessToken: seeded.accessToken,
      externalAccountId: "UC_not_this_one",
      grantedScopes: seeded.grantedScopes,
      ...WINDOW,
    });
    const error = expectError(result);
    expect(error.code).toBe("account_not_found");
    expect(reportRequests()).toHaveLength(0);
    const serialized = JSON.stringify({
      message: error.message,
      context: error.toLogContext(),
    });
    expect(serialized).not.toContain(seeded.accessToken);
    expect(serialized).not.toContain("UC_an_other");
  });
});

describe("Studio delegated role (invariant 7, CL-6)", () => {
  it("maps the Analytics 403 of a delegated role to account_type_ineligible", async () => {
    const seeded = double.seedChannel({
      channelId: "UC_an_delegated",
      accountType: "studio_delegated",
    });
    const result = await analytics.queryPerformance({
      accessToken: seeded.accessToken,
      grantedScopes: seeded.grantedScopes,
      ...WINDOW,
    });
    expect(expectError(result).code).toBe("account_type_ineligible");
    expect(result.quotaUnitsSpent).toBe(0);
  });
});

describe("fetchRecentContents format completion (06 §4, invariant 6)", () => {
  it("completes the format of each video as api_native from creatorContentType", async () => {
    const seeded = seedPerformanceChannel("UC_an_formats");
    const result = await metrics.contentMetrics.fetchRecentContents({
      accessToken: seeded.accessToken,
      externalAccountId: seeded.channelId,
      grantedScopes: seeded.grantedScopes,
      publishedSinceUtc: SINCE,
      maxItems: 150,
    });
    const batch = expectValue(result);
    // 1 playlistItems page + 1 videos batch; the 3 Analytics format queries add no unit.
    expect(result.quotaUnitsSpent).toBe(2);
    expect(double.state().quotaUnitsUsed).toBe(2);
    expect(reportRequests()).toHaveLength(3);
    const byId = new Map(
      batch.items.map((item) => [item.externalContentId, item]),
    );
    expect(byId.get("vod_a")).toMatchObject({
      contentFormat: "long_video",
      formatDetectionMethod: "api_native",
    });
    expect(byId.get("short_a")).toMatchObject({
      contentFormat: "short_video",
      formatDetectionMethod: "api_native",
    });
    expect(byId.get("live_a")).toMatchObject({
      contentFormat: "live",
      formatDetectionMethod: "api_native",
    });
  });

  it("lets Google override the duration heuristic (a 4-minute Short is not long_video)", async () => {
    const seeded = double.seedChannel({
      channelId: "UC_an_override",
      videos: [
        video("odd_short", 2, {
          duration: "PT4M00S",
          creatorContentType: "SHORTS",
          viewCount: 10,
        }),
      ],
    });
    const batch = expectValue(
      await metrics.contentMetrics.fetchRecentContents({
        accessToken: seeded.accessToken,
        externalAccountId: seeded.channelId,
        grantedScopes: seeded.grantedScopes,
        publishedSinceUtc: SINCE,
        maxItems: 150,
      }),
    );
    expect(batch.items[0]).toMatchObject({
      contentFormat: "short_video",
      formatDetectionMethod: "api_native",
    });
  });

  it("keeps the duration heuristic without the Analytics scope and when Google refuses the report", async () => {
    const noScope = double.seedChannel({
      channelId: "UC_an_fmt_noscope",
      grantedScopes: [YOUTUBE_SCOPE_READONLY],
      videos: [video("v1", 2, { duration: "PT30S" })],
    });
    const heuristic = expectValue(
      await metrics.contentMetrics.fetchRecentContents({
        accessToken: noScope.accessToken,
        externalAccountId: noScope.channelId,
        grantedScopes: noScope.grantedScopes,
        publishedSinceUtc: SINCE,
        maxItems: 150,
      }),
    );
    expect(heuristic.items[0]).toMatchObject({
      contentFormat: "short_video",
      formatDetectionMethod: "duration_heuristic",
    });
    expect(reportRequests()).toHaveLength(0);

    const refused = double.seedChannel({
      channelId: "UC_an_fmt_refused",
      grantedScopes: [YOUTUBE_SCOPE_READONLY],
      videos: [video("v2", 2, { duration: "PT30S" })],
    });
    const stale = expectValue(
      await metrics.contentMetrics.fetchRecentContents({
        accessToken: refused.accessToken,
        externalAccountId: refused.channelId,
        grantedScopes: [
          YOUTUBE_SCOPE_READONLY,
          "https://www.googleapis.com/auth/yt-analytics.readonly",
        ],
        publishedSinceUtc: SINCE,
        maxItems: 150,
      }),
    );
    expect(stale.items[0]?.formatDetectionMethod).toBe("duration_heuristic");
  });

  it("returns the Data batch untouched and calls no report for an empty channel", async () => {
    const seeded = double.seedChannel({ channelId: "UC_an_fmt_empty" });
    const result = await metrics.contentMetrics.fetchRecentContents({
      accessToken: seeded.accessToken,
      externalAccountId: seeded.channelId,
      grantedScopes: seeded.grantedScopes,
      publishedSinceUtc: SINCE,
      maxItems: 150,
    });
    expect(expectValue(result).items).toEqual([]);
    expect(reportRequests()).toHaveLength(0);
  });
});

describe("closed endpoint map (invariant 1)", () => {
  it("only reaches the single override origin of the double", () => {
    const standalone = createYouTubeAnalyticsClient({
      config: { apiBaseUrl: double.baseUrl },
    });
    expect(standalone.endpoints.allowedOrigins).toEqual([
      new URL(double.baseUrl).origin,
    ]);
    expect(standalone.endpoints.analyticsReportsUrl).toBe(
      `${new URL(double.baseUrl).origin}/youtube/v2/reports`,
    );
  });
});
