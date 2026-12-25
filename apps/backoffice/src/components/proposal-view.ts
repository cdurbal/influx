// The pure parts of the INFLUXX proposal screen (docs/mvp/13 RG52 to RG60; 17b §3.2; archives/jalons/l4e/modele.md §6, §7;
// L4E-05): who is picked and how many (the cap is the base's, read in the context), the state of the bar, the words
// of the reason's counter, the body of the one request, the report of what left and what did not (the words of the
// causes are the API's, RG60), and the sentence of a refused send. No rule is decided here: the caps, the causes and
// the reason's bounds are the base's and the API's; the screen only counts what it draws and words what it is told.
// No amount, no rate and no tariff anywhere (D48, D78); a block is never motivated nor attributed (04 §5.6).
import {
  PROPOSAL_BATCH_CAP_ISSUE,
  PROPOSAL_REASON_MAX_LENGTH,
  PROPOSAL_REASON_MIN_LENGTH,
  type CreateProposalRequest,
  type CreateProposalResponse,
  type ProposalContextResponse,
} from "@influx/contracts/backoffice-proposals";
import { messages } from "@/messages/fr";

const p = messages.identifiedSearch.proposal;

/** A creator picked for the proposal: the alias is the name the panel lists (never the real name, D45). */
export type Picked = { accountId: string; alias: string };

/** What the selection needs to know of a card: who it is and whether it can be ticked. */
export type Pickable = Picked & { selectable: boolean };

// --- The selection -----------------------------------------------------------------------------------------

export function isPicked(
  selection: readonly Picked[],
  accountId: string,
): boolean {
  return selection.some((picked) => picked.accountId === accountId);
}

/** One box: ticked, it is added when the cap leaves room; ticked again, it is taken away. */
export function toggledSelection(
  selection: readonly Picked[],
  pick: Picked,
  cap: number,
): Picked[] {
  if (isPicked(selection, pick.accountId)) {
    return removedFromSelection(selection, pick.accountId);
  }
  return selection.length >= cap
    ? [...selection]
    : [...selection, { accountId: pick.accountId, alias: pick.alias }];
}

export function removedFromSelection(
  selection: readonly Picked[],
  accountId: string,
): Picked[] {
  return selection.filter((picked) => picked.accountId !== accountId);
}

/** « Tout » on the page shown: the creators that can be ticked, up to the cap; `cut` when the cap left some out. */
export function withPage(
  selection: readonly Picked[],
  cards: readonly Pickable[],
  cap: number,
): { selection: Picked[]; cut: boolean } {
  const next = [...selection];
  let cut = false;
  for (const card of cards) {
    if (!card.selectable || isPicked(next, card.accountId)) {
      continue;
    }
    if (next.length >= cap) {
      cut = true;
      continue;
    }
    next.push({ accountId: card.accountId, alias: card.alias });
  }
  return { selection: next, cut };
}

/** « Tout » unticked: the creators of this page leave the selection, those of other pages stay. */
export function withoutPage(
  selection: readonly Picked[],
  cards: readonly Pickable[],
): Picked[] {
  const onPage = new Set(cards.map((card) => card.accountId));
  return selection.filter((picked) => !onPage.has(picked.accountId));
}

/** The box « tout »: none, some or all of the creators that can be ticked on the page are in the selection. */
export type PageBoxState = "none" | "some" | "all" | "nothing";

export function pageBoxState(
  selection: readonly Picked[],
  cards: readonly Pickable[],
): PageBoxState {
  const tickable = cards.filter((card) => card.selectable);
  if (tickable.length === 0) {
    return "nothing";
  }
  const ticked = tickable.filter((card) => isPicked(selection, card.accountId));
  if (ticked.length === 0) {
    return "none";
  }
  return ticked.length === tickable.length ? "all" : "some";
}

// --- The bar -----------------------------------------------------------------------------------------------

export type BarView = {
  /** « 3 créateurs sélectionnés » or « Aucun créateur sélectionné ». */
  countWords: string;
  /** Said once the cap is reached, in words (never by a colour alone). */
  capWords: string | null;
  /** The button's name: the campaign's title and the count. */
  launchLabel: string;
  /** Why the button is off, written beside it; null when it is open. */
  offReason: string | null;
};

function statusWords(status: string): string {
  return p.bar.statuses[status] ?? status;
}

/** The sentence of a campaign that is not published, with its state in words (RG52): the gesture stays, off, and says why. */
export function notPublishedWords(status: string): string {
  return p.bar.notPublished(statusWords(status));
}

/** The sentence of a context that closes the gesture (RG52, CA32): the reason is written, never only a grey button. */
export function disabledWords(context: ProposalContextResponse): string | null {
  switch (context.disabledReason) {
    case null:
      return null;
    case "campaign_not_published":
      return p.bar.notPublished(statusWords(context.campaign.status));
    case "brand_held":
      return p.bar.brandHeld;
    case "daily_cap_reached":
      return p.bar.dailyCap(context.caps.perDay);
  }
}

export function barOf(
  context: ProposalContextResponse,
  selection: readonly Picked[],
): BarView {
  const count = selection.length;
  const title =
    context.campaign.title.trim() === ""
      ? p.bar.untitled
      : context.campaign.title;
  return {
    countWords: count === 0 ? p.bar.none : p.bar.count(count),
    capWords:
      count >= context.caps.perBatch
        ? p.bar.capReached(context.caps.perBatch)
        : null,
    launchLabel: p.bar.launch(title, count),
    offReason: disabledWords(context) ?? (count === 0 ? p.bar.selectOne : null),
  };
}

// --- The reason --------------------------------------------------------------------------------------------

/** The reason's length as the base counts it: the trimmed text. */
export function reasonLength(text: string): number {
  return text.trim().length;
}

export type ReasonProblem = "short" | "long";

/** 10 to 1 000 characters; the server judges the same and has the last word (RG56). */
export function reasonProblemOf(text: string): ReasonProblem | null {
  const length = reasonLength(text);
  if (length < PROPOSAL_REASON_MIN_LENGTH) {
    return "short";
  }
  return length > PROPOSAL_REASON_MAX_LENGTH ? "long" : null;
}

/** The counter under the reason: always written, so that the colour never carries it alone. */
export function reasonCounterWords(text: string): string {
  const length = reasonLength(text);
  return length > PROPOSAL_REASON_MAX_LENGTH
    ? p.panel.reasonTooLong(PROPOSAL_REASON_MAX_LENGTH, length)
    : p.panel.reasonCount(PROPOSAL_REASON_MIN_LENGTH, length);
}

/** What the reason lacks to reach the minimum, written; null when nothing lacks. */
export function reasonMissingWords(text: string): string | null {
  const missing = PROPOSAL_REASON_MIN_LENGTH - reasonLength(text);
  return missing > 0
    ? p.panel.reasonMissing(PROPOSAL_REASON_MIN_LENGTH, missing)
    : null;
}

/**
 * The counter as it is drawn: in error (icon and sentence, never the colour alone) when the reason is too long, or
 * too short once a send was tried; else the plain count (17b §3.2).
 */
export function reasonCounterView(
  text: string,
  attempted: boolean,
): { tone: "error" | "muted"; words: string } {
  if (reasonProblemOf(text) === "long") {
    return { tone: "error", words: reasonCounterWords(text) };
  }
  const missing = attempted ? reasonMissingWords(text) : null;
  return missing === null
    ? { tone: "muted", words: reasonCounterWords(text) }
    : { tone: "error", words: missing };
}

/** The names the panel lists before folding the rest: beyond it the reason and the send would leave the screen. */
export const PROPOSAL_VISIBLE_NAMES = 5;

/** The names shown, then those folded under « Voir les N autres » (the order of the selection kept). */
export function foldedNames<Item>(
  items: readonly Item[],
  visible: number = PROPOSAL_VISIBLE_NAMES,
): { shown: Item[]; folded: Item[] } {
  return { shown: items.slice(0, visible), folded: items.slice(visible) };
}

/** A creator's own reason: empty keeps the common one; else the same bounds. */
export function personalProblemOf(text: string): boolean {
  return text.trim() !== "" && reasonProblemOf(text) !== null;
}

/** The panel can send: a reason in bounds, each own reason empty or in bounds, at least one creator. */
export function canSend(
  selection: readonly Picked[],
  reason: string,
  personal: Readonly<Record<string, string>>,
): boolean {
  return (
    selection.length > 0 &&
    reasonProblemOf(reason) === null &&
    selection.every(
      (picked) => !personalProblemOf(personal[picked.accountId] ?? ""),
    )
  );
}

/** The closed body of the one request: the own reasons only for the creators still selected, and only the written ones. */
export function requestOf(
  campaignId: string,
  selection: readonly Picked[],
  reason: string,
  personal: Readonly<Record<string, string>>,
): CreateProposalRequest {
  const own: Record<string, string> = {};
  for (const picked of selection) {
    const text = (personal[picked.accountId] ?? "").trim();
    if (text !== "") {
      own[picked.accountId] = text;
    }
  }
  return {
    campaignId,
    creatorIds: selection.map((picked) => picked.accountId),
    reason: reason.trim(),
    ...(Object.keys(own).length === 0 ? {} : { personalReasons: own }),
  };
}

/** What the send will do given the day's cap: the base judges (RG53), the screen only tells the truth of the preview. */
export type SendOutlook = {
  /** At most the proposals still allowed today. */
  willCreate: number;
  /** At least how many are left out by the day's cap (another cause of RG60 may leave out more). */
  atLeastSkipped: number;
};

export function sendOutlook(
  count: number,
  remainingToday: number,
): SendOutlook {
  const room = Math.max(0, remainingToday);
  return {
    willCreate: Math.min(count, room),
    atLeastSkipped: Math.max(0, count - room),
  };
}

/** The warning of a selection beyond the day's cap (EC-L4E-U-1), or null; the last of the list are the ones left out. */
export function dayCapWarning(
  count: number,
  remainingToday: number,
): string | null {
  const outlook = sendOutlook(count, remainingToday);
  return outlook.atLeastSkipped === 0
    ? null
    : p.panel.dayCapWarning(
        Math.max(0, remainingToday),
        outlook.atLeastSkipped,
      );
}

// --- Removing one creator in the panel ---------------------------------------------------------------------

/** Where the focus goes once a creator is removed: the next one, else the previous, else null (the list's title). */
export function focusAfterRemoval(
  selection: readonly Picked[],
  accountId: string,
): string | null {
  const at = selection.findIndex((picked) => picked.accountId === accountId);
  if (at === -1) {
    return null;
  }
  return selection[at + 1]?.accountId ?? selection[at - 1]?.accountId ?? null;
}

// --- The replayable creators that stay ticked ---------------------------------------------------------------

/**
 * The creators left out for a replayable cause stay ticked (EC-L4E-U-2): matched by alias against the selection copied
 * at the send. An alias that is absent, or that does not figure exactly once in that copy, is not kept.
 */
export function replayableKept(
  sent: readonly Picked[],
  failures: CreateProposalResponse["failures"],
): Picked[] {
  const kept = new Set<string>();
  for (const failure of failures) {
    if (!failure.replayable || failure.alias === null) {
      continue;
    }
    const matches = sent.filter((picked) => picked.alias === failure.alias);
    const [only] = matches;
    if (matches.length === 1 && only !== undefined) {
      kept.add(only.accountId);
    }
  }
  return sent.filter((picked) => kept.has(picked.accountId));
}

// --- The ceilings line -------------------------------------------------------------------------------------

export function ceilingsWords(
  context: ProposalContextResponse,
  count: number,
): string {
  return p.panel.ceilings(
    context.caps.perBatch,
    count,
    context.caps.remainingToday,
  );
}

// --- The report --------------------------------------------------------------------------------------------

export type ReportView = {
  title: string;
  sent: { introductionId: string; reference: string; alias: string }[];
  skipped: { alias: string; words: string; replayable: boolean }[];
  /** « Ce qui a réussi reste », when something failed; null when everything left. */
  kept: string | null;
  /** The creators left out for a replayable cause, which stay ticked after « Retour à la recherche » (EC-L4E-U-2). */
  stays: Picked[];
};

/** The report of a send: every creator left out is named, with the API's sentence of RG60 and its replay. */
export function reportOf(
  response: CreateProposalResponse,
  pickedAtSend: readonly Picked[] = [],
): ReportView {
  const sent = response.created.length;
  const skipped = response.failures.length;
  return {
    title: p.report.title(sent, skipped),
    stays: replayableKept(pickedAtSend, response.failures),
    sent: response.created.map((line) => ({
      introductionId: line.introductionId,
      reference: line.reference,
      alias: line.alias ?? p.report.noAlias,
    })),
    skipped: response.failures.map((line) => ({
      alias: line.alias ?? p.report.noAlias,
      words: line.message.fr,
      replayable: line.replayable,
    })),
    kept: skipped === 0 ? null : p.report.kept(sent),
  };
}

/** The address of the record of an introduction (L4E-07 draws the gestures on it); its id is the base's. */
export function introductionHref(introductionId: string): string {
  return `/files/mises-en-relation/${introductionId}`;
}

// --- A send that did not leave -----------------------------------------------------------------------------

/** Whether the refusal is the batch's cap, said after the journal's COMMIT (CA33): the creators must be taken away. */
export function isBatchCap(
  code: string | undefined,
  issues: readonly string[] | undefined,
): boolean {
  return (
    code === "validation_failed" &&
    issues?.includes(PROPOSAL_BATCH_CAP_ISSUE) === true
  );
}

/** The sentence of a send that did not leave: nothing left, the input is kept (RG56, `15` RG116). */
export function sendFailureWords(
  code: string | undefined,
  issues: readonly string[] | undefined,
  cap: number,
): string {
  const f = p.panel.failed;
  if (isBatchCap(code, issues)) {
    return f.batchCap(cap);
  }
  if (code === "validation_failed") {
    return f.validation;
  }
  if (code === "conflict") {
    return f.campaign;
  }
  if (code === "not_found") {
    return f.notFound;
  }
  if (code === "rate_limited") {
    return f.rateLimited;
  }
  if (code === "service_unavailable" || code === undefined) {
    return f.unavailable;
  }
  return f.generic;
}

// --- The bar while the context is not read ---------------------------------------------------------------

/** The bar of a campaign whose proposal context is being read or could not be: the button is off and says why. */
export function barWhileUnread(
  title: string,
  count: number,
  state: "reading" | "failed",
): BarView {
  return {
    countWords: count === 0 ? p.bar.none : p.bar.count(count),
    capWords: null,
    launchLabel: p.bar.launch(
      title.trim() === "" ? p.bar.untitled : title,
      count,
    ),
    offReason: state === "reading" ? p.bar.reading : p.bar.readFailed,
  };
}
