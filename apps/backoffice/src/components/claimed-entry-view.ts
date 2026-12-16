// What the decision screens of queues 5 and 6 share (docs/mvp/08 RG77, RG78; 15 RG27 C1 to C8; 17b §2.4 to
// §2.6; jalons/l2f/modele.md §5; L2F-19), computed from the answers of apps/api: the mode of the screen, its
// banners, the delay of the claim, what a refused call means. Pure functions, outside the components. No
// rule is decided here: the database says who holds the entry, which version a decision binds, who may
// judge a contest and what is refused; this module words and gathers. Durations are computed from the
// instant of the database (`asOf`), never from the clock of the browser alone.
import type {
  EntryClaim,
  OpenOutcome,
} from "@influx/contracts/backoffice-queues";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { messages } from "@/messages/fr";
import type { ChangeSet } from "./queue-review-facts";
import { durationWords, minutesBetween } from "./queue-view-model";
import {
  holdingFacts,
  REMIND_BEFORE_MS,
  type Banner,
} from "./queue-review-view";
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
  claimBanner: (view: View) => Banner | null;
  overdueBanner: (view: View) => Banner | null;
  forcedNotice: (view: View) => string | null;
  loggedLine: (view: View, fallbackName: string) => string;
  expiryOf: (view: View, nowMs: number, offsetMs: number) => ClaimedExpiry;
  /** The entry still waits in its queue: the head shows its deadline. */
  isPending: (view: View) => boolean;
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
  /**
   * RUJ-05 (E05.1-S05; B §4): the one line of facts of the head, which carries the claim and the lateness, whose
   * banners then leave the column (queue 1; the other queues follow with their own line, 06 to 09).
   */
  factsOf?: (view: View) => readonly HeadFact[];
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
 * deadline and the claim, as queue 1 says them. A screen adds it to its rules (`factsOf`).
 */
export function claimedHeadFacts(view: ClaimedView, what: string): HeadFact[] {
  return [
    { text: what },
    ...holdingFacts(view.entry, view.asOf, claimedModeOf(view)),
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
 * Who reads and why: a colleague holds the entry (« En cours — … »), or nobody does and the caller is
 * the decider of the decision contested (08 RG77, I14: the screen says it cannot, rather than simulate).
 */
export function claimedBanner(view: ClaimedView): Banner | null {
  const mode = claimedModeOf(view);
  if (mode === "closed") {
    return null;
  }
  const { claim } = view.entry;
  if (mode === "deciding") {
    return {
      tone: "info",
      lines: [banner.byMe(formatTime(claim.claimedAt ?? view.asOf))],
    };
  }
  if (claim.holder === null) {
    return { tone: "info", lines: [t.decider] };
  }
  const name = claim.holder.displayName;
  return {
    tone: "info",
    lines: [
      name === null || claim.claimedAt === null
        ? banner.byOtherUnknown
        : banner.byOther(name, formatTime(claim.claimedAt)),
      banner.readOnly,
    ],
  };
}

export function claimedOverdueBanner(view: ClaimedView): Banner | null {
  if (view.entry.state !== "open" || !view.entry.overdue) {
    return null;
  }
  const since = durationWords(minutesBetween(view.entry.slaDueAt, view.asOf));
  return {
    tone: "alert",
    lines: [
      claimedModeOf(view) === "deciding"
        ? banner.overdue(since)
        : banner.overdueRead(since),
    ],
  };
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
 * and, since L3G-13, 9 (a request for a selection by the team: its closure with a reason of the closed list).
 */
export type ClaimedQueue =
  | "dispute"
  | "identifier"
  | "creator"
  | "portfolio"
  | "campaign"
  | "teamSelection";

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

/** The rules of the queues 2, 3, 5 to 9 (« dossier »), by the queue that words its refusals. */
export function claimedRules<View extends ClaimedView>(
  queue: ClaimedQueue,
): ClaimedRules<View, Draft, FieldName> {
  return {
    modeOf: claimedModeOf,
    claimBanner: claimedBanner,
    overdueBanner: claimedOverdueBanner,
    forcedNotice: claimedForcedNotice,
    loggedLine: claimedLoggedLine,
    expiryOf: claimedExpiryOf,
    isPending: (view) => view.entry.state === "open",
    openFailure: claimedOpenFailure,
    refusalOf: (result) =>
      reopenedWith(claimedRefusalOf(result, queue), claimedReopenNotice),
    liftedNotice: (holder) =>
      holder === null
        ? messages.queueReview.notices.liftedNoName
        : messages.queueReview.notices.lifted_by_you(holder),
    emptyDraft: EMPTY_DRAFT,
    releaseStepOf,
    words: { loading: t.loading, readOnly: t.readOnly, release: t.release },
  };
}

/**
 * The rules of a queue drawn as queue 1 (RUJ-06; E05c §4): its line of facts, where `what` words the entry, and
 * « Rendre la main » as the frame says it.
 */
export function framedRules<View extends ClaimedView>(
  queue: ClaimedQueue,
  what: (view: View) => string,
): ClaimedRules<View, Draft, FieldName> {
  const rules = claimedRules<View>(queue);
  return {
    ...rules,
    factsOf: (view) => claimedHeadFacts(view, what(view)),
    words: { ...rules.words, release: messages.queueReview.decision.release },
  };
}
