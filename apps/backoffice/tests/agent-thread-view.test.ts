// L4G-07: the thread of an agent in words (12 RG53 to RG57, RG123, RG153; 17b §3.4.b; archives/jalons/l4g/modele.md §2, §7). The
// three tabs, the space that has news, the held messages and their merging, the bubbles with their author and role
// written, plain text, the notice « Lecture enregistrée », no amount.
import type {
  AgentConversationActivityResponse,
  AgentConversationFrame,
  AgentThreadMessage,
} from "@influx/contracts/backoffice-conversations";
import { MESSAGE_PAGE_MAX } from "@influx/contracts/conversations";
import { describe, expect, it } from "vitest";
import {
  agentLabelOf,
  agentNamesOf,
  audienceOf,
  closedAtOf,
  contextOf,
  earlierKeyOf,
  emptyChannelWords,
  entriesOf,
  headerOf,
  isSpace,
  lastMessageAtOf,
  loggedWords,
  mergeEarlier,
  mergeLatest,
  newsWords,
  NO_MESSAGES,
  isAtBottom,
  scrollPlanOf,
  snapshotOf,
  openingSpaceOf,
  stateBandOf,
  stateToneOf,
  systemTextOf,
  tabsOf,
  unreadOf,
} from "../src/components/agent-thread-view";

const AGENT_ID = "aaaaaaaa-2d0b-4a52-9c5e-0d3b8f7a1b22";

function frame(
  over: Partial<AgentConversationFrame> = {},
): AgentConversationFrame {
  return {
    conversationId: "7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22",
    introductionId: "11111111-2d0b-4a52-9c5e-0d3b8f7a1b22",
    kind: "introduction",
    subject: null,
    reference: "MER-0042",
    campaignId: "22222222-2d0b-4a52-9c5e-0d3b8f7a1b22",
    campaignTitle: "Lancement été",
    campaignReference: "CAM-7",
    brandName: "Maison Dupont",
    creatorAlias: "Créateur 1234",
    ownerAgentFirstName: "Alice",
    agents: [
      { accountId: AGENT_ID, firstName: "Alice" },
      { accountId: "bbbbbbbb-2d0b-4a52-9c5e-0d3b8f7a1b22", firstName: "Lina" },
    ],
    state: "active",
    openedAt: "2026-05-01T08:00:00.000Z",
    lastActivityAt: "2026-05-05T09:42:00.000Z",
    isParticipant: true,
    readReasonRequired: false,
    readSessionId: "cccccccc-2d0b-4a52-9c5e-0d3b8f7a1b22",
    writeRefusal: null,
    ...over,
  };
}

function activity(
  unread: [number | null, number | null, number | null],
  lastAt: [string | null, string | null, string | null] = [null, null, null],
): AgentConversationActivityResponse {
  return {
    channels: [
      {
        channel: "advertiser_private",
        lastMessageAt: lastAt[0],
        unreadCount: unread[0],
        awaitingSince: null,
      },
      {
        channel: "common",
        lastMessageAt: lastAt[1],
        unreadCount: unread[1],
        awaitingSince: null,
      },
      {
        channel: "creator_private",
        lastMessageAt: lastAt[2],
        unreadCount: unread[2],
        awaitingSince: null,
      },
    ],
  };
}

let counter = 0;
function message(over: Partial<AgentThreadMessage> = {}): AgentThreadMessage {
  counter += 1;
  return {
    messageId: `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`,
    kind: "member",
    author: "advertiser",
    agentFirstName: null,
    body: "Bonjour",
    systemEventCode: null,
    systemParams: null,
    createdAt: "2026-05-05T09:42:00.000Z",
    ...over,
  };
}

describe("L4G-07: the three tabs", () => {
  it("lists them in the order of the selector, a number only where a message waits", () => {
    expect(tabsOf(activity([0, 3, 1]))).toEqual([
      { value: "advertiser_private", label: "Marque", isPrivate: true },
      {
        value: "common",
        label: "À trois",
        count: 3,
        countWords: "3 non lus",
        isPrivate: false,
      },
      {
        value: "creator_private",
        label: "Créateur",
        count: 1,
        countWords: "1 non lu",
        isPrivate: true,
      },
    ]);
  });

  it("opens on the space that has news, « À trois » when none has", () => {
    expect(openingSpaceOf(activity([2, 3, 1]))).toBe("advertiser_private");
    expect(openingSpaceOf(activity([0, 0, 1]))).toBe("creator_private");
    expect(openingSpaceOf(activity([0, 0, 0]))).toBe("common");
    expect(openingSpaceOf(activity([null, null, null]))).toBe("common");
  });

  it("reads the unread numbers and the date of the last message of each space from the activity", () => {
    const served = activity(
      [1, 2, 3],
      ["2026-05-01T00:00:00.000Z", null, "2026-05-03T00:00:00.000Z"],
    );
    expect(unreadOf(served)).toEqual({
      advertiser_private: 1,
      common: 2,
      creator_private: 3,
    });
    expect(lastMessageAtOf(served, "advertiser_private")).toBe(
      "2026-05-01T00:00:00.000Z",
    );
    expect(lastMessageAtOf(served, "common")).toBeNull();
    expect(isSpace("common")).toBe(true);
    expect(isSpace("other")).toBe(false);
  });

  it("says who reads each space and what an empty one says", () => {
    const parties = frame();
    expect(audienceOf("common", parties)).toBe(
      "Fil commun : lu par Maison Dupont et Créateur 1234.",
    );
    expect(audienceOf("advertiser_private", parties)).toContain(
      "Créateur 1234 ne voit ni ces messages ni leur existence",
    );
    expect(audienceOf("creator_private", parties)).toContain(
      "Maison Dupont ne voit ni ces messages ni leur existence",
    );
    expect(emptyChannelWords("common", parties)).toContain("Personne");
    expect(emptyChannelWords("creator_private", parties)).toContain(
      "Créateur 1234",
    );
  });
});

describe("L4G-07: the held messages", () => {
  it("adds the new messages at the end and keeps the held ones", () => {
    const a = message();
    const b = message();
    const c = message();
    const held = mergeLatest(NO_MESSAGES, [a, b]);
    expect(held.messages).toEqual([a, b]);
    expect(mergeLatest(held, [a, b, c]).messages).toEqual([a, b, c]);
    expect(mergeLatest(held, [a, b])).toBe(held);
  });

  it("replaces what is held when the page does not hold its last message, so that a gap is never drawn as continuity", () => {
    const a = message();
    const b = message();
    const x = message();
    const y = message();
    expect(
      mergeLatest({ messages: [a, b], mayHaveEarlier: false }, [x, y]).messages,
    ).toEqual([x, y]);
  });

  it("says older messages may exist only for a full page", () => {
    const full = Array.from({ length: MESSAGE_PAGE_MAX }, () => message());
    expect(mergeLatest(NO_MESSAGES, full).mayHaveEarlier).toBe(true);
    expect(mergeLatest(NO_MESSAGES, [message()]).mayHaveEarlier).toBe(false);
  });

  it("lays an older page before what is held and reads before the first one", () => {
    const old1 = message();
    const old2 = message();
    const held = mergeLatest(NO_MESSAGES, [message(), message()]);
    expect(earlierKeyOf(held)).toBe(held.messages[0]?.messageId);
    const merged = mergeEarlier(held, [
      old1,
      old2,
      held.messages[0] as AgentThreadMessage,
    ]);
    expect(merged.messages.map((m) => m.messageId)).toEqual([
      old1.messageId,
      old2.messageId,
      ...held.messages.map((m) => m.messageId),
    ]);
    expect(earlierKeyOf(NO_MESSAGES)).toBeNull();
  });

  it("finds the date of a closure in the messages held, the last one", () => {
    expect(closedAtOf([message()])).toBeNull();
    expect(
      closedAtOf([
        message({
          kind: "system",
          author: null,
          body: null,
          systemEventCode: "conversation.closed",
          createdAt: "2026-05-02T10:00:00.000Z",
        }),
        message(),
        message({
          kind: "system",
          author: null,
          body: null,
          systemEventCode: "conversation.closed",
          createdAt: "2026-05-04T10:00:00.000Z",
        }),
      ]),
    ).toBe("2026-05-04T10:00:00.000Z");
  });
});

describe("L4G-07: the lines of a thread", () => {
  it("puts the reader's messages on the right, with the first name and « INFLUXX » written on each", () => {
    const [, line] = entriesOf([message({ author: "self" })], frame(), "Alice");
    expect(line).toMatchObject({
      kind: "bubble",
      side: "self",
      author: "Alice — INFLUXX",
      role: "INFLUXX",
    });
  });

  it("writes the author and the role on the messages of the others, on the left", () => {
    const lines = entriesOf(
      [
        message({ author: "advertiser" }),
        message({ author: "creator" }),
        message({ author: "agent", agentFirstName: "Lina" }),
      ],
      frame(),
      "Alice",
    ).filter((entry) => entry.kind === "bubble");
    expect(lines.map((l) => [l.side, l.author, l.role])).toEqual([
      ["other", "Maison Dupont", "Marque"],
      ["other", "Créateur 1234", "Créateur"],
      ["other", "Lina — INFLUXX", "INFLUXX"],
    ]);
  });

  it("falls back to « INFLUXX » alone for an unknown first name", () => {
    expect(agentLabelOf(null)).toBe("INFLUXX");
    expect(agentLabelOf("  ")).toBe("INFLUXX");
    expect(agentLabelOf("Lina")).toBe("Lina — INFLUXX");
  });

  it("keeps a text as plain text: markup stays as written, line breaks stay, hidden controls go", () => {
    const body = "<b>gras</b> <script>alert(1)</script>\nligne 2\u202E";
    const line = entriesOf([message({ body })], frame(), null).find(
      (entry) => entry.kind === "bubble",
    );
    expect(line).toMatchObject({
      body: "<b>gras</b> <script>alert(1)</script>\nligne 2",
    });
  });

  it("opens a day line before the first message of each day", () => {
    const lines = entriesOf(
      [
        message({ createdAt: "2026-05-05T09:00:00.000Z" }),
        message({ createdAt: "2026-05-05T10:00:00.000Z" }),
        message({ createdAt: "2026-05-07T10:00:00.000Z" }),
      ],
      frame(),
      null,
    );
    expect(lines.map((l) => l.kind)).toEqual([
      "day",
      "bubble",
      "bubble",
      "day",
      "bubble",
    ]);
  });

  it("writes the system messages by their code, naming an agent by the frame", () => {
    const f = frame();
    expect(
      systemTextOf(
        {
          systemEventCode: "agent.joined",
          systemParams: { agentId: AGENT_ID },
        },
        f,
      ),
    ).toBe("Alice (INFLUXX) rejoint cette conversation.");
    expect(
      systemTextOf(
        {
          systemEventCode: "party.write_disabled",
          systemParams: { side: "creator" },
        },
        f,
      ),
    ).toContain("le créateur");
    expect(
      systemTextOf(
        { systemEventCode: "conversation.paused", systemParams: null },
        f,
      ),
    ).toContain("pause");
    expect(
      systemTextOf({ systemEventCode: "something.new", systemParams: null }, f),
    ).toBe("Un événement du système a eu lieu.");
    expect(systemTextOf({ systemEventCode: null, systemParams: null }, f)).toBe(
      "Un événement du système a eu lieu.",
    );
  });
});

describe("L4G-07: the notices, the band and the context", () => {
  it("says « Lecture enregistrée » with the reader's first name and the reason, never a screen of reason", () => {
    expect(loggedWords("Alice", "2026-05-05T09:42:00.000Z")).toMatch(
      /^Lecture enregistrée : Alice, motif « suivi de l’affaire », /,
    );
    expect(loggedWords(null, "2026-05-05T09:42:00.000Z")).toMatch(
      /^Lecture enregistrée : motif « suivi de l’affaire », /,
    );
  });

  it("says a pause, a closure with its date and an archive, and nothing for an open thread", () => {
    expect(stateBandOf(frame({ state: "paused" }), null)?.tone).toBe("warning");
    expect(
      stateBandOf(frame({ state: "closed" }), "2026-05-04T10:00:00.000Z")?.text,
    ).toContain("close depuis le");
    expect(stateBandOf(frame({ state: "archived" }), null)?.text).toContain(
      "archivée",
    );
    expect(stateBandOf(frame({ state: "active" }), null)).toBeNull();
    expect(stateBandOf(frame({ state: "open" }), null)).toBeNull();
  });

  it("tones the state", () => {
    expect(stateToneOf("active")).toBe("success");
    expect(stateToneOf("paused")).toBe("warning");
    expect(stateToneOf("closed")).toBe("neutral");
    expect(stateToneOf("open")).toBe("info");
  });

  it("gives the context of the thread with no amount and no rate (D78)", () => {
    const facts = contextOf(frame());
    expect(facts.map((fact) => fact.label)).toEqual([
      "Référence",
      "Marque",
      "Créateur",
      "Campagne",
      "État",
      "Ouverte le",
      "Dernière activité",
    ]);
    expect(JSON.stringify(facts)).not.toMatch(/€|%|montant|commission/i);
    expect(
      contextOf(frame({ campaignId: null })).find((f) => f.label === "Campagne")
        ?.value,
    ).toBe("Hors campagne");
  });

  it("names the agents of the thread once, the responsible one first", () => {
    expect(agentNamesOf(frame())).toEqual(["Alice", "Lina"]);
    expect(
      agentNamesOf(frame({ ownerAgentFirstName: null, agents: [] })),
    ).toEqual([]);
  });

  it("heads the thread with its reference and its parties", () => {
    expect(headerOf(frame())).toEqual({
      title: "MER-0042 · Conversation",
      parties: "Maison Dupont · Créateur 1234",
      followedBy: "Suivi par : Alice, Lina",
    });
    expect(headerOf(frame({ reference: null })).title).toBe("Conversation");
    expect(
      headerOf(frame({ ownerAgentFirstName: null, agents: [] })).followedBy,
    ).toBeNull();
  });

  it("flags a tab with a draft only where a text is held, the others unchanged (L4G-08)", () => {
    const tabs = tabsOf(activity([0, 2, 0]), {
      advertiser_private: false,
      common: true,
      creator_private: false,
    });
    expect(tabs.map((tab) => tab.label)).toEqual([
      "Marque",
      "À trois · brouillon",
      "Créateur",
    ]);
    expect(tabs[1]?.count).toBe(2);
    expect(tabsOf(activity([0, 0, 0]))).toEqual(
      tabsOf(activity([0, 0, 0]), {
        advertiser_private: false,
        common: false,
        creator_private: false,
      }),
    );
  });

  it("names the reason a reader who does not take part chose, « suivi de l’affaire » staying the participant's", () => {
    const at = "2026-05-05T09:42:00.000Z";
    expect(loggedWords("Alice", at, "litige ou contestation")).toContain(
      "motif « litige ou contestation »",
    );
    expect(loggedWords(null, at, "contrôle qualité")).toContain(
      "motif « contrôle qualité »",
    );
    expect(loggedWords("Alice", at)).toContain("motif « suivi de l’affaire »");
  });
});

describe("L4G-fix-1 J3: the scroll of the messages never jumps without the agent", () => {
  const ids = (list: string[]) =>
    snapshotOf(list.map((messageId) => ({ messageId })));

  it("goes to the foot at the first draw and stays when nothing changed", () => {
    expect(scrollPlanOf(null, ids(["a", "b"]), true, false)).toEqual({
      action: "bottom",
    });
    expect(scrollPlanOf(ids([]), ids(["a"]), false, false)).toEqual({
      action: "bottom",
    });
    expect(
      scrollPlanOf(ids(["a", "b"]), ids(["a", "b"]), false, false),
    ).toEqual({ action: "stay" });
    expect(scrollPlanOf(ids(["a"]), ids([]), true, false)).toEqual({
      action: "stay",
    });
  });

  it("keeps the position when older messages come in at the head", () => {
    expect(
      scrollPlanOf(ids(["c", "d"]), ids(["a", "b", "c", "d"]), false, false),
    ).toEqual({ action: "keep-position" });
    expect(
      scrollPlanOf(ids(["c", "d"]), ids(["a", "b", "c", "d"]), true, false),
    ).toEqual({ action: "keep-position" });
  });

  it("follows the news at the tail only from the foot, or when the agent wrote it; else counts it", () => {
    expect(
      scrollPlanOf(ids(["a", "b"]), ids(["a", "b", "c"]), true, false),
    ).toEqual({ action: "bottom" });
    expect(
      scrollPlanOf(ids(["a", "b"]), ids(["a", "b", "c"]), false, true),
    ).toEqual({ action: "bottom" });
    expect(
      scrollPlanOf(ids(["a", "b"]), ids(["a", "b", "c"]), false, false),
    ).toEqual({ action: "news", added: 1 });
    expect(
      scrollPlanOf(ids(["a", "b"]), ids(["a", "b", "c", "d"]), false, false),
    ).toEqual({ action: "news", added: 2 });
    // A page that replaces the held ones (a long absence) is news too, never a jump.
    expect(
      scrollPlanOf(ids(["a", "b"]), ids(["x", "y", "z"]), false, false),
    ).toEqual({ action: "news", added: 1 });
  });

  it("calls « at the bottom » within about a line, and words the counter", () => {
    expect(isAtBottom(576, 400, 1000)).toBe(true);
    expect(isAtBottom(600, 400, 1000)).toBe(true);
    expect(isAtBottom(500, 400, 1000)).toBe(false);
    expect(newsWords(1)).toBe("1 nouveau message ↓");
    expect(newsWords(3)).toBe("3 nouveaux messages ↓");
  });
});
