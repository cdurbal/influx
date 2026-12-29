// The view of « Écrire à INFLUXX » (docs/mvp/12 RG147 to RG150; 20 §7; D45, D46, D78; l4j/modele.md §8): pure functions,
// outside the components (CLAUDE.md §5). The subject is the member's own text: 3 to 80 characters once trimmed, judged by
// the base; the screen says the constraint before the request and again when the base refuses it. Nothing here reads a
// subject back into a log, an address or a title of the page outside the thread it names.
import {
  DIRECT_SUBJECT_MAX_LENGTH,
  DIRECT_SUBJECT_MIN_LENGTH,
  type ConversationConflictIssue,
} from "@influx/contracts/conversations";
import type { RelayResult } from "@influx/web-platform/relay-client";
import type { Say } from "./thread-view";

/** The characters of a subject as a person counts them (a letter with its accent is one, an emoji is one). */
export function subjectLengthOf(raw: string): number {
  return Array.from(raw.trim()).length;
}

export type SubjectProblem =
  { kind: "tooShort" } | { kind: "tooLong"; length: number };

/** What is wrong with the subject as typed, or null: the base has the last word, this only spares a request. */
export function subjectProblemOf(raw: string): SubjectProblem | null {
  const length = subjectLengthOf(raw);
  if (length < DIRECT_SUBJECT_MIN_LENGTH) {
    return { kind: "tooShort" };
  }
  return length > DIRECT_SUBJECT_MAX_LENGTH
    ? { kind: "tooLong", length }
    : null;
}

/** The sentence of a problem: it names the constraint (3 to 80 characters), never the text typed. */
export function subjectProblemText(problem: SubjectProblem, say: Say): string {
  return problem.kind === "tooShort"
    ? say("direct.problem.tooShort", {
        min: DIRECT_SUBJECT_MIN_LENGTH,
        max: DIRECT_SUBJECT_MAX_LENGTH,
      })
    : say("direct.problem.tooLong", {
        max: DIRECT_SUBJECT_MAX_LENGTH,
        length: problem.length,
      });
}

/** The refusal of an opening that reached the API: read from its code and its issues, never from a text. */
export type OpenRefusal =
  | { kind: "subject" }
  | { kind: "rate"; seconds: number | null }
  | { kind: "retry" }
  | { kind: "suspended" }
  | { kind: "failed" };

export function openRefusalOf(
  failed: Extract<RelayResult<unknown>, { kind: "failed" }>,
): OpenRefusal {
  switch (failed.code) {
    case "validation_failed":
      return { kind: "subject" };
    case "rate_limited":
      return { kind: "rate", seconds: failed.retryAfterSeconds ?? null };
    case "conflict": {
      const issues = (failed.issues ?? []) as readonly string[];
      const has = (issue: ConversationConflictIssue) => issues.includes(issue);
      if (has("account_suspended")) {
        return { kind: "suspended" };
      }
      return has("direct_exchange_retry")
        ? { kind: "retry" }
        : { kind: "failed" };
    }
    default:
      return { kind: "failed" };
  }
}

/** The sentence of a refusal of the opening. */
export function openRefusalText(refusal: OpenRefusal, say: Say): string {
  switch (refusal.kind) {
    case "subject":
      return say("direct.problem.tooShort", {
        min: DIRECT_SUBJECT_MIN_LENGTH,
        max: DIRECT_SUBJECT_MAX_LENGTH,
      });
    case "rate":
      return say("direct.refused.rate");
    case "retry":
      return say("direct.refused.retry");
    case "suspended":
      return say("direct.refused.suspended");
    case "failed":
      return say("direct.refused.failed");
  }
}
