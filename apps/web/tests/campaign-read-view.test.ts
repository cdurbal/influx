// The record of an open campaign as a creator reads it, and the brand's preview of it (E08.2; docs/mvp/09 RG32, RG40,
// RG80, RG81, RG98, RG102; 17 §5.6 as RUG-00 amends it; D11, D48, D78; jalons/rug, commit 08, E08.2-T03, RU-26): every
// value of the creator view in its place and nothing else, no amount and no contact, no line, cell or section for what
// the answer does not hold, the facts apps/api served written by their labels and never as a score, the brand as
// published. Pure functions, no browser.
import {
  campaignCreatorViewResponseSchema,
  type CampaignCreatorView,
  type CampaignCreatorViewResponse,
} from "@influx/contracts/campaign-creator-view";
import type { ComparedFact } from "@influx/contracts/open-campaigns";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import enCampaign from "@/locales/en/campaign.json";
import frCampaign from "@/locales/fr/campaign.json";
import {
  campaignReadViewOf,
  readFactsOf,
  type ReadInput,
  type ReadLabels,
  type ReadRow,
  type ReadView,
} from "@/components/campaign/campaign-read-view";

/** Labels that write where each word comes from, so that a value is traced to its source. */
const LABELS: ReadLabels = {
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
};

type Translator = Parameters<typeof campaignReadViewOf>[1]["t"];

function translator(locale: "fr" | "en"): Translator {
  return createTranslator({
    locale,
    messages: { campaign: locale === "fr" ? frCampaign : enCampaign },
    namespace: "campaign",
  }) as unknown as Translator;
}

const T = translator("fr");

/** A photo of the snapshot (D99, 0341): an identifier and a place, never a key. */
const PHOTO = "3f1b2c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";

const CREATOR_VIEW = {
  title: "Test de notre gamme",
  campaignType: "product_review",
  publicSummary: "Un résumé public.",
  brief: "Un brief.\nSur deux lignes.",
  productDescription: "Trois soins du visage.",
  productSector: "beauty_personal_care",
  restrictions: "Pas de promesse excessive.\n\nPas de comparaison.",
  keyMessages: ["Un message clé de plus de dix caractères"],
  productIsSent: true,
  creatorKeepsProduct: false,
  shippingCostsBorneBy: "brand",
  deliverables: [
    { networkCode: "instagram", formatCode: "instagram_reel", quantity: 2 },
    { networkCode: "tiktok", formatCode: "tiktok_video", quantity: 1 },
  ],
  networks: ["instagram", "tiktok"],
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
  photos: [{ id: PHOTO, position: 1 }],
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

const EMPTY_CAMPAIGN: Partial<CampaignCreatorView> = {
  title: null,
  campaignType: null,
  publicSummary: null,
  brief: null,
  productDescription: null,
  productSector: null,
  restrictions: null,
  keyMessages: [],
  productIsSent: null,
  creatorKeepsProduct: null,
  shippingCostsBorneBy: null,
  deliverables: [],
  networks: [],
  usageRights: null,
  usageRightsDuration: null,
  usageRightsTerritoryScope: null,
  usageRightsTerritories: [],
  exclusivity: null,
  contentReviewDelay: null,
  audienceCountries: [],
  audienceLanguages: [],
  audienceTopics: [],
  audienceBands: [],
  audienceAgeBands: [],
  audienceGender: null,
  remunerationKind: null,
  creatorsWanted: null,
  applicationsCloseOn: null,
  contentDueOn: null,
  startsOn: null,
  endsOn: null,
  requestedItems: [],
  photos: [],
};

/** The creator view as the contract parses it: a key the schema refuses fails here before it fails a line. */
function input(
  overrides: Partial<CampaignCreatorView> = {},
  brand: CampaignCreatorViewResponse["brand"] = { ...BRAND_VIEW },
  facts: ReadInput["facts"] = null,
): ReadInput {
  const parsed = campaignCreatorViewResponseSchema.parse({
    campaign: { ...CREATOR_VIEW, ...overrides },
    remunerationNotice: "campaign.budget.negotiate",
    brand,
  });
  return { campaign: parsed.campaign, brand: parsed.brand, facts };
}

function read(
  value: ReadInput,
  today = "2027-02-01",
  locale: "fr" | "en" = "fr",
): ReadView {
  return campaignReadViewOf(value, {
    t: locale === "fr" ? T : translator(locale),
    labels: LABELS,
    locale,
    today,
  });
}

const valueOf = (rows: readonly ReadRow[], key: string) =>
  rows.find((line) => line.key === key)?.value;

const essential = (view: ReadView, id: string) =>
  view.essentials.find((cell) => cell.id === id);

describe("RUG-08: every value of the creator view has its place in the reading, and nothing else (RU-26, RG102)", () => {
  // A key added to the contract fails the type check here until it is given a place.
  const PLACES: Readonly<
    Record<keyof CampaignCreatorView, (view: ReadView) => boolean>
  > = {
    title: (v) => v.title === "Test de notre gamme",
    campaignType: (v) =>
      valueOf(v.about, "campaignType") === "campaign_type/product_review",
    publicSummary: (v) =>
      valueOf(v.about, "publicSummary") === "Un résumé public.",
    brief: (v) => v.brief === "Un brief.\nSur deux lignes.",
    productDescription: (v) =>
      valueOf(v.about, "productDescription") === "Trois soins du visage.",
    productSector: (v) =>
      valueOf(v.about, "productSector") ===
      "reference.sector/beauty_personal_care",
    restrictions: (v) =>
      v.expected.restrictions.join("|") ===
      "Pas de promesse excessive.|Pas de comparaison.",
    keyMessages: (v) =>
      v.expected.keyMessages[0] === "Un message clé de plus de dix caractères",
    productIsSent: (v) =>
      valueOf(v.conditions, "productIsSent")?.startsWith("Envoyé") === true,
    creatorKeepsProduct: (v) =>
      valueOf(v.conditions, "productIsSent")?.includes("à rendre") === true,
    shippingCostsBorneBy: (v) =>
      valueOf(v.conditions, "productIsSent")?.includes("de la marque") === true,
    deliverables: (v) =>
      essential(v, "work")?.value.includes(
        "2 reference.format/instagram_reel",
      ) === true,
    // The networks are those of the deliverables, told by their lines (RU-26).
    networks: (v) =>
      essential(v, "work")?.value ===
      "reference.network/instagram : 2 reference.format/instagram_reel · reference.network/tiktok : 1 reference.format/tiktok_video",
    usageRights: (v) =>
      valueOf(v.conditions, "usageRights")?.includes(
        "usage_right/organic_repost",
      ) === true,
    usageRightsDuration: (v) =>
      valueOf(v.conditions, "usageRights")?.includes("usage_duration/3m") ===
      true,
    usageRightsTerritoryScope: (v) =>
      valueOf(v.conditions, "usageRights")?.includes("country/FR") === true,
    usageRightsTerritories: (v) =>
      valueOf(v.conditions, "usageRights")?.includes(
        "country/FR, country/BE",
      ) === true,
    exclusivity: (v) =>
      valueOf(v.conditions, "exclusivity") === "exclusivity/le_1m",
    contentReviewDelay: (v) =>
      essential(v, "work")?.sub ===
      "validation par la marque sous review_delay/5bd",
    audienceCountries: (v) =>
      valueOf(v.who, "audienceCountries") === "country/FR",
    audienceLanguages: (v) =>
      valueOf(v.conditions, "audienceLanguages") === "language/fr",
    audienceTopics: (v) =>
      valueOf(v.who, "audienceTopics") === "reference.topic/beauty",
    audienceBands: (v) =>
      valueOf(v.who, "audienceBands") === "audience_band/micro",
    audienceAgeBands: (v) =>
      valueOf(v.who, "audienceAgeBands") === "age_band/25_34",
    audienceGender: (v) =>
      valueOf(v.who, "audienceGender") === "audience_gender/mixed",
    remunerationKind: (v) =>
      essential(v, "counterpart")?.value === "nature/cash",
    creatorsWanted: (v) =>
      valueOf(v.who, "creatorsWanted")?.includes("3") === true,
    applicationsCloseOn: (v) =>
      essential(v, "applications")?.value === "Jusqu'au 10 février 2027" &&
      v.deadline === "10 février 2027",
    contentDueOn: (v) =>
      essential(v, "publication")?.sub ===
      "contenus livrés avant le 20 février 2027",
    startsOn: (v) =>
      essential(v, "publication")?.value.startsWith("Du 1 mars 2027") ===
        true ||
      essential(v, "publication")?.value.startsWith("Du 1er mars 2027") ===
        true,
    endsOn: (v) =>
      essential(v, "publication")?.value.endsWith("1 avril 2027") === true ||
      essential(v, "publication")?.value.endsWith("1er avril 2027") === true,
    requestedItems: (v) =>
      v.expected.requestedItems[0] === "requested_item/motivation_message",
    // D99 (0341): the photos are the gallery's above the reading (RUG fix-12), never a line of it
    photos: (v) => !JSON.stringify(v).includes(PHOTO),
  };

  it("draws each key the contract serves, the networks by the lines of the deliverables", () => {
    const value = input();
    expect(Object.keys(value.campaign).sort()).toEqual(
      Object.keys(PLACES).sort(),
    );
    const view = read(value);
    for (const [key, placed] of Object.entries(PLACES)) {
      expect(placed(view), key).toBe(true);
    }
  });

  it("writes the four essentials in order, the days left under the deadline, the notice under the nature (D48, D78)", () => {
    const view = read(input());
    expect(view.essentials.map((cell) => cell.id)).toEqual([
      "applications",
      "publication",
      "work",
      "counterpart",
    ]);
    expect(essential(view, "applications")?.sub).toBe("9 jours");
    expect(essential(view, "counterpart")?.sub).toBe("notice");
    expect(view.days).toEqual({ kind: "left", days: 9, urgent: false });
    expect(read(input(), "2027-02-10").days).toEqual({
      kind: "left",
      days: 0,
      urgent: true,
    });
    expect(essential(read(input(), "2027-02-10"), "applications")?.sub).toBe(
      "Dernier jour",
    );
  });

  it("carries no amount, band, currency, rate, net, contact or website: never in what is written (CLAUDE.md §2, D78, RG81)", () => {
    const written = JSON.stringify(read(input()));
    for (const forbidden of [
      "€",
      "EUR",
      "%",
      "budget",
      "commission",
      "net ",
      "mailto",
      "tel:",
      "http",
      "www.",
      "@",
    ]) {
      expect(written, forbidden).not.toContain(forbidden);
    }
  });

  it("draws no line, no cell and no section for what the answer does not hold (E08.2-CA04)", () => {
    const view = read(input(EMPTY_CAMPAIGN));
    expect(view).toMatchObject({
      title: null,
      notices: [],
      essentials: [],
      facts: [],
      about: [],
      brief: null,
      expected: { keyMessages: [], restrictions: [], requestedItems: [] },
      conditions: [],
      who: [],
      days: { kind: "none" },
      deadline: null,
    });
  });

  it("writes a cell with the one value it has: a period from or until, the delivery alone, the review alone, a closed deadline", () => {
    const only = (overrides: Partial<CampaignCreatorView>, today?: string) =>
      read(input({ ...EMPTY_CAMPAIGN, ...overrides }), today).essentials;
    expect(only({ startsOn: "2027-03-01" })).toEqual([
      {
        id: "publication",
        label: frCampaign.record.publication,
        value: expect.stringMatching(/^À partir du 1(er)? mars 2027$/),
      },
    ]);
    expect(only({ endsOn: "2027-04-01" })[0]?.value).toMatch(/^Jusqu'au/);
    expect(only({ contentDueOn: "2027-02-20" })).toEqual([
      {
        id: "publication",
        label: frCampaign.record.publication,
        value: "contenus livrés avant le 20 février 2027",
      },
    ]);
    expect(only({ contentReviewDelay: "5bd" })).toEqual([
      {
        id: "work",
        label: frCampaign.record.work.title,
        value: "validation par la marque sous review_delay/5bd",
      },
    ]);
    expect(only({ applicationsCloseOn: "2027-01-20" })).toEqual([
      {
        id: "applications",
        label: frCampaign.record.applications,
        value: "Candidatures closes depuis le 20 janvier 2027",
      },
    ]);
  });

  it("says the notices of RG40 and RG32 from the answer alone", () => {
    expect(read(input()).notices).toEqual(["disclosure"]);
    expect(
      read(
        input({
          usageRights: "media_buy",
          usageRightsDuration: "unlimited",
          usageRightsTerritoryScope: "worldwide",
          usageRightsTerritories: [],
        }),
      ).notices,
    ).toEqual(["usageRights", "disclosure"]);
  });
});

describe("RUG-08: the brand as published, at the head and in its section (06 RG53, RG73; RUI-05)", () => {
  it("writes its name, its dated badge, its sector and country at the head, its presentation and public rows below", () => {
    const view = read(input());
    expect(view.brand).toEqual({
      name: "Maison Aurore",
      hasLogo: true,
      badge: "badge/2026-11-01T10:00:00.000Z",
      meta: "reference.sector/beauty_personal_care · country/FR",
    });
    expect(view.brandSection?.presentation).toBe("Une maison de soins.");
    const keys = view.brandSection?.rows.map((line) => line.key) ?? [];
    expect(keys).not.toContain("presentation");
    expect(keys.length).toBeGreaterThan(0);
  });

  it("rebuilds no brand for a profile not published: no head, no section rows", () => {
    const view = read(input({}, null));
    expect(view.brand).toBeNull();
    expect(view.brandSection).toBeNull();
  });
});

describe("E08.2-T03: « Ce qui vous concerne » says the facts apps/api served, never a score (E08-Q3, D11)", () => {
  const FACTS: ComparedFact[] = [
    { kind: "topic", topics: ["beauty", "fitness"] },
    { kind: "audience_country", country: "FR" },
  ];

  it("writes each fact by its own rule, in the order served: the topics shared, the country of the audience", () => {
    expect(readFactsOf(T, FACTS, LABELS)).toEqual([
      {
        kind: "topic",
        title:
          "La campagne vise vos thématiques : reference.topic/beauty + reference.topic/fitness",
        body: frCampaign.record.facts.topic.detail,
      },
      {
        kind: "audience_country",
        title: "La campagne vise une audience dans ce pays : country/FR",
        body: frCampaign.record.facts.country.detail,
      },
    ]);
    expect(
      readFactsOf(T, [{ kind: "topic", topics: ["beauty"] }], LABELS)[0]?.title,
    ).toBe("La campagne vise votre thématique : reference.topic/beauty");
    expect(
      readFactsOf(translator("en"), FACTS, LABELS).map((fact) => fact.body),
    ).toEqual([
      enCampaign.record.facts.topic.detail,
      enCampaign.record.facts.country.detail,
    ]);
  });

  it("has no section without a fact, none on the brand's preview, and never a figure", () => {
    expect(read(input({}, BRAND_VIEW, [])).facts).toEqual([]);
    expect(read(input({}, BRAND_VIEW, null)).facts).toEqual([]);
    const facts = read(input({}, BRAND_VIEW, FACTS)).facts;
    expect(facts.map((fact) => fact.kind)).toEqual([
      "topic",
      "audience_country",
    ]);
    expect(JSON.stringify(facts)).not.toMatch(/\d|%/);
  });

  it("holds the same keys of the record in French and in English", () => {
    const KEYS = (value: unknown, prefix = ""): string[] =>
      typeof value === "object" && value !== null
        ? Object.entries(value).flatMap(([key, inner]) =>
            KEYS(inner, `${prefix}${key}.`),
          )
        : [prefix.slice(0, -1)];
    expect(KEYS(frCampaign.record).sort()).toEqual(
      KEYS(enCampaign.record).sort(),
    );
  });
});
