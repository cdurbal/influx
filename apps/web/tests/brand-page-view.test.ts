// The page of a brand as a creator reads it (docs/mvp/22-refonte-ux-ui E05b.1-T02, T04; 06 RG4, RG73, RG74; D11, D46;
// jalons/rui/modele-archi.md §3, modele-po.md E05b-Q4 to Q11): every field the record serves is drawn and nothing
// else, a field without a value draws nothing, the facts are the ones apps/api compared (never a score), the
// campaigns come in the order served with their count and `more` from the same answer. Pure functions, no browser.
import { COMPANY_SIZE_BANDS } from "@influx/contracts/brand-profile";
import {
  CAMPAIGN_STATUSES,
  campaignSummarySchema,
  type CampaignSummary,
} from "@influx/contracts/campaign";
import {
  openCampaignBrandCampaignsResponseSchema,
  openCampaignRecordResponseSchema,
  type OpenCampaignBrandCampaignsResponse,
  type OpenCampaignRecordResponse,
} from "@influx/contracts/open-campaigns";
import { describe, expect, it } from "vitest";
import {
  BRAND_PREVIEW_CAMPAIGNS_MAX,
  brandGlanceOf,
  brandPageViewOf,
  brandPreviewCampaignsOf,
  type BrandPageLabels,
} from "@/components/campaign/brand-page-view";
import enCampaign from "@/locales/en/campaign.json" with { type: "json" };
import frCampaign from "@/locales/fr/campaign.json" with { type: "json" };

/** Labels that write where each word comes from, so that a line is traced to its source. */
const LABELS: BrandPageLabels = {
  row: (scope, key) => `${scope}:${key}`,
  option: (group, code) => `${group}/${code}`,
  country: (code) => `country/${code}`,
  language: (code) => `language/${code}`,
  civilDate: (date) => `date/${date}`,
  yes: "yes",
  no: "no",
  deliverable: (quantity, network, format) =>
    `${quantity}x ${network} ${format}`,
  nature: (kind) => `nature/${kind}`,
  notice: "notice",
  badge: (since) => `badge/${since}`,
  list: (items) => items.join(" + "),
  sizeBand: (code) => `sizeBand/${code}`,
};

const CREATOR_VIEW = {
  title: "Test de notre gamme",
  campaignType: "product_review",
  publicSummary: "Un résumé public.",
  brief: "Un brief.\nSur deux lignes.",
  productDescription: "Trois soins du visage.",
  productSector: "beauty_personal_care",
  restrictions: "Pas de promesse excessive.",
  keyMessages: ["Un message clé de plus de dix caractères"],
  productIsSent: true,
  creatorKeepsProduct: false,
  shippingCostsBorneBy: "brand",
  deliverables: [
    { networkCode: "instagram", formatCode: "instagram_reel", quantity: 2 },
  ],
  networks: ["instagram"],
  usageRights: "organic_repost",
  usageRightsDuration: "3m",
  usageRightsTerritoryScope: "selected_countries",
  usageRightsTerritories: ["FR", "BE"],
  exclusivity: "le_1m",
  contentReviewDelay: "5bd",
  audienceCountries: ["FR"],
  audienceLanguages: ["fr"],
  audienceTopics: ["beauty"],
  audienceBands: ["micro"],
  audienceAgeBands: ["25_34"],
  audienceGender: "mixed",
  remunerationKind: "cash",
  creatorsWanted: 3,
  applicationsCloseOn: "2027-02-10",
  contentDueOn: "2027-02-20",
  startsOn: "2027-03-01",
  endsOn: "2027-04-01",
  requestedItems: ["motivation_message"],
  photos: [],
} as const;

const BRAND_VIEW: OpenCampaignRecordResponse["brand"] = {
  companyName: "Maison Aurore",
  tagline: "Des soins du visage, formulés en Belgique.",
  hasLogo: true,
  primarySector: "beauty_personal_care",
  secondarySectors: ["fashion"],
  companySize: "11_50",
  country: "BE",
  targetMarkets: ["FR", "BE"],
  workingLanguages: ["fr", "en"],
  presentation: "Une maison de soins.",
  topics: ["beauty", "wellness"],
  networks: ["instagram", "tiktok"],
  formats: ["instagram_reel"],
  audienceCountries: ["FR"],
  usageRights: ["organic_repost", "media_buy"],
  exclusivityBand: "le_1m",
  collaborationRhythm: "recurring",
  offersNonMonetary: false,
  contactRole: "marketing",
  badge: { since: "2026-11-01T10:00:00.000Z" },
  firstPublishedYear: 2025,
};

const ANCHOR = "7d6f1c43-6a0c-4cc4-9f0b-1c1f5f6d2a01";
const OTHER = "7d6f1c43-6a0c-4cc4-9f0b-1c1f5f6d2a02";

function record(
  brand: Partial<OpenCampaignRecordResponse["brand"]> = {},
  facts: OpenCampaignRecordResponse["comparedFacts"]["brand"] = [],
): OpenCampaignRecordResponse {
  // The fixture is the contract's own shape: a key the schema refuses (a website, a contact) fails here.
  return openCampaignRecordResponseSchema.parse({
    id: ANCHOR,
    publishedOn: "2026-11-10",
    campaign: CREATOR_VIEW,
    brand: { ...BRAND_VIEW, ...brand },
    remunerationNotice: "campaign.budget.negotiate",
    comparedFacts: { campaign: [], brand: facts },
  });
}

function campaigns(
  items: { id: string; title: string | null; closeOn: string | null }[],
  more = false,
): OpenCampaignBrandCampaignsResponse {
  return openCampaignBrandCampaignsResponseSchema.parse({
    items: items.map(({ id, title, closeOn }) => ({
      id,
      publishedOn: "2026-11-10",
      campaign: { title, applicationsCloseOn: closeOn },
    })),
    more,
  });
}

const TWO = campaigns([
  { id: OTHER, title: "Coffret", closeOn: null },
  { id: ANCHOR, title: "Test de notre gamme", closeOn: "2027-02-10" },
]);

describe("E05b.1-T04: every field served, nothing else", () => {
  it("draws each field of the brand view the mockup draws, in its place: head, glance, four groups, four lines (E05b-Q4, Q5, Q11; E05b.1-CA02, E05b.1-CA03, E05b.1-CA04, E05b.1-CA08, E05b.1-CA09; jalons/ruh R4d §9, §14, §15)", () => {
    const view = brandPageViewOf(record(), TWO, LABELS);
    expect(view).toEqual({
      campaignTitle: "Test de notre gamme",
      name: "Maison Aurore",
      hasLogo: true,
      badge: "badge/2026-11-01T10:00:00.000Z",
      meta: "reference.sector/beauty_personal_care · country/BE",
      tagline: "Des soins du visage, formulés en Belgique.",
      presentation: "Une maison de soins.",
      companySize: "sizeBand/11_50",
      since: "2025",
      facts: [],
      campaigns: [
        { id: OTHER, title: "Coffret", deadline: null },
        {
          id: ANCHOR,
          title: "Test de notre gamme",
          deadline: "date/2027-02-10",
        },
      ],
      count: 2,
      more: false,
      nearestDeadline: "date/2027-02-10",
      looking: [
        {
          group: "topics",
          items: ["reference.topic/beauty", "reference.topic/wellness"],
        },
        {
          group: "networksFormats",
          items: [
            "reference.network/instagram",
            "reference.network/tiktok",
            "reference.format/instagram_reel",
          ],
        },
        { group: "audienceCountries", items: ["country/FR"] },
        {
          group: "workingLanguages",
          items: ["workingLanguage/fr", "workingLanguage/en"],
        },
      ],
      work: [
        { line: "collaborationRhythm", value: "rhythm/recurring" },
        {
          line: "usageRights",
          value:
            "reference.usage_right/organic_repost + reference.usage_right/media_buy",
        },
        { line: "exclusivity", value: "exclusivity/le_1m" },
        { line: "nonMonetary", value: "no" },
      ],
    });
  });

  it("draws nothing for a value that is null or a list that is empty: no badge, no size, no group, no line, the country alone (E05b.1-CA02, E05b.1-CA03, E05b.1-CA04)", () => {
    const view = brandPageViewOf(
      record({
        hasLogo: false,
        primarySector: null,
        secondarySectors: [],
        companySize: null,
        targetMarkets: [],
        workingLanguages: [],
        presentation: "   ",
        topics: [],
        networks: [],
        formats: [],
        audienceCountries: [],
        usageRights: [],
        exclusivityBand: null,
        collaborationRhythm: null,
        offersNonMonetary: null,
        contactRole: null,
        badge: null,
        tagline: null,
        firstPublishedYear: null,
      }),
      TWO,
      LABELS,
    );
    expect(view.badge).toBeNull();
    expect(view.tagline).toBeNull();
    expect(view.since).toBeNull();
    expect(view.companySize).toBeNull();
    expect(view.presentation).toBeNull();
    expect(view.hasLogo).toBe(false);
    expect(view.meta).toBe("country/BE");
    expect(view.looking).toEqual([]);
    expect(view.work).toEqual([]);
  });

  it("lists the campaigns in the order served, the count and `more` from the same answer (E05b.1-CA05, S17)", () => {
    const ten = campaigns(
      Array.from({ length: 10 }, (_, index) => ({
        id: `7d6f1c43-6a0c-4cc4-9f0b-1c1f5f6d2a${String(index + 10)}`,
        title: `Campagne ${index}`,
        closeOn: `2027-01-${String(index + 10)}`,
      })),
      true,
    );
    const view = brandPageViewOf(record(), ten, LABELS);
    expect(view.campaigns.map((item) => item.title)).toEqual(
      Array.from({ length: 10 }, (_, index) => `Campagne ${index}`),
    );
    expect(view.count).toBe(10);
    expect(view.more).toBe(true);
    expect(view.nearestDeadline).toBe("date/2027-01-10");
    // neither network, format nor country on a line (E05b.1-S17)
    expect(Object.keys(view.campaigns[0] ?? {}).sort()).toEqual([
      "deadline",
      "id",
      "title",
    ]);
  });
});

describe("E05b.1-T02, E05b.1-CA06: the compared facts, never a score", () => {
  it("writes the facts apps/api served, in their order, labels only: the topics as a list, the country by name", () => {
    const view = brandPageViewOf(
      record({}, [
        { kind: "topic", topics: ["beauty", "wellness"] },
        { kind: "audience_country", country: "FR" },
      ]),
      TWO,
      LABELS,
    );
    expect(view.facts).toEqual([
      {
        kind: "topic",
        count: 2,
        topics: "reference.topic/beauty + reference.topic/wellness",
      },
      { kind: "audience_country", country: "country/FR" },
    ]);
    expect(JSON.stringify(view.facts)).not.toMatch(/score|%|rank|\/10/i);
  });

  it("has no fact when apps/api served none: the section is absent", () => {
    expect(brandPageViewOf(record(), TWO, LABELS).facts).toEqual([]);
  });
});

describe("R4e: the short bands of a company size, in French and in English (jalons/ruh R4d §9)", () => {
  const EXPECTED = {
    fr: {
      "1_10": "1–10",
      "11_50": "11–50",
      "51_250": "51–250",
      "251_1000": "251–1 000",
      "1001_plus": "1 000+",
    },
    en: {
      "1_10": "1–10",
      "11_50": "11–50",
      "51_250": "51–250",
      "251_1000": "251–1,000",
      "1001_plus": "1,000+",
    },
  } as const;
  const FILES = { fr: frCampaign, en: enCampaign } as const;

  for (const locale of ["fr", "en"] as const) {
    it(`writes every band of the contract short in ${locale}, under the one unit « people » of the glance`, () => {
      const bands = FILES[locale].brandPage.glance.sizeBand as Record<
        string,
        string
      >;
      expect(Object.keys(bands).sort()).toEqual([...COMPANY_SIZE_BANDS].sort());
      for (const code of COMPANY_SIZE_BANDS) {
        expect(bands[code], code).toBe(EXPECTED[locale][code]);
      }
    });
  }

  it("serves the short band through the labels, never the long one of the profile form", () => {
    expect(brandPageViewOf(record(), TWO, LABELS).companySize).toBe(
      "sizeBand/11_50",
    );
  });
});

describe("R4g (D106): the tagline under the name and the year on INFLUXX, the last cell of the glance", () => {
  it("draws the tagline served, and none when it is null or blank", () => {
    expect(brandPageViewOf(record(), TWO, LABELS).tagline).toBe(
      "Des soins du visage, formulés en Belgique.",
    );
    expect(
      brandPageViewOf(record({ tagline: null }), TWO, LABELS).tagline,
    ).toBeNull();
    expect(
      brandPageViewOf(record({ tagline: "   " }), TWO, LABELS).tagline,
    ).toBeNull();
  });

  it("writes the year served as it comes, with no separator, under « sur INFLUXX depuis » / « on INFLUXX since »", () => {
    const view = brandPageViewOf(record(), TWO, LABELS);
    expect(view.since).toBe("2025");
    expect(
      brandPageViewOf(record({ firstPublishedYear: 2030 }), TWO, LABELS).since,
    ).toBe("2030");
    expect(frCampaign.brandPage.glance.since).toBe("sur INFLUXX depuis");
    expect(enCampaign.brandPage.glance.since).toBe("on INFLUXX since");
    // the same digits in both languages: neither « 2 025 » nor « 2,025 »
    expect(view.since).toMatch(/^\d{4}$/);
  });

  it("has no year before the first publication: the cell is absent", () => {
    const view = brandPageViewOf(
      record({ firstPublishedYear: null }),
      TWO,
      LABELS,
    );
    expect(view.since).toBeNull();
    expect(brandGlanceOf(view).map((cell) => cell.cell)).toEqual([
      "verified",
      "campaigns",
      "people",
    ]);
  });

  it("puts the cells in the order of the mockup, the year last, and draws only those with a value", () => {
    const view = brandPageViewOf(record(), TWO, LABELS);
    expect(brandGlanceOf(view)).toEqual([
      { cell: "verified", value: "badge/2026-11-01T10:00:00.000Z" },
      { cell: "campaigns", value: 2 },
      { cell: "people", value: "sizeBand/11_50" },
      { cell: "since", value: "2025" },
    ]);
    const bare = brandPageViewOf(
      record({ badge: null, companySize: null }),
      campaigns([]),
      LABELS,
    );
    expect(brandGlanceOf(bare)).toEqual([{ cell: "since", value: "2025" }]);
  });
});

/** A line of `GET /v1/me/campaigns`, parsed by the contract. */
function summary(
  id: string,
  status: CampaignSummary["status"],
  closeOn: string | null,
  title: string | null = `Campagne ${id.slice(-2)}`,
): CampaignSummary {
  return campaignSummarySchema.parse({
    id,
    title,
    status,
    createdAt: "2026-11-01T10:00:00.000Z",
    updatedAt: "2026-11-02T10:00:00.000Z",
    submittedAt: status === "draft" ? null : "2026-11-01T11:00:00.000Z",
    applicationsCloseOn: closeOn,
    startsOn: null,
    endsOn: null,
    refusal: null,
    missingCount: status === "draft" ? 3 : null,
  });
}

const uuid = (index: number) =>
  `7d6f1c43-6a0c-4cc4-9f0b-1c1f5f6d2c${String(index).padStart(2, "0")}`;

describe("R4e: the open campaigns of the brand's preview, from its own list (jalons/ruh R4d §13)", () => {
  it("keeps the published ones alone: a draft, one in review, paused, closed or refused is seen by no creator", () => {
    const list = CAMPAIGN_STATUSES.map((status, index) =>
      summary(uuid(index), status, "2027-01-10"),
    );
    const listed = brandPreviewCampaignsOf(list, LABELS);
    expect(listed.campaigns.map((item) => item.id)).toEqual([
      uuid(CAMPAIGN_STATUSES.indexOf("published")),
    ]);
    expect(listed.count).toBe(1);
    expect(listed.more).toBe(false);
    for (const excluded of CAMPAIGN_STATUSES.filter(
      (status) => status !== "published",
    )) {
      expect(
        brandPreviewCampaignsOf([summary(uuid(1), excluded, null)], LABELS)
          .count,
        excluded,
      ).toBe(0);
    }
  });

  it("puts the nearest deadline first and those without one last, the order of the list kept between equals", () => {
    const listed = brandPreviewCampaignsOf(
      [
        summary(uuid(1), "published", null),
        summary(uuid(2), "published", "2027-03-01"),
        summary(uuid(3), "published", "2027-01-15"),
        summary(uuid(4), "published", null),
        summary(uuid(5), "published", "2027-01-15"),
      ],
      LABELS,
    );
    expect(listed.campaigns).toEqual([
      { id: uuid(3), title: "Campagne 03", deadline: "date/2027-01-15" },
      { id: uuid(5), title: "Campagne 05", deadline: "date/2027-01-15" },
      { id: uuid(2), title: "Campagne 02", deadline: "date/2027-03-01" },
      { id: uuid(1), title: "Campagne 01", deadline: null },
      { id: uuid(4), title: "Campagne 04", deadline: null },
    ]);
    expect(listed.nearestDeadline).toBe("date/2027-01-15");
    // titles, states and deadlines only: neither an amount nor a band reaches a line (D48, D78)
    expect(Object.keys(listed.campaigns[0] ?? {}).sort()).toEqual([
      "deadline",
      "id",
      "title",
    ]);
  });

  it("lists 10 at most, and says there are more beyond", () => {
    const eleven = Array.from({ length: 11 }, (_, index) =>
      summary(uuid(index), "published", `2027-01-${String(index + 10)}`),
    );
    const listed = brandPreviewCampaignsOf(eleven, LABELS);
    expect(BRAND_PREVIEW_CAMPAIGNS_MAX).toBe(10);
    expect(listed.campaigns.map((item) => item.id)).toEqual(
      eleven.slice(0, 10).map((item) => item.id),
    );
    expect(listed.count).toBe(10);
    expect(listed.more).toBe(true);
    expect(brandPreviewCampaignsOf(eleven.slice(0, 10), LABELS).more).toBe(
      false,
    );
  });

  it("has nothing to list without a published campaign: no campaign, no deadline", () => {
    expect(
      brandPreviewCampaignsOf(
        [summary(uuid(1), "draft", "2027-01-10")],
        LABELS,
      ),
    ).toEqual({ campaigns: [], count: 0, more: false, nearestDeadline: null });
    expect(brandPreviewCampaignsOf([], LABELS)).toEqual({
      campaigns: [],
      count: 0,
      more: false,
      nearestDeadline: null,
    });
  });
});
