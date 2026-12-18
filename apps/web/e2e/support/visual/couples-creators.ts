// RUL-02: the couples of the brand's creator screens against their mockups, proto-recherche.html (E02.1),
// proto-profil-anonyme.html (E02b.1), proto-selections.html (E09.1 to E09.3) and the preview of the creator,
// proto-apercu.html (E15.1): each state signed in by a loader of support/recette.ts, then answered with the
// content the mockup types (member-search-answers.ts), so that N1 to N3 read the same creators whatever the shared
// local database holds (05 §4). The photos are masked on both sides (05 §3). A couple shows no identity, no e-mail,
// no account address and no amount (D45, D46, D78). A difference is submitted, never corrected here
// (app-deviations-rul.ts).
import type { Page } from "@playwright/test";
import {
  LAUNCH_LIST_ID,
  showMockupPreview,
  showMockupProfile,
  showMockupSearch,
  showMockupSelections,
  type PreviewState,
  type ProfileState,
  type SearchState,
} from "./member-search-answers";
import { MOCKUP_INSTANT, SETTLE_DELAY_MS } from "./neutralize";
import type { VisualCouple } from "./couples";

const P = "[data-member-main] > div";

/** The addresses of the links. */
const LINK_VARIABLES = [/(?<=\/url: ).+/];

const PHOTO_MASK = {
  kind: "photo",
  mockup: ".ph",
  app: "[data-photo-card] > div:first-child",
} as const;

async function settled(page: Page): Promise<void> {
  await page.clock.runFor(SETTLE_DELAY_MS);
  await page.evaluate(() => document.fonts.ready);
  await page.clock.runFor(SETTLE_DELAY_MS);
}

// ---- E02.1: the search -------------------------------------------------------------------------------------------

function searchCouple(state: SearchState): VisualCouple {
  const results = state === "resultats";
  return {
    id: `E02.1:${state}`,
    mockup: { file: "proto-recherche.html", state },
    app: {
      front: "web",
      path:
        state === "vide"
          ? "/fr/createurs?F6=BE&F6s=ge_80"
          : "/fr/createurs?F6=BE",
      load: { space: "brand", options: {} },
      ready: `${P} h1`,
      prepare: (page) => showMockupSearch(page, state),
    },
    structure: { mockup: ".m-page", app: P },
    parts: [],
    matrix: [
      { name: "E02.1-S01", mockup: ".t-page", app: `${P} h1` },
      { name: "E02.1-S02", mockup: ".page-head .go", app: `${P} > header a` },
      {
        name: "E02.1-S03",
        mockup: ".fbar",
        app: `${P} [role="group"][aria-label="Critères de recherche"]`,
      },
      ...(state === "vide"
        ? [
            {
              name: "E02.1-S32",
              mockup: ".empty-state",
              app: '[data-state="too_narrow"]',
            },
            {
              name: "E02.1-S33",
              mockup: ".empty-state .btn--secondary",
              app: "[data-widen]",
            },
          ]
        : [
            { name: "E02.1-S12", mockup: "#r-band", app: "[data-count-band]" },
            {
              name: "E02.1-S16",
              mockup: ".selmini",
              app: "[data-selection-link]",
            },
          ]),
      ...(results
        ? [
            {
              name: "E02.1-S17",
              mockup: "#grid .pc",
              app: "[data-search-card] article",
            },
            { name: "E02.1-S18", mockup: ".ph", app: PHOTO_MASK.app },
            { name: "E02.1-S28", mockup: ".pc__why", app: "[data-reasons]" },
            {
              name: "E02.1-S29",
              mockup: ".pager",
              app: `${P} [role="group"][aria-label="Pages de résultats"]`,
            },
          ]
        : []),
      ...(state === "chargement"
        ? [
            {
              name: "E02.1-S30",
              mockup: '.grid[aria-busy="true"]',
              app: '[data-state="loading"]',
            },
          ]
        : []),
    ],
    zones: [{ name: "content", mockup: ".m-page", app: P }],
    masks: results ? [PHOTO_MASK] : [],
    variables: LINK_VARIABLES,
  };
}

// ---- E02b.1: the anonymous profile -------------------------------------------------------------------------------

function profileCouple(state: ProfileState): VisualCouple {
  return {
    id: `E02b.1:${state}`,
    mockup: { file: "proto-profil-anonyme.html", state },
    app: {
      front: "web",
      path: "/fr/createurs/profil/93JMS4?F6=BE",
      load: { space: "brand", options: {} },
      ready: `${P} h1`,
      prepare: (page) => showMockupProfile(page, state),
    },
    structure: { mockup: ".m-page", app: P },
    parts: [],
    matrix: [
      {
        name: "E02b.1-S01",
        mockup: ".m-page > .go",
        app: `${P} a[href^="/fr/createurs?"]`,
      },
      { name: "E02b.1-S02", mockup: ".t-page", app: `${P} h1` },
      { name: "E02b.1-S04", mockup: ".row--top", app: "[data-anonymous]" },
      {
        name: "E02b.1-S12",
        mockup: ".keyfig",
        app: '[data-key-figures-of="main"]',
      },
      { name: "E02b.1-S18", mockup: ".reasons", app: "[data-reasons]" },
      { name: "E02b.1-S20", mockup: "#bio", app: '[data-field="bio"]' },
      { name: "E02b.1-S22", mockup: "#h-net", app: "[data-networks] h2" },
      { name: "E02b.1-S23", mockup: ".net", app: "[data-network]" },
      { name: "E02b.1-S25", mockup: "#h-aud", app: "[data-audience] h2" },
      { name: "E02b.1-S34", mockup: ".props", app: "[data-offer] dl" },
      { name: "E02b.1-S35", mockup: ".avail", app: "[data-availability]" },
      { name: "E02b.1-S36", mockup: ".box", app: "[data-list-picker]" },
    ],
    zones: [{ name: "content", mockup: ".m-page", app: P }],
    masks: [
      {
        kind: "photo",
        mockup: ".mosaic",
        app: '[data-profile] [role="region"]',
      },
    ],
    variables: LINK_VARIABLES,
  };
}

// ---- E09: the selections -----------------------------------------------------------------------------------------

function selectionsListCouple(state: "liste" | "liste-vide"): VisualCouple {
  const empty = state === "liste-vide";
  return {
    id: `E09.1:${state}`,
    mockup: { file: "proto-selections.html", state },
    app: {
      front: "web",
      path: "/fr/createurs/selections",
      load: { space: "brand", options: {} },
      ready: `${P} h1`,
      prepare: (page) => showMockupSelections(page, state),
    },
    structure: { mockup: ".m-page", app: P },
    parts: [],
    matrix: [
      { name: "E09.1-S01", mockup: ".t-page", app: `${P} h1` },
      { name: "E09.1-S03", mockup: ".lead", app: `${P} > header p` },
      ...(empty
        ? [
            {
              name: "E09.1-S13",
              mockup: ".empty-state",
              app: '[data-state="no_lists"]',
            },
          ]
        : [
            {
              name: "E09.1-S02",
              mockup: "#b-new",
              app: "[data-new-shortlist]",
            },
            {
              name: "E09.1-S09",
              mockup: ".lists > li",
              app: "[data-shortlist-rows] > li",
            },
          ]),
    ],
    zones: [{ name: "content", mockup: ".m-page", app: P }],
    masks: empty
      ? []
      : [
          {
            kind: "photo",
            mockup: ".thumbs",
            app: "[data-shortlist-rows] [aria-hidden=true]",
          },
        ],
    variables: LINK_VARIABLES,
  };
}

function selectionCouple(
  state: "selection" | "tableau" | "demande" | "demande-envoyee",
): VisualCouple {
  const table = state === "tableau";
  const request = state === "demande" || state === "demande-envoyee";
  return {
    id:
      state === "selection" || table
        ? (`E09.2:${state}` as const)
        : (`E09.3:${state}` as const),
    mockup: { file: "proto-selections.html", state },
    app: {
      front: "web",
      path: `/fr/createurs/selections/${LAUNCH_LIST_ID}`,
      load: { space: "brand", options: {} },
      ready: `${P} h1`,
      prepare: async (page) => {
        await showMockupSelections(page, state);
        if (table) {
          await page.getByRole("radio", { name: "Tableau" }).check();
          await settled(page);
        }
        if (request) {
          await page.locator("[data-open-request]").click();
          await settled(page);
        }
        if (state === "demande-envoyee") {
          await page.route(/\/api\/v1\/me\/selection-requests$/, (route) =>
            route.fulfill({
              json: {
                state: "requested",
                answerBy: "2026-11-25T08:00:00.000Z",
              },
            }),
          );
          await page
            .getByRole("button", { name: "Envoyer ma demande" })
            .click();
          await page.getByText("Votre demande est transmise").first().waitFor();
          await settled(page);
        }
      },
    },
    structure: { mockup: ".m-page", app: P },
    parts: [],
    matrix: request
      ? [
          ...(state === "demande"
            ? [
                {
                  name: "E09.3-S02",
                  mockup: "#next-form",
                  app: "[data-request-block] form",
                },
                {
                  name: "E09.3-S03",
                  mockup: "#q-join",
                  app: "[data-attach-selection]",
                },
              ]
            : [
                {
                  name: "E09.3-S08",
                  mockup: ".notice--success",
                  app: "[data-request-block] > div > div:nth-child(2)",
                },
              ]),
        ]
      : ([
          {
            name: "E09.2-S01",
            mockup: ".page > .go",
            app: `${P} a[href="/fr/createurs/selections"]`,
          },
          { name: "E09.2-S02", mockup: "#name-view", app: "[data-edit=name]" },
          { name: "E09.2-S06", mockup: ".lead", app: `${P} > header p` },
          ...(table
            ? [{ name: "E09.2-S16", mockup: ".cmp", app: `${P} table` }]
            : [
                {
                  name: "E09.2-S09",
                  mockup: "#grid .pc",
                  app: "[data-shortlist-item]",
                },
              ]),
          {
            name: "E09.2-S18",
            mockup: ".danger-zone",
            app: "[data-delete-zone]",
          },
        ] as VisualCouple["matrix"]),
    zones: [{ name: "content", mockup: ".m-page", app: P }],
    masks: table ? [] : [{ kind: "photo", mockup: ".ph", app: PHOTO_MASK.app }],
    variables: LINK_VARIABLES,
  };
}

// ---- E15.1: what a brand sees -----------------------------------------------------------------------------------

// D97: the preview is the section of « Mon profil » that holds the tabs, the mockup's page is compared with it.
const PREVIEW = `${P} section:has([data-preview-tabs])`;

function previewCouple(state: PreviewState): VisualCouple {
  return {
    id: `E15.1:${state}`,
    mockup: { file: "proto-apercu.html", state },
    app: {
      front: "web",
      // D97: the preview is a section of « Mon profil », the page of the published creator.
      path: "/fr/compte/profil",
      load: {
        space: "creator",
        options: { profile: "published", figuresAt: MOCKUP_INSTANT },
      },
      ready: "[data-preview-card]",
      prepare: (page) => showMockupPreview(page, state),
    },
    structure: { mockup: ".m-page", app: PREVIEW },
    parts: [],
    matrix: [
      {
        name: "E15.1-S01",
        mockup: ".pv-head .go",
        app: `${PREVIEW} a[href$="/compte/profil"]`,
      },
      { name: "E15.1-S02", mockup: ".pv-head h1", app: `${PREVIEW} > h2` },
      { name: "E15.1-S03", mockup: ".ptabs", app: "[data-preview-tabs]" },
      {
        name: "E15.1-S06",
        mockup: ".pvz__hat",
        app: "[data-preview-card] > p",
      },
      {
        name: "E15.1-S13",
        mockup: ".keyfig",
        app: '[data-key-figures-of="main"]',
      },
      { name: "E15.1-S21", mockup: ".aside", app: "[data-preview-decor=box]" },
    ],
    zones: [{ name: "content", mockup: ".m-page", app: PREVIEW }],
    masks: [
      {
        kind: "photo",
        mockup: ".mosaic",
        app: '[data-preview-card] [role="region"]',
      },
    ],
    variables: LINK_VARIABLES,
  };
}

export const CREATOR_COUPLES: readonly VisualCouple[] = [
  searchCouple("resultats"),
  searchCouple("chargement"),
  searchCouple("vide"),
  profileCouple("profil"),
  profileCouple("ajoute"),
  profileCouple("galerie"),
  selectionsListCouple("liste"),
  selectionsListCouple("liste-vide"),
  selectionCouple("selection"),
  selectionCouple("tableau"),
  selectionCouple("demande"),
  selectionCouple("demande-envoyee"),
  previewCouple("avant"),
  previewCouple("apres"),
  previewCouple("non-publie"),
  previewCouple("sans-visuel"),
];
