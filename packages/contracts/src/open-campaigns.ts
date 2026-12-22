// Contract of the creator's read of the open campaigns (docs/mvp/11 RG13 to RG26, RG33, RG35, RG36,
// CA2 to CA5, CA10, CA15 to CA18; 09 RG98 to RG101; D46, D48, D78; jalons/l3d/modele.md §3, §4, §7,
// which prevails for every name). Shared by apps/api and apps/web. Three routes, for a creator alone:
// - GET /v1/open-campaigns?sort&page   the feed: a page of cards, the count before it (RG35);
// - GET /v1/open-campaigns/:id         the record of an OPEN campaign: the published snapshot whole,
//                                      the published brand profile whole, the notice of D78;
// - GET /v1/open-campaigns/:id/brand-logo  the logo of the brand of a visible campaign, relayed;
// - GET /v1/open-campaigns/:id/photos/:photoId  D99: a photo of the CURRENT snapshot of a visible
//                                      campaign (the first alone for a greyed one), relayed (0341);
// - GET /v1/open-campaigns/:id/brand-campaigns  RUD-07 (RU-24): the brand page under an open campaign,
//                                      the open campaigns of its brand the reader sees, 10 at most.
// The campaign is ALWAYS the creator view of the base (campaignCreatorViewSchema, the snapshot L3C
// freezes) and the brand ALWAYS the public view of brandPublicViewOf() (campaignBrandViewSchema): the
// card takes a subset of both by `.pick()`, never a field of its own (RG15 at the pilot, RG25). The
// identifier is the campaign's own, opaque (RG39). No amount, currency, band, total budget, internal
// reference, note, commercial owner, agent, sensitivity, declaration, state, count of applications or
// of views exists in it, not even empty (fiche invariant 1; CLAUDE.md §2), and no contact of the brand
// (D46, 06 RG38): the ROLE of its contact person only.
import { z } from "./zod.ts";
import { brandLogoSchema } from "./brand-profile.ts";
import {
  CAMPAIGN_REMUNERATION_NOTICE,
  campaignBrandViewSchema,
  campaignCreatorViewSchema,
} from "./campaign-creator-view.ts";
import {
  campaignPhotoImageResponseSchema,
  campaignPhotoParamsSchema,
  campaignPhotosSchema,
} from "./campaign.ts";
import { countryCodeSchema } from "./signup.ts";

/** A civil date as the base writes it, YYYY-MM-DD (the UTC day of the first publication). */
const civilDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** The two sorts of RG33 (modele §4): the most recent first, or the nearest deadline first. */
export const OPEN_CAMPAIGN_SORTS = ["recent", "deadline"] as const;
export const openCampaignSortSchema = z.enum(OPEN_CAMPAIGN_SORTS);
export type OpenCampaignSort = z.infer<typeof openCampaignSortSchema>;

/**
 * The highest page the contract admits (the domain of the door, 0314 EC-L3D-02-4). The cap in force
 * is lower, a setting of the base (`campaign_feed_max_pages`): beyond it, 400 `validation_failed` on
 * `page` with the issue `page_cap`, journaled (RG21, CA18).
 */
export const OPEN_CAMPAIGNS_PAGE_MAX = 50;

/** GET /v1/open-campaigns: the sort (`recent` by default) and the rank of the page (1 by default). */
export const openCampaignsQuerySchema = z.strictObject({
  sort: openCampaignSortSchema.default("recent"),
  page: z.coerce.number().int().min(1).max(OPEN_CAMPAIGNS_PAGE_MAX).default(1),
});
export type OpenCampaignsQuery = z.infer<typeof openCampaignsQuerySchema>;

/** The issue of `page` beyond the cap of the base (RG21, CA18). */
export const OPEN_CAMPAIGNS_PAGE_CAP_ISSUE = "page_cap";

/** The path of a record and of a logo: the campaign's own identifier, opaque (RG39). */
export const openCampaignParamsSchema = z.strictObject({ id: z.uuid() });
export type OpenCampaignParams = z.infer<typeof openCampaignParamsSchema>;

/**
 * What a card shows of the campaign (RG15 at the pilot, modele §3): a pick of the creator view, and of
 * its photos the FIRST alone (D99 « carte C48 du fil (première photo) »), [] without one.
 */
export const openCampaignCardCampaignSchema = campaignCreatorViewSchema
  .pick({
    title: true,
    audienceTopics: true,
    deliverables: true,
    remunerationKind: true,
    audienceCountries: true,
    startsOn: true,
    endsOn: true,
    applicationsCloseOn: true,
  })
  .extend({ photos: campaignPhotosSchema.max(1) });
export type OpenCampaignCardCampaign = z.infer<
  typeof openCampaignCardCampaignSchema
>;

/** What a card shows of the brand (RG15 at the pilot, modele §3): a pick of the public view. */
export const openCampaignCardBrandSchema = campaignBrandViewSchema.pick({
  companyName: true,
  hasLogo: true,
  primarySector: true,
  companySize: true,
  badge: true,
});
export type OpenCampaignCardBrand = z.infer<typeof openCampaignCardBrandSchema>;

/**
 * One card of the feed (modele §3). `applicationsClosed`: the deadline is past by fewer than
 * `campaign_feed_closed_days` days, the card is greyed and opens no record (RG26, CA9).
 */
export const openCampaignCardSchema = z.strictObject({
  id: z.uuid(),
  publishedOn: civilDateSchema,
  applicationsClosed: z.boolean(),
  campaign: openCampaignCardCampaignSchema,
  brand: openCampaignCardBrandSchema,
  remunerationNotice: z.literal(CAMPAIGN_REMUNERATION_NOTICE),
});
export type OpenCampaignCard = z.infer<typeof openCampaignCardSchema>;

/**
 * GET /v1/open-campaigns (modele §4): `total` counts every card of the feed, greyed ones included
 * (RG35); `nextPage` is null at the end and at the cap; `capReached` says the cap hides cards (RG36).
 */
export const openCampaignsResponseSchema = z.strictObject({
  total: z.number().int().min(0),
  page: z.number().int().min(1).max(OPEN_CAMPAIGNS_PAGE_MAX),
  nextPage: z.number().int().min(2).max(OPEN_CAMPAIGNS_PAGE_MAX).nullable(),
  capReached: z.boolean(),
  items: z.array(openCampaignCardSchema),
});
export type OpenCampaignsResponse = z.infer<typeof openCampaignsResponseSchema>;

/**
 * RU-25 (jalons/rud/modele-matching.md §1, §2; D11, 10 RG5): the two CLOSED facts « Ce qui vous
 * concerne » may state, in this order. A fact says what the campaign or the brand asks and the
 * creator's own PUBLISHED storefront already holds: never a score, a note, a share nor a figure.
 */
export const COMPARED_FACT_KINDS = ["topic", "audience_country"] as const;
export type ComparedFactKind = (typeof COMPARED_FACT_KINDS)[number];

/** A code of `reference.topics`: snake_case, at most 63 characters (0201). */
const topicCodeSchema = z
  .string()
  .max(63)
  .regex(/^[a-z0-9]+(_[a-z0-9]+)*$/);

/** One fact: the topics asked that the creator holds (1 to 3), or his main audience country asked. */
export const comparedFactSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("topic"),
    topics: z.array(topicCodeSchema).min(1).max(3),
  }),
  z.strictObject({
    kind: z.literal("audience_country"),
    country: countryCodeSchema,
  }),
]);
export type ComparedFact = z.infer<typeof comparedFactSchema>;

/**
 * The facts of a record (RUD-07): `campaign` for E08.2-S06, `brand` for E05b.1-S12; each subject holds
 * each kind once at most, an empty array without a fact (the screen then shows no section).
 */
export const comparedFactsSchema = z.strictObject({
  campaign: z.array(comparedFactSchema).max(2),
  brand: z.array(comparedFactSchema).max(2),
});
export type ComparedFacts = z.infer<typeof comparedFactsSchema>;

/**
 * GET /v1/open-campaigns/:id (modele §3): the published snapshot WHOLE and the published brand
 * profile WHOLE, never null (an unpublished brand has no visible campaign), and the notice of D78:
 * the payload of the brand's preview (09 RG102) plus `id` and `publishedOn`. RUD-07 (RU-25): the
 * compared facts, computed by apps/api from that snapshot, that brand view and the reader's own
 * published storefront, at each read (never stored).
 */
export const openCampaignRecordResponseSchema = z.strictObject({
  id: z.uuid(),
  publishedOn: civilDateSchema,
  campaign: campaignCreatorViewSchema,
  brand: campaignBrandViewSchema,
  remunerationNotice: z.literal(CAMPAIGN_REMUNERATION_NOTICE),
  comparedFacts: comparedFactsSchema,
  /**
   * l4b/modele.md §5 (11 RG8, RG65): present only when the record is served to its sole applicant
   * outside the open door (the campaign full, closed to applications or paused): read only, no
   * application possible; `paused` for the mention of RG8. Absent on an open record.
   */
  applicationsClosed: z.literal(true).optional(),
  paused: z.boolean().optional(),
});
export type OpenCampaignRecordResponse = z.infer<
  typeof openCampaignRecordResponseSchema
>;

/**
 * GET /v1/open-campaigns/:id/brand-logo: the logo in force of the brand of an open or greyed campaign,
 * relayed as JSON like the brand's own (no URL, no host of Storage, no token); null without one.
 */
export const openCampaignBrandLogoResponseSchema = z.strictObject({
  logo: brandLogoSchema.nullable(),
});
export type OpenCampaignBrandLogoResponse = z.infer<
  typeof openCampaignBrandLogoResponseSchema
>;

/** The path of a photo of an open campaign: the campaign's identifier and the photo's, both opaque. */
export const openCampaignPhotoParamsSchema = campaignPhotoParamsSchema;
export type OpenCampaignPhotoParams = z.infer<
  typeof openCampaignPhotoParamsSchema
>;

/**
 * GET /v1/open-campaigns/:id/photos/:photoId (D99, 0341): a photo listed by the current snapshot of a
 * visible campaign, relayed as JSON like a visual (type, sides, base64 bounded); never a key, an
 * address of Storage or a token. Any other photo or campaign: the 404 of RG24, one answer.
 */
export const openCampaignPhotoResponseSchema = campaignPhotoImageResponseSchema;
export type OpenCampaignPhotoResponse = z.infer<
  typeof openCampaignPhotoResponseSchema
>;

/** The campaigns a brand page lists at most (RU-24, 03 C(48)): never a directory. */
export const OPEN_CAMPAIGN_BRAND_CAMPAIGNS_MAX = 10;

/** One campaign of the brand page: the snapshot's title and deadline, its id and publication day. */
export const openCampaignOfBrandSchema = z.strictObject({
  id: z.uuid(),
  publishedOn: civilDateSchema,
  campaign: campaignCreatorViewSchema.pick({
    title: true,
    applicationsCloseOn: true,
  }),
});
export type OpenCampaignOfBrand = z.infer<typeof openCampaignOfBrandSchema>;

/**
 * GET /v1/open-campaigns/:id/brand-campaigns (RUD-07, RU-24, E05b-Q2; modele-secu.md S-3): the visible
 * and OPEN campaigns of the brand of the open campaign `:id`, which the reader sees, the anchor
 * included, the nearest deadline first, 10 at most; `more` when the brand has others. Never an
 * identifier of the brand, its website nor a contact; the anchor refused answers the 404 of its record.
 */
export const openCampaignBrandCampaignsResponseSchema = z.strictObject({
  items: z
    .array(openCampaignOfBrandSchema)
    .max(OPEN_CAMPAIGN_BRAND_CAMPAIGNS_MAX),
  more: z.boolean(),
});
export type OpenCampaignBrandCampaignsResponse = z.infer<
  typeof openCampaignBrandCampaignsResponseSchema
>;
