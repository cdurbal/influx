// The feed of open campaigns of a creator, a search since D129 (3) (docs/mvp/11 RG15, RG26, RG27, RG29 to RG31,
// RG33 to RG36 as D129 amends it; 17 §5.5; D11, D46, D48, D78; jalons/l3d, commit 04), pure: the address in, the
// query, the body of `POST /v1/open-campaigns/search`, the chips of the criteria and the two pills of the creator's
// own values out; the answer in, the state of the screen and the view of each card out (C48, RUG-08). The answer is
// the ONLY input of a card: it shows exactly what the contract gives it (RG15 as RUG-00 amends it, D98; RG25), and no
// amount, range, currency, net, count of applications or of views, nor contact of the brand exists in it, so none is
// built here (CLAUDE.md §2, D46, D48, D78). The card writes the nature of the consideration in short words, never a
// figure (D131, founder test 2026-12-26: the notice of the answer is the campaign page's alone). The order, the
// filtering, the count and the pages are the API's (RG29, RG33, D11): nothing here ranks, filters or counts cards. A
// card whose applications are closed has no way in (RG26, CA9). Every word comes from `labels` (the translation
// files), a code without a label shows as itself.
import type {
  CreatorNetworkLine,
  CreatorProfileReferences,
  CreatorProfileResponse,
} from "@influx/contracts/creator-profile";
import {
  OPEN_CAMPAIGN_FILTER_LIST_MAX,
  OPEN_CAMPAIGNS_PAGE_MAX,
  openCampaignFiltersSchema,
  type OpenCampaignCard,
  type OpenCampaignCardBrand,
  type OpenCampaignCardCampaign,
  type OpenCampaignFilters,
  type OpenCampaignSort,
  type OpenCampaignsResponse,
  type OpenCampaignsSearchBody,
} from "@influx/contracts/open-campaigns";
import type { PreviewLabels } from "./campaign-preview-view";
import { civilDaysBetween, recordDaysOf } from "./campaign-record-view";

/** The sort of the feed on opening (RG33): the most recent first. */
export const DEFAULT_FEED_SORT: OpenCampaignSort = "recent";

/** The separator of a short list written on one line. */
const JOIN = ", ";

/** Why the feed is not shown: what a screen says, from the code and the issue of the refusal. */
export type FeedFailure =
  "forbidden" | "rate_limited" | "page_cap" | "unavailable";

/** What the relay says of a refusal (`RelayResult` `failed`), reduced to what is read here. */
export type FeedRefusal = {
  code?: string;
  issues?: readonly string[];
  retryAfterSeconds?: number;
};

/** The issue the API names on `page` beyond its cap (RG21, CA18). */
const PAGE_CAP_ISSUE = "page_cap";

/**
 * The refusal of the API as the screen tells it (L3D-A §7): 403 a suspended profile (RG23), 429 a read too
 * often (CA18), 400 on `page` beyond the cap, anything else is "unavailable". Never a technical word.
 */
export function feedFailureOf(refusal: FeedRefusal): FeedFailure {
  if (refusal.code === "forbidden") {
    return "forbidden";
  }
  if (refusal.code === "rate_limited") {
    return "rate_limited";
  }
  if (
    refusal.code === "validation_failed" &&
    refusal.issues?.includes(PAGE_CAP_ISSUE) === true
  ) {
    return "page_cap";
  }
  return "unavailable";
}

// --- the query and its address (D129 (3)) ------------------------------------------------------

/** What a search of the feed asks: the filters of RG27 and the sort; the page is the address's own. */
export type FeedQuery = {
  filters: OpenCampaignFilters;
  sort: OpenCampaignSort;
};

export const EMPTY_FEED_QUERY: FeedQuery = {
  filters: {},
  sort: DEFAULT_FEED_SORT,
};

/** The query and the page an address holds. */
export type FeedAddress = { query: FeedQuery; page: number };

/**
 * The parameters of the address of the feed: each list of codes separated by commas, the two booleans `1`, then
 * `sort` and `page`. A value that is unreadable is ignored (never an error, never a page that does not open): inside a
 * list, the unreadable codes are dropped. The address is the applied search: a reload and the back button read it.
 */
const PARAM = {
  topics: "topics",
  networks: "networks",
  formats: "formats",
  audienceCountries: "countries",
  remunerationKinds: "natures",
  canApply: "open",
  productSent: "product",
  sort: "sort",
  page: "page",
} as const;

/** The lists of codes of the filters, in the order of the contract. */
const LIST_KEYS = [
  "topics",
  "networks",
  "formats",
  "audienceCountries",
  "remunerationKinds",
] as const;
export type FeedListKey = (typeof LIST_KEYS)[number];

const SEPARATOR = ",";
const ON = "1";

/** Reads one parameter of an address by its name; `undefined` when it holds none. */
export type FeedParamReader = (name: string) => string | undefined;

/** What Next gives a page for its query string: a value, a list of them, or nothing. */
export type FeedRawParams = Readonly<
  Record<string, string | readonly string[] | undefined>
>;

/** The legible codes of one list of an address, each checked by the contract: distinct, at most 20, none when nothing holds. */
function listOfParam(
  key: FeedListKey,
  raw: string | undefined,
): string[] | undefined {
  if (raw === undefined) {
    return undefined;
  }
  const item = openCampaignFiltersSchema.shape[key];
  const codes = [...new Set(raw.split(SEPARATOR))]
    .filter((code) => item.safeParse([code]).success)
    .slice(0, OPEN_CAMPAIGN_FILTER_LIST_MAX);
  return codes.length === 0 ? undefined : codes;
}

export function feedAddressOf(read: FeedParamReader): FeedAddress {
  const raw: Record<string, unknown> = {};
  for (const key of LIST_KEYS) {
    const codes = listOfParam(key, read(PARAM[key]));
    if (codes !== undefined) {
      raw[key] = codes;
    }
  }
  if (read(PARAM.canApply) === ON) {
    raw.canApply = true;
  }
  if (read(PARAM.productSent) === ON) {
    raw.productSent = true;
  }
  // every list was checked code by code: the whole holds, read by the contract itself
  const parsed = openCampaignFiltersSchema.safeParse(raw);
  const filters: OpenCampaignFilters = parsed.success ? parsed.data : {};
  const pageValue = read(PARAM.page);
  const page =
    pageValue !== undefined && /^[0-9]{1,3}$/.test(pageValue)
      ? Number(pageValue)
      : 1;
  return {
    query: { filters, sort: sortOf(read(PARAM.sort) ?? "") },
    page: page >= 1 && page <= OPEN_CAMPAIGNS_PAGE_MAX ? page : 1,
  };
}

/** `feedAddressOf` over the `searchParams` of a page (the first value of a name repeated). */
export function feedAddressOfParams(params: FeedRawParams): FeedAddress {
  return feedAddressOf((name) => {
    const value = params[name];
    return typeof value === "string" ? value : value?.[0];
  });
}

/**
 * The query string of a query and a page, canonical (the order of the contract, defaults left out): "" for the feed
 * whole on its first page, else "?topics=beauty,food&sort=deadline&page=2". The same string keys a search.
 */
export function feedAddressParamsOf(query: FeedQuery, page = 1): string {
  const { filters } = query;
  const parts: string[] = [];
  for (const key of LIST_KEYS) {
    const codes = filters[key];
    if (codes !== undefined && codes.length > 0) {
      parts.push(`${PARAM[key]}=${codes.join(SEPARATOR)}`);
    }
  }
  if (filters.canApply === true) {
    parts.push(`${PARAM.canApply}=${ON}`);
  }
  if (filters.productSent === true) {
    parts.push(`${PARAM.productSent}=${ON}`);
  }
  if (query.sort !== DEFAULT_FEED_SORT) {
    parts.push(`${PARAM.sort}=${query.sort}`);
  }
  if (page > 1) {
    parts.push(`${PARAM.page}=${page}`);
  }
  return parts.length === 0 ? "" : `?${parts.join("&")}`;
}

/** The key of a search: two addresses with the same filters, sort and page are the same search. */
export function feedKeyOf(address: FeedAddress): string {
  return feedAddressParamsOf(address.query, address.page);
}

/** The body of the call: the whole entry of the contract, nothing else (no size of page, the base holds it). */
export function feedBodyOf(address: FeedAddress): OpenCampaignsSearchBody {
  return {
    filters: address.query.filters,
    sort: address.query.sort,
    page: address.page,
  };
}

// --- the criteria ------------------------------------------------------------------------------

/** A criterion applied, as a chip that retires it (RG29: every active criterion shown, each retired by one gesture). */
export type FeedCriterion = {
  id: string;
  key: FeedListKey | "canApply" | "productSent";
  /** The code the chip stands for; null for a boolean. */
  value: string | null;
  label: string;
};

/** The words of the criteria a chip writes, from the translation files. */
export type FeedCriteriaWords = {
  country: (name: string) => string;
  canApply: string;
  productSent: string;
};

/** The value of a list as it is written: the topic, the network, the format, the country, the nature. */
export function feedValueLabel(
  key: FeedListKey,
  code: string,
  labels: PreviewLabels,
): string {
  switch (key) {
    case "topics":
      return labels.option("reference.topic", code);
    case "networks":
      return labels.option("reference.network", code);
    case "formats":
      return labels.option("reference.format", code);
    case "audienceCountries":
      return labels.country(code);
    case "remunerationKinds":
      return labels.nature(code);
  }
}

/** The criteria applied, in the order of the contract: one chip per code, one per boolean on. */
export function feedCriteriaOf(
  filters: OpenCampaignFilters,
  labels: PreviewLabels,
  words: FeedCriteriaWords,
): FeedCriterion[] {
  const criteria: FeedCriterion[] = [];
  for (const key of LIST_KEYS) {
    for (const code of filters[key] ?? []) {
      const label = feedValueLabel(key, code, labels);
      criteria.push({
        id: `${key}:${code}`,
        key,
        value: code,
        label: key === "audienceCountries" ? words.country(label) : label,
      });
    }
  }
  if (filters.canApply === true) {
    criteria.push({
      id: "canApply",
      key: "canApply",
      value: null,
      label: words.canApply,
    });
  }
  if (filters.productSent === true) {
    criteria.push({
      id: "productSent",
      key: "productSent",
      value: null,
      label: words.productSent,
    });
  }
  return criteria;
}

/** The filters without one criterion: the chip removed. The last code of a list removes the list. */
export function withoutFeedCriterion(
  filters: OpenCampaignFilters,
  criterion: Pick<FeedCriterion, "key" | "value">,
): OpenCampaignFilters {
  const next: OpenCampaignFilters = { ...filters };
  const { key, value } = criterion;
  if (key === "canApply" || key === "productSent" || value === null) {
    delete next[key];
    return next;
  }
  return withFeedList(
    next,
    key,
    (filters[key] ?? []).filter((code) => code !== value),
  );
}

/** How many criteria the filters hold: the count of the button « Filtres » and of RG30's sentence. */
export function feedCriteriaCountOf(filters: OpenCampaignFilters): number {
  let count = 0;
  for (const key of LIST_KEYS) {
    count += filters[key]?.length ?? 0;
  }
  return (
    count +
    (filters.canApply === true ? 1 : 0) +
    (filters.productSent === true ? 1 : 0)
  );
}

/** The codes of one list of the filters, `[]` when it holds none. */
export function feedListOf(
  filters: OpenCampaignFilters,
  key: FeedListKey,
): string[] {
  return [...(filters[key] ?? [])];
}

/** The filters with one list replaced; an empty list removes it (the contract admits 1 to 20 codes). */
export function withFeedList(
  filters: OpenCampaignFilters,
  key: FeedListKey,
  codes: readonly string[],
): OpenCampaignFilters {
  const next: OpenCampaignFilters = { ...filters };
  delete next[key];
  const kept = [...new Set(codes)].slice(0, OPEN_CAMPAIGN_FILTER_LIST_MAX);
  if (kept.length === 0) {
    return next;
  }
  // the codes come from the lists the screen offers; one the contract refuses leaves the list out
  const parsed = openCampaignFiltersSchema.safeParse({ ...next, [key]: kept });
  return parsed.success ? parsed.data : next;
}

/** The filters with C7 « Campagnes auxquelles je peux candidater » on or off. */
export function withCanApply(
  filters: OpenCampaignFilters,
  on: boolean,
): OpenCampaignFilters {
  const next: OpenCampaignFilters = { ...filters };
  if (on) {
    next.canApply = true;
  } else {
    delete next.canApply;
  }
  return next;
}

/** The filters after a press of the pill « Produit envoyé »: on, then off. */
export function toggledProductSent(
  filters: OpenCampaignFilters,
): OpenCampaignFilters {
  const next: OpenCampaignFilters = { ...filters };
  if (next.productSent === true) {
    delete next.productSent;
  } else {
    next.productSent = true;
  }
  return next;
}

/** Whether two sets of filters are the same search (their canonical address): an unchanged draft searches nothing. */
export function sameFeedFilters(
  a: OpenCampaignFilters,
  b: OpenCampaignFilters,
): boolean {
  return (
    feedAddressParamsOf({ ...EMPTY_FEED_QUERY, filters: a }) ===
    feedAddressParamsOf({ ...EMPTY_FEED_QUERY, filters: b })
  );
}

// --- « Mes thématiques » and « Mes réseaux » (RG31) ------------------------------------------------

/** The creator's own topics and networks, as his profile declares them: what the two pills apply. */
export type FeedOwnValues = { topics: string[]; networks: string[] };

/**
 * The values of the two pills from the creator's own profile: the main topic then the others, the main network line
 * first then the others, each code once. Nothing is deduced: a profile that declares none gives no pill.
 */
export function feedOwnValuesOf(
  profile: Pick<CreatorProfileResponse, "primaryTopic" | "secondaryTopics">,
  lines: readonly Pick<CreatorNetworkLine, "networkCode" | "isPrimary">[],
): FeedOwnValues {
  const distinct = (codes: readonly (string | null)[]): string[] => [
    ...new Set(codes.filter((code): code is string => code !== null)),
  ];
  return {
    topics: distinct([profile.primaryTopic, ...profile.secondaryTopics]).slice(
      0,
      OPEN_CAMPAIGN_FILTER_LIST_MAX,
    ),
    networks: distinct([
      ...lines.filter((line) => line.isPrimary).map((line) => line.networkCode),
      ...lines
        .filter((line) => !line.isPrimary)
        .map((line) => line.networkCode),
    ]).slice(0, OPEN_CAMPAIGN_FILTER_LIST_MAX),
  };
}

/** The pill of the creator's own values is on when its list is exactly them (the same set, whatever the order). */
export function ownPillOn(
  filters: OpenCampaignFilters,
  key: "topics" | "networks",
  own: readonly string[],
): boolean {
  const applied = filters[key] ?? [];
  return (
    own.length > 0 &&
    applied.length === own.length &&
    own.every((code) => applied.includes(code))
  );
}

/** The filters after a press of a pill of the creator's own values: on, its list becomes them; off, the list leaves. */
export function toggledOwn(
  filters: OpenCampaignFilters,
  key: "topics" | "networks",
  own: readonly string[],
): OpenCampaignFilters {
  return withFeedList(filters, key, ownPillOn(filters, key, own) ? [] : own);
}

// --- the references of the dialog ---------------------------------------------------------------

/** The codes the dialog offers, from the creator's own profile's `references` (the active codes; labels are the front's). */
export type FeedReferences = {
  topics: string[];
  networks: string[];
  formats: string[];
};

export function feedReferencesOf(
  references: Pick<CreatorProfileReferences, "topics" | "formats">,
): FeedReferences {
  const networks: string[] = [];
  const formats: string[] = [];
  for (const format of references.formats) {
    if (format.networkCode !== null && !networks.includes(format.networkCode)) {
      networks.push(format.networkCode);
    }
    if (!formats.includes(format.code)) {
      formats.push(format.code);
    }
  }
  return { topics: [...references.topics], networks, formats };
}

// --- the state of the screen -------------------------------------------------------------------

/** The state of the screen: a page being read, a page shown, or a refusal (keyed by the address it answers). */
export type FeedState =
  | { phase: "loading"; key: string }
  | { phase: "ready"; key: string; response: OpenCampaignsResponse }
  | {
      phase: "failed";
      key: string;
      failure: FeedFailure;
      retryAfterSeconds: number | null;
    };

export type FeedAction =
  | { type: "ask"; key: string }
  | { type: "answer"; key: string; response: OpenCampaignsResponse }
  | { type: "refused"; key: string; refusal: FeedRefusal };

export function initialFeedState(key = ""): FeedState {
  return { phase: "loading", key };
}

/**
 * The state after an event. An answer for another address than the one being read is a late answer and changes
 * nothing: a filter, a sort or a page changed while a page loads never receives the old cards.
 */
export function feedReducer(state: FeedState, action: FeedAction): FeedState {
  switch (action.type) {
    case "ask":
      return { phase: "loading", key: action.key };
    case "answer":
      if (state.phase !== "loading" || state.key !== action.key) {
        return state;
      }
      return { phase: "ready", key: action.key, response: action.response };
    case "refused":
      if (state.phase !== "loading" || state.key !== action.key) {
        return state;
      }
      return {
        phase: "failed",
        key: action.key,
        failure: feedFailureOf(action.refusal),
        retryAfterSeconds: action.refusal.retryAfterSeconds ?? null,
      };
  }
}

/** What the body of a page shows once it is answered (RG30: an empty result under filters names them). */
export type FeedResultKind =
  "cards" | "empty" | "empty_filtered" | "past_the_end";

export function feedResultKindOf(
  response: Pick<OpenCampaignsResponse, "total" | "items">,
  filters: OpenCampaignFilters,
): FeedResultKind {
  if (response.items.length > 0) {
    return "cards";
  }
  if (response.total > 0) {
    // a page beyond the last one (an address kept while campaigns closed): back to the first
    return "past_the_end";
  }
  return feedCriteriaCountOf(filters) > 0 ? "empty_filtered" : "empty";
}

function listText(items: readonly string[], separator: string): string | null {
  return items.length === 0 ? null : items.join(separator);
}

/**
 * What the card C48 draws of a campaign (11 RG15 as RUG-00 amends it, D98; RUG-A §4; D131, founder test 2026-12-26,
 * the mockup proto-cartes-campagnes.html): the title, the brand (its name, whether it has a logo, its badge « Marque
 * vérifiée » WITH its date, 06 RG53, S-2), the deadline, what is asked in short words (« Instagram : 1 Reel, 2 stories
 * · produit envoyé »), the audience countries and the topics. Nothing else: no notice, no long nature, no size, no
 * sector, no period, no date of publication, no amount, no counter (RG25, D48, D78). `brand` null (a profile not
 * published, 06 RG73): no name is rebuilt, the card has none.
 */
export type FeedCardModel = {
  /** The trading name; null when the profile is not published (the screen writes its neutral placeholder). */
  brandName: string | null;
  hasLogo: boolean;
  /** « Marque vérifiée le … — … », with its date, while the badge holds. */
  badge: string | null;
  title: string | null;
  /** The deadline of the applications, written as a date; null while there is none. */
  deadline: string | null;
  /**
   * What is asked, one line: the deliverables grouped by network, the network written once, then the short nature of
   * the consideration (« Instagram : 1 Reel · TikTok : 1 vidéo courte · rémunéré »); null without either.
   */
  work: string | null;
  /** The audience countries, a plain list (no « Audience visée : » before it); null without any. */
  countries: string | null;
  topics: string | null;
};

/**
 * The short words of the card (D131, founder test 2026-12-26), from the translation files; the vocabulary they share
 * with the campaign page (the networks, the full names of the formats and of the natures) is `PreviewLabels`'.
 */
export type FeedCardLabels = {
  /** The deliverables of one network: « Instagram : 1 Reel, 2 stories ». */
  work: (network: string, items: string) => string;
  /** One deliverable in short words, its quantity with it (« 2 stories »); null for a format without a short name. */
  format: (code: string, quantity: number) => string | null;
  /** A deliverable whose format has no short name, from its full name: « 2 × Story Instagram ». */
  formatInFull: (quantity: number, format: string) => string;
  /** The nature of the consideration in short words (« produit envoyé »); null for a kind without a short name. */
  nature: (kind: string) => string | null;
};

/** The separator of the facts of one line of meta. */
const META_JOIN = " · ";

/**
 * What is asked, on one line: the deliverables grouped by network in the order the network first appears, each
 * network written once, the formats in short words with their quantity; then the short nature of the consideration.
 * A word without a short form falls back to its full label, never to a raw code when a label exists.
 */
function feedWorkOf(
  campaign: Pick<OpenCampaignCardCampaign, "deliverables" | "remunerationKind">,
  labels: PreviewLabels,
  cardLabels: FeedCardLabels,
): string | null {
  const groups = new Map<string, string[]>();
  for (const line of campaign.deliverables) {
    const item =
      cardLabels.format(line.formatCode, line.quantity) ??
      cardLabels.formatInFull(
        line.quantity,
        labels.option("reference.format", line.formatCode),
      );
    const group = groups.get(line.networkCode);
    if (group === undefined) {
      groups.set(line.networkCode, [item]);
    } else {
      group.push(item);
    }
  }
  const parts = [...groups].map(([network, items]) =>
    cardLabels.work(
      labels.option("reference.network", network),
      items.join(JOIN),
    ),
  );
  if (campaign.remunerationKind !== null) {
    parts.push(
      cardLabels.nature(campaign.remunerationKind) ??
        labels.nature(campaign.remunerationKind),
    );
  }
  return parts.length === 0 ? null : parts.join(META_JOIN);
}

/**
 * The card of a campaign from the creator's own answer alone (the card of the feed, the creator view of the brand's
 * review: one source, RG102), every value written by `labels` and `cardLabels`, nothing added and nothing computed.
 */
export function feedCardOf(
  campaign: OpenCampaignCardCampaign,
  brand: OpenCampaignCardBrand | null,
  labels: PreviewLabels,
  cardLabels: FeedCardLabels,
): FeedCardModel {
  const countries = listText(
    campaign.audienceCountries.map(labels.country),
    JOIN,
  );
  const topics = listText(
    campaign.audienceTopics.map((code) =>
      labels.option("reference.topic", code),
    ),
    JOIN,
  );
  return {
    brandName: brand === null ? null : brand.companyName,
    hasLogo: brand?.hasLogo === true,
    badge:
      brand === null || brand.badge === null
        ? null
        : labels.badge(brand.badge.since),
    title: campaign.title,
    deadline:
      campaign.applicationsCloseOn === null
        ? null
        : labels.civilDate(campaign.applicationsCloseOn),
    work: feedWorkOf(campaign, labels, cardLabels),
    countries,
    topics,
  };
}

/**
 * At this many days left or fewer, the delay of a card is told in the tone of an alert and badged on its photo (D131:
 * « 3 jours ou moins », which replaces the « under 3 » of E08.1-S08 for the feed; the brand's record keeps its own).
 */
export const FEED_SOON_DAYS = 3;

/** A campaign published this many civil days ago or fewer is badged « Nouvelle » on its photo (D131). */
export const FEED_NEW_DAYS = 3;

/** The deadline of an open card as a delay (E08.1-S08, CA07): the days left, told in the tone of an alert at 3 or fewer. */
export type FeedDue = { days: number; soon: boolean } | null;

/**
 * The days left of a card against the reader's own civil day (E08.1-T04, E18-Q12): a difference of civil dates, so that
 * no hour and no zone moves it; no deadline, or one already past on the reader's day, is no line of delay.
 */
export function feedDueOf(
  applicationsCloseOn: string | null,
  today: string,
): FeedDue {
  const days = recordDaysOf(applicationsCloseOn, today);
  return days.kind === "left"
    ? { days: days.days, soon: days.days <= FEED_SOON_DAYS }
    : null;
}

/**
 * The badge laid top left of the photo of an open card (D131 (3)): the days left when they are few, else « Nouvelle »
 * while the campaign is fresh, else none. A greyed card has its own (« Candidatures closes »), told by `closed`.
 */
export type FeedPhotoBadge =
  { kind: "closingSoon"; days: number } | { kind: "new" } | null;

/**
 * The badge of an open card: the delay first, when it is told in the tone of an alert; then the freshness, the civil
 * days from the day of publication to the reader's own day (no hour and no zone moves it). A day of publication after
 * the reader's day (the base is ahead of the reader's zone) is a campaign of today: fresh.
 */
export function feedPhotoBadgeOf(
  due: FeedDue,
  publishedOn: string,
  today: string,
): FeedPhotoBadge {
  if (due !== null && due.soon) {
    return { kind: "closingSoon", days: due.days };
  }
  return civilDaysBetween(publishedOn, today) <= FEED_NEW_DAYS
    ? { kind: "new" }
    : null;
}

/** A series of the charter's data (`--color-data-1` to `-3`): a hue of the ground of a card without a photo. */
export type FeedPhotoSeries = 1 | 2 | 3;

/** The two hues of the ground of a card without a photo: the glow from the top left, the one from the bottom right. */
export type FeedPhotoHues = { start: FeedPhotoSeries; end: FeedPhotoSeries };

/** Every pair of two distinct series, in a fixed order: the choices of a card (D131 (4)). */
const FEED_PHOTO_HUES: readonly FeedPhotoHues[] = [
  { start: 1, end: 2 },
  { start: 1, end: 3 },
  { start: 2, end: 1 },
  { start: 2, end: 3 },
  { start: 3, end: 1 },
  { start: 3, end: 2 },
];

/**
 * The hues of a card without a photo, chosen from its identifier alone (D131 (4)): the same campaign has the same ground
 * at every reading, on every screen (the feed, the brand's preview), and neighbours rarely share one. A sum of the
 * character codes weighted by their rank: stable, cheap, no randomness.
 */
export function feedPhotoHuesOf(id: string): FeedPhotoHues {
  let sum = 0;
  for (let index = 0; index < id.length; index += 1) {
    sum += id.charCodeAt(index) * (index + 1);
  }
  // the list is not empty: the modulo always lands on a pair
  return FEED_PHOTO_HUES[sum % FEED_PHOTO_HUES.length] ?? { start: 1, end: 2 };
}

/**
 * A card of the feed as the screen draws it: its identifier, whether it is greyed (RG26), its model, its delay, the
 * badge of its photo and the hues of its ground without a photo (D131).
 */
export type FeedCardView = {
  id: string;
  /** Applications closed within the last days (RG26): greyed, no way in, its state in words. */
  closed: boolean;
  card: FeedCardModel;
  due: FeedDue;
  photoBadge: FeedPhotoBadge;
  photoHues: FeedPhotoHues;
};

/**
 * The card of the feed from the answer alone (RG15 as RUG-00 amends it): nothing added, no figure, no counter. The day
 * of publication only decides the badge « Nouvelle »: it is never written (RG15 as RUG-00 amends it).
 */
export function feedCardViewOf(
  card: OpenCampaignCard,
  labels: PreviewLabels,
  cardLabels: FeedCardLabels,
  today: string,
): FeedCardView {
  const due = card.applicationsClosed
    ? null
    : feedDueOf(card.campaign.applicationsCloseOn, today);
  return {
    id: card.id,
    closed: card.applicationsClosed,
    card: feedCardOf(card.campaign, card.brand, labels, cardLabels),
    due,
    photoBadge: card.applicationsClosed
      ? null
      : feedPhotoBadgeOf(due, card.publishedOn, today),
    photoHues: feedPhotoHuesOf(card.id),
  };
}

/** The sorts the control offers, in order (RG33): exactly two. */
export const FEED_SORTS: readonly OpenCampaignSort[] = ["recent", "deadline"];

/** The sort a value of the control names; the default when it names none (a value is never trusted). */
export function sortOf(value: string): OpenCampaignSort {
  return FEED_SORTS.find((sort) => sort === value) ?? DEFAULT_FEED_SORT;
}
