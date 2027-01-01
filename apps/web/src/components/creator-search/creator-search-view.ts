// M4, the brand's anonymous creator search (docs/mvp/10 RG1, RG2, RG6, RG11, RG17, RG44, RG57 to RG60, RG63,
// RG64; 17 §4.4, §7.1; D38, D48, D78; jalons/l3f, commit 10), pure: the address in, the query out; the answer of
// `POST /v1/creator-search` in, the state of the screen out; the cards and the reasons as they are written. The
// answer is the ONLY input of a card: a card shows what the contract gives it (the layer A, its reasons in codes
// and bands, one note of vigilance) and no amount, tariff, currency, exact figure, rank or exact count exists in
// it, so none is built here (CLAUDE.md §2, D48, D78). The screen below the threshold is the same for 0 and for 4
// results, and its widenings are the static list of the contract (RG58, RG60, CA35, CA37): nothing here counts or
// asks. Nothing here ranks, filters or decides what is open: apps/api and the base do (E1 to E6, k, caps).
import {
  CREATOR_SEARCH_PAGE_MAX,
  CREATOR_SEARCH_SHARE_BANDS,
  CREATOR_SEARCH_SORTS,
  WIDENING_ORDER,
  creatorSearchBodySchema,
  creatorSearchCountriesSchema,
  creatorSearchFiltersSchema,
  type CreatorSearchBody,
  type CreatorSearchCard,
  type CreatorSearchFacetCode,
  type CreatorSearchFilters,
  type CreatorSearchReason,
  type CreatorSearchResponse,
  type CreatorSearchSort,
} from "@influx/contracts/creator-search";
import type { LayerAScore } from "@influx/contracts/scoring";
import type { ResultCountBand } from "@influx/contracts/search-settings";
import { shortlistParamsSchema } from "@influx/contracts/shortlists";
import type { PreviewLabels } from "@/components/creator-profile/creator-preview-view";
import {
  compositeViewOf,
  scoreBlockOf,
  type CompositeView,
  type ScoreBlock,
} from "@/components/social/creator-scores-view";

/** The sort on opening (RG44): the default order, named « Pertinence » on the screen. */
export const DEFAULT_SEARCH_SORT: CreatorSearchSort = "default";

/** The sorts the control offers, in order (RG43, RG44): the four of the pilot, none by tariff (D78). */
export const SEARCH_SORTS: readonly CreatorSearchSort[] = CREATOR_SEARCH_SORTS;

/** The bands of audience of a listed line a brand may ask for (F4): the codes of the reference list (0201). */
export const AUDIENCE_BAND_CODES = [
  "nano",
  "micro",
  "mid",
  "macro",
  "mega",
] as const;

/** The badges a brand may ask for (F17). */
export const BADGE_CODES = ["account_verified", "audience_verified"] as const;

/** The share bands of the main country of the audience (F6), as the contract writes them. */
export const SHARE_BAND_CODES = CREATOR_SEARCH_SHARE_BANDS;

/**
 * The visual a card reads as it is drawn: the first one only (jalons/ruh A §3; on a card of a selection, the one it
 * shows).
 */
export const CARD_VISUALS_SHOWN = 1;

/**
 * The visuals of a card of the search (C31; 10 RG50 amended by D101, P E02-Q7): three at most in its track, the second
 * and the third read together at the first gesture on the track, never as it is drawn (A §3).
 */
export const CARD_TRACK_VISUALS = 3;

/** The query of a search: the criteria, the sort and the campaign of origin; the page is the address's own. */
export type SearchQuery = {
  filters: CreatorSearchFilters;
  sort: CreatorSearchSort;
  campaignId: string | null;
};

export const EMPTY_QUERY: SearchQuery = {
  filters: {},
  sort: DEFAULT_SEARCH_SORT,
  campaignId: null,
};

// --- the address ---------------------------------------------------------------------------------

/**
 * The parameters of the address of M4: a facet is its code (`F1` … `F17`, lists as codes separated by commas), the
 * share of F6 is `F6s`, then `sort`, `page`, `campaign` and `list` (the brand's active list: not a criterion, it never
 * changes the search nor its key). A value that is unreadable is ignored (never an error,
 * never a page that does not open): inside a list, the unreadable codes are dropped. The address is the applied
 * criteria: a reload, the back button and the request for a selection (reprise) read them.
 */
const PARAM = {
  topic: "F1",
  networks: "F3",
  audienceBands: "F4",
  country: "F6",
  shareBands: "F6s",
  languages: "F8",
  formats: "F11",
  badges: "F17",
  sort: "sort",
  page: "page",
  campaign: "campaign",
  list: "list",
} as const;

/** Reads one parameter of an address by its name; `undefined` when it holds none. */
export type ParamReader = (name: string) => string | undefined;

const CODE_PATTERN = /^[A-Za-z0-9_]{1,64}$/;
const LIST_MAX = 20;
/** The countries of F6 a brand may choose (D105), the cap of the list of the contract. */
export const COUNTRIES_MAX = LIST_MAX;
/** The publication languages of F8 a brand may choose (D105), the cap of the list of the contract. */
export const LANGUAGES_MAX = LIST_MAX;
const SEPARATOR = ",";

/** The legible codes of a list written in an address: distinct, plain, at most 20; none when nothing is legible. */
function codesOf(raw: string | undefined): string[] | undefined {
  if (raw === undefined) {
    return undefined;
  }
  const codes = [
    ...new Set(
      raw
        .split(SEPARATOR)
        .filter((code) => CODE_PATTERN.test(code))
        .slice(0, LIST_MAX),
    ),
  ];
  return codes.length === 0 ? undefined : codes;
}

/**
 * The main topics of criteria as a list (D103). The address is the one point where F1 is normalized: `F1=a,b` as F3,
 * and `F1=a` of before RUH-R3d reads as a list of one, so that the web always sends a list; one code, the form of the
 * contract before D103, is still read here as a list of one.
 */
export function topicsOf(filters: CreatorSearchFilters): string[] {
  const { F1 } = filters;
  return F1 === undefined ? [] : typeof F1 === "string" ? [F1] : [...F1];
}

/**
 * The audience countries of criteria as a list (D105). The one point where F6 is normalized, as `topicsOf` is for F1: one
 * code, the form of the contract before RUH-R4b, is read as a list of one, so that the web always sends a list.
 */
export function countriesOf(filters: CreatorSearchFilters): string[] {
  const country = filters.F6?.country;
  return country === undefined
    ? []
    : typeof country === "string"
      ? [country]
      : [...country];
}

/** The legible countries of a list written in an address: distinct, real codes, at most 20 (D105). */
function countryCodesOf(raw: string | undefined): string[] | undefined {
  if (raw === undefined) {
    return undefined;
  }
  const codes = [
    ...new Set(
      raw
        .split(SEPARATOR)
        .filter((code) => creatorSearchCountriesSchema.safeParse(code).success),
    ),
  ].slice(0, LIST_MAX);
  return codes.length === 0 ? undefined : codes;
}

/**
 * F6 from countries and share bands (D105): the countries a list, the shares kept only when there is one; `undefined`
 * when no country holds (the shares need one).
 */
function f6Of(
  countries: readonly string[],
  shareBands?: readonly string[],
): CreatorSearchFilters["F6"] {
  const parsed = creatorSearchFiltersSchema.shape.F6.safeParse(
    shareBands === undefined || shareBands.length === 0
      ? { country: countries.slice(0, LIST_MAX) }
      : { country: countries.slice(0, LIST_MAX), shareBands },
  );
  return parsed.success ? parsed.data : undefined;
}

/** The criteria an address holds, each one checked by the schema of the contract (F1 and F6 always lists, D103, D105). */
function filtersOf(read: ParamReader): CreatorSearchFilters {
  const { shape } = creatorSearchFiltersSchema;
  const filters: CreatorSearchFilters = {};
  const lists = [
    ["F1", PARAM.topic],
    ["F3", PARAM.networks],
    ["F4", PARAM.audienceBands],
    ["F8", PARAM.languages],
    ["F11", PARAM.formats],
  ] as const;
  for (const [facet, name] of lists) {
    const codes = codesOf(read(name));
    if (codes !== undefined) {
      filters[facet] = codes;
    }
  }
  const badges = codesOf(read(PARAM.badges))?.filter(
    (code) => shape.F17.safeParse([code]).success,
  );
  if (badges !== undefined && badges.length > 0) {
    filters.F17 = badges as NonNullable<CreatorSearchFilters["F17"]>;
  }
  const countries = countryCodesOf(read(PARAM.country));
  if (countries !== undefined) {
    const shareBands = codesOf(read(PARAM.shareBands))?.filter((code) =>
      (SHARE_BAND_CODES as readonly string[]).includes(code),
    );
    const f6 = f6Of(countries, shareBands);
    if (f6 !== undefined) {
      filters.F6 = f6;
    }
  }
  return filters;
}

/** The query, the page and the active list an address holds (every default when a value is missing or unreadable). */
export type SearchAddress = {
  query: SearchQuery;
  page: number;
  /** The list the panel « Ma sélection » shows; absent when the address names none (the newest one then). */
  listId?: string;
};

export function addressOf(read: ParamReader): SearchAddress {
  const sortValue = read(PARAM.sort);
  const sort =
    SEARCH_SORTS.find((candidate) => candidate === sortValue) ??
    DEFAULT_SEARCH_SORT;
  const campaign = read(PARAM.campaign);
  const campaignId =
    campaign !== undefined &&
    creatorSearchBodySchema.shape.campaignId.safeParse(campaign).success
      ? campaign
      : null;
  const pageValue = read(PARAM.page);
  const page =
    pageValue !== undefined && /^[0-9]{1,3}$/.test(pageValue)
      ? Number(pageValue)
      : 1;
  const list = read(PARAM.list);
  const listId =
    list !== undefined && shortlistParamsSchema.safeParse({ id: list }).success
      ? list
      : undefined;
  return {
    query: { filters: filtersOf(read), sort, campaignId },
    page: page >= 1 && page <= CREATOR_SEARCH_PAGE_MAX ? page : 1,
    ...(listId === undefined ? {} : { listId }),
  };
}

/** What Next gives a page for its query string: a value, a list of them, or nothing. */
export type RawSearchParams = Readonly<
  Record<string, string | readonly string[] | undefined>
>;

/** `addressOf` over the `searchParams` of a page (the first value of a name repeated). */
export function addressOfParams(params: RawSearchParams): SearchAddress {
  return addressOf((name) => {
    const value = params[name];
    return typeof value === "string" ? value : value?.[0];
  });
}

/**
 * The query string of a query and a page, canonical (the order of the facets of the contract, defaults left out):
 * "" for the empty query, else "?F1=beauty&F3=instagram,tiktok". The same string is the key of a query.
 */
export function addressParamsOf(
  query: SearchQuery,
  page = 1,
  listId: string | null = null,
): string {
  const { filters } = query;
  const parts: string[] = [];
  const add = (name: string, value: string | undefined) => {
    if (value !== undefined && value !== "") {
      parts.push(`${name}=${value}`);
    }
  };
  add(PARAM.topic, topicsOf(filters).join(SEPARATOR));
  add(PARAM.networks, filters.F3?.join(SEPARATOR));
  add(PARAM.audienceBands, filters.F4?.join(SEPARATOR));
  add(PARAM.country, countriesOf(filters).join(SEPARATOR));
  add(PARAM.shareBands, filters.F6?.shareBands?.join(SEPARATOR));
  add(PARAM.languages, filters.F8?.join(SEPARATOR));
  add(PARAM.formats, filters.F11?.join(SEPARATOR));
  add(PARAM.badges, filters.F17?.join(SEPARATOR));
  if (query.sort !== DEFAULT_SEARCH_SORT) {
    add(PARAM.sort, query.sort);
  }
  add(PARAM.campaign, query.campaignId ?? undefined);
  add(PARAM.list, listId ?? undefined);
  if (page > 1) {
    add(PARAM.page, String(page));
  }
  return parts.length === 0 ? "" : `?${parts.join("&")}`;
}

/** The key of a query: two queries with the same criteria, sort and campaign are the same search. */
export function queryKeyOf(query: SearchQuery): string {
  return addressParamsOf(query);
}

/** The body of the call: the whole entry of the contract, nothing else (no size of page, RG63). */
export function bodyOf(query: SearchQuery, page: number): CreatorSearchBody {
  return {
    filters: query.filters,
    sort: query.sort,
    page,
    ...(query.campaignId === null ? {} : { campaignId: query.campaignId }),
  };
}

// --- the criteria ---------------------------------------------------------------------------------

/** The facets of the pilot in the order of the form, the order of the contract (7, F12 suspended). */
export const FACET_ORDER = [
  "F1",
  "F3",
  "F4",
  "F6",
  "F8",
  "F11",
  "F17",
] as const satisfies readonly CreatorSearchFacetCode[];

/**
 * The words of the screen: `card` reads the namespace `creatorProfile` (the words of the card, one source with the
 * preview of a creator), `text` the namespace `creatorSearch`. `text` may be asked only for a key that exists.
 */
export type SearchLabels = {
  card: PreviewLabels;
  text: (key: string, values?: Record<string, string | number>) => string;
  /** The namespace `verification`: the dated words of a badge (08 RG10, D95), frozen. */
  verification: (
    key: string,
    values?: Record<string, string | number>,
  ) => string;
};

/** A criterion applied, as a chip of « Critères actifs » (17 §4.4): removing it widens the search. */
export type Criterion = {
  id: string;
  facet: CreatorSearchFacetCode;
  /** The code the chip stands for; null for the chip of the whole facet (the country of F6). */
  value: string | null;
  label: string;
};

export function bandLabelOf(
  labels: PreviewLabels,
  group: string,
  code: string,
): string {
  const key = `${group}.${code}`;
  return labels.has(key) ? labels.text(key) : code;
}

/** The value of a facet as it is written: the topic, the network, the band… (a code without a label shows as itself). */
export function criterionValueLabel(
  facet: CreatorSearchFacetCode,
  code: string,
  labels: SearchLabels,
): string {
  switch (facet) {
    case "F1":
      return labels.card.topic(code);
    case "F3":
      return labels.card.network(code);
    case "F4":
      return bandLabelOf(labels.card, "reference.audience_band", code);
    case "F6":
      return labels.card.country(code);
    case "F8":
      return labels.card.language(code);
    case "F11":
      return labels.card.format(code);
    case "F17":
      return labels.text(`filters.badge.${code}`);
  }
}

/** The criteria applied, in the order of the form: one chip per value, one per country, the share of F6 apart (17 §4.4). */
export function criteriaOf(
  filters: CreatorSearchFilters,
  labels: SearchLabels,
): Criterion[] {
  const criteria: Criterion[] = [];
  for (const facet of FACET_ORDER) {
    if (facet === "F1") {
      // one chip per main topic (D103), each retired alone
      for (const code of topicsOf(filters)) {
        criteria.push({
          id: `F1:${code}`,
          facet,
          value: code,
          label: criterionValueLabel(facet, code, labels),
        });
      }
    } else if (facet === "F6" && filters.F6 !== undefined) {
      // one chip per audience country (D105), each retired alone
      for (const code of countriesOf(filters)) {
        criteria.push({
          id: `F6:${code}`,
          facet,
          value: code,
          label: labels.text("criteria.country", {
            country: labels.card.country(code),
          }),
        });
      }
      for (const band of filters.F6.shareBands ?? []) {
        criteria.push({
          id: `F6s:${band}`,
          facet,
          value: band,
          label: labels.text("criteria.share", {
            share: bandLabelOf(labels.card, "preview.share", band),
          }),
        });
      }
    } else if (facet !== "F6" && filters[facet] !== undefined) {
      for (const code of filters[facet]) {
        criteria.push({
          id: `${facet}:${code}`,
          facet,
          value: code,
          label: criterionValueLabel(facet, code, labels),
        });
      }
    }
  }
  return criteria;
}

/** The query without one criterion: the chip removed. The last value of a list removes its facet. */
export function withoutCriterion(
  query: SearchQuery,
  criterion: Pick<Criterion, "facet" | "value">,
): SearchQuery {
  const filters: CreatorSearchFilters = { ...query.filters };
  const { facet, value } = criterion;
  if (value === null) {
    delete filters[facet];
  } else if (facet === "F1") {
    const rest = topicsOf(filters).filter((code) => code !== value);
    if (rest.length === 0) {
      delete filters.F1;
    } else {
      filters.F1 = rest;
    }
  } else if (facet === "F6") {
    if (filters.F6 !== undefined) {
      const countries = countriesOf(filters);
      const shareBands = filters.F6.shareBands;
      // a share band, or a country (D105): the last country retired takes F6 and its shares with it
      const next = (SHARE_BAND_CODES as readonly string[]).includes(value)
        ? f6Of(
            countries,
            shareBands?.filter((band) => band !== value),
          )
        : f6Of(
            countries.filter((code) => code !== value),
            shareBands,
          );
      if (next === undefined) {
        delete filters.F6;
      } else {
        filters.F6 = next;
      }
    }
  } else {
    const rest = (filters[facet] ?? []).filter((code) => code !== value);
    if (rest.length === 0) {
      delete filters[facet];
    } else {
      (filters as Record<string, unknown>)[facet] = rest;
    }
  }
  return { ...query, filters };
}

/** Whether the query carries a criterion: what « Tout effacer » and the count of the button read. */
export function criteriaCountOf(filters: CreatorSearchFilters): number {
  let count = 0;
  for (const facet of FACET_ORDER) {
    if (facet === "F1") {
      count += topicsOf(filters).length;
    } else if (facet === "F6") {
      count +=
        countriesOf(filters).length + (filters.F6?.shareBands?.length ?? 0);
    } else {
      count += filters[facet]?.length ?? 0;
    }
  }
  return count;
}

/**
 * The pill « Audience vérifiée » is pressed when the criteria keep the audience-verified profiles alone (E02.1-CA07):
 * the badge among them and « Compte vérifié » not, since F17 is an OR (RG17) and every audience badge rests on a checked
 * account, so both together keep every verified account (RUH R3c: the profile 7FFXP6, account only, came out so).
 */
export function audienceVerifiedOn(filters: CreatorSearchFilters): boolean {
  return (
    filters.F17?.includes("audience_verified") === true &&
    !filters.F17.includes("account_verified")
  );
}

/**
 * The criteria after a press of the pill « Audience vérifiée »: pressed, the badge leaves them; else F17 becomes the
 * audience badge alone, « Compte vérifié » dropped, which would otherwise keep every verified account (RG17: OR).
 */
export function toggledAudienceVerified(
  filters: CreatorSearchFilters,
): CreatorSearchFilters {
  if (audienceVerifiedOn(filters)) {
    return toggledFilters(filters, "F17", "audience_verified");
  }
  return { ...filters, F17: ["audience_verified"] };
}

/** The facets a pill opens the dialog on (E02-Q11): the group of the facet takes the focus. */
export type PillFacet = "F1" | "F3" | "F4";

/** The id of the first control of the group of a facet in the dialog: where the focus goes when its pill opens it. */
export function filterGroupIdOf(facet: PillFacet): string {
  return `search-filter-${facet}`;
}

/** How many values of the facet of a pill the criteria hold: the pill is on from one (ux-recette-3 §5). */
export function facetCountOf(
  filters: CreatorSearchFilters,
  facet: PillFacet,
): number {
  return listOf(filters, facet).length;
}

/** The words of the pill of a facet: its name, then « · 2 » once a value of it is applied (ux-recette-3 §5). */
export function pillLabelOf(name: string, count: number): string {
  return count === 0 ? name : `${name} · ${count}`;
}

/** The criteria without the facet of a pill: « Effacer » of its dialog (ux-recette-3 §5). */
export function withoutFacet(
  filters: CreatorSearchFilters,
  facet: PillFacet,
): CreatorSearchFilters {
  const next: CreatorSearchFilters = { ...filters };
  delete next[facet];
  return next;
}

/** Whether two sets of criteria are the same search (their canonical address): an unchanged draft searches nothing. */
export function sameFilters(
  a: CreatorSearchFilters,
  b: CreatorSearchFilters,
): boolean {
  return (
    addressParamsOf({ ...EMPTY_QUERY, filters: a }) ===
    addressParamsOf({ ...EMPTY_QUERY, filters: b })
  );
}

// --- the draft of the form -----------------------------------------------------------------------------

/** The facets that hold a list of codes (F1 since D103), and the share bands of F6 (the one list inside another facet). */
export type ListFacet = "F1" | "F3" | "F4" | "F8" | "F11" | "F17" | "F6s";

/** The codes a list facet holds now (F1 read as a list, D103). */
export function listOf(
  filters: CreatorSearchFilters,
  facet: Exclude<ListFacet, "F6s">,
): readonly string[] {
  return facet === "F1" ? topicsOf(filters) : (filters[facet] ?? []);
}

/** The criteria with `code` ticked or unticked in a list of one facet; a list over 20 values is refused (RG17). */
export function toggledFilters(
  filters: CreatorSearchFilters,
  facet: ListFacet,
  code: string,
): CreatorSearchFilters {
  const next: CreatorSearchFilters = { ...filters };
  const tick = (list: readonly string[] | undefined): string[] => {
    const held = list ?? [];
    if (held.includes(code)) {
      return held.filter((value) => value !== code);
    }
    return held.length >= LIST_MAX ? [...held] : [...held, code];
  };
  if (facet === "F6s") {
    if (filters.F6 === undefined) {
      return next;
    }
    const bands = tick(filters.F6.shareBands) as NonNullable<
      CreatorSearchFilters["F6"]
    >["shareBands"];
    next.F6 =
      bands === undefined || bands.length === 0
        ? { country: filters.F6.country }
        : { country: filters.F6.country, shareBands: bands };
    return next;
  }
  const list = tick(listOf(filters, facet));
  if (list.length === 0) {
    delete next[facet];
  } else {
    (next as Record<string, unknown>)[facet] = list;
  }
  return next;
}

/**
 * The criteria with the list of one facet set to `codes` (what a group of boxes holds after a gesture): a list over 20
 * values is cut (RG17), an empty one removes its facet; the share bands of F6 need the country and keep it.
 */
export function withList(
  filters: CreatorSearchFilters,
  facet: ListFacet,
  codes: readonly string[],
): CreatorSearchFilters {
  const next: CreatorSearchFilters = { ...filters };
  const list = codes.slice(0, LIST_MAX);
  if (facet === "F6s") {
    if (filters.F6 === undefined) {
      return next;
    }
    next.F6 =
      list.length === 0
        ? { country: filters.F6.country }
        : {
            country: filters.F6.country,
            shareBands: list as NonNullable<
              CreatorSearchFilters["F6"]
            >["shareBands"],
          };
    return next;
  }
  if (list.length === 0) {
    delete next[facet];
  } else {
    (next as Record<string, unknown>)[facet] = list;
  }
  return next;
}

/**
 * The criteria with the countries of F6 set to `codes` (D105; its share bands kept): a list over 20 is cut, a duplicate
 * or an unreadable code refuses the list, an empty one removes F6 with its shares.
 */
export function withCountries(
  filters: CreatorSearchFilters,
  codes: readonly string[],
): CreatorSearchFilters {
  const next: CreatorSearchFilters = { ...filters };
  const f6 = f6Of(codes, filters.F6?.shareBands);
  if (f6 === undefined) {
    delete next.F6;
  } else {
    next.F6 = f6;
  }
  return next;
}

// --- below the threshold: the widenings -------------------------------------------------------------

/** A widening proposed below the threshold: the facet and what is done to it. */
export type Widening = {
  facet: CreatorSearchFacetCode;
  /** `loosen`: the share of F6 is dropped, its country kept; `remove`: the whole facet. */
  mode: "remove" | "loosen";
};

/**
 * RG60, CA37: the widenings of a search below k, the facets the query holds taken from `WIDENING_ORDER` (a static
 * list of the contract). Nothing is asked, nothing counted: the same query, the same list, whether 0 or 4 profiles
 * answered.
 */
export function wideningsOf(filters: CreatorSearchFilters): Widening[] {
  return WIDENING_ORDER.filter((facet) => filters[facet] !== undefined).map(
    (facet) => ({
      facet,
      mode:
        facet === "F6" && (filters.F6?.shareBands?.length ?? 0) > 0
          ? "loosen"
          : "remove",
    }),
  );
}

/** The query a widening leads to. */
export function widenedQuery(
  query: SearchQuery,
  widening: Widening,
): SearchQuery {
  const filters: CreatorSearchFilters = { ...query.filters };
  if (widening.mode === "loosen" && filters.F6 !== undefined) {
    filters.F6 = { country: filters.F6.country };
  } else {
    delete filters[widening.facet];
  }
  return { ...query, filters };
}

// --- the state of the screen ------------------------------------------------------------------------

/** Why a page is not shown: what a screen says, from the code and the issue of the refusal. */
export type SearchFailure =
  "rate_limited" | "page_cap" | "forbidden" | "unavailable";

/** What the relay says of a refusal (`RelayResult` `failed`), reduced to what is read here. */
export type SearchRefusal = {
  code?: string;
  issues?: readonly string[];
  retryAfterSeconds?: number;
};

/** The issue the API names on `page` beyond its cap (RG63, CA42). */
const PAGE_CAP_ISSUE = "page_cap";

/**
 * The refusal of the API as the screen tells it: 429 the bucket of the account is full (RG64), 400 on `page` beyond
 * the cap (CA42), 404 a campaign that is not the brand's (it is never offered, so a stale address), anything else
 * « unavailable ». Never a technical word.
 */
export function searchFailureOf(refusal: SearchRefusal): SearchFailure {
  if (refusal.code === "rate_limited") {
    return "rate_limited";
  }
  if (
    refusal.code === "validation_failed" &&
    refusal.issues?.includes(PAGE_CAP_ISSUE) === true
  ) {
    return "page_cap";
  }
  if (refusal.code === "not_found") {
    return "forbidden";
  }
  return "unavailable";
}

/** One page of results as the API served it. */
export type ResultsPage = Extract<CreatorSearchResponse, { state: "results" }>;

/** The pages answered for ONE query, by rank, and what is being asked or was refused (the memory of a screen). */
export type SearchState = {
  queryKey: string;
  pages: Readonly<Record<number, CreatorSearchResponse>>;
  asking: number | null;
  refusal: {
    page: number;
    failure: SearchFailure;
    retryAfterSeconds: number | null;
  } | null;
};

export type SearchAction =
  | { type: "ask"; queryKey: string; page: number }
  | {
      type: "answer";
      queryKey: string;
      page: number;
      response: CreatorSearchResponse;
    }
  | {
      type: "refused";
      queryKey: string;
      page: number;
      refusal: SearchRefusal;
    }
  | { type: "retry"; page: number };

export function initialSearchState(queryKey = ""): SearchState {
  return { queryKey, pages: {}, asking: null, refusal: null };
}

/**
 * The state after an event. A query that changes forgets the pages of the one before; an answer for another query
 * or another page than the one asked is a late answer and changes nothing. A page answered stays: going back to it
 * never asks again (every page is one search of the bucket, RG64).
 */
export function searchReducer(
  state: SearchState,
  action: SearchAction,
): SearchState {
  switch (action.type) {
    case "ask": {
      const fresh =
        state.queryKey === action.queryKey
          ? state
          : initialSearchState(action.queryKey);
      return { ...fresh, asking: action.page, refusal: null };
    }
    case "answer":
      if (state.queryKey !== action.queryKey || state.asking !== action.page) {
        return state;
      }
      return {
        ...state,
        pages: { ...state.pages, [action.page]: action.response },
        asking: null,
        refusal: null,
      };
    case "refused":
      if (state.queryKey !== action.queryKey || state.asking !== action.page) {
        return state;
      }
      return {
        ...state,
        asking: null,
        refusal: {
          page: action.page,
          failure: searchFailureOf(action.refusal),
          retryAfterSeconds: action.refusal.retryAfterSeconds ?? null,
        },
      };
    case "retry":
      return state.refusal?.page === action.page
        ? { ...state, refusal: null }
        : state;
  }
}

/** Whether the screen must ask for a page: not answered, not being asked, not refused (a retry clears that). */
export function needsAsking(
  state: SearchState,
  queryKey: string,
  page: number,
): boolean {
  if (state.queryKey !== queryKey) {
    return true;
  }
  return (
    state.pages[page] === undefined &&
    state.asking !== page &&
    state.refusal?.page !== page
  );
}

/** The results a page shows, with the way to the pages around it (explicit, never infinite: RG63). */
export type ResultsScreen = {
  kind: "results";
  page: number;
  countBand: ResultCountBand;
  /** Said when the cap hides cards (CA41): never a silent end. */
  capReached: boolean;
  /** The pages a brand may reach (D103): capped at `max_pages`, never a count of results (RG59). */
  pageCount: number;
  cards: readonly CreatorSearchCard[];
  previousPage: number | null;
  nextPage: number | null;
};

/** What the screen is, and nothing more: the states of 17 §4.4 (three specific ones, then the others). */
export type SearchScreen =
  | { kind: "loading" }
  | { kind: "closed" }
  | { kind: "brand_not_published" }
  | { kind: "too_narrow" }
  | ResultsScreen
  | {
      kind: "rate_limited";
      retryAfterSeconds: number | null;
      kept: ResultsScreen | null;
    }
  | { kind: "page_cap"; kept: ResultsScreen | null }
  | { kind: "forbidden" }
  | { kind: "failed"; kept: ResultsScreen | null };

/** More numbers than this and the pager shows a window around the page (the table of max_pages may grow). */
const PAGER_ALL_NUMBERS_MAX = 7;

/** One slot of the pager: a page number, or the gap between two windows of numbers. */
export type PagerSlot = number | "gap";

/**
 * The numbers the pager offers (ux-recette-3 §3): every page up to seven (RG63 caps them at five today), else the first,
 * the last and the page with its two neighbours, a gap only where two or more numbers are skipped. Pure: the pages are
 * the API's `pageCount`, nothing is counted here.
 */
export function pagerSlotsOf(page: number, pageCount: number): PagerSlot[] {
  if (pageCount <= PAGER_ALL_NUMBERS_MAX) {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }
  const shown = [
    ...new Set(
      [1, page - 1, page, page + 1, pageCount].map((n) =>
        Math.min(Math.max(n, 1), pageCount),
      ),
    ),
  ].sort((a, b) => a - b);
  const slots: PagerSlot[] = [];
  shown.forEach((n, index) => {
    const before = shown[index - 1];
    if (before !== undefined && n - before === 2) {
      slots.push(n - 1);
    } else if (before !== undefined && n - before > 2) {
      slots.push("gap");
    }
    slots.push(n);
  });
  return slots;
}

function resultsScreenOf(response: ResultsPage): ResultsScreen {
  return {
    kind: "results",
    page: response.page,
    countBand: response.countBand,
    capReached: response.capReached,
    pageCount: response.pageCount,
    cards: response.cards,
    previousPage: response.page > 1 ? response.page - 1 : null,
    nextPage: response.nextPage,
  };
}

/**
 * The results of the page itself when it is answered (an application refused leaves the page shown as it was), else of
 * the nearest page answered before `page`, else after it: they stay readable under a refusal (17 §4.4).
 */
function keptOf(state: SearchState, page: number): ResultsScreen | null {
  const answered = Object.entries(state.pages)
    .flatMap(([rank, response]) =>
      response.state === "results" ? [{ rank: Number(rank), response }] : [],
    )
    .sort((a, b) => a.rank - b.rank);
  const before = answered.filter(({ rank }) => rank <= page).at(-1);
  const found = before ?? answered.find(({ rank }) => rank > page);
  return found === undefined ? null : resultsScreenOf(found.response);
}

/** What a refusal shows: the screen of its failure, the results of the page nearest to `page` staying readable under it. */
export function refusalScreenOf(
  state: SearchState,
  page: number,
  refusal: {
    failure: SearchFailure;
    retryAfterSeconds: number | null;
  },
): SearchScreen {
  const kept = keptOf(state, page);
  switch (refusal.failure) {
    case "rate_limited":
      return {
        kind: "rate_limited",
        retryAfterSeconds: refusal.retryAfterSeconds,
        kept,
      };
    case "page_cap":
      return { kind: "page_cap", kept };
    case "forbidden":
      return { kind: "forbidden" };
    default:
      return { kind: "failed", kept };
  }
}

/** The screen of a page of a query: the answer when there is one, else the refusal, else the loading. */
export function screenOf(
  state: SearchState,
  queryKey: string,
  page: number,
): SearchScreen {
  if (state.queryKey !== queryKey) {
    return { kind: "loading" };
  }
  const response = state.pages[page];
  if (response !== undefined) {
    return response.state === "results"
      ? resultsScreenOf(response)
      : { kind: response.state };
  }
  const { refusal } = state;
  if (refusal !== null && refusal.page === page) {
    return refusalScreenOf(state, page, refusal);
  }
  return { kind: "loading" };
}

// --- the application: the search a gesture asks, before the address says so ----------------------

/** The search a gesture asks for: a query and its page. Two with the same key are one search (RG64). */
export type Application = { query: SearchQuery; page: number };

/** The key of an application, the one of the address that will carry it. */
export function applicationKeyOf(application: Application): string {
  return `${queryKeyOf(application.query)}|${application.page}`;
}

/**
 * jalons/ruh A §2, P E02-Q2: a gesture of application (a quick pill, the cross of a criterion, the dialog, the sort,
 * the campaign, a page) is ONE search, asked BEFORE the address is changed, so that a refusal (429) leaves the
 * address and the pills as they were. What the gesture leads to: `skip` (it is the page shown, or the search already
 * being asked: a second identical click asks nothing), `show` (the page is already answered for this query: shown at
 * once, never asked again) or `ask` (one search of the bucket).
 */
export function applyDecisionOf(options: {
  next: Application;
  /** The page the screen shows (the address's, or the last one accepted). */
  shown: Application;
  /** The application being asked now, if any. */
  asking: Application | null;
  /** The state of the pages answered for the query shown. */
  state: SearchState;
}): "skip" | "show" | "ask" {
  const { next, shown, asking, state } = options;
  const key = applicationKeyOf(next);
  if (key === applicationKeyOf(shown)) {
    return "skip";
  }
  if (asking !== null && applicationKeyOf(asking) === key) {
    return "skip";
  }
  return state.queryKey === queryKeyOf(next.query) &&
    state.pages[next.page] !== undefined
    ? "show"
    : "ask";
}

/** The wait the API asked for (`Retry-After`), in the unit a sentence says it: minutes under an hour, else hours. */
export function waitOf(seconds: number | null): {
  unit: "minutes" | "hours";
  count: number;
} | null {
  if (seconds === null || seconds <= 0) {
    return null;
  }
  const minutes = Math.ceil(seconds / 60);
  return minutes < 60
    ? { unit: "minutes", count: Math.max(minutes, 1) }
    : { unit: "hours", count: Math.ceil(minutes / 60) };
}

// --- the cards --------------------------------------------------------------------------------------

/**
 * The visuals a card shows: the first approved one in the creator's order on a card (17 §7.1), `shown` of them on a
 * profile (three); none without.
 */
export function cardVisualsOf(
  card: Pick<CreatorSearchCard, "creator">,
  shown: number = CARD_VISUALS_SHOWN,
): {
  alias: string;
  visualId: string;
}[] {
  return [...card.creator.visuals]
    .sort((a, b) => a.order - b.order)
    .slice(0, shown)
    .map((visual) => ({ alias: card.creator.alias, visualId: visual.id }));
}

/**
 * « Proposé car » (RG41): one sentence per reason, from its code and its parameters (codes and bands, never a
 * number). A code the words do not know shows as itself, never an invented sentence.
 */
export function reasonTextOf(
  reason: CreatorSearchReason,
  labels: SearchLabels,
): string {
  const { card } = labels;
  const params: Record<string, string> = { ...reason.params };
  const shareOf = (band: string | undefined) =>
    bandLabelOf(card, "preview.share", band ?? "");
  const key = `reason.${reason.code}`;
  switch (reason.code) {
    case "topic_match":
    case "primary_topic":
      return labels.text(key, { topic: card.topic(params.topic ?? "") });
    case "network_match":
      return labels.text(key, {
        network: card.network(params.network ?? ""),
        band: bandLabelOf(
          card,
          "reference.audience_band",
          params.audienceBand ?? "",
        ),
      });
    case "audience_country_match":
    case "campaign_audience_country":
    case "main_audience":
      return labels.text(key, {
        country: card.country(params.country ?? ""),
        share: shareOf(params.shareBand),
      });
    case "language_match":
      return labels.text(key, {
        language: card.language(params.language ?? ""),
      });
    case "format_match":
      return labels.text(key, { format: card.format(params.format ?? "") });
    case "campaign_format":
      return labels.text(key, {
        network: card.network(params.network ?? ""),
        format: card.format(params.format ?? ""),
      });
    case "audience_verified":
    case "account_verified":
    case "figures_fresh":
      return labels.text(key, { network: card.network(params.network ?? "") });
    case "available":
      return labels.text(key, {
        availability: bandLabelOf(
          card,
          "offer.availability",
          params.availability ?? "",
        ),
      });
  }
}

/** The sentences of « Proposé car », in the order of the API (the order of the tiers, RG41). */
export function reasonTextsOf(
  card: CreatorSearchCard,
  labels: SearchLabels,
): string[] {
  return card.reasons.map((reason) => reasonTextOf(reason, labels));
}

/** The note of vigilance, said when it is true even if it serves the profile badly (17 §7.1 rule 8, RG42). */
export function vigilanceTextOf(
  card: CreatorSearchCard,
  labels: SearchLabels,
): string | null {
  return card.vigilance === null
    ? null
    : labels.text(`vigilance.${card.vigilance}`);
}

// --- the photo card of a result (C31; jalons/ruh line 03, P E02-Q8, M §2 to §4, B §2) ------------------------

/** The rank of a badge level, the highest shown (08 RG35, palier 3: the audience above the account). */
const BADGE_RANK = { account_verified: 1, audience_verified: 2 } as const;

/** The availabilities the label of the photo says (M §3): never « Disponible » alone, never « Agenda plein ». */
const LABELLED_AVAILABILITIES: readonly string[] = ["lt_2w", "lt_1m"];

/** What stands between the parts of a line of a card (the mockup's « · »), in both languages. */
export const CARD_SEPARATOR = " · ";

/** The tone of the label laid on the photo: the light pill for the offer, the dark one for a recent profile (B §2). */
export type PhotoLabelTone = "light" | "dark";

/**
 * A result as its photo card says it (P E02-Q8: the card summed up, everything else on the profile): the alias, the
 * title, the topics and the audience country, the band of the main line with its source and date said to a screen
 * reader, the dated name of the verified icon of that line, one label on the photo, « Proposé car » and the note of
 * vigilance. Every value is a field served (M bornes): nothing is deduced, counted or ranked here.
 */
export type SearchCardView = {
  alias: string;
  /** « Profil 93JMS4 »: the one name of the card, never a real one (D45). */
  name: string;
  headline: string | null;
  /** The topics and the main audience country, « · » between them; null when none is served. */
  context: string | null;
  /** The main line: « Instagram · 10–50 k abonnés », and the source and date of its figures (RG49, P E02-Q8). */
  network: { text: string; figures: string } | null;
  /** The name of the blue icon (D88, RU-02): the dated badge of the main line, its highest level; null without one. */
  verified: string | null;
  /**
   * The whole name of that icon (D102, founder 2026-12-11): « Profil vérifié », then the dated badge it rests on, so
   * that no verification is said without its date (08 RG4); null without a badge on the main line.
   */
  verifiedName: string | null;
  /** The label of the photo (M §3), one at most. */
  label: { text: string; tone: PhotoLabelTone } | null;
  /** « Proposé car », its sentences in the order of the API (RG41). */
  reasons: string[];
  /** The note of vigilance (RG42), absent when the label of the photo already says it (a recent profile). */
  vigilance: string | null;
};

/** The label of the photo (M §3): an availability served, else a recent profile, else none. */
function photoLabelOf(
  card: CreatorSearchCard,
  labels: SearchLabels,
): SearchCardView["label"] {
  const { availability } = card.creator;
  if (availability !== null && LABELLED_AVAILABILITIES.includes(availability)) {
    return {
      text: bandLabelOf(labels.card, "offer.availability", availability),
      tone: "light",
    };
  }
  if (card.vigilance === "recent_profile") {
    return { text: labels.text("card.recentProfile"), tone: "dark" };
  }
  return null;
}

/**
 * The name of the icon « Profil vérifié » (D102): the label, then the dated badge of the main line it rests on (08
 * RG4); null when that line holds no badge. One rule for the card, the profile and the preview.
 */
export function verifiedNameOf(
  labels: SearchLabels,
  datedBadge: string | null,
): string | null {
  return datedBadge === null
    ? null
    : `${labels.text("profile.verified")}${CARD_SEPARATOR}${datedBadge}`;
}

/**
 * The line a card says: the main one; the pill « Audience vérifiée » pressed (RUH R3c, ux-recette-3 §6), the line that
 * holds the audience badge, the main one if it does, else the first served, so that the card shows why it came out.
 */
function shownLineOf(
  networks: CreatorSearchCard["creator"]["networks"],
  audienceFocus: boolean,
): CreatorSearchCard["creator"]["networks"][number] | null {
  const main = networks.find((network) => network.isPrimary) ?? null;
  if (!audienceFocus) {
    return main;
  }
  const audience = (network: (typeof networks)[number]) =>
    network.badges.some((badge) => badge.level === "audience_verified");
  if (main !== null && audience(main)) {
    return main;
  }
  return networks.find(audience) ?? main;
}

export function searchCardViewOf(
  card: CreatorSearchCard,
  labels: SearchLabels,
  audienceFocus = false,
): SearchCardView {
  const { creator } = card;
  const { card: words } = labels;
  const topics = [creator.primaryTopic, ...creator.secondaryTopics]
    .filter((topic): topic is string => topic !== null)
    .map((topic) => words.topic(topic));
  const context = [
    ...topics,
    ...(creator.mainAudienceCountry === null
      ? []
      : [words.country(creator.mainAudienceCountry)]),
  ];
  const main = shownLineOf(creator.networks, audienceFocus);
  const network =
    main === null || main.audienceBand === null
      ? null
      : {
          text: labels.text("card.network", {
            network: words.network(main.networkCode),
            band: bandLabelOf(
              words,
              "reference.audience_band_short",
              main.audienceBand,
            ),
          }),
          figures:
            main.figuresMeasuredAt === null
              ? words.text("preview.figuresUndated", {
                  source: words.text(`preview.source.${main.figuresSource}`),
                })
              : words.text("preview.figuresAt", {
                  source: words.text(`preview.source.${main.figuresSource}`),
                  date: words.date(main.figuresMeasuredAt),
                }),
        };
  const badge =
    main === null
      ? undefined
      : [...main.badges].sort(
          (a, b) => BADGE_RANK[b.level] - BADGE_RANK[a.level],
        )[0];
  const label = photoLabelOf(card, labels);
  const verified =
    main === null || badge === undefined
      ? null
      : labels.verification(
          badge.level === "audience_verified"
            ? "verif.badge.audienceVerified.label"
            : "verif.badge.accountVerified.label",
          {
            network: words.network(main.networkCode),
            date: words.date(badge.since),
          },
        );
  return {
    alias: creator.alias,
    name: words.text("alias.name", { alias: creator.alias }),
    headline: creator.headline,
    context: context.length === 0 ? null : context.join(CARD_SEPARATOR),
    network,
    verified,
    verifiedName: verifiedNameOf(labels, verified),
    label,
    reasons: reasonTextsOf(card, labels),
    vigilance:
      card.vigilance === "recent_profile" && label?.tone === "dark"
        ? null
        : vigilanceTextOf(card, labels),
  };
}

/**
 * The ground of a visual not read yet (B §2): a transparent picture of one pixel, with `alt=""`, over the ground of
 * the photo. The card shared with the backoffice names a missing source as an image, which a decorative visual must
 * not be (EC-RUH-03-1).
 */
export const PENDING_VISUAL_SRC =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

/** What a visual of a card is drawn from: the bytes the relay served (a `data:` source), or nothing yet. */
type ServedImage = { contentType: string; data: string };

/**
 * The media of the track of a card (A §3, B §2): `min(3, n)` visuals in the creator's order, each its picture once
 * read, the ground before, every one `alt=""` (E02-Q9); a visual the API did not serve is gone and the dots are
 * counted again; the first one gone, the card has no image (07 cas limite 1).
 */
export function cardMediaOf(
  card: Pick<CreatorSearchCard, "creator">,
  images: Readonly<Record<string, ServedImage>>,
  failed: ReadonlySet<string>,
): { src: string; alt: string }[] {
  const ids = cardVisualsOf(card, CARD_TRACK_VISUALS).map(
    (visual) => visual.visualId,
  );
  const [first] = ids;
  if (first === undefined || failed.has(first)) {
    return [];
  }
  return ids
    .filter((id) => !failed.has(id))
    .map((id) => {
      const image = images[id];
      return {
        src:
          image === undefined
            ? PENDING_VISUAL_SRC
            : `data:${image.contentType};base64,${image.data}`,
        alt: "",
      };
    });
}

// --- the scores of the opened profile (docs/mvp/jalons/sah/modele.md §4; D114, D117, D122, RG-SC04, RG-SC05) ----

/** One network of « Scores INFLUXX »: its name, its Trust and Performance scores; no format, no point, no advice. */
export type ProfileScoresNetwork = {
  network: LayerAScore["networks"][number]["network"];
  name: string;
  trust: ScoreBlock;
  performance: ScoreBlock;
};

/** The section « Scores INFLUXX » of the profile a brand opens: the networks, then the overall score when served. */
export type ProfileScoresView = {
  networks: ProfileScoresNetwork[];
  /** After every network, never in place of them (D122); null when not served or with one network. */
  composite: CompositeView | null;
};

/**
 * The layer A scores as served (D114, D117), for the profile: the networks in the order of its section « Réseaux »
 * (`listed`), those it does not list after them in the served order; the overall score after them, when it is served
 * and the section holds two networks or more (D122, modele §4). Null without a network: no section is drawn.
 * Nothing is computed, rounded or compared, and the order of the search is never touched (RG-SC05, D11).
 */
export function profileScoresViewOf(
  scores: LayerAScore,
  listed: readonly string[],
  networkName: (code: string) => string,
): ProfileScoresView | null {
  // a global without a network to follow is never drawn alone (D122): no network, no section
  if (scores.networks.length === 0) {
    return null;
  }
  const rank = (code: string): number => {
    const index = listed.indexOf(code);
    return index === -1 ? listed.length : index;
  };
  const networks = scores.networks
    .map((entry, served) => ({ entry, served }))
    .sort(
      (a, b) =>
        rank(a.entry.network) - rank(b.entry.network) || a.served - b.served,
    )
    .map(({ entry }) => ({
      network: entry.network,
      name: networkName(entry.network),
      trust: scoreBlockOf(entry.trust),
      performance: scoreBlockOf(entry.performance),
    }));
  return {
    networks,
    composite:
      scores.composite === null || networks.length < 2
        ? null
        : compositeViewOf(scores.composite),
  };
}
