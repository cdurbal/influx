// The creator's feed of open campaigns (docs/mvp/11 RG15, RG26, RG27, RG29 to RG31, RG33 to RG36; 17 §5.5; D11, D48,
// D78; D129 (3); jalons/l3d, commit 04, L3D-T7): a card drawn from the answer and from nothing else, never a figure nor
// a counter, a greyed card with no way in, the address of a search read and written (a reload and the back button), the
// chips of the criteria and the pills of the creator's own values, the state of the screen after each answer (a late
// one changes nothing), the refusals told in words, the two sorts, and the texts of the translation files that no state
// may lack. Pure functions, no browser.
import {
  openCampaignsResponseSchema,
  type OpenCampaignCard,
  type OpenCampaignFilters,
  type OpenCampaignsResponse,
} from "@influx/contracts/open-campaigns";
import { createTranslator } from "next-intl";
import { createElement, Fragment, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import enCampaign from "@/locales/en/campaign.json";
import frCampaign from "@/locales/fr/campaign.json";
import enBrandProfile from "@/locales/en/brand-profile.json";
import frBrandProfile from "@/locales/fr/brand-profile.json";
import {
  feedCardLabelsOf,
  previewLabelsOf,
} from "@/components/campaign/campaign-preview-labels";
import { feedCardMetaOf } from "@/components/campaign/feed-card-meta";
import type { PreviewLabels } from "@/components/campaign/campaign-preview-view";
import { civilDayOf } from "@/components/campaign/campaign-view";
import {
  DEFAULT_FEED_SORT,
  FEED_SORTS,
  feedCardOf,
  feedCardViewOf,
  feedDueOf,
  feedFailureOf,
  feedPhotoBadgeOf,
  feedPhotoHuesOf,
  FEED_NEW_DAYS,
  FEED_SOON_DAYS,
  feedAddressOf,
  feedAddressOfParams,
  feedAddressParamsOf,
  feedBodyOf,
  feedCriteriaCountOf,
  feedCriteriaOf,
  feedKeyOf,
  feedOwnValuesOf,
  feedReducer,
  feedReferencesOf,
  feedResultKindOf,
  initialFeedState,
  ownPillOn,
  sameFeedFilters,
  sortOf,
  toggledOwn,
  toggledProductSent,
  withCanApply,
  withFeedList,
  withoutFeedCriterion,
  EMPTY_FEED_QUERY,
  type FeedCardLabels,
  type FeedState,
} from "@/components/campaign/open-campaigns-view";

/** Labels that write where each word comes from, so that a line is traced to its source. */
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

/**
 * The short words of the card, traced to their source the same way; a live on Instagram and the affiliation have no
 * short name here, so that the fall back to the full label is seen.
 */
const CARD_LABELS: FeedCardLabels = {
  work: (network, items) => `${network}: ${items}`,
  format: (code, quantity) =>
    code === "instagram_live" ? null : `${quantity} short/${code}`,
  formatInFull: (quantity, format) => `${quantity} × ${format}`,
  nature: (kind) => (kind === "affiliate" ? null : `short/${kind}`),
};

const ID = (n: number) =>
  `7d6f1c43-6a0c-4cc4-9f0b-1c1f5f6d2a${String(n).padStart(2, "0")}`;

function card(n: number, over: Partial<OpenCampaignCard> = {}) {
  return {
    id: ID(n),
    publishedOn: "2026-11-10",
    applicationsClosed: false,
    campaign: {
      title: `Campagne ${n}`,
      audienceTopics: ["beauty", "fitness"],
      deliverables: [
        { networkCode: "instagram", formatCode: "instagram_reel", quantity: 2 },
      ],
      remunerationKind: "cash",
      audienceCountries: ["FR", "BE"],
      startsOn: "2027-03-01",
      endsOn: "2027-04-01",
      applicationsCloseOn: "2027-02-10",
      photos: [],
    },
    brand: {
      companyName: "Maison Aurore",
      hasLogo: true,
      primarySector: "beauty_personal_care",
      companySize: "11_50",
      badge: { since: "2026-10-03T09:00:00.000Z" },
    },
    remunerationNotice: "campaign.budget.negotiate",
    ...over,
  } satisfies OpenCampaignCard;
}

function page(
  numbers: number[],
  over: Partial<OpenCampaignsResponse> = {},
): OpenCampaignsResponse {
  return openCampaignsResponseSchema.parse({
    total: numbers.length,
    page: 1,
    pageCount: 1,
    nextPage: null,
    capReached: false,
    items: numbers.map((n) => card(n)),
    ...over,
  });
}

describe("L3D-T7, RUG-08: a card is drawn from the answer alone (RG15 as RUG-00 amends it, RG25, D78)", () => {
  // Replaced assertion (D131, founder test 2026-12-26, the mockup proto-cartes-campagnes.html): the work in short words
  // grouped by network with the short nature, no notice, the countries with no word before them (was: the full
  // deliverables, the long nature, the notice, « Audience visée : »).
  it("draws the identifier, the greyed state, the card C48 (brand with its dated badge, title, deadline, the work in short words with the short nature, countries, topics) and the delay", () => {
    expect(feedCardViewOf(card(1), LABELS, CARD_LABELS, "2027-02-01")).toEqual({
      id: ID(1),
      closed: false,
      card: {
        brandName: "Maison Aurore",
        hasLogo: true,
        badge: "badge/2026-10-03T09:00:00.000Z",
        title: "Campagne 1",
        deadline: "date/2027-02-10",
        work: "reference.network/instagram: 2 short/instagram_reel · short/cash",
        countries: "country/FR, country/BE",
        topics: "reference.topic/beauty, reference.topic/fitness",
      },
      due: { days: 9, soon: false },
      photoBadge: null,
      photoHues: feedPhotoHuesOf(ID(1)),
    });
  });

  // Replaced assertion (D131, founder 2026-12-25): the view adds the badge of the photo and the hues of the ground
  // without a photo; the day of publication still never shows, it only decides « Nouvelle » (was: four keys).
  it("carries no amount, range, currency, net, counter, contact, size, sector or publication: the keys of a view are the card's own", () => {
    const view = feedCardViewOf(card(1), LABELS, CARD_LABELS, "2027-02-01");
    expect(Object.keys(view).sort()).toEqual([
      "card",
      "closed",
      "due",
      "id",
      "photoBadge",
      "photoHues",
    ]);
    expect(Object.keys(view.card).sort()).toEqual(
      [
        "badge",
        "brandName",
        "countries",
        "deadline",
        "hasLogo",
        "title",
        "topics",
        "work",
      ].sort(),
    );
    const written = JSON.stringify(view);
    for (const forbidden of [
      "€",
      "EUR",
      "budget",
      "commission",
      "mailto",
      "tel:",
      "companySize",
      "reference.sector",
      "2026-11-10",
    ]) {
      expect(written, forbidden).not.toContain(forbidden);
    }
  });

  it("leaves out what the answer does not hold: no badge, no title, no work, no country, no topic, no deadline, no delay", () => {
    const bare = card(2, {
      campaign: {
        title: null,
        audienceTopics: [],
        deliverables: [],
        remunerationKind: null,
        audienceCountries: [],
        startsOn: null,
        endsOn: null,
        applicationsCloseOn: null,
        photos: [],
      },
      brand: {
        companyName: "Maison Sobre",
        hasLogo: false,
        primarySector: null,
        companySize: null,
        badge: null,
      },
    });
    const view = feedCardViewOf(bare, LABELS, CARD_LABELS, "2027-02-01");
    expect(view.card).toMatchObject({
      brandName: "Maison Sobre",
      hasLogo: false,
      badge: null,
      title: null,
      deadline: null,
      work: null,
      countries: null,
      topics: null,
    });
    expect(view.due).toBeNull();
  });

  // Replaced assertion (D131 (2), founder 2026-12-25: « en teinte d'avertissement à 3 jours ou moins »; was: under 3,
  // 3 days left told plainly).
  it("E08.1-T04: tells the days left in civil days, in the tone of an alert at 3 or fewer (D131), on the reader's own day whatever the zone", () => {
    expect(FEED_SOON_DAYS).toBe(3);
    expect(feedDueOf("2027-02-10", "2027-02-01")).toEqual({
      days: 9,
      soon: false,
    });
    expect(feedDueOf("2027-02-10", "2027-02-06")).toEqual({
      days: 4,
      soon: false,
    });
    expect(feedDueOf("2027-02-10", "2027-02-07")).toEqual({
      days: 3,
      soon: true,
    });
    expect(feedDueOf("2027-02-10", "2027-02-08")).toEqual({
      days: 2,
      soon: true,
    });
    // The last day is a delay of 0, still in the tone of an alert; a day already past, or none, is no line.
    expect(feedDueOf("2027-02-10", "2027-02-10")).toEqual({
      days: 0,
      soon: true,
    });
    expect(feedDueOf("2027-02-10", "2027-02-11")).toBeNull();
    expect(feedDueOf(null, "2027-02-01")).toBeNull();
    // Late in the evening, the reader's day is still the local one: no hour and no zone moves the delay.
    const lateEvening = new Date(2027, 1, 7, 23, 30);
    expect(civilDayOf(lateEvening)).toBe("2027-02-07");
    expect(feedDueOf("2027-02-10", civilDayOf(lateEvening))).toEqual({
      days: 3,
      soon: true,
    });
    expect(
      feedDueOf("2027-02-10", civilDayOf(new Date(2027, 1, 8, 0, 15))),
    ).toEqual({ days: 2, soon: true });
  });

  it("greys a card whose applications closed (RG26): closed, no delay, so the screen draws no way in", () => {
    const closed = feedCardViewOf(
      card(4, { applicationsClosed: true }),
      LABELS,
      CARD_LABELS,
      "2027-02-01",
    );
    expect(closed.closed).toBe(true);
    expect(closed.due).toBeNull();
    expect(
      feedCardViewOf(card(4), LABELS, CARD_LABELS, "2027-02-01").closed,
    ).toBe(false);
  });

  it("is refused by the contract when a card carries a figure the creator may not see (D78)", () => {
    const withBudget = {
      ...card(5),
      budget: { min: 1000, max: 2000, currency: "EUR" },
    };
    expect(
      openCampaignsResponseSchema.safeParse({
        total: 1,
        page: 1,
        nextPage: null,
        capReached: false,
        items: [withBudget],
      }).success,
    ).toBe(false);
  });
});

// D131 (3) and (4), founder 2026-12-25 (the mockup proto-cartes-campagnes.html): the badge laid on the photo of a card,
// and the two hues of its ground without a photo, both pure and from the answer alone.
describe("D131: the badge of the photo and the hues of the ground without a photo", () => {
  it("badges the days left at 3 or fewer, before the freshness; else « Nouvelle » up to 3 civil days after the publication; else nothing", () => {
    expect(FEED_NEW_DAYS).toBe(3);
    const fresh = "2027-02-01";
    // the days left win over the freshness
    expect(feedPhotoBadgeOf({ days: 2, soon: true }, fresh, fresh)).toEqual({
      kind: "closingSoon",
      days: 2,
    });
    expect(
      feedPhotoBadgeOf({ days: 0, soon: true }, "2026-01-01", fresh),
    ).toEqual({ kind: "closingSoon", days: 0 });
    // fresh: published today, 3 days ago; no longer 4 days ago
    expect(feedPhotoBadgeOf({ days: 9, soon: false }, fresh, fresh)).toEqual({
      kind: "new",
    });
    expect(
      feedPhotoBadgeOf({ days: 9, soon: false }, "2027-01-29", fresh),
    ).toEqual({ kind: "new" });
    expect(
      feedPhotoBadgeOf({ days: 9, soon: false }, "2027-01-28", fresh),
    ).toBeNull();
    // no deadline: the freshness alone
    expect(feedPhotoBadgeOf(null, "2027-01-30", fresh)).toEqual({
      kind: "new",
    });
    expect(feedPhotoBadgeOf(null, "2026-11-10", fresh)).toBeNull();
    // a day of publication after the reader's day (the base ahead of the reader's zone): a campaign of today
    expect(feedPhotoBadgeOf(null, "2027-02-02", fresh)).toEqual({
      kind: "new",
    });
    // across a month and a year, civil days only
    expect(feedPhotoBadgeOf(null, "2026-12-29", "2027-01-01")).toEqual({
      kind: "new",
    });
  });

  it("puts the badge in the view of an open card, from the reader's civil day, and none on a greyed card (its own badge is « Candidatures closes »)", () => {
    const published = card(1, { publishedOn: "2027-01-30" });
    expect(
      feedCardViewOf(published, LABELS, CARD_LABELS, "2027-02-01").photoBadge,
    ).toEqual({ kind: "new" });
    expect(
      feedCardViewOf(card(1), LABELS, CARD_LABELS, "2027-02-08").photoBadge,
    ).toEqual({ kind: "closingSoon", days: 2 });
    expect(
      feedCardViewOf(card(1), LABELS, CARD_LABELS, "2027-02-01").photoBadge,
    ).toBeNull();
    const greyed = card(1, {
      publishedOn: "2027-01-30",
      applicationsClosed: true,
    });
    const view = feedCardViewOf(greyed, LABELS, CARD_LABELS, "2027-02-08");
    expect(view.closed).toBe(true);
    expect(view.photoBadge).toBeNull();
    expect(view.due).toBeNull();
  });

  it("writes the badges and the delays of a card in both languages, the figure of a delay in bold, every form parsed (no key shown)", () => {
    const strong = (chunks: ReactNode) =>
      `[${renderToStaticMarkup(createElement(Fragment, null, chunks))}]`;
    const expected = {
      fr: {
        soon: [
          "Candidatures : [dernier jour]",
          "Candidatures : plus qu'[un jour]",
          "Candidatures : plus que [2 jours]",
        ],
        later: [
          "Candidatures : [dernier jour]",
          "Candidatures : [1 jour]",
          "Candidatures : [9 jours]",
        ],
        badge: ["Dernier jour", "Plus qu'un jour", "Plus que 2 jours"],
        fresh: "Nouvelle",
      },
      en: {
        soon: [
          "Applications: [last day]",
          "Applications: only [1 day] left",
          "Applications: only [2 days] left",
        ],
        later: [
          "Applications: [last day]",
          "Applications: [1 day]",
          "Applications: [9 days]",
        ],
        badge: ["Last day", "1 day left", "2 days left"],
        fresh: "New",
      },
    } as const;
    for (const [locale, messages] of [
      ["fr", frCampaign],
      ["en", enCampaign],
    ] as const) {
      const t = createTranslator({
        locale,
        messages: { campaign: messages },
        namespace: "campaign.feed.card",
      });
      const words = expected[locale];
      expect(
        [0, 1, 2].map((days) =>
          String(t.rich("daysLeftSoon", { days, b: strong })),
        ),
      ).toEqual(words.soon);
      expect(
        [0, 1, 9].map((days) =>
          String(t.rich("daysLeft", { days, b: strong })),
        ),
      ).toEqual(words.later);
      expect([0, 1, 2].map((days) => t("badge.closingSoon", { days }))).toEqual(
        words.badge,
      );
      expect(t("badge.new")).toBe(words.fresh);
    }
  });

  it("chooses two distinct series of the charter's data from the identifier alone: the same campaign the same hues, every pair reached", () => {
    const seen = new Set<string>();
    for (let n = 0; n < 60; n += 1) {
      const hues = feedPhotoHuesOf(ID(n));
      expect([1, 2, 3]).toContain(hues.start);
      expect([1, 2, 3]).toContain(hues.end);
      expect(hues.start).not.toBe(hues.end);
      expect(feedPhotoHuesOf(ID(n))).toEqual(hues);
      seen.add(`${hues.start}-${hues.end}`);
    }
    expect(seen.size).toBe(6);
    expect(feedPhotoHuesOf("")).toEqual({ start: 1, end: 2 });
    expect(
      feedCardViewOf(card(7), LABELS, CARD_LABELS, "2027-02-01").photoHues,
    ).toEqual(feedPhotoHuesOf(ID(7)));
  });
});

describe("D129 (3): the address of the search, read and written (a reload and the back button keep it)", () => {
  const read = (query: string) =>
    feedAddressOf((name) => new URLSearchParams(query).get(name) ?? undefined);

  it("opens on the feed whole, the most recent first, page 1, and writes nothing for it", () => {
    expect(read("")).toEqual({ query: EMPTY_FEED_QUERY, page: 1 });
    expect(feedAddressParamsOf(EMPTY_FEED_QUERY)).toBe("");
    expect(feedKeyOf({ query: EMPTY_FEED_QUERY, page: 1 })).toBe("");
  });

  it("reads every criterion, the sort and the page, and writes them back in the canonical order", () => {
    const address = read(
      "page=3&sort=deadline&product=1&open=1&natures=gift_only,cash&countries=FR,BE&formats=instagram_reel&networks=instagram,youtube&topics=beauty",
    );
    expect(address).toEqual({
      query: {
        sort: "deadline",
        filters: {
          topics: ["beauty"],
          networks: ["instagram", "youtube"],
          formats: ["instagram_reel"],
          audienceCountries: ["FR", "BE"],
          remunerationKinds: ["gift_only", "cash"],
          canApply: true,
          productSent: true,
        },
      },
      page: 3,
    });
    expect(feedAddressParamsOf(address.query, address.page)).toBe(
      "?topics=beauty&networks=instagram,youtube&formats=instagram_reel&countries=FR,BE&natures=gift_only,cash&open=1&product=1&sort=deadline&page=3",
    );
    expect(read(feedAddressParamsOf(address.query, address.page))).toEqual(
      address,
    );
  });

  it("drops what it cannot read, never failing: unknown natures and countries, odd codes, duplicates, a page outside 1 to 50, a sort it does not offer", () => {
    expect(
      read(
        "topics=beauty,beauty,b%C3%A9b%C3%A9,&natures=salary,cash&countries=fr,XX,FR&open=yes&product=0&sort=score&page=51",
      ),
    ).toEqual({
      query: {
        sort: "recent",
        filters: {
          topics: ["beauty"],
          remunerationKinds: ["cash"],
          audienceCountries: ["FR"],
        },
      },
      page: 1,
    });
    expect(read("page=0").page).toBe(1);
    expect(read("page=x").page).toBe(1);
    const many = Array.from({ length: 25 }, (_, n) => `topic_${n}`).join(",");
    expect(read(`topics=${many}`).query.filters.topics).toHaveLength(20);
  });

  it("takes the first value of a name repeated in the parameters of a page", () => {
    expect(
      feedAddressOfParams({ topics: ["food", "beauty"], page: "2" }),
    ).toEqual({
      query: { ...EMPTY_FEED_QUERY, filters: { topics: ["food"] } },
      page: 2,
    });
  });

  it("asks the API exactly the filters, the sort and the page of the address (no size of page)", () => {
    expect(
      feedBodyOf({
        query: { filters: { topics: ["food"] }, sort: "deadline" },
        page: 2,
      }),
    ).toEqual({ filters: { topics: ["food"] }, sort: "deadline", page: 2 });
  });
});

describe("D129 (3), RG29: the criteria applied, each a chip retired by one gesture", () => {
  const words = {
    country: (name: string) => `Pays : ${name}`,
    canApply: "can-apply",
    productSent: "product-sent",
  };
  const filters: OpenCampaignFilters = {
    topics: ["beauty", "food"],
    networks: ["instagram"],
    formats: ["instagram_reel"],
    audienceCountries: ["FR"],
    remunerationKinds: ["cash"],
    canApply: true,
    productSent: true,
  };

  it("names one chip per code and one per boolean on, in the order of the contract, with the words of the screen", () => {
    expect(
      feedCriteriaOf(filters, LABELS, words).map(({ id, label }) => [
        id,
        label,
      ]),
    ).toEqual([
      ["topics:beauty", "reference.topic/beauty"],
      ["topics:food", "reference.topic/food"],
      ["networks:instagram", "reference.network/instagram"],
      ["formats:instagram_reel", "reference.format/instagram_reel"],
      ["audienceCountries:FR", "Pays : country/FR"],
      ["remunerationKinds:cash", "nature/cash"],
      ["canApply", "can-apply"],
      ["productSent", "product-sent"],
    ]);
    expect(feedCriteriaCountOf(filters)).toBe(8);
    expect(feedCriteriaCountOf({})).toBe(0);
    expect(feedCriteriaCountOf({ canApply: false })).toBe(0);
  });

  it("retires one code, the last one of a list takes the list away, a boolean goes", () => {
    expect(
      withoutFeedCriterion(filters, { key: "topics", value: "beauty" }).topics,
    ).toEqual(["food"]);
    expect(
      "networks" in
        withoutFeedCriterion(filters, { key: "networks", value: "instagram" }),
    ).toBe(false);
    expect(
      "canApply" in
        withoutFeedCriterion(filters, { key: "canApply", value: null }),
    ).toBe(false);
  });

  it("sets a list (an empty one removes it, 20 codes at most, each once), C7 and the pill « Produit envoyé »", () => {
    expect(withFeedList({}, "formats", ["a", "a", "b"])).toEqual({
      formats: ["a", "b"],
    });
    expect(withFeedList({ formats: ["a"] }, "formats", [])).toEqual({});
    expect(
      withFeedList(
        {},
        "topics",
        Array.from({ length: 30 }, (_, n) => `t${n}`),
      ).topics,
    ).toHaveLength(20);
    // a code the contract refuses leaves the list out rather than send a refused search
    expect(withFeedList({}, "remunerationKinds", ["salary"])).toEqual({});
    expect(withCanApply({}, true)).toEqual({ canApply: true });
    expect(withCanApply({ canApply: true }, false)).toEqual({});
    expect(toggledProductSent({})).toEqual({ productSent: true });
    expect(toggledProductSent({ productSent: true })).toEqual({});
    expect(
      sameFeedFilters(
        { topics: ["a"], canApply: true },
        { topics: ["a"], canApply: true },
      ),
    ).toBe(true);
    expect(sameFeedFilters({ topics: ["a"] }, {})).toBe(false);
  });
});

describe("D129 (3), RG31: « Mes thématiques » and « Mes réseaux », the creator's own values, named and retired in one press", () => {
  it("takes the main topic then the others, the main network line then the others, each once; none when the profile declares none", () => {
    expect(
      feedOwnValuesOf(
        { primaryTopic: "food", secondaryTopics: ["travel", "food"] },
        [
          { networkCode: "youtube", isPrimary: false },
          { networkCode: "instagram", isPrimary: true },
          { networkCode: "youtube", isPrimary: false },
        ],
      ),
    ).toEqual({
      topics: ["food", "travel"],
      networks: ["instagram", "youtube"],
    });
    expect(
      feedOwnValuesOf({ primaryTopic: null, secondaryTopics: [] }, []),
    ).toEqual({ topics: [], networks: [] });
  });

  it("is on when the list is exactly the creator's values, whatever the order; a press sets them, a second takes them away", () => {
    const own = ["food", "travel"];
    expect(ownPillOn({}, "topics", own)).toBe(false);
    expect(ownPillOn({ topics: ["travel", "food"] }, "topics", own)).toBe(true);
    expect(ownPillOn({ topics: ["food"] }, "topics", own)).toBe(false);
    expect(ownPillOn({}, "topics", [])).toBe(false);
    const on = toggledOwn({ productSent: true }, "topics", own);
    expect(on).toEqual({ productSent: true, topics: own });
    expect(toggledOwn(on, "topics", own)).toEqual({ productSent: true });
    // another choice of topics made in the dialog: the press puts the creator's own instead
    expect(toggledOwn({ topics: ["gaming"] }, "topics", own)).toEqual({
      topics: own,
    });
  });

  it("offers the active codes the profile serves: its topics, the formats and the networks they belong to, each once", () => {
    expect(
      feedReferencesOf({
        topics: ["beauty", "food"],
        formats: [
          { code: "instagram_reel", networkCode: "instagram" },
          { code: "instagram_story", networkCode: "instagram" },
          { code: "ugc_video", networkCode: null },
          { code: "youtube_video", networkCode: "youtube" },
        ],
      }),
    ).toEqual({
      topics: ["beauty", "food"],
      networks: ["instagram", "youtube"],
      formats: [
        "instagram_reel",
        "instagram_story",
        "ugc_video",
        "youtube_video",
      ],
    });
  });
});

describe("D129 (3): the state of the search, a page at a time (RG35, RG36 amended)", () => {
  it("opens loading, then shows the page answered for the address asked, with its count and its pages", () => {
    let state: FeedState = initialFeedState("?topics=food");
    expect(state).toEqual({ phase: "loading", key: "?topics=food" });
    const response = page([1, 2], { total: 14, pageCount: 2, nextPage: 2 });
    state = feedReducer(state, {
      type: "answer",
      key: "?topics=food",
      response,
    });
    expect(state).toEqual({ phase: "ready", key: "?topics=food", response });
  });

  it("ignores a late answer: one for another address, one that comes after the page was answered", () => {
    const asked = feedReducer(initialFeedState(""), {
      type: "ask",
      key: "?page=2",
    });
    expect(
      feedReducer(asked, { type: "answer", key: "", response: page([1]) }),
    ).toBe(asked);
    expect(feedReducer(asked, { type: "refused", key: "", refusal: {} })).toBe(
      asked,
    );
    const ready = feedReducer(asked, {
      type: "answer",
      key: "?page=2",
      response: page([3], { page: 2, pageCount: 2 }),
    });
    expect(
      feedReducer(ready, {
        type: "answer",
        key: "?page=2",
        response: page([9]),
      }),
    ).toBe(ready);
  });

  it("keeps the delay the API asked on a refusal, and a retry asks the same address again", () => {
    const refused = feedReducer(initialFeedState(""), {
      type: "refused",
      key: "",
      refusal: { code: "rate_limited", retryAfterSeconds: 30 },
    });
    expect(refused).toEqual({
      phase: "failed",
      key: "",
      failure: "rate_limited",
      retryAfterSeconds: 30,
    });
    expect(feedReducer(refused, { type: "ask", key: "" })).toEqual({
      phase: "loading",
      key: "",
    });
  });

  it("RG30: tells the cards, the feed empty, the feed empty under criteria, and a page past the last one", () => {
    expect(feedResultKindOf(page([1]), {})).toBe("cards");
    expect(feedResultKindOf(page([]), {})).toBe("empty");
    expect(feedResultKindOf(page([]), { productSent: true })).toBe(
      "empty_filtered",
    );
    expect(
      feedResultKindOf(page([], { total: 3, page: 4, pageCount: 1 }), {}),
    ).toBe("past_the_end");
  });
});

describe("L3D-T7: a refusal is told in words, never by a technical code (L3D-A §7)", () => {
  it("maps 403, 429 and the cap, and everything else to « unavailable »", () => {
    expect(feedFailureOf({ code: "forbidden" })).toBe("forbidden");
    expect(feedFailureOf({ code: "rate_limited", retryAfterSeconds: 12 })).toBe(
      "rate_limited",
    );
    expect(
      feedFailureOf({ code: "validation_failed", issues: ["page_cap"] }),
    ).toBe("page_cap");
    expect(
      feedFailureOf({ code: "validation_failed", issues: ["invalid_filters"] }),
    ).toBe("unavailable");
    expect(feedFailureOf({ code: "not_found" })).toBe("unavailable");
    expect(feedFailureOf({})).toBe("unavailable");
  });
});

describe("L3D-T7: two sorts exactly, the most recent first (RG33, RG34, D11)", () => {
  it("offers « recent » then « deadline », opens on the first, and never trusts a value of the control", () => {
    expect(FEED_SORTS).toEqual(["recent", "deadline"]);
    expect(DEFAULT_FEED_SORT).toBe("recent");
    expect(sortOf("deadline")).toBe("deadline");
    expect(sortOf("relevance")).toBe("recent");
    expect(sortOf("")).toBe("recent");
  });
});

describe("L3D-T7: the texts of the feed, in both languages", () => {
  const KEYS = (value: unknown, prefix = ""): string[] =>
    typeof value === "object" && value !== null
      ? Object.entries(value).flatMap(([key, inner]) =>
          KEYS(inner, `${prefix}${key}.`),
        )
      : [prefix.slice(0, -1)];

  it("holds the same keys in French and in English, each one written", () => {
    expect(KEYS(frCampaign.feed).sort()).toEqual(KEYS(enCampaign.feed).sort());
    for (const key of KEYS(frCampaign.feed)) {
      const read = (tree: unknown) =>
        key
          .split(".")
          .reduce<unknown>(
            (node, part) => (node as Record<string, unknown>)[part],
            tree,
          );
      expect(read(frCampaign.feed), `fr ${key}`).toEqual(expect.any(String));
      expect(read(enCampaign.feed), `en ${key}`).toEqual(expect.any(String));
    }
  });

  it("says « À négocier avec votre commercial » once, by the notice of the campaign, and promises no figure", () => {
    expect(frCampaign.budget.negotiate).toBe(
      "À négocier avec votre commercial.",
    );
    for (const tree of [frCampaign.feed, enCampaign.feed]) {
      const written = JSON.stringify(tree);
      for (const forbidden of ["€", "EUR", "%", "net "]) {
        expect(written, forbidden).not.toContain(forbidden);
      }
    }
  });
});

describe("RUG-05: the card C48 of the review is the creator view's alone (RG15 amended, RG102, D78, E07.6)", () => {
  // Replaced assertion (D131, founder test 2026-12-26): the same model as the feed's, no notice (was: with it).
  it("writes the brand with its dated badge, the title, the deadline, the work in short words with the short nature, the countries, the topics", () => {
    const { campaign, brand } = card(1);
    expect(feedCardOf(campaign, brand, LABELS, CARD_LABELS)).toEqual({
      brandName: "Maison Aurore",
      hasLogo: true,
      badge: "badge/2026-10-03T09:00:00.000Z",
      title: "Campagne 1",
      deadline: "date/2027-02-10",
      work: "reference.network/instagram: 2 short/instagram_reel · short/cash",
      countries: "country/FR, country/BE",
      topics: "reference.topic/beauty, reference.topic/fitness",
    });
  });

  it("rebuilds no brand for a profile not published, draws no line for what a draft lacks, and never a figure", () => {
    const { campaign } = card(2);
    const model = feedCardOf(
      {
        ...campaign,
        title: null,
        deliverables: [],
        remunerationKind: null,
        audienceCountries: [],
        audienceTopics: [],
        applicationsCloseOn: null,
      },
      null,
      LABELS,
      CARD_LABELS,
    );
    expect(model).toEqual({
      brandName: null,
      hasLogo: false,
      badge: null,
      title: null,
      deadline: null,
      work: null,
      countries: null,
      topics: null,
    });
    const written = JSON.stringify(
      feedCardOf(campaign, card(2).brand, LABELS, CARD_LABELS),
    );
    for (const forbidden of [
      "€",
      "EUR",
      "budget",
      "commission",
      "companySize",
      "sector",
    ]) {
      expect(written, forbidden).not.toContain(forbidden);
    }
  });
});

// D131, founder test 2026-12-26 (« trop de texte, illisible »): under the photo, the words of the mockup
// proto-cartes-campagnes.html, `card()`: what is asked in short words, the network once, then the countries and the
// topics with no word before them. The notice and the long nature are the campaign page's alone (E08.2).
describe("D131: the card writes what is asked as the mockup does", () => {
  const campaignOf = (
    deliverables: OpenCampaignCard["campaign"]["deliverables"],
    remunerationKind: OpenCampaignCard["campaign"]["remunerationKind"],
  ) => ({ ...card(1).campaign, deliverables, remunerationKind });

  it("groups the deliverables by network in the order of first appearance, the network once, then the short nature", () => {
    const model = feedCardOf(
      campaignOf(
        [
          {
            networkCode: "instagram",
            formatCode: "instagram_reel",
            quantity: 1,
          },
          { networkCode: "tiktok", formatCode: "tiktok_video", quantity: 1 },
          {
            networkCode: "instagram",
            formatCode: "instagram_story",
            quantity: 2,
          },
        ],
        "cash_and_gift",
      ),
      card(1).brand,
      LABELS,
      CARD_LABELS,
    );
    expect(model.work).toBe(
      "reference.network/instagram: 1 short/instagram_reel, 2 short/instagram_story · reference.network/tiktok: 1 short/tiktok_video · short/cash_and_gift",
    );
  });

  it("falls back to the full label of a format or a nature without a short name, never to a raw code; no nature, nothing after the work", () => {
    expect(
      feedCardOf(
        campaignOf(
          [
            {
              networkCode: "instagram",
              formatCode: "instagram_live",
              quantity: 3,
            },
          ],
          "affiliate",
        ),
        null,
        LABELS,
        CARD_LABELS,
      ).work,
    ).toBe(
      "reference.network/instagram: 3 × reference.format/instagram_live · nature/affiliate",
    );
    expect(
      feedCardOf(
        campaignOf(
          [
            {
              networkCode: "youtube",
              formatCode: "youtube_video",
              quantity: 1,
            },
          ],
          null,
        ),
        null,
        LABELS,
        CARD_LABELS,
      ).work,
    ).toBe("reference.network/youtube: 1 short/youtube_video");
    expect(
      feedCardOf(campaignOf([], "gift_only"), null, LABELS, CARD_LABELS).work,
    ).toBe("short/gift_only");
  });

  it("draws two lines of meta, the work then the countries and the topics; no line for what the answer lacks", () => {
    const model = feedCardOf(
      card(1).campaign,
      card(1).brand,
      LABELS,
      CARD_LABELS,
    );
    expect(feedCardMetaOf(model)).toEqual([
      "reference.network/instagram: 2 short/instagram_reel · short/cash",
      "country/FR, country/BE · reference.topic/beauty, reference.topic/fitness",
    ]);
    expect(feedCardMetaOf({ ...model, work: null, countries: null })).toEqual([
      "reference.topic/beauty, reference.topic/fitness",
    ]);
    expect(
      feedCardMetaOf({ ...model, work: null, countries: null, topics: null }),
    ).toEqual([]);
  });

  const realLabels = (locale: "fr" | "en") => {
    const messages = {
      campaign: locale === "fr" ? frCampaign : enCampaign,
      brandProfile: locale === "fr" ? frBrandProfile : enBrandProfile,
    };
    // The translators of the screens are next-intl's hooks; the plain translator of the same messages stands for them.
    const t = createTranslator({ locale, messages, namespace: "campaign" });
    const tBrand = createTranslator({
      locale,
      messages,
      namespace: "brandProfile",
    });
    return {
      labels: previewLabelsOf(
        t as unknown as Parameters<typeof previewLabelsOf>[0],
        tBrand as unknown as Parameters<typeof previewLabelsOf>[1],
        locale,
      ),
      cardLabels: feedCardLabelsOf(
        t as unknown as Parameters<typeof feedCardLabelsOf>[0],
      ),
    };
  };

  it("writes the three cards of the mockup word for word, in French and in English", () => {
    const cases = [
      {
        deliverables: [
          {
            networkCode: "instagram",
            formatCode: "instagram_reel",
            quantity: 1,
          },
          {
            networkCode: "instagram",
            formatCode: "instagram_story",
            quantity: 2,
          },
        ],
        kind: "gift_only",
        countries: ["BE"],
        topics: ["food"],
        fr: [
          "Instagram : 1 Reel, 2 stories · produit envoyé",
          `Belgique · ${frBrandProfile.reference.topic.food}`,
        ],
        en: [
          "Instagram: 1 Reel, 2 stories · product sent",
          `Belgium · ${enBrandProfile.reference.topic.food}`,
        ],
      },
      {
        deliverables: [
          { networkCode: "youtube", formatCode: "youtube_video", quantity: 1 },
        ],
        kind: "cash",
        countries: ["FR", "BE"],
        topics: [],
        fr: ["YouTube : 1 vidéo dédiée · rémunéré", "France, Belgique"],
        en: ["YouTube: 1 dedicated video · paid", "France, Belgium"],
      },
      {
        deliverables: [
          {
            networkCode: "instagram",
            formatCode: "instagram_reel",
            quantity: 1,
          },
          { networkCode: "tiktok", formatCode: "tiktok_video", quantity: 1 },
        ],
        kind: "cash_and_gift",
        countries: [],
        topics: [],
        fr: [
          "Instagram : 1 Reel · TikTok : 1 vidéo courte · rémunéré + produit envoyé",
        ],
        en: ["Instagram: 1 Reel · TikTok: 1 short video · paid + product sent"],
      },
    ] as const;
    for (const locale of ["fr", "en"] as const) {
      const { labels, cardLabels } = realLabels(locale);
      for (const one of cases) {
        const model = feedCardOf(
          {
            ...card(1).campaign,
            deliverables: [...one.deliverables],
            remunerationKind: one.kind,
            audienceCountries: [...one.countries],
            audienceTopics: [...one.topics],
          },
          card(1).brand,
          labels,
          cardLabels,
        );
        expect(feedCardMetaOf(model), `${locale} ${one.kind}`).toEqual([
          ...one[locale],
        ]);
      }
    }
  });

  it("holds a short name for every format of the vocabulary, singular and plural, and a short nature for every kind, in both languages", () => {
    for (const locale of ["fr", "en"] as const) {
      const { cardLabels } = realLabels(locale);
      const formats =
        locale === "fr"
          ? frBrandProfile.reference.format
          : enBrandProfile.reference.format;
      for (const code of Object.keys(formats)) {
        const one = cardLabels.format(code, 1);
        const two = cardLabels.format(code, 2);
        expect(one, `${locale} ${code}`).toMatch(/^1 \S/);
        expect(two, `${locale} ${code}`).toMatch(/^2 \S/);
        expect(two).not.toBe(one?.replace(/^1/, "2"));
      }
      expect(Object.keys(frCampaign.feed.card.format).sort()).toEqual(
        Object.keys(frBrandProfile.reference.format).sort(),
      );
      for (const kind of Object.keys(frCampaign.remuneration)) {
        expect(cardLabels.nature(kind), `${locale} ${kind}`).toEqual(
          expect.any(String),
        );
      }
      expect(cardLabels.format("unknown_format", 2)).toBeNull();
      expect(cardLabels.nature("unknown_kind")).toBeNull();
    }
  });
});
