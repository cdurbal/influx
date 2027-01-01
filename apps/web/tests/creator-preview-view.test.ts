// What the preview "ce que voit une marque" shows of the projection (docs/mvp/07 RG16, RG49, RG84, RG102,
// RG103, RG104, RG113; 17 §5.2, §7.1; jalons/l2g, commit 14): the view renders every field the API serves
// and no other, in both tabs; the "before" tab holds no handle, no URL and no exact figure; a card with no
// approved visual has no image; the three priority metrics open a line; an observed line says its exact
// figures are not read here; every code of the closed lists has its text in French and in English. Pure
// functions, no browser.
import {
  creatorProfileNetworkSchema,
  creatorProfileProjectionSchema,
  creatorProjectionAfterSchema,
  creatorProjectionIdentifiedNetworkSchema,
  type CreatorPreviewResponse,
  type CreatorProfileNetwork,
  type CreatorProfileProjection,
  type CreatorProjectionAfter,
  type CreatorProjectionIdentifiedNetwork,
} from "@influx/contracts/creator-projection";
import { layerAScoreSchema } from "@influx/contracts/scoring";
import { createTranslator } from "next-intl";
import { describe, expect, expectTypeOf, it } from "vitest";
import { previewBodyOf } from "@/components/creator-profile/creator-preview-body";
import {
  profileScoresViewOf,
  type SearchLabels,
} from "@/components/creator-search/creator-search-view";
import { profileViewOf } from "@/components/creator-search/shortlists-view";
import {
  isOfficialSource,
  provenanceViewOf,
} from "@/components/member/ui/provenance-view";
import {
  afterEmptyOf,
  PREVIEW_VISUALS_SHOWN,
  previewCardOf,
  renderedFieldsOf,
  sectionsOf,
  type PreviewLabels,
} from "@/components/creator-profile/creator-preview-view";
import enCreatorProfile from "@/locales/en/creator-profile.json";
import enCreatorSearch from "@/locales/en/creator-search.json";
import enVerification from "@/locales/en/verification.json";
import frCreatorProfile from "@/locales/fr/creator-profile.json";
import frCreatorSearch from "@/locales/fr/creator-search.json";
import frVerification from "@/locales/fr/verification.json";

const ID = (digit: string) =>
  `${digit.repeat(8)}-aaaa-4aaa-8aaa-${digit.repeat(12)}`;

type Json = { [key: string]: Json | string };

/** The texts of a locale file as `t()` reads them: a missing key is a failure of the test, never a blank. */
function labelsOf(messages: Json): PreviewLabels {
  const read = (key: string): string | null => {
    let node: Json | string = messages;
    for (const part of key.split(".")) {
      if (typeof node === "string" || !(part in node)) {
        return null;
      }
      node = node[part] as Json | string;
    }
    return typeof node === "string" ? node : null;
  };
  const text: PreviewLabels["text"] = (key, values) => {
    const found = read(key);
    if (found === null) {
      throw new Error(`missing text: ${key}`);
    }
    return found.replace(/\{(\w+)\}/g, (_, name: string) =>
      String(values?.[name] ?? `{${name}}`),
    );
  };
  return {
    text,
    has: (key) => read(key) !== null,
    topic: (code) => `topic:${code}`,
    network: (code) => `network:${code}`,
    format: (code) => `format:${code}`,
    usageRight: (code) => `right:${code}`,
    exclusivity: (code) => `exclusivity:${code}`,
    country: (code) => `country:${code}`,
    language: (code) => `language:${code}`,
    date: (iso) => `date:${iso.slice(0, 10)}`,
    month: (yearMonth) => `month:${yearMonth}`,
    count: (value) => `n${value}`,
  };
}

const FR = labelsOf(frCreatorProfile as unknown as Json);
const EN = labelsOf(enCreatorProfile as unknown as Json);

const DECLARED_LINE: CreatorProfileNetwork = {
  networkCode: "instagram",
  isPrimary: true,
  audienceBand: "micro",
  reachBand: "nano",
  publicationFrequency: "several_per_week",
  commentBand: "50_199",
  engagementBand: "3_6",
  figuresSource: "declared",
  figuresMeasuredAt: "2026-11-02",
  badges: [
    { level: "account_verified", since: "2026-10-12" },
    { level: "audience_verified", since: "2026-10-20" },
  ],
  // D110 (D5): the audience of the main line is the creator's, value for value
  audience: {
    mainCountry: "FR",
    mainShareBand: "ge_80",
    genderBand: "female_majority",
    bands: [
      { dimension: "country", code: "BE", shareBand: "10_25" },
      { dimension: "age", code: "25_34", shareBand: "gt_50" },
    ],
  },
};

const OBSERVED_LINE: CreatorProfileNetwork = {
  networkCode: "tiktok",
  isPrimary: false,
  audienceBand: "nano",
  reachBand: null,
  publicationFrequency: "weekly",
  commentBand: "10_49",
  engagementBand: null,
  figuresSource: "agent_observed",
  figuresMeasuredAt: "2026-10-25",
  badges: [],
  audience: null,
};

const BEFORE: CreatorProfileProjection = {
  alias: "7K3M",
  headline: "Créatrice de tutoriels cuisine végétale du quotidien",
  bio: "Je partage des recettes simples, de saison.",
  primaryTopic: "food",
  secondaryTopics: ["lifestyle"],
  tones: ["educational", "unwritten_tone"],
  publicationLanguages: ["fr", "en"],
  residenceCountry: "FR",
  travelScope: "domestic",
  collaborationExperience: "1_5",
  mainAudienceCountry: "FR",
  mainAudienceShareBand: "ge_80",
  audienceGenderBand: "female_majority",
  audienceBands: [
    { dimension: "country", code: "BE", shareBand: "10_25" },
    { dimension: "age", code: "25_34", shareBand: "gt_50" },
  ],
  formats: ["instagram_reel", "ugc_video"],
  usageRights: [
    { code: "organic_repost", inclusion: "included" },
    { code: "paid_whitelisting", inclusion: "optional" },
  ],
  deliveryLead: "7_14d",
  maxExclusivity: "le_1m",
  acceptsNonMonetary: false,
  availability: "lt_1m",
  firstPublishedMonth: "2026-11",
  networks: [DECLARED_LINE, OBSERVED_LINE],
  visuals: [1, 2, 3, 4, 5].map((order) => ({
    id: ID(String(order)),
    order,
    caption: order === 1 ? "Mon plat du jour" : null,
  })),
};

const IDENTIFIED_DECLARED: CreatorProjectionIdentifiedNetwork = {
  ...DECLARED_LINE,
  handle: "secret_handle",
  profileUrl: "https://www.instagram.com/secret_handle",
  followersCount: 48123,
  postsLast30Days: 12,
  avgCommentsPerPost: 87,
  avgReachPerPost: 9100,
  audienceShares: [
    { dimension: "country", code: "FR", share: 72 },
    { dimension: "age", code: "25_34", share: 55 },
    { dimension: "gender", code: "female", share: 64 },
  ],
};

// EC-L2G-09-3: an observed line serves no exact figure to the creator's own session
const IDENTIFIED_OBSERVED: CreatorProjectionIdentifiedNetwork = {
  ...OBSERVED_LINE,
  handle: "secret_tok",
  profileUrl: "https://www.tiktok.com/@secret_tok",
  followersCount: null,
  postsLast30Days: null,
  avgCommentsPerPost: null,
  avgReachPerPost: null,
  audienceShares: [],
};

const AFTER: CreatorProjectionAfter = {
  ...BEFORE,
  networks: [IDENTIFIED_DECLARED, IDENTIFIED_OBSERVED],
  audienceShares: [
    { dimension: "country", code: "FR", share: 72 },
    { dimension: "age", code: "25_34", share: 55 },
    { dimension: "gender", code: "female", share: 64 },
  ],
};

/** SAH 03: the layer A scores of the preview, nothing computed yet (sah/donnees.md §1). */
const NO_SCORES: CreatorPreviewResponse["scores"] = {
  networks: [],
  composite: null,
};

const PREVIEW: CreatorPreviewResponse = {
  published: true,
  before: BEFORE,
  after: AFTER,
  scores: NO_SCORES,
};

/** The keys the contract serves: what the view must render, no more, no less. */
/**
 * RUH-09c (A2 §3, §6): `firstPublishedMonth` is served from 0343; RUH-09b writes it in the head of E02b and of
 * E15 (« Sur INFLUXX depuis », `profileViewOf`, tested below), never as a row of the card (S2 SA-4: absent from C31
 * and C54), so no row renders it (EC-RUH-09c-2).
 */
/**
 * D110: the audience of each line is drawn by the section « Audience » of the body (`profileViewOf`, its slides),
 * never as a row of the card; the exact shares of a line likewise, the main line's keeping `audienceShares`.
 */
const SERVED_NOT_A_ROW = ["firstPublishedMonth", "audience"];
const BEFORE_FIELDS = [
  ...Object.keys(creatorProfileProjectionSchema.shape),
  ...Object.keys(creatorProfileNetworkSchema.shape),
].filter((field) => !SERVED_NOT_A_ROW.includes(field));
const AFTER_FIELDS = [
  ...Object.keys(creatorProjectionAfterSchema.shape),
  ...Object.keys(creatorProjectionIdentifiedNetworkSchema.shape),
].filter((field) => !SERVED_NOT_A_ROW.includes(field));

function sorted(values: readonly string[]): string[] {
  return [...new Set(values)].sort();
}

describe("L2G-14: the view renders every field the API serves, and no other (RG104)", () => {
  it("renders each key of layer A in the tab before, and only those", () => {
    const card = previewCardOf(PREVIEW, "before", FR);
    expect(sorted(renderedFieldsOf(card))).toEqual(sorted(BEFORE_FIELDS));
  });

  it("renders each key of layer A and of layer I in the tab after, and only those", () => {
    const card = previewCardOf(PREVIEW, "after", FR);
    expect(sorted(renderedFieldsOf(card))).toEqual(sorted(AFTER_FIELDS));
  });

  it("RUH-09c: renders the month of the first publication as no row of either tab (A2 §6, S2 SA-4)", () => {
    for (const tab of ["before", "after"] as const) {
      expect(renderedFieldsOf(previewCardOf(PREVIEW, tab, FR))).not.toContain(
        "firstPublishedMonth",
      );
    }
  });

  it("renders the same fields in English as in French", () => {
    for (const tab of ["before", "after"] as const) {
      expect(sorted(renderedFieldsOf(previewCardOf(PREVIEW, tab, EN)))).toEqual(
        sorted(renderedFieldsOf(previewCardOf(PREVIEW, tab, FR))),
      );
    }
  });

  it("shows nothing for a field the API serves empty (no invented value)", () => {
    const empty: CreatorProfileProjection = {
      alias: "9Z2P",
      headline: null,
      bio: null,
      primaryTopic: null,
      secondaryTopics: [],
      tones: [],
      publicationLanguages: [],
      residenceCountry: "FR",
      travelScope: null,
      collaborationExperience: null,
      mainAudienceCountry: null,
      mainAudienceShareBand: null,
      audienceGenderBand: null,
      audienceBands: [],
      formats: [],
      usageRights: [],
      deliveryLead: null,
      maxExclusivity: null,
      acceptsNonMonetary: false,
      availability: null,
      firstPublishedMonth: null,
      networks: [],
      visuals: [],
    };
    const card = previewCardOf(
      {
        published: false,
        scores: NO_SCORES,
        before: empty,
        after: { ...empty, networks: [], audienceShares: [] },
      },
      "after",
      FR,
    );
    expect(sorted(renderedFieldsOf(card))).toEqual([
      "acceptsNonMonetary",
      "alias",
      "residenceCountry",
    ]);
  });
});

describe("L2G-14: what a brand cannot read before an introduction (RG102)", () => {
  it("holds no handle, no address and no exact figure in the tab before", () => {
    const card = JSON.stringify(previewCardOf(PREVIEW, "before", FR));
    for (const secret of [
      "secret_handle",
      "secret_tok",
      "instagram.com",
      "tiktok.com",
      "n48123",
      "n9100",
      "n87",
      "n72",
    ]) {
      expect(card, secret).not.toContain(secret);
    }
  });

  it("tells the exact figures beside their band, with the source and the date, in the tab after", () => {
    const card = previewCardOf(PREVIEW, "after", FR);
    const [followers, rhythm, comments, reach] =
      card.networks[0]?.metrics ?? [];
    expect(followers).toMatchObject({
      field: "audienceBand",
      exact: "chiffre exact : n48123",
    });
    expect(rhythm).toMatchObject({
      field: "publicationFrequency",
      exact: "chiffre exact : n12",
    });
    expect(comments).toMatchObject({
      field: "commentBand",
      exact: "chiffre exact : n87",
    });
    expect(reach).toMatchObject({
      field: "reachBand",
      exact: "chiffre exact : n9100",
    });
    expect(card.networks[0]?.identity.map((entry) => entry.value)).toEqual([
      "secret_handle",
      "https://www.instagram.com/secret_handle",
    ]);
    expect(card.networks[0]?.figures).toBe(
      "Déclarés par le créateur · chiffres au date:2026-11-02",
    );
    expect(card.shares.map((entry) => entry.value)).toEqual([
      "n72 %",
      "n55 %",
      "n64 %",
    ]);
  });

  it("says that the exact figures of an observed line are not read here, and invents none", () => {
    const card = previewCardOf(PREVIEW, "after", FR);
    const observed = card.networks[1];
    expect(observed?.observedNote).toBe(frCreatorProfile.preview.observed);
    expect(observed?.metrics.every((metric) => metric.exact === null)).toBe(
      true,
    );
    expect(observed?.figures).toBe(
      "Constatés par INFLUXX · chiffres au date:2026-10-25",
    );
    expect(card.networks[0]?.observedNote).toBeNull();
    expect(
      previewCardOf(PREVIEW, "before", FR).networks[1]?.observedNote,
    ).toBeNull();
  });
});

describe("L2G recette: the tab after says when it reveals nothing, and marks what it reveals", () => {
  it("marks an exact figure as revealed, beside its band or alone, and never in the tab before", () => {
    const after = previewCardOf(PREVIEW, "after", FR);
    const declared = after.networks[0];
    expect(
      declared?.metrics.filter((metric) => metric.revealed).map((m) => m.field),
    ).toEqual([
      "audienceBand",
      "publicationFrequency",
      "commentBand",
      "reachBand",
    ]);
    expect(after.networks[1]?.metrics.some((metric) => metric.revealed)).toBe(
      false,
    );
    const alone = previewCardOf(
      {
        ...PREVIEW,
        after: {
          ...AFTER,
          networks: [{ ...IDENTIFIED_DECLARED, audienceBand: null }],
        },
      },
      "after",
      FR,
    ).networks[0]?.metrics[0];
    expect(alone).toMatchObject({
      value: "n48123",
      exact: null,
      revealed: true,
    });
    const before = previewCardOf(PREVIEW, "before", FR);
    expect(
      before.networks
        .flatMap((network) => network.metrics)
        .some((m) => m.revealed),
    ).toBe(false);
  });

  it("reveals something when a line, an exact figure or an exact share is served", () => {
    expect(afterEmptyOf(previewCardOf(PREVIEW, "after", FR))).toBeNull();
    // an observed line still reveals its handle and its address
    const observedOnly = previewCardOf(
      {
        ...PREVIEW,
        after: {
          ...AFTER,
          networks: [IDENTIFIED_OBSERVED],
          audienceShares: [],
        },
      },
      "after",
      FR,
    );
    expect(afterEmptyOf(observedOnly)).toBeNull();
  });

  it("says why the tab after is the tab before: no listed line, or nothing identified on the lines", () => {
    const noNetwork = previewCardOf(
      {
        ...PREVIEW,
        before: { ...BEFORE, networks: [] },
        after: { ...AFTER, networks: [], audienceShares: [] },
      },
      "after",
      FR,
    );
    expect(afterEmptyOf(noNetwork)).toBe("noNetwork");
    const bare: CreatorProjectionIdentifiedNetwork = {
      ...IDENTIFIED_OBSERVED,
      handle: null,
      profileUrl: null,
    };
    const nothing = previewCardOf(
      { ...PREVIEW, after: { ...AFTER, networks: [bare], audienceShares: [] } },
      "after",
      FR,
    );
    expect(afterEmptyOf(nothing)).toBe("nothingIdentified");
    for (const labels of [FR, EN]) {
      for (const reason of ["noNetwork", "nothingIdentified"]) {
        expect(labels.has(`preview.afterEmpty.${reason}`)).toBe(true);
      }
    }
    expect(FR.has("layer.revealed") && EN.has("layer.revealed")).toBe(true);
  });
});

describe("L2G-14: the card (17 §7.1, RG84, RG113)", () => {
  it("shows the first three visuals in the creator's order, the caption beside the visual", () => {
    const card = previewCardOf(PREVIEW, "before", FR);
    expect(PREVIEW_VISUALS_SHOWN).toBe(3);
    expect(card.visuals).toEqual([
      { id: ID("1"), position: 1, caption: "Mon plat du jour" },
      { id: ID("2"), position: 2, caption: null },
      { id: ID("3"), position: 3, caption: null },
    ]);
  });

  it("has no image when no visual is approved, and still the rest of the card (RG5, RG84)", () => {
    const card = previewCardOf(
      {
        published: false,
        scores: NO_SCORES,
        before: { ...BEFORE, visuals: [] },
        after: { ...AFTER, visuals: [] },
      },
      "before",
      FR,
    );
    expect(card.visuals).toEqual([]);
    expect(card.headline).toBe(BEFORE.headline);
    expect(renderedFieldsOf(card)).not.toContain("visuals");
  });

  it("opens each line with the three priority metrics in their order, the engagement only when served (RG48, RG113)", () => {
    const card = previewCardOf(PREVIEW, "before", FR);
    expect(card.networks[0]?.metrics.map((metric) => metric.field)).toEqual([
      "audienceBand",
      "publicationFrequency",
      "commentBand",
      "reachBand",
      "engagementBand",
    ]);
    expect(card.networks[1]?.metrics.map((metric) => metric.field)).toEqual([
      "audienceBand",
      "publicationFrequency",
      "commentBand",
    ]);
  });

  it("dates each badge and the figures, and says an undated figure undated (RG49)", () => {
    const card = previewCardOf(PREVIEW, "before", FR);
    expect(card.networks[0]?.badges.map((badge) => badge.text)).toEqual([
      "Compte vérifié le date:2026-10-12",
      "Audience vérifiée le date:2026-10-20",
    ]);
    const undated = previewCardOf(
      {
        ...PREVIEW,
        before: {
          ...BEFORE,
          networks: [{ ...DECLARED_LINE, figuresMeasuredAt: null }],
        },
      },
      "before",
      EN,
    );
    expect(undated.networks[0]?.figures).toBe(
      "Declared by the creator · figures not dated",
    );
  });

  it("shows a code with no label as itself, never an invented text", () => {
    const card = previewCardOf(PREVIEW, "before", FR);
    expect(card.profile.find((entry) => entry.field === "tones")?.value).toBe(
      "Pédagogique, unwritten_tone",
    );
  });

  it("splits the rights by how they are offered and answers yes or no for the counterpart", () => {
    const card = previewCardOf(PREVIEW, "before", EN);
    const rows = card.offer.filter((entry) => entry.field === "usageRights");
    expect(rows.map((entry) => [entry.label, entry.value])).toEqual([
      [enCreatorProfile.fields.usageIncluded.label, "right:organic_repost"],
      [enCreatorProfile.fields.usageOptional.label, "right:paid_whitelisting"],
    ]);
    expect(
      card.offer.find((entry) => entry.field === "acceptsNonMonetary")?.value,
    ).toBe(enCreatorProfile.field.no);
  });

  it("RUH-04: puts each row of the profile and of the offer in one section of the anonymous profile, the same row, in the order of E02b §3", () => {
    for (const tab of ["before", "after"] as const) {
      const card = previewCardOf(PREVIEW, tab, FR);
      const { summary, editorial, conditions, availability } = card.sections;
      const sectioned = [
        ...summary,
        ...editorial,
        ...conditions,
        ...availability,
      ];
      const rows = [...card.profile, ...card.offer];
      expect(sectioned).toHaveLength(rows.length);
      for (const row of rows) {
        expect(sectioned).toContainEqual(row);
      }
      expect(sectionsOf(rows)).toEqual(card.sections);
      expect(
        conditions
          .map((row) => row.field)
          .filter((field, index, all) => all.indexOf(field) === index),
      ).toEqual(
        [
          "deliveryLead",
          "usageRights",
          "travelScope",
          "maxExclusivity",
          "acceptsNonMonetary",
        ].filter((field) => rows.some((row) => row.field === field)),
      );
    }
  });

  it("carries no amount, rate, net or currency (D48, D78, RG103)", () => {
    for (const tab of ["before", "after"] as const) {
      const text = JSON.stringify(previewCardOf(PREVIEW, tab, FR));
      expect(text).not.toMatch(/€|\$|\b(?:EUR|USD)\b|\bnet\b|commission/i);
    }
  });
});

describe("L2G-14: every code of the closed lists has its text, in both languages", () => {
  const GROUPS: Record<string, readonly string[]> = {
    "preview.share": ["ge_80", "50_80", "lt_50", "10_25", "25_50", "gt_50"],
    "preview.gender": [
      "female_majority",
      "male_majority",
      "mixed",
      "female",
      "male",
      "other",
    ],
    "preview.age": ["18_24", "25_34", "35_44", "45_plus"],
    "preview.engagementBand": ["under_1", "1_3", "3_6", "6_plus"],
    "preview.source": ["declared", "agent_observed"],
    "preview.badge": ["account_verified", "audience_verified"],
  };

  it("has a text for each band, gender, age, source and badge", () => {
    for (const labels of [FR, EN]) {
      for (const [group, codes] of Object.entries(GROUPS)) {
        for (const code of codes) {
          expect(labels.has(`${group}.${code}`), `${group}.${code}`).toBe(true);
        }
      }
    }
  });

  it("has the same keys in French and in English", () => {
    const keysOf = (node: Json, prefix = ""): string[] =>
      Object.entries(node).flatMap(([key, value]) =>
        typeof value === "string"
          ? [`${prefix}${key}`]
          : keysOf(value, `${prefix}${key}.`),
      );
    expect(keysOf(frCreatorProfile.preview as unknown as Json)).toEqual(
      keysOf(enCreatorProfile.preview as unknown as Json),
    );
  });

  it("reads only keys that exist while building the full card in both languages", () => {
    for (const labels of [FR, EN]) {
      for (const tab of ["before", "after"] as const) {
        expect(() => previewCardOf(PREVIEW, tab, labels)).not.toThrow();
      }
    }
  });

  it("uses the words of the page for the title and the two tabs (textes.md)", () => {
    expect(frCreatorProfile.preview.title).toBe("Ce que voit une marque");
    expect(frCreatorProfile.preview.before).toBe("Avant la mise en relation");
    expect(frCreatorProfile.preview.after).toBe("Après la mise en relation");
    expect(enCreatorProfile.preview.title).toBe("What a brand sees");
    expect(enCreatorProfile.preview.before).toBe("Before an introduction");
    expect(enCreatorProfile.preview.after).toBe("After an introduction");
  });
});

/** The words of the body of the anonymous profile through next-intl itself (plurals included), the codes as above. */
function bodyLabelsOf(locale: "fr" | "en"): SearchLabels {
  const messages =
    locale === "fr"
      ? {
          creatorSearch: frCreatorSearch,
          creatorProfile: frCreatorProfile,
          verification: frVerification,
        }
      : {
          creatorSearch: enCreatorSearch,
          creatorProfile: enCreatorProfile,
          verification: enVerification,
        };
  const search = createTranslator({
    locale,
    messages,
    namespace: "creatorSearch",
  });
  const card = createTranslator({
    locale,
    messages,
    namespace: "creatorProfile",
  });
  const verification = createTranslator({
    locale,
    messages,
    namespace: "verification",
  });
  const base = locale === "fr" ? FR : EN;
  return {
    card: {
      ...base,
      text: (key, values) => card(key as Parameters<typeof card>[0], values),
      has: (key) => card.has(key as Parameters<typeof card>[0]),
      count: (value) => new Intl.NumberFormat(locale).format(value),
    },
    text: (key, values) => search(key as Parameters<typeof search>[0], values),
    verification: (key, values) =>
      verification(key as Parameters<typeof verification>[0], values),
  };
}

const FR_BODY = bodyLabelsOf("fr");
const EN_BODY = bodyLabelsOf("en");

describe("RUH-09: « Ce que voit une marque » on the body of the anonymous profile (E15.1, RG104, S-3)", () => {
  it("E15.1-T02: the tab before is the brand's page of the layer A, word for word, with the sentence of the tab", () => {
    const body = previewBodyOf(PREVIEW, "before", FR_BODY);
    const brand = profileViewOf(
      {
        state: "profile",
        creator: BEFORE,
        residenceRegion: null,
        reasons:
          body.view.reasonItems.length === 0
            ? []
            : [
                { code: "primary_topic", params: { topic: "food" } },
                {
                  code: "main_audience",
                  params: { country: "FR", shareBand: "ge_80" },
                },
                { code: "audience_verified", params: { network: "instagram" } },
              ],
        vigilance: null,
        scores: PREVIEW.scores,
      },
      FR_BODY,
    );
    // Replaced (jalons/ruh R1, the mockup proto-apercu.html): the example reasons follow the mockup's order (topic,
    // audience, badge) and carry its sub-lines; the brand's page is otherwise word for word.
    const details: Partial<Record<string, string>> = {
      primary_topic: FR_BODY.text("profile.reasonDetail.topic_match"),
      main_audience: FR_BODY.text(
        "profile.reasonDetail.audience_country_match",
      ),
    };
    expect(body.view).toEqual({
      ...brand,
      reasonItems: brand.reasonItems.map((reason) => {
        const detail = details[reason.code];
        return detail === undefined ? reason : { ...reason, detail };
      }),
    });
    expect(body.mode).toBe(frCreatorProfile.preview.mode.before);
    expect(body.afterEmpty).toBeNull();
    // nothing of the layer I in the tab before (RG102)
    const text = JSON.stringify(body);
    for (const secret of [
      "secret_handle",
      "instagram.com",
      "48123",
      "48 123",
      "72 %",
    ]) {
      expect(text, secret).not.toContain(secret);
    }
  });

  it("RUH-09b (D102, S2 §4, SA-4): the head of both tabs writes the pastille, « Profil vérifié » with its dated badge and the month served, never a day", () => {
    for (const tab of ["before", "after"] as const) {
      const { view } = previewBodyOf(PREVIEW, tab, FR_BODY);
      expect(view.pastille).toBe("7K");
      // Replaced (jalons/ruh R1, recette constat 5: no date in a badge): `verified` is the dated badge alone, the
      // words of the tooltip of the « Profil vérifié » mark (ProfileBody), no longer joined to its name.
      expect(view.verified).toBe(
        "Audience vérifiée — network:instagram, le date:2026-10-20",
      );
      expect(view.since).toEqual({
        text: "Sur INFLUXX depuis month:2026-11",
        month: "2026-11",
      });
    }
    expect(previewBodyOf(PREVIEW, "before", EN_BODY).view.since?.text).toBe(
      "On INFLUXX since month:2026-11",
    );
  });

  it("E15.1-T02, R1: « Proposé car » is an example of the served values, the topic first, then the audience, then the badge, announced as such", () => {
    const body = previewBodyOf(PREVIEW, "before", FR_BODY);
    // Replaced (jalons/ruh R1, recette constat 4, the mockup proto-apercu.html replaces M §7): topic, audience, badge.
    expect(body.view.reasonItems.map((reason) => reason.code)).toEqual([
      "primary_topic",
      "main_audience",
      "audience_verified",
    ]);
    expect(body.view.reasonItems[0]?.topic).toBe("food");
    expect(body.example).toBe(
      FR_BODY.card.text("preview.example", {
        topic: "topic:food",
        country: "country:FR",
      }),
    );
    expect(body.view.vigilance).toBeNull();
    // under two reasons, no section (a card is served with two to four)
    const lone = previewBodyOf(
      {
        ...PREVIEW,
        before: {
          ...BEFORE,
          mainAudienceShareBand: null,
          networks: [{ ...DECLARED_LINE, badges: [] }],
        },
      },
      "before",
      EN_BODY,
    );
    expect(lone.view.reasonItems).toEqual([]);
    expect(lone.example).toBeNull();
    // two reasons, but no country to write the frozen sentence whole: no section (EC-RUH-09-1)
    const noCountry = previewBodyOf(
      { ...PREVIEW, before: { ...BEFORE, mainAudienceCountry: null } },
      "before",
      EN_BODY,
    );
    expect(noCountry.view.reasonItems).toEqual([]);
    expect(noCountry.example).toBeNull();
  });

  it("E15.1-T02: the tab after writes the exact figures in place of their bands, the handle and the address as text, the observed line said", () => {
    const body = previewBodyOf(PREVIEW, "after", FR_BODY);
    expect(body.mode).toBe(frCreatorProfile.preview.mode.after);
    const nbsp = (text: string) => text.replace(/\s/g, " ");
    expect(body.view.keyFigures?.revealed).toBe(true);
    // Replaced assertion (jalons/ruh R2, founder 2026-12-12, the mockup proto-apercu.html): the figure alone in large,
    // its unit written once, in small, never inside the figure
    expect(
      body.view.keyFigures?.items.map((item) => [item.label, nbsp(item.value)]),
    ).toEqual([
      [expect.any(String), expect.any(String)],
      ["abonnés", "48 123"],
      ["publications en 30 jours", "12"],
      ["commentaires par publication", "87"],
    ]);
    const [instagram, tiktok] = body.view.networks;
    expect(instagram?.revealed?.figures).toBe(true);
    expect(instagram?.revealed?.identity).toEqual([
      { field: "handle", label: expect.any(String), value: "secret_handle" },
      {
        field: "profileUrl",
        label: expect.any(String),
        value: "https://www.instagram.com/secret_handle",
      },
    ]);
    expect(
      instagram?.figures.map((figure) => [
        figure.label,
        nbsp(figure.value),
        figure.sub,
      ]),
    ).toEqual([
      [frCreatorSearch.profile.metrics.followers, "48 123", undefined],
      [
        frCreatorProfile.preview.metrics.posts,
        "12",
        frCreatorProfile.preview.metrics.last30,
      ],
      [
        frCreatorSearch.profile.metrics.comments,
        "87",
        frCreatorSearch.profile.metrics.perPost,
      ],
    ]);
    // Replaced (jalons/ruh R1, recette constat 5, the mockup proto-apercu.html): a line says its three figures of D61,
    // the reach and the engagement are no longer drawn, in either tab.
    expect(JSON.stringify(instagram?.figures)).not.toContain("9 100");
    // the observed line: its bands, its handle, and the note that its exact figures are not read here
    expect(tiktok?.revealed?.figures).toBe(false);
    expect(tiktok?.revealed?.observedNote).toBe(
      frCreatorProfile.preview.observed,
    );
    // Replaced (jalons/ruh R1, recette constat 2): the bands of a line are the short ones, without brackets.
    expect(tiktok?.figures.map((figure) => figure.value)).toEqual([
      frCreatorProfile.reference.audience_band_short.nano,
      frCreatorProfile.reference.publication_frequency.weekly,
      frCreatorProfile.reference.comment_band_short["10_49"],
    ]);
  });

  it("E15.1-T02, B Q5: the tab after draws each exact share from 0 to its value, with the source and the date of the main line", () => {
    const body = previewBodyOf(PREVIEW, "after", EN_BODY);
    const audience = body.view.audiences[0];
    expect(audience?.countries).toEqual([
      { label: "country:FR", from: 0, to: 72, valueLabel: "72 %" },
    ]);
    expect(audience?.mainCountry).toBeNull();
    expect(audience?.ages).toEqual([
      {
        label: enCreatorProfile.preview.age["25_34"],
        from: 0,
        to: 55,
        valueLabel: "55 %",
      },
    ]);
    // one gender share alone: said one by one, never completed to a hundred
    expect(audience?.gender).toBe(
      `${enCreatorProfile.preview.gender.female} 64 %`,
    );
    expect(audience?.revealedNote).toBe(
      EN_BODY.card.text("preview.figuresAt", {
        source: enCreatorProfile.preview.source.declared,
        date: "date:2026-11-02",
      }),
    );
    // D110 (B4): the shares of the line itself
    const genders = [
      { dimension: "gender", code: "female", share: 71 },
      { dimension: "gender", code: "male", share: 27 },
      { dimension: "gender", code: "other", share: 2 },
    ] as const;
    const whole = previewBodyOf(
      {
        ...PREVIEW,
        after: {
          ...AFTER,
          networks: [
            { ...IDENTIFIED_DECLARED, audienceShares: [...genders] },
            IDENTIFIED_OBSERVED,
          ],
          audienceShares: [...genders],
        },
      },
      "after",
      FR_BODY,
    );
    expect(whole.view.audiences[0]?.gender).toBe(
      "Femmes 71 %, hommes 27 %, autres ou non déclaré 2 %.",
    );
    // the bands of a dimension without an exact share stay
    expect(
      whole.view.audiences[0]?.countries.map((range) => range.from),
    ).toEqual([80, 10]);
  });

  it("D110 (B4; ux-audience-carousel.md §9): the tab after reveals each line's own shares under its own source, a line without shares keeps its bands", () => {
    const tiktokAudience: CreatorProfileNetwork["audience"] = {
      mainCountry: "US",
      mainShareBand: "50_80",
      genderBand: "male_majority",
      bands: [{ dimension: "country", code: "CA", shareBand: "10_25" }],
    };
    const withTiktok = (
      shares: CreatorProjectionAfter["audienceShares"],
    ): CreatorPreviewResponse => ({
      ...PREVIEW,
      before: {
        ...BEFORE,
        networks: [
          DECLARED_LINE,
          { ...OBSERVED_LINE, audience: tiktokAudience },
        ],
      },
      after: {
        ...AFTER,
        networks: [
          IDENTIFIED_DECLARED,
          {
            ...IDENTIFIED_OBSERVED,
            audience: tiktokAudience,
            audienceShares: shares,
          },
        ],
      },
    });
    const before = previewBodyOf(withTiktok([]), "before", EN_BODY).view;
    expect(before.audiences.map((audience) => audience.key)).toEqual([
      "instagram-1",
      "tiktok-1",
    ]);
    const revealed = previewBodyOf(
      withTiktok([
        { dimension: "country", code: "US", share: 61 },
        { dimension: "country", code: "CA", share: 23 },
      ]),
      "after",
      EN_BODY,
    ).view;
    const [main, tiktok] = revealed.audiences;
    // the main line keeps its own shares and source; the TikTok line gets its own
    expect(main?.countries).toEqual([
      { label: "country:FR", from: 0, to: 72, valueLabel: "72 %" },
    ]);
    expect(tiktok?.countries).toEqual([
      { label: "country:US", from: 0, to: 61, valueLabel: "61 %" },
      { label: "country:CA", from: 0, to: 23, valueLabel: "23 %" },
    ]);
    // a dimension without an exact share keeps its band
    expect(tiktok?.gender).toBe(before.audiences[1]?.gender);
    expect(tiktok?.revealedNote).toBe(
      revealed.networks.find((network) => network.code === "tiktok")?.source,
    );
    expect(tiktok?.revealedNote).not.toBe(main?.revealedNote);
    // a line without any exact share: its bands, no note
    const banded = previewBodyOf(withTiktok([]), "after", EN_BODY).view
      .audiences[1];
    expect(banded).toEqual(before.audiences[1]);
  });

  it("E15.1-T03: the tab after says why it reveals nothing, the tab before never", () => {
    const bare = {
      ...PREVIEW,
      after: { ...AFTER, networks: [], audienceShares: [] },
    };
    expect(previewBodyOf(bare, "after", FR_BODY).afterEmpty).toBe("noNetwork");
    expect(previewBodyOf(bare, "before", FR_BODY).afterEmpty).toBeNull();
  });

  it("S-3: the brand's page is typed on the layer A, and never writes what an introduction reveals", () => {
    expectTypeOf<
      Parameters<typeof profileViewOf>[0]["creator"]
    >().toEqualTypeOf<CreatorProfileProjection>();
    const brand = previewBodyOf(PREVIEW, "before", EN_BODY).view;
    expect(
      brand.networks.every((network) => network.revealed === undefined),
    ).toBe(true);
    expect(
      brand.audiences.every((audience) => audience.revealedNote === undefined),
    ).toBe(true);
    expect(brand.keyFigures?.revealed).toBeUndefined();
  });

  it("reads only keys that exist and carries no amount, in both languages and both tabs (D48, D78)", () => {
    for (const labels of [FR_BODY, EN_BODY]) {
      for (const tab of ["before", "after"] as const) {
        const text = JSON.stringify(previewBodyOf(PREVIEW, tab, labels));
        expect(text).not.toMatch(/€|\$|\b(?:EUR|USD)\b|\bnet\b|commission/i);
      }
    }
  });
});

// SAE-T5 (archives/jalons/sae/modele.md §4, §5; docs/social-apis/04 RG-CONF02; EC-SAE-4): the four provenances written with their
// source and their date, the tab after without any exact share beside an official source, a dimension not served absent.
const SOURCES = [
  "declared",
  "agent_observed",
  "official_api",
  "official_api_stale",
] as const;

/** The preview of one line under an official source, the way the database serves it: no exact figure for the creator. */
function officialPreviewOf(
  source: "official_api" | "official_api_stale",
): CreatorPreviewResponse {
  const served: CreatorProfileNetwork = {
    ...DECLARED_LINE,
    figuresSource: source,
    figuresMeasuredAt: "2026-12-01",
  };
  return {
    published: true,
    scores: NO_SCORES,
    before: { ...BEFORE, networks: [served] },
    after: {
      ...AFTER,
      networks: [
        {
          ...IDENTIFIED_DECLARED,
          ...served,
          followersCount: null,
          postsLast30Days: null,
          avgCommentsPerPost: null,
          avgReachPerPost: null,
        },
      ],
    },
  };
}

describe("SAE-06: the four provenances of the figures (RG-CONF02), in the preview", () => {
  it("SAE-T5: writes each provenance with its source and its date, in French and in English, and says an undated one undated", () => {
    for (const [labels, messages] of [
      [FR, frCreatorProfile],
      [EN, enCreatorProfile],
    ] as const) {
      for (const source of SOURCES) {
        const preview: CreatorPreviewResponse = {
          ...PREVIEW,
          before: {
            ...BEFORE,
            networks: [
              { ...DECLARED_LINE, figuresSource: source },
              {
                ...DECLARED_LINE,
                isPrimary: false,
                figuresSource: source,
                figuresMeasuredAt: null,
              },
            ],
          },
        };
        const [dated, undated] = previewCardOf(
          preview,
          "before",
          labels,
        ).networks;
        const words = messages.preview.source[source];
        expect(dated?.source).toBe(source);
        expect(dated?.figures).toBe(
          messages.preview.figuresAt
            .replace("{source}", words)
            .replace("{date}", "date:2026-11-02"),
        );
        expect(undated?.figures).toBe(
          messages.preview.figuresUndated.replace("{source}", words),
        );
      }
    }
  });

  it("SAE-T5: gives each source its own icon, the warning tone to the one to refresh alone, and tells the official ones", () => {
    const views = SOURCES.map((source) => provenanceViewOf(source));
    expect(new Set(views.map((view) => view.icon)).size).toBe(4);
    expect(views.map((view) => [view.source, view.tone])).toEqual([
      ["declared", "neutral"],
      ["agent_observed", "neutral"],
      ["official_api", "neutral"],
      ["official_api_stale", "warning"],
    ]);
    expect(SOURCES.filter(isOfficialSource)).toEqual([
      "official_api",
      "official_api_stale",
    ]);
  });

  it("SAE-T5: shows an official line in the tab after with its provenance and its bands, and no exact share, line or main (EC-SAE-4)", () => {
    for (const source of ["official_api", "official_api_stale"] as const) {
      const preview = officialPreviewOf(source);
      const card = previewCardOf(preview, "after", FR);
      expect(card.shares).toEqual([]);
      expect(card.networks[0]?.observedNote).toBe(
        frCreatorProfile.preview.official,
      );
      expect(
        card.networks[0]?.metrics.every((metric) => !metric.revealed),
      ).toBe(true);
      const body = previewBodyOf(preview, "after", FR_BODY);
      const [line] = body.view.networks;
      expect(line?.provenance).toBe(source);
      expect(line?.source).toBe(
        frCreatorProfile.preview.figuresAt
          .replace("{source}", frCreatorProfile.preview.source[source])
          .replace("{date}", FR_BODY.card.date("2026-12-01")),
      );
      expect(line?.revealed?.observedNote).toBe(
        frCreatorProfile.preview.official,
      );
      expect(line?.revealed?.figures).toBe(false);
      // the bands of the tab before stay; no exact share is drawn, whatever the creator typed
      expect(line?.figures.length).toBeGreaterThan(0);
      expect(
        body.view.audiences.every(
          (audience) => audience.revealedNote === undefined,
        ),
      ).toBe(true);
      expect(JSON.stringify(body.view.audiences)).not.toContain("72 %");
      expect(body.view.keyFigures?.revealed).toBe(false);
    }
  });

  it("SAE-T5: keeps the typed shares of a declared line, and shows a dimension the API does not serve in neither tab", () => {
    const declared = previewBodyOf(PREVIEW, "after", FR_BODY);
    expect(declared.view.networks[0]?.provenance).toBe("declared");
    expect(JSON.stringify(declared.view.audiences)).toContain("72 %");
    // a line with no gender and no age served: neither tab says anything of them
    const served: CreatorProfileNetwork = {
      ...DECLARED_LINE,
      figuresSource: "official_api",
      audience: {
        mainCountry: "FR",
        mainShareBand: "ge_80",
        genderBand: null,
        bands: [],
      },
    };
    const bare: CreatorPreviewResponse = {
      published: true,
      scores: NO_SCORES,
      before: {
        ...BEFORE,
        audienceGenderBand: null,
        audienceBands: [],
        networks: [served],
      },
      after: {
        ...AFTER,
        audienceGenderBand: null,
        audienceBands: [],
        audienceShares: [],
        networks: [
          {
            ...IDENTIFIED_DECLARED,
            ...served,
            audienceShares: [],
            followersCount: null,
            postsLast30Days: null,
            avgCommentsPerPost: null,
            avgReachPerPost: null,
          },
        ],
      },
    };
    for (const tab of ["before", "after"] as const) {
      const audience = previewBodyOf(bare, tab, FR_BODY).view.audiences[0];
      const card = previewCardOf(bare, tab, FR);
      expect(audience?.gender).toBeNull();
      expect(audience?.ages).toEqual([]);
      expect(card.audience.map((row) => row.field)).not.toContain(
        "audienceGenderBand",
      );
      expect(card.audience.map((row) => row.label)).not.toContain(
        frCreatorProfile.preview.audienceAges,
      );
    }
  });
});

// SAH-T7 (jalons/sah/modele.md §5, donnees.md §1 et §2; D114, D117, D122, SAFS-2): the tab before draws the layer A scores
// the preview serves, with the brand's own builder; the tab after the same key, nothing more; none served, a notice.
describe("SAH-T7: the scores in the preview, before and after (SAFS-2, D117)", () => {
  const PERIOD = {
    periodStart: "2026-05-01",
    periodEnd: "2026-05-31",
    asOf: "2026-06-01",
  };
  const score = (kind: "trust" | "performance", value: number | null) => ({
    status: value === null ? "unverified" : "computed",
    value,
    confidence: "medium",
    formulaVersion: kind === "trust" ? "trust-v1.0" : "perf-v1.0",
    ...PERIOD,
    codes:
      kind === "trust"
        ? ["trust.ownership.official", "trust.data.api_full"]
        : ["perf.visibility.strong_vs_peers", "perf.regularity.consistent"],
  });
  const SCORED = layerAScoreSchema.parse({
    networks: [
      // served in the reverse order of the section « Réseaux »: the view follows the section, not the server
      {
        network: "tiktok",
        trust: score("trust", 55),
        performance: score("performance", null),
      },
      {
        network: "instagram",
        trust: score("trust", 74),
        performance: score("performance", 61),
      },
    ],
    composite: {
      ...score("performance", 58),
      codes: ["perf.global.weighted", "perf.global.consistent"],
      disparity: false,
    },
  });
  const withScores = (scores: CreatorPreviewResponse["scores"]) => ({
    ...PREVIEW,
    scores,
  });

  it("draws in the tab before the scores the preview serves, as the brand's page builds them, in the order of the networks", () => {
    const body = previewBodyOf(withScores(SCORED), "before", FR_BODY);
    expect(body.scores).toEqual(
      profileScoresViewOf(
        SCORED,
        body.view.networks.map((network) => network.code),
        (code) => FR_BODY.card.network(code),
      ),
    );
    expect(body.scores?.networks.map((network) => network.network)).toEqual([
      "instagram",
      "tiktok",
    ]);
    // nothing recomputed: the value served is the value drawn, a null stays null (D120)
    expect(body.scores?.networks[0]?.trust.score.value).toBe(74);
    expect(body.scores?.networks[1]?.performance.score.value).toBeNull();
    expect(body.scores?.composite).not.toBeNull();
  });

  it("serves the tab after the same scores under the same key, with no format, point, advice or figure in them", () => {
    const before = previewBodyOf(withScores(SCORED), "before", EN_BODY);
    const after = previewBodyOf(withScores(SCORED), "after", EN_BODY);
    expect(after.scores).toEqual(before.scores);
    const text = JSON.stringify(after.scores);
    for (const secret of ["formats", "trustPoints", "advice", "provisional"]) {
      expect(text, secret).not.toContain(secret);
    }
    // no `after.scores`: one source, no gap possible (donnees.md §2)
    expect("scores" in withScores(SCORED).after).toBe(false);
  });

  it("keeps the notice and the empty text for the section: none served, no section and the notice in its place", () => {
    const none = previewBodyOf(PREVIEW, "before", FR_BODY);
    expect(none.scores).toBeNull();
    expect(none.scoresText.empty).toBe(frCreatorProfile.preview.scoresEmpty);
    expect(previewBodyOf(PREVIEW, "after", FR_BODY).scores).toBeNull();
    // a global served without a network is never drawn alone (D122)
    const alone = layerAScoreSchema.parse({
      networks: [],
      composite: SCORED.composite,
    });
    expect(
      previewBodyOf(withScores(alone), "before", FR_BODY).scores,
    ).toBeNull();
  });

  it("keeps the state of each served score in both tabs, a null never a zero, and the networks contrasted (D120, D122)", () => {
    const mixed = layerAScoreSchema.parse({
      networks: [
        {
          network: "instagram",
          trust: { ...score("trust", 48), status: "partial" },
          performance: { ...score("performance", 52), status: "stale" },
        },
        {
          network: "tiktok",
          trust: { ...score("trust", null), confidence: "none" },
          performance: {
            ...score("performance", null),
            status: "insufficient_data",
            confidence: "none",
          },
        },
      ],
      composite: null,
    });
    for (const tab of ["before", "after"] as const) {
      const body = previewBodyOf(withScores(mixed), tab, EN_BODY);
      expect(
        body.scores?.networks.map((network) => [
          network.network,
          network.trust.score.status,
          network.trust.score.value,
          network.performance.score.status,
          network.performance.score.value,
        ]),
      ).toEqual([
        ["instagram", "partial", 48, "stale", 52],
        ["tiktok", "unverified", null, "insufficient_data", null],
      ]);
      // one network left without a composite: the overall score is not invented (D122)
      expect(body.scores?.composite).toBeNull();
    }
  });

  it("writes the same-scores sentence in both languages, without any word the juriste forbids (D34)", () => {
    for (const [labels, file] of [
      [FR_BODY, frCreatorProfile],
      [EN_BODY, enCreatorProfile],
    ] as const) {
      for (const tab of ["before", "after"] as const) {
        const { scoresText } = previewBodyOf(withScores(SCORED), tab, labels);
        expect(scoresText.note).toBe(file.preview.scoresNote);
        expect(scoresText.empty).toBe(file.preview.scoresEmpty);
        expect(`${scoresText.note} ${scoresText.empty}`).not.toMatch(
          /certifi|certif|faux abonn|fake follower|fraud|roi\b/i,
        );
      }
    }
  });
});
