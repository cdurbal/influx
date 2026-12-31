// The profile a brand opens, its private lists and its request to the INFLUXX team (docs/mvp/10 RG1, RG15, RG41, RG42,
// RG50, RG51, RG55, RG61, RG63, RG65; 17 §4.4, §4.9, §7.1; D38, D45, D48, D78; jalons/l3f, commit 11), pure: the answer
// of the API in, the state of the screen out; the names, notes and messages as they are checked before they leave;
// the memory of the panel « Ma sélection » and of one list as reducers; the addresses of the pages. Nothing here
// decides what a list may hold, who may be added or how many requests a day: the base and apps/api do, and a refusal
// is only told. No amount, tariff, currency, exact figure or action of introduction exists here (CLAUDE.md §2, D45,
// D48, D78): a list sends nothing to the creator (RG51), a request sends nothing to anyone but the INFLUXX team.
import { PORTFOLIO_MAX_ITEMS } from "@influx/contracts/creator-portfolio";
import type { CreatorSearchFilters } from "@influx/contracts/creator-search";
import type {
  CreatorProjectionLineAudience,
  CreatorPublicFiguresSource,
} from "@influx/contracts/creator-projection";
import type { CreatorSearchProfileResponse } from "@influx/contracts/creator-search-profile";
import {
  SELECTION_MESSAGE_ISSUE,
  type SelectionRequestBody,
} from "@influx/contracts/selection-requests";
import {
  SHORTLIST_FULL_ISSUE,
  SHORTLIST_LIMIT_ISSUE,
  SHORTLIST_NAME_ISSUE,
  SHORTLIST_NOTE_ISSUE,
  type ShortlistItem,
  type ShortlistReadResponse,
  type ShortlistSummary,
  type ShortlistVisual,
  type ShortlistsResponse,
} from "@influx/contracts/shortlists";
import type { RelayResult } from "@influx/web-platform/relay-client";
import {
  cardOfProjection,
  type PreviewCard,
  type PreviewRow,
} from "@/components/creator-profile/creator-preview-view";
import { countCharacters } from "@/components/member/ui/text-limits";
import type { AppLocale } from "@/i18n/routing";
import { memberPageHref } from "@/lib/member-paths";
import {
  addressParamsOf,
  CARD_SEPARATOR,
  PENDING_VISUAL_SRC,
  reasonTextsOf,
  vigilanceTextOf,
  type SearchLabels,
  type SearchQuery,
  type SearchRefusal,
} from "./creator-search-view";
import type { OriginCampaign, SourceState } from "./use-search-sources";

/** The profile as a screen reads it (the answer of the API, its `state` apart). */
export type OpenedProfile = Extract<
  CreatorSearchProfileResponse,
  { state: "profile" }
>;

/** The bounds the base holds and the form tells (modele §5, §6); the base decides, these only keep a field honest. */
export const SHORTLIST_NAME_MAX = 80;
export const SHORTLIST_NOTE_MAX = 500;
export const SELECTION_MESSAGE_MAX = 1000;

/** The visuals of a profile: every approved one served, eight at most (jalons/ruh P E02b-Q3, A §3). */
export const PROFILE_VISUALS_SHOWN = PORTFOLIO_MAX_ITEMS;

// --- the refusals --------------------------------------------------------------------------------------

/** Why a gesture on a list or a request was refused: what a screen says, from the code and the issue (never a technical word). */
export type SelectionFailure =
  | "not_found"
  | "limit"
  | "full"
  | "invalid_name"
  | "invalid_note"
  | "invalid_message"
  | "rate_limited"
  | "unavailable";

/**
 * 404 a list, a campaign or a creator that does not exist for this brand (CA49); 409 a bound reached (the lists, a
 * list); 400 a name, a note or a message the base refused; 429 the bucket is full; anything else « unavailable ».
 */
export function selectionFailureOf(refusal: SearchRefusal): SelectionFailure {
  const issues = refusal.issues ?? [];
  switch (refusal.code) {
    case "not_found":
      return "not_found";
    case "rate_limited":
      return "rate_limited";
    case "conflict":
      if (issues.includes(SHORTLIST_LIMIT_ISSUE)) {
        return "limit";
      }
      return issues.includes(SHORTLIST_FULL_ISSUE) ? "full" : "unavailable";
    case "validation_failed":
      if (issues.includes(SHORTLIST_NAME_ISSUE)) {
        return "invalid_name";
      }
      if (issues.includes(SHORTLIST_NOTE_ISSUE)) {
        return "invalid_note";
      }
      return issues.includes(SELECTION_MESSAGE_ISSUE)
        ? "invalid_message"
        : "unavailable";
    default:
      return "unavailable";
  }
}

// --- what is typed -------------------------------------------------------------------------------------

/** What is wrong with a name of a list before it leaves; the base trims it and holds 1 to 80 characters on one line. */
export function nameProblemOf(raw: string): "empty" | "too_long" | null {
  const name = raw.trim();
  if (name === "") {
    return "empty";
  }
  return countCharacters(name) > SHORTLIST_NAME_MAX ? "too_long" : null;
}

/** The note of a creator: null when blank (it clears the note), the trimmed text otherwise. */
export function noteOf(raw: string): string | null {
  const note = raw.trim();
  return note === "" ? null : note;
}

export function noteProblemOf(raw: string): "too_long" | null {
  return countCharacters(raw.trim()) > SHORTLIST_NOTE_MAX ? "too_long" : null;
}

/** The message of a request: null when blank (the field is free and optional), the trimmed text otherwise. */
export function messageOf(raw: string): string | null {
  const message = raw.trim();
  return message === "" ? null : message;
}

export function messageProblemOf(raw: string): "too_long" | null {
  return countCharacters(raw.trim()) > SELECTION_MESSAGE_MAX
    ? "too_long"
    : null;
}

/**
 * The body of a request for a selection (RG61): every criterion of the search, its campaign, the message and the one
 * list joined (RG61.1, RG61.2): its identifier as the brand's own read gave it, `null` without one, never a list of
 * aliases nor the name of a list (CA39.5). Nothing else.
 */
export function requestBodyOf(
  filters: CreatorSearchFilters,
  campaignId: string | null,
  message: string,
  shortlistId: string | null = null,
): SelectionRequestBody {
  return { filters, campaignId, message: messageOf(message), shortlistId };
}

/** The list a request may join, as the form tells it: what the brand read, never an alias (RG61.1, E09-Q9). */
export type JoinableList = { id: string; name: string; count: number };

/**
 * The list the request of a page joins (E09-Q9): the one of the address, when it is one of the brand's own and it
 * holds a creator. Without `list`, with a list unknown or of another brand, or with an empty one: none, the request
 * goes without a selection (E09-Q8). The front sends only an identifier it has read at the brand's.
 */
export function joinableListOf(
  lists: readonly ShortlistSummary[],
  listId: string | null,
): JoinableList | null {
  if (listId === null) {
    return null;
  }
  const found = lists.find((list) => list.id === listId);
  return found === undefined || found.count === 0
    ? null
    : { id: found.id, name: found.name, count: found.count };
}

/**
 * The campaign a request starts with: the one asked for (the address), else the one of the joined list (E09.3-CA03),
 * the latter dropped when the brand's campaigns are read and do not hold it (the base refuses a campaign that is not
 * admitted: 404).
 */
export function requestCampaignOf(
  asked: string | null,
  ofList: string | null,
  admitted: readonly string[] | null,
): string | null {
  if (asked !== null || ofList === null) {
    return asked;
  }
  return admitted === null || admitted.includes(ofList) ? ofList : null;
}

/**
 * The day the INFLUXX team answers by, as the base fixed it at the deposit (`answerBy`): a delay, never a promise of a
 * result. `timeZone` is the reader's own unless a test fixes one.
 */
export function deadlineTextOf(
  iso: string,
  locale: AppLocale,
  timeZone?: string,
): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    ...(timeZone === undefined ? {} : { timeZone }),
  }).format(new Date(iso));
}

// --- the panel and the lists ---------------------------------------------------------------------------

/** What the panel « Ma sélection » and « Mes sélections » know of the brand's lists, and which creators each holds. */
export type SelectionState =
  | { phase: "loading" }
  | { phase: "failed" }
  | { phase: "closed" }
  | { phase: "brand_not_published" }
  | {
      phase: "ready";
      /** Newest first, as the API gives them. */
      lists: readonly ShortlistSummary[];
      /** The aliases of the lists read so far (a list is read once, then followed by the gestures). */
      members: Readonly<Record<string, readonly string[]>>;
    };

export type SelectionAction =
  | { type: "loading" }
  | { type: "loaded"; response: ShortlistsResponse }
  | { type: "failed" }
  | { type: "members"; listId: string; aliases: readonly string[] }
  | { type: "upserted"; list: ShortlistSummary }
  | { type: "deleted"; listId: string }
  | { type: "added"; listId: string; alias: string }
  | { type: "removed"; listId: string; alias: string };

export const INITIAL_SELECTION: SelectionState = { phase: "loading" };

/** The state of the lists after an event; a gesture on a list not known changes nothing. */
export function selectionReducer(
  state: SelectionState,
  action: SelectionAction,
): SelectionState {
  if (action.type === "loading") {
    return INITIAL_SELECTION;
  }
  if (action.type === "loaded") {
    const { response } = action;
    return response.state === "shortlists"
      ? { phase: "ready", lists: response.shortlists, members: {} }
      : { phase: response.state };
  }
  if (action.type === "failed") {
    return { phase: "failed" };
  }
  if (state.phase !== "ready") {
    return state;
  }
  const { lists, members } = state;
  switch (action.type) {
    case "members":
      return {
        ...state,
        members: { ...members, [action.listId]: [...action.aliases] },
      };
    case "upserted": {
      const known = lists.some((list) => list.id === action.list.id);
      return {
        ...state,
        lists: known
          ? lists.map((list) =>
              list.id === action.list.id ? action.list : list,
            )
          : [action.list, ...lists],
      };
    }
    case "deleted": {
      const rest = Object.fromEntries(
        Object.entries(members).filter(([id]) => id !== action.listId),
      );
      return {
        ...state,
        lists: lists.filter((list) => list.id !== action.listId),
        members: rest,
      };
    }
    case "added": {
      const held = members[action.listId];
      if (held === undefined || held.includes(action.alias)) {
        return state;
      }
      return {
        ...state,
        lists: lists.map((list) =>
          list.id === action.listId ? { ...list, count: list.count + 1 } : list,
        ),
        members: { ...members, [action.listId]: [...held, action.alias] },
      };
    }
    case "removed": {
      const held = members[action.listId];
      if (held === undefined || !held.includes(action.alias)) {
        return state;
      }
      return {
        ...state,
        lists: lists.map((list) =>
          list.id === action.listId
            ? { ...list, count: Math.max(list.count - 1, 0) }
            : list,
        ),
        members: {
          ...members,
          [action.listId]: held.filter((alias) => alias !== action.alias),
        },
      };
    }
  }
}

/** The list the panel shows: the one the address names when it is one of the brand's, else the newest, else none. */
export function activeListIdOf(
  state: SelectionState,
  preferredId: string | null,
): string | null {
  if (state.phase !== "ready") {
    return null;
  }
  const preferred = state.lists.find((list) => list.id === preferredId);
  return preferred?.id ?? state.lists[0]?.id ?? null;
}

/** The aliases of a list when it has been read, else null (the button then waits for it). */
export function membersOf(
  state: SelectionState,
  listId: string | null,
): readonly string[] | null {
  if (state.phase !== "ready" || listId === null) {
    return null;
  }
  return state.members[listId] ?? null;
}

/** The summary of a list of the state, null when it is not one of the brand's. */
export function listOf(
  state: SelectionState,
  listId: string | null,
): ShortlistSummary | null {
  if (state.phase !== "ready") {
    return null;
  }
  return state.lists.find((list) => list.id === listId) ?? null;
}

// --- one list ------------------------------------------------------------------------------------------

/** One list and its visible creators, as the page of a list reads them. */
export type DetailState =
  | { phase: "loading" }
  | { phase: "failed" }
  | { phase: "gone" }
  | { phase: "closed" }
  | { phase: "brand_not_published" }
  | {
      phase: "ready";
      list: ShortlistSummary;
      items: readonly ShortlistItem[];
    };

export type DetailAction =
  | { type: "loading" }
  | { type: "loaded"; response: ShortlistReadResponse }
  | { type: "gone" }
  | { type: "failed" }
  | { type: "listChanged"; list: ShortlistSummary }
  | { type: "noted"; alias: string; note: string | null }
  | { type: "removed"; alias: string };

export const INITIAL_DETAIL: DetailState = { phase: "loading" };

export function detailReducer(
  state: DetailState,
  action: DetailAction,
): DetailState {
  switch (action.type) {
    case "loading":
      return INITIAL_DETAIL;
    case "loaded": {
      const { response } = action;
      return response.state === "shortlist"
        ? { phase: "ready", list: response.shortlist, items: response.items }
        : { phase: response.state };
    }
    case "gone":
      return { phase: "gone" };
    case "failed":
      return { phase: "failed" };
  }
  if (state.phase !== "ready") {
    return state;
  }
  switch (action.type) {
    case "listChanged":
      return { ...state, list: action.list };
    case "noted":
      return {
        ...state,
        items: state.items.map((item) =>
          item.creator.alias === action.alias
            ? { ...item, note: action.note }
            : item,
        ),
      };
    case "removed": {
      if (!state.items.some((item) => item.creator.alias === action.alias)) {
        return state;
      }
      return {
        ...state,
        list: { ...state.list, count: Math.max(state.list.count - 1, 0) },
        items: state.items.filter(
          (item) => item.creator.alias !== action.alias,
        ),
      };
    }
  }
}

// --- the profile ---------------------------------------------------------------------------------------

/** What the page of a profile is: the states of the answer, then the refusals (404 and 429 are errors of the relay). */
export type ProfileScreen =
  | { kind: "loading" }
  | { kind: "closed" }
  | { kind: "brand_not_published" }
  | { kind: "profile"; profile: OpenedProfile }
  | { kind: "rate_limited"; retryAfterSeconds: number | null }
  | { kind: "gone" }
  | { kind: "failed" };

/**
 * The screen of the answer of the profile route. An unknown alias, an excluded one and a malformed one are one and
 * the same `not_found` (CA49), told once: « ce profil n'est plus disponible ». The bucket full is a 429 (T15.2).
 */
export function profileScreenOf(
  result: RelayResult<CreatorSearchProfileResponse>,
): ProfileScreen {
  if (result.kind === "ok") {
    return result.data.state === "profile"
      ? { kind: "profile", profile: result.data }
      : { kind: result.data.state };
  }
  if (result.kind === "failed") {
    if (result.code === "not_found") {
      return { kind: "gone" };
    }
    if (result.code === "rate_limited") {
      return {
        kind: "rate_limited",
        retryAfterSeconds: result.retryAfterSeconds ?? null,
      };
    }
  }
  return { kind: "failed" };
}

/**
 * The row of the region of residence (RG15, CA14, CA15): said only when the base serves it (at least
 * `region_display_threshold` storefronts share it), the code as it is (EC-L3F-11-1: no list of region names exists
 * yet), never filterable, the city never. Null when none is served.
 */
export function regionRowOf(
  region: string | null,
  labels: SearchLabels,
): PreviewRow | null {
  return region === null
    ? null
    : {
        field: "residenceRegion",
        label: labels.text("profile.region"),
        value: region,
      };
}

/**
 * Where a share band stands on a scale of 0 to 100 (jalons/ruh M §6; the bounds of the base, 0218): the interval of
 * the band, never a point; the main country's bands, then the other countries' and the ages'. Under 10 % is never
 * served, so never drawn; nothing is summed to a hundred.
 */
const SHARE_BAND_INTERVALS: Readonly<
  Record<string, readonly [from: number, to: number]>
> = {
  ge_80: [80, 100],
  "50_80": [50, 80],
  lt_50: [0, 50],
  "10_25": [10, 25],
  "25_50": [25, 50],
  gt_50: [50, 100],
};

/** The rank of a badge level, the highest first (08 RG35, palier 3: the audience above the account). */
const BADGE_RANK: Readonly<Record<string, number>> = {
  audience_verified: 2,
  account_verified: 1,
};

/** One figure of C35: its words, its value as written (a band, never an exact count), the line under it. */
export type ProfileFigure = {
  label: string;
  value: string;
  sub?: string;
  /** The cell of the badge: its two words and its network (jalons/ruh R1, the mockup), its blue icon. */
  verified?: boolean;
};

/** A figure and the field of the projection it writes (`audienceBand`…; null for the badge): what the creator's preview finds it by. */
export type ProfileFigureEntry = { field: string | null; item: ProfileFigure };

/** One bar of C37: the interval of a band served and the band in words (M §6). */
export type ProfileRange = {
  label: string;
  from: number;
  to: number;
  valueLabel: string;
};

/**
 * A badge of a line (jalons/ruh R1, founder 2026-12-11: the mockup's two words, no date in the badge): its words, and
 * its detail for the tip, the dated words of 08 RG4 (D95, frozen) then what INFLUXX found (RG7, the account's) or what
 * the badge does not guarantee (RG10, the audience's), word for word.
 */
export type ProfileBadge = { level: string; text: string; tip: string[] };

/** A listed line (S23, S24): its name, whether it is the main one, its badges, its figures, their source. */
export type ProfileNetwork = {
  code: string;
  name: string;
  primary: boolean;
  badges: ProfileBadge[];
  /** Abonnés, Rythme, Commentaires as the mockup draws them (D61), in short bands. */
  figures: ProfileFigure[];
  /**
   * « Déclarés par le créateur · chiffres au … »: the source and the date of the figures of the line (RG49), drawn with
   * the exact figures of the preview's tab « après » only, as the mockup does (jalons/ruh R1).
   */
  source: string;
  /**
   * The provenance of those figures as the API served it (RG-CONF02, SAE modele §4 and §6), drawn with its icon beside
   * `source` on every listed line, the brand's page and the creator's preview alike (one view, E15.1-CA07).
   */
  provenance?: CreatorPublicFiguresSource;
  /**
   * The tip of a declared line and of one to refresh (RUH R1, SAE modele §4): what the brand reads of the date shown;
   * absent on the two other sources.
   */
  provenanceTip?: string[];
  /**
   * What an introduction reveals of the line (E15.1-S17, S18), written by the creator's own preview alone and never by
   * `profileViewOf` (jalons/ruh S-3): the handle and the address typed as text, whether the figures are the exact ones,
   * and the note of an observed line whose exact figures this session does not read.
   */
  revealed?: {
    identity: PreviewRow[];
    figures: boolean;
    observedNote: string | null;
  };
};

/**
 * The audience of one listed line (S25 to S29; D110: one slide a line, the main one first), its network named
 * (E02b-Q2): bars of the bands served, the gender.
 */
export type ProfileAudience = {
  /** D110: the key of the slide, `<network code>-<rank among the lines of that network>` (RG42); `MAIN_AUDIENCE_KEY` for a main audience whose line is not served. */
  key: string;
  /** D110: the network code of the line; null for a main audience whose line is not served. */
  code: string | null;
  network: string | null;
  countries: ProfileRange[];
  /** The main country when its band is not served: said, not drawn. */
  mainCountry: string | null;
  ages: ProfileRange[];
  /** « Genre de l'audience · Majorité de femmes », no bar and no share. */
  gender: string | null;
  /**
   * The exact shares are drawn (E15.1-S19): the source and the date of the figures of the main line. Written by the
   * creator's own preview alone (S-3); absent on a brand's page.
   */
  revealedNote?: string;
};

/** One reason of « Proposé car » (C36, S18): its code (the screen draws its icon), its words, its precision if written. */
export type ProfileReason = {
  code: OpenedProfile["reasons"][number]["code"];
  /** The topic a reason of topic names (its code): its icon is the topic's (jalons/ruh R1); null for the others. */
  topic: string | null;
  text: string;
  /** The line under the reason (S18), for the reasons the mockup writes one for; null for the others. */
  detail: string | null;
};

/**
 * « Ligne éditoriale et offre » (S30 to S34): the other topics, the tones and the formats as chips (C38), the terms as
 * rows (C07) with the exclusivity and the counterpart (E02b-Q10). The same values as the rows of the card
 * (`card.sections`), in the words of the profile; never a price (RG103).
 */
export type ProfileOffer = {
  topics: string[];
  tones: string[];
  formats: string[];
  conditions: PreviewRow[];
};

/** The parts of the line S10, the region apart so that it carries its field (`data-field`, A §4). */
export type ProfileHeadline = {
  before: string;
  /** The region as the base serves it, its code (EC-L3F-11-1); null without one. */
  region: string | null;
  after: string;
};

/**
 * The anonymous profile as the screen draws it (E02b.1; jalons/ruh line 04): the card of the search, whole (RG50, CA6;
 * one source with the grid, `cardOfProjection`), with every approved visual served; the title, then « Profil {alias} »,
 * the one name (D45); the line of who (S10, S11) with the region when it is served (RG15); the key figures of the main
 * line (C35) and the date of its figures (S17); each listed line with its dated badges and its figures; the bands of
 * the audience of the main line (C37); « Proposé car » and the note of vigilance (RG41, RG42). Since D102 (founder,
 * 2026-12-11; jalons/ruh S2): the pastille of the two first characters of the alias, the icon « Profil vérifié » and
 * its dated badge, and the month of the first publication as it is served, never a day, never a date of sign-up;
 * nothing computed: every value is a field served, written. Since R1 (founder, 2026-12-11, the mockup is the truth):
 * badges of two words, their date and what INFLUXX found in a tip, bands short, three figures a line.
 */
export type AnonymousProfileView = {
  card: PreviewCard;
  /** « Profil 93JMS4 ». */
  name: string;
  /** The two first characters of the alias (S2 §4): drawn `aria-hidden`, one look for every profile. */
  pastille: string;
  /**
   * The detail of the icon « Profil vérifié » beside the alias (D102; jalons/ruh R1, its tip): the dated badge of the
   * main line, its highest level; null without one.
   */
  verified: string | null;
  /** « Sur INFLUXX depuis novembre 2026 » and its month "YYYY-MM" (S2 SA-4); null for a profile never published. */
  since: { text: string; month: string } | null;
  /** The short title the creator wrote; null without one. */
  title: string | null;
  /** S10, null without a main topic (a published profile always has one, RG4). */
  headline: ProfileHeadline | null;
  /** S11: the languages, the number of listed lines, the experience, « · » between them; null when none is served. */
  summary: string | null;
  /**
   * S12 to S16: the figures of the main line, named by it; null without a main line. `revealed`: the exact values of
   * the creator's preview (E15.1-S13), never on a brand's page (S-3).
   */
  keyFigures: {
    label: string;
    items: ProfileFigure[];
    revealed?: boolean;
  } | null;
  /** S17: « Chiffres mis à jour le … », the date of the figures of the main line; null when undated. */
  figuresUpdated: string | null;
  networks: ProfileNetwork[];
  /** D110: one entry a listed line that has some audience served, the main line first; empty: the section is not drawn. */
  audiences: ProfileAudience[];
  reasons: string[];
  /** The same reasons with their code and their precision (C36, line 05). */
  reasonItems: ProfileReason[];
  vigilance: string | null;
  /** S30 to S34; null when nothing of the editorial line nor of the terms is served. */
  offer: ProfileOffer | null;
  /** S35, S42: « Disponible sous 2 semaines », the availability served; null without one. */
  availability: string | null;
};

/** The words of a code of a group, or the code itself when the group has no words for it. */
function wordsOf(labels: SearchLabels, group: string, code: string): string {
  const key = `${group}.${code}`;
  return labels.card.has(key) ? labels.card.text(key) : code;
}

/** A bar of a band served: its interval, its words; a band the screen does not know is written and not drawn. */
function rangeOf(
  labels: SearchLabels,
  label: string,
  band: string,
): ProfileRange {
  const [from, to] = SHARE_BAND_INTERVALS[band] ?? [0, 0];
  return {
    label,
    from,
    to,
    valueLabel: wordsOf(labels, "preview.share", band),
  };
}

/** The dated words of a badge (08 RG4; D95, frozen): « Compte vérifié — Instagram, le 1 novembre 2026 ». */
function datedBadgeOf(
  labels: SearchLabels,
  level: string,
  network: string,
  since: string,
): string {
  return labels.verification(
    level === "audience_verified"
      ? "verif.badge.audienceVerified.label"
      : "verif.badge.accountVerified.label",
    { network, date: labels.card.date(since) },
  );
}

/**
 * A badge in the mockup's two words (« Compte vérifié », « Audience vérifiée »), its detail for the tip: the dated words,
 * then the help of the account's (08 RG7) or the sentence of RG10 for the audience's (frozen, D95).
 */
function badgeOf(
  labels: SearchLabels,
  level: string,
  network: string,
  since: string,
): ProfileBadge {
  return {
    level,
    text: labels.text(`filters.badge.${level}`),
    tip: [
      datedBadgeOf(labels, level, network, since),
      labels.verification(
        level === "audience_verified"
          ? "verif.advertiser.disclaimer"
          : "verif.badge.accountVerified.help",
      ),
    ],
  };
}

/** S10: « Créateur · {topic} · {region}, {country} », the region alone a part of its own, or the country alone. */
function headlineOf(
  profile: OpenedProfile,
  labels: SearchLabels,
): ProfileHeadline | null {
  const { primaryTopic, residenceCountry } = profile.creator;
  if (primaryTopic === null) {
    return null;
  }
  const topic = labels.card.topic(primaryTopic);
  const country = labels.card.country(residenceCountry);
  const region = profile.residenceRegion;
  if (region === null) {
    return {
      before: labels.text("profile.headlineNoRegion", { topic, country }),
      region: null,
      after: "",
    };
  }
  // the sentence is the translation's; the region is found in it by a mark no word holds
  const mark = "\u0000";
  const [before = "", after = ""] = labels
    .text("profile.headline", { topic, region: mark, country })
    .split(mark);
  return { before, region, after };
}

/** S11: the languages, the number of listed lines, the experience; what is not served is not said. */
function summaryOf(
  profile: OpenedProfile,
  labels: SearchLabels,
  list: (items: string[]) => string,
): string | null {
  const { publicationLanguages, networks, collaborationExperience } =
    profile.creator;
  const parts: string[] = [];
  if (publicationLanguages.length > 0) {
    parts.push(list(publicationLanguages.map(labels.card.language)));
  }
  if (networks.length > 0) {
    parts.push(
      labels.text("profile.summary.networks", { count: networks.length }),
    );
  }
  if (collaborationExperience === "none") {
    parts.push(labels.text("profile.summary.collabNone"));
  } else if (collaborationExperience !== null) {
    parts.push(
      labels.text("profile.summary.collab", {
        range: wordsOf(labels, "experience", collaborationExperience),
      }),
    );
  }
  return parts.length === 0 ? null : parts.join(CARD_SEPARATOR);
}

/** A line served of the profile (layer A), as the brand's page and the creator's preview read it. */
type ServedLine = OpenedProfile["creator"]["networks"][number];

/**
 * The figures of a line as the mockup draws them (jalons/ruh R1): Abonnés, Rythme, Commentaires par publication (D61,
 * RG113), the bands short (« 10–50 k », never a word in brackets nor the name of the tier), each with the field it
 * writes; a figure not served is not drawn.
 */
export function lineFigureEntriesOf(
  line: ServedLine,
  labels: SearchLabels,
): ProfileFigureEntry[] {
  const entries: ProfileFigureEntry[] = [];
  if (line.audienceBand !== null) {
    entries.push({
      field: "audienceBand",
      item: {
        label: labels.text("profile.metrics.followers"),
        value: wordsOf(
          labels,
          "reference.audience_band_short",
          line.audienceBand,
        ),
      },
    });
  }
  if (line.publicationFrequency !== null) {
    entries.push({
      field: "publicationFrequency",
      item: {
        label: labels.text("profile.metrics.rhythm"),
        value: wordsOf(
          labels,
          "reference.publication_frequency",
          line.publicationFrequency,
        ),
      },
    });
  }
  if (line.commentBand !== null) {
    entries.push({
      field: "commentBand",
      item: {
        label: labels.text("profile.metrics.comments"),
        value: wordsOf(
          labels,
          "reference.comment_band_short",
          line.commentBand,
        ),
        sub: labels.text("profile.metrics.perPost"),
      },
    });
  }
  return entries;
}

/** The codes of `reference.publication_frequency`, the closed list of 07 RG114. */
const RHYTHM_CODES: readonly string[] = [
  "daily",
  "several_per_week",
  "weekly",
  "biweekly",
  "monthly_or_less",
];

/**
 * The rhythm cell of the key figures as the mockup draws it (« Plusieurs » over « publications par semaine »): a short
 * word in large, the unit of its own period in small, so « Deux fois par mois » is never read over « par semaine »
 * (jalons/ruh R2, EC-RUH-R2-1). A code the closed list does not know keeps its words and the label « Rythme ».
 */
function rhythmCellOf(
  labels: SearchLabels,
  code: string,
): { label: string; value: string } {
  if (!RHYTHM_CODES.includes(code)) {
    return {
      label: labels.text("profile.metrics.rhythm"),
      value: wordsOf(labels, "reference.publication_frequency", code),
    };
  }
  return {
    label: labels.text(`profile.keyFigure.rhythm.${code}.unit`),
    value: labels.text(`profile.keyFigure.rhythm.${code}.value`),
  };
}

/**
 * S12 to S16: the highest badge of the main line in the mockup's words, its two words over its network (jalons/ruh R1:
 * the date and what INFLUXX found are the tip of the badge of the line), then the three priority figures in their
 * order (D61, RG113), the bands short, each with the field it writes (null for the badge). A figure not served is not
 * drawn (B §1).
 */
export function keyFigureEntriesOf(
  profile: OpenedProfile,
  labels: SearchLabels,
): ProfileFigureEntry[] {
  const main = profile.creator.networks.find((network) => network.isPrimary);
  if (main === undefined) {
    return [];
  }
  const network = labels.card.network(main.networkCode);
  const entries: ProfileFigureEntry[] = [];
  const [highest] = [...main.badges].sort(
    (a, b) => (BADGE_RANK[b.level] ?? 0) - (BADGE_RANK[a.level] ?? 0),
  );
  if (highest !== undefined) {
    entries.push({
      field: null,
      item: {
        label: labels.text(`filters.badge.${highest.level}`),
        value: network,
        verified: true,
      },
    });
  }
  // each cell: the figure alone in large, its unit written once under it, in small (jalons/ruh R2)
  if (main.audienceBand !== null) {
    entries.push({
      field: "audienceBand",
      item: {
        label: labels.text("profile.keyFigure.followers"),
        value: wordsOf(
          labels,
          "reference.audience_band_short",
          main.audienceBand,
        ),
      },
    });
  }
  if (main.publicationFrequency !== null) {
    entries.push({
      field: "publicationFrequency",
      item: rhythmCellOf(labels, main.publicationFrequency),
    });
  }
  if (main.commentBand !== null) {
    entries.push({
      field: "commentBand",
      item: {
        label: labels.text("profile.metrics.commentsPerPost"),
        value: wordsOf(
          labels,
          "reference.comment_band_short",
          main.commentBand,
        ),
      },
    });
  }
  return entries;
}

/** The label of the key figures: « Chiffres clés du réseau principal, {network} »; null without a main line. */
export function keyFiguresLabelOf(
  profile: OpenedProfile,
  labels: SearchLabels,
): string | null {
  const main = profile.creator.networks.find((network) => network.isPrimary);
  return main === undefined
    ? null
    : labels.text("profile.keyFigures", {
        network: labels.card.network(main.networkCode),
      });
}

function keyFiguresOf(
  profile: OpenedProfile,
  labels: SearchLabels,
): AnonymousProfileView["keyFigures"] {
  const label = keyFiguresLabelOf(profile, labels);
  const items = keyFigureEntriesOf(profile, labels).map(({ item }) => item);
  return label === null || items.length === 0 ? null : { label, items };
}

/** D110: the key of a main audience whose line is not among the lines served (a draft of the preview). */
export const MAIN_AUDIENCE_KEY = "primary";

/**
 * D110: the key of each line, in the order served: `<network code>-<rank>`, the rank counted among the lines of the same
 * network from 1 (RG42: two lines of one network are told apart). What the carousel holds and what the preview pairs
 * the exact shares of a line by.
 */
export function lineKeysOf(
  networks: readonly { networkCode: string }[],
): string[] {
  const seen = new Map<string, number>();
  return networks.map(({ networkCode }) => {
    const rank = (seen.get(networkCode) ?? 0) + 1;
    seen.set(networkCode, rank);
    return `${networkCode}-${rank}`;
  });
}

type AudienceBars = Pick<
  ProfileAudience,
  "countries" | "mainCountry" | "ages" | "gender"
>;

/**
 * THE passage from the bands served to the bars (S25 to S29), for the main line and every other one alike (D110): the
 * main country with its band, else named; the other countries; the ages; the gender in words. Null when nothing of the
 * audience is served. RG58 (which band, under 10 % absent) is decided by the base, never here.
 */
function audienceBarsOf(
  audience: CreatorProjectionLineAudience,
  labels: SearchLabels,
): AudienceBars | null {
  const countries: ProfileRange[] = [];
  let mainCountry: string | null = null;
  if (audience.mainCountry !== null) {
    const name = labels.card.country(audience.mainCountry);
    if (audience.mainShareBand === null) {
      mainCountry = `${labels.card.text("preview.mainAudience")}${CARD_SEPARATOR}${name}`;
    } else {
      countries.push(rangeOf(labels, name, audience.mainShareBand));
    }
  }
  for (const band of audience.bands) {
    if (band.dimension === "country") {
      countries.push(
        rangeOf(labels, labels.card.country(band.code), band.shareBand),
      );
    }
  }
  const ages = audience.bands
    .filter((band) => band.dimension === "age")
    .map((band) =>
      rangeOf(
        labels,
        wordsOf(labels, "preview.age", band.code),
        band.shareBand,
      ),
    );
  const gender =
    audience.genderBand === null
      ? null
      : `${labels.card.text("preview.audienceGender")}${CARD_SEPARATOR}${wordsOf(labels, "preview.gender", audience.genderBand)}`;
  if (
    countries.length === 0 &&
    ages.length === 0 &&
    mainCountry === null &&
    gender === null
  ) {
    return null;
  }
  return { countries, mainCountry, ages, gender };
}

/**
 * S25 to S29 and D110: the audience of every listed line that has some served, the main line first, each named by its
 * network. The main line's is the creator's own fields, as before D110 (D5: the first slide unchanged); the others' are
 * the bands their line carries. A line without any audience has no entry: « Réseaux » says it exists.
 */
function audiencesOf(
  profile: OpenedProfile,
  labels: SearchLabels,
): ProfileAudience[] {
  const { networks } = profile.creator;
  const keys = lineKeysOf(networks);
  const audiences: ProfileAudience[] = [];
  const mainIndex = networks.findIndex((network) => network.isPrimary);
  const main = networks[mainIndex];
  const mainBars = audienceBarsOf(
    {
      mainCountry: profile.creator.mainAudienceCountry,
      mainShareBand: profile.creator.mainAudienceShareBand,
      genderBand: profile.creator.audienceGenderBand,
      bands: profile.creator.audienceBands,
    },
    labels,
  );
  if (mainBars !== null) {
    audiences.push({
      key: keys[mainIndex] ?? MAIN_AUDIENCE_KEY,
      code: main?.networkCode ?? null,
      network:
        main === undefined ? null : labels.card.network(main.networkCode),
      ...mainBars,
    });
  }
  networks.forEach((line, index) => {
    if (line.isPrimary || line.audience === null) {
      return;
    }
    const bars = audienceBarsOf(line.audience, labels);
    if (bars !== null) {
      audiences.push({
        key: keys[index] ?? line.networkCode,
        code: line.networkCode,
        network: labels.card.network(line.networkCode),
        ...bars,
      });
    }
  });
  return audiences;
}

/** The reasons E02b §4 writes a precision for (S18): the criterion of the brand that the reason meets. */
const REASON_DETAILS: ReadonlySet<string> = new Set([
  "topic_match",
  "audience_country_match",
]);

/**
 * The precision of a reason (S18): the criterion it meets (E02b §4), or, for a badge, what INFLUXX found and when (the
 * mockup, jalons/ruh R1): the date of the badge served on the line the reason names; none when it is not served.
 */
function reasonDetailOf(
  reason: OpenedProfile["reasons"][number],
  profile: OpenedProfile,
  labels: SearchLabels,
): string | null {
  if (REASON_DETAILS.has(reason.code)) {
    return labels.text(`profile.reasonDetail.${reason.code}`);
  }
  if (
    reason.code !== "audience_verified" &&
    reason.code !== "account_verified"
  ) {
    return null;
  }
  const params: Record<string, string> = { ...reason.params };
  const since = profile.creator.networks
    .find((network) => network.networkCode === params.network)
    ?.badges.find((badge) => badge.level === reason.code)?.since;
  if (since === undefined) {
    return null;
  }
  return reason.code === "audience_verified"
    ? labels.text("profile.reasonDetail.audience_verified", {
        date: labels.card.date(since),
      })
    : labels.verification("verif.badge.accountVerified.help");
}

/** S18: each reason in the order of the API (RG41), its topic for its icon, its words, its precision. */
function reasonItemsOf(
  profile: OpenedProfile,
  labels: SearchLabels,
): ProfileReason[] {
  const texts = reasonTextsOf(profile, labels);
  return profile.reasons.map((reason, index) => {
    const params: Record<string, string> = { ...reason.params };
    return {
      code: reason.code,
      topic:
        reason.code === "topic_match" || reason.code === "primary_topic"
          ? (params.topic ?? null)
          : null,
      text: texts[index] ?? "",
      detail: reasonDetailOf(reason, profile, labels),
    };
  });
}

/** The words of the terms of S34 (E02b §4, E02b-Q10), by the field of their row; a row of another field keeps its own. */
const CONDITION_LABELS: Readonly<Record<string, string>> = {
  deliveryLead: "profile.delivery",
  travelScope: "profile.travel",
  maxExclusivity: "profile.exclusivity",
  acceptsNonMonetary: "profile.nonMonetary",
};

/** S30 to S34: the values of the card's rows `editorial` and `conditions`, as chips and as rows; null when none. */
function offerOf(
  profile: OpenedProfile,
  card: PreviewCard,
  labels: SearchLabels,
): ProfileOffer | null {
  const { secondaryTopics, tones, formats } = profile.creator;
  const offer: ProfileOffer = {
    topics: secondaryTopics.map(labels.card.topic),
    tones: tones.map((code) => wordsOf(labels, "reference.tone", code)),
    formats: formats.map(labels.card.format),
    conditions: card.sections.conditions.map((row) => {
      const key = CONDITION_LABELS[row.field];
      return key === undefined ? row : { ...row, label: labels.text(key) };
    }),
  };
  return offer.topics.length +
    offer.tones.length +
    offer.formats.length +
    offer.conditions.length ===
    0
    ? null
    : offer;
}

/**
 * The other list of the brand, already read, that holds the creator while the box shows another (B Q6): « Ce profil est
 * déjà dans « {nom} » ». Only the lists the screen has read are known; none is read for this (A §1, RUH-T3).
 */
export function elsewhereListOf(
  state: SelectionState,
  activeId: string | null,
  alias: string,
): ShortlistSummary | null {
  if (state.phase !== "ready") {
    return null;
  }
  return (
    state.lists.find(
      (list) =>
        list.id !== activeId &&
        (state.members[list.id]?.includes(alias) ?? false),
    ) ?? null
  );
}

/**
 * The visuals of C34 (E02b.1-S06 to S09, S43; A §3): every approved one of the card in the creator's order, its picture
 * once read and the ground before, a visual the API did not serve gone and the others counted again. Each is a button
 * named by its `alt`, as C34 is delivered (its twin of the backoffice stays equal, EC-RUH-04-1): « Visuel {n} : {légende} »,
 * the moderated caption of the creator (no identity, RUH-T2), or the place of the visual when it has none.
 */
export function profileGalleryOf(
  card: PreviewCard,
  images: Readonly<Record<string, { contentType: string; data: string }>>,
  failed: ReadonlySet<string>,
  labels: SearchLabels,
): { src: string; alt: string; caption?: string }[] {
  const shown = card.visuals.filter((visual) => !failed.has(visual.id));
  return shown.map((visual, index) => {
    const image = images[visual.id];
    const n = index + 1;
    return {
      src:
        image === undefined
          ? PENDING_VISUAL_SRC
          : `data:${image.contentType};base64,${image.data}`,
      alt:
        visual.caption === null
          ? labels.text("card.visual", {
              n,
              total: shown.length,
              alias: card.alias,
            })
          : labels.text("profile.visual", { n, caption: visual.caption }),
      ...(visual.caption === null ? {} : { caption: visual.caption }),
    };
  });
}

/** The sources whose mark carries a tip on the brand's page (RUH R1, SAE modele §4). */
const PROVENANCE_TIPPED: ReadonlySet<CreatorPublicFiguresSource> = new Set([
  "declared",
  "official_api_stale",
]);

function provenanceTipOf(
  source: CreatorPublicFiguresSource,
  labels: SearchLabels,
): { provenanceTip?: string[] } {
  return PROVENANCE_TIPPED.has(source)
    ? { provenanceTip: [labels.text(`profile.provenance.${source}`)] }
    : {};
}

export function profileViewOf(
  profile: OpenedProfile,
  labels: SearchLabels,
  list: (items: string[]) => string = (items) => items.join(", "),
): AnonymousProfileView {
  const drawn = cardOfProjection(
    profile.creator,
    labels.card,
    PROFILE_VISUALS_SHOWN,
  );
  const region = regionRowOf(profile.residenceRegion, labels);
  const card =
    region === null
      ? drawn
      : {
          ...drawn,
          profile: [...drawn.profile, region],
          sections: {
            ...drawn.sections,
            summary: [...drawn.sections.summary, region],
          },
        };
  const primary =
    profile.creator.networks.find((network) => network.isPrimary) ?? null;
  const measuredAt = primary?.figuresMeasuredAt ?? null;
  const [highest] =
    primary === null
      ? []
      : [...primary.badges].sort(
          (a, b) => (BADGE_RANK[b.level] ?? 0) - (BADGE_RANK[a.level] ?? 0),
        );
  const { firstPublishedMonth } = profile.creator;
  const networks: ProfileNetwork[] = profile.creator.networks.map((network) => {
    const name = labels.card.network(network.networkCode);
    return {
      code: network.networkCode,
      name,
      primary: network.isPrimary,
      badges: network.badges.map((badge) =>
        badgeOf(labels, badge.level, name, badge.since),
      ),
      figures: lineFigureEntriesOf(network, labels).map(({ item }) => item),
      source:
        drawn.networks.find((line) => line.code === network.networkCode)
          ?.figures ?? "",
      // the source and its date as served (figuresSource, figuresMeasuredAt), never derived here (RG-CONF02, D114)
      provenance: network.figuresSource,
      ...provenanceTipOf(network.figuresSource, labels),
    };
  });
  return {
    card,
    name: labels.card.text("alias.name", { alias: profile.creator.alias }),
    pastille: profile.creator.alias.slice(0, 2),
    verified:
      primary === null || highest === undefined
        ? null
        : datedBadgeOf(
            labels,
            highest.level,
            labels.card.network(primary.networkCode),
            highest.since,
          ),
    since:
      firstPublishedMonth === null
        ? null
        : {
            text: labels.text("profile.onInfluxxSince", {
              month: labels.card.month(firstPublishedMonth),
            }),
            month: firstPublishedMonth,
          },
    title: profile.creator.headline,
    headline: headlineOf(profile, labels),
    summary: summaryOf(profile, labels, list),
    keyFigures: keyFiguresOf(profile, labels),
    figuresUpdated:
      measuredAt === null
        ? null
        : labels.text("profile.figuresUpdated", {
            date: labels.card.date(measuredAt),
          }),
    networks,
    audiences: audiencesOf(profile, labels),
    reasons: reasonTextsOf(profile, labels),
    reasonItems: reasonItemsOf(profile, labels),
    vigilance: vigilanceTextOf(profile, labels),
    offer: offerOf(profile, drawn, labels),
    availability: drawn.sections.availability[0]?.value ?? null,
  };
}

// --- the addresses -------------------------------------------------------------------------------------

/** The address of a search to come back to: its criteria, sort, campaign, page and the active list (the « reprise »). */
export type SearchPlace = {
  query: SearchQuery;
  page: number;
  listId: string | null;
};

/** The path of the profile of a card, in the current language and without the prefix: the alias, then the search's address. */
export function profileHref(
  alias: string,
  locale: AppLocale,
  place: SearchPlace,
): string {
  return `${memberPageHref("advertiserCreatorProfile", locale, alias)}${addressParamsOf(place.query, place.page, place.listId)}`;
}

/** The path back to the search a profile or a request was opened from. */
export function searchHref(locale: AppLocale, place: SearchPlace): string {
  return `${memberPageHref("advertiserCreators", locale)}${addressParamsOf(place.query, place.page, place.listId)}`;
}

/** The path of the request for a selection, which takes the criteria and the campaign of the search back. */
export function requestHref(locale: AppLocale, place: SearchPlace): string {
  return `${memberPageHref("advertiserSelectionRequest", locale)}${addressParamsOf(place.query, 1, place.listId)}`;
}

/** The path of one of the brand's lists. */
export function shortlistHref(locale: AppLocale, listId: string): string {
  return memberPageHref("advertiserShortlist", locale, listId);
}

// --- « Mes sélections » (jalons/ruh line 06) ---------------------------------------------------------------------

/** « À l'instant »: a last addition this recent (or dated after the reader's clock) is said as just now. */
const LAST_ADDED_NOW_MS = 5 * 60 * 1000;

/** When the last creator was added to a list, as the ICU message `lists.lastAdded` takes it. */
export type LastAdded = {
  when: "now" | "today" | "yesterday" | "other";
  /** The short date of `other`, in the language (« 12 nov. », with the year when it is not this one); else empty. */
  date: string;
};

/** The civil day of an instant in a time zone, as a number of days, so that two days subtract. */
function civilDayOf(instant: Date, timeZone: string | undefined): number {
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(timeZone === undefined ? {} : { timeZone }),
  })
    .format(instant)
    .split("-")
    .map(Number);
  return Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1) / 86_400_000;
}

/**
 * The line « Dernier ajout … » of a row (E09.1-S12): the addition the base dates (`lastAddedAt`), never a date of
 * modification; null when the list has none (the line is then left out). `now` and `timeZone` are the reader's unless
 * a test fixes them.
 */
export function lastAddedOf(
  iso: string | null,
  now: Date,
  locale: AppLocale,
  timeZone?: string,
): LastAdded | null {
  if (iso === null) {
    return null;
  }
  const added = new Date(iso);
  if (now.getTime() - added.getTime() < LAST_ADDED_NOW_MS) {
    return { when: "now", date: "" };
  }
  const days = civilDayOf(now, timeZone) - civilDayOf(added, timeZone);
  if (days <= 0) {
    return { when: "today", date: "" };
  }
  if (days === 1) {
    return { when: "yesterday", date: "" };
  }
  const sameYear =
    new Intl.DateTimeFormat("en", {
      year: "numeric",
      ...(timeZone === undefined ? {} : { timeZone }),
    }).format(added) ===
    new Intl.DateTimeFormat("en", {
      year: "numeric",
      ...(timeZone === undefined ? {} : { timeZone }),
    }).format(now);
  return {
    when: "other",
    date: new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      ...(sameYear ? {} : { year: "numeric" }),
      ...(timeZone === undefined ? {} : { timeZone }),
    }).format(added),
  };
}

/** The visuals of every list, each one to be read once (RG66: the identifiers `GET /v1/me/shortlists` served, no more). */
export function listVisualRefsOf(
  lists: readonly ShortlistSummary[],
): ShortlistVisual[] {
  return lists.flatMap((list) => list.visuals);
}

/**
 * The thumbnails of a list (C45 `stack`, E09.1-S10): its served visuals, three at most, newest first, each with its
 * picture once read; one that did not come is dropped (RG84: a row without a picture is a row), and a visual not read
 * yet stays as its ground. Nothing here names a creator: the identifier is opaque (RUH-T2).
 */
export function listThumbsOf(
  list: ShortlistSummary,
  images: Readonly<Record<string, { contentType: string; data: string }>>,
  failed: ReadonlySet<string>,
): { id: string; src?: string }[] {
  return list.visuals
    .filter((visual) => !failed.has(visual.visualId))
    .map((visual) => {
      const image = images[visual.visualId];
      return image === undefined
        ? { id: visual.visualId }
        : {
            id: visual.visualId,
            src: `data:${image.contentType};base64,${image.data}`,
          };
    });
}

/** The title of the campaign a list is attached to; « une de vos campagnes » when it is not among the brand's. */
export function campaignTitleOf(
  campaignId: string,
  campaigns: SourceState<OriginCampaign[]>,
  other: string,
  untitled: string,
): string {
  if (campaigns.phase !== "ready") {
    return other;
  }
  const found = campaigns.value.find((campaign) => campaign.id === campaignId);
  return found === undefined ? other : (found.title ?? untitled);
}
