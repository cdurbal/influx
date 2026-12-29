// The view of « Mes candidatures » (docs/mvp/11 RG63, RG71 to RG81, CA63; 17 §5.7, C8; D45, D48, D78; jalons/l4b line 07;
// maquette mise-en-relation.js scrCandidatures, validated in F): pure functions, outside the components (CLAUDE.md §5).
// They read the introductions the API served to the creator and say which of the eight states of RG71 each application
// is in, which tab it belongs to, whether it is late (RG73), why it was refused or closed (a neutral cause, never the
// brand's decision: RG77, C(18)), what the withdrawal changes on the screen and how the counter reads. Nothing is
// decided here: the state, the reason and the cap are the base's. No amount, no rate, no net estimate (D48, D78).
import type { IntroductionCard } from "@influx/contracts/introductions";
import { provisionalReferenceOf } from "./introductions-view";

/** The eight states of RG71 (the draft has no introduction: RG52, EC-L4B-07-2). */
export const APPLICATION_STATES = [
  "draft",
  "sent",
  "in_review",
  "forwarded",
  "open",
  "rejected",
  "withdrawn",
  "closed",
] as const;
export type ApplicationState = (typeof APPLICATION_STATES)[number];

/** The two tabs: what still counts or lives, what is over. */
export type ApplicationTab = "active" | "done";

/**
 * The key of the label of a state (RG71, imposed): « Envoyée » and « En cours d'examen » are told the same (RG72), so
 * the creator cannot read the queue's mechanics as a silence.
 */
export function stateLabelKeyOf(
  state: ApplicationState,
): Exclude<ApplicationState, "in_review"> {
  return state === "in_review" ? "sent" : state;
}

/** The state of an application as the card says it; null for a card that is not a creator's application. */
export function applicationStateOf(
  card: IntroductionCard,
): ApplicationState | null {
  if (card.side !== "creator" || card.origin !== "creator_application") {
    return null;
  }
  switch (card.state) {
    case "pending":
      // `pending_review` and `in_review` are one state for the creator (RG72)
      return "sent";
    case "approved":
      return "forwarded";
    case "open":
      return "open";
    case "rejected":
      return "rejected";
    case "withdrawn":
      return "withdrawn";
    case "not_opened":
    case "closed":
    case "withdrawn_by_influx":
      return "closed";
  }
}

export function tabOf(state: ApplicationState): ApplicationTab {
  switch (state) {
    case "draft":
    case "sent":
    case "in_review":
    case "forwarded":
    case "open":
      return "active";
    default:
      return "done";
  }
}

/**
 * The applications that count in the cap of P1 (RG63): sent, in review or forwarded to the brand. A draft, an open
 * introduction and a finished application do not.
 */
export function countsInCap(state: ApplicationState): boolean {
  return state === "sent" || state === "in_review" || state === "forwarded";
}

/** The creator withdraws up to the opening of the introduction (RG76); after it, the conversation closes (Lot 4). */
export function isWithdrawable(state: ApplicationState): boolean {
  return state === "sent" || state === "in_review" || state === "forwarded";
}

const DAY_MS = 24 * 60 * 60 * 1000;

function isWeekend(date: Date): boolean {
  const day = date.getUTCDay();
  return day === 0 || day === 6;
}

/**
 * The end of the announced delay (RG73, D39): one business day after the sending, weekends skipped, in UTC. The public
 * holidays of the base's calendar are not known here: at worst the screen speaks a day early, with the same factual
 * sentence (EC-L4B-07-4).
 */
export function reviewDueOf(submittedAt: string): Date {
  let start = new Date(submittedAt);
  while (isWeekend(start)) {
    start = new Date(
      Date.UTC(
        start.getUTCFullYear(),
        start.getUTCMonth(),
        start.getUTCDate() + 1,
      ),
    );
  }
  let due = new Date(start.getTime() + DAY_MS);
  while (isWeekend(due)) {
    due = new Date(due.getTime() + DAY_MS);
  }
  return due;
}

/** A sent application the announced delay has passed (RG73). */
export function isLate(submittedAt: string | null, now: Date): boolean {
  return (
    submittedAt !== null && now.getTime() > reviewDueOf(submittedAt).getTime()
  );
}

/**
 * The motifs of a refusal the creator may fix and send again (04 §5.6, migrations 0401 and 0412): the five typed codes
 * whose cause is in the application itself. The base remains the judge at the new sending.
 */
const CORRECTABLE_REASONS = [
  "application_off_brief",
  "application_contact_details",
  "application_motive_insufficient",
  "application_formats_mismatch",
  "application_profile_outdated",
] as const;

/** The motifs a refusal is told with (RG71 state 6); any other code is told by the generic sentence. */
const REFUSAL_REASONS = [
  ...CORRECTABLE_REASONS,
  "application_audience_mismatch",
  "application_already_in_progress",
  "application_unlawful_content",
] as const;

/** The key of the motif of a refusal; `generic` for « autre », « non retenue » and any code the screen does not know. */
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

/** The neutral cause of a closure (RG77): the campaign, the deadline, or INFLUXX closing it without a follow-up. */
export type ClosureCause =
  "campaign_closed" | "deadline_passed" | "no_follow_up";

export function closureCauseOf(reasonCode: string | null): ClosureCause {
  switch (reasonCode) {
    case "campaign_closed":
      return "campaign_closed";
    case "application_deadline_passed":
      return "deadline_passed";
    default:
      return "no_follow_up";
  }
}

/** One line of the screen: an application with everything its card draws. */
export type ApplicationRow = {
  id: string;
  state: ApplicationState;
  tab: ApplicationTab;
  campaignId: string | null;
  campaignTitle: string | null;
  brandName: string | null;
  submittedAt: string | null;
  /** The announced delay has passed for a sent application (RG73). */
  late: boolean;
  /** The reference of an open introduction: the base's, else the provisional one the sending told. */
  reference: string | null;
  refusal: RefusalReason | null;
  /** A refused application the creator may fix and send again. */
  correctable: boolean;
  closure: ClosureCause | null;
  withdrawable: boolean;
  /** The application has a detail to read, the acceptance screen (L4D line 07): forwarded, or open (RG100 states 3 and 4). */
  detail: boolean;
  /** The day of a withdrawal made in this visit; the projection serves none for the others (EC-L4B-07-3). */
  withdrawnAt: string | null;
  /**
   * The day the campaign of a live application was modified after its publication (L4K modele §3, Q12): a sentence
   * of the line, never a field of the campaign. The withdrawal stays the only gesture.
   */
  campaignRevisedOn: string | null;
};

/** The reference of an introduction: the base's once open, the provisional one the sending told until then. */
function referenceOf(card: IntroductionCard): string {
  return card.reference ?? provisionalReferenceOf(card.introductionId);
}

export function rowOf(
  card: IntroductionCard,
  now: Date,
  withdrawnAt: string | null = null,
): ApplicationRow | null {
  const state = applicationStateOf(card);
  if (state === null) {
    return null;
  }
  return {
    id: card.introductionId,
    state,
    tab: tabOf(state),
    campaignId: card.campaignId,
    campaignTitle: card.campaignTitle,
    brandName: card.brandName,
    submittedAt: card.submittedAt,
    late: state === "sent" && isLate(card.submittedAt, now),
    reference: state === "open" ? referenceOf(card) : null,
    refusal: state === "rejected" ? refusalReasonOf(card.reasonCode) : null,
    correctable:
      state === "rejected" &&
      card.campaignId !== null &&
      isCorrectable(card.reasonCode),
    // a refusal of a party never reads its reason (RG88, RG100 state 6): it is a closure without a follow-up
    closure:
      state === "closed"
        ? card.state === "not_opened"
          ? "no_follow_up"
          : closureCauseOf(card.reasonCode)
        : null,
    withdrawable: isWithdrawable(state),
    detail: state === "forwarded" || state === "open",
    withdrawnAt: state === "withdrawn" ? withdrawnAt : null,
    campaignRevisedOn:
      isWithdrawable(state) || state === "open"
        ? (card.campaignRevisedOn ?? null)
        : null,
  };
}

/** Newest sending first; an application without a date goes last. */
function byRecency(a: ApplicationRow, b: ApplicationRow): number {
  const left = a.submittedAt === null ? 0 : Date.parse(a.submittedAt);
  const right = b.submittedAt === null ? 0 : Date.parse(b.submittedAt);
  return right - left;
}

/** The creator's applications among the introductions served, newest first; the others (proposals) are not drawn here. */
export function rowsOf(
  cards: readonly IntroductionCard[],
  now: Date,
  withdrawnAt: Readonly<Record<string, string>> = {},
): ApplicationRow[] {
  return cards
    .flatMap((card) => {
      const row = rowOf(card, now, withdrawnAt[card.introductionId] ?? null);
      return row === null ? [] : [row];
    })
    .sort(byRecency);
}

/** The rows of a tab. */
export function rowsOfTab(
  rows: readonly ApplicationRow[],
  tab: ApplicationTab,
): ApplicationRow[] {
  return rows.filter((row) => row.tab === tab);
}

/** What the cards become once one is withdrawn: its state only; nothing is deleted (RG79, RG81). */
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

/** How a refusal of the withdrawal is told: the application is no longer withdrawable (or unknown), or anything else. */
export type WithdrawalFailure = "gone" | "failed";

export function withdrawalFailureOf(refusal: {
  code?: string;
}): WithdrawalFailure {
  return refusal.code === "not_found" ? "gone" : "failed";
}

/** The counter of the active applications as the base counts it (RG63). */
export type ActiveCounter = { used: number; cap: number };

/** The place a withdrawal frees at once, before the base's answer is read again (RG76: « immédiat »). */
export function counterAfterWithdrawal(
  counter: ActiveCounter | null,
  state: ApplicationState,
): ActiveCounter | null {
  if (counter === null || !countsInCap(state)) {
    return counter;
  }
  return { used: Math.max(0, counter.used - 1), cap: counter.cap };
}

/** The cap is reached: the screen says so and points to the way out (RG63). */
export function isCapReached(counter: ActiveCounter | null): boolean {
  return counter !== null && counter.cap > 0 && counter.used >= counter.cap;
}

/** The share of the bar that is filled, on a scale of 0 to 100. */
export function meterPercentOf(counter: ActiveCounter): number {
  if (counter.cap <= 0) {
    return 0;
  }
  return Math.min(100, Math.round((counter.used / counter.cap) * 100));
}

/** What a translation function of the screen looks like to this file: a key of `introductions.applications` and its values. */
export type Translate = (
  key: string,
  values?: Record<string, string | number>,
) => string;

/**
 * The sentence of a state, the imposed text of RG71: the same for « envoyée » and « en cours d'examen » (RG72), the
 * factual late text once the delay has passed (RG73), a motif or a neutral cause for a refusal or a closure (RG77),
 * never a word that puts the decision on the brand (C(18)).
 */
export function stateTextOf(
  row: ApplicationRow,
  translate: Translate,
  day: (iso: string) => string,
): string {
  switch (row.state) {
    case "draft":
      return translate("state.draft");
    case "sent":
    case "in_review":
      return translate(row.late ? "state.late" : "state.sent");
    case "forwarded":
      return translate("state.forwarded");
    case "open":
      return translate("state.open", { reference: row.reference ?? "" });
    case "rejected":
      return translate("state.rejected", {
        reason: translate(`reason.${row.refusal ?? "generic"}`),
      });
    case "withdrawn":
      return row.withdrawnAt === null
        ? translate("state.withdrawn")
        : translate("state.withdrawnOn", { date: day(row.withdrawnAt) });
    case "closed":
      // a refusal of a party and a silence read RG88's sentence and nothing else; only a cause that is objective and
      // public (the campaign, the deadline: RG95) says why, for it tells nothing of the other party (archives/jalons/l4d line fix-3)
      if (
        row.closure === "campaign_closed" ||
        row.closure === "deadline_passed"
      ) {
        return translate("state.closed", {
          cause: translate(`cause.${row.closure}`),
        });
      }
      return translate("state.closedNeutral");
  }
}
