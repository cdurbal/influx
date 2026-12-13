// The answers of the review and of the read-only « Mon profil de marque » (docs/mvp/06 RG15, RG61; jalons/ruf, commit
// 09, modele-po.md E03-Q19, E10-Q3, E10-Q5, modele-secu.md §4, §7): every value entered, an optional field left empty
// omitted, an internal one marked, never a file name, never a link. Pure, no browser.
import { readFileSync } from "node:fs";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import {
  brandRecapOf,
  type BrandRecapInput,
} from "@/components/brand-profile/brand-recap";
import type { BrandDraft } from "@/components/brand-profile/brand-profile-view";
import enMessages from "@/locales/en/brand-profile.json";
import frMessages from "@/locales/fr/brand-profile.json";

const EMPTY: BrandDraft = {
  companyName: "",
  tagline: "",
  primarySector: null,
  secondarySectors: [],
  companySize: null,
  targetMarkets: [],
  workingLanguages: [],
  website: "",
  presentation: "",
  topics: [],
  networks: [],
  formats: [],
  usageRights: [],
  exclusivityBand: null,
  offersNonMonetary: null,
  audienceCountries: [],
  collaborationRhythm: null,
  contactRole: null,
  contactFirstName: "",
  contactEmail: "",
  contactPhone: "",
  contactUrl: "",
};

const option = (code: string, label: string) => ({ code, label });
const OPTIONS: BrandRecapInput["options"] = {
  sectors: [option("beauty", "Beauté"), option("food", "Alimentation")],
  topics: [option("travel", "Voyage")],
  networks: [option("instagram", "Instagram"), option("tiktok", "TikTok")],
  formats: [
    option("instagram_reel", "Reel"),
    option("instagram_story", "Story"),
    option("tiktok_video", "Vidéo courte"),
    option("ugc_photo", "Photo UGC"),
  ],
  usageRights: [option("organic", "Organique")],
  countries: [],
  languages: [option("fr", "Français")],
  companySizes: [option("sme", "PME")],
  exclusivities: [],
  rhythms: [],
  contactRoles: [option("marketing", "Marketing")],
};

function recapOf(
  draft: Partial<BrandDraft>,
  locale: "fr" | "en" = "fr",
  logoAdded: boolean | null = true,
) {
  const t = createTranslator({
    locale,
    messages: locale === "fr" ? frMessages : enMessages,
  }) as unknown as BrandRecapInput["t"];
  return brandRecapOf({
    t,
    locale,
    draft: { ...EMPTY, ...draft },
    country: "FR",
    options: OPTIONS,
    logoAdded,
  });
}

describe("RUF-09: the answers of the review and of the profile", () => {
  it("omits an optional field left empty, and tells nothing of a required one (the section does)", () => {
    const answers = recapOf({});
    expect(answers[2]).toEqual([]);
    expect(answers[3]).toEqual([]);
    expect(answers[1].map((answer) => answer.value)).toEqual(
      expect.not.arrayContaining(["undefined", "null"]),
    );
  });

  it("writes the tagline on its line just before the presentation, public, and omits it while empty (D106, R4g)", () => {
    const labelsOf = (draft: Partial<BrandDraft>, locale: "fr" | "en") =>
      recapOf(draft, locale)[1].map((answer) => answer.label);
    const fr = recapOf({
      tagline: "  Des thés bio.  ",
      presentation: "Une maison de thé.",
    })[1];
    const tagline = fr.findIndex((answer) => answer.label === "Accroche");
    expect(fr[tagline]).toEqual({ label: "Accroche", value: "Des thés bio." });
    expect(fr[tagline + 1]?.label).toBe(frMessages.fields.presentation.label);
    const en = labelsOf({ tagline: "x", presentation: "y" }, "en");
    expect(en.indexOf("Tagline")).toBeGreaterThan(-1);
    expect(en.indexOf("Presentation")).toBe(en.indexOf("Tagline") + 1);
    expect(labelsOf({ tagline: "   " }, "fr")).not.toContain("Accroche");
  });

  it("tells the logo as added or not yet added, never by a name, and not at all while it is unread", () => {
    const labels = (logo: boolean | null) =>
      recapOf({}, "fr", logo)[1].map((answer) => answer.value);
    expect(labels(true)).toContain(frMessages.recap.logoAdded);
    expect(labels(false)).toContain(frMessages.recap.logoMissing);
    expect(labels(null)).not.toContain(frMessages.recap.logoAdded);
    expect(labels(null)).not.toContain(frMessages.recap.logoMissing);
  });

  it("marks the website, the e-mail, the phone and the page of the contact as private, and nothing else", () => {
    const answers = recapOf({
      companyName: "Maison E2E",
      website: "https://maison.example",
      contactFirstName: "Léa",
      contactRole: "marketing",
      contactEmail: "lea@maison.example",
      contactPhone: "+33 1 23 45 67 89",
      contactUrl: "https://maison.example/contact",
    });
    const internal = [...answers[1], ...answers[2], ...answers[3]]
      .filter((answer) => answer.internal === true)
      .map((answer) => answer.value);
    expect(internal).toEqual([
      "https://maison.example",
      "lea@maison.example",
      "+33 1 23 45 67 89",
      "https://maison.example/contact",
    ]);
    const contact = answers[3][0];
    expect(contact?.value).toBe("Léa, Marketing");
    expect(contact?.internal).toBeUndefined();
  });

  it("writes the networks with their formats, the formats of no network apart, in both languages", () => {
    const fr = recapOf({
      networks: ["instagram", "tiktok"],
      formats: ["instagram_reel", "instagram_story", "ugc_photo"],
    })[2];
    expect(fr.map((answer) => answer.value)).toContain(
      "Instagram : Reel, Story · TikTok · Photo UGC",
    );
    const en = recapOf(
      {
        networks: ["instagram"],
        formats: ["instagram_reel"],
      },
      "en",
    )[2];
    expect(en.map((answer) => answer.value)).toContain("Instagram: Reel");
  });

  it("writes a country, a sector and a size on one line, and a yes or a no for the non-monetary offer", () => {
    const one = recapOf({
      primarySector: "beauty",
      companySize: "sme",
      offersNonMonetary: false,
    });
    expect(one[1].map((answer) => answer.value)).toContain(
      "France · Beauté · PME",
    );
    expect(one[2].map((answer) => answer.value)).toContain(frMessages.field.no);
  });

  // Replaced by jalons/ruh R7b (recette 7, founder 2026-12-13): « never the profile nor the logo waiting » became « the
  // profile handed whole to ownBrandViewOf, the logo waiting kept apart for the brand alone ». Replaced by R7c (founder
  // 2026-12-13): the picker is ownBrandPageOf, the creator view and the profile handed whole to it, once; the picker
  // itself reads neither the website, the contact nor the sign-in address.
  it("keeps the preview of the brand off the profile's private values: the creator view and its own profile handed whole, once, to the one picker of its public fields, its logo by its own route (RUBS-5, D46, R7b, R7c)", () => {
    const folder = "src/components/brand-profile/";
    const screen = readFileSync(`${folder}BrandPreviewScreen.tsx`, "utf8");
    expect(screen).not.toMatch(/readBrandProfile|useBrandProfile\b/);
    for (const file of ["BrandPreviewScreen.tsx", "use-brand-preview.ts"]) {
      const source = readFileSync(`${folder}${file}`, "utf8");
      expect(source, file).not.toMatch(/useBrandProfile\b/);
      expect(source, file).not.toMatch(/\bhref=\{(?!memberPageHref)/);
      expect(source, file).not.toMatch(/\.(website|contact|signInEmail)\b/);
    }
    // the picker reads no private value of the profile it is handed (its labels name the website's field, a key)
    const picker = readFileSync(`${folder}brand-review-view.ts`, "utf8");
    expect(picker).not.toMatch(/\bprofile\.(website|contact|signInEmail)\b/);
    const hook = readFileSync(`${folder}use-brand-preview.ts`, "utf8");
    expect(hook).toContain("readBrandCreatorView");
    expect(hook).toContain("readBrandLogo");
    // the profile is read once, and its answer goes whole to the picker: no field of it is read here
    expect(hook.match(/readBrandProfile\(/g)).toHaveLength(1);
    expect(hook).toContain("ownBrandPageOf(view.data.brand, own.data)");
    expect(hook.match(/own\.data/g)).toHaveLength(1);
    expect(hook).not.toMatch(/own\.data\./);
  });
});
