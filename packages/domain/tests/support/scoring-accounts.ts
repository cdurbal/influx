// Accounts of the scoring corpus (archives/jalons/saf/modele.md §8), built from day offsets against J.
import type {
  ScoringAccount,
  ScoringContent,
  ScoringSnapshot,
  SnapshotProvenance,
} from "../../src/scoring/index.ts";

export const AS_OF = "2027-01-01";
const DAY = 86_400_000;

/** The instant of the day `offset` days from J (negative: in the past). */
export const at = (offset: number): string =>
  new Date(Date.parse(AS_OF) + offset * DAY).toISOString();

export const snapshot = (
  offset: number,
  followers: number | null,
  provenance: SnapshotProvenance = "official_api_data",
): ScoringSnapshot => ({ collectedAt: at(offset), provenance, followers });

export const content = (
  id: string,
  offset: number,
  views: number | null,
  rates: { likes?: number; comments?: number; shares?: number } = {},
  overrides: Partial<ScoringContent> = {},
): ScoringContent => ({
  id,
  format: "long_video",
  publishedAt: at(offset),
  isPublic: true,
  excluded: false,
  metrics: {
    collectedAt: at(offset + 3),
    views,
    reach: null,
    likes:
      views === null || rates.likes === undefined
        ? null
        : Math.round(views * rates.likes),
    comments:
      views === null || rates.comments === undefined
        ? null
        : Math.round(views * rates.comments),
    shares:
      views === null || rates.shares === undefined
        ? null
        : Math.round(views * rates.shares),
    saves: null,
  },
  ...overrides,
});

export const baseAccount = (
  overrides: Partial<ScoringAccount> = {},
): ScoringAccount => ({
  network: "youtube",
  audienceTier: "micro",
  primaryTopicCode: "tech",
  connection: {
    status: "connected",
    connectedAt: at(-120),
    statusSince: at(-120),
    analyticsGranted: true,
  },
  badges: [],
  snapshots: [],
  contents: [],
  checks: [],
  identityAlerts: [],
  benignKeys: [],
  ...overrides,
});

const H1 = [
  [-86, 8000],
  [-76, 12400],
  [-63, 14200],
  [-56, 18000],
] as const;
const H2 = [
  [-44, 12000],
  [-36, 13600],
  [-27, 15000],
  [-17, 16600],
  [-4, 21000],
] as const;

/** P1: a micro tech creator of 18.5k followers, connected 120 days ago with Analytics. */
export const microTech = (
  overrides: Partial<ScoringAccount> = {},
): ScoringAccount =>
  baseAccount({
    snapshots: [
      snapshot(-120, 11000),
      snapshot(-90, 12200),
      snapshot(-60, 14300),
      snapshot(-30, 16400),
      snapshot(-2, 18500),
    ],
    contents: [
      ...H1.map(([offset, views]) =>
        content(`h1${offset}`, offset, views, {
          likes: 0.035,
          comments: 0.005,
          shares: 0,
        }),
      ),
      ...H2.map(([offset, views]) =>
        content(`h2${offset}`, offset, views, {
          likes: 0.04,
          comments: 0.005,
          shares: 0,
        }),
      ),
    ],
    ...overrides,
  });

/** P2: a mega creator of 650k followers whose declared figures were 45 % above the observed ones. */
export const megaDeclared = (
  overrides: Partial<ScoringAccount> = {},
): ScoringAccount =>
  baseAccount({
    audienceTier: "mega",
    connection: {
      status: "connected",
      connectedAt: at(-180),
      statusSince: at(-180),
      analyticsGranted: true,
    },
    snapshots: [
      snapshot(-180, 640000),
      snapshot(-90, 643500),
      snapshot(-60, 646000),
      snapshot(-30, 648000),
      snapshot(-1, 650000),
    ],
    contents: [
      [-89, 50000],
      [-81, 12000],
      [-72, 56000],
      [-62, 16000],
      [-26, 40000],
      [-19, 6000],
      [-10, 90000],
      [-2, 8000],
    ].map(([offset, views]) =>
      content(`m${offset}`, offset ?? 0, views ?? 0, { likes: 0.01 }),
    ),
    checks: [
      {
        checkedAt: at(-60),
        declared: { followers: 942500, averageComments: null },
        official: { followers: 650000, averageComments: null },
      },
    ],
    ...overrides,
  });

/** P3: a nano creator connected yesterday, without Analytics, with twelve Shorts. */
export const nanoShorts = (
  overrides: Partial<ScoringAccount> = {},
): ScoringAccount =>
  baseAccount({
    audienceTier: "nano",
    connection: {
      status: "connected",
      connectedAt: at(-1),
      statusSince: at(-1),
      analyticsGranted: false,
    },
    snapshots: [snapshot(-1, 8200)],
    contents: [-27, -24, -22, -20, -17, -15, -13, -10, -8, -6, -4, -2].map(
      (offset, index) =>
        content(
          `s${offset}`,
          offset,
          9000 + index * 100,
          { likes: 0.036 },
          {
            format: "short_video",
          },
        ),
    ),
    ...overrides,
  });

/** P5 (CA-SC01): 30k followers, connected 120 days ago, no Analytics, only two videos. */
export const thinCatalogue = (
  overrides: Partial<ScoringAccount> = {},
): ScoringAccount =>
  baseAccount({
    connection: {
      status: "connected",
      connectedAt: at(-120),
      statusSince: at(-120),
      analyticsGranted: false,
    },
    snapshots: [
      snapshot(-120, 25000),
      snapshot(-90, 26000),
      snapshot(-60, 27500),
      snapshot(-30, 28800),
      snapshot(-3, 30000),
    ],
    contents: [content("v1", -150, 20000), content("v2", -40, 21000)],
    ...overrides,
  });

/** Counts a source may hand over that are no count at all (SAFT-1): each one is a missing figure. */
export const UNREADABLE_COUNTS = [
  Number.NaN,
  Number.POSITIVE_INFINITY,
  Number.NEGATIVE_INFINITY,
  -1,
] as const;

/** The counts the engine reads: followers, views, one interaction, declared and official figures. */
export const COUNT_FIELDS = [
  "followers",
  "views",
  "likes",
  "declared",
  "official",
] as const;
export type CountField = (typeof COUNT_FIELDS)[number];

/** Every field crossed with every unreadable count, for `it.each`. */
export const UNREADABLE_CASES = COUNT_FIELDS.flatMap((field) =>
  UNREADABLE_COUNTS.map((value) => [field, value] as const),
);

/**
 * P1 with a recent declared/observed check, one count of `field` set to `value` (`null`: the figure
 * is simply missing): the last statement, the content of day -17, or the followers of the check.
 */
export const withCount = (
  field: CountField,
  value: number | null,
): ScoringAccount => {
  const account = microTech({
    checks: [
      {
        checkedAt: at(-10),
        declared: {
          followers: field === "declared" ? value : 18000,
          averageComments: 90,
        },
        official: {
          followers: field === "official" ? value : 18500,
          averageComments: 92,
        },
      },
    ],
  });
  if (field === "followers") {
    return {
      ...account,
      snapshots: account.snapshots.map((entry, index, all) =>
        index === all.length - 1 ? { ...entry, followers: value } : entry,
      ),
    };
  }
  if (field === "views" || field === "likes") {
    return {
      ...account,
      contents: account.contents.map((entry) =>
        entry.id === "h2-17" && entry.metrics !== null
          ? { ...entry, metrics: { ...entry.metrics, [field]: value } }
          : entry,
      ),
    };
  }
  return account;
};

/** A score is `null` or a whole number of [0, 100], never `NaN`. */
export const isScoreValue = (value: number | null): boolean =>
  value === null || (Number.isInteger(value) && value >= 0 && value <= 100);
