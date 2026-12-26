"use client";

// The memory of « Conversations » (docs/mvp/12 RG118; archives/jalons/l4f/modele.md §1, D132), outside the components
// (CLAUDE.md §5): the list read through the relay and read again every 30 s while the tab is visible (use-poll.ts,
// conversations-cadence.ts). What is shown is what conversations-view.ts makes of the API's answer.
import { useCallback } from "react";
import { readConversations } from "./conversations-api";
import { POLL_MS } from "./conversations-cadence";
import { pageOf, type ConversationsPage } from "./conversations-view";
import { usePoll, type Poll } from "./use-poll";

export function useConversations(): Poll<ConversationsPage> {
  const read = useCallback(async () => {
    const result = await readConversations();
    return result.kind === "ok"
      ? { kind: "ok" as const, data: pageOf(result.data) }
      : result;
  }, []);
  return usePoll(read, POLL_MS.list);
}
