// "What a creator sees" of a campaign (docs/mvp/09 RG102, CA15, CA68; D48, D78; jalons/l3b, commit 11; jalons/rug,
// commit 09): the brand as published, drawn from the answer of the creator view and from nothing else, the notices of
// the answer, the way back of the preview, and the texts of the translation files that no row of the reading may
// lack (the rows of the campaign themselves are campaign-read-view.test.ts). Pure functions, no browser.
import {
  campaignCreatorViewResponseSchema,
  type CampaignCreatorViewResponse,
} from "@influx/contracts/campaign-creator-view";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import enBrandProfile from "@/locales/en/brand-profile.json";
import enCampaign from "@/locales/en/campaign.json";
import frBrandProfile from "@/locales/fr/brand-profile.json";
import frCampaign from "@/locales/fr/campaign.json";
import {
  BRAND_OPTION_GROUPS,
  previewBrandOf,
  previewNoticesOf,
  previewOriginOf,
  previewOriginQuery,
  type PreviewLabels,
} from "@/components/campaign/campaign-preview-view";
import { campaignReadViewOf } from "@/components/campaign/campaign-read-view";

/** Labels that write where each word comes from, so that a row is traced to its source. */
const LABELS: PreviewLabels = {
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

const BRAND_VIEW: NonNullable<CampaignCreatorViewResponse["brand"]> = {
  companyName: "Maison Aurore",
  tagline: null,
  hasLogo: true,
  primarySector: "beauty_personal_care",
  secondarySectors: ["fashion"],
  companySize: "11_50",
  country: "FR",
  targetMarkets: ["FR", "BE"],
  workingLanguages: ["fr"],
  presentation: "Une maison de soins.",
  topics: ["beauty"],
  networks: ["instagram"],
  formats: ["instagram_reel"],
  audienceCountries: ["FR"],
  usageRights: ["organic_repost"],
  exclusivityBand: "le_1m",
  collaborationRhythm: "recurring",
  offersNonMonetary: true,
  contactRole: "marketing",
  badge: { since: "2026-11-01T10:00:00.000Z" },
  firstPublishedYear: null,
};

function answer(
  overrides: Partial<CampaignCreatorViewResponse["campaign"]> = {},
  brand: CampaignCreatorViewResponse["brand"] = { ...BRAND_VIEW },
): CampaignCreatorViewResponse {
  // The fixture is the contract's own shape: a key the schema refuses fails here before it fails a row.
  return campaignCreatorViewResponseSchema.parse({
    campaign: { ...CREATOR_VIEW, ...overrides },
    remunerationNotice: "campaign.budget.negotiate",
    brand,
  });
}

describe("L3B-11: the brand as a creator sees it (06 RG73, CA64, CA15)", () => {
  it("is none while the profile is not published", () => {
    expect(previewBrandOf(answer({}, null), LABELS)).toBeNull();
  });

  it("holds the public identity, the badge and the ROLE of the contact, never a coordinate", () => {
    const brand = previewBrandOf(answer(), LABELS);
    expect(brand).toMatchObject({
      name: "Maison Aurore",
      hasLogo: true,
      badge: "badge/2026-11-01T10:00:00.000Z",
    });
    const keys = brand?.rows.map((row) => row.key) ?? [];
    expect(keys).toContain("contactRole");
    expect(keys).not.toContain("website");
    for (const coordinate of [
      "contactFirstName",
      "contactEmail",
      "contactPhone",
      "contactUrl",
    ]) {
      expect(keys).not.toContain(coordinate);
    }
    expect(brand?.rows.find((row) => row.key === "website")).toBeUndefined();
    expect(
      brand?.rows.find((row) => row.key === "offersNonMonetary"),
    ).toMatchObject({
      text: "yes",
    });
  });

  it("shows no badge without one, and no row for an empty value", () => {
    const brand = previewBrandOf(
      answer(
        {},
        {
          ...BRAND_VIEW,
          badge: null,
          presentation: null,
          secondarySectors: [],
          offersNonMonetary: null,
          contactRole: null,
        },
      ),
      LABELS,
    );
    expect(brand?.badge).toBeNull();
    const keys = brand?.rows.map((row) => row.key) ?? [];
    for (const absent of [
      "presentation",
      "website",
      "secondarySectors",
      "offersNonMonetary",
      "contactRole",
    ]) {
      expect(keys).not.toContain(absent);
    }
  });
});

describe("L3B-11: the words of the preview in both languages (04 R8, CA23)", () => {
  // The rows the reading draws for a whole answer (RG102: the preview and the creator's record are one composition).
  const wholeReading = campaignReadViewOf(
    { campaign: answer().campaign, brand: answer().brand, facts: null },
    {
      t: createTranslator({
        locale: "fr",
        messages: { campaign: frCampaign },
        namespace: "campaign",
      }) as unknown as Parameters<typeof campaignReadViewOf>[1]["t"],
      labels: { ...LABELS, list: (items) => items.join(", ") },
      locale: "fr",
      today: "2027-02-01",
    },
  );
  const rowKeys = [
    ...wholeReading.about,
    ...wholeReading.conditions,
    ...wholeReading.who,
  ].map((line) => line.key);

  it("has a label for every row of a whole answer, in French and English", () => {
    expect(rowKeys.length).toBeGreaterThan(10);
    for (const copy of [frCampaign, enCampaign]) {
      for (const key of rowKeys) {
        expect(
          copy.preview.rows[key as keyof typeof copy.preview.rows],
          key,
        ).toEqual(expect.any(String));
      }
      expect(copy.meta.preview).toEqual(expect.any(String));
      expect(copy.preview.link).toEqual(expect.any(String));
    }
  });

  it("labels every row of the brand with the profile's own field label", () => {
    const brand = previewBrandOf(answer(), LABELS);
    for (const profile of [frBrandProfile, enBrandProfile]) {
      for (const row of brand?.rows ?? []) {
        expect(
          profile.fields[row.key as keyof typeof profile.fields],
          row.key,
        ).toMatchObject({ label: expect.any(String) });
      }
    }
  });

  it("writes no amount, rate or currency in the words of the preview", () => {
    for (const copy of [frCampaign, enCampaign]) {
      const text = JSON.stringify(copy.preview);
      expect(text).not.toMatch(/%|€|\$|£|\b(EUR|GBP|USD|CAD|CHF)\b/u);
    }
  });

  it("reads the shared vocabulary in the brand profile and the campaign's own lists in `campaign`", () => {
    expect([...BRAND_OPTION_GROUPS].sort()).toEqual([
      "companySize",
      "contactRole",
      "exclusivity",
      "reference.format",
      "reference.network",
      "reference.sector",
      "reference.topic",
      "reference.usage_right",
      "rhythm",
      "workingLanguage",
    ]);
  });
});

describe("L3B-fix-1: the way back of the preview returns where it was opened (L3BU-1)", () => {
  it("returns to the step the preview was opened from, and the link says it", () => {
    expect(previewOriginQuery(4)).toBe("?from=4");
    expect(previewOriginOf("4")).toEqual({ step: 4 });
    expect(previewOriginOf(["2", "5"])).toEqual({ step: 2 });
  });

  it("returns to the review when the preview was opened from it, its word in the language of the page (RUG-05)", () => {
    expect(previewOriginQuery("review", "fr")).toBe("?from=verifier");
    expect(previewOriginQuery("review", "en")).toBe("?from=review");
    expect(previewOriginQuery(3, "fr")).toBe("?from=3");
    for (const value of ["verifier", "review"]) {
      expect(previewOriginOf(value), value).toEqual({ step: "review" });
    }
  });

  it("returns to the campaign itself when the origin is absent or unknown", () => {
    for (const value of [undefined, "", "0", "6", "step", "list", []]) {
      expect(previewOriginOf(value), String(value)).toEqual({ step: null });
    }
  });
});

describe("L3D-05: the notices of the creator's record (09 RG32, RG40)", () => {
  const HEAVIEST = {
    usageRights: "media_buy",
    usageRightsDuration: "unlimited",
    usageRightsTerritoryScope: "worldwide",
  } as const;

  it("warns of media buying, unlimited and worldwide together, and of nothing less (RG40)", () => {
    expect(previewNoticesOf(answer(HEAVIEST).campaign)).toContain(
      "usageRights",
    );
    for (const lighter of [
      { usageRights: "paid_whitelisting" },
      { usageRightsDuration: "12m" },
      { usageRightsTerritoryScope: "selected_countries" },
      { usageRights: null },
    ] as const) {
      expect(
        previewNoticesOf(answer({ ...HEAVIEST, ...lighter }).campaign),
        JSON.stringify(lighter),
      ).not.toContain("usageRights");
    }
  });

  it("reminds of the commercial nature when there is a consideration or a product sent (RG32)", () => {
    expect(previewNoticesOf(answer().campaign)).toEqual(["disclosure"]);
    expect(
      previewNoticesOf(
        answer({ remunerationKind: null, productIsSent: true }).campaign,
      ),
    ).toEqual(["disclosure"]);
    expect(
      previewNoticesOf(
        answer({ remunerationKind: null, productIsSent: false }).campaign,
      ),
    ).toEqual([]);
  });

  it("says both notices, the heaviest condition first, in each language", () => {
    expect(previewNoticesOf(answer(HEAVIEST).campaign)).toEqual([
      "usageRights",
      "disclosure",
    ]);
    for (const copy of [frCampaign, enCampaign]) {
      expect(copy.usageRights.warning.length).toBeGreaterThan(40);
      expect(copy.disclosure.notice.length).toBeGreaterThan(40);
      expect(copy.record.gone.title.length).toBeGreaterThan(10);
      expect(
        JSON.stringify([copy.usageRights, copy.disclosure, copy.record]),
      ).not.toMatch(/%|€|\$|£|\b(EUR|GBP|USD|CAD|CHF)\b/u);
    }
  });
});
