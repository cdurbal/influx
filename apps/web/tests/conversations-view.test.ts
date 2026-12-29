// L4F-05 (docs/mvp/12 RG28, RG118, RG135; 17 §2.1, §4.7; 20 §7; D46, D48, D78; archives/jalons/l4f/modele.md §1, §8): the list of
// conversations. The rows keep the order the API served and carry its numbers untouched; the link opens the space that has
// news (both: the private one, none: « À trois »); the polling is paced by one module (5 s, 15 s, 30 s, doubling to 60 s);
// the words are the locale files', FR and EN, with no coordinate, no amount and no percentage.
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import {
  CONVERSATION_PAGE_SIZE,
  conversationListResponseSchema,
  type ConversationListResponse,
} from "@influx/contracts/conversations";
import {
  POLL_BACKOFF_MAX_MS,
  POLL_MS,
  pollDelayOf,
} from "@/components/conversations/conversations-cadence";
import {
  activityText,
  pageOf,
  rowOf,
  spaceToOpen,
  stateToneOf,
  threadPageOf,
} from "@/components/conversations/conversations-view";
import en from "@/locales/en/conversations.json";
import fr from "@/locales/fr/conversations.json";

const A = "3f2b8c1d-7a4e-4b6f-9c2d-1e5a7b9c0d4f";
const B = "5c1e2d3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f";
const C = "7d2f4a6b-8c0e-4f1a-9b3c-5d7e9f1a2b3c";

function list(
  rows: { id: string; common: number; priv: number; at: string }[],
  nextBefore: string | null = null,
): ConversationListResponse {
  return conversationListResponseSchema.parse({
    conversations: rows.map((row) => ({
      conversationId: row.id,
      introductionId: row.id,
      kind: "introduction",
      subject: null,
      reference: `MER-2026-${row.id.slice(0, 6)}`,
      campaignTitle: "Rentrée beauté 2026",
      otherPartyName: "Maison Alpha",
      state: "active",
      lastActivityAt: row.at,
      unreadCommon: row.common,
      unreadPrivate: row.priv,
    })),
    nextBefore,
  });
}

describe("L4F-S1 (view): the space a link opens (modele §8, Q2)", () => {
  it("opens the space that has news, the private one when both have, « À trois » when none", () => {
    expect(spaceToOpen(2, 0)).toBe("common");
    expect(spaceToOpen(0, 3)).toBe("private");
    expect(spaceToOpen(4, 1)).toBe("private");
    expect(spaceToOpen(0, 0)).toBe("common");
  });

  it("points the link at the page of the space it opens", () => {
    expect(threadPageOf("common")).toBe("introductionConversation");
    expect(threadPageOf("private")).toBe("introductionConversationPrivate");
  });
});

describe("L4F-S1 (view): the rows are the API's", () => {
  it("keeps the order served and the numbers untouched, nothing sorted nor summed", () => {
    const served = list([
      { id: A, common: 0, priv: 2, at: "2026-12-20T10:00:00.000Z" },
      { id: B, common: 5, priv: 0, at: "2026-12-21T10:00:00.000Z" },
      { id: C, common: 0, priv: 0, at: "2026-12-19T10:00:00.000Z" },
    ]);
    const { rows, more } = pageOf(served);
    // the order of the API (A, B, C) even where the dates are not in order: the front sorts nothing
    expect(rows.map((row) => row.id)).toEqual([A, B, C]);
    expect(rows.map((row) => [row.unreadCommon, row.unreadPrivate])).toEqual([
      [0, 2],
      [5, 0],
      [0, 0],
    ]);
    expect(rows.map((row) => row.opens)).toEqual([
      "private",
      "common",
      "common",
    ]);
    expect(more).toBe(false);
  });

  it("says when older conversations stay unlisted (a page key came back)", () => {
    expect(
      pageOf(
        list(
          [{ id: A, common: 0, priv: 0, at: "2026-12-20T10:00:00.000Z" }],
          "abc",
        ),
      ).more,
    ).toBe(true);
  });

  it("carries no account id, e-mail, phone nor amount in a row", () => {
    const served = list([
      { id: A, common: 1, priv: 1, at: "2026-12-20T10:00:00.000Z" },
    ]);
    const [summary] = served.conversations;
    const row = rowOf(summary!);
    expect(JSON.stringify(row)).not.toMatch(
      /@|account|phone|amount|price|commission/i,
    );
    expect(Object.keys(row).sort()).toEqual(
      [
        "campaignTitle",
        "id",
        "kind",
        "lastActivityAt",
        "opens",
        "otherParty",
        "reference",
        "state",
        "subject",
        "unreadCommon",
        "unreadPrivate",
      ].sort(),
    );
  });

  it("gives every state a tone and a written word in both languages", () => {
    for (const state of [
      "open",
      "active",
      "paused",
      "closed",
      "archived",
    ] as const) {
      expect(stateToneOf(state)).toBeTruthy();
      expect(fr.list.state[state]).toBeTruthy();
      expect(en.list.state[state]).toBeTruthy();
    }
  });

  it("writes the last activity in the language and the format of the reader", () => {
    expect(activityText("2026-12-20T10:00:00.000Z", "fr")).toMatch(/2026/);
    expect(activityText("2026-12-20T10:00:00.000Z", "en")).not.toBe(
      activityText("2026-12-20T10:00:00.000Z", "fr"),
    );
  });
});

describe("L4F-05: the cadence of the polling (modele §1, D132)", () => {
  it("polls the channel every 5 s, the conversation every 15 s, the list every 30 s", () => {
    expect(POLL_MS).toEqual({
      channel: 5_000,
      conversation: 15_000,
      list: 30_000,
    });
  });

  it("doubles the delay at each failure and stops at a minute", () => {
    expect(pollDelayOf(POLL_MS.channel, 0)).toBe(5_000);
    expect(pollDelayOf(POLL_MS.channel, 1)).toBe(10_000);
    expect(pollDelayOf(POLL_MS.channel, 2)).toBe(20_000);
    expect(pollDelayOf(POLL_MS.channel, 3)).toBe(40_000);
    expect(pollDelayOf(POLL_MS.channel, 4)).toBe(POLL_BACKOFF_MAX_MS);
    expect(pollDelayOf(POLL_MS.list, 1)).toBe(POLL_BACKOFF_MAX_MS);
    expect(pollDelayOf(POLL_MS.list, 9)).toBe(POLL_BACKOFF_MAX_MS);
  });
});

describe("L4F-05: the words of the page, FR and EN", () => {
  const LOCALES = { fr, en } as const;

  it("reads the unread number in words, zero included, and the cap note from the page size", () => {
    for (const locale of ["fr", "en"] as const) {
      const t = createTranslator({
        locale,
        messages: { conversations: LOCALES[locale] },
        namespace: "conversations.list",
      });
      const none = t("spaces.unread", { count: 0 });
      const one = t("spaces.unread", { count: 1 });
      const many = t("spaces.unread", { count: 7 });
      expect(none).not.toMatch(/\d/);
      expect(one).toContain("1");
      expect(many).toContain("7");
      expect(t("capNotice", { count: CONVERSATION_PAGE_SIZE })).toContain("30");
    }
  });

  it("holds no coordinate, no amount, no percentage and none of the forbidden words (D46, D48, D78; RG105)", () => {
    for (const locale of ["fr", "en"] as const) {
      const text = JSON.stringify(LOCALES[locale]);
      expect(text).not.toMatch(/@|https?:|\d\s?%|€|\$/);
      expect(text).not.toMatch(
        /preuve légale|horodatage certifié|valeur probante|legal proof|certified timestamp|probative/i,
      );
      // never « the other party may write in private »
      expect(text).not.toMatch(
        /en privé à l'autre|write.*private.*other party/i,
      );
    }
  });

  it("has the same keys in both languages", () => {
    const keys = (value: unknown, prefix = ""): string[] =>
      typeof value === "object" && value !== null
        ? Object.entries(value).flatMap(([key, inner]) =>
            keys(inner, `${prefix}${key}.`),
          )
        : [prefix];
    expect(keys(fr)).toEqual(keys(en));
  });
});
