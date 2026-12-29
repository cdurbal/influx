// The list « Conversations » of an agent, in words (docs/mvp/12 RG153 to RG155; 17b §3.4.e; 20 §7.4; D112, D113, D132;
// archives/jalons/l4g/modele.md §2, §7; L4G-07). Pure functions, outside the components (CLAUDE.md §5). The list is the API's, in
// the order it served (most recent activity first): nothing is sorted, counted or summed here beyond the grouping the
// agent asks for. A row says the parties, the campaign, the state when it is not active, the author, the space and the
// date of the last message and the unread messages by space in the order of the selector; never an excerpt of a message
// (RG155) and never an amount nor a rate (D48, D78). The search says it does not read the messages (RG154). A direct
// exchange with INFLUXX (L4J-09; RG147, RG150, RG154) names its member, « Hors campagne » and its subject, the one text
// of the member the list carries (the subject, never a message); it has one space only, its member's aparté, and no
// introduction, no reference, no second party.
import type {
  AgentConversationListResponse,
  AgentConversationSummary,
} from "@influx/contracts/backoffice-conversations";
import {
  CONVERSATION_PAGE_SIZE,
  type MessageChannel,
} from "@influx/contracts/conversations";
import { messages } from "@/messages/fr";
import { plainText } from "./team-selection-view";
import { formatShortDateTime } from "./view-model";

const t = messages.agentConversations;

/** The address of the screen, and of the thread of a conversation (`${LIST}/${id}`). */
export const AGENT_CONVERSATIONS_LIST = "/conversations";

/** The three spaces of a thread, always in this order: brand on the left, « À trois » between, creator on the right (D112). */
export const AGENT_SPACES: readonly MessageChannel[] = [
  "advertiser_private",
  "common",
  "creator_private",
];

/** The cadences of D132, in milliseconds: the channel on screen, the frame of a thread, the list. */
export const POLL_MS = {
  channel: 5_000,
  conversation: 15_000,
  list: 30_000,
} as const;

/** The longest delay a run of failures reaches. */
export const POLL_BACKOFF_MAX_MS = 60_000;

/** The delay before the next read: the base delay doubled for each failure in a row, 60 s at most. */
export function pollDelayOf(baseMs: number, failures: number): number {
  const doubled = baseMs * 2 ** Math.max(0, Math.floor(failures));
  return Math.min(doubled, Math.max(baseMs, POLL_BACKOFF_MAX_MS));
}

/**
 * The space that has news (modele §7, 12 RG154): the first with unread messages in the order of the selector, « À trois »
 * when none has. A count the API does not give (`null`) is no news.
 */
export function spaceToOpen(
  unread: Readonly<Record<MessageChannel, number | null>>,
): MessageChannel {
  return AGENT_SPACES.find((space) => (unread[space] ?? 0) > 0) ?? "common";
}

/** The address a conversation opens: « À trois » is the thread itself, the other two have their own address (modele §7). */
export function threadHref(id: string, space: MessageChannel): string {
  switch (space) {
    case "advertiser_private":
      return `${AGENT_CONVERSATIONS_LIST}/${id}/marque`;
    case "creator_private":
      return `${AGENT_CONVERSATIONS_LIST}/${id}/createur`;
    case "common":
      return `${AGENT_CONVERSATIONS_LIST}/${id}`;
  }
}

/** The space an address names: the segment after the id, or none (the screen then opens where the news is). */
export function spaceOfSegment(
  segment: string | undefined,
): MessageChannel | null {
  switch (segment) {
    case "marque":
      return "advertiser_private";
    case "createur":
      return "creator_private";
    default:
      return null;
  }
}

/** One space of a row: its written name and its number of unread messages, digits and words. */
export type UnreadView = {
  space: MessageChannel;
  name: string;
  count: number;
  words: string;
};

export type AgentConversationRow = {
  id: string;
  /** A direct exchange with INFLUXX: its member, « Hors campagne » and its subject, no reference, no second party. */
  isDirect: boolean;
  /** The head of the line: the reference of an introduction, the member of a direct exchange. */
  title: string;
  /** A direct exchange: the member's own subject as plain text, or the words of no subject; null for an introduction. */
  subject: string | null;
  /** « Aucun message depuis longtemps »: the dormant signal of a direct exchange (AL77), else null. */
  dormantWords: string | null;
  reference: string;
  brand: string;
  creator: string;
  campaign: string | null;
  campaignKey: string | null;
  state: AgentConversationSummary["state"];
  stateWords: string;
  /** Only a conversation that is not active says its state (17b §3.4.e). */
  showState: boolean;
  lastActivityAt: string;
  lastMessage: string;
  awaitingReply: boolean;
  awaitingWords: string | null;
  unread: UnreadView[];
  opens: MessageChannel;
  href: string;
};

function wordsOrNull(text: string | null): string | null {
  if (text === null) {
    return null;
  }
  const clean = plainText(text).trim();
  return clean === "" ? null : clean;
}

function authorWords(
  last: NonNullable<AgentConversationSummary["lastMessage"]>,
): string {
  const authors = t.row.authors;
  switch (last.author) {
    case "self":
      return authors.self;
    case "advertiser":
      return authors.advertiser;
    case "creator":
      return authors.creator;
    case "agent": {
      const name = wordsOrNull(last.agentFirstName);
      return name === null ? authors.agentUnnamed : authors.agent(name);
    }
    case null:
      return authors.unknown;
  }
}

/**
 * The space of the member of a direct exchange: his own aparté, on the brand's side when a brand is named, else the
 * creator's. An exchange has no other space (RG150), so nothing else is listed nor opened for it.
 */
export function memberSpaceOf(
  frame: Pick<AgentConversationSummary, "brandName" | "creatorAlias">,
): MessageChannel {
  return wordsOrNull(frame.brandName) !== null ||
    wordsOrNull(frame.creatorAlias) === null
    ? "advertiser_private"
    : "creator_private";
}

export function rowOf(summary: AgentConversationSummary): AgentConversationRow {
  const isDirect = summary.kind === "direct";
  const memberSpace = memberSpaceOf(summary);
  const unreadCounts: Record<MessageChannel, number> = {
    advertiser_private: summary.unread.advertiserPrivate,
    common: summary.unread.common,
    creator_private: summary.unread.creatorPrivate,
  };
  const opens = isDirect ? memberSpace : spaceToOpen(unreadCounts);
  const memberName =
    wordsOrNull(summary.brandName) ?? wordsOrNull(summary.creatorAlias);
  const campaignTitle = wordsOrNull(summary.campaignTitle);
  const campaignReference = wordsOrNull(summary.campaignReference);
  const campaign = isDirect
    ? t.group.noCampaign
    : summary.campaignId === null
      ? null
      : campaignTitle === null
        ? t.row.untitledCampaign
        : campaignReference === null
          ? campaignTitle
          : `${campaignTitle} · ${campaignReference}`;
  return {
    id: summary.conversationId,
    isDirect,
    title: isDirect
      ? (memberName ?? t.row.direct.unknownMember)
      : (wordsOrNull(summary.reference) ?? t.row.noReference),
    subject: isDirect
      ? (wordsOrNull(summary.subject) ?? t.row.direct.noSubject)
      : null,
    dormantWords:
      isDirect && summary.dormant === true ? t.row.direct.dormant : null,
    reference: wordsOrNull(summary.reference) ?? t.row.noReference,
    brand: wordsOrNull(summary.brandName) ?? t.row.unknownBrand,
    creator: wordsOrNull(summary.creatorAlias) ?? t.row.unknownCreator,
    campaign,
    campaignKey: summary.campaignId,
    state: summary.state,
    stateWords: t.row.states[summary.state],
    showState: summary.state !== "active",
    lastActivityAt: summary.lastActivityAt,
    lastMessage:
      summary.lastMessage === null
        ? t.row.noMessage
        : t.row.lastMessage(
            authorWords(summary.lastMessage),
            t.spaces[summary.lastMessage.channel],
            formatShortDateTime(summary.lastMessage.at),
          ),
    awaitingReply: summary.awaitingReply,
    awaitingWords:
      summary.awaitingReply && summary.awaitingSince !== null
        ? t.awaiting.since(formatShortDateTime(summary.awaitingSince))
        : null,
    unread: (isDirect ? [memberSpace] : AGENT_SPACES).map((space) => ({
      space,
      name: t.spaces[space],
      count: unreadCounts[space],
      words: t.row.unread(t.spaces[space], unreadCounts[space]),
    })),
    opens,
    href: threadHref(summary.conversationId, opens),
  };
}

/** What the screen draws of a page: the rows in the API's order, and whether older ones stay unlisted. */
export type AgentConversationsPage = {
  rows: AgentConversationRow[];
  more: boolean;
};

export function pageOf(
  response: AgentConversationListResponse,
): AgentConversationsPage {
  return {
    rows: response.conversations.map(rowOf),
    // the page key is longer than the relay carries in an address: the list stops at its first page (EC-L4G-07-1)
    more:
      response.nextBefore !== null ||
      response.conversations.length >= CONVERSATION_PAGE_SIZE,
  };
}

/** The sentence under a list that holds only the most recent conversations. */
export function moreWords(): string {
  return t.morePage(CONVERSATION_PAGE_SIZE);
}

/** How the agent groups the list: by date, as the API ordered it, or by campaign (RG154). */
export type Grouping = "date" | "campaign";

export type RowGroup = {
  key: string;
  /** Null for the one group of the date view, which has no heading. */
  title: string | null;
  rows: AgentConversationRow[];
};

/**
 * The rows grouped as asked. By date it is one list in the API's order. By campaign each campaign is one group in the
 * order of its most recent row, the conversations without campaign last under their own heading; inside a group the
 * API's order holds. No row is added, dropped nor reordered otherwise.
 */
export function groupsOf(
  rows: readonly AgentConversationRow[],
  grouping: Grouping,
): RowGroup[] {
  if (grouping === "date") {
    return rows.length === 0
      ? []
      : [{ key: "all", title: null, rows: [...rows] }];
  }
  const groups = new Map<string, RowGroup>();
  for (const row of rows) {
    const key = row.campaignKey ?? "none";
    const group = groups.get(key);
    if (group === undefined) {
      groups.set(key, {
        key,
        title: row.campaign ?? t.group.noCampaign,
        rows: [row],
      });
    } else {
      group.rows.push(row);
    }
  }
  const all = [...groups.values()];
  return [
    ...all.filter((g) => g.key !== "none"),
    ...all.filter((g) => g.key === "none"),
  ];
}

/** What a typed term becomes: the term to send, or the reason it cannot be sent. */
export type SearchTerm =
  | { kind: "none" }
  | { kind: "term"; term: string }
  | { kind: "refused"; term: string };

/** The characters the relay carries in an address (relay-client.ts QUERY_PART_PATTERN), 64 at most. */
const PLAIN_TERM = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * The search goes through an address, which carries plain characters only: a term outside them is not sent and the screen
 * says so, rather than send another one (EC-L4G-07-1).
 */
export function searchTermOf(typed: string): SearchTerm {
  const term = typed.trim();
  if (term === "") {
    return { kind: "none" };
  }
  return PLAIN_TERM.test(term)
    ? { kind: "term", term }
    : { kind: "refused", term };
}

/** The thread an address opens: its id and the space its last segment names, or null on the list itself. */
export function threadOfPath(
  pathname: string,
): { id: string; space: MessageChannel | null } | null {
  const parts = pathname.split("/").filter((part) => part !== "");
  if (parts[0] !== "conversations" || parts[1] === undefined) {
    return null;
  }
  return { id: parts[1], space: spaceOfSegment(parts[2]) };
}
