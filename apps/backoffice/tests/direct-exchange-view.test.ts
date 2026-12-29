// L4J-T8 (12 RG147 to RG152; 15 file 16; 17b §2; jalons/l4j/modele.md §2, §8; L4J-09): the direct exchanges in the list of
// an agent, the queue « Messages sans commercial » and its take, « Écrire à ce membre » on the record, the closure of a
// direct exchange without a pause. Nothing is decided here: the words, the rows and the refusals read from the served data.
import type {
  AgentConversationSummary,
  DirectQueueCounters,
  DirectQueueResponse,
  DirectQueueRow,
} from "@influx/contracts/backoffice-conversations";
import { describe, expect, it } from "vitest";
import {
  openRefusalOf,
  openedOf,
  subjectCheck,
} from "../src/components/account-direct-view";
import { rowOf } from "../src/components/agent-conversations-view";
import {
  lineOf,
  staleTake,
  summaryOf,
  takeRefusalOf,
  threadHrefOf,
  viewOf,
} from "../src/components/direct-queue-view";
import {
  consequenceOf,
  gesturesOf,
  reasonOptionsOf,
} from "../src/components/thread-gestures-view";
import { messages } from "../src/messages/fr";

const ID = "7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22";
const MEMBER = "33333333-2d0b-4a52-9c5e-0d3b8f7a1b22";
const AS_OF = "2026-05-05T12:00:00.000Z";

function direct(
  over: Partial<AgentConversationSummary> = {},
): AgentConversationSummary {
  return {
    conversationId: ID,
    introductionId: null,
    kind: "direct",
    subject: "Question sur ma facturation",
    dormant: false,
    reference: null,
    campaignId: null,
    campaignTitle: null,
    campaignReference: null,
    brandName: "Maison Dupont",
    creatorAlias: null,
    state: "active",
    lastActivityAt: "2026-05-05T09:42:00.000Z",
    lastMessage: {
      at: "2026-05-05T09:42:00.000Z",
      channel: "advertiser_private",
      author: "advertiser",
      agentFirstName: null,
    },
    unread: { advertiserPrivate: 2, common: 0, creatorPrivate: 0 },
    awaitingReply: true,
    awaitingSince: "2026-05-05T09:42:00.000Z",
    ...over,
  };
}

function queued(over: Partial<DirectQueueRow> = {}): DirectQueueRow {
  return {
    conversationId: ID,
    memberAccountId: MEMBER,
    memberRole: "advertiser",
    subject: "Question sur ma facturation",
    state: "active",
    openedAt: "2026-05-04T08:00:00.000Z",
    previousOwnerAgentId: null,
    awaitingReply: true,
    waitingSince: "2026-05-04T09:00:00.000Z",
    claimDueAt: "2026-05-05T09:00:00.000Z",
    lastMessageAt: "2026-05-04T09:00:00.000Z",
    dormant: false,
    ...over,
  };
}

function counters(
  over: Partial<DirectQueueCounters> = {},
): DirectQueueCounters {
  return {
    queue: 16,
    pending: 3,
    oldestWaitingSince: "2026-05-05T09:00:00.000Z",
    awaitingReply: 2,
    neverClaimed: 1,
    neverClaimedSince: null,
    dormant: null,
    policy: { claimTargetMinutes: 480, decisionMinutes: null },
    ...over,
  };
}

describe("L4J-T8: a direct exchange in the list of the conversations", () => {
  it("shows the member, « Hors campagne » and the subject, on the member's own aparté", () => {
    const row = rowOf(direct());
    expect(row.isDirect).toBe(true);
    expect(row.title).toBe("Maison Dupont");
    expect(row.campaign).toBe(messages.agentConversations.group.noCampaign);
    expect(row.subject).toBe("Question sur ma facturation");
    expect(row.opens).toBe("advertiser_private");
    expect(row.href).toBe(`/conversations/${ID}/marque`);
    expect(row.unread.map((entry) => entry.space)).toEqual([
      "advertiser_private",
    ]);
  });

  it("opens a creator's exchange on the creator's aparté, and never prints a text of a message", () => {
    const row = rowOf(
      direct({
        brandName: null,
        creatorAlias: "Créateur 1234",
        unread: { advertiserPrivate: 0, common: 0, creatorPrivate: 1 },
      }),
    );
    expect(row.href).toBe(`/conversations/${ID}/createur`);
    expect(row.title).toBe("Créateur 1234");
    expect(Object.keys(row)).not.toContain("excerpt");
    expect(JSON.stringify(row)).not.toMatch(/@|\+\d{6}/);
  });

  it("says when an exchange has no subject nor member name, and flags the dormant one in words", () => {
    const row = rowOf(
      direct({ subject: null, brandName: null, dormant: true }),
    );
    expect(row.subject).toBe(messages.agentConversations.row.direct.noSubject);
    expect(row.title).toBe(
      messages.agentConversations.row.direct.unknownMember,
    );
    expect(row.dormantWords).toBe(
      messages.agentConversations.row.direct.dormant,
    );
    expect(rowOf(direct()).dormantWords).toBeNull();
  });

  it("words the search so that it says it never reads the messages", () => {
    expect(messages.agentConversations.search.hint).toMatch(
      /objet d’un échange direct, jamais sur le texte des messages/,
    );
    expect(messages.agentConversations.search.placeholder).toMatch(/objet/);
  });
});

describe("L4J-T8: the queue « Messages sans commercial »", () => {
  it("is named at the template and links to the record of the member by his role, never by an address", () => {
    expect(messages.nav.directQueue).toBe("Messages sans commercial");
    const line = lineOf(queued(), AS_OF);
    expect(line.memberWords).toBe("Marque");
    expect(line.accountHref).toBe(`/inscrits/${MEMBER}`);
    expect(line.subject).toBe("Question sur ma facturation");
    expect(JSON.stringify(line)).not.toMatch(/@/);
    expect(lineOf(queued({ memberRole: "creator" }), AS_OF).memberWords).toBe(
      "Créateur",
    );
  });

  it("opens the member's own aparté after a take, brand or creator side", () => {
    expect(threadHrefOf(queued())).toBe(`/conversations/${ID}/marque`);
    expect(threadHrefOf(queued({ memberRole: "creator" }))).toBe(
      `/conversations/${ID}/createur`,
    );
  });

  it("says the states in words: never taken, owner left, awaiting, dormant", () => {
    const fresh = lineOf(queued(), AS_OF);
    expect(fresh.stateWords).toEqual([
      messages.directQueue.state.neverTaken,
      messages.directQueue.state.awaiting,
    ]);
    const left = lineOf(
      queued({
        previousOwnerAgentId: "44444444-2d0b-4a52-9c5e-0d3b8f7a1b22",
        awaitingReply: false,
        dormant: true,
      }),
      AS_OF,
    );
    expect(left.stateWords).toEqual([
      messages.directQueue.state.ownerLeft,
      messages.directQueue.state.dormant,
    ]);
  });

  it("marks the delay of the take as past in words, from the served instant, and an absent delay as none", () => {
    expect(lineOf(queued(), AS_OF).late).toBe(true);
    expect(lineOf(queued(), AS_OF).claimWords).toMatch(
      /^Délai de prise dépassé/,
    );
    const early = lineOf(
      queued({ claimDueAt: "2026-05-06T09:00:00.000Z" }),
      AS_OF,
    );
    expect(early.late).toBe(false);
    expect(early.claimWords).toMatch(/^À prendre avant/);
    expect(lineOf(queued({ claimDueAt: null }), AS_OF).claimWords).toBe(
      messages.directQueue.claim.none,
    );
  });

  it("keeps the order served and the figures served, and leaves out an inactive alert", () => {
    const first = queued();
    const second = queued({
      conversationId: "55555555-2d0b-4a52-9c5e-0d3b8f7a1b22",
    });
    const response: DirectQueueResponse = {
      asOf: AS_OF,
      counters: counters(),
      items: [first, second],
    };
    const view = viewOf(response);
    expect(view.lines.map((line) => line.id)).toEqual([
      first.conversationId,
      second.conversationId,
    ]);
    expect(view.summary.pending).toBe(3);
    expect(view.summary.dormant).toBeNull();
    expect(view.summary.neverClaimed).toBe(1);
    expect(view.summary.oldest).toBe("3 h");
    expect(
      summaryOf(
        counters({
          policy: { claimTargetMinutes: null, decisionMinutes: null },
        }),
        AS_OF,
      ).policy,
    ).toBeNull();
  });

  it("words the refusal of a take from its issue, and rereads the queue when it is stale", () => {
    expect(takeRefusalOf("conflict", ["already_taken"])).toBe(
      messages.directQueue.take.issues.already_taken,
    );
    expect(staleTake("conflict", ["already_taken"])).toBe(true);
    expect(staleTake("conflict", ["entry_closed"])).toBe(true);
    expect(staleTake("conflict", ["account_not_active"])).toBe(false);
    expect(takeRefusalOf("rate_limited", [])).toBe(
      messages.directQueue.take.rate,
    );
    expect(takeRefusalOf("not_found", [])).toBe(messages.directQueue.take.gone);
    expect(takeRefusalOf("boom", [])).toBe(messages.directQueue.take.failed);
  });

  it("offers no release: the take is permanent at the MVP", () => {
    expect(JSON.stringify(messages.directQueue)).not.toMatch(/libér/i);
  });
});

describe("L4J-T8: « Écrire à ce membre » on the record", () => {
  it("asks for a subject of 3 to 80 characters once trimmed, counted in characters", () => {
    expect(subjectCheck("  ab  ").ok).toBe(false);
    expect(subjectCheck("   ").ok).toBe(false);
    const ok = subjectCheck("  Bonjour  ");
    expect(ok).toEqual({ ok: true, subject: "Bonjour" });
    expect(subjectCheck("é".repeat(80)).ok).toBe(true);
    expect(subjectCheck("😀".repeat(80)).ok).toBe(true);
    expect(subjectCheck("a".repeat(81)).ok).toBe(false);
  });

  it("says whether the exchange was born or the open one returned, and links to the member's aparté", () => {
    const born = openedOf({ conversationId: ID, created: true }, "creator");
    expect(born.words).toBe(messages.accountDirect.created);
    expect(born.threadHref).toBe(`/conversations/${ID}/createur`);
    const again = openedOf(
      { conversationId: ID, created: false },
      "advertiser",
    );
    expect(again.words).toBe(messages.accountDirect.existing);
    expect(again.threadHref).toBe(`/conversations/${ID}/marque`);
  });

  it("words the refusals from their issue and never from a text of the API", () => {
    expect(openRefusalOf("conflict", ["account_not_active"])).toBe(
      messages.accountDirect.refused.account_not_active,
    );
    expect(openRefusalOf("conflict", ["direct_exchange_open"])).toBe(
      messages.accountDirect.refused.direct_exchange_open,
    );
    expect(openRefusalOf("rate_limited", [])).toBe(messages.accountDirect.rate);
    expect(openRefusalOf(undefined, ["something"])).toBe(
      messages.accountDirect.failed,
    );
  });
});

describe("L4J-T8: the closure of a direct exchange", () => {
  it("offers closure alone while live, never a pause", () => {
    const who = {
      role: "agent" as const,
      isParticipant: true,
      threadKind: "direct" as const,
    };
    expect(gesturesOf("active", who)).toEqual(["close"]);
    expect(gesturesOf("open", who)).toEqual(["close"]);
    expect(gesturesOf("closed", who)).toEqual(["reopen", "archive"]);
    expect(
      gesturesOf("active", { role: "agent", isParticipant: true }),
    ).toEqual(["pause", "close"]);
  });

  it("offers « Demande traitée » on closing a direct exchange, and not on an introduction", () => {
    const direct = reasonOptionsOf("close", "direct").map(
      (option) => option.code,
    );
    expect(direct).toContain("demande_traitee");
    expect(
      reasonOptionsOf("close", "introduction").map((option) => option.code),
    ).not.toContain("demande_traitee");
    expect(reasonOptionsOf("close", "direct")[0]?.label).toBeTruthy();
    expect(consequenceOf("close", "direct")).toBe(
      messages.threadGestures.directConsequences.close,
    );
  });
});
