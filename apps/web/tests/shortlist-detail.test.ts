// One list of the brand as its page draws it (E09.2; docs/mvp/10 RG47, RG49, RG63; 17 §7.1; jalons/ruh line 07, M §4, A §6,
// B §4; RUH-T2, RUH-T3): the card of a creator of a list, the row of the comparison table (every cell a field served, null
// for a value not served), the note saved as it is typed (the pure transitions: one send at a time, nothing lost, nothing
// sent twice for one pause, nothing retried alone), the campaign a list names. Pure functions, no browser.
import {
  shortlistItemSchema,
  type ShortlistItem,
} from "@influx/contracts/shortlists";
import { describe, expect, it } from "vitest";
import type { PreviewLabels } from "@/components/creator-profile/creator-preview-view";
import {
  PENDING_VISUAL_SRC,
  type SearchLabels,
} from "@/components/creator-search/creator-search-view";
import {
  initialNoteState,
  isDirty,
  mayAutosave,
  NOTE_AUTOSAVE_DELAY_MS,
  noteAutosaveReducer,
  noteStatusOf,
  type NoteAutosaveState,
} from "@/components/creator-search/note-autosave";
import {
  comparisonRowOf,
  itemCardViewOf,
  itemMediaOf,
} from "@/components/creator-search/shortlist-detail-view";
import {
  campaignTitleOf,
  detailReducer,
  INITIAL_DETAIL,
} from "@/components/creator-search/shortlists-view";
import enCreatorProfile from "@/locales/en/creator-profile.json";
import enCreatorSearch from "@/locales/en/creator-search.json";
import enVerification from "@/locales/en/verification.json";
import frCreatorProfile from "@/locales/fr/creator-profile.json";
import frCreatorSearch from "@/locales/fr/creator-search.json";
import frVerification from "@/locales/fr/verification.json";

type Json = { [key: string]: Json | string };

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
  const said =
    (read: (key: string) => string | null) =>
    (key: string, values?: Record<string, string | number>) => {
      const found = read(key);
      if (found === null) {
        throw new Error(`missing text: ${key}`);
      }
      return fill(found, values);
    };
  const card: PreviewLabels = {
    text: said(readProfile),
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
    text: said(readSearch),
    verification: said(readVerification),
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

const VISUAL = "11111111-aaaa-4aaa-8aaa-111111111111";
const VISUAL_2 = "22222222-aaaa-4aaa-8aaa-222222222222";

const MAIN_LINE = {
  networkCode: "instagram",
  isPrimary: true,
  audienceBand: "micro",
  reachBand: null,
  publicationFrequency: "weekly",
  commentBand: "10_49",
  engagementBand: null,
  figuresSource: "declared",
  figuresMeasuredAt: "2026-11-01T10:00:00.000Z",
  badges: [
    { level: "account_verified", since: "2026-10-01T10:00:00.000Z" },
    { level: "audience_verified", since: "2026-11-02T10:00:00.000Z" },
  ],
};

function itemOf(
  alias: string,
  extra: Record<string, unknown> = {},
  networks: unknown[] = [MAIN_LINE],
  note: string | null = null,
): ShortlistItem {
  return shortlistItemSchema.parse({
    creator: {
      alias,
      headline: "Cuisine végétale de saison",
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
      formats: [],
      usageRights: [],
      deliveryLead: null,
      maxExclusivity: null,
      acceptsNonMonetary: false,
      availability: "lt_1m",
      firstPublishedMonth: "2026-11",
      networks,
      visuals: [
        { id: VISUAL, order: 1, caption: null },
        { id: VISUAL_2, order: 2, caption: null },
      ],
      ...extra,
    },
    note,
    addedAt: "2026-12-01T10:00:00.000Z",
  });
}

describe("RUH-07: the card of a creator of a list (C31 shortlist, M §3, M §4)", () => {
  it("is the card of the search without its reasons and without a note of vigilance, which a list does not serve", () => {
    const view = itemCardViewOf(itemOf("93JMS4"), FR);
    expect(view.name).toBe("Profil 93JMS4");
    expect(view.headline).toBe("Cuisine végétale de saison");
    expect(view.context).toBe("topic:food · country:FR");
    expect(view.reasons).toEqual([]);
    expect(view.vigilance).toBeNull();
    // the label of the photo is the availability served, never « Profil récent » (the list does not serve the vigilance)
    expect(view.label).toEqual({
      text: frCreatorProfile.offer.availability.lt_1m,
      tone: "light",
    });
  });

  it("names the main line with its tranche and its dated badge, in both languages", () => {
    const fr = itemCardViewOf(itemOf("93JMS4"), FR);
    // Replaced (jalons/ruh R1, recette constat 2, the mockups): the short band reads « 10–50 k ».
    expect(fr.network?.text).toBe("network:instagram · 10–50 k abonnés");
    expect(fr.network?.figures).toBe(
      "Déclarés par le créateur · chiffres au date:2026-11-01",
    );
    expect(fr.verified).toBe(
      "Audience vérifiée — network:instagram, le date:2026-11-02",
    );
    const en = itemCardViewOf(itemOf("93JMS4"), EN);
    expect(en.network?.text).toBe("network:instagram · 10K–50K followers");
    expect(en.verified).toBe(
      "Audience verified — network:instagram, on date:2026-11-02",
    );
  });

  it("holds one visual: its picture once read, its ground before, none when it did not come", () => {
    const item = itemOf("93JMS4");
    const images = { [VISUAL]: { contentType: "image/webp", data: "AAAA" } };
    expect(itemMediaOf(item, images, new Set())).toEqual([
      { src: "data:image/webp;base64,AAAA", alt: "" },
    ]);
    expect(itemMediaOf(item, {}, new Set())).toEqual([
      { src: PENDING_VISUAL_SRC, alt: "" },
    ]);
    expect(itemMediaOf(item, images, new Set([VISUAL]))).toEqual([]);
    expect(itemMediaOf(itemOf("A", { visuals: [] }), {}, new Set())).toEqual(
      [],
    );
  });
});

describe("RUH-07: the row of the comparison table (C54, B §4, M §4)", () => {
  const images = { [VISUAL]: { contentType: "image/webp", data: "AAAA" } };

  it("says each cell from a field served: the main line, the band with its source and date once, the rhythm, the comments, the country, the topic, the note", () => {
    const row = comparisonRowOf(
      itemOf("93JMS4", {}, [MAIN_LINE], "Ton juste."),
      FR,
      images,
      new Set(),
    );
    expect(row).toEqual({
      alias: "93JMS4",
      name: "Profil 93JMS4",
      picture: { src: "data:image/webp;base64,AAAA" },
      network: {
        name: "network:instagram",
        badge: "Audience vérifiée — network:instagram, le date:2026-11-02",
      },
      followers: {
        // Replaced (jalons/ruh R1, recette constat 2): « 10–50 k ».
        band: "10–50 k",
        figures: "Déclarés par le créateur · chiffres au date:2026-11-01",
      },
      rhythm: "Hebdomadaire",
      comments: `${frCreatorProfile.reference.comment_band["10_49"]} / publ.`,
      country: "country:FR",
      topic: "topic:food",
      note: "Ton juste.",
    });
  });

  it("dates the badge by the badge, never the figures, and writes the band in English too", () => {
    const row = comparisonRowOf(itemOf("93JMS4"), EN, images, new Set());
    expect(row.network?.badge).toBe(
      "Audience verified — network:instagram, on date:2026-11-02",
    );
    expect(row.followers?.band).toBe("10K–50K");
    expect(row.comments).toBe(
      `${enCreatorProfile.reference.comment_band["10_49"]} / post`,
    );
  });

  it("leaves null what is not served, never a guess: no main line, no band, no rhythm, no comments, no country, no topic", () => {
    const bare = comparisonRowOf(
      itemOf("93JMS4", { mainAudienceCountry: null, primaryTopic: null }, []),
      FR,
      {},
      new Set(),
    );
    expect(bare).toMatchObject({
      network: null,
      followers: null,
      rhythm: null,
      comments: null,
      country: null,
      topic: null,
      note: null,
    });
    const partial = comparisonRowOf(
      itemOf("93JMS4", {}, [
        {
          ...MAIN_LINE,
          audienceBand: null,
          publicationFrequency: null,
          commentBand: null,
          badges: [],
          figuresMeasuredAt: null,
        },
      ]),
      FR,
      {},
      new Set(),
    );
    expect(partial.network).toEqual({ name: "network:instagram", badge: null });
    expect(partial.followers).toBeNull();
    expect(partial.rhythm).toBeNull();
    expect(partial.comments).toBeNull();
  });

  it("says the figures undated when the line has no date (RG49), once", () => {
    const row = comparisonRowOf(
      itemOf("93JMS4", {}, [{ ...MAIN_LINE, figuresMeasuredAt: null }]),
      FR,
      images,
      new Set(),
    );
    expect(row.followers?.figures).toBe(
      "Déclarés par le créateur · chiffres non datés",
    );
  });

  it("draws the picture as its ground before it is read and none for a visual that did not come", () => {
    expect(comparisonRowOf(itemOf("A"), FR, {}, new Set()).picture).toEqual({});
    expect(
      comparisonRowOf(itemOf("A"), FR, images, new Set([VISUAL])).picture,
    ).toBeNull();
  });

  it("carries nothing a brand must not read: no residence, no bio, no handle, only the alias as the one name (RUH-T2)", () => {
    const row = comparisonRowOf(
      itemOf("93JMS4", {
        bio: "Une longue présentation",
        residenceCountry: "BE",
      }),
      FR,
      images,
      new Set(),
    );
    const text = JSON.stringify(row);
    expect(text).not.toContain("présentation");
    expect(text).not.toContain("BE");
    expect(Object.keys(row).sort()).toEqual(
      [
        "alias",
        "comments",
        "country",
        "followers",
        "name",
        "network",
        "note",
        "picture",
        "rhythm",
        "topic",
      ].sort(),
    );
  });
});

describe("RUH-07: the note saved as it is typed (A §6, B §4, D60)", () => {
  const AT = new Date("2026-12-10T10:00:00.000Z");
  const fresh = (note: string | null = null) => initialNoteState(note);
  const typed = (state: NoteAutosaveState, text: string) =>
    noteAutosaveReducer(state, { type: "typed", text });

  it("waits 600 ms after the last key", () => {
    expect(NOTE_AUTOSAVE_DELAY_MS).toBe(600);
  });

  it("has nothing to send before a gesture, and nothing for a text equal to the note held (a blank one is none, a trailing space is nothing)", () => {
    const state = fresh("Ton juste.");
    expect(isDirty(state)).toBe(false);
    expect(mayAutosave(state)).toBe(false);
    expect(isDirty(typed(state, "Ton juste.  "))).toBe(false);
    expect(isDirty(typed(fresh(null), "   "))).toBe(false);
    expect(isDirty(typed(state, "   "))).toBe(true);
    expect(noteStatusOf(state)).toBe("idle");
  });

  it("sends a typed text once at a time: while one is in flight nothing leaves, and the answer saves what was sent", () => {
    let state = typed(fresh(), "À rappeler");
    expect(mayAutosave(state)).toBe(true);
    expect(noteStatusOf(state)).toBe("saving");
    state = noteAutosaveReducer(state, { type: "started" });
    expect(state.sending).toBe(true);
    expect(mayAutosave(state)).toBe(false);
    // typing on while it is in flight keeps the text and waits for the answer
    state = typed(state, "À rappeler en septembre");
    expect(state.text).toBe("À rappeler en septembre");
    expect(mayAutosave(state)).toBe(false);
    state = noteAutosaveReducer(state, {
      type: "done",
      note: "À rappeler",
      at: AT,
    });
    expect(state.saved).toBe("À rappeler");
    expect(state.text).toBe("À rappeler en septembre");
    // what was typed since is still to send: one more send, after one more pause
    expect(mayAutosave(state)).toBe(true);
    state = noteAutosaveReducer(state, {
      type: "done",
      note: "À rappeler en septembre",
      at: AT,
    });
    expect(mayAutosave(state)).toBe(false);
    expect(noteStatusOf(state)).toBe("saved");
    expect(state.savedAt).toBe(AT);
  });

  it("keeps the text after a failure and retries nothing alone: only a new key or « Réessayer » lets it go again", () => {
    let state = noteAutosaveReducer(
      noteAutosaveReducer(typed(fresh(), "Ma note"), { type: "started" }),
      { type: "failed", failure: "rate_limited" },
    );
    expect(state.text).toBe("Ma note");
    expect(state.failure).toBe("rate_limited");
    expect(noteStatusOf(state)).toBe("failed");
    expect(mayAutosave(state)).toBe(false);
    // « Réessayer » clears the refusal and the text goes again
    const retried = noteAutosaveReducer(state, { type: "retry" });
    expect(retried.text).toBe("Ma note");
    expect(mayAutosave(retried)).toBe(true);
    // a new key is a new gesture
    state = typed(state, "Ma note.");
    expect(state.failure).toBeNull();
    expect(mayAutosave(state)).toBe(true);
  });

  it("clears the note with a blank text (none), sent once", () => {
    const state = typed(fresh("Ton juste."), "");
    expect(isDirty(state)).toBe(true);
    const done = noteAutosaveReducer(state, {
      type: "done",
      note: null,
      at: AT,
    });
    expect(done.saved).toBeNull();
    expect(mayAutosave(done)).toBe(false);
  });

  it("sends nothing for a text the base would refuse as too long", () => {
    expect(mayAutosave(typed(fresh(), "x".repeat(501)))).toBe(false);
    expect(mayAutosave(typed(fresh(), "x".repeat(500)))).toBe(true);
  });
});

describe("RUH-07: the page of a list (E09.2)", () => {
  it("goes back to loading for « Réessayer », then reads the list again", () => {
    expect(detailReducer({ phase: "failed" }, { type: "loading" })).toEqual(
      INITIAL_DETAIL,
    );
  });

  it("names the campaign of a list as the brand's, or « une de vos campagnes » while they are not read or when it is not among them", () => {
    const campaigns = {
      phase: "ready" as const,
      value: [
        { id: "c1", title: "Rentrée 2026" },
        { id: "c2", title: null },
      ],
    };
    expect(campaignTitleOf("c1", campaigns, "other", "untitled")).toBe(
      "Rentrée 2026",
    );
    expect(campaignTitleOf("c2", campaigns, "other", "untitled")).toBe(
      "untitled",
    );
    expect(campaignTitleOf("c3", campaigns, "other", "untitled")).toBe("other");
    expect(
      campaignTitleOf("c1", { phase: "loading" }, "other", "untitled"),
    ).toBe("other");
  });
});
