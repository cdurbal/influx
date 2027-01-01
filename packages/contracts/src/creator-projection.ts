// Contract of "what a brand sees" (docs/mvp/07 RG16, RG84, RG85, RG104; 17 §9 S1; jalons/l2g/
// modele.md §6, EC-L2G-9): the public projection of a creator, layer A, served as it is by ONE module
// of apps/api. The creator reads it on his account (GET /v1/me/creator-profile/preview, two tabs,
// `before` and `after`); the search of Lot 3 calls the same module. The screen draws what it is given
// and never rebuilds it (RG104).
// `before`: what a brand sees before an introduction, layer A alone: approved visuals only, no handle,
// no URL, no exact figure, no completeness (RG86), no `public_ref`, no `social_account_id`. The region
// of residence is not served before Lot 3 (RG37). `after`: the same, plus the layer I of the lines the
// creator lists (handle, URL, exact figures sourced and dated), read from the session of the creator
// himself; what a brand reads after an introduction is Lot 4.
// No price, rate, net or currency exists in it (D48, D78, RG103).
import { z } from "./zod.ts";
import { countryCodeSchema } from "./signup.ts";
import {
  availabilityBandSchema,
  collaborationExperienceBandSchema,
  creatorExclusivityBandSchema,
  creatorUsageRightSchema,
  deliveryLeadBandSchema,
  travelScopeSchema,
  CREATOR_FIGURES_SOURCES,
} from "./creator-profile.ts";
import {
  PORTFOLIO_MAX_ITEMS,
  portfolioCaptionSchema,
} from "./creator-portfolio.ts";
import { layerAScoreSchema } from "./scoring.ts";

/** An approved visual of the card and of the page (RG84, RG85): its id for the relay, its order, its caption. */
export const creatorProjectionVisualSchema = z.strictObject({
  id: z.uuid(),
  order: z.number().int().min(1).max(PORTFOLIO_MAX_ITEMS),
  caption: portfolioCaptionSchema.nullable(),
});
export type CreatorProjectionVisual = z.infer<
  typeof creatorProjectionVisualSchema
>;

/**
 * A badge of a line, with the day it was granted (08): the level and the date, never the evidence. `since` is the UTC
 * day, "YYYY-MM-DD" (0345, RUHS-1): never its instant, which would place the publication of a new profile.
 */
export const creatorProjectionBadgeSchema = z.strictObject({
  level: z.enum(["account_verified", "audience_verified"]),
  since: z.iso.date(),
});
export type CreatorProjectionBadge = z.infer<
  typeof creatorProjectionBadgeSchema
>;

/**
 * A share band of the audience of a line (07 RG58, RG102 « tranches »): the other countries and the age
 * bands, a share under 10 % absent; the main country and the gender band are beside them. Served for the
 * main line on the profile (`audienceBands`) and, from D110, for each line of the opened profile.
 */
export const creatorProjectionAudienceBandSchema = z.strictObject({
  dimension: z.enum(["country", "age"]),
  code: z.string(),
  shareBand: z.string(),
});
export type CreatorProjectionAudienceBand = z.infer<
  typeof creatorProjectionAudienceBandSchema
>;

/**
 * The provenances of the figures of a line as layer A and the projection serve them (04 RG-CONF02; archives/jalons/sad/
 * modele.md §5): the two a creator's line holds (`CREATOR_FIGURES_SOURCES`) and the two the database alone writes
 * from an official « Audience vérifiée » badge (0457, refresh_creator_public_network: `official_api` while the
 * badge is active, `official_api_stale` once it is to refresh), read as they are, never computed here. Never an
 * input: no schema a creator or an agent writes with carries a source, and the lines of creator_social_accounts,
 * their owner's and the backoffice's contracts keep `CREATOR_FIGURES_SOURCES`.
 */
export const CREATOR_PUBLIC_FIGURES_SOURCES = [
  ...CREATOR_FIGURES_SOURCES,
  "official_api",
  "official_api_stale",
] as const;
export type CreatorPublicFiguresSource =
  (typeof CREATOR_PUBLIC_FIGURES_SOURCES)[number];

/**
 * A listed line, layer A: bands and codes (07 RG16 block 3), the source and the date of the figures (RG49, RG50;
 * 04 RG-CONF02). Never a handle, a URL, an exact figure nor a key of the line; the date is null only on an undated
 * declared line (the CHECK of creator_public_networks), which the one module of apps/api holds again.
 */
export const creatorProjectionNetworkSchema = z.strictObject({
  networkCode: z.string(),
  isPrimary: z.boolean(),
  audienceBand: z.string().nullable(),
  reachBand: z.string().nullable(),
  publicationFrequency: z.string().nullable(),
  commentBand: z.string().nullable(),
  /** Only while an audience badge of the line holds (07 RG48, RG102): never from a declared rate. */
  engagementBand: z.string().nullable(),
  figuresSource: z.enum(CREATOR_PUBLIC_FIGURES_SOURCES),
  /** The UTC day of the figures, "YYYY-MM-DD" (0345, RUHS-1), never their instant; null when undated. */
  figuresMeasuredAt: z.iso.date().nullable(),
  badges: z.array(creatorProjectionBadgeSchema),
});
export type CreatorProjectionNetwork = z.infer<
  typeof creatorProjectionNetworkSchema
>;

/**
 * The audience of ONE listed line (D110; 07 RG58): bands only, a share under 10 % absent, never a share, a
 * remainder nor a key of the line (matching-audience-carousel.md D1, D4); the line carries `null` when
 * nothing of its audience is served (decided in SQL, AC-5).
 */
export const creatorProjectionLineAudienceSchema = z.strictObject({
  mainCountry: countryCodeSchema.nullable(),
  mainShareBand: z.string().nullable(),
  genderBand: z.string().nullable(),
  bands: z.array(creatorProjectionAudienceBandSchema),
});
export type CreatorProjectionLineAudience = z.infer<
  typeof creatorProjectionLineAudienceSchema
>;

/**
 * A listed line of the OPENED profile and of the preview (D110): the line of the card plus its audience. The
 * card of the search, the selections and the backoffice's anonymous view keep `creatorProjectionNetworkSchema`,
 * which refuses the key (C3).
 */
export const creatorProfileNetworkSchema =
  creatorProjectionNetworkSchema.extend({
    audience: creatorProjectionLineAudienceSchema.nullable(),
  });
export type CreatorProfileNetwork = z.infer<typeof creatorProfileNetworkSchema>;

/** A month and its year, "YYYY-MM" (S2 §1: the coarse form of a seniority; a day or an instant is refused). */
export const firstPublishedMonthSchema = z
  .string()
  .regex(/^[0-9]{4}-(0[1-9]|1[0-2])$/);

/** The layer A of a published profile, and of its draft for the owner. */
export const creatorProjectionBeforeSchema = z.strictObject({
  /** The public alias (RG23), never the handle. */
  alias: z.string(),
  headline: z.string().nullable(),
  bio: z.string().nullable(),
  primaryTopic: z.string().nullable(),
  secondaryTopics: z.array(z.string()),
  tones: z.array(z.string()),
  publicationLanguages: z.array(z.string()),
  residenceCountry: countryCodeSchema,
  travelScope: travelScopeSchema.nullable(),
  collaborationExperience: collaborationExperienceBandSchema.nullable(),
  mainAudienceCountry: countryCodeSchema.nullable(),
  mainAudienceShareBand: z.string().nullable(),
  audienceGenderBand: z.string().nullable(),
  audienceBands: z.array(creatorProjectionAudienceBandSchema),
  formats: z.array(z.string()),
  usageRights: z.array(creatorUsageRightSchema),
  deliveryLead: deliveryLeadBandSchema.nullable(),
  maxExclusivity: creatorExclusivityBandSchema.nullable(),
  acceptsNonMonetary: z.boolean(),
  availability: availabilityBandSchema.nullable(),
  /**
   * The month of the first publication, UTC, "YYYY-MM" (RUH A2, S2; 10 RG47): never a day, an instant
   * nor a duration; null for a profile never published. Served on the card and on the profile alike (CA6).
   */
  firstPublishedMonth: firstPublishedMonthSchema.nullable(),
  networks: z.array(creatorProjectionNetworkSchema),
  /** The approved visuals in the creator's order: the card shows the first three (RG84), none: no image. */
  visuals: z.array(creatorProjectionVisualSchema).max(PORTFOLIO_MAX_ITEMS),
});
export type CreatorProjectionBefore = z.infer<
  typeof creatorProjectionBeforeSchema
>;

/**
 * The opened profile and the tab « avant » of the preview (D110 amends 10 RG50): the card, each line with its
 * audience. Never the card of the search itself, nor a selection (C3).
 */
export const creatorProfileProjectionSchema =
  creatorProjectionBeforeSchema.extend({
    networks: z.array(creatorProfileNetworkSchema),
  });
export type CreatorProfileProjection = z.infer<
  typeof creatorProfileProjectionSchema
>;

/**
 * A listed line with its layer I, for the creator reading his own "after" tab (modele §6, EC-L2G-9). The
 * exact figures are the declared ones while `figuresSource` is `declared`; on a line whose figures are
 * `agent_observed`, `official_api` or `official_api_stale` they are null: the creator's session reads no
 * observed nor official value (0221 §12.5), and a declared value never stands for one (08 RG19, RG40; SAD).
 */
/** An exact share of the audience of a line (07 RG102 « pourcentages exacts »), as the creator typed it. */
export const creatorProjectionAudienceShareSchema = z.strictObject({
  dimension: z.enum(["country", "age", "gender"]),
  code: z.string(),
  share: z.number().int().min(0).max(100),
});
export type CreatorProjectionAudienceShare = z.infer<
  typeof creatorProjectionAudienceShareSchema
>;

/**
 * D110 (B4): each identified line carries the exact shares of its own audience (`audienceShares`), read from the
 * creator's own session; empty when none is typed.
 */
export const creatorProjectionIdentifiedNetworkSchema =
  creatorProfileNetworkSchema.extend({
    handle: z.string().nullable(),
    profileUrl: z.string().nullable(),
    followersCount: z.number().int().nullable(),
    postsLast30Days: z.number().int().nullable(),
    avgCommentsPerPost: z.number().int().nullable(),
    avgReachPerPost: z.number().int().nullable(),
    audienceShares: z.array(creatorProjectionAudienceShareSchema),
  });
export type CreatorProjectionIdentifiedNetwork = z.infer<
  typeof creatorProjectionIdentifiedNetworkSchema
>;

/** `audienceShares`: those of the main line, kept beside the lines' own (D110 B4, compatibility). */
export const creatorProjectionAfterSchema =
  creatorProfileProjectionSchema.extend({
    networks: z.array(creatorProjectionIdentifiedNetworkSchema),
    audienceShares: z.array(creatorProjectionAudienceShareSchema),
  });
export type CreatorProjectionAfter = z.infer<
  typeof creatorProjectionAfterSchema
>;

/**
 * GET /v1/me/creator-profile/preview (RG104): the two tabs. `published`: whether a brand can see
 * this profile now (a profile not published is seen by no one, the preview shows what it would be).
 */
export const creatorPreviewResponseSchema = z.strictObject({
  published: z.boolean(),
  before: creatorProfileProjectionSchema,
  after: creatorProjectionAfterSchema,
  /**
   * SAH 03 (sah/donnees.md §1, §2; D114, D117, SAFS-2): the layer A scores of his own storefront, as the
   * opened profile serves them (`creatorSearchProfileResponseSchema.scores`), one key for both tabs: no
   * format, no T1 to T6, no advice, never the provisional trust of his own view.
   */
  scores: layerAScoreSchema,
});
export type CreatorPreviewResponse = z.infer<
  typeof creatorPreviewResponseSchema
>;
