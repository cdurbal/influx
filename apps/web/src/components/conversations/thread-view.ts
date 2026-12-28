// The view of a thread (docs/mvp/12 RG5 to RG7, RG14, RG28, RG32, RG41, RG53, RG54, RG123, RG129, RG133; 17 §4.7; 20 §7;
// D45 to D48, D78; archives/jalons/l4f/modele.md §8): pure functions, outside the components (CLAUDE.md §5). What the API
// served is shown as it came: the order of the messages, the unread numbers, the refusals a write would meet and the
// cursor of the other party are its own. Nothing is decided here beyond the shape of the screen: which space a
// message belongs to is the channel it was read in, never a field of the message; no account id ever reaches this
// file (the contract serves `self`, `other_party`, or an agent by its first name).
import {
  MESSAGE_PAGE_MAX,
  type ConversationFrame,
  type MessageChannel,
  type ThreadMessage,
} from "@influx/contracts/conversations";
import type { MemberDocument } from "@influx/contracts/message-document";
import type { StatusTone } from "@/components/member/ui/status-badge-classes";
import type { ConversationSpace } from "./conversations-view";
import {
  documentEntryOf,
  documentsOfChannel,
  type DocumentEntry,
} from "./document-card-view";

/** A translation function of the screen as the pure functions take it: a key and its values. */
export type Say = (
  key: string,
  values?: Record<string, string | number>,
) => string;

/** The role of the reader: a brand (`advertiser`) or a creator. */
export type Viewer = "advertiser" | "creator";

/** The channel a space reads: « À trois » is the common one, the other is the reader's own aparté (RG120). */
export function channelOf(
  space: ConversationSpace,
  viewer: Viewer,
): MessageChannel {
  if (space === "common") {
    return "common";
  }
  return viewer === "advertiser" ? "advertiser_private" : "creator_private";
}

/** The space an address names; both addresses of a thread open the same screen. */
export const SPACES: readonly ConversationSpace[] = ["common", "private"];

/** The agents named in the thread, the responsible one first, each once (RG129). */
export function agentNamesOf(
  frame: Pick<ConversationFrame, "ownerAgentFirstName" | "agentFirstNames">,
): string[] {
  const names: string[] = [];
  for (const name of [frame.ownerAgentFirstName, ...frame.agentFirstNames]) {
    if (name !== null && name.trim() !== "" && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** « Prénom — INFLUXX » (RG5), the suffix written here and never stored; « INFLUXX » alone when the first name is unknown. */
export function agentLabelOf(name: string | null, say: Say): string {
  return name === null || name.trim() === ""
    ? say("agent.unnamed")
    : say("agent.named", { name });
}

/** The agents of the thread as one sentence's worth: « Thomas — INFLUXX et Lina — INFLUXX ». */
export function agentsLineOf(
  frame: Pick<ConversationFrame, "ownerAgentFirstName" | "agentFirstNames">,
  say: Say,
  list: (items: readonly string[]) => string,
): string {
  const names = agentNamesOf(frame);
  return names.length === 0
    ? say("agent.unnamed")
    : list(names.map((name) => agentLabelOf(name, say)));
}

/** The other party as the screen names it: the name the API served, or the word of an erased account. */
export function otherPartyOf(
  frame: Pick<ConversationFrame, "otherPartyName">,
  viewer: Viewer,
  say: Say,
): string {
  return (
    frame.otherPartyName ??
    say(viewer === "advertiser" ? "party.creatorErased" : "party.brandErased")
  );
}

/** The tone of the badge of the state of a thread (04 §5.7). */
export function threadToneOf(state: ConversationFrame["state"]): StatusTone {
  switch (state) {
    case "open":
      return "info";
    case "active":
      return "success";
    case "paused":
      return "warning";
    case "closed":
    case "archived":
      return "neutral";
  }
}

/** One of the two tabs of the selector (20 §7.8): its written label, its number, its accessible name. */
export type TabView = {
  space: ConversationSpace;
  label: string;
  unread: number;
  /** Whether a draft waits in the space: the tab says so in a word and an icon (20 §7.2 rule 2). */
  draft: boolean;
  /** The words a screen reader reads: the label, the unread messages, the draft kept (20 §7.8). */
  name: string;
};

/** The number of unread messages of a space, as the frame served it (RG118). */
export function unreadOf(
  frame: Pick<ConversationFrame, "unreadCommon" | "unreadPrivate">,
  space: ConversationSpace,
): number {
  return space === "common" ? frame.unreadCommon : frame.unreadPrivate;
}

/** The selector of the spaces: « À trois » and « INFLUXX · en privé », unread and draft in the accessible name. */
export function tabsOf(
  frame: Pick<ConversationFrame, "unreadCommon" | "unreadPrivate">,
  drafts: Readonly<Record<ConversationSpace, boolean>>,
  say: Say,
): TabView[] {
  return SPACES.map((space) => {
    const label = say(`tabs.${space}`);
    const unread = unreadOf(frame, space);
    const parts = [label];
    if (unread > 0) {
      parts.push(say("tabs.unread", { count: unread }));
    }
    if (drafts[space]) {
      parts.push(say("tabs.draft"));
    }
    return {
      space,
      label,
      unread,
      draft: drafts[space],
      name: parts.join(", "),
    };
  });
}

/** The tab a key moves to, in the order of the selector (arrows, Home, End); null for any other key. */
export function tabAfterKey(
  space: ConversationSpace,
  key: string,
): ConversationSpace | null {
  const index = SPACES.indexOf(space);
  switch (key) {
    case "ArrowRight":
    case "ArrowDown":
      return SPACES[(index + 1) % SPACES.length] ?? null;
    case "ArrowLeft":
    case "ArrowUp":
      return SPACES[(index + SPACES.length - 1) % SPACES.length] ?? null;
    case "Home":
      return SPACES[0] ?? null;
    case "End":
      return SPACES[SPACES.length - 1] ?? null;
    default:
      return null;
  }
}

/** What the screen reader hears when a space comes on screen (20 §7.8): the space and who reads it (20 §7.5). */
export function spaceAnnouncementOf(
  space: ConversationSpace,
  frame: ConversationFrame,
  viewer: Viewer,
  say: Say,
  list: (items: readonly string[]) => string,
): string {
  const other = otherPartyOf(frame, viewer, say);
  const agents = agentsLineOf(frame, say, list);
  return space === "common"
    ? say("announce.common", { other, agents })
    : say("announce.private", { other, agents });
}

// ---------------------------------------------------------------- messages

/** The messages held for a channel: the pages read, oldest first, and whether older ones may exist. */
export type HeldMessages = {
  messages: ThreadMessage[];
  mayHaveEarlier: boolean;
};

export const NO_MESSAGES: HeldMessages = {
  messages: [],
  mayHaveEarlier: false,
};

/**
 * The last page the API served (re-read every 5 s) laid over what is held: the new messages are added at the end, in the
 * API's order. When the held ones are not part of the page (a long absence, more than a page of news), the page replaces
 * them, so that a gap is never drawn as continuity.
 */
export function mergeLatest(
  held: HeldMessages,
  latest: readonly ThreadMessage[],
): HeldMessages {
  const last = held.messages[held.messages.length - 1];
  if (last === undefined) {
    return {
      messages: [...latest],
      mayHaveEarlier: latest.length >= MESSAGE_PAGE_MAX,
    };
  }
  const at = latest.findIndex(
    (message) => message.messageId === last.messageId,
  );
  if (at < 0) {
    return {
      messages: [...latest],
      mayHaveEarlier: latest.length >= MESSAGE_PAGE_MAX,
    };
  }
  const known = new Set(held.messages.map((message) => message.messageId));
  const fresh = latest.slice(at + 1).filter((m) => !known.has(m.messageId));
  return fresh.length === 0
    ? held
    : { ...held, messages: [...held.messages, ...fresh] };
}

/** An older page (messages before the first held one) laid before what is held. */
export function mergeEarlier(
  held: HeldMessages,
  earlier: readonly ThreadMessage[],
): HeldMessages {
  const known = new Set(held.messages.map((message) => message.messageId));
  return {
    messages: [
      ...earlier.filter((message) => !known.has(message.messageId)),
      ...held.messages,
    ],
    mayHaveEarlier: earlier.length >= MESSAGE_PAGE_MAX,
  };
}

/** The id the page of older messages is read before: the first held message. */
export function earlierKeyOf(held: HeldMessages): string | null {
  return held.messages[0]?.messageId ?? null;
}

/**
 * The message the read cursor of a channel moves to (RG52), or null when nothing new is on screen: the last message held,
 * unless it is the one already sent.
 */
export function cursorToSend(
  held: HeldMessages,
  sent: string | null,
): string | null {
  const last = held.messages[held.messages.length - 1];
  return last === undefined || last.messageId === sent ? null : last.messageId;
}

/** One line of the thread as it is drawn (17 §4.7, §4.8): a day, a message of the system, a document or a bubble. */
export type ThreadEntry =
  | { kind: "day"; key: string; label: string }
  | DocumentEntry
  | { kind: "system"; key: string; text: string; time: string }
  | {
      kind: "bubble";
      key: string;
      side: "self" | "other" | "agent";
      /** The name written above the text: « Vous », the other party, « Prénom — INFLUXX » (RG5). */
      author: string;
      /** The written mark of the role (RG7): « Créateur », « Marque », « INFLUXX »; null for the reader. */
      role: string | null;
      body: string;
      time: string;
      /** « lu » under a message of the reader, in the common space and between the two parties only (RG53, RG54). */
      read: boolean;
    };

/** The words of the system messages, by their code (RG14): the key under `thread.system`, never a stored text. */
const SYSTEM_KEYS: Readonly<Record<string, string>> = {
  "conversation.opened": "opened",
  "agent.joined": "agentJoined",
  "agent.left": "agentLeft",
  "agent.owner_changed": "ownerChanged",
  "conversation.paused": "paused",
  "conversation.resumed": "resumed",
  "conversation.closed": "closed",
  "conversation.reopened": "reopened",
  "conversation.archived": "archived",
  "party.write_disabled": "writeDisabled",
  "party.account_deleted": "accountDeleted",
  "conversation.write_closed_by_block": "closedByBlock",
  "document.available": "documentAvailable",
  "document.shared": "documentShared",
  "recap.proposed": "recapProposed",
  "recap.agreed": "recapAgreed",
};

/** A system message in the language of the reader: the code picks the sentence, the served first names fill it (RG14). */
export function systemTextOf(
  message: Pick<ThreadMessage, "systemEventCode" | "systemParams">,
  frame: Pick<ConversationFrame, "reference" | "campaignTitle">,
  say: Say,
): string {
  const key =
    message.systemEventCode === null
      ? undefined
      : SYSTEM_KEYS[message.systemEventCode];
  if (key === undefined) {
    return say("system.unknown");
  }
  const params = message.systemParams;
  const agent = agentLabelOf(params?.agentFirstName ?? null, say);
  switch (key) {
    case "opened":
      return say("system.opened", { reference: frame.reference ?? "" });
    case "agentJoined":
    case "agentLeft":
      return say(`system.${key}`, { agent });
    case "ownerChanged":
      return say("system.ownerChanged", {
        from: agentLabelOf(params?.fromAgentFirstName ?? null, say),
        to: agentLabelOf(params?.toAgentFirstName ?? null, say),
      });
    default:
      return say(`system.${key}`);
  }
}

function dayKeyOf(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

/** A moment as a day and as a time, in the language and the zone of the reader. */
export type Clock = {
  day: (iso: string) => string;
  time: (iso: string) => string;
};

export function clockOf(locale: string): Clock {
  const day = new Intl.DateTimeFormat(locale, { dateStyle: "long" });
  const time = new Intl.DateTimeFormat(locale, { timeStyle: "short" });
  return {
    day: (iso) => day.format(new Date(iso)),
    time: (iso) => time.format(new Date(iso)),
  };
}

/** The ids of the messages the other party has read: everything up to its cursor in the common space (RG53). */
export function readIdsOf(
  messages: readonly ThreadMessage[],
  otherPartyReadMessageId: string | null,
): ReadonlySet<string> {
  const at =
    otherPartyReadMessageId === null
      ? -1
      : messages.findIndex(
          (message) => message.messageId === otherPartyReadMessageId,
        );
  return new Set(messages.slice(0, at + 1).map((m) => m.messageId));
}

/**
 * The lines of a space, in the API's order, a day line before the first message of each day. A bubble is the reader's
 * (right, « Vous »), the other party's (its name, the written role) or an agent's (« Prénom — INFLUXX », written mark).
 * The accusé « lu » exists for the reader's own messages in the common space, never for an agent, never in an aparté
 * (RG53, RG54, RG133).
 */
export function entriesOf(
  space: ConversationSpace,
  messages: readonly ThreadMessage[],
  frame: ConversationFrame,
  viewer: Viewer,
  clock: Clock,
  say: Say,
  /**
   * The documents the API served for the reader (17 §4.8), or null while they are not known. The messages carry no
   * identifier of a document: the card is drawn from this list, at the moment the document stands at (RG72), and the
   * two system lines that announce a document (`document.available`, `document.shared`) are not drawn beside it.
   */
  documents: readonly MemberDocument[] | null = null,
): ThreadEntry[] {
  const read =
    space === "common"
      ? readIdsOf(messages, frame.otherPartyReadMessageId)
      : new Set<string>();
  const other = otherPartyOf(frame, viewer, say);
  const cards =
    documents === null
      ? []
      : documentsOfChannel(documents, channelOf(space, viewer)).flatMap(
          (document) => {
            const entry = documentEntryOf(document, {
              say,
              other,
              day: clock.day,
            });
            return entry === null ? [] : [entry];
          },
        );
  const entries: ThreadEntry[] = [];
  let day = "";
  const startDay = (moment: string, anchor: string) => {
    const key = dayKeyOf(new Date(moment));
    if (key !== day) {
      day = key;
      entries.push({
        kind: "day",
        key: `day-${anchor}`,
        label: clock.day(moment),
      });
    }
  };
  let next = 0;
  // the cards that stand before a moment, in their order
  const flushBefore = (moment: string | null) => {
    while (next < cards.length) {
      const card = cards[next];
      if (
        card === undefined ||
        (moment !== null && new Date(card.at) >= new Date(moment))
      ) {
        return;
      }
      startDay(card.at, card.key);
      entries.push(card);
      next += 1;
    }
  };
  for (const message of messages) {
    if (
      documents !== null &&
      (message.systemEventCode === "document.available" ||
        message.systemEventCode === "document.shared")
    ) {
      continue;
    }
    flushBefore(message.createdAt);
    startDay(message.createdAt, message.messageId);
    const time = clock.time(message.createdAt);
    if (message.kind === "system") {
      entries.push({
        kind: "system",
        key: message.messageId,
        text: systemTextOf(message, frame, say),
        time,
      });
      continue;
    }
    const body = message.body ?? "";
    if (message.author === "self") {
      entries.push({
        kind: "bubble",
        key: message.messageId,
        side: "self",
        author: say("bubble.self"),
        role: null,
        body,
        time,
        read: read.has(message.messageId),
      });
    } else if (message.author === "agent") {
      entries.push({
        kind: "bubble",
        key: message.messageId,
        side: "agent",
        author: agentLabelOf(message.agentFirstName, say),
        role: say("bubble.roleAgent"),
        body,
        time,
        read: false,
      });
    } else {
      entries.push({
        kind: "bubble",
        key: message.messageId,
        side: "other",
        author: other,
        role: say(
          viewer === "advertiser" ? "bubble.roleCreator" : "bubble.roleBrand",
        ),
        body,
        time,
        read: false,
      });
    }
  }
  flushBefore(null);
  return entries;
}

/** Whether a space holds a message of a person (the opening line of the system does not count): the invite shows when not. */
export function hasPersonMessage(messages: readonly ThreadMessage[]): boolean {
  return messages.some((message) => message.kind === "member");
}

// ---------------------------------------------------------------- states

/** The encart that replaces the writing zone (RG32, RG39, RG123, RG126): its sentence, and whether it points to the aparté. */
export type Encart = {
  kind:
    | "paused"
    | "blocked"
    | "closed"
    | "archived"
    | "suspended"
    | "left"
    | "unwritable";
  /** The key under `thread.encart` and its values. */
  key: string;
  values: Record<string, string | number>;
  /** Pause of the common space: the encart sends the member to its own aparté, which stays open (RG123). */
  toPrivate: boolean;
};

/**
 * The encart of a space, from the refusal the API says a write would meet there and the state of the thread, never from
 * a reason: the motif of a pause or a closure is neutral for a party (RG32), the sentence is the same whatever was said.
 * `closedAt` is the date of the closure when the screen holds it.
 */
export function encartOf(
  frame: Pick<
    ConversationFrame,
    "state" | "commonWriteRefusal" | "privateWriteRefusal" | "lastActivityAt"
  >,
  space: ConversationSpace,
  closedAt: string | null,
  clock: Clock,
): Encart | null {
  const refusal =
    space === "common" ? frame.commonWriteRefusal : frame.privateWriteRefusal;
  if (refusal === null) {
    return null;
  }
  switch (refusal) {
    case "conversation_paused": {
      // The pause of the common space points to the aparté only while the aparté stays open (RG123).
      const toPrivate =
        space === "common" && frame.privateWriteRefusal === null;
      return {
        kind: "paused",
        key: toPrivate ? "pausedCommon" : "paused",
        values: {},
        toPrivate,
      };
    }
    case "pair_blocked":
      return {
        kind: "blocked",
        key:
          frame.privateWriteRefusal === null ? "blockedWithPrivate" : "blocked",
        values: {},
        toPrivate: space === "common" && frame.privateWriteRefusal === null,
      };
    case "account_suspended":
      return {
        kind: "suspended",
        key: "suspended",
        values: {},
        toPrivate: false,
      };
    case "message_not_allowed":
      return { kind: "left", key: "left", values: {}, toPrivate: false };
    // L4J: the common channel of a direct exchange is never written to; its own screen is a later line's
    case "direct_channel_forbidden":
    case "conversation_not_writable":
      if (frame.state === "closed") {
        // Nothing can be written after a closure: the last activity is its date when the message itself is not held.
        const date = closedAt ?? frame.lastActivityAt;
        return {
          kind: "closed",
          key: "closed",
          values: { date: clock.day(date) },
          toPrivate: false,
        };
      }
      if (frame.state === "archived") {
        return {
          kind: "archived",
          key: "archived",
          values: {},
          toPrivate: false,
        };
      }
      return {
        kind: "unwritable",
        key: "unwritable",
        values: {},
        toPrivate: false,
      };
  }
}

/** The date of the closure when a held message tells it (the last `conversation.closed`), else null. */
export function closedAtOf(messages: readonly ThreadMessage[]): string | null {
  for (let at = messages.length - 1; at >= 0; at -= 1) {
    const message = messages[at];
    if (message?.systemEventCode === "conversation.closed") {
      return message.createdAt;
    }
  }
  return null;
}
