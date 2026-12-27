// L4H-09 (docs/mvp/12 RG84; 15 file 10, C1 to C3; 17b §2.7, §2.8; 03 C(27); jalons/l4h/modele.md §5): the pure parts of
// queue 10, without a browser. The rows are served by the contract itself (the fixtures are parsed by it), the filters
// of the screen apply to them, an opening becomes the shape the claimed queues share (the caller decides only when the
// claim is his), the decision is checked before it is sent (a typed outcome, a reason of INFLUXX's side and a comment
// for a block alone), a refusal is worded by what the base said, the rail holds the queue. No account, e-mail, author
// of an agent's message, amount nor rate anywhere (D46, C(27), D48, D78).
import {
  decideReportBodySchema,
  openReportResponseSchema,
  reportsResponseSchema,
} from "@influx/contracts/backoffice-safety";
import { describe, expect, it } from "vitest";
import { activePlaceOf, navItemsOf } from "../src/components/bo-nav";
import {
  claimedModeOf,
  claimedRefusalOf,
} from "../src/components/claimed-entry-view";
import {
  commentOf,
  decidedLines,
  decidedWordsOf,
  decisionCheck,
  entrySubtitle,
  entryTitle,
  figuresOf,
  filterReports,
  listRowOf,
  outcomeWords,
  referenceWords,
  reportViewOf,
  sideWords,
  targetWords,
  threadAddressOf,
} from "../src/components/reports-view";
import { parseMessageAnchor } from "../src/components/message-anchor-view";
import { messages } from "../src/messages/fr";

const ID = "7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22";
const OTHER = "3d8e5b1a-9c47-4f60-a1b2-5e7d9c0f4a68";
const THREAD = "0c2b7a54-3a45-4d57-8f0e-6f1d2a9b3c11";
const NOW = "2026-12-20T10:00:00.000Z";
const r = messages.reportsReview;

const POLICY = {
  decisionMinutes: 480,
  claimTargetMinutes: 240,
  escalateAfterMinutes: null,
  businessHours: true,
};

function row(over: Record<string, unknown> = {}) {
  return {
    id: ID,
    conversationId: THREAD,
    introductionReference: "MER-2026-0042",
    messageId: null,
    reporterSide: "advertiser",
    reasonCode: "contenu_deplace_ou_agressif",
    comment: null,
    status: "open",
    createdAt: "2026-12-19T09:00:00.000Z",
    slaDueAt: "2026-12-22T09:00:00.000Z",
    overdue: false,
    claim: { holder: null, claimExpiresAt: null, heldByCaller: false },
    decidedAt: null,
    outcomeCode: null,
    ...over,
  };
}

function served(items: ReturnType<typeof row>[]) {
  return reportsResponseSchema.parse({
    asOf: NOW,
    counters: {
      queue: "reports",
      pending: items.length,
      oldestCreatedAt: items[0]?.createdAt ?? null,
      overdue: items.filter((each) => each.overdue).length,
      unclaimed: items.length,
      policy: POLICY,
    },
    items,
  });
}

function opening(
  outcome: "claimed" | "held" | "read_only" | "closed",
  over: Record<string, unknown> = {},
) {
  const mine = outcome === "claimed" || outcome === "held";
  return openReportResponseSchema.parse({
    asOf: NOW,
    outcome,
    holder:
      outcome === "read_only" ? { accountId: OTHER, displayName: "Léa" } : null,
    claimedAt: null,
    claimExpiresAt: mine ? "2026-12-20T10:30:00.000Z" : null,
    report: row({
      claim: { holder: null, claimExpiresAt: null, heldByCaller: mine },
      ...over,
    }),
  });
}

describe("L4H-09: the list of queue 10", () => {
  const items = [
    row({ id: OTHER, overdue: true }),
    row({
      id: THREAD,
      reasonCode: "contenu_illicite",
      reporterSide: "creator",
      claim: {
        holder: { accountId: OTHER, displayName: "Léa" },
        claimExpiresAt: "2026-12-20T10:30:00.000Z",
        heldByCaller: true,
      },
    }),
    row({ id: ID, reporterSide: null, createdAt: "2026-12-21T09:00:00.000Z" }),
  ];

  it("filters the rows the door served, in their order: reason, side, overdue, mine, day", () => {
    const list = (body: Parameters<typeof filterReports>[1]) =>
      filterReports(served(items as never).items, body).map((each) => each.id);
    expect(list({})).toHaveLength(3);
    expect(list({ reason: "contenu_illicite" })).toEqual([THREAD]);
    expect(list({ side: "advertiser" })).toEqual([OTHER]);
    expect(list({ side: "creator" })).toEqual([THREAD]);
    expect(list({ overdue: "true" })).toEqual([OTHER]);
    expect(list({ holder: "me" })).toEqual([THREAD]);
    expect(list({ holder: "free" })).toHaveLength(2);
    expect(list({ from: "2026-12-20T00:00:00.000Z" })).toEqual([ID]);
    expect(list({ to: "2026-12-20T00:00:00.000Z" })).toHaveLength(2);
  });

  it("reads the door's counters as they are, never recomputed, with no last decision", () => {
    expect(figuresOf(null)).toBeNull();
    const body = served([row({ overdue: true }), row()]);
    expect(figuresOf(body.counters)).toEqual({
      pending: 2,
      oldestCreatedAt: "2026-12-19T09:00:00.000Z",
      overdue: 1,
      unclaimed: 2,
      lastDecidedAt: null,
      policy: POLICY,
    });
    const listed = listRowOf(body.items[0]!);
    expect(listed.escalateAt).toBeNull();
    expect(listed.claim.claimedAt).toBeNull();
  });

  it("says the thread, the reason, the side and the target in words, never an account or an author (D46, C(27))", () => {
    expect(referenceWords({ introductionReference: "MER-2026-0042" })).toBe(
      "MER-2026-0042",
    );
    expect(referenceWords({ introductionReference: null })).toBe(
      messages.reportsQueue.directExchange,
    );
    expect(sideWords(null)).toBe(messages.reportsQueue.sideUnknown);
    expect(sideWords("creator")).toBe(messages.reportsQueue.sides.creator);
    expect(targetWords({ messageId: null })).toBe(
      messages.reportsQueue.targetThread,
    );
    expect(targetWords({ messageId: ID })).toBe(
      messages.reportsQueue.targetMessage,
    );
    expect(
      Object.keys(listRowOf(served([row()]).items[0]!)).sort(),
    ).not.toEqual(
      expect.arrayContaining(["authorId", "author", "email", "phone"]),
    );
    expect(threadAddressOf({ conversationId: THREAD, messageId: null })).toBe(
      `/conversations/${THREAD}`,
    );
  });

  it("ends the address of a report on a message with that message, and leaves a report on a thread without anchor (L4HU-J2)", () => {
    expect(threadAddressOf({ conversationId: THREAD, messageId: ID })).toBe(
      `/conversations/${THREAD}#reported-message-${ID}`,
    );
    expect(
      parseMessageAnchor(
        new URL(
          threadAddressOf({ conversationId: THREAD, messageId: ID }),
          "https://x.test",
        ).hash,
      ),
    ).toEqual({ messageId: ID, origin: "report" });
  });
});

describe("L4H-09: an opening, as the frame of the claimed queues reads it", () => {
  it("decides only when the claim is the caller's; reads when a colleague holds it; closes a decided report", () => {
    const mine = reportViewOf(opening("claimed"));
    expect(claimedModeOf(mine)).toBe("deciding");
    expect(mine.reviewToken).toBe(ID);
    expect(mine.entry.claim.heldByCaller).toBe(true);
    const theirs = reportViewOf(opening("read_only"));
    expect(claimedModeOf(theirs)).toBe("readOnly");
    expect(theirs.reviewToken).toBeNull();
    expect(theirs.entry.claim.holder).not.toBeNull();
    const closed = reportViewOf(
      opening("closed", {
        status: "decided",
        decidedAt: NOW,
        outcomeCode: "sans_suite",
      }),
    );
    expect(closed.entry.state).toBe("decided");
    expect(claimedModeOf(closed)).toBe("closed");
  });

  it("titles the entry by the thread and words the facts, plain text, with no author", () => {
    const view = reportViewOf(
      opening("claimed", { comment: "<b>vu</b>\u202e\nfin" }),
    );
    expect(entryTitle(view)).toBe("MER-2026-0042");
    expect(entrySubtitle(view)).toContain(
      messages.reportsQueue.reasons.contenu_deplace_ou_agressif,
    );
    expect(commentOf({ comment: null })).toBeNull();
    expect(commentOf({ comment: "  \n " })).toBeNull();
    expect(commentOf(view.report)).not.toContain("\u202e");
    expect(commentOf(view.report)).toContain("\n");
  });

  it("words the decision already taken, and the confirmation above the next report", () => {
    const view = reportViewOf(opening("claimed"));
    expect(decidedWordsOf({ decidedAt: null, outcomeCode: null })).toBeNull();
    expect(
      decidedWordsOf({ decidedAt: NOW, outcomeCode: "avertissement" }),
    ).toContain(r.decision.outcomes.avertissement);
    expect(decidedLines(view, "cloture_du_fil")).toEqual([
      r.decision.decidedNotice(
        "MER-2026-0042",
        outcomeWords("cloture_du_fil").toLowerCase(),
      ),
    ]);
  });
});

describe("L4H-09: the decision is checked before it is sent (12 RG84)", () => {
  it("asks an outcome of the closed list", () => {
    expect(decisionCheck(null, null, "")).toEqual({
      ok: false,
      problem: { field: "reason", text: r.decision.outcomeRequired },
    });
  });

  it("sends the other outcomes alone, whatever was typed for a block", () => {
    for (const code of [
      "sans_suite",
      "avertissement",
      "cloture_du_fil",
      "suspension_de_compte",
    ] as const) {
      const checked = decisionCheck(code, "other", "texte");
      expect(checked).toEqual({ ok: true, body: { outcomeCode: code } });
    }
  });

  it("asks, for a block, a reason of INFLUXX's side, and a comment for « Autre » alone", () => {
    expect(decisionCheck("blocage_impose", null, "")).toEqual({
      ok: false,
      problem: { field: "blockReason", text: r.decision.blockReasonRequired },
    });
    expect(decisionCheck("blocage_impose", "other", "   ")).toEqual({
      ok: false,
      problem: { field: "note", text: r.decision.commentRequired },
    });
    expect(decisionCheck("blocage_impose", "other", "x".repeat(1001))).toEqual({
      ok: false,
      problem: { field: "note", text: r.decision.commentTooLong(1000) },
    });
    const checked = decisionCheck("blocage_impose", "policy_breach", "");
    expect(checked).toEqual({
      ok: true,
      body: { outcomeCode: "blocage_impose", blockReasonCode: "policy_breach" },
    });
    const withNote = decisionCheck(
      "blocage_impose",
      "fraud_suspicion",
      " vu \u202e ",
    );
    expect(withNote.ok).toBe(true);
    if (withNote.ok) {
      expect(withNote.body.blockComment).toBe("vu");
      expect(decideReportBodySchema.safeParse(withNote.body).success).toBe(
        true,
      );
    }
  });
});

describe("L4H-09: a refusal is worded by what the base said", () => {
  const failed = (code: string, issues: string[]) =>
    ({ kind: "failed", code, issues }) as never;

  it("words the decision already taken, and the claim lost, in the words of the queue", () => {
    expect(
      claimedRefusalOf(failed("conflict", ["already_decided"]), "report"),
    ).toMatchObject({ text: r.decision.refusals.alreadyDecided });
    const lost = claimedRefusalOf(
      failed("conflict", ["claim_not_held"]),
      "report",
    );
    expect(lost).not.toBeNull();
  });

  it("puts a validation issue on the field it concerns", () => {
    expect(
      claimedRefusalOf(
        failed("validation_failed", ["block_not_applicable"]),
        "report",
      ),
    ).toMatchObject({ field: "reason" });
    expect(
      claimedRefusalOf(
        failed("validation_failed", ["invalid_reason"]),
        "report",
      ),
    ).toMatchObject({ field: "blockReason" });
    expect(
      claimedRefusalOf(
        failed("validation_failed", ["comment_required"]),
        "report",
      ),
    ).toMatchObject({ field: "note" });
  });
});

describe("L4H-09: the rail holds queue 10", () => {
  it("opens the screen and its entries under « Files », for an agent and an administrator", () => {
    expect(activePlaceOf("/files/signalements")).toMatchObject({
      section: "reportsQueue",
    });
    expect(activePlaceOf(`/files/signalements/${ID}`)).toMatchObject({
      section: "reportsQueue",
    });
    for (const role of ["agent", "admin"] as const) {
      const queues = navItemsOf(role).find((item) => item.key === "queues");
      expect(
        queues?.sections.find((section) => section.key === "reportsQueue")
          ?.href,
      ).toBe("/files/signalements");
    }
  });
});
