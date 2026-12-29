// The thread of an agent in three spaces, in words (docs/mvp/12 RG53 to RG57, RG123, RG133, RG153 to RG155; 17b §3.4.b;
// 20 §7.4, §7.5; D112, D132; archives/jalons/l4g/modele.md §2, §7; L4G-07). Pure functions, outside the components (CLAUDE.md §5).
// What the API served is shown as it came: the order of the messages and the unread numbers are its own. The space a
// message belongs to is the channel it was read in, never a field of the message. A text is plain text, laid out by the
// component as text nodes with its line breaks, never as markup; no amount, no rate (D48, D78); no id of an account
// reaches the screen but to find the first name of an agent in the frame.
import type {
  AgentConversationActivityResponse,
  AgentConversationFrame,
  AgentThreadMessage,
} from "@influx/contracts/backoffice-conversations";
import {
  MESSAGE_PAGE_MAX,
  type MessageChannel,
} from "@influx/contracts/conversations";
import { messages } from "@/messages/fr";
import {
  AGENT_SPACES,
  memberSpaceOf,
  spaceToOpen,
} from "./agent-conversations-view";
import { plainText } from "./team-selection-view";
import type { StatusTone } from "./ui/status-badge-classes";
import { formatDate, formatTime } from "./view-model";

const t = messages.agentThread;

export type { MessageChannel };

/** The words of a name, without hidden controls; null when nothing is left. */
function wordsOrNull(text: string | null | undefined): string | null {
  if (text === null || text === undefined) {
    return null;
  }
  const clean = plainText(text).trim();
  return clean === "" ? null : clean;
}

/** The brand and the creator as the screen names them: the served names, or the words of an unknown one. */
export function partiesOf(
  frame: Pick<AgentConversationFrame, "brandName" | "creatorAlias">,
): { brand: string; creator: string } {
  return {
    brand: wordsOrNull(frame.brandName) ?? t.unknownBrand,
    creator: wordsOrNull(frame.creatorAlias) ?? t.unknownCreator,
  };
}

/** The tone of the badge of the state of a thread (04 §5.7). */
export function stateToneOf(
  state: AgentConversationFrame["state"],
): StatusTone {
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

// ------------------------------------------------------------------ the three spaces

/** The unread messages of the participant by space, as the activity served them (null: not a participant's count). */
export function unreadOf(
  activity: AgentConversationActivityResponse,
): Record<MessageChannel, number | null> {
  const unread: Record<MessageChannel, number | null> = {
    advertiser_private: null,
    common: null,
    creator_private: null,
  };
  for (const channel of activity.channels) {
    unread[channel.channel] = channel.unreadCount;
  }
  return unread;
}

/** The date of the last message by space (null: none), the one fact the polling of a thread reads (D132). */
export function lastMessageAtOf(
  activity: AgentConversationActivityResponse,
  channel: MessageChannel,
): string | null {
  return (
    activity.channels.find((entry) => entry.channel === channel)
      ?.lastMessageAt ?? null
  );
}

/** The space the thread opens on: the one that has news, in the order of the selector, « À trois » otherwise. */
export function openingSpaceOf(
  activity: AgentConversationActivityResponse,
): MessageChannel {
  return spaceToOpen(unreadOf(activity));
}

/** One tab of the selector: the space, its written name and the number of unread messages when there are some. */
export type TabOption = {
  value: MessageChannel;
  label: string;
  count?: number;
  /** « 3 non lus »: what a screen reader hears of the count, in the name of the tab (20 §7.8). */
  countWords?: string;
  /** An aparté: its tab carries the padlock (20 §7.5). */
  isPrivate: boolean;
};

/** The three tabs in the order of the selector; a number only where a message waits. */
export function tabsOf(
  activity: AgentConversationActivityResponse,
  /** The spaces where a text is held: their tab says so (20 §7.2), the others are unchanged. */
  drafts?: Readonly<Record<MessageChannel, boolean>>,
  /** The spaces the thread has: all three, or the one of the member of a direct exchange (RG150). */
  spaces: readonly MessageChannel[] = AGENT_SPACES,
): TabOption[] {
  const unread = unreadOf(activity);
  return spaces.map((space) => {
    const count = unread[space] ?? 0;
    const label =
      drafts?.[space] === true
        ? `${t.tabs[space]} · ${t.draftMarker}`
        : t.tabs[space];
    const isPrivate = space !== "common";
    return count > 0
      ? {
          value: space,
          label,
          count,
          countWords: unreadWords(count),
          isPrivate,
        }
      : { value: space, label, isPrivate };
  });
}

/** Whether a string is one of the three spaces (the value a tab gives back). */
export function isSpace(value: string): value is MessageChannel {
  return AGENT_SPACES.some((space) => space === value);
}

/** What a screen reader hears of the unread messages of a space, which the tab shows as a number. */
export function unreadWords(count: number): string {
  return t.unreadCount(count);
}

/** The messages of a space reduced to what the scroll needs: how many, the first and the last (J3). */
export type ThreadSnapshot = {
  count: number;
  firstId: string | null;
  lastId: string | null;
};

export function snapshotOf(
  held: readonly Pick<AgentThreadMessage, "messageId">[],
): ThreadSnapshot {
  return {
    count: held.length,
    firstId: held[0]?.messageId ?? null,
    lastId: held[held.length - 1]?.messageId ?? null,
  };
}

/** How near the foot counts as « at the bottom »: about one line of text, in pixels. */
export const BOTTOM_TOLERANCE_PX = 24;

export function isAtBottom(
  scrollTop: number,
  clientHeight: number,
  scrollHeight: number,
): boolean {
  return scrollHeight - scrollTop - clientHeight <= BOTTOM_TOLERANCE_PX;
}

/** What the view does when the messages of a space change (J3): never a jump the agent did not ask for. */
export type ScrollPlan =
  | { action: "stay" }
  | { action: "bottom" }
  | { action: "keep-position" }
  | { action: "news"; added: number };

/**
 * First draw: the foot. Messages added at the head (« Messages plus anciens »): the position is kept. Messages added at
 * the tail: the foot if the agent was there or wrote the last one himself, otherwise the position stays and the news is
 * counted for « n nouveaux messages ↓ ».
 */
export function scrollPlanOf(
  before: ThreadSnapshot | null,
  after: ThreadSnapshot,
  wasAtBottom: boolean,
  lastIsOwn: boolean,
): ScrollPlan {
  if (after.count === 0) {
    return { action: "stay" };
  }
  if (before === null || before.count === 0) {
    return { action: "bottom" };
  }
  const tailMoved = after.lastId !== before.lastId;
  const headMoved = after.firstId !== before.firstId;
  if (!tailMoved && !headMoved) {
    return { action: "stay" };
  }
  if (headMoved && !tailMoved) {
    return { action: "keep-position" };
  }
  if (wasAtBottom || lastIsOwn) {
    return { action: "bottom" };
  }
  return { action: "news", added: Math.max(1, after.count - before.count) };
}

/** « 1 nouveau message ↓ »: the button that brings the agent to the foot. */
export function newsWords(count: number): string {
  return t.newMessages(count);
}

/** Who reads a space, in one sentence (20 §7.5): the common thread by the two parties, an aparté by one only. */
export function audienceOf(
  channel: MessageChannel,
  frame: Pick<AgentConversationFrame, "brandName" | "creatorAlias">,
): string {
  const { brand, creator } = partiesOf(frame);
  return t.audience[channel](brand, creator);
}

/** The sentence of an empty space. */
export function emptyChannelWords(
  channel: MessageChannel,
  frame: Pick<AgentConversationFrame, "brandName" | "creatorAlias">,
): string {
  const { brand, creator } = partiesOf(frame);
  switch (channel) {
    case "common":
      return t.emptyChannel.common;
    case "advertiser_private":
      return t.emptyChannel.private(brand);
    case "creator_private":
      return t.emptyChannel.private(creator);
  }
}

// ------------------------------------------------------------------ messages held

/** The messages held for the channel on screen: the pages read, oldest first, and whether older ones may exist. */
export type HeldMessages = {
  messages: AgentThreadMessage[];
  mayHaveEarlier: boolean;
};

export const NO_MESSAGES: HeldMessages = {
  messages: [],
  mayHaveEarlier: false,
};

/**
 * The last page the API served laid over what is held: the new messages are added at the end, in the API's order.
 * When the held ones are not part of the page (a long absence, more than a page of news) the page replaces them, so
 * that a gap is never drawn as continuity.
 */
export function mergeLatest(
  held: HeldMessages,
  latest: readonly AgentThreadMessage[],
): HeldMessages {
  const last = held.messages[held.messages.length - 1];
  const at =
    last === undefined
      ? -1
      : latest.findIndex((message) => message.messageId === last.messageId);
  if (last === undefined || at < 0) {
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

/** An older page laid before what is held. */
export function mergeEarlier(
  held: HeldMessages,
  earlier: readonly AgentThreadMessage[],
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

/** The date of the closure when a held message tells it (the last `conversation.closed`), else null. */
export function closedAtOf(held: readonly AgentThreadMessage[]): string | null {
  for (let at = held.length - 1; at >= 0; at -= 1) {
    if (held[at]?.systemEventCode === "conversation.closed") {
      return held[at]?.createdAt ?? null;
    }
  }
  return null;
}

// ------------------------------------------------------------------ the lines of a thread

/** One line of the thread as it is drawn: a day, a message of the system, or a bubble. */
export type ThreadEntry =
  | { kind: "day"; key: string; label: string }
  | { kind: "system"; key: string; text: string; time: string }
  | {
      kind: "bubble";
      key: string;
      /** The reader's messages are on the right; the others on the left. */
      side: "self" | "other";
      /** The name written above the text, on every message. */
      author: string;
      /** The written mark of the role, on every message: « INFLUXX », « Marque », « Créateur ». */
      role: string;
      /** Plain text with its line breaks; the component lays it out as text, never as markup. */
      body: string;
      time: string;
    };

/** The words of the system messages, by their code (RG14): the key under `agentThread.system`, never a stored text. */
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
};

/** « Prénom — INFLUXX », the suffix written here and never stored; « INFLUXX » alone when the first name is unknown. */
export function agentLabelOf(name: string | null | undefined): string {
  const clean = wordsOrNull(name);
  return clean === null ? t.bubble.agentUnnamed : t.bubble.agent(clean);
}

/** A system message in words: the code picks the sentence, the frame gives the first name of an agent it names. */
export function systemTextOf(
  message: Pick<AgentThreadMessage, "systemEventCode" | "systemParams">,
  frame: Pick<AgentConversationFrame, "agents">,
): string {
  const key =
    message.systemEventCode === null
      ? undefined
      : SYSTEM_KEYS[message.systemEventCode];
  if (key === undefined) {
    return t.system.unknown;
  }
  const params = message.systemParams;
  const named = frame.agents.find(
    (agent) => agent.accountId === params?.agentId,
  );
  const agent = wordsOrNull(named?.firstName) ?? t.bubble.roleAgent;
  switch (key) {
    case "agentJoined":
      return t.system.agentJoined(agent);
    case "agentLeft":
      return t.system.agentLeft(agent);
    case "writeDisabled":
      return t.system.writeDisabled(
        params?.side === "creator"
          ? t.system.parties.creator
          : t.system.parties.advertiser,
      );
    case "opened":
      return t.system.opened;
    case "ownerChanged":
      return t.system.ownerChanged;
    case "paused":
      return t.system.paused;
    case "resumed":
      return t.system.resumed;
    case "closed":
      return t.system.closed;
    case "reopened":
      return t.system.reopened;
    case "archived":
      return t.system.archived;
    case "accountDeleted":
      return t.system.accountDeleted;
    case "closedByBlock":
      return t.system.closedByBlock;
    default:
      return t.system.unknown;
  }
}

function dayKeyOf(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

/**
 * The lines of a space, in the API's order, a day line before the first message of each day. The reader's own
 * messages go to the right with their first name and « INFLUXX »; a colleague's to the left with « Prénom — INFLUXX »;
 * the brand and the creator to the left with their written name and role. Every bubble says its author and its role
 * in words.
 */
export function entriesOf(
  held: readonly AgentThreadMessage[],
  frame: Pick<AgentConversationFrame, "agents" | "brandName" | "creatorAlias">,
  viewerName: string | null,
): ThreadEntry[] {
  const { brand, creator } = partiesOf(frame);
  const entries: ThreadEntry[] = [];
  let day = "";
  for (const message of held) {
    const key = dayKeyOf(new Date(message.createdAt));
    if (key !== day) {
      day = key;
      entries.push({
        kind: "day",
        key: `day-${message.messageId}`,
        label: formatDate(message.createdAt),
      });
    }
    const time = formatTime(message.createdAt);
    if (message.kind === "system") {
      entries.push({
        kind: "system",
        key: message.messageId,
        text: systemTextOf(message, frame),
        time,
      });
      continue;
    }
    const body = plainText(message.body ?? "");
    const base = {
      kind: "bubble",
      key: message.messageId,
      body,
      time,
    } as const;
    switch (message.author) {
      case "self":
        entries.push({
          ...base,
          side: "self",
          author: agentLabelOf(viewerName),
          role: t.bubble.roleAgent,
        });
        break;
      case "agent":
        entries.push({
          ...base,
          side: "other",
          author: agentLabelOf(message.agentFirstName),
          role: t.bubble.roleAgent,
        });
        break;
      case "advertiser":
        entries.push({
          ...base,
          side: "other",
          author: brand,
          role: t.bubble.roleBrand,
        });
        break;
      case "creator":
        entries.push({
          ...base,
          side: "other",
          author: creator,
          role: t.bubble.roleCreator,
        });
        break;
      case null:
        entries.push({
          ...base,
          side: "other",
          author: messages.agentConversations.row.authors.unknown,
          role: t.system.label,
        });
        break;
    }
  }
  return entries;
}

// ------------------------------------------------------------------ states and notices

/** The band that says the thread is not open to writing (RG123), or null; the date of a closure comes from the thread. */
export type StateBand = { tone: "info" | "warning"; text: string };

export function stateBandOf(
  frame: Pick<AgentConversationFrame, "state" | "lastActivityAt">,
  closedAt: string | null,
): StateBand | null {
  switch (frame.state) {
    case "paused":
      return { tone: "warning", text: t.state.paused };
    case "closed":
      return {
        tone: "info",
        text: t.state.closed(formatDate(closedAt ?? frame.lastActivityAt)),
      };
    case "archived":
      return { tone: "info", text: t.state.archived };
    case "open":
    case "active":
      return null;
  }
}

/**
 * The notice « Lecture enregistrée » (RG153): said to the agent who reads, never a screen of reason to a participant.
 * The first name is the reader's own, which the session served.
 */
export function loggedWords(
  viewerName: string | null,
  readAt: string,
  /** The reason a reader who does not take part chose; absent for a participant (« suivi de l’affaire »). */
  reason?: string,
): string {
  const name = wordsOrNull(viewerName);
  const date = `${formatDate(readAt)} ${formatTime(readAt)}`;
  if (reason !== undefined) {
    return name === null
      ? t.loggedWithAnonymous(reason, date)
      : t.loggedWith(name, reason, date);
  }
  return name === null ? t.loggedAnonymous(date) : t.logged(name, date);
}

/** One fact of the column of context. */
export type ContextFact = { label: string; value: string };

/** The spaces of a thread: the three of an introduction, the aparté of the member alone for a direct exchange (RG150). */
export function spacesOf(
  frame: Pick<AgentConversationFrame, "kind" | "brandName" | "creatorAlias">,
): readonly MessageChannel[] {
  return frame.kind === "direct" ? [memberSpaceOf(frame)] : AGENT_SPACES;
}

/** The member of a direct exchange: the brand or the creator the frame names, as words. */
function directMemberOf(
  frame: Pick<AgentConversationFrame, "brandName" | "creatorAlias">,
): string {
  return (
    wordsOrNull(frame.brandName) ??
    wordsOrNull(frame.creatorAlias) ??
    messages.agentConversations.row.direct.unknownMember
  );
}

/** The context column: reference, brand, creator, campaign, state, dates; never an amount nor a rate (D78). */
export function contextOf(frame: AgentConversationFrame): ContextFact[] {
  const { brand, creator } = partiesOf(frame);
  const c = t.context;
  if (frame.kind === "direct") {
    const subject = wordsOrNull(frame.subject);
    return [
      { label: c.kind, value: c.directKind },
      { label: c.member, value: directMemberOf(frame) },
      ...(subject === null ? [] : [{ label: c.subject, value: subject }]),
      { label: c.campaign, value: c.noCampaign },
      {
        label: c.state,
        value: messages.agentConversations.row.states[frame.state],
      },
      {
        label: c.openedAt,
        value: `${formatDate(frame.openedAt)} ${formatTime(frame.openedAt)}`,
      },
      {
        label: c.lastActivity,
        value: `${formatDate(frame.lastActivityAt)} ${formatTime(frame.lastActivityAt)}`,
      },
    ];
  }
  const campaignTitle = wordsOrNull(frame.campaignTitle);
  const campaignReference = wordsOrNull(frame.campaignReference);
  const campaign =
    frame.campaignId === null
      ? c.noCampaign
      : [
          campaignTitle ?? messages.agentConversations.row.untitledCampaign,
          campaignReference,
        ]
          .filter((part) => part !== null)
          .join(" · ");
  return [
    {
      label: c.reference,
      value:
        wordsOrNull(frame.reference) ??
        messages.agentConversations.row.noReference,
    },
    { label: c.brand, value: brand },
    { label: c.creator, value: creator },
    { label: c.campaign, value: campaign },
    {
      label: c.state,
      value: messages.agentConversations.row.states[frame.state],
    },
    {
      label: c.openedAt,
      value: `${formatDate(frame.openedAt)} ${formatTime(frame.openedAt)}`,
    },
    {
      label: c.lastActivity,
      value: `${formatDate(frame.lastActivityAt)} ${formatTime(frame.lastActivityAt)}`,
    },
  ];
}

/** The agents of the thread, the responsible one first, each once; the names are first names only. */
export function agentNamesOf(
  frame: Pick<AgentConversationFrame, "ownerAgentFirstName" | "agents">,
): string[] {
  const names: string[] = [];
  for (const name of [
    frame.ownerAgentFirstName,
    ...frame.agents.map((agent) => agent.firstName),
  ]) {
    const clean = wordsOrNull(name);
    if (clean !== null && !names.includes(clean)) {
      names.push(clean);
    }
  }
  return names;
}

/** The head of the thread: the title with its reference, and the parties under it. */
export function headerOf(frame: AgentConversationFrame): {
  title: string;
  parties: string;
  /** « Suivi par : Alice, Bruno », or null when no agent is named: the head keeps it when the context is folded. */
  followedBy: string | null;
} {
  const { brand, creator } = partiesOf(frame);
  const reference = wordsOrNull(frame.reference);
  const names = agentNamesOf(frame);
  if (frame.kind === "direct") {
    const subject = wordsOrNull(frame.subject);
    return {
      title:
        subject === null
          ? t.header.directNoSubject
          : t.header.directTitle(subject),
      parties: t.header.directParties(directMemberOf(frame)),
      followedBy:
        names.length === 0 ? null : t.header.followedBy(names.join(", ")),
    };
  }
  return {
    title:
      reference === null ? t.header.noReference : t.header.title(reference),
    parties: t.header.parties(brand, creator),
    followedBy:
      names.length === 0 ? null : t.header.followedBy(names.join(", ")),
  };
}
