// The page of a brand as a creator reads it (docs/mvp/22-refonte-ux-ui E05b.1-T02, T04; 06 RG4, RG73, RG74; D11, D46;
// jalons/rui/modele-archi.md §3, modele-po.md E05b-Q4 to Q11): every field the record serves is drawn and nothing
// else, a field without a value draws nothing, the facts are the ones apps/api compared (never a score), the
// campaigns come in the order served with their count and `more` from the same answer. Pure functions, no browser.
import {
  openCampaignBrandCampaignsResponseSchema,
  openCampaignRecordResponseSchema,
  type OpenCampaignBrandCampaignsResponse,
  type OpenCampaignRecordResponse,
} from "@influx/contracts/open-campaigns";
import { describe, expect, it } from "vitest";
import {
  brandPageViewOf,
  type BrandPageLabels,
} from "@/components/campaign/brand-page-view";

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
  section: (id) => `section/${id}`,
  badge: (since) => `badge/${since}`,
  list: (items) => items.join(" + "),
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
} as const;

const BRAND_VIEW: OpenCampaignRecordResponse["brand"] = {
  companyName: "Maison Aurore",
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
  it("draws each field of the brand view in its place: head, glance, groups, lines (E05b-Q4, Q5, Q11; E05b.1-CA02, E05b.1-CA03, E05b.1-CA04, E05b.1-CA08, E05b.1-CA09)", () => {
    const view = brandPageViewOf(record(), TWO, LABELS);
    expect(view).toEqual({
      campaignTitle: "Test de notre gamme",
      name: "Maison Aurore",
      hasLogo: true,
      badge: "badge/2026-11-01T10:00:00.000Z",
      meta: "reference.sector/beauty_personal_care · country/BE",
      presentation: "Une maison de soins.",
      companySize: "companySize/11_50",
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
          group: "networks",
          items: ["reference.network/instagram", "reference.network/tiktok"],
        },
        { group: "formats", items: ["reference.format/instagram_reel"] },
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
        { line: "contactRole", value: "contactRole/marketing" },
        { line: "targetMarkets", value: "country/FR + country/BE" },
        { line: "secondarySectors", value: "reference.sector/fashion" },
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
      }),
      TWO,
      LABELS,
    );
    expect(view.badge).toBeNull();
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
