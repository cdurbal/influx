// L4F-06 (docs/mvp/12 RG5 to RG7, RG14, RG28, RG32, RG53, RG54, RG123, RG141, RG142; 17 §4.7; 20 §7; D46, D48, D78;
// archives/jalons/l4f/modele.md §8): the view of a thread. The channel a space reads, the selector and its accessible names, the
// bubbles (the reader's, the other party's, an agent's), the accusé « lu » in the common space and between the parties
// only, the system messages by code in both languages, the encarts by refusal, the merging of pages and the read cursor.
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import {
  memberDocumentSchema,
  type MemberDocument,
} from "@influx/contracts/message-document";
import {
  MESSAGE_PAGE_MAX,
  conversationFrameSchema,
  threadMessageSchema,
  type ConversationFrame,
  type ThreadMessage,
} from "@influx/contracts/conversations";
import {
  NO_MESSAGES,
  agentLabelOf,
  agentNamesOf,
  channelOf,
  clockOf,
  closedAtOf,
  cursorToSend,
  earlierKeyOf,
  encartOf,
  entriesOf,
  hasPersonMessage,
  mergeEarlier,
  mergeLatest,
  otherPartyOf,
  spaceAnnouncementOf,
  systemTextOf,
  tabAfterKey,
  tabsOf,
  threadToneOf,
  type Say,
} from "@/components/conversations/thread-view";
import en from "@/locales/en/conversations.json";
import fr from "@/locales/fr/conversations.json";

const LOCALES = { fr, en } as const;
const ID = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function sayOf(locale: "fr" | "en"): Say {
  const t = createTranslator({
    locale,
    messages: { conversations: LOCALES[locale] },
    namespace: "conversations.thread",
  });
  return (key, values) => t(key as Parameters<typeof t>[0], values);
}
const list = (items: readonly string[]) => items.join(" et ");

function frameOf(over: Partial<ConversationFrame> = {}): ConversationFrame {
  return conversationFrameSchema.parse({
    conversationId: ID(1),
    introductionId: ID(2),
    kind: "introduction",
    subject: null,
    reference: "MER-2026-000123",
    campaignTitle: "Rentrée beauté 2026",
    revealedAt: "2026-03-12T13:03:00.000Z",
    otherPartyName: "Maison Alpha",
    ownerAgentFirstName: "Thomas",
    agentFirstNames: ["Thomas", "Lina"],
    state: "active",
    privateChannel: "creator_private",
    lastActivityAt: "2026-03-14T10:00:00.000Z",
    unreadCommon: 0,
    unreadPrivate: 0,
    commonWriteRefusal: null,
    privateWriteRefusal: null,
    otherPartyReadMessageId: null,
    noticeRequired: false,
    ...over,
  });
}

function message(n: number, over: Partial<ThreadMessage> = {}): ThreadMessage {
  return threadMessageSchema.parse({
    messageId: ID(n),
    kind: "member",
    author: "other_party",
    agentFirstName: null,
    body: `message ${n}`,
    systemEventCode: null,
    systemParams: null,
    createdAt: `2026-03-12T14:${String(n).padStart(2, "0")}:00.000Z`,
    ...over,
  });
}

const FR = sayOf("fr");
const EN = sayOf("en");
const CLOCK = clockOf("fr");

describe("L4F-06 the spaces and their channels", () => {
  it("reads the common channel in « À trois » and the reader's own aparté in the other", () => {
    expect(channelOf("common", "advertiser")).toBe("common");
    expect(channelOf("common", "creator")).toBe("common");
    expect(channelOf("private", "advertiser")).toBe("advertiser_private");
    expect(channelOf("private", "creator")).toBe("creator_private");
  });

  it("names the agents once, the responsible one first, and writes « Prénom — INFLUXX »", () => {
    const frame = frameOf({
      ownerAgentFirstName: "Lina",
      agentFirstNames: ["Thomas", "Lina"],
    });
    expect(agentNamesOf(frame)).toEqual(["Lina", "Thomas"]);
    expect(agentLabelOf("Thomas", FR)).toBe("Thomas — INFLUXX");
    expect(agentLabelOf(null, FR)).toBe("INFLUXX");
    expect(
      otherPartyOf(frameOf({ otherPartyName: null }), "advertiser", FR),
    ).toBe("Créateur (compte supprimé)");
    expect(otherPartyOf(frameOf({ otherPartyName: null }), "creator", EN)).toBe(
      "Brand (deleted account)",
    );
  });

  it("gives each state of a thread a tone of its own", () => {
    expect(threadToneOf("active")).toBe("success");
    expect(threadToneOf("paused")).toBe("warning");
    expect(threadToneOf("closed")).toBe("neutral");
    expect(threadToneOf("open")).toBe("info");
  });
});

describe("L4F-06 the selector", () => {
  it("puts the unread messages and the draft in the accessible name of a tab", () => {
    const tabs = tabsOf(
      frameOf({ unreadCommon: 0, unreadPrivate: 2 }),
      { common: false, private: true },
      FR,
    );
    expect(tabs.map((tab) => tab.label)).toEqual([
      "À trois",
      "INFLUXX · en privé",
    ]);
    expect(tabs[0]?.name).toBe("À trois");
    expect(tabs[1]?.name).toBe(
      "INFLUXX · en privé, 2 messages non lus, brouillon",
    );
    expect(
      tabsOf(
        frameOf({ unreadCommon: 1 }),
        { common: false, private: false },
        EN,
      )[0]?.name,
    ).toBe("All three, 1 unread message");
  });

  it("moves between the two tabs by the arrows, Home and End, and ignores any other key", () => {
    expect(tabAfterKey("common", "ArrowRight")).toBe("private");
    expect(tabAfterKey("private", "ArrowRight")).toBe("common");
    expect(tabAfterKey("common", "ArrowLeft")).toBe("private");
    expect(tabAfterKey("private", "Home")).toBe("common");
    expect(tabAfterKey("common", "End")).toBe("private");
    expect(tabAfterKey("common", "Enter")).toBeNull();
  });

  it("announces the space and who reads it, in both languages", () => {
    const frame = frameOf();
    expect(spaceAnnouncementOf("private", frame, "creator", FR, list)).toBe(
      "Vous écrivez maintenant à : Thomas — INFLUXX et Lina — INFLUXX. Maison Alpha ne le verra pas.",
    );
    expect(
      spaceAnnouncementOf("common", frame, "creator", EN, (items) =>
        items.join(" and "),
      ),
    ).toBe(
      "You are now writing to: Maison Alpha and Thomas — INFLUXX and Lina — INFLUXX.",
    );
  });
});

describe("L4F-06 the bubbles", () => {
  const frame = frameOf({ otherPartyReadMessageId: ID(3) });
  const messages = [
    message(1, { author: "agent", agentFirstName: "Thomas", body: "Bonjour" }),
    message(2, { author: "self", body: "Merci" }),
    message(3, { author: "self", body: "Voici" }),
    message(4, { author: "other_party", body: "Salut" }),
    message(5, { author: "self", body: "Dernier" }),
  ];

  it("draws the reader's on the right as « Vous », the other party's with its role, an agent's with a written mark", () => {
    const entries = entriesOf(
      "common",
      messages,
      frame,
      "advertiser",
      CLOCK,
      FR,
    );
    const bubbles = entries.filter((entry) => entry.kind === "bubble");
    expect(bubbles.map((b) => [b.side, b.author, b.role])).toEqual([
      ["agent", "Thomas — INFLUXX", "INFLUXX"],
      ["self", "Vous", null],
      ["self", "Vous", null],
      ["other", "Maison Alpha", "Créateur"],
      ["self", "Vous", null],
    ]);
    const creator = entriesOf("common", messages, frame, "creator", CLOCK, EN);
    expect(
      creator.filter((e) => e.kind === "bubble" && e.side === "other")[0],
    ).toMatchObject({ role: "Brand" });
  });

  it("marks « lu » up to the other party's cursor, on the reader's own messages in the common space only", () => {
    const entries = entriesOf(
      "common",
      messages,
      frame,
      "advertiser",
      CLOCK,
      FR,
    );
    const read = entries
      .filter((entry) => entry.kind === "bubble")
      .map((b) => b.read);
    expect(read).toEqual([false, true, true, false, false]);
    // an aparté has no accusé, whatever the cursor of the common space
    const aside = entriesOf(
      "private",
      messages,
      frame,
      "advertiser",
      CLOCK,
      FR,
    );
    expect(aside.every((entry) => entry.kind !== "bubble" || !entry.read)).toBe(
      true,
    );
    // no cursor: nothing is read
    const none = entriesOf(
      "common",
      messages,
      frameOf({ otherPartyReadMessageId: null }),
      "advertiser",
      CLOCK,
      FR,
    );
    expect(none.every((entry) => entry.kind !== "bubble" || !entry.read)).toBe(
      true,
    );
  });

  it("adds a day line before the first message of each day, and draws a system message apart from a bubble", () => {
    const entries = entriesOf(
      "common",
      [
        message(1, {
          kind: "system",
          author: null,
          body: null,
          systemEventCode: "conversation.opened",
        }),
        message(2, { createdAt: "2026-03-13T09:00:00.000Z" }),
      ],
      frame,
      "advertiser",
      CLOCK,
      FR,
    );
    expect(entries.map((entry) => entry.kind)).toEqual([
      "day",
      "system",
      "day",
      "bubble",
    ]);
    expect(entries[1]).toMatchObject({
      text: "Conversation ouverte · MER-2026-000123",
    });
  });

  it("counts a person's message, not the system's opening line", () => {
    expect(
      hasPersonMessage([message(1, { kind: "system", author: null })]),
    ).toBe(false);
    expect(hasPersonMessage(messages)).toBe(true);
  });
});

describe("L4F-06 the system messages", () => {
  const codes = [
    "conversation.opened",
    "agent.joined",
    "agent.left",
    "agent.owner_changed",
    "conversation.paused",
    "conversation.resumed",
    "conversation.closed",
    "conversation.reopened",
    "conversation.archived",
    "party.write_disabled",
    "party.account_deleted",
    "conversation.write_closed_by_block",
    "document.available",
    "document.shared",
    "recap.proposed",
    "recap.agreed",
  ];

  it("renders every code of RG14 in both languages, from the code and the first names alone", () => {
    for (const say of [FR, EN]) {
      const seen = new Set<string>();
      for (const code of codes) {
        const text = systemTextOf(
          {
            systemEventCode: code,
            systemParams: {
              agentFirstName: "Thomas",
              fromAgentFirstName: "Thomas",
              toAgentFirstName: "Lina",
            },
          },
          { reference: "MER-1", campaignTitle: null },
          say,
        );
        expect(text).not.toBe("");
        expect(text).not.toContain("{");
        seen.add(text);
      }
      expect(seen.size).toBe(codes.length);
    }
    expect(
      systemTextOf(
        {
          systemEventCode: "agent.owner_changed",
          systemParams: {
            fromAgentFirstName: "Thomas",
            toAgentFirstName: "Lina",
          },
        },
        { reference: null, campaignTitle: null },
        EN,
      ),
    ).toBe(
      "Lina — INFLUXX replaces Thomas — INFLUXX as the responsible sales representative.",
    );
  });

  it("falls back to a neutral line for a code it does not know, never to a stored text", () => {
    expect(
      systemTextOf(
        { systemEventCode: "something.new", systemParams: null },
        { reference: null, campaignTitle: null },
        EN,
      ),
    ).toBe("Event in the conversation.");
  });
});

describe("L4F-06 the encarts", () => {
  it("shows none while writing is allowed", () => {
    expect(encartOf(frameOf(), "common", null, CLOCK)).toBeNull();
    expect(encartOf(frameOf(), "private", null, CLOCK)).toBeNull();
  });

  it("points the common space in pause to the aparté, which stays open (RG123)", () => {
    const frame = frameOf({
      state: "paused",
      commonWriteRefusal: "conversation_paused",
      privateWriteRefusal: null,
    });
    expect(encartOf(frame, "common", null, CLOCK)).toMatchObject({
      kind: "paused",
      key: "pausedCommon",
      toPrivate: true,
    });
    expect(encartOf(frame, "private", null, CLOCK)).toBeNull();
    // the aparté closed too: nothing to point to
    expect(
      encartOf(
        frameOf({
          state: "paused",
          commonWriteRefusal: "conversation_paused",
          privateWriteRefusal: "account_suspended",
        }),
        "common",
        null,
        CLOCK,
      ),
    ).toMatchObject({ key: "paused", toPrivate: false });
  });

  it("gives a neutral sentence for a closure, with its date, and the same for every space (RG32)", () => {
    const frame = frameOf({
      state: "closed",
      commonWriteRefusal: "conversation_not_writable",
      privateWriteRefusal: "conversation_not_writable",
      lastActivityAt: "2026-03-14T10:00:00.000Z",
    });
    const common = encartOf(frame, "common", "2026-03-14T08:00:00.000Z", CLOCK);
    const aside = encartOf(frame, "private", null, CLOCK);
    expect(common).toMatchObject({ kind: "closed", toPrivate: false });
    expect(aside).toMatchObject({ kind: "closed" });
    expect(common?.values.date).toBe(CLOCK.day("2026-03-14T08:00:00.000Z"));
    // no date held: the last activity stands for it
    expect(aside?.values.date).toBe(CLOCK.day("2026-03-14T10:00:00.000Z"));
    expect(
      encartOf(
        frameOf({
          state: "archived",
          commonWriteRefusal: "conversation_not_writable",
        }),
        "common",
        null,
        CLOCK,
      ),
    ).toMatchObject({ kind: "archived" });
  });

  it("covers a block, a suspension and a party that left, without naming a reason", () => {
    expect(
      encartOf(
        frameOf({
          commonWriteRefusal: "pair_blocked",
          privateWriteRefusal: null,
        }),
        "common",
        null,
        CLOCK,
      ),
    ).toMatchObject({
      kind: "blocked",
      key: "blockedWithPrivate",
      toPrivate: true,
    });
    expect(
      encartOf(
        frameOf({ commonWriteRefusal: "account_suspended" }),
        "common",
        null,
        CLOCK,
      ),
    ).toMatchObject({ kind: "suspended" });
    expect(
      encartOf(
        frameOf({ privateWriteRefusal: "message_not_allowed" }),
        "private",
        null,
        CLOCK,
      ),
    ).toMatchObject({ kind: "left" });
  });

  it("finds the date of a closure among the held messages", () => {
    expect(closedAtOf([message(1)])).toBeNull();
    expect(
      closedAtOf([
        message(1),
        message(2, {
          kind: "system",
          author: null,
          systemEventCode: "conversation.closed",
          createdAt: "2026-03-14T08:00:00.000Z",
        }),
      ]),
    ).toBe("2026-03-14T08:00:00.000Z");
  });
});

describe("L4F-06 the held messages and the read cursor", () => {
  it("adds only the new messages at the end, and replaces the held ones when a page leaves a gap", () => {
    const held = mergeLatest(NO_MESSAGES, [message(1), message(2)]);
    expect(held.messages.map((m) => m.messageId)).toEqual([ID(1), ID(2)]);
    const more = mergeLatest(held, [message(1), message(2), message(3)]);
    expect(more.messages.map((m) => m.messageId)).toEqual([
      ID(1),
      ID(2),
      ID(3),
    ]);
    expect(mergeLatest(more, [message(1), message(2), message(3)])).toBe(more);
    const gap = mergeLatest(more, [message(8), message(9)]);
    expect(gap.messages.map((m) => m.messageId)).toEqual([ID(8), ID(9)]);
  });

  it("lays an older page before the held ones and says whether more may exist", () => {
    const held = mergeLatest(NO_MESSAGES, [message(5), message(6)]);
    expect(earlierKeyOf(held)).toBe(ID(5));
    expect(earlierKeyOf(NO_MESSAGES)).toBeNull();
    const older = mergeEarlier(held, [message(3), message(4)]);
    expect(older.messages.map((m) => m.messageId)).toEqual([
      ID(3),
      ID(4),
      ID(5),
      ID(6),
    ]);
    expect(older.mayHaveEarlier).toBe(false);
    const full = Array.from({ length: MESSAGE_PAGE_MAX }, (_, i) =>
      message(i + 10),
    );
    expect(mergeEarlier(held, full).mayHaveEarlier).toBe(true);
    expect(mergeLatest(NO_MESSAGES, full).mayHaveEarlier).toBe(true);
  });

  it("moves the cursor to the last held message, once", () => {
    const held = mergeLatest(NO_MESSAGES, [message(1), message(2)]);
    expect(cursorToSend(held, null)).toBe(ID(2));
    expect(cursorToSend(held, ID(2))).toBeNull();
    expect(cursorToSend(NO_MESSAGES, null)).toBeNull();
  });
});

describe("L4F-06 the words", () => {
  const TEXTS = JSON.stringify(
    Object.fromEntries(
      (["fr", "en"] as const).map((locale) => [locale, LOCALES[locale].thread]),
    ),
  );

  it("keeps the same keys in French and in English", () => {
    const keys = (value: unknown, prefix = ""): string[] =>
      typeof value === "object" && value !== null
        ? Object.entries(value).flatMap(([key, inner]) =>
            keys(inner, `${prefix}${key}.`),
          )
        : [prefix];
    expect(keys(fr.thread)).toEqual(keys(en.thread));
  });

  it("words the header link to the safety section in both languages (L4HU-J4)", () => {
    expect(fr.thread.safety.headerLink).toBe("Un souci ?");
    expect(en.thread.safety.headerLink).toBe("A problem?");
  });

  it("never promises a lawyer's proof, never says « seuls vous et », « confidentiel », « secret » or « strictement privé » (RG105, RG142)", () => {
    expect(TEXTS).not.toMatch(
      /preuve légale|horodatage certifié|valeur probante|legal proof|certified time|seuls vous|confidenti|secret|strictement privé|strictly private|only you and/i,
    );
  });

  it("shows no amount, no percentage and no coordinate (D46, D48, D78)", () => {
    expect(TEXTS).not.toMatch(/€|EUR|\d\s?%|@|https?:/);
  });

  it("keeps the common space free of the aparté but for the encart of a pause or a block (RG123, D112)", () => {
    const { thread } = fr;
    for (const key of ["supervision", "header", "empty"] as const) {
      const section = JSON.stringify(thread[key]);
      expect(section).not.toMatch(/privé|aparté/);
    }
    // the invite of the common space and the banner never say the other party can write to INFLUXX
    expect(JSON.stringify(thread.privateBanner)).not.toMatch(/peut écrire/);
  });
});

describe("L4I-05 the documents among the messages", () => {
  const frame = frameOf();
  function documentOf(n: number, over: Partial<MemberDocument> = {}) {
    return memberDocumentSchema.parse({
      documentId: ID(n),
      channel: "common",
      uploaderRole: "advertiser",
      mine: true,
      state: "pending",
      label: "brief",
      comment: null,
      rejectionReason: null,
      byteSize: 1000,
      width: 100,
      height: 100,
      depositedAt: "2026-03-12T14:02:30.000Z",
      availableAt: null,
      ...over,
    });
  }
  const messages = [message(1), message(3)];

  it("keeps the thread as it was while the documents are not known", () => {
    const entries = entriesOf(
      "common",
      messages,
      frame,
      "advertiser",
      CLOCK,
      FR,
    );
    expect(entries.map((entry) => entry.kind)).toEqual([
      "day",
      "bubble",
      "bubble",
    ]);
  });

  it("puts a card between the messages by its moment, and never a card of another channel", () => {
    const entries = entriesOf(
      "common",
      messages,
      frame,
      "advertiser",
      CLOCK,
      FR,
      [documentOf(7), documentOf(8, { channel: "creator_private" })],
    );
    expect(entries.map((entry) => entry.kind)).toEqual([
      "day",
      "bubble",
      "document",
      "bubble",
    ]);
    expect(entries[2]).toMatchObject({ kind: "document", state: "pending" });
    const aside = entriesOf("private", [], frame, "creator", CLOCK, FR, [
      documentOf(7),
      documentOf(8, { channel: "creator_private" }),
    ]);
    expect(aside.filter((entry) => entry.kind === "document")).toHaveLength(1);
  });

  it("draws a card after the last message, and a day line when its day is new", () => {
    const entries = entriesOf(
      "common",
      messages,
      frame,
      "advertiser",
      CLOCK,
      FR,
      [documentOf(9, { depositedAt: "2026-03-13T08:00:00.000Z" })],
    );
    expect(entries.map((entry) => entry.kind)).toEqual([
      "day",
      "bubble",
      "bubble",
      "day",
      "document",
    ]);
  });

  it("leaves the two system lines of a document out once the documents are known, and keeps them before", () => {
    const lines = [
      message(1),
      message(2, {
        kind: "system",
        author: null,
        body: null,
        systemEventCode: "document.available",
      }),
      message(3, {
        kind: "system",
        author: null,
        body: null,
        systemEventCode: "document.shared",
      }),
    ];
    const before = entriesOf("common", lines, frame, "advertiser", CLOCK, FR);
    expect(before.filter((entry) => entry.kind === "system")).toHaveLength(2);
    const after = entriesOf(
      "common",
      lines,
      frame,
      "advertiser",
      CLOCK,
      FR,
      [],
    );
    expect(after.filter((entry) => entry.kind === "system")).toHaveLength(0);
  });
});
