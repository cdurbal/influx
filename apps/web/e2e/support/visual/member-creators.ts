// The creators the brand's screens of the Lot 3bis draw in the mockups (RUL-02: proto-recherche.html,
// proto-profil-anonyme.html, proto-selections.html, proto-apercu.html), as the contracts of the search, the profile, the
// selections and the preview serve them, so that every state is compared on the content the mockup types whatever the
// shared local database holds (05 §4): the eight cards of the search, the profile 93JMS4, the five creators of the
// selection « Lancement sérum — Belgique ». Layer A only: bands and codes, never a handle, a link or an exact figure
// (D45, D46); the creator preview of the « après » tab alone carries the exact figures its mockup types (E15). No
// amount, no rate, no score (D11, D48, D78).
import type {
  CreatorProfileProjection,
  CreatorProjectionAfter,
  CreatorProjectionBefore,
  CreatorProfileNetwork,
} from "@influx/contracts/creator-projection";
import type { CreatorSearchCard } from "@influx/contracts/creator-search";

type Reason = CreatorSearchCard["reasons"][number];

/** A fixed identifier, so that the address of a page and the bytes asked for are the same at every window and run. */
export function fixedId(kind: number, rank: number): string {
  return `00000000-0000-4000-8000-${String(kind).padStart(6, "0")}${String(rank).padStart(6, "0")}`;
}

/** The only picture of every visual: a pixel, the photo of a card is masked on both sides (05 §3). */
export const PIXEL_WEBP = {
  contentType: "image/webp",
  width: 1,
  height: 1,
  byteSize: 26,
  data: "UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==",
} as const;

type Network = "instagram" | "youtube" | "tiktok";
type Band = "nano" | "micro" | "mid";

type MockCreator = {
  alias: string;
  headline: string;
  /** The main topic, then the secondary ones (codes of the reference list). */
  topics: readonly string[];
  country: "BE" | "FR" | "LU";
  network: Network;
  band: Band;
  verified: boolean;
  /** The badge the photo wears: the mockup's `badge`. */
  badge?: "audience" | "availability" | "new";
  held?: true;
  reasons: readonly Reason[];
  rhythm: "several_per_week" | "weekly" | "daily";
  comments: "10_49" | "50_199" | "200_999";
  languages: readonly string[];
};

const reason = {
  topic: (topic: string): Reason => ({
    code: "primary_topic",
    params: { topic },
  }),
  country: (country: string, shareBand: string): Reason => ({
    code: "audience_country_match",
    params: { country, shareBand },
  }),
  verified: (network: string): Reason => ({
    code: "audience_verified",
    params: { network },
  }),
  account: (network: string): Reason => ({
    code: "account_verified",
    params: { network },
  }),
  language: (language: string): Reason => ({
    code: "language_match",
    params: { language },
  }),
  fresh: (network: string): Reason => ({
    code: "figures_fresh",
    params: { network },
  }),
  format: (format: string): Reason => ({
    code: "format_match",
    params: { format },
  }),
  secondary: (topic: string): Reason => ({
    code: "topic_match",
    params: { topic },
  }),
};

/** The eight cards of proto-recherche.html, in its order. */
export const SEARCH_CREATORS: readonly MockCreator[] = [
  {
    alias: "93JMS4",
    headline:
      "Cuisine végétale de saison, recettes simples pour toute la famille",
    topics: ["food", "family"],
    country: "BE",
    network: "instagram",
    band: "micro",
    verified: true,
    badge: "audience",
    reasons: [reason.topic("food"), reason.country("BE", "50_80")],
    rhythm: "several_per_week",
    comments: "50_199",
    languages: ["fr", "nl"],
  },
  {
    alias: "6C2RTM",
    headline: "Soins de la peau décryptés, routines minimalistes et honnêtes",
    topics: ["beauty", "fashion"],
    country: "BE",
    network: "instagram",
    band: "mid",
    verified: true,
    badge: "availability",
    held: true,
    reasons: [reason.country("BE", "50_80"), reason.verified("instagram")],
    rhythm: "several_per_week",
    comments: "200_999",
    languages: ["fr"],
  },
  {
    alias: "7K3MQA",
    headline: "Week-ends à vélo et petites escapades en Europe",
    topics: ["travel", "sport_fitness"],
    country: "FR",
    network: "instagram",
    band: "micro",
    verified: false,
    badge: "new",
    reasons: [reason.country("BE", "lt_50"), reason.language("fr")],
    rhythm: "weekly",
    comments: "50_199",
    languages: ["fr"],
  },
  {
    alias: "4FD8LZ",
    headline: "Mode durable, seconde main et garde-robe capsule",
    topics: ["fashion", "home"],
    country: "BE",
    network: "tiktok",
    band: "micro",
    verified: true,
    reasons: [reason.country("BE", "50_80"), reason.account("tiktok")],
    rhythm: "several_per_week",
    comments: "50_199",
    languages: ["fr"],
  },
  {
    alias: "P2X9WB",
    headline: "Trail, randonnée et matériel testé en conditions réelles",
    topics: ["sport_fitness", "travel"],
    country: "BE",
    network: "youtube",
    band: "micro",
    verified: false,
    reasons: [reason.country("BE", "ge_80"), reason.language("nl")],
    rhythm: "weekly",
    comments: "10_49",
    languages: ["nl"],
  },
  {
    alias: "R8T4NC",
    headline:
      "Parentalité sans filtre, astuces du quotidien avec trois enfants",
    topics: ["family", "food"],
    country: "LU",
    network: "instagram",
    band: "nano",
    verified: true,
    badge: "audience",
    reasons: [reason.secondary("food"), reason.country("BE", "lt_50")],
    rhythm: "several_per_week",
    comments: "50_199",
    languages: ["fr"],
  },
  {
    alias: "L5H2VE",
    headline: "Pâtisserie maison et recettes de fêtes pas à pas",
    topics: ["food", "entertainment"],
    country: "BE",
    network: "tiktok",
    band: "mid",
    verified: false,
    reasons: [reason.topic("food"), reason.format("tiktok_video")],
    rhythm: "several_per_week",
    comments: "200_999",
    languages: ["fr"],
  },
  {
    alias: "Q9B7KD",
    headline: "Déco petits espaces et chinage à Bruxelles",
    topics: ["home", "culture"],
    country: "BE",
    network: "instagram",
    band: "micro",
    verified: true,
    reasons: [reason.country("BE", "ge_80"), reason.fresh("instagram")],
    rhythm: "weekly",
    comments: "50_199",
    languages: ["fr"],
  },
];

/** The five creators of the selection « Lancement sérum — Belgique » of proto-selections.html, with the note of each. */
export const SELECTION_CREATORS: readonly (MockCreator & {
  note: string | null;
})[] = [
  {
    alias: "HN287L",
    headline: "Vie de famille nombreuse, astuces d'organisation",
    topics: ["family"],
    country: "BE",
    network: "instagram",
    band: "mid",
    verified: true,
    reasons: [reason.topic("family"), reason.country("BE", "50_80")],
    rhythm: "several_per_week",
    comments: "200_999",
    languages: ["fr"],
    note: "Ton juste, à proposer en premier.",
  },
  {
    alias: "78366N",
    headline: "Bien-être au quotidien, rituels doux et slow living",
    topics: ["wellness"],
    country: "LU",
    network: "instagram",
    band: "micro",
    verified: true,
    reasons: [reason.topic("wellness"), reason.country("LU", "ge_80")],
    rhythm: "several_per_week",
    comments: "50_199",
    languages: ["fr"],
    note: null,
  },
  {
    alias: "93JMS4",
    headline: "Cuisine végétale de saison, recettes simples",
    topics: ["food"],
    country: "BE",
    network: "instagram",
    band: "micro",
    verified: true,
    reasons: [reason.topic("food"), reason.country("BE", "50_80")],
    rhythm: "several_per_week",
    comments: "50_199",
    languages: ["fr"],
    note: "Audience très locale, idéal pour Bruxelles.",
  },
  {
    alias: "K4TR9P",
    headline: "Soins naturels et routines express",
    topics: ["beauty"],
    country: "FR",
    network: "tiktok",
    band: "mid",
    verified: false,
    reasons: [reason.topic("beauty"), reason.country("FR", "ge_80")],
    rhythm: "daily",
    comments: "200_999",
    languages: ["fr"],
    note: null,
  },
  {
    alias: "2WQ8ZD",
    headline: "Peaux sensibles : tests honnêtes et conseils",
    topics: ["beauty"],
    country: "BE",
    network: "youtube",
    band: "micro",
    verified: true,
    reasons: [reason.topic("beauty"), reason.country("BE", "50_80")],
    rhythm: "weekly",
    comments: "10_49",
    languages: ["fr"],
    note: null,
  },
];

/** The identifiers of the visuals of a creator: the first three are those of its card. */
export function visualIdsOf(alias: string, count = 3): string[] {
  const rank = [...alias].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return Array.from({ length: count }, (_, index) =>
    fixedId(900 + index, rank),
  );
}

const MEASURED = "2026-11-22";

function networkOf(
  creator: Pick<
    MockCreator,
    "network" | "band" | "verified" | "rhythm" | "comments" | "badge"
  >,
): CreatorProjectionBefore["networks"][number] {
  return {
    networkCode: creator.network,
    isPrimary: true,
    audienceBand: creator.band,
    reachBand: null,
    publicationFrequency: creator.rhythm,
    commentBand: creator.comments,
    engagementBand: null,
    figuresSource: creator.verified ? "agent_observed" : "declared",
    figuresMeasuredAt: MEASURED,
    badges: creator.verified
      ? [
          {
            level:
              creator.badge === "audience"
                ? "audience_verified"
                : "account_verified",
            since: MEASURED,
          },
        ]
      : [],
  };
}

/** The layer A of a creator of the lists: the card as the search and the selections serve it. */
export function projectionOf(creator: MockCreator): CreatorProjectionBefore {
  return {
    alias: creator.alias,
    headline: creator.headline,
    bio: null,
    primaryTopic: creator.topics[0] ?? null,
    secondaryTopics: creator.topics.slice(1),
    tones: [],
    publicationLanguages: [...creator.languages],
    residenceCountry: creator.country,
    travelScope: null,
    collaborationExperience: null,
    mainAudienceCountry: creator.country,
    mainAudienceShareBand: "50_80",
    audienceGenderBand: null,
    audienceBands: [],
    formats: [],
    usageRights: [],
    deliveryLead: null,
    maxExclusivity: null,
    acceptsNonMonetary: false,
    availability: creator.badge === "availability" ? "lt_2w" : null,
    firstPublishedMonth: creator.badge === "new" ? "2026-11" : "2026-06",
    networks: [networkOf(creator)],
    visuals: visualIdsOf(creator.alias).map((id, index) => ({
      id,
      order: index + 1,
      caption: null,
    })),
  };
}

export function cardOf(creator: MockCreator): CreatorSearchCard {
  return {
    creator: projectionOf(creator),
    reasons: [...creator.reasons],
    vigilance: null,
  };
}

/** The six visuals of the profile 93JMS4 (E02b, E15): the portfolio of proto-profil-anonyme.html and proto-apercu.html. */
export const PROFILE_VISUAL_CAPTIONS = [
  "Buddha bowl d'automne",
  "Soupe potimarron",
  "Tarte fine aux pommes",
  "Brunch du dimanche",
  "Pique-nique d'été",
  "Goûter des enfants",
] as const;

const BIO =
  "Je partage chaque semaine des recettes végétales de saison, testées dans ma cuisine avec mes deux enfants. Je travaille avec des marques qui partagent mes valeurs, en privilégiant des contenus sincères, soignés et utiles à ma communauté. Je propose des formats courts et des séries thématiques, livrés dans les délais convenus. Mes contenus mettent en avant les produits de saison, le batch cooking du dimanche et les recettes à faire avec les enfants, avec un ton chaleureux et accessible.";

const AUDIENCE_BANDS = [
  { dimension: "country", code: "BE", shareBand: "25_50" },
  { dimension: "country", code: "FR", shareBand: "10_25" },
  { dimension: "age", code: "25_34", shareBand: "25_50" },
  { dimension: "age", code: "35_44", shareBand: "10_25" },
  { dimension: "age", code: "18_24", shareBand: "10_25" },
] as const;

/** The three lines of 93JMS4: Instagram (main, both badges), YouTube (account), TikTok. */
function profileNetworks(): CreatorProfileNetwork[] {
  const audience: NonNullable<CreatorProfileNetwork["audience"]> = {
    mainCountry: "BE",
    mainShareBand: "lt_50",
    genderBand: "female_majority",
    bands: [...AUDIENCE_BANDS],
  };
  return [
    {
      networkCode: "instagram",
      isPrimary: true,
      audienceBand: "micro",
      reachBand: null,
      publicationFrequency: "several_per_week",
      commentBand: "50_199",
      engagementBand: null,
      figuresSource: "agent_observed",
      figuresMeasuredAt: "2026-11-22",
      badges: [
        { level: "account_verified", since: "2026-11-22" },
        { level: "audience_verified", since: "2026-11-22" },
      ],
      audience,
    },
    {
      networkCode: "youtube",
      isPrimary: false,
      audienceBand: "micro",
      reachBand: null,
      publicationFrequency: "weekly",
      commentBand: "10_49",
      engagementBand: null,
      figuresSource: "declared",
      figuresMeasuredAt: "2026-11-22",
      badges: [{ level: "account_verified", since: "2026-11-22" }],
      audience,
    },
    {
      networkCode: "tiktok",
      isPrimary: false,
      audienceBand: "nano",
      reachBand: null,
      publicationFrequency: "weekly",
      commentBand: "10_49",
      engagementBand: null,
      figuresSource: "declared",
      figuresMeasuredAt: "2026-11-22",
      badges: [],
      audience,
    },
  ];
}

/** The profile 93JMS4 of the mockups, with `visuals` of its six, as the opened profile and the tab « avant » serve it. */
export function profileOf(visuals = 6): CreatorProfileProjection {
  const base = projectionOf(SEARCH_CREATORS[0] as MockCreator);
  return {
    ...base,
    bio: BIO,
    secondaryTopics: ["family", "wellness"],
    tones: ["inspiring", "family_friendly"],
    publicationLanguages: ["fr", "nl"],
    travelScope: "international",
    collaborationExperience: "6_20",
    mainAudienceShareBand: "lt_50",
    audienceGenderBand: "female_majority",
    audienceBands: [...AUDIENCE_BANDS],
    formats: [
      "instagram_reel",
      "instagram_post",
      "instagram_story",
      "tiktok_video",
      "ugc_photo",
    ],
    usageRights: [
      { code: "organic_repost", inclusion: "included" },
      { code: "paid_whitelisting", inclusion: "optional" },
    ],
    deliveryLead: "7_14d",
    availability: "lt_2w",
    firstPublishedMonth: "2026-11",
    networks: profileNetworks(),
    visuals: visualIdsOf("93JMS4", visuals).map((id, index) => ({
      id,
      order: index + 1,
      caption: PROFILE_VISUAL_CAPTIONS[index] ?? null,
    })),
  };
}

/** The tab « après » of the preview: the same profile with the exact figures and shares the mockup types (E15.1). */
export function profileAfterOf(visuals = 6): CreatorProjectionAfter {
  const before = profileOf(visuals);
  const identified = [
    {
      handle: "lea.cuisine",
      profileUrl: "https://www.instagram.com/lea.cuisine",
      followersCount: 47900,
      postsLast30Days: 14,
      avgCommentsPerPost: 58,
      avgReachPerPost: null,
      figuresSource: "agent_observed" as const,
      figuresMeasuredAt: "2026-11-24",
    },
    {
      handle: "leacuisine",
      profileUrl: "https://www.youtube.com/@leacuisine",
      followersCount: 21300,
      postsLast30Days: 4,
      avgCommentsPerPost: 31,
      avgReachPerPost: null,
      figuresSource: "declared" as const,
      figuresMeasuredAt: "2026-11-22",
    },
    {
      handle: "lea.cuisine",
      profileUrl: "https://www.tiktok.com/@lea.cuisine",
      followersCount: 6800,
      postsLast30Days: 5,
      avgCommentsPerPost: 18,
      avgReachPerPost: null,
      figuresSource: "declared" as const,
      figuresMeasuredAt: "2026-11-22",
    },
  ];
  const shares = [
    { dimension: "country" as const, code: "BE", share: 41 },
    { dimension: "country" as const, code: "FR", share: 22 },
    { dimension: "country" as const, code: "NL", share: 6 },
    { dimension: "age" as const, code: "25_34", share: 38 },
    { dimension: "age" as const, code: "35_44", share: 27 },
    { dimension: "age" as const, code: "18_24", share: 19 },
    { dimension: "gender" as const, code: "female", share: 71 },
    { dimension: "gender" as const, code: "male", share: 27 },
    { dimension: "gender" as const, code: "other", share: 2 },
  ];
  return {
    ...before,
    networks: before.networks.map((line, index) => ({
      ...line,
      ...(identified[index] as (typeof identified)[number]),
      audienceShares: shares,
    })),
    audienceShares: shares,
  };
}
