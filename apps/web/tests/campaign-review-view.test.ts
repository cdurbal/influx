// The review of a campaign (docs/mvp/09 RG4, RG83, RG85, D86; jalons/rug, commit 05, E07.6, modele-po.md E07-Q16,
// E07-Q20, modele-secu.md §1, §7): what the notice of a brand profile not published says, and the answers of the recap
// step by step, an optional field left empty omitted, the internal lines marked, the dates in the order of the
// language, never an amount. Pure, no browser.
import type { CampaignResponse } from "@influx/contracts/campaign";
import { BRAND_PROFILE_STATUSES } from "@influx/contracts/brand-profile";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import enBrand from "@/locales/en/brand-profile.json";
import enCampaign from "@/locales/en/campaign.json";
import frBrand from "@/locales/fr/brand-profile.json";
import frCampaign from "@/locales/fr/campaign.json";
import {
  bandOptionsOf,
  campaignOptionsOf,
} from "@/components/campaign/campaign-options";
import {
  campaignRecapOf,
  reviewProfileNoticeOf,
  type CampaignRecapInput,
} from "@/components/campaign/campaign-review-view";
import { draftOf } from "@/components/campaign/campaign-view";

const REFERENCES: CampaignResponse["references"] = {
  campaignTypes: ["product_review"],
  sectors: ["beauty_personal_care"],
  sensitiveSectors: [],
  usageRights: ["organic_repost"],
  networks: ["instagram"],
  formats: [{ networkCode: "instagram", formatCode: "instagram_reel" }],
  countries: ["FR", "BE"],
  languages: ["fr"],
  topics: ["beauty"],
  audienceGenders: [],
  audienceBands: [],
  audienceAgeBands: [],
  currencies: [{ code: "EUR", bands: ["100_250", "1000_2500"] }],
  requestedItems: [],
  authorizationDeclarations: [],
} as unknown as CampaignResponse["references"];

const BLANK = {
  id: "7d6f1c43-6a0c-4cc4-9f0b-1c1f5f6d2a10",
  status: "draft",
  submittedAt: null,
  createdAt: "2026-11-13T10:00:00.000Z",
  updatedAt: "2026-11-13T10:00:00.000Z",
  title: null,
  campaignType: null,
  publicSummary: null,
  brief: null,
  internalReference: null,
  productDescription: null,
  productSector: null,
  restrictions: null,
  productIsSent: null,
  productValueBand: null,
  creatorKeepsProduct: null,
  shippingCostsBorneBy: null,
  keyMessages: [],
  deliverables: [],
  usageRights: null,
  usageRightsDuration: null,
  usageRightsTerritoryScope: null,
  usageRightsTerritories: [],
  exclusivity: null,
  contentReviewDelay: null,
  contentDueOn: null,
  audienceGender: null,
  audienceCountries: [],
  audienceLanguages: [],
  audienceBands: [],
  audienceAgeBands: [],
  audienceTopics: [],
  currency: null,
  remunerationKind: null,
  budgetBand: null,
  creatorsWanted: null,
  totalBudgetMinor: null,
  applicationsCloseOn: null,
  startsOn: null,
  endsOn: null,
  maxApplications: null,
  requestedItems: [],
  pausedAt: null,
  pauseOrigin: null,
  campaignClosedAt: null,
  reviews: [],
  photos: [],
  authorizationsDeclaredAt: null,
  sectorIsSensitive: false,
  refusal: null,
  missingRequired: [],
  references: REFERENCES,
} satisfies CampaignResponse;

const WHOLE: CampaignResponse = {
  ...BLANK,
  title: "Test de notre gamme",
  campaignType: "product_review",
  publicSummary: "Un résumé public.",
  brief: "Un brief.",
  internalReference: "REF-INTERNE-4471",
  productDescription: "Une crème",
  productSector: "beauty_personal_care",
  productIsSent: true,
  productValueBand: "100_250",
  creatorKeepsProduct: true,
  shippingCostsBorneBy: "brand",
  deliverables: [
    { networkCode: "instagram", formatCode: "instagram_reel", quantity: 2 },
  ],
  usageRights: "organic_repost",
  usageRightsDuration: "3m",
  usageRightsTerritoryScope: "worldwide",
  exclusivity: "le_1m",
  contentReviewDelay: "5bd",
  audienceCountries: ["FR", "BE"],
  audienceLanguages: ["fr"],
  audienceTopics: ["beauty"],
  currency: "EUR",
  remunerationKind: "cash",
  budgetBand: "1000_2500",
  creatorsWanted: 3,
  applicationsCloseOn: "2027-01-15",
  contentDueOn: "",
  startsOn: "2027-02-01",
  endsOn: "2027-02-28",
} as CampaignResponse;

function recapOf(
  campaign: CampaignResponse,
  locale: "fr" | "en",
  photoCount?: number,
) {
  const messages = locale === "fr" ? frCampaign : enCampaign;
  const t = createTranslator({
    locale,
    messages: { campaign: messages },
    namespace: "campaign",
  }) as unknown as CampaignRecapInput["t"];
  const tBrand = createTranslator({
    locale,
    messages: { brandProfile: locale === "fr" ? frBrand : enBrand },
    namespace: "brandProfile",
  }) as unknown as Parameters<typeof campaignOptionsOf>[1];
  const draft = draftOf(campaign);
  return campaignRecapOf({
    t,
    locale,
    draft,
    options: campaignOptionsOf(t, tBrand, locale, campaign.references),
    bands: bandOptionsOf(t, campaign.references, draft.currency),
    formatLabel: (code) => `format/${code}`,
    photoCount,
  });
}

describe("RUG-05: the notice of a brand profile not published (D86, E07-Q16)", () => {
  it("promises and leads to the profile for a draft or a refused one, waits for one being read, stays neutral for a suspended one", () => {
    expect(reviewProfileNoticeOf("draft")).toBe("unpublished");
    expect(reviewProfileNoticeOf("rejected")).toBe("unpublished");
    expect(reviewProfileNoticeOf("pending_review")).toBe("pending");
    expect(reviewProfileNoticeOf("suspended")).toBe("suspended");
  });

  it("says nothing of a published profile or of one not read yet: the button stays, the API refuses all the same (CA2)", () => {
    expect(reviewProfileNoticeOf("published")).toBeNull();
    expect(reviewProfileNoticeOf(null)).toBeNull();
    for (const status of BRAND_PROFILE_STATUSES) {
      expect([null, "unpublished", "pending", "suspended"], status).toContain(
        reviewProfileNoticeOf(status),
      );
    }
  });
});

describe("RUG-05: the answers of the recap (E07.6-S13 to S18, E07-Q20)", () => {
  it("writes every answer of the five steps, in the order of the screen, in French", () => {
    const recap = recapOf(WHOLE, "fr");
    expect(recap[1].map((line) => line.label)).toEqual([
      frCampaign.review.rows.title,
      frCampaign.preview.rows.campaignType,
      frCampaign.fields.publicSummary.label,
      frCampaign.preview.rows.productDescription,
    ]);
    expect(recap[1][0]?.value).toBe("Test de notre gamme");
    expect(recap[2].map((line) => line.label)).toEqual([
      frCampaign.preview.rows.deliverables,
      frCampaign.preview.rows.usageRights,
      frCampaign.preview.rows.exclusivity,
      frCampaign.preview.rows.contentReviewDelay,
    ]);
    expect(recap[2][0]?.value).toContain("format/instagram_reel");
    expect(recap[3].map((line) => line.label)).toEqual([
      frCampaign.preview.rows.audienceCountries,
      frCampaign.preview.rows.audienceLanguages,
      frCampaign.preview.rows.audienceTopics,
    ]);
    expect(recap[4].map((line) => line.label)).toEqual([
      frCampaign.preview.rows.productIsSent,
      frCampaign.fields.productValueBand.label,
      frCampaign.preview.rows.remunerationKind,
      frCampaign.preview.rows.creatorsWanted,
      frCampaign.fields.budgetBand.label,
    ]);
    expect(recap[4][0]?.value).toBe(
      "Produit envoyé, conservé par le créateur, envoi à votre charge",
    );
    expect(recap[4][3]?.value).toBe("3 créateurs");
    expect(recap[5]).toEqual([
      { label: "Candidatures", value: "jusqu'au 15/01/2027" },
      { label: "Livraison", value: "non précisée" },
      { label: "Publication", value: "du 01/02/2027 au 28/02/2027" },
    ]);
  });

  it("writes the photos of the campaign as a count at the end of step 1, in both languages, and omits the line without a photo (D99, fix-11)", () => {
    for (const [locale, copy] of [
      ["fr", frCampaign],
      ["en", enCampaign],
    ] as const) {
      const none = recapOf(WHOLE, locale, 0)[1].map((line) => line.label);
      expect(none).not.toContain(copy.photos.recapLabel);
      expect(recapOf(WHOLE, locale)[1].map((line) => line.label)).toEqual(none);
      const one = recapOf(WHOLE, locale, 1)[1];
      const three = recapOf(WHOLE, locale, 3)[1];
      expect(one.at(-1)?.label).toBe(copy.photos.recapLabel);
      expect(one.at(-1)?.value).toBe("1 photo");
      expect(three.at(-1)?.value).toBe("3 photos");
      expect(three.at(-1)?.internal).toBeUndefined();
    }
  });

  it("marks the value of the product and the band internal, and those two only; the internal reference is not a line (D78)", () => {
    const recap = recapOf(WHOLE, "en");
    const internal = Object.values(recap)
      .flat()
      .filter((line) => line.internal === true)
      .map((line) => line.label);
    expect(internal).toEqual([
      enCampaign.fields.productValueBand.label,
      enCampaign.fields.budgetBand.label,
    ]);
    expect(JSON.stringify(recap)).not.toContain("REF-INTERNE-4471");
    // the dates as the field of a date writes them, day first in English too (C47, D25)
    expect(recap[5][0]?.value).toBe("until 15/01/2027");
  });

  it("omits what is not entered, asks no value of a product not sent, and writes a band as its label, never an amount", () => {
    const recap = recapOf(
      {
        ...WHOLE,
        publicSummary: null,
        productIsSent: false,
        productValueBand: null,
        creatorKeepsProduct: null,
        shippingCostsBorneBy: null,
        startsOn: null,
      } as CampaignResponse,
      "fr",
    );
    expect(recap[1].map((line) => line.label)).not.toContain(
      frCampaign.fields.publicSummary.label,
    );
    expect(recap[4][0]?.value).toBe("Aucun produit envoyé");
    expect(recap[4].map((line) => line.label)).not.toContain(
      frCampaign.fields.productValueBand.label,
    );
    expect(recap[5].map((line) => line.label)).not.toContain("Publication");
    const band = recap[4].find(
      (line) => line.label === frCampaign.fields.budgetBand.label,
    );
    expect(band?.value).toMatch(/par créateur$/u);
    expect(JSON.stringify(recap)).not.toMatch(/commission|%|net\b/iu);
    expect(JSON.stringify(recapOf(BLANK, "fr"))).toBe(
      JSON.stringify({
        1: [],
        2: [],
        3: [],
        4: [],
        5: [{ label: "Livraison", value: "non précisée" }],
      }),
    );
  });
});
