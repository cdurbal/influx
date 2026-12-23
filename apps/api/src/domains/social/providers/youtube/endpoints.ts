// Closed Google endpoint map and read-only scope constants for the YouTube connector
// (docs/social-apis/06-etude-technique-youtube.md §1.1–1.2, RG-SA03, D124; sac fiche invariants 1–2).
// - Official mode: only the four Google origins below are ever reachable through boundedFetch.
// - Override mode (`YOUTUBE_API_BASE_URL`, local double only): that single origin serves every route
//   and no Google origin stays allow-listed.

/** YouTube Data API version declared by the connector. */
export const YOUTUBE_API_VERSION = "v3";

/** Required read-only scope: channel ownership, uploads and public counters (06 §1.2). */
export const YOUTUBE_SCOPE_READONLY =
  "https://www.googleapis.com/auth/youtube.readonly";

/** Default read-only Analytics scope; absent from the grant means `partial_scopes` (06 §1.2). */
export const YOUTUBE_SCOPE_ANALYTICS_READONLY =
  "https://www.googleapis.com/auth/yt-analytics.readonly";

/** Scopes the connection cannot work without (RG-SA03). */
export const YOUTUBE_REQUIRED_SCOPES: readonly string[] = Object.freeze([
  YOUTUBE_SCOPE_READONLY,
]);

/** Scopes requested by default on top of the required ones (06 §1.2). */
export const YOUTUBE_DEFAULT_SCOPES: readonly string[] = Object.freeze([
  YOUTUBE_SCOPE_ANALYTICS_READONLY,
]);

/** The only scopes the connector may ever request, in request order (06 §1.2). */
export const YOUTUBE_ALLOWED_SCOPES: readonly string[] = Object.freeze([
  YOUTUBE_SCOPE_READONLY,
  YOUTUBE_SCOPE_ANALYTICS_READONLY,
]);

/** Scopes that are never requested: write access and AdSense revenue (06 §1.2). */
export const YOUTUBE_FORBIDDEN_SCOPES: readonly string[] = Object.freeze([
  "https://www.googleapis.com/auth/youtube",
  "https://www.googleapis.com/auth/youtube.force-ssl",
  "https://www.googleapis.com/auth/youtube.upload",
  "https://www.googleapis.com/auth/yt-analytics-monetary.readonly",
]);

/** Official Google origins, closed list (06 §1.1, D124). */
export const GOOGLE_OFFICIAL_ORIGINS = Object.freeze({
  accounts: "https://accounts.google.com",
  oauth: "https://oauth2.googleapis.com",
  dataApi: "https://www.googleapis.com",
  analyticsApi: "https://youtubeanalytics.googleapis.com",
});

/** Public channel page origin used to build the stored canonical profile URL. */
export const YOUTUBE_PUBLIC_CHANNEL_URL_PREFIX =
  "https://www.youtube.com/channel/";

const AUTHORIZATION_PATH = "/o/oauth2/v2/auth";
const OVERRIDE_TOKEN_PATH = "/oauth2/token";
const OVERRIDE_REVOCATION_PATH = "/oauth2/revoke";
const DATA_API_PATH = "/youtube/v3";
const OVERRIDE_ANALYTICS_REPORTS_PATH = "/youtube/v2/reports";

/** Resolved endpoint set used by every YouTube client (auth, Data v3, Analytics v2). */
export type YouTubeEndpoints = {
  readonly authorizationUrl: string;
  readonly tokenUrl: string;
  readonly revocationUrl: string;
  /** Base URL of Data API v3 resources, without trailing slash (`…/youtube/v3`). */
  readonly dataApiBaseUrl: string;
  readonly analyticsReportsUrl: string;
  /** Exact origins handed to boundedFetch as its allow-list. */
  readonly allowedOrigins: readonly string[];
  readonly usesOverride: boolean;
};

const OFFICIAL_ENDPOINTS: YouTubeEndpoints = Object.freeze({
  authorizationUrl: `${GOOGLE_OFFICIAL_ORIGINS.accounts}${AUTHORIZATION_PATH}`,
  tokenUrl: `${GOOGLE_OFFICIAL_ORIGINS.oauth}/token`,
  revocationUrl: `${GOOGLE_OFFICIAL_ORIGINS.oauth}/revoke`,
  dataApiBaseUrl: `${GOOGLE_OFFICIAL_ORIGINS.dataApi}${DATA_API_PATH}`,
  analyticsReportsUrl: `${GOOGLE_OFFICIAL_ORIGINS.analyticsApi}/v2/reports`,
  allowedOrigins: Object.freeze([
    GOOGLE_OFFICIAL_ORIGINS.accounts,
    GOOGLE_OFFICIAL_ORIGINS.oauth,
    GOOGLE_OFFICIAL_ORIGINS.dataApi,
    GOOGLE_OFFICIAL_ORIGINS.analyticsApi,
  ]),
  usesOverride: false,
});

function parseOverrideOrigin(apiBaseUrl: string): string {
  let url: URL;
  try {
    url = new URL(apiBaseUrl);
  } catch {
    throw new Error("YouTube apiBaseUrl must be an http(s) origin");
  }
  const isOriginOnly =
    (url.protocol === "http:" || url.protocol === "https:") &&
    url.username === "" &&
    url.password === "" &&
    (url.pathname === "/" || url.pathname === "") &&
    url.search === "" &&
    url.hash === "";
  if (!isOriginOnly) {
    throw new Error("YouTube apiBaseUrl must be an http(s) origin");
  }
  return url.origin;
}

/**
 * Resolves the endpoint set: official Google origins when `apiBaseUrl` is null, otherwise that one
 * origin alone for every route (the local social API double).
 */
export function resolveYouTubeEndpoints(
  apiBaseUrl: string | null,
): YouTubeEndpoints {
  if (apiBaseUrl === null) {
    return OFFICIAL_ENDPOINTS;
  }
  const origin = parseOverrideOrigin(apiBaseUrl);
  return Object.freeze({
    authorizationUrl: `${origin}${AUTHORIZATION_PATH}`,
    tokenUrl: `${origin}${OVERRIDE_TOKEN_PATH}`,
    revocationUrl: `${origin}${OVERRIDE_REVOCATION_PATH}`,
    dataApiBaseUrl: `${origin}${DATA_API_PATH}`,
    analyticsReportsUrl: `${origin}${OVERRIDE_ANALYTICS_REPORTS_PATH}`,
    allowedOrigins: Object.freeze([origin]),
    usesOverride: true,
  });
}

/**
 * Keeps only allow-listed scopes, always includes the required ones, and returns them in the closed
 * request order. A forbidden or unknown scope can never reach the authorization URL.
 */
export function sanitizeRequestedYouTubeScopes(
  requestedScopes: readonly string[],
): string[] {
  const requested = new Set(requestedScopes.map((scope) => scope.trim()));
  for (const scope of YOUTUBE_REQUIRED_SCOPES) {
    requested.add(scope);
  }
  return YOUTUBE_ALLOWED_SCOPES.filter((scope) => requested.has(scope));
}
