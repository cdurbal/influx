"use client";

// The memory of a thread (docs/mvp/12 RG52, RG118, RG120; archives/jalons/l4f/modele.md §1, D132), outside the components
// (CLAUDE.md §5): the frame read every 15 s, a space's messages read every 5 s while it is on screen, an older page on
// demand, and the read cursor moved forward when the last message of the space is on screen. A thread the API says does
// not exist (404, whatever the reason) is « missing »: the screen says nothing more (RG34). Nothing is decided here.
import type {
  ConversationFrame,
  MessageChannel,
  MessagesResponse,
} from "@influx/contracts/conversations";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  markChannelRead,
  readChannelMessages,
  readConversationFrame,
} from "./conversations-api";
import { POLL_MS } from "./conversations-cadence";
import {
  cursorToSend,
  earlierKeyOf,
  mergeEarlier,
  mergeLatest,
  NO_MESSAGES,
  type HeldMessages,
} from "./thread-view";
import { usePoll, type Poll } from "./use-poll";

export type FrameState =
  { status: "found"; frame: ConversationFrame } | { status: "missing" };

/** The frame of a thread: found, or missing (an unknown thread, one of another, an identifier that is none). */
export function useThreadFrame(conversationId: string): Poll<FrameState> {
  const read = useCallback(async (): Promise<RelayResult<FrameState>> => {
    const result = await readConversationFrame(conversationId);
    if (result.kind === "ok") {
      return {
        kind: "ok" as const,
        data: { status: "found" as const, frame: result.data.conversation },
      };
    }
    if (
      result.kind === "failed" &&
      (result.code === "not_found" || result.code === "validation_failed")
    ) {
      return { kind: "ok" as const, data: { status: "missing" as const } };
    }
    return result;
  }, [conversationId]);
  return usePoll(read, POLL_MS.conversation);
}

export type ChannelMessages = {
  phase: "loading" | "failed" | "ready";
  held: HeldMessages;
  online: boolean;
  reload: () => void;
  /** Reads an older page; false while it is read. */
  loadEarlier: () => void;
  earlierBusy: boolean;
  /** Reads the channel again at once (after a send, line 07). */
  refresh: () => void;
};

/** Whether the tab is on screen: the cursor moves for what is seen only. */
function useVisible(): boolean {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const onChange = () => setVisible(document.visibilityState !== "hidden");
    onChange();
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);
  return visible;
}

/**
 * The messages of one channel, read as long as the screen is mounted: the screen gives the pane of a space its own
 * instance (a `key`), so that no message of one space is ever shown in the other. `unread` is the frame's count for the
 * channel; `onRead` runs once the cursor moved, so that the frame is read again.
 */
export function useChannelMessages(
  conversationId: string,
  channel: MessageChannel,
  unread: number,
  onRead: () => void,
): ChannelMessages {
  const read = useCallback(
    () => readChannelMessages(conversationId, channel),
    [conversationId, channel],
  );
  const poll = usePoll(read, POLL_MS.channel);
  const [held, setHeld] = useState<HeldMessages>(NO_MESSAGES);
  const [earlierBusy, setEarlierBusy] = useState(false);
  const visible = useVisible();
  const sentRef = useRef<string | null>(null);
  const baselineRef = useRef(false);
  // The unread count the space was opened with: only the first load needs it (see below).
  const [unreadAtOpen] = useState(unread);
  const loaded = poll.load.phase === "ready" ? poll.load.value : null;
  const [seen, setSeen] = useState<MessagesResponse | null>(null);
  if (loaded !== null && loaded !== seen) {
    // A new answer of the clock is laid over what is held (the pattern React names for a state derived from a value).
    setSeen(loaded);
    setHeld(mergeLatest(held, loaded.messages));
  }

  useEffect(() => {
    if (loaded === null || !visible || held.messages.length === 0) {
      return;
    }
    if (!baselineRef.current) {
      baselineRef.current = true;
      if (unreadAtOpen === 0) {
        // a space already read: its last message is where the cursor stands
        sentRef.current =
          held.messages[held.messages.length - 1]?.messageId ?? null;
        return;
      }
    }
    const next = cursorToSend(held, sentRef.current);
    if (next === null) {
      return;
    }
    const before = sentRef.current;
    sentRef.current = next;
    void markChannelRead(conversationId, channel, next).then((result) => {
      if (result.kind === "ok") {
        onRead();
      } else {
        sentRef.current = before;
      }
    });
  }, [loaded, held, visible, unreadAtOpen, conversationId, channel, onRead]);

  const loadEarlier = useCallback(() => {
    const key = earlierKeyOf(held);
    if (key === null || earlierBusy) {
      return;
    }
    setEarlierBusy(true);
    void readChannelMessages(conversationId, channel, key).then((result) => {
      setEarlierBusy(false);
      if (result.kind === "ok") {
        setHeld((current) => mergeEarlier(current, result.data.messages));
      }
    });
  }, [held, earlierBusy, conversationId, channel]);

  return {
    phase: poll.load.phase,
    held,
    online: poll.online,
    reload: poll.reload,
    loadEarlier,
    earlierBusy,
    refresh: poll.refresh,
  };
}
