// SAC-T2 (docs/mvp/jalons/sac, invariants 1, 3, 4, 6, 7, 8; 06 §2–4, 03 RG-SA30/RG-SA35, D124):
// YouTube Data API v3 channel and recent uploads fetcher against the loopback social API double.
// Zero external network call (16 RG148).
import {
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
  startSocialApiDouble,
  type SeedSocialVideoInput,
  type SocialApiDouble,
} from "@influx/test-kit/social-api-double";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type {
  NormalizedContentItem,
  ProviderResult,
} from "../src/domains/social/contracts.ts";
import { ProviderError } from "../src/domains/social/errors.ts";
import {
  classifyContentFormatByHeuristic,
  computeAvgCommentsLast12,
  computePostsLast30Days,
  createYouTubeDataClient,
  parseIso8601DurationSeconds,
  type YouTubeDataClient,
} from "../src/domains/social/providers/youtube/data-client.ts";
import { YOUTUBE_SCOPE_READONLY } from "../src/domains/social/providers/youtube/endpoints.ts";

const FIXED_NOW_MS = Date.UTC(2026, 11, 22, 9, 0, 0);
const WINDOW = {
  windowStartUtc: "2026-09-23",
  windowEndUtc: "2026-12-22",
};
const SINCE = "2026-09-23T00:00:00.000Z";

let double: SocialApiDouble;
let client: YouTubeDataClient;

function clientFor(
  overrides: { fetch?: typeof fetch } = {},
): YouTubeDataClient {
  return createYouTubeDataClient({
    config: { apiBaseUrl: double.baseUrl },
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

async function fetchContents(
  seeded: { accessToken: string; grantedScopes: readonly string[] },
  channelId: string,
  maxItems = 150,
) {
  return client.contentMetrics.fetchRecentContents({
    accessToken: seeded.accessToken,
    externalAccountId: channelId,
    grantedScopes: seeded.grantedScopes,
    publishedSinceUtc: SINCE,
    maxItems,
  });
}

function item(extra: Partial<NormalizedContentItem> = {}) {
  return {
    externalContentId: "v",
    contentFormat: "long_video",
    formatDetectionMethod: "duration_heuristic",
    publishedAt: daysAgo(1),
    durationSeconds: 600,
    isLiveOrigin: false,
    isPublic: true,
    isExcludedFromScoring: false,
    metrics: null,
    ...extra,
  } satisfies NormalizedContentItem;
}

function itemWithComments(
  comments: number | null,
  days: number,
): NormalizedContentItem {
  return item({
    publishedAt: daysAgo(days),
    metrics: {
      provenance: "official_api_data",
      collectedAt: daysAgo(0),
      views: 10,
      reach: null,
      impressions: null,
      likes: 1,
      comments,
      shares: null,
      saves: null,
      avgViewDurationSec: null,
      avgViewPercentageBp: null,
      metricAvailability: {},
      platformExtras: {},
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
  client = clientFor();
});

describe("fetchAccountMetrics, Data part (06 §4, invariant 4)", () => {
  it("returns the official counters, rounded flag and extras for a visible channel", async () => {
    const seeded = double.seedChannel({
      channelId: "UC_data_visible",
      subscriberCount: 123_000,
      viewCount: 4_500_000,
      videoCount: 87,
    });
    const result = await client.accountMetrics.fetchAccountMetrics({
      accessToken: seeded.accessToken,
      externalAccountId: seeded.channelId,
      grantedScopes: seeded.grantedScopes,
      ...WINDOW,
    });
    const snapshot = expectValue(result);
    expect(result.quotaUnitsSpent).toBe(1);
    expect(double.state().quotaUnitsUsed).toBe(1);
    expect(snapshot).toMatchObject({
      provenance: "official_api_data",
      isInstantaneous: true,
      followersCount: 123_000,
      followersAvailability: "available",
      followersIsRounded: true,
      totalViews: 4_500_000,
      totalContentCount: 87,
      platformExtras: {
        hiddenSubscriberCount: false,
        subscriberCountIsRounded: true,
      },
    });
    expect(snapshot.metricAvailability).toMatchObject({
      reach: "unavailable_by_api",
      impressions: "unavailable_by_api",
      saves: "unavailable_by_api",
    });
    expect(snapshot.periodReach).toBeNull();
    expect(snapshot.periodImpressions).toBeNull();
    expect(snapshot.periodSaves).toBeNull();
  });

  it("keeps followersIsRounded false below 1 000 and true from 1 000", async () => {
    const small = double.seedChannel({
      channelId: "UC_data_small",
      subscriberCount: 999,
    });
    const smallSnapshot = expectValue(
      await client.accountMetrics.fetchAccountMetrics({
        accessToken: small.accessToken,
        externalAccountId: small.channelId,
        grantedScopes: small.grantedScopes,
        ...WINDOW,
      }),
    );
    expect(smallSnapshot.followersCount).toBe(999);
    expect(smallSnapshot.followersIsRounded).toBe(false);
    expect(smallSnapshot.platformExtras).toMatchObject({
      subscriberCountIsRounded: false,
    });

    const threshold = double.seedChannel({
      channelId: "UC_data_threshold",
      subscriberCount: 1000,
    });
    const thresholdSnapshot = expectValue(
      await client.accountMetrics.fetchAccountMetrics({
        accessToken: threshold.accessToken,
        externalAccountId: threshold.channelId,
        grantedScopes: threshold.grantedScopes,
        ...WINDOW,
      }),
    );
    expect(thresholdSnapshot.followersIsRounded).toBe(true);
  });

  it("returns NULL and hidden_by_owner for hidden subscribers, never a zero", async () => {
    const seeded = double.seedChannel({
      channelId: "UC_data_hidden",
      subscriberCount: 50_000,
      hiddenSubscriberCount: true,
    });
    const snapshot = expectValue(
      await client.accountMetrics.fetchAccountMetrics({
        accessToken: seeded.accessToken,
        externalAccountId: seeded.channelId,
        grantedScopes: seeded.grantedScopes,
        ...WINDOW,
      }),
    );
    expect(snapshot.followersCount).toBeNull();
    expect(snapshot.followersAvailability).toBe("hidden_by_owner");
    expect(snapshot.followersIsRounded).toBe(false);
    expect(snapshot.metricAvailability.followers_count).toBe("hidden_by_owner");
    expect(snapshot.platformExtras).toMatchObject({
      hiddenSubscriberCount: true,
      subscriberCountIsRounded: false,
    });
  });

  it("refuses without the readonly scope and when the token owns another channel", async () => {
    const seeded = double.seedChannel({ channelId: "UC_data_scope" });
    const noScope = await client.accountMetrics.fetchAccountMetrics({
      accessToken: seeded.accessToken,
      externalAccountId: seeded.channelId,
      grantedScopes: [],
      ...WINDOW,
    });
    expect(expectError(noScope).code).toBe("insufficient_scope");
    expect(noScope.quotaUnitsSpent).toBe(0);
    expect(double.requests()).toHaveLength(0);

    const mismatch = await client.accountMetrics.fetchAccountMetrics({
      accessToken: seeded.accessToken,
      externalAccountId: "UC_someone_else",
      grantedScopes: seeded.grantedScopes,
      ...WINDOW,
    });
    expect(expectError(mismatch).code).toBe("account_not_found");
    expect(mismatch.quotaUnitsSpent).toBe(1);
  });
});

describe("fetchRecentContents (06 §3, invariants 3, 6)", () => {
  it("walks channels-free uploads then videos in batches, 1 unit per call, never search.list", async () => {
    const videos = Array.from({ length: 60 }, (_, index) =>
      video(`vid_${String(index).padStart(3, "0")}`, index * 0.5 + 1),
    );
    const seeded = double.seedChannel({
      channelId: "UC_data_walk",
      videos,
    });
    const result = await fetchContents(seeded, seeded.channelId);
    const batch = expectValue(result);
    // 2 playlistItems pages (50 + 10) and 2 videos batches (50 + 10).
    expect(result.quotaUnitsSpent).toBe(4);
    expect(double.state().quotaUnitsUsed).toBe(4);
    expect(batch.items).toHaveLength(60);
    expect(batch.truncated).toBe(false);
    expect(batch.nextPageToken).toBeNull();
    const pathnames = double.requests().map((request) => request.pathname);
    expect(
      pathnames.filter((path) => path.endsWith("/playlistItems")),
    ).toHaveLength(2);
    expect(pathnames.filter((path) => path.endsWith("/videos"))).toHaveLength(
      2,
    );
    expect(pathnames.some((path) => path.includes("search"))).toBe(false);
    expect(pathnames.some((path) => path.endsWith("/channels"))).toBe(false);
    const playlistRequest = double
      .requests()
      .find((request) => request.pathname.endsWith("/playlistItems"));
    expect(playlistRequest?.query.playlistId).toBe("UU_data_walk");
    expect(playlistRequest?.query.maxResults).toBe("50");
  });

  it("caps the uploads walk at 3 pages and reports truncation with the next token", async () => {
    const videos = Array.from({ length: 170 }, (_, index) =>
      video(`cap_${String(index).padStart(3, "0")}`, 1 + index * 0.01),
    );
    const seeded = double.seedChannel({ channelId: "UC_data_cap", videos });
    const result = await fetchContents(seeded, seeded.channelId);
    const batch = expectValue(result);
    expect(batch.items).toHaveLength(150);
    expect(batch.truncated).toBe(true);
    expect(batch.nextPageToken).toBe("page_150");
    // 3 playlist pages + 3 videos batches.
    expect(result.quotaUnitsSpent).toBe(6);
    const playlistCalls = double
      .requests()
      .filter((request) => request.pathname.endsWith("/playlistItems"));
    expect(playlistCalls).toHaveLength(3);
  });

  it("stops at the page holding the first upload older than publishedSinceUtc", async () => {
    const seeded = double.seedChannel({
      channelId: "UC_data_since",
      videos: [
        video("recent_a", 2),
        video("recent_b", 10),
        video("old_c", 200),
      ],
    });
    const batch = expectValue(await fetchContents(seeded, seeded.channelId));
    expect(batch.items.map((entry) => entry.externalContentId)).toEqual([
      "recent_a",
      "recent_b",
    ]);
    expect(batch.truncated).toBe(false);
  });

  it("honours maxItems and flags the truncation", async () => {
    const seeded = double.seedChannel({
      channelId: "UC_data_max",
      videos: [video("m1", 1), video("m2", 2), video("m3", 3)],
    });
    const batch = expectValue(await fetchContents(seeded, seeded.channelId, 2));
    expect(batch.items.map((entry) => entry.externalContentId)).toEqual([
      "m1",
      "m2",
    ]);
    expect(batch.truncated).toBe(true);
  });

  it("excludes private and unlisted videos from scoring and keeps no title or description", async () => {
    const seeded = double.seedChannel({
      channelId: "UC_data_privacy",
      videos: [
        video("pub", 1, { title: "SECRET TITLE", description: "SECRET DESC" }),
        video("unl", 2, { privacyStatus: "unlisted" }),
        video("prv", 3, { privacyStatus: "private" }),
      ],
    });
    const batch = expectValue(await fetchContents(seeded, seeded.channelId));
    const byId = new Map(
      batch.items.map((entry) => [entry.externalContentId, entry]),
    );
    expect(byId.get("pub")).toMatchObject({
      isPublic: true,
      isExcludedFromScoring: false,
    });
    expect(byId.get("unl")).toMatchObject({
      isPublic: false,
      isExcludedFromScoring: true,
    });
    expect(byId.get("prv")).toMatchObject({
      isPublic: false,
      isExcludedFromScoring: true,
    });
    const serialized = JSON.stringify(batch);
    expect(serialized).not.toContain("SECRET");
    expect(serialized).not.toContain("title");
    expect(serialized).not.toContain("description");
  });

  it("classifies formats by duration heuristic and parses ISO 8601 durations to seconds", async () => {
    const seeded = double.seedChannel({
      channelId: "UC_data_format",
      videos: [
        video("short", 1, { duration: "PT59S" }),
        video("edge", 2, { duration: "PT3M" }),
        video("long", 3, { duration: "PT1H2M3S" }),
        video("live", 4, {
          duration: "P0D",
          liveStreamingDetails: {
            actualStartTime: daysAgo(4),
            actualEndTime: daysAgo(4),
          },
        }),
      ],
    });
    const batch = expectValue(await fetchContents(seeded, seeded.channelId));
    const byId = new Map(
      batch.items.map((entry) => [entry.externalContentId, entry]),
    );
    expect(byId.get("short")).toMatchObject({
      contentFormat: "short_video",
      formatDetectionMethod: "duration_heuristic",
      durationSeconds: 59,
      isLiveOrigin: false,
    });
    expect(byId.get("edge")).toMatchObject({
      contentFormat: "short_video",
      durationSeconds: 180,
    });
    expect(byId.get("long")).toMatchObject({
      contentFormat: "long_video",
      durationSeconds: 3723,
    });
    expect(byId.get("live")).toMatchObject({
      contentFormat: "live",
      formatDetectionMethod: "duration_heuristic",
      isLiveOrigin: true,
    });
  });

  it("maps absent comment and like counters to NULL + hidden_by_owner, never zero", async () => {
    const seeded = double.seedChannel({
      channelId: "UC_data_hidden_counters",
      videos: [
        video("off", 1, {
          commentsDisabled: true,
          likesHidden: true,
          viewCount: 321,
        }),
        video("zero", 2, { commentCount: 0, likeCount: 0, viewCount: 5 }),
      ],
    });
    const batch = expectValue(await fetchContents(seeded, seeded.channelId));
    const byId = new Map(
      batch.items.map((entry) => [entry.externalContentId, entry.metrics]),
    );
    const disabled = byId.get("off");
    expect(disabled).toMatchObject({
      views: 321,
      comments: null,
      likes: null,
      reach: null,
      impressions: null,
      saves: null,
    });
    expect(disabled?.metricAvailability).toMatchObject({
      comments: "hidden_by_owner",
      likes: "hidden_by_owner",
      reach: "unavailable_by_api",
      impressions: "unavailable_by_api",
      saves: "unavailable_by_api",
    });
    const real = byId.get("zero");
    expect(real).toMatchObject({ comments: 0, likes: 0, views: 5 });
    expect(real?.metricAvailability).toMatchObject({
      comments: "available",
      likes: "available",
    });
  });

  it("returns an empty batch for a channel without uploads", async () => {
    const seeded = double.seedChannel({ channelId: "UC_data_empty" });
    const result = await fetchContents(seeded, seeded.channelId);
    const batch = expectValue(result);
    expect(batch.items).toEqual([]);
    expect(batch.truncated).toBe(false);
    expect(result.quotaUnitsSpent).toBe(1);
  });
});

describe("closed errors and quota accounting (invariants 7, 8)", () => {
  it("maps quotaExceeded, 429 and 5xx on playlistItems without counting quota", async () => {
    const seeded = double.seedChannel({ channelId: "UC_data_faults" });
    double.queueFault(
      "quotaExceeded",
      { kind: "429", retryAfterSeconds: 90 },
      "500",
    );
    const quota = await fetchContents(seeded, seeded.channelId);
    expect(expectError(quota).code).toBe("quota_exceeded");
    expect(expectError(quota).errorClass).toBe("quota");
    expect(quota.quotaUnitsSpent).toBe(0);
    const limited = await fetchContents(seeded, seeded.channelId);
    expect(expectError(limited).code).toBe("rate_limited");
    expect(expectError(limited).retryAfterSeconds).toBe(90);
    const down = await fetchContents(seeded, seeded.channelId);
    expect(expectError(down).code).toBe("provider_unavailable");
    expect(down.quotaUnitsSpent).toBe(0);
    expect(double.state().quotaUnitsUsed).toBe(0);
  });

  it("maps a studio delegated 403 to account_type_ineligible and counts the billed unit", async () => {
    const seeded = double.seedChannel({
      channelId: "UC_data_delegated",
      accountType: "studio_delegated",
    });
    const channels = await client.accountMetrics.fetchAccountMetrics({
      accessToken: seeded.accessToken,
      externalAccountId: seeded.channelId,
      grantedScopes: seeded.grantedScopes,
      ...WINDOW,
    });
    expect(expectError(channels).code).toBe("account_type_ineligible");
    expect(channels.quotaUnitsSpent).toBe(1);
    expect(double.state().quotaUnitsUsed).toBe(1);
  });

  it("keeps the units already spent when videos.list fails mid-walk", async () => {
    const seeded = double.seedChannel({
      channelId: "UC_data_midwalk",
      videos: [video("mid_a", 1)],
    });
    double.queueFault({
      kind: "500",
      match: { pathPrefix: "/youtube/v3/videos" },
    });
    const result = await fetchContents(seeded, seeded.channelId);
    expect(expectError(result).code).toBe("provider_unavailable");
    expect(result.quotaUnitsSpent).toBe(1);
    expect(double.state().quotaUnitsUsed).toBe(1);
  });

  it("reaches Google only through the allow-listed origin and leaks no token in errors", async () => {
    const calls: string[] = [];
    const stub: typeof fetch = (input) => {
      calls.push(String(input instanceof Request ? input.url : input));
      return Promise.resolve(
        new Response(
          JSON.stringify({
            error: { errors: [{ reason: "leak SECRET_TOKEN_VALUE" }] },
          }),
          { status: 403, headers: { "content-type": "application/json" } },
        ),
      );
    };
    const official = createYouTubeDataClient({
      config: { apiBaseUrl: null },
      now: () => FIXED_NOW_MS,
      fetch: stub,
    });
    const result = await official.contentMetrics.fetchRecentContents({
      accessToken: "SECRET_TOKEN_VALUE",
      externalAccountId: "UC_official_origin",
      grantedScopes: [YOUTUBE_SCOPE_READONLY],
      publishedSinceUtc: SINCE,
      maxItems: 10,
    });
    expect(calls).toHaveLength(1);
    expect(
      calls[0]?.startsWith(
        "https://www.googleapis.com/youtube/v3/playlistItems?",
      ),
    ).toBe(true);
    const error = expectError(result);
    expect(error.code).toBe("account_type_ineligible");
    expect(
      JSON.stringify({ message: error.message, code: error.code }),
    ).not.toContain("SECRET_TOKEN_VALUE");
    expect(error.message).not.toContain("SECRET_TOKEN_VALUE");
  });

  it("rejects malformed inputs before any call", async () => {
    const seeded = double.seedChannel({ channelId: "UC_data_inputs" });
    const base = {
      accessToken: seeded.accessToken,
      externalAccountId: seeded.channelId,
      grantedScopes: seeded.grantedScopes,
      publishedSinceUtc: SINCE,
      maxItems: 10,
    };
    const results = await Promise.all([
      client.contentMetrics.fetchRecentContents({ ...base, maxItems: 0 }),
      client.contentMetrics.fetchRecentContents({
        ...base,
        publishedSinceUtc: "not-a-date",
      }),
      client.contentMetrics.fetchRecentContents({
        ...base,
        externalAccountId: "not-a-channel",
      }),
      client.contentMetrics.fetchRecentContents({
        ...base,
        accessToken: "bad token\r\n",
      }),
    ]);
    for (const result of results) {
      expect(expectError(result).code).toBe("invalid_payload");
      expect(result.quotaUnitsSpent).toBe(0);
    }
    expect(double.requests()).toHaveLength(0);
  });
});

describe("pure functions (RG-SA35, 06 §4)", () => {
  it("parses ISO 8601 durations and rejects malformed values", () => {
    expect(parseIso8601DurationSeconds("PT45S")).toBe(45);
    expect(parseIso8601DurationSeconds("PT1H")).toBe(3600);
    expect(parseIso8601DurationSeconds("PT10M5S")).toBe(605);
    expect(parseIso8601DurationSeconds("P1DT1H")).toBe(90_000);
    expect(parseIso8601DurationSeconds("P0D")).toBe(0);
    expect(parseIso8601DurationSeconds("PT1.5S")).toBe(1);
    for (const bad of ["", "P", "PT", "10:00", "PT-5S", null, 42, undefined]) {
      expect(parseIso8601DurationSeconds(bad)).toBeNull();
    }
  });

  it("falls back to unknown when neither a duration nor live details exist", () => {
    expect(
      classifyContentFormatByHeuristic({
        hasLiveStreamingDetails: false,
        durationSeconds: null,
      }),
    ).toEqual({ contentFormat: "unknown", formatDetectionMethod: "unknown" });
    expect(
      classifyContentFormatByHeuristic({
        hasLiveStreamingDetails: false,
        durationSeconds: 181,
      }).contentFormat,
    ).toBe("long_video");
  });

  it("counts only public scored items inside [now - 30 d, now] for postsLast30Days", () => {
    const items = [
      item({ publishedAt: daysAgo(0.5) }),
      item({ publishedAt: daysAgo(29) }),
      item({ publishedAt: daysAgo(31) }),
      item({
        publishedAt: daysAgo(2),
        isPublic: false,
        isExcludedFromScoring: true,
      }),
      item({ publishedAt: new Date(FIXED_NOW_MS + 86_400_000).toISOString() }),
    ];
    expect(computePostsLast30Days(items, FIXED_NOW_MS)).toBe(2);
    expect(computePostsLast30Days([], FIXED_NOW_MS)).toBe(0);
  });

  it("averages comments over the 12 most recent public items, skipping disabled counters", () => {
    const recent = Array.from({ length: 12 }, (_, index) =>
      itemWithComments(10, index + 1),
    );
    // Older than the 12 most recent: must be ignored entirely.
    const older = itemWithComments(1000, 90);
    expect(computeAvgCommentsLast12([...recent, older])).toBe(10);

    // Disabled comments are left out of the mean rather than counted as zero.
    expect(
      computeAvgCommentsLast12([
        itemWithComments(5, 1),
        itemWithComments(null, 2),
        itemWithComments(10, 3),
      ]),
    ).toBe(8);
    // Rounded to an integer.
    expect(
      computeAvgCommentsLast12([
        itemWithComments(1, 1),
        itemWithComments(2, 2),
      ]),
    ).toBe(2);
    // No counter at all, no item, or only private items: null, never zero.
    expect(computeAvgCommentsLast12([itemWithComments(null, 1)])).toBeNull();
    expect(computeAvgCommentsLast12([])).toBeNull();
    expect(
      computeAvgCommentsLast12([
        item({ isPublic: false, isExcludedFromScoring: true }),
      ]),
    ).toBeNull();
  });
});
