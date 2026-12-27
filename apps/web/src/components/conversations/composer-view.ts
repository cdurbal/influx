// The writing zone of a thread (docs/mvp/12 RG35, RG37, RG39, RG40, RG121; 17 §4.7; 20 §7.2, §7.8; D37;
// archives/jalons/l4f/modele.md §8): pure functions, outside the components (CLAUDE.md §5). The space on screen is the space
// written to: the channel of a send is given by `channelOf(space, viewer)`, never by a field the screen could set
// apart (RG121). What a send is allowed, which text is valid and how long to wait are the API's and the base's; this
// file only chooses the sentence a refusal gets, and counts as the base counts (points de code, RG35).
import {
  CONVERSATION_CONFLICT_ISSUES,
  type ConversationConflictIssue,
} from "@influx/contracts/conversations";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { countCharacters } from "@/components/member/ui/text-limits";
import type { ContactWarning } from "./contact-warning-view";
import type { ConversationSpace } from "./conversations-view";
import {
  agentsLineOf,
  otherPartyOf,
  type Say,
  type Viewer,
} from "./thread-view";
import type { ConversationFrame } from "@influx/contracts/conversations";

/** The bounds of a message, once the edges are trimmed (RG35). */
export const MESSAGE_MIN_CHARACTERS = 1;
export const MESSAGE_MAX_CHARACTERS = 10_000;

/** Below lg the counter is shown only from this share of the limit (or while the field has the focus): 80 %. */
const COUNTER_DUE_FROM = MESSAGE_MAX_CHARACTERS * 0.8;

/** True once the text is long enough for the counter to be shown without the focus (L4F UX-fix B1). */
export function isCounterDue(count: number): boolean {
  return count >= COUNTER_DUE_FROM;
}

/** What the writer has in a space: the text, and what the last attempt to send it came to. */
export type Attempt =
  | { phase: "idle" }
  /** `warning` is set while a send that goes on despite the warning is in flight: the warning stays on screen. */
  | { phase: "sending"; key: string; text: string; warning?: ContactWarning }
  | { phase: "failed"; key: string; text: string; refusal: SendRefusal }
  /** The API found contact details in `text`: nothing was written, the writer chooses (RG43). */
  | { phase: "warned"; key: string; text: string; warning: ContactWarning };

export type SpaceDraft = { text: string; attempt: Attempt };

export type Drafts = Readonly<Record<ConversationSpace, SpaceDraft>>;

export const NO_DRAFT: SpaceDraft = { text: "", attempt: { phase: "idle" } };

export const EMPTY_DRAFTS: Drafts = { common: NO_DRAFT, private: NO_DRAFT };

/** Whether a text can be sent: 1 to 10 000 characters once the edges are trimmed (RG35). */
export function isSendable(text: string): boolean {
  const count = countCharacters(text.trim());
  return count >= MESSAGE_MIN_CHARACTERS && count <= MESSAGE_MAX_CHARACTERS;
}

/** The tabs flag a draft only when there is a text in the space (20 §7.2, rule 2). */
export function draftFlagsOf(
  drafts: Drafts,
): Readonly<Record<ConversationSpace, boolean>> {
  return {
    common: drafts.common.text.trim() !== "",
    private: drafts.private.text.trim() !== "",
  };
}

/** The key of an attempt: the failed or warned attempt's own when the text is the same (the same message), else a new one. */
export function attemptKeyOf(
  attempt: Attempt,
  text: string,
  newKey: () => string,
): string {
  return (attempt.phase === "failed" || attempt.phase === "warned") &&
    attempt.text === text
    ? attempt.key
    : newKey();
}

/** The warning on screen for a space: the one waiting for a choice, or the one whose « send anyway » is in flight. */
export function warningOnScreenOf(attempt: Attempt): ContactWarning | null {
  if (attempt.phase === "warned") {
    return attempt.warning;
  }
  return attempt.phase === "sending" ? (attempt.warning ?? null) : null;
}

/** Why a send came back, as the screen says it (RG39, RG40): a sentence of its own for each, the text kept. */
export type SendRefusal =
  /** The state of the thread forbids it now (pause, closure, block, suspension, the notice to read first). */
  | { kind: "conflict"; issue: ConversationConflictIssue }
  /** The ceiling of messages: wait, `seconds` when the API said how long. */
  | { kind: "rate"; seconds: number | null }
  /** The base judged the text invalid (blank, too long). */
  | { kind: "invalid" }
  /** The thread is not there any more, or no longer the member's. */
  | { kind: "missing" }
  /** Anything else: the network, a fault; the same text can be sent again. */
  | { kind: "failed" };

function isConflictIssue(value: string): value is ConversationConflictIssue {
  return (CONVERSATION_CONFLICT_ISSUES as readonly string[]).includes(value);
}

/** The refusal of a failed answer; never read from a text of the API, only from its code and its issues. */
export function refusalOf(
  failed: Extract<RelayResult<unknown>, { kind: "failed" }>,
): SendRefusal {
  switch (failed.code) {
    case "conflict": {
      const issue = (failed.issues ?? []).find(isConflictIssue);
      return issue === undefined
        ? { kind: "failed" }
        : { kind: "conflict", issue };
    }
    case "rate_limited":
      return { kind: "rate", seconds: failed.retryAfterSeconds ?? null };
    case "validation_failed":
      return { kind: "invalid" };
    case "not_found":
      return { kind: "missing" };
    default:
      return { kind: "failed" };
  }
}

/** The sentence of a refusal; the seconds are read as a whole number of seconds, or by minutes beyond one. */
export function refusalTextOf(refusal: SendRefusal, say: Say): string {
  switch (refusal.kind) {
    case "conflict":
      return say(`composer.refused.${refusal.issue}`);
    case "rate":
      return refusal.seconds === null
        ? say("composer.refused.rate")
        : say("composer.refused.rateWait", {
            seconds: Math.max(1, refusal.seconds),
          });
    case "invalid":
      return say("composer.refused.invalid");
    case "missing":
      return say("composer.refused.missing");
    case "failed":
      return say("composer.refused.failed");
  }
}

/** Whether the same text can be sent again by the button: a state that forbids writing is not retried (RG39). */
export function isRetryable(refusal: SendRefusal): boolean {
  return refusal.kind !== "conflict" && refusal.kind !== "missing";
}

/** The sentence under the field that names who reads (20 §7.2 rule 3, RG121): « Lu par … », in the space written to. */
export function audienceOf(
  space: ConversationSpace,
  frame: ConversationFrame,
  viewer: Viewer,
  say: Say,
  list: (items: readonly string[]) => string,
): string {
  const other = otherPartyOf(frame, viewer, say);
  const agents = agentsLineOf(frame, say, list);
  return say(`composer.audience.${space}`, { other, agents });
}

/** The key of the button that names its exception: « Envoyer » in the common space, « Envoyer en privé » in the aparté. */
export function sendKeyOf(space: ConversationSpace): string {
  return space === "common" ? "composer.send.common" : "composer.send.private";
}
