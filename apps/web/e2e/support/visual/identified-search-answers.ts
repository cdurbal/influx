// The answers of the identified creator search as proto-bo-recherche.html draws it (RUK-05, E13.1): the six creators
// of the mockup (Léa Dumont to Chloé Martin, Nora Kaci blocked with the brand of the campaign) in its states
// `prerempli` (opened from « Collection solaire 2027 », its brief proposed), `libre` (no campaign), `vide` (the
// proposed facets match nobody) and `chargement` (the search never answers), so that the four states are compared on
// the same content whatever the shared local database holds. The cover of a card is never read without a gesture
// (U-T2): the answers give its sides, its bytes are not routed. The figures are counts, never an amount (D78).
import type { Page } from "@playwright/test";
import type {
  CampaignPrefillResponse,
  IdentifiedCreatorRow,
  IdentifiedCreatorSearchResponse,
} from "@influx/contracts/identified-creator-search";
import { SETTLE_DELAY_MS } from "./neutralize";

export type IdentifiedSearchState =
  "prerempli" | "libre" | "vide" | "chargement";

/** Fixed identifiers, so that the address of the page is the same at every window and every run. */
const CAMPAIGN_ID = "00000000-0000-4000-8000-000000000801";
const PREFILL_ID = "00000000-0000-4000-8000-000000000802";
const CAMILLE = "00000000-0000-4000-8000-000000000811";
const MARC = "00000000-0000-4000-8000-000000000812";

const SEARCH_PATH = "/createurs/recherche";

/** The address of the page in a state: the three states with a campaign open its search. */
export function identifiedSearchPathOf(state: IdentifiedSearchState): string {
  return state === "libre"
    ? SEARCH_PATH
    : `${SEARCH_PATH}?campagne=${CAMPAIGN_ID}`;
}

/** The brief of the campaign, proposed as the facets of the bar (Mode, Instagram, France, français). */
const PREFILL: CampaignPrefillResponse = {
  prefillId: PREFILL_ID,
  campaign: { id: CAMPAIGN_ID, title: "Collection solaire 2027" },
  filters: {
    F1: "fashion",
    F3: ["instagram"],
    F6: { country: "FR" },
    F8: ["fr"],
  },
};

type Creator = {
  rank: number;
  name: string;
  handle: string;
  followers: number;
  country: string;
  share: number;
  badges: readonly ("account_verified" | "audience_verified")[];
  status: IdentifiedCreatorRow["status"];
  owner: string | null;
  headline: string;
  topics: readonly string[];
  residence: string;
  blocked?: true;
};

const CREATORS: readonly Creator[] = [
  {
    rank: 1,
    name: "Léa Dumont",
    handle: "lea.style",
    followers: 84210,
    country: "FR",
    share: 62,
    badges: ["audience_verified", "account_verified"],
    status: "published",
    owner: CAMILLE,
    headline: "Mode durable et looks de tous les jours",
    topics: ["fashion", "lifestyle"],
    residence: "FR",
  },
  {
    rank: 2,
    name: "Sam Petit",
    handle: "sam.petit",
    followers: 52340,
    country: "FR",
    share: 48,
    badges: ["account_verified"],
    status: "draft",
    owner: MARC,
    headline: "Street style et seconde main à Lyon",
    topics: ["fashion"],
    residence: "FR",
  },
  {
    rank: 3,
    name: "Nora Kaci",
    handle: "nora.k",
    followers: 95100,
    country: "BE",
    share: 41,
    badges: ["audience_verified"],
    status: "published",
    owner: CAMILLE,
    headline: "Mode et voyages en Europe",
    topics: ["fashion", "travel"],
    residence: "BE",
    blocked: true,
  },
  {
    rank: 4,
    name: "Inès Moreau",
    handle: "ines.voyage",
    followers: 31800,
    country: "FR",
    share: 70,
    badges: [],
    status: "pending_review",
    owner: null,
    headline: "Carnets de voyage et tenues d’été",
    topics: ["travel", "fashion"],
    residence: "FR",
  },
  {
    rank: 5,
    name: "Hugo Laurent",
    handle: "hugo.dehors",
    followers: 12400,
    country: "BE",
    share: 55,
    badges: ["audience_verified"],
    status: "published",
    owner: MARC,
    headline: "Plein air, vélo et vestiaire technique",
    topics: ["sport_fitness", "fashion"],
    residence: "BE",
  },
  {
    rank: 6,
    name: "Chloé Martin",
    handle: "chloe.m",
    followers: 140900,
    country: "FR",
    share: 58,
    badges: ["account_verified"],
    status: "suspended",
    owner: CAMILLE,
    headline: "Mode, beauté et coulisses de shootings",
    topics: ["fashion", "beauty"],
    residence: "FR",
  },
];

const OWNERS: Readonly<Record<string, string>> = {
  [CAMILLE]: "Camille D.",
  [MARC]: "Marc D.",
};

function rowOf(creator: Creator, linked: boolean): IdentifiedCreatorRow {
  const id = String(creator.rank).padStart(3, "0");
  const badge =
    creator.badges.length === 0
      ? null
      : {
          level: creator.badges[0] ?? "account_verified",
          state: "active" as const,
        };
  return {
    accountId: `00000000-0000-4000-8000-000000000${id}`,
    alias: creator.handle.replace(".", "_"),
    status: creator.status,
    declaredStatus: "individual",
    legalName: creator.name,
    city: null,
    residence: { country: creator.residence, region: null },
    ownerAgent:
      creator.owner === null
        ? null
        : {
            accountId: creator.owner,
            firstName: OWNERS[creator.owner] ?? null,
          },
    refusedSectors: [],
    // RG71: the pair is blocked with the brand of a campaign only
    blocked: linked && creator.blocked === true,
    networks: [
      {
        network: "instagram",
        isPrimary: true,
        pseudonym: null,
        handle: creator.handle,
        profileUrl: `https://www.instagram.com/${creator.handle}`,
        followers: creator.followers,
        postsLast30Days: null,
        avgComments: null,
        engagementBp: null,
        measuredAt: null,
        source: "agent_observed",
        badge,
      },
    ],
    mainAudience: { country: creator.country, sharePercent: creator.share },
    reasons: [
      {
        code: "primary_topic",
        params: { topic: creator.topics[0] ?? "fashion" },
      },
      {
        code: "main_audience",
        params: {
          country: creator.country,
          shareBand: creator.share >= 50 ? "50_80" : "lt_50",
        },
      },
    ],
    vigilance: null,
    headline: creator.headline,
    // SAI-08: no score is held by the fixtures (the card writes the absence)
    scores: [],
    topics: {
      primary: creator.topics[0] ?? null,
      secondary: creator.topics.slice(1),
    },
    coverVisual: {
      id: `00000000-0000-4000-8000-000000000${String(900 + creator.rank)}`,
      width: 1200,
      height: 900,
    },
    proposal: {
      openIntroductions: 0,
      proposedToCampaign: null,
      neverProposed: true,
      declinedOnCampaign: null,
    },
  };
}

function answerOf(
  state: IdentifiedSearchState,
): IdentifiedCreatorSearchResponse {
  if (state === "vide") {
    return {
      state: "results",
      total: 0,
      page: 1,
      nextPage: null,
      capReached: false,
      rows: [],
    };
  }
  const linked = state !== "libre";
  return {
    state: "results",
    total: linked ? 38 : 1240,
    page: 1,
    nextPage: 2,
    capReached: false,
    rows: CREATORS.map((creator) => rowOf(creator, linked)),
  };
}

/** What the page shows once the state is drawn. */
const READY: Readonly<Record<IdentifiedSearchState, string>> = {
  prerempli: "[data-creator-row]",
  libre: "[data-creator-row]",
  vide: "[data-empty-results]",
  chargement: 'section[aria-busy="true"] ul[aria-hidden="true"]',
};

/**
 * The brief of the campaign and the search answered with the mockup's content (the search of `chargement` held),
 * then the page read again.
 */
export async function showMockupIdentifiedSearch(
  page: Page,
  state: IdentifiedSearchState,
): Promise<void> {
  await page.route(
    `**/api/v1/bo/campaigns/${CAMPAIGN_ID}/creator-prefill`,
    (route) => route.fulfill({ json: PREFILL }),
  );
  await page.route("**/api/v1/bo/creator-search", async (route) => {
    if (state === "chargement") {
      // the answer never comes: the skeleton stays
      return;
    }
    await route.fulfill({ json: answerOf(state) });
  });
  await page.reload();
  await page.locator(READY[state]).first().waitFor();
  // the pointer leaves the page, so that no control is drawn hovered
  await page.mouse.move(0, 0);
  await page.clock.runFor(SETTLE_DELAY_MS);
  await page.evaluate(() => document.fonts.ready);
}
