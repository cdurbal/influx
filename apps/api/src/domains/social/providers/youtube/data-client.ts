// Native YouTube Data API v3 client: channel counters and recent uploads for the YouTube connector
// (docs/social-apis/06-etude-technique-youtube.md §2–4, 03 RG-SA30..35, 02 §2.2–2.3, D124).
// - Quota path (06 §3): `channels.list` -> `playlistItems.list` on `UU…` (<= 3 pages of 50) ->
//   `videos.list` by batches of 50. `search.list` is never called.
// - Every call goes through boundedFetch on the closed endpoint map (10 s, 1 MiB, no redirect) and
//   returns a ProviderResult whose `quotaUnitsSpent` counts one unit per call Google evaluated.
// - Never an invented zero (RG-SA30): hidden subscribers and disabled comments are `NULL` +
//   `hidden_by_owner`; reach, impressions and saves are `NULL` + `unavailable_by_api`.
// - Data minimization: titles and descriptions are never read, copied or returned.
// - Analytics (shares, retention, creatorContentType) belongs to line 03 and is not called here.
import type { SocialYoutubeConfig } from "../../../../config/schema.ts";
import type {
  ContentFormatDetectionMethod,
  MetricAvailability,
  NormalizedAccountMetricsSnapshot,
  NormalizedContentBatch,
  NormalizedContentFormat,
  NormalizedContentItem,
  NormalizedContentItemMetrics,
  ProviderResult,
  SocialAccountMetricsProvider,
  SocialContentMetricsProvider,
} from "../../contracts.ts";
import { ProviderError, type ProviderErrorCode } from "../../errors.ts";
import { boundedFetch, type BoundedHttpResponse } from "../../http.ts";
import {
  BILLED_CHANNEL_ERROR_CODES,
  mapGoogleApiErrorResponse,
  YOUTUBE_CHANNELS_LIST_QUOTA_UNITS,
} from "./auth.ts";
import {
  resolveYouTubeEndpoints,
  YOUTUBE_SCOPE_READONLY,
  type YouTubeEndpoints,
} from "./endpoints.ts";

const NETWORK_CODE = "youtube";

/** Data API v3 quota cost of one `playlistItems.list` call (06 §3). */
export const YOUTUBE_PLAYLIST_ITEMS_QUOTA_UNITS = 1;
/** Data API v3 quota cost of one `videos.list` call (06 §3). */
export const YOUTUBE_VIDEOS_LIST_QUOTA_UNITS = 1;
/** Page size of `playlistItems.list` and batch size of `videos.list` (06 §3.1). */
export const YOUTUBE_PAGE_SIZE = 50;
/** Hard cap of uploads pages read per sync: 150 videos at most (06 §3.1). */
export const YOUTUBE_MAX_PLAYLIST_PAGES = 3;
/** A video this short or shorter is classified `short_video` when the API gives no format (06 §2). */
export const YOUTUBE_SHORT_MAX_DURATION_SECONDS = 180;
/** Rounding threshold: the Data API rounds subscriber counts from this value (06 §2). */
export const YOUTUBE_SUBSCRIBER_ROUNDING_THRESHOLD = 1000;

const DAY_MS = 86_400_000;
const POSTS_WINDOW_DAYS = 30;
const AVG_COMMENTS_SAMPLE_SIZE = 12;
const CHANNEL_ID_PATTERN = /^UC[A-Za-z0-9_-]{1,62}$/;
const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const COUNTER_PATTERN = /^\d{1,15}$/;
const MAX_ACCESS_TOKEN_LENGTH = 4096;
const MAX_PAGE_TOKEN_LENGTH = 512;
const DURATION_PATTERN =
  /^P(?:(\d{1,4})D)?(?:T(?:(\d{1,4})H)?(?:(\d{1,6})M)?(?:(\d{1,8})(?:\.\d+)?S)?)?$/;

export type YouTubeDataClientOptions = {
  readonly config: Pick<SocialYoutubeConfig, "apiBaseUrl">;
  readonly fetch?: typeof fetch;
  readonly now?: () => number;
};

/** Data API half of the YouTube provider, assembled with the other clients at line 07. */
export type YouTubeDataClient = {
  readonly endpoints: YouTubeEndpoints;
  readonly accountMetrics: SocialAccountMetricsProvider;
  readonly contentMetrics: SocialContentMetricsProvider;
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

function providerError(
  code: ProviderErrorCode,
  reasonCode: string,
  httpStatus: number | null = null,
): ProviderError {
  return new ProviderError(code, {
    networkCode: NETWORK_CODE,
    reasonCode,
    httpStatus,
    retryAfterSeconds: null,
  });
}

function parseCounter(value: unknown): number | null {
  if (typeof value !== "string" || !COUNTER_PATTERN.test(value)) {
    return null;
  }
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

/**
 * Parses an ISO 8601 duration (`PT1H2M3S`, `P0D`, `PT45S`) into whole seconds, or `null` when the
 * value is absent or malformed. Fractional seconds are truncated.
 */
export function parseIso8601DurationSeconds(value: unknown): number | null {
  if (typeof value !== "string" || value === "P" || value === "PT") {
    return null;
  }
  const match = DURATION_PATTERN.exec(value);
  if (match === null) {
    return null;
  }
  const [, days, hours, minutes, seconds] = match;
  return (
    Number(days ?? "0") * 86_400 +
    Number(hours ?? "0") * 3600 +
    Number(minutes ?? "0") * 60 +
    Number(seconds ?? "0")
  );
}

/**
 * Fallback format classification when `creatorContentType` is not available (06 §4):
 * `liveStreamingDetails` means live, a duration of 180 s or less means short, otherwise long.
 */
export function classifyContentFormatByHeuristic(input: {
  readonly hasLiveStreamingDetails: boolean;
  readonly durationSeconds: number | null;
}): {
  readonly contentFormat: NormalizedContentFormat;
  readonly formatDetectionMethod: ContentFormatDetectionMethod;
} {
  if (input.hasLiveStreamingDetails) {
    return {
      contentFormat: "live",
      formatDetectionMethod: "duration_heuristic",
    };
  }
  if (input.durationSeconds === null) {
    return { contentFormat: "unknown", formatDetectionMethod: "unknown" };
  }
  return {
    contentFormat:
      input.durationSeconds <= YOUTUBE_SHORT_MAX_DURATION_SECONDS
        ? "short_video"
        : "long_video",
    formatDetectionMethod: "duration_heuristic",
  };
}

function isScoredPermanentItem(item: NormalizedContentItem): boolean {
  return item.isPublic && !item.isExcludedFromScoring;
}

/**
 * `posts_last_30_days` (RG-SA35, 07 RG114): public permanent items published in `[now - 30 d, now]`.
 * Private and unlisted videos never count.
 */
export function computePostsLast30Days(
  items: readonly NormalizedContentItem[],
  nowMs: number,
): number {
  const windowStartMs = nowMs - POSTS_WINDOW_DAYS * DAY_MS;
  let count = 0;
  for (const item of items) {
    const publishedMs = Date.parse(item.publishedAt);
    if (
      isScoredPermanentItem(item) &&
      Number.isFinite(publishedMs) &&
      publishedMs >= windowStartMs &&
      publishedMs <= nowMs
    ) {
      count += 1;
    }
  }
  return count;
}

/**
 * `avg_comments_last_12` (RG-SA35, 07 RG115): mean of the comment counters over the 12 most recent
 * public items, rounded to an integer. Items whose comments are disabled (counter `NULL`) are left out
 * of the mean, never counted as zero; `null` when no item exposes a counter.
 */
export function computeAvgCommentsLast12(
  items: readonly NormalizedContentItem[],
): number | null {
  const lastTwelve = items
    .filter(isScoredPermanentItem)
    .map((item) => ({ item, publishedMs: Date.parse(item.publishedAt) }))
    .filter((entry) => Number.isFinite(entry.publishedMs))
    .sort((a, b) => b.publishedMs - a.publishedMs)
    .slice(0, AVG_COMMENTS_SAMPLE_SIZE);
  let total = 0;
  let counted = 0;
  for (const { item } of lastTwelve) {
    const comments = item.metrics?.comments ?? null;
    if (comments !== null) {
      total += comments;
      counted += 1;
    }
  }
  return counted === 0 ? null : Math.round(total / counted);
}

/** The uploads playlist of a channel is its id with the `UC` prefix replaced by `UU` (06 §3.1). */
function uploadsPlaylistIdOf(channelId: string): string | null {
  return CHANNEL_ID_PATTERN.test(channelId) ? `UU${channelId.slice(2)}` : null;
}

function unavailableMetric(
  value: number | null,
): "available" | "hidden_by_owner" {
  return value === null ? "hidden_by_owner" : "available";
}

function normalizeVideo(
  video: Record<string, unknown>,
  fallbackPublishedAt: string | null,
  collectedAt: string,
): NormalizedContentItem | null {
  if (typeof video.id !== "string" || !VIDEO_ID_PATTERN.test(video.id)) {
    return null;
  }
  const snippet = isRecord(video.snippet) ? video.snippet : {};
  const publishedRaw =
    typeof snippet.publishedAt === "string"
      ? snippet.publishedAt
      : fallbackPublishedAt;
  if (publishedRaw === null || !Number.isFinite(Date.parse(publishedRaw))) {
    return null;
  }
  const publishedAt = new Date(publishedRaw).toISOString();
  const contentDetails = isRecord(video.contentDetails)
    ? video.contentDetails
    : {};
  const status = isRecord(video.status) ? video.status : {};
  const statistics = isRecord(video.statistics) ? video.statistics : {};
  const isLiveOrigin = isRecord(video.liveStreamingDetails);
  const durationSeconds = parseIso8601DurationSeconds(contentDetails.duration);
  const format = classifyContentFormatByHeuristic({
    hasLiveStreamingDetails: isLiveOrigin,
    durationSeconds,
  });
  // Anything that is not explicitly public (private, unlisted, missing status) is kept out of scoring.
  const isPublic = status.privacyStatus === "public";

  const views = parseCounter(statistics.viewCount);
  const likes = parseCounter(statistics.likeCount);
  const comments = parseCounter(statistics.commentCount);
  const metricAvailability: Record<string, MetricAvailability> = {
    views: views === null ? "unavailable_by_api" : "available",
    likes: unavailableMetric(likes),
    comments: unavailableMetric(comments),
    reach: "unavailable_by_api",
    impressions: "unavailable_by_api",
    saves: "unavailable_by_api",
  };
  const metrics: NormalizedContentItemMetrics = {
    provenance: "official_api_data",
    collectedAt,
    views,
    reach: null,
    impressions: null,
    likes,
    comments,
    shares: null,
    saves: null,
    avgViewDurationSec: null,
    avgViewPercentageBp: null,
    metricAvailability,
    platformExtras: {},
  };
  return {
    externalContentId: video.id,
    contentFormat: format.contentFormat,
    formatDetectionMethod: format.formatDetectionMethod,
    publishedAt,
    durationSeconds,
    isLiveOrigin,
    isPublic,
    isExcludedFromScoring: !isPublic,
    metrics,
  };
}

type UploadCandidate = {
  readonly videoId: string;
  readonly publishedAt: string | null;
};

/** Builds the YouTube Data API v3 client on the closed Google endpoint map (D124). */
export function createYouTubeDataClient(
  options: YouTubeDataClientOptions,
): YouTubeDataClient {
  const endpoints = resolveYouTubeEndpoints(options.config.apiBaseUrl);
  const doFetch = options.fetch;
  const now = options.now ?? (() => Date.now());

  function failure<T>(
    error: ProviderError,
    quotaUnitsSpent: number,
  ): ProviderResult<T> {
    return { ok: false, error, quotaUnitsSpent };
  }

  function validateCall(
    accessToken: string,
    grantedScopes: readonly string[],
  ): ProviderError | null {
    if (!grantedScopes.includes(YOUTUBE_SCOPE_READONLY)) {
      return providerError("insufficient_scope", "missing_readonly_scope");
    }
    if (
      accessToken.length === 0 ||
      accessToken.length > MAX_ACCESS_TOKEN_LENGTH ||
      hasControlOrSpace(accessToken)
    ) {
      return providerError("invalid_payload", "invalid_access_token");
    }
    return null;
  }

  /**
   * One GET on a Data API v3 resource. On success returns the parsed JSON object and the units billed;
   * on failure returns the closed error and the units Google billed for the evaluated request.
   */
  async function getResource(
    resource: "channels" | "playlistItems" | "videos",
    params: Readonly<Record<string, string>>,
    accessToken: string,
    unitCost: number,
  ): Promise<
    | { readonly ok: true; readonly body: Record<string, unknown> }
    | {
        readonly ok: false;
        readonly error: ProviderError;
        readonly units: number;
      }
  > {
    const url = new URL(`${endpoints.dataApiBaseUrl}/${resource}`);
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
    const sent = await boundedFetch(url, {
      method: "GET",
      headers: {
        authorization: `Bearer ${accessToken}`,
        accept: "application/json",
      },
      allowedOrigins: endpoints.allowedOrigins,
      networkCode: NETWORK_CODE,
      ...(doFetch === undefined ? {} : { fetch: doFetch }),
    });
    if (!sent.ok) {
      return { ok: false, error: sent.error, units: 0 };
    }
    const response: BoundedHttpResponse = sent.value;
    if (response.status !== 200) {
      const error = mapGoogleApiErrorResponse(
        response,
        resource === "channels" ? "channels" : "data",
        now(),
      );
      return {
        ok: false,
        error,
        units: BILLED_CHANNEL_ERROR_CODES.has(error.code) ? unitCost : 0,
      };
    }
    const parsed = response.parseJson();
    if (!parsed.ok) {
      return { ok: false, error: parsed.error, units: unitCost };
    }
    if (!isRecord(parsed.value)) {
      return {
        ok: false,
        error: providerError("invalid_payload", "invalid_body", 200),
        units: unitCost,
      };
    }
    return { ok: true, body: parsed.value };
  }

  const accountMetrics: SocialAccountMetricsProvider = {
    async fetchAccountMetrics(input) {
      const rejected = validateCall(input.accessToken, input.grantedScopes);
      if (rejected !== null) {
        return failure(rejected, 0);
      }
      const answer = await getResource(
        "channels",
        { part: "id,statistics", mine: "true" },
        input.accessToken,
        YOUTUBE_CHANNELS_LIST_QUOTA_UNITS,
      );
      if (!answer.ok) {
        return failure(answer.error, answer.units);
      }
      const billed = YOUTUBE_CHANNELS_LIST_QUOTA_UNITS;
      const items: unknown = answer.body.items;
      if (!Array.isArray(items)) {
        return failure(
          providerError("invalid_payload", "invalid_channel_list", 200),
          billed,
        );
      }
      if (items.length === 0) {
        return failure(
          providerError(
            "account_not_found",
            "no_channel_on_google_account",
            200,
          ),
          billed,
        );
      }
      const item: unknown = items[0];
      if (!isRecord(item) || typeof item.id !== "string") {
        return failure(
          providerError("invalid_payload", "invalid_channel_id", 200),
          billed,
        );
      }
      if (item.id !== input.externalAccountId) {
        // The token now belongs to another channel than the connected one: never mix their figures.
        return failure(
          providerError("account_not_found", "channel_mismatch", 200),
          billed,
        );
      }
      const statistics = isRecord(item.statistics) ? item.statistics : null;
      if (statistics === null) {
        return failure(
          providerError("invalid_payload", "missing_statistics", 200),
          billed,
        );
      }
      const hiddenSubscriberCount = statistics.hiddenSubscriberCount === true;
      const subscribers = hiddenSubscriberCount
        ? null
        : parseCounter(statistics.subscriberCount);
      const followersAvailability: MetricAvailability = hiddenSubscriberCount
        ? "hidden_by_owner"
        : subscribers === null
          ? "unavailable_by_api"
          : "available";
      const followersIsRounded =
        subscribers !== null &&
        subscribers >= YOUTUBE_SUBSCRIBER_ROUNDING_THRESHOLD;
      const totalContentCount = parseCounter(statistics.videoCount);
      const totalViews = parseCounter(statistics.viewCount);
      const snapshot: NormalizedAccountMetricsSnapshot = {
        provenance: "official_api_data",
        collectedAt: new Date(now()).toISOString(),
        periodStartDate: null,
        periodEndDate: null,
        isInstantaneous: true,
        followersCount: subscribers,
        followersAvailability,
        followersIsRounded,
        totalViews,
        totalContentCount,
        // Derived from the recent uploads (fetchRecentContents), merged by the provider at line 07.
        postsLast30Days: null,
        avgCommentsLast12: null,
        periodViews: null,
        periodReach: null,
        periodImpressions: null,
        periodLikes: null,
        periodComments: null,
        periodShares: null,
        periodSaves: null,
        avgViewDurationSec: null,
        avgViewPercentageBp: null,
        metricAvailability: {
          followers_count: followersAvailability,
          total_content_count:
            totalContentCount === null ? "unavailable_by_api" : "available",
          reach: "unavailable_by_api",
          impressions: "unavailable_by_api",
          saves: "unavailable_by_api",
        },
        platformExtras: {
          hiddenSubscriberCount,
          subscriberCountIsRounded: followersIsRounded,
        },
      };
      return { ok: true, value: snapshot, quotaUnitsSpent: billed };
    },
  };

  const contentMetrics: SocialContentMetricsProvider = {
    async fetchRecentContents(input) {
      const rejected = validateCall(input.accessToken, input.grantedScopes);
      if (rejected !== null) {
        return failure(rejected, 0);
      }
      const uploadsPlaylistId = uploadsPlaylistIdOf(input.externalAccountId);
      if (uploadsPlaylistId === null) {
        return failure(
          providerError("invalid_payload", "invalid_channel_id"),
          0,
        );
      }
      const sinceMs = Date.parse(input.publishedSinceUtc);
      if (!Number.isFinite(sinceMs)) {
        return failure(
          providerError("invalid_payload", "invalid_published_since"),
          0,
        );
      }
      if (!Number.isInteger(input.maxItems) || input.maxItems < 1) {
        return failure(
          providerError("invalid_payload", "invalid_max_items"),
          0,
        );
      }

      let units = 0;
      const candidates: UploadCandidate[] = [];
      const seenIds = new Set<string>();
      let pageToken: string | null = null;
      let reachedOlderItem = false;
      let pagesRead = 0;

      // Uploads come newest first: stop at the page holding the first item older than the window.
      while (pagesRead < YOUTUBE_MAX_PLAYLIST_PAGES && !reachedOlderItem) {
        const params: Record<string, string> = {
          part: "contentDetails",
          playlistId: uploadsPlaylistId,
          maxResults: String(YOUTUBE_PAGE_SIZE),
        };
        if (pageToken !== null) {
          params.pageToken = pageToken;
        }
        const page = await getResource(
          "playlistItems",
          params,
          input.accessToken,
          YOUTUBE_PLAYLIST_ITEMS_QUOTA_UNITS,
        );
        if (!page.ok) {
          return failure(page.error, units + page.units);
        }
        units += YOUTUBE_PLAYLIST_ITEMS_QUOTA_UNITS;
        pagesRead += 1;
        const entries: unknown = page.body.items;
        if (!Array.isArray(entries)) {
          return failure(
            providerError("invalid_payload", "invalid_playlist_items", 200),
            units,
          );
        }
        for (const entry of entries) {
          const details: unknown = isRecord(entry)
            ? entry.contentDetails
            : null;
          if (
            !isRecord(details) ||
            typeof details.videoId !== "string" ||
            !VIDEO_ID_PATTERN.test(details.videoId)
          ) {
            continue;
          }
          const publishedAt =
            typeof details.videoPublishedAt === "string" &&
            Number.isFinite(Date.parse(details.videoPublishedAt))
              ? details.videoPublishedAt
              : null;
          if (publishedAt !== null && Date.parse(publishedAt) < sinceMs) {
            reachedOlderItem = true;
            continue;
          }
          if (!seenIds.has(details.videoId)) {
            seenIds.add(details.videoId);
            candidates.push({ videoId: details.videoId, publishedAt });
          }
        }
        const next: unknown = page.body.nextPageToken;
        pageToken =
          typeof next === "string" &&
          next.length > 0 &&
          next.length <= MAX_PAGE_TOKEN_LENGTH
            ? next
            : null;
        if (pageToken === null) {
          break;
        }
      }

      const overflow = candidates.length > input.maxItems;
      const selected = overflow
        ? candidates.slice(0, input.maxItems)
        : candidates;
      const moreUploadsUnread = pageToken !== null && !reachedOlderItem;
      const collectedAt = new Date(now()).toISOString();
      const items: NormalizedContentItem[] = [];

      for (let from = 0; from < selected.length; from += YOUTUBE_PAGE_SIZE) {
        const batch = selected.slice(from, from + YOUTUBE_PAGE_SIZE);
        const fallbackDates = new Map(
          batch.map((candidate) => [candidate.videoId, candidate.publishedAt]),
        );
        const answer = await getResource(
          "videos",
          {
            part: "snippet,contentDetails,statistics,status,liveStreamingDetails",
            id: batch.map((candidate) => candidate.videoId).join(","),
          },
          input.accessToken,
          YOUTUBE_VIDEOS_LIST_QUOTA_UNITS,
        );
        if (!answer.ok) {
          return failure(answer.error, units + answer.units);
        }
        units += YOUTUBE_VIDEOS_LIST_QUOTA_UNITS;
        const videos: unknown = answer.body.items;
        if (!Array.isArray(videos)) {
          return failure(
            providerError("invalid_payload", "invalid_video_list", 200),
            units,
          );
        }
        for (const video of videos) {
          if (!isRecord(video) || typeof video.id !== "string") {
            continue;
          }
          const fallback = fallbackDates.get(video.id);
          if (fallback === undefined) {
            continue;
          }
          const normalized = normalizeVideo(video, fallback, collectedAt);
          if (
            normalized !== null &&
            Date.parse(normalized.publishedAt) >= sinceMs
          ) {
            items.push(normalized);
          }
        }
      }

      items.sort(
        (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt),
      );
      const batch: NormalizedContentBatch = {
        collectedAt,
        items,
        truncated: overflow || moreUploadsUnread,
        nextPageToken: moreUploadsUnread ? pageToken : null,
      };
      return { ok: true, value: batch, quotaUnitsSpent: units };
    },
  };

  return { endpoints, accountMetrics, contentMetrics };
}
