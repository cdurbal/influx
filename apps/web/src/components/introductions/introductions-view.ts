// The view of the brand's introduction request (docs/mvp/10 RG52 to RG54; 13 RG14, RG15, RG67, RG70; 17 §4.5; D45,
// D46, D48, D78; jalons/l4b line 05): pure functions, outside the components (CLAUDE.md §5). They read what the API
// answered and say which variant of the action to draw, what is wrong with the pitch before it leaves, how a refusal
// is told and what the reference of a sent request reads. Nothing is decided here: the state of the pair, the cap, the
// campaign admitted and the CGU version in force are the base's; the length bounds are the contract's. No amount, no
// rate, no net estimate (D48, D78).
import type { CampaignListResponse } from "@influx/contracts/campaign";
import {
  INTRODUCTION_TEXT_ISSUE,
  PITCH_MIN_CHARACTERS,
  STALE_TERMS_ISSUE,
  type ContactRequestBody,
  type ContactRequestResponse,
  type CounterListResponse,
  type PairStateResponse,
} from "@influx/contracts/introductions";
import type { CurrentTermsResponse } from "@influx/contracts/terms";
import { countCharacters } from "@/components/member/ui/text-limits";

/**
 * The longest pitch the panel takes (D128: « 1 000 caractères au plus »), under the base's own bound
 * (`PITCH_MAX_CHARACTERS`): EC-L4B-05-2.
 */
export const REQUEST_PITCH_MAX = 1000;

/** The cap of the brand's active requests (P5), the one counter this screen reads. */
const ACTIVE_REQUESTS_CAP = "contact_request_max_active_per_advertiser";

/** What a read gives a screen: waiting, the value, or nothing to show. */
export type Load<T> =
  { phase: "loading" } | { phase: "ready"; value: T } | { phase: "failed" };

/** The variant of the action (RG53), with the one value each one names. */
export type RequestAction =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "available" }
  | { kind: "requested"; sentAt: string }
  | { kind: "open" }
  | { kind: "unpublished" }
  | { kind: "capped"; cap: number };

/** The P5 counter as the base counts it; null when it was not read. */
export function activeRequestsCapOf(
  counters: Load<CounterListResponse>,
): { used: number; cap: number } | null {
  if (counters.phase !== "ready") {
    return null;
  }
  const counter = counters.value.counters.find(
    (item) => item.capKey === ACTIVE_REQUESTS_CAP,
  );
  return counter === undefined
    ? null
    : { used: counter.used, cap: counter.cap };
}

/**
 * The variant to draw: the state of the pair as the API serves it; a pair still available while the brand's requests
 * already fill P5 is « capped ». A counter that could not be read hides nothing: the door counts at the sending.
 */
export function requestActionOf(
  pair: Load<PairStateResponse>,
  counters: Load<CounterListResponse>,
): RequestAction {
  if (pair.phase !== "ready") {
    return { kind: pair.phase };
  }
  const state = pair.value;
  switch (state.state) {
    case "brand_unpublished":
      return { kind: "unpublished" };
    case "open":
      return { kind: "open" };
    case "requested":
      return { kind: "requested", sentAt: state.sentAt };
    case "available": {
      const active = activeRequestsCapOf(counters);
      return active !== null && active.used >= active.cap
        ? { kind: "capped", cap: active.cap }
        : { kind: "available" };
    }
  }
}

/** What is wrong with the pitch before it leaves: nothing typed, or fewer characters than the base takes. */
export type PitchProblem = "empty" | "too_short";

export function pitchProblemOf(raw: string): PitchProblem | null {
  const count = countCharacters(raw.trim());
  if (count === 0) {
    return "empty";
  }
  return count < PITCH_MIN_CHARACTERS ? "too_short" : null;
}

/** How a refusal of the door is told: the CGU changed, the pitch refused, the profile gone, too fast, or anything else. */
export type RequestFailure =
  "stale_terms" | "too_short" | "unavailable" | "rate_limited" | "failed";

export function requestFailureOf(refusal: {
  code?: string;
  issues?: readonly string[];
}): RequestFailure {
  const issues = refusal.issues ?? [];
  switch (refusal.code) {
    case "conflict":
      return issues.includes(STALE_TERMS_ISSUE) ? "stale_terms" : "failed";
    case "terms_acceptance_required":
      return "stale_terms";
    case "validation_failed":
      return issues.includes(INTRODUCTION_TEXT_ISSUE) ? "too_short" : "failed";
    case "not_found":
      return "unavailable";
    case "rate_limited":
      return "rate_limited";
    default:
      return "failed";
  }
}

/** What the answer of the door says for the one alias of the panel. */
export type RequestOutcome =
  | { kind: "sent"; reference: string; signal: boolean }
  | { kind: "invited" }
  | { kind: "already_open" }
  | { kind: "unavailable" }
  | { kind: "capped" };

export function requestOutcomeOf(
  response: ContactRequestResponse,
  alias: string,
): RequestOutcome {
  const result = response.results.find(
    (item) => item.creatorAlias === alias,
  )?.result;
  switch (result?.state) {
    case "submitted":
      return {
        kind: "sent",
        reference: provisionalReferenceOf(result.introductionId),
        signal: response.signals.length > 0,
      };
    case "invited":
      return { kind: "invited" };
    case "open":
      return { kind: "already_open" };
    case "cap_reached":
      return { kind: "capped" };
    default:
      return { kind: "unavailable" };
  }
}

/**
 * The reference told at the sending: the first eight signs of the introduction's id, in capitals (EC-L4B-05-3). The
 * definitive reference is the base's, once the introduction opens.
 */
export function provisionalReferenceOf(introductionId: string): string {
  return introductionId.replaceAll("-", "").slice(0, 8).toUpperCase();
}

/** The campaigns a request may name: the brand's published ones, the only ones the door admits. */
export function requestCampaignsOf(
  list: CampaignListResponse,
): { id: string; title: string | null }[] {
  return list.campaigns
    .filter((campaign) => campaign.status === "published")
    .map((campaign) => ({ id: campaign.id, title: campaign.title }));
}

/** The body of the one `POST`: one alias, the trimmed pitch, no format (a brand offers none), the CGU version read. */
export function contactRequestBodyOf(
  alias: string,
  campaignId: string | null,
  pitch: string,
  termsVersionId: string,
): ContactRequestBody {
  return {
    creatorAliases: [alias],
    campaignId,
    pitch: pitch.trim(),
    formats: [],
    termsVersionId,
  };
}

/** A day written in the language of the screen (« 12 janvier 2027 »), in the browser's time zone unless given one. */
export function dayTextOf(
  iso: string,
  locale: string,
  timeZone?: string,
): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeZone,
  }).format(new Date(iso));
}

/** The version of the CGU and the day it took effect, as the consent box names them. */
export function termsLabelOf(
  terms: CurrentTermsResponse,
  locale: string,
  timeZone?: string,
): { version: string; date: string } {
  return {
    version: terms.versionLabel,
    date: dayTextOf(terms.effectiveFrom, locale, timeZone),
  };
}
