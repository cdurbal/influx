// The profile a brand opens, its private lists and its request to the INFLUXX team (docs/mvp/10 RG1, RG15, RG41, RG42,
// RG50, RG51, RG55, RG61, RG63, RG65; 17 §4.4, §4.9, §7.1; D38, D45, D48, D78; jalons/l3f, commit 11; L3F-T11): the
// refusals as the screens tell them, what is typed before it leaves, the memory of the panel and of one list, the
// screen of a profile and its card (the same source as the grid), the addresses of the pages, the `list` of the
// address of M4. Pure functions, no browser.
import {
  creatorSearchCardSchema,
  type CreatorSearchCard,
} from "@influx/contracts/creator-search";
import {
  creatorSearchProfileResponseSchema,
  type CreatorSearchProfileResponse,
} from "@influx/contracts/creator-search-profile";
import {
  SELECTION_MESSAGE_ISSUE,
  selectionRequestBodySchema,
} from "@influx/contracts/selection-requests";
import {
  SHORTLIST_FULL_ISSUE,
  SHORTLIST_LIMIT_ISSUE,
  SHORTLIST_NAME_ISSUE,
  SHORTLIST_NOTE_ISSUE,
  type ShortlistItem,
  type ShortlistSummary,
} from "@influx/contracts/shortlists";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import {
  renderedFieldsOf,
  type PreviewLabels,
} from "@/components/creator-profile/creator-preview-view";
import {
  addressOf,
  addressParamsOf,
  EMPTY_QUERY,
  PENDING_VISUAL_SRC,
  queryKeyOf,
  type SearchLabels,
  type SearchQuery,
} from "@/components/creator-search/creator-search-view";
import {
  activeListIdOf,
  deadlineTextOf,
  elsewhereListOf,
  detailReducer,
  INITIAL_DETAIL,
  INITIAL_SELECTION,
  joinableListOf,
  lastAddedOf,
  listOf,
  listThumbsOf,
  listVisualRefsOf,
  membersOf,
  messageOf,
  messageProblemOf,
  nameProblemOf,
  noteOf,
  noteProblemOf,
  profileGalleryOf,
  profileHref,
  profileScreenOf,
  profileViewOf,
  PROFILE_VISUALS_SHOWN,
  requestBodyOf,
  requestCampaignOf,
  requestHref,
  searchHref,
  selectionFailureOf,
  selectionReducer,
  SELECTION_MESSAGE_MAX,
  SHORTLIST_NAME_MAX,
  SHORTLIST_NOTE_MAX,
  shortlistHref,
  type DetailState,
  type OpenedProfile,
  type ProfileAudience,
  type SearchPlace,
  type SelectionState,
} from "@/components/creator-search/shortlists-view";
import enCreatorProfile from "@/locales/en/creator-profile.json";
import enCreatorSearch from "@/locales/en/creator-search.json";
import frCreatorProfile from "@/locales/fr/creator-profile.json";
import frCreatorSearch from "@/locales/fr/creator-search.json";
import enVerification from "@/locales/en/verification.json";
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

function labelsOf(profile: Json, search: Json): SearchLabels {
  const readProfile = reader(profile);
  const readSearch = reader(search);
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
    verification: (key) => {
      throw new Error(`no badge is said by these views: ${key}`);
    },
  };
}

const FR = labelsOf(
  frCreatorProfile as unknown as Json,
  frCreatorSearch as unknown as Json,
);
const EN = labelsOf(
  enCreatorProfile as unknown as Json,
  enCreatorSearch as unknown as Json,
);

const LIST_A = "0b6a4f0e-8f3c-4c7e-9d51-2f6e3a1c9b77";
const LIST_B = "9a1d2c3b-4e5f-4a6b-8c7d-0e1f2a3b4c5d";
const CAMPAIGN = "5c1f0a3e-8a47-4c0b-8b53-0e2b9a1d7f10";
const ID = (digit: string) =>
  `${digit.repeat(8)}-aaaa-4aaa-8aaa-${digit.repeat(12)}`;

function cardOf(alias: string, visuals = 3): CreatorSearchCard {
  return creatorSearchCardSchema.parse({
    creator: {
      alias,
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
      visuals: Array.from({ length: visuals }, (_, index) => ({
        id: ID(String(index + 1)),
        order: index + 1,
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
}

function list(id: string, name: string, count: number): ShortlistSummary {
  return {
    id,
    name,
    campaignId: null,
    count,
    createdAt: "2026-11-20T10:00:00.000Z",
    lastAddedAt: null,
    visuals: [],
  };
}

function profileOf(region: string | null, visuals = 3): OpenedProfile {
  const card = cardOf("7K3M", visuals);
  const response: CreatorSearchProfileResponse =
    creatorSearchProfileResponseSchema.parse({
      state: "profile",
      // D110: the opened profile serves each line with its audience (none on these lines of the card)
      creator: {
        ...card.creator,
        networks: card.creator.networks.map((network) => ({
          ...network,
          audience: null,
        })),
      },
      residenceRegion: region,
      reasons: card.reasons,
      vigilance: card.vigilance,
      scores: { networks: [], composite: null },
    });
  if (response.state !== "profile") {
    throw new Error("a profile was built");
  }
  return response;
}

const READY = (
  lists: ShortlistSummary[],
  members: Record<string, string[]> = {},
): SelectionState => ({ phase: "ready", lists, members });

describe("E02b.1-T09, L3F-T11: the refusals the screens tell (RG51, RG61, RG63, CA49)", () => {
  it("reads a refusal as a failure a screen words: not found, bounds, name, note, message, bucket", () => {
    expect(selectionFailureOf({ code: "not_found" })).toBe("not_found");
    expect(selectionFailureOf({ code: "rate_limited" })).toBe("rate_limited");
    expect(
      selectionFailureOf({
        code: "conflict",
        issues: [SHORTLIST_LIMIT_ISSUE],
      }),
    ).toBe("limit");
    expect(
      selectionFailureOf({ code: "conflict", issues: [SHORTLIST_FULL_ISSUE] }),
    ).toBe("full");
    expect(
      selectionFailureOf({
        code: "validation_failed",
        issues: [SHORTLIST_NAME_ISSUE],
      }),
    ).toBe("invalid_name");
    expect(
      selectionFailureOf({
        code: "validation_failed",
        issues: [SHORTLIST_NOTE_ISSUE],
      }),
    ).toBe("invalid_note");
    expect(
      selectionFailureOf({
        code: "validation_failed",
        issues: [SELECTION_MESSAGE_ISSUE],
      }),
    ).toBe("invalid_message");
    // anything else, a conflict or a validation without a known issue included, is « unavailable »
    for (const refusal of [
      {},
      { code: "internal_error" },
      { code: "conflict" },
      { code: "validation_failed", issues: ["something_else"] },
    ]) {
      expect(selectionFailureOf(refusal), JSON.stringify(refusal)).toBe(
        "unavailable",
      );
    }
  });
});

describe("E09.2-T08, L3F-T11: what is typed, checked before it leaves (RG51, RG61)", () => {
  it("holds a name to 1 to 80 characters once trimmed, a note to 500, a message to 1 000, counted in characters", () => {
    expect(nameProblemOf("   ")).toBe("empty");
    expect(nameProblemOf(" Rentrée ")).toBeNull();
    expect(nameProblemOf("é".repeat(SHORTLIST_NAME_MAX))).toBeNull();
    expect(nameProblemOf("é".repeat(SHORTLIST_NAME_MAX + 1))).toBe("too_long");
    // two code units, one character
    expect(nameProblemOf("😀".repeat(SHORTLIST_NAME_MAX))).toBeNull();
    expect(noteProblemOf("x".repeat(SHORTLIST_NOTE_MAX))).toBeNull();
    expect(noteProblemOf("x".repeat(SHORTLIST_NOTE_MAX + 1))).toBe("too_long");
    expect(messageProblemOf("x".repeat(SELECTION_MESSAGE_MAX))).toBeNull();
    expect(messageProblemOf("x".repeat(SELECTION_MESSAGE_MAX + 1))).toBe(
      "too_long",
    );
  });

  it("sends a blank note or message as none (a note is cleared, a message is optional) and a text trimmed", () => {
    expect(noteOf("   ")).toBeNull();
    expect(noteOf(" à revoir ")).toBe("à revoir");
    expect(messageOf("")).toBeNull();
    expect(messageOf("  Profils beauté, ton posé  ")).toBe(
      "Profils beauté, ton posé",
    );
  });

  it("builds the request from every criterion, the campaign and the message, and nothing else (no price, rate, budget)", () => {
    const body = requestBodyOf(
      { F1: "beauty", F3: ["instagram"] },
      CAMPAIGN,
      "",
    );
    expect(body).toEqual({
      filters: { F1: "beauty", F3: ["instagram"] },
      campaignId: CAMPAIGN,
      message: null,
      shortlistId: null,
    });
    expect(Object.keys(body).sort()).toEqual(
      ["campaignId", "filters", "message", "shortlistId"].sort(),
    );
    // the contract takes it as it is: a closed entry
    expect(selectionRequestBodySchema.safeParse(body).success).toBe(true);
    expect(requestBodyOf({}, null, " besoin ")).toEqual({
      filters: {},
      campaignId: null,
      message: "besoin",
      shortlistId: null,
    });
  });

  it("joins one list by its identifier, never an alias nor a name (RG61.1, RG61.2, CA39.5)", () => {
    const body = requestBodyOf({}, null, "besoin", LIST_A);
    expect(body).toEqual({
      filters: {},
      campaignId: null,
      message: "besoin",
      shortlistId: LIST_A,
    });
    expect(selectionRequestBodySchema.safeParse(body).success).toBe(true);
    // the entry stays closed: a list of aliases, or a name, is a 400 of the contract
    expect(
      selectionRequestBodySchema.safeParse({ ...body, aliases: ["a"] }).success,
    ).toBe(false);
    expect(
      selectionRequestBodySchema.safeParse({ ...body, shortlistName: "x" })
        .success,
    ).toBe(false);
  });

  it("offers the list of the address only when it is the brand's own and holds a creator (E09-Q8, E09-Q9)", () => {
    const lists = [list(LIST_A, "Cuisine", 3), list(LIST_B, "Vide", 0)];
    expect(joinableListOf(lists, LIST_A)).toEqual({
      id: LIST_A,
      name: "Cuisine",
      count: 3,
    });
    expect(joinableListOf(lists, LIST_B)).toBeNull();
    expect(joinableListOf(lists, ID("c"))).toBeNull();
    expect(joinableListOf(lists, null)).toBeNull();
    expect(joinableListOf([], LIST_A)).toBeNull();
  });

  it("starts the campaign with the address's, else the list's when the brand's campaigns hold it (E09.3-CA03)", () => {
    expect(requestCampaignOf(CAMPAIGN, ID("d"), [ID("d")])).toBe(CAMPAIGN);
    expect(requestCampaignOf(null, ID("d"), null)).toBe(ID("d"));
    expect(requestCampaignOf(null, ID("d"), [ID("d"), ID("e")])).toBe(ID("d"));
    expect(requestCampaignOf(null, ID("d"), [ID("e")])).toBeNull();
    expect(requestCampaignOf(null, null, [ID("e")])).toBeNull();
  });

  it("tells the day the team answers by, in the reader's language, as a date and never as a promise", () => {
    const iso = "2026-11-24T08:30:00.000Z";
    expect(deadlineTextOf(iso, "fr", "UTC")).toBe("24 novembre 2026");
    expect(deadlineTextOf(iso, "en", "UTC")).toBe("November 24, 2026");
  });
});

describe("L3F-T11: the memory of the panel « Ma sélection » (RG51, RG63, D45)", () => {
  it("shows the lists as the API gives them, or the state that closes the door (D38, RG1)", () => {
    const lists = [list(LIST_B, "Beauté", 2), list(LIST_A, "Cuisine", 0)];
    expect(
      selectionReducer(INITIAL_SELECTION, {
        type: "loaded",
        response: { state: "shortlists", shortlists: lists },
      }),
    ).toEqual({ phase: "ready", lists, members: {} });
    expect(
      selectionReducer(INITIAL_SELECTION, {
        type: "loaded",
        response: { state: "closed" },
      }),
    ).toEqual({ phase: "closed" });
    expect(
      selectionReducer(INITIAL_SELECTION, {
        type: "loaded",
        response: { state: "brand_not_published" },
      }),
    ).toEqual({ phase: "brand_not_published" });
    expect(selectionReducer(READY(lists), { type: "failed" })).toEqual({
      phase: "failed",
    });
    expect(selectionReducer(READY(lists), { type: "loading" })).toEqual(
      INITIAL_SELECTION,
    );
  });

  it("adds one creator at a time to a list already read: counted once, never twice, never to an unknown list", () => {
    const state = READY([list(LIST_A, "Cuisine", 1)], { [LIST_A]: ["2QX8"] });
    const added = selectionReducer(state, {
      type: "added",
      listId: LIST_A,
      alias: "7K3M",
    });
    expect(added).toEqual(
      READY([list(LIST_A, "Cuisine", 2)], { [LIST_A]: ["2QX8", "7K3M"] }),
    );
    // idempotent, as the door is
    expect(
      selectionReducer(added, { type: "added", listId: LIST_A, alias: "7K3M" }),
    ).toBe(added);
    // a list not read, or not the brand's: nothing guessed
    expect(
      selectionReducer(state, { type: "added", listId: LIST_B, alias: "7K3M" }),
    ).toBe(state);
    const removed = selectionReducer(added, {
      type: "removed",
      listId: LIST_A,
      alias: "2QX8",
    });
    expect(removed).toEqual(
      READY([list(LIST_A, "Cuisine", 1)], { [LIST_A]: ["7K3M"] }),
    );
    expect(
      selectionReducer(removed, {
        type: "removed",
        listId: LIST_A,
        alias: "2QX8",
      }),
    ).toBe(removed);
  });

  it("puts a list made first (newest first), replaces a list changed, forgets a list deleted with its creators", () => {
    const start = READY([list(LIST_A, "Cuisine", 0)], { [LIST_A]: [] });
    const made = selectionReducer(start, {
      type: "upserted",
      list: list(LIST_B, "Beauté", 0),
    });
    expect(made.phase === "ready" && made.lists.map((item) => item.id)).toEqual(
      [LIST_B, LIST_A],
    );
    const renamed = selectionReducer(made, {
      type: "upserted",
      list: { ...list(LIST_A, "Cuisine d'été", 0), campaignId: CAMPAIGN },
    });
    expect(listOf(renamed, LIST_A)).toMatchObject({
      name: "Cuisine d'été",
      campaignId: CAMPAIGN,
    });
    expect(renamed.phase === "ready" && renamed.lists).toHaveLength(2);
    const deleted = selectionReducer(renamed, {
      type: "deleted",
      listId: LIST_A,
    });
    expect(deleted.phase === "ready" && deleted.lists.map((i) => i.id)).toEqual(
      [LIST_B],
    );
    expect(deleted.phase === "ready" && LIST_A in deleted.members).toBe(false);
    // before the lists are known, a gesture changes nothing
    expect(
      selectionReducer(INITIAL_SELECTION, {
        type: "upserted",
        list: list(LIST_A, "Cuisine", 0),
      }),
    ).toBe(INITIAL_SELECTION);
  });

  it("shows the list the address names when it is the brand's, else the newest, else none; the creators wait until the list is read", () => {
    const state = READY(
      [list(LIST_B, "Beauté", 1), list(LIST_A, "Cuisine", 0)],
      { [LIST_A]: [] },
    );
    expect(activeListIdOf(state, LIST_A)).toBe(LIST_A);
    expect(activeListIdOf(state, null)).toBe(LIST_B);
    // an identifier that is none of the brand's lists is ignored, never trusted
    expect(activeListIdOf(state, ID("9"))).toBe(LIST_B);
    expect(activeListIdOf(READY([]), LIST_A)).toBeNull();
    expect(activeListIdOf(INITIAL_SELECTION, LIST_A)).toBeNull();
    expect(membersOf(state, LIST_A)).toEqual([]);
    expect(membersOf(state, LIST_B)).toBeNull();
    expect(membersOf(state, null)).toBeNull();
    expect(listOf(state, LIST_B)?.name).toBe("Beauté");
    expect(listOf(state, ID("9"))).toBeNull();
  });
});

describe("L3F-T11: one list and its creators (RG51, RG63, RG65)", () => {
  const item = (alias: string, note: string | null): ShortlistItem => ({
    creator: cardOf(alias, 1).creator,
    note,
    addedAt: "2026-11-20T10:00:00.000Z",
  });

  it("reads the list, or the state that closes the door, or the list that does not exist", () => {
    const ready = detailReducer(INITIAL_DETAIL, {
      type: "loaded",
      response: {
        state: "shortlist",
        shortlist: list(LIST_A, "Cuisine", 2),
        items: [item("7K3M", null), item("2QX8", "à rappeler")],
      },
    });
    expect(ready.phase).toBe("ready");
    expect(
      detailReducer(INITIAL_DETAIL, {
        type: "loaded",
        response: { state: "closed" },
      }),
    ).toEqual({ phase: "closed" });
    expect(detailReducer(INITIAL_DETAIL, { type: "gone" })).toEqual({
      phase: "gone",
    });
    expect(detailReducer(INITIAL_DETAIL, { type: "failed" })).toEqual({
      phase: "failed",
    });
  });

  it("notes a creator, takes one out (the count follows), and changes the list's name and campaign", () => {
    let state: DetailState = detailReducer(INITIAL_DETAIL, {
      type: "loaded",
      response: {
        state: "shortlist",
        shortlist: list(LIST_A, "Cuisine", 2),
        items: [item("7K3M", null), item("2QX8", null)],
      },
    });
    state = detailReducer(state, { type: "noted", alias: "7K3M", note: "ok" });
    expect(
      state.phase === "ready" &&
        state.items.map((entry) => [entry.creator.alias, entry.note]),
    ).toEqual([
      ["7K3M", "ok"],
      ["2QX8", null],
    ]);
    state = detailReducer(state, { type: "noted", alias: "7K3M", note: null });
    expect(state.phase === "ready" && state.items[0]?.note).toBeNull();
    state = detailReducer(state, { type: "removed", alias: "7K3M" });
    expect(state.phase === "ready" && state.list.count).toBe(1);
    expect(state.phase === "ready" && state.items).toHaveLength(1);
    // taking out one that is not there changes nothing
    expect(detailReducer(state, { type: "removed", alias: "7K3M" })).toBe(
      state,
    );
    state = detailReducer(state, {
      type: "listChanged",
      list: { ...list(LIST_A, "Cuisine d'été", 1), campaignId: CAMPAIGN },
    });
    expect(state.phase === "ready" && state.list).toMatchObject({
      name: "Cuisine d'été",
      campaignId: CAMPAIGN,
    });
    expect(
      detailReducer(INITIAL_DETAIL, { type: "removed", alias: "7K3M" }),
    ).toBe(INITIAL_DETAIL);
  });
});

describe("L3F-T11: the profile a brand opens (RG15, RG41, RG42, RG48, RG50, CA6, CA49)", () => {
  it("tells the states of the answer and the refusals: closed, not published, gone (one answer for unknown and excluded), bucket full, failed", () => {
    expect(profileScreenOf({ kind: "ok", data: { state: "closed" } })).toEqual({
      kind: "closed",
    });
    expect(
      profileScreenOf({ kind: "ok", data: { state: "brand_not_published" } }),
    ).toEqual({ kind: "brand_not_published" });
    const profile = profileOf(null);
    expect(profileScreenOf({ kind: "ok", data: profile })).toEqual({
      kind: "profile",
      profile,
    });
    expect(profileScreenOf({ kind: "failed", code: "not_found" })).toEqual({
      kind: "gone",
    });
    expect(
      profileScreenOf({
        kind: "failed",
        code: "rate_limited",
        retryAfterSeconds: 3600,
      }),
    ).toEqual({ kind: "rate_limited", retryAfterSeconds: 3600 });
    expect(profileScreenOf({ kind: "failed", code: "rate_limited" })).toEqual({
      kind: "rate_limited",
      retryAfterSeconds: null,
    });
    expect(profileScreenOf({ kind: "failed", code: "boom" })).toEqual({
      kind: "failed",
    });
    expect(profileScreenOf({ kind: "failed" })).toEqual({ kind: "failed" });
  });

  it("draws the card of the search with every approved visual served, eight at most, in the order of the card, and no field of RG48 (P E02b-Q3, A §3)", () => {
    const view = profileViewOf(profileOf(null), FR);
    expect(PROFILE_VISUALS_SHOWN).toBe(8);
    expect(view.card.visuals.map((visual) => visual.position)).toEqual([
      1, 2, 3,
    ]);
    expect(
      profileViewOf(profileOf(null, 8), FR).card.visuals.map(
        (visual) => visual.position,
      ),
    ).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(view.card.alias).toBe("7K3M");
    // the rendered fields are the keys of the card of the contract, nothing of the list closed of RG48
    const fields = renderedFieldsOf(view.card);
    for (const forbidden of [
      "handle",
      "profileUrl",
      "followers",
      "engagementRate",
      "completeness",
      "refusedSectors",
      "rate",
      "price",
      "currency",
      "net",
    ]) {
      expect(fields, forbidden).not.toContain(forbidden);
    }
    // a card of the grid keeps one visual: the same function, the number shown is the only difference
    expect(profileViewOf(profileOf(null), EN).card.visuals).toHaveLength(3);
  });

  it("says the region only when the base serves it, as the code it is, and never otherwise (RG15, CA14, CA15)", () => {
    const without = profileViewOf(profileOf(null), FR);
    expect(
      without.card.profile.some((row) => row.field === "residenceRegion"),
    ).toBe(false);
    const withRegion = profileViewOf(profileOf("FR-IDF"), FR);
    const row = withRegion.card.profile.find(
      (found) => found.field === "residenceRegion",
    );
    expect(row).toEqual({
      field: "residenceRegion",
      label: frCreatorSearch.profile.region,
      value: "FR-IDF",
    });
    // the country stays, the city never exists
    expect(
      withRegion.card.profile.some(
        (found) => found.field === "residenceCountry",
      ),
    ).toBe(true);
    expect(
      withRegion.card.profile.some((found) => /ville|city/i.test(found.label)),
    ).toBe(false);
  });

  it("writes « Proposé car » and the note of vigilance in words, as the card of the grid does", () => {
    const view = profileViewOf(profileOf(null), FR);
    expect(view.reasons).toHaveLength(2);
    expect(view.reasons[0]).toBe("Thématique principale : topic:food");
    expect(view.vigilance).toBe(frCreatorSearch.vigilance.recent_profile);
    expect(profileViewOf(profileOf(null), EN).vigilance).toBe(
      enCreatorSearch.vigilance.recent_profile,
    );
  });
});

/** The words of the profile through next-intl itself (plurals included), the codes as before. */
function icuLabelsOf(locale: "fr" | "en"): SearchLabels {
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
      ...base.card,
      text: (key, values) => card(key as Parameters<typeof card>[0], values),
      has: (key) => card.has(key as Parameters<typeof card>[0]),
    },
    text: (key, values) => search(key as Parameters<typeof search>[0], values),
    verification: (key, values) =>
      verification(key as Parameters<typeof verification>[0], values),
  };
}

const FR_ICU = icuLabelsOf("fr");
const EN_ICU = icuLabelsOf("en");

/** A profile of two listed lines, the main one badged twice, its audience in bands, served as the API serves it. */
function fullProfileOf(region: string | null): OpenedProfile {
  const base = profileOf(region);
  const response = creatorSearchProfileResponseSchema.parse({
    ...base,
    creator: {
      ...base.creator,
      bio: "Recettes de saison.",
      publicationLanguages: ["fr", "nl"],
      collaborationExperience: "6_20",
      mainAudienceCountry: "BE",
      mainAudienceShareBand: "50_80",
      audienceGenderBand: "female_majority",
      audienceBands: [
        { dimension: "country", code: "FR", shareBand: "10_25" },
        { dimension: "age", code: "25_34", shareBand: "25_50" },
        { dimension: "age", code: "35_44", shareBand: "gt_50" },
      ],
      secondaryTopics: ["family"],
      tones: ["inspiring"],
      deliveryLead: "7_14d",
      travelScope: "international",
      networks: [
        {
          networkCode: "instagram",
          isPrimary: true,
          audienceBand: "micro",
          reachBand: "nano",
          publicationFrequency: "several_per_week",
          commentBand: "50_199",
          engagementBand: "3_6",
          figuresSource: "agent_observed",
          figuresMeasuredAt: "2026-11-22",
          badges: [
            { level: "account_verified", since: "2026-11-01" },
            { level: "audience_verified", since: "2026-11-22" },
          ],
          // D110 (D5): the main line's audience is the creator's, value for value
          audience: {
            mainCountry: "BE",
            mainShareBand: "50_80",
            genderBand: "female_majority",
            bands: [
              { dimension: "country", code: "FR", shareBand: "10_25" },
              { dimension: "age", code: "25_34", shareBand: "25_50" },
              { dimension: "age", code: "35_44", shareBand: "gt_50" },
            ],
          },
        },
        {
          networkCode: "tiktok",
          isPrimary: false,
          audienceBand: "nano",
          reachBand: null,
          publicationFrequency: null,
          commentBand: "10_49",
          engagementBand: null,
          figuresSource: "declared",
          figuresMeasuredAt: null,
          badges: [],
          audience: null,
        },
      ],
    },
  });
  if (response.state !== "profile") {
    throw new Error("a profile was built");
  }
  return response;
}

describe("RUH-04: the anonymous profile, its head, gallery and figures (E02b.1, D45, D61, 08 RG4, RG7, RG10)", () => {
  it("E02b.1-T01: the title, « Profil {alias} » the one name, the line of who with the region apart, no pastille nor date of sign-up (E02b-Q5)", () => {
    const view = profileViewOf(fullProfileOf("BE-BRU"), FR_ICU, (items) =>
      items.join(" et "),
    );
    expect(view.name).toBe("Profil 7K3M");
    expect(view.title).toBe("Créatrice de tutoriels cuisine végétale");
    expect(view.headline).toEqual({
      before: "Créateur · topic:food · ",
      region: "BE-BRU",
      after: ", country:FR",
    });
    expect(view.summary).toBe(
      "language:fr et language:nl · 2 réseaux · De 6 à 20 collaborations avec des marques",
    );
    const without = profileViewOf(fullProfileOf(null), EN_ICU);
    expect(without.headline).toEqual({
      before: "Creator · topic:food · country:FR",
      region: null,
      after: "",
    });
    expect(without.summary).toBe(
      "language:fr, language:nl · 2 networks · De 6 à 20 brand collaborations".replace(
        "De 6 à 20",
        enCreatorProfile.experience["6_20"],
      ),
    );
    // Replaced assertion (D102, S2 §4, RUH-T2 new form): the view holds the pastille of the two first characters of the
    // alias, once, and the month of the first publication as served, never its day nor a date of sign-up
    expect(view.pastille).toBe("7K");
    expect(view.since).toEqual({
      text: "Sur INFLUXX depuis month:2026-11",
      month: "2026-11",
    });
    const written = JSON.stringify(view);
    expect(written.split('"7K"')).toHaveLength(2);
    expect(written).not.toMatch(/date d'inscription|sign-up|signed up/i);
  });

  it("D102, R1: « Profil vérifié » beside the alias, the dated badge of the main line in its tip, its highest level; none without a badge on that line; the month of a profile never published is not written", () => {
    const view = profileViewOf(fullProfileOf(null), FR_ICU);
    // Replaced assertion (R1, founder 2026-12-11: the mockup is the truth): the view holds the detail of the icon, the
    // dated badge alone; « Profil vérifié » is its name, written by the screen
    expect(view.verified).toBe(
      "Audience vérifiée — network:instagram, le date:2026-11-22",
    );
    expect(profileViewOf(fullProfileOf(null), EN_ICU).verified).toBe(
      "Audience verified — network:instagram, on date:2026-11-22",
    );
    expect(profileViewOf(fullProfileOf(null), EN_ICU).since?.text).toBe(
      "On INFLUXX since month:2026-11",
    );
    const plain = fullProfileOf(null);
    const [primary, other] = plain.creator.networks;
    if (primary === undefined || other === undefined) {
      throw new Error("two lines were built");
    }
    // a badge of another line is not the profile's mark (07 RG53)
    const unmarked = profileViewOf(
      {
        ...plain,
        creator: {
          ...plain.creator,
          firstPublishedMonth: null,
          networks: [
            { ...primary, badges: [] },
            {
              ...other,
              badges: [
                {
                  level: "account_verified",
                  since: "2026-11-01",
                },
              ],
            },
          ],
        },
      },
      FR_ICU,
    );
    expect(unmarked.verified).toBeNull();
    expect(unmarked.since).toBeNull();
    expect(unmarked.pastille).toBe("7K");
  });

  it("E02b.1-T04, R1: the key figures of the main line, the badge in two words over its network (the mockup), then the three figures in their order, the bands short (D61, RG113)", () => {
    const view = profileViewOf(fullProfileOf(null), FR_ICU);
    expect(view.keyFigures?.label).toBe(
      "Chiffres clés du réseau principal, network:instagram",
    );
    // Replaced assertion (R1, founder 2026-12-11): « Audience vérifiée » over « Instagram », its date and the sentence
    // of RG10 in the tip of the badge of the line; the bands short, no word in brackets nor the name of the tier
    expect(view.keyFigures?.items).toEqual([
      {
        label: frCreatorSearch.filters.badge.audience_verified,
        value: "network:instagram",
        verified: true,
      },
      // Replaced assertions (jalons/ruh R2, founder 2026-12-12, the mockup): the figure in large, its unit written once,
      // in small, « Plusieurs » over « publications par semaine »
      {
        label: frCreatorSearch.profile.keyFigure.followers,
        value: frCreatorProfile.reference.audience_band_short.micro,
      },
      {
        label: frCreatorSearch.profile.keyFigure.rhythm.several_per_week.unit,
        value: frCreatorSearch.profile.keyFigure.rhythm.several_per_week.value,
      },
      {
        label: frCreatorSearch.profile.metrics.commentsPerPost,
        value: frCreatorProfile.reference.comment_band_short["50_199"],
      },
    ]);
    expect(JSON.stringify(view.keyFigures)).not.toMatch(/[()]/);
    expect(view.figuresUpdated).toBe("Chiffres mis à jour le date:2026-11-22");
    // a line without a badge and without a date: no verified cell, no date (B §1)
    const plain = fullProfileOf(null);
    const primary = plain.creator.networks[0];
    if (primary === undefined) {
      throw new Error("a line was built");
    }
    const bare = profileViewOf(
      {
        ...plain,
        creator: {
          ...plain.creator,
          networks: [{ ...primary, badges: [], figuresMeasuredAt: null }],
        },
      },
      EN_ICU,
    );
    expect(bare.keyFigures?.items.map((item) => item.verified)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    expect(bare.figuresUpdated).toBeNull();
    // Replaced assertion (R1: the sentences of RG10 are the tip of a badge, no notice under the lines)
    expect(bare.networks[0]?.badges).toEqual([]);
  });

  it("E02b.1-T04, R2: the rhythm cell writes its unit once, of its own period, for each code of the closed list, in both languages", () => {
    const plain = fullProfileOf(null);
    const primary = plain.creator.networks[0];
    if (primary === undefined) {
      throw new Error("a line was built");
    }
    for (const [icu, copy] of [
      [FR_ICU, frCreatorSearch],
      [EN_ICU, enCreatorSearch],
    ] as const) {
      const cells = Object.entries(copy.profile.keyFigure.rhythm).map(
        ([code, words]) => {
          const view = profileViewOf(
            {
              ...plain,
              creator: {
                ...plain.creator,
                networks: [{ ...primary, publicationFrequency: code }],
              },
            },
            icu,
          );
          return [view.keyFigures?.items[2], words] as const;
        },
      );
      expect(cells).toHaveLength(5);
      for (const [item, words] of cells) {
        expect(item).toEqual({ label: words.unit, value: words.value });
        // the large part never repeats its small part
        expect(item?.label).not.toContain(item?.value);
      }
    }
  });

  it("E02b.1-T04, R1: each listed line, its badges in two words, their dated words (08 RG4) and the help of the account (RG7) or the sentence of RG10 in their tip, its three figures as short bands in the order of RG113, their source and date", () => {
    const view = profileViewOf(fullProfileOf(null), EN_ICU);
    expect(
      view.networks.map((network) => [network.code, network.primary]),
    ).toEqual([
      ["instagram", true],
      ["tiktok", false],
    ]);
    const [instagram, tiktok] = view.networks;
    // Replaced assertions (R1, founder 2026-12-11: the mockup is the truth): the badge says two words, its dated words
    // and the help of RG7 or the sentence of RG10 are its tip, word for word; three figures a line, never the reach
    // nor the engagement the mockup does not draw
    expect(instagram?.badges).toEqual([
      {
        level: "account_verified",
        text: enCreatorSearch.filters.badge.account_verified,
        tip: [
          "Account verified — network:instagram, on date:2026-11-01",
          enVerification.verif.badge.accountVerified.help,
        ],
      },
      {
        level: "audience_verified",
        text: enCreatorSearch.filters.badge.audience_verified,
        tip: [
          "Audience verified — network:instagram, on date:2026-11-22",
          enVerification.verif.advertiser.disclaimer,
        ],
      },
    ]);
    expect(
      instagram?.badges.every((badge) => badge.text.split(" ").length <= 2),
    ).toBe(true);
    expect(instagram?.figures.map((figure) => figure.label)).toEqual([
      enCreatorSearch.profile.metrics.followers,
      enCreatorSearch.profile.metrics.rhythm,
      enCreatorSearch.profile.metrics.comments,
    ]);
    expect(instagram?.figures[2]?.sub).toBe(
      enCreatorSearch.profile.metrics.perPost,
    );
    expect(instagram?.source).toBe(
      "Observed by INFLUXX · figures as of date:2026-11-22",
    );
    expect(tiktok?.badges).toEqual([]);
    expect(tiktok?.figures.map((figure) => figure.value)).toEqual([
      enCreatorProfile.reference.audience_band_short.nano,
      enCreatorProfile.reference.comment_band_short["10_49"],
    ]);
    expect(tiktok?.source).toBe("Declared by the creator · figures not dated");
    // no exact figure, no handle, no link: the view holds bands and codes alone (D61, RG48)
    expect(JSON.stringify(view)).not.toMatch(/https?:|@|handle|profileUrl/);
  });

  it("E02b.1-T06: each bar stands on the interval of its band served, its value written; nothing under 10 %, no remainder (M §6)", () => {
    const view = profileViewOf(fullProfileOf(null), FR_ICU);
    // D110 (D5): the main line's slide, first and alone here (the TikTok line serves no audience)
    expect(view.audiences).toEqual([
      {
        key: "instagram-1",
        code: "instagram",
        network: "network:instagram",
        countries: [
          {
            label: "country:BE",
            from: 50,
            to: 80,
            valueLabel: frCreatorProfile.preview.share["50_80"],
          },
          {
            label: "country:FR",
            from: 10,
            to: 25,
            valueLabel: frCreatorProfile.preview.share["10_25"],
          },
        ],
        mainCountry: null,
        ages: [
          {
            label: frCreatorProfile.preview.age["25_34"],
            from: 25,
            to: 50,
            valueLabel: frCreatorProfile.preview.share["25_50"],
          },
          {
            label: frCreatorProfile.preview.age["35_44"],
            from: 50,
            to: 100,
            valueLabel: frCreatorProfile.preview.share.gt_50,
          },
        ],
        gender: `${frCreatorProfile.preview.audienceGender} · ${frCreatorProfile.preview.gender.female_majority}`,
      },
    ]);
    // the other bands of the main country: ge_80 and lt_50, their intervals
    for (const [band, from, to] of [
      ["ge_80", 80, 100],
      ["lt_50", 0, 50],
    ] as const) {
      const profile = fullProfileOf(null);
      const drawn = profileViewOf(
        {
          ...profile,
          creator: { ...profile.creator, mainAudienceShareBand: band },
        },
        FR_ICU,
      );
      expect(drawn.audiences[0]?.countries[0]).toMatchObject({ from, to });
    }
    // a main country without its band is said, not drawn; nothing of the audience served: no section
    const bare = profileOf(null);
    const unbanded = profileViewOf(
      {
        ...bare,
        creator: { ...bare.creator, mainAudienceShareBand: null },
      },
      FR_ICU,
    );
    expect(unbanded.audiences).toEqual([
      {
        // no main line served: the slide keeps the creator's fields under the key of a main audience alone
        key: "primary",
        code: null,
        network: null,
        countries: [],
        mainCountry: `${frCreatorProfile.preview.mainAudience} · country:FR`,
        ages: [],
        gender: null,
      },
    ]);
    expect(
      profileViewOf(
        {
          ...bare,
          creator: { ...bare.creator, mainAudienceCountry: null },
        },
        FR_ICU,
      ).audiences,
    ).toEqual([]);
  });

  describe("D110 (ux-audience-carousel.md §9): the audience of every listed line", () => {
    const TIKTOK_AUDIENCE = {
      mainCountry: "US",
      mainShareBand: "50_80",
      genderBand: "male_majority",
      bands: [
        { dimension: "age", code: "18_24", shareBand: "gt_50" },
        { dimension: "country", code: "CA", shareBand: "10_25" },
      ],
    } as const;
    function twoLinesOf(): OpenedProfile {
      const profile = fullProfileOf(null);
      return {
        ...profile,
        creator: {
          ...profile.creator,
          networks: profile.creator.networks.map((network) =>
            network.networkCode === "tiktok"
              ? {
                  ...network,
                  audience: {
                    ...TIKTOK_AUDIENCE,
                    bands: [...TIKTOK_AUDIENCE.bands],
                  },
                }
              : network,
          ),
        },
      };
    }

    it("keeps the main line's slide first and unchanged, then each other line in the order served, through the same bars", () => {
      const before = profileViewOf(fullProfileOf(null), FR_ICU);
      const view = profileViewOf(twoLinesOf(), FR_ICU);
      expect(view.audiences[0]).toEqual(before.audiences[0]);
      expect(view.audiences.map((audience) => audience.key)).toEqual([
        "instagram-1",
        "tiktok-1",
      ]);
      expect(view.audiences[1]).toEqual({
        key: "tiktok-1",
        code: "tiktok",
        network: "network:tiktok",
        countries: [
          {
            label: "country:US",
            from: 50,
            to: 80,
            valueLabel: frCreatorProfile.preview.share["50_80"],
          },
          {
            label: "country:CA",
            from: 10,
            to: 25,
            valueLabel: frCreatorProfile.preview.share["10_25"],
          },
        ],
        mainCountry: null,
        ages: [
          {
            label: frCreatorProfile.preview.age["18_24"],
            from: 50,
            to: 100,
            valueLabel: frCreatorProfile.preview.share.gt_50,
          },
        ],
        gender: `${frCreatorProfile.preview.audienceGender} · ${frCreatorProfile.preview.gender.male_majority}`,
      });
      // the same function: the bands of the main line passed as a line give the main slide, its key aside
      const mirrored = fullProfileOf(null);
      const asLine = profileViewOf(
        {
          ...mirrored,
          creator: {
            ...mirrored.creator,
            mainAudienceCountry: null,
            mainAudienceShareBand: null,
            audienceGenderBand: null,
            audienceBands: [],
            networks: mirrored.creator.networks.map((network) =>
              network.networkCode === "tiktok"
                ? {
                    ...network,
                    audience: mirrored.creator.networks[0]?.audience ?? null,
                  }
                : network,
            ),
          },
        },
        FR_ICU,
      );
      const barsOf = (audience: ProfileAudience | undefined) =>
        audience === undefined
          ? undefined
          : {
              countries: audience.countries,
              mainCountry: audience.mainCountry,
              ages: audience.ages,
              gender: audience.gender,
            };
      expect(asLine.audiences.map((audience) => audience.key)).toEqual([
        "tiktok-1",
      ]);
      expect(barsOf(asLine.audiences[0])).toEqual(barsOf(before.audiences[0]));
    });

    it("leaves out a line without audience, keys two lines of one network apart, and holds no exact share nor identifier", () => {
      const profile = twoLinesOf();
      const [main, tiktok] = profile.creator.networks;
      if (main === undefined || tiktok === undefined) {
        throw new Error("two lines expected");
      }
      const view = profileViewOf(
        {
          ...profile,
          creator: {
            ...profile.creator,
            networks: [
              main,
              { ...tiktok, audience: null },
              tiktok,
              {
                ...tiktok,
                audience: {
                  mainCountry: null,
                  mainShareBand: null,
                  genderBand: null,
                  bands: [],
                },
              },
            ],
          },
        },
        FR_ICU,
      );
      expect(view.audiences.map((audience) => audience.key)).toEqual([
        "instagram-1",
        "tiktok-2",
      ]);
      expect(JSON.stringify(view.audiences)).not.toMatch(
        /https?:|@|handle|lineKey|sharePercent/,
      );
    });
  });

  it("E02b.1-T03, RUH-T2: the gallery, each visual its picture once read and the ground before, named by its caption, a visual not served gone and the others counted again", () => {
    const profile = profileOf(null);
    const withCaptions: OpenedProfile = {
      ...profile,
      creator: {
        ...profile.creator,
        visuals: profile.creator.visuals.map((visual, index) => ({
          ...visual,
          caption: index === 1 ? null : `Plat ${index + 1}`,
        })),
      },
    };
    const view = profileViewOf(withCaptions, FR_ICU);
    const [first, second, third] = view.card.visuals;
    const gallery = profileGalleryOf(
      view.card,
      { [first?.id ?? ""]: { contentType: "image/webp", data: "AAAA" } },
      new Set([third?.id ?? ""]),
      FR_ICU,
    );
    expect(gallery).toEqual([
      {
        src: "data:image/webp;base64,AAAA",
        alt: "Visuel 1 : Plat 1",
        caption: "Plat 1",
      },
      {
        src: PENDING_VISUAL_SRC,
        alt: frCreatorSearch.card.visual
          .replace("{n}", "2")
          .replace("{total}", "2")
          .replace("{alias}", "7K3M"),
      },
    ]);
    expect(second?.caption).toBeNull();
    for (const visual of gallery) {
      expect(visual.src.startsWith("data:")).toBe(true);
    }
  });

  it("splits the rows of the card by section, the same rows each once (creator-preview-view.ts, E02b §3)", () => {
    const view = profileViewOf(fullProfileOf("BE-BRU"), FR_ICU);
    const { summary, editorial, conditions, availability } = view.card.sections;
    expect(summary.map((row) => row.field)).toEqual([
      "primaryTopic",
      "residenceCountry",
      "publicationLanguages",
      "collaborationExperience",
      "residenceRegion",
    ]);
    expect(editorial.map((row) => row.field)).toEqual([
      "secondaryTopics",
      "tones",
      "formats",
    ]);
    expect(conditions.map((row) => row.field)).toEqual([
      "deliveryLead",
      "travelScope",
      "acceptsNonMonetary",
    ]);
    expect(availability.map((row) => row.field)).toEqual(["availability"]);
    const sectioned = [
      ...summary,
      ...editorial,
      ...conditions,
      ...availability,
    ];
    const rows = [...view.card.profile, ...view.card.offer];
    expect(sectioned).toHaveLength(rows.length);
    for (const row of rows) {
      expect(sectioned).toContainEqual(row);
    }
  });
});

describe("RUH-05: the anonymous profile, its reading and its box (E02b.1, RG41, RG51, RG55, RG103, D48)", () => {
  /** The full profile with the reasons given, the exclusivity, the usage rights and an offer served as the API serves it. */
  function readingProfileOf(): OpenedProfile {
    const base = fullProfileOf(null);
    const response = creatorSearchProfileResponseSchema.parse({
      ...base,
      creator: {
        ...base.creator,
        maxExclusivity: "le_3m",
        usageRights: [{ code: "organic_repost", inclusion: "included" }],
        acceptsNonMonetary: true,
      },
      reasons: [
        { code: "topic_match", params: { topic: "food" } },
        {
          code: "audience_country_match",
          params: { country: "BE", shareBand: "50_80" },
        },
        { code: "language_match", params: { language: "fr" } },
      ],
      vigilance: "stale_figures",
    });
    if (response.state !== "profile") {
      throw new Error("a profile was built");
    }
    return response;
  }

  it("E02b.1-T04: « Proposé car » in the order of the API (RG41), each reason its words, the precision of S18 for two of them only", () => {
    const view = profileViewOf(readingProfileOf(), FR_ICU);
    expect(view.reasonItems.map((reason) => reason.code)).toEqual([
      "topic_match",
      "audience_country_match",
      "language_match",
    ]);
    expect(view.reasonItems.map((reason) => reason.text)).toEqual(view.reasons);
    expect(view.reasonItems.map((reason) => reason.detail)).toEqual([
      frCreatorSearch.profile.reasonDetail.topic_match,
      frCreatorSearch.profile.reasonDetail.audience_country_match,
      null,
    ]);
    expect(view.vigilance).toBe(frCreatorSearch.vigilance.stale_figures);
    // no score (CA12): a share is the band served, never a computed match
    for (const reason of view.reasonItems) {
      expect(`${reason.text} ${reason.detail ?? ""}`).not.toMatch(/score/i);
    }
  });

  it("R1: a reason of topic carries its topic, whose icon it draws; a reason of badge says what INFLUXX found, dated by the badge served on its line, and nothing without one", () => {
    const view = profileViewOf(
      {
        ...readingProfileOf(),
        reasons: [
          { code: "primary_topic", params: { topic: "automotive" } },
          { code: "audience_verified", params: { network: "instagram" } },
          { code: "account_verified", params: { network: "instagram" } },
          { code: "account_verified", params: { network: "tiktok" } },
        ],
      },
      FR_ICU,
    );
    expect(view.reasonItems.map((reason) => reason.topic)).toEqual([
      "automotive",
      null,
      null,
      null,
    ]);
    expect(view.reasonItems.map((reason) => reason.detail)).toEqual([
      null,
      "Chiffres constatés par INFLUXX le date:2026-11-22, sur le tableau de bord du réseau.",
      frVerification.verif.badge.accountVerified.help,
      null,
    ]);
  });

  it("E02b.1-T04, E02b-Q10: the editorial line as chips and the terms as rows, the values of the card's rows, the exclusivity and the counterpart named, no price", () => {
    const profile = readingProfileOf();
    const view = profileViewOf(profile, EN_ICU);
    const { offer } = view;
    expect(offer?.topics).toEqual(["family"].map(EN_ICU.card.topic));
    expect(offer?.tones).toEqual([
      EN_ICU.card.text("reference.tone.inspiring"),
    ]);
    expect(offer?.formats).toEqual(
      profile.creator.formats.map(EN_ICU.card.format),
    );
    const { conditions } = view.card.sections;
    expect(offer?.conditions.map((row) => row.field)).toEqual(
      conditions.map((row) => row.field),
    );
    expect(offer?.conditions.map((row) => row.value)).toEqual(
      conditions.map((row) => row.value),
    );
    const labelOf = (field: string) =>
      offer?.conditions.find((row) => row.field === field)?.label;
    expect(labelOf("deliveryLead")).toBe(enCreatorSearch.profile.delivery);
    expect(labelOf("travelScope")).toBe(enCreatorSearch.profile.travel);
    expect(labelOf("maxExclusivity")).toBe(enCreatorSearch.profile.exclusivity);
    expect(labelOf("acceptsNonMonetary")).toBe(
      enCreatorSearch.profile.nonMonetary,
    );
    // the usage rights keep the words of their row (included, optional)
    expect(labelOf("usageRights")).toBe(
      conditions.find((row) => row.field === "usageRights")?.label,
    );
    expect(view.availability).toBe(view.card.sections.availability[0]?.value);
    const written = JSON.stringify([offer, view.availability]);
    for (const forbidden of ["€", "EUR", "$", "commission", "tarif", "price"]) {
      expect(written, forbidden).not.toContain(forbidden);
    }
  });

  it("draws no group of the offer that is not served, and no offer at all without one", () => {
    const base = profileOf(null);
    const bare = creatorSearchProfileResponseSchema.parse({
      ...base,
      creator: { ...base.creator, formats: [], availability: null },
    });
    if (bare.state !== "profile") {
      throw new Error("a profile was built");
    }
    const view = profileViewOf(bare, FR_ICU);
    // the counterpart is always served (a yes or a no): the terms stay, alone
    expect(view.offer).toEqual({
      topics: [],
      tones: [],
      formats: [],
      conditions: [
        {
          field: "acceptsNonMonetary",
          label: frCreatorSearch.profile.nonMonetary,
          value: FR_ICU.card.text("field.no"),
        },
      ],
    });
    expect(view.availability).toBeNull();
  });

  it("B Q6: names another list already read that holds the creator, never the active one, never a list not read", () => {
    const state = READY(
      [list(LIST_A, "Rentrée", 2), list(LIST_B, "Hiver", 1)],
      { [LIST_B]: ["7K3M"] },
    );
    expect(elsewhereListOf(state, LIST_A, "7K3M")?.name).toBe("Hiver");
    expect(elsewhereListOf(state, LIST_B, "7K3M")).toBeNull();
    expect(elsewhereListOf(state, LIST_A, "9ZZZ")).toBeNull();
    // the list A is not read: what it holds is not known, so nothing is said
    expect(
      elsewhereListOf(READY([list(LIST_A, "Rentrée", 2)]), null, "7K3M"),
    ).toBeNull();
    expect(elsewhereListOf(INITIAL_SELECTION, LIST_A, "7K3M")).toBeNull();
  });
});

describe("L3F-T11: the addresses of the pages and the `list` of M4 (RG65, RG51)", () => {
  const QUERY: SearchQuery = {
    filters: { F1: ["beauty"], F3: ["instagram"] },
    sort: "audience",
    campaignId: CAMPAIGN,
  };
  const PLACE: SearchPlace = { query: QUERY, page: 2, listId: LIST_A };

  it("carries the active list in the address after the campaign, never in the key of a search", () => {
    const written = addressParamsOf(QUERY, 2, LIST_A);
    expect(written).toBe(
      `?F1=beauty&F3=instagram&sort=audience&campaign=${CAMPAIGN}&list=${LIST_A}&page=2`,
    );
    const params = new URLSearchParams(written);
    expect(addressOf((name) => params.get(name) ?? undefined)).toEqual({
      query: QUERY,
      page: 2,
      listId: LIST_A,
    });
    // a list is not a criterion: the same search, whatever the list
    expect(queryKeyOf(QUERY)).toBe(addressParamsOf(QUERY));
    expect(addressParamsOf(EMPTY_QUERY, 1, LIST_A)).toBe(`?list=${LIST_A}`);
    expect(addressParamsOf(EMPTY_QUERY)).toBe("");
  });

  it("ignores a list that is no identifier, and has none when the address names none", () => {
    expect(addressOf(() => undefined).listId).toBeUndefined();
    expect(
      addressOf((name) => (name === "list" ? "not-a-uuid" : undefined)).listId,
    ).toBeUndefined();
    expect(
      addressOf((name) => (name === "list" ? "1; drop" : undefined)).listId,
    ).toBeUndefined();
  });

  it("writes the paths of the profile (alias), the way back, the request and a list, in both languages", () => {
    expect(profileHref("7K3M", "fr", PLACE)).toBe(
      `/createurs/profil/7K3M?F1=beauty&F3=instagram&sort=audience&campaign=${CAMPAIGN}&list=${LIST_A}&page=2`,
    );
    expect(profileHref("7K3M", "en", { ...PLACE, listId: null, page: 1 })).toBe(
      `/creators/profile/7K3M?F1=beauty&F3=instagram&sort=audience&campaign=${CAMPAIGN}`,
    );
    expect(searchHref("en", PLACE)).toBe(
      `/creators?F1=beauty&F3=instagram&sort=audience&campaign=${CAMPAIGN}&list=${LIST_A}&page=2`,
    );
    // the request takes the criteria and the campaign back, from the first page
    expect(requestHref("fr", PLACE)).toBe(
      `/createurs/demande-de-selection?F1=beauty&F3=instagram&sort=audience&campaign=${CAMPAIGN}&list=${LIST_A}`,
    );
    expect(
      requestHref("fr", { query: EMPTY_QUERY, page: 1, listId: null }),
    ).toBe("/createurs/demande-de-selection");
    expect(shortlistHref("fr", LIST_A)).toBe(`/createurs/selections/${LIST_A}`);
    expect(shortlistHref("en", LIST_A)).toBe(`/creators/selections/${LIST_A}`);
  });
});

describe("L3F-T11: the words of the profile, the lists and the request (D45, D46, D48, D78, RG55)", () => {
  const GROUPS = [
    "shortlist",
    "panel",
    "profile",
    "lists",
    "list",
    "selectionRequest",
  ] as const;

  function texts(node: unknown, path = ""): [string, string][] {
    if (typeof node === "string") {
      return [[path, node]];
    }
    return Object.entries(node as Record<string, unknown>).flatMap(
      ([key, value]) => texts(value, path === "" ? key : `${path}.${key}`),
    );
  }

  it("has the same keys in both languages, every text non-empty", () => {
    for (const group of GROUPS) {
      const fr = texts(frCreatorSearch[group], group);
      const en = texts(enCreatorSearch[group], group);
      expect(
        fr.map(([key]) => key),
        group,
      ).toEqual(en.map(([key]) => key));
      for (const [key, text] of [...fr, ...en]) {
        expect(text.trim(), key).not.toBe("");
      }
    }
  });

  it("names no amount, tariff, currency nor commission and promises no contact or result", () => {
    const forbidden =
      /€|\$|\b(?:EUR|USD)\b|commission|tarif|\bprix\b|\bprice\b|budget|rate card|garantie?\b|vous contactera|will contact|guaranteed/i;
    for (const group of GROUPS) {
      for (const text of [frCreatorSearch[group], enCreatorSearch[group]]) {
        for (const [key, value] of texts(text, group)) {
          // « pas un nombre de profils garanti » and « no creator is told » deny a promise: the denial is the only mention
          if (key === "selectionRequest.sent.note") {
            expect(value).toMatch(/pas un nombre|not a guaranteed/);
            continue;
          }
          expect(value, key).not.toMatch(forbidden);
        }
      }
    }
  });

  it("asks for no e-mail nor telephone in the free message, and says to give none", () => {
    expect(frCreatorSearch.selectionRequest.messageHelp).toMatch(
      /ni e-mail ni téléphone/,
    );
    expect(enCreatorSearch.selectionRequest.messageHelp).toMatch(
      /no e-mail or phone/,
    );
    for (const text of [
      frCreatorSearch.selectionRequest.message,
      enCreatorSearch.selectionRequest.message,
    ]) {
      expect(text).not.toMatch(/mail|téléphone|phone|contact/i);
    }
  });
});

describe("RUH-06: the rows of « Mes sélections » (E09.1-S10, S12)", () => {
  const NOW = new Date("2026-12-10T15:00:00.000Z");
  const ZONE = "Europe/Paris";
  const added = (iso: string | null, locale: "fr" | "en" = "fr") =>
    lastAddedOf(iso, NOW, locale, ZONE);

  it("says nothing of a list that counts no creator: the line is left out, never a date of modification", () => {
    expect(added(null)).toBeNull();
  });

  it("says just now, today, yesterday by the reader's days, then a short date without the year of the year", () => {
    expect(added("2026-12-10T14:58:00.000Z")).toEqual({
      when: "now",
      date: "",
    });
    // a clock a little behind the base's is still « à l'instant »
    expect(added("2026-12-10T15:03:00.000Z")).toEqual({
      when: "now",
      date: "",
    });
    expect(added("2026-12-10T08:00:00.000Z")).toEqual({
      when: "today",
      date: "",
    });
    expect(added("2026-12-09T23:30:00.000Z")).toEqual({
      when: "today",
      date: "",
    });
    expect(added("2026-12-09T20:00:00.000Z")).toEqual({
      when: "yesterday",
      date: "",
    });
    expect(added("2026-11-12T10:00:00.000Z")).toEqual({
      when: "other",
      date: "12 nov.",
    });
    expect(added("2026-11-12T10:00:00.000Z", "en")).toEqual({
      when: "other",
      date: "Nov 12",
    });
  });

  it("adds the year to a date of another year, and counts the days in the reader's zone, not in UTC", () => {
    expect(added("2025-11-12T10:00:00.000Z")?.date).toBe("12 nov. 2025");
    // 23:30 UTC on the 9th is 00:30 on the 10th in Paris: today, though UTC says yesterday
    expect(added("2026-12-09T23:30:00.000Z")?.when).toBe("today");
    expect(
      lastAddedOf("2026-12-09T23:30:00.000Z", NOW, "fr", "UTC")?.when,
    ).toBe("yesterday");
  });

  it("writes the line in both languages from the one message, the date only for the other days", () => {
    for (const [messages, expected] of [
      [
        frCreatorSearch,
        [
          "Dernier ajout à l'instant",
          "Dernier ajout hier",
          "Dernier ajout le 12 nov.",
        ],
      ],
      [
        enCreatorSearch,
        ["Last added just now", "Last added yesterday", "Last added on Nov 12"],
      ],
    ] as const) {
      const locale = messages === frCreatorSearch ? "fr" : "en";
      const t = createTranslator({
        locale,
        messages: { lists: messages.lists },
      });
      expect(
        [
          added("2026-12-10T14:59:00.000Z", locale),
          added("2026-12-09T20:00:00.000Z", locale),
          added("2026-11-12T10:00:00.000Z", locale),
        ].map((line) => t("lists.lastAdded", line ?? {})),
      ).toEqual(expected);
    }
  });

  const VISUAL_A = "11111111-1111-4111-8111-111111111111";
  const VISUAL_B = "22222222-2222-4222-8222-222222222222";
  const VISUAL_C = "33333333-3333-4333-8333-333333333333";
  const withVisuals = (ids: readonly string[]): ShortlistSummary => ({
    ...list("l1", "Winter", ids.length),
    visuals: ids.map((visualId, index) => ({
      alias: `AL${index}XYZ`,
      visualId,
    })),
  });

  it("reads the visuals the lists came with, once each, and no other", () => {
    expect(
      listVisualRefsOf([
        withVisuals([VISUAL_A, VISUAL_B]),
        list("l2", "Empty", 0),
      ]),
    ).toEqual([
      { alias: "AL0XYZ", visualId: VISUAL_A },
      { alias: "AL1XYZ", visualId: VISUAL_B },
    ]);
    expect(listVisualRefsOf([])).toEqual([]);
  });

  it("draws the thumbnails in order: a picture once read, its ground before, nothing for one that did not come", () => {
    const winter = withVisuals([VISUAL_A, VISUAL_B, VISUAL_C]);
    const images = { [VISUAL_A]: { contentType: "image/webp", data: "AAAA" } };
    expect(listThumbsOf(winter, images, new Set([VISUAL_C]))).toEqual([
      { id: VISUAL_A, src: "data:image/webp;base64,AAAA" },
      { id: VISUAL_B },
    ]);
    expect(listThumbsOf(list("l2", "Empty", 0), {}, new Set())).toEqual([]);
  });

  it("gives a thumbnail an opaque identifier and nothing of the creator (RUH-T2)", () => {
    const thumbs = listThumbsOf(withVisuals([VISUAL_A]), {}, new Set());
    expect(JSON.stringify(thumbs)).not.toMatch(/AL0XYZ/);
  });
});
