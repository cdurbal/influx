// M4, the brand's anonymous creator search (docs/mvp/10 RG6, RG17, RG41, RG42, RG44, RG57 to RG60, RG63, RG64; 17
// §4.4, §7.1; D48, D78; jalons/l3f, commit 10; L3F-T10): the address in, the query out; the widenings below the
// threshold (the same for 0 and for 4, from the static list of the contract); the state of the screen from the
// answers of the API; the reasons « Proposé car » in codes and bands, and nothing else on a card. Pure functions,
// no browser.
import {
  CREATOR_SEARCH_PAGE_MAX,
  WIDENING_ORDER,
  creatorSearchBodySchema,
  creatorSearchCardSchema,
  creatorSearchReasonSchema,
  type CreatorSearchCard,
  type CreatorSearchFilters,
  type CreatorSearchResponse,
  CREATOR_SEARCH_REASON_PARAM_KEYS,
  CREATOR_SEARCH_VIGILANCE_CODES,
} from "@influx/contracts/creator-search";
import { creatorSearchProfileResponseSchema } from "@influx/contracts/creator-search-profile";
import { layerAScoreSchema } from "@influx/contracts/scoring";
import { describe, expect, it } from "vitest";
import {
  cardOfProjection,
  previewCardOf,
  type PreviewLabels,
} from "@/components/creator-profile/creator-preview-view";
import { languageOptionsOf } from "@/components/creator-profile/creator-profile-options";
import {
  addressOf,
  addressOfParams,
  addressParamsOf,
  applicationKeyOf,
  applyDecisionOf,
  audienceVerifiedOn,
  bodyOf,
  cardMediaOf,
  cardVisualsOf,
  CARD_TRACK_VISUALS,
  countriesOf,
  criteriaCountOf,
  criteriaOf,
  EMPTY_QUERY,
  facetCountOf,
  filterGroupIdOf,
  initialSearchState,
  LANGUAGES_MAX,
  listOf,
  needsAsking,
  PENDING_VISUAL_SRC,
  pagerSlotsOf,
  pillLabelOf,
  profileScoresViewOf,
  queryKeyOf,
  reasonTextOf,
  reasonTextsOf,
  refusalScreenOf,
  sameFilters,
  screenOf,
  searchCardViewOf,
  searchFailureOf,
  searchReducer,
  toggledAudienceVerified,
  toggledFilters,
  topicsOf,
  vigilanceTextOf,
  waitOf,
  widenedQuery,
  wideningsOf,
  withCountries,
  withList,
  withoutCriterion,
  withoutFacet,
  type SearchLabels,
  type SearchQuery,
  type SearchState,
} from "@/components/creator-search/creator-search-view";
import {
  profileViewOf,
  type OpenedProfile,
} from "@/components/creator-search/shortlists-view";
import enCreatorProfile from "@/locales/en/creator-profile.json";
import enCreatorSearch from "@/locales/en/creator-search.json";
import enVerification from "@/locales/en/verification.json";
import frCreatorProfile from "@/locales/fr/creator-profile.json";
import frCreatorSearch from "@/locales/fr/creator-search.json";
import frVerification from "@/locales/fr/verification.json";

type Json = { [key: string]: Json | string };

/** The texts of a locale file as `t()` reads them: a missing key is a failure of the test, never a blank. */
function reader(messages: Json): (key: string) => string | null {
  return (key) => {
    let node: Json | string = messages;
    for (const part of key.split(".")) {
      if (typeof node === "string" || !(part in node)) {
        return null;
      }
      node = node[part] as Json | string;
    }
    return typeof node === "string" ? node : null;
  };
}

function labelsOf(
  profile: Json,
  search: Json,
  verification: Json,
): SearchLabels {
  const readProfile = reader(profile);
  const readSearch = reader(search);
  const readVerification = reader(verification);
  const fill = (found: string, values?: Record<string, string | number>) =>
    found.replace(/\{(\w+)\}/g, (_, name: string) =>
      String(values?.[name] ?? `{${name}}`),
    );
  const card: PreviewLabels = {
    text: (key, values) => {
      const found = readProfile(key);
      if (found === null) {
        throw new Error(`missing card text: ${key}`);
      }
      return fill(found, values);
    },
    has: (key) => readProfile(key) !== null,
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
  return {
    card,
    text: (key, values) => {
      const found = readSearch(key);
      if (found === null) {
        throw new Error(`missing search text: ${key}`);
      }
      return fill(found, values);
    },
    verification: (key, values) => {
      const found = readVerification(key);
      if (found === null) {
        throw new Error(`missing verification text: ${key}`);
      }
      return fill(found, values);
    },
  };
}

const FR = labelsOf(
  frCreatorProfile as unknown as Json,
  frCreatorSearch as unknown as Json,
  frVerification as unknown as Json,
);
const EN = labelsOf(
  enCreatorProfile as unknown as Json,
  enCreatorSearch as unknown as Json,
  enVerification as unknown as Json,
);

const UUID = "5c1f0a3e-8a47-4c0b-8b53-0e2b9a1d7f10";
const ID = (digit: string) =>
  `${digit.repeat(8)}-aaaa-4aaa-8aaa-${digit.repeat(12)}`;

const CARD: CreatorSearchCard = creatorSearchCardSchema.parse({
  creator: {
    alias: "7K3M",
    headline: "Créatrice de tutoriels cuisine végétale",
    bio: null,
    primaryTopic: "food",
    secondaryTopics: [],
    tones: [],
    publicationLanguages: ["fr"],
    residenceCountry: "FR",
    travelScope: null,
    collaborationExperience: null,
    mainAudienceCountry: "FR",
    mainAudienceShareBand: "ge_80",
    audienceGenderBand: null,
    audienceBands: [],
    formats: ["instagram_reel"],
    usageRights: [],
    deliveryLead: null,
    maxExclusivity: null,
    acceptsNonMonetary: false,
    availability: "lt_1m",
    firstPublishedMonth: "2026-11",
    networks: [],
    visuals: [3, 1, 2].map((order) => ({
      id: ID(String(order)),
      order,
      caption: null,
    })),
  },
  reasons: [
    { code: "primary_topic", params: { topic: "food" } },
    {
      code: "main_audience",
      params: { country: "FR", shareBand: "ge_80" },
    },
  ],
  vigilance: "recent_profile",
});

function resultsOf(
  page: number,
  nextPage: number | null,
  pageCount = 2,
): CreatorSearchResponse {
  return {
    state: "results",
    countBand: "10_24",
    page,
    pageCount,
    nextPage,
    capReached: false,
    cards: [CARD],
  };
}

const QUERY: SearchQuery = {
  filters: {
    F1: ["beauty"],
    F3: ["instagram", "tiktok"],
    F4: ["micro"],
    F6: { country: ["FR"], shareBands: ["ge_80", "50_80"] },
    F8: ["fr"],
    F11: ["instagram_reel"],
    F17: ["account_verified"],
  },
  sort: "audience",
  campaignId: UUID,
};

describe("L3F-T10: the address of M4 (RG6, RG11, RG17)", () => {
  it("writes the query canonically and reads it back, every facet, the sort, the campaign and the page", () => {
    const written = addressParamsOf(QUERY, 3);
    expect(written).toBe(
      `?F1=beauty&F3=instagram,tiktok&F4=micro&F6=FR&F6s=ge_80,50_80&F8=fr&F11=instagram_reel&F17=account_verified&sort=audience&campaign=${UUID}&page=3`,
    );
    const params = new URLSearchParams(written);
    expect(addressOf((name) => params.get(name) ?? undefined)).toEqual({
      query: QUERY,
      page: 3,
    });
    expect(addressParamsOf(EMPTY_QUERY)).toBe("");
    expect(queryKeyOf(QUERY)).toBe(addressParamsOf(QUERY));
  });

  it("ignores an unreadable value, never fails: an unknown code, a country that is none, a share without a country", () => {
    const read = (values: Record<string, string>) =>
      addressOf((name) => values[name]);
    expect(
      read({
        F1: "not a code",
        F3: "instagram,bad code,tiktok,instagram",
        F4: "!!",
        F6: "ZZZ",
        F6s: "ge_80",
        F17: "account_verified,made_up",
        sort: "by_price",
        campaign: "not-a-uuid",
        page: "0",
      }),
    ).toEqual({
      query: {
        filters: {
          F3: ["instagram", "tiktok"],
          F17: ["account_verified"],
        },
        sort: "default",
        campaignId: null,
      },
      page: 1,
    });
    expect(
      read({ F6s: "ge_80,lt_50,bogus", F6: "FR" }).query.filters.F6,
    ).toEqual({ country: ["FR"], shareBands: ["ge_80", "lt_50"] });
    for (const page of [
      "-1",
      "abc",
      "1.5",
      String(CREATOR_SEARCH_PAGE_MAX + 1),
    ]) {
      expect(read({ page }).page, page).toBe(1);
    }
    expect(read({ page: String(CREATOR_SEARCH_PAGE_MAX) }).page).toBe(
      CREATOR_SEARCH_PAGE_MAX,
    );
  });

  it("reads the searchParams of a page: the first of a repeated name, a missing one as none", () => {
    expect(
      addressOfParams({
        F1: ["food", "beauty"],
        sort: "new_profiles",
        F3: undefined,
      }),
    ).toEqual({
      query: {
        filters: { F1: ["food"] },
        sort: "new_profiles",
        campaignId: null,
      },
      page: 1,
    });
  });

  it("builds the body of the call from the whole entry of the contract and nothing else: no size of page, no tariff", () => {
    const body = bodyOf(QUERY, 2);
    expect(Object.keys(body).sort()).toEqual(
      ["campaignId", "filters", "page", "sort"].sort(),
    );
    expect(creatorSearchBodySchema.safeParse(body).success).toBe(true);
    expect(Object.keys(bodyOf(EMPTY_QUERY, 1)).sort()).toEqual([
      "filters",
      "page",
      "sort",
    ]);
  });
});

describe("RUH-R4b: the audience countries of F6 in a list (D105; 10 F6, RG17)", () => {
  const read = (values: Record<string, string>) =>
    addressOf((name) => values[name]).query.filters;

  it("reads F6=FR,BE as a list, F6=FR of before as a list of one, drops the unreadable, repeated and the 21st, and writes it back", () => {
    expect(read({ F6: "FR,BE" }).F6).toEqual({ country: ["FR", "BE"] });
    expect(read({ F6: "FR" }).F6).toEqual({ country: ["FR"] });
    expect(read({ F6: "FR,fr,ZZZ,not a code,BE,FR" }).F6).toEqual({
      country: ["FR", "BE"],
    });
    expect(read({ F6: "ZZZ,fr" }).F6).toBeUndefined();
    // the shares are read only when a country holds
    expect(read({ F6s: "ge_80", F6: "ZZZ" }).F6).toBeUndefined();
    expect(read({ F6s: "ge_80", F6: "FR,BE" }).F6).toEqual({
      country: ["FR", "BE"],
      shareBands: ["ge_80"],
    });
    const many = [
      "AD",
      "AE",
      "AF",
      "AG",
      "AI",
      "AL",
      "AM",
      "AO",
      "AQ",
      "AR",
      "AS",
      "AT",
      "AU",
      "AW",
      "AX",
      "AZ",
      "BA",
      "BB",
      "BD",
      "BE",
      "BF",
      "BG",
    ];
    expect(read({ F6: many.join(",") }).F6?.country).toEqual(many.slice(0, 20));
    expect(
      addressParamsOf({
        ...EMPTY_QUERY,
        filters: { F6: { country: ["FR", "BE"], shareBands: ["ge_80"] } },
      }),
    ).toBe("?F6=FR,BE&F6s=ge_80");
    // one code in a filter (a request stored before) is written as the same address
    expect(
      addressParamsOf({
        ...EMPTY_QUERY,
        filters: { F6: { country: "FR" } },
      }),
    ).toBe("?F6=FR");
  });

  it("makes one chip per country in the order of the form, each retired alone, the last one taking F6 and its shares", () => {
    const filters: CreatorSearchFilters = {
      F6: { country: ["FR", "BE"], shareBands: ["ge_80"] },
    };
    const chips = criteriaOf(filters, FR);
    expect(chips.map((chip) => chip.id)).toEqual([
      "F6:FR",
      "F6:BE",
      "F6s:ge_80",
    ]);
    expect(chips[1]?.label).toBe("Pays d'audience : country:BE");
    expect(criteriaCountOf(filters)).toBe(3);
    const query: SearchQuery = { ...EMPTY_QUERY, filters };
    expect(
      withoutCriterion(query, { facet: "F6", value: "FR" }).filters.F6,
    ).toEqual({ country: ["BE"], shareBands: ["ge_80"] });
    expect(
      withoutCriterion(query, { facet: "F6", value: "BE" }).filters.F6,
    ).toEqual({ country: ["FR"], shareBands: ["ge_80"] });
    expect(
      withoutCriterion(withoutCriterion(query, { facet: "F6", value: "BE" }), {
        facet: "F6",
        value: "FR",
      }).filters.F6,
    ).toBeUndefined();
    expect(
      withoutCriterion(query, { facet: "F6", value: "ge_80" }).filters.F6,
    ).toEqual({ country: ["FR", "BE"] });
    // one country as a code (a request of before) counts and is retired the same
    expect(criteriaCountOf({ F6: { country: "FR" } })).toBe(1);
    expect(
      withoutCriterion(
        { ...EMPTY_QUERY, filters: { F6: { country: "FR" } } },
        { facet: "F6", value: "FR" },
      ).filters.F6,
    ).toBeUndefined();
  });

  it("tells two searches apart by their countries, in any order of writing of one code or a list of one", () => {
    expect(
      sameFilters({ F6: { country: "FR" } }, { F6: { country: ["FR"] } }),
    ).toBe(true);
    expect(
      sameFilters(
        { F6: { country: ["FR"] } },
        { F6: { country: ["FR", "BE"] } },
      ),
    ).toBe(false);
    expect(countriesOf({ F6: { country: ["BE", "FR"] } })).toEqual([
      "BE",
      "FR",
    ]);
    expect(countriesOf({})).toEqual([]);
  });
});

describe("RUH-R4c: every publication language offered to F8 (D105; 10 RG12)", () => {
  const SERVED = ["yo", "de", "fr", "en", "pt", "ja"];

  it("offers the list served whole, never filtered to French and English, named in the language of the page and sorted", () => {
    const french = languageOptionsOf("fr", SERVED);
    expect(french.map((option) => option.code).sort()).toEqual(
      [...SERVED].sort(),
    );
    expect(french.find((option) => option.code === "de")?.label).toBe(
      "allemand",
    );
    const labels = french.map((option) => option.label);
    expect(labels).toEqual(
      [...labels].sort((a, b) => a.localeCompare(b, "fr")),
    );
    const english = languageOptionsOf("en", SERVED);
    expect(english.find((option) => option.code === "de")?.label).toBe(
      "German",
    );
    expect(languageOptionsOf("fr", [])).toEqual([]);
  });

  it("reads and writes F8=de as any other language, up to the cap of the contract", () => {
    const read = (values: Record<string, string>) =>
      addressOf((name) => values[name]).query.filters;
    expect(read({ F8: "de" }).F8).toEqual(["de"]);
    expect(read({ F8: "de,yo" }).F8).toEqual(["de", "yo"]);
    expect(LANGUAGES_MAX).toBe(20);
  });
});

describe("L3F-T10: the criteria, the chips and the draft of the form (17 §4.4)", () => {
  it("lists one chip per value in the order of the form, the share of F6 apart, a code with no label as itself", () => {
    const chips = criteriaOf(QUERY.filters, FR);
    expect(chips.map((chip) => chip.id)).toEqual([
      "F1:beauty",
      "F3:instagram",
      "F3:tiktok",
      "F4:micro",
      "F6:FR",
      "F6s:ge_80",
      "F6s:50_80",
      "F8:fr",
      "F11:instagram_reel",
      "F17:account_verified",
    ]);
    expect(chips.find((chip) => chip.id === "F1:beauty")?.label).toBe(
      "topic:beauty",
    );
    expect(chips.find((chip) => chip.id === "F6:FR")?.label).toBe(
      "Pays d'audience : country:FR",
    );
    expect(chips.find((chip) => chip.id === "F6s:ge_80")?.label).toBe(
      "Part de l'audience : 80 % ou plus",
    );
    expect(criteriaOf({ F4: ["unlisted_band"] }, FR)[0]?.label).toBe(
      "unlisted_band",
    );
    expect(criteriaCountOf(QUERY.filters)).toBe(chips.length);
    expect(criteriaCountOf({})).toBe(0);
  });

  it("removes a chip: a value of a list, the last value takes its facet away, the country takes its shares", () => {
    const filters = (query: SearchQuery) => query.filters;
    expect(
      filters(withoutCriterion(QUERY, { facet: "F3", value: "tiktok" })).F3,
    ).toEqual(["instagram"]);
    expect(
      filters(withoutCriterion(QUERY, { facet: "F4", value: "micro" })).F4,
    ).toBeUndefined();
    expect(
      filters(withoutCriterion(QUERY, { facet: "F6", value: "ge_80" })).F6,
    ).toEqual({ country: ["FR"], shareBands: ["50_80"] });
    expect(
      filters(withoutCriterion(QUERY, { facet: "F6", value: null })).F6,
    ).toBeUndefined();
    expect(
      filters(withoutCriterion(QUERY, { facet: "F1", value: null })).F1,
    ).toBeUndefined();
    // the sort and the campaign are untouched by a chip
    const removed = withoutCriterion(QUERY, { facet: "F1", value: null });
    expect([removed.sort, removed.campaignId]).toEqual(["audience", UUID]);
  });

  it("ticks and unticks in the draft, caps a list at 20, sets the topic and the country (shares kept, then dropped with it)", () => {
    let draft: CreatorSearchFilters = {};
    draft = toggledFilters(draft, "F3", "instagram");
    draft = toggledFilters(draft, "F3", "tiktok");
    expect(draft.F3).toEqual(["instagram", "tiktok"]);
    draft = toggledFilters(draft, "F3", "instagram");
    expect(draft.F3).toEqual(["tiktok"]);
    draft = toggledFilters(draft, "F3", "tiktok");
    expect(draft.F3).toBeUndefined();

    let long: CreatorSearchFilters = {};
    for (let index = 0; index < 25; index += 1) {
      long = toggledFilters(long, "F11", `format_${index}`);
    }
    expect(long.F11).toHaveLength(20);

    // a share is ticked inside a country only
    expect(toggledFilters({}, "F6s", "ge_80")).toEqual({});
    draft = withCountries({}, ["FR"]);
    draft = toggledFilters(draft, "F6s", "ge_80");
    expect(draft.F6).toEqual({ country: ["FR"], shareBands: ["ge_80"] });
    expect(withCountries(draft, ["BE", "FR"]).F6).toEqual({
      country: ["BE", "FR"],
      shareBands: ["ge_80"],
    });
    expect(withCountries(draft, []).F6).toBeUndefined();
    expect(withCountries(draft, ["not a country"]).F6).toBeUndefined();
    expect(withCountries(draft, ["FR", "FR"]).F6).toBeUndefined();
    expect(withList({}, "F1", ["food"]).F1).toEqual(["food"]);
    expect(withList({ F1: ["food"] }, "F1", []).F1).toBeUndefined();
  });

  it("RUH-R3d D103: reads several main topics in the address, one code of before as a list of one, and writes a list", () => {
    const read = (values: Record<string, string>) =>
      addressOf((name) => values[name]).query.filters;
    expect(read({ F1: "food,beauty,bad code,food" })).toEqual({
      F1: ["food", "beauty"],
    });
    expect(read({ F1: "food" })).toEqual({ F1: ["food"] });
    expect(read({ F1: "not a code" })).toEqual({});
    const query = { ...EMPTY_QUERY, filters: { F1: ["food", "beauty"] } };
    expect(addressParamsOf(query)).toBe("?F1=food,beauty");
    expect(bodyOf(query, 1).filters).toEqual({ F1: ["food", "beauty"] });
    expect(creatorSearchBodySchema.safeParse(bodyOf(query, 1)).success).toBe(
      true,
    );
    // one code, the form of the contract before D103, is still read as a list of one
    expect(topicsOf({ F1: "food" })).toEqual(["food"]);
    expect(topicsOf({})).toEqual([]);
    expect(addressParamsOf({ ...EMPTY_QUERY, filters: { F1: "food" } })).toBe(
      "?F1=food",
    );
  });

  it("RUH-R3d D103: one chip per main topic, each retired alone; the count, the boxes and the pill of the facet", () => {
    const filters: CreatorSearchFilters = {
      F1: ["food", "beauty"],
      F3: ["instagram"],
    };
    const chips = criteriaOf(filters, FR);
    expect(chips.map((chip) => [chip.id, chip.value])).toEqual([
      ["F1:food", "food"],
      ["F1:beauty", "beauty"],
      ["F3:instagram", "instagram"],
    ]);
    expect(criteriaCountOf(filters)).toBe(3);
    const query = { ...EMPTY_QUERY, filters };
    expect(
      withoutCriterion(query, { facet: "F1", value: "food" }).filters.F1,
    ).toEqual(["beauty"]);
    expect(
      withoutCriterion(
        { ...EMPTY_QUERY, filters: { F1: "food" } },
        { facet: "F1", value: "food" },
      ).filters.F1,
    ).toBeUndefined();
    expect(toggledFilters({ F1: "food" }, "F1", "beauty").F1).toEqual([
      "food",
      "beauty",
    ]);
    expect(listOf({ F1: "food" }, "F1")).toEqual(["food"]);
    expect(facetCountOf(filters, "F1")).toBe(2);
    expect(facetCountOf(filters, "F4")).toBe(0);
    expect(pillLabelOf("Thématique", 2)).toBe("Thématique · 2");
    expect(pillLabelOf("Thématique", 0)).toBe("Thématique");
    expect(withoutFacet(filters, "F1")).toEqual({ F3: ["instagram"] });
    expect(sameFilters({ F1: "food" }, { F1: ["food"] })).toBe(true);
    expect(sameFilters(filters, { ...filters, F1: ["beauty", "food"] })).toBe(
      false,
    );
  });
});

describe("L3F-T10: below the threshold, the widenings of WIDENING_ORDER (RG58, RG60, CA35, CA37)", () => {
  it("proposes the facets the query holds in the order of the contract, whatever the order of the criteria", () => {
    expect(
      wideningsOf(QUERY.filters).map((widening) => widening.facet),
    ).toEqual([...WIDENING_ORDER]);
    expect(
      wideningsOf({ F1: "food", F17: ["audience_verified"] }).map(
        (widening) => widening.facet,
      ),
    ).toEqual(["F17", "F1"]);
    expect(wideningsOf({})).toEqual([]);
  });

  it("loosens the share of F6 before removing its country, and removes any other facet whole", () => {
    expect(wideningsOf(QUERY.filters).find((w) => w.facet === "F6")?.mode).toBe(
      "loosen",
    );
    expect(wideningsOf({ F6: { country: "FR" } })[0]?.mode).toBe("remove");
    const loosen = widenedQuery(QUERY, { facet: "F6", mode: "loosen" });
    expect(loosen.filters.F6).toEqual({ country: ["FR"] });
    const remove = widenedQuery(QUERY, { facet: "F4", mode: "remove" });
    expect(remove.filters.F4).toBeUndefined();
    expect([remove.sort, remove.campaignId]).toEqual(["audience", UUID]);
  });

  it("gives the same screen for 0 and for 4 results: the answer holds no count, so the state is one", () => {
    const state = searchReducer(initialSearchState("k"), {
      type: "ask",
      queryKey: "k",
      page: 1,
    });
    const answered = searchReducer(state, {
      type: "answer",
      queryKey: "k",
      page: 1,
      response: { state: "too_narrow" },
    });
    expect(screenOf(answered, "k", 1)).toEqual({ kind: "too_narrow" });
  });
});

describe("L3F-T10: the state of the screen (17 §4.4, RG63, RG64)", () => {
  const ask = (state: SearchState, key: string, page: number) =>
    searchReducer(state, { type: "ask", queryKey: key, page });

  it("starts loading, shows the closed, unpublished and results states, a page at a time with the pages around it", () => {
    let state = initialSearchState("k");
    expect(screenOf(state, "k", 1)).toEqual({ kind: "loading" });
    state = ask(state, "k", 1);
    state = searchReducer(state, {
      type: "answer",
      queryKey: "k",
      page: 1,
      response: resultsOf(1, 2),
    });
    const first = screenOf(state, "k", 1);
    expect(first).toMatchObject({
      kind: "results",
      page: 1,
      countBand: "10_24",
      pageCount: 2,
      previousPage: null,
      nextPage: 2,
      capReached: false,
    });
    state = ask(state, "k", 2);
    state = searchReducer(state, {
      type: "answer",
      queryKey: "k",
      page: 2,
      response: resultsOf(2, null),
    });
    expect(screenOf(state, "k", 2)).toMatchObject({
      previousPage: 1,
      nextPage: null,
    });
    // going back to a page answered asks nothing: a page is one search of the bucket
    expect(needsAsking(state, "k", 1)).toBe(false);
    expect(needsAsking(state, "k", 3)).toBe(true);
    for (const terminal of ["closed", "brand_not_published"] as const) {
      const other = searchReducer(ask(initialSearchState("t"), "t", 1), {
        type: "answer",
        queryKey: "t",
        page: 1,
        response: { state: terminal },
      });
      expect(screenOf(other, "t", 1)).toEqual({ kind: terminal });
    }
  });

  it("forgets the pages of the query before when the query changes, and ignores a late answer for another query or page", () => {
    let state = ask(initialSearchState("a"), "a", 1);
    state = ask(state, "b", 1);
    expect(state.queryKey).toBe("b");
    expect(state.pages).toEqual({});
    const late = searchReducer(state, {
      type: "answer",
      queryKey: "a",
      page: 1,
      response: resultsOf(1, null),
    });
    expect(late).toBe(state);
    const wrongPage = searchReducer(state, {
      type: "answer",
      queryKey: "b",
      page: 2,
      response: resultsOf(2, null),
    });
    expect(wrongPage).toBe(state);
    expect(screenOf(state, "a", 1)).toEqual({ kind: "loading" });
  });

  it("keeps the results shown readable when the bucket is full or a page fails, and asks again only on retry", () => {
    let state = ask(initialSearchState("k"), "k", 1);
    state = searchReducer(state, {
      type: "answer",
      queryKey: "k",
      page: 1,
      response: resultsOf(1, 2),
    });
    state = ask(state, "k", 2);
    state = searchReducer(state, {
      type: "refused",
      queryKey: "k",
      page: 2,
      refusal: { code: "rate_limited", retryAfterSeconds: 5400 },
    });
    const screen = screenOf(state, "k", 2);
    expect(screen).toMatchObject({
      kind: "rate_limited",
      retryAfterSeconds: 5400,
    });
    expect(screen.kind === "rate_limited" ? screen.kept?.page : null).toBe(1);
    // a refused page is not asked again at every render
    expect(needsAsking(state, "k", 2)).toBe(false);
    state = searchReducer(state, { type: "retry", page: 2 });
    expect(needsAsking(state, "k", 2)).toBe(true);
    // a refusal with no results before it keeps nothing
    const alone = searchReducer(ask(initialSearchState("z"), "z", 1), {
      type: "refused",
      queryKey: "z",
      page: 1,
      refusal: { code: "internal" },
    });
    expect(screenOf(alone, "z", 1)).toEqual({ kind: "failed", kept: null });
  });

  it("tells a refusal as the screen says it: the bucket, the cap of pages, an unusable campaign, anything else; the wait in the unit of a sentence", () => {
    expect(searchFailureOf({ code: "rate_limited" })).toBe("rate_limited");
    expect(
      searchFailureOf({ code: "validation_failed", issues: ["page_cap"] }),
    ).toBe("page_cap");
    expect(
      searchFailureOf({
        code: "validation_failed",
        issues: ["invalid_filters"],
      }),
    ).toBe("unavailable");
    expect(searchFailureOf({ code: "not_found" })).toBe("forbidden");
    expect(searchFailureOf({})).toBe("unavailable");
    expect(waitOf(null)).toBeNull();
    expect(waitOf(0)).toBeNull();
    expect(waitOf(20)).toEqual({ unit: "minutes", count: 1 });
    expect(waitOf(125)).toEqual({ unit: "minutes", count: 3 });
    expect(waitOf(3600)).toEqual({ unit: "hours", count: 1 });
    expect(waitOf(5400)).toEqual({ unit: "hours", count: 2 });
  });
});

describe("L3F-T10: the card and « Proposé car » (RG41, RG42; 17 §7.1)", () => {
  it("writes every reason of the contract in French and in English, from codes and bands, with no placeholder left", () => {
    const params: Record<string, string> = {
      topic: "food",
      network: "instagram",
      audienceBand: "micro",
      country: "FR",
      shareBand: "50_80",
      language: "fr",
      format: "instagram_reel",
      availability: "lt_2w",
    };
    for (const code of Object.keys(
      CREATOR_SEARCH_REASON_PARAM_KEYS,
    ) as (keyof typeof CREATOR_SEARCH_REASON_PARAM_KEYS)[]) {
      const reason = creatorSearchReasonSchema.parse({
        code,
        params: Object.fromEntries(
          CREATOR_SEARCH_REASON_PARAM_KEYS[code].map((key) => [
            key,
            params[key],
          ]),
        ),
      });
      for (const labels of [FR, EN]) {
        const text = reasonTextOf(reason, labels);
        expect(text, code).not.toMatch(/\{\w+\}/);
      }
    }
    expect(reasonTextsOf(CARD, FR)).toEqual([
      "Thématique principale : topic:food",
      "Pays principal de l'audience, country:FR : 80 % ou plus",
    ]);
  });

  it("says a vigilance when the card has one, in both languages for every code, and nothing otherwise", () => {
    expect(vigilanceTextOf(CARD, FR)).toBe("Profil récent.");
    expect(vigilanceTextOf({ ...CARD, vigilance: null }, FR)).toBeNull();
    for (const code of CREATOR_SEARCH_VIGILANCE_CODES) {
      for (const labels of [FR, EN]) {
        expect(
          vigilanceTextOf({ ...CARD, vigilance: code }, labels),
          code,
        ).toBeTruthy();
      }
    }
  });

  it("draws the card of the preview: one source, the same rows, the first visual only on a card of the grid", () => {
    const grid = cardOfProjection(CARD.creator, FR.card, 1);
    expect(grid.visuals.map((visual) => visual.position)).toEqual([3]);
    const profile = cardOfProjection(CARD.creator, FR.card);
    expect(profile.visuals).toHaveLength(3);
    const preview = previewCardOf(
      {
        published: true,
        // D110: the preview serves each line with its audience; the card never does (C3)
        before: {
          ...CARD.creator,
          networks: CARD.creator.networks.map((network) => ({
            ...network,
            audience: null,
          })),
        },
        after: { ...CARD.creator, audienceShares: [] } as never,
        // SAH 03: the layer A scores beside the tabs, none computed
        scores: { networks: [], composite: null },
      },
      "before",
      FR.card,
    );
    expect(preview).toEqual(profile);
    expect(grid.shares).toEqual([]);
    // the visual a card asks for is the first of the creator's order, by alias and opaque identifier
    expect(cardVisualsOf(CARD)).toEqual([{ alias: "7K3M", visualId: ID("1") }]);
    expect(
      cardVisualsOf({ ...CARD, creator: { ...CARD.creator, visuals: [] } }),
    ).toEqual([]);
  });

  it("has every text of M4 in both languages, with the same keys and no amount, tariff or net", () => {
    const keys = (node: Json | string, prefix = ""): string[] =>
      typeof node === "string"
        ? [prefix]
        : Object.entries(node).flatMap(([key, value]) =>
            keys(value, prefix === "" ? key : `${prefix}.${key}`),
          );
    expect(keys(enCreatorSearch as unknown as Json).sort()).toEqual(
      keys(frCreatorSearch as unknown as Json).sort(),
    );
    const leaves = (node: Json | string): string[] =>
      typeof node === "string" ? [node] : Object.values(node).flatMap(leaves);
    const all = [
      ...leaves(frCreatorSearch as unknown as Json),
      ...leaves(enCreatorSearch as unknown as Json),
    ]
      .join(" | ")
      .toLowerCase();
    for (const word of [
      /tarif/,
      /prix/,
      /montant/,
      /net créateur/,
      /\bprice/,
      /\brates?\b/,
      /budget/,
      /\d\s?(€|eur|usd)/,
    ]) {
      expect(word.test(all), String(word)).toBe(false);
    }
  });
});

describe("RUH-03: the photo card of a result, summed up (P E02-Q8, M §2 to §4, B §2, A §3)", () => {
  const LINE: CreatorSearchCard["creator"]["networks"][number] = {
    networkCode: "instagram",
    isPrimary: true,
    audienceBand: "micro",
    reachBand: null,
    publicationFrequency: "weekly",
    commentBand: "10_49",
    engagementBand: null,
    figuresSource: "declared",
    figuresMeasuredAt: "2026-11-02",
    badges: [
      { level: "account_verified", since: "2026-10-01" },
      { level: "audience_verified", since: "2026-11-05" },
    ],
  };
  const WITH_LINE: CreatorSearchCard = {
    ...CARD,
    creator: {
      ...CARD.creator,
      secondaryTopics: ["travel"],
      networks: [
        { ...LINE, isPrimary: false, networkCode: "tiktok", badges: [] },
        { ...LINE, badges: [...LINE.badges] },
      ],
    },
  };

  it("says the alias, the title, the topics and the audience country, the short band of the main line, its source and date", () => {
    const view = searchCardViewOf(WITH_LINE, FR);
    expect(view.name).toBe("Profil 7K3M");
    expect(view.headline).toBe("Créatrice de tutoriels cuisine végétale");
    expect(view.context).toBe("topic:food · topic:travel · country:FR");
    // Replaced (jalons/ruh R1, recette constat 2, the mockups): the short band reads « 10–50 k ».
    expect(view.network).toEqual({
      text: "network:instagram · 10–50 k abonnés",
      figures: "Déclarés par le créateur · chiffres au date:2026-11-02",
    });
    expect(searchCardViewOf(WITH_LINE, EN).network?.text).toBe(
      "network:instagram · 10K–50K followers",
    );
    // the main line alone gives the band; none listed or no band served: no line, never another network's
    expect(searchCardViewOf(CARD, FR).network).toBeNull();
    expect(
      searchCardViewOf(
        {
          ...WITH_LINE,
          creator: {
            ...WITH_LINE.creator,
            networks: [{ ...LINE, figuresMeasuredAt: null, badges: [] }],
          },
        },
        FR,
      ).network?.figures,
    ).toBe("Déclarés par le créateur · chiffres non datés");
  });

  it("names the verified icon by the dated badge of the main line, its highest level; no badge on it, no icon (D88, M §3)", () => {
    expect(searchCardViewOf(WITH_LINE, FR).verified).toBe(
      "Audience vérifiée — network:instagram, le date:2026-11-05",
    );
    expect(searchCardViewOf(WITH_LINE, EN).verified).toBe(
      "Audience verified — network:instagram, on date:2026-11-05",
    );
    const accountOnly = searchCardViewOf(
      {
        ...WITH_LINE,
        creator: {
          ...WITH_LINE.creator,
          networks: [
            {
              ...LINE,
              badges: [
                {
                  level: "account_verified",
                  since: "2026-10-01",
                },
              ],
            },
          ],
        },
      },
      FR,
    );
    expect(accountOnly.verified).toBe(
      "Compte vérifié — network:instagram, le date:2026-10-01",
    );
    // a badge of another line is not the card's (07 RG53)
    expect(
      searchCardViewOf(
        {
          ...WITH_LINE,
          creator: {
            ...WITH_LINE.creator,
            networks: [
              { ...LINE, badges: [] },
              { ...LINE, isPrimary: false, networkCode: "tiktok" },
            ],
          },
        },
        FR,
      ).verified,
    ).toBeNull();
  });

  it("D102: names the icon « Profil vérifié » then the dated badge it rests on; no badge on the main line, no name; nothing of the month on the card (S2 SA-4)", () => {
    expect(searchCardViewOf(WITH_LINE, FR).verifiedName).toBe(
      "Profil vérifié · Audience vérifiée — network:instagram, le date:2026-11-05",
    );
    expect(searchCardViewOf(WITH_LINE, EN).verifiedName).toBe(
      "Verified profile · Audience verified — network:instagram, on date:2026-11-05",
    );
    expect(searchCardViewOf(CARD, FR).verifiedName).toBeNull();
    expect(JSON.stringify(searchCardViewOf(WITH_LINE, FR))).not.toMatch(
      /2026-11"|month:|depuis|since/i,
    );
  });

  it("RUH R3c: the pill « Audience vérifiée » pressed, says the line holding the audience badge, the main one first (ux-recette-3 §6)", () => {
    const secondary: CreatorSearchCard = {
      ...WITH_LINE,
      creator: {
        ...WITH_LINE.creator,
        networks: [
          {
            ...LINE,
            badges: [{ level: "account_verified", since: "2026-10-01" }],
          },
          {
            ...LINE,
            isPrimary: false,
            networkCode: "tiktok",
            audienceBand: "nano",
            badges: [{ level: "audience_verified", since: "2026-11-05" }],
          },
        ],
      },
    };
    const focused = searchCardViewOf(secondary, FR, true);
    expect(focused.network?.text).toBe(
      "network:tiktok · Moins de 10 k abonnés",
    );
    expect(focused.verifiedName).toBe(
      "Profil vérifié · Audience vérifiée — network:tiktok, le date:2026-11-05",
    );
    // the pill off, the main line as ever
    expect(searchCardViewOf(secondary, FR).verified).toBe(
      "Compte vérifié — network:instagram, le date:2026-10-01",
    );
    // the main line holds the audience badge: it stays; no audience badge at all: the main line
    expect(searchCardViewOf(WITH_LINE, FR, true)).toEqual(
      searchCardViewOf(WITH_LINE, FR),
    );
    expect(searchCardViewOf(CARD, FR, true)).toEqual(
      searchCardViewOf(CARD, FR),
    );
  });

  it("lays one label at most on the photo: the availability served, else a recent profile, whose vigilance is then not repeated (M §3)", () => {
    const available = searchCardViewOf(CARD, FR);
    expect(available.label).toEqual({
      text: "Disponible sous moins d'un mois",
      tone: "light",
    });
    // the availability took the label: the recent profile is said by the line of vigilance
    expect(available.vigilance).toBe("Profil récent.");
    const recent = searchCardViewOf(
      { ...CARD, creator: { ...CARD.creator, availability: null } },
      FR,
    );
    expect(recent.label).toEqual({ text: "Profil récent", tone: "dark" });
    expect(recent.vigilance).toBeNull();
    const full = searchCardViewOf(
      {
        ...CARD,
        vigilance: "stale_figures",
        creator: { ...CARD.creator, availability: "full" },
      },
      EN,
    );
    expect(full.label).toBeNull();
    expect(full.vigilance).toBe(
      "The figures of the main network are not recent.",
    );
    for (const labels of [FR, EN]) {
      expect(JSON.stringify(searchCardViewOf(WITH_LINE, labels))).not.toMatch(
        /\{\w+\}/,
      );
    }
  });

  it("draws min(3, n) visuals in the creator's order, the ground before they are read, a failed one gone, none when the first failed (A §3)", () => {
    const image = { contentType: "image/webp", data: "AAAA" };
    const first = ID("1");
    const second = ID("2");
    const third = ID("3");
    expect(cardMediaOf(CARD, {}, new Set())).toEqual([
      { src: PENDING_VISUAL_SRC, alt: "" },
      { src: PENDING_VISUAL_SRC, alt: "" },
      { src: PENDING_VISUAL_SRC, alt: "" },
    ]);
    expect(
      cardMediaOf(CARD, { [first]: image, [third]: image }, new Set([second])),
    ).toEqual([
      { src: "data:image/webp;base64,AAAA", alt: "" },
      { src: "data:image/webp;base64,AAAA", alt: "" },
    ]);
    expect(cardMediaOf(CARD, { [second]: image }, new Set([first]))).toEqual(
      [],
    );
    expect(
      cardMediaOf(
        { ...CARD, creator: { ...CARD.creator, visuals: [] } },
        {},
        new Set(),
      ),
    ).toEqual([]);
    // the card reads its first visual as it is drawn, the three of its track at the first gesture
    expect(cardVisualsOf(CARD, CARD_TRACK_VISUALS)).toEqual(
      [first, second, third].map((visualId) => ({ alias: "7K3M", visualId })),
    );
    expect(PENDING_VISUAL_SRC.startsWith("data:image/gif;base64,")).toBe(true);
  });
});

/** The state after asking page `page` (the first by default) of a query key. */
function ask(state: SearchState, page = 1): SearchState {
  return searchReducer(state, {
    type: "ask",
    queryKey: state.queryKey,
    page,
  });
}

describe("RUH-02: the pills and the dialog of the criteria, the application of a gesture (E02-Q2, E02-Q11; jalons/ruh A §2)", () => {
  it("sets a whole list from a group of boxes: capped at 20, an empty list takes its facet away, the shares need the country", () => {
    expect(withList({}, "F3", ["instagram", "tiktok"]).F3).toEqual([
      "instagram",
      "tiktok",
    ]);
    expect(withList({ F3: ["instagram"] }, "F3", []).F3).toBeUndefined();
    const long = Array.from({ length: 25 }, (_, index) => `format_${index}`);
    expect(withList({}, "F11", long).F11).toHaveLength(20);
    expect(withList({}, "F6s", ["ge_80"])).toEqual({});
    expect(withList({ F6: { country: "FR" } }, "F6s", ["ge_80"]).F6).toEqual({
      country: "FR",
      shareBands: ["ge_80"],
    });
    expect(
      withList({ F6: { country: "FR", shareBands: ["ge_80"] } }, "F6s", []).F6,
    ).toEqual({ country: "FR" });
  });

  it("reads the pill « Audience vérifiée » from the criteria and names the group each pill opens on", () => {
    expect(audienceVerifiedOn({})).toBe(false);
    expect(audienceVerifiedOn({ F17: ["account_verified"] })).toBe(false);
    expect(
      audienceVerifiedOn(toggledFilters({}, "F17", "audience_verified")),
    ).toBe(true);
    expect(
      new Set([
        filterGroupIdOf("F1"),
        filterGroupIdOf("F3"),
        filterGroupIdOf("F4"),
      ]).size,
    ).toBe(3);
  });

  it("RUH R3c: presses « Audience vérifiée » only when the audience badge alone is asked; the press asks it alone, « Compte vérifié » dropped (RG17: OR)", () => {
    // the recette: F17 = both badges kept every verified account, so the profile 7FFXP6 (account only) came out
    const both = {
      F1: "beauty",
      F17: ["account_verified", "audience_verified"],
    } as CreatorSearchFilters;
    expect(audienceVerifiedOn(both)).toBe(false);
    expect(toggledAudienceVerified(both)).toEqual({
      F1: "beauty",
      F17: ["audience_verified"],
    });
    expect(toggledAudienceVerified({ F17: ["account_verified"] }).F17).toEqual([
      "audience_verified",
    ]);
    expect(toggledAudienceVerified({}).F17).toEqual(["audience_verified"]);
    expect(audienceVerifiedOn(toggledAudienceVerified(both))).toBe(true);
    // pressed again, the badge leaves the criteria and the facet with it
    expect(
      toggledAudienceVerified({ F1: "beauty", F17: ["audience_verified"] }),
    ).toEqual({ F1: "beauty" });
  });

  it("decides a gesture: the page shown or the search being asked asks nothing, an answered page is shown, the rest is one search", () => {
    const shown = { query: EMPTY_QUERY, page: 1 };
    let state = ask(initialSearchState(queryKeyOf(EMPTY_QUERY)));
    state = searchReducer(state, {
      type: "answer",
      queryKey: queryKeyOf(EMPTY_QUERY),
      page: 1,
      response: resultsOf(1, 2),
    });
    const verified = {
      query: {
        ...EMPTY_QUERY,
        filters: toggledFilters({}, "F17", "audience_verified"),
      },
      page: 1,
    };
    // two identical clicks: the second finds the first being asked
    expect(
      applyDecisionOf({ next: verified, shown, asking: null, state }),
    ).toBe("ask");
    expect(
      applyDecisionOf({ next: verified, shown, asking: verified, state }),
    ).toBe("skip");
    // the page already shown, or an address that says the same thing
    expect(applyDecisionOf({ next: shown, shown, asking: null, state })).toBe(
      "skip",
    );
    // a page of the same query that has its answer is shown, never asked again; another one is asked
    const second = ask(state, 2);
    const answered = searchReducer(second, {
      type: "answer",
      queryKey: queryKeyOf(EMPTY_QUERY),
      page: 2,
      response: resultsOf(2, null),
    });
    expect(
      applyDecisionOf({
        next: { query: EMPTY_QUERY, page: 1 },
        shown: { query: EMPTY_QUERY, page: 2 },
        asking: null,
        state: answered,
      }),
    ).toBe("show");
    expect(
      applyDecisionOf({
        next: { query: EMPTY_QUERY, page: 3 },
        shown: { query: EMPTY_QUERY, page: 2 },
        asking: null,
        state: answered,
      }),
    ).toBe("ask");
    expect(applicationKeyOf(verified)).not.toBe(applicationKeyOf(shown));
  });

  it("tells a refused application with the results of the address kept readable, and none when there are none", () => {
    const key = queryKeyOf(EMPTY_QUERY);
    let state = ask(initialSearchState(key));
    state = searchReducer(state, {
      type: "answer",
      queryKey: key,
      page: 1,
      response: resultsOf(1, 2),
    });
    const screen = refusalScreenOf(state, 1, {
      failure: "rate_limited",
      retryAfterSeconds: 120,
    });
    expect(screen).toMatchObject({
      kind: "rate_limited",
      retryAfterSeconds: 120,
    });
    expect(screen.kind === "rate_limited" ? screen.kept?.page : null).toBe(1);
    expect(
      refusalScreenOf(initialSearchState(key), 1, {
        failure: "unavailable",
        retryAfterSeconds: null,
      }),
    ).toEqual({ kind: "failed", kept: null });
    expect(
      refusalScreenOf(state, 1, {
        failure: "forbidden",
        retryAfterSeconds: null,
      }),
    ).toEqual({ kind: "forbidden" });
  });
});

describe("the numbers of the foot of the results (D103, ux-recette-3 section 3)", () => {
  it("offers every page up to seven, one number alone for one page", () => {
    expect(pagerSlotsOf(1, 1)).toEqual([1]);
    expect(pagerSlotsOf(2, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pagerSlotsOf(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("windows a longer table around the page, a gap only where two numbers or more are skipped", () => {
    expect(pagerSlotsOf(1, 9)).toEqual([1, 2, "gap", 9]);
    expect(pagerSlotsOf(5, 9)).toEqual([1, "gap", 4, 5, 6, "gap", 9]);
    expect(pagerSlotsOf(3, 9)).toEqual([1, 2, 3, 4, "gap", 9]);
    expect(pagerSlotsOf(9, 9)).toEqual([1, "gap", 8, 9]);
  });

  it("carries the pages of the answer to the screen, never a count of results", () => {
    const state = searchReducer(ask(initialSearchState("k"), 1), {
      type: "answer",
      queryKey: "k",
      page: 1,
      response: resultsOf(1, 2, 5),
    });
    expect(screenOf(state, "k", 1)).toMatchObject({ page: 1, pageCount: 5 });
  });
});

describe("SAE-T6: the provenance of each line on the profile a brand opens (RG-CONF02, RG-CONF11, D114, RG48)", () => {
  const LINE = {
    isPrimary: false,
    audienceBand: "micro",
    reachBand: null,
    publicationFrequency: "weekly",
    commentBand: "10_49",
    engagementBand: null,
    figuresMeasuredAt: "2026-11-02",
    badges: [],
    audience: null,
  };
  /** Four lines, one a source, served as the API serves them; the audience of the main line as given. */
  function openedOf(
    audience: {
      mainCountry: string | null;
      mainShareBand: string | null;
      genderBand: string | null;
      bands: { dimension: string; code: string; shareBand: string }[];
    } | null = null,
  ): OpenedProfile {
    const response = creatorSearchProfileResponseSchema.parse({
      state: "profile",
      creator: {
        ...CARD.creator,
        // D110 (D5): the main line's audience is the creator's, value for value
        mainAudienceCountry: audience?.mainCountry ?? null,
        mainAudienceShareBand: audience?.mainShareBand ?? null,
        audienceGenderBand: audience?.genderBand ?? null,
        audienceBands: audience?.bands ?? [],
        networks: [
          {
            ...LINE,
            networkCode: "youtube",
            isPrimary: true,
            figuresSource: "official_api",
            audience,
          },
          {
            ...LINE,
            networkCode: "instagram",
            figuresSource: "official_api_stale",
          },
          {
            ...LINE,
            networkCode: "tiktok",
            figuresSource: "agent_observed",
          },
          {
            ...LINE,
            networkCode: "facebook",
            figuresSource: "declared",
            figuresMeasuredAt: null,
          },
        ],
      },
      residenceRegion: null,
      reasons: CARD.reasons,
      vigilance: CARD.vigilance,
      scores: { networks: [], composite: null },
    });
    if (response.state !== "profile") {
      throw new Error("a profile was built");
    }
    return response;
  }

  it("dates each line by its served source, the one to refresh read as such, a tip on a declared line and on a stale one", () => {
    const lines = profileViewOf(openedOf(), FR).networks;
    expect(
      lines.map(({ code, provenance, source, provenanceTip }) => ({
        code,
        provenance,
        source,
        provenanceTip,
      })),
    ).toEqual([
      {
        code: "youtube",
        provenance: "official_api",
        source:
          "Synchronisés via l'API officielle · chiffres au date:2026-11-02",
        provenanceTip: undefined,
      },
      {
        code: "instagram",
        provenance: "official_api_stale",
        source: "Synchronisation à actualiser · chiffres au date:2026-11-02",
        provenanceTip: [frCreatorSearch.profile.provenance.official_api_stale],
      },
      {
        code: "tiktok",
        provenance: "agent_observed",
        source: "Constatés par INFLUXX · chiffres au date:2026-11-02",
        provenanceTip: undefined,
      },
      {
        code: "facebook",
        provenance: "declared",
        source: "Déclarés par le créateur · chiffres non datés",
        provenanceTip: [frCreatorSearch.profile.provenance.declared],
      },
    ]);
    // a brand's page never reveals: no slot of the creator's preview is written (S-3)
    expect(lines.every((line) => line.revealed === undefined)).toBe(true);
  });

  it("says the same in English, from the keys of line 03 alone, on the card and on the profile (EC-SAE-2)", () => {
    const lines = profileViewOf(openedOf(), EN).networks;
    expect(lines[1]?.source).toBe(
      `${enCreatorProfile.preview.source.official_api_stale} · figures as of date:2026-11-02`,
    );
    expect(lines[1]?.provenanceTip).toEqual([
      enCreatorSearch.profile.provenance.official_api_stale,
    ]);
    expect(lines[0]?.source).toContain(
      enCreatorProfile.preview.source.official_api,
    );
    const card: CreatorSearchCard = {
      ...CARD,
      creator: {
        ...CARD.creator,
        networks: [
          {
            networkCode: "youtube",
            isPrimary: true,
            audienceBand: "micro",
            reachBand: null,
            publicationFrequency: null,
            commentBand: null,
            engagementBand: null,
            figuresSource: "official_api_stale",
            figuresMeasuredAt: "2026-11-02",
            badges: [],
          },
        ],
      },
    };
    expect(searchCardViewOf(card, FR).network?.figures).toBe(
      "Synchronisation à actualiser · chiffres au date:2026-11-02",
    );
    expect(searchCardViewOf(card, EN).network?.figures).toBe(
      `${enCreatorProfile.preview.source.official_api_stale} · figures as of date:2026-11-02`,
    );
  });

  it("RG-CONF11: a dimension not shared is drawn as one never filled in, with no word nor field that tells a refusal", () => {
    const shared = {
      mainCountry: "FR",
      mainShareBand: "50_80",
      genderBand: "female_majority",
      bands: [
        { dimension: "country", code: "BE", shareBand: "10_25" },
        { dimension: "age", code: "25_34", shareBand: "25_50" },
      ],
    };
    // the country withheld by the creator: the API serves it as absent, exactly as a country never typed
    const withheld = {
      ...shared,
      mainCountry: null,
      mainShareBand: null,
      bands: shared.bands.filter((band) => band.dimension !== "country"),
    };
    const full = profileViewOf(openedOf(shared), FR).audiences[0];
    const without = profileViewOf(openedOf(withheld), FR).audiences[0];
    expect(full?.countries.length).toBeGreaterThan(0);
    expect(without?.countries).toEqual([]);
    expect(without?.mainCountry).toBeNull();
    expect(without?.ages).toEqual(full?.ages);
    expect(without?.gender).toBe(full?.gender);
    expect(Object.keys(without ?? {}).sort()).toEqual(
      Object.keys(full ?? {}).sort(),
    );
    // no word of a refusal more than on a profile with no audience at all, in either language
    const telling = /priv|refus|partag|shar|masqu|hidden|consent/gi;
    for (const labels of [FR, EN]) {
      const said = JSON.stringify(profileViewOf(openedOf(withheld), labels));
      const bare = JSON.stringify(profileViewOf(openedOf(), labels));
      expect(said.match(telling) ?? []).toEqual(bare.match(telling) ?? []);
    }
  });

  it("D114, RG48: no handle, no address, no exact figure on a line fed by the official API", () => {
    const opened = openedOf();
    const said = JSON.stringify(profileViewOf(opened, EN));
    expect(said).not.toMatch(/https?:|@\w|youtube\.com/i);
    for (const line of profileViewOf(opened, FR).networks) {
      expect(line.figures.every((figure) => !/\d{4,}/.test(figure.value))).toBe(
        true,
      );
    }
  });
});

describe("SAH-T6: « Scores INFLUXX » on the profile a brand opens (modele §4; D114, D117, D122, RG-SC04, EC-SAG-08-1)", () => {
  const PERIOD = {
    periodStart: "2026-05-01",
    periodEnd: "2026-05-31",
    asOf: "2026-06-01",
  };
  const trust = (over: Record<string, unknown> = {}) => ({
    status: "computed",
    value: 74,
    confidence: "high",
    formulaVersion: "trust-v1.0",
    ...PERIOD,
    codes: ["trust.ownership.official", "trust.data.api_full"],
    ...over,
  });
  const performance = (over: Record<string, unknown> = {}) => ({
    status: "computed",
    value: 61,
    confidence: "medium",
    formulaVersion: "perf-v1.0",
    ...PERIOD,
    codes: ["perf.visibility.strong_vs_peers", "perf.regularity.consistent"],
    ...over,
  });
  const entry = (network: string) => ({
    network,
    trust: trust(),
    performance: performance(),
  });
  const composite = (disparity: boolean) => ({
    status: "computed",
    value: 58,
    confidence: "medium",
    formulaVersion: "perf-v1.0",
    ...PERIOD,
    codes: disparity
      ? ["perf.global.weighted", "perf.global.contrasted"]
      : ["perf.global.weighted", "perf.global.consistent"],
    disparity,
  });
  const served = (networks: unknown[], global: unknown = null) =>
    layerAScoreSchema.parse({ networks, composite: global });
  const name = (code: string) => `network:${code}`;

  it("EC-SAG-08-1: the opened profile requires its scores; none computed, no section", () => {
    const base = {
      state: "profile",
      creator: { ...CARD.creator, networks: [] },
      residenceRegion: null,
      reasons: CARD.reasons,
      vigilance: CARD.vigilance,
    };
    expect(creatorSearchProfileResponseSchema.safeParse(base).success).toBe(
      false,
    );
    const opened = creatorSearchProfileResponseSchema.parse({
      ...base,
      scores: { networks: [], composite: null },
    });
    if (opened.state !== "profile") {
      throw new Error("a profile was built");
    }
    expect(profileScoresViewOf(opened.scores, [], name)).toBeNull();
  });

  it("orders the networks as the section « Réseaux » lists them, the unlisted ones after, in the served order", () => {
    const view = profileScoresViewOf(
      served([
        entry("facebook"),
        entry("tiktok"),
        entry("youtube"),
        entry("instagram"),
      ]),
      ["instagram", "youtube"],
      name,
    );
    expect(view?.networks.map((network) => network.network)).toEqual([
      "instagram",
      "youtube",
      "facebook",
      "tiktok",
    ]);
    expect(view?.networks.map((network) => network.name)).toEqual([
      "network:instagram",
      "network:youtube",
      "network:facebook",
      "network:tiktok",
    ]);
  });

  it("says Trust and Performance as served, with confidence, period and codes, and nothing else; a null stays null (D120)", () => {
    const view = profileScoresViewOf(
      served([
        {
          network: "youtube",
          trust: trust({
            status: "unverified",
            value: null,
            codes: ["trust.ownership.not_verified", "trust.data.declared_only"],
          }),
          performance: performance(),
        },
      ]),
      ["youtube"],
      name,
    );
    const [network] = view?.networks ?? [];
    expect(Object.keys(network ?? {}).sort()).toEqual([
      "name",
      "network",
      "performance",
      "trust",
    ]);
    expect(network?.trust.score.value).toBeNull();
    expect(network?.trust.score.status).toBe("unverified");
    expect(network?.performance).toEqual({
      score: {
        status: "computed",
        value: 61,
        confidence: "medium",
        periodStart: "2026-05-01",
        periodEnd: "2026-05-31",
      },
      explanationKeys: [
        "scores.code.perf.visibility.strong_vs_peers",
        "scores.code.perf.regularity.consistent",
      ],
    });
  });

  it("D122: the overall score comes after the networks, its disparity in its own notice, the code not repeated", () => {
    const view = profileScoresViewOf(
      served([entry("youtube"), entry("instagram")], composite(true)),
      ["youtube", "instagram"],
      name,
    );
    expect(view?.networks).toHaveLength(2);
    expect(view?.composite?.score.value).toBe(58);
    expect(view?.composite?.score.confidence).toBe("medium");
    expect(view?.composite?.explanationKeys).toEqual([
      "scores.code.perf.global.weighted",
    ]);
    expect(view?.composite?.disparityKey).toBe(
      "scores.code.perf.global.contrasted",
    );
    const agreed = profileScoresViewOf(
      served([entry("youtube"), entry("instagram")], composite(false)),
      [],
      name,
    );
    expect(agreed?.composite?.disparityKey).toBeNull();
    expect(agreed?.composite?.explanationKeys).toEqual([
      "scores.code.perf.global.weighted",
      "scores.code.perf.global.consistent",
    ]);
  });

  it("D122: no overall score when none is served or with one network alone", () => {
    expect(
      profileScoresViewOf(
        served([entry("youtube"), entry("instagram")]),
        [],
        name,
      )?.composite,
    ).toBeNull();
    const alone = profileScoresViewOf(
      served([entry("youtube")], composite(false)),
      ["youtube"],
      name,
    );
    expect(alone?.networks).toHaveLength(1);
    expect(alone?.composite).toBeNull();
  });

  it("D120, D122: two networks in different states keep each status, a null stays null and the overall score still follows them", () => {
    const view = profileScoresViewOf(
      served(
        [
          {
            network: "instagram",
            trust: trust({ status: "partial", value: 48, confidence: "low" }),
            performance: performance({ status: "stale", value: 52 }),
          },
          {
            network: "youtube",
            trust: trust({
              status: "unverified",
              value: null,
              confidence: "none",
              codes: [
                "trust.ownership.not_verified",
                "trust.data.declared_only",
              ],
            }),
            performance: performance({
              status: "insufficient_data",
              value: null,
              confidence: "none",
              codes: [
                "perf.data.insufficient_history",
                "perf.data.more_publications_needed",
              ],
            }),
          },
        ],
        composite(true),
      ),
      ["youtube", "instagram"],
      name,
    );
    expect(
      view?.networks.map((network) => [
        network.network,
        network.trust.score.status,
        network.trust.score.value,
        network.performance.score.status,
        network.performance.score.value,
      ]),
    ).toEqual([
      ["youtube", "unverified", null, "insufficient_data", null],
      ["instagram", "partial", 48, "stale", 52],
    ]);
    // no format, point or advice in the brand's view, whatever the states (RG-SC04)
    expect(JSON.stringify(view)).not.toMatch(/formats|trustPoints|advice/);
    expect(view?.composite?.disparityKey).toBe(
      "scores.code.perf.global.contrasted",
    );
  });
});
