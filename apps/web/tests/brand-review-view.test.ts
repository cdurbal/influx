// What « Mon profil de marque » says of each step and of the changes waiting (docs/mvp/06 RG7, RG9, RG58; jalons/ruf,
// commit 09, modele-po.md E10-Q22): the state of the line of a step, from the API's `missingRequired` only (RU-33), and
// the fields waiting for the review, named. Pure functions, no browser.
import type { BrandProfileResponse } from "@influx/contracts/brand-profile";
import { campaignBrandViewSchema } from "@influx/contracts/campaign-creator-view";
import { describe, expect, it } from "vitest";
import {
  brandLineStateOf,
  ownBrandViewOf,
  pendingFieldLabelKeyOf,
  pendingFieldsOf,
} from "@/components/brand-profile/brand-review-view";
import enMessages from "@/locales/en/brand-profile.json";
import frMessages from "@/locales/fr/brand-profile.json";

const FULL = { missingRequired: [], usageRights: ["organic"] };

describe("RUF-09: the state of the line of a step (E10.6)", () => {
  it("says what is missing before anything else, from the API's list", () => {
    expect(
      brandLineStateOf(
        1,
        { missingRequired: ["legalName"], usageRights: [] },
        true,
      ),
    ).toEqual({ kind: "toComplete" });
    expect(
      brandLineStateOf(
        3,
        { missingRequired: ["contactRole"], usageRights: ["organic"] },
        false,
      ),
    ).toEqual({ kind: "toComplete" });
  });

  it("suggests the logo on step 1 when nothing is missing and none is added, and says nothing while it is unread", () => {
    expect(brandLineStateOf(1, FULL, false)).toEqual({
      kind: "enrich",
      field: "logo",
    });
    expect(brandLineStateOf(1, FULL, true)).toEqual({ kind: "complete" });
    expect(brandLineStateOf(1, FULL, null)).toBeNull();
  });

  it("suggests the usage rights on step 2 when none is ticked, and never anything on step 3", () => {
    expect(
      brandLineStateOf(2, { missingRequired: [], usageRights: [] }, true),
    ).toEqual({ kind: "enrich", field: "usageRights" });
    expect(brandLineStateOf(2, FULL, true)).toEqual({ kind: "complete" });
    expect(brandLineStateOf(3, FULL, null)).toEqual({ kind: "complete" });
  });
});

describe("RUF-09: the changes waiting for the review, named (RG9)", () => {
  it("lists each field once, in the order the API gives them", () => {
    const change = (field: string) =>
      ({ field }) as Parameters<typeof pendingFieldsOf>[0][number];
    expect(
      pendingFieldsOf([change("logo"), change("companyName"), change("logo")]),
    ).toEqual(["logo", "companyName"]);
    expect(pendingFieldsOf([])).toEqual([]);
  });

  it("names every field by a label that exists in both languages", () => {
    for (const field of [
      "companyName",
      "logo",
      "tagline",
      "presentation",
      "website",
      "contactRole",
      "primarySector",
    ] as const) {
      const path = pendingFieldLabelKeyOf(field).split(".");
      for (const messages of [frMessages, enMessages]) {
        let node: unknown = messages;
        for (const key of path) {
          node = (node as Record<string, unknown>)[key];
        }
        expect(typeof node).toBe("string");
      }
    }
  });

  it("names the tagline waiting for review by the label of its field (D106, R4g)", () => {
    expect(pendingFieldLabelKeyOf("tagline")).toBe("fields.tagline.label");
    expect(frMessages.fields.tagline.label).toBe("Accroche");
    expect(enMessages.fields.tagline.label).toBe("Tagline");
  });
});

/** A profile sent, every field filled, its private values marked (D46, RU-23). */
const SENT: BrandProfileResponse = {
  status: "pending_review",
  submittedAt: "2026-12-13T09:00:00.000Z",
  companyName: "Maison R7b",
  tagline: "Des soins simples.",
  country: "BE",
  preferredLanguage: "fr",
  primarySector: "beauty_personal_care",
  secondarySectors: ["fashion"],
  companySize: "11_50",
  targetMarkets: ["FR", "BE"],
  workingLanguages: ["fr", "en"],
  website: "secret-site.example",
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
  contact: {
    firstName: "Prenomsecret",
    email: "secret.contact@example.test",
    phone: "+33123456789",
    url: "https://secret-page.example/contact",
  },
  signInEmail: "secret.signin@example.test",
  completeness: {
    score: 90,
    earnedPoints: 74,
    attainablePoints: 82,
    blocks: [],
  },
  missingRequired: [],
  pendingChanges: [],
  refusal: null,
  references: {
    sectors: ["secret-reference"],
    topics: [],
    networks: [],
    formats: [],
    usageRights: [],
    countries: [],
    languages: [],
    publicationLanguages: [],
  },
};

describe("RUH-R7b: the brand's own page while its profile waits for the review (recette 7; 06 RG73, RG74; D46)", () => {
  it("draws a profile sent from its public fields alone, in the shape a creator is served: no badge, no year, no validated logo", () => {
    const view = ownBrandViewOf(SENT);
    expect(campaignBrandViewSchema.parse(view)).toEqual({
      companyName: "Maison R7b",
      tagline: "Des soins simples.",
      hasLogo: false,
      primarySector: "beauty_personal_care",
      secondarySectors: ["fashion"],
      companySize: "11_50",
      country: "BE",
      targetMarkets: ["FR", "BE"],
      workingLanguages: ["fr", "en"],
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
      badge: null,
      firstPublishedYear: null,
    });
  });

  it("never carries the website, the contact person, the sign-in address, the completeness nor the references", () => {
    const text = JSON.stringify(ownBrandViewOf(SENT));
    for (const secret of [
      "secret-site.example",
      "Prenomsecret",
      "secret.contact@example.test",
      "33123456789",
      "secret-page.example",
      "secret.signin@example.test",
      "secret-reference",
    ]) {
      expect(text, secret).not.toContain(secret);
    }
    const keys = Object.keys(ownBrandViewOf(SENT) ?? {});
    for (const key of ["website", "contact", "signInEmail", "completeness"]) {
      expect(keys, key).not.toContain(key);
    }
  });

  it("draws nothing for a profile that waits for no review: a draft, a refused or a suspended one (RG73)", () => {
    for (const status of ["draft", "rejected", "suspended"] as const) {
      expect(ownBrandViewOf({ ...SENT, status }), status).toBeNull();
    }
  });
});
