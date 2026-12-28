// What the decision screens of queues 2, 3 and 5 to 9 share (docs/mvp/08 RG77, RG78; 15 RG27 C1 to C8; 17b §2.4
// to §2.6; jalons/l2f/modele.md §5; L2F-19), computed from the answers of apps/api: the mode of the screen, its
// line of facts, the delay of the claim, what a refused call means. Pure functions, outside the components. No
// rule is decided here: the database says who holds the entry, which version a decision binds, who may
// judge a contest and what is refused; this module words and gathers. Durations are computed from the
// instant of the database (`asOf`), never from the clock of the browser alone.
import type {
  EntryClaim,
  OpenOutcome,
} from "@influx/contracts/backoffice-queues";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { messages } from "@/messages/fr";
import { decisionRefusalOf } from "./agent-document-view";
import type { ChangeSet } from "./queue-review-facts";
import { holdingFacts, REMIND_BEFORE_MS } from "./queue-review-view";
import {
  EMPTY_DRAFT,
  refusalOf,
  releaseStepOf,
  type Draft,
  type FieldName,
  type Refusal,
  type ReopenWhy,
} from "./verification-decision-view";
import { formatDateTime, formatTime } from "./view-model";

const t = messages.claimedReview;
const banner = messages.queueReview.banner;

/** What the one cycle of a claimed entry reads of any opening (RUJ-X1): its instant, its entry, the claim. */
export type ClaimHolding = {
  asOf: string;
  entry: {
    id: string;
    slaDueAt: string;
    escalateAt: string | null;
    overdue: boolean;
    claim: EntryClaim;
  };
};

/** What a refused call means for the one cycle: sign in again, read the entry again and say why, or a sentence. */
export type ClaimedRefusal<Field extends string> =
  | { kind: "signedOut" }
  | { kind: "reopen"; notice: string }
  | { kind: "text"; text: string; field: Field | null };

/**
 * What a family of queues brings to the one cycle (`use-claimed-entry.ts`) and the one frame
 * (`ClaimedEntryFrame.tsx`), RUJ-X1 (jalons/ruj/modele-archi.md §4): queue 1, queue 4 and the queues 2, 3, 5
 * to 9 word their claim, their refusals and their draft each in their own way, and that stays theirs. A
 * constant of a module: the cycle reads it once, at its mount.
 */
export type ClaimedRules<View extends ClaimHolding, D, Field extends string> = {
  modeOf: (view: View) => ClaimedMode;
  forcedNotice: (view: View) => string | null;
  loggedLine: (view: View, fallbackName: string) => string;
  expiryOf: (view: View, nowMs: number, offsetMs: number) => ClaimedExpiry;
  openFailure: (
    result: Exclude<RelayResult<unknown>, { kind: "ok" }>,
  ) => { text: string; retry: boolean } | "signedOut";
  refusalOf: (
    result: Exclude<RelayResult<unknown>, { kind: "ok" }>,
    view: View,
  ) => ClaimedRefusal<Field>;
  /** The sentence after an administrator lifted a colleague's claim and took the entry. */
  liftedNotice: (holder: string | null) => string;
  /** What the agent has typed before anything: never pre-filled (RG116). */
  emptyDraft: D;
  /** Giving the entry back with typed work asks a confirmation first, where the family asks it (L2EU-7). */
  releaseStepOf: (draft: D) => "confirm" | "release";
  /** What moved between the reading and a new one (queue 1, L2BS-1); null when nothing did. */
  compare?: (before: View, after: View) => ChangeSet | null;
  /** RUJ-05 (E05.1-S05; B §4): the one line of facts of the head, which carries the claim and the lateness. */
  factsOf: (view: View) => readonly HeadFact[];
  /**
   * RUJ-09 (E05c-Q06; 08 RG77, I14): why the caller reads an entry that nobody holds and cannot decide it, in
   * place of the two sentences of a colleague's claim; null everywhere else.
   */
  barredNotice?: (view: View) => string | null;
  /** The words of the frame around the dossier. */
  words: { loading: string; readOnly: string; release: string };
};

/** The refusal of a family, the sentence of a new reading in place of its reason. */
function reopenedWith<Why, Field extends string>(
  refusal:
    | { kind: "signedOut" }
    | { kind: "reopen"; why: Why }
    | { kind: "text"; text: string; field: Field | null },
  noticeOf: (why: Why) => string,
): ClaimedRefusal<Field> {
  return refusal.kind === "reopen"
    ? { kind: "reopen", notice: noticeOf(refusal.why) }
    : refusal;
}

/** What a decision screen of queue 5 or 6 reads of an opening: the claim, the version, the state of the entry. */
export type ClaimedView = {
  asOf: string;
  outcome: OpenOutcome;
  reviewToken: string | null;
  entry: {
    id: string;
    /** `open` while the entry waits in its queue; any other state is a decision or a withdrawal. */
    state: string;
    slaDueAt: string;
    escalateAt: string | null;
    overdue: boolean;
    claim: EntryClaim;
    lastForcedRelease: {
      releasedAt: string;
      releasedBy: { displayName: string | null } | null;
      holderIsCaller: boolean;
      reasonCode: string;
    } | null;
  };
};

/**
 * The ways the screen can be: it decides, it reads, or the entry left the queue; `decided` once the agent decided
 * here (RUJ-05): the dossier stays, read, and the column says what was decided.
 */
export type ClaimedMode = "deciding" | "readOnly" | "closed" | "decided";

/** One fact of the line of the head (E05.1-S05): its words, and whether it says a lateness (flag, red, D91). */
export type HeadFact = { text: string; late?: boolean };

/**
 * The line of facts of a dossier queue (RUJ-06; E05c §2): what the entry is, as its screen words it, then the
 * deadline and the claim, as queue 1 says them. An entry read that nobody holds names no holder.
 */
export function claimedHeadFacts(view: ClaimedView, what: string): HeadFact[] {
  const mode = claimedModeOf(view);
  const unheld = mode === "readOnly" && view.entry.claim.holder === null;
  return [
    { text: what },
    ...holdingFacts(view.entry, view.asOf, unheld ? "unheld" : mode),
  ];
}

export function claimedModeOf(view: ClaimedView): ClaimedMode {
  if (view.entry.state !== "open" || view.outcome === "closed") {
    return "closed";
  }
  return view.outcome === "read_only" || view.reviewToken === null
    ? "readOnly"
    : "deciding";
}

/**
 * The caller reads a contest nobody holds: the decision contested is his own (08 RG77, I14: the screen says it
 * cannot, rather than simulate).
 */
export function claimedDeciderNotice(view: ClaimedView): string | null {
  return claimedModeOf(view) === "readOnly" && view.entry.claim.holder === null
    ? t.decider
    : null;
}

/** The notice of a claim an administrator lifted (15 C4): told at the next opening. */
export function claimedForcedNotice(view: ClaimedView): string | null {
  const lifted = view.entry.lastForcedRelease;
  if (
    lifted === null ||
    !lifted.holderIsCaller ||
    claimedModeOf(view) === "closed"
  ) {
    return null;
  }
  const reasons = messages.queueReview.force.reasons as Readonly<
    Record<string, string>
  >;
  return banner.forcedRelease(
    lifted.releasedBy?.displayName ?? banner.forcedReleaseUnknown,
    formatTime(lifted.releasedAt),
    (reasons[lifted.reasonCode] ?? lifted.reasonCode).toLowerCase(),
  );
}

export function claimedLoggedLine(
  view: ClaimedView,
  fallbackName: string,
): string {
  const holder = view.entry.claim.heldByCaller
    ? view.entry.claim.holder?.displayName
    : null;
  return messages.queueReview.loggedLine(
    holder ?? fallbackName,
    formatDateTime(view.asOf),
  );
}

export type ClaimedExpiry =
  | { kind: "none" }
  | { kind: "ok" }
  | { kind: "soon"; minutes: number }
  | { kind: "expired" };

export function claimedExpiryOf(
  view: ClaimedView,
  nowMs: number,
  offsetMs: number,
): ClaimedExpiry {
  const { claimExpiresAt } = view.entry.claim;
  if (claimedModeOf(view) !== "deciding" || claimExpiresAt === null) {
    return { kind: "none" };
  }
  const left = Date.parse(claimExpiresAt) - (nowMs + offsetMs);
  if (left <= 0) {
    return { kind: "expired" };
  }
  return left <= REMIND_BEFORE_MS
    ? { kind: "soon", minutes: Math.max(1, Math.ceil(left / 60_000)) }
    : { kind: "ok" };
}

/** The same view with the new expiry of the caller's claim (after an extension). */
export function withClaimedExpiry<View extends ClaimHolding>(
  view: View,
  claimExpiresAt: string,
): View {
  return {
    ...view,
    entry: { ...view.entry, claim: { ...view.entry.claim, claimExpiresAt } },
  };
}

/** The sentence of an entry that cannot be opened (a 403, a 404, a failure); no retry for the first two. */
export function claimedOpenFailure(
  result: Exclude<RelayResult<unknown>, { kind: "ok" }>,
): { text: string; retry: boolean } | "signedOut" {
  if (result.kind === "unauthenticated") {
    return "signedOut";
  }
  if (result.code === "forbidden") {
    return {
      text: (result.issues ?? []).includes("conflict_of_interest")
        ? t.errors.conflictOfInterest
        : t.errors.forbidden,
      retry: false,
    };
  }
  if (result.code === "not_found") {
    return { text: t.errors.notFound, retry: false };
  }
  return { text: t.errors.unavailable, retry: true };
}

export function claimedReopenNotice(why: ReopenWhy): string {
  return t.notices[why];
}

/** The refusals the database states in its own words (modele §3 « 0232, 0233 »), by the issue the API names. */
const ISSUE_TEXT: Readonly<Record<string, string>> = {
  reviewer_is_decider: t.refusals.reviewerIsDecider,
  reflection_delay: t.refusals.reflectionDelay,
  restore_expired: t.refusals.restoreExpired,
  line_deleted: t.refusals.lineDeleted,
  handle_already_verified: t.refusals.handleAlreadyVerified,
  badge_not_holding: t.refusals.badgeNotHolding,
  ownership_prerequisite: t.refusals.ownershipPrerequisite,
  missing_evidence: t.refusals.missingEvidence,
  account_unavailable: t.refusals.accountUnavailable,
  // queue 2 (0244): a profile no longer in a state the entry can decide, a required field missing at the
  // publication, the handle of a line under an active badge (queue 6 holds it)
  profile_state: t.refusals.profileState,
  required_field_missing: t.refusals.requiredFieldMissing,
  verified_handle: t.refusals.verifiedHandle,
  not_replaceable: t.refusals.notReplaceable,
  // queue 7 (L3C-08), the issues of CAMPAIGN_DECISION_CONFLICT_ISSUES this screen translates; the claim and
  // version ones (held_by_other, claim_*, entry_closed, stale_token) read the entry again, as for every queue
  campaign_state: t.refusals.campaignState,
  campaign_closed: t.refusals.campaignClosed,
  not_enhanced_review: t.refusals.notEnhancedReview,
  enhanced_review: t.refusals.enhancedReview,
  first_review_given: t.refusals.firstReviewGiven,
  brand_not_publishable: t.refusals.brandNotPublishable,
  calendar_passed: t.refusals.calendarPassed,
  live_campaign_cap: t.refusals.liveCampaignCap,
};

/**
 * The queues that share the screens: 5 (contests of a decision), 6 (identifier changed) and, since L2G-15,
 * 2 (the creator profiles to validate: a publication, or a refusal with a typed reason) and, since L2G-16,
 * 3 (one visual of a portfolio: an approval, or a refusal with a reason of the grid of 07 RG79) and, since
 * L3C-08, 7 (a campaign: a publication, the opinion of an enhanced review's first examination, or a refusal)
 * and, since L3G-13, 9 (a request for a selection by the team: its closure with a reason of the closed list)
 * and, since L4C-05, 8 (an introduction: an approval, a reveal confirmed, or a refusal with a reason, L4C-06)
 * and, since L4I-06, 11 (a document: its transmission, or a refusal with a typed reason).
 */
export type ClaimedQueue =
  | "dispute"
  | "identifier"
  | "creator"
  | "portfolio"
  | "campaign"
  | "teamSelection"
  | "introduction"
  | "report"
  | "document";

/**
 * What a refused call of these queues means: a lost claim, a stale version or a closed entry read the
 * dossier again (as queue 4); the refusals of 0232 and 0233 are a sentence; a handle that does not match
 * the declared one is told on its own field, whichever of its two issues the API names (`0228`), and by
 * the queue: a proof is demanded in queue 6 only, queue 5 confirms the decision with its own option.
 */
export function claimedRefusalOf(
  result: Exclude<RelayResult<unknown>, { kind: "ok" }>,
  queue: ClaimedQueue,
): Refusal {
  if (result.kind === "failed") {
    const issues = result.issues ?? [];
    if (result.code === "conflict") {
      const reopen = refusalOf(result);
      if (reopen.kind === "reopen") {
        return reopen;
      }
      for (const [issue, text] of Object.entries(ISSUE_TEXT)) {
        if (issues.includes(issue)) {
          return { kind: "text", text, field: null };
        }
      }
    }
    if (queue === "campaign" && result.code === "validation_failed") {
      // the database refused a value of queue 7: the opinion, the responsible (22023 on the body field)
      if (issues.includes("invalid_opinion")) {
        return {
          kind: "text",
          text: messages.campaignReview.decision.opinionInvalid,
          field: "opinion",
        };
      }
      if (issues.includes("invalid_owner_agent")) {
        return {
          kind: "text",
          text: messages.campaignReview.decision.ownerInvalid,
          field: "owner",
        };
      }
    }
    if (queue === "teamSelection" && result.code === "validation_failed") {
      // the database refused a value of the closure of queue 9 (22023 on the reason or the note, 0330)
      if (issues.includes("invalid_reason")) {
        return {
          kind: "text",
          text: messages.teamSelectionReview.decision.reasonInvalid,
          field: "reason",
        };
      }
      if (issues.includes("invalid_note")) {
        return {
          kind: "text",
          text: messages.teamSelectionReview.decision.noteInvalid,
          field: "note",
        };
      }
    }
    if (queue === "report") {
      // queue 10 (L4H-09): a report already decided (409 `entry`), what the base refused of the decision (400)
      const words = messages.reportsReview.decision.refusals;
      if (result.code === "conflict" && issues.includes("already_decided")) {
        return { kind: "text", text: words.alreadyDecided, field: null };
      }
      if (result.code === "validation_failed") {
        if (issues.includes("block_not_applicable")) {
          return {
            kind: "text",
            text: words.blockNotApplicable,
            field: "reason",
          };
        }
        if (issues.includes("invalid_outcome")) {
          return { kind: "text", text: words.outcomeInvalid, field: "reason" };
        }
        if (issues.includes("invalid_reason")) {
          return {
            kind: "text",
            text: words.reasonInvalid,
            field: "blockReason",
          };
        }
        if (
          issues.includes("comment_required") ||
          issues.includes("comment_invalid") ||
          issues.includes("comment_too_long")
        ) {
          return { kind: "text", text: words.commentInvalid, field: "note" };
        }
      }
    }
    if (queue === "document") {
      // queue 11 (L4I-06): the loser of two reviews is told who decided and when (12, edge case 4); another's claim
      // reads the document again; a reason the base refused (400 on `reasonCode`) stays on the picker
      if (result.code === "conflict") {
        if (issues.includes("claimed_by_other")) {
          return { kind: "reopen", why: "heldByOther" };
        }
        if (issues.includes("already_decided")) {
          return {
            kind: "text",
            text: decisionRefusalOf(result).text,
            field: null,
          };
        }
      }
      if (result.code === "validation_failed") {
        return {
          kind: "text",
          text: messages.documentsReview.decision.refusals.reasonInvalid,
          field: "reason",
        };
      }
    }
    if (queue === "introduction") {
      // queue 8 (L4C-06): a party no longer active (409 `entry`), a reason or a comment the base refused (22023)
      const words = messages.introductionReview.decision;
      if (result.code === "conflict" && issues.includes("party_unavailable")) {
        return {
          kind: "text",
          text: words.refusals.partyUnavailable,
          field: null,
        };
      }
      if (result.code === "validation_failed") {
        if (issues.includes("rejection_reason_invalid")) {
          return {
            kind: "text",
            text: words.refusals.reasonInvalid,
            field: "reason",
          };
        }
        if (issues.includes("rejection_comment_required")) {
          return { kind: "text", text: words.commentRequired, field: "note" };
        }
        if (issues.includes("rejection_comment_too_long")) {
          return { kind: "text", text: words.commentTooLong, field: "note" };
        }
      }
    }
    if (
      result.code === "validation_failed" &&
      issues.includes("invalid_observed_handle_mismatch")
    ) {
      return {
        kind: "text",
        text:
          queue === "dispute"
            ? t.refusals.handleMismatchDispute
            : t.refusals.handleMismatch,
        field: "handle",
      };
    }
  }
  return refusalOf(result);
}

/**
 * The rules of the queues 2, 3, 5 to 9, drawn as queue 1 (RUJ-06, RUJ-09; E05c §4): the queue words its refusals,
 * `what` words the entry at the head of its line of facts, and « Rendre la main » is said as the frame says it.
 */
export function framedRules<View extends ClaimedView>(
  queue: ClaimedQueue,
  what: (view: View) => string,
): ClaimedRules<View, Draft, FieldName> {
  return {
    modeOf: claimedModeOf,
    factsOf: (view) => claimedHeadFacts(view, what(view)),
    ...(queue === "dispute" ? { barredNotice: claimedDeciderNotice } : {}),
    forcedNotice: claimedForcedNotice,
    loggedLine: claimedLoggedLine,
    expiryOf: claimedExpiryOf,
    openFailure: claimedOpenFailure,
    refusalOf: (result) =>
      reopenedWith(claimedRefusalOf(result, queue), claimedReopenNotice),
    liftedNotice: (holder) =>
      holder === null
        ? messages.queueReview.notices.liftedNoName
        : messages.queueReview.notices.lifted_by_you(holder),
    emptyDraft: EMPTY_DRAFT,
    releaseStepOf,
    words: {
      loading: t.loading,
      readOnly: t.readOnly,
      release: messages.queueReview.decision.release,
    },
  };
}
