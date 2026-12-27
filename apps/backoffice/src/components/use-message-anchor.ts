"use client";

// Brings the agent to the message the address names (jalons/l4h fix-2; L4HU-B1, J2), outside the components (CLAUDE.md §5).
// Once the channel is read: the older pages are read, by the reading that exists (each is a line of the journal of reads,
// bounded), until the message is held; then the line scrolls into view and takes the focus, once. A message that is not
// in this space says so instead of leaving the agent on the foot of the thread. The reason of a reader who does not take
// part is already in the reads: nothing here asks for another.
import { useEffect, useRef } from "react";
import { MESSAGE_PAGE_MAX } from "@influx/contracts/conversations";
import {
  anchorPlanOf,
  messageDomId,
  type MessageAnchor,
} from "./message-anchor-view";

export type AnchorStatus = "none" | "searching" | "found" | "missing";

export function useMessageAnchor(input: {
  anchor: MessageAnchor | null;
  /** False until the channel is read: nothing is searched before. */
  ready: boolean;
  heldIds: readonly string[];
  mayHaveEarlier: boolean;
  earlierBusy: boolean;
  loadEarlier: () => void;
}): AnchorStatus {
  const { anchor, ready, heldIds, mayHaveEarlier, earlierBusy, loadEarlier } =
    input;
  // the older pages read so far are the ones the held messages hold beyond the first page: no counter of its own
  const pagesRead = Math.max(
    0,
    Math.ceil(heldIds.length / MESSAGE_PAGE_MAX) - 1,
  );
  const arrived = useRef<string | null>(null);
  const plan = ready
    ? anchorPlanOf({
        anchor,
        heldIds,
        mayHaveEarlier,
        pagesRead,
      })
    : ({ action: "idle" } as const);

  useEffect(() => {
    if (anchor === null || plan.action !== "load-earlier" || earlierBusy) {
      return;
    }
    loadEarlier();
  }, [anchor, plan.action, earlierBusy, loadEarlier, heldIds]);

  useEffect(() => {
    if (anchor === null || plan.action !== "found") {
      return;
    }
    if (arrived.current === anchor.messageId) {
      return;
    }
    const line = document.getElementById(messageDomId(anchor.messageId));
    if (line === null) {
      return;
    }
    arrived.current = anchor.messageId;
    line.scrollIntoView({ block: "center" });
    line.focus({ preventScroll: true });
  }, [anchor, plan.action, heldIds]);

  if (anchor === null || !ready) {
    return "none";
  }
  if (plan.action === "found") {
    return "found";
  }
  return plan.action === "missing" ? "missing" : "searching";
}
