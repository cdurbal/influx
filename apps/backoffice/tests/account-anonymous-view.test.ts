// RUK-03b (E06-Q05, EC-RUK-03-1; jalons/ruk/modele-archi.md §3, modele-secu.md S4): the anonymous profile of a creator,
// opened from its record. What the record hands to its tab (the view it was served and the pictures it already drew of
// the visuals that view shows, never a read), what the tab accepts of it (its own account, these keys, the view checked
// by the schema of layer A, the pictures of named visuals only), and the page in the order of the preview of apps/web,
// in the words a brand reads there.
import type { CreatorProjectionBefore } from "@influx/contracts/creator-projection";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ANONYMOUS_VISUALS_SHOWN,
  anonymousAnswerOf,
  anonymousProfileHref,
  anonymousProfileOf,
} from "../src/components/account-anonymous-view";
import { messages } from "../src/messages/fr";
import {
  anonymousProfileAnswerOf,
  requestAnonymousProfile,
  serveAnonymousProfile,
  servePublicPage,
  type AnonymousProfileAnswer,
} from "../src/lib/preview-channel";

const t = messages.anonymousProfile;
const ACCOUNT = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
const visualId = (n: number) => `00000000-0000-4000-8000-00000000010${n}`;

const VIEW: CreatorProjectionBefore = {
  alias: "93JMS4",
  headline: "Cuisine de saison",
  bio: "Recettes du marché.",
  primaryTopic: "food",
  secondaryTopics: ["travel"],
  tones: ["educational"],
  publicationLanguages: ["fr"],
  residenceCountry: "BE",
  travelScope: "domestic",
  collaborationExperience: "1_5",
  mainAudienceCountry: "BE",
  mainAudienceShareBand: "50_80",
  audienceGenderBand: "female_majority",
  audienceBands: [
    { dimension: "country", code: "FR", shareBand: "10_25" },
    { dimension: "age", code: "25_34", shareBand: "25_50" },
  ],
  formats: ["instagram_reel"],
  usageRights: [
    { code: "organic_repost", inclusion: "included" },
    { code: "media_buy", inclusion: "optional" },
  ],
  deliveryLead: "7_14d",
  maxExclusivity: "le_1m",
  acceptsNonMonetary: true,
  availability: "lt_2w",
  firstPublishedMonth: "2026-06",
  networks: [
    {
      networkCode: "instagram",
      isPrimary: true,
      audienceBand: "micro",
      reachBand: null,
      publicationFrequency: "weekly",
      commentBand: "10_49",
      engagementBand: "3_6",
      figuresSource: "agent_observed",
      figuresMeasuredAt: "2026-08-21",
      badges: [{ level: "audience_verified", since: "2026-09-01" }],
    },
    {
      networkCode: "tiktok",
      isPrimary: false,
      audienceBand: "nano",
      reachBand: null,
      publicationFrequency: null,
      commentBand: null,
      engagementBand: null,
      figuresSource: "declared",
      figuresMeasuredAt: null,
      badges: [],
    },
  ],
  visuals: [1, 2, 3, 4].map((order) => ({
    id: visualId(order),
    order,
    caption: null,
  })),
};

const PICTURE = new Blob(["x"], { type: "image/jpeg" });

const ANSWER: AnonymousProfileAnswer = {
  kind: "answer",
  accountId: ACCOUNT,
  preview: VIEW,
  visuals: [{ id: visualId(2), image: PICTURE }],
};

describe("the anonymous profile of a creator, from its record (RUK-03b; modele-secu.md S4)", () => {
  it("is the record's own address with the preview asked", () => {
    expect(anonymousProfileHref(ACCOUNT)).toBe(
      `/inscrits/${ACCOUNT}?apercu=profil-anonyme`,
    );
  });

  it("hands the view served and the pictures already drawn of the visuals the card shows, nothing without a view", () => {
    const asked: string[] = [];
    const imageOf = (id: string) => {
      asked.push(id);
      return id === visualId(2) || id === visualId(4) ? PICTURE : null;
    };
    expect(anonymousAnswerOf(ACCOUNT, VIEW, imageOf)).toEqual(ANSWER);
    // the fourth visual is not on the card: its picture is never asked, never handed
    expect(asked).toEqual([1, 2, 3].map(visualId));
    expect(anonymousAnswerOf(ACCOUNT, null, imageOf)).toBeNull();
    expect(
      anonymousAnswerOf(
        ACCOUNT,
        VIEW,
        () => new Blob(["<p>"], { type: "text/html" }),
      )?.visuals,
    ).toEqual([]);
  });

  it("accepts an answer for its own account only, with these keys only, its view and its pictures checked", () => {
    expect(anonymousProfileAnswerOf(ANSWER, ACCOUNT)).toEqual(ANSWER);
    expect(anonymousProfileAnswerOf(ANSWER, OTHER)).toBeNull();
    const line = VIEW.networks[0];
    for (const refused of [
      { ...ANSWER, legalName: "Léa Vandamme" },
      { ...ANSWER, logo: null },
      // a key of layer I in the view: the strict schema of layer A refuses it (C62)
      {
        ...ANSWER,
        preview: { ...VIEW, networks: [{ ...line, handle: "@lea" }] },
      },
      { ...ANSWER, preview: { ...VIEW, legalLastName: "Vandamme" } },
      { ...ANSWER, visuals: [{ id: OTHER, image: PICTURE }] },
      {
        ...ANSWER,
        visuals: [
          { id: visualId(2), image: PICTURE },
          { id: visualId(2), image: PICTURE },
        ],
      },
      {
        ...ANSWER,
        visuals: [
          { id: visualId(2), image: new Blob(["x"], { type: "text/html" }) },
        ],
      },
      {
        ...ANSWER,
        visuals: [{ id: visualId(2), image: PICTURE, caption: "x" }],
      },
      { ...ANSWER, visuals: null },
      { kind: "answer", accountId: ACCOUNT, preview: null, logo: null },
      null,
    ]) {
      expect(anonymousProfileAnswerOf(refused, ACCOUNT)).toBeNull();
    }
  });

  it("is a sort of its own: the public page of a brand is never heard by its tab", async () => {
    const stopPublic = servePublicPage(ACCOUNT, () => ({
      kind: "answer",
      accountId: ACCOUNT,
      preview: {} as never,
      logo: null,
    }));
    const stopAnonymous = serveAnonymousProfile(ACCOUNT, () => ({
      ...ANSWER,
      visuals: [],
    }));
    const heard: string[] = [];
    await new Promise<void>((resolve) => {
      requestAnonymousProfile(ACCOUNT, (answer) => {
        heard.push(Object.keys(answer).sort().join());
        resolve();
      });
    });
    expect(heard).toEqual(["accountId,kind,preview,visuals"]);
    stopAnonymous();
    stopPublic();
  });

  it("draws the card in the order of the preview of apps/web, layer A alone", () => {
    const page = anonymousProfileOf(VIEW);
    expect(page.alias).toBe("Profil 93JMS4");
    expect(page.visuals.map((visual) => visual.id)).toEqual(
      [1, 2, 3].map(visualId),
    );
    expect(page.visuals).toHaveLength(ANONYMOUS_VISUALS_SHOWN);
    expect(page.profile.map((row) => row.field)).toEqual([
      "primaryTopic",
      "secondaryTopics",
      "tones",
      "publicationLanguages",
      "residenceCountry",
      "travelScope",
      "collaborationExperience",
    ]);
    expect(page.profile[0]?.value).toBe("Cuisine et gastronomie");
    expect(page.offer.map((row) => row.field)).toEqual([
      "formats",
      "usageRights",
      "usageRights",
      "deliveryLead",
      "maxExclusivity",
      "acceptsNonMonetary",
      "availability",
    ]);
    expect(page.audience.map((row) => row.field)).toEqual([
      "mainAudienceCountry",
      "mainAudienceShareBand",
      "audienceBands",
      "audienceBands",
      "audienceGenderBand",
    ]);
    const [main, added] = page.networks;
    expect(main?.metrics.map((row) => row.field)).toEqual([
      "audienceBand",
      "publicationFrequency",
      "commentBand",
      "engagementBand",
    ]);
    expect(main?.metrics[0]?.value).toBe(t.audienceBands.micro);
    expect(main?.badges.map((badge) => badge.text)).toEqual([
      "Audience vérifiée le 1 septembre 2026",
    ]);
    expect(main?.figures).toBe(
      "Constatés par INFLUXX · chiffres au 21 août 2026",
    );
    expect(added?.figures).toBe(
      "Déclarés par le créateur · chiffres non datés",
    );
    // no exact figure, no handle, no legal name: the view is the layer A as served
    expect(JSON.stringify(page)).not.toMatch(/Vandamme|@|48\s?210/);
  });

  it("uses the words a brand reads in apps/web", () => {
    const read = (file: string) =>
      JSON.parse(
        readFileSync(
          new URL(`../../web/src/locales/fr/${file}`, import.meta.url),
          "utf8",
        ),
      ) as Record<string, unknown>;
    const web = read("creator-profile.json") as {
      reference: Record<string, Record<string, string>>;
      preview: Record<string, unknown> & {
        metrics: Record<string, string>;
        sections: Record<string, string>;
      };
      travel: Record<string, string>;
      experience: Record<string, string>;
      offer: Record<string, Record<string, string>>;
      field: Record<string, string>;
      fields: Record<string, { label: string }>;
      networks: { fields: Record<string, { label: string }> };
      alias: { name: string };
    };
    const straight = (table: Readonly<Record<string, unknown>>) =>
      Object.fromEntries(
        Object.entries(table).map(([key, value]) => [
          key,
          typeof value === "string" ? value.replaceAll("’", "'") : value,
        ]),
      );
    const pairs: [string, Readonly<Record<string, unknown>>, unknown][] = [
      ["tone", t.tones, web.reference.tone],
      ["audience_band", t.audienceBands, web.reference.audience_band],
      [
        "publication_frequency",
        t.publicationFrequencies,
        web.reference.publication_frequency,
      ],
      ["comment_band", t.commentBands, web.reference.comment_band],
      ["engagementBand", t.engagementBands, web.preview.engagementBand],
      [
        "source",
        t.sources,
        // official_api* labels are the web's own until SAI (EC-SAE-5): the backoffice has no such source yet.
        Object.fromEntries(
          Object.entries(web.preview.source as Record<string, unknown>).filter(
            ([key]) => !key.startsWith("official_api"),
          ),
        ),
      ],
      ["share", t.shares, web.preview.share],
      ["gender", t.genders, web.preview.gender],
      ["age", t.ages, web.preview.age],
      ["sections", t.sections, web.preview.sections],
      ["travel", t.travel, web.travel],
      ["experience", t.experience, web.experience],
      ["delivery", t.delivery, web.offer.delivery],
      ["availability", t.availability, web.offer.availability],
      [
        "fields",
        t.fields,
        Object.fromEntries(
          Object.keys(t.fields).map((key) => [key, web.fields[key]?.label]),
        ),
      ],
      [
        "texts",
        {
          mainAudience: t.mainAudience,
          audienceCountries: t.audienceCountries,
          audienceAges: t.audienceAges,
          audienceGender: t.audienceGender,
          rhythm: t.metrics.rhythm,
          engagement: t.metrics.engagement,
          reach: t.metrics.reach,
          followers: t.metrics.followers,
          comments: t.metrics.comments,
          aliasName: t.aliasName("{alias}"),
          yes: t.yes,
          no: t.no,
          figuresAt: t.figuresAt("{source}", "{date}"),
          figuresUndated: t.figuresUndated("{source}"),
          account_verified: t.badges.account_verified?.("{date}"),
          audience_verified: t.badges.audience_verified?.("{date}"),
        },
        {
          mainAudience: web.preview.mainAudience,
          audienceCountries: web.preview.audienceCountries,
          audienceAges: web.preview.audienceAges,
          audienceGender: web.preview.audienceGender,
          rhythm: web.preview.metrics.rhythm,
          engagement: web.preview.metrics.engagement,
          reach: web.preview.metrics.reach,
          followers: web.networks.fields.followers?.label,
          comments: web.networks.fields.comments?.label,
          aliasName: web.alias.name,
          yes: web.field.yes,
          no: web.field.no,
          figuresAt: web.preview.figuresAt,
          figuresUndated: web.preview.figuresUndated,
          account_verified: (web.preview.badge as Record<string, string>)
            .account_verified,
          audience_verified: (web.preview.badge as Record<string, string>)
            .audience_verified,
        },
      ],
    ];
    for (const [group, own, theirs] of pairs) {
      expect(straight(own), group).toEqual(theirs);
    }
  });
});
