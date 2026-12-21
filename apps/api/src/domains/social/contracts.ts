// Capability-split connector contracts and normalized payloads for social OAuth and sync
// (docs/social-apis/02-architecture-socle-et-connecteurs.md §2.1–2.2, 03 RG-SA30..35, 0414/0415).
// Pure TypeScript types (erasable syntax only for Node >= 24.12, zero runtime dependencies).
import type {
  MetricAvailability,
  NormalizedContentFormat,
  SocialExternalAccountType,
  SocialNetworkCode,
  SocialProviderCapabilities,
} from "@influx/contracts/social";
import type { ProviderError } from "./errors.ts";

export type {
  MetricAvailability,
  NormalizedContentFormat,
  SocialExternalAccountType,
  SocialNetworkCode,
  SocialProviderCapabilities,
};

/** Closed origin provenance stored on snapshots (03 RG-SA31, 0414). */
export const SOCIAL_METRIC_PROVENANCES = [
  "official_api_data",
  "official_api_analytics",
  "agent_observed",
  "declared",
] as const;
export type SocialMetricProvenance = (typeof SOCIAL_METRIC_PROVENANCES)[number];

/** Closed format classification method stored on social.content_items (0414). */
export const CONTENT_FORMAT_DETECTION_METHODS = [
  "api_native",
  "duration_heuristic",
  "unknown",
] as const;
export type ContentFormatDetectionMethod =
  (typeof CONTENT_FORMAT_DETECTION_METHODS)[number];

/** Closed demographic dimensions stored in social.audience_demographics_snapshots (0414). */
export const DEMOGRAPHIC_DIMENSIONS = [
  "country",
  "age",
  "gender",
  "other",
] as const;
export type DemographicDimension = (typeof DEMOGRAPHIC_DIMENSIONS)[number];

/** Discriminated result returned by all connector operations, never throwing raw HTTP/provider faults. */
export type ProviderResult<T> =
  | {
      readonly ok: true;
      readonly value: T;
      readonly quotaUnitsSpent?: number;
    }
  | {
      readonly ok: false;
      readonly error: ProviderError;
      readonly quotaUnitsSpent?: number;
    };

/** Token payload returned by OAuth code exchange or token refresh (encrypted immediately before storage). */
export type OAuthTokenSet = {
  readonly accessToken: string;
  readonly refreshToken: string | null;
  readonly accessTokenExpiresAt: Date | null;
  readonly refreshTokenExpiresAt: Date | null;
  readonly grantedScopes: readonly string[];
  readonly tokenType: string | null;
};

/** Canonical external account identity proving cryptographic ownership (03 RG-SA07..09, 0415). */
export type ConnectedExternalIdentity = {
  readonly externalAccountId: string;
  readonly externalHandle: string | null;
  readonly externalDisplayName: string | null;
  readonly externalProfileUrl: string | null;
  readonly externalAccountType: SocialExternalAccountType;
};

/** Normalized account snapshot aligned with social.account_snapshots and persist_sync_snapshots (0415). */
export type NormalizedAccountMetricsSnapshot = {
  readonly provenance: SocialMetricProvenance;
  readonly collectedAt: string;
  readonly periodStartDate: string | null;
  readonly periodEndDate: string | null;
  readonly isInstantaneous: boolean;
  readonly followersCount: number | null;
  readonly followersAvailability: MetricAvailability;
  readonly followersIsRounded: boolean;
  readonly totalViews: number | null;
  readonly totalContentCount: number | null;
  readonly postsLast30Days: number | null;
  readonly avgCommentsLast12: number | null;
  readonly periodViews: number | null;
  readonly periodReach: number | null;
  readonly periodImpressions: number | null;
  readonly periodLikes: number | null;
  readonly periodComments: number | null;
  readonly periodShares: number | null;
  readonly periodSaves: number | null;
  readonly avgViewDurationSec: number | null;
  readonly avgViewPercentageBp: number | null;
  readonly metricAvailability: Readonly<Record<string, MetricAvailability>>;
  readonly platformExtras: Readonly<Record<string, unknown>>;
};

/** Per-content normalized metric snapshot aligned with social.content_metric_snapshots (0415). */
export type NormalizedContentItemMetrics = {
  readonly provenance: SocialMetricProvenance;
  readonly collectedAt: string;
  readonly views: number | null;
  readonly reach: number | null;
  readonly impressions: number | null;
  readonly likes: number | null;
  readonly comments: number | null;
  readonly shares: number | null;
  readonly saves: number | null;
  readonly avgViewDurationSec: number | null;
  readonly avgViewPercentageBp: number | null;
  readonly metricAvailability: Readonly<Record<string, MetricAvailability>>;
  readonly platformExtras: Readonly<Record<string, unknown>>;
};

/** Minimized content catalog entry without title or description (03 RG-SA32, 0414). */
export type NormalizedContentItem = {
  readonly externalContentId: string;
  readonly contentFormat: NormalizedContentFormat;
  readonly formatDetectionMethod: ContentFormatDetectionMethod;
  readonly publishedAt: string;
  readonly durationSeconds: number | null;
  readonly isLiveOrigin: boolean;
  readonly isPublic: boolean;
  readonly isExcludedFromScoring: boolean;
  readonly metrics: NormalizedContentItemMetrics | null;
};

/** Batch of normalized recent content items fetched during a sync run. */
export type NormalizedContentBatch = {
  readonly collectedAt: string;
  readonly items: readonly NormalizedContentItem[];
  readonly truncated: boolean;
  readonly nextPageToken: string | null;
};

/** Single demographic bucket with share encoded in integer basis points (0..10000). */
export type NormalizedDemographicBucket = {
  readonly code: string;
  readonly shareBp: number;
};

/** Normalized adult-only demographic distribution for one dimension (RG-SA34, D15). */
export type NormalizedDemographicSlice = {
  readonly provenance: SocialMetricProvenance;
  readonly dimension: DemographicDimension;
  readonly availability: MetricAvailability;
  readonly windowStartDate: string;
  readonly windowEndDate: string;
  readonly distribution: readonly NormalizedDemographicBucket[];
};

/** Batch of normalized demographic slices returned by a demographics capability provider. */
export type NormalizedDemographicsSnapshot = {
  readonly collectedAt: string;
  readonly windowStartDate: string;
  readonly windowEndDate: string;
  readonly slices: readonly NormalizedDemographicSlice[];
};

/** 1. Mandatory contract for every official OAuth social connector (02 §2.2). */
export interface SocialAuthProvider {
  readonly networkCode: SocialNetworkCode;
  readonly apiVersion: string;
  readonly capabilities: SocialProviderCapabilities;
  readonly isConfigured: boolean;
  readonly defaultScopes?: readonly string[];
  readonly requiredScopes?: readonly string[];

  buildAuthorizationUrl(input: {
    readonly state: string;
    readonly codeChallenge: string;
    readonly redirectUri: string;
    readonly locale: "fr" | "en";
    readonly requestedScopes: readonly string[];
  }): URL;

  exchangeAuthorizationCode(input: {
    readonly code: string;
    readonly codeVerifier: string;
    readonly redirectUri: string;
  }): Promise<ProviderResult<OAuthTokenSet>>;

  refreshAccessToken?(input: {
    readonly refreshToken: string;
  }): Promise<ProviderResult<OAuthTokenSet>>;

  revokeToken?(input: {
    readonly token: string;
    readonly tokenTypeHint: "access_token" | "refresh_token";
  }): Promise<ProviderResult<null>>;

  fetchConnectedIdentity(input: {
    readonly accessToken: string;
    readonly grantedScopes: readonly string[];
  }): Promise<ProviderResult<ConnectedExternalIdentity>>;
}

/** 2. Optional capability — account snapshot and period aggregates (02 §2.2). */
export interface SocialAccountMetricsProvider {
  fetchAccountMetrics(input: {
    readonly accessToken: string;
    readonly externalAccountId: string;
    readonly grantedScopes: readonly string[];
    readonly windowStartUtc: string;
    readonly windowEndUtc: string;
  }): Promise<ProviderResult<NormalizedAccountMetricsSnapshot>>;
}

/** 3. Optional capability — recent publications and per-item metrics (02 §2.2). */
export interface SocialContentMetricsProvider {
  fetchRecentContents(input: {
    readonly accessToken: string;
    readonly externalAccountId: string;
    readonly grantedScopes: readonly string[];
    readonly publishedSinceUtc: string;
    readonly maxItems: number;
  }): Promise<ProviderResult<NormalizedContentBatch>>;
}

/** 4. Optional capability — aggregated adult-only audience demographics (02 §2.2). */
export interface SocialDemographicsProvider {
  fetchAudienceDemographics(input: {
    readonly accessToken: string;
    readonly externalAccountId: string;
    readonly grantedScopes: readonly string[];
    readonly windowStartUtc: string;
    readonly windowEndUtc: string;
  }): Promise<ProviderResult<NormalizedDemographicsSnapshot>>;
}

/** Registered social provider combining mandatory OAuth auth with optional capabilities. */
export type SocialProvider = SocialAuthProvider & {
  readonly accountMetrics?: SocialAccountMetricsProvider;
  readonly contentMetrics?: SocialContentMetricsProvider;
  readonly demographics?: SocialDemographicsProvider;
};
