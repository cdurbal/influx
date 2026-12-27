// Report and block from a thread (docs/mvp/12 RG79 to RG89; 17 §4.7; jalons/l4h/modele.md §5, §6), as pure functions
// outside the components (CLAUDE.md §5). The closed lists of reasons, whether a reason needs a comment, whether the pair
// is blocked and whether the session may lift it, the cap of active reports: all are the API's and the base's. This
// file picks the sentence a refusal gets, the label of a reason, and tells when the form may be sent.
import {
  BLOCK_REASON_CODES,
  LIFT_REASON_CODES,
  REPORT_REASON_CODES,
  type OwnReport,
} from "@influx/contracts/conversations";
import type { RelayResult } from "@influx/web-platform/relay-client";
import type { Say } from "./thread-view";

/** The three gestures, and the three closed lists of reasons that go with them. */
export type SafetyMode = "report" | "block" | "lift";

/** The comment of a report or a block, in characters (the base trims it and bounds it at 1 000, modele §5). */
export const SAFETY_COMMENT_MAX_CHARACTERS = 1000;

const KNOWN_CODES: Readonly<Record<SafetyMode, readonly string[]>> = {
  report: REPORT_REASON_CODES,
  block: BLOCK_REASON_CODES,
  lift: LIFT_REASON_CODES,
};

/** The label of a reason: its own sentence when the screen knows the code, a neutral one otherwise (never the code). */
export function reasonLabelOf(
  mode: SafetyMode,
  code: string,
  say: Say,
): string {
  return KNOWN_CODES[mode].includes(code)
    ? say(`safety.reasons.${mode}.${code}`)
    : say("safety.reasons.unknown");
}

/** Why a gesture of safety came back refused, each with its own sentence. */
export type SafetyRefusal =
  /** Report: too many reports waiting to be handled (RG85). */
  | "limit"
  | "already_blocked"
  | "not_blocked"
  /** The reason needs a comment and none was given. */
  | "comment"
  | "rate"
  /** The thread is not there any more, or no longer the party's. */
  | "missing"
  /** Lifting a block the party did not pose. */
  | "forbidden"
  | "failed";

/** The refusal of a failed answer, read from its code and its issues only, never from a text of the API. */
export function safetyRefusalOf(
  failed: Extract<RelayResult<unknown>, { kind: "failed" }>,
): SafetyRefusal {
  const issues = failed.issues ?? [];
  switch (failed.code) {
    case "conflict":
      if (issues.includes("report_limit")) {
        return "limit";
      }
      if (issues.includes("already_blocked")) {
        return "already_blocked";
      }
      return issues.includes("not_blocked") ? "not_blocked" : "failed";
    case "validation_failed":
      return issues.includes("comment_required") ? "comment" : "failed";
    case "rate_limited":
      return "rate";
    case "not_found":
      return "missing";
    case "forbidden":
      return "forbidden";
    default:
      return "failed";
  }
}

/** The sentence of a refusal. */
export function safetyRefusalTextOf(refusal: SafetyRefusal, say: Say): string {
  return say(`safety.refused.${refusal}`);
}

/** A reason of the list the API gave: its code, and whether the comment is required with it. */
export type SafetyChoice = { code: string; commentRequired: boolean };

/** Whether the form can be sent: a reason is chosen, and its comment is there when it is required. */
export function isSafetyReady(
  choice: SafetyChoice | null,
  comment: string,
): boolean {
  return (
    choice !== null && (!choice.commentRequired || comment.trim().length > 0)
  );
}

/** The comment as it leaves: trimmed, and none at all when it is blank. */
export function commentOf(comment: string): string | undefined {
  const trimmed = comment.trim();
  return trimmed === "" ? undefined : trimmed;
}

/** How many of the session's reports of this thread wait to be handled, and how many were handled (RG84). */
export function reportCountsOf(
  reports: readonly OwnReport[],
  conversationId: string,
): { pending: number; handled: number } {
  let pending = 0;
  let handled = 0;
  for (const report of reports) {
    if (report.conversationId === conversationId) {
      if (report.state === "pending") {
        pending += 1;
      } else {
        handled += 1;
      }
    }
  }
  return { pending, handled };
}
