// L4I-06 (docs/mvp/12 RG65 to RG75; 15 file 11, C1 to C3, C5; 17b §2.7, §2.8; jalons/l4i/modele.md §5, §8): the pure
// parts of queue 11, without a browser. The rows are served by the contract itself (the fixtures are parsed by it), the
// filters of the screen apply to them, an opening becomes the shape the claimed queues share (the caller decides only
// when the claim is his), the decision is checked before it is sent, a refusal is worded by what the base said, the
// rail holds the queue. The original name of the file is on the screen of the document alone; no account, e-mail,
// phone, amount nor rate anywhere (D46, D48, D78).
import {
  documentsQueueResponseSchema,
  openDocumentReviewResponseSchema,
} from "@influx/contracts/backoffice-documents";
import { describe, expect, it } from "vitest";
import { activePlaceOf, navItemsOf } from "../src/components/bo-nav";
import {
  claimedModeOf,
  claimedRefusalOf,
} from "../src/components/claimed-entry-view";
import {
  decidedLines,
  decisionCheck,
  depositorWords,
  documentViewOf,
  entryLabelOf,
  entrySubtitle,
  entryTitle,
  figuresOf,
  filterDocuments,
  listRowOf,
  referenceWords,
  sizeWords,
  threadAddressOf,
  threadStateWords,
} from "../src/components/documents-view";
import { REFUSAL_REASON_ORDER } from "../src/components/agent-document-view";
import { messages } from "../src/messages/fr";

const ID = "7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22";
const OTHER = "3d8e5b1a-9c47-4f60-a1b2-5e7d9c0f4a68";
const THREAD = "0c2b7a54-3a45-4d57-8f0e-6f1d2a9b3c11";
const ME = "a4a4a4a4-1111-4222-8333-444444444444";
const NOW = "2026-12-20T10:00:00.000Z";
const r = messages.documentsReview;

const POLICY = {
  decisionMinutes: 480,
  claimTargetMinutes: 240,
  escalateAfterMinutes: null,
  businessHours: true,
};

function rowOf(over: Record<string, unknown> = {}) {
  return {
    documentId: ID,
    conversationId: THREAD,
    introductionReference: "MER-0042",
    uploaderRole: "advertiser",
    label: "moodboard",
    comment: null,
    originalFilename: "Moodboard v2 final.png",
    byteSize: 120_000,
    width: 1200,
    height: 800,
    depositedAt: "2026-12-19T09:30:00.000Z",
    reviewDueAt: "2026-12-22T09:30:00.000Z",
    overdue: false,
    threadClosed: false,
    claim: {
      holder: null,
      claimedAt: null,
      claimExpiresAt: null,
      heldByCaller: false,
    },
    ...over,
  };
}

const HELD_BY_ME = {
  holder: { accountId: ME, displayName: "Elio" },
  claimedAt: NOW,
  claimExpiresAt: "2026-12-20T10:30:00.000Z",
  heldByCaller: true,
};
const HELD_BY_OTHER = {
  holder: { accountId: OTHER, displayName: "Sofia" },
  claimedAt: NOW,
  claimExpiresAt: "2026-12-20T10:30:00.000Z",
  heldByCaller: false,
};

const QUEUE = documentsQueueResponseSchema.parse({
  asOf: NOW,
  counters: {
    queue: "documents",
    pending: 4,
    oldestCreatedAt: "2026-12-18T08:00:00.000Z",
    overdue: 1,
    unclaimed: 3,
    inClosedThreads: 1,
    policy: POLICY,
  },
  items: [
    rowOf(),
    rowOf({
      documentId: OTHER,
      uploaderRole: "creator",
      overdue: true,
      claim: HELD_BY_ME,
    }),
    rowOf({
      documentId: "9b9b9b9b-1111-4222-8333-555555555555",
      introductionReference: null,
      threadClosed: true,
      claim: HELD_BY_OTHER,
    }),
  ],
});

function openOf(
  outcome: string,
  claim: Record<string, unknown>,
  document: unknown,
) {
  return openDocumentReviewResponseSchema.parse({
    asOf: NOW,
    outcome,
    holder: claim.holder ?? null,
    claimedAt: claim.claimedAt ?? null,
    claimExpiresAt: claim.claimExpiresAt ?? null,
    document,
  });
}

describe("L4I-T6: queue 11 and its states (17b §2.8)", () => {
  it("serves the rows with the reference, the depositor's side and « Fil clos », never an account", () => {
    const rows = QUEUE.items.map(listRowOf);
    expect(rows.map((row) => row.id)).toEqual(
      QUEUE.items.map((row) => row.documentId),
    );
    expect(rows[0]?.slaDueAt).toBe("2026-12-22T09:30:00.000Z");
    expect(referenceWords(QUEUE.items[0]!)).toBe("MER-0042");
    expect(referenceWords(QUEUE.items[2]!)).toBe(
      messages.documentsQueue.directExchange,
    );
    expect(depositorWords("advertiser")).toBe("La marque");
    expect(depositorWords("creator")).toBe("Le créateur");
    expect(threadStateWords(QUEUE.items[2]!)).toBe(
      messages.documentsQueue.threadClosed,
    );
    expect(threadStateWords(QUEUE.items[0]!)).toBe(
      messages.documentsQueue.threadOpen,
    );
    expect(entryLabelOf(QUEUE.items[0]!)).toContain("MER-0042");
    expect(JSON.stringify(rows.map((row) => entryLabelOf(row)))).not.toContain(
      "Moodboard v2",
    );
  });

  it("filters what the door served: overdue, free or mine, the depositor's side, the day, in the order served", () => {
    expect(filterDocuments(QUEUE.items, {}).length).toBe(3);
    expect(
      filterDocuments(QUEUE.items, { overdue: "true" }).map(
        (row) => row.documentId,
      ),
    ).toEqual([OTHER]);
    expect(
      filterDocuments(QUEUE.items, { holder: "free" }).map(
        (row) => row.documentId,
      ),
    ).toEqual([ID]);
    expect(
      filterDocuments(QUEUE.items, { holder: "me" }).map(
        (row) => row.documentId,
      ),
    ).toEqual([OTHER]);
    expect(
      filterDocuments(QUEUE.items, { depositor: "creator" }).map(
        (row) => row.documentId,
      ),
    ).toEqual([OTHER]);
    expect(
      filterDocuments(QUEUE.items, { from: "2026-12-20T00:00:00.000Z" }),
    ).toEqual([]);
  });

  it("reads the counters of the door as they are, and none when it served none", () => {
    expect(figuresOf(QUEUE.counters)).toMatchObject({
      pending: 4,
      overdue: 1,
      unclaimed: 3,
      lastDecidedAt: null,
    });
    expect(figuresOf(null)).toBeNull();
  });

  it("adapts an opening: the caller decides only when the claim is his, reads when a colleague holds it, closed when decided", () => {
    const row = QUEUE.items[0]!;
    const mine = documentViewOf(openOf("claimed", HELD_BY_ME, row), ID);
    expect(claimedModeOf(mine)).toBe("deciding");
    expect(mine.reviewToken).not.toBeNull();
    expect(mine.entry.claim.heldByCaller).toBe(true);
    const read = documentViewOf(openOf("read_only", HELD_BY_OTHER, row), ID);
    expect(claimedModeOf(read)).toBe("readOnly");
    expect(read.reviewToken).toBeNull();
    // a decided document is served without a row: the screen says it is gone, and decides nothing
    const closed = documentViewOf(openOf("closed", {}, null), ID);
    expect(claimedModeOf(closed)).toBe("closed");
    expect(closed.document).toBeNull();
    expect(entryTitle(closed)).toBe(r.closedTitle);
    expect(entrySubtitle(closed)).toBe(r.closedTitle);
  });

  it("words the head of the screen with the label, the reference and the side, and the way to the thread", () => {
    const view = documentViewOf(
      openOf("claimed", HELD_BY_ME, QUEUE.items[0]!),
      ID,
    );
    expect(entryTitle(view)).toBe(r.title("Moodboard", "MER-0042"));
    expect(entrySubtitle(view)).toContain("Moodboard");
    expect(threadAddressOf(QUEUE.items[0]!)).toContain(THREAD);
    expect(sizeWords(120_000)).toBe("117 Kio");
    expect(sizeWords(3 * 1024 * 1024)).toBe("3,0 Mio");
  });

  it("checks the decision before it is sent: a refusal needs a reason of the list, a transmission carries none", () => {
    expect(
      decisionCheck("approved", "illisible", REFUSAL_REASON_ORDER),
    ).toEqual({
      ok: true,
      body: { decision: "approved" },
    });
    expect(decisionCheck("rejected", null, REFUSAL_REASON_ORDER)).toEqual({
      ok: false,
      problem: { field: "reason", text: r.decision.reasonRequired },
    });
    expect(decisionCheck("rejected", "inconnu", REFUSAL_REASON_ORDER).ok).toBe(
      false,
    );
    expect(
      decisionCheck("rejected", "hors_sujet", REFUSAL_REASON_ORDER),
    ).toEqual({
      ok: true,
      body: { decision: "rejected", reasonCode: "hors_sujet" },
    });
    const view = documentViewOf(
      openOf("claimed", HELD_BY_ME, QUEUE.items[0]!),
      ID,
    );
    expect(decidedLines(view, "approved")).toEqual([
      r.decision.decidedNotice("MER-0042", "transmis"),
    ]);
  });

  it("words a refused decision: the loser is told who decided, another's claim reads again, a reason refused stays on the picker", () => {
    const failed = (
      code: string,
      issues: string[],
      details?: { path: string; issue: string }[],
    ) =>
      ({
        kind: "failed",
        code,
        issues,
        ...(details === undefined ? {} : { details }),
      }) as const;
    const lost = claimedRefusalOf(
      failed(
        "conflict",
        ["already_decided"],
        [
          { path: "decision", issue: "approved" },
          { path: "decidedBy", issue: "Sofia" },
          { path: "decidedAt", issue: "2026-12-20T11:42:00.000Z" },
        ],
      ),
      "document",
    );
    expect(lost.kind).toBe("text");
    expect(lost.kind === "text" && lost.text).toContain("Sofia");
    expect(
      claimedRefusalOf(failed("conflict", ["claimed_by_other"]), "document"),
    ).toEqual({
      kind: "reopen",
      why: "heldByOther",
    });
    expect(
      claimedRefusalOf(failed("conflict", ["entry_closed"]), "document"),
    ).toEqual({
      kind: "reopen",
      why: "closed",
    });
    expect(
      claimedRefusalOf(failed("validation_failed", []), "document"),
    ).toEqual({
      kind: "text",
      text: r.decision.refusals.reasonInvalid,
      field: "reason",
    });
    expect(claimedRefusalOf({ kind: "unauthenticated" }, "document")).toEqual({
      kind: "signedOut",
    });
  });

  it("holds the queue in the rail, under Files, for an agent and an administrator", () => {
    expect(activePlaceOf("/files/documents")).toMatchObject({
      section: "documentsQueue",
    });
    expect(activePlaceOf(`/files/documents/${ID}`)).toMatchObject({
      section: "documentsQueue",
    });
    for (const role of ["agent", "admin"] as const) {
      const queues = navItemsOf(role).find((item) => item.key === "queues");
      expect(
        queues?.sections.find((section) => section.key === "documentsQueue")
          ?.href,
      ).toBe("/files/documents");
    }
  });
});
