"use client";

// The documents the API serves to the reader of a thread (docs/mvp/12 RG66, RG72 to RG74; 17 §4.8), outside the
// components (CLAUDE.md §5): the list read on the cadence of the channel, again at once after a deposit. The state of
// each document (pending, rejected, available), its channel and whether it is the reader's own are the API's; the
// screen never deduces one of them. Nothing is decided here.
import type { MemberDocument } from "@influx/contracts/message-document";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { useCallback } from "react";
import { readDocuments } from "./conversations-api";
import { POLL_MS } from "./conversations-cadence";
import { usePoll, type Poll } from "./use-poll";

export function useDocuments(
  conversationId: string,
): Poll<readonly MemberDocument[]> {
  const read = useCallback(async (): Promise<
    RelayResult<readonly MemberDocument[]>
  > => {
    const result = await readDocuments(conversationId);
    if (result.kind === "ok") {
      return { kind: "ok" as const, data: result.data.documents };
    }
    return result;
  }, [conversationId]);
  return usePoll(read, POLL_MS.channel);
}
