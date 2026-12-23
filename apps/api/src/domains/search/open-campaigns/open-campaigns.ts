// The creator's read of the open campaigns, from the answers of the doors of the base to the strict
// contract (docs/mvp/11 RG15, RG16, RG21, RG24, RG35; 09 RG98; D46, D48, D78; jalons/l3d/modele.md §3,
// §4; fiche invariants 1, 2, 5). Nothing is read here but what a door returned, and every answer is
// checked WHOLE and strict before anything is chosen from it:
// - the campaign: the published snapshot, through campaignSnapshotSchema (the creator view as L3C froze
//   it from campaigns.campaign_creator_view(), its photos [] when published before 0341); the card
//   keeps the keys of its `.pick()` of that schema and the FIRST photo alone (D99);
// - the brand: the row of search.brand_public_row(), through publishedBrandPublicRowSchema (the exact
//   keys of PublishedBrandPublicRow), then brandPublicViewOf(), THE one mapping of the public view
//   (profiles/brand-public-view.ts); the card keeps the keys of its `.pick()` of the public view;
// - the notice « À négocier avec votre commercial » after the nature of the consideration (D78).
// A door's answer of another shape fails here (a 500), rather than reach a creator.
import {
  CAMPAIGN_REMUNERATION_NOTICE,
  campaignSnapshotSchema,
} from "@influx/contracts/campaign-creator-view";
import {
  openCampaignBrandCampaignsResponseSchema,
  openCampaignCardBrandSchema,
  openCampaignCardCampaignSchema,
  openCampaignCardSchema,
  openCampaignOfBrandSchema,
  openCampaignRecordResponseSchema,
  openCampaignsResponseSchema,
  type OpenCampaignBrandCampaignsResponse,
  type OpenCampaignCard,
  type OpenCampaignFilters,
  type OpenCampaignRecordResponse,
  type OpenCampaignsResponse,
  type OpenCampaignSort,
} from "@influx/contracts/open-campaigns";
import * as z from "zod";
import type { Transaction } from "../../../db/index.ts";
import {
  brandPublicViewOf,
  publishedBrandPublicRowSchema,
} from "../../profiles/brand-public-view.ts";
import { readCreatorPublicProjection } from "../../profiles/creator/public-projection.ts";
import {
  comparedFactsOf,
  type ComparedFactsCreator,
} from "./compared-facts.ts";
import {
  callOpenCampaignDoor,
  callOpenCampaignsDoor,
  callOpenCampaignsOfBrandDoor,
  readActiveTopicCodes,
} from "./repository.ts";

const civilDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** A refusal the base committed with its line: answered after the COMMIT (modele §7). */
export type OpenCampaignRefusal =
  | { outcome: "rate_limited"; retryAfterSeconds: number }
  | { outcome: "page_cap"; maxPages: number }
  | { outcome: "refused" };

const rateLimitedSchema = z.strictObject({
  outcome: z.literal("rate_limited"),
  retryAfterSeconds: z.number().int().min(1),
});

/** One item of the door of the feed (0314 §7.1): the snapshot whole and the brand row whole. */
const feedItemSchema = z.strictObject({
  id: z.uuid(),
  publishedOn: civilDateSchema,
  applicationsClosed: z.boolean(),
  campaign: campaignSnapshotSchema,
  brand: publishedBrandPublicRowSchema,
});

const feedAnswerSchema = z.discriminatedUnion("outcome", [
  z.strictObject({
    outcome: z.literal("served"),
    total: z.number().int().min(0),
    page: z.number().int().min(1),
    // 0425 (D129 « Page n sur N »): the pages a creator may reach, served as such
    pageCount: z.number().int().min(1),
    nextPage: z.number().int().min(2).nullable(),
    capReached: z.boolean(),
    items: z.array(feedItemSchema),
  }),
  z.strictObject({
    outcome: z.literal("page_cap"),
    maxPages: z.number().int().min(1),
  }),
  rateLimitedSchema,
]);

const recordAnswerSchema = z.discriminatedUnion("outcome", [
  z.strictObject({
    outcome: z.literal("served"),
    id: z.uuid(),
    publishedOn: civilDateSchema,
    campaign: campaignSnapshotSchema,
    brand: publishedBrandPublicRowSchema,
    // l4b/modele.md §5 (RG8, RG65, 0419): served to its sole applicant outside the open door, read only
    applicationsClosed: z.literal(true).optional(),
    paused: z.boolean().optional(),
  }),
  z.strictObject({ outcome: z.literal("refused") }),
  rateLimitedSchema,
]);

/** The keys of a `.pick()` schema, taken from a value already checked whole by its full schema. */
function pickOf<Schema extends z.ZodObject>(
  schema: Schema,
  whole: Readonly<Record<string, unknown>>,
): z.infer<Schema> {
  return schema.parse(
    Object.fromEntries(
      Object.keys(schema.shape).map((key) => [key, whole[key]]),
    ),
  );
}

/**
 * A card of the feed (RG15 at the pilot, modele §3): picks of the two views, nothing of its own; of the
 * photos of the snapshot, the first alone (D99 « carte C48 du fil (première photo) »).
 */
function cardOf(item: z.infer<typeof feedItemSchema>): OpenCampaignCard {
  return openCampaignCardSchema.parse({
    id: item.id,
    publishedOn: item.publishedOn,
    applicationsClosed: item.applicationsClosed,
    campaign: pickOf(openCampaignCardCampaignSchema, {
      ...item.campaign,
      photos: item.campaign.photos.slice(0, 1),
    }),
    brand: pickOf(openCampaignCardBrandSchema, brandPublicViewOf(item.brand)),
    remunerationNotice: CAMPAIGN_REMUNERATION_NOTICE,
  });
}

/**
 * The filters as the door reads them (0425): the criteria present alone, a boolean only when true (false is
 * no criterion, EC-D129-DB-1), so that the door and its journal never see an empty key.
 */
export function doorFiltersOf(
  filters: OpenCampaignFilters,
): Record<string, unknown> {
  const entry: Record<string, unknown> = {};
  const lists = [
    "topics",
    "networks",
    "formats",
    "audienceCountries",
    "remunerationKinds",
  ] as const;
  for (const key of lists) {
    const codes = filters[key];
    if (codes !== undefined && codes.length > 0) {
      entry[key] = codes;
    }
  }
  if (filters.canApply === true) {
    entry.canApply = true;
  }
  if (filters.productSent === true) {
    entry.productSent = true;
  }
  return entry;
}

/**
 * GET /v1/open-campaigns and POST /v1/open-campaigns/search: a page of the feed under its filters (none for
 * the GET), or the refusal the base journaled.
 */
export async function readOpenCampaigns(
  tx: Transaction,
  sort: OpenCampaignSort,
  page: number,
  filters: OpenCampaignFilters = {},
): Promise<OpenCampaignsResponse | OpenCampaignRefusal> {
  const answer = feedAnswerSchema.parse(
    await callOpenCampaignsDoor(tx, sort, page, doorFiltersOf(filters)),
  );
  if (answer.outcome !== "served") {
    return answer;
  }
  return openCampaignsResponseSchema.parse({
    total: answer.total,
    page: answer.page,
    pageCount: answer.pageCount,
    nextPage: answer.nextPage,
    capReached: answer.capReached,
    items: answer.items.map(cardOf),
  });
}

/**
 * The creator's own values a fact compares (modele-matching.md §2 « Appel »): his storefront through
 * THE module of layer A, read in the same transaction under his own role; none while it is not
 * published (§5, cold case: nothing is deduced from a draft).
 */
async function comparedCreatorOf(
  tx: Transaction,
  creatorAccountId: string,
): Promise<ComparedFactsCreator | null> {
  const layerA = await readCreatorPublicProjection(tx, creatorAccountId);
  if (layerA === null || !layerA.published) {
    return null;
  }
  const { primaryTopic, secondaryTopics, mainAudienceCountry } =
    layerA.projection;
  return { primaryTopic, secondaryTopics, mainAudienceCountry };
}

/**
 * GET /v1/open-campaigns/:id: the record of an open campaign, or the refusal the base journaled. RUD-07
 * (RU-25): on `served` alone, the compared facts of the campaign (the snapshot served) and of its brand
 * (the public view served) with the reader's published storefront; a refusal reads nothing more.
 */
export async function readOpenCampaign(
  tx: Transaction,
  campaignId: string,
  creatorAccountId: string,
): Promise<OpenCampaignRecordResponse | OpenCampaignRefusal> {
  const answer = recordAnswerSchema.parse(
    await callOpenCampaignDoor(tx, campaignId),
  );
  if (answer.outcome !== "served") {
    return answer;
  }
  const brand = brandPublicViewOf(answer.brand);
  const creator = await comparedCreatorOf(tx, creatorAccountId);
  const activeTopics: ReadonlySet<string> =
    creator === null ? new Set() : await readActiveTopicCodes(tx);
  return openCampaignRecordResponseSchema.parse({
    id: answer.id,
    publishedOn: answer.publishedOn,
    campaign: answer.campaign,
    brand,
    remunerationNotice: CAMPAIGN_REMUNERATION_NOTICE,
    // the applicant's read (RG8, RG65): no application possible, paused or not; absent on an open record
    ...(answer.paused === undefined
      ? {}
      : { applicationsClosed: true, paused: answer.paused }),
    comparedFacts: {
      campaign: comparedFactsOf(
        {
          topics: answer.campaign.audienceTopics,
          audienceCountries: answer.campaign.audienceCountries,
        },
        creator,
        activeTopics,
      ),
      brand: comparedFactsOf(
        { topics: brand.topics, audienceCountries: brand.audienceCountries },
        creator,
        activeTopics,
      ),
    },
  });
}

/** What the application of a creator needs of an open campaign: its deliverables, and whether it takes none. */
export type OpenCampaignDeliverables = {
  deliverables: { networkCode: string; formatCode: string }[];
  /** The record is served to its applicant outside the open door (greyed or paused): no application. */
  applicationsClosed: boolean;
};

/**
 * The deliverables (network, format) of an open campaign through the door of the record, or the refusal the
 * base journaled (L4B 04: the common formats of RG46 and RG47). Nothing else of the snapshot leaves.
 */
export async function readOpenCampaignDeliverables(
  tx: Transaction,
  campaignId: string,
): Promise<OpenCampaignDeliverables | OpenCampaignRefusal> {
  const answer = recordAnswerSchema.parse(
    await callOpenCampaignDoor(tx, campaignId),
  );
  if (answer.outcome !== "served") {
    return answer;
  }
  return {
    deliverables: answer.campaign.deliverables.map((line) => ({
      networkCode: line.networkCode,
      formatCode: line.formatCode,
    })),
    applicationsClosed: answer.applicationsClosed === true,
  };
}

/** One campaign of the door of the brand page (0337): the snapshot's title and deadline alone. */
const brandCampaignsAnswerSchema = z.discriminatedUnion("outcome", [
  z.strictObject({
    outcome: z.literal("served"),
    items: z.array(openCampaignOfBrandSchema),
    more: z.boolean(),
  }),
  z.strictObject({ outcome: z.literal("refused") }),
  rateLimitedSchema,
]);

/**
 * GET /v1/open-campaigns/:id/brand-campaigns (RUD-07, RU-24, S-3): the open campaigns of the brand of an
 * open campaign the reader sees, or the refusal the base journaled (the 404 of the record).
 */
export async function readOpenCampaignsOfBrand(
  tx: Transaction,
  campaignId: string,
): Promise<OpenCampaignBrandCampaignsResponse | OpenCampaignRefusal> {
  const answer = brandCampaignsAnswerSchema.parse(
    await callOpenCampaignsOfBrandDoor(tx, campaignId),
  );
  if (answer.outcome !== "served") {
    return answer;
  }
  return openCampaignBrandCampaignsResponseSchema.parse({
    items: answer.items,
    more: answer.more,
  });
}

/** Whether an answer is a refusal of the base rather than what the route serves. */
export function isRefusal<Served extends object>(
  value: Served | OpenCampaignRefusal,
): value is OpenCampaignRefusal {
  return "outcome" in value;
}
