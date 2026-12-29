// L4G-07: the list of the conversations of an agent in words (12 RG153 to RG155; archives/jalons/l4g/modele.md §2, §7). No excerpt,
// the unread messages by space in the order of the selector, the space to open, the cadences of D132, the search the relay
// can carry.
import type { AgentConversationSummary } from "@influx/contracts/backoffice-conversations";
import { describe, expect, it } from "vitest";
import {
  AGENT_SPACES,
  groupsOf,
  moreWords,
  pageOf,
  pollDelayOf,
  POLL_MS,
  rowOf,
  searchTermOf,
  spaceOfSegment,
  spaceToOpen,
  threadHref,
  threadOfPath,
} from "../src/components/agent-conversations-view";

const ID = "7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22";

function summary(
  over: Partial<AgentConversationSummary> = {},
): AgentConversationSummary {
  return {
    conversationId: ID,
    introductionId: "11111111-2d0b-4a52-9c5e-0d3b8f7a1b22",
    kind: "introduction",
    subject: null,
    dormant: null,
    reference: "MER-0042",
    campaignId: "22222222-2d0b-4a52-9c5e-0d3b8f7a1b22",
    campaignTitle: "Lancement été",
    campaignReference: "CAM-7",
    brandName: "Maison Dupont",
    creatorAlias: "Créateur 1234",
    state: "active",
    lastActivityAt: "2026-05-05T09:42:00.000Z",
    lastMessage: {
      at: "2026-05-05T09:42:00.000Z",
      channel: "creator_private",
      author: "creator",
      agentFirstName: null,
    },
    unread: { advertiserPrivate: 0, common: 2, creatorPrivate: 1 },
    awaitingReply: true,
    awaitingSince: "2026-05-04T09:00:00.000Z",
    ...over,
  };
}

describe("L4G-07: the space a thread opens on (modele §7)", () => {
  it("lists the three spaces with the brand first, « À trois » between, the creator last", () => {
    expect(AGENT_SPACES).toEqual([
      "advertiser_private",
      "common",
      "creator_private",
    ]);
  });

  it("opens the first space with news in the order of the selector", () => {
    expect(
      spaceToOpen({ advertiser_private: 1, common: 4, creator_private: 2 }),
    ).toBe("advertiser_private");
    expect(
      spaceToOpen({ advertiser_private: 0, common: 4, creator_private: 2 }),
    ).toBe("common");
    expect(
      spaceToOpen({ advertiser_private: 0, common: 0, creator_private: 2 }),
    ).toBe("creator_private");
  });

  it("opens « À trois » when nothing is new, and counts nothing for a count the API did not give", () => {
    expect(
      spaceToOpen({ advertiser_private: 0, common: 0, creator_private: 0 }),
    ).toBe("common");
    expect(
      spaceToOpen({
        advertiser_private: null,
        common: null,
        creator_private: null,
      }),
    ).toBe("common");
  });

  it("gives each space its address and reads it back", () => {
    expect(threadHref(ID, "common")).toBe(`/conversations/${ID}`);
    expect(threadHref(ID, "advertiser_private")).toBe(
      `/conversations/${ID}/marque`,
    );
    expect(threadHref(ID, "creator_private")).toBe(
      `/conversations/${ID}/createur`,
    );
    expect(spaceOfSegment("marque")).toBe("advertiser_private");
    expect(spaceOfSegment("createur")).toBe("creator_private");
    expect(spaceOfSegment(undefined)).toBeNull();
    expect(threadOfPath(`/conversations/${ID}/createur`)).toEqual({
      id: ID,
      space: "creator_private",
    });
    expect(threadOfPath(`/conversations/${ID}`)).toEqual({
      id: ID,
      space: null,
    });
    expect(threadOfPath("/conversations")).toBeNull();
    expect(threadOfPath("/files/mises-en-relation")).toBeNull();
  });
});

describe("L4G-07: a row of the list (RG155)", () => {
  it("says the parties, the campaign, the author, the space and the date of the last message, and the unread messages by space", () => {
    const row = rowOf(summary());
    expect(row.reference).toBe("MER-0042");
    expect(row.brand).toBe("Maison Dupont");
    expect(row.creator).toBe("Créateur 1234");
    expect(row.campaign).toBe("Lancement été · CAM-7");
    expect(row.lastMessage).toContain("le créateur");
    expect(row.lastMessage).toContain("Créateur");
    expect(row.unread.map((entry) => [entry.space, entry.count])).toEqual([
      ["advertiser_private", 0],
      ["common", 2],
      ["creator_private", 1],
    ]);
    expect(row.unread.map((entry) => entry.words)).toEqual([
      "Marque : 0 non lu",
      "À trois : 2 non lus",
      "Créateur : 1 non lu",
    ]);
  });

  it("opens the space that has news, at its own address", () => {
    expect(rowOf(summary()).opens).toBe("common");
    expect(rowOf(summary()).href).toBe(`/conversations/${ID}`);
    const brand = rowOf(
      summary({
        unread: { advertiserPrivate: 3, common: 2, creatorPrivate: 0 },
      }),
    );
    expect(brand.href).toBe(`/conversations/${ID}/marque`);
    const none = rowOf(
      summary({
        unread: { advertiserPrivate: 0, common: 0, creatorPrivate: 0 },
      }),
    );
    expect(none.href).toBe(`/conversations/${ID}`);
  });

  it("holds no excerpt of a message: nothing of the text of a message reaches a row", () => {
    const row = rowOf(summary());
    expect(Object.keys(row).sort()).toEqual(
      [
        "awaitingReply",
        "awaitingWords",
        "brand",
        "campaign",
        "campaignKey",
        "creator",
        "dormantWords",
        "href",
        "id",
        "isDirect",
        "lastActivityAt",
        "lastMessage",
        "opens",
        "reference",
        "showState",
        "state",
        "stateWords",
        "subject",
        "title",
        "unread",
      ].sort(),
    );
    expect(JSON.stringify(row)).not.toMatch(/body|excerpt|extrait/i);
  });

  it("says « À répondre » since when, only while a reply is awaited", () => {
    expect(rowOf(summary()).awaitingReply).toBe(true);
    expect(rowOf(summary()).awaitingWords).toMatch(/^depuis le /);
    const quiet = rowOf(summary({ awaitingReply: false, awaitingSince: null }));
    expect(quiet.awaitingReply).toBe(false);
    expect(quiet.awaitingWords).toBeNull();
  });

  it("names the state only when it is not active", () => {
    expect(rowOf(summary()).showState).toBe(false);
    const paused = rowOf(summary({ state: "paused" }));
    expect(paused.showState).toBe(true);
    expect(paused.stateWords).toBe("En pause");
  });

  it("names the author of the last message in words, a colleague by first name, and says when there is none", () => {
    const colleague = rowOf(
      summary({
        lastMessage: {
          at: "2026-05-05T09:42:00.000Z",
          channel: "common",
          author: "agent",
          agentFirstName: "Lina",
        },
      }),
    );
    expect(colleague.lastMessage).toContain("Lina (INFLUXX)");
    const self = rowOf(
      summary({
        lastMessage: {
          at: "2026-05-05T09:42:00.000Z",
          channel: "advertiser_private",
          author: "self",
          agentFirstName: null,
        },
      }),
    );
    expect(self.lastMessage).toContain("vous");
    expect(self.lastMessage).toContain("Marque");
    expect(rowOf(summary({ lastMessage: null })).lastMessage).toBe(
      "Aucun message",
    );
  });

  it("writes the words of a missing name, a missing reference and a campaign without title", () => {
    const row = rowOf(
      summary({
        reference: null,
        brandName: null,
        creatorAlias: "   ",
        campaignTitle: null,
        campaignReference: null,
      }),
    );
    expect(row.reference).toBe("Sans référence");
    expect(row.brand).toBe("Marque inconnue");
    expect(row.creator).toBe("Créateur inconnu");
    expect(row.campaign).toBe("Campagne sans titre");
    expect(rowOf(summary({ campaignId: null })).campaign).toBeNull();
  });

  it("strips the hidden controls of a name", () => {
    const row = rowOf(summary({ brandName: "Mai\u202Eson" }));
    expect(row.brand).toBe("Maison");
  });
});

describe("L4G-07: the page, the groups and the search", () => {
  it("keeps the API's order and says when the page holds the most recent only", () => {
    const a = summary({
      conversationId: "aaaaaaaa-2d0b-4a52-9c5e-0d3b8f7a1b22",
    });
    const b = summary({
      conversationId: "bbbbbbbb-2d0b-4a52-9c5e-0d3b8f7a1b22",
    });
    const page = pageOf({ conversations: [b, a], nextBefore: null });
    expect(page.rows.map((row) => row.id)).toEqual([
      b.conversationId,
      a.conversationId,
    ]);
    expect(page.more).toBe(false);
    expect(pageOf({ conversations: [a], nextBefore: "abc" }).more).toBe(true);
    expect(moreWords()).toContain("30");
  });

  it("groups by campaign in the order of the most recent row, the conversations without campaign last", () => {
    const rows = [
      rowOf(
        summary({
          conversationId: "aaaaaaaa-2d0b-4a52-9c5e-0d3b8f7a1b22",
          campaignId: null,
        }),
      ),
      rowOf(
        summary({ conversationId: "bbbbbbbb-2d0b-4a52-9c5e-0d3b8f7a1b22" }),
      ),
      rowOf(
        summary({ conversationId: "cccccccc-2d0b-4a52-9c5e-0d3b8f7a1b22" }),
      ),
    ];
    const groups = groupsOf(rows, "campaign");
    expect(groups.map((group) => group.title)).toEqual([
      "Lancement été · CAM-7",
      "Hors campagne",
    ]);
    expect(groups[0]?.rows.map((row) => row.id)).toEqual([
      "bbbbbbbb-2d0b-4a52-9c5e-0d3b8f7a1b22",
      "cccccccc-2d0b-4a52-9c5e-0d3b8f7a1b22",
    ]);
    expect(groupsOf(rows, "date")).toEqual([{ key: "all", title: null, rows }]);
    expect(groupsOf([], "date")).toEqual([]);
  });

  it("sends a plain term and refuses the one the relay cannot carry, without ever sending another", () => {
    expect(searchTermOf("  ")).toEqual({ kind: "none" });
    expect(searchTermOf(" CAM-7 ")).toEqual({ kind: "term", term: "CAM-7" });
    expect(searchTermOf("Maison Dupont")).toEqual({
      kind: "refused",
      term: "Maison Dupont",
    });
    expect(searchTermOf("Créateur").kind).toBe("refused");
    expect(searchTermOf("a".repeat(65)).kind).toBe("refused");
  });
});

describe("L4G-07: the cadences of D132", () => {
  it("polls the channel at 5 s, a thread at 15 s and the list at 30 s", () => {
    expect(POLL_MS).toEqual({
      channel: 5000,
      conversation: 15000,
      list: 30000,
    });
  });

  it("doubles the delay for each failure, up to 60 s", () => {
    expect(pollDelayOf(5000, 0)).toBe(5000);
    expect(pollDelayOf(5000, 1)).toBe(10000);
    expect(pollDelayOf(5000, 3)).toBe(40000);
    expect(pollDelayOf(5000, 4)).toBe(60000);
    expect(pollDelayOf(30000, 3)).toBe(60000);
    expect(pollDelayOf(30000, 0)).toBe(30000);
  });
});
