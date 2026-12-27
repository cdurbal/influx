"use client";

// ONE channel of a thread, read through the logged door (archives/jalons/l4g/modele.md §2; 12 RG153; D132), outside the components
// (CLAUDE.md §5). The screen mounts it for the space on screen only and keys it by the channel, so that a space the agent
// has not opened is never read. Every read of the channel is a line of the journal of reads: the channel is read once on
// opening, then again ONLY when the activity (free, polled every 5 s) says that its last message moved, never on a
// clock of its own, so that an empty read does not weigh on the ranking of the reads. The reads carry the read session
// the frame gave when the thread opened. A participant gives no reason: the API forces « suivi de l’affaire ».
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  MESSAGE_PAGE_MAX,
  type MessageChannel,
} from "@influx/contracts/conversations";
import { readAgentConversationChannel } from "./backoffice-api";
import {
  accessFieldsOf,
  isReasonRefusal,
  type ReadAccess,
} from "./reading-gate-view";
import {
  earlierKeyOf,
  mergeEarlier,
  mergeLatest,
  NO_MESSAGES,
  type HeldMessages,
} from "./agent-thread-view";

export type ChannelState =
  | { phase: "loading" }
  | { phase: "failed" }
  | { phase: "ready"; held: HeldMessages; readAt: string };

export type AgentChannel = {
  state: ChannelState;
  /** Reads the page of older messages, before the first held one. */
  loadEarlier: () => void;
  earlierBusy: boolean;
  /** Reads the channel again after a failure. */
  retry: () => void;
};

export function useAgentChannel(input: {
  conversationId: string;
  channel: MessageChannel;
  readSessionId: string;
  /** The date of the last message of the channel, as the activity served it: a change reads the channel again. */
  lastMessageAt: string | null;
  /** The reason a reader who does not take part gave: sent with every read. Null for a participant (the API forces his own). */
  access: ReadAccess | null;
  /** The base did not accept the reason: nothing was read, the screen shows the door again. */
  onRefused: () => void;
}): AgentChannel {
  const { conversationId, channel, readSessionId, lastMessageAt, access } =
    input;
  const router = useRouter();
  const [state, setState] = useState<ChannelState>({ phase: "loading" });
  const [earlierBusy, setEarlierBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const latestAt = useRef<string | null>(lastMessageAt);
  const seen = useRef<string | null | undefined>(undefined);
  const busy = useRef(false);
  const live = useRef(true);
  const forced = useRef(0);
  const refused = useRef(input.onRefused);

  useEffect(() => {
    refused.current = input.onRefused;
  }, [input.onRefused]);

  useEffect(() => {
    latestAt.current = lastMessageAt;
  }, [lastMessageAt]);

  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  useEffect(() => {
    if (busy.current) {
      return;
    }
    if (seen.current === lastMessageAt && forced.current === attempt) {
      return;
    }
    busy.current = true;
    forced.current = attempt;
    void (async () => {
      do {
        seen.current = latestAt.current;
        const result = await readAgentConversationChannel(conversationId, {
          channel,
          surface: "backoffice_conversations",
          readSessionId,
          ...accessFieldsOf(access),
          limit: MESSAGE_PAGE_MAX,
        });
        if (!live.current) {
          break;
        }
        if (result.kind === "unauthenticated") {
          router.replace("/");
          break;
        }
        if (result.kind === "failed" && isReasonRefusal(result)) {
          refused.current();
          break;
        }
        if (result.kind === "ok") {
          const readAt = new Date().toISOString();
          setState((current) => ({
            phase: "ready",
            held: mergeLatest(
              current.phase === "ready" ? current.held : NO_MESSAGES,
              result.data.messages,
            ),
            readAt,
          }));
        } else {
          setState((current) =>
            current.phase === "ready" ? current : { phase: "failed" },
          );
        }
      } while (live.current && seen.current !== latestAt.current);
      busy.current = false;
    })();
  }, [
    conversationId,
    channel,
    readSessionId,
    lastMessageAt,
    attempt,
    access,
    router,
  ]);

  const loadEarlier = useCallback(() => {
    if (state.phase !== "ready" || earlierBusy) {
      return;
    }
    const before = earlierKeyOf(state.held);
    if (before === null) {
      return;
    }
    setEarlierBusy(true);
    void readAgentConversationChannel(conversationId, {
      channel,
      surface: "backoffice_conversations",
      readSessionId,
      ...accessFieldsOf(access),
      before,
      limit: MESSAGE_PAGE_MAX,
    }).then((result) => {
      if (!live.current) {
        return;
      }
      setEarlierBusy(false);
      if (result.kind === "unauthenticated") {
        router.replace("/");
        return;
      }
      if (result.kind === "failed" && isReasonRefusal(result)) {
        refused.current();
        return;
      }
      if (result.kind === "ok") {
        const readAt = new Date().toISOString();
        setState((current) =>
          current.phase === "ready"
            ? {
                phase: "ready",
                held: mergeEarlier(current.held, result.data.messages),
                readAt,
              }
            : current,
        );
      }
    });
  }, [
    state,
    earlierBusy,
    conversationId,
    channel,
    readSessionId,
    access,
    router,
  ]);

  const retry = useCallback(() => {
    setState({ phase: "loading" });
    setAttempt((count) => count + 1);
  }, []);

  return { state, loadEarlier, earlierBusy, retry };
}
