// The writing zone of an agent, in words and in rules of the screen (docs/mvp/12 RG35, RG37, RG39, RG121; 17b §3.4.b; 20 §7.2,
// §7.4, §7.7; D112; L4G-08). Pure functions, outside the components (CLAUDE.md §5). The space on screen is the space
// written to: the channel of a send is the space itself, given by the caller at the gesture, never a field the screen
// could set apart (RG121). What a send is allowed, which text is valid and how many may go in a minute are the API's and
// the base's; this file only counts as the base counts (characters, not UTF-16 units), keeps one draft per space and
// chooses the sentence a refusal gets. No amount, no rate (D48, D78).
import {
  AGENT_CONVERSATION_CONFLICT_ISSUES,
  AMOUNT_WARNING_ISSUE,
  AMOUNT_WARNING_PARTIES,
  AMOUNT_WARNING_TOKEN_PATH,
  type AgentConversationConflictIssue,
  type AgentConversationFrame,
  type AmountWarningParty,
} from "@influx/contracts/backoffice-conversations";
import type { MessageChannel } from "@influx/contracts/conversations";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { messages } from "@/messages/fr";
import { agentNamesOf, partiesOf } from "./agent-thread-view";

const t = messages.agentComposer;

/** The bounds of a message once its edges are trimmed (RG35); the base judges them again. */
export const MESSAGE_MIN_CHARACTERS = 1;
export const MESSAGE_MAX_CHARACTERS = 10_000;

/** The length of a text in characters (code points), as the base counts: an emoji is one character. */
export function countCharacters(value: string): number {
  return [...value].length;
}

/** The text cut to `max` characters: what exceeds is refused, a paste included. */
export function limitCharacters(value: string, max: number): string {
  const characters = [...value];
  return characters.length <= max ? value : characters.slice(0, max).join("");
}

/** From this share of the limit the counter is shown in its stronger style. */
const COUNTER_DUE_FROM = MESSAGE_MAX_CHARACTERS * 0.8;

export function isCounterDue(count: number): boolean {
  return count >= COUNTER_DUE_FROM;
}

/** Whether a text can be sent: 1 to 10 000 characters once the edges are trimmed. */
export function isSendable(text: string): boolean {
  const count = countCharacters(text.trim());
  return count >= MESSAGE_MIN_CHARACTERS && count <= MESSAGE_MAX_CHARACTERS;
}

// ------------------------------------------------------------------ the draft of a space

/** What the last attempt to send the text of a space came to. */
export type Attempt =
  | { phase: "idle" }
  | { phase: "sending"; key: string; text: string }
  | { phase: "failed"; key: string; text: string; refusal: SendRefusal }
  /** The server found an amount a party confided in private (RG162): nothing was sent, the agent chooses (RG163). */
  | { phase: "warned"; key: string; text: string; warning: AmountWarning };

export type SpaceDraft = { text: string; attempt: Attempt };

/** One draft per space, in memory only: a text written in an aparté stays there and never follows to another space. */
export type Drafts = Readonly<Record<MessageChannel, SpaceDraft>>;

export const NO_DRAFT: SpaceDraft = { text: "", attempt: { phase: "idle" } };

export const EMPTY_DRAFTS: Drafts = {
  advertiser_private: NO_DRAFT,
  common: NO_DRAFT,
  creator_private: NO_DRAFT,
};

/** The tabs flag a draft only where a text is held (20 §7.2 rule 2). */
export function draftFlagsOf(drafts: Drafts): Record<MessageChannel, boolean> {
  return {
    advertiser_private: drafts.advertiser_private.text.trim() !== "",
    common: drafts.common.text.trim() !== "",
    creator_private: drafts.creator_private.text.trim() !== "",
  };
}

/** The key of an attempt: the failed attempt's own when the text is the same (the same message), a new one otherwise. */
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

// ------------------------------------------------------------------ the amount warning

/**
 * What the 409 holds (12 RG162, RG163; l4j/modele.md §6): the parties that confided the amount, and the token that proves
 * the warning for this exact text. Never the amount, never a text of an aparté: the server does not serve them.
 */
export type AmountWarning = {
  parties: readonly AmountWarningParty[];
  token: string;
};

/**
 * The warning of a failed send, or null when it is any other refusal: a conflict that carries `amount_warning`, at
 * least one known party and the token. A malformed answer is no warning (the send then fails as any other).
 */
export function amountWarningOf(
  failed: Extract<RelayResult<unknown>, { kind: "failed" }>,
): AmountWarning | null {
  const issues = failed.issues ?? [];
  if (failed.code !== "conflict" || !issues.includes(AMOUNT_WARNING_ISSUE)) {
    return null;
  }
  const token =
    (failed.details ?? []).find(
      (detail) => detail.path === AMOUNT_WARNING_TOKEN_PATH,
    )?.issue ?? null;
  const parties = AMOUNT_WARNING_PARTIES.filter((party) =>
    issues.includes(party),
  );
  return token === null || parties.length === 0 ? null : { parties, token };
}

/** « Ce montant vient de votre échange privé avec ⟨partie⟩… » (`bo.conversation.amountWarning`); two parties are both named. */
export function amountWarningTextOf(
  warning: Pick<AmountWarning, "parties">,
  frame: Pick<AgentConversationFrame, "brandName" | "creatorAlias">,
): string {
  const { brand, creator } = partiesOf(frame);
  const names = warning.parties.map((party) =>
    party === "advertiser" ? brand : creator,
  );
  const [first, second] = names;
  const party =
    first === undefined
      ? ""
      : second === undefined
        ? first
        : t.amountWarning.parties(first, second);
  return t.amountWarning.text(party);
}

// ------------------------------------------------------------------ the refusals

/** Why a send came back, as the screen says it: a sentence of its own for each, the text kept. */
export type SendRefusal =
  /** The state of the thread or the participation forbids it now. */
  | { kind: "conflict"; issue: AgentConversationConflictIssue }
  /** The ceiling of messages: wait, `seconds` when the API said how long. */
  | { kind: "rate"; seconds: number | null }
  /** The base judged the text invalid (blank, too long). */
  | { kind: "invalid" }
  /** The thread is not there any more, or no longer reachable. */
  | { kind: "missing" }
  /** Anything else: the network, a fault; the same text can be sent again. */
  | { kind: "failed" };

function isConflictIssue(
  value: string,
): value is AgentConversationConflictIssue {
  return (AGENT_CONVERSATION_CONFLICT_ISSUES as readonly string[]).includes(
    value,
  );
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

const CONFLICT_WORDS: Readonly<
  Partial<Record<AgentConversationConflictIssue, string>>
> = {
  conversation_not_writable: t.refused.conversation_not_writable,
  state_changed: t.refused.state_changed,
  not_participant: t.refused.not_participant,
  reason_required: t.refused.reason_required,
};

/** The sentence of a refusal; the seconds are read as a whole number, at least one. */
export function refusalTextOf(refusal: SendRefusal): string {
  switch (refusal.kind) {
    case "conflict":
      return CONFLICT_WORDS[refusal.issue] ?? t.refused.failed;
    case "rate":
      return refusal.seconds === null
        ? t.refused.rate
        : t.refused.rateWait(Math.max(1, refusal.seconds));
    case "invalid":
      return t.refused.invalid;
    case "missing":
      return t.refused.missing;
    case "failed":
      return t.refused.failed;
  }
}

/** Whether the same text can be sent again by the button: a state that forbids writing is not retried. */
export function isRetryable(refusal: SendRefusal): boolean {
  return refusal.kind !== "conflict" && refusal.kind !== "missing";
}

/** Whether the answer says that the state of the thread is no longer the one on screen: the frame is read again. */
export function staleFrameRefusal(refusal: SendRefusal): boolean {
  return refusal.kind === "conflict" || refusal.kind === "missing";
}

// ------------------------------------------------------------------ the words of a space

/** The party an aparté is written to, and the one that does not see it. */
function partiesOfSpace(
  space: MessageChannel,
  frame: Pick<AgentConversationFrame, "brandName" | "creatorAlias">,
): { to: string; other: string } {
  const { brand, creator } = partiesOf(frame);
  return space === "creator_private"
    ? { to: creator, other: brand }
    : { to: brand, other: creator };
}

/** « Lu par … » : the sentence that names the readers of the space written to (20 §7.2 rule 3), above the field. */
export function composerAudienceOf(
  space: MessageChannel,
  frame: Pick<
    AgentConversationFrame,
    "brandName" | "creatorAlias" | "ownerAgentFirstName" | "agents"
  >,
): string {
  const { brand, creator } = partiesOf(frame);
  if (space === "common") {
    const names = agentNamesOf(frame);
    const agents =
      names.length === 0
        ? null
        : names.length === 1
          ? `${names[0]} (INFLUXX)`
          : `${names.slice(0, -1).join(", ")} et ${names[names.length - 1]} (INFLUXX)`;
    return t.audience.common(brand, creator, agents);
  }
  const { to, other } = partiesOfSpace(space, frame);
  return t.audience.private(to, other);
}

/**
 * What a screen reader hears when the agent changes space (20 §7.8): the space and, when writing is open there, who
 * reads what he writes. Said again at each change, whatever the space it comes back to.
 */
export function spaceAnnouncementOf(
  space: MessageChannel,
  frame: Parameters<typeof composerAudienceOf>[1],
  writable: boolean,
): string {
  const name = messages.agentConversations.spaces[space];
  return writable
    ? messages.agentThread.switchedTo(name, composerAudienceOf(space, frame))
    : messages.agentThread.switchedToReadOnly(name);
}

/** The text of the button: « Envoyer » in the common space, « Envoyer à ⟨partie⟩ seulement » in an aparté. */
export function sendWordsOf(
  space: MessageChannel,
  frame: Pick<AgentConversationFrame, "brandName" | "creatorAlias">,
): string {
  return space === "common"
    ? t.send.common
    : t.send.private(partiesOfSpace(space, frame).to);
}

export function placeholderOf(
  space: MessageChannel,
  frame: Pick<AgentConversationFrame, "brandName" | "creatorAlias">,
): string {
  return space === "common"
    ? t.placeholder.common
    : t.placeholder.private(partiesOfSpace(space, frame).to);
}

/**
 * Whether the field exists: absent when writing is closed (RG123). A participant writes in a thread that is not closed
 * nor archived (during a pause too: 0405); anyone else, or a closed thread, gets a sentence and no field.
 */
export function composerAvailabilityOf(
  frame: Pick<
    AgentConversationFrame,
    "state" | "isParticipant" | "writeRefusal"
  >,
): { open: true } | { open: false; words: string } {
  if (frame.state === "closed") {
    return { open: false, words: t.closed.closed };
  }
  if (frame.state === "archived") {
    return { open: false, words: t.closed.archived };
  }
  if (!frame.isParticipant || frame.writeRefusal === "not_participant") {
    return { open: false, words: t.closed.notParticipant };
  }
  if (frame.writeRefusal !== null) {
    return { open: false, words: t.refused.conversation_not_writable };
  }
  return { open: true };
}
