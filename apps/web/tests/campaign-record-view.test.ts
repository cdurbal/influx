// The record of a campaign a brand no longer writes (docs/mvp/09 RG3, RG8 to RG10, RG72, RG83, RG90, D48, D78; jalons/rug,
// commit 07, E18.1, modele-po.md E18-Q3, Q6, Q7, Q9, Q12, modele-secu.md §4, S-3): the days left as a difference of civil
// dates, the line of dates of the head, the gestures a state and the origin of a pause allow, where « Corriger » leads,
// the box and the bar by state, the history (the most recent first, never an agent, never an unattributed pause), the
// four essentials, and the rows of each section with what only the brand sees under the internal layer, never an
// amount. Pure, no browser.
import type { CampaignResponse } from "@influx/contracts/campaign";
import { CAMPAIGN_STATUSES } from "@influx/contracts/campaign";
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
  campaignHistoryOf,
  campaignRecordSectionsOf,
  civilDateText,
  historyGroupsOf,
  recordAsideOf,
  recordBarOf,
  recordDaysOf,
  recordFixOf,
  recordGesturesOf,
  recordMetaOf,
  recordSentenceOf,
  URGENT_DAYS,
  type CampaignRecordInput,
} from "@/components/campaign/campaign-record-view";

const REFERENCES = {
  campaignTypes: ["product_review"],
  sectors: ["beauty_personal_care"],
  sensitiveSectors: [],
  usageRights: ["organic_repost"],
  networks: ["instagram", "tiktok"],
  formats: [{ networkCode: "instagram", formatCode: "instagram_reel" }],
  countries: ["FR", "BE"],
  languages: ["fr"],
  topics: ["beauty"],
  audienceGenders: [],
  audienceBands: ["micro"],
  audienceAgeBands: [],
  currencies: [{ code: "EUR", bands: ["100_250", "1000_2500"] }],
  requestedItems: [],
  authorizationDeclarations: [],
} as unknown as CampaignResponse["references"];

const BASE = {
  id: "7d6f1c43-6a0c-4cc4-9f0b-1c1f5f6d2a10",
  status: "published",
  submittedAt: "2026-11-22T09:12:00.000Z",
  createdAt: "2026-11-21T16:02:00.000Z",
  updatedAt: "2026-11-24T09:10:00.000Z",
  title: "Routine éclat d'hiver",
  campaignType: "product_review",
  publicSummary: "Un résumé public.",
  brief: "Un brief.\nSur deux lignes.",
  internalReference: "PO-2026-118",
  productDescription: "Un sérum",
  productSector: "beauty_personal_care",
  restrictions: "Aucune promesse médicale\n\n  Aucune autre marque  ",
  productIsSent: true,
  productValueBand: "100_250",
  creatorKeepsProduct: true,
  shippingCostsBorneBy: "brand",
  keyMessages: ["Vitamine C stabilisée", " "],
  deliverables: [
    { networkCode: "instagram", formatCode: "instagram_reel", quantity: 2 },
    { networkCode: "tiktok", formatCode: "tiktok_video", quantity: 1 },
  ],
  usageRights: "organic_repost",
  usageRightsDuration: "6m",
  usageRightsTerritoryScope: "selected_countries",
  usageRightsTerritories: ["FR"],
  exclusivity: null,
  contentReviewDelay: "5bd",
  contentDueOn: "2026-12-18",
  audienceGender: null,
  audienceCountries: ["FR"],
  audienceLanguages: ["fr"],
  audienceBands: ["micro"],
  audienceAgeBands: [],
  audienceTopics: ["beauty"],
  currency: "EUR",
  remunerationKind: "cash_and_gift",
  budgetBand: "1000_2500",
  creatorsWanted: 4,
  totalBudgetMinor: null,
  applicationsCloseOn: "2026-12-03",
  startsOn: "2026-12-24",
  endsOn: "2027-01-21",
  maxApplications: null,
  requestedItems: [],
  refusal: null,
  pausedAt: null,
  pauseOrigin: null,
  campaignClosedAt: null,
  reviews: [
    {
      submittedAt: "2026-11-22T09:12:00.000Z",
      decidedAt: "2026-11-22T14:40:00.000Z",
      state: "published",
    },
  ],
  photos: [],
  authorizationsDeclaredAt: null,
  sectorIsSensitive: false,
  missingRequired: [],
  references: REFERENCES,
} as unknown as CampaignResponse;

const campaign = (changes: Partial<CampaignResponse>): CampaignResponse => ({
  ...BASE,
  ...changes,
});

const REFUSED = campaign({
  status: "rejected",
  reviews: [
    {
      submittedAt: "2026-11-22T09:12:00.000Z",
      decidedAt: "2026-11-23T10:30:00.000Z",
      state: "rejected",
    },
  ],
  refusal: {
    reasonCode: "brief_insufficient",
    followUp: "fix",
    memberMessage: null,
    decidedAt: "2026-11-23T10:30:00.000Z",
  },
  missingRequired: ["audienceTopics"],
});

const TODAY = "2026-11-24";

function sectionsOf(
  subject: CampaignResponse,
  locale: "fr" | "en",
  today = TODAY,
) {
  const t = createTranslator({
    locale,
    messages: { campaign: locale === "fr" ? frCampaign : enCampaign },
    namespace: "campaign",
  }) as unknown as CampaignRecordInput["t"];
  const tBrand = createTranslator({
    locale,
    messages: { brandProfile: locale === "fr" ? frBrand : enBrand },
    namespace: "brandProfile",
  }) as unknown as Parameters<typeof campaignOptionsOf>[1];
  return campaignRecordSectionsOf({
    t,
    locale,
    campaign: subject,
    options: campaignOptionsOf(t, tBrand, locale, subject.references),
    bands: bandOptionsOf(t, subject.references, subject.currency),
    formatLabel: (code) => `format/${code}`,
    today,
  });
}

describe("RUG-07: the days left, a difference of civil dates (E18-Q12, RG72, RG73)", () => {
  it("counts whole days between two civil dates, 0 on the last day, and never a negative number", () => {
    expect(recordDaysOf("2026-12-03", "2026-11-24")).toEqual({
      kind: "left",
      days: 9,
      urgent: false,
    });
    expect(recordDaysOf("2026-11-24", "2026-11-24")).toEqual({
      kind: "left",
      days: 0,
      urgent: true,
    });
    expect(recordDaysOf("2026-11-23", "2026-11-24")).toEqual({
      kind: "over",
      on: "2026-11-23",
    });
  });

  it("tells an alert under the threshold only, across a change of month and of year", () => {
    expect(URGENT_DAYS).toBe(3);
    expect(recordDaysOf("2026-12-26", "2026-12-24")).toMatchObject({
      days: 2,
      urgent: true,
    });
    expect(recordDaysOf("2026-12-27", "2026-12-24")).toMatchObject({
      days: 3,
      urgent: false,
    });
    expect(recordDaysOf("2027-01-02", "2026-12-30")).toMatchObject({ days: 3 });
  });

  it("makes no line without a deadline", () => {
    expect(recordDaysOf(null, TODAY)).toEqual({ kind: "none" });
    expect(recordDaysOf("", TODAY)).toEqual({ kind: "none" });
  });
});

describe("RUG-07: the head, the sentence and the gestures of each state (E18-Q7, RG8, RG9)", () => {
  it("dates the head from what is served: the publication, the sending, the review that asked a correction", () => {
    expect(recordMetaOf(BASE)).toEqual({
      kind: "publishedOn",
      at: "2026-11-22T14:40:00.000Z",
    });
    expect(
      recordMetaOf(campaign({ status: "pending_review", reviews: [] })),
    ).toEqual({ kind: "sentOn", at: "2026-11-22T09:12:00.000Z" });
    expect(recordMetaOf(REFUSED)).toEqual({
      kind: "reviewedOn",
      at: "2026-11-23T10:30:00.000Z",
    });
    expect(recordMetaOf(campaign({ reviews: [] }))).toBeNull();
    expect(recordMetaOf(campaign({ status: "draft" }))).toBeNull();
  });

  it("says a pause by its origin, INFLUXX without a name, neutral when the answer does not attribute it", () => {
    expect(recordSentenceOf(BASE)).toBe("published");
    expect(recordSentenceOf(campaign({ status: "closed" }))).toBe("closed");
    expect(
      recordSentenceOf(campaign({ status: "paused", pauseOrigin: "brand" })),
    ).toBe("paused");
    expect(
      recordSentenceOf(campaign({ status: "paused", pauseOrigin: "influx" })),
    ).toBe("pausedByInflux");
    expect(
      recordSentenceOf(campaign({ status: "paused", pauseOrigin: null })),
    ).toBe("pausedNoOrigin");
    expect(recordSentenceOf(REFUSED)).toBeNull();
  });

  it("offers « Reprendre » for a pause of the brand only, a sentence in its place for any other, and nothing after a closing", () => {
    expect(recordGesturesOf(BASE)).toEqual({
      pause: true,
      resume: false,
      close: true,
      heldPause: false,
    });
    for (const [origin, resume] of [
      ["brand", true],
      ["influx", false],
      [null, false],
    ] as const) {
      expect(
        recordGesturesOf(campaign({ status: "paused", pauseOrigin: origin })),
        String(origin),
      ).toEqual({ pause: false, resume, close: true, heldPause: !resume });
    }
    for (const status of CAMPAIGN_STATUSES) {
      if (status === "published" || status === "paused") {
        continue;
      }
      expect(recordGesturesOf(campaign({ status })), status).toEqual({
        pause: false,
        resume: false,
        close: false,
        heldPause: false,
      });
    }
  });

  it("leads « Corriger » to the first step with a gap, else to the review, and gives a refusal to talk about no way to correct", () => {
    expect(recordFixOf(REFUSED)).toEqual({ to: 3 });
    expect(recordFixOf({ ...REFUSED, missingRequired: [] })).toEqual({
      to: "review",
    });
    expect(
      recordFixOf({
        ...REFUSED,
        refusal: REFUSED.refusal && { ...REFUSED.refusal, followUp: "contact" },
      }),
    ).toBeNull();
    expect(recordFixOf({ ...REFUSED, refusal: null })).toEqual({ to: 3 });
    expect(recordFixOf(BASE)).toBeNull();
  });
});

describe("RUG-07: the box and the bar by state (E18.1-S22, S30, CA16)", () => {
  it("says the days left of a published campaign, or its state when the deadline is passed or absent", () => {
    expect(recordAsideOf(BASE, TODAY)).toEqual({
      big: { kind: "days", days: 9, urgent: false },
      caption: { kind: "until", on: "2026-12-03" },
    });
    expect(recordAsideOf(BASE, "2026-12-10")).toEqual({
      big: { kind: "state" },
      caption: { kind: "over", on: "2026-12-03" },
    });
    expect(
      recordAsideOf(campaign({ applicationsCloseOn: null }), TODAY),
    ).toEqual({ big: { kind: "state" }, caption: null });
  });

  it("dates a pause and a closing, and says the review and the correction without a delay", () => {
    expect(
      recordAsideOf(
        campaign({ status: "paused", pausedAt: "2026-11-24T08:10:00.000Z" }),
        TODAY,
      ).caption,
    ).toEqual({ kind: "since", at: "2026-11-24T08:10:00.000Z" });
    expect(
      recordAsideOf(
        campaign({
          status: "closed",
          campaignClosedAt: "2026-11-24T09:02:00.000Z",
        }),
        TODAY,
      ).caption,
    ).toEqual({ kind: "since", at: "2026-11-24T09:02:00.000Z" });
    expect(
      recordAsideOf(campaign({ status: "pending_review" }), TODAY).caption,
    ).toEqual({ kind: "review" });
    expect(recordAsideOf(REFUSED, TODAY).caption).toEqual({
      kind: "toCorrect",
    });
  });

  it("draws a bar for a published campaign, a pause of the brand and a refusal to correct, and none otherwise", () => {
    expect(recordBarOf(BASE, TODAY)).toEqual({
      kind: "manage",
      days: { kind: "left", days: 9, urgent: false },
    });
    expect(
      recordBarOf(campaign({ status: "paused", pauseOrigin: "brand" }), TODAY),
    ).toEqual({ kind: "resume" });
    expect(recordBarOf(REFUSED, TODAY)).toEqual({ kind: "fix" });
    for (const held of [
      campaign({ status: "paused", pauseOrigin: "influx" }),
      campaign({ status: "paused", pauseOrigin: null }),
      campaign({ status: "closed" }),
      campaign({ status: "pending_review" }),
      {
        ...REFUSED,
        refusal: REFUSED.refusal && { ...REFUSED.refusal, followUp: "contact" },
      } as CampaignResponse,
    ]) {
      expect(recordBarOf(held, TODAY), held.status).toBeNull();
    }
  });
});

describe("RUG-07: the history (C53, E18.1-CA10, RU-37)", () => {
  it("lists the creation, the sending, the decision, the pause and the closing, the most recent first", () => {
    const history = campaignHistoryOf(
      campaign({
        status: "closed",
        pausedAt: "2026-11-24T08:10:00.000Z",
        pauseOrigin: "brand",
        campaignClosedAt: "2026-11-24T09:02:00.000Z",
      }),
    );
    expect(history.map((event) => event.kind)).toEqual([
      "closed",
      "paused",
      "published",
      "sent",
      "created",
    ]);
  });

  it("tells a pause of INFLUXX without a name and none whose origin is not served", () => {
    expect(
      campaignHistoryOf(
        campaign({
          status: "paused",
          pausedAt: "2026-11-24T08:10:00.000Z",
          pauseOrigin: "influx",
        }),
      )[0]?.kind,
    ).toBe("pausedByInflux");
    expect(
      campaignHistoryOf(
        campaign({
          status: "paused",
          pausedAt: "2026-11-24T08:10:00.000Z",
          pauseOrigin: null,
        }),
      ).map((event) => event.kind),
    ).toEqual(["published", "sent", "created"]);
  });

  it("orders events of one instant as they happened, reads the sending of a campaign with no examination listed, and drops a withdrawn decision", () => {
    const instant = "2026-11-24T09:00:00.000Z";
    expect(
      campaignHistoryOf(
        campaign({
          status: "closed",
          createdAt: instant,
          reviews: [
            { submittedAt: instant, decidedAt: instant, state: "published" },
          ],
          campaignClosedAt: instant,
        }),
      ).map((event) => event.kind),
    ).toEqual(["closed", "published", "sent", "created"]);
    expect(
      campaignHistoryOf(
        campaign({ status: "pending_review", reviews: [] }),
      ).map((event) => event.kind),
    ).toEqual(["sent", "created"]);
    expect(
      campaignHistoryOf(
        campaign({
          reviews: [
            {
              submittedAt: "2026-11-22T09:12:00.000Z",
              decidedAt: "2026-11-22T10:00:00.000Z",
              state: "withdrawn",
            },
          ],
        }),
      ).map((event) => event.kind),
    ).toEqual(["sent", "created"]);
  });

  it("groups the events by day, the day and the time written in the language", () => {
    const groups = historyGroupsOf(
      campaignHistoryOf(
        campaign({
          status: "paused",
          pausedAt: "2026-11-24T08:10:00.000Z",
          pauseOrigin: "brand",
        }),
      ),
      "fr",
      "UTC",
    );
    expect(groups.map((group) => group.day)).toEqual([
      "24 novembre 2026",
      "22 novembre 2026",
      "21 novembre 2026",
    ]);
    expect(groups[0]?.items).toEqual([
      { time: "08:10", at: "2026-11-24T08:10:00.000Z", kind: "paused" },
    ]);
    expect(groups[1]?.items.map((line) => line.kind)).toEqual([
      "published",
      "sent",
    ]);
    expect(historyGroupsOf([], "fr")).toEqual([]);
  });
});

describe("RUG-07: the sections of the record (E18.1-S11 to S20, CA06, CA07, CA09, S-1, S-3)", () => {
  it("always has four essentials, in order, with the days left of a published campaign and the money negotiated", () => {
    const { essentials } = sectionsOf(BASE, "fr");
    expect(essentials.map((cell) => cell.id)).toEqual([
      "applications",
      "publication",
      "work",
      "counterpart",
    ]);
    expect(essentials[0]).toMatchObject({
      value: "Jusqu'au 3 décembre 2026",
      sub: "9 jours",
    });
    expect(essentials[1]).toMatchObject({
      value: "du 24 décembre 2026 au 21 janvier 2027",
      sub: "contenus livrés avant le 18 décembre 2026",
    });
    expect(essentials[2]?.value).toContain("2 format/instagram_reel");
    expect(essentials[2]?.value).toContain("1 format/tiktok_video");
    expect(essentials[2]?.sub).toBe("validation par vous sous 5 jours ouvrés");
    expect(essentials[3]).toMatchObject({
      value: frCampaign.remuneration.cash_and_gift,
      sub: frCampaign.budget.negotiate,
    });
    expect(
      sectionsOf(campaign({}), "fr", "2026-12-03").essentials[0]?.sub,
    ).toBe("Dernier jour");
  });

  it("suspends the applications of a pause, closes those of a passed deadline and of a closed campaign, and never leaves a cell empty", () => {
    expect(
      sectionsOf(campaign({ status: "paused" }), "fr").essentials[0],
    ).toEqual({
      id: "applications",
      label: frCampaign.record.applications,
      value: frCampaign.record.suspended,
      sub: frCampaign.record.untilResume,
    });
    expect(sectionsOf(BASE, "fr", "2026-12-10").essentials[0]?.value).toBe(
      "Candidatures closes depuis le 3 décembre 2026",
    );
    expect(
      sectionsOf(
        campaign({
          status: "closed",
          campaignClosedAt: "2026-11-24T09:02:00.000Z",
        }),
        "fr",
      ).essentials[0]?.value,
    ).toContain("Candidatures closes depuis le");
    const bare = sectionsOf(
      campaign({
        applicationsCloseOn: null,
        startsOn: null,
        endsOn: null,
        deliverables: [],
        remunerationKind: null,
        contentReviewDelay: null,
        contentDueOn: null,
      }),
      "fr",
    ).essentials;
    expect(bare.map((cell) => cell.value.length > 0)).toEqual([
      true,
      true,
      true,
      true,
    ]);
  });

  it("writes the brief, the expected lines without blanks, the conditions and whom it aims at, nothing for what is not entered", () => {
    const sections = sectionsOf(BASE, "fr");
    expect(sections.brief).toBe("Un brief.\nSur deux lignes.");
    expect(sections.expected).toEqual({
      keyMessages: ["Vitamine C stabilisée"],
      restrictions: ["Aucune promesse médicale", "Aucune autre marque"],
    });
    expect(sections.conditions.map((line) => line.label)).toEqual([
      frCampaign.preview.rows.usageRights,
      frCampaign.preview.rows.productIsSent,
      frCampaign.preview.rows.audienceLanguages,
    ]);
    expect(sections.conditions[1]?.value).toBe(
      "Produit envoyé, conservé par le créateur, envoi à votre charge",
    );
    expect(sections.who.map((line) => line.label)).toEqual([
      frCampaign.fields.audienceCountries.label,
      frCampaign.preview.rows.audienceTopics,
      frCampaign.preview.rows.audienceBands,
      frCampaign.preview.rows.creatorsWanted,
    ]);
    const empty = sectionsOf(
      campaign({
        brief: " ",
        keyMessages: [],
        restrictions: null,
        usageRights: null,
        usageRightsDuration: null,
        usageRightsTerritoryScope: null,
        usageRightsTerritories: [],
        productIsSent: null,
        audienceLanguages: [],
        audienceCountries: [],
        audienceTopics: [],
        audienceBands: [],
        creatorsWanted: null,
        internalReference: null,
        budgetBand: null,
        productValueBand: null,
      }),
      "fr",
    );
    expect(empty).toMatchObject({
      brief: null,
      expected: { keyMessages: [], restrictions: [] },
      conditions: [],
      who: [],
      internal: [],
      internalBand: false,
    });
  });

  it("keeps the reference, the band and the value of the product under the internal layer, the number of creators public, and writes no amount (S-1, S-3, D78)", () => {
    for (const locale of ["fr", "en"] as const) {
      const sections = sectionsOf(BASE, locale);
      const copy = locale === "fr" ? frCampaign : enCampaign;
      expect(sections.internal.map((line) => line.label)).toEqual([
        copy.fields.internalReference.label,
        copy.fields.budgetBand.label,
        copy.fields.productValueBand.label,
      ]);
      expect(sections.internal[0]?.value).toBe("PO-2026-118");
      expect(sections.internalBand).toBe(true);
      const outside = [
        ...sections.essentials.flatMap((cell) => [cell.value, cell.sub ?? ""]),
        ...sections.conditions.map((line) => line.value),
        ...sections.who.map((line) => line.value),
        sections.brief ?? "",
      ].join("\n");
      for (const secret of ["PO-2026-118", "EUR", "€", "commission"]) {
        expect(outside, `${locale} ${secret}`).not.toContain(secret);
      }
      expect(
        sections.who.some(
          (line) => line.label === copy.preview.rows.creatorsWanted,
        ),
      ).toBe(true);
    }
    // the value of a product that is not sent is not read
    expect(
      sectionsOf(campaign({ productIsSent: false }), "fr").internal.map(
        (line) => line.label,
      ),
    ).toEqual([
      frCampaign.fields.internalReference.label,
      frCampaign.fields.budgetBand.label,
    ]);
  });

  it("writes a civil date in words in the language, in UTC so that no zone moves it", () => {
    expect(civilDateText("2026-12-03", "fr")).toBe("3 décembre 2026");
    expect(civilDateText("2026-12-03", "en")).toBe("December 3, 2026");
  });
});

describe("RUG-07: the words of the record, in both languages (E18-Q3, Q9, RU-29, RU-37, D48)", () => {
  const FR = frCampaign;
  const EN = enCampaign;

  it("holds the same keys in both languages for the record", () => {
    for (const key of ["brandRecord", "record"] as const) {
      expect(Object.keys(FR[key]).sort()).toEqual(Object.keys(EN[key]).sort());
    }
    expect(Object.keys(FR.brandRecord.history).sort()).toEqual(
      Object.keys(EN.brandRecord.history).sort(),
    );
  });

  it("writes « Clôturée » for the closed state, no delay, no figure and no name of a commercial", () => {
    expect(FR.status.label.closed).toBe("Clôturée");
    for (const copy of [FR, EN]) {
      const sentences = [
        copy.brandRecord.pending,
        copy.brandRecord.follow.who,
        copy.brandRecord.follow.text,
        copy.brandRecord.aside.review,
        copy.brandRecord.aside.toCorrect,
        copy.lifecycle.pausedByInflux,
        copy.lifecycle.pausedNoOrigin,
        ...Object.values(copy.brandRecord.history),
      ];
      for (const sentence of sentences) {
        expect(sentence, sentence).not.toMatch(/\d|€|EUR/);
      }
    }
  });
});
