// D129 (3): the entry of the creator's feed under its filters and the page count of its answer
// (docs/mvp/11 RG27, RG29, RG36 amended; D48, D78: C5 suspended, no amount anywhere).
import { describe, expect, it } from "vitest";
import {
  OPEN_CAMPAIGN_FILTER_KEYS,
  openCampaignFiltersSchema,
  openCampaignsResponseSchema,
  openCampaignsSearchBodySchema,
} from "../src/open-campaigns.ts";

describe("POST /v1/open-campaigns/search, body", () => {
  it("defaults to the feed whole, the most recent first, page 1", () => {
    expect(openCampaignsSearchBodySchema.parse({})).toEqual({
      filters: {},
      sort: "recent",
      page: 1,
    });
  });

  it("accepts every criterion of RG27 at the pilot, lists of 1 to 20 distinct codes and the two booleans", () => {
    const filters = {
      topics: ["beauty", "food"],
      networks: ["instagram"],
      formats: ["instagram_reel", "youtube_video"],
      audienceCountries: ["FR", "BE"],
      remunerationKinds: ["cash", "gift_only"],
      canApply: true,
      productSent: false,
    };
    expect(
      openCampaignsSearchBodySchema.parse({
        filters,
        sort: "deadline",
        page: 3,
      }),
    ).toEqual({ filters, sort: "deadline", page: 3 });
    expect(
      openCampaignFiltersSchema.safeParse({
        topics: Array.from({ length: 20 }, (_, n) => `topic_${n}`),
      }).success,
    ).toBe(true);
  });

  it("refuses an empty list, a duplicate, more than 20 codes, an unknown nature, a lower-case country and a code outside plain characters", () => {
    for (const filters of [
      { topics: [] },
      { networks: ["instagram", "instagram"] },
      { formats: Array.from({ length: 21 }, (_, n) => `format_${n}`) },
      { remunerationKinds: ["salary"] },
      { audienceCountries: ["fr"] },
      { topics: ["beauté"] },
      { topics: "beauty" },
      { canApply: "true" },
    ]) {
      expect(
        openCampaignFiltersSchema.safeParse(filters).success,
        JSON.stringify(filters),
      ).toBe(false);
    }
  });

  it("holds no amount, band, currency nor size (C5 suspended, D78): any other key is refused", () => {
    for (const filters of [
      { minimumAmount: 100 },
      { priceBand: "500_1000" },
      { currency: "EUR" },
    ]) {
      expect(openCampaignFiltersSchema.safeParse(filters).success).toBe(false);
    }
    expect(
      openCampaignsSearchBodySchema.safeParse({ limit: 100 }).success,
    ).toBe(false);
    expect(Object.keys(openCampaignFiltersSchema.shape)).toEqual([
      ...OPEN_CAMPAIGN_FILTER_KEYS,
    ]);
  });

  it("refuses a sort or a page outside the contract", () => {
    for (const body of [
      { sort: "score" },
      { page: 0 },
      { page: 51 },
      { page: "2" },
    ]) {
      expect(openCampaignsSearchBodySchema.safeParse(body).success).toBe(false);
    }
  });
});

describe("the page of the feed, response", () => {
  const page = {
    total: 0,
    page: 1,
    pageCount: 1,
    nextPage: null,
    capReached: false,
    items: [],
  };

  it("carries the page count, at least 1 (D129 « Page n sur N »)", () => {
    expect(openCampaignsResponseSchema.parse(page)).toEqual(page);
    expect(
      openCampaignsResponseSchema.safeParse({ ...page, pageCount: 0 }).success,
    ).toBe(false);
    const without: Record<string, unknown> = { ...page };
    delete without.pageCount;
    expect(openCampaignsResponseSchema.safeParse(without).success).toBe(false);
  });
});
