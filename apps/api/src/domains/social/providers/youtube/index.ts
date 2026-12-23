// YouTube connector assembly (SAC-07; docs/social-apis/06 §1-4, 02 §2.2, D124): the OAuth/identity
// client, the Data + Analytics metrics client and the demographics client behind the one
// `SocialProvider` registered in the API and worker registries. No behaviour lives here: every call,
// scope rule and error mapping stays in the four clients. The kill-switch (RG-SA02) stays in the
// registry: a provider built here is only reachable when `SOCIAL_YOUTUBE_MODE=live` and configured.
import type { SocialYoutubeConfig } from "../../../../config/schema.ts";
import type {
  SocialProvider,
  SocialProviderCapabilities,
} from "../../contracts.ts";
import { createYouTubeMetricsClient } from "./analytics-client.ts";
import { createYouTubeAuthClient } from "./auth.ts";
import { createYouTubeDemographicsClient } from "./demographics-client.ts";

/** Declared version, aligned with `social.providers.api_version` (0413 seed). */
export const YOUTUBE_PROVIDER_API_VERSION = "data-v3/analytics-v2";

/** D123: YouTube Policy III.E.4, 30 days without refresh; mirrors `social.providers` (0413 seed). */
export const YOUTUBE_RETENTION_MAX_DAYS = 30;

/** Capability descriptor equal to the `social.providers.capabilities` seed of 0413. */
export const YOUTUBE_CAPABILITIES: SocialProviderCapabilities = Object.freeze({
  ownershipVerification: true,
  accountMetrics: true,
  contentMetrics: true,
  contentFormatSplit: true,
  demographics: Object.freeze({ country: true, age: true, gender: true }),
  supportsPartialScopeGrant: true,
  supportsTokenRefresh: true,
  supportsRemoteRevocation: true,
  maxRetentionDaysWithoutRefresh: YOUTUBE_RETENTION_MAX_DAYS,
  revocationPurgeSlaHours: 24,
});

export type CreateYouTubeProviderOptions = {
  readonly fetch?: typeof fetch;
  readonly now?: () => number;
};

/**
 * Assembles the YouTube provider from the validated social config. `isConfigured` is false without
 * both OAuth credentials, so the registry never reports it live (RG-SA02).
 */
export function createYouTubeProvider(
  config: SocialYoutubeConfig,
  options: CreateYouTubeProviderOptions = {},
): SocialProvider {
  const shared = {
    ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
    ...(options.now === undefined ? {} : { now: options.now }),
  };
  const auth = createYouTubeAuthClient({ config, ...shared });
  const metrics = createYouTubeMetricsClient({ config, ...shared });
  const demographics = createYouTubeDemographicsClient({ config, ...shared });

  return {
    networkCode: "youtube",
    apiVersion: YOUTUBE_PROVIDER_API_VERSION,
    capabilities: YOUTUBE_CAPABILITIES,
    isConfigured: auth.isConfigured,
    defaultScopes: auth.defaultScopes,
    requiredScopes: auth.requiredScopes,
    buildAuthorizationUrl: (input) => auth.buildAuthorizationUrl(input),
    exchangeAuthorizationCode: (input) => auth.exchangeAuthorizationCode(input),
    refreshAccessToken: (input) => auth.refreshAccessToken(input),
    revokeToken: (input) => auth.revokeToken(input),
    fetchConnectedIdentity: (input) => auth.fetchConnectedIdentity(input),
    accountMetrics: metrics.accountMetrics,
    contentMetrics: metrics.contentMetrics,
    demographics,
  };
}
