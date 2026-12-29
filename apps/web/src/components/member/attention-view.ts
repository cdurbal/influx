// What awaits an answer, as the homes and the bell say it (docs/mvp/17 M1, C1, §6.5; jalons/l4k/vues-telephone.md §4;
// 18 L4K-T4, T5). Pure: no hook, no translation, no clock. The API serves one source per account (GET /v1/me/attention:
// a count per kind, zeros omitted, no text, no name, no amount); this file decides which kinds a surface lists, in which
// order, where each leads and what the bell's count says. Nothing is computed beyond that: the count is the API's.
import {
  ATTENTION_KINDS,
  type AttentionItem,
  type AttentionKind,
  type AttentionResponse,
} from "@influx/contracts/introductions";
import type { MemberPage } from "@/lib/member-paths";

/** The three surfaces: a brand's home (M1), a creator's home (C1), the bell of the header (17 §6.5). */
export type AttentionSurface = "brandHome" | "creatorHome" | "bell";

/** What a read of the source is: being read, read, or not readable (the bell then shows no count). */
export type AttentionState =
  | { kind: "loading" }
  | { kind: "ready"; attention: AttentionResponse }
  | { kind: "unavailable" };

/** The screen that carries each kind: the state screens already exist, a second inventory would diverge (17 §6.5). */
const PAGE_OF_KIND: Readonly<Record<AttentionKind, MemberPage>> = {
  introductions_to_accept: "introductionInvitations",
  unread_conversations: "introductionConversations",
  campaigns_rejected: "advertiserCampaigns",
  revisions_rejected: "advertiserCampaigns",
};

export type AttentionLine = {
  kind: AttentionKind;
  count: number;
  page: MemberPage;
};

/**
 * A brand's home lists its refused campaigns itself, with their title and reason (M1): the kind is not doubled there.
 * Everything else is listed once, in the order of the kinds (introductions, conversations, then the refusals).
 */
function listedOn(surface: AttentionSurface, kind: AttentionKind): boolean {
  return !(surface === "brandHome" && kind === "campaigns_rejected");
}

export function attentionLinesOf(
  items: readonly AttentionItem[],
  surface: AttentionSurface,
): readonly AttentionLine[] {
  return ATTENTION_KINDS.flatMap((kind) => {
    const item = items.find((candidate) => candidate.kind === kind);
    return item === undefined || item.count < 1 || !listedOn(surface, kind)
      ? []
      : [{ kind, count: item.count, page: PAGE_OF_KIND[kind] }];
  });
}

/** The lines of a surface from the state of the source: none while it is not read, so that its block is absent. */
export function attentionLinesOfState(
  state: AttentionState,
  surface: AttentionSurface,
): readonly AttentionLine[] {
  return state.kind === "ready"
    ? attentionLinesOf(state.attention.items, surface)
    : [];
}

/** The count of the bell: the total served; nothing while it is not read and when it could not be (no pastille). */
export function bellCountOf(state: AttentionState): number {
  return state.kind === "ready" ? Math.max(0, state.attention.total) : 0;
}
