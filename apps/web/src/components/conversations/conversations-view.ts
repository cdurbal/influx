// The view of « Conversations » (docs/mvp/12 RG28, RG118, RG135; 17 §2.1, §4.7; 20 §7; D45 to D48, D74, D78;
// archives/jalons/l4f/modele.md §8): pure functions, outside the components (CLAUDE.md §5). The list is the API's, in the order
// the API served (most recent activity first): nothing is sorted, counted or summed here. Every number a row shows is
// a count the API computed on the member's two visible channels (RG118); this module only says which space a link opens.
import type {
  ConversationKind,
  ConversationListResponse,
  ConversationSummary,
} from "@influx/contracts/conversations";
import type { StatusTone } from "@/components/member/ui/status-badge-classes";
import type { MemberPage } from "@/lib/member-paths";

/** The two spaces of a member in a thread (20 §7): « À trois » and its own « INFLUXX · en privé ». */
export type ConversationSpace = "common" | "private";

export type ConversationRow = {
  id: string;
  /** `direct`: the exchange with INFLUXX outside any campaign (L4J, 12 RG147); it has one space, the member's own. */
  kind: ConversationKind;
  /** The member's own subject of a direct exchange, null for an introduction. */
  subject: string | null;
  reference: string | null;
  campaignTitle: string | null;
  /** The other party as the API serves it once revealed; null once erased. */
  otherParty: string | null;
  state: ConversationSummary["state"];
  unreadCommon: number;
  unreadPrivate: number;
  lastActivityAt: string;
  /** The space the row's link opens (modele §8). */
  opens: ConversationSpace;
};

/**
 * The space a link opens (modele §8, Q2): the one that has news; both: the private one, where a mistake is mended;
 * neither: « À trois ».
 */
export function spaceToOpen(
  unreadCommon: number,
  unreadPrivate: number,
): ConversationSpace {
  if (unreadCommon > 0 && unreadPrivate > 0) {
    return "private";
  }
  return unreadPrivate > 0 ? "private" : "common";
}

/** The page of a space of a thread. */
export function threadPageOf(space: ConversationSpace): MemberPage {
  return space === "private"
    ? "introductionConversationPrivate"
    : "introductionConversation";
}

export function rowOf(summary: ConversationSummary): ConversationRow {
  return {
    id: summary.conversationId,
    kind: summary.kind,
    subject: summary.subject,
    reference: summary.reference,
    campaignTitle: summary.campaignTitle,
    otherParty: summary.otherPartyName,
    state: summary.state,
    unreadCommon: summary.unreadCommon,
    unreadPrivate: summary.unreadPrivate,
    lastActivityAt: summary.lastActivityAt,
    // a direct exchange has no common channel: its one space is the private page
    opens:
      summary.kind === "direct"
        ? "private"
        : spaceToOpen(summary.unreadCommon, summary.unreadPrivate),
  };
}

/** What the screen draws of a page: the rows in the API's order, and whether older ones stay unlisted. */
export type ConversationsPage = {
  rows: ConversationRow[];
  more: boolean;
};

export function pageOf(response: ConversationListResponse): ConversationsPage {
  return {
    rows: response.conversations.map(rowOf),
    more: response.nextBefore !== null,
  };
}

/** The tone of the badge of a state (04 §5.7): the word is written, the tone only reinforces it. */
export function stateToneOf(state: ConversationRow["state"]): StatusTone {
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

/** An instant of the base as a day and a time, in the language and the zone of the reader. */
export function activityText(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}
