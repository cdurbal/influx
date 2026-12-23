// Native YouTube Analytics API v2 client: 90-day performance, Shorts/VOD/Live split and the merge with
// the Data API half (docs/social-apis/06-etude-technique-youtube.md §2–4, 03 RG-SA30..35, RG-SA24, D124).
// - Analytics counts 0 Data API unit (06 §3.1): every result here carries `quotaUnitsSpent: 0`; the merged
//   provider reports exactly the Data units of `data-client.ts`.
// - `creatorContentType` is always queried alone (one request per format, never combined with a
//   demographic dimension: Google answers `400` otherwise, 06 §2).
// - Never an invented zero (RG-SA30): no report row means `NULL`; `reach`, `impressions` and `saves` stay
//   `NULL` + `unavailable_by_api`; a missing `yt-analytics.readonly` scope means `permission_denied` for
//   the Analytics families while the Data part is still returned (RG-SA24).
// - Units: counters are integers, durations whole seconds, percentages basis points 0..10000 (RG-SA31).
import type { SocialYoutubeConfig } from "../../../../config/schema.ts";
import type {
  MetricAvailability,
  NormalizedAccountMetricsSnapshot,
  NormalizedContentBatch,
  NormalizedContentFormat,
  NormalizedContentItem,
  ProviderResult,
  SocialAccountMetricsProvider,
  SocialContentMetricsProvider,
} from "../../contracts.ts";
import { ProviderError, type ProviderErrorCode } from "../../errors.ts";
import { boundedFetch, type BoundedHttpResponse } from "../../http.ts";
import { mapGoogleApiErrorResponse } from "./auth.ts";
import { createYouTubeDataClient } from "./data-client.ts";
import {
  resolveYouTubeEndpoints,
  YOUTUBE_SCOPE_ANALYTICS_READONLY,
  type YouTubeEndpoints,
} from "./endpoints.ts";

const NETWORK_CODE = "youtube";

/** Analytics API quota is separate from Data API v3: it costs 0 unit of the Data budget (06 §3.1). */
export const YOUTUBE_ANALYTICS_QUOTA_UNITS = 0;

/** Page size cap of a `dimensions=video` report (Analytics API limit). */
export const YOUTUBE_ANALYTICS_MAX_VIDEO_ROWS = 200;

/** `creatorContentType` values of `reports.query` and the normalized format each one maps to. */
export const YOUTUBE_CREATOR_CONTENT_TYPES = [
  { creatorContentType: "VIDEO_ON_DEMAND", format: "long_video" },
  { creatorContentType: "SHORTS", format: "short_video" },
  { creatorContentType: "LIVE_STREAM", format: "live" },
] as const;

export type YouTubeSplitFormat =
  (typeof YOUTUBE_CREATOR_CONTENT_TYPES)[number]["format"];

const PERFORMANCE_METRICS = [
  "views",
  "likes",
  "comments",
  "shares",
  "estimatedMinutesWatched",
  "averageViewDuration",
  "averageViewPercentage",
  "subscribersGained",
  "subscribersLost",
] as const;

/** Metrics asked per format: subscriber deltas stay account-level only. */
const FORMAT_SPLIT_METRICS = [
  "views",
  "likes",
  "comments",
  "shares",
  "estimatedMinutesWatched",
  "averageViewDuration",
  "averageViewPercentage",
] as const;

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_ACCESS_TOKEN_LENGTH = 4096;
const MAX_PERCENT = 100;
const BASIS_POINTS_PER_PERCENT = 100;
const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export type YouTubeAnalyticsClientOptions = {
  readonly config: Pick<SocialYoutubeConfig, "apiBaseUrl">;
  readonly fetch?: typeof fetch;
  readonly now?: () => number;
};

/** Normalized period totals of one `reports.query` row (basis points and whole seconds). */
export type YouTubePerformanceTotals = {
  readonly views: number;
  readonly likes: number;
  readonly comments: number;
  readonly shares: number;
  readonly estimatedMinutesWatched: number;
  readonly avgViewDurationSec: number;
  readonly avgViewPercentageBp: number;
};

export type YouTubePerformanceReport = YouTubePerformanceTotals & {
  readonly subscribersGained: number;
  readonly subscribersLost: number;
};

/** One entry per format that returned a row; a format with no report row is simply absent. */
export type YouTubeFormatSplitReport = Partial<
  Record<YouTubeSplitFormat, YouTubePerformanceTotals>
>;

export type YouTubeAnalyticsWindowInput = {
  readonly accessToken: string;
  readonly grantedScopes: readonly string[];
  readonly windowStartUtc: string;
  readonly windowEndUtc: string;
};

/** Analytics half of the YouTube provider. `null` report means Google returned no row (no data). */
export type YouTubeAnalyticsClient = {
  readonly endpoints: YouTubeEndpoints;
  queryPerformance(
    input: YouTubeAnalyticsWindowInput,
  ): Promise<ProviderResult<YouTubePerformanceReport | null>>;
  queryFormatSplit(
    input: YouTubeAnalyticsWindowInput,
  ): Promise<ProviderResult<YouTubeFormatSplitReport>>;
  queryVideoFormats(
    input: YouTubeAnalyticsWindowInput,
  ): Promise<ProviderResult<ReadonlyMap<string, NormalizedContentFormat>>>;
};

/** Data and Analytics merged behind the two capabilities of the connector contract. */
export type YouTubeMetricsClient = {
  readonly endpoints: YouTubeEndpoints;
  readonly accountMetrics: SocialAccountMetricsProvider;
  readonly contentMetrics: SocialContentMetricsProvider;
  readonly analytics: YouTubeAnalyticsClient;
};

export type ReportRow = Readonly<Record<string, string | number>>;

export type ReportOutcome =
  | { readonly ok: true; readonly rows: readonly ReportRow[] }
  | { readonly ok: false; readonly error: ProviderError };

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

function hasAnalyticsScope(grantedScopes: readonly string[]): boolean {
  return grantedScopes.includes(YOUTUBE_SCOPE_ANALYTICS_READONLY);
}

/**
 * Errors that only mean "the Analytics families are not readable for this grant or query": the Data
 * part stays valid and the families are flagged instead of failing the whole sync (RG-SA24, 06 §2).
 * A `400` is Google refusing a metric/dimension combination.
 */
function degradedAvailability(error: ProviderError): MetricAvailability | null {
  if (error.code === "insufficient_scope") {
    return "permission_denied";
  }
  if (error.code === "account_type_ineligible") {
    return "account_type_ineligible";
  }
  if (error.code === "invalid_payload" && error.httpStatus === 400) {
    return "unavailable_by_api";
  }
  return null;
}

function toCounter(value: string | number | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return Math.round(value);
}

function toBasisPoints(value: string | number | undefined): number | null {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > MAX_PERCENT
  ) {
    return null;
  }
  return Math.round(value * BASIS_POINTS_PER_PERCENT);
}

function parseTotals(row: ReportRow): YouTubePerformanceTotals | null {
  const views = toCounter(row.views);
  const likes = toCounter(row.likes);
  const comments = toCounter(row.comments);
  const shares = toCounter(row.shares);
  const minutes = toCounter(row.estimatedMinutesWatched);
  const duration = toCounter(row.averageViewDuration);
  const percentage = toBasisPoints(row.averageViewPercentage);
  if (
    views === null ||
    likes === null ||
    comments === null ||
    shares === null ||
    minutes === null ||
    duration === null ||
    percentage === null
  ) {
    return null;
  }
  return {
    views,
    likes,
    comments,
    shares,
    estimatedMinutesWatched: minutes,
    avgViewDurationSec: duration,
    avgViewPercentageBp: percentage,
  };
}

function parseReportBody(body: unknown): ReportOutcome {
  const invalid = (reason: string): ReportOutcome => ({
    ok: false,
    error: providerError("invalid_payload", reason, 200),
  });
  if (!isRecord(body) || !Array.isArray(body.columnHeaders)) {
    return invalid("invalid_report");
  }
  const names: string[] = [];
  for (const header of body.columnHeaders as unknown[]) {
    if (!isRecord(header) || typeof header.name !== "string") {
      return invalid("invalid_report_headers");
    }
    names.push(header.name);
  }
  // A report without any row is a legitimate answer (no data in the window), `rows` may be absent.
  const rawRows: unknown = body.rows ?? [];
  if (!Array.isArray(rawRows)) {
    return invalid("invalid_report_rows");
  }
  const rows: ReportRow[] = [];
  for (const rawRow of rawRows as unknown[]) {
    if (!Array.isArray(rawRow) || rawRow.length !== names.length) {
      return invalid("invalid_report_rows");
    }
    const row: Record<string, string | number> = {};
    for (let index = 0; index < names.length; index += 1) {
      const cell: unknown = rawRow[index];
      const name = names[index];
      if (
        name === undefined ||
        (typeof cell !== "string" && typeof cell !== "number")
      ) {
        return invalid("invalid_report_rows");
      }
      row[name] = cell;
    }
    rows.push(row);
  }
  return { ok: true, rows };
}

function mergeAvailability(
  base: Readonly<Record<string, MetricAvailability>>,
  additions: Readonly<Record<string, MetricAvailability>>,
): Record<string, MetricAvailability> {
  return { ...base, ...additions };
}

const ANALYTICS_FAMILIES = [
  "views_period",
  "likes_period",
  "comments_period",
  "shares_period",
  "avg_view_duration_sec",
  "avg_view_percentage_bp",
  "estimated_minutes_watched",
  "subscribers_gained",
  "subscribers_lost",
  "format_split",
] as const;

function familiesAvailability(
  value: MetricAvailability,
): Record<string, MetricAvailability> {
  const result: Record<string, MetricAvailability> = {};
  for (const family of ANALYTICS_FAMILIES) {
    result[family] = value;
  }
  return result;
}

function dateOnlyOf(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * One GET on `reports.query`; the owner is always `channel==MINE`, never an id from the caller.
 * Shared with the demographics client so both go through the same bounded fetch (D124).
 */
export async function queryYouTubeReport(input: {
  readonly endpoints: YouTubeEndpoints;
  readonly fetch: typeof fetch | undefined;
  readonly nowMs: number;
  readonly accessToken: string;
  readonly params: Readonly<Record<string, string>>;
}): Promise<ReportOutcome> {
  const url = new URL(input.endpoints.analyticsReportsUrl);
  url.searchParams.set("ids", "channel==MINE");
  for (const [key, value] of Object.entries(input.params)) {
    url.searchParams.set(key, value);
  }
  const sent = await boundedFetch(url, {
    method: "GET",
    headers: {
      authorization: `Bearer ${input.accessToken}`,
      accept: "application/json",
    },
    allowedOrigins: input.endpoints.allowedOrigins,
    networkCode: NETWORK_CODE,
    ...(input.fetch === undefined ? {} : { fetch: input.fetch }),
  });
  if (!sent.ok) {
    return { ok: false, error: sent.error };
  }
  const response: BoundedHttpResponse = sent.value;
  if (response.status !== 200) {
    return {
      ok: false,
      error: mapGoogleApiErrorResponse(response, "analytics", input.nowMs),
    };
  }
  const parsed = response.parseJson();
  if (!parsed.ok) {
    return { ok: false, error: parsed.error };
  }
  return parseReportBody(parsed.value);
}

/** Builds the YouTube Analytics API v2 client on the closed Google endpoint map (D124). */
export function createYouTubeAnalyticsClient(
  options: YouTubeAnalyticsClientOptions,
): YouTubeAnalyticsClient {
  const endpoints = resolveYouTubeEndpoints(options.config.apiBaseUrl);
  const doFetch = options.fetch;
  const now = options.now ?? (() => Date.now());

  function failure<T>(error: ProviderError): ProviderResult<T> {
    return { ok: false, error, quotaUnitsSpent: YOUTUBE_ANALYTICS_QUOTA_UNITS };
  }

  function success<T>(value: T): ProviderResult<T> {
    return {
      ok: true,
      value,
      quotaUnitsSpent: YOUTUBE_ANALYTICS_QUOTA_UNITS,
    };
  }

  function validateCall(
    input: YouTubeAnalyticsWindowInput,
  ): ProviderError | null {
    if (!hasAnalyticsScope(input.grantedScopes)) {
      return providerError("insufficient_scope", "missing_analytics_scope");
    }
    if (
      input.accessToken.length === 0 ||
      input.accessToken.length > MAX_ACCESS_TOKEN_LENGTH ||
      hasControlOrSpace(input.accessToken)
    ) {
      return providerError("invalid_payload", "invalid_access_token");
    }
    if (
      !ISO_DATE_PATTERN.test(input.windowStartUtc) ||
      !ISO_DATE_PATTERN.test(input.windowEndUtc) ||
      input.windowStartUtc > input.windowEndUtc
    ) {
      return providerError("invalid_payload", "invalid_window");
    }
    return null;
  }

  function query(
    accessToken: string,
    params: Readonly<Record<string, string>>,
  ): Promise<ReportOutcome> {
    return queryYouTubeReport({
      endpoints,
      fetch: doFetch,
      nowMs: now(),
      accessToken,
      params,
    });
  }

  return {
    endpoints,

    async queryPerformance(input) {
      const rejected = validateCall(input);
      if (rejected !== null) {
        return failure(rejected);
      }
      const outcome = await query(input.accessToken, {
        startDate: input.windowStartUtc,
        endDate: input.windowEndUtc,
        metrics: PERFORMANCE_METRICS.join(","),
      });
      if (!outcome.ok) {
        return failure(outcome.error);
      }
      const row = outcome.rows[0];
      if (row === undefined) {
        return success(null);
      }
      const totals = parseTotals(row);
      const gained = toCounter(row.subscribersGained);
      const lost = toCounter(row.subscribersLost);
      if (totals === null || gained === null || lost === null) {
        return failure(
          providerError("invalid_payload", "invalid_report_values", 200),
        );
      }
      return success({
        ...totals,
        subscribersGained: gained,
        subscribersLost: lost,
      });
    },

    async queryFormatSplit(input) {
      const rejected = validateCall(input);
      if (rejected !== null) {
        return failure(rejected);
      }
      const report: Partial<
        Record<YouTubeSplitFormat, YouTubePerformanceTotals>
      > = {};
      // One distinct request per format: `creatorContentType` is never combined with another dimension.
      for (const {
        creatorContentType,
        format,
      } of YOUTUBE_CREATOR_CONTENT_TYPES) {
        const outcome = await query(input.accessToken, {
          startDate: input.windowStartUtc,
          endDate: input.windowEndUtc,
          metrics: FORMAT_SPLIT_METRICS.join(","),
          dimensions: "creatorContentType",
          filters: `creatorContentType==${creatorContentType}`,
        });
        if (!outcome.ok) {
          return failure(outcome.error);
        }
        const row = outcome.rows.find(
          (candidate) => candidate.creatorContentType === creatorContentType,
        );
        if (row === undefined) {
          continue;
        }
        const totals = parseTotals(row);
        if (totals === null) {
          return failure(
            providerError("invalid_payload", "invalid_report_values", 200),
          );
        }
        report[format] = totals;
      }
      return success(report);
    },

    async queryVideoFormats(input) {
      const rejected = validateCall(input);
      if (rejected !== null) {
        return failure(rejected);
      }
      const formats = new Map<string, NormalizedContentFormat>();
      for (const {
        creatorContentType,
        format,
      } of YOUTUBE_CREATOR_CONTENT_TYPES) {
        const outcome = await query(input.accessToken, {
          startDate: input.windowStartUtc,
          endDate: input.windowEndUtc,
          metrics: "views",
          dimensions: "video",
          filters: `creatorContentType==${creatorContentType}`,
          sort: "-views",
          maxResults: String(YOUTUBE_ANALYTICS_MAX_VIDEO_ROWS),
        });
        if (!outcome.ok) {
          return failure(outcome.error);
        }
        for (const row of outcome.rows) {
          const videoId = row.video;
          if (typeof videoId === "string" && VIDEO_ID_PATTERN.test(videoId)) {
            formats.set(videoId, format);
          }
        }
      }
      return success(formats);
    },
  };
}

/**
 * Builds the complete YouTube metrics provider: the Data client merged with the Analytics client behind
 * `fetchAccountMetrics` and `fetchRecentContents`. Data units are reported as is, Analytics adds none.
 */
export function createYouTubeMetricsClient(
  options: YouTubeAnalyticsClientOptions,
): YouTubeMetricsClient {
  const data = createYouTubeDataClient({
    config: options.config,
    ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
    ...(options.now === undefined ? {} : { now: options.now }),
  });
  const analytics = createYouTubeAnalyticsClient(options);
  const now = options.now ?? (() => Date.now());

  const accountMetrics: SocialAccountMetricsProvider = {
    async fetchAccountMetrics(input) {
      const base = await data.accountMetrics.fetchAccountMetrics(input);
      if (!base.ok) {
        return base;
      }
      const dataUnits = base.quotaUnitsSpent ?? 0;
      const dataSnapshot = base.value;

      const withFamilies = (
        availability: MetricAvailability,
      ): ProviderResult<NormalizedAccountMetricsSnapshot> => ({
        ok: true,
        value: {
          ...dataSnapshot,
          metricAvailability: mergeAvailability(
            dataSnapshot.metricAvailability,
            familiesAvailability(availability),
          ),
        },
        quotaUnitsSpent: dataUnits,
      });

      // RG-SA24: no Analytics scope means the Data part only, Analytics families `permission_denied`.
      if (!hasAnalyticsScope(input.grantedScopes)) {
        return withFamilies("permission_denied");
      }

      const window = {
        accessToken: input.accessToken,
        grantedScopes: input.grantedScopes,
        windowStartUtc: input.windowStartUtc,
        windowEndUtc: input.windowEndUtc,
      };
      const performance = await analytics.queryPerformance(window);
      if (!performance.ok) {
        const degraded = degradedAvailability(performance.error);
        return degraded === null
          ? { ok: false, error: performance.error, quotaUnitsSpent: dataUnits }
          : withFamilies(degraded);
      }
      if (performance.value === null) {
        // Google returned no row: nothing to report, never a zero.
        return withFamilies("unavailable_by_api");
      }
      const report = performance.value;

      const split = await analytics.queryFormatSplit(window);
      let formatSplit: YouTubeFormatSplitReport | null = null;
      let splitAvailability: MetricAvailability = "available";
      if (split.ok) {
        formatSplit = split.value;
      } else {
        const degraded = degradedAvailability(split.error);
        if (degraded === null) {
          return { ok: false, error: split.error, quotaUnitsSpent: dataUnits };
        }
        splitAvailability = degraded;
      }

      const snapshot: NormalizedAccountMetricsSnapshot = {
        ...dataSnapshot,
        // Period figures come from Analytics: the snapshot becomes a period snapshot (0414 check:
        // instantaneous XOR period dates), followers keep their Data value and availability.
        provenance: "official_api_analytics",
        periodStartDate: input.windowStartUtc,
        periodEndDate: input.windowEndUtc,
        isInstantaneous: false,
        periodViews: report.views,
        periodLikes: report.likes,
        periodComments: report.comments,
        periodShares: report.shares,
        avgViewDurationSec: report.avgViewDurationSec,
        avgViewPercentageBp: report.avgViewPercentageBp,
        metricAvailability: mergeAvailability(dataSnapshot.metricAvailability, {
          ...familiesAvailability("available"),
          format_split: splitAvailability,
        }),
        platformExtras: {
          ...dataSnapshot.platformExtras,
          estimatedMinutesWatched: report.estimatedMinutesWatched,
          subscribersGained: report.subscribersGained,
          subscribersLost: report.subscribersLost,
          ...(formatSplit === null ? {} : { formatSplit }),
        },
      };
      return { ok: true, value: snapshot, quotaUnitsSpent: dataUnits };
    },
  };

  const contentMetrics: SocialContentMetricsProvider = {
    async fetchRecentContents(input) {
      const base = await data.contentMetrics.fetchRecentContents(input);
      if (!base.ok) {
        return base;
      }
      const dataUnits = base.quotaUnitsSpent ?? 0;
      const batch = base.value;
      if (batch.items.length === 0 || !hasAnalyticsScope(input.grantedScopes)) {
        return base;
      }

      let oldestMs = Number.POSITIVE_INFINITY;
      for (const item of batch.items) {
        oldestMs = Math.min(oldestMs, Date.parse(item.publishedAt));
      }
      const formats = await analytics.queryVideoFormats({
        accessToken: input.accessToken,
        grantedScopes: input.grantedScopes,
        windowStartUtc: dateOnlyOf(oldestMs),
        windowEndUtc: dateOnlyOf(now()),
      });
      if (!formats.ok) {
        // A refused combination or scope keeps the duration heuristic; any other error is surfaced.
        return degradedAvailability(formats.error) === null
          ? { ok: false, error: formats.error, quotaUnitsSpent: dataUnits }
          : base;
      }

      const items: NormalizedContentItem[] = batch.items.map((item) => {
        const nativeFormat = formats.value.get(item.externalContentId);
        return nativeFormat === undefined
          ? item
          : {
              ...item,
              contentFormat: nativeFormat,
              formatDetectionMethod: "api_native",
            };
      });
      const merged: NormalizedContentBatch = { ...batch, items };
      return { ok: true, value: merged, quotaUnitsSpent: dataUnits };
    },
  };

  return {
    endpoints: data.endpoints,
    accountMetrics,
    contentMetrics,
    analytics,
  };
}
