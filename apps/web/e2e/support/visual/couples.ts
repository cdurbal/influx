// The couples mockup ↔ application of the visual acceptance (docs/mvp/22-refonte-ux-ui/05 §3 and §8;
// RUA-03, archives/jalons/rub/modele-archi.md §6): one per screen and state of its mockup (`E01.0:marque-neuve`),
// the lines of its N2 matrix named after the sheet (`E01.0-S07`, `E01a` §3), with the selectors of each
// side. Each screen jalon (RUB and after) adds its couples with its screen, and runs them under
// E2E_VISUAL=app (e2e/visual/app.spec.ts). A couple never names a backoffice window from 768 to
// 1 023 px (RU-19), never a mask outside 05 §3, never a state that is not one of the mockup's, never a
// line of another screen: `coupleProblems` says why.
import type { Page } from "@playwright/test";
import { connectAsMigrationRole } from "@influx/test-kit/db";
import { randomInt } from "node:crypto";
import { mailboxAddress, type Mailbox } from "../mailboxes";
import { DOUBLE_ORIGIN, WEB_ORIGIN } from "../servers";
import type { MaskKind } from "./compare";
import { isMaskKind } from "./compare";
import type { StyleProbe, VisualZone } from "./capture";
import {
  MOCKUPS,
  statesOf,
  visualWindowRefusal,
  VISUAL_WINDOWS,
  type VisualWindow,
} from "./mockups";
import { MOCKUP_INSTANT, SETTLE_DELAY_MS } from "./neutralize";
import type {
  loadBackofficeSpace,
  loadBrandSpace,
  loadCreatorSpace,
} from "../recette";
import { AUDIENCE, EVIDENCE_FIXTURE, PDF_REPORT } from "../verification";
import frCampaign from "@/locales/fr/campaign.json" with { type: "json" };
import frCreatorProfile from "@/locales/fr/creator-profile.json" with { type: "json" };
import frVerification from "@/locales/fr/verification.json" with { type: "json" };
import { BRAND_DATA } from "../../fixtures/recette";
import { decideDisputeOfRefusal } from "../verification-cycle";
import { depositVisuals } from "../creator-portfolio";
import { showMockupDashboard } from "./dashboard-answers";
import { showMockupAccounts } from "./accounts-answers";
import {
  showMockupSyncFailures,
  syncFailuresPathOf,
  type SyncFailuresState,
} from "./sync-failures-answers";
import {
  dualControlPathOf,
  showMockupDualControl,
  type DualControlState,
} from "./dual-control-answers";
import {
  invitationsPathOf,
  showMockupInvitations,
  type InvitationsState,
} from "./invitations-answers";
import {
  APOLLO_PATH,
  showMockupApollo,
  type ApolloState,
} from "./apollo-answers";
import {
  HEALTH_PATH,
  showMockupHealth,
  type HealthState,
} from "./health-answers";
import { showMockupQueue } from "./queue-answers";
import {
  recordPathOf,
  showMockupRecord,
  type RecordState,
} from "./record-answers";
import {
  CAMPAIGN_RECORD_PATH,
  showMockupCampaign,
  type CampaignRecordState,
} from "./campaign-record-answers";
import {
  identifiedSearchPathOf,
  showMockupIdentifiedSearch,
  type IdentifiedSearchState,
} from "./identified-search-answers";
import { CREATOR_COUPLES } from "./couples-creators";
import {
  showMockupData,
  showMockupDeletion,
  showMockupEmailCodes,
  showMockupEmailDone,
} from "./account-answers";
import {
  DECISION_ENTRY_ID,
  showMockupDecision,
  showMockupSubmittedVersion,
} from "./decision-answers";

/** One side of a selector pair: the mockup's and the application's. */
export type Paired = { mockup: string; app: string };

/** How the application's page is reached: a loader of support/recette.ts and its options (05 §4). */
export type AppLoad =
  | {
      space: "brand";
      options: NonNullable<Parameters<typeof loadBrandSpace>[1]>;
    }
  | {
      space: "creator";
      options: NonNullable<Parameters<typeof loadCreatorSpace>[1]>;
    }
  | {
      space: "backoffice";
      options: NonNullable<Parameters<typeof loadBackofficeSpace>[1]>;
    }
  // The entry pages (RUE, E11): nobody is signed in, the page is opened as a visitor does.
  | { space: "visitor" };

export type VisualCouple = {
  /** The screen and the state of its mockup: `E01.0:marque-neuve`, `E04:matin`. */
  id: `E${string}:${string}`;
  mockup: { file: string; state: string };
  /**
   * The application's page: its front, its path (fr), the loader that signs it in, and the selector
   * whose presence says the page is drawn (its reads of the API answered).
   */
  app: {
    front: "web" | "backoffice";
    path: string;
    load: AppLoad;
    ready: string;
    /**
     * The gestures that bring the page to the state of the mockup once it is drawn (the address typed, the
     * form sent with a mistake): never a request that leaves the front, and nothing that waits on a timer.
     */
    prepare?: (page: Page) => Promise<void>;
  };
  /** The windows of the couple; those of the mockup's space when absent. */
  windows?: readonly VisualWindow[];
  /** The part of the page whose zones (landmarks) N1 reads in order, on each side. */
  structure: Paired;
  /**
   * The parts N1 reads line by line (roles, names, wordings, icons), on each side; the whole
   * `structure` when empty. A part absent or hidden on both sides at a width is empty there.
   */
  parts: readonly ({ name: string } & Paired)[];
  /** The N2 matrix (§3 of the sheet): a line `E..-S..` of the screen and a selector on each side. */
  matrix: readonly (Pick<StyleProbe, "name"> & Paired)[];
  /** The N3 zones: a name and a selector on each side (null: the viewport). */
  zones: readonly (Pick<VisualZone, "name"> & {
    mockup: string | null;
    app: string | null;
  })[];
  /** The N3 masks (05 §3 only). */
  masks: readonly ({ kind: MaskKind } & Paired)[];
  /** The `{variable}` values of the wordings, excluded from N1. */
  variables: readonly RegExp[];
};

// The member shell of the application (MemberShell.tsx), read by its structure and its data-*
// attributes only: the shell is not changed for its comparison.
const APP_COLUMN = "div:has(> [data-member-nav])";
const APP_HEADER = `${APP_COLUMN} > header`;
const APP_STATE = `${APP_COLUMN} > aside > div:first-child`;
const APP_FOOT = `${APP_COLUMN} > aside > div:last-child`;

// RUJ-01b: the dashboard of the backoffice, signed in as an admin, its four reads answered with the mockup's figures.
const DASHBOARD_SECTION = (rank: number): string =>
  `main section:nth-of-type(${String(rank)})`;

function dashboardCouple(state: "matin" | "calme"): VisualCouple {
  return {
    id: `E04.1:${state}`,
    mockup: { file: "proto-bo-accueil.html", state },
    app: {
      front: "backoffice",
      path: "/accueil",
      load: { space: "backoffice", options: { role: "admin" } },
      ready: "main h1",
      prepare: (page) => showMockupDashboard(page, state === "calme"),
    },
    windows: [
      { width: 1024, height: 768 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
    ],
    structure: { mockup: "main", app: "main" },
    parts: [
      { name: "head", mockup: "main > header", app: "main > header" },
      {
        name: "attention",
        mockup: "#h-now",
        app: `${DASHBOARD_SECTION(1)} h2`,
      },
      {
        name: "attention-lines",
        mockup: "main section:nth-of-type(1)",
        app: DASHBOARD_SECTION(1),
      },
      {
        name: "files",
        mockup: "#files",
        app: `${DASHBOARD_SECTION(2)} table`,
      },
      {
        name: "alerts",
        mockup: "main section:nth-of-type(3)",
        app: DASHBOARD_SECTION(3),
      },
      {
        name: "day",
        mockup: "main section:nth-of-type(4)",
        app: DASHBOARD_SECTION(4),
      },
    ],
    matrix: [
      { name: "E04.1-S21", mockup: "main h1", app: "main h1" },
      { name: "E04.1-S22", mockup: "#stamp", app: "[data-figure=stamp]" },
      { name: "E04.1-S23", mockup: "#refresh", app: "main > header button" },
      {
        name: "E04.1-S24",
        mockup: "#h-now",
        app: `${DASHBOARD_SECTION(1)} h2`,
      },
      ...(state === "matin"
        ? [
            {
              name: "E04.1-S25",
              mockup: ".urgent p.late",
              app: `${DASHBOARD_SECTION(1)} > div > div:first-child > p`,
            },
            {
              name: "E04.1-S26",
              mockup: ".urgent .mini li",
              app: `${DASHBOARD_SECTION(1)} li`,
            },
            {
              name: "E04.1-S27",
              mockup: ".urgent p.c2",
              app: `${DASHBOARD_SECTION(1)} > div > div:last-child > p`,
            },
          ]
        : [
            {
              name: "E04.1-S29",
              mockup: "p[data-when=calme]",
              app: `${DASHBOARD_SECTION(1)} > p`,
            },
          ]),
      {
        name: "E04.1-S30",
        mockup: "#h-files",
        app: `${DASHBOARD_SECTION(2)} h2`,
      },
      {
        name: "E04.1-S31",
        mockup: "#files thead",
        app: `${DASHBOARD_SECTION(2)} thead`,
      },
      {
        name: "E04.1-S32",
        mockup: "#files tbody tr",
        app: `${DASHBOARD_SECTION(2)} tbody tr`,
      },
      {
        name: "E04.1-S33",
        mockup: "#files td .late",
        app: `${DASHBOARD_SECTION(2)} td span[data-figure$=".overdue"]:has(> svg)`,
      },
      {
        name: "E04.1-S35",
        mockup: '#files td[colspan="4"]',
        app: `${DASHBOARD_SECTION(2)} td[colspan]`,
      },
      { name: "E04.1-S37", mockup: "#h-al", app: `${DASHBOARD_SECTION(3)} h2` },
      {
        name: "E04.1-S38",
        mockup: ".alerts > li",
        app: `${DASHBOARD_SECTION(3)} > ul > li`,
      },
      {
        name: "E04.1-S39",
        mockup: ".alerts details",
        app: `${DASHBOARD_SECTION(3)} details`,
      },
      {
        name: "E04.1-S42",
        mockup: "#h-day",
        app: `${DASHBOARD_SECTION(4)} h2`,
      },
      {
        name: "E04.1-S43",
        mockup: ".today dl:first-child",
        app: `${DASHBOARD_SECTION(4)} dl:first-child`,
      },
      {
        name: "E04.1-S44",
        mockup: ".today dl:last-child",
        app: `${DASHBOARD_SECTION(4)} dl:last-child`,
      },
    ] as VisualCouple["matrix"],
    zones: [{ name: "content", mockup: "main", app: "main" }],
    masks: [],
    variables: [/(?<=\/url: ).+/],
  };
}

const DASHBOARD_COUPLES: readonly VisualCouple[] = [
  dashboardCouple("matin"),
  dashboardCouple("calme"),
];

// RUJ-02: the list of queue 1 of the backoffice, signed in as an agent, its two reads answered with the mockup's six entries.
function queueCouple(
  state: "file" | "file-retard" | "file-vide",
): VisualCouple {
  const empty = state === "file-vide";
  const table = (
    ...parts: readonly [name: string, mockup: string, app: string][]
  ) =>
    empty ? [] : parts.map(([name, mockup, app]) => ({ name, mockup, app }));
  return {
    id: `E16.1:${state}`,
    mockup: { file: "proto-bo-listes.html", state },
    app: {
      front: "backoffice",
      path: "/files/profils-marque",
      load: { space: "backoffice", options: { role: "agent" } },
      ready: "main h1",
      prepare: (page) => showMockupQueue(page, state),
    },
    windows: [
      { width: 1024, height: 768 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
    ],
    structure: { mockup: "main", app: "main" },
    parts: empty
      ? [
          { name: "head", mockup: "main > header", app: "main > header" },
          {
            name: "empty",
            mockup: ".empty-state",
            app: 'main [role="status"]',
          },
        ]
      : [
          { name: "head", mockup: "main > header", app: "main > header" },
          {
            name: "filters",
            mockup: '.fbar[aria-label="Filtres de la file"]',
            app: "[data-filter-bar]",
          },
          {
            name: "table",
            mockup: "#tq",
            app: "main section[aria-labelledby] table",
          },
          {
            name: "foot",
            mockup: 'section[aria-labelledby="f-count"] .lfoot',
            app: "main section[aria-labelledby] > div:last-child",
          },
        ],
    matrix: [
      { name: "E16.1-S02", mockup: "main h1", app: "main h1" },
      ...(empty
        ? [
            {
              name: "E16.1-S21",
              mockup: ".empty-state",
              app: 'main [role="status"] > div',
            },
          ]
        : [
            {
              name: "E16.1-S03",
              mockup: ".lsum",
              app: "main header section",
            },
            {
              name: "E16.1-S04",
              mockup: '.fbar[aria-label="Filtres de la file"]',
              app: "[data-filter-bar]",
            },
            {
              name: "E16.1-S05",
              mockup: "#late-only",
              app: "[data-pill=overdue]",
            },
            {
              name: "E16.1-S06",
              mockup: ".fbar__sep",
              app: "[data-filter-bar] [role=separator]",
            },
            {
              name: "E16.1-S10",
              mockup: "#f-count",
              app: "main section[aria-labelledby] > p",
            },
            ...table(
              ["E16.1-S11", "#tq thead", "main table thead"],
              ["E16.1-S12", "#tq .id", "main table a[data-entry-link]"],
              [
                "E16.1-S13",
                "#tq .al",
                "main table tbody td:first-child a > span > span:not(:first-child)",
              ],
              [
                "E16.1-S14",
                "#tq .late",
                "main table tbody td:nth-child(2) span:has(> svg)",
              ],
              [
                "E16.1-S17",
                "#tq .lock",
                "main table tbody td:last-child span:has(> svg)",
              ],
            ),
            {
              name: "E16.1-S19",
              mockup: 'section[aria-labelledby="f-count"] .lfoot',
              app: "main section[aria-labelledby] > div:last-child",
            },
          ]),
    ] as VisualCouple["matrix"],
    zones: [{ name: "content", mockup: "main", app: "main" }],
    masks: [],
    variables: [],
  };
}

const QUEUE_COUPLES: readonly VisualCouple[] = [
  queueCouple("file"),
  queueCouple("file-retard"),
  queueCouple("file-vide"),
];

// RUJ-05: the decision on a brand profile (queue 1), signed in as an agent, its opening and its publication answered
// with the mockup's entry « Terre & Thé ».
type DecisionState = "decision" | "modification" | "refus" | "publie";

function decisionCouple(state: DecisionState): VisualCouple {
  const line = (name: string, mockup: string, app: string) => ({
    name,
    mockup,
    app,
  });
  const at = (...states: readonly DecisionState[]) => states.includes(state);
  const check = (rank: number) =>
    [
      `.checks > .check:nth-child(${rank})`,
      `[data-review-checks] > li:nth-child(${rank})`,
    ] as const;
  return {
    id: `E05.1:${state}`,
    mockup: { file: "proto-bo-decision.html", state },
    app: {
      front: "backoffice",
      path: `/files/profils-marque/${DECISION_ENTRY_ID}`,
      load: { space: "backoffice", options: { role: "agent" } },
      ready: "main h1",
      prepare: (page) => showMockupDecision(page, state),
    },
    windows: [
      { width: 1024, height: 768 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
    ],
    structure: { mockup: "main", app: "main" },
    parts: [
      { name: "head", mockup: "main > header", app: "[data-decision-head]" },
      { name: "dossier", mockup: ".dossier", app: "[data-decision-dossier]" },
      {
        name: "column",
        mockup: "#decision-panel",
        app: "[data-decision-panel]",
      },
    ],
    matrix: [
      line("E05.1-S02", "main h1", "main h1"),
      ...(at("publie")
        ? []
        : [
            line(
              "E05.1-S03",
              "#release",
              '[data-decision-head] button[aria-keyshortcuts="l"]',
            ),
          ]),
      line(
        "E05.1-S04",
        "main > header a.btn--secondary",
        '[data-decision-head] a[href^="/inscrits/"]',
      ),
      line("E05.1-S05", "main > header .meta", "[data-decision-facts]"),
      line("E05.1-S07", "#h-know", '[data-review-block="know"] h2'),
      line(
        at("modification") ? "E05.1-S09" : "E05.1-S08",
        'section[aria-labelledby="h-know"] > p:not([hidden])',
        '[data-review-block="know"] > p',
      ),
      line("E05.1-S10", "#h-check", '[data-review-block="check"] h2'),
      line("E05.1-S11", "#pub-link", "[data-preview-link]"),
      line(
        "E05.1-S12",
        'section[aria-labelledby="h-check"] > p.xs',
        '[data-review-block="check"] > p',
      ),
      line("E05.1-S13", ...check(1)),
      line("E05.1-S14", ...check(2)),
      line("E05.1-S15", ...check(3)),
      line("E05.1-S16", ...check(4)),
      line(
        "E05.1-S17",
        ".check__near",
        "[data-review-checks] > li:nth-child(4) > div:nth-of-type(1) > p:last-of-type",
      ),
      line(
        "E05.1-S18",
        ".check__q",
        "[data-review-checks] > li > div:nth-of-type(2)",
      ),
      ...(at("modification")
        ? [
            line(
              "E05.1-S19",
              ".check .badge--info",
              "[data-review-checks] > li > p > :nth-child(2)",
            ),
            line("E05.1-S20", ".check .was", "[data-review-checks] p:has(> s)"),
          ]
        : []),
      line("E05.1-S21", "#h-look", '[data-review-block="look"] h2'),
      line("E05.1-S22", "#h-cond", '[data-review-block="conditions"] h2'),
      line(
        "E05.1-S23",
        ".emptyline",
        '[data-review-block="conditions"] > p:last-child',
      ),
      line("E05.1-S24", "#h-acc", '[data-review-block="account"] h2'),
      line(
        "E05.1-S25",
        ".idv",
        '[data-review-block="contact"] [data-identified-frame]',
      ),
      line("E05.1-S26", "#h-hist", '[data-review-block="history"] h2'),
      line("E05.1-S27", "#decision-panel", "[data-decision-panel]"),
      ...(at("decision", "modification")
        ? [
            line("E05.1-S28", "#note", "[data-decision-panel] textarea"),
            line(
              "E05.1-S29",
              "#b-pub",
              '[data-decision-panel] button[aria-keyshortcuts="v"]',
            ),
            line(
              "E05.1-S30",
              "#b-rej",
              '[data-decision-panel] button[aria-keyshortcuts="r"]',
            ),
          ]
        : []),
      ...(at("publie")
        ? [
            line(
              "E05.1-S39",
              "#done-text",
              "[data-decision-done] p:first-of-type",
            ),
            line(
              "E05.1-S40",
              "#next",
              "[data-decision-done] > a:first-of-type",
            ),
          ]
        : [line("E05.1-S31", "#keys-line", "[data-keys-line]")]),
      ...(at("refus")
        ? [
            line(
              "E05.1-S33",
              ".reasons-list",
              '[data-decision-panel] [role="radiogroup"]',
            ),
            line(
              "E05.1-S34",
              "#why-msg",
              '[data-decision-panel] [aria-live="polite"]',
            ),
            line(
              "E05.1-S36",
              "#c-rej",
              '[data-decision-panel] form button[type="submit"]',
            ),
          ]
        : []),
    ],
    zones: [{ name: "content", mockup: "main", app: "main" }],
    masks: [],
    variables: [],
  };
}

const DECISION_COUPLES: readonly VisualCouple[] = [
  decisionCouple("decision"),
  decisionCouple("modification"),
  decisionCouple("refus"),
  decisionCouple("publie"),
];

// RUJ-05b: the submitted version of the brand page, in its tab, answered by the decision screen of a second one.
// The mockup is a page of the members' space: the application's is compared zone by zone, in the backoffice's widths.
const SUBMITTED_PAGE = "[data-submitted-page]";
const SUBMITTED_SECTION = (name: string): string =>
  `[data-submitted-section="${name}"]`;

const SUBMITTED_COUPLE: VisualCouple = {
  id: "E05b.2:soumise",
  mockup: { file: "proto-marque.html", state: "soumise" },
  app: {
    front: "backoffice",
    path: `/files/profils-marque/${DECISION_ENTRY_ID}?version=soumise`,
    load: { space: "backoffice", options: { role: "agent" } },
    ready: "main h1",
    prepare: showMockupSubmittedVersion,
  },
  windows: [
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
  ],
  structure: { mockup: ".m-page", app: SUBMITTED_PAGE },
  parts: [
    {
      name: "band",
      mockup: ".preview",
      app: '[data-preview-frame="strip"] > p',
    },
    { name: "head", mockup: ".hero", app: "[data-brand-hero]" },
    { name: "glance", mockup: ".keyfig", app: "[data-key-figures]" },
    {
      name: "presentation",
      mockup: 'section[aria-labelledby="h-bio"]',
      app: SUBMITTED_SECTION("presentation"),
    },
    {
      name: "looking",
      mockup: 'section[aria-labelledby="h-look"]',
      app: SUBMITTED_SECTION("looking"),
    },
    {
      name: "work",
      mockup: 'section[aria-labelledby="h-cond"]',
      app: SUBMITTED_SECTION("work"),
    },
  ],
  matrix: [
    {
      name: "E05b.2-S01",
      mockup: ".preview",
      app: '[data-preview-frame="strip"] > p',
    },
    {
      name: "E05b.2-S02",
      mockup: "dd[data-when=soumise]",
      app: `${SUBMITTED_SECTION("work")} dd:last-of-type`,
    },
    {
      name: "E05b.2-S03",
      mockup: ".layer--internal",
      app: `${SUBMITTED_SECTION("work")} dd:last-of-type > span > span > span > span`,
    },
    { name: "E05b.2-S04", mockup: ".hero h1", app: "[data-brand-hero] h1" },
  ],
  // the head alone: a zone below the fold would leave the work zone scrolled for the next window
  zones: [{ name: "head", mockup: ".hero", app: "[data-brand-hero]" }],
  masks: [],
  variables: [],
};

// RUJ-10: the window too small (E19.1), signed in as an agent on the dashboard: C67 mounts nothing behind its message. Its
// two windows below the thresholds only (under 768 px wide, under 500 px high): above, the application is the workstation.
const SMALL_SCREEN = "[data-small-screen]";
const SMALL_MAIN = 'main[data-when="provisoire"]';

const SMALL_WINDOW_COUPLE: VisualCouple = {
  id: "E19.1:provisoire",
  mockup: { file: "proto-bo-mobile.html", state: "provisoire" },
  app: {
    front: "backoffice",
    path: "/accueil",
    load: { space: "backoffice", options: { role: "agent" } },
    // opened in the default window, a workstation: the dashboard is drawn, then unmounted below the thresholds
    ready: "main h1",
  },
  windows: [
    { width: 375, height: 812 },
    { width: 1280, height: 480 },
  ],
  structure: { mockup: ".ph-shell", app: SMALL_SCREEN },
  parts: [
    { name: "band", mockup: ".ph-band", app: `${SMALL_SCREEN} > header` },
    { name: "body", mockup: SMALL_MAIN, app: `${SMALL_SCREEN} main` },
  ],
  matrix: [
    { name: "E19.1-S01", mockup: ".ph-shell", app: SMALL_SCREEN },
    {
      name: "E19.1-S02",
      mockup: ".ph-band",
      app: `${SMALL_SCREEN} > header > div`,
    },
    {
      name: "E19.1-S03",
      mockup: ".ph-band span:last-child",
      app: `${SMALL_SCREEN} > header p:nth-of-type(2)`,
    },
    {
      name: "E19.1-S04",
      mockup: `${SMALL_MAIN} h1`,
      app: `${SMALL_SCREEN} h1`,
    },
    {
      name: "E19.1-S05",
      mockup: `${SMALL_MAIN} p.c2`,
      app: `${SMALL_SCREEN} main > p:nth-of-type(1)`,
    },
    {
      name: "E19.1-S06",
      mockup: `${SMALL_MAIN} p.xs`,
      app: `${SMALL_SCREEN} main > p:nth-of-type(2)`,
    },
    {
      name: "E19.1-S07",
      mockup: `${SMALL_MAIN} .btn--secondary`,
      app: `${SMALL_SCREEN} main button`,
    },
  ],
  zones: [{ name: "content", mockup: SMALL_MAIN, app: `${SMALL_SCREEN} main` }],
  masks: [],
  // the first name of the session (« Camille D. » in the mockup, the seeded agent's in the application)
  variables: [/\S+(?: [A-Z]\.)?(?= · commercial)/],
};

// RUJ-04: the list of the registered members, signed in as an agent, its two reads answered with the mockup's eight rows
// (or its one row found by an address) and its three failures.
function accountsCouple(
  state: "inscrits" | "inscrits-recherche",
): VisualCouple {
  return {
    id: `E16.2:${state}`,
    mockup: { file: "proto-bo-listes.html", state },
    app: {
      front: "backoffice",
      path: "/inscrits",
      load: { space: "backoffice", options: { role: "agent" } },
      ready: "main h1",
      prepare: (page) => showMockupAccounts(page, state),
    },
    windows: [
      { width: 1024, height: 768 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
    ],
    structure: { mockup: "main", app: "main" },
    parts: [
      { name: "head", mockup: "main > header", app: "main > header" },
      {
        name: "failures",
        mockup: "main p.row",
        app: 'main p:has(> a[href*="echecs-synchronisation"])',
      },
      {
        name: "filters",
        mockup: '.fbar[aria-label="Filtres des inscrits"]',
        app: "[data-filter-bar]",
      },
      {
        name: "table",
        mockup: "#ti",
        app: "main section[aria-labelledby] table",
      },
      {
        name: "foot",
        mockup: 'section[aria-labelledby="i-count"] .lfoot',
        app: "main section[aria-labelledby] > div:last-child",
      },
    ],
    matrix: [
      { name: "E16.2-S01", mockup: "main h1", app: "main h1" },
      {
        name: "E16.2-S02",
        mockup: "main p.row",
        app: 'main p:has(> a[href*="echecs-synchronisation"])',
      },
      { name: "E16.2-S03", mockup: ".search", app: "[role=search] label" },
      {
        name: "E16.2-S04",
        mockup: '.fbar[aria-label="Filtres des inscrits"]',
        app: "[data-filter-bar]",
      },
      { name: "E16.2-S05", mockup: "p.xs", app: "[data-filter-bar] + p" },
      { name: "E16.2-S06", mockup: "#i-count", app: "[data-accounts-count]" },
      {
        name: "E16.2-S07",
        mockup: "#ti .id",
        app: "main table a[data-entry-link]",
      },
      {
        name: "E16.2-S10",
        mockup: "#ti .sync",
        app: "main table tbody td:nth-child(5) > span, main table tbody td:nth-child(6) > span",
      },
      {
        name: "E16.2-S12",
        mockup: 'section[aria-labelledby="i-count"] .lfoot',
        app: "main section[aria-labelledby] > div:last-child",
      },
    ],
    zones: [{ name: "content", mockup: "main", app: "main" }],
    masks: [],
    variables: [],
  };
}

const ACCOUNTS_COUPLES: readonly VisualCouple[] = [
  accountsCouple("inscrits"),
  accountsCouple("inscrits-recherche"),
];

// RUK-06: the queue of the synchronisation failures, signed in as an admin, its reads answered with the mockup's lines
// (E21.1, « À traiter » with two boxes checked and « Cas normaux »). S08 (the replay panel) and S13 (the hint to the
// services) are not drawn by the mockup, S09 (the report) only after a replay: no line.
function syncFailuresCouple(state: SyncFailuresState): VisualCouple {
  const failures = state === "synchro";
  const section = failures
    ? 'section[data-when="synchro"]'
    : 'section[data-when="synchro-normaux"]';
  const app = failures
    ? 'main section[aria-label="Échecs à traiter"]'
    : 'main section[aria-label="Cas normaux"]';
  const header = 'header.lhead[data-when="synchro synchro-normaux"]';
  const bar = '.fbar[data-when="synchro synchro-normaux"]';
  const line = (name: string, mockup: string, selector: string) => ({
    name,
    mockup,
    app: selector,
  });
  return {
    id: `E21.1:${state}`,
    mockup: { file: "proto-bo-admin.html", state },
    app: {
      front: "backoffice",
      path: syncFailuresPathOf(state),
      load: { space: "backoffice", options: { role: "admin" } },
      ready: "main h1",
      prepare: (page) => showMockupSyncFailures(page, state),
    },
    windows: [
      { width: 1024, height: 768 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
    ],
    structure: { mockup: "main", app: "main" },
    parts: [
      { name: "head", mockup: header, app: "main > header" },
      { name: "filters", mockup: bar, app: "[data-filter-bar]" },
      ...(failures
        ? [
            {
              name: "batch",
              mockup: `${section} .batch`,
              app: `${app} [data-batch-bar]`,
            },
          ]
        : [
            {
              name: "lead",
              mockup: `${section} p.sm`,
              app: `${app} > p:first-child`,
            },
          ]),
      { name: "table", mockup: `${section} .tbl`, app: `${app} table` },
      ...(failures
        ? []
        : [
            {
              name: "foot",
              mockup: `${section} p.xs`,
              app: `${app} > p:last-child`,
            },
          ]),
    ],
    matrix: [
      line("E21.1-S02", `${header} h1`, "main h1"),
      line("E21.1-S03", `${bar} .views`, "[data-filter-bar] ul"),
      ...(failures
        ? [
            line("E21.1-S04", `${bar} .pill`, "[data-filter-bar] [data-pill]"),
            line("E21.1-S05", `${section} .batch`, `${app} [data-batch-bar]`),
            line(
              "E21.1-S06",
              `${section} td.sel input`,
              `${app} tbody input[type=checkbox]`,
            ),
            line(
              "E21.1-S07",
              `${section} .tbl .id`,
              `${app} table a[data-entry-link]`,
            ),
          ]
        : [
            line("E21.1-S10", `${section} p.sm`, `${app} > p:first-child`),
            line("E21.1-S11", `${section} .tbl thead`, `${app} table thead`),
            line("E21.1-S12", `${section} p.xs`, `${app} > p:last-child`),
          ]),
    ],
    zones: [{ name: "content", mockup: "main", app: "main" }],
    masks: [],
    variables: [/(?<=\/url: ).+/],
  };
}

const SYNC_FAILURES_COUPLES: readonly VisualCouple[] = [
  syncFailuresCouple("synchro"),
  syncFailuresCouple("synchro-normaux"),
];

// RUK-07: the actions awaiting a second administrator, signed in as an admin, their reads answered with the mockup's
// requests (E21.2 `dv-liste`; E21.3 `dv`, a peer, and `dv-degrade`, the requester alone). E21.3-S05 (the second factor)
// is drawn only on the 403 of the confirmation (E21-Q07), S08 to S11 after a gesture: no line.
function dualControlCouple(state: DualControlState): VisualCouple {
  const windows = [
    { width: 1024, height: 768 },
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
  ];
  const app = {
    front: "backoffice" as const,
    path: dualControlPathOf(state),
    load: { space: "backoffice" as const, options: { role: "admin" as const } },
    ready: "main h1",
    prepare: (page: Page) => showMockupDualControl(page, state),
  };
  const zones = [{ name: "content", mockup: "main", app: "main" }];
  if (state === "dv-liste") {
    const header = 'header.lhead[data-when="dv-liste"]';
    const section = 'section[data-when="dv-liste"]';
    return {
      id: "E21.2:dv-liste",
      mockup: { file: "proto-bo-admin.html", state },
      app,
      windows,
      structure: { mockup: "main", app: "main" },
      parts: [
        { name: "head", mockup: header, app: "main > header" },
        { name: "table", mockup: `${section} .tbl`, app: "main table" },
      ],
      matrix: [
        { name: "E21.2-S01", mockup: `${header} h1`, app: "main h1" },
        {
          name: "E21.2-S02",
          mockup: `${section} .tbl .id`,
          app: "main table a[data-entry-link]",
        },
      ],
      zones,
      masks: [],
      variables: [/(?<=\/url: ).+/],
    };
  }
  const degraded = state === "dv-degrade";
  const column = "[data-dual-control]";
  const props = `.dvp > dl.dvprops[data-when="${state}"]`;
  return {
    id: `E21.3:${state}`,
    mockup: { file: "proto-bo-admin.html", state },
    app,
    windows,
    structure: { mockup: "main", app: "main" },
    parts: [
      { name: "title", mockup: ".dvp > h1", app: `${column} h1` },
      {
        name: "summary",
        mockup: `.dvp > p.lsum[data-when="${state}"]`,
        app: `${column} > header p`,
      },
      ...(degraded
        ? [
            {
              name: "notice",
              mockup: ".dvp > .notice",
              app: `${column} > [role="status"]`,
            },
          ]
        : []),
      { name: "properties", mockup: props, app: `${column} > dl` },
      {
        name: "gestures",
        mockup: ".dvp > .actions",
        app: `${column} > div:has(> button)`,
      },
      { name: "note", mockup: ".dvp > p.xs", app: `${column} > p:last-child` },
    ],
    matrix: [
      { name: "E21.3-S01", mockup: ".dvp > h1", app: `${column} h1` },
      {
        name: "E21.3-S02",
        mockup: `.dvp > p.lsum[data-when="${state}"]`,
        app: `${column} > header p`,
      },
      ...(degraded
        ? [
            {
              name: "E21.3-S03",
              mockup: ".dvp > .notice",
              app: `${column} > [role="status"]`,
            },
            {
              name: "E21.3-S06",
              mockup: "#dv-cd",
              app: `${column} p[aria-live]`,
            },
          ]
        : []),
      { name: "E21.3-S04", mockup: props, app: `${column} > dl` },
      {
        name: "E21.3-S07",
        mockup: "#dv-ok",
        app: `${column} > div:has(> button) > button:first-child`,
      },
      {
        name: "E21.3-S09",
        mockup: ".dvp > p.xs",
        app: `${column} > p:last-child`,
      },
    ],
    zones,
    masks: [],
    variables: [/(?<=\/url: ).+/],
  };
}

const DUAL_CONTROL_COUPLES: readonly VisualCouple[] = [
  dualControlCouple("dv-liste"),
  dualControlCouple("dv"),
  dualControlCouple("dv-degrade"),
];

// RUK-08: the member invitations (E21.4 `invitations`, and `invitation-creee` once « Créer l'invitation » is pressed
// with the mockup's address) and the internal accounts (E21.5 `comptes`), signed in as an admin, their reads answered
// with the mockup's rows. E21.4-S03 to S05 (the form) are drawn after a gesture, S11 is not written (E21-Q15); E21.5-S05
// and S06 (the deactivation) are out of the lot (E21-Q17): no line.
function invitationsCouple(state: InvitationsState): VisualCouple {
  const windows = [
    { width: 1024, height: 768 },
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
  ];
  const app = {
    front: "backoffice" as const,
    path: invitationsPathOf(state),
    load: { space: "backoffice" as const, options: { role: "admin" as const } },
    ready: "main h1",
    prepare: (page: Page) => showMockupInvitations(page, state),
  };
  const zones = [{ name: "content", mockup: "main", app: "main" }];
  if (state === "comptes") {
    const header = 'header.lhead[data-when="comptes desactiver"]';
    const notice = '.notice[data-when="comptes desactiver"]';
    const table = 'section[data-when="comptes desactiver"] .tbl';
    return {
      id: "E21.5:comptes",
      mockup: { file: "proto-bo-admin.html", state },
      app,
      windows,
      structure: { mockup: "main", app: "main" },
      parts: [
        { name: "head", mockup: header, app: "main > header" },
        { name: "notice", mockup: notice, app: "[data-break-glass-notice]" },
        { name: "table", mockup: table, app: "main table" },
      ],
      matrix: [
        { name: "E21.5-S01", mockup: `${header} h1`, app: "main h1" },
        {
          name: "E21.5-S02",
          mockup: notice,
          app: "[data-break-glass-notice]",
        },
        { name: "E21.5-S03", mockup: table, app: "main table" },
        {
          name: "E21.5-S04",
          mockup: `${table} tr.secours`,
          app: "main table tr[data-break-glass]",
        },
      ],
      zones,
      masks: [],
      variables: [/(?<=\/url: ).+/],
    };
  }
  const created = state === "invitation-creee";
  const header = 'header.lhead[data-when="invitations invitation-creee"]';
  const list = 'section[data-when="invitations invitation-creee"]';
  const block = 'section.inner[data-when="invitation-creee"]';
  return {
    id: `E21.4:${state}`,
    mockup: { file: "proto-bo-admin.html", state },
    app,
    windows,
    structure: { mockup: "main", app: "main" },
    parts: [
      { name: "head", mockup: header, app: "main > header" },
      ...(created
        ? [{ name: "link", mockup: block, app: "[data-invitation-link]" }]
        : []),
      { name: "table", mockup: `${list} .tbl`, app: "main table" },
    ],
    matrix: [
      { name: "E21.4-S01", mockup: `${header} h1`, app: "main h1" },
      {
        name: "E21.4-S02",
        mockup: "#inv-open",
        app: "main > header button",
      },
      ...(created
        ? [
            {
              name: "E21.4-S06",
              mockup: `${block} .linkbox`,
              app: "[data-invitation-link] > div:has(> code)",
            },
            {
              name: "E21.4-S07",
              mockup: `${block} p.xs`,
              app: "[data-invitation-link] > p:last-child",
            },
          ]
        : []),
      { name: "E21.4-S08", mockup: `${list} .tbl`, app: "main table" },
    ],
    zones,
    masks: [],
    variables: [/(?<=\/url: ).+/],
  };
}

const INVITATIONS_COUPLES: readonly VisualCouple[] = [
  invitationsCouple("invitations"),
  invitationsCouple("invitation-creee"),
  invitationsCouple("comptes"),
];

// RUK-09: the Apollo settings (E21.6 `apollo`), signed in as an admin, the reads answered with the mockup's values and
// its one pending change.
function apolloCouple(state: ApolloState): VisualCouple {
  const header = 'header.lhead[data-when="apollo"]';
  const notice = '.notice[data-when="apollo"]';
  const section = (title: string) => `section.sec2[aria-labelledby="${title}"]`;
  const form = (key: string) => `main section[data-setting="${key}"]`;
  const scope = section("h-scope");
  const countries = section("h-ctry");
  const basis = section("h-lb");
  return {
    id: `E21.6:${state}`,
    mockup: { file: "proto-bo-admin.html", state },
    app: {
      front: "backoffice",
      path: APOLLO_PATH,
      load: { space: "backoffice", options: { role: "admin" } },
      ready: "main h1",
      prepare: (page) => showMockupApollo(page),
    },
    windows: [
      { width: 1024, height: 768 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
    ],
    structure: { mockup: "main", app: "main" },
    parts: [
      { name: "head", mockup: header, app: "main > header" },
      { name: "notice", mockup: notice, app: "main [data-pending-request]" },
      { name: "scope", mockup: scope, app: form("apollo_scope") },
      {
        name: "countries",
        mockup: countries,
        app: form("apollo_excluded_countries"),
      },
      { name: "basis", mockup: basis, app: form("apollo_legal_basis") },
    ],
    matrix: [
      { name: "E21.6-S01", mockup: `${header} h1`, app: "main h1" },
      {
        name: "E21.6-S02",
        mockup: notice,
        app: "main [data-pending-request]",
      },
      {
        name: "E21.6-S03",
        mockup: `${scope} summary`,
        app: `${form("apollo_scope")} summary`,
      },
      {
        name: "E21.6-S04",
        mockup: `${countries} .tags .tag:first-child`,
        app: `${form("apollo_excluded_countries")} ul li:first-child`,
      },
      {
        name: "E21.6-S05",
        mockup: `${basis} dl`,
        app: `${form("apollo_legal_basis")} dl`,
      },
    ],
    zones: [{ name: "content", mockup: "main", app: "main" }],
    masks: [],
    variables: [/(?<=\/url: ).+/],
  };
}

const APOLLO_COUPLES: readonly VisualCouple[] = [apolloCouple("apollo")];

// RUK-10: the technical health (E21.7 `sante`), signed in as an admin, its five reads answered with the mockup's lines.
function healthCouple(state: HealthState): VisualCouple {
  const header = 'header.lhead[data-when="sante"]';
  const section = (title: string) => `section.sec2[aria-labelledby="${title}"]`;
  const drawn = (rank: number) => `main section:nth-of-type(${String(rank)})`;
  const availability = section("h-av");
  const worker = section("h-wk");
  const errors = section("h-err");
  return {
    id: `E21.7:${state}`,
    mockup: { file: "proto-bo-admin.html", state },
    app: {
      front: "backoffice",
      path: HEALTH_PATH,
      load: { space: "backoffice", options: { role: "admin" } },
      ready: "main h1",
      prepare: (page) => showMockupHealth(page),
    },
    windows: [
      { width: 1024, height: 768 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
    ],
    structure: { mockup: "main", app: "main" },
    parts: [
      { name: "head", mockup: header, app: "main > div > header" },
      { name: "availability", mockup: availability, app: drawn(1) },
      { name: "worker", mockup: worker, app: drawn(2) },
      { name: "errors", mockup: errors, app: drawn(3) },
    ],
    matrix: [
      { name: "E21.7-S01", mockup: `${header} h1`, app: "main h1" },
      {
        name: "E21.7-S02",
        mockup: `${availability} thead th:first-child`,
        app: `${drawn(1)} thead th:first-child`,
      },
      {
        name: "E21.7-S03",
        mockup: `${worker} dl`,
        app: `${drawn(2)} dl`,
      },
      {
        name: "E21.7-S04",
        mockup: `${errors} thead th:first-child`,
        app: `${drawn(3)} thead th:first-child`,
      },
      // E21.7-S05 (traffic, processes) has no line in the mockup: kept (E21-Q22), held by E21.7-T01.
    ],
    zones: [{ name: "content", mockup: "main", app: "main" }],
    masks: [],
    variables: [/(?<=\/url: ).+/],
  };
}

const HEALTH_COUPLES: readonly VisualCouple[] = [healthCouple("sante")];

/**
 * E01.0, the member shell, against proto-accueils.html (E01a §2, §3): the lines S02 to S16 this mockup
 * shows (S08 and S09, the ancestor and the sub-entries, are proto-compte's), the zones of N3 in RUB
 * (the column, the header, the navigation: the content of the home, E01.1, is out of zone before RUE,
 * never masked), and the address of the account masked (05 §3).
 */
function shellCouple(state: string, path: string, load: AppLoad): VisualCouple {
  return {
    id: `E01.0:${state}`,
    mockup: { file: "proto-accueils.html", state },
    // The state of the account, read after the session: the last read of the shell.
    app: { front: "web", path, load, ready: `${APP_STATE} > p` },
    structure: { mockup: ".m-col", app: APP_COLUMN },
    // The aside « Votre compte » holds the state and the foot (RUB-B §1): each read on its own.
    parts: [
      { name: "header", mockup: ".m-head", app: APP_HEADER },
      { name: "navigation", mockup: ".m-nav", app: "[data-member-nav]" },
      { name: "state", mockup: ".m-state", app: APP_STATE },
      { name: "foot", mockup: ".m-foot", app: APP_FOOT },
    ],
    matrix: [
      // The grid read on its column (256 px, full height, from lg): the height of the frame follows
      // the content of the page, out of zone before RUE.
      { name: "E01.0-S02", mockup: ".m-col", app: APP_COLUMN },
      {
        name: "E01.0-S03",
        mockup: ".m-brand",
        app: `${APP_HEADER} > a:first-child`,
      },
      {
        name: "E01.0-S04",
        mockup: ".m-head .role",
        app: `${APP_HEADER} > span`,
      },
      {
        name: "E01.0-S05",
        mockup: ".m-head .btn",
        app: `${APP_HEADER} > a[hreflang]`,
      },
      {
        name: "E01.0-S06",
        mockup: ".m-nav__link:not(.is-current)",
        app: "[data-member-nav] > ul > li > a:not([aria-current])",
      },
      {
        name: "E01.0-S07",
        mockup: ".m-nav__link.is-current",
        app: '[data-member-nav] a[aria-current="page"]',
      },
      {
        name: "E01.0-S10",
        mockup: ".m-nav__cell",
        app: "[data-member-nav] > ul > li",
      },
      {
        name: "E01.0-S11",
        mockup: ".m-state b",
        app: `${APP_STATE} > p:first-child`,
      },
      {
        name: "E01.0-S12",
        mockup: ".m-state .c2",
        app: `${APP_STATE} > p:nth-child(2)`,
      },
      { name: "E01.0-S13", mockup: ".m-state .go", app: `${APP_STATE} > a` },
      {
        name: "E01.0-S14",
        mockup: ".m-foot .btn:first-child",
        app: `${APP_FOOT} > a[hreflang]`,
      },
      { name: "E01.0-S15", mockup: ".m-foot p", app: `${APP_FOOT} > p` },
      {
        name: "E01.0-S16",
        mockup: ".m-foot .btn:last-child",
        app: `${APP_FOOT} > button`,
      },
    ],
    zones: [
      { name: "column", mockup: ".m-col", app: APP_COLUMN },
      { name: "header", mockup: ".m-head", app: APP_HEADER },
      { name: "navigation", mockup: ".m-nav", app: "[data-member-nav]" },
    ],
    masks: [
      { kind: "account-email", mockup: ".m-foot p", app: `${APP_FOOT} > p` },
    ],
    // The address of the account, the count of what is missing, and the addresses of the links: every
    // link of a mockup points to `#contenu`, and N1 compares wordings, roles and names, not targets.
    variables: [
      /[a-z0-9.+-]+@example\.test/,
      /\d+ informations manquantes/,
      /(?<=\/url: ).+/,
    ],
  };
}

// The content of a home of the application (BrandHome): the frame of the shell's main, read by its structure and its
// data-* only (RUE-05; E01a §3). The mockup's is `.m-page`; N3 reads it whole, which RUB left out of zone.
const HOME_PAGE = "[data-member-main] > div";
const HOME_SECTIONS = `${HOME_PAGE} > section`;

/** The lines of the first visit of a brand (E01.1-S01 to S13), the card of « Bien démarrer » and its five rows. */
const FIRST_VISIT_LINES: VisualCouple["matrix"] = [
  { name: "E01.1-S01", mockup: ".t-page", app: `${HOME_PAGE} h1` },
  {
    name: "E01.1-S02",
    mockup: "#mn-w",
    app: `${HOME_SECTIONS}:first-of-type h2`,
  },
  {
    name: "E01.1-S03",
    mockup: ".measure",
    app: `${HOME_SECTIONS}:first-of-type p`,
  },
  {
    name: "E01.1-S04",
    mockup: ".card",
    app: `${HOME_SECTIONS}:nth-of-type(2)`,
  },
  {
    name: "E01.1-S05",
    mockup: ".sect__bar",
    app: `${HOME_SECTIONS}:nth-of-type(2) > div:first-child > div`,
  },
  {
    name: "E01.1-S06",
    mockup: ".bar",
    app: `${HOME_SECTIONS}:nth-of-type(2) > div:first-child > svg`,
  },
  { name: "E01.1-S07", mockup: ".todo .is-done", app: "ol > li:first-child" },
  {
    name: "E01.1-S08",
    mockup: ".todo > li:nth-child(2)",
    app: "ol > li:nth-child(2)",
  },
  {
    name: "E01.1-S09",
    mockup: ".t-act .btn--primary",
    app: "ol > li:nth-child(2) a",
  },
  {
    name: "E01.1-S10",
    mockup: ".todo > li:nth-child(3)",
    app: "ol > li:nth-child(3)",
  },
  {
    name: "E01.1-S11",
    mockup: ".todo > li:nth-child(4)",
    app: "ol > li:nth-child(4)",
  },
  {
    name: "E01.1-S12",
    mockup: ".t-act .go",
    app: "ol > li:nth-child(4) button",
  },
  {
    name: "E01.1-S13",
    mockup: ".todo > li:nth-child(5)",
    app: "ol > li:nth-child(5)",
  },
] as VisualCouple["matrix"];

/** A home against proto-accueils.html (E01a §2, §3): the page and the sections read part by part, the whole page as N3. */
function homeCouple(
  state: string,
  load: AppLoad,
  parts: VisualCouple["parts"],
  matrix: VisualCouple["matrix"],
): VisualCouple {
  return {
    id: `E01.1:${state}`,
    mockup: { file: "proto-accueils.html", state },
    app: { front: "web", path: "/fr/marque", load, ready: `${HOME_PAGE} h1` },
    structure: { mockup: ".m-page", app: HOME_PAGE },
    parts,
    matrix,
    zones: [{ name: "content", mockup: ".m-page", app: HOME_PAGE }],
    masks: [],
    // The links of a mockup point to `#contenu`; N1 compares wordings, roles and names, not targets.
    variables: [/(?<=\/url: ).+/],
  };
}

// The pages of the account (RUE-07; E20a, E20b), against proto-compte.html: the frame of the shell's main, read by its
// structure and its data-* only. The mockup's is `.m-page`; it holds the blocks of every state and shows one, so that
// its lines are the visible elements of their selectors. The members are seeded as the acceptance data set does (two
// sessions, the mockup draws three: a difference of the data, not of the screen).
const ACCOUNT_PAGE = "[data-member-main] > div";
const ACCOUNT_SECTIONS = `${ACCOUNT_PAGE} > section`;
const ACCOUNT_LOAD: AppLoad = { space: "brand", options: { profile: "draft" } };

/** A page of the account against proto-compte.html (E20a §2, §3; E20b §2, §3): the whole page read at N1, N2 by lines, N3 as one zone. */
function accountCouple(
  screen: string,
  state: string,
  path: string,
  matrix: VisualCouple["matrix"],
  masks: VisualCouple["masks"],
  prepare?: (page: Page) => Promise<void>,
): VisualCouple {
  return {
    id: `${screen}:${state}` as VisualCouple["id"],
    mockup: { file: "proto-compte.html", state },
    app: {
      front: "web",
      path,
      load: ACCOUNT_LOAD,
      ready: `${ACCOUNT_PAGE} h1`,
      prepare,
    },
    structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
    parts: [],
    matrix,
    zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
    masks,
    // The address of the account, the dates (a mockup's are numeric, the application's are written), the hours, the
    // addresses of the links (every link of a mockup points to `#contenu`).
    variables: [
      /[a-z0-9.+-]+@example\.test/,
      /\d{2}\/\d{2}\/\d{4}/,
      /\d{1,2} [a-zéû]+\.? \d{4}/,
      /\d{2} h \d{2}/,
      /\d{2}:\d{2}/,
      /(?<=\/url: ).+/,
    ],
  };
}

const ACCOUNT_HEAD = `${ACCOUNT_PAGE} > header`;
const ACCOUNT_ADDRESS_MASK = {
  kind: "account-email",
} as const;

const ACCOUNT_COUPLES: readonly VisualCouple[] = [
  // E20.1, the page-menu: the title and the address of the account, the five rows, the way out.
  accountCouple(
    "E20.1",
    "hub",
    "/fr/compte",
    [
      { name: "E20.1-S01", mockup: ".t-page", app: `${ACCOUNT_PAGE} h1` },
      {
        name: "E20.1-S02",
        mockup: ".cp-head p",
        app: `${ACCOUNT_HEAD} > div:last-child`,
      },
      {
        name: "E20.1-S03",
        mockup: ".hubl li",
        app: `${ACCOUNT_PAGE} > ul > li`,
      },
      {
        name: "E20.1-S04",
        mockup: ".hubl .s",
        app: `${ACCOUNT_PAGE} > ul > li > div > div > div`,
      },
      {
        name: "E20.1-S05",
        mockup: ".hubl .chev",
        app: `${ACCOUNT_PAGE} > ul > li > svg`,
      },
      {
        name: "E20.1-S06",
        mockup: '[data-when~="hub"] > .btn',
        app: `${ACCOUNT_PAGE} > button`,
      },
    ] as VisualCouple["matrix"],
    [
      {
        ...ACCOUNT_ADDRESS_MASK,
        mockup: ".cp-head p",
        app: `${ACCOUNT_HEAD} > div:last-child`,
      },
    ],
  ),
  // E20.2, the details: the head with its save status, the form, the address (the mockup draws a status for a brand:
  // E20-Q2, S09 is left to N1).
  accountCouple(
    "E20.2",
    "infos",
    "/fr/compte/informations",
    [
      {
        name: "E20.2-S01",
        mockup: ".go.lg-hide",
        app: `${ACCOUNT_HEAD} > div:first-child a`,
      },
      {
        name: "E20.2-S02",
        mockup: ".cp-head .row.between",
        app: `${ACCOUNT_HEAD} > div:nth-child(2)`,
      },
      { name: "E20.2-S03", mockup: ".save", app: "[data-save-state]" },
      {
        name: "E20.2-S04",
        mockup: ".cp-head > p.c2",
        app: `${ACCOUNT_HEAD} > p`,
      },
      {
        name: "E20.2-S05",
        mockup: "#h-acc",
        app: `${ACCOUNT_SECTIONS}:first-of-type h2`,
      },
      {
        name: "E20.2-S06",
        mockup: "#i-co",
        app: `${ACCOUNT_SECTIONS}:first-of-type input[readonly]`,
      },
      {
        name: "E20.2-S07",
        mockup: "#i-country",
        app: `${ACCOUNT_SECTIONS}:first-of-type select`,
      },
      {
        name: "E20.2-S08",
        mockup: ".seg",
        app: `${ACCOUNT_SECTIONS}:first-of-type fieldset > span`,
      },
      {
        name: "E20.2-S10",
        mockup: "#h-mail",
        app: `${ACCOUNT_SECTIONS}:last-of-type h2`,
      },
      {
        name: "E20.2-S11",
        mockup: ".ro",
        app: `${ACCOUNT_SECTIONS}:last-of-type > div:nth-child(2)`,
      },
      {
        name: "E20.2-S12",
        mockup: ".ro .btn",
        app: `${ACCOUNT_SECTIONS}:last-of-type button`,
      },
      {
        name: "E20.2-S13",
        mockup: ".sec > p.sm",
        app: `${ACCOUNT_SECTIONS}:last-of-type > p`,
      },
    ] as VisualCouple["matrix"],
    [
      {
        ...ACCOUNT_ADDRESS_MASK,
        mockup: ".ro > span",
        app: `${ACCOUNT_SECTIONS}:last-of-type > div:nth-child(2) > div`,
      },
    ],
  ),
  // E20.3, the first step of the change of address: the three steps, the field, what the check does, the two buttons.
  // The two other states of the mockup (the two codes, done) need an open request that no loader writes (EC-RUE-08-1).
  accountCouple(
    "E20.3",
    "email",
    "/fr/compte/informations",
    [
      {
        name: "E20.3-S01",
        mockup: ".eprog",
        app: `${ACCOUNT_SECTIONS}:last-of-type ol`,
      },
      {
        name: "E20.3-S03",
        mockup: "#new-mail",
        app: `${ACCOUNT_SECTIONS}:last-of-type input[type=email]`,
      },
      {
        name: "E20.3-S05",
        mockup: '[data-when~="email"] > p.xs',
        app: `${ACCOUNT_SECTIONS}:last-of-type form > p`,
      },
      {
        name: "E20.3-S06",
        mockup: "#nm-go",
        app: `${ACCOUNT_SECTIONS}:last-of-type form button[type=submit]`,
      },
    ] as VisualCouple["matrix"],
    [],
    // « Changer d'adresse »: a click that opens step 1 in the page, no request.
    async (page) => {
      await page.getByRole("button", { name: "Changer d'adresse" }).click();
      await page.locator("input[type=email]").waitFor({ state: "attached" });
    },
  ),
  // E20.4, the preferences: the state in its panel, the one action, what withdrawing does not change.
  accountCouple(
    "E20.4",
    "preferences",
    "/fr/compte/preferences",
    [
      { name: "E20.4-S01", mockup: ".cp-head", app: ACCOUNT_HEAD },
      {
        name: "E20.4-S02",
        mockup: "#h-pref",
        app: `${ACCOUNT_SECTIONS}:first-of-type h2`,
      },
      {
        name: "E20.4-S03",
        mockup: ".ro",
        app: `${ACCOUNT_SECTIONS}:first-of-type > div:nth-child(2)`,
      },
      {
        name: "E20.4-S04",
        mockup: "#pref-btn",
        app: `${ACCOUNT_SECTIONS}:first-of-type button`,
      },
      {
        name: "E20.4-S05",
        mockup: "#pref-help",
        app: `${ACCOUNT_SECTIONS}:first-of-type > div > p`,
      },
      {
        name: "E20.4-S07",
        mockup: "#h-keep",
        app: `${ACCOUNT_SECTIONS}:last-of-type h2`,
      },
      {
        name: "E20.4-S08",
        mockup: ".keeps",
        app: `${ACCOUNT_SECTIONS}:last-of-type ul`,
      },
    ] as VisualCouple["matrix"],
    [],
  ),
  // E20.5, the sessions: the list, this device, the help, the fold that closes them all.
  accountCouple(
    "E20.5",
    "sessions",
    "/fr/compte/sessions",
    [
      { name: "E20.5-S01", mockup: ".cp-head", app: ACCOUNT_HEAD },
      {
        name: "E20.5-S02",
        mockup: "#h-ses",
        app: `${ACCOUNT_SECTIONS}:first-of-type > h2`,
      },
      {
        name: "E20.5-S03",
        mockup: ".slist li > svg",
        app: `${ACCOUNT_SECTIONS}:first-of-type li > div:first-child > svg`,
      },
      {
        name: "E20.5-S04",
        mockup: ".slist .t",
        app: `${ACCOUNT_SECTIONS}:first-of-type li p`,
      },
      {
        name: "E20.5-S05",
        mockup: ".badge--info",
        app: `${ACCOUNT_SECTIONS}:first-of-type li > div > div:nth-child(2) > div > span`,
      },
      {
        name: "E20.5-S06",
        mockup: "[data-close-s]",
        app: `${ACCOUNT_SECTIONS}:first-of-type li button`,
      },
      {
        name: "E20.5-S07",
        mockup: ".sec > .xs",
        app: `${ACCOUNT_SECTIONS}:first-of-type > p`,
      },
      {
        name: "E20.5-S08",
        mockup: "details.danger > summary",
        app: `${ACCOUNT_PAGE} > details > summary`,
      },
    ] as VisualCouple["matrix"],
    [],
  ),
];

// The entry pages of the application (AuthLayout, C50), read by their structure alone: the layout is not changed
// for its comparison. The mockup's page is `.a-page`: a head, then a main that holds one column.
// « Mes réseaux », formerly « Mes vérifications » (D107: its selectors follow the rows « Compte » and « Audience »), and the proof of ownership (RUI-02; E14, matrix of E14-verifications.md), against
// proto-verifications.html. A creator and the lines each state of the mockup shows; the two states of the proof are
// reached by the member's own gestures, the one place where a request is opened (E14-Q2).
function verificationCouple(
  screen: "E14.1" | "E14.2" | "E14.3" | "E14.4",
  state: string,
  path: string,
  options: Extract<AppLoad, { space: "creator" }>["options"],
  matrix: VisualCouple["matrix"],
  prepare?: (page: Page) => Promise<void>,
): VisualCouple {
  return {
    id: `${screen}:${state}`,
    mockup: { file: "proto-verifications.html", state },
    app: {
      front: "web",
      path,
      // The dates of the badges and of the refusals count from the instant the page's clock is frozen at (RUFT-7).
      load: {
        space: "creator",
        options: { ...options, verificationAt: MOCKUP_INSTANT },
      },
      // E14.4 is reached from the hub by the creator's own click: the address of a contest names a decision.
      ready:
        screen === "E14.1" || screen === "E14.4"
          ? "[data-verification-line]"
          : "[data-step]",
      prepare,
    },
    structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
    parts: [],
    matrix,
    zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
    masks: [],
    // The handles, the dates, the code (drawn at each request) and the addresses of the links.
    variables: [
      /@lea\.cuisine|camille_cuisine|azur_recette_tt/,
      /(1er|\d{1,2}) [a-zéû]+\.? \d{4}/,
      /INFLUX-[0-9A-Z]+/,
      /(?<=\/url: ).+/,
    ],
  };
}

const HUB_PATH = "/fr/compte/verifications";
const OWNERSHIP_PATH =
  "/fr/compte/profil/verification/propriete?network=tiktok";
const TIKTOK_LINE = {
  verification: [],
  networks: [{ networkCode: "tiktok", handle: "azur_recette_tt" }],
} as const;
const OWNERSHIP_PAGE_HEAD = `${ACCOUNT_PAGE} > header`;

/** The click that opens the request, then the code on screen. */
async function askCode(page: Page): Promise<void> {
  await page
    .getByRole("button", {
      name: frVerification.ownership.affirm.continue,
      exact: true,
    })
    .click();
  await page.locator("[data-ownership-code]").waitFor();
}

/** The code asked, then the request sent: the second step. */
async function sendRequest(page: Page): Promise<void> {
  await askCode(page);
  await page
    .getByRole("button", {
      name: frVerification.ownership.code.pasted,
      exact: true,
    })
    .click();
  await page.locator('[data-step="confirm"]').waitFor();
}

const AUDIENCE_PATH = `${AUDIENCE.fr}?network=instagram`;
const INSTAGRAM_ACCOUNT_BADGE = {
  kind: "badge",
  networkCode: "instagram",
  level: "account_verified",
  state: "active",
} as const;
/** The head of the four states: its title (the condition under it is read at N1). */
const AUDIENCE_HEAD: VisualCouple["matrix"] = [
  {
    name: "E14.3-S01",
    mockup: ".vp-head .t-page",
    app: `${OWNERSHIP_PAGE_HEAD} h1`,
  },
];

/** The member's own click that opens the request, then the deposit (E14-Q2). */
async function openAudience(page: Page): Promise<void> {
  await page
    .getByRole("button", {
      name: frVerification.audience.affirm.continue,
      exact: true,
    })
    .click();
  await page.locator('[data-step="deposit"]').waitFor();
}

/** A capture kept and a PDF refused beside it, as the mockup's deposit (E14.3-CA04). */
async function depositWithFailure(page: Page): Promise<void> {
  await openAudience(page);
  await page
    .locator("[data-pieces] input[type=file]")
    .setInputFiles([EVIDENCE_FIXTURE]);
  await page.locator("[data-pieces] [data-piece]").waitFor();
  await page
    .locator("[data-pieces] input[type=file]")
    .setInputFiles(PDF_REPORT);
  await page.locator('[data-pieces] [data-file-state="failed"]').waitFor();
}

/** A capture kept, then the request sent: the pieces read only. */
async function sendAudience(page: Page): Promise<void> {
  await openAudience(page);
  await page
    .locator("[data-pieces] input[type=file]")
    .setInputFiles([EVIDENCE_FIXTURE]);
  await page.locator("[data-pieces] [data-piece]").waitFor();
  await page
    .getByRole("button", {
      name: frVerification.audience.deposit.submit,
      exact: true,
    })
    .click();
  await page.locator('[data-step="sent"]').waitFor();
}

/** The words of the contest, as the mockup's follow-up writes them. */
const APPEAL_WORDS =
  "Le code était bien dans ma biographie le 23 novembre ; mon profil était public ce jour-là.";
const REFUSED_OWNERSHIP = {
  verification: [
    {
      kind: "refusal",
      networkCode: "tiktok",
      reason: "ownership_not_proven",
    },
  ],
} as const;

/** From the hub, the refusal contested: the form. */
async function openAppeal(page: Page): Promise<void> {
  await page.locator("[data-appeal-link]").first().click();
  await page.locator("[data-appeal-form]").waitFor();
}

/** The contest sent by the creator's own gestures: its follow-up. */
async function sendAppeal(page: Page): Promise<void> {
  await openAppeal(page);
  await page
    .getByRole("radio", {
      name: frVerification.appeal.reason.misread,
      exact: true,
    })
    .check();
  await page.locator("#appeal-text").fill(APPEAL_WORDS);
  await page
    .getByRole("button", {
      name: frVerification.appeal.form.submit,
      exact: true,
    })
    .click();
  await page.locator('[data-dispute="open"]').waitFor();
}

/** The contest sent, then decided by the database as a colleague's door would: its issue. */
function appealDecided(state: "upheld" | "overturned") {
  return async (page: Page): Promise<void> => {
    await sendAppeal(page);
    const requestId = new URL(page.url()).searchParams.get("request") ?? "";
    await decideDisputeOfRefusal(requestId, state);
    await page.reload();
    await page.locator(`[data-dispute="${state}"]`).waitFor();
  };
}

const APPEAL_HEAD: VisualCouple["matrix"][number] = {
  name: "E14.4-S01",
  mockup: ".vp-head .t-page",
  app: `${OWNERSHIP_PAGE_HEAD} h1`,
};

const VERIFICATION_COUPLES: readonly VisualCouple[] = [
  // E14.1, a badge, a badge to refresh, a refusal open to contest and a network with nothing filled in.
  verificationCouple(
    "E14.1",
    "hub",
    HUB_PATH,
    {
      verification: [
        {
          kind: "badge",
          networkCode: "instagram",
          level: "account_verified",
          state: "active",
        },
        {
          kind: "badge",
          networkCode: "instagram",
          level: "audience_verified",
          state: "to_refresh",
        },
        {
          kind: "refusal",
          networkCode: "tiktok",
          reason: "ownership_not_proven",
        },
      ],
      networks: [{ networkCode: "youtube", handle: null }],
    },
    [
      {
        name: "E14.1-S02",
        mockup: ".vp-head p.c2",
        app: `${ACCOUNT_HEAD} > p`,
      },
      {
        name: "E14.1-S03",
        mockup: ".notice--warning",
        app: `${ACCOUNT_PAGE} > div:has(a[href^="#reseau-"])`,
      },
      {
        name: "E14.1-S04",
        mockup: ".sec > h2",
        app: "[data-verification-line] h2",
      },
      {
        name: "E14.1-S05",
        mockup: ".badge--verified",
        app: '[data-badge="account_verified"] > :first-child',
      },
      {
        name: "E14.1-S07",
        mockup: ".badge--error",
        app: '[data-request-badge="refused"] > :first-child',
      },
      {
        name: "E14.1-S08",
        mockup: ".sec .v > .link.sm",
        // D107: the handle and the link are filled in by « Modifier », the page of the line
        app: '[data-verification-line="youtube"] [data-networks-edit="account_verified"]',
      },
      {
        name: "E14.1-S09",
        mockup: ".badge--warning",
        app: '[data-badge="audience_verified"] > :first-child',
      },
      {
        name: "E14.1-S10",
        mockup: "#v-tt .vrow:last-child .why",
        app: '[data-verification-line="tiktok"] [data-verification-row="audience_verified"] [data-not-verified]',
      },
      { name: "E14.1-S11", mockup: ".vp > p.xs", app: `${ACCOUNT_PAGE} > p` },
    ],
  ),
  // E14.1, one network filled in and nothing verified: the button of the proof, the condition of the audience.
  verificationCouple("E14.1", "hub-vide", HUB_PATH, { verification: [] }, [
    { name: "E14.1-S02", mockup: ".vp-head p.c2", app: `${ACCOUNT_HEAD} > p` },
    {
      name: "E14.1-S04",
      mockup: "#h-ig",
      app: "[data-verification-line] h2",
    },
    {
      name: "E14.1-S06",
      mockup: "#v-ig .btn--secondary",
      app: '[data-verification-action="start"]',
    },
    {
      name: "E14.1-S10",
      mockup: '#v-ig .vrow:last-child .why[data-when="hub-vide"]',
      app: '[data-verification-row="audience_verified"] [data-not-verified]',
    },
    { name: "E14.1-S11", mockup: ".vp > p.xs", app: `${ACCOUNT_PAGE} > p` },
  ]),
  // E14.2, the code and its instructions, then the request sent.
  verificationCouple(
    "E14.2",
    "propriete",
    OWNERSHIP_PATH,
    TIKTOK_LINE,
    [
      {
        name: "E14.2-S01",
        mockup: ".vp-meta",
        app: "[data-step]",
      },
      {
        name: "E14.2-S02",
        mockup: ".aff h3",
        app: "[data-check-lists] h3",
      },
      {
        name: "E14.2-S03",
        // The box, not its value: the code is drawn at each request and its width follows its letters.
        mockup: ".vp .code",
        app: "[data-ownership-code] > div:first-child",
      },
      {
        name: "E14.2-S04",
        mockup: ".sec ol.steps li",
        app: `${ACCOUNT_PAGE} section ol > li`,
      },
      {
        name: "E14.2-S05",
        mockup: ".notice--info",
        app: `${ACCOUNT_PAGE} > div > div:has(+ details)`,
      },
      {
        name: "E14.2-S06",
        mockup: "details.fold > summary",
        app: `${ACCOUNT_PAGE} details > summary`,
      },
      {
        name: "E14.2-S07",
        mockup: ".actions .btn--primary",
        app: `${ACCOUNT_PAGE} > div > div:last-child > button:first-child`,
      },
    ],
    askCode,
  ),
  verificationCouple(
    "E14.2",
    "propriete-envoyee",
    OWNERSHIP_PATH,
    TIKTOK_LINE,
    [
      {
        name: "E14.2-S01",
        mockup: `.vp-head .t-page`,
        app: `${OWNERSHIP_PAGE_HEAD} h1`,
      },
      {
        name: "E14.2-S03",
        // The box, not its value: the code is drawn at each request and its width follows its letters.
        mockup: ".vp .code",
        app: "[data-ownership-code] > div:first-child",
      },
      {
        name: "E14.2-S05",
        mockup: ".notice--info",
        app: `${ACCOUNT_PAGE} > div > div:has(+ div a)`,
      },
      {
        name: "E14.2-S08",
        mockup: ".notice--success",
        app: `${ACCOUNT_PAGE} > div > div:first-child`,
      },
      {
        name: "E14.2-S09",
        mockup: '.actions[data-when="propriete-envoyee"] .btn',
        app: `${ACCOUNT_PAGE} a[href$="/compte/verifications"][class*="border"]`,
      },
    ],
    sendRequest,
  ),
  // E14.3, the deposit with a file refused beside a piece kept, then the request sent (RUI line 03).
  verificationCouple(
    "E14.3",
    "audience",
    AUDIENCE_PATH,
    { verification: [INSTAGRAM_ACCOUNT_BADGE] },
    [
      ...AUDIENCE_HEAD,
      {
        name: "E14.3-S03",
        mockup: ".chk h3",
        app: "[data-instructions] h3",
      },
      {
        name: "E14.3-S04",
        mockup: "#files li",
        app: "[data-pieces] li",
      },
      {
        name: "E14.3-S05",
        mockup: "#add",
        app: "[data-pieces] > div:last-child > button",
      },
      {
        name: "E14.3-S06",
        mockup: "#send-aud",
        app: '[data-step="deposit"] > div:last-child button:first-child',
      },
    ],
    depositWithFailure,
  ),
  verificationCouple(
    "E14.3",
    "audience-examen",
    AUDIENCE_PATH,
    { verification: [INSTAGRAM_ACCOUNT_BADGE] },
    [
      ...AUDIENCE_HEAD,
      {
        name: "E14.3-S04",
        mockup: "#files li",
        app: "[data-pieces] li",
      },
      {
        name: "E14.3-S07",
        mockup: '.notice--info[data-when="audience-examen"]',
        app: '[data-step="sent"] > div:first-child',
      },
    ],
    sendAudience,
  ),
  verificationCouple(
    "E14.3",
    "audience-refusee",
    AUDIENCE_PATH,
    {
      verification: [
        INSTAGRAM_ACCOUNT_BADGE,
        {
          kind: "refusal",
          networkCode: "instagram",
          reason: "evidence_too_old",
          level: "audience_verified",
        },
      ],
    },
    [
      ...AUDIENCE_HEAD,
      {
        name: "E14.3-S08",
        mockup: '.notice--warning[data-when="audience-refusee"]',
        app: '[data-request="refused"]',
      },
    ],
  ),
  verificationCouple(
    "E14.3",
    "audience-accordee",
    AUDIENCE_PATH,
    {
      verification: [
        INSTAGRAM_ACCOUNT_BADGE,
        {
          kind: "badge",
          networkCode: "instagram",
          level: "audience_verified",
          state: "active",
        },
      ],
    },
    [
      ...AUDIENCE_HEAD,
      {
        name: "E14.3-S09",
        mockup: 'section[data-when="audience-accordee"] > .badge',
        app: '[data-step="done"] [data-badge="audience_verified"] > :first-child',
      },
      {
        name: "E14.3-S11",
        mockup: 'section[data-when="audience-accordee"] > p.sm:last-child',
        app: '[data-step="done"] > p',
      },
    ],
  ),
  // E14.4, the form of the contest of a refusal, its follow-up, then its two issues (RUI line 04).
  verificationCouple(
    "E14.4",
    "contestation",
    HUB_PATH,
    REFUSED_OWNERSHIP,
    [
      APPEAL_HEAD,
      {
        name: "E14.4-S02",
        mockup: "#ct-r label.choice",
        app: "[data-appeal-form] fieldset label",
      },
      {
        name: "E14.4-S03",
        mockup: "#ct-t",
        app: "[data-appeal-form] textarea",
      },
      {
        name: "E14.4-S04",
        mockup: "#f-ct > p.xs",
        app: "[data-appeal-form] > p:last-child",
      },
      {
        name: "E14.4-S05",
        mockup: "#ct-send",
        app: '[data-appeal-form] button[type="submit"]',
      },
    ],
    openAppeal,
  ),
  verificationCouple(
    "E14.4",
    "contestation-envoyee",
    HUB_PATH,
    REFUSED_OWNERSHIP,
    [
      APPEAL_HEAD,
      {
        name: "E14.4-S06",
        mockup: '.notice--success[data-when="contestation-envoyee"]',
        app: "[data-dispute] > h2 + div",
      },
      {
        name: "E14.4-S07",
        mockup: "dl.props dt",
        app: "[data-dispute] dt",
      },
    ],
    sendAppeal,
  ),
  verificationCouple(
    "E14.4",
    "contestation-maintenue",
    HUB_PATH,
    REFUSED_OWNERSHIP,
    [
      APPEAL_HEAD,
      { name: "E14.4-S07", mockup: "dl.props dt", app: "[data-dispute] dt" },
      {
        name: "E14.4-S08",
        mockup: '.notice--warning[data-when="contestation-maintenue"]',
        app: "[data-dispute] + section > h2 + div",
      },
    ],
    appealDecided("upheld"),
  ),
  verificationCouple(
    "E14.4",
    "contestation-infirmee",
    HUB_PATH,
    REFUSED_OWNERSHIP,
    [
      APPEAL_HEAD,
      { name: "E14.4-S07", mockup: "dl.props dt", app: "[data-dispute] dt" },
      {
        name: "E14.4-S08",
        mockup: '.notice--success[data-when="contestation-infirmee"]',
        app: "[data-dispute] + section > h2 + div",
      },
    ],
    appealDecided("overturned"),
  ),
];

// The page of a brand seen by a creator (RUI-05; E05b.1, matrix of E05b-page-marque.md), against proto-marque.html: a
// creator, a brand with a published profile and two published campaigns; the page is reached by the creator's own
// clicks, from the feed to the record, then « Voir la page de la marque » (F0 Q5 a), its address naming the campaign.
const BRAND_PAGE = "[data-brand-page]";
const BRAND_HERO = "[data-brand-hero]";
const BRAND_ASIDE = "[data-sticky-aside]";

/** From the feed, the record of the first campaign of the brand, then the page of its brand. */
async function openBrandPage(page: Page): Promise<void> {
  await page
    .locator("[data-feed-card]")
    .filter({ hasText: BRAND_DATA.pageCampaigns[0] })
    .first()
    .getByRole("link")
    .first()
    .click();
  await page.locator("[data-brand-page-link]").click();
  await page.locator('[data-brand-page="ready"]').waitFor();
}

const BRAND_PAGE_COUPLE: VisualCouple = {
  id: "E05b.1:createur",
  mockup: { file: "proto-marque.html", state: "createur" },
  app: {
    front: "web",
    path: "/fr/campagnes",
    load: { space: "creator", options: { brandPage: true } },
    ready: "[data-feed-card]",
    prepare: openBrandPage,
  },
  structure: { mockup: ".m-page", app: BRAND_PAGE },
  parts: [],
  matrix: [
    {
      name: "E05b.1-S01",
      mockup: ".m-page > a.go",
      app: "[data-brand-page-back]",
    },
    {
      name: "E05b.1-S02",
      mockup: ".hero .logo-plate",
      app: `${BRAND_HERO} > span:first-child`,
    },
    { name: "E05b.1-S03", mockup: ".hero h1", app: `${BRAND_HERO} h1` },
    {
      name: "E05b.1-S05",
      mockup: ".hero__meta span:last-child",
      app: `${BRAND_HERO} h1 + div > span:last-child`,
    },
    { name: "E05b.1-S07", mockup: ".keyfig", app: "[data-key-figures]" },
    {
      name: "E05b.1-S14",
      mockup: "#bio",
      app: "[data-brand-page-presentation] p",
    },
    {
      name: "E05b.1-S15",
      mockup: "#more",
      app: "[data-brand-page-presentation] button",
    },
    { name: "E05b.1-S16", mockup: "#h-camp", app: "#brand-page-campaigns" },
    {
      name: "E05b.1-S17",
      mockup: ".camps li",
      app: "[data-brand-page-campaigns] li",
    },
    {
      name: "E05b.1-S24",
      mockup: ".props + p",
      app: "[data-brand-page-work] > p",
    },
    {
      name: "E05b.1-S25",
      mockup: ".box .fig-big",
      app: `${BRAND_ASIDE} p:first-child`,
    },
    {
      name: "E05b.1-S26",
      mockup: ".box .btn--primary",
      app: `${BRAND_ASIDE} a[href^="#"]`,
    },
    {
      name: "E05b.1-S27",
      mockup: ".box > p.sm",
      app: `${BRAND_ASIDE} [data-brand-page-no-contact]`,
    },
    { name: "E05b.1-S28", mockup: ".mbar", app: "[data-mobile-action-bar]" },
  ],
  zones: [{ name: "content", mockup: ".m-page", app: BRAND_PAGE }],
  masks: [],
  // The names of the brand and of its campaigns, the dates, the counts and the addresses of the links.
  variables: [
    /Terre & Thé|T&T|Maison Azur|MA/,
    /Infusions du matin|Coffret de Noël/,
    /(1er|\d{1,2}) [a-zéû]+\.?( \d{4})?/,
    /(?<=\/url: ).+/,
    new RegExp(frCampaign.brandPage.back.replace(/[«»{}]/g, ".")),
  ],
};

// The wizard of a creator's profile (RUF-02 to RUF-06; E03.1 to E03.5, matrices of E03a-profil-createur-etapes.md and
// E03c-profil-createur-etapes-4-5.md), against proto-profil.html: a creator with nothing written, who types what the
// mockup shows (steps 3 to 5: the lines of the mockup are written beforehand, step 5 deposits its two visuals). The pause of the
// automatic save never ends on the frozen clock, so the foot reads « Enregistré automatiquement » as the mockup does.
const WIZARD = "[data-wizard]";
const WIZARD_META = `${WIZARD} ol + div`;
const WIZARD_FOOT = `${WIZARD} > div:last-child`;
const PRESENTATION = '[data-section="presentation"]';
const EDITORIAL = '[data-section="editorial"]';
const fieldOf = (key: string) => `#creator-profile-${key}`;

/**
 * The mockup's alias in place of the one drawn at the sign-up, in the answer of the front: how its sentence wraps, and
 * so the position of every line under it, must not change from a run to the next.
 */
async function showMockupAlias(
  page: Page,
  ready: string = PRESENTATION,
  /** The handle the loader drew at random (`l3f11_…`), written as the mockup's: a region is named by it. */
  handle?: string,
): Promise<void> {
  await page.route("**/api/v1/me/creator-profile", async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as Record<string, unknown>;
    const answered = { ...body, alias: "93JMS4" };
    await route.fulfill({
      response,
      json:
        handle === undefined
          ? answered
          : (JSON.parse(
              JSON.stringify(answered).replace(/l3f11_[0-9a-f]{10}/g, handle),
            ) as unknown),
    });
  });
  if (handle !== undefined) {
    // The networks and their audiences answer the handle the loader drew: the mockup's is written in its place.
    await page.route(
      "**/api/v1/me/creator-profile/networks**",
      async (route) => {
        if (route.request().method() !== "GET") {
          await route.continue();
          return;
        }
        const response = await route.fetch();
        await route.fulfill({
          response,
          body: (await response.text()).replace(/l3f11_[0-9a-f]{10}/g, handle),
        });
      },
    );
  }
  // The preview of « Mon profil » (D97) draws the alias of its own answer: every `alias` of it is the mockup's.
  await page.route("**/api/v1/me/creator-profile/preview", async (route) => {
    const response = await route.fetch();
    const aliased = (value: unknown): unknown =>
      Array.isArray(value)
        ? value.map(aliased)
        : value !== null && typeof value === "object"
          ? Object.fromEntries(
              Object.entries(value).map(([key, each]) => [
                key,
                key === "alias" ? "93JMS4" : aliased(each),
              ]),
            )
          : value;
    await route.fulfill({ response, json: aliased(await response.json()) });
  });
  await page.reload();
  await page.locator(ready).first().waitFor();
  await page.clock.runFor(SETTLE_DELAY_MS);
  await page.evaluate(() => document.fonts.ready);
}

async function typePresentation(page: Page): Promise<void> {
  await showMockupAlias(page);
  await page
    .locator(fieldOf("headline"))
    .fill("Cuisine végétale de saison, recettes simples pour toute la famille");
  await page
    .locator(fieldOf("bio"))
    .fill(
      "Je partage chaque semaine des recettes végétales de saison, testées dans ma cuisine bruxelloise avec mes deux enfants. Je travaille avec des marques qui partagent mes valeurs, en privilégiant des contenus sincères, soignés et utiles à ma communauté.",
    );
  await page
    .getByLabel(frCreatorProfile.experience["6_20"], { exact: true })
    .check();
  await page.locator(fieldOf("legalFirstName")).fill("Léa");
  await page.locator(fieldOf("legalLastName")).fill("Dumont");
  await page.locator(fieldOf("contactPhone")).fill("+32 470 12 34 56");
  await page.locator("body").click({ position: { x: 1, y: 1 } });
}

async function typeEditorial(page: Page): Promise<void> {
  await page.locator(fieldOf("primaryTopic")).selectOption("food");
  await page.locator(fieldOf("publicationLanguages")).selectOption("fr");
  await page.locator(fieldOf("publicationLanguages")).selectOption("nl");
  await page.locator("body").click({ position: { x: 1, y: 1 } });
}

/** The head and the foot of the frame, shared by the steps. */
const WIZARD_COUPLE_LINES: VisualCouple["matrix"] = [
  { name: "E03.1-S01", mockup: "#wz-title", app: `${WIZARD} h1` },
  { name: "E03.1-S02", mockup: "#wz-count", app: `${WIZARD} h1 + span` },
  { name: "E03.1-S03", mockup: "#segs", app: `${WIZARD} ol` },
  {
    name: "E03.1-S04",
    mockup: "#wz-time",
    app: `${WIZARD_META} > span:first-child > span:first-child`,
  },
  {
    name: "E03.1-S05",
    mockup: "#later",
    app: `${WIZARD_META} > span:last-child > button`,
  },
  {
    name: "E03.1-S10",
    mockup: "#wz-foot .save",
    app: `${WIZARD_FOOT} > [data-save-state]`,
  },
  {
    name: "E03.1-S11",
    mockup: "#next",
    app: `${WIZARD_FOOT} > button:last-child`,
  },
];

const NETWORKS = '[data-section="networks"]';
const networkLine = (code: string) => `[data-network-line="${code}"]`;

/** The three lines of the mockup; TikTok's link is typed afterwards, to another network, as the mockup shows it. */
const MOCKUP_NETWORKS = [
  {
    networkCode: "instagram",
    handle: "@lea.cuisine.vegetale",
    profileUrl: "https://www.instagram.com/lea.cuisine.vegetale",
    followers: 48200,
    posts: 14,
    comments: 62,
  },
  {
    networkCode: "tiktok",
    handle: "@lea.cuisine",
    profileUrl: "https://www.tiktok.com/@lea.cuisine",
    followers: 6300,
    posts: 5,
    comments: 18,
  },
  {
    networkCode: "youtube",
    handle: "@leacuisine",
    profileUrl: "https://www.youtube.com/@leacuisine",
    followers: 12400,
    posts: 4,
    comments: 35,
  },
] as const;

/** Longer than the pause before a typed value is saved. */
const PAUSE_OF_SAVE_MS = 5_000;

const NETWORK_COUPLE_LINES: VisualCouple["matrix"] = [
  {
    name: "E03.3-S01",
    mockup: '[data-step="3"] > p.row',
    app: `${NETWORKS} > p:first-child`,
  },
  {
    name: "E03.3-S02",
    mockup: ".legend-star",
    app: "[data-primary-legend]",
  },
  {
    name: "E03.3-S03",
    mockup: '[data-net="Instagram"] .net__head',
    app: `${networkLine("instagram")} [data-network-head]`,
  },
  {
    name: "E03.3-S04",
    mockup: '[data-net="Instagram"] .star',
    app: `${networkLine("instagram")} [data-network-head] > button`,
  },
  {
    name: "E03.3-S05",
    mockup: '[data-net="Instagram"] .badge--success.done',
    app: `${networkLine("instagram")} [data-network-head] > ul > li`,
  },
  {
    name: "E03.3-S07",
    mockup: "#ig-h",
    app: `${networkLine("instagram")} input[name$="-handle"]`,
  },
  {
    name: "E03.3-S08",
    mockup: "#ig-f",
    app: `${networkLine("instagram")} input[name$="-followers"]`,
  },
  {
    name: "E03.3-S09",
    mockup: "#ig-f-b",
    app: `${networkLine("instagram")} [data-band-of="followers"]`,
  },
  {
    name: "E03.3-S11",
    mockup: "#n-ig details.opt summary",
    app: `${networkLine("instagram")} details[data-fold] summary`,
  },
  { name: "E03.3-S12", mockup: "#add-net", app: "#creator-network-add" },
];

/**
 * A couple of step 3. The mockup is an accordion, Instagram open (`etape-3`) or every row open (`etape-3-tout`); since
 * D100 the application draws the list of the networks, one page each: both states are compared with that list.
 */
function networksCouple(
  state: "etape-3" | "etape-3-tout",
  matrix: VisualCouple["matrix"],
): VisualCouple {
  return {
    id: `E03.3:${state}`,
    mockup: { file: "proto-profil.html", state },
    app: {
      front: "web",
      path: "/fr/compte/profil?step=3",
      load: {
        space: "creator",
        options: { profile: "bare", filledNetworks: MOCKUP_NETWORKS },
      },
      ready: NETWORKS,
      prepare: async (page) => {
        await page.clock.runFor(SETTLE_DELAY_MS);
      },
    },
    structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
    parts: [],
    matrix: [...NETWORK_COUPLE_LINES, ...matrix],
    zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
    masks: [],
    // The addresses of the links.
    variables: [/(?<=\/url: ).+/],
  };
}

function wizardCouple(
  screen: "E03.1" | "E03.2",
  step: 1 | 2,
  matrix: VisualCouple["matrix"],
  prepare: (page: Page) => Promise<void>,
): VisualCouple {
  const state = `etape-${step}`;
  return {
    id: `${screen}:${state}`,
    mockup: { file: "proto-profil.html", state },
    app: {
      front: "web",
      path: `/fr/compte/profil?step=${step}`,
      load: { space: "creator", options: { profile: "bare" } },
      ready: step === 1 ? PRESENTATION : EDITORIAL,
      prepare,
    },
    structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
    parts: [],
    matrix,
    zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
    masks: [],
    // The addresses of the links.
    variables: [/(?<=\/url: ).+/],
  };
}

const AUDIENCE_STEP = '[data-section="audience"]';
const AUDIENCE_STEP_LINE = `${AUDIENCE_STEP} [data-audience-line="instagram"]`;
const audienceField = (field: string) => `${AUDIENCE_STEP} [id$="-${field}"]`;

/** The main country of the mockup and its share, saved: « Autres » is the API's, written once it holds the entry. */
async function typeAudience(page: Page): Promise<void> {
  await page.locator(audienceField("mainCode")).selectOption("BE");
  await page.locator(audienceField("mainShare")).fill("42");
  await page.locator("body").click({ position: { x: 1, y: 1 } });
  await page.clock.runFor(PAUSE_OF_SAVE_MS);
  await page.locator(`${AUDIENCE_STEP} [data-remainder="countries"]`).waitFor();
  await page.clock.runFor(SETTLE_DELAY_MS);
}

/**
 * Step 4, taken by the anchor of the mockup (its selector of states has none): Instagram and TikTok, as it shows. Since
 * D107 (RUH-R6c) the step is a list and a page per network: the app is the page of the main account, the mockup's choice
 * of the network (E03.4-S01) is no longer drawn and leaves the matrix.
 */
const AUDIENCE_COUPLE: VisualCouple = {
  id: "E03.4:etape-4",
  mockup: { file: "proto-profil.html", state: "etape-4" },
  app: {
    front: "web",
    path: "/fr/compte/profil?step=4&network=instagram",
    load: {
      space: "creator",
      options: {
        profile: "bare",
        filledNetworks: MOCKUP_NETWORKS.slice(0, 2),
      },
    },
    ready: AUDIENCE_STEP_LINE,
    prepare: typeAudience,
  },
  structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
  parts: [],
  matrix: [
    {
      name: "E03.4-S02",
      mockup: "#a-s1",
      app: audienceField("mainShare"),
    },
    {
      name: "E03.4-S03",
      mockup: "#sum-c",
      app: `${AUDIENCE_STEP} p:has(> [data-total="countries"])`,
    },
    { name: "E03.4-S04", mockup: "#age1", app: audienceField("age18_24") },
    { name: "E03.4-S05", mockup: "#g1", app: audienceField("genderfemale") },
  ],
  zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
  masks: [],
  // The addresses of the links.
  variables: [/(?<=\/url: ).+/],
};

const OFFER_STEP = '[data-section="offer"]';

/**
 * The day the availability was declared, set to the instant the page's clock is frozen at (RUFT-7): the database writes
 * its own `now()` (a trigger, 0218: the date follows the band, whatever the writer gave), which the screen shows as
 * « Déclarée le … ». The trigger is set aside for this one write, in its own transaction, once the save of the
 * availability has reached the database.
 */
async function dateAvailability(page: Page): Promise<void> {
  const me = (await (
    await page.request.get(`${WEB_ORIGIN}/api/v1/me`)
  ).json()) as { email: string };
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const dated = await sql.begin(async (tx) => {
        await tx`set local session_replication_role = replica`;
        return tx`
          update profiles.creator_public_profiles
             set availability_declared_at = ${MOCKUP_INSTANT}
           where account_id = (select id from identity.accounts where email = ${me.email})
             and availability_declared_at is not null
          returning account_id`;
      });
      if (dated.length > 0) {
        return;
      }
      await page.waitForTimeout(200);
    }
    throw new Error("the availability was never saved");
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/**
 * The two visuals of the mockup, deposited through the door of the API; the formats and the availability it ticks. The
 * availability goes first, so that its date is set to the frozen instant before the page is read again.
 */
async function typeOffer(page: Page): Promise<void> {
  await depositVisuals(page, 2);
  await page.reload();
  await page
    .locator(`${OFFER_STEP} [data-portfolio-item] img`)
    .nth(1)
    .waitFor();
  await page.locator(`${OFFER_STEP} input[value="lt_2w"]`).check();
  await page.locator("body").click({ position: { x: 1, y: 1 } });
  await page.clock.runFor(PAUSE_OF_SAVE_MS);
  await dateAvailability(page);
  await page.reload();
  await page
    .locator(`${OFFER_STEP} [data-portfolio-item] img`)
    .nth(1)
    .waitFor();
  for (const format of [
    "instagram_reel",
    "instagram_post",
    "instagram_story",
    "tiktok_video",
  ]) {
    await page.locator(`${OFFER_STEP} input[value="${format}"]`).check();
  }
  await page.locator("body").click({ position: { x: 1, y: 1 } });
  await page.clock.runFor(PAUSE_OF_SAVE_MS);
  await page.clock.runFor(SETTLE_DELAY_MS);
  await page.evaluate(() => document.fonts.ready);
}

/** Step 5 (`etape-5`): Instagram and TikTok, two visuals in moderation, as the mockup shows. */
const OFFER_COUPLE: VisualCouple = {
  id: "E03.5:etape-5",
  mockup: { file: "proto-profil.html", state: "etape-5" },
  app: {
    front: "web",
    path: "/fr/compte/profil?step=5",
    load: {
      space: "creator",
      options: {
        profile: "bare",
        filledNetworks: MOCKUP_NETWORKS.slice(0, 2),
      },
    },
    ready: `${OFFER_STEP} [data-portfolio-drop]`,
    prepare: typeOffer,
  },
  structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
  parts: [],
  matrix: [
    {
      name: "E03.5-S01",
      mockup: '[data-step="5"] > fieldset:first-of-type',
      app: `${OFFER_STEP} fieldset:has(> legend):has(#creator-profile-formats)`,
    },
    {
      name: "E03.5-S02",
      mockup: '[data-step="5"] > fieldset.subgroup',
      app: `${OFFER_STEP} [role=radiogroup]`,
    },
    { name: "E03.5-S03", mockup: "#pf", app: `${OFFER_STEP} ul[data-variant]` },
    {
      name: "E03.5-S04",
      mockup: '[data-step="5"] > p.sm.c2',
      app: `${OFFER_STEP} > p`,
    },
    {
      name: "E03.5-S05",
      mockup: '[data-step="5"] details.opt summary',
      app: `${OFFER_STEP} details[data-disclosure="optional"] > summary`,
    },
  ],
  zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
  masks: [],
  // The addresses of the links.
  variables: [/(?<=\/url: ).+/],
};

// The review, « Mon profil » and a step changed alone (RUF-07; E03.6 to E03.8, matrices of E03b-profil-createur-recap.md).
// The review is read on the profile the mockup types (its three lines of networks written beforehand), the two others
// on a published creator with its three visuals. Since D97 (RUF-X, fix-12) the review and « Mon profil » are one screen,
// the preview with its « Publier » block and one « Modifier » per step: each line of the matrix names the element of that
// screen that does the work of the mockup's (no recap section, no wizard counter, no link to a separate preview).
const RECAP_SECTION = "[data-recap-section]";
const PREVIEW_CARD = "[data-preview-card]";
const PROFILE_PAGE = "[data-profile-page]";

const REVIEW_COUPLE: VisualCouple = {
  id: "E03.6:verifier",
  mockup: { file: "proto-profil.html", state: "verifier" },
  app: {
    front: "web",
    path: "/fr/compte/profil?step=verifier",
    load: {
      space: "creator",
      options: { profile: "bare", filledNetworks: MOCKUP_NETWORKS },
    },
    ready: PREVIEW_CARD,
    // The column lists the steps and the entry of the review once the profile is read: its width, so the place of the
    // page, is settled only then.
    prepare: async (page) => {
      await showMockupAlias(page, PREVIEW_CARD);
      await page.locator("[data-member-steps] [data-step-review]").waitFor();
      await page.clock.runFor(SETTLE_DELAY_MS);
      await page.evaluate(() => document.fonts.ready);
      await page.clock.runFor(SETTLE_DELAY_MS);
      await page.evaluate(() => document.fonts.ready);
    },
  },
  structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
  parts: [],
  matrix: [
    { name: "E03.6-S01", mockup: "#wz-count", app: `${PROFILE_PAGE} h1` },
    { name: "E03.6-S03", mockup: "#hvs", app: "[data-publish-block] > p" },
    { name: "E03.6-S05", mockup: "#recap section", app: PREVIEW_CARD },
    { name: "E03.6-S06", mockup: "[data-fix]", app: "[data-edit-step]" },
    {
      name: "E03.6-S08",
      mockup: "#publish",
      app: "[data-publish-block] > button",
    },
  ],
  zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
  masks: [],
  // The addresses of the links.
  variables: [/(?<=\/url: ).+/],
};

const MY_PROFILE_COUPLE: VisualCouple = {
  id: "E03.7:profil",
  mockup: { file: "proto-profil.html", state: "profil" },
  app: {
    front: "web",
    path: "/fr/compte/profil",
    load: {
      space: "creator",
      options: { profile: "published", figuresAt: MOCKUP_INSTANT },
    },
    ready: PREVIEW_CARD,
    prepare: (page) => showMockupAlias(page, PREVIEW_CARD),
  },
  structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
  parts: [],
  matrix: [
    { name: "E03.7-S01", mockup: "#hub h1", app: `${PROFILE_PAGE} h1` },
    {
      name: "E03.7-S02",
      mockup: "#hub .page-head__row a",
      app: "[data-edit-step]",
    },
    { name: "E03.7-S05", mockup: ".tasks li", app: PREVIEW_CARD },
    {
      name: "E03.7-S07",
      mockup: "#hub > p.sm.c2",
      app: `${PROFILE_PAGE} > p`,
    },
  ],
  zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
  masks: [],
  // The addresses of the links.
  variables: [/(?<=\/url: ).+/],
};

const EDIT_STEP_COUPLE: VisualCouple = {
  id: "E03.8:modif-3",
  mockup: { file: "proto-profil.html", state: "modif-3" },
  app: {
    front: "web",
    path: "/fr/compte/profil?step=3",
    load: {
      space: "creator",
      options: { profile: "published", figuresAt: MOCKUP_INSTANT },
    },
    ready: NETWORKS,
  },
  structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
  parts: [],
  matrix: [
    { name: "E03.8-S01", mockup: "#back-profile", app: "[data-back-profile]" },
    { name: "E03.8-S02", mockup: "#wz-title", app: `${WIZARD} h1` },
    { name: "E03.8-S04", mockup: "#next", app: `${WIZARD_FOOT} > button` },
  ],
  zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
  masks: [],
  // The addresses of the links.
  variables: [/(?<=\/url: ).+/, /l3f11_[0-9a-f]{10}/],
};

const WIZARD_COUPLES: readonly VisualCouple[] = [
  wizardCouple(
    "E03.1",
    1,
    [
      ...WIZARD_COUPLE_LINES,
      {
        name: "E03.1-S08",
        mockup: '[data-step="1"] > header',
        app: `${WIZARD} section > header`,
      },
      {
        name: "E03.1-S12",
        mockup: '[data-step="1"] > p.row',
        app: `${PRESENTATION} > div:first-child`,
      },
      { name: "E03.1-S13", mockup: "#f-head", app: fieldOf("headline") },
      { name: "E03.1-S14", mockup: "#f-bio", app: fieldOf("bio") },
      {
        name: "E03.1-S15",
        mockup: '[data-step="1"] fieldset.field',
        app: `${PRESENTATION} [role=radiogroup]`,
      },
      {
        name: "E03.1-S16",
        mockup: '[data-step="1"] .zone-int',
        app: "[data-internal-zone]",
      },
      { name: "E03.1-S17", mockup: "#f-fn", app: fieldOf("legalFirstName") },
      {
        name: "E03.1-S18",
        mockup: '[data-step="1"] details.opt summary',
        app: "[data-internal-zone] summary",
      },
    ],
    typePresentation,
  ),
  wizardCouple(
    "E03.2",
    2,
    [
      { name: "E03.2-S01", mockup: "#f-top", app: fieldOf("primaryTopic") },
      {
        name: "E03.2-S02",
        mockup: '[data-step="2"] > .field .tags',
        app: `${EDITORIAL} ul[aria-label]`,
      },
      {
        name: "E03.2-S03",
        mockup: '[data-step="2"] details.opt summary',
        app: `${EDITORIAL} summary`,
      },
    ],
    typeEditorial,
  ),
  networksCouple("etape-3", [
    {
      name: "E03.3-S06",
      mockup: "#tt-stat",
      app: `${networkLine("tiktok")} [data-network-head] > ul > li`,
    },
  ]),
  networksCouple("etape-3-tout", [
    {
      name: "E03.3-S10",
      mockup: "#tt-u-e",
      app: `${networkLine("tiktok")} [id$="-profileUrl-error"]`,
    },
  ]),
  AUDIENCE_COUPLE,
  OFFER_COUPLE,
  REVIEW_COUPLE,
  MY_PROFILE_COUPLE,
  EDIT_STEP_COUPLE,
];

// The wizard of a brand's profile (RUF-08; E10.1 to E10.3, matrix of E10a-profil-marque-etapes.md), against
// proto-profil-marque.html: a brand fresh from its sign-up, who types the name the mockup shows (step 1), ticks its two
// networks (step 2) or none (`etape-2-vide`), and writes the first name of its contact (step 3).
const brandField = (key: string) => `#brand-profile-${key}`;

async function settleBrandStep(page: Page): Promise<void> {
  await page.locator("body").click({ position: { x: 1, y: 1 } });
  await page.clock.runFor(SETTLE_DELAY_MS);
  await page.evaluate(() => document.fonts.ready);
}

function brandWizardCouple(
  screen: "E10.1" | "E10.2" | "E10.3",
  state: "etape-1" | "etape-2" | "etape-2-vide" | "etape-3",
  step: 1 | 2 | 3,
  matrix: VisualCouple["matrix"],
  prepare?: (page: Page) => Promise<void>,
): VisualCouple {
  return {
    id: `${screen}:${state}`,
    mockup: { file: "proto-profil-marque.html", state },
    app: {
      front: "web",
      path: `/fr/compte/profil?step=${step}`,
      load: { space: "brand", options: { profile: "draft" } },
      ready: `${WIZARD} section h2`,
      ...(prepare === undefined ? {} : { prepare }),
    },
    structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
    parts: [],
    matrix,
    zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
    masks: [],
    // The addresses of the links.
    variables: [/(?<=\/url: ).+/],
  };
}

const BRAND_WIZARD_COUPLES: readonly VisualCouple[] = [
  brandWizardCouple(
    "E10.1",
    "etape-1",
    1,
    [
      { name: "E10.1-S02", mockup: "#wz-title", app: `${WIZARD} h1` },
      { name: "E10.1-S03", mockup: "#wz-count", app: `${WIZARD} h1 + span` },
      { name: "E10.1-S05", mockup: "#segs", app: `${WIZARD} ol` },
      {
        name: "E10.1-S10",
        mockup: "#next",
        app: `${WIZARD_FOOT} > button:last-child`,
      },
      { name: "E10.1-S14", mockup: "#logo-empty", app: "[data-logo-empty]" },
      {
        name: "E10.1-S16",
        mockup: "#logo-soft",
        app: "[data-logo-recommended]",
      },
      { name: "E10.1-S17", mockup: "#f-name", app: brandField("legalName") },
      {
        name: "E10.1-S21",
        mockup: "#f-pres",
        app: brandField("presentation"),
      },
    ],
    async (page) => {
      await page.locator(brandField("legalName")).fill("Maison Azur");
      await settleBrandStep(page);
    },
  ),
  brandWizardCouple(
    "E10.2",
    "etape-2",
    2,
    [
      {
        name: "E10.2-S03",
        mockup: '.fmts__net[data-net="ig"]',
        app: '[data-formats-network="instagram"]',
      },
      {
        name: "E10.2-S07",
        mockup: "#f-lang",
        app: brandField("workingLanguages"),
      },
    ],
    async (page) => {
      for (const name of ["Instagram", "TikTok"]) {
        await page.getByRole("checkbox", { name, exact: true }).check();
      }
      await settleBrandStep(page);
    },
  ),
  brandWizardCouple("E10.2", "etape-2-vide", 2, [
    { name: "E10.2-S04", mockup: "#fmts-empty", app: "[data-formats-empty]" },
  ]),
  brandWizardCouple(
    "E10.3",
    "etape-3",
    3,
    [
      { name: "E10.3-S01", mockup: ".zone-int", app: "[data-internal-zone]" },
      { name: "E10.3-S03", mockup: "#f-role", app: brandField("contactRole") },
      {
        name: "E10.3-S04",
        mockup: "#f-first",
        app: brandField("contactFirstName"),
      },
    ],
    async (page) => {
      await page.locator(brandField("contactFirstName")).fill("Claire");
      await settleBrandStep(page);
    },
  ),
];

// Step 1 of the wizard of a campaign (RUG-02; E07.1, matrix of E07a-campagne-etapes.md), against proto-campagne.html: a
// brand with a published profile opens a new draft from « Mes campagnes » and types the title, the summary and the
// product the mockup shows; the brief stays empty, the fold closed.
const campaignField = (key: string) => `#campaign-${key}`;

async function openCampaignDraft(page: Page): Promise<void> {
  await page.getByRole("button", { name: frCampaign.list.create }).click();
  // The title of the step: the h2 shown, the dialog of a photo (RUG-fix-11) keeping its own, closed, in the same section.
  await page.locator(`${WIZARD} section h2:visible`).waitFor();
  await page.locator(campaignField("title")).fill("Collection solaire 2027");
  await page
    .locator(campaignField("publicSummary"))
    .fill(
      "Nous cherchons des créatrices et créateurs lifestyle pour présenter notre collection de lunettes de soleil 2027, en Reels et en stories, au printemps.",
    );
  await page
    .locator(campaignField("productDescription"))
    .fill("Lunettes de soleil, collection 2027 (6 modèles)");
  await settleBrandStep(page);
}

const CAMPAIGN_STEP_1_COUPLE: VisualCouple = {
  id: "E07.1:etape-1",
  mockup: { file: "proto-campagne.html", state: "etape-1" },
  app: {
    front: "web",
    path: "/fr/campagnes",
    load: { space: "brand", options: {} },
    ready: `[data-member-main] button`,
    prepare: openCampaignDraft,
  },
  structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
  parts: [],
  matrix: [
    { name: "E07.1-S03", mockup: "#wz-title", app: `${WIZARD} h1` },
    { name: "E07.1-S04", mockup: "#wz-count", app: `${WIZARD} h1 + span` },
    { name: "E07.1-S06", mockup: "#wz-name", app: "[data-campaign-name]" },
    { name: "E07.1-S07", mockup: "#segs", app: `${WIZARD} ol` },
    {
      name: "E07.1-S08",
      mockup: "#wz-time",
      app: `${WIZARD_META} > span:first-child > span:first-child`,
    },
    {
      name: "E07.1-S10",
      mockup: "#later",
      app: `${WIZARD_META} > span:last-child > button`,
    },
    {
      name: "E07.1-S15",
      mockup: "#next",
      app: `${WIZARD_FOOT} > button:last-child`,
    },
    { name: "E07.1-S20", mockup: "#f-title", app: campaignField("title") },
    {
      name: "E07.1-S21",
      mockup: "#f-type",
      app: campaignField("campaignType"),
    },
    {
      name: "E07.1-S22",
      mockup: "#f-sum",
      app: campaignField("publicSummary"),
    },
    { name: "E07.1-S23", mockup: "#f-brief", app: campaignField("brief") },
    {
      name: "E07.1-S24",
      mockup: "#f-prod",
      app: campaignField("productDescription"),
    },
    {
      name: "E07.1-S25",
      mockup: "#f-cat",
      app: campaignField("productSector"),
    },
    { name: "E07.1-S26", mockup: "details.opt", app: "[data-fold]" },
  ],
  zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
  masks: [],
  // The addresses of the links, the time of the save.
  variables: [/(?<=\/url: ).+/, /\d{1,2}:\d{2}/],
};

// Steps 2 and 3 of the wizard of a campaign (RUG-03; E07.2 and E07.3, matrix of E07a-campagne-etapes.md), against
// proto-campagne.html: the draft of step 1 is opened, then the step is reached by « Continuer » and filled as the mockup
// shows it (Instagram ticked, a Reel and three stories, the rights of a republication for six months, no exclusivity;
// France and Belgium, French, fashion and travel).
async function reachCampaignStep(
  page: Page,
  step: 2 | 3 | 4 | 5,
): Promise<void> {
  await openCampaignDraft(page);
  for (let reached = 1; reached < step; reached += 1) {
    await page.getByRole("button", { name: /^Continuer/u }).click();
    await page.waitForURL(new RegExp(`[?]step=${reached + 1}$`, "u"));
    await page.locator(`${WIZARD} section h2:visible`).waitFor();
  }
}

async function fillCampaignWork(page: Page): Promise<void> {
  await reachCampaignStep(page, 2);
  await page
    .getByRole("group", {
      name: new RegExp(frCampaign.fields.deliverables.label, "u"),
    })
    .getByLabel("Instagram", { exact: true })
    .check();
  const more = (format: string) =>
    page.getByRole("button", {
      name: frCampaign.field.quantityMore.replace("{format}", format),
    });
  const reel = "Reel Instagram";
  const story = "Story Instagram";
  await more(reel).click();
  for (let count = 0; count < 3; count += 1) {
    await more(story).click();
  }
  await page
    .getByRole("radiogroup", {
      name: new RegExp(
        frCampaign.fields.usageRights.label.replace("'", "."),
        "u",
      ),
    })
    .getByLabel(frCampaign.usage_right_short.organic_repost)
    .check();
  await page.locator(campaignField("usageRightsDuration")).selectOption("6m");
  await page
    .getByRole("radiogroup", {
      name: new RegExp(frCampaign.fields.exclusivity.label, "u"),
    })
    .getByLabel("Aucune exclusivité")
    .check();
  await settleBrandStep(page);
}

async function fillCampaignAudience(page: Page): Promise<void> {
  await reachCampaignStep(page, 3);
  for (const [key, label] of [
    ["audienceCountries", "France"],
    ["audienceCountries", "Belgique"],
    ["audienceLanguages", "français"],
    ["audienceTopics", "Mode"],
    ["audienceTopics", "Voyage"],
  ] as const) {
    await page.locator(campaignField(key)).selectOption({ label });
  }
  await settleBrandStep(page);
}

function campaignStepCouple(
  screen: "E07.2" | "E07.3" | "E07.4" | "E07.5",
  state: "etape-2" | "etape-3" | "etape-4" | "etape-5",
  matrix: VisualCouple["matrix"],
  prepare: (page: Page) => Promise<void>,
): VisualCouple {
  return {
    id: `${screen}:${state}`,
    mockup: { file: "proto-campagne.html", state },
    app: {
      front: "web",
      path: "/fr/campagnes",
      load: { space: "brand", options: {} },
      ready: `[data-member-main] button`,
      prepare,
    },
    structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
    parts: [],
    matrix,
    zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
    masks: [],
    // The addresses of the links, the time of the save.
    variables: [/(?<=\/url: ).+/, /\d{1,2}:\d{2}/],
  };
}

const CAMPAIGN_STEP_2_COUPLE = campaignStepCouple(
  "E07.2",
  "etape-2",
  [
    {
      name: "E07.2-S01",
      mockup: "#d-nets",
      app: "[data-deliverables] > fieldset:first-child",
    },
    {
      name: "E07.2-S02",
      mockup: '.deliv__net[data-net="ig"]',
      app: '[data-formats-network="instagram"]',
    },
    {
      name: "E07.2-S03",
      mockup: ".deliv__row",
      app: '[data-format="instagram_reel"]',
    },
    {
      name: "E07.2-S04",
      mockup: "#rights",
      app: "fieldset:has(> div > label > #campaign-usageRights)",
    },
    { name: "E07.2-S05", mockup: "#rights-more", app: "[data-rights-more]" },
    {
      name: "E07.2-S07",
      mockup: "[name=excl]",
      app: campaignField("exclusivity"),
    },
    {
      name: "E07.2-S08",
      mockup: "#f-rev",
      app: campaignField("contentReviewDelay"),
    },
  ],
  fillCampaignWork,
);

const CAMPAIGN_STEP_3_COUPLE = campaignStepCouple(
  "E07.3",
  "etape-3",
  [
    {
      name: "E07.3-S01",
      mockup: "#f-c",
      app: campaignField("audienceCountries"),
    },
    {
      name: "E07.3-S02",
      mockup: "#f-l",
      app: campaignField("audienceLanguages"),
    },
    {
      name: "E07.3-S03",
      mockup: "#f-t",
      app: campaignField("audienceTopics"),
    },
    { name: "E07.3-S04", mockup: "details.opt", app: "[data-fold]" },
  ],
  fillCampaignAudience,
);

// Steps 4 and 5 of the wizard of a campaign (RUG-04; E07.4 and E07.5, matrix of E07c-campagne-budget-dates.md), against
// proto-campagne.html: the budget as the mockup shows it (a product sent, kept, at the brand's cost; the nature of the
// compensation, the euro, a band, four creators), the calendar as it shows it after its script (a deadline on 15/01/2027, a
// delivery on 20/02/2027, a start on 10/01/2027 that comes before the deadline, no end).
async function fillCampaignBudget(page: Page): Promise<void> {
  await reachCampaignStep(page, 4);
  await page
    .getByRole("radiogroup", {
      name: new RegExp(frCampaign.fields.productIsSent.label, "u"),
    })
    .getByLabel(frCampaign.field.yes)
    .check();
  await page.locator(campaignField("currency")).selectOption("EUR");
  await page.locator(campaignField("productValueBand")).selectOption("100_250");
  await page
    .getByRole("radiogroup", {
      name: new RegExp(frCampaign.fields.creatorKeepsProduct.label, "u"),
    })
    .getByLabel(frCampaign.field.yes)
    .check();
  await page
    .getByRole("radiogroup", {
      name: new RegExp(
        frCampaign.fields.shippingCostsBorneBy.label.replace("'", "."),
        "u",
      ),
    })
    .getByLabel(frCampaign.shipping.brand)
    .check();
  await page
    .getByRole("radiogroup", {
      name: new RegExp(frCampaign.fields.remunerationKind.label, "u"),
    })
    .getByLabel(frCampaign.remuneration.cash, { exact: true })
    .check();
  await page.locator(campaignField("budgetBand")).selectOption("500_1000");
  await page.locator(campaignField("creatorsWanted")).fill("4");
  await settleBrandStep(page);
}

async function fillCampaignCalendar(page: Page): Promise<void> {
  await reachCampaignStep(page, 5);
  for (const [key, text] of [
    ["applicationsCloseOn", "15/01/2027"],
    ["contentDueOn", "20/02/2027"],
    ["startsOn", "10/01/2027"],
  ] as const) {
    await page.locator(campaignField(key)).fill(text);
  }
  await settleBrandStep(page);
}

const CAMPAIGN_STEP_4_COUPLE = campaignStepCouple(
  "E07.4",
  "etape-4",
  [
    {
      name: "E07.4-S01",
      mockup: ".stack > .layer",
      app: "[data-public-block] > :first-child",
    },
    {
      name: "E07.4-S02",
      mockup: "#sent",
      app: "fieldset:has(> div > label > #campaign-productIsSent)",
    },
    {
      name: "E07.4-S03",
      mockup: "#f-pv",
      app: campaignField("productValueBand"),
    },
    {
      name: "E07.4-S04",
      mockup: "#f-keep",
      app: "fieldset:has(> div > label > #campaign-creatorKeepsProduct)",
    },
    {
      name: "E07.4-S05",
      mockup: "#f-ship",
      app: "fieldset:has(> div > label > #campaign-shippingCostsBorneBy)",
    },
    { name: "E07.4-S06", mockup: ".zone-int", app: "[data-internal-box]" },
    {
      name: "E07.4-S07",
      mockup: "#rem",
      app: "fieldset:has(> div > label > #campaign-remunerationKind)",
    },
    { name: "E07.4-S08", mockup: "#f-cur", app: campaignField("currency") },
    { name: "E07.4-S09", mockup: "#f-band", app: campaignField("budgetBand") },
    {
      name: "E07.4-S10",
      mockup: "#f-nb",
      app: campaignField("creatorsWanted"),
    },
    {
      name: "E07.4-S11",
      mockup: ".zone-int > p.sm",
      app: "[data-internal-box] > p:last-child",
    },
  ],
  fillCampaignBudget,
);

const CAMPAIGN_STEP_5_COUPLE = campaignStepCouple(
  "E07.5",
  "etape-5",
  [
    {
      name: "E07.5-S02",
      mockup: "#d1",
      app: campaignField("applicationsCloseOn"),
    },
    { name: "E07.5-S03", mockup: "#d2", app: campaignField("contentDueOn") },
    { name: "E07.5-S04", mockup: "#d3", app: campaignField("startsOn") },
    { name: "E07.5-S05", mockup: "#d4", app: campaignField("endsOn") },
    {
      name: "E07.5-S06",
      mockup: "#d-msg",
      app: `${campaignField("startsOn")} ~ p`,
    },
    { name: "E07.5-S07", mockup: "details.opt", app: "[data-fold]" },
  ],
  fillCampaignCalendar,
);

// The review, the page sent once, « Mon profil de marque » and a step changed alone of a brand's profile (RUF-09; E10.4 to
// E10.7, matrix of E10b-profil-marque-suite.md), against proto-profil-marque.html. The brand of the couple is written
// through the API's own route, as its form would (the form is not under test here), then complete; the published
// states are written by the base after the real submission (the decision of the review is L2C's).
const BRAND_REVIEW = "[data-review]";
const BRAND_PRESENTATION =
  "Maison Azur dessine à Marseille des lunettes de soleil en acétate recyclé, pensées pour durer. Nous aimons les contenus lumineux, tournés dehors, qui montrent nos montures portées au quotidien.";
const BRAND_SAME_ORIGIN = {
  origin: WEB_ORIGIN,
  "sec-fetch-site": "same-origin",
} as const;

/** What the mockup's brand has typed, and what the API requires besides (the markets, the role). */
async function writeBrand(page: Page, complete: boolean): Promise<void> {
  const patched = await page.request.patch(
    `${WEB_ORIGIN}/api/v1/me/brand-profile`,
    {
      headers: BRAND_SAME_ORIGIN,
      data: {
        companyName: "Maison Azur",
        presentation: BRAND_PRESENTATION,
        ...(complete
          ? {
              primarySector: "beauty_personal_care",
              companySize: "11_50",
              targetMarkets: ["FR"],
              workingLanguages: ["fr"],
              topics: ["beauty"],
              networks: ["instagram", "tiktok"],
              formats: ["instagram_reel", "tiktok_video"],
              audienceCountries: ["FR"],
              contactRole: "marketing",
            }
          : {
              primarySector: "beauty_personal_care",
              companySize: "11_50",
              topics: ["beauty"],
              networks: ["instagram", "tiktok"],
              formats: ["instagram_reel", "tiktok_video"],
              workingLanguages: ["fr"],
            }),
      },
    },
  );
  if (!patched.ok()) {
    throw new Error(`the brand's profile was refused: ${patched.status()}`);
  }
}

/** Submits the profile with the API's route, then the base decides it (published), as the review would. */
async function publishBrand(page: Page): Promise<void> {
  const submitted = await page.request.post(
    `${WEB_ORIGIN}/api/v1/me/brand-profile/submit`,
    { headers: BRAND_SAME_ORIGIN },
  );
  if (!submitted.ok()) {
    throw new Error(`the brand's profile was not sent: ${submitted.status()}`);
  }
  const me = (await (
    await page.request.get(`${WEB_ORIGIN}/api/v1/me`)
  ).json()) as { email: string };
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    await sql`
      update profiles.advertiser_profiles
         set status = 'published', first_published_at = now()
       where account_id = (select id from identity.accounts where email = ${me.email})`;
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** The page again, as the tool opens it (the clock stays paused), once its marker is drawn. */
async function reopenBrand(
  page: Page,
  path: string,
  ready: string,
): Promise<void> {
  await page.goto(`${WEB_ORIGIN}${path}`, { waitUntil: "load" });
  await page.locator(ready).first().waitFor({ state: "attached" });
  await page.evaluate(() => document.fonts.ready);
  await page.clock.runFor(SETTLE_DELAY_MS);
  await page.evaluate(() => document.fonts.ready);
}

const BRAND_REVIEW_MATRIX: VisualCouple["matrix"] = [
  { name: "E10.4-S01", mockup: "#wz-count", app: `${WIZARD} h1 + span` },
  { name: "E10.4-S02", mockup: "#hvs", app: `${WIZARD} section h2` },
  { name: "E10.4-S05", mockup: ".bcard", app: "[data-brand-card]" },
  { name: "E10.4-S06", mockup: "a.go", app: "[data-preview-link]" },
  { name: "E10.4-S07", mockup: "#recap section", app: RECAP_SECTION },
  { name: "E10.4-S11", mockup: "[data-fix]", app: `${RECAP_SECTION} a` },
  { name: "E10.4-S12", mockup: "#send", app: `${BRAND_REVIEW} button` },
];

function brandReviewCouple(
  state: "verifier" | "verifier-complet",
  complete: boolean,
): VisualCouple {
  const path = "/fr/compte/profil?step=verifier";
  return {
    id: `E10.4:${state}`,
    mockup: { file: "proto-profil-marque.html", state },
    app: {
      front: "web",
      path,
      load: { space: "brand", options: { profile: "draft" } },
      ready: `${WIZARD} section h2`,
      prepare: async (page) => {
        await writeBrand(page, complete);
        await reopenBrand(page, path, `${RECAP_SECTION} dd`);
      },
    },
    structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
    parts: [],
    matrix: BRAND_REVIEW_MATRIX,
    zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
    masks: [],
    // The addresses of the links.
    variables: [/(?<=\/url: ).+/],
  };
}

const BRAND_SENT_COUPLE: VisualCouple = {
  id: "E10.5:envoye",
  mockup: { file: "proto-profil-marque.html", state: "envoye" },
  app: {
    front: "web",
    path: "/fr/compte/profil?step=verifier",
    load: { space: "brand", options: { profile: "draft" } },
    ready: `${WIZARD} section h2`,
    prepare: async (page) => {
      await writeBrand(page, true);
      await reopenBrand(
        page,
        "/fr/compte/profil?step=verifier",
        `${RECAP_SECTION} dd`,
      );
      await page.locator(`${BRAND_REVIEW} button`).first().click();
      await page.locator("[data-sent]").waitFor({ state: "attached" });
      await page.clock.runFor(SETTLE_DELAY_MS);
    },
  },
  structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
  parts: [],
  matrix: [
    {
      name: "E10.5-S01",
      mockup: "#sent-page .page-head",
      app: "[data-sent] > header",
    },
    {
      name: "E10.5-S02",
      mockup: ".notice--success",
      app: "[data-sent-notice]",
    },
    { name: "E10.5-S03", mockup: ".steps-next", app: "[data-sent] ol" },
  ],
  zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
  masks: [],
  // The addresses of the links, and the time of the sending (the server's, never the frozen clock's).
  variables: [/(?<=\/url: ).+/, /(?<=aujourd'hui à )\d{1,2}(?: h |:)\d{2}/],
};

const BRAND_PROFILE_COUPLE: VisualCouple = {
  id: "E10.6:profil",
  mockup: { file: "proto-profil-marque.html", state: "profil" },
  app: {
    front: "web",
    path: "/fr/compte/profil",
    load: { space: "brand", options: { profile: "draft" } },
    ready: `${WIZARD} section h2`,
    prepare: async (page) => {
      await writeBrand(page, true);
      await publishBrand(page);
      await reopenBrand(page, "/fr/compte/profil", `${PROFILE_PAGE} li a`);
    },
  },
  structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
  parts: [],
  matrix: [
    { name: "E10.6-S01", mockup: "#hub h1", app: `${PROFILE_PAGE} h1` },
    {
      name: "E10.6-S02",
      mockup: "#hub .page-head__row a",
      app: "[data-preview-link]",
    },
    { name: "E10.6-S03", mockup: ".tasks li", app: `${PROFILE_PAGE} li` },
    {
      name: "E10.6-S07",
      mockup: "#hub > p.sm.c2",
      app: `${PROFILE_PAGE} > p:last-child`,
    },
  ],
  zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
  masks: [],
  // The addresses of the links.
  variables: [/(?<=\/url: ).+/],
};

const BRAND_EDIT_COUPLE: VisualCouple = {
  id: "E10.7:modif-2",
  mockup: { file: "proto-profil-marque.html", state: "modif-2" },
  app: {
    front: "web",
    path: "/fr/compte/profil",
    load: { space: "brand", options: { profile: "draft" } },
    ready: `${WIZARD} section h2`,
    prepare: async (page) => {
      await writeBrand(page, true);
      await publishBrand(page);
      await reopenBrand(
        page,
        "/fr/compte/profil?step=2",
        `${WIZARD} section h2`,
      );
    },
  },
  structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
  parts: [],
  matrix: [
    { name: "E10.7-S01", mockup: "#wz-title", app: `${WIZARD} h1` },
    { name: "E10.7-S04", mockup: "#next", app: `${WIZARD_FOOT} > button` },
  ],
  zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
  masks: [],
  // The addresses of the links.
  variables: [/(?<=\/url: ).+/],
};

const BRAND_REVIEW_COUPLES: readonly VisualCouple[] = [
  brandReviewCouple("verifier", false),
  brandReviewCouple("verifier-complet", true),
  BRAND_SENT_COUPLE,
  BRAND_PROFILE_COUPLE,
  BRAND_EDIT_COUPLE,
];

// « Vérifier et envoyer » and the page sent once of a campaign (RUG-05; E07.6 and E07.7, matrix of E07b-campagne-envoi.md),
// against proto-campagne.html: the draft of step 1 is opened as the brand would, then the rest of the mockup's campaign
// is written through the API's own route (the steps are not under test here): with the three gaps of the mockup (the
// brief, the review delay of the contents, the end of the publication) or whole; the profile waiting for its review
// is written by the base (the decision of a review is L2C's); the page sent is the answer of a real sending.
const CAMPAIGN_REVIEW = "[data-review]";

async function writeCampaignForReview(
  page: Page,
  complete: boolean,
): Promise<string> {
  await openCampaignDraft(page);
  const id = /\/campagnes\/([0-9a-f-]{36})/u.exec(page.url())?.[1];
  if (id === undefined) {
    throw new Error(`no campaign in the address: ${page.url()}`);
  }
  const patched = await page.request.patch(
    `${WEB_ORIGIN}/api/v1/me/campaigns/${id}`,
    {
      headers: BRAND_SAME_ORIGIN,
      data: {
        // step 1 again: a save the typing left in flight is not waited for by the address opened next
        title: "Collection solaire 2027",
        publicSummary:
          "Nous cherchons des créatrices et créateurs lifestyle pour présenter notre collection de lunettes de soleil 2027, en Reels et en stories, au printemps.",
        productDescription: "Lunettes de soleil, collection 2027 (6 modèles)",
        campaignType: "product_placement",
        productSector: "fashion_accessories",
        deliverables: [
          {
            networkCode: "instagram",
            formatCode: "instagram_reel",
            quantity: 1,
          },
          {
            networkCode: "instagram",
            formatCode: "instagram_story",
            quantity: 3,
          },
        ],
        usageRights: "organic_repost",
        usageRightsDuration: "6m",
        usageRightsTerritoryScope: "worldwide",
        exclusivity: "none",
        audienceCountries: ["FR", "BE"],
        audienceLanguages: ["fr"],
        audienceTopics: ["fashion", "travel"],
        productIsSent: true,
        currency: "EUR",
        productValueBand: "100_250",
        creatorKeepsProduct: true,
        shippingCostsBorneBy: "brand",
        remunerationKind: "cash",
        budgetBand: "500_1000",
        creatorsWanted: 4,
        applicationsCloseOn: "2027-01-15",
        contentDueOn: "2027-02-20",
        startsOn: "2027-03-01",
        ...(complete
          ? {
              brief:
                "Montrez nos lunettes portées au quotidien, en lumière naturelle, dehors : une balade, une terrasse, un départ en week-end. Citez la collection 2027 et le verre polarisé, sans comparatif de prix. Une vidéo verticale de 30 à 45 secondes, puis trois stories le même jour, avec le lien de la boutique en ligne de la marque.",
              contentReviewDelay: "5bd",
              endsOn: "2027-03-31",
            }
          : {}),
      },
    },
  );
  if (!patched.ok()) {
    throw new Error(`the campaign was refused: ${patched.status()}`);
  }
  return id;
}

/** The profile of the brand of the session sent to the review again, as a change submitted would leave it (D86). */
async function brandProfileWaiting(page: Page): Promise<void> {
  const me = (await (
    await page.request.get(`${WEB_ORIGIN}/api/v1/me`)
  ).json()) as { email: string };
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    await sql`
      update profiles.advertiser_profiles
         set status = 'pending_review', submitted_at = now()
       where account_id = (select id from identity.accounts where email = ${me.email})`;
  } finally {
    await sql.end({ timeout: 1 });
  }
}

const CAMPAIGN_REVIEW_MATRIX: VisualCouple["matrix"] = [
  { name: "E07.6-S01", mockup: "#wz-count", app: `${WIZARD} h1 + span` },
  { name: "E07.6-S03", mockup: "#hvs", app: `${WIZARD} section h2` },
  {
    name: "E07.6-S08",
    mockup: "#pv-final",
    app: "[data-review-card] > p:first-child",
  },
  {
    name: "E07.6-S09",
    mockup: "#pv-final .feedcard",
    app: "[data-review-feed-card]",
  },
  {
    name: "E07.6-S10",
    mockup: "#pv-final + a.go",
    app: "[data-review-preview-link]",
  },
  { name: "E07.6-S11", mockup: "#recap section", app: RECAP_SECTION },
  { name: "E07.6-S12", mockup: "[data-fix]", app: `${RECAP_SECTION} a` },
  { name: "E07.6-S22", mockup: "#back5", app: "[data-review-back]" },
  {
    name: "E07.6-S23",
    mockup: "#send-help",
    app: `${CAMPAIGN_REVIEW} > p:last-child`,
  },
];

function campaignReviewCouple(
  state: "verifier" | "verifier-complet" | "profil-attente",
): VisualCouple {
  return {
    id: `E07.6:${state}`,
    mockup: { file: "proto-campagne.html", state },
    app: {
      front: "web",
      path: "/fr/campagnes",
      load: { space: "brand", options: {} },
      ready: `[data-member-main] button`,
      prepare: async (page) => {
        const id = await writeCampaignForReview(page, state !== "verifier");
        if (state === "profil-attente") {
          await brandProfileWaiting(page);
        }
        await reopenBrand(
          page,
          `/fr/campagnes/${id}?step=verifier`,
          "[data-review-feed-card]",
        );
      },
    },
    structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
    parts: [],
    matrix: [
      ...CAMPAIGN_REVIEW_MATRIX,
      ...(state === "profil-attente"
        ? [{ name: "E07.6-S04", mockup: "#d86", app: "[data-review-profile]" }]
        : [{ name: "E07.6-S21", mockup: "#send", app: "[data-review-send]" }]),
    ],
    zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
    masks: [],
    // The addresses of the links.
    variables: [/(?<=\/url: ).+/],
  };
}

const CAMPAIGN_SENT_COUPLE: VisualCouple = {
  id: "E07.7:envoyee",
  mockup: { file: "proto-campagne.html", state: "envoyee" },
  app: {
    front: "web",
    path: "/fr/campagnes",
    load: { space: "brand", options: {} },
    ready: `[data-member-main] button`,
    prepare: async (page) => {
      const id = await writeCampaignForReview(page, true);
      await reopenBrand(
        page,
        `/fr/campagnes/${id}?step=verifier`,
        "[data-review-feed-card]",
      );
      await page.locator("[data-review-send]").click();
      await page.locator("[data-sent]").waitFor({ state: "attached" });
      await page.clock.runFor(SETTLE_DELAY_MS);
    },
  },
  structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
  parts: [],
  matrix: [
    {
      name: "E07.7-S01",
      mockup: "#sent-page .page-head",
      app: "[data-sent] header",
    },
    {
      name: "E07.7-S03",
      mockup: ".notice--success",
      app: "[data-sent-notice]",
    },
    { name: "E07.7-S04", mockup: ".steps-next", app: "[data-sent] ol" },
  ],
  zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
  masks: [],
  // The addresses of the links, and the time of the sending (the server's, never the frozen clock's).
  variables: [/(?<=\/url: ).+/, /(?<=aujourd'hui à )\d{1,2}(?: h |:)\d{2}/],
};

const CAMPAIGN_REVIEW_COUPLES: readonly VisualCouple[] = [
  campaignReviewCouple("verifier"),
  campaignReviewCouple("verifier-complet"),
  campaignReviewCouple("profil-attente"),
  CAMPAIGN_SENT_COUPLE,
];

// « Mes campagnes » of a brand (RUG-06; E12.1, matrix of E12-mes-campagnes.md), against proto-mes-campagnes.html, in the four
// states of the mockup: the list with a campaign to correct, a draft, one in review, one published and one closed; the same
// with a pause in place of the publication; a draft alone; a first visit, the profile not published and no campaign.
const CAMPAIGN_LIST_ROW = "[data-list-group] li";

function campaignListCouple(
  state: "liste" | "pause" | "un-brouillon" | "neuve",
  load: AppLoad,
  matrix: VisualCouple["matrix"],
): VisualCouple {
  return {
    id: `E12.1:${state}`,
    mockup: { file: "proto-mes-campagnes.html", state },
    app: {
      front: "web",
      path: "/fr/campagnes",
      load,
      ready: state === "neuve" ? "[data-list-empty]" : "[data-list-group]",
    },
    structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
    parts: [],
    matrix: [
      { name: "E12.1-S02", mockup: ".t-page", app: `${ACCOUNT_PAGE} h1` },
      {
        name: "E12.1-S03",
        mockup: ".btn--primary",
        app: `${ACCOUNT_PAGE} header button`,
      },
      ...matrix,
    ] as VisualCouple["matrix"],
    zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
    masks: [],
    // The addresses of the links, and the short dates of the rows (the base's real instants, the mockup's frozen ones).
    variables: [
      /(?<=\/url: ).+/,
      /\d{1,2} (?:janv|févr|mars|avr|mai|juin|juil|août|sept|oct|nov|déc)\.?(?: \d{4})?/,
    ],
  };
}

const CAMPAIGN_LIST_LINES = [
  { name: "E12.1-S04", mockup: "#g-todo", app: "[data-list-group=todo] h2" },
  {
    name: "E12.1-S05",
    mockup: "#g-cur",
    app: "[data-list-group=running] h2",
  },
  {
    name: "E12.1-S06",
    mockup: "#g-done",
    app: "[data-list-group=done] summary",
  },
  {
    name: "E12.1-S07",
    mockup: ".c-row .r-title a",
    // The link of a title is the one stretched over its row (C06); the « Corriger » of a refusal is another.
    app: `${CAMPAIGN_LIST_ROW} p a[class*="after:absolute"]`,
  },
  { name: "E12.1-S08", mockup: ".st .badge", app: "[data-list-state]" },
  { name: "E12.1-S12", mockup: ".why span", app: "[data-list-reason]" },
  { name: "E12.1-S13", mockup: ".why a", app: "[data-list-fix]" },
] as const;

const CAMPAIGN_LIST_COUPLES: readonly VisualCouple[] = [
  campaignListCouple(
    "liste",
    {
      space: "brand",
      options: {
        campaigns: [
          "rejected",
          "draft",
          "pending_review",
          "published",
          "closed",
        ],
      },
    },
    CAMPAIGN_LIST_LINES,
  ),
  campaignListCouple(
    "pause",
    {
      space: "brand",
      options: {
        campaigns: ["rejected", "draft", "pending_review", "paused", "closed"],
      },
    },
    CAMPAIGN_LIST_LINES,
  ),
  campaignListCouple(
    "un-brouillon",
    { space: "brand", options: { campaigns: ["draft"] } },
    [
      ...CAMPAIGN_LIST_LINES.slice(0, 1),
      ...CAMPAIGN_LIST_LINES.slice(3, 5),
      {
        name: "E12.1-S19",
        mockup: ".camp > p.sm.c2",
        app: "[data-list-draft-hint]",
      },
    ],
  ),
  campaignListCouple(
    "neuve",
    { space: "brand", options: { profile: "draft" } },
    [
      {
        name: "E12.1-S20",
        mockup: ".notice--info",
        app: "[data-list-profile]",
      },
      {
        name: "E12.1-S21",
        mockup: ".notice .go",
        app: "[data-list-profile] a",
      },
      { name: "E12.1-S22", mockup: ".empty", app: "[data-list-empty]" },
    ],
  ),
];

// The record of a campaign of a brand (RUG-07; E18.1, matrix of E18-campagne-marque.md), against proto-campagne-marque.html,
// in its five states: published, paused, closed, being reviewed, to correct. The brand opens its list, then the campaign
// (the way a brand reaches it); the campaign is written by the API's own routes and the base (the decision is L3C's).
const RECORD = "[data-campaign-record-brand]";
const RECORD_STATE_LINE = `${RECORD} header > p:first-of-type`;
const RECORD_LINES = [
  { name: "E18.1-S02", mockup: ".crumb", app: `${RECORD} > div:first-child a` },
  { name: "E18.1-S03", mockup: ".rhead h1", app: `${RECORD} h1` },
  {
    name: "E18.1-S04",
    mockup: ".rhead .badge:not([hidden])",
    app: `${RECORD_STATE_LINE} > span:first-child`,
  },
  { name: "E18.1-S05", mockup: ".rhead p.row", app: RECORD_STATE_LINE },
  {
    name: "E18.1-S11",
    mockup: ".ess > div:nth-child(1)",
    app: "[data-record-essentials] > div:nth-child(1)",
  },
  {
    name: "E18.1-S12",
    mockup: ".ess > div:nth-child(2)",
    app: "[data-record-essentials] > div:nth-child(2)",
  },
  {
    name: "E18.1-S13",
    mockup: ".ess > div:nth-child(3)",
    app: "[data-record-essentials] > div:nth-child(3)",
  },
  {
    name: "E18.1-S14",
    mockup: ".ess > div:nth-child(4)",
    app: "[data-record-essentials] > div:nth-child(4)",
  },
  { name: "E18.1-S15", mockup: "#brief", app: "[data-record-brief]" },
  {
    name: "E18.1-S16",
    mockup: ".bullets",
    app: "[data-record-section=expected] ul",
  },
  {
    name: "E18.1-S18",
    mockup: "#h-cond + dl",
    app: "[data-record-section=conditions] dl",
  },
  {
    name: "E18.1-S19",
    mockup: "#h-who + dl",
    app: "[data-record-section=who] dl",
  },
  { name: "E18.1-S20", mockup: ".zone-int", app: "[data-record-internal]" },
  {
    name: "E18.1-S21",
    mockup: "#hist",
    app: "[data-record-section=history] ul",
  },
  { name: "E18.1-S22", mockup: ".box .big", app: "[data-record-aside-figure]" },
  {
    name: "E18.1-S23",
    mockup: ".box .who",
    app: "[data-record-aside] [data-record-commercial]",
  },
  {
    name: "E18.1-S30",
    mockup: ".mbar:not([hidden])",
    app: "[data-mobile-action-bar]",
  },
] as const;

function campaignRecordCouple(
  state: "publiee" | "pause" | "close" | "validation" | "corriger",
  campaign: "published" | "paused" | "closed" | "pending_review" | "rejected",
  extra: VisualCouple["matrix"],
): VisualCouple {
  return {
    id: `E18.1:${state}`,
    mockup: { file: "proto-campagne-marque.html", state },
    app: {
      front: "web",
      path: "/fr/campagnes",
      load: { space: "brand", options: { campaigns: [campaign] } },
      ready: "[data-list-group]",
      prepare: async (page) => {
        // a closed campaign sits in the fold of what is over
        const over = page.locator("[data-list-group=done] summary");
        if ((await over.count()) > 0) {
          await over.click();
        }
        if (state === "publiee") {
          // The seed puts the deadline 10 days from the real day while the clock of the page is frozen: the days it
          // counts grow with each day that passes. They are read from the frozen clock, 24 days as when the lines of
          // 06b were first written (RUGT-4).
          await page.route(CAMPAIGN_OWN_RECORD_ANSWER, async (route) => {
            if (route.request().method() !== "GET") {
              await route.fallback();
              return;
            }
            const response = await route.fetch();
            const body = (await response.json()) as Record<string, unknown>;
            await route.fulfill({
              response,
              json: {
                ...body,
                applicationsCloseOn: mockupDayIn(RECORD_BRAND_DUE_DAYS),
              },
            });
          });
        }
        await page
          .locator(`${CAMPAIGN_LIST_ROW} p a[class*="after:absolute"]`)
          .first()
          .click();
        await page.locator(RECORD).waitFor({ state: "attached" });
      },
    },
    structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
    parts: [],
    matrix: [...RECORD_LINES, ...extra] as VisualCouple["matrix"],
    zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
    masks: [],
    // The addresses of the links, and the dates and the times of the base (its real instants, the mockup's frozen ones).
    variables: [
      /(?<=\/url: ).+/,
      /\d{1,2}(?:er)? (?:janv|févr|mars|avr|mai|juin|juil|août|sept|oct|nov|déc)[a-zéû]*\.?(?: \d{4})?/,
      /\d{1,2} h \d{2}/,
      /\d{2}:\d{2}/,
    ],
  };
}

const RECORD_SENTENCE = {
  name: "E18.1-S07",
  mockup: ".rhead > p.sm",
  app: "[data-record-sentence]",
} as const;
const RECORD_FOLLOW = [
  { name: "E18.1-S24", mockup: ".box > p.sm", app: "[data-record-negotiate]" },
  {
    name: "E18.1-S25",
    mockup: ".box .btn--secondary",
    app: "[data-record-aside] [data-record-preview-link]",
  },
  {
    name: "E18.1-S27",
    mockup: ".box .rare",
    app: "[data-record-gestures=aside] > div",
  },
  { name: "E18.1-S31", mockup: ".m-acts", app: "[data-record-follow]" },
] as const;

const CAMPAIGN_RECORD_COUPLES: readonly VisualCouple[] = [
  campaignRecordCouple("publiee", "published", [
    RECORD_SENTENCE,
    ...RECORD_FOLLOW,
  ]),
  campaignRecordCouple("pause", "paused", [RECORD_SENTENCE, ...RECORD_FOLLOW]),
  campaignRecordCouple("close", "closed", [RECORD_SENTENCE, RECORD_FOLLOW[3]]),
  campaignRecordCouple("validation", "pending_review", [
    {
      name: "E18.1-S08",
      mockup: ".notice--info",
      app: "[data-record-notice=pending]",
    },
    RECORD_FOLLOW[3],
  ]),
  campaignRecordCouple("corriger", "rejected", [
    {
      name: "E18.1-S09",
      mockup: ".notice--warning",
      app: "[data-record-notice=rejected]",
    },
    {
      name: "E18.1-S10",
      mockup: ".notice .btn--primary",
      app: "[data-record-fix]",
    },
  ]),
];

// The feed and the record of a creator (RUG-08; E08.1, E08.2, matrix of E08-campagnes-createur.md), against
// proto-campagnes-createur.html: a creator, a brand with a published profile and the two published campaigns of
// `BRAND_DATA.pageCampaigns`. The answer of the feed is the base's, kept to the campaigns of that brand (the local base
// holds those of other runs) and its deadlines moved to days from the frozen clock, so that the delays read the same
// from a run to the next (2 and 9 days, the mockup's first two cards); the record is opened by the creator's own click,
// its deadline 9 days away as the mockup's, and the facts the API would serve to a creator whose profile shares the
// topic and the country of the campaign. The empty feed is the answer of a base without an open campaign.
// D129 (3): the screen reads the feed by its search, `POST /v1/open-campaigns/search`
const OPEN_CAMPAIGNS_ANSWER = /\/api\/v1\/open-campaigns\/search$/;
const OPEN_CAMPAIGN_RECORD_ANSWER = /\/api\/v1\/open-campaigns\/[0-9a-f-]{36}$/;
const FEED_DUE_DAYS = [2, 9] as const;
const RECORD_DUE_DAYS = 9;
const CAMPAIGN_OWN_RECORD_ANSWER = /\/api\/v1\/me\/campaigns\/[0-9a-f-]{36}$/;
const RECORD_BRAND_DUE_DAYS = 24;

/** The civil day `days` after the frozen clock, in the zone of the browser that reads it. */
function mockupDayIn(days: number): string {
  const day = new Date(MOCKUP_INSTANT.getTime() + days * 24 * 60 * 60 * 1000);
  const two = (value: number) => String(value).padStart(2, "0");
  return `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`;
}

type FeedAnswer = {
  total: number;
  nextPage: number | null;
  capReached: boolean;
  items: {
    campaign: { title: string | null; applicationsCloseOn: string | null };
  }[];
};

/** The feed of the brand of the page alone, its deadlines from the frozen clock, then the page read again. */
async function showBrandFeed(page: Page): Promise<void> {
  await page.route(OPEN_CAMPAIGNS_ANSWER, async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as FeedAnswer;
    const items = body.items
      // The base holds the same two campaigns of every run that seeds this brand (E05b.1 runs beside this couple): one
      // per title, the first the answer gives, so that a second run never doubles the cards.
      .filter(
        (item, index, all) =>
          BRAND_DATA.pageCampaigns.some(
            (title) => title === item.campaign.title,
          ) &&
          all.findIndex(
            (other) => other.campaign.title === item.campaign.title,
          ) === index,
      )
      .map((item, index) => ({
        ...item,
        campaign: {
          ...item.campaign,
          applicationsCloseOn: mockupDayIn(
            FEED_DUE_DAYS[index] ?? FEED_DUE_DAYS[1],
          ),
        },
      }));
    await route.fulfill({
      response,
      json: {
        ...body,
        total: items.length,
        pageCount: 1,
        nextPage: null,
        capReached: false,
        items,
      },
    });
  });
  await page.route(OPEN_CAMPAIGN_RECORD_ANSWER, async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as {
      campaign: {
        applicationsCloseOn: string | null;
        audienceTopics: string[];
      };
    };
    await route.fulfill({
      response,
      json: {
        ...body,
        campaign: {
          ...body.campaign,
          applicationsCloseOn: mockupDayIn(RECORD_DUE_DAYS),
        },
        comparedFacts: {
          campaign: [
            {
              kind: "topic",
              topics: body.campaign.audienceTopics.slice(0, 1),
            },
            { kind: "audience_country", country: "FR" },
          ],
          brand: [],
        },
      },
    });
  });
  await page.reload();
  await page.locator("[data-feed-card]").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

/** The answer of a base without an open campaign, then the page read again. */
async function showEmptyFeed(page: Page): Promise<void> {
  await page.route(OPEN_CAMPAIGNS_ANSWER, (route) =>
    route.fulfill({
      json: {
        total: 0,
        page: 1,
        pageCount: 1,
        nextPage: null,
        capReached: false,
        items: [],
      },
    }),
  );
  await page.reload();
  await page.locator("[data-feed-empty]").waitFor();
  await page.evaluate(() => document.fonts.ready);
}

const FEED_HEAD_LINES: VisualCouple["matrix"] = [
  { name: "E08.1-S01", mockup: ".feed-head h1", app: `${ACCOUNT_PAGE} h1` },
];

/** The address of a link, and the dates (the frozen clock's on both sides, the base's for the publication). */
const CREATOR_CAMPAIGN_VARIABLES = [
  /(?<=\/url: ).+/,
  /\d{1,2}(?:er)? (?:janv|févr|mars|avr|mai|juin|juil|août|sept|oct|nov|déc)[a-zéû]*\.?(?: \d{4})?/,
];

const CREATOR_CAMPAIGN_COUPLES: readonly VisualCouple[] = [
  {
    id: "E08.1:fil",
    mockup: { file: "proto-campagnes-createur.html", state: "fil" },
    app: {
      front: "web",
      path: "/fr/campagnes",
      load: { space: "creator", options: { brandPage: true } },
      ready: "[data-feed-card]",
      prepare: showBrandFeed,
    },
    structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
    parts: [],
    matrix: [
      ...FEED_HEAD_LINES,
      { name: "E08.1-S02", mockup: "#f-count", app: "[data-feed-count]" },
      { name: "E08.1-S03", mockup: "#sort", app: "#feed-sort" },
      { name: "E08.1-S05", mockup: ".cc", app: "[data-feed-card]" },
      // D131: the brand line stands under the photo now, the first line of the body of the card.
      {
        name: "E08.1-S06",
        mockup: ".cc__brand",
        app: "[data-feed-card] [data-feed-head]",
      },
      { name: "E08.1-S07", mockup: ".cc__t", app: "[data-feed-card] h2 a" },
      { name: "E08.1-S08", mockup: ".due", app: "[data-feed-due]" },
      { name: "E08.1-S09", mockup: ".cc__meta", app: "[data-feed-meta]" },
      {
        name: "E08.1-S10",
        mockup: ".cc__meta + .cc__meta",
        app: "[data-feed-meta] + [data-feed-meta]",
      },
    ],
    zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
    masks: [],
    variables: CREATOR_CAMPAIGN_VARIABLES,
  },
  {
    id: "E08.1:vide",
    mockup: { file: "proto-campagnes-createur.html", state: "vide" },
    app: {
      front: "web",
      path: "/fr/campagnes",
      load: { space: "creator", options: {} },
      ready: `${ACCOUNT_PAGE} h1`,
      prepare: showEmptyFeed,
    },
    structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
    parts: [],
    matrix: [
      ...FEED_HEAD_LINES,
      { name: "E08.1-S12", mockup: ".empty-state", app: "[data-feed-empty]" },
    ],
    zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
    masks: [],
    variables: CREATOR_CAMPAIGN_VARIABLES,
  },
  {
    id: "E08.2:fiche",
    mockup: { file: "proto-campagnes-createur.html", state: "fiche" },
    app: {
      front: "web",
      path: "/fr/campagnes",
      load: { space: "creator", options: { brandPage: true } },
      ready: "[data-feed-card]",
      prepare: async (page) => {
        await showBrandFeed(page);
        await page.locator("[data-feed-card] h2 a").nth(1).click();
        await page.locator("[data-read-essentials]").waitFor();
        await page.evaluate(() => document.fonts.ready);
      },
    },
    structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
    parts: [],
    matrix: [
      {
        name: "E08.2-S01",
        mockup: ".crumb",
        app: "[data-campaign-record] > div:first-child a",
      },
      { name: "E08.2-S02", mockup: ".rbrand", app: "[data-read-brand]" },
      {
        name: "E08.2-S03",
        mockup: ".rhead h1",
        app: "[data-campaign-record] h1",
      },
      { name: "E08.2-S05", mockup: ".ess", app: "[data-read-essentials]" },
      {
        name: "E08.2-S06",
        mockup: ".reasons",
        app: "[data-preview-section=facts] ul",
      },
      { name: "E08.2-S07", mockup: "#brief", app: "[data-record-brief]" },
      {
        name: "E08.2-S08",
        mockup: ".bullets",
        app: "[data-preview-section=expected] ul",
      },
      {
        name: "E08.2-S09",
        mockup: ".props",
        app: "[data-preview-section=conditions] dl",
      },
      {
        name: "E08.2-S10",
        mockup: "#h-brand",
        app: "[data-preview-section=brand] h2",
      },
      {
        name: "E08.2-S11",
        mockup: ".box",
        app: "[data-campaign-record] [data-sticky-aside]",
      },
      {
        name: "E08.2-S13",
        mockup: ".mbar:not([hidden])",
        app: "[data-mobile-action-bar]",
      },
    ],
    zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
    masks: [],
    variables: CREATOR_CAMPAIGN_VARIABLES,
  },
];

const ENTRY_ROOT = '[data-theme="keo"] > .min-h-dvh';
const ENTRY_HEADER = `${ENTRY_ROOT} > header`;
const ENTRY_MAIN = `${ENTRY_ROOT} > main`;
const ENTRY_COLUMN = `${ENTRY_MAIN} > div`;
/** The meta line of a screen: the paragraph that comes right before its `h1`. */
const ENTRY_META = `${ENTRY_COLUMN} p:has(+ h1)`;

/** The address the visitor types in the states of the mockup that show one (E11a §2). */
const ENTRY_ADDRESS = "claire.morel@example.test";

/** The lines every entry screen has: the brand and the language of its head (E11.1-S01, S02 and their twins). */
function entryHead(screen: string): VisualCouple["matrix"] {
  return [
    {
      name: `${screen}-S01`,
      mockup: ".m-brand",
      app: `${ENTRY_HEADER} > a:first-child`,
    },
    {
      name: `${screen}-S02`,
      mockup: ".a-head .btn",
      app: `${ENTRY_HEADER} > a[hreflang]`,
    },
  ] as VisualCouple["matrix"];
}

/**
 * An entry screen against proto-entree.html (E11a §2, §3): the head and the main read part by part, the lines of the
 * sheet, and the two zones of N3 (the head, and the main with its column). Nothing is masked: the mockup's address
 * is the one typed, and every link is a variable of N1.
 */
function entryCouple(
  screen: string,
  state: string,
  path: string,
  matrix: VisualCouple["matrix"],
  prepare?: (page: Page) => Promise<void>,
): VisualCouple {
  return {
    id: `${screen}:${state}` as VisualCouple["id"],
    mockup: { file: "proto-entree.html", state },
    app: {
      front: "web",
      path,
      load: { space: "visitor" },
      ready: "h1",
      prepare,
    },
    structure: { mockup: ".a-page", app: ENTRY_ROOT },
    parts: [
      { name: "header", mockup: ".a-head", app: ENTRY_HEADER },
      { name: "main", mockup: ".a-main", app: ENTRY_MAIN },
    ],
    matrix: screen === "E11.1" ? [...entryHead(screen), ...matrix] : matrix,
    zones: [
      { name: "header", mockup: ".a-head", app: ENTRY_HEADER },
      { name: "main", mockup: ".a-main", app: ENTRY_MAIN },
    ],
    masks: [],
    variables: [
      /[a-z0-9.+-]+@example(\.test)?/,
      /(?<=\/url: ).+/,
      // E11.4: the matching phrase is drawn by the API at each code (RG48), the mockup's is « phare cerise ».
      ...(screen === "E11.4" ? CODE_PHRASES : []),
    ],
  };
}

/** The matching phrase of the code step: the mockup's, and the two lower-case words the application's line holds. */
const CODE_PHRASES: readonly RegExp[] = [
  /phare cerise/,
  /(?<=^\s*- paragraph: )\p{Ll}+(?:-\p{Ll}+)* \p{Ll}+(?:-\p{Ll}+)*$/u,
];

/** The address typed, and for the state of the error the form sent with a mistake in it (E11.2-S06). */
function typeAddress(address: string, send: boolean) {
  return async (page: Page): Promise<void> => {
    const field = page.getByRole("textbox").first();
    await field.fill(address);
    if (!send) {
      // The mockup shows the address typed and the field at rest.
      await field.blur();
    }
    if (send) {
      await page.locator("form button[type=submit]").click();
      await page.getByRole("alert").first().waitFor({ state: "attached" });
    }
    await page.clock.runFor(SETTLE_DELAY_MS);
  };
}

/** A random /64 of the documentation prefix (RFC 3849): the code requests of a couple count apart (05 RG44). */
function documentationAddress(): string {
  const group = () => randomInt(0x10000).toString(16);
  return `2001:db8:${group()}:${group()}::1`;
}

/**
 * The code screen (E11.4), reached as a visitor does: the address of a mailbox of the run typed and sent, a real code
 * requested by the front, from a client address of the couple's own; then the gestures of the state (a wrong code,
 * the panel opened). The run's mailboxes are the only addresses the API delivers a code to (mailboxes.ts).
 */
function reachCode(
  mailbox: Mailbox,
  then?: (page: Page) => Promise<void>,
): (page: Page) => Promise<void> {
  return async (page: Page): Promise<void> => {
    await page.setExtraHTTPHeaders({ "x-real-ip": documentationAddress() });
    await page.getByRole("textbox").first().fill(mailboxAddress(mailbox));
    await page.locator("form button[type=submit]").click();
    await page.locator("[data-otp-box]").first().waitFor({ state: "attached" });
    await then?.(page);
    await page.clock.runFor(SETTLE_DELAY_MS);
  };
}

/** The state `code-erreur`: a wrong code of six digits, the sixth sending it, refused by the API. */
async function typeWrongCode(page: Page): Promise<void> {
  await page.locator("input[autocomplete=one-time-code]").fill("123465");
  await page
    .locator(`${ENTRY_MAIN} form [role=alert]`)
    .waitFor({ state: "attached" });
}

/** The state `code-aide`: the panel « Not receiving the code? » opened. */
async function openRescue(page: Page): Promise<void> {
  await page.locator(`${ENTRY_MAIN} button[aria-expanded]`).click();
  await page.locator(RESCUE).waitFor({ state: "attached" });
}

/** The six digits of the last code e-mail of a mailbox, read in the Brevo double (the runner's request, not the page's). */
async function codeOf(page: Page, mailbox: Mailbox): Promise<string> {
  const address = mailboxAddress(mailbox);
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const response = await page.request.get(`${DOUBLE_ORIGIN}/messages`);
    const messages = (await response.json()) as {
      to?: { email?: string }[];
      textContent?: string;
    }[];
    const text =
      messages.filter((message) => message.to?.[0]?.email === address).at(-1)
        ?.textContent ?? "";
    const code = /^(\d{6})$/m.exec(text)?.[1];
    if (code !== undefined) return code;
    await page.waitForTimeout(100);
  }
  throw new Error(`no code for ${address}`);
}

/** From the address step to screen 3 (or E11.7): a real code requested, read in the double, typed. */
async function passCode(page: Page, mailbox: Mailbox): Promise<void> {
  await page.getByRole("textbox").first().fill(mailboxAddress(mailbox));
  await page.locator("form button[type=submit]").click();
  await page.locator("[data-otp-box]").first().waitFor({ state: "attached" });
  await page
    .locator("input[autocomplete=one-time-code]")
    .fill(await codeOf(page, mailbox));
}

/**
 * Screen 3 of a door (E11.5, E11.6), reached as a visitor does: the code of a mailbox of the run, then the answers of
 * the state of the mockup (a company and its country; or a status and the terms, the country left empty, the form
 * sent so that its summary shows the three missing answers).
 */
function reachDetails(
  mailbox: Mailbox,
  then: (page: Page) => Promise<void>,
): (page: Page) => Promise<void> {
  return async (page: Page): Promise<void> => {
    await page.setExtraHTTPHeaders({ "x-real-ip": documentationAddress() });
    await passCode(page, mailbox);
    await page.locator(`${ENTRY_COLUMN} legend`).first().waitFor();
    await then(page);
    // The pointer leaves the form: no control of the state is shown hovered.
    await page.mouse.move(0, 0);
    await page.clock.runFor(SETTLE_DELAY_MS);
  };
}

/** The state `infos-marque`: the company and the country of the mockup, the boxes left as they are. */
async function brandAnswers(page: Page): Promise<void> {
  await page
    .locator("input[autocomplete=organization]")
    .fill("Maison Azur SAS");
  await page.locator("select[autocomplete=country]").selectOption("FR");
  await page.locator("select[autocomplete=country]").blur();
}

/** The state `infos-createur`: an individual who accepted the terms, the country empty, the form sent (3 missing). */
async function creatorAnswers(page: Page): Promise<void> {
  await page
    .locator('input[name="declaredStatus"][value="individual"]')
    .check();
  await page.locator(`${ENTRY_COLUMN} a[aria-haspopup=dialog]`).waitFor();
  await page.locator(`label:has(a[aria-haspopup=dialog]) input`).check();
  await page.locator("form button[type=submit]").click();
  await page.locator(`${ENTRY_COLUMN} [role=group]`).waitFor();
}

/**
 * The state `autre-role` (E11.7): the address signed up as a brand through the screens, then come back through the
 * creator door; after the code, the card of the other role.
 */
async function reachOtherRole(page: Page): Promise<void> {
  const mailbox: Mailbox = "visual-other-role";
  await page.setExtraHTTPHeaders({ "x-real-ip": documentationAddress() });
  await page.goto(
    page.url().replace("/inscription/createur", "/inscription/marque"),
  );
  await page.locator("h1").waitFor();
  await passCode(page, mailbox);
  await page.locator(`${ENTRY_COLUMN} legend`).first().waitFor();
  await brandAnswers(page);
  await page.locator(`label:has(a[aria-haspopup=dialog]) input`).check();
  await page.locator(`${ENTRY_COLUMN} hr + div input`).check();
  await page.locator("form button[type=submit]").click();
  await page.waitForURL(/\/fr\/marque$/);
  await page.goto(
    page.url().replace(/\/fr\/marque$/, "/fr/inscription/createur"),
  );
  await page.locator("h1").waitFor();
  await passCode(page, mailbox);
  await page.locator(`${ENTRY_COLUMN} p > b`).waitFor();
  await page.locator("[data-otp-box]").first().waitFor({ state: "detached" });
  await page.mouse.move(0, 0);
  await page.clock.runFor(SETTLE_DELAY_MS);
}

/** The lines of screen 3 a door shows (E11b §3), by the screen of its sheet. */
const DETAILS_LINES = {
  meta: { mockup: ".a-meta", app: ENTRY_META },
  title: { mockup: "h1", app: `${ENTRY_COLUMN} h1` },
  note: { mockup: ".a-top > .c2", app: `${ENTRY_COLUMN} h1 + p` },
  company: { mockup: "#i-co", app: "input[autocomplete=organization]" },
  country: { mockup: "#i-country", app: "select[autocomplete=country]" },
  language: {
    mockup: ".seg",
    app: `${ENTRY_COLUMN} span:has(> label > input[type=radio][value=fr])`,
  },
  status: {
    mockup: "#i-status",
    app: `${ENTRY_COLUMN} [role=radiogroup]`,
  },
  adult: {
    mockup: "#c-age-l",
    app: `${ENTRY_COLUMN} fieldset + fieldset > div:first-of-type > label`,
  },
  terms: { mockup: "#c-cgu-l", app: "label:has(a[aria-haspopup=dialog])" },
  consent: { mockup: "#c-mkt-l", app: `${ENTRY_COLUMN} hr + div > label` },
  heardFrom: {
    mockup: "#i-src",
    app: `${ENTRY_COLUMN} select:not([autocomplete])`,
  },
  submit: {
    mockup: "#create",
    app: `${ENTRY_COLUMN} form button[type=submit]`,
  },
  next: { mockup: "form > .xs", app: `${ENTRY_COLUMN} form > p:last-child` },
} as const;

/** The panel of help of the code (C51): the section that holds the numbered steps. */
const RESCUE = `${ENTRY_COLUMN} section:has(> ol)`;

/** The lines of E11.4 every state shows (E11a §3): the head, the phrase, the code, its help, its button, the line under it. */
const CODE_LINES: VisualCouple["matrix"] = [
  { name: "E11.4-S01", mockup: ".a-meta", app: ENTRY_META },
  { name: "E11.4-S02", mockup: "h1", app: `${ENTRY_COLUMN} h1` },
  {
    name: "E11.4-S03",
    mockup: ".a-top > .c2",
    app: `${ENTRY_COLUMN} h1 + p`,
  },
  {
    name: "E11.4-S04",
    mockup: ".phrase",
    app: `${ENTRY_COLUMN} section:has(> p[lang])`,
  },
  {
    name: "E11.4-S05",
    mockup: ".otp",
    app: `${ENTRY_COLUMN} div:has(> [data-otp-box])`,
  },
  {
    name: "E11.4-S08",
    mockup: "#otp-help",
    app: `${ENTRY_COLUMN} form > div > p:last-child`,
  },
  {
    name: "E11.4-S09",
    mockup: "#verify",
    app: `${ENTRY_COLUMN} form:has([data-otp-box]) button[type=submit]`,
  },
  {
    name: "E11.4-S10",
    mockup: "#cd",
    app: `${ENTRY_COLUMN} div:has(> button[aria-expanded]) > span`,
  },
  {
    name: "E11.4-S12",
    mockup: "#no-code",
    app: `${ENTRY_COLUMN} button[aria-expanded]`,
  },
] as VisualCouple["matrix"];

const CODE_ERROR_LINES: VisualCouple["matrix"] = [
  {
    name: "E11.4-S07",
    mockup: "#otp-err",
    app: `${ENTRY_COLUMN} form [role=alert] > p`,
  },
] as VisualCouple["matrix"];

const CODE_HELP_LINES: VisualCouple["matrix"] = [
  { name: "E11.4-S13", mockup: "#rescue", app: RESCUE },
  { name: "E11.4-S14", mockup: "#r-mail", app: `${RESCUE} input[type=email]` },
  { name: "E11.4-S15", mockup: "#r-msg", app: `${RESCUE} textarea` },
  {
    name: "E11.4-S16",
    mockup: "#r-send",
    app: `${RESCUE} button[type=submit]`,
  },
  {
    name: "E11.4-S17",
    mockup: "#rescue .xs",
    app: `${RESCUE} > p:last-child`,
  },
] as VisualCouple["matrix"];

const ENTRY_ADDRESS_LINES = (screen: string): VisualCouple["matrix"] =>
  [
    { name: `${screen}-S03`, mockup: "h1", app: `${ENTRY_COLUMN} h1` },
    {
      name: `${screen}-S04`,
      mockup: ".a-top > .c2",
      app: `${ENTRY_COLUMN} h1 + p`,
    },
    { name: `${screen}-S05`, mockup: "#mail", app: "input[type=email]" },
    {
      name: `${screen}-S07`,
      mockup: "#send-code",
      app: `${ENTRY_COLUMN} form button[type=submit]`,
    },
  ] as VisualCouple["matrix"];

/** The couples of the jalons: the four states of the member shell in RUB (line 11). */
// RUK-01 to RUK-03 (played at RUK-03): the record of a member account, signed in as an agent, its reads answered with
// « Terre & Thé » (E06.1: `marque`, `calme`, `corriger`) and « Léa Vandamme » (E06.2: `createur`), record-answers.ts.
const RECORD_HEAD = "[data-record-layout] > header";
const RECORD_SIDE = "[data-record-side]";
const recordSection = (name: string): string =>
  `[data-record-section="${name}"]`;
const shown = (selector: string): string => `${selector}:not([hidden])`;

function recordCouple(state: RecordState): VisualCouple {
  const creator = state === "createur";
  const screen = creator ? "E06.2" : "E06.1";
  const line = (rank: number, mockup: string, app: string) => ({
    name: `${screen}-S${String(rank).padStart(2, "0")}`,
    mockup,
    app,
  });
  const section = (name: string, mockup: string) => ({
    name,
    mockup: `section[aria-labelledby="${mockup}"]`,
    app: recordSection(name),
  });
  return {
    id: `${screen}:${state}`,
    mockup: { file: "proto-bo-fiche-compte.html", state },
    app: {
      front: "backoffice",
      path: recordPathOf(state),
      load: { space: "backoffice", options: { role: "agent" } },
      ready: "main h1",
      prepare: (page) => showMockupRecord(page, state),
    },
    windows: [
      { width: 1024, height: 768 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
    ],
    structure: { mockup: "main", app: "main" },
    parts: [
      { name: "head", mockup: "main > header", app: RECORD_HEAD },
      section("todo", "h-todo"),
      section("profile", "h-prof"),
      ...(creator
        ? [section("networks", "h-net"), section("portfolio", "h-port")]
        : [section("campaigns", "h-camp")]),
      section("badges", "h-badge"),
      section("activity", "h-act"),
      { name: "side", mockup: "aside.f-side", app: RECORD_SIDE },
    ],
    matrix: creator
      ? [
          line(1, shown("h1.t-page"), `${RECORD_HEAD} h1`),
          line(3, shown("p.alias"), `${RECORD_HEAD} h1 + p`),
          line(4, shown(".h-actions .go"), `${RECORD_HEAD} a[target="_blank"]`),
          line(5, shown("p.journal"), `${RECORD_HEAD} > p`),
          line(6, shown("dl.facts"), `${recordSection("profile")} dl`),
          line(
            7,
            "#h-net ~ .idv",
            `${recordSection("networks")} [data-identified-frame]`,
          ),
          line(9, ".thumbs", `${recordSection("portfolio")} ul`),
          line(10, "#h-port ~ a.go", `${recordSection("portfolio")} a`),
          line(
            11,
            "#h-badge ~ .tbl-wrap",
            `${recordSection("badges")} [data-dense-table]`,
          ),
          line(
            13,
            '.f-side section[aria-labelledby="h-acc"]',
            '[data-record-group="account"]',
          ),
          line(14, shown(".todo-rows"), `${recordSection("todo")} ul`),
          line(
            15,
            'section[aria-labelledby="h-act"] > div:not([hidden])',
            `${recordSection("activity")} [data-timeline]`,
          ),
        ]
      : [
          line(2, shown(".logo-plate"), `${RECORD_HEAD} h1`),
          line(3, shown("h1.t-page"), `${RECORD_HEAD} h1`),
          line(6, shown("p.meta"), `${RECORD_HEAD} h1 + p`),
          line(7, "#b-verify", `${RECORD_HEAD} button:first-of-type`),
          line(8, "#b-draft", `${RECORD_HEAD} button[aria-expanded]`),
          line(10, shown("p.journal"), `${RECORD_HEAD} > p`),
          line(11, "#h-todo", `${recordSection("todo")} h2`),
          ...(state === "calme"
            ? [line(13, ".allclear", `${recordSection("todo")} p`)]
            : [line(12, shown(".todo-rows"), `${recordSection("todo")} ul`)]),
          line(15, shown("dl.facts"), `${recordSection("profile")} dl`),
          line(17, "#h-camp", `${recordSection("campaigns")} h2`),
          line(
            20,
            'section[aria-labelledby="h-camp"] .tbl-wrap',
            `${recordSection("campaigns")} [data-dense-table]`,
          ),
          line(21, "#h-badge", `${recordSection("badges")} h2`),
          line(22, "#h-act", `${recordSection("activity")} h2`),
          line(
            24,
            '.f-side section[aria-labelledby="h-acc"]',
            '[data-record-group="account"]',
          ),
          line(25, "ul.sync", '[data-record-group="sync"] ul'),
          line(
            27,
            "#h-contact ~ .idv",
            '[data-record-group="contact"] [data-identified-frame]',
          ),
          ...(state === "corriger"
            ? [
                line(
                  28,
                  "#d-fix",
                  '[data-record-group="rare"] details:first-of-type',
                ),
              ]
            : []),
        ],
    zones: [{ name: "content", mockup: "main", app: "main" }],
    masks: [],
    variables: [],
  };
}

const RECORD_COUPLES: readonly VisualCouple[] = [
  recordCouple("marque"),
  recordCouple("calme"),
  recordCouple("corriger"),
  recordCouple("createur"),
];

// RUK-04: the record of a campaign (E17.1), signed in as an agent, its read answered with « Lancement infusion glacée »
// of « Terre & Thé » (campaign-record-answers.ts); `corriger` draws a draft, its fold open (E17-Q01).
function agentCampaignCouple(state: CampaignRecordState): VisualCouple {
  const line = (rank: number, mockup: string, app: string) => ({
    name: `E17.1-S${String(rank).padStart(2, "0")}`,
    mockup,
    app,
  });
  const section = (name: string, mockup: string) => ({
    name,
    mockup: `section[aria-labelledby="${mockup}"]`,
    app: recordSection(name),
  });
  const fold = (act: string) => `[data-act="${act}"] summary`;
  const published = state === "ouverte";
  return {
    id: `E17.1:${state}`,
    mockup: { file: "proto-bo-campagne.html", state },
    app: {
      front: "backoffice",
      path: CAMPAIGN_RECORD_PATH,
      load: { space: "backoffice", options: { role: "agent" } },
      ready: "main h1",
      prepare: (page) => showMockupCampaign(page, state),
    },
    windows: [
      { width: 1024, height: 768 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
    ],
    structure: { mockup: "main", app: "main" },
    parts: [
      { name: "head", mockup: "main > header", app: RECORD_HEAD },
      section("todo", "h-todo"),
      section("offer", "h-offer"),
      section("work", "h-work"),
      section("who", "h-who"),
      section("calendar", "h-cal"),
      section("history", "h-hist"),
      { name: "side", mockup: "aside.f-side", app: RECORD_SIDE },
    ],
    matrix: [
      line(
        2,
        shown(".logo-plate"),
        `${RECORD_HEAD} [aria-label="Terre & Thé"]`,
      ),
      line(3, shown("h1.t-page"), `${RECORD_HEAD} h1`),
      line(5, shown("p.meta"), `${RECORD_HEAD} h1 + p`),
      line(8, shown("p.journal"), `${RECORD_HEAD} [role=status]`),
      ...(state === "validation"
        ? [
            line(9, shown(".todo-rows"), `${recordSection("todo")} ul`),
            line(
              24,
              "p.xs.c2[data-when=validation]",
              '[data-record-group="gestures"] > p:last-child',
            ),
          ]
        : []),
      ...(published || state === "pause" || state === "close"
        ? [
            line(
              7,
              shown(".h-actions .go"),
              `${RECORD_HEAD} a[target="_blank"]`,
            ),
            line(10, shown(".allclear"), `${recordSection("todo")} p`),
            line(11, "#h-offer + span", `${recordSection("offer")} h2 ~ *`),
          ]
        : []),
      ...(state === "close"
        ? [
            line(
              25,
              "p.xs.c2[data-when=close]",
              '[data-record-group="gestures"] > p:last-child',
            ),
          ]
        : [
            line(
              6,
              shown(".h-actions .btn--primary"),
              `${RECORD_HEAD} a[href*="campagne="]`,
            ),
          ]),
      line(
        12,
        'section[aria-labelledby="h-offer"] dl',
        `${recordSection("offer")} dl`,
      ),
      line(16, "#hist", `${recordSection("history")} [data-timeline]`),
      line(
        17,
        'section[aria-labelledby="h-cyc"]',
        '[data-record-group="cycle"]',
      ),
      line(
        18,
        'section[aria-labelledby="h-int"]',
        '[data-record-group="internal"]',
      ),
      ...(state === "corriger"
        ? [line(19, "#d-fix", '[data-act="correct"]')]
        : []),
      ...(published
        ? [line(21, ".rare details:nth-of-type(2) summary", fold("pause"))]
        : []),
      ...(state === "pause"
        ? [line(22, ".rare details[data-when=pause] summary", fold("resume"))]
        : []),
    ],
    zones: [{ name: "content", mockup: "main", app: "main" }],
    masks: [],
    variables: [],
  };
}

const AGENT_CAMPAIGN_COUPLES: readonly VisualCouple[] = (
  ["ouverte", "validation", "pause", "close", "corriger"] as const
).map(agentCampaignCouple);

// RUK-05: the identified creator search (E13.1), signed in as an agent, its brief and its search answered with the six
// creators of the mockup (identified-search-answers.ts); `chargement` holds the search, its skeleton drawn.
const IDENTIFIED_ZONE = '[data-identified-frame="zone"]';
const IDENTIFIED_RESULTS = `${IDENTIFIED_ZONE} section[aria-busy]`;
const IDENTIFIED_CONTEXT = "[data-prefill-line]";

function identifiedSearchCouple(state: IdentifiedSearchState): VisualCouple {
  const line = (rank: number, mockup: string, app: string) => ({
    name: `E13.1-S${String(rank).padStart(2, "0")}`,
    mockup,
    app,
  });
  const linked = state !== "libre";
  const answered = state === "prerempli" || state === "libre";
  return {
    id: `E13.1:${state}`,
    mockup: { file: "proto-bo-recherche.html", state },
    app: {
      front: "backoffice",
      path: identifiedSearchPathOf(state),
      load: { space: "backoffice", options: { role: "agent" } },
      ready: "main h1",
      prepare: (page) => showMockupIdentifiedSearch(page, state),
    },
    windows: [
      { width: 1024, height: 768 },
      { width: 1280, height: 800 },
      { width: 1440, height: 900 },
    ],
    structure: { mockup: "main", app: "main" },
    parts: [
      { name: "frame", mockup: ".idz", app: IDENTIFIED_ZONE },
      {
        name: "criteria",
        mockup: "#fbar",
        app: `${IDENTIFIED_ZONE} div:has(> [data-filter-bar])`,
      },
      {
        name: "results",
        mockup: 'section[aria-labelledby="r-count"]',
        app: IDENTIFIED_RESULTS,
      },
    ],
    matrix: [
      line(2, ".idz", IDENTIFIED_ZONE),
      line(4, "h1.t-page", `${IDENTIFIED_ZONE} h1`),
      line(
        5,
        '#fbar > button[data-dialog="filters"]:first-child',
        "[data-filter-bar] > button[aria-expanded]",
      ),
      line(11, "#r-count", `${IDENTIFIED_RESULTS} h2`),
      line(12, "#camp", `${IDENTIFIED_CONTEXT} button[aria-controls]`),
      line(
        14,
        ".rhead__ctx label:nth-of-type(2) select",
        `${IDENTIFIED_CONTEXT} select`,
      ),
      ...(linked
        ? [
            line(
              13,
              shown("#unfill"),
              `${IDENTIFIED_CONTEXT} > button:not([aria-controls])`,
            ),
          ]
        : [
            line(16, shown(".notice[data-when=libre]"), "[data-origin-notice]"),
          ]),
      ...(answered
        ? [
            line(19, "#p0", '[data-creator-row] a[href^="/inscrits/"]'),
            line(29, shown(".pager"), "[data-pager]"),
          ]
        : []),
      ...(state === "prerempli"
        ? [line(28, ".pc.is-blocked .blk", "[data-photo-blocked]")]
        : []),
      ...(state === "vide"
        ? [line(31, shown(".empty-state"), "[data-empty-results]")]
        : []),
      ...(state === "chargement"
        ? [
            line(
              32,
              shown(".grid[aria-busy=true]"),
              `${IDENTIFIED_RESULTS} ul[aria-hidden="true"]`,
            ),
          ]
        : [line(30, shown("p.xs.c3"), `${IDENTIFIED_RESULTS} > p:last-child`)]),
    ],
    zones: [{ name: "content", mockup: "main", app: "main" }],
    masks: [],
    variables: [],
  };
}

const IDENTIFIED_SEARCH_COUPLES: readonly VisualCouple[] = (
  ["prerempli", "libre", "vide", "chargement"] as const
).map(identifiedSearchCouple);

// RUL-03: the states of the account, the profile of a creator, the profile of a brand and the entry that had no couple.
// The two states of the change of address and the two of « Mes données » are answered by account-answers.ts (no code is
// sent, no address changes, nothing is erased); the steps modified from « Mon profil » are the wizard's own steps of a
// profile already published (E03.8, E10.7), the address of the creator's door is the entry's own (E11.2).
const DATA_SECTIONS = ACCOUNT_SECTIONS;

/** The state of the change of address once a request is open (E20.3-S01, S08 to S14) or done (S15). */
const EMAIL_SECTION = `${ACCOUNT_SECTIONS}:last-of-type`;

const EMAIL_CODES_COUPLE = accountCouple(
  "E20.3",
  "email-codes",
  "/fr/compte/informations",
  [
    { name: "E20.3-S01", mockup: ".eprog", app: `${EMAIL_SECTION} ol` },
    {
      name: "E20.3-S08",
      mockup: ".estep > .sm:not(.c2)",
      app: `${EMAIL_SECTION} ol + p`,
    },
    {
      name: "E20.3-S09",
      mockup: ".ok-line",
      app: `${EMAIL_SECTION} p:has(> svg)`,
    },
    {
      name: "E20.3-S10",
      mockup: "#c-new",
      app: `${EMAIL_SECTION} input[autocomplete=one-time-code]`,
    },
    {
      name: "E20.3-S12",
      mockup: "#cn-go",
      app: `${EMAIL_SECTION} form button[type=submit]`,
    },
    {
      name: "E20.3-S13",
      mockup: ".estep > .sm.c2",
      app: `${EMAIL_SECTION} div:has(> p):has(> button)`,
    },
    {
      name: "E20.3-S14",
      mockup: "#e-cancel",
      app: `${EMAIL_SECTION} div:has(> p) > button`,
    },
  ] as VisualCouple["matrix"],
  [],
  showMockupEmailCodes,
);

const EMAIL_DONE_COUPLE = accountCouple(
  "E20.3",
  "email-fait",
  "/fr/compte/informations",
  [
    {
      name: "E20.3-S15",
      mockup: ".notice--success",
      app: `${EMAIL_SECTION} > div:nth-child(2)`,
    },
  ] as VisualCouple["matrix"],
  [],
  showMockupEmailDone,
);

/** « Mes données »: the head, the request of the export, the export, the fold of the deletion (E20.6). */
const DATA_COUPLE = accountCouple(
  "E20.6",
  "donnees",
  "/fr/compte/donnees",
  [
    { name: "E20.6-S01", mockup: ".cp-head", app: ACCOUNT_HEAD },
    {
      name: "E20.6-S02",
      mockup: "#h-req",
      app: `${DATA_SECTIONS}:nth-of-type(1) h2`,
    },
    {
      name: "E20.6-S03",
      mockup: ".slist",
      app: `${DATA_SECTIONS}:nth-of-type(1) ul`,
    },
    {
      name: "E20.6-S04",
      mockup: "#h-exp",
      app: `${DATA_SECTIONS}:nth-of-type(2) h2`,
    },
    {
      name: "E20.6-S05",
      mockup: ".sec > .c2",
      app: `${DATA_SECTIONS}:nth-of-type(2) > p:last-child`,
    },
    {
      name: "E20.6-S08",
      mockup: "#del > summary",
      app: `${ACCOUNT_PAGE} details > summary`,
    },
  ] as VisualCouple["matrix"],
  [],
  showMockupData,
);

/** The fold of the deletion opened (E20.7): the warning, the two lists, the word, the red action and what follows. */
const DELETION_FOLD = `${ACCOUNT_PAGE} details > div`;
const DELETION_COUPLE = accountCouple(
  "E20.7",
  "supprimer",
  "/fr/compte/donnees",
  [
    {
      name: "E20.7-S01",
      mockup: "#del > div > p.sm",
      app: `${ACCOUNT_PAGE} details p:has(> strong)`,
    },
    {
      name: "E20.7-S04",
      mockup: "#del-w",
      app: `${DELETION_FOLD} input[name=confirmationWord]`,
    },
    {
      name: "E20.7-S06",
      mockup: "#del-go",
      app: `${DELETION_FOLD} button[type=submit]`,
    },
    {
      name: "E20.7-S07",
      mockup: "#del .xs",
      app: `${DELETION_FOLD} form > p`,
    },
  ] as VisualCouple["matrix"],
  [],
  showMockupDeletion,
);

/** A step of the profile of a creator already published, opened by its line of « Mon profil » (E03.8). */
function creatorEditCouple(
  step: 1 | 2 | 4 | 5,
  ready: string,
  query: string = "",
): VisualCouple {
  const state = `modif-${step}`;
  return {
    id: `E03.8:${state}`,
    mockup: { file: "proto-profil.html", state },
    app: {
      front: "web",
      path: `/fr/compte/profil?step=${step}${query}`,
      load: {
        space: "creator",
        options: { profile: "published", figuresAt: MOCKUP_INSTANT },
      },
      ready,
      prepare: (page) => showMockupAlias(page, ready, "lea.cuisine"),
    },
    structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
    parts: [],
    matrix: [
      {
        name: "E03.8-S01",
        mockup: "#back-profile",
        app: "[data-back-profile]",
      },
      { name: "E03.8-S02", mockup: "#wz-title", app: `${WIZARD} h1` },
      { name: "E03.8-S04", mockup: "#next", app: `${WIZARD_FOOT} > button` },
    ],
    zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
    masks: [],
    // The addresses of the links.
    variables: [/(?<=\/url: ).+/, /l3f11_[0-9a-f]{10}/],
  };
}

/** A step of the profile of a brand already published, opened from « Mon profil de marque » (E10.7). */
function brandEditCouple(step: 1 | 3): VisualCouple {
  const state = `modif-${step}`;
  const path = `/fr/compte/profil?step=${step}`;
  return {
    id: `E10.7:${state}`,
    mockup: { file: "proto-profil-marque.html", state },
    app: {
      front: "web",
      path: "/fr/compte/profil",
      load: { space: "brand", options: { profile: "draft" } },
      ready: `${WIZARD} section h2`,
      prepare: async (page) => {
        await writeBrand(page, true);
        await publishBrand(page);
        await reopenBrand(page, path, `${WIZARD} section h2`);
      },
    },
    structure: { mockup: ".m-page", app: ACCOUNT_PAGE },
    parts: [],
    matrix: [
      { name: "E10.7-S01", mockup: "#wz-title", app: `${WIZARD} h1` },
      { name: "E10.7-S04", mockup: "#next", app: `${WIZARD_FOOT} > button` },
    ],
    zones: [{ name: "content", mockup: ".m-page", app: ACCOUNT_PAGE }],
    masks: [],
    // The addresses of the links.
    variables: [/(?<=\/url: ).+/],
  };
}

const CREATOR_DOOR_ADDRESS = "lea.dumont@example.test";

const RUL_REMAINING_COUPLES: readonly VisualCouple[] = [
  EMAIL_CODES_COUPLE,
  EMAIL_DONE_COUPLE,
  DATA_COUPLE,
  DELETION_COUPLE,
  creatorEditCouple(1, PRESENTATION),
  creatorEditCouple(2, EDITORIAL),
  creatorEditCouple(4, AUDIENCE_STEP, "&network=instagram"),
  creatorEditCouple(5, OFFER_STEP),
  brandEditCouple(1),
  brandEditCouple(3),
  // E11.2, the address of the sign-up through the creator's door: the head says « Inscription créateur ».
  entryCouple(
    "E11.2",
    "email-createur",
    "/fr/inscription/createur",
    [
      { name: "E11.2-S01", mockup: ".a-meta", app: ENTRY_META },
      {
        name: "E11.2-S02",
        mockup: ".a-meta .link",
        app: `${ENTRY_META} > button`,
      },
      ...ENTRY_ADDRESS_LINES("E11.2"),
      { name: "E11.2-S09", mockup: ".a-alt", app: `${ENTRY_COLUMN} > p` },
    ] as VisualCouple["matrix"],
    typeAddress(CREATOR_DOOR_ADDRESS, false),
  ),
];

export const VISUAL_COUPLES: readonly VisualCouple[] = [
  shellCouple("marque-neuve", "/fr/marque", {
    space: "brand",
    options: { profile: "draft" },
  }),
  shellCouple("marque", "/fr/marque", {
    space: "brand",
    options: { profile: "published" },
  }),
  shellCouple("createur-neuf", "/fr/createur", {
    space: "creator",
    options: { profile: "bare" },
  }),
  shellCouple("createur", "/fr/createur", {
    space: "creator",
    options: { profile: "published" },
  }),
  // RUE-05: the home of a brand, on its first visit and active (E01.1).
  homeCouple(
    "marque-neuve",
    { space: "brand", options: { profile: "draft" } },
    [
      { name: "head", mockup: ".page-head", app: `${HOME_PAGE} > header` },
      {
        name: "welcome",
        mockup: "[aria-labelledby=mn-w]",
        app: `${HOME_SECTIONS}:first-of-type`,
      },
      {
        name: "guide",
        mockup: ".card",
        app: `${HOME_SECTIONS}:nth-of-type(2)`,
      },
    ],
    FIRST_VISIT_LINES,
  ),
  // RUE-02: the door, the address of the sign-up with and without a mistake, the sign-in (E11.1 to E11.3).
  entryCouple("E11.1", "porte", "/fr/inscription", [
    { name: "E11.1-S03", mockup: "h1", app: `${ENTRY_COLUMN} h1` },
    {
      name: "E11.1-S04",
      mockup: ".a-top p",
      app: `${ENTRY_COLUMN} h1 + p`,
    },
    { name: "E11.1-S05", mockup: ".door", app: `${ENTRY_COLUMN} article` },
    {
      name: "E11.1-S06",
      mockup: ".door .i--lg",
      app: `${ENTRY_COLUMN} article > svg`,
    },
    {
      name: "E11.1-S07",
      mockup: ".door h2",
      app: `${ENTRY_COLUMN} article h2`,
    },
    {
      name: "E11.1-S08",
      mockup: ".door p",
      app: `${ENTRY_COLUMN} article p`,
    },
    { name: "E11.1-S09", mockup: ".a-alt", app: `${ENTRY_COLUMN} > p` },
  ] as VisualCouple["matrix"]),
  entryCouple(
    "E11.2",
    "email",
    "/fr/inscription/marque",
    [
      {
        name: "E11.2-S01",
        mockup: ".a-meta",
        app: ENTRY_META,
      },
      {
        name: "E11.2-S02",
        mockup: ".a-meta .link",
        app: `${ENTRY_META} > button`,
      },
      ...ENTRY_ADDRESS_LINES("E11.2"),
      { name: "E11.2-S09", mockup: ".a-alt", app: `${ENTRY_COLUMN} > p` },
    ] as VisualCouple["matrix"],
    typeAddress(ENTRY_ADDRESS, false),
  ),
  entryCouple(
    "E11.2",
    "email-erreur",
    "/fr/inscription/marque",
    [
      {
        name: "E11.2-S01",
        mockup: ".a-meta",
        app: ENTRY_META,
      },
      {
        name: "E11.2-S02",
        mockup: ".a-meta .link",
        app: `${ENTRY_META} > button`,
      },
      ...ENTRY_ADDRESS_LINES("E11.2"),
      {
        name: "E11.2-S06",
        mockup: "#mail-err",
        app: `${ENTRY_COLUMN} [role=alert] > p`,
      },
      { name: "E11.2-S09", mockup: ".a-alt", app: `${ENTRY_COLUMN} > p` },
    ] as VisualCouple["matrix"],
    typeAddress("claire.morel@example", true),
  ),
  entryCouple(
    "E11.3",
    "connexion",
    "/fr/connexion",
    [
      { name: "E11.3-S01", mockup: "h1", app: `${ENTRY_COLUMN} h1` },
      {
        name: "E11.3-S02",
        mockup: "#f-email",
        app: `${ENTRY_COLUMN} > div:first-child`,
      },
      { name: "E11.3-S03", mockup: ".a-alt", app: `${ENTRY_COLUMN} > p` },
    ] as VisualCouple["matrix"],
    typeAddress(ENTRY_ADDRESS, false),
  ),
  // RUE-03: the code of the brand sign-up, of the sign-in, after a wrong code, with its panel of help (E11.4).
  entryCouple(
    "E11.4",
    "code",
    "/fr/inscription/marque",
    CODE_LINES,
    reachCode("visual-code"),
  ),
  entryCouple(
    "E11.4",
    "code-connexion",
    "/fr/connexion",
    CODE_LINES,
    reachCode("visual-code-sign-in"),
  ),
  entryCouple(
    "E11.4",
    "code-erreur",
    "/fr/inscription/marque",
    [...CODE_LINES, ...CODE_ERROR_LINES],
    reachCode("visual-code-error", typeWrongCode),
  ),
  entryCouple(
    "E11.4",
    "code-aide",
    "/fr/inscription/marque",
    [...CODE_LINES, ...CODE_HELP_LINES],
    reachCode("visual-code-help", openRescue),
  ),
  // RUE-04: screen 3 of each door, the creator's with its summary, and the account of the other role (E11.5 to E11.7).
  entryCouple(
    "E11.5",
    "infos-marque",
    "/fr/inscription/marque",
    [
      { name: "E11.5-S01", ...DETAILS_LINES.meta },
      { name: "E11.5-S02", ...DETAILS_LINES.title },
      { name: "E11.5-S03", ...DETAILS_LINES.note },
      { name: "E11.5-S05", ...DETAILS_LINES.company },
      { name: "E11.5-S06", ...DETAILS_LINES.country },
      { name: "E11.5-S08", ...DETAILS_LINES.language },
      { name: "E11.5-S11", ...DETAILS_LINES.terms },
      { name: "E11.5-S12", ...DETAILS_LINES.consent },
      { name: "E11.5-S13", ...DETAILS_LINES.heardFrom },
      { name: "E11.5-S14", ...DETAILS_LINES.submit },
      { name: "E11.5-S15", ...DETAILS_LINES.next },
    ] as VisualCouple["matrix"],
    reachDetails("visual-details-brand", brandAnswers),
  ),
  entryCouple(
    "E11.6",
    "infos-createur",
    "/fr/inscription/createur",
    [
      { name: "E11.6-S01", ...DETAILS_LINES.meta },
      { name: "E11.6-S02", ...DETAILS_LINES.country },
      { name: "E11.6-S03", ...DETAILS_LINES.language },
      { name: "E11.6-S04", ...DETAILS_LINES.status },
      { name: "E11.6-S06", ...DETAILS_LINES.adult },
      { name: "E11.6-S07", ...DETAILS_LINES.terms },
      { name: "E11.6-S08", ...DETAILS_LINES.consent },
      { name: "E11.6-S09", ...DETAILS_LINES.submit },
    ] as VisualCouple["matrix"],
    reachDetails("visual-details-creator", creatorAnswers),
  ),
  entryCouple(
    "E11.7",
    "autre-role",
    "/fr/inscription/createur",
    [
      { name: "E11.7-S01", mockup: ".a-meta", app: ENTRY_META },
      { name: "E11.7-S02", mockup: "h1", app: `${ENTRY_COLUMN} h1` },
      {
        name: "E11.7-S03",
        mockup: ".notice--info",
        app: `${ENTRY_COLUMN} div:has(> div > p > b)`,
      },
      {
        name: "E11.7-S04",
        mockup: ".btn--primary",
        app: `${ENTRY_COLUMN} div:has(> button + button) > button:first-child`,
      },
      {
        name: "E11.7-S05",
        mockup: ".btn--text",
        app: `${ENTRY_COLUMN} div:has(> button + button) > button:last-child`,
      },
    ] as VisualCouple["matrix"],
    reachOtherRole,
  ),
  ...ACCOUNT_COUPLES,
  ...VERIFICATION_COUPLES,
  // RUI-05: the page of a brand seen by a creator (E05b.1).
  BRAND_PAGE_COUPLE,
  // RUF-03: steps 1 and 2 of the wizard of a creator's profile (E03.1, E03.2).
  ...WIZARD_COUPLES,
  // RUF-08: the three steps of the wizard of a brand's profile (E10.1 to E10.3).
  ...BRAND_WIZARD_COUPLES,
  // RUF-09: the review, the page sent once, « Mon profil de marque » and a step changed alone (E10.4 to E10.7).
  ...BRAND_REVIEW_COUPLES,
  // RUG-02 to RUG-04: steps 1 to 5 of the wizard of a campaign (E07.1 to E07.5).
  CAMPAIGN_STEP_1_COUPLE,
  CAMPAIGN_STEP_2_COUPLE,
  CAMPAIGN_STEP_3_COUPLE,
  CAMPAIGN_STEP_4_COUPLE,
  CAMPAIGN_STEP_5_COUPLE,
  // RUG-05: « Vérifier et envoyer » and the page sent once of a campaign (E07.6, E07.7).
  ...CAMPAIGN_REVIEW_COUPLES,
  // RUG-06: « Mes campagnes » of a brand, in its four states (E12.1).
  ...CAMPAIGN_LIST_COUPLES,
  ...CAMPAIGN_RECORD_COUPLES,
  // RUG-08: the feed and the record of a creator (E08.1, E08.2).
  ...CREATOR_CAMPAIGN_COUPLES,
  // RUJ-01b: the dashboard of the backoffice, in the morning and calm (E04.1).
  ...DASHBOARD_COUPLES,
  // RUJ-02: the list of the first queue of the backoffice (E16.1).
  ...QUEUE_COUPLES,
  // RUJ-04: the list of the registered members (E16.2).
  ...ACCOUNTS_COUPLES,
  // RUJ-05: the decision on a brand profile, in its four states (E05.1).
  ...DECISION_COUPLES,
  SUBMITTED_COUPLE,
  // RUJ-10: the window too small (E19.1).
  SMALL_WINDOW_COUPLE,
  // RUK-01 to RUK-03: the record of a member account, a brand in three states and a creator (E06.1, E06.2).
  ...RECORD_COUPLES,
  ...AGENT_CAMPAIGN_COUPLES,
  // RUK-05: the identified creator search, in its four states (E13.1).
  ...IDENTIFIED_SEARCH_COUPLES,
  // RUK-06: the queue of the synchronisation failures, its failures and its normal cases (E21.1).
  ...SYNC_FAILURES_COUPLES,
  // RUK-07: the actions awaiting a second administrator, the list and one action, a peer's and alone (E21.2, E21.3).
  ...DUAL_CONTROL_COUPLES,
  // RUK-08: the member invitations, listed and one created, and the internal accounts (E21.4, E21.5).
  ...INVITATIONS_COUPLES,
  // RUK-09: the Apollo settings (E21.6).
  ...APOLLO_COUPLES,
  // RUK-10: the technical health (E21.7).
  ...HEALTH_COUPLES,
  // RUL-02: the creator search, the anonymous profile, the selections and the preview of the creator (E02.1, E02b.1, E09, E15.1).
  ...CREATOR_COUPLES,
  // RUL-03: the states left without a couple, of the account, of the profiles and of the entry (E20.3, E20.6, E20.7, E03.8, E10.7, E11.2).
  ...RUL_REMAINING_COUPLES,
];

const COUPLE_ID = /^(E\d{2}[a-z]?(?:\.\d)?):([a-z0-9-]+)$/;

/** Why the couples cannot be compared, one line each; empty when they all can. */
export function coupleProblems(couples: readonly VisualCouple[]): string[] {
  const seen = new Set<string>();
  return couples.flatMap((couple) => {
    const problems: string[] = [];
    const id = COUPLE_ID.exec(couple.id);
    if (id === null) {
      problems.push(`${couple.id}: not an identifier E..:<state>`);
    } else if (id[2] !== couple.mockup.state) {
      problems.push(
        `${couple.id}: the state of the identifier is not ${couple.mockup.state}`,
      );
    }
    if (seen.has(couple.id)) problems.push(`${couple.id}: declared twice`);
    seen.add(couple.id);
    const line = id === null ? null : new RegExp(`^${id[1]}-S\\d{2}$`);
    for (const probe of couple.matrix) {
      if (line !== null && !line.test(probe.name)) {
        problems.push(
          `${couple.id}: ${probe.name} is not a line of the matrix of ${id?.[1] ?? ""}`,
        );
      }
    }
    const mockup = MOCKUPS.find(
      (candidate) => candidate.file === couple.mockup.file,
    );
    if (mockup === undefined) {
      problems.push(`${couple.id}: ${couple.mockup.file} is not a mockup`);
      return problems;
    }
    if (!statesOf(mockup).includes(couple.mockup.state)) {
      problems.push(
        `${couple.id}: ${couple.mockup.state} is not a state of ${mockup.file}`,
      );
    }
    for (const window of couple.windows ?? VISUAL_WINDOWS[mockup.space]) {
      const refusal = visualWindowRefusal(mockup.space, window);
      if (refusal !== null) problems.push(`${couple.id}: ${refusal}`);
    }
    for (const mask of couple.masks) {
      if (!isMaskKind(mask.kind)) {
        problems.push(
          `${couple.id}: "${String(mask.kind)}" is not a mask of 05 §3`,
        );
      }
    }
    if (couple.matrix.length === 0) {
      problems.push(`${couple.id}: no line of the N2 matrix`);
    }
    if (couple.zones.length === 0) problems.push(`${couple.id}: no N3 zone`);
    return problems;
  });
}
