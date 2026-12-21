// The local social API double (docs/mvp/16 RG148, docs/social-apis/06-etude-technique-youtube.md,
// jalons/saa/06.md): a fake OAuth 2.0 + YouTube Data v3 + YouTube Analytics v2 server on the
// LOOPBACK only (`127.0.0.1`), for unit, integration and Playwright E2E tests.
// - Never touches Google or any external host; binds exclusively on 127.0.0.1 (port 0 by default).
// - Emulates Google OAuth 2.0 (`/oauth2/auth`, `/oauth2/token` with authorization_code + PKCE S256
//   and refresh_token, `/oauth2/revoke`), YouTube Data v3 (`/youtube/v3/{channels,playlistItems,videos}`),
//   and YouTube Analytics v2 (`/youtube/v2/reports`).
// - Exposes `seedChannel`, `queueFault`, `requests()`, `reset()`, and `/_double/{state,seed,fault,reset}`
//   control routes (excluded from `requests()`).
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import {
  createServer,
  type IncomingHttpHeaders,
  type IncomingMessage,
  type Server,
} from "node:http";
import type { AddressInfo } from "node:net";

export const SOCIAL_API_DOUBLE_HOST = "127.0.0.1";
export const SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID =
  "influx-youtube-double-client-id";
export const SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET =
  "influx-youtube-double-client-secret";
/** Upper bound on request bodies read by the social API double (1 MiB, 02 §4.2). */
export const SOCIAL_API_DOUBLE_MAX_BODY_BYTES = 1024 * 1024;

export const YOUTUBE_SCOPE_READONLY =
  "https://www.googleapis.com/auth/youtube.readonly";
export const YOUTUBE_SCOPE_ANALYTICS_READONLY =
  "https://www.googleapis.com/auth/yt-analytics.readonly";

const DEFAULT_GRANTED_SCOPES: readonly string[] = [
  YOUTUBE_SCOPE_READONLY,
  YOUTUBE_SCOPE_ANALYTICS_READONLY,
];
const DEFAULT_TOKEN_TTL_SECONDS = 3600;
const DEFAULT_TIMEOUT_DELAY_MS = 12_000;
const DEFAULT_RETRY_AFTER_SECONDS = 60;
const PKCE_VERIFIER_PATTERN = /^[A-Za-z0-9\-._~]{43,128}$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DURATION_PATTERN = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/;

const VALID_CHANNEL_PARTS = new Set([
  "id",
  "snippet",
  "contentDetails",
  "statistics",
  "status",
]);
const VALID_PLAYLIST_ITEM_PARTS = new Set(["id", "snippet", "contentDetails"]);
const VALID_VIDEO_PARTS = new Set([
  "id",
  "snippet",
  "contentDetails",
  "statistics",
  "status",
  "liveStreamingDetails",
]);
const VALID_ANALYTICS_DIMENSIONS = new Set([
  "day",
  "creatorContentType",
  "video",
  "country",
  "ageGroup",
  "gender",
]);
const VALID_ANALYTICS_METRICS = new Set([
  "views",
  "likes",
  "comments",
  "shares",
  "estimatedMinutesWatched",
  "averageViewDuration",
  "averageViewPercentage",
  "subscribersGained",
  "subscribersLost",
  "viewerPercentage",
]);
const FLOAT_ANALYTICS_METRICS = new Set([
  "viewerPercentage",
  "averageViewDuration",
  "averageViewPercentage",
]);
const FAULT_KINDS = new Set([
  "429",
  "quotaExceeded",
  "invalid_grant",
  "500",
  "timeout",
  "access_denied",
  "destroy",
  "custom",
]);

export type SocialApiVideoFormat = "VIDEO_ON_DEMAND" | "SHORTS" | "LIVE_STREAM";
export type SocialApiAccountType =
  "standard" | "brand_account" | "studio_delegated";
export type SocialApiPrivacyStatus = "public" | "unlisted" | "private";
export type SocialApiGender = "female" | "male" | "genderOther";

export type SeedSocialVideoInput = {
  id: string;
  title?: string;
  description?: string;
  publishedAt?: string;
  duration?: string;
  privacyStatus?: SocialApiPrivacyStatus;
  categoryId?: string;
  defaultLanguage?: string;
  viewCount?: number;
  likeCount?: number;
  commentCount?: number;
  commentsDisabled?: boolean;
  likesHidden?: boolean;
  liveStreamingDetails?: {
    actualStartTime?: string;
    actualEndTime?: string;
    concurrentViewers?: string;
  };
  creatorContentType?: SocialApiVideoFormat;
  shares?: number;
  estimatedMinutesWatched?: number;
  averageViewDurationSec?: number;
  averageViewPercentage?: number;
};

export type SeedSocialCountryRow = {
  country: string;
  views: number;
};

export type SeedSocialAgeGenderRow = {
  ageGroup: string;
  gender: SocialApiGender;
  viewerPercentage: number;
};

export type SeedSocialDailyRow = {
  day: string;
  views: number;
  likes?: number;
  comments?: number;
  shares?: number;
  estimatedMinutesWatched?: number;
  averageViewDuration?: number;
  averageViewPercentage?: number;
  subscribersGained?: number;
  subscribersLost?: number;
};

export type SeedSocialContentTypeMetrics = {
  views: number;
  likes?: number;
  comments?: number;
  shares?: number;
  estimatedMinutesWatched?: number;
  averageViewDuration?: number;
  averageViewPercentage?: number;
  subscribersGained?: number;
  subscribersLost?: number;
};

export type SeedSocialAnalyticsInput = {
  daily?: readonly SeedSocialDailyRow[];
  country?: readonly SeedSocialCountryRow[];
  countryThresholded?: boolean;
  ageGender?: readonly SeedSocialAgeGenderRow[];
  ageGenderThresholded?: boolean;
  byContentType?: Partial<
    Record<SocialApiVideoFormat, SeedSocialContentTypeMetrics>
  >;
};

export type SeedSocialChannelInput = {
  channelId?: string;
  uploadsPlaylistId?: string;
  title?: string;
  description?: string;
  customUrl?: string;
  publishedAt?: string;
  country?: string;
  accountType?: SocialApiAccountType;
  studioDelegatedMode?: "forbidden_403" | "empty_items";
  hasChannel?: boolean;
  subscriberCount?: number;
  hiddenSubscriberCount?: boolean;
  viewCount?: number;
  videoCount?: number;
  privacyStatus?: SocialApiPrivacyStatus;
  grantedScopes?: readonly string[];
  accessToken?: string;
  refreshToken?: string;
  active?: boolean;
  videos?: readonly SeedSocialVideoInput[];
  analytics?: SeedSocialAnalyticsInput;
};

export type SeedSocialChannelResult = {
  channelId: string;
  uploadsPlaylistId: string;
  accessToken: string;
  refreshToken: string;
  grantedScopes: readonly string[];
};

export type IssueAuthCodeOptions = {
  channelId?: string | null;
  codeChallenge: string;
  redirectUri?: string;
  clientId?: string;
  scopes?: readonly string[];
  expiresInMs?: number;
};

export type SocialApiFaultKind =
  | "429"
  | "quotaExceeded"
  | "invalid_grant"
  | "500"
  | "timeout"
  | "access_denied"
  | "destroy";

export type SocialApiFaultMatch = {
  method?: string;
  pathPrefix?: string;
};

export type SocialApiFaultObject = {
  kind: SocialApiFaultKind | "custom";
  status?: number;
  headers?: Record<string, string>;
  body?: unknown;
  delayMs?: number;
  destroy?: boolean;
  retryAfterSeconds?: number;
  errorCode?: string;
  match?: SocialApiFaultMatch;
};

export type SocialApiFaultInput = SocialApiFaultKind | SocialApiFaultObject;

export type SocialApiDoubleOptions = {
  /** Loopback port to listen on; defaults to 0 (ephemeral). */
  port?: number;
  /** Expected OAuth client_id when set; non-empty required otherwise. */
  clientId?: string;
  /** Expected OAuth client_secret when set; non-empty required otherwise. */
  clientSecret?: string;
  /** Whether refresh_token grant rotates the refresh_token; false for Google by default. */
  rotateRefreshToken?: boolean;
};

export type SocialApiDoubleRequest = {
  method: string;
  path: string;
  pathname: string;
  query: Record<string, string>;
  headers: IncomingHttpHeaders;
  body: unknown;
  rawBody: string;
  answeredStatus: number;
  errorCode: string | null;
};

export type SocialApiDoubleState = {
  ok: true;
  baseUrl: string;
  port: number;
  channelCount: number;
  channelIds: string[];
  activeChannelId: string | null;
  requestCount: number;
  queuedFaultCount: number;
  quotaUnitsUsed: number;
  requests: {
    method: string;
    path: string;
    pathname: string;
    answeredStatus: number;
    errorCode: string | null;
  }[];
};

export type SocialApiDouble = {
  /** Root origin `http://127.0.0.1:<port>` matching `YOUTUBE_API_BASE_URL`. */
  baseUrl: string;
  port: number;
  seedChannel(input?: SeedSocialChannelInput): SeedSocialChannelResult;
  issueAuthCode(options: IssueAuthCodeOptions): { code: string };
  queueFault(...faults: SocialApiFaultInput[]): void;
  requests(): readonly SocialApiDoubleRequest[];
  state(): SocialApiDoubleState;
  reset(): void;
  close(): Promise<void>;
};

type NormalizedVideo = {
  id: string;
  channelId: string;
  title: string;
  description: string;
  publishedAt: string;
  duration: string;
  privacyStatus: SocialApiPrivacyStatus;
  categoryId: string;
  defaultLanguage: string | undefined;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  commentsDisabled: boolean;
  likesHidden: boolean;
  liveStreamingDetails:
    | {
        actualStartTime?: string;
        actualEndTime?: string;
        concurrentViewers?: string;
      }
    | undefined;
  creatorContentType: SocialApiVideoFormat;
  shares: number;
  estimatedMinutesWatched: number;
  averageViewDurationSec: number;
  averageViewPercentage: number;
};

type SeededChannel = {
  channelId: string;
  uploadsPlaylistId: string;
  title: string;
  description: string;
  customUrl: string;
  publishedAt: string;
  country: string | undefined;
  accountType: SocialApiAccountType;
  studioDelegatedMode: "forbidden_403" | "empty_items";
  hasChannel: boolean;
  subscriberCount: number;
  hiddenSubscriberCount: boolean;
  viewCount: number;
  videoCount: number;
  privacyStatus: SocialApiPrivacyStatus;
  grantedScopes: string[];
  videos: NormalizedVideo[];
  analytics: {
    daily: SeedSocialDailyRow[];
    country: SeedSocialCountryRow[];
    countryThresholded: boolean;
    ageGender: SeedSocialAgeGenderRow[];
    ageGenderThresholded: boolean;
    byContentType: Partial<
      Record<SocialApiVideoFormat, SeedSocialContentTypeMetrics>
    >;
  };
};

type IssuedAuthCode = {
  code: string;
  codeChallenge: string;
  redirectUri: string | null;
  clientId: string | null;
  scopes: string[];
  channelId: string | null;
  used: boolean;
  expiresAt: number;
};

type TokenFamily = {
  refreshToken: string;
  channelId: string | null;
  scopes: string[];
  revoked: boolean;
};

type AccessTokenRecord = {
  token: string;
  family: TokenFamily;
  expiresAt: number;
  revoked: boolean;
};

type DoubleAnswer = {
  status: number;
  headers?: Record<string, string>;
  body?: unknown;
  delayMs?: number;
  destroy?: boolean;
  errorCode: string | null;
};

class PayloadTooLargeError extends Error {}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function readRawBody(
  request: IncomingMessage,
  maxBytes: number,
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;
    const cleanup = () => {
      request.off("data", onData);
      request.off("end", onEnd);
      request.off("error", onError);
    };
    const onData = (chunk: Buffer) => {
      if (settled) return;
      totalBytes += chunk.byteLength;
      if (totalBytes > maxBytes) {
        settled = true;
        cleanup();
        reject(new PayloadTooLargeError("Request body exceeds maximum size."));
        return;
      }
      chunks.push(chunk);
    };
    const onEnd = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(new Uint8Array(Buffer.concat(chunks)));
    };
    const onError = (error: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };
    request.on("data", onData);
    request.on("end", onEnd);
    request.on("error", onError);
  });
}

function sha256Base64Url(value: string): string {
  return createHash("sha256").update(value, "ascii").digest("base64url");
}

function timingSafeEqualUtf8(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  return bufA.byteLength === bufB.byteLength && timingSafeEqual(bufA, bufB);
}

function parseIsoDurationSeconds(duration: string): number | null {
  const match = DURATION_PATTERN.exec(duration);
  if (match === null) {
    return null;
  }
  const hours = Number(match[1] ?? "0");
  const minutes = Number(match[2] ?? "0");
  const seconds = Number(match[3] ?? "0");
  return hours * 3600 + minutes * 60 + seconds;
}

function inferContentFormat(video: SeedSocialVideoInput): SocialApiVideoFormat {
  if (video.creatorContentType !== undefined) {
    return video.creatorContentType;
  }
  if (video.liveStreamingDetails !== undefined) {
    return "LIVE_STREAM";
  }
  const durationSeconds = parseIsoDurationSeconds(video.duration ?? "PT8M00S");
  if (durationSeconds !== null && durationSeconds <= 180) {
    return "SHORTS";
  }
  return "VIDEO_ON_DEMAND";
}

function parseBodyByContentType(
  rawText: string,
  contentType: string | undefined,
):
  { ok: true; data: Record<string, unknown>; parsed: unknown } | { ok: false } {
  if (rawText.length === 0) {
    return { ok: true, data: {}, parsed: undefined };
  }
  const normalizedType = (contentType ?? "").toLowerCase();
  if (normalizedType.includes("application/json")) {
    try {
      const parsed: unknown = JSON.parse(rawText);
      if (!isPlainObject(parsed)) {
        return { ok: false };
      }
      return { ok: true, data: parsed, parsed };
    } catch {
      return { ok: false };
    }
  }
  if (
    normalizedType.includes("application/x-www-form-urlencoded") ||
    !normalizedType.includes("json")
  ) {
    const params = new URLSearchParams(rawText);
    const data: Record<string, unknown> = {};
    for (const [key, value] of params.entries()) {
      data[key] = value;
    }
    return { ok: true, data, parsed: data };
  }
  return { ok: false };
}

function stringParam(obj: Record<string, unknown>, key: string): string | null {
  const val = obj[key];
  return typeof val === "string" && val.length > 0 ? val : null;
}

function oauthError(
  status: number,
  error: string,
  description: string,
): DoubleAnswer {
  return {
    status,
    headers: { "content-type": "application/json" },
    body: { error, error_description: description },
    errorCode: error,
  };
}

function googleApiError(
  status: number,
  domain: string,
  reason: string,
  message: string,
  grpcStatus: string,
  extraHeaders?: Record<string, string>,
): DoubleAnswer {
  return {
    status,
    headers: {
      "content-type": "application/json",
      ...extraHeaders,
    },
    body: {
      error: {
        code: status,
        message,
        errors: [{ domain, reason, message }],
        status: grpcStatus,
      },
    },
    errorCode: reason,
  };
}

function queryRecordOf(searchParams: URLSearchParams): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of searchParams.entries()) {
    result[key] = value;
  }
  return result;
}

function parseParts(
  rawPart: string | null,
  allowed: ReadonlySet<string>,
  defaults: readonly string[],
): { ok: true; parts: Set<string> } | { ok: false; answer: DoubleAnswer } {
  if (rawPart === null) {
    return { ok: true, parts: new Set(defaults) };
  }
  const items = rawPart
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  if (items.length === 0) {
    return {
      ok: false,
      answer: googleApiError(
        400,
        "youtube.parameter",
        "missingRequiredParameter",
        "Required parameter: part",
        "INVALID_ARGUMENT",
      ),
    };
  }
  for (const item of items) {
    if (!allowed.has(item)) {
      return {
        ok: false,
        answer: googleApiError(
          400,
          "youtube.part",
          "unknownPart",
          `Unknown part: ${item}`,
          "INVALID_ARGUMENT",
        ),
      };
    }
  }
  return { ok: true, parts: new Set(items) };
}

function isValidFaultInput(value: unknown): value is SocialApiFaultInput {
  if (typeof value === "string") {
    return FAULT_KINDS.has(value) && value !== "custom";
  }
  if (!isPlainObject(value) || typeof value.kind !== "string") {
    return false;
  }
  return FAULT_KINDS.has(value.kind);
}

function normalizeFault(input: SocialApiFaultInput): SocialApiFaultObject {
  return typeof input === "string" ? { kind: input } : input;
}

function faultMatchesRequest(
  fault: SocialApiFaultObject,
  method: string,
  pathname: string,
): boolean {
  if (fault.match === undefined) {
    return true;
  }
  if (
    fault.match.method !== undefined &&
    fault.match.method.toUpperCase() !== method
  ) {
    return false;
  }
  if (
    fault.match.pathPrefix !== undefined &&
    !pathname.startsWith(fault.match.pathPrefix)
  ) {
    return false;
  }
  return true;
}

function answerForFault(
  fault: SocialApiFaultObject,
  pathname: string,
  searchParams: URLSearchParams,
): DoubleAnswer {
  if (fault.kind === "destroy" || fault.destroy === true) {
    return {
      status: 0,
      destroy: true,
      delayMs: fault.delayMs,
      errorCode: fault.errorCode ?? "connection_reset",
    };
  }
  if (fault.kind === "429") {
    const retryAfter = String(
      fault.retryAfterSeconds ?? DEFAULT_RETRY_AFTER_SECONDS,
    );
    return {
      ...googleApiError(
        fault.status ?? 429,
        "usageLimits",
        fault.errorCode ?? "rateLimitExceeded",
        "Rate Limit Exceeded",
        "RESOURCE_EXHAUSTED",
        { "retry-after": retryAfter, ...fault.headers },
      ),
      ...(fault.delayMs !== undefined ? { delayMs: fault.delayMs } : {}),
      ...(fault.body !== undefined ? { body: fault.body } : {}),
    };
  }
  if (fault.kind === "quotaExceeded") {
    return {
      ...googleApiError(
        fault.status ?? 403,
        "youtube.quota",
        fault.errorCode ?? "quotaExceeded",
        "The request cannot be completed because you have exceeded your quota.",
        "PERMISSION_DENIED",
        fault.headers,
      ),
      ...(fault.delayMs !== undefined ? { delayMs: fault.delayMs } : {}),
      ...(fault.body !== undefined ? { body: fault.body } : {}),
    };
  }
  if (fault.kind === "invalid_grant") {
    return {
      ...oauthError(
        fault.status ?? 400,
        fault.errorCode ?? "invalid_grant",
        "Token has been expired or revoked.",
      ),
      ...(fault.headers !== undefined
        ? { headers: { "content-type": "application/json", ...fault.headers } }
        : {}),
      ...(fault.delayMs !== undefined ? { delayMs: fault.delayMs } : {}),
      ...(fault.body !== undefined ? { body: fault.body } : {}),
    };
  }
  if (fault.kind === "500") {
    return {
      ...googleApiError(
        fault.status ?? 500,
        "global",
        fault.errorCode ?? "backendError",
        "Internal error encountered.",
        "INTERNAL",
        fault.headers,
      ),
      ...(fault.delayMs !== undefined ? { delayMs: fault.delayMs } : {}),
      ...(fault.body !== undefined ? { body: fault.body } : {}),
    };
  }
  if (fault.kind === "timeout") {
    return {
      status: fault.status ?? 504,
      headers: { "content-type": "application/json", ...fault.headers },
      body: fault.body ?? {
        error: {
          code: fault.status ?? 504,
          message: "Deadline exceeded.",
          errors: [
            {
              domain: "global",
              reason: "timeout",
              message: "Deadline exceeded.",
            },
          ],
          status: "DEADLINE_EXCEEDED",
        },
      },
      delayMs: fault.delayMs ?? DEFAULT_TIMEOUT_DELAY_MS,
      errorCode: fault.errorCode ?? "timeout",
    };
  }
  if (fault.kind === "access_denied") {
    const redirectUri = searchParams.get("redirect_uri");
    if (
      (pathname === "/oauth2/auth" || pathname === "/o/oauth2/v2/auth") &&
      redirectUri !== null
    ) {
      try {
        const target = new URL(redirectUri);
        target.searchParams.set("error", "access_denied");
        const state = searchParams.get("state");
        if (state !== null) {
          target.searchParams.set("state", state);
        }
        return {
          status: 302,
          headers: { location: target.toString(), ...fault.headers },
          errorCode: "access_denied",
        };
      } catch {
        // Fall back to direct 403 JSON when redirect_uri is invalid.
      }
    }
    return {
      ...oauthError(
        fault.status ?? 403,
        fault.errorCode ?? "access_denied",
        "The user denied the authorization request.",
      ),
      ...(fault.delayMs !== undefined ? { delayMs: fault.delayMs } : {}),
      ...(fault.body !== undefined ? { body: fault.body } : {}),
    };
  }
  return {
    status: fault.status ?? 500,
    headers: { "content-type": "application/json", ...fault.headers },
    body: fault.body ?? { error: "custom_fault" },
    ...(fault.delayMs !== undefined ? { delayMs: fault.delayMs } : {}),
    errorCode: fault.errorCode ?? "custom_fault",
  };
}

function parseAnalyticsFilters(rawFilters: string | null): {
  videoIds: Set<string> | null;
  country: string | null;
  contentType: string | null;
} {
  if (rawFilters === null || rawFilters.trim() === "") {
    return { videoIds: null, country: null, contentType: null };
  }
  let videoIds: Set<string> | null = null;
  let country: string | null = null;
  let contentType: string | null = null;
  for (const clause of rawFilters.split(";")) {
    const trimmed = clause.trim();
    if (trimmed.startsWith("video==")) {
      const ids = trimmed
        .slice("video==".length)
        .split(",")
        .map((id) => id.trim())
        .filter((id) => id.length > 0);
      videoIds = new Set(ids);
    } else if (trimmed.startsWith("country==")) {
      country = trimmed.slice("country==".length).trim();
    } else if (trimmed.startsWith("creatorContentType==")) {
      contentType = trimmed.slice("creatorContentType==".length).trim();
    }
  }
  return { videoIds, country, contentType };
}

/** Starts an in-memory OAuth + YouTube Data/Analytics double bound exclusively to `127.0.0.1`. */
export async function startSocialApiDouble(
  options: SocialApiDoubleOptions = {},
): Promise<SocialApiDouble> {
  const requestedPort = options.port ?? 0;
  const expectedClientId = options.clientId;
  const expectedClientSecret = options.clientSecret;
  const rotateRefreshToken = options.rotateRefreshToken === true;

  const channels = new Map<string, SeededChannel>();
  const authCodes = new Map<string, IssuedAuthCode>();
  const refreshTokens = new Map<string, TokenFamily>();
  const accessTokens = new Map<string, AccessTokenRecord>();
  const recordedRequests: SocialApiDoubleRequest[] = [];
  const pendingFaults: SocialApiFaultObject[] = [];
  const activeTimers = new Set<ReturnType<typeof setTimeout>>();

  let activeChannelId: string | null = null;
  let channelCounter = 1;
  let quotaUnitsUsed = 0;

  function registerTokenFamily(
    channelId: string | null,
    scopes: readonly string[],
    customAccessToken?: string,
    customRefreshToken?: string,
  ): { accessToken: string; refreshToken: string } {
    const refreshToken =
      customRefreshToken ?? `1//double.${randomUUID().replaceAll("-", "")}`;
    const accessToken =
      customAccessToken ?? `ya29.double.${randomUUID().replaceAll("-", "")}`;
    const family: TokenFamily = {
      refreshToken,
      channelId,
      scopes: [...scopes],
      revoked: false,
    };
    refreshTokens.set(refreshToken, family);
    accessTokens.set(accessToken, {
      token: accessToken,
      family,
      expiresAt: Date.now() + DEFAULT_TOKEN_TTL_SECONDS * 1000,
      revoked: false,
    });
    return { accessToken, refreshToken };
  }

  function mintAccessTokenFromFamily(family: TokenFamily): string {
    const accessToken = `ya29.double.${randomUUID().replaceAll("-", "")}`;
    accessTokens.set(accessToken, {
      token: accessToken,
      family,
      expiresAt: Date.now() + DEFAULT_TOKEN_TTL_SECONDS * 1000,
      revoked: false,
    });
    return accessToken;
  }

  function revokeFamily(family: TokenFamily): void {
    family.revoked = true;
    for (const record of accessTokens.values()) {
      if (record.family === family) {
        record.revoked = true;
      }
    }
  }

  function seedChannel(
    input: SeedSocialChannelInput = {},
  ): SeedSocialChannelResult {
    const suffix = String(channelCounter++);
    const channelId = input.channelId ?? `UC_double_channel_${suffix}`;
    const uploadsPlaylistId =
      input.uploadsPlaylistId ??
      (channelId.startsWith("UC")
        ? `UU${channelId.slice(2)}`
        : `UU_${channelId}`);

    const rawVideos = input.videos ?? [];
    const videos: NormalizedVideo[] = rawVideos.map((video, index) => ({
      id: video.id,
      channelId,
      title: video.title ?? `Video ${video.id}`,
      description: video.description ?? "",
      publishedAt:
        video.publishedAt ??
        new Date(
          Date.UTC(2026, 11, 16, 12, 0, 0) - index * 86_400_000,
        ).toISOString(),
      duration: video.duration ?? "PT8M00S",
      privacyStatus: video.privacyStatus ?? "public",
      categoryId: video.categoryId ?? "22",
      defaultLanguage: video.defaultLanguage,
      viewCount: video.viewCount ?? 0,
      likeCount: video.likeCount ?? 0,
      commentCount: video.commentCount ?? 0,
      commentsDisabled: video.commentsDisabled === true,
      likesHidden: video.likesHidden === true,
      liveStreamingDetails: video.liveStreamingDetails,
      creatorContentType: inferContentFormat(video),
      shares: video.shares ?? 0,
      estimatedMinutesWatched: video.estimatedMinutesWatched ?? 0,
      averageViewDurationSec: video.averageViewDurationSec ?? 0,
      averageViewPercentage: video.averageViewPercentage ?? 0,
    }));

    const publicVideoCount = videos.filter(
      (video) => video.privacyStatus === "public",
    ).length;
    const totalVideoViews = videos.reduce(
      (acc, video) => acc + video.viewCount,
      0,
    );
    const grantedScopes = [...(input.grantedScopes ?? DEFAULT_GRANTED_SCOPES)];

    const seeded: SeededChannel = {
      channelId,
      uploadsPlaylistId,
      title: input.title ?? `Double Channel ${suffix}`,
      description: input.description ?? "",
      customUrl: input.customUrl ?? `@double_channel_${suffix}`,
      publishedAt: input.publishedAt ?? "2022-01-15T10:00:00Z",
      country: input.country,
      accountType: input.accountType ?? "standard",
      studioDelegatedMode: input.studioDelegatedMode ?? "forbidden_403",
      hasChannel: input.hasChannel ?? true,
      subscriberCount: input.subscriberCount ?? 15_400,
      hiddenSubscriberCount: input.hiddenSubscriberCount === true,
      viewCount:
        input.viewCount ?? (totalVideoViews > 0 ? totalVideoViews : 450_000),
      videoCount: input.videoCount ?? publicVideoCount,
      privacyStatus: input.privacyStatus ?? "public",
      grantedScopes,
      videos,
      analytics: {
        daily: [...(input.analytics?.daily ?? [])],
        country: [...(input.analytics?.country ?? [])],
        countryThresholded: input.analytics?.countryThresholded === true,
        ageGender: [...(input.analytics?.ageGender ?? [])],
        ageGenderThresholded: input.analytics?.ageGenderThresholded === true,
        byContentType: { ...(input.analytics?.byContentType ?? {}) },
      },
    };

    channels.set(channelId, seeded);
    if (input.active !== false) {
      activeChannelId = channelId;
    }

    const { accessToken, refreshToken } = registerTokenFamily(
      channelId,
      grantedScopes,
      input.accessToken,
      input.refreshToken,
    );

    return {
      channelId,
      uploadsPlaylistId,
      accessToken,
      refreshToken,
      grantedScopes,
    };
  }

  function issueAuthCode(issueOptions: IssueAuthCodeOptions): { code: string } {
    const code = `4/double.${randomUUID().replaceAll("-", "")}`;
    const channelId =
      issueOptions.channelId === undefined
        ? activeChannelId
        : issueOptions.channelId;
    const channel = channelId === null ? undefined : channels.get(channelId);
    const requestedScopes =
      issueOptions.scopes !== undefined
        ? [...issueOptions.scopes]
        : [...DEFAULT_GRANTED_SCOPES];
    const effectiveScopes =
      channel === undefined
        ? requestedScopes
        : requestedScopes.filter((scope) =>
            channel.grantedScopes.includes(scope),
          );

    authCodes.set(code, {
      code,
      codeChallenge: issueOptions.codeChallenge,
      redirectUri: issueOptions.redirectUri ?? null,
      clientId: issueOptions.clientId ?? null,
      scopes: effectiveScopes,
      channelId,
      used: false,
      expiresAt: Date.now() + (issueOptions.expiresInMs ?? 10 * 60_000),
    });
    return { code };
  }

  function queueFault(...faults: SocialApiFaultInput[]): void {
    for (const fault of faults) {
      pendingFaults.push(normalizeFault(fault));
    }
  }

  function dequeueMatchingFault(
    method: string,
    pathname: string,
  ): SocialApiFaultObject | undefined {
    const index = pendingFaults.findIndex((fault) =>
      faultMatchesRequest(fault, method, pathname),
    );
    if (index === -1) {
      return undefined;
    }
    const [matched] = pendingFaults.splice(index, 1);
    return matched;
  }

  function verifyClientCredentials(
    data: Record<string, unknown>,
  ): DoubleAnswer | null {
    const clientId = stringParam(data, "client_id");
    const clientSecret = stringParam(data, "client_secret");
    if (clientId === null || clientSecret === null) {
      return oauthError(
        400,
        "invalid_request",
        "Missing client_id or client_secret.",
      );
    }
    if (
      (expectedClientId !== undefined && clientId !== expectedClientId) ||
      (expectedClientSecret !== undefined &&
        clientSecret !== expectedClientSecret)
    ) {
      return oauthError(
        401,
        "invalid_client",
        "The OAuth client was not found.",
      );
    }
    return null;
  }

  function handleOAuthAuthorize(searchParams: URLSearchParams): DoubleAnswer {
    const responseType = searchParams.get("response_type");
    const clientId = searchParams.get("client_id");
    const redirectUri = searchParams.get("redirect_uri");
    const codeChallenge = searchParams.get("code_challenge");
    const codeChallengeMethod = searchParams.get("code_challenge_method");
    const state = searchParams.get("state");

    if (
      responseType !== "code" ||
      clientId === null ||
      clientId.length === 0 ||
      redirectUri === null ||
      state === null ||
      state.length === 0
    ) {
      return oauthError(
        400,
        "invalid_request",
        "Missing required OAuth authorization parameters.",
      );
    }
    if (expectedClientId !== undefined && clientId !== expectedClientId) {
      return oauthError(401, "invalid_client", "Unknown client_id.");
    }
    if (
      codeChallenge === null ||
      codeChallenge.length === 0 ||
      codeChallengeMethod !== "S256"
    ) {
      return oauthError(
        400,
        "invalid_request",
        "PKCE S256 code_challenge is required.",
      );
    }

    let parsedRedirect: URL;
    try {
      parsedRedirect = new URL(redirectUri);
      if (
        parsedRedirect.protocol !== "http:" &&
        parsedRedirect.protocol !== "https:"
      ) {
        return oauthError(400, "invalid_request", "Invalid redirect_uri.");
      }
    } catch {
      return oauthError(400, "invalid_request", "Invalid redirect_uri.");
    }

    const loginHint = searchParams.get("login_hint");
    let targetChannelId = activeChannelId;
    if (loginHint !== null && loginHint.length > 0) {
      const matched = [...channels.values()].find(
        (candidate) =>
          candidate.channelId === loginHint ||
          candidate.customUrl === loginHint,
      );
      if (matched !== undefined) {
        targetChannelId = matched.channelId;
      }
    }

    const rawScope = searchParams.get("scope");
    const requestedScopes =
      rawScope !== null && rawScope.trim().length > 0
        ? rawScope.trim().split(/\s+/)
        : [...DEFAULT_GRANTED_SCOPES];

    const { code } = issueAuthCode({
      channelId: targetChannelId,
      codeChallenge,
      redirectUri,
      clientId,
      scopes: requestedScopes,
    });

    parsedRedirect.searchParams.set("code", code);
    parsedRedirect.searchParams.set("state", state);
    return {
      status: 302,
      headers: { location: parsedRedirect.toString() },
      errorCode: null,
    };
  }

  function handleOAuthToken(data: Record<string, unknown>): DoubleAnswer {
    const clientProblem = verifyClientCredentials(data);
    if (clientProblem !== null) {
      return clientProblem;
    }

    const grantType = stringParam(data, "grant_type");
    if (grantType === "authorization_code") {
      const code = stringParam(data, "code");
      const codeVerifier = stringParam(data, "code_verifier");
      if (code === null || codeVerifier === null) {
        return oauthError(
          400,
          "invalid_request",
          "Missing code or code_verifier.",
        );
      }
      const record = authCodes.get(code);
      if (
        record === undefined ||
        record.used ||
        Date.now() > record.expiresAt
      ) {
        return oauthError(
          400,
          "invalid_grant",
          "Invalid, expired, or already redeemed authorization code.",
        );
      }
      if (
        record.clientId !== null &&
        stringParam(data, "client_id") !== record.clientId
      ) {
        return oauthError(
          400,
          "invalid_grant",
          "Authorization code was not issued to this client.",
        );
      }
      const redirectUri = stringParam(data, "redirect_uri");
      if (record.redirectUri !== null && redirectUri !== record.redirectUri) {
        return oauthError(
          400,
          "redirect_uri_mismatch",
          "redirect_uri does not match the authorization request.",
        );
      }
      if (!PKCE_VERIFIER_PATTERN.test(codeVerifier)) {
        return oauthError(
          400,
          "invalid_grant",
          "Malformed PKCE code_verifier.",
        );
      }
      const derivedChallenge = sha256Base64Url(codeVerifier);
      if (!timingSafeEqualUtf8(derivedChallenge, record.codeChallenge)) {
        return oauthError(
          400,
          "invalid_grant",
          "Code verifier does not match code challenge.",
        );
      }

      record.used = true;
      const { accessToken, refreshToken } = registerTokenFamily(
        record.channelId,
        record.scopes,
      );
      return {
        status: 200,
        headers: { "content-type": "application/json" },
        body: {
          access_token: accessToken,
          expires_in: DEFAULT_TOKEN_TTL_SECONDS,
          refresh_token: refreshToken,
          scope: record.scopes.join(" "),
          token_type: "Bearer",
        },
        errorCode: null,
      };
    }

    if (grantType === "refresh_token") {
      const tokenValue = stringParam(data, "refresh_token");
      if (tokenValue === null) {
        return oauthError(400, "invalid_request", "Missing refresh_token.");
      }
      const family = refreshTokens.get(tokenValue);
      if (family === undefined || family.revoked) {
        return oauthError(
          400,
          "invalid_grant",
          "Token has been expired or revoked.",
        );
      }
      const nextAccessToken = mintAccessTokenFromFamily(family);
      let nextRefreshToken: string | undefined;
      if (rotateRefreshToken) {
        family.revoked = true;
        const nextFamily: TokenFamily = {
          refreshToken: `1//double.${randomUUID().replaceAll("-", "")}`,
          channelId: family.channelId,
          scopes: [...family.scopes],
          revoked: false,
        };
        refreshTokens.set(nextFamily.refreshToken, nextFamily);
        // Re-bind the newly minted access token to the non-revoked successor family.
        const mintedRecord = accessTokens.get(nextAccessToken);
        if (mintedRecord !== undefined) {
          mintedRecord.family = nextFamily;
        }
        nextRefreshToken = nextFamily.refreshToken;
      }

      return {
        status: 200,
        headers: { "content-type": "application/json" },
        body: {
          access_token: nextAccessToken,
          expires_in: DEFAULT_TOKEN_TTL_SECONDS,
          ...(nextRefreshToken !== undefined
            ? { refresh_token: nextRefreshToken }
            : {}),
          scope: family.scopes.join(" "),
          token_type: "Bearer",
        },
        errorCode: null,
      };
    }

    return oauthError(400, "unsupported_grant_type", "Unsupported grant_type.");
  }

  function handleOAuthRevoke(
    data: Record<string, unknown>,
    searchParams: URLSearchParams,
  ): DoubleAnswer {
    const tokenValue = stringParam(data, "token") ?? searchParams.get("token");
    if (tokenValue === null || tokenValue.length === 0) {
      return oauthError(400, "invalid_request", "Missing token parameter.");
    }

    const byRefresh = refreshTokens.get(tokenValue);
    if (byRefresh !== undefined && !byRefresh.revoked) {
      revokeFamily(byRefresh);
      return {
        status: 200,
        headers: { "content-type": "application/json" },
        body: {},
        errorCode: null,
      };
    }

    const byAccess = accessTokens.get(tokenValue);
    if (
      byAccess !== undefined &&
      !byAccess.revoked &&
      !byAccess.family.revoked
    ) {
      revokeFamily(byAccess.family);
      return {
        status: 200,
        headers: { "content-type": "application/json" },
        body: {},
        errorCode: null,
      };
    }

    return oauthError(400, "invalid_token", "Invalid Value");
  }

  function authenticateGoogleApi(
    headers: IncomingHttpHeaders,
    requiredScope: string,
  ):
    | { ok: true; record: AccessTokenRecord; channel: SeededChannel | null }
    | { ok: false; answer: DoubleAnswer } {
    const authHeader = headers.authorization;
    if (typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) {
      return {
        ok: false,
        answer: googleApiError(
          401,
          "global",
          "authError",
          "Request had invalid authentication credentials.",
          "UNAUTHENTICATED",
        ),
      };
    }
    const token = authHeader.slice("Bearer ".length).trim();
    const record = accessTokens.get(token);
    if (
      record === undefined ||
      record.revoked ||
      record.family.revoked ||
      Date.now() > record.expiresAt
    ) {
      return {
        ok: false,
        answer: googleApiError(
          401,
          "global",
          "authError",
          "Invalid Credentials",
          "UNAUTHENTICATED",
        ),
      };
    }
    if (!record.family.scopes.includes(requiredScope)) {
      return {
        ok: false,
        answer: googleApiError(
          403,
          "global",
          "insufficientPermissions",
          "Insufficient Permission",
          "PERMISSION_DENIED",
        ),
      };
    }
    const channel =
      record.family.channelId === null
        ? null
        : (channels.get(record.family.channelId) ?? null);
    return { ok: true, record, channel };
  }

  function handleYoutubeChannels(
    headers: IncomingHttpHeaders,
    searchParams: URLSearchParams,
  ): DoubleAnswer {
    const auth = authenticateGoogleApi(headers, YOUTUBE_SCOPE_READONLY);
    if (!auth.ok) {
      return auth.answer;
    }
    const parsedParts = parseParts(
      searchParams.get("part"),
      VALID_CHANNEL_PARTS,
      ["id", "snippet", "contentDetails", "statistics", "status"],
    );
    if (!parsedParts.ok) {
      return parsedParts.answer;
    }
    const mine = searchParams.get("mine");
    const requestedId = searchParams.get("id");
    if (mine !== "true" && requestedId === null) {
      return googleApiError(
        400,
        "youtube.parameter",
        "missingRequiredParameter",
        "No filter selected. Expected mine=true or id.",
        "INVALID_ARGUMENT",
      );
    }

    quotaUnitsUsed += 1;

    const target =
      mine === "true"
        ? auth.channel
        : (channels.get(requestedId ?? "") ?? null);

    if (target !== null && target.accountType === "studio_delegated") {
      if (target.studioDelegatedMode === "empty_items") {
        return {
          status: 200,
          headers: { "content-type": "application/json" },
          body: {
            kind: "youtube#channelListResponse",
            etag: '"double-etag"',
            pageInfo: { totalResults: 0, resultsPerPage: 5 },
            items: [],
          },
          errorCode: null,
        };
      }
      return googleApiError(
        403,
        "youtube.channel",
        "forbidden",
        "The caller does not have permission",
        "PERMISSION_DENIED",
      );
    }

    if (target === null || !target.hasChannel) {
      return {
        status: 200,
        headers: { "content-type": "application/json" },
        body: {
          kind: "youtube#channelListResponse",
          etag: '"double-etag"',
          pageInfo: { totalResults: 0, resultsPerPage: 5 },
          items: [],
        },
        errorCode: null,
      };
    }

    const item: Record<string, unknown> = {
      kind: "youtube#channel",
      etag: '"double-etag"',
      id: target.channelId,
    };
    if (parsedParts.parts.has("snippet")) {
      item.snippet = {
        title: target.title,
        description: target.description,
        customUrl: target.customUrl,
        publishedAt: target.publishedAt,
        ...(target.country !== undefined ? { country: target.country } : {}),
      };
    }
    if (parsedParts.parts.has("contentDetails")) {
      item.contentDetails = {
        relatedPlaylists: {
          uploads: target.uploadsPlaylistId,
        },
      };
    }
    if (parsedParts.parts.has("statistics")) {
      item.statistics = {
        viewCount: String(target.viewCount),
        ...(target.hiddenSubscriberCount
          ? {}
          : { subscriberCount: String(target.subscriberCount) }),
        hiddenSubscriberCount: target.hiddenSubscriberCount,
        videoCount: String(target.videoCount),
      };
    }
    if (parsedParts.parts.has("status")) {
      item.status = {
        privacyStatus: target.privacyStatus,
        isLinked: true,
      };
    }

    return {
      status: 200,
      headers: { "content-type": "application/json" },
      body: {
        kind: "youtube#channelListResponse",
        etag: '"double-etag"',
        pageInfo: { totalResults: 1, resultsPerPage: 5 },
        items: [item],
      },
      errorCode: null,
    };
  }

  function handleYoutubePlaylistItems(
    headers: IncomingHttpHeaders,
    searchParams: URLSearchParams,
  ): DoubleAnswer {
    const auth = authenticateGoogleApi(headers, YOUTUBE_SCOPE_READONLY);
    if (!auth.ok) {
      return auth.answer;
    }
    const parsedParts = parseParts(
      searchParams.get("part"),
      VALID_PLAYLIST_ITEM_PARTS,
      ["snippet", "contentDetails"],
    );
    if (!parsedParts.ok) {
      return parsedParts.answer;
    }
    const playlistId = searchParams.get("playlistId");
    if (playlistId === null || playlistId.length === 0) {
      return googleApiError(
        400,
        "youtube.parameter",
        "missingRequiredParameter",
        "Required parameter: playlistId",
        "INVALID_ARGUMENT",
      );
    }
    const maxResultsRaw = searchParams.get("maxResults");
    const maxResults =
      maxResultsRaw === null ? 50 : Number.parseInt(maxResultsRaw, 10);
    if (
      !Number.isInteger(maxResults) ||
      maxResults < 1 ||
      maxResults > 50 ||
      (maxResultsRaw !== null && String(maxResults) !== maxResultsRaw)
    ) {
      return googleApiError(
        400,
        "youtube.parameter",
        "invalidValue",
        "Invalid maxResults: must be an integer between 1 and 50.",
        "INVALID_ARGUMENT",
      );
    }
    const pageToken = searchParams.get("pageToken");
    let offset = 0;
    if (pageToken !== null) {
      const match = /^page_(\d+)$/.exec(pageToken);
      if (match?.[1] === undefined) {
        return googleApiError(
          400,
          "youtube.parameter",
          "invalidPageToken",
          "Invalid pageToken.",
          "INVALID_ARGUMENT",
        );
      }
      offset = Number.parseInt(match[1], 10);
    }

    if (auth.channel?.accountType === "studio_delegated") {
      return googleApiError(
        403,
        "youtube.playlistItems",
        "forbidden",
        "The caller does not have permission",
        "PERMISSION_DENIED",
      );
    }

    quotaUnitsUsed += 1;

    const owner = [...channels.values()].find(
      (candidate) =>
        candidate.hasChannel && candidate.uploadsPlaylistId === playlistId,
    );
    if (owner === undefined) {
      return googleApiError(
        404,
        "youtube.playlistItem",
        "playlistNotFound",
        "The playlist identified with the request's playlistId parameter cannot be found.",
        "NOT_FOUND",
      );
    }

    const sorted = [...owner.videos].sort((a, b) =>
      b.publishedAt.localeCompare(a.publishedAt),
    );
    const slice = sorted.slice(offset, offset + maxResults);
    const nextOffset = offset + slice.length;
    const nextPageToken =
      nextOffset < sorted.length ? `page_${String(nextOffset)}` : undefined;

    const items = slice.map((video) => {
      const entry: Record<string, unknown> = {
        kind: "youtube#playlistItem",
        etag: '"double-etag"',
        id: `pl_${owner.uploadsPlaylistId}_${video.id}`,
      };
      if (parsedParts.parts.has("contentDetails")) {
        entry.contentDetails = {
          videoId: video.id,
          videoPublishedAt: video.publishedAt,
        };
      }
      if (parsedParts.parts.has("snippet")) {
        entry.snippet = {
          publishedAt: video.publishedAt,
          channelId: owner.channelId,
          title: video.title,
          playlistId: owner.uploadsPlaylistId,
          resourceId: {
            kind: "youtube#video",
            videoId: video.id,
          },
        };
      }
      return entry;
    });

    return {
      status: 200,
      headers: { "content-type": "application/json" },
      body: {
        kind: "youtube#playlistItemListResponse",
        etag: '"double-etag"',
        ...(nextPageToken !== undefined ? { nextPageToken } : {}),
        pageInfo: {
          totalResults: sorted.length,
          resultsPerPage: maxResults,
        },
        items,
      },
      errorCode: null,
    };
  }

  function handleYoutubeVideos(
    headers: IncomingHttpHeaders,
    searchParams: URLSearchParams,
  ): DoubleAnswer {
    const auth = authenticateGoogleApi(headers, YOUTUBE_SCOPE_READONLY);
    if (!auth.ok) {
      return auth.answer;
    }
    const parsedParts = parseParts(
      searchParams.get("part"),
      VALID_VIDEO_PARTS,
      [
        "snippet",
        "contentDetails",
        "statistics",
        "status",
        "liveStreamingDetails",
      ],
    );
    if (!parsedParts.ok) {
      return parsedParts.answer;
    }
    const rawIds = searchParams.get("id");
    if (rawIds === null || rawIds.trim().length === 0) {
      return googleApiError(
        400,
        "youtube.parameter",
        "missingRequiredParameter",
        "Required parameter: id",
        "INVALID_ARGUMENT",
      );
    }
    const ids = rawIds
      .split(",")
      .map((id) => id.trim())
      .filter((id) => id.length > 0);
    if (ids.length === 0) {
      return googleApiError(
        400,
        "youtube.parameter",
        "missingRequiredParameter",
        "Required parameter: id",
        "INVALID_ARGUMENT",
      );
    }
    if (ids.length > 50) {
      return googleApiError(
        400,
        "youtube.video",
        "tooManyIds",
        "The number of video IDs exceeds the maximum allowed (50).",
        "INVALID_ARGUMENT",
      );
    }

    if (auth.channel?.accountType === "studio_delegated") {
      return googleApiError(
        403,
        "youtube.video",
        "forbidden",
        "The caller does not have permission",
        "PERMISSION_DENIED",
      );
    }

    quotaUnitsUsed += 1;

    const visibleVideos = new Map<string, NormalizedVideo>();
    for (const candidate of channels.values()) {
      for (const video of candidate.videos) {
        if (
          video.privacyStatus === "public" ||
          candidate.channelId === auth.channel?.channelId
        ) {
          visibleVideos.set(video.id, video);
        }
      }
    }

    const items: Record<string, unknown>[] = [];
    for (const videoId of ids) {
      const video = visibleVideos.get(videoId);
      if (video === undefined) {
        continue;
      }
      const item: Record<string, unknown> = {
        kind: "youtube#video",
        etag: '"double-etag"',
        id: video.id,
      };
      if (parsedParts.parts.has("snippet")) {
        item.snippet = {
          publishedAt: video.publishedAt,
          channelId: video.channelId,
          title: video.title,
          description: video.description,
          categoryId: video.categoryId,
          ...(video.defaultLanguage !== undefined
            ? { defaultLanguage: video.defaultLanguage }
            : {}),
        };
      }
      if (parsedParts.parts.has("contentDetails")) {
        item.contentDetails = {
          duration: video.duration,
        };
      }
      if (parsedParts.parts.has("status")) {
        item.status = {
          privacyStatus: video.privacyStatus,
          uploadStatus: "processed",
        };
      }
      if (parsedParts.parts.has("statistics")) {
        item.statistics = {
          viewCount: String(video.viewCount),
          ...(video.likesHidden ? {} : { likeCount: String(video.likeCount) }),
          ...(video.commentsDisabled
            ? {}
            : { commentCount: String(video.commentCount) }),
        };
      }
      if (
        parsedParts.parts.has("liveStreamingDetails") &&
        video.liveStreamingDetails !== undefined
      ) {
        item.liveStreamingDetails = video.liveStreamingDetails;
      }
      items.push(item);
    }

    return {
      status: 200,
      headers: { "content-type": "application/json" },
      body: {
        kind: "youtube#videoListResponse",
        etag: '"double-etag"',
        pageInfo: {
          totalResults: items.length,
          resultsPerPage: items.length,
        },
        items,
      },
      errorCode: null,
    };
  }

  function handleYoutubeAnalyticsReports(
    headers: IncomingHttpHeaders,
    searchParams: URLSearchParams,
  ): DoubleAnswer {
    const auth = authenticateGoogleApi(
      headers,
      YOUTUBE_SCOPE_ANALYTICS_READONLY,
    );
    if (!auth.ok) {
      return auth.answer;
    }
    if (auth.channel?.accountType === "studio_delegated") {
      return googleApiError(
        403,
        "youtubeAnalytics",
        "forbidden",
        "The caller does not have permission",
        "PERMISSION_DENIED",
      );
    }

    const idsParam = searchParams.get("ids");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const rawMetrics = searchParams.get("metrics");
    if (
      idsParam === null ||
      startDate === null ||
      endDate === null ||
      rawMetrics === null ||
      rawMetrics.trim().length === 0
    ) {
      return googleApiError(
        400,
        "youtubeAnalytics",
        "missingRequiredParameter",
        "Required parameters: ids, startDate, endDate, metrics.",
        "INVALID_ARGUMENT",
      );
    }
    if (
      !ISO_DATE_PATTERN.test(startDate) ||
      !ISO_DATE_PATTERN.test(endDate) ||
      startDate > endDate
    ) {
      return googleApiError(
        400,
        "youtubeAnalytics",
        "invalidQuery",
        "Invalid startDate or endDate.",
        "INVALID_ARGUMENT",
      );
    }
    if (
      auth.channel === null ||
      (idsParam !== "channel==MINE" &&
        idsParam !== `channel==${auth.channel.channelId}`)
    ) {
      return googleApiError(
        403,
        "youtubeAnalytics",
        "forbidden",
        "Caller is not authorized for the requested channel ids.",
        "PERMISSION_DENIED",
      );
    }

    const metrics = rawMetrics
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
    for (const metric of metrics) {
      if (!VALID_ANALYTICS_METRICS.has(metric)) {
        return googleApiError(
          400,
          "youtubeAnalytics",
          "invalidQuery",
          `Unknown metric: ${metric}`,
          "INVALID_ARGUMENT",
        );
      }
    }

    const rawDimensions = searchParams.get("dimensions");
    const dimensions =
      rawDimensions === null || rawDimensions.trim().length === 0
        ? []
        : rawDimensions
            .split(",")
            .map((item) => item.trim())
            .filter((item) => item.length > 0);
    for (const dim of dimensions) {
      if (!VALID_ANALYTICS_DIMENSIONS.has(dim)) {
        return googleApiError(
          400,
          "youtubeAnalytics",
          "invalidQuery",
          `Unknown dimension: ${dim}`,
          "INVALID_ARGUMENT",
        );
      }
    }

    const dimSet = new Set(dimensions);
    const hasDemographicAgeOrGender =
      dimSet.has("ageGroup") || dimSet.has("gender");
    if (
      hasDemographicAgeOrGender &&
      metrics.some((metric) => metric !== "viewerPercentage")
    ) {
      return googleApiError(
        400,
        "youtubeAnalytics",
        "invalidQuery",
        "ageGroup and gender dimensions are only supported with viewerPercentage metric.",
        "INVALID_ARGUMENT",
      );
    }
    if (metrics.includes("viewerPercentage") && !hasDemographicAgeOrGender) {
      return googleApiError(
        400,
        "youtubeAnalytics",
        "invalidQuery",
        "viewerPercentage metric requires ageGroup or gender dimension.",
        "INVALID_ARGUMENT",
      );
    }
    if (
      dimSet.has("creatorContentType") &&
      (dimSet.has("country") || hasDemographicAgeOrGender)
    ) {
      return googleApiError(
        400,
        "youtubeAnalytics",
        "invalidQuery",
        "creatorContentType cannot be combined with demographic dimensions.",
        "INVALID_ARGUMENT",
      );
    }
    if (dimSet.has("country") && hasDemographicAgeOrGender) {
      return googleApiError(
        400,
        "youtubeAnalytics",
        "invalidQuery",
        "country dimension cannot be combined with ageGroup or gender.",
        "INVALID_ARGUMENT",
      );
    }

    const columnHeaders = [
      ...dimensions.map((name) => ({
        name,
        columnType: "DIMENSION",
        dataType: "STRING",
      })),
      ...metrics.map((name) => ({
        name,
        columnType: "METRIC",
        dataType: FLOAT_ANALYTICS_METRICS.has(name) ? "FLOAT" : "INTEGER",
      })),
    ];

    const channel = auth.channel;
    const filters = parseAnalyticsFilters(searchParams.get("filters"));
    const rows: (string | number)[][] = [];

    if (dimSet.has("country")) {
      if (!channel.analytics.countryThresholded) {
        for (const row of channel.analytics.country) {
          if (filters.country !== null && row.country !== filters.country) {
            continue;
          }
          rows.push([
            row.country,
            ...metrics.map((metric) => (metric === "views" ? row.views : 0)),
          ]);
        }
      }
    } else if (hasDemographicAgeOrGender) {
      if (!channel.analytics.ageGenderThresholded) {
        if (dimSet.has("ageGroup") && dimSet.has("gender")) {
          for (const row of channel.analytics.ageGender) {
            rows.push([
              ...dimensions.map((dim) =>
                dim === "ageGroup" ? row.ageGroup : row.gender,
              ),
              ...metrics.map(() => row.viewerPercentage),
            ]);
          }
        } else if (dimSet.has("ageGroup")) {
          const grouped = new Map<string, number>();
          for (const row of channel.analytics.ageGender) {
            grouped.set(
              row.ageGroup,
              (grouped.get(row.ageGroup) ?? 0) + row.viewerPercentage,
            );
          }
          for (const [ageGroup, pct] of grouped.entries()) {
            rows.push([ageGroup, ...metrics.map(() => Number(pct.toFixed(2)))]);
          }
        } else {
          const grouped = new Map<string, number>();
          for (const row of channel.analytics.ageGender) {
            grouped.set(
              row.gender,
              (grouped.get(row.gender) ?? 0) + row.viewerPercentage,
            );
          }
          for (const [gender, pct] of grouped.entries()) {
            rows.push([gender, ...metrics.map(() => Number(pct.toFixed(2)))]);
          }
        }
      }
    } else if (dimSet.has("video")) {
      const matchingVideos = channel.videos.filter(
        (video) =>
          (filters.videoIds === null || filters.videoIds.has(video.id)) &&
          (filters.contentType === null ||
            video.creatorContentType === filters.contentType),
      );
      for (const video of matchingVideos) {
        const dimValues = dimensions.map((dim) => {
          if (dim === "video") return video.id;
          if (dim === "creatorContentType") return video.creatorContentType;
          return video.publishedAt.slice(0, 10);
        });
        const metricValues = metrics.map((metric) =>
          videoMetricValue(video, metric),
        );
        rows.push([...dimValues, ...metricValues]);
      }
    } else if (dimSet.has("creatorContentType")) {
      const formats: SocialApiVideoFormat[] = [
        "VIDEO_ON_DEMAND",
        "SHORTS",
        "LIVE_STREAM",
      ];
      for (const format of formats) {
        if (filters.contentType !== null && filters.contentType !== format) {
          continue;
        }
        const override = channel.analytics.byContentType[format];
        if (override !== undefined) {
          rows.push([
            format,
            ...metrics.map((metric) =>
              contentTypeMetricValue(override, metric),
            ),
          ]);
          continue;
        }
        const matchingVideos = channel.videos.filter(
          (video) =>
            video.creatorContentType === format &&
            (filters.videoIds === null || filters.videoIds.has(video.id)),
        );
        if (matchingVideos.length === 0) {
          continue;
        }
        rows.push([
          format,
          ...metrics.map((metric) =>
            aggregateVideoMetric(matchingVideos, metric),
          ),
        ]);
      }
    } else if (dimSet.has("day")) {
      for (const row of channel.analytics.daily) {
        if (row.day < startDate || row.day > endDate) {
          continue;
        }
        rows.push([
          row.day,
          ...metrics.map((metric) => dailyMetricValue(row, metric)),
        ]);
      }
    } else {
      const matchingDaily = channel.analytics.daily.filter(
        (row) => row.day >= startDate && row.day <= endDate,
      );
      if (matchingDaily.length > 0) {
        rows.push(
          metrics.map((metric) => aggregateDailyMetric(matchingDaily, metric)),
        );
      } else if (channel.videos.length > 0) {
        rows.push(
          metrics.map((metric) => aggregateVideoMetric(channel.videos, metric)),
        );
      }
    }

    return {
      status: 200,
      headers: { "content-type": "application/json" },
      body: {
        kind: "youtubeAnalytics#resultTable",
        columnHeaders,
        rows,
      },
      errorCode: null,
    };
  }

  function state(): SocialApiDoubleState {
    return {
      ok: true,
      baseUrl: `http://${SOCIAL_API_DOUBLE_HOST}:${boundPort}`,
      port: boundPort,
      channelCount: channels.size,
      channelIds: [...channels.keys()],
      activeChannelId,
      requestCount: recordedRequests.length,
      queuedFaultCount: pendingFaults.length,
      quotaUnitsUsed,
      requests: recordedRequests.map((entry) => ({
        method: entry.method,
        path: entry.path,
        pathname: entry.pathname,
        answeredStatus: entry.answeredStatus,
        errorCode: entry.errorCode,
      })),
    };
  }

  function clearTimers(): void {
    for (const timer of activeTimers) {
      clearTimeout(timer);
    }
    activeTimers.clear();
  }

  function reset(): void {
    clearTimers();
    channels.clear();
    authCodes.clear();
    refreshTokens.clear();
    accessTokens.clear();
    recordedRequests.length = 0;
    pendingFaults.length = 0;
    activeChannelId = null;
    channelCounter = 1;
    quotaUnitsUsed = 0;
  }

  const server: Server = createServer((request, response) => {
    void (async () => {
      try {
        const method = (request.method ?? "GET").toUpperCase();
        const rawUrl = request.url ?? "/";
        const parsedUrl = new URL(rawUrl, "http://double.invalid");
        const pathname = parsedUrl.pathname;

        if (method === "GET" && pathname === "/_double/state") {
          response.writeHead(200, { "content-type": "application/json" });
          response.end(JSON.stringify(state()));
          return;
        }

        if (method === "POST" && pathname === "/_double/reset") {
          reset();
          response.writeHead(200, { "content-type": "application/json" });
          response.end(JSON.stringify({ ok: true }));
          return;
        }

        if (method === "POST" && pathname === "/_double/seed") {
          const raw = await readRawBody(
            request,
            SOCIAL_API_DOUBLE_MAX_BODY_BYTES,
          );
          const rawText = Buffer.from(raw).toString("utf8");
          let parsed: unknown;
          try {
            parsed = rawText.length === 0 ? {} : JSON.parse(rawText);
          } catch {
            response.writeHead(400, { "content-type": "application/json" });
            response.end(
              JSON.stringify({ ok: false, error: "invalid_seed_payload" }),
            );
            return;
          }
          if (!isPlainObject(parsed)) {
            response.writeHead(400, { "content-type": "application/json" });
            response.end(
              JSON.stringify({ ok: false, error: "invalid_seed_payload" }),
            );
            return;
          }
          const result = seedChannel(parsed as SeedSocialChannelInput);
          response.writeHead(200, { "content-type": "application/json" });
          response.end(JSON.stringify({ ok: true, ...result }));
          return;
        }

        if (method === "POST" && pathname === "/_double/fault") {
          const raw = await readRawBody(
            request,
            SOCIAL_API_DOUBLE_MAX_BODY_BYTES,
          );
          const rawText = Buffer.from(raw).toString("utf8");
          let parsed: unknown;
          try {
            parsed = JSON.parse(rawText);
          } catch {
            response.writeHead(400, { "content-type": "application/json" });
            response.end(
              JSON.stringify({ ok: false, error: "invalid_fault_payload" }),
            );
            return;
          }
          const faultInputs: SocialApiFaultInput[] = [];
          if (isPlainObject(parsed) && Array.isArray(parsed.faults)) {
            for (const entry of parsed.faults) {
              if (!isValidFaultInput(entry)) {
                response.writeHead(400, {
                  "content-type": "application/json",
                });
                response.end(
                  JSON.stringify({ ok: false, error: "invalid_fault_payload" }),
                );
                return;
              }
              faultInputs.push(entry);
            }
          } else if (isValidFaultInput(parsed)) {
            faultInputs.push(parsed);
          } else {
            response.writeHead(400, { "content-type": "application/json" });
            response.end(
              JSON.stringify({ ok: false, error: "invalid_fault_payload" }),
            );
            return;
          }
          queueFault(...faultInputs);
          response.writeHead(200, { "content-type": "application/json" });
          response.end(
            JSON.stringify({
              ok: true,
              queuedFaultCount: pendingFaults.length,
            }),
          );
          return;
        }

        const rawBytes = await readRawBody(
          request,
          SOCIAL_API_DOUBLE_MAX_BODY_BYTES,
        );
        const rawBody = Buffer.from(rawBytes).toString("utf8");
        const bodyParsed = parseBodyByContentType(
          rawBody,
          request.headers["content-type"],
        );

        const matchedFault = dequeueMatchingFault(method, pathname);
        let answer: DoubleAnswer;
        if (matchedFault !== undefined) {
          answer = answerForFault(
            matchedFault,
            pathname,
            parsedUrl.searchParams,
          );
        } else if (!bodyParsed.ok) {
          answer = oauthError(
            400,
            "invalid_request",
            "Malformed request body.",
          );
        } else if (
          method === "GET" &&
          (pathname === "/oauth2/auth" || pathname === "/o/oauth2/v2/auth")
        ) {
          answer = handleOAuthAuthorize(parsedUrl.searchParams);
        } else if (method === "POST" && pathname === "/oauth2/token") {
          answer = handleOAuthToken(bodyParsed.data);
        } else if (method === "POST" && pathname === "/oauth2/revoke") {
          answer = handleOAuthRevoke(bodyParsed.data, parsedUrl.searchParams);
        } else if (method === "GET" && pathname === "/youtube/v3/channels") {
          answer = handleYoutubeChannels(
            request.headers,
            parsedUrl.searchParams,
          );
        } else if (
          method === "GET" &&
          pathname === "/youtube/v3/playlistItems"
        ) {
          answer = handleYoutubePlaylistItems(
            request.headers,
            parsedUrl.searchParams,
          );
        } else if (method === "GET" && pathname === "/youtube/v3/videos") {
          answer = handleYoutubeVideos(request.headers, parsedUrl.searchParams);
        } else if (method === "GET" && pathname === "/youtube/v2/reports") {
          answer = handleYoutubeAnalyticsReports(
            request.headers,
            parsedUrl.searchParams,
          );
        } else {
          answer = googleApiError(
            404,
            "global",
            "notFound",
            `Unknown path: ${pathname}`,
            "NOT_FOUND",
          );
        }

        recordedRequests.push({
          method,
          path: rawUrl,
          pathname,
          query: queryRecordOf(parsedUrl.searchParams),
          headers: request.headers,
          body: bodyParsed.ok ? bodyParsed.parsed : rawBody,
          rawBody,
          answeredStatus: answer.destroy === true ? 0 : answer.status,
          errorCode: answer.errorCode,
        });

        const send = () => {
          if (
            request.socket.destroyed ||
            response.destroyed ||
            response.writableEnded
          ) {
            return;
          }
          if (answer.destroy === true) {
            request.socket.destroy();
            return;
          }
          response.writeHead(answer.status, answer.headers ?? {});
          if (answer.body === undefined) {
            response.end();
            return;
          }
          response.end(
            typeof answer.body === "string"
              ? answer.body
              : JSON.stringify(answer.body),
          );
        };

        const delayMs = answer.delayMs ?? 0;
        if (delayMs > 0) {
          const timer = setTimeout(() => {
            activeTimers.delete(timer);
            send();
          }, delayMs);
          activeTimers.add(timer);
          response.once("close", () => {
            if (!response.writableEnded) {
              clearTimeout(timer);
              activeTimers.delete(timer);
            }
          });
        } else {
          send();
        }
      } catch (error) {
        if (
          !response.headersSent &&
          !response.writableEnded &&
          !response.destroyed
        ) {
          if (error instanceof PayloadTooLargeError) {
            request.resume();
            response.writeHead(413, {
              "content-type": "application/json",
              connection: "close",
            });
            response.end(
              JSON.stringify({
                error: {
                  code: 413,
                  message: "Request entity too large.",
                  status: "FAILED_PRECONDITION",
                },
              }),
            );
            return;
          }
          response.writeHead(400, {
            "content-type": "application/json",
            connection: "close",
          });
          response.end(
            JSON.stringify({
              error: {
                code: 400,
                message: "The request body could not be read.",
                status: "INVALID_ARGUMENT",
              },
            }),
          );
        }
      }
    })();
  });

  await new Promise<void>((resolve) => {
    server.listen(requestedPort, SOCIAL_API_DOUBLE_HOST, resolve);
  });
  const { port: boundPort } = server.address() as AddressInfo;

  return {
    baseUrl: `http://${SOCIAL_API_DOUBLE_HOST}:${boundPort}`,
    port: boundPort,
    seedChannel,
    issueAuthCode,
    queueFault,
    requests() {
      return [...recordedRequests];
    },
    state,
    reset,
    close() {
      clearTimers();
      return new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      });
    },
  };
}

function videoMetricValue(video: NormalizedVideo, metric: string): number {
  switch (metric) {
    case "views":
      return video.viewCount;
    case "likes":
      return video.likeCount;
    case "comments":
      return video.commentCount;
    case "shares":
      return video.shares;
    case "estimatedMinutesWatched":
      return video.estimatedMinutesWatched;
    case "averageViewDuration":
      return video.averageViewDurationSec;
    case "averageViewPercentage":
      return video.averageViewPercentage;
    default:
      return 0;
  }
}

function aggregateVideoMetric(
  videos: readonly NormalizedVideo[],
  metric: string,
): number {
  if (videos.length === 0) {
    return 0;
  }
  if (metric === "averageViewDuration" || metric === "averageViewPercentage") {
    const sum = videos.reduce(
      (acc, video) => acc + videoMetricValue(video, metric),
      0,
    );
    return Number((sum / videos.length).toFixed(2));
  }
  return videos.reduce(
    (acc, video) => acc + videoMetricValue(video, metric),
    0,
  );
}

function contentTypeMetricValue(
  row: SeedSocialContentTypeMetrics,
  metric: string,
): number {
  switch (metric) {
    case "views":
      return row.views;
    case "likes":
      return row.likes ?? 0;
    case "comments":
      return row.comments ?? 0;
    case "shares":
      return row.shares ?? 0;
    case "estimatedMinutesWatched":
      return row.estimatedMinutesWatched ?? 0;
    case "averageViewDuration":
      return row.averageViewDuration ?? 0;
    case "averageViewPercentage":
      return row.averageViewPercentage ?? 0;
    case "subscribersGained":
      return row.subscribersGained ?? 0;
    case "subscribersLost":
      return row.subscribersLost ?? 0;
    default:
      return 0;
  }
}

function dailyMetricValue(row: SeedSocialDailyRow, metric: string): number {
  switch (metric) {
    case "views":
      return row.views;
    case "likes":
      return row.likes ?? 0;
    case "comments":
      return row.comments ?? 0;
    case "shares":
      return row.shares ?? 0;
    case "estimatedMinutesWatched":
      return row.estimatedMinutesWatched ?? 0;
    case "averageViewDuration":
      return row.averageViewDuration ?? 0;
    case "averageViewPercentage":
      return row.averageViewPercentage ?? 0;
    case "subscribersGained":
      return row.subscribersGained ?? 0;
    case "subscribersLost":
      return row.subscribersLost ?? 0;
    default:
      return 0;
  }
}

function aggregateDailyMetric(
  rows: readonly SeedSocialDailyRow[],
  metric: string,
): number {
  if (rows.length === 0) {
    return 0;
  }
  if (metric === "averageViewDuration" || metric === "averageViewPercentage") {
    const sum = rows.reduce(
      (acc, row) => acc + dailyMetricValue(row, metric),
      0,
    );
    return Number((sum / rows.length).toFixed(2));
  }
  return rows.reduce((acc, row) => acc + dailyMetricValue(row, metric), 0);
}
