"use client";

// The scroll of the messages of one space (20 §7.4; L4G-fix-1 J3): the foot at the first draw, the position kept when older
// messages come in at the head, the foot at the tail only if the agent was there (or wrote the last message himself),
// otherwise a counter of the news that brings him back. The decision is `scrollPlanOf` (agent-thread-view.ts); this hook
// only measures and applies it.
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
  type UIEvent,
} from "react";
import {
  isAtBottom,
  scrollPlanOf,
  snapshotOf,
  type ThreadSnapshot,
} from "./agent-thread-view";

export type ThreadScroll = {
  scroller: RefObject<HTMLDivElement | null>;
  /** The messages that came while the agent read higher up; 0 when none waits. */
  news: number;
  onScroll: (event: UIEvent<HTMLDivElement>) => void;
  /** Brings the agent to the foot and clears the counter. */
  toBottom: () => void;
};

export function useThreadScroll(
  held: readonly { messageId: string; author: string | null }[],
): ThreadScroll {
  const scroller = useRef<HTMLDivElement | null>(null);
  const snapshot = useRef<ThreadSnapshot | null>(null);
  const atBottom = useRef(true);
  const heightBefore = useRef(0);
  const [news, setNews] = useState(0);
  const { count, firstId, lastId } = snapshotOf(held);
  const lastIsOwn = held[held.length - 1]?.author === "self";

  useLayoutEffect(() => {
    const element = scroller.current;
    const after: ThreadSnapshot = { count, firstId, lastId };
    if (element === null) {
      snapshot.current = after;
      return;
    }
    const plan = scrollPlanOf(
      snapshot.current,
      after,
      atBottom.current,
      lastIsOwn,
    );
    snapshot.current = after;
    if (plan.action === "bottom") {
      element.scrollTop = element.scrollHeight;
      atBottom.current = true;
      setNews(0);
    } else if (plan.action === "keep-position") {
      element.scrollTop += element.scrollHeight - heightBefore.current;
    } else if (plan.action === "news") {
      const added = plan.added;
      setNews((current) => current + added);
    }
    heightBefore.current = element.scrollHeight;
  }, [count, firstId, lastId, lastIsOwn]);

  const onScroll = useCallback((event: UIEvent<HTMLDivElement>) => {
    const { scrollTop, clientHeight, scrollHeight } = event.currentTarget;
    atBottom.current = isAtBottom(scrollTop, clientHeight, scrollHeight);
    if (atBottom.current) {
      setNews(0);
    }
  }, []);

  const toBottom = useCallback(() => {
    const element = scroller.current;
    if (element !== null) {
      element.scrollTop = element.scrollHeight;
      element.focus();
    }
    atBottom.current = true;
    setNews(0);
  }, []);

  return { scroller, news, onScroll, toBottom };
}
