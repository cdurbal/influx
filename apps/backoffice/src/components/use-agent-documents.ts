"use client";

// The documents of ONE space of a thread, read for an agent (docs/mvp/12 RG65 to RG75; jalons/l4i/modele.md §5, §8;
// L4I-06), outside the components (CLAUDE.md §5). They are read once the space itself is read (a reader who does not
// take part names the read session of that logged read: the base refuses a list without it, 409, never an empty one),
// again when a message arrives, when the agent decides or deposits (`revision`), and at the slow pace of the thread
// while the page is shown. A failed re-read keeps the last list. Nothing is decided here.
import type { AgentDocument } from "@influx/contracts/backoffice-documents";
import type { MessageChannel } from "@influx/contracts/conversations";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { readAgentDocuments } from "./backoffice-api";
import { POLL_MS } from "./agent-conversations-view";

export type AgentDocumentsState =
  | { phase: "loading" }
  | { phase: "failed" }
  | { phase: "ready"; documents: readonly AgentDocument[] };

export function useAgentDocuments({
  conversationId,
  channel,
  readSessionId,
  enabled,
  revision,
  lastMessageAt,
}: {
  conversationId: string;
  channel: MessageChannel;
  /** The read session of a reader who does not take part; null for a participant. */
  readSessionId: string | null;
  /** True once the space is read (its logged read is what lets a non-participant list its documents). */
  enabled: boolean;
  /** Counts the gestures that changed the documents (a decision, a deposit): each one reads again. */
  revision: number;
  lastMessageAt: string | null;
}): { state: AgentDocumentsState; reload: () => void } {
  const router = useRouter();
  const [state, setState] = useState<AgentDocumentsState>({ phase: "loading" });
  const [attempt, setAttempt] = useState(0);
  const held = useRef(false);

  const reload = useCallback(() => setAttempt((count) => count + 1), []);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    let live = true;
    const read = async () => {
      const result = await readAgentDocuments(
        conversationId,
        channel,
        readSessionId,
      );
      if (!live) {
        return;
      }
      if (result.kind === "ok") {
        held.current = true;
        setState({ phase: "ready", documents: result.data.documents });
        return;
      }
      if (result.kind === "unauthenticated") {
        router.replace("/");
        return;
      }
      // a failed re-read keeps the list already held
      setState((last) => (held.current ? last : { phase: "failed" }));
    };
    void read();
    const timer = setInterval(() => {
      if (document.visibilityState !== "hidden") {
        void read();
      }
    }, POLL_MS.conversation);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [
    conversationId,
    channel,
    readSessionId,
    enabled,
    revision,
    lastMessageAt,
    attempt,
    router,
  ]);

  return { state, reload };
}
