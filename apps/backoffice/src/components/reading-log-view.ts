// The journal of the reads of the conversations and the weekly X4 review, in words (docs/mvp/12 RG58 to RG61, RG134;
// 15 RG23; 17b §3.4.d; archives/jalons/l4g/modele.md §5, §7; L4G-09). Pure functions, outside the components (CLAUDE.md §5). The
// API decides who reads what (an administrator every line, an agent his own; the ranking an administrator alone), the
// order of the lines and of the ranking, and the counts: nothing is sorted, counted or granted here. A line says who,
// when, which thread, which space, why, whether the reader took part, from which screen, how many messages; never a
// message, an extract nor a preview (RG58). No amount, no rate (D48, D78).
import type {
  ReadLogEntry,
  ReadRankingEntry,
  ReadRankingResponse,
} from "@influx/contracts/backoffice-conversations";
import { messages } from "@/messages/fr";
import { formatDateTime } from "./view-model";

const t = messages.readingLog;

/** The address of the screen; the view and the agent filter are carried by it (codes and identifiers only). */
export const READING_LOG_HREF = "/registre/lectures";
export const VIEW_KEY = "vue";
export const RANKING_VIEW = "classement";
export const AGENT_KEY = "agent";

export type LogView = "log" | "ranking";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The view an address names: the ranking when it says so, the log otherwise. */
export function viewOf(get: (name: string) => string | null): LogView {
  return get(VIEW_KEY) === RANKING_VIEW ? "ranking" : "log";
}

/** The agent an address filters on, when it is an identifier; anything else is no filter. */
export function agentFilterOf(
  get: (name: string) => string | null,
): string | null {
  const raw = get(AGENT_KEY);
  return raw !== null && UUID.test(raw) ? raw : null;
}

/** The address of a view, with the agent filter of the log. */
export function addressOf(view: LogView, agent: string | null): string {
  if (view === "ranking") {
    return `${READING_LOG_HREF}?${VIEW_KEY}=${RANKING_VIEW}`;
  }
  return agent === null
    ? READING_LOG_HREF
    : `${READING_LOG_HREF}?${AGENT_KEY}=${agent}`;
}

/** The first name of an agent, or the words that stand for its absence. */
export function agentNameOf(firstName: string | null): string {
  const clean = firstName?.trim() ?? "";
  return clean === "" ? t.noFirstName : clean;
}

/** A reason of the base as the screen words it; a code the screen does not know says itself. */
export function reasonWords(code: string): string {
  return t.reasons[code] ?? code;
}

/** A screen of origin as the screen words it. */
export function surfaceWords(code: string): string {
  return t.surfaces[code] ?? code;
}

/** One line of the log in words. */
export type LogRow = {
  id: string;
  agent: string;
  role: string;
  date: string;
  conversationId: string;
  conversation: string;
  conversationLabel: string;
  conversationHref: string;
  channel: string;
  reason: string;
  /** The comment the reader wrote for « Autre »; text he typed, never a message of the thread. */
  comment: string | null;
  participant: boolean;
  participantWords: string;
  surface: string;
  messages: number;
};

export function logRowOf(entry: ReadLogEntry): LogRow {
  return {
    id: entry.id,
    agent: agentNameOf(entry.agentFirstName),
    role: messages.roles[entry.agentRole],
    date: formatDateTime(entry.accessedAt),
    conversationId: entry.conversationId,
    conversation: t.conversation(entry.conversationId),
    conversationLabel: t.conversationLink(entry.conversationId),
    conversationHref: `/conversations/${entry.conversationId}`,
    channel: messages.agentConversations.spaces[entry.channel],
    reason: reasonWords(entry.reason),
    comment:
      entry.reasonComment === null || entry.reasonComment.trim() === ""
        ? null
        : entry.reasonComment.trim(),
    participant: entry.wasParticipant,
    participantWords: entry.wasParticipant ? t.yes : t.no,
    surface: surfaceWords(entry.surface),
    messages: entry.messageCount,
  };
}

/** The reasons of a window, « motif (n) », in the order the API served them. */
export function reasonCountsWords(
  counts: readonly { reason: string; count: number }[],
): string {
  return counts
    .map((entry) =>
      t.ranking.reasonCount(reasonWords(entry.reason), entry.count),
    )
    .join(", ");
}

/** One agent of the ranking in words; the order and the figures are the API's. */
export type RankingRow = {
  agentAccountId: string;
  agent: string;
  readsHref: string;
  distinctConversations: number;
  readSessions: number;
  pageReads: number;
  nonParticipantConversations: number;
  lastRead: string;
};

/** One agent's reads of private spaces outside his participation, with their reasons. */
export type ApartRow = {
  agentAccountId: string;
  agent: string;
  readsHref: string;
  conversations: number;
  reads: number;
  reasons: string;
};

function rankingRowOf(entry: ReadRankingEntry): RankingRow {
  return {
    agentAccountId: entry.agentAccountId,
    agent: agentNameOf(entry.agentFirstName),
    readsHref: addressOf("log", entry.agentAccountId),
    distinctConversations: entry.distinctConversations,
    readSessions: entry.readSessions,
    pageReads: entry.pageReads,
    nonParticipantConversations: entry.nonParticipantConversations,
    lastRead: formatDateTime(entry.lastAccessedAt),
  };
}

/**
 * The ranking as the API ordered it, and, apart, the agents who read a private space of a thread they do not take part
 * in (RG134), each with the reasons they gave. The figures are the base's: only the agents it reports none for are left
 * out of the second table.
 */
export function rankingViewOf(response: ReadRankingResponse): {
  ranking: RankingRow[];
  aparts: ApartRow[];
} {
  return {
    ranking: response.agents.map(rankingRowOf),
    aparts: response.agents
      .filter((entry) => entry.privateNonParticipantReads > 0)
      .map((entry) => ({
        agentAccountId: entry.agentAccountId,
        agent: agentNameOf(entry.agentFirstName),
        readsHref: addressOf("log", entry.agentAccountId),
        conversations: entry.privateNonParticipantConversations,
        reads: entry.privateNonParticipantReads,
        reasons: reasonCountsWords(entry.privateNonParticipantReasons),
      })),
  };
}

/** The lead of the screen: who is read, as the API's scope says. */
export function leadOf(scope: "all" | "own" | null): string | null {
  switch (scope) {
    case "all":
      return t.leadAll;
    case "own":
      return t.leadOwn;
    case null:
      return null;
  }
}
