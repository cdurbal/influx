// L4G-09: the journal of the reads and the X4 ranking in words (12 RG58 to RG61, RG134; 15 RG23; 17b §3.4.d). The API
// serves the lines, the order and the figures; the view words them, never a message, an extract nor an amount.
import type {
  ReadLogEntry,
  ReadRankingEntry,
  ReadRankingResponse,
} from "@influx/contracts/backoffice-conversations";
import { describe, expect, it } from "vitest";
import { alertLink, alertSentence } from "../src/components/alert-words";
import { alertGroupsOf } from "../src/components/home-view";
import {
  addressOf,
  agentFilterOf,
  agentNameOf,
  leadOf,
  logRowOf,
  rankingViewOf,
  reasonCountsWords,
  reasonWords,
  surfaceWords,
  viewOf,
} from "../src/components/reading-log-view";

const ID = "7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22";
const AGENT = "8a2d4d2f-3e1c-4b63-8d6f-1e4c9a8b2c33";

function entry(over: Partial<ReadLogEntry> = {}): ReadLogEntry {
  return {
    id: "42",
    accessedAt: "2026-05-05T09:42:00.000Z",
    agentAccountId: AGENT,
    agentRole: "admin",
    agentFirstName: "Lou",
    conversationId: ID,
    channel: "advertiser_private",
    wasParticipant: false,
    reason: "controle_qualite",
    reasonComment: null,
    readSessionId: ID,
    surface: "backoffice_conversations",
    requestId: null,
    pageLimit: 50,
    messageCount: 12,
    ...over,
  };
}

function ranked(over: Partial<ReadRankingEntry> = {}): ReadRankingEntry {
  return {
    agentAccountId: AGENT,
    agentFirstName: "Marcelin",
    distinctConversations: 9,
    readSessions: 14,
    pageReads: 30,
    nonParticipantConversations: 4,
    privateNonParticipantConversations: 2,
    privateNonParticipantReads: 3,
    reasons: [{ reason: "controle_qualite", count: 4 }],
    privateNonParticipantReasons: [
      { reason: "autre", count: 1 },
      { reason: "litige_ou_contestation", count: 2 },
    ],
    lastAccessedAt: "2026-05-05T09:42:00.000Z",
    ...over,
  };
}

describe("the address of the journal", () => {
  it("names the ranking by its view and a log by default", () => {
    expect(viewOf((n) => (n === "vue" ? "classement" : null))).toBe("ranking");
    expect(viewOf(() => null)).toBe("log");
    expect(viewOf((n) => (n === "vue" ? "autre" : null))).toBe("log");
  });

  it("keeps an agent filter only when it is an identifier", () => {
    expect(agentFilterOf((n) => (n === "agent" ? AGENT : null))).toBe(AGENT);
    expect(agentFilterOf((n) => (n === "agent" ? "x; drop" : null))).toBeNull();
    expect(agentFilterOf(() => null)).toBeNull();
  });

  it("writes the address of each view", () => {
    expect(addressOf("log", null)).toBe("/registre/lectures");
    expect(addressOf("log", AGENT)).toBe(`/registre/lectures?agent=${AGENT}`);
    expect(addressOf("ranking", AGENT)).toBe(
      "/registre/lectures?vue=classement",
    );
  });
});

describe("a line of the log", () => {
  it("says who, when, which thread and space, why, whether he took part, from where, how many", () => {
    const row = logRowOf(entry());
    expect(row.agent).toBe("Lou");
    expect(row.role).toBe("Administrateur");
    expect(row.conversation).toBe("Fil 7f1c3c1e");
    expect(row.conversationHref).toBe(`/conversations/${ID}`);
    expect(row.channel).toBe("Marque");
    expect(row.reason).toBe("Contrôle qualité");
    expect(row.participant).toBe(false);
    expect(row.participantWords).toBe("Non");
    expect(row.surface).toBe("Conversations");
    expect(row.messages).toBe(12);
    expect(row.comment).toBeNull();
  });

  it("says yes for a participant and keeps the comment of « Autre »", () => {
    const row = logRowOf(
      entry({
        wasParticipant: true,
        reason: "autre",
        reasonComment: "  Vérification  ",
        agentFirstName: null,
      }),
    );
    expect(row.participantWords).toBe("Oui");
    expect(row.comment).toBe("Vérification");
    expect(row.agent).toBe("Agent sans prénom");
  });

  it("carries nothing but the fields of the log, never a text of the thread", () => {
    const keys = Object.keys(logRowOf(entry()));
    for (const key of keys) {
      expect(key).not.toMatch(/body|excerpt|preview|content|text/i);
    }
  });

  it("says a code the screen does not know as it is", () => {
    expect(reasonWords("nouveau_motif")).toBe("nouveau_motif");
    expect(surfaceWords("backoffice_new")).toBe("backoffice_new");
    expect(agentNameOf("  ")).toBe("Agent sans prénom");
  });
});

describe("the X4 ranking", () => {
  it("keeps the order the API served and isolates the reads of private spaces outside participation", () => {
    const response: ReadRankingResponse = {
      windowDays: 7,
      consultationLogged: true,
      agents: [
        ranked({ agentFirstName: "Marcelin" }),
        ranked({
          agentAccountId: ID,
          agentFirstName: "Alice",
          distinctConversations: 5,
          privateNonParticipantConversations: 0,
          privateNonParticipantReads: 0,
          privateNonParticipantReasons: [],
        }),
      ],
    };
    const view = rankingViewOf(response);
    expect(view.ranking.map((row) => row.agent)).toEqual(["Marcelin", "Alice"]);
    expect(view.ranking[0]?.distinctConversations).toBe(9);
    expect(view.ranking[0]?.readsHref).toBe(
      `/registre/lectures?agent=${AGENT}`,
    );
    expect(view.aparts).toHaveLength(1);
    expect(view.aparts[0]).toMatchObject({
      agent: "Marcelin",
      conversations: 2,
      reads: 3,
      reasons: "Autre (1), Litige ou contestation (2)",
    });
  });

  it("words the reasons of a window as « motif (n) » in the order served", () => {
    expect(reasonCountsWords([])).toBe("");
    expect(
      reasonCountsWords([
        { reason: "demande_rgpd", count: 1 },
        { reason: "controle_qualite", count: 3 },
      ]),
    ).toBe(
      "Demande relative aux données personnelles (1), Contrôle qualité (3)",
    );
  });
});

describe("the lead and the alerts of the reads", () => {
  it("leads by the scope the API served", () => {
    expect(leadOf(null)).toBeNull();
    expect(leadOf("all")).toContain("Toutes les lectures");
    expect(leadOf("own")).toContain("Vos lectures");
  });

  it("words AL13 and AL74 and leads to the ranking and the log, without a member record", () => {
    const al13 = {
      code: "AL13",
      cause: "read_volume_high",
      destination: null,
      setting: null,
      accountId: AGENT,
      count: 47,
      since: "2026-05-05T09:00:00.000Z",
    } as const;
    expect(alertSentence(al13)).toContain("47 conversations distinctes");
    expect(alertSentence(al13)).toContain("Rien n’est bloqué");
    expect(alertLink(al13)?.href).toBe("/registre/lectures?vue=classement");
    expect(alertGroupsOf([al13])[0]?.accounts).toEqual([]);
    const al74 = {
      code: "AL74",
      cause: "read_crosscheck_gap",
      destination: null,
      setting: null,
      count: 2,
      since: null,
    } as const;
    expect(alertSentence(al74)).toContain("2 lectures");
    expect(alertLink(al74)?.href).toBe("/registre/lectures");
    for (const cause of [
      "read_crosscheck_direct",
      "read_crosscheck_reset",
      "read_crosscheck_unavailable",
    ] as const) {
      expect(alertSentence({ ...al74, cause })).not.toBe(cause);
    }
  });
});
