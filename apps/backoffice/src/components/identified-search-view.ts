// What the identified creator search shows and sends (docs/mvp/10 RG16, RG17, RG71 to RG73, RG76, RG77; 17b §3.3,
// §4.9; jalons/l3g/modele.md §2, §8; L3G-12), computed from the answers of apps/api. Pure functions, outside the
// components: the facets and their choices, the filters a click changes, the chips of the facets applied, the
// body of a search, the row in words, the three facets to widen with, what a refused call means. No rule is
// decided here: the database says which facet is open, which list is in bounds, which page is beyond the cap and
// which pair is blocked; these functions only spare a round trip and word what came back. No amount, tariff or
// price is read, kept or shown (D48, D78): the contract holds none. A block is a boolean, never worded as a motive
// nor an author (RG71).
import { ISO_COUNTRY_CODES } from "@influx/contracts/countries";
import {
  CREATOR_SEARCH_ORIGIN_CAMPAIGN_STATUSES,
  CREATOR_SEARCH_PAGE_MAX,
  CREATOR_SEARCH_SHARE_BANDS,
  CREATOR_SEARCH_SORTS,
  WIDENING_ORDER,
  type CreatorSearchReason,
  type CreatorSearchSort,
} from "@influx/contracts/creator-search";
import {
  IDENTIFIED_DECLARED_STATUSES,
  IDENTIFIED_OPEN_INTRODUCTIONS_MAX,
  IDENTIFIED_PROFILE_STATES,
  IDENTIFIED_SEARCH_FILTERS_ISSUE,
  IDENTIFIED_SEARCH_PAGE_CAP_ISSUE,
  type CampaignPrefillFilters,
  type IdentifiedCreatorFilters,
  type IdentifiedCreatorRow,
  type IdentifiedCreatorSearchBody,
  type IdentifiedNetwork,
  type IdentifiedNetworkScores,
  type LinkableCampaign,
} from "@influx/contracts/identified-creator-search";
import { messages } from "@/messages/fr";
import { accountHref } from "./campaign-record-view";
import { humanCode } from "./queue-review-facts";
import { networkWords } from "./verification-queue-view";
import { countryName, formatDay } from "./view-model";

const t = messages.identifiedSearch;

export const IDENTIFIED_SEARCH_HREF = "/createurs/recherche";

/** The cards of a page, as the base holds them (RG76): never sent, only said (« 20 par page », E13-Q07). */
export const IDENTIFIED_PAGE_SIZE = 20;

// --- Addresses -----------------------------------------------------------------------------------------

/** The search opened from a campaign (10 RG73): the address carries the identifier alone. */
export function compatibleHref(campaignId: string): string {
  return `${IDENTIFIED_SEARCH_HREF}?campagne=${campaignId}`;
}

/**
 * Whether the record offers the search for a campaign (E17-Q05): in validation, published or paused. The base
 * still admits a closed one; there is nobody left to propose it to.
 */
export function isCompatibleOffered(status: string): boolean {
  return (
    status !== "closed" &&
    (CREATOR_SEARCH_ORIGIN_CAMPAIGN_STATUSES as readonly string[]).includes(
      status,
    )
  );
}

/** The campaign of the address: an identifier as the base writes it, or none (a free search). */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function campaignOfAddress(value: string | null): string | null {
  return value !== null && UUID.test(value) ? value.toLowerCase() : null;
}

// --- The facets and their choices (reference lists, 04 R8: the codes are the base's, the words the front's) ---

export type Choice = { code: string; label: string };

/** The topics of reference.topics (0201). Words: the table of the messages (J5), the code in clear as a fallback. */
export const TOPIC_CODES: readonly string[] = [
  "beauty",
  "fashion",
  "food",
  "travel",
  "sport_fitness",
  "wellness",
  "family",
  "home",
  "gaming",
  "tech",
  "entertainment",
  "music",
  "culture",
  "education",
  "business_finance",
  "automotive",
  "pets",
];

export const NETWORK_CODES: readonly string[] = [
  "instagram",
  "tiktok",
  "youtube",
  "facebook",
  "linkedin",
  "x",
  "snapchat",
  "twitch",
  "pinterest",
  "threads",
];

/** The formats of reference.formats (0201). */
export const FORMAT_CODES: readonly string[] = [
  "instagram_post",
  "instagram_carousel",
  "instagram_reel",
  "instagram_story",
  "instagram_live",
  "tiktok_video",
  "tiktok_carousel",
  "tiktok_live",
  "youtube_video",
  "youtube_integration",
  "youtube_short",
  "youtube_live",
  "facebook_post",
  "facebook_reel",
  "facebook_story",
  "linkedin_post",
  "x_post",
  "threads_post",
  "snapchat_story",
  "snapchat_spotlight",
  "twitch_live",
  "pinterest_pin",
  "ugc_video",
  "ugc_photo",
];

/** The languages offered to the facet (ISO 639-1 codes of reference.languages, 0003): the usual ones, the base checks. */
export const LANGUAGE_CODES: readonly string[] = [
  "fr",
  "en",
  "es",
  "de",
  "it",
  "pt",
  "nl",
  "ar",
  "tr",
  "pl",
  "ru",
  "ja",
  "ko",
  "zh",
  "hi",
];

export const AUDIENCE_BAND_CODES: readonly string[] = [
  "nano",
  "micro",
  "mid",
  "macro",
  "mega",
];

export const SECTOR_CODES: readonly string[] = [
  "alcohol",
  "gambling",
  "cbd",
  "finance",
  "health",
  "crypto",
  "adult",
  "beauty_personal_care",
  "fashion_accessories",
  "food_beverages",
  "restaurants_hospitality",
  "travel_tourism",
  "sports_leisure",
  "home_garden",
  "consumer_electronics",
  "software_telecom",
  "video_games",
  "automotive_mobility",
  "media_entertainment",
  "education_training",
  "baby_kids",
  "pet_care",
  "retail_ecommerce",
  "real_estate",
  "business_services",
  "nonprofit_public",
];

export const BADGE_CODES = ["account_verified", "audience_verified"] as const;

const languageNames = new Intl.DisplayNames(["fr-FR"], { type: "language" });

export function languageWords(code: string): string {
  try {
    return languageNames.of(code) ?? code;
  } catch {
    return code;
  }
}

/** A code of a reference list in French: the table of the messages, then the code in clear (J5). */
function wordsOf(
  table: Readonly<Record<string, string>>,
  code: string,
): string {
  return table[code] ?? humanCode(code);
}

export function topicWords(code: string): string {
  return wordsOf(t.topics, code);
}

export function formatWords(code: string): string {
  return wordsOf(t.formats, code);
}

export function sectorWords(code: string): string {
  return wordsOf(t.sectors, code);
}

function badgeWords(code: string): string {
  return t.badges[code] ?? humanCode(code);
}

function audienceBandWords(code: string): string {
  return t.audienceBands[code] ?? humanCode(code);
}

function shareBandWords(code: string): string {
  return t.shareBands[code] ?? humanCode(code);
}

/** The lists of a facet: a code of its list, in words, for the controls and the chips. */
export type ListFacet =
  "F3" | "F4" | "F8" | "F11" | "F17" | "G1" | "G2" | "G10";

/** What a list facet is called, what its choices are, how a choice reads, how its chip reads, how many it holds. */
type ListFacetSpec = {
  label: string;
  codes: readonly string[];
  words: (code: string) => string;
  chip: (value: string) => string;
  max: number;
};

const CHIPS = t.criteria;

export const LIST_FACETS: Readonly<Record<ListFacet, ListFacetSpec>> = {
  F3: {
    label: t.facets.networks,
    codes: NETWORK_CODES,
    words: networkWords,
    chip: CHIPS.networks,
    max: 20,
  },
  F4: {
    label: t.facets.audienceBands,
    codes: AUDIENCE_BAND_CODES,
    words: audienceBandWords,
    chip: CHIPS.audienceBands,
    max: 20,
  },
  F8: {
    label: t.facets.languages,
    codes: LANGUAGE_CODES,
    words: languageWords,
    chip: CHIPS.languages,
    max: 20,
  },
  F11: {
    label: t.facets.formats,
    codes: FORMAT_CODES,
    words: formatWords,
    chip: CHIPS.formats,
    max: 20,
  },
  F17: {
    label: t.facets.badges,
    codes: BADGE_CODES,
    words: badgeWords,
    chip: CHIPS.badges,
    max: 2,
  },
  G1: {
    label: t.facets.declaredStatus,
    codes: IDENTIFIED_DECLARED_STATUSES,
    words: (code) => t.declaredStatuses[code] ?? humanCode(code),
    chip: CHIPS.declaredStatus,
    max: 2,
  },
  G2: {
    label: t.facets.profileState,
    codes: IDENTIFIED_PROFILE_STATES,
    words: stateWords,
    chip: CHIPS.profileState,
    max: 5,
  },
  G10: {
    label: t.facets.refusedSectors,
    codes: SECTOR_CODES,
    words: sectorWords,
    chip: CHIPS.refusedSectors,
    max: 20,
  },
};

export function choicesOf(facet: ListFacet): Choice[] {
  const spec = LIST_FACETS[facet];
  return spec.codes.map((code) => ({ code, label: spec.words(code) }));
}

export function topicChoices(): Choice[] {
  return TOPIC_CODES.map((code) => ({ code, label: topicWords(code) }));
}

export function shareChoices(): Choice[] {
  return CREATOR_SEARCH_SHARE_BANDS.map((code) => ({
    code,
    label: shareBandWords(code),
  }));
}

// --- The filters a click changes -----------------------------------------------------------------------

export type Filters = IdentifiedCreatorFilters;

/** A choice added to a list facet or taken away; an emptied list leaves the facet, a full one takes no more. */
export function toggledFilters(
  filters: Filters,
  facet: ListFacet,
  code: string,
): Filters {
  const current: readonly string[] = filters[facet] ?? [];
  const next = current.includes(code)
    ? current.filter((value) => value !== code)
    : [...current, code];
  if (next.length > LIST_FACETS[facet].max) {
    return filters;
  }
  const { [facet]: _left, ...rest } = filters;
  void _left;
  return (next.length === 0 ? rest : { ...rest, [facet]: next }) as Filters;
}

/** The main topic (F1): one code or none. */
export function withTopic(filters: Filters, code: string | null): Filters {
  const { F1: _left, ...rest } = filters;
  void _left;
  return code === null ? rest : { ...rest, F1: code };
}

/** The country of the audience (F6) or of the residence (G9): one country; F6 keeps its share bands while it stays. */
export function withCountry(
  filters: Filters,
  facet: "F6" | "G9",
  code: string | null,
): Filters {
  const { [facet]: current, ...rest } = filters;
  const country = ISO_COUNTRY_CODES.find((known) => known === code);
  if (country === undefined) {
    return rest;
  }
  if (facet === "F6") {
    const bands = filters.F6?.shareBands;
    return {
      ...rest,
      F6: bands === undefined ? { country } : { country, shareBands: bands },
    };
  }
  void current;
  return { ...rest, G9: { country } };
}

/** A share band of the country of the audience, added or taken away; without a country there is none to hold it. */
export function withShareBand(filters: Filters, band: string): Filters {
  const country = filters.F6?.country;
  if (country === undefined) {
    return filters;
  }
  const current: readonly string[] = filters.F6?.shareBands ?? [];
  const next = current.includes(band)
    ? current.filter((value) => value !== band)
    : [...current, band];
  const bands = (CREATOR_SEARCH_SHARE_BANDS as readonly string[]).filter(
    (value) => next.includes(value),
  ) as (typeof CREATOR_SEARCH_SHARE_BANDS)[number][];
  return {
    ...filters,
    F6: bands.length === 0 ? { country } : { country, shareBands: bands },
  };
}

/** The filters the brief proposes, as the search takes them. */
export function filtersOfPrefill(proposed: CampaignPrefillFilters): Filters {
  return { ...proposed };
}

// --- The chips of the facets applied ---------------------------------------------------------------------

/** One facet applied, one value of it: the chip says it and takes it away alone. */
export type Criterion = {
  id: string;
  facet: keyof Filters;
  /** The value taken away, or null for the whole facet. */
  value: string | null;
  text: string;
};

const LIST_ORDER: readonly ListFacet[] = [
  "F3",
  "F4",
  "F11",
  "F8",
  "F17",
  "G1",
  "G2",
  "G10",
];

export function criteriaOf(filters: Filters): Criterion[] {
  const criteria: Criterion[] = [];
  if (filters.F1 !== undefined) {
    criteria.push({
      id: "F1",
      facet: "F1",
      value: null,
      text: CHIPS.topic(topicWords(filters.F1)),
    });
  }
  if (filters.F6 !== undefined) {
    criteria.push({
      id: "F6",
      facet: "F6",
      value: null,
      text: CHIPS.audienceCountry(countryName(filters.F6.country)),
    });
    for (const band of filters.F6.shareBands ?? []) {
      criteria.push({
        id: `F6:${band}`,
        facet: "F6",
        value: band,
        text: CHIPS.share(shareBandWords(band)),
      });
    }
  }
  for (const facet of LIST_ORDER) {
    for (const code of filters[facet] ?? []) {
      criteria.push({
        id: `${facet}:${code}`,
        facet,
        value: code,
        text: LIST_FACETS[facet].chip(LIST_FACETS[facet].words(code)),
      });
    }
  }
  if (filters.G9 !== undefined) {
    criteria.push({
      id: "G9",
      facet: "G9",
      value: null,
      text: CHIPS.residence(countryName(filters.G9.country)),
    });
  }
  return criteria;
}

/** The value of the pill « Part du pays » of the bar: it takes every band away, the country stays. */
export const SHARE_BANDS_CRITERION = "*shareBands";

/** The order of the facets, as the dialog draws them (E13-Q04): the chips of the bar follow it. */
const FACET_ORDER: readonly ListFacet[] = [
  "F3",
  "F8",
  "F4",
  "F11",
  "F17",
  "G1",
  "G10",
];

/**
 * The chips of the bar (E13.1-S06, CA02): one per facet applied, its values joined (« Réseaux : Instagram, TikTok »),
 * the share bands of the country as a chip of their own; G2 and G8 are summed up after « Internes ». A chip takes its
 * whole facet away.
 */
export function facetCriteriaOf(filters: Filters): Criterion[] {
  const criteria: Criterion[] = [];
  const listChip = (facet: ListFacet): Criterion | null => {
    const values = filters[facet];
    if (values === undefined || values.length === 0) {
      return null;
    }
    const spec = LIST_FACETS[facet];
    return {
      id: facet,
      facet,
      value: null,
      text: spec.chip(values.map(spec.words).join(", ")),
    };
  };
  if (filters.F1 !== undefined) {
    criteria.push({
      id: "F1",
      facet: "F1",
      value: null,
      text: CHIPS.topic(topicWords(filters.F1)),
    });
  }
  const networks = listChip("F3");
  if (networks !== null) {
    criteria.push(networks);
  }
  if (filters.F6 !== undefined) {
    criteria.push({
      id: "F6",
      facet: "F6",
      value: null,
      text: CHIPS.audienceCountry(countryName(filters.F6.country)),
    });
    const bands = filters.F6.shareBands ?? [];
    if (bands.length > 0) {
      criteria.push({
        id: "F6:share",
        facet: "F6",
        value: SHARE_BANDS_CRITERION,
        text: CHIPS.share(bands.map(shareBandWords).join(", ")),
      });
    }
  }
  for (const facet of FACET_ORDER.slice(1)) {
    const chip = listChip(facet);
    if (chip !== null) {
      criteria.push(chip);
    }
    if (facet === "G1" && filters.G9 !== undefined) {
      criteria.push({
        id: "G9",
        facet: "G9",
        value: null,
        text: CHIPS.residence(countryName(filters.G9.country)),
      });
    }
  }
  if (filters.G4 !== undefined) {
    criteria.push({
      id: "G4",
      facet: "G4",
      value: null,
      text: CHIPS.openIntroductions(filters.G4),
    });
  }
  if (filters.G5 !== undefined) {
    criteria.push({
      id: "G5",
      facet: "G5",
      value: null,
      text: CHIPS.proposedToCampaign(filters.G5),
    });
  }
  if (filters.G6 !== undefined) {
    criteria.push({
      id: "G6",
      facet: "G6",
      value: null,
      text: CHIPS.neverProposed,
    });
  }
  return criteria;
}

/** How many facets are applied: the count of the pill « Filtres » (E13.1-CA02), G2 and G8 included. */
export function appliedCountOf(filters: Filters): number {
  return Object.keys(filters).filter(
    (facet) => filters[facet as keyof Filters] !== undefined,
  ).length;
}

/** « État du profil : Brouillon, En attente » or « … : tous » (E13.1-S09). */
export function profileStatePillOf(filters: Filters): string {
  const values = filters.G2 ?? [];
  return t.facets.profileStatePill(
    values.length === 0 ? null : values.map(stateWords).join(", "),
  );
}

/** « Responsable : Alice » or « … : tous » (E13.1-S10); an agent the team list does not hold reads « un agent ». */
export function ownerPillOf(
  filters: Filters,
  names: Readonly<Record<string, string>>,
): string {
  const values = filters.G8 ?? [];
  return t.facets.ownerPill(
    values.length === 0
      ? null
      : values.map((id) => names[id] ?? t.facets.ownerUnknown).join(", "),
  );
}

/** The agent in charge (G8): one agent or none, as the dialog offers it. */
export function withOwner(filters: Filters, agentId: string | null): Filters {
  const { G8: _left, ...rest } = filters;
  void _left;
  return agentId === null ? rest : { ...rest, G8: [agentId] };
}

/** G4 (L4E): the most open introductions a creator may carry, as typed; empty or not a number leaves the facet. */
export function withOpenLimit(filters: Filters, typed: string): Filters {
  const { G4: _left, ...rest } = filters;
  void _left;
  const trimmed = typed.trim();
  if (!/^\d{1,3}$/.test(trimmed)) {
    return rest;
  }
  return {
    ...rest,
    G4: Math.min(Number(trimmed), IDENTIFIED_OPEN_INTRODUCTIONS_MAX),
  };
}

/** G5 (L4E): already proposed to the campaign of the search (`yes`), not yet (`no`) or either (`any`). */
export type ProposedChoice = "any" | "yes" | "no";

export function proposedChoiceOf(filters: Filters): ProposedChoice {
  return filters.G5 === undefined ? "any" : filters.G5 ? "yes" : "no";
}

export function withProposedChoice(
  filters: Filters,
  choice: ProposedChoice,
): Filters {
  const { G5: _left, ...rest } = filters;
  void _left;
  return choice === "any" ? rest : { ...rest, G5: choice === "yes" };
}

/** G6 (L4E): never proposed to anyone, the filter of equity; unticked, the facet leaves. */
export function withNeverProposed(filters: Filters, on: boolean): Filters {
  const { G6: _left, ...rest } = filters;
  void _left;
  return on ? { ...rest, G6: true } : rest;
}

/** The filters without one chip: a share band alone, a value of a list, or the whole facet. */
export function withoutCriterion(
  filters: Filters,
  criterion: Pick<Criterion, "facet" | "value">,
): Filters {
  const { facet, value } = criterion;
  if (
    facet === "F6" &&
    value === SHARE_BANDS_CRITERION &&
    filters.F6 !== undefined
  ) {
    return { ...filters, F6: { country: filters.F6.country } };
  }
  if (facet === "F6" && value !== null) {
    return withShareBand(filters, value);
  }
  if (value !== null && facet in LIST_FACETS) {
    return toggledFilters(filters, facet as ListFacet, value);
  }
  const { [facet]: _left, ...rest } = filters;
  void _left;
  return rest;
}

/** The facets the field names as the most restrictive to widen with, from the static list (RG60), at most three. */
export function wideningOf(
  filters: Filters,
): { facet: (typeof WIDENING_ORDER)[number]; label: string }[] {
  const names: Readonly<Record<(typeof WIDENING_ORDER)[number], string>> = {
    F17: t.facets.badges,
    F4: t.facets.audienceBands,
    F6: t.facets.audienceCountry,
    F11: t.facets.formats,
    F8: t.facets.languages,
    F3: t.facets.networks,
    F1: t.facets.topic,
  };
  return WIDENING_ORDER.filter((facet) => filters[facet] !== undefined)
    .slice(0, 3)
    .map((facet) => ({ facet, label: names[facet] }));
}

export function isEmptyFilters(filters: Filters): boolean {
  return Object.keys(filters).length === 0;
}

/**
 * What to tell when no creator answers (J1): the facets to widen with when the field names some, else the facets
 * applied to take away (the internal ones G1, G2, G9 and G10 have no widening), else that none is applied at all.
 */
export type EmptyHint = "widen" | "removeApplied" | "none";

export function emptyHintOf(filters: Filters): EmptyHint {
  if (wideningOf(filters).length > 0) {
    return "widen";
  }
  return isEmptyFilters(filters) ? "none" : "removeApplied";
}

/**
 * The chips to take away when no creator answers (E13.1-S31): those of the facets the field names as the most
 * restrictive, three at most, in the words of the bar.
 */
export function wideningCriteriaOf(filters: Filters): Criterion[] {
  const chips = facetCriteriaOf(filters);
  return wideningOf(filters).flatMap(({ facet }) =>
    chips.filter((chip) => chip.facet === facet && chip.value === null),
  );
}

/** The pages the answer spans (E13-Q07): its exact total by 20, never beyond the cap of the base (RG76). */
export function pageCountOf(total: number): number {
  return Math.max(
    1,
    Math.min(Math.ceil(total / IDENTIFIED_PAGE_SIZE), CREATOR_SEARCH_PAGE_MAX),
  );
}

/**
 * The count of the head (E13.1-S11): « Recherche en cours… » while a search runs, « Aucun créateur » at zero, the
 * exact total « correspondent à votre recherche » under a facet, the bare total without any.
 */
export function countWords(total: number | null, filtered: boolean): string {
  const r = t.results;
  if (total === null) {
    return r.loading;
  }
  if (total === 0) {
    return r.none;
  }
  return filtered ? r.matching(total) : r.count(total);
}

/** A campaign « Liée à » may name, in words: « {titre} · {marque} » (E13.1-S12). */
export function linkableWords(campaign: LinkableCampaign): string {
  const l = t.linked;
  return l.option(
    campaign.title ?? l.untitled,
    campaign.brandName ?? l.unnamed,
  );
}

// --- What a search sends ----------------------------------------------------------------------------------

export type SearchQuery = {
  filters: Filters;
  sort: CreatorSearchSort;
  page: number;
  campaignId: string | null;
  /** The prefill the filters were drawn from (CA56): kept after « Vider », so that the correction is journaled. */
  prefillId: string | null;
};

export const FIRST_QUERY: SearchQuery = {
  filters: {},
  sort: "default",
  page: 1,
  campaignId: null,
  prefillId: null,
};

export function bodyOf(query: SearchQuery): IdentifiedCreatorSearchBody {
  return {
    filters: query.filters,
    sort: query.sort,
    page: query.page,
    ...(query.campaignId === null ? {} : { campaignId: query.campaignId }),
    ...(query.prefillId === null ? {} : { prefillId: query.prefillId }),
  };
}

export function sortOptions(): Choice[] {
  return CREATOR_SEARCH_SORTS.map((code) => ({
    code,
    label: t.sorts[code] ?? code,
  }));
}

export function sortOf(value: string): CreatorSearchSort {
  return CREATOR_SEARCH_SORTS.find((sort) => sort === value) ?? "default";
}

// --- The row in words --------------------------------------------------------------------------------------

function stateWords(state: string): string {
  return t.states[state] ?? humanCode(state);
}

const integer = new Intl.NumberFormat("fr-FR");

function integerWords(value: number): string {
  return integer.format(value);
}

/** Basis points as a percentage: 320 → « 3,2 % ». */
export function rateWords(basisPoints: number): string {
  return `${(basisPoints / 100).toLocaleString("fr-FR", {
    maximumFractionDigits: 2,
  })} %`;
}

/** A link of the creator only when it is an https address: nothing else is ever made a link (RG77, D46). */
export function safeProfileUrl(url: string | null): string | null {
  if (url === null) {
    return null;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
}

export type HandleView = {
  network: string;
  text: string | null;
  href: string | null;
};

/** The tone of a profile's state on a card (E13.1-S18, S20): its word always, an icon when it is not published. */
export type StateTone = "published" | "warning" | "error";

/** A card of the identified search (C31 `identified`, E13.1-S17 to S28), every content of a row, in words. */
export type CardView = {
  key: string;
  accountId: string;
  /** The real name, the name of the card; « Nom non renseigné » without one. */
  legalName: string;
  /** The alias, at the head of the second line (E13-Q05). */
  alias: string;
  /** The record of the account, by its identifier alone: no name nor handle ever enters an address (D45, D46). */
  recordHref: string;
  /** The handle of the main network, on the second line; the others are in « Tout voir ». */
  mainHandle: HandleView | null;
  otherHandles: HandleView[];
  state: string;
  stateTone: StateTone;
  /** A profile not published says so in words, beside its state. */
  unpublished: boolean;
  /** The badge laid on the photo: the state of a profile not published first, else « Audience vérifiée ». */
  photoBadge: { label: string; tone: "light" | "warning" | "error" } | null;
  /** The words of the verified mark beside the name: the badges held, or null without any. */
  verified: string | null;
  headline: string | null;
  /** The topics and the country of residence, one line (E13.1-S21). */
  tags: string;
  /** The main network, its exact followers and the main audience; null when the figures are unknown. */
  audience: { network: string; followers: string; place: string | null } | null;
  /** What the brand reads of this creator (RG77): its reasons, or that it does not see a profile not published. */
  brandSees: string;
  /** The exact values on one line; whole in « Tout voir ». */
  exactLine: string;
  exact: string[];
  /** SAI-08: « Confiance 72/100 · Performance 64/100 · API officielle » for the main network; absence in words. */
  scoresLine: string;
  /** SAI-08: one line per network for « Tout voir »: the scores with their confidence, period and provenance. */
  scoreDetails: string[];
  badges: string[];
  vigilance: string | null;
  blocked: boolean;
  /** The agent in charge, or « sans responsable ». */
  owner: string;
  /** The cover of the storefront, read at the gesture alone (RU-42); null without one. */
  cover: string | null;
  /**
   * L4E-05 (modele §7): whether the card can be ticked for a proposal. A pair blocked and a refusal on the campaign
   * not yet authorised cannot (RG71, RG64); the sentence says why, never a motive nor an author (04 §5.6).
   */
  selectable: boolean;
  /** The refusal on the campaign, in words: unauthorised (the sentence of RG64) or authorised (the card can be ticked). */
  proposalNote: {
    kind: "declined" | "renewal";
    text: string;
    /** The introduction the party declined: the one an administrator authorises a renewal of (L4E-07, RG64). */
    declinedIntroductionId: string;
  } | null;
};

function reasonWords(reason: CreatorSearchReason): string {
  const r = t.reasons;
  const p = reason.params as Readonly<Record<string, string>>;
  const network = (code: string | undefined) => networkWords(code ?? null);
  switch (reason.code) {
    case "topic_match":
      return r.topic_match(topicWords(p.topic ?? ""));
    case "network_match":
      return r.network_match(
        network(p.network),
        audienceBandWords(p.audienceBand ?? ""),
      );
    case "audience_country_match":
      return r.audience_country_match(
        countryName(p.country ?? ""),
        shareBandWords(p.shareBand ?? ""),
      );
    case "language_match":
      return r.language_match(languageWords(p.language ?? ""));
    case "format_match":
      return r.format_match(formatWords(p.format ?? ""));
    case "campaign_format":
      return r.campaign_format(network(p.network), formatWords(p.format ?? ""));
    case "campaign_audience_country":
      return r.campaign_audience_country(
        countryName(p.country ?? ""),
        shareBandWords(p.shareBand ?? ""),
      );
    case "audience_verified":
      return r.audience_verified(network(p.network));
    case "account_verified":
      return r.account_verified(network(p.network));
    case "figures_fresh":
      return r.figures_fresh(network(p.network));
    case "available":
      return r.available(humanCode(p.availability ?? ""));
    case "primary_topic":
      return r.primary_topic(topicWords(p.topic ?? ""));
    case "main_audience":
      return r.main_audience(
        countryName(p.country ?? ""),
        shareBandWords(p.shareBand ?? ""),
      );
  }
}

export function whyWords(row: Pick<IdentifiedCreatorRow, "reasons">): string {
  return row.reasons.length === 0
    ? t.row.whyNone
    : row.reasons.map(reasonWords).join(t.row.reasonsJoin);
}

/** The exact line of a network: every figure the creator record serves, nothing estimated. */
export function networkExactWords(network: IdentifiedNetwork): string {
  const r = t.row;
  const parts: string[] = [];
  if (network.followers !== null) {
    parts.push(r.followers(integerWords(network.followers)));
  }
  if (network.postsLast30Days !== null) {
    parts.push(r.posts(integerWords(network.postsLast30Days)));
  }
  if (network.avgComments !== null) {
    parts.push(r.comments(integerWords(network.avgComments)));
  }
  if (network.engagementBp !== null) {
    parts.push(r.engagement(rateWords(network.engagementBp)));
  }
  if (network.measuredAt !== null) {
    parts.push(r.measured(formatDay(network.measuredAt.slice(0, 10))));
  }
  parts.push(r.sources[network.source] ?? network.source);
  return r.networkLine(
    networkWords(network.network),
    network.isPrimary,
    parts.length === 1 ? [r.noFigures, ...parts] : parts,
  );
}

type ServedScore = {
  status: string;
  value: number | null;
  confidence: string;
  periodStart: string;
  periodEnd: string;
};

/** The word of one score, exact: « Confiance 72/100 », or its absence in words (never 0, D120). */
function scoreWords(
  score: ServedScore | undefined,
  present: (value: number) => string,
  absent: string,
  qualified: boolean,
): string {
  if (score === undefined || score.value === null) {
    return absent;
  }
  const words = present(score.value);
  if (!qualified) {
    return words;
  }
  const a = messages.accountSocial.scores;
  return t.row.scores.detail(words, [
    ...(score.status === "computed"
      ? []
      : [a.status[score.status] ?? score.status]),
    ...(a.confidence[score.confidence] === undefined
      ? []
      : [a.confidence[score.confidence] as string]),
    a.period(formatDay(score.periodStart), formatDay(score.periodEnd)),
  ]);
}

/** The scores of a network on a line (SAI-08, sai/ecrans.md §4): the card's, or the detailed one of « Tout voir ». */
export function networkScoresWords(
  scores: IdentifiedNetworkScores | undefined,
  qualified: boolean,
): string {
  const s = t.row.scores;
  const provenance =
    scores?.provenance == null
      ? []
      : [s.provenance[scores.provenance] ?? humanCode(scores.provenance)];
  return [
    scoreWords(scores?.trust, s.trust, s.trustNone, qualified),
    scoreWords(
      scores?.performance,
      s.performance,
      s.performanceNone,
      qualified,
    ),
    ...provenance,
  ].join(s.join);
}

function badgeLines(row: IdentifiedCreatorRow): string[] {
  return row.networks.flatMap((network) =>
    network.badge === null
      ? []
      : [
          t.row.networkBadge(
            networkWords(network.network),
            network.badge.state === "to_refresh"
              ? `${badgeWords(network.badge.level)} (${t.badgeToRefresh})`
              : badgeWords(network.badge.level),
          ),
        ],
  );
}

function placeWords(row: IdentifiedCreatorRow): string {
  const country = countryName(row.residence.country);
  return row.residence.region === null
    ? country
    : `${country} (${row.residence.region})`;
}

/** The state of a card: its word, and the tone that draws it (E13.1-S18). */
function stateToneOf(status: IdentifiedCreatorRow["status"]): StateTone {
  if (status === "published") {
    return "published";
  }
  return status === "suspended" || status === "rejected" ? "error" : "warning";
}

function photoBadgeOf(row: IdentifiedCreatorRow): CardView["photoBadge"] {
  const tone = stateToneOf(row.status);
  if (tone !== "published") {
    return { label: stateWords(row.status), tone };
  }
  const audience = row.networks.find(
    (network) => network.badge?.level === "audience_verified",
  );
  if (audience?.badge == null) {
    return null;
  }
  return {
    label:
      audience.badge.state === "to_refresh"
        ? `${badgeWords("audience_verified")} · ${t.badgeToRefresh}`
        : badgeWords("audience_verified"),
    tone: "light",
  };
}

function handleOf(network: IdentifiedNetwork): HandleView {
  return {
    network: networkWords(network.network),
    text:
      network.handle !== null
        ? `@${network.handle.replace(/^@+/, "")}`
        : network.pseudonym,
    href: safeProfileUrl(network.profileUrl),
  };
}

function audienceOf(row: IdentifiedCreatorRow): CardView["audience"] {
  const main =
    row.networks.find((network) => network.isPrimary) ?? row.networks[0];
  if (main === undefined || main.followers === null) {
    return null;
  }
  const place =
    row.mainAudience === null
      ? null
      : row.mainAudience.sharePercent === null
        ? countryName(row.mainAudience.country)
        : `${countryName(row.mainAudience.country)} ${integerWords(row.mainAudience.sharePercent)} %`;
  return {
    network: networkWords(main.network),
    followers: integerWords(main.followers),
    place,
  };
}

function brandSeesOf(row: IdentifiedCreatorRow): string {
  if (row.status === "published") {
    return whyWords(row);
  }
  return row.status === "suspended"
    ? t.row.brandSuspended
    : t.row.brandUnpublished;
}

/** « 04/09 » of an instant: the day and the month of the refusal, as the mockup writes them (17b §3.2). */
function declinedDayOf(instant: string | null): string | null {
  if (instant === null) {
    return null;
  }
  const [, month, date] = instant.slice(0, 10).split("-");
  return month === undefined || date === undefined ? null : `${date}/${month}`;
}

function proposalNoteOf(row: IdentifiedCreatorRow): CardView["proposalNote"] {
  const declined = row.proposal.declinedOnCampaign;
  if (declined === null || row.blocked) {
    return null;
  }
  return declined.renewalAuthorised
    ? {
        kind: "renewal",
        text: t.proposal.card.renewalAuthorised,
        declinedIntroductionId: declined.introductionId,
      }
    : {
        kind: "declined",
        text: t.proposal.card.declined(declinedDayOf(declined.declinedAt)),
        declinedIntroductionId: declined.introductionId,
      };
}

export function cardViewOf(row: IdentifiedCreatorRow): CardView {
  const exact = [
    ...row.networks.map(networkExactWords),
    ...(row.mainAudience === null
      ? []
      : [
          t.row.mainAudience(
            countryName(row.mainAudience.country),
            row.mainAudience.sharePercent === null
              ? null
              : `${integerWords(row.mainAudience.sharePercent)} %`,
          ),
        ]),
    t.row.residence(placeWords(row)),
    ...(row.city === null ? [] : [t.row.city(row.city)]),
    ...(row.declaredStatus === null
      ? []
      : [
          t.row.declared(
            t.declaredStatuses[row.declaredStatus] ?? row.declaredStatus,
          ),
        ]),
    ...(row.refusedSectors.length === 0
      ? []
      : [t.row.refusedSectors(row.refusedSectors.map(sectorWords).join(", "))]),
  ];
  const main =
    row.networks.find((network) => network.isPrimary) ?? row.networks[0];
  const badges = badgeLines(row);
  const topics = [
    ...(row.topics.primary === null ? [] : [row.topics.primary]),
    ...row.topics.secondary,
  ].map(topicWords);
  return {
    key: row.accountId,
    accountId: row.accountId,
    alias: row.alias,
    legalName:
      row.legalName === null || row.legalName.trim() === ""
        ? t.row.unnamed
        : row.legalName,
    recordHref: accountHref(row.accountId),
    mainHandle: main === undefined ? null : handleOf(main),
    otherHandles: row.networks
      .filter((network) => network !== main)
      .map(handleOf),
    state: stateWords(row.status),
    stateTone: stateToneOf(row.status),
    unpublished: row.status !== "published",
    photoBadge: photoBadgeOf(row),
    verified: badges.length === 0 ? null : badges.join(", "),
    headline:
      row.headline === null || row.headline.trim() === "" ? null : row.headline,
    tags: [...topics, countryName(row.residence.country)].join(" · "),
    audience: audienceOf(row),
    brandSees: brandSeesOf(row),
    exactLine: exact.join(" ; "),
    exact,
    scoresLine: networkScoresWords(
      main === undefined
        ? undefined
        : row.scores.find((scores) => scores.network === main.network),
      false,
    ),
    scoreDetails: row.networks.map((network) =>
      t.row.networkLine(networkWords(network.network), false, [
        networkScoresWords(
          row.scores.find((scores) => scores.network === network.network),
          true,
        ),
      ]),
    ),
    badges,
    vigilance:
      row.vigilance === null
        ? null
        : t.row.vigilance(t.vigilance[row.vigilance] ?? row.vigilance),
    blocked: row.blocked,
    owner: row.ownerAgent?.firstName ?? t.row.noOwner,
    // a blocked pair shows no cover (EC-RUK-B-1): nothing is read for a creator it may not propose
    cover: row.blocked ? null : (row.coverVisual?.id ?? null),
    selectable:
      !row.blocked &&
      (row.proposal.declinedOnCampaign === null ||
        row.proposal.declinedOnCampaign.renewalAuthorised),
    proposalNote: proposalNoteOf(row),
  };
}

// --- What a refusal means ----------------------------------------------------------------------------------

/** The cause in clear of a search the base refused or could not serve; the facets stay as typed (17b §3.3). */
export function failureWords(
  code: string | undefined,
  issues: readonly string[] | undefined,
  retryAfterSeconds: number | undefined,
): string {
  const f = t.failures;
  if (code === "validation_failed") {
    if (issues?.includes(IDENTIFIED_SEARCH_PAGE_CAP_ISSUE) === true) {
      return f.pageCap;
    }
    if (issues?.includes(IDENTIFIED_SEARCH_FILTERS_ISSUE) === true) {
      return f.filters;
    }
  }
  if (code === "not_found") {
    return f.campaign;
  }
  if (code === "rate_limited") {
    return f.rateLimited(retryAfterSeconds ?? null);
  }
  if (code === "service_unavailable") {
    return f.setting;
  }
  return f.generic;
}
