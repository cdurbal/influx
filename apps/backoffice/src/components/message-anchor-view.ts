// The address of ONE message of a thread, and the plan to reach it (jalons/l4h L4HU-B1, J1, J2; fix-2). A queue (the
// detections, the alerts, the reports) opens the thread at the message it is about: the address ends with
// `#message-<id>` (a detection or an alert) or `#reported-message-<id>` (a report: the message then bears the words
// « Message signalé »). The hash never leaves the browser and carries an identifier only, never a content (RG70). Pure
// functions, outside the components (CLAUDE.md §5); no read is made here, the screen reads the pages that exist.
import { messages } from "@/messages/fr";

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const ANCHOR = new RegExp(`^#(reported-)?message-(${UUID})$`, "i");

/** Where the message the address names comes from: what the thread says on it depends on it. */
export type AnchorOrigin = "detection" | "report";

export type MessageAnchor = { messageId: string; origin: AnchorOrigin };

/** The most pages of older messages the screen reads to reach an anchored message (each read is journaled). */
export const ANCHOR_PAGES_MAX = 20;

/** The `id` of the line of a message in the thread. */
export function messageDomId(messageId: string): string {
  return `message-${messageId}`;
}

/** The address of a thread, ending on one of its messages; the thread alone when the message is not named. */
export function anchoredHref(
  threadAddress: string,
  messageId: string | null,
  origin: AnchorOrigin,
): string {
  if (messageId === null) {
    return threadAddress;
  }
  return `${threadAddress}#${origin === "report" ? "reported-" : ""}${messageDomId(messageId)}`;
}

/** The message an address names, or null when the hash is anything else. */
export function parseMessageAnchor(hash: string): MessageAnchor | null {
  const found = ANCHOR.exec(hash);
  if (found === null || found[2] === undefined) {
    return null;
  }
  return {
    messageId: found[2].toLowerCase(),
    origin: found[1] === undefined ? "detection" : "report",
  };
}

/** What the screen does next to reach the anchored message of the space on screen. */
export type AnchorPlan =
  | { action: "idle" }
  | { action: "found" }
  | { action: "load-earlier" }
  | { action: "missing" };

export function anchorPlanOf(input: {
  anchor: MessageAnchor | null;
  /** The identifiers of the messages held, oldest first. */
  heldIds: readonly string[];
  mayHaveEarlier: boolean;
  /** The pages of older messages already read for this anchor. */
  pagesRead: number;
}): AnchorPlan {
  if (input.anchor === null) {
    return { action: "idle" };
  }
  if (input.heldIds.includes(input.anchor.messageId)) {
    return { action: "found" };
  }
  if (input.mayHaveEarlier && input.pagesRead < ANCHOR_PAGES_MAX) {
    return { action: "load-earlier" };
  }
  return { action: "missing" };
}

/** The words that name an anchored message: « Message signalé » for a report, nothing more for a detection (its block says it). */
export function anchorLabelOf(anchor: MessageAnchor | null): string | null {
  return anchor?.origin === "report"
    ? messages.agentThread.reportedMessage
    : null;
}
