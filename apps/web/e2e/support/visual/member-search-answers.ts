// The answers of the brand's creator search, anonymous profile and selections as the mockups type them (RUL-02:
// proto-recherche.html, proto-profil-anonyme.html, proto-selections.html), so that each state is compared on the same
// content whatever the shared local database holds (05 §4): the search answers the eight cards of the mockup or a state
// without a list, the profile answers 93JMS4, the lists answer « Ma sélection » (three creators), « Sélection hiver »
// and the two lists of « Mes sélections ». The bytes of a visual are one pixel (the photos are masked on both sides,
// 05 §3). Nothing is an amount, a rate or a score (D11, D48, D78), no creator is named (D45, D46).
import type { Page, Route } from "@playwright/test";
import type { CampaignListResponse } from "@influx/contracts/campaign";
import type { CreatorSearchResponse } from "@influx/contracts/creator-search";
import type { CreatorSearchProfileResponse } from "@influx/contracts/creator-search-profile";
import type {
  ShortlistReadResponse,
  ShortlistSummary,
  ShortlistsResponse,
} from "@influx/contracts/shortlists";
import {
  cardOf,
  fixedId,
  PIXEL_WEBP,
  profileAfterOf,
  profileOf,
  projectionOf,
  SEARCH_CREATORS,
  SELECTION_CREATORS,
  visualIdsOf,
} from "./member-creators";
import { SETTLE_DELAY_MS } from "./neutralize";

export type SearchState = "resultats" | "chargement" | "vide";
export type ProfileState = "profil" | "ajoute" | "galerie";
export type SelectionsState =
  | "liste"
  | "liste-vide"
  | "selection"
  | "tableau"
  | "demande"
  | "demande-envoyee";

/** The lists of the brand and the campaigns they refer to, by fixed identifier. */
export const MY_LIST_ID = fixedId(1, 1);
export const WINTER_LIST_ID = fixedId(1, 2);
export const LAUNCH_LIST_ID = fixedId(1, 3);
export const SPRING_LIST_ID = fixedId(1, 4);
const WINTER_CAMPAIGN_ID = fixedId(2, 1);
const SOLAR_CAMPAIGN_ID = fixedId(2, 2);

const WINTER_TITLE = "Routine éclat d'hiver : sérum à la vitamine C";
const IN_THE_DAY = "2026-11-24T08:00:00.000Z";

const DAY = 86_400_000;
const instantBefore = (days: number): string =>
  new Date(Date.parse(IN_THE_DAY) - days * DAY).toISOString();

function summary(
  id: string,
  name: string,
  count: number,
  extra: Partial<ShortlistSummary> = {},
): ShortlistSummary {
  return {
    id,
    name,
    campaignId: null,
    count,
    createdAt: instantBefore(3),
    lastAddedAt: instantBefore(1),
    visuals: [],
    ...extra,
  };
}

function thumbnailsOf(aliases: readonly string[]): ShortlistSummary["visuals"] {
  return aliases.slice(0, 3).map((alias) => ({
    alias,
    visualId: visualIdsOf(alias)[0] as string,
  }));
}

/** The lists of the search and of the profile: « Ma sélection » (three creators) and « Sélection hiver » (four). */
function pickerLists(profileHeld: boolean): ShortlistSummary[] {
  return [
    summary(MY_LIST_ID, "Ma sélection", profileHeld ? 3 : 2),
    summary(WINTER_LIST_ID, "Sélection hiver", 4, {
      createdAt: instantBefore(8),
    }),
  ];
}

/** The two lists of « Mes sélections » (the third of the mockup is the team's, not served: E09-Q3). */
function listsOfTheBrand(): ShortlistSummary[] {
  return [
    summary(LAUNCH_LIST_ID, "Lancement sérum — Belgique", 5, {
      campaignId: WINTER_CAMPAIGN_ID,
      lastAddedAt: instantBefore(1),
      visuals: thumbnailsOf(["93JMS4", "78366N", "HN287L"]),
    }),
    summary(SPRING_LIST_ID, "Idées printemps", 2, {
      createdAt: "2026-11-12T08:00:00.000Z",
      lastAddedAt: "2026-11-12T08:00:00.000Z",
      visuals: thumbnailsOf(["K4TR9P", "2WQ8ZD"]),
    }),
  ];
}

/** The campaigns a brand may link a list to (proto-selections.html: the winter one and the solar one). */
function campaigns(): CampaignListResponse {
  const base = {
    createdAt: instantBefore(30),
    updatedAt: instantBefore(2),
    submittedAt: instantBefore(20),
    applicationsCloseOn: null,
    startsOn: null,
    endsOn: null,
    refusal: null,
    missingCount: null,
  } as const;
  return {
    campaigns: [
      {
        id: WINTER_CAMPAIGN_ID,
        title: WINTER_TITLE,
        status: "published",
        ...base,
      },
      {
        id: SOLAR_CAMPAIGN_ID,
        title: "Collection solaire 2027",
        status: "published",
        ...base,
      },
    ],
  };
}

const lastSegment = (route: Route): string =>
  new URL(route.request().url()).pathname.split("/").at(-1) ?? "";

/** The bytes of every visual asked for, the same pixel. */
async function answerVisuals(page: Page): Promise<void> {
  await page.route(
    /\/api\/v1\/creator-search\/profiles\/[^/]+\/visuals\/[^/]+$/,
    (route) => route.fulfill({ json: PIXEL_WEBP }),
  );
}

/** The lists the page reads, and the creators of the one it shows. */
async function answerLists(
  page: Page,
  options: {
    lists: readonly ShortlistSummary[];
    items: Readonly<
      Record<string, ShortlistReadResponse & { state: "shortlist" }>
    >;
  },
): Promise<void> {
  await page.route(/\/api\/v1\/me\/shortlists(\/[^/]+)?$/, (route) => {
    if (route.request().method() !== "GET") {
      return route.fallback();
    }
    const id = lastSegment(route);
    const read = options.items[id];
    if (read !== undefined) {
      return route.fulfill({ json: read });
    }
    const answer: ShortlistsResponse = {
      state: "shortlists",
      shortlists: [...options.lists],
    };
    return route.fulfill({ json: answer });
  });
}

function itemsOf(
  list: ShortlistSummary,
  creators: readonly (Parameters<typeof projectionOf>[0] & {
    note?: string | null;
  })[],
): ShortlistReadResponse & { state: "shortlist" } {
  return {
    state: "shortlist",
    shortlist: list,
    items: creators.map((creator, index) => ({
      creator: projectionOf(creator),
      note: creator.note ?? null,
      addedAt: instantBefore(index + 1),
    })),
  };
}

async function settle(page: Page, ready: string): Promise<void> {
  await page.locator(ready).first().waitFor();
  await page.clock.runFor(SETTLE_DELAY_MS);
  await page.evaluate(() => document.fonts.ready);
  await page.clock.runFor(SETTLE_DELAY_MS);
}

/** The search of the brand in a state of proto-recherche.html, its selection « Ma sélection » of three creators. */
export async function showMockupSearch(
  page: Page,
  state: SearchState,
): Promise<void> {
  const held = SEARCH_CREATORS.filter((creator) => creator.held === true);
  const members = [...held, SEARCH_CREATORS[3], SEARCH_CREATORS[5]].filter(
    (creator): creator is NonNullable<typeof creator> => creator !== undefined,
  );
  const list = summary(MY_LIST_ID, "Ma sélection", 3);
  await answerLists(page, {
    lists: [list, ...pickerLists(false).slice(1)],
    items: { [MY_LIST_ID]: itemsOf(list, members) },
  });
  await answerVisuals(page);
  await page.route(/\/api\/v1\/creator-search$/, async (route) => {
    if (state === "chargement") {
      // The search never answers: the skeletons stay.
      return;
    }
    const answer: CreatorSearchResponse =
      state === "vide"
        ? { state: "too_narrow" }
        : {
            state: "results",
            countBand: "10_24",
            page: 1,
            pageCount: 2,
            nextPage: 2,
            capReached: false,
            cards: SEARCH_CREATORS.map(cardOf),
          };
    await route.fulfill({ json: answer });
  });
  await page.route(/\/api\/v1\/me\/campaigns$/, (route) =>
    route.fulfill({ json: campaigns() }),
  );
  await page.reload();
  await settle(
    page,
    state === "resultats"
      ? "[data-search-card]"
      : state === "vide"
        ? '[data-state="too_narrow"]'
        : '[data-state="loading"]',
  );
}

/** The anonymous profile 93JMS4 of proto-profil-anonyme.html, held or not by « Ma sélection », its gallery open or not. */
export async function showMockupProfile(
  page: Page,
  state: ProfileState,
): Promise<void> {
  const held = state === "ajoute";
  const list = summary(MY_LIST_ID, "Ma sélection", held ? 3 : 2);
  const others = [SEARCH_CREATORS[1], SEARCH_CREATORS[3]];
  const members = held ? [SEARCH_CREATORS[0], ...others] : others;
  await answerLists(page, {
    lists: [list, ...pickerLists(held).slice(1)],
    items: {
      [MY_LIST_ID]: itemsOf(
        list,
        members.filter(
          (creator): creator is NonNullable<typeof creator> =>
            creator !== undefined,
        ),
      ),
    },
  });
  await answerVisuals(page);
  await page.route(/\/api\/v1\/creator-search\/profiles\/[^/]+$/, (route) => {
    const answer: CreatorSearchProfileResponse = {
      state: "profile",
      creator: profileOf(6),
      residenceRegion: null,
      reasons: [
        { code: "primary_topic", params: { topic: "food" } },
        {
          code: "audience_country_match",
          params: { country: "BE", shareBand: "lt_50" },
        },
        { code: "audience_verified", params: { network: "instagram" } },
      ],
      vigilance: null,
      // SAH 07: no score computed, so the compared page holds no section « Scores INFLUXX »
      scores: { networks: [], composite: null },
    };
    return route.fulfill({ json: answer });
  });
  await page.reload();
  await settle(page, "h1");
  if (state === "galerie") {
    await page.getByRole("button", { name: /Afficher les 6 visuels/ }).click();
    await page.locator("dialog[open]").waitFor();
    await page.clock.runFor(SETTLE_DELAY_MS);
    await page.evaluate(() => document.fonts.ready);
  }
}

/** « Mes sélections » and « Ma sélection » of proto-selections.html in a state. */
export async function showMockupSelections(
  page: Page,
  state: SelectionsState,
): Promise<void> {
  const lists = state === "liste-vide" ? [] : listsOfTheBrand();
  const launch = listsOfTheBrand()[0] as ShortlistSummary;
  await answerLists(page, {
    lists,
    items: { [LAUNCH_LIST_ID]: itemsOf(launch, SELECTION_CREATORS) },
  });
  await answerVisuals(page);
  await page.route(/\/api\/v1\/me\/campaigns$/, (route) =>
    route.fulfill({ json: campaigns() }),
  );
  await page.reload();
  await settle(page, "h1");
}

export type PreviewState = "avant" | "apres" | "non-publie" | "sans-visuel";

/**
 * The preview « Ce que voit une marque » of proto-apercu.html (E15.1): the profile 93JMS4 with its six visuals and the
 * exact figures of the tab « après », published except in `non-publie`, without a visual in `sans-visuel`. The tab is
 * a gesture of the page, as the mockup's address is.
 */
export async function showMockupPreview(
  page: Page,
  state: PreviewState,
): Promise<void> {
  const visuals = state === "sans-visuel" ? 0 : 6;
  await page.route(/\/api\/v1\/me\/creator-profile\/preview$/, (route) =>
    route.fulfill({
      json: {
        published: state !== "non-publie",
        before: profileOf(visuals),
        after: profileAfterOf(visuals),
      },
    }),
  );
  await page.route(
    /\/api\/v1\/me\/creator-profile\/portfolio\/[^/]+\/image$/,
    (route) => route.fulfill({ json: PIXEL_WEBP }),
  );
  await page.reload();
  await settle(page, "[data-preview-tabs]");
  if (state === "apres") {
    await page.locator('[data-preview-tab="after"]').click();
    await page.locator('[data-preview-panel="after"]').waitFor();
    await page.clock.runFor(SETTLE_DELAY_MS);
    await page.evaluate(() => document.fonts.ready);
  }
}
