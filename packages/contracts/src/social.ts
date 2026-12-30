// Contracts of the social OAuth connections, provider descriptors and sync orchestration
// (docs/social-apis/02-architecture-socle-et-connecteurs.md §2.2, §3.2;
// 03-spec-auth-collecte-normalisation.md §3.A–E; jalons/saa/05.md).
// Shared by apps/api and apps/web on the creator's own /v1/me/social/* surface.
// Never carries OAuth access/refresh tokens, PKCE verifiers, client secrets or internal quotas.
import { z } from "./zod.ts";

const instantSchema = z.iso.datetime();

/** Closed union of social networks handled by official OAuth connectors (02 §2.2, 0413). */
export const SOCIAL_NETWORK_CODES = [
  "youtube",
  "instagram",
  "tiktok",
  "facebook",
] as const;
export const socialNetworkCodeSchema = z.enum(SOCIAL_NETWORK_CODES);
export type SocialNetworkCode = z.infer<typeof socialNetworkCodeSchema>;

/** Closed union of external account types recorded on social.connections (0413). */
export const SOCIAL_EXTERNAL_ACCOUNT_TYPES = [
  "standard",
  "brand_account",
  "business",
  "creator",
  "page",
] as const;
export const socialExternalAccountTypeSchema = z.enum(
  SOCIAL_EXTERNAL_ACCOUNT_TYPES,
);
export type SocialExternalAccountType = z.infer<
  typeof socialExternalAccountTypeSchema
>;

/** Lifecycle states of an official OAuth connection (03 RG-SA13, 0413). */
export const SOCIAL_CONNECTION_STATUSES = [
  "connected",
  "partial_scopes",
  "reauth_required",
  "revoked",
  "disconnected",
  "external_unavailable",
  "suspended_by_admin",
] as const;
export const socialConnectionStatusSchema = z.enum(SOCIAL_CONNECTION_STATUSES);
export type SocialConnectionStatus = z.infer<
  typeof socialConnectionStatusSchema
>;

/** Queue job kinds in social.sync_jobs (03 RG-SA20, 0414). */
export const SOCIAL_SYNC_JOB_KINDS = [
  "initial_sync",
  "periodic_sync",
  "on_demand_sync",
  "token_refresh",
  "revocation_cleanup",
] as const;
export const socialSyncJobKindSchema = z.enum(SOCIAL_SYNC_JOB_KINDS);
export type SocialSyncJobKind = z.infer<typeof socialSyncJobKindSchema>;

/** Queue job states in social.sync_jobs (0414). */
export const SOCIAL_SYNC_JOB_STATUSES = [
  "pending",
  "processing",
  "succeeded",
  "partial",
  "failed",
  "cancelled",
] as const;
export const socialSyncJobStatusSchema = z.enum(SOCIAL_SYNC_JOB_STATUSES);
export type SocialSyncJobStatus = z.infer<typeof socialSyncJobStatusSchema>;

/** Explicit availability per normalized metric: never conflated with 0 (02 §2.2, 03 RG-SA30). */
export const METRIC_AVAILABILITIES = [
  "available",
  "unavailable_by_api",
  "restricted_by_threshold",
  "permission_denied",
  "account_type_ineligible",
  "hidden_by_owner",
] as const;
export const metricAvailabilitySchema = z.enum(METRIC_AVAILABILITIES);
export type MetricAvailability = z.infer<typeof metricAvailabilitySchema>;

/** Normalized publication formats across connectors (02 §2.2, 0414). */
export const NORMALIZED_CONTENT_FORMATS = [
  "long_video",
  "short_video",
  "image",
  "carousel",
  "live",
  "text",
  "unknown",
] as const;
export const normalizedContentFormatSchema = z.enum(NORMALIZED_CONTENT_FORMATS);
export type NormalizedContentFormat = z.infer<
  typeof normalizedContentFormatSchema
>;

/** Closed UI return targets after OAuth callback, preventing open redirects (02 §4.2, 03 RG-SA04). */
export const OAUTH_RETURN_CONTEXTS = [
  "networks_hub",
  "profile_step3_network",
] as const;
export const oauthReturnContextSchema = z.enum(OAUTH_RETURN_CONTEXTS);
export type OAuthReturnContext = z.infer<typeof oauthReturnContextSchema>;

/** Outcome of completing an OAuth callback (03 RG-SA06, RG-SA11). */
export const OAUTH_COMPLETE_OUTCOMES = [
  "connected",
  "partial_scopes",
  "cancelled",
] as const;
export const oauthCompleteOutcomeSchema = z.enum(OAUTH_COMPLETE_OUTCOMES);
export type OAuthCompleteOutcome = z.infer<typeof oauthCompleteOutcomeSchema>;

/** Declarative capability descriptor stored in social.providers.capabilities (02 §2.2, 0413). */
export const socialProviderCapabilitiesSchema = z.strictObject({
  ownershipVerification: z.boolean(),
  accountMetrics: z.boolean(),
  contentMetrics: z.boolean(),
  contentFormatSplit: z.boolean(),
  demographics: z.strictObject({
    country: z.boolean(),
    age: z.boolean(),
    gender: z.boolean(),
  }),
  supportsPartialScopeGrant: z.boolean(),
  supportsTokenRefresh: z.boolean(),
  supportsRemoteRevocation: z.boolean(),
  maxRetentionDaysWithoutRefresh: z.number().int().min(1).max(365).nullable(),
  revocationPurgeSlaHours: z.number().int().min(1).max(720),
});
export type SocialProviderCapabilities = z.infer<
  typeof socialProviderCapabilitiesSchema
>;

/**
 * Public/creator-visible descriptor of a configured social provider (0413, 03 RG-SA01/RG-SA02).
 * Excludes internal quota budgets (`daily_quota_budget`).
 */
export const socialProviderPublicSchema = z.strictObject({
  networkCode: socialNetworkCodeSchema,
  isEnabled: z.boolean(),
  apiVersion: z.string().min(1).max(32),
  capabilities: socialProviderCapabilitiesSchema,
  syncIntervalHours: z.number().int().min(1).max(720),
  demographicsIntervalHours: z.number().int().min(1).max(720),
  retentionMaxDays: z.number().int().min(1).max(365).nullable(),
});
export type SocialProviderPublic = z.infer<typeof socialProviderPublicSchema>;

/** Path parameters for /:networkCode OAuth routes. */
export const socialNetworkParamsSchema = z.strictObject({
  networkCode: socialNetworkCodeSchema,
});
export type SocialNetworkParams = z.infer<typeof socialNetworkParamsSchema>;

/** Path parameters for /:connectionId social connection routes. */
export const socialConnectionParamsSchema = z.strictObject({
  connectionId: z.uuid(),
});
export type SocialConnectionParams = z.infer<
  typeof socialConnectionParamsSchema
>;

/** POST /v1/me/social/connections/:networkCode/oauth/start request body (03 RG-SA04). */
export const oauthStartBodySchema = z.strictObject({
  socialAccountId: z.uuid().nullable().optional(),
  returnContext: oauthReturnContextSchema.default("networks_hub"),
});
export type OAuthStartBody = z.infer<typeof oauthStartBodySchema>;

/** POST /v1/me/social/connections/:networkCode/oauth/start response (03 RG-SA03, RG-SA05). */
export const oauthStartResponseSchema = z.strictObject({
  networkCode: socialNetworkCodeSchema,
  authorizationUrl: z.url({ protocol: /^https?$/ }),
  expiresAt: instantSchema,
  requestedScopes: z.array(z.string().min(1).max(256)).min(1),
  returnContext: oauthReturnContextSchema,
});
export type OAuthStartResponse = z.infer<typeof oauthStartResponseSchema>;

/**
 * POST /v1/me/social/oauth/:networkCode/complete request body relayed from Next.js callback
 * (03 RG-SA06, RG-SA11): carries either an authorization code or a provider error, plus state.
 */
export const oauthCompleteBodySchema = z
  .strictObject({
    code: z.string().min(1).max(2048).nullable().optional(),
    state: z.string().min(1).max(512),
    error: z.string().min(1).max(256).nullable().optional(),
  })
  .refine(
    (body) => {
      const hasCode = typeof body.code === "string" && body.code.length > 0;
      const hasError = typeof body.error === "string" && body.error.length > 0;
      return hasCode !== hasError;
    },
    { message: "either code or error must be provided, not both" },
  );
export type OAuthCompleteBody = z.infer<typeof oauthCompleteBodySchema>;

/**
 * Creator-facing summary of one official OAuth connection (03 RG-SA08..RG-SA16, 0413).
 * Never exposes tokens, hashes, PKCE material or internal admin notes.
 */
export const socialConnectionSummarySchema = z.strictObject({
  id: z.uuid(),
  socialAccountId: z.uuid(),
  networkCode: socialNetworkCodeSchema,
  externalAccountId: z.string().min(1).max(200),
  externalHandle: z.string().min(1).max(150).nullable(),
  externalDisplayName: z.string().min(1).max(200).nullable(),
  externalProfileUrl: z
    .url({ protocol: /^https$/ })
    .max(500)
    .nullable(),
  externalAccountType: socialExternalAccountTypeSchema,
  status: socialConnectionStatusSchema,
  grantedScopes: z.array(z.string().min(1)),
  missingScopes: z.array(z.string().min(1)),
  connectedAt: instantSchema,
  lastVerifiedAt: instantSchema.nullable(),
  lastSyncedAt: instantSchema.nullable(),
  nextSyncAt: instantSchema.nullable(),
  disconnectedAt: instantSchema.nullable(),
  consecutiveFailures: z.number().int().min(0),
  lastErrorCode: z
    .string()
    .regex(/^[a-z0-9_]{1,80}$/)
    .nullable(),
});
export type SocialConnectionSummary = z.infer<
  typeof socialConnectionSummarySchema
>;

/** POST /v1/me/social/oauth/:networkCode/complete response (03 RG-SA06, RG-SA11). */
export const oauthCompleteResponseSchema = z
  .strictObject({
    outcome: oauthCompleteOutcomeSchema,
    returnContext: oauthReturnContextSchema,
    connection: socialConnectionSummarySchema.nullable(),
  })
  .refine(
    (response) =>
      (response.outcome === "cancelled") === (response.connection === null),
    { message: "connection must be null iff outcome is cancelled" },
  );
export type OAuthCompleteResponse = z.infer<typeof oauthCompleteResponseSchema>;

/** GET /v1/me/social/connections response (03 RG-SA01, RG-SA10). */
export const socialConnectionListResponseSchema = z.strictObject({
  connections: z.array(socialConnectionSummarySchema),
  providers: z.array(socialProviderPublicSchema),
});
export type SocialConnectionListResponse = z.infer<
  typeof socialConnectionListResponseSchema
>;

/** POST /v1/me/social/connections/:connectionId/sync response (03 RG-SA20). */
export const onDemandSyncResponseSchema = z.strictObject({
  connectionId: z.uuid(),
  jobKind: socialSyncJobKindSchema,
  status: socialSyncJobStatusSchema,
  queuedAt: instantSchema,
  nextAvailableAt: instantSchema,
});
export type OnDemandSyncResponse = z.infer<typeof onDemandSyncResponseSchema>;

/** The four independent demographic display consents of a network line (04 RG-CONF04). */
export const AUDIENCE_SHARING_DIMENSIONS = [
  "audience_country",
  "audience_age",
  "audience_gender",
  "audience_other",
] as const;
export const audienceSharingDimensionSchema = z.enum(
  AUDIENCE_SHARING_DIMENSIONS,
);
export type AudienceSharingDimension = z.infer<
  typeof audienceSharingDimensionSchema
>;

/** Path parameters for /accounts/:socialAccountId routes: the network line, connected or not. */
export const socialAccountParamsSchema = z.strictObject({
  socialAccountId: z.uuid(),
});
export type SocialAccountParams = z.infer<typeof socialAccountParamsSchema>;

/**
 * State of one demographic display consent (04 RG-CONF05, RG-CONF08; archives/jalons/sad/modele.md §1).
 * `apiAvailability` is the availability of the latest official reading of that dimension, null when
 * there is none (CL-C1). Never carries a demographic value.
 */
export const audienceSharingConsentSchema = z.strictObject({
  dimension: audienceSharingDimensionSchema,
  isSharedWithBrands: z.boolean(),
  includesOfficialApi: z.boolean(),
  apiAvailability: metricAvailabilitySchema.nullable(),
  updatedAt: instantSchema.nullable(),
});
export type AudienceSharingConsent = z.infer<
  typeof audienceSharingConsentSchema
>;

/** GET and PATCH /v1/me/social/accounts/:socialAccountId/sharing-consents response. */
export const audienceSharingConsentsResponseSchema = z.strictObject({
  consents: z
    .array(audienceSharingConsentSchema)
    .length(AUDIENCE_SHARING_DIMENSIONS.length),
});
export type AudienceSharingConsentsResponse = z.infer<
  typeof audienceSharingConsentsResponseSchema
>;

/**
 * Closed list of the consent label versions the server accepts (SADS-5). A version is added when a
 * consent text changes (sae/textes.md); none is ever removed, because the evidence journal keeps the
 * version each consent was given under (RG-CONF20). `label_version` stays free in the database.
 */
export const AUDIENCE_SHARING_LABEL_VERSIONS = ["sae-2026-12"] as const;
export const audienceSharingLabelVersionSchema = z.enum(
  AUDIENCE_SHARING_LABEL_VERSIONS,
);
export type AudienceSharingLabelVersion = z.infer<
  typeof audienceSharingLabelVersionSchema
>;
export const CURRENT_AUDIENCE_SHARING_LABEL_VERSION: AudienceSharingLabelVersion =
  AUDIENCE_SHARING_LABEL_VERSIONS.at(-1) ?? "sae-2026-12";

/**
 * PATCH /v1/me/social/accounts/:socialAccountId/sharing-consents body (04 RG-CONF08, RG-CONF20): the
 * dimensions to change (an absent one is kept) and the version of the label shown to the creator.
 */
export const audienceSharingConsentsBodySchema = z
  .strictObject({
    audienceCountry: z.boolean().optional(),
    audienceAge: z.boolean().optional(),
    audienceGender: z.boolean().optional(),
    audienceOther: z.boolean().optional(),
    labelVersion: audienceSharingLabelVersionSchema,
  })
  .refine(
    (body) =>
      [
        body.audienceCountry,
        body.audienceAge,
        body.audienceGender,
        body.audienceOther,
      ].some((value) => value !== undefined),
    { message: "at least one dimension must be provided" },
  );
export type AudienceSharingConsentsBody = z.infer<
  typeof audienceSharingConsentsBodySchema
>;
