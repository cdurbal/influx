// fix-2 (L4HU-B1, J1, J2): the address of one message of a thread, and the plan to reach it.
import { describe, expect, it } from "vitest";
import { bubbleClasses } from "../src/components/agent-conversations-classes";
import {
  ANCHOR_PAGES_MAX,
  anchorLabelOf,
  anchorPlanOf,
  anchoredHref,
  messageDomId,
  parseMessageAnchor,
} from "../src/components/message-anchor-view";
import { messages } from "../src/messages/fr";

const MESSAGE = "7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22";
const THREAD = "/conversations/0c2b7a54-3a45-4d57-8f0e-6f1d2a9b3c11";

describe("fix-2: the address of a message", () => {
  it("ends a thread address with the message, by origin, and leaves it alone without one", () => {
    expect(anchoredHref(THREAD, MESSAGE, "detection")).toBe(
      `${THREAD}#message-${MESSAGE}`,
    );
    expect(anchoredHref(THREAD, MESSAGE, "report")).toBe(
      `${THREAD}#reported-message-${MESSAGE}`,
    );
    expect(anchoredHref(THREAD, null, "report")).toBe(THREAD);
    expect(messageDomId(MESSAGE)).toBe(`message-${MESSAGE}`);
  });

  it("reads back only an identifier it wrote: anything else in the hash is no anchor", () => {
    expect(parseMessageAnchor(`#message-${MESSAGE}`)).toEqual({
      messageId: MESSAGE,
      origin: "detection",
    });
    expect(parseMessageAnchor(`#reported-message-${MESSAGE}`)).toEqual({
      messageId: MESSAGE,
      origin: "report",
    });
    for (const hash of [
      "",
      "#",
      "#message-1",
      `#message-${MESSAGE}x`,
      `#x-message-${MESSAGE}`,
      "#message-<script>",
    ]) {
      expect(parseMessageAnchor(hash)).toBeNull();
    }
  });

  it("words « Message signalé » for a report only; a detection says it by its block", () => {
    expect(anchorLabelOf({ messageId: MESSAGE, origin: "report" })).toBe(
      messages.agentThread.reportedMessage,
    );
    expect(anchorLabelOf({ messageId: MESSAGE, origin: "report" })).toBe(
      "Message signalé",
    );
    expect(
      anchorLabelOf({ messageId: MESSAGE, origin: "detection" }),
    ).toBeNull();
    expect(anchorLabelOf(null)).toBeNull();
  });
});

describe("fix-2: reaching the message", () => {
  const anchor = { messageId: MESSAGE, origin: "report" } as const;

  it("finds it among the held ones, reads older pages while it is not held, and says when it is not there", () => {
    expect(
      anchorPlanOf({
        anchor: null,
        heldIds: [],
        mayHaveEarlier: true,
        pagesRead: 0,
      }),
    ).toEqual({ action: "idle" });
    expect(
      anchorPlanOf({
        anchor,
        heldIds: ["a", MESSAGE],
        mayHaveEarlier: true,
        pagesRead: 0,
      }),
    ).toEqual({ action: "found" });
    expect(
      anchorPlanOf({
        anchor,
        heldIds: ["a"],
        mayHaveEarlier: true,
        pagesRead: 3,
      }),
    ).toEqual({ action: "load-earlier" });
    expect(
      anchorPlanOf({
        anchor,
        heldIds: ["a"],
        mayHaveEarlier: false,
        pagesRead: 1,
      }),
    ).toEqual({ action: "missing" });
  });

  it("stops reading older pages at the bound, so that a message of another space does not read the whole thread", () => {
    expect(
      anchorPlanOf({
        anchor,
        heldIds: ["a"],
        mayHaveEarlier: true,
        pagesRead: ANCHOR_PAGES_MAX,
      }),
    ).toEqual({ action: "missing" });
  });

  it("draws the targeted message with a thick edge, the others as before", () => {
    expect(bubbleClasses("other", true)).toContain(
      "border-feedback-warning-border",
    );
    expect(bubbleClasses("other", true)).toContain("--border-width-thick");
    expect(bubbleClasses("other")).not.toContain("feedback-warning");
    expect(bubbleClasses("self")).toContain("border-brand-subtle-border");
    expect(bubbleClasses("other")).toContain("border-border-default");
  });
});
