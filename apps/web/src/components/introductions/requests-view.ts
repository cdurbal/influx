// The view of « Demandes » (docs/mvp/13 RG83, RG85, RG100, RG101, RG111; 17 §4.6, M6; 03 C(18); D45, D46, D48, D78;
// jalons/l4b line 08; maquette mise-en-relation.js scrDemandes, validated in F): pure functions, outside the components
// (CLAUDE.md §5). They read the introductions the API served to the brand and keep the ones it opened itself, say which
// of the eight states of RG100 each is in (the first two told alike, RG101), why INFLUXX did not forward one (the typed
// reason of list A, to its initiator only, never put on the creator: RG85), what the withdrawal changes on the screen,
// which filters apply and how the counter reads. Nothing is decided here: the state, the reason and the cap are the
// base's. No amount, no rate, no net estimate (D48, D78); the creator is the alias alone (D45).
import type {
  CounterListResponse,
  IntroductionCard,
} from "@influx/contracts/introductions";
import {
  isLate,
  type ActiveCounter,
  type Translate,
} from "./applications-view";
import {
  activeRequestsCapOf,
  provisionalReferenceOf,
} from "./introductions-view";

/** The eight states of RG100 as a brand tells them: 1 and 2 are one, the queue's mechanics are not shown (RG101). */
export const REQUEST_STATES = [
  "review",
  "validated",
  "open",
  "refused",
  "declined",
  "withdrawn",
  "closed",
] as const;
export type RequestState = (typeof REQUEST_STATES)[number];

/**
 * The state of a card as the brand reads it. Only what the brand opened itself is a request: a card of another origin
 * (an invitation to answer, a proposal of INFLUXX, an application it received) is the lines of L4D, never drawn here, so
 * that no row of which the brand is not the initiator shows before `approved` (03 C(18)).
 */
export function requestStateOf(card: IntroductionCard): RequestState | null {
  if (card.side !== "advertiser" || card.origin !== "brand_contact_request") {
    return null;
  }
  switch (card.state) {
    case "pending":
      return "review";
    case "approved":
      return "validated";
    case "open":
      return "open";
    case "rejected":
      return "refused";
    case "not_opened":
      return "declined";
    case "withdrawn":
      return "withdrawn";
    case "withdrawn_by_influx":
    case "closed":
      return "closed";
  }
}

/** A brand withdraws up to the opening (RG63, RG76): while the request is in review or validated. */
export function isWithdrawable(state: RequestState): boolean {
  return state === "review" || state === "validated";
}

/** The requests that count in the cap of P5: those still waiting for an answer, not an open one nor a finished one. */
export function countsInCap(state: RequestState): boolean {
  return isWithdrawable(state);
}

/**
 * The typed reasons of a refusal (13 RG83, list A): each one has the sentence the brand is sent. `budget_mismatch` is
 * inactive in the base while D78 holds (0401, EC-L4A-01-2) and is told like any code the screen does not know.
 */
const REFUSAL_REASONS = [
  "off_brief",
  "motive_insufficient",
  "contact_details_in_text",
  "campaign_closed",
  "creator_unavailable",
  "duplicate",
  "account_unavailable",
] as const;

/** The motifs a brand may fix and ask again with (13 RG83, « corrigible »). */
const CORRECTABLE_REASONS = [
  "off_brief",
  "motive_insufficient",
  "contact_details_in_text",
  "campaign_closed",
] as const;

/** The key of the sentence of a refusal; `generic` for « autre », the suspected circumvention (a neutral message) and any unknown code. */
export type RefusalReason = (typeof REFUSAL_REASONS)[number] | "generic";

function isRefusalReason(
  code: string | null,
): code is (typeof REFUSAL_REASONS)[number] {
  return REFUSAL_REASONS.some((reason) => reason === code);
}

export function refusalReasonOf(reasonCode: string | null): RefusalReason {
  return isRefusalReason(reasonCode) ? reasonCode : "generic";
}

export function isCorrectable(reasonCode: string | null): boolean {
  return CORRECTABLE_REASONS.some((reason) => reason === reasonCode);
}

/** One line of the screen: a request with everything its card draws. */
export type RequestRow = {
  id: string;
  state: RequestState;
  /** The alias of the creator, the only reference a brand holds (D45); null once erased. */
  alias: string | null;
  campaignId: string | null;
  campaignTitle: string | null;
  submittedAt: string | null;
  /** The brand's own acceptance, told while the request waits for the creator. */
  acceptedAt: string | null;
  /** The announced delay has passed for a request still in review (RG111): said on the screen only. */
  late: boolean;
  /** The reference of an open introduction: the base's, else the provisional one the sending told. */
  reference: string | null;
  refusal: RefusalReason | null;
  /** A refusal the brand may fix and ask again after. */
  correctable: boolean;
  withdrawable: boolean;
  /** The request has a detail to read, the acceptance screen (L4D line 07): validated, or open (RG100 states 3 and 4). */
  detail: boolean;
  /** The day of a withdrawal made in this visit; the projection serves none for the others (EC-L4B-07-3). */
  withdrawnAt: string | null;
};

/** The states that lead to the detail of the introduction: the invitation at state 3, the open introduction at state 4. */
export function hasDetail(state: RequestState): boolean {
  return state === "validated" || state === "open";
}

export function rowOf(
  card: IntroductionCard,
  now: Date,
  withdrawnAt: string | null = null,
): RequestRow | null {
  const state = requestStateOf(card);
  if (state === null) {
    return null;
  }
  return {
    id: card.introductionId,
    state,
    alias: card.creatorAlias,
    campaignId: card.campaignId,
    campaignTitle: card.campaignTitle,
    submittedAt: card.submittedAt,
    acceptedAt: card.acceptedAt,
    late: state === "review" && isLate(card.submittedAt, now),
    reference:
      state === "open"
        ? (card.reference ?? provisionalReferenceOf(card.introductionId))
        : null,
    refusal: state === "refused" ? refusalReasonOf(card.reasonCode) : null,
    correctable: state === "refused" && isCorrectable(card.reasonCode),
    withdrawable: isWithdrawable(state),
    detail: hasDetail(state),
    withdrawnAt: state === "withdrawn" ? withdrawnAt : null,
  };
}

/** Newest sending first; a request without a date goes last. */
function byRecency(a: RequestRow, b: RequestRow): number {
  const left = a.submittedAt === null ? 0 : Date.parse(a.submittedAt);
  const right = b.submittedAt === null ? 0 : Date.parse(b.submittedAt);
  return right - left;
}

/** The brand's own requests among the introductions served, newest first. */
export function rowsOf(
  cards: readonly IntroductionCard[],
  now: Date,
  withdrawnAt: Readonly<Record<string, string>> = {},
): RequestRow[] {
  return cards
    .flatMap((card) => {
      const row = rowOf(card, now, withdrawnAt[card.introductionId] ?? null);
      return row === null ? [] : [row];
    })
    .sort(byRecency);
}

/** What the cards become once one is withdrawn: its state only; nothing is deleted. */
export function withdrawnCardsOf(
  cards: readonly IntroductionCard[],
  introductionId: string,
): IntroductionCard[] {
  return cards.map((card) =>
    card.introductionId === introductionId
      ? { ...card, state: "withdrawn" }
      : card,
  );
}

/** The state filter: all, what waits, what is open, what is over. */
export const STATUS_FILTERS = ["all", "waiting", "open", "over"] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];

export function isStatusFilter(value: string): value is StatusFilter {
  return STATUS_FILTERS.some((filter) => filter === value);
}

/** The campaign filter: every campaign, one campaign by its identifier, or the requests made outside a campaign. */
export const ALL_CAMPAIGNS = "all";
export const NO_CAMPAIGN = "none";

/** The campaigns the requests name, once each, by title; the ones without a title come after. */
export function campaignOptionsOf(
  rows: readonly RequestRow[],
): { id: string; title: string | null }[] {
  const seen = new Map<string, string | null>();
  for (const row of rows) {
    if (row.campaignId !== null && !seen.has(row.campaignId)) {
      seen.set(row.campaignId, row.campaignTitle);
    }
  }
  return [...seen.entries()]
    .map(([id, title]) => ({ id, title }))
    .sort((a, b) =>
      a.title === null || b.title === null
        ? Number(a.title === null) - Number(b.title === null)
        : a.title.localeCompare(b.title),
    );
}

/** Whether the requests include one made outside any campaign. */
export function hasNoCampaign(rows: readonly RequestRow[]): boolean {
  return rows.some((row) => row.campaignId === null);
}

function matchesStatus(state: RequestState, filter: StatusFilter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "waiting":
      return state === "review" || state === "validated";
    case "open":
      return state === "open";
    case "over":
      return (
        state === "refused" ||
        state === "declined" ||
        state === "withdrawn" ||
        state === "closed"
      );
  }
}

/** The rows the two filters leave, in the order they were given. */
export function filteredRowsOf(
  rows: readonly RequestRow[],
  status: StatusFilter,
  campaign: string,
): RequestRow[] {
  return rows.filter((row) => {
    if (!matchesStatus(row.state, status)) {
      return false;
    }
    if (campaign === ALL_CAMPAIGNS) {
      return true;
    }
    return campaign === NO_CAMPAIGN
      ? row.campaignId === null
      : row.campaignId === campaign;
  });
}

/** The counter of P5 as the base counts it; null when it could not be read. */
export function requestsCounterOf(
  counters: CounterListResponse | null,
): ActiveCounter | null {
  return counters === null
    ? null
    : activeRequestsCapOf({ phase: "ready", value: counters });
}

/** The place a withdrawal frees at once, before the base's answer is read again. */
export function counterAfterWithdrawal(
  counter: ActiveCounter | null,
  state: RequestState,
): ActiveCounter | null {
  if (counter === null || !countsInCap(state)) {
    return counter;
  }
  return { used: Math.max(0, counter.used - 1), cap: counter.cap };
}

/**
 * The sentence of a state, the imposed text of RG100: the same for « en attente » and « en cours d'examen » (RG101), the
 * factual late text once the delay has passed (RG111), the typed reason of INFLUXX for a refusal, a neutral message
 * for a refusal of a party and for a closure, never a word that puts a decision on the creator (RG85, C(18)).
 */
export function stateTextOf(
  row: RequestRow,
  translate: Translate,
  day: (iso: string) => string,
): string {
  switch (row.state) {
    case "review":
      return translate(row.late ? "state.late" : "state.review");
    case "validated":
      return translate("state.validated");
    case "open":
      return translate("state.open", { reference: row.reference ?? "" });
    case "refused":
      return translate("state.refused", {
        reason: translate(`reason.${row.refusal ?? "generic"}`),
      });
    case "declined":
      return translate("state.declined");
    case "withdrawn":
      return row.withdrawnAt === null
        ? translate("state.withdrawn")
        : translate("state.withdrawnOn", { date: day(row.withdrawnAt) });
    case "closed":
      return translate("state.closed");
  }
}
