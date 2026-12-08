// The feed of open campaigns of a creator (docs/mvp/11 RG15, RG26, RG33 to RG36; 17 §5.5; D11, D46, D48, D78;
// jalons/l3d, commit 04), pure: the answer of `GET /v1/open-campaigns` in, the state of the screen and the
// view of each card out (C48, RUG-08). The answer is the ONLY input: a card shows exactly what the contract gives it
// (RG15 as RUG-00 amends it, D98; RG25), and no amount, range, currency, net, count of applications or of views, nor contact of the
// brand exists in it, so none is built here (CLAUDE.md §2, D46, D48, D78). The nature of the consideration is
// followed by the notice of the answer, never by a figure. The order is the API's (RG33, D11): nothing here
// ranks, filters or counts. A card whose applications are closed has no way in (RG26, CA9). Every word comes from
// `labels` (the translation files), a code without a label shows as itself.
import type {
  OpenCampaignCard,
  OpenCampaignCardBrand,
  OpenCampaignCardCampaign,
  OpenCampaignSort,
  OpenCampaignsResponse,
} from "@influx/contracts/open-campaigns";
import type { PreviewLabels } from "./campaign-preview-view";
import { recordDaysOf } from "./campaign-record-view";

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

/** The cards a page adds to those already shown: a card already seen is ignored, the order is kept (L3D-A §4). */
export function mergeCards(
  seen: readonly OpenCampaignCard[],
  incoming: readonly OpenCampaignCard[],
): OpenCampaignCard[] {
  const ids = new Set(seen.map((card) => card.id));
  const added: OpenCampaignCard[] = [];
  for (const card of incoming) {
    if (!ids.has(card.id)) {
      ids.add(card.id);
      added.push(card);
    }
  }
  return [...seen, ...added];
}

/** What "Voir la suite" is doing. */
export type MoreState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "failed"; failure: FeedFailure; retryAfterSeconds: number | null };

/** The state of the screen: loading, unreadable, or a page of cards with what follows. */
export type FeedState =
  | { phase: "loading"; sort: OpenCampaignSort }
  | {
      phase: "failed";
      sort: OpenCampaignSort;
      failure: FeedFailure;
      retryAfterSeconds: number | null;
    }
  | {
      phase: "ready";
      sort: OpenCampaignSort;
      items: readonly OpenCampaignCard[];
      /** Every card of the feed, the greyed ones included (RG35). */
      total: number;
      /** The rank of the page "Voir la suite" asks, null at the end and at the cap (RG36). */
      nextPage: number | null;
      /** The cap hides cards: said, never a silent end (RG21). */
      capReached: boolean;
      more: MoreState;
    };

export type FeedAction =
  | { type: "load"; sort: OpenCampaignSort }
  | {
      type: "first";
      sort: OpenCampaignSort;
      response: OpenCampaignsResponse;
    }
  | { type: "first-failed"; sort: OpenCampaignSort; refusal: FeedRefusal }
  | { type: "more" }
  | {
      type: "page";
      sort: OpenCampaignSort;
      response: OpenCampaignsResponse;
    }
  | {
      type: "more-failed";
      sort: OpenCampaignSort;
      page: number;
      refusal: FeedRefusal;
    };

export function initialFeedState(
  sort: OpenCampaignSort = DEFAULT_FEED_SORT,
): FeedState {
  return { phase: "loading", sort };
}

function failureOf(refusal: FeedRefusal): {
  failure: FeedFailure;
  retryAfterSeconds: number | null;
} {
  return {
    failure: feedFailureOf(refusal),
    retryAfterSeconds: refusal.retryAfterSeconds ?? null,
  };
}

/**
 * The state after an event. An answer for another sort than the one shown, or for a page that is not the one
 * asked, is a late answer and changes nothing: a sort changed while a page loads never receives the old cards.
 */
export function feedReducer(state: FeedState, action: FeedAction): FeedState {
  switch (action.type) {
    case "load":
      return { phase: "loading", sort: action.sort };
    case "first":
      if (state.phase !== "loading" || state.sort !== action.sort) {
        return state;
      }
      return {
        phase: "ready",
        sort: action.sort,
        items: mergeCards([], action.response.items),
        total: action.response.total,
        nextPage: action.response.nextPage,
        capReached: action.response.capReached,
        more: { kind: "idle" },
      };
    case "first-failed":
      if (state.phase !== "loading" || state.sort !== action.sort) {
        return state;
      }
      return {
        phase: "failed",
        sort: action.sort,
        ...failureOf(action.refusal),
      };
    case "more":
      if (
        state.phase !== "ready" ||
        state.nextPage === null ||
        state.more.kind === "loading"
      ) {
        return state;
      }
      return { ...state, more: { kind: "loading" } };
    case "page":
      if (
        state.phase !== "ready" ||
        state.sort !== action.sort ||
        state.more.kind !== "loading" ||
        state.nextPage !== action.response.page
      ) {
        return state;
      }
      return {
        ...state,
        items: mergeCards(state.items, action.response.items),
        total: action.response.total,
        nextPage: action.response.nextPage,
        capReached: action.response.capReached,
        more: { kind: "idle" },
      };
    case "more-failed": {
      if (
        state.phase !== "ready" ||
        state.sort !== action.sort ||
        state.more.kind !== "loading" ||
        state.nextPage !== action.page
      ) {
        return state;
      }
      const { failure, retryAfterSeconds } = failureOf(action.refusal);
      // Beyond the cap: the end of the feed, said as such, never a failure to retry (RG21, CA18).
      return failure === "page_cap"
        ? {
            ...state,
            nextPage: null,
            capReached: true,
            more: { kind: "idle" },
          }
        : { ...state, more: { kind: "failed", failure, retryAfterSeconds } };
    }
  }
}

function listText(items: readonly string[], separator: string): string | null {
  return items.length === 0 ? null : items.join(separator);
}

/**
 * What the card C48 draws of a campaign (11 RG15 as RUG-00 amends it, D98; RUG-A §4): the title, the brand (its name,
 * whether it has a logo, its badge « Marque vérifiée » WITH its date, 06 RG53, S-2), the deadline, the deliverables
 * with the nature of the consideration and « À négocier avec votre commercial » on the same line, the audience
 * countries and the topics. Nothing else: no size, no sector, no period, no date of publication, no amount, no
 * counter (RG25, D48, D78). `brand` null (a profile not published, 06 RG73): no name is rebuilt, the card has none.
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
  /** The deliverables and the nature of the consideration, on the line the notice ends; null without either. */
  work: string | null;
  /** « À négocier avec votre commercial » (D78): on every card, at the end of the line of the work. */
  notice: string;
  /** The audience countries, written by the line of the screen; null without any. */
  countries: string | null;
  topics: string | null;
};

/** The separator of the facts of one line of meta. */
const META_JOIN = " · ";

/**
 * The card of a campaign from the creator's own answer alone (the card of the feed, the creator view of the brand's
 * review: one source, RG102), every value written by `labels`, nothing added and nothing computed.
 */
export function feedCardOf(
  campaign: OpenCampaignCardCampaign,
  brand: OpenCampaignCardBrand | null,
  labels: PreviewLabels,
  countriesLine: (countries: string) => string,
): FeedCardModel {
  const work: string[] = [
    ...(campaign.deliverables.length === 0
      ? []
      : [
          campaign.deliverables
            .map((line) =>
              labels.deliverable(
                line.quantity,
                labels.option("reference.network", line.networkCode),
                labels.option("reference.format", line.formatCode),
              ),
            )
            .join(JOIN),
        ]),
    ...(campaign.remunerationKind === null
      ? []
      : [labels.nature(campaign.remunerationKind)]),
  ];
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
    work: work.length === 0 ? null : work.join(META_JOIN),
    notice: labels.notice,
    countries: countries === null ? null : countriesLine(countries),
    topics,
  };
}

/** The deadline of an open card as a delay (E08.1-S08, CA07): the days left, told in the tone of an alert under 3. */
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
  return days.kind === "left" ? { days: days.days, soon: days.urgent } : null;
}

/** A card of the feed as the screen draws it: its identifier, whether it is greyed (RG26), its model and its delay. */
export type FeedCardView = {
  id: string;
  /** Applications closed within the last days (RG26): greyed, no way in, its state in words. */
  closed: boolean;
  card: FeedCardModel;
  due: FeedDue;
};

/** The card of the feed from the answer alone (RG15 as RUG-00 amends it): nothing added, no figure, no counter. */
export function feedCardViewOf(
  card: OpenCampaignCard,
  labels: PreviewLabels,
  countriesLine: (countries: string) => string,
  today: string,
): FeedCardView {
  return {
    id: card.id,
    closed: card.applicationsClosed,
    card: feedCardOf(card.campaign, card.brand, labels, countriesLine),
    due: card.applicationsClosed
      ? null
      : feedDueOf(card.campaign.applicationsCloseOn, today),
  };
}

/** The sorts the control offers, in order (RG33): exactly two. */
export const FEED_SORTS: readonly OpenCampaignSort[] = ["recent", "deadline"];

/** The sort a value of the control names; the default when it names none (a value is never trusted). */
export function sortOf(value: string): OpenCampaignSort {
  return FEED_SORTS.find((sort) => sort === value) ?? DEFAULT_FEED_SORT;
}
