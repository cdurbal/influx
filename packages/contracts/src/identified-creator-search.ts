// Contract of the identified creator search of the INFLUXX agents (docs/mvp/10 RG4, RG9, RG62, RG71 to
// RG73, RG76, RG78; 17b §3.3; CA56, CA58, CA61; D45, D46, D48, D78; jalons/l3g/modele.md §1 to §4, §8,
// which PREVAILS for every name). Shared by apps/api and apps/backoffice. Two routes, for an agent or an
// administrator alone (a member gets the 404 of a route that does not exist):
//   POST /v1/bo/creator-search                    the door search.search_creators_identified() of 0328
//   POST /v1/bo/campaigns/:id/creator-prefill     the door search.prefill_campaign_filters() of 0329
// - The entry is CLOSED: the facets of the base of the brand's search (RG71: the same facets, the same
//   bounds), plus the facets G1, G2, G8, G9, G10 of the identified view, the sort, the rank of the page,
//   the campaign of origin and the prefill the filters come from; no size of page (the base holds it,
//   RG76), no other key (400).
// - The answer is a page of identified rows: the EXACT count (no k, no switch, CA61), the page, the
//   rows. A row holds the identity (legal name, city: layers I and N), the states (G1, G2), the
//   residence (G9), the agent in charge (G8), the refused sectors (G10), the pair blocked (RG71: a
//   boolean, never its motive nor its author), every line of network with its exact figures, the
//   exact share of the main audience, and the reasons and the note of vigilance of the card (RG77).
// No e-mail, phone nor address (D46), no price, rate, budget, currency nor net (D48, D78, CLAUDE.md §2),
// no rank exists in it, not even empty; the scores of SAI-08 are repères beside a card, never a rank.
//
// RUD-04 (jalons/rud/modele-archi.md §4 E13-Q01 to Q03; modele-secu.md S-1, S-7, S-9; D82) adds, without
// removing anything:
// - to a row: the headline, the topics and the cover of the storefront (the first approved visual of a
//   PUBLISHED storefront, its sides only; its bytes at GET /v1/bo/creators/:id/visuals/:visualId with
//   `context=identified_search`, one journal line per visual, door of 0335);
//   POST /v1/bo/campaigns/linkable/search  the campaigns « Liée à » may name (admitted, by brand);
//   GET  /v1/bo/agents                     the first names of the team, for the filter G8.
import { z } from "./zod.ts";
import {
  ACCOUNT_CREATOR_SECONDARY_TOPICS_MAX,
  accountsCursorSchema,
} from "./backoffice-accounts.ts";
import { INTERNAL_ACCOUNT_LIST_CAP } from "./backoffice-invitations.ts";
import { campaignStatusSchema } from "./campaign.ts";
import {
  CREATOR_SEARCH_PAGE_MAX,
  creatorSearchBaseFiltersSchema,
  creatorSearchReasonSchema,
  creatorSearchSortSchema,
  creatorSearchVigilanceSchema,
} from "./creator-search.ts";
import {
  performanceScoreSchema,
  SCORE_NETWORKS,
  scoreNetworkSchema,
  trustScoreSchema,
} from "./scoring.ts";
import { countryCodeSchema } from "./signup.ts";

/** The issue of `page` beyond the cap of the base (RG76), the same word as the brand's. */
export const IDENTIFIED_SEARCH_PAGE_CAP_ISSUE = "page_cap";

/** The issue of `filters` the base refused (a facet closed in table, a list out of its bounds). */
export const IDENTIFIED_SEARCH_FILTERS_ISSUE = "invalid_filters";

/** G1: the status the creator declared at sign-up (04 `declared_status`). */
export const IDENTIFIED_DECLARED_STATUSES = ["individual", "business"] as const;
export const identifiedDeclaredStatusSchema = z.enum(
  IDENTIFIED_DECLARED_STATUSES,
);

/** G2: the five states of a creator profile (E1 lifted: a draft is searched and labelled). */
export const IDENTIFIED_PROFILE_STATES = [
  "draft",
  "pending_review",
  "published",
  "rejected",
  "suspended",
] as const;
export const identifiedProfileStateSchema = z.enum(IDENTIFIED_PROFILE_STATES);
export type IdentifiedProfileState = z.infer<
  typeof identifiedProfileStateSchema
>;

/** G4: the most open introductions a creator may carry for the filter to keep him (the base checks 0 to 50). */
export const IDENTIFIED_OPEN_INTRODUCTIONS_MAX = 50;

const codeSchema = z.string().regex(/^[A-Za-z0-9_]{1,64}$/);
/** G8: the agents in charge, lowercase identifiers as the base checks them (EC-L3G-04-10). */
const agentIdSchema = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
/** G9: a region of the shape of reference.regions, prefixed by its country. */
const regionCodeSchema = z.string().regex(/^[A-Z]{2}-[A-Z0-9]{1,8}$/);

/** A list of 1 to `max` distinct values: OR inside a facet (RG17). */
function list<T extends z.ZodType<string>>(item: T, max: number) {
  return z
    .array(item)
    .min(1)
    .max(max)
    .refine((values) => new Set(values).size === values.length, {
      message: "duplicate",
    });
}

/**
 * The filters of the identified view (modele §2): the facets of the base (F1 one code until Lot 5, D103), plus G1
 * (declared status), G2 (state of the profile), G8 (agent in charge), G9 (residence, with regions of
 * that country), G10 (the creator refuses at least one of the sectors). G3 is Lot 4 (EC-L3G-2).
 */
export const identifiedCreatorFiltersSchema =
  creatorSearchBaseFiltersSchema.extend({
    G1: list(identifiedDeclaredStatusSchema, 2).optional(),
    G2: list(identifiedProfileStateSchema, 5).optional(),
    /** G4 (L4E, 10 RG16): at most that many open introductions, 0 to 50. Identified view only, never the brand's. */
    G4: z
      .number()
      .int()
      .min(0)
      .max(IDENTIFIED_OPEN_INTRODUCTIONS_MAX)
      .optional(),
    /** G5: already proposed to the campaign of the search (true) or not (false); needs `campaignId` (400 without). */
    G5: z.boolean().optional(),
    /** G6: never proposed to anyone; `true` alone. */
    G6: z.literal(true).optional(),
    G8: list(agentIdSchema, 20).optional(),
    G9: z
      .strictObject({
        country: countryCodeSchema,
        regions: list(regionCodeSchema, 20).optional(),
      })
      .refine(
        (residence) =>
          (residence.regions ?? []).every((region) =>
            region.startsWith(`${residence.country}-`),
          ),
        { message: "region_of_another_country", path: ["regions"] },
      )
      .optional(),
    G10: list(codeSchema, 20).optional(),
  });
export type IdentifiedCreatorFilters = z.infer<
  typeof identifiedCreatorFiltersSchema
>;

/** POST /v1/bo/creator-search: the whole entry, nothing else (no size of page, RG76). */
export const identifiedCreatorSearchBodySchema = z.strictObject({
  filters: identifiedCreatorFiltersSchema,
  sort: creatorSearchSortSchema.default("default"),
  page: z.number().int().min(1).max(CREATOR_SEARCH_PAGE_MAX).default(1),
  /** The campaign of origin: any admitted campaign; the others answer as an unknown one (T14). */
  campaignId: z.uuid().optional(),
  /** The prefill the filters were drawn from (CA56): an own one, of the same campaign, under 24 h. */
  prefillId: z.uuid().optional(),
});
export type IdentifiedCreatorSearchBody = z.infer<
  typeof identifiedCreatorSearchBodySchema
>;

/** The badge a line holds, the best one: its level and its state, never its evidence (EC-L3G-04-4). */
export const identifiedNetworkBadgeSchema = z.strictObject({
  level: z.enum(["account_verified", "audience_verified"]),
  state: z.enum(["active", "to_refresh"]),
});

/** One line of network, its EXACT figures as the creator record serves them (modele §1, -2). */
export const identifiedNetworkSchema = z.strictObject({
  network: z.string(),
  isPrimary: z.boolean(),
  pseudonym: z.string().nullable(),
  handle: z.string().nullable(),
  profileUrl: z.string().nullable(),
  followers: z.number().int().nullable(),
  postsLast30Days: z.number().int().nullable(),
  avgComments: z.number().int().nullable(),
  engagementBp: z.number().int().nullable(),
  measuredAt: z.iso.datetime().nullable(),
  source: z.enum(["declared", "agent_observed"]),
  badge: identifiedNetworkBadgeSchema.nullable(),
});
export type IdentifiedNetwork = z.infer<typeof identifiedNetworkSchema>;

/**
 * SAI-08 (jalons/sai/modele.md §6): where the figures behind a network's scores come from, the one word the
 * agent reads beside them. The two official-API provenances of the base (data, analytics) are one here.
 */
export const IDENTIFIED_SCORE_PROVENANCES = [
  "official_api",
  "agent_observed",
  "declared",
] as const;
export const identifiedScoreProvenanceSchema = z.enum(
  IDENTIFIED_SCORE_PROVENANCES,
);
export type IdentifiedScoreProvenance = z.infer<
  typeof identifiedScoreProvenanceSchema
>;

/**
 * SAI-08: the Trust and the Performance of ONE network exactly as layer A serves them (value, status, confidence,
 * period, codes: none computed here), and the provenance of the last snapshot behind them (null when none is
 * held). A network holding one of the two scores alone is not served. Repères only: they never order the page.
 */
export const identifiedNetworkScoresSchema = z.strictObject({
  network: scoreNetworkSchema,
  provenance: identifiedScoreProvenanceSchema.nullable(),
  trust: trustScoreSchema,
  performance: performanceScoreSchema,
});
export type IdentifiedNetworkScores = z.infer<
  typeof identifiedNetworkScoresSchema
>;

/**
 * RUD-04 (E13-Q01, S-1 (2)): the cover of a card, the first approved visual (by its place) of a PUBLISHED
 * storefront, its sides only: never its key, its caption nor its bytes, which leave at their own request,
 * journaled. A storefront not published has none (the screen shows a neutral photo).
 */
export const identifiedCoverVisualSchema = z.strictObject({
  id: z.uuid(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});
export type IdentifiedCoverVisual = z.infer<typeof identifiedCoverVisualSchema>;

/**
 * L4E (l4e/modele.md §4; 10 RG16, RG64): what the INFLUXX proposals say of a creator, for the cards of the
 * identified view only. Counts, booleans and one refusal's reference: never a text, a motive nor an amount
 * (D48, D78); the party that declined is not named (04 §5.6).
 */
export const identifiedProposalFactsSchema = z.strictObject({
  /** G4: introductions open now (pending_review, in_review, approved and not yet revealed). */
  openIntroductions: z.number().int().min(0),
  /** G5: an INFLUXX proposal on the campaign of the search, any status; null without a campaign. */
  proposedToCampaign: z.boolean().nullable(),
  /** G6: no INFLUXX proposal anywhere, whatever its status. */
  neverProposed: z.boolean(),
  /** RG64: the latest refusal of a party on the campaign, and whether an administrator authorised a renewal. */
  declinedOnCampaign: z
    .strictObject({
      introductionId: z.uuid(),
      reference: z.string(),
      declinedAt: z.iso.datetime().nullable(),
      renewalAuthorised: z.boolean(),
    })
    .nullable(),
});
export type IdentifiedProposalFacts = z.infer<
  typeof identifiedProposalFactsSchema
>;

/** A row of the identified view (modele §1): identities and exact values, the reasons of the card. */
export const identifiedCreatorRowSchema = z.strictObject({
  accountId: z.uuid(),
  alias: z.string(),
  /** G2: the state of the profile; a profile never published is labelled by it. */
  status: identifiedProfileStateSchema,
  /** G1: what the creator declared at sign-up. */
  declaredStatus: identifiedDeclaredStatusSchema.nullable(),
  legalName: z.string().nullable(),
  city: z.string().nullable(),
  residence: z.strictObject({
    country: z.string(),
    region: z.string().nullable(),
  }),
  ownerAgent: z
    .strictObject({
      accountId: z.uuid(),
      firstName: z.string().nullable(),
    })
    .nullable(),
  refusedSectors: z.array(z.string()),
  /** RG71: an active block of the pair with the brand of the campaign; false without a campaign. */
  blocked: z.boolean(),
  networks: z.array(identifiedNetworkSchema),
  mainAudience: z
    .strictObject({
      country: z.string(),
      sharePercent: z.number().nullable(),
    })
    .nullable(),
  reasons: z.array(creatorSearchReasonSchema).max(4),
  vigilance: creatorSearchVigilanceSchema.nullable(),
  /** RUD-04 (E13-Q01): the headline of the storefront as it is live (a revision waiting is not it). */
  headline: z.string().nullable(),
  /** RUD-04 (E13-Q01): codes of `reference.topics`, worded by the screen. */
  topics: z.strictObject({
    primary: z.string().nullable(),
    secondary: z.array(z.string()).max(ACCOUNT_CREATOR_SECONDARY_TOPICS_MAX),
  }),
  /** RUD-04 (E13-Q01): null for a storefront not published or without an approved visual. */
  coverVisual: identifiedCoverVisualSchema.nullable(),
  /** SAI-08 (sai/modele.md §6): the scores of the networks that hold both, read by the journaled door; [] when none. */
  scores: z.array(identifiedNetworkScoresSchema).max(SCORE_NETWORKS.length),
  /** L4E (modele §4): the facts G4 to G6 and the refusal on the campaign, served in this view alone. */
  proposal: identifiedProposalFactsSchema,
});
export type IdentifiedCreatorRow = z.infer<typeof identifiedCreatorRowSchema>;

/**
 * POST /v1/bo/creator-search, 200: the page, with the exact count. `nextPage` is null at the end and
 * at the cap; `capReached` says the cap hides rows (RG76). A page beyond the cap is a 400 on `page`.
 */
export const identifiedCreatorSearchResponseSchema = z.strictObject({
  state: z.literal("results"),
  total: z.number().int().min(0),
  page: z.number().int().min(1).max(CREATOR_SEARCH_PAGE_MAX),
  nextPage: z.number().int().min(2).max(CREATOR_SEARCH_PAGE_MAX).nullable(),
  capReached: z.boolean(),
  rows: z.array(identifiedCreatorRowSchema),
});
export type IdentifiedCreatorSearchResponse = z.infer<
  typeof identifiedCreatorSearchResponseSchema
>;

/** The facets a prefill may propose (modele §4): never F17, a right, an exclusivity, an age, a tranche. */
export const campaignPrefillFiltersSchema = creatorSearchBaseFiltersSchema.pick(
  {
    F1: true,
    F3: true,
    F4: true,
    F6: true,
    F8: true,
    F11: true,
  },
);
export type CampaignPrefillFilters = z.infer<
  typeof campaignPrefillFiltersSchema
>;

export const campaignPrefillParamsSchema = z.strictObject({ id: z.uuid() });
export type CampaignPrefillParams = z.infer<typeof campaignPrefillParamsSchema>;

/** POST /v1/bo/campaigns/:id/creator-prefill, 200: the proposed filters and the line that journals them. */
export const campaignPrefillResponseSchema = z.strictObject({
  prefillId: z.uuid(),
  campaign: z.strictObject({ id: z.uuid(), title: z.string() }),
  filters: campaignPrefillFiltersSchema,
});
export type CampaignPrefillResponse = z.infer<
  typeof campaignPrefillResponseSchema
>;

// ---------------------------------------------------------------------------------------------
// POST /v1/bo/campaigns/linkable/search (RUD-04; jalons/rud/modele-archi.md §4 E13-Q02; modele-secu.md
// S-7, S-9, RUD-T04.3)
// - The campaigns « Liée à » may name: ADMITTED ones (pending_review, published, paused, closed, not
//   erased: the predicate of search.is_admitted_campaign, 0322), any brand's; the door of 0328 stays the
//   judge of the campaign a search names, so a drift here can only refuse, never widen (S-9).
// - `brand` filters the trading name (`advertiser_profiles.legal_name`), taken literally (`%` and `_` are
//   no wildcards); never the registered name (S-7), a contact, a budget nor any amount (D48, D78).
// - A read only, by cursor (POST: a cursor never travels in a URL), 50 at most, no total (15 RG34).
// ---------------------------------------------------------------------------------------------

export const LINKABLE_CAMPAIGNS_PAGE_SIZE_DEFAULT = 20;
export const LINKABLE_CAMPAIGNS_PAGE_SIZE_MAX = 50;
export const LINKABLE_CAMPAIGN_BRAND_MIN = 2;
export const LINKABLE_CAMPAIGN_BRAND_MAX = 80;

export const linkableCampaignsSearchSchema = z.strictObject({
  brand: z
    .string()
    .trim()
    .min(LINKABLE_CAMPAIGN_BRAND_MIN)
    .max(LINKABLE_CAMPAIGN_BRAND_MAX)
    .optional(),
  cursor: accountsCursorSchema.optional(),
  limit: z
    .number()
    .int()
    .min(1)
    .max(LINKABLE_CAMPAIGNS_PAGE_SIZE_MAX)
    .default(LINKABLE_CAMPAIGNS_PAGE_SIZE_DEFAULT),
});
export type LinkableCampaignsSearch = z.infer<
  typeof linkableCampaignsSearchSchema
>;
/** What a caller sends (the page size may be left to its default). */
export type LinkableCampaignsSearchBody = z.input<
  typeof linkableCampaignsSearchSchema
>;

/** The states of an admitted campaign (0322 `search.is_admitted_campaign`). */
export const linkableCampaignStatusSchema = campaignStatusSchema.extract([
  "pending_review",
  "published",
  "paused",
  "closed",
]);

/** One campaign « Liée à » may name, the most recently changed first. */
export const linkableCampaignSchema = z.strictObject({
  campaignId: z.uuid(),
  title: z.string().nullable(),
  status: linkableCampaignStatusSchema,
  /** The trading name of the brand, never its registered name (S-7). */
  brandName: z.string().nullable(),
  advertiserAccountId: z.uuid(),
});
export type LinkableCampaign = z.infer<typeof linkableCampaignSchema>;

export const linkableCampaignsResponseSchema = z.strictObject({
  items: z.array(linkableCampaignSchema).max(LINKABLE_CAMPAIGNS_PAGE_SIZE_MAX),
  /** Null at the last page; no total (15 RG34). */
  nextCursor: accountsCursorSchema.nullable(),
});
export type LinkableCampaignsResponse = z.infer<
  typeof linkableCampaignsResponseSchema
>;

// ---------------------------------------------------------------------------------------------
// GET /v1/bo/agents (RUD-04; jalons/rud/modele-archi.md §4 E13-Q03; modele-secu.md RUD-T04.4)
// - The first names of the team, for the filter G8 (« Responsable »): the active internal accounts of
//   role agent or admin, the break-glass account left out, by first name, 200 at most.
// - An identifier and a first name, nothing else: the address, the role and the state stay at
//   /v1/bo/internal-accounts (an administrator's).
// ---------------------------------------------------------------------------------------------

export const backofficeAgentSchema = z.strictObject({
  accountId: z.uuid(),
  firstName: z.string().nullable(),
});
export type BackofficeAgent = z.infer<typeof backofficeAgentSchema>;

export const backofficeAgentsResponseSchema = z.strictObject({
  agents: z.array(backofficeAgentSchema).max(INTERNAL_ACCOUNT_LIST_CAP),
});
export type BackofficeAgentsResponse = z.infer<
  typeof backofficeAgentsResponseSchema
>;
