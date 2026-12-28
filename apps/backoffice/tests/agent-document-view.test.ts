// L4I-06 (docs/mvp/12 RG65 to RG75; 15 file 11; 17 §4.8; 17b §2.8; jalons/l4i/modele.md §5, §8): the pure parts of the
// documents in the thread of an agent, without a browser. The documents are served by the contract itself (the fixtures
// are parsed by it): a pending one is drawn « À contrôler » with its two gestures and the party it is transmitted to,
// the original name of the file is on the card and in no download name, the cards merge into the messages by instant,
// the decision of the card is typed and a loser of two reviews is told who decided and when, a deposit is worded by what
// the API refused. No account, e-mail, phone, amount nor rate anywhere (D46, D48, D78).
import {
  agentDocumentSchema,
  decideDocumentBodySchema,
} from "@influx/contracts/backoffice-documents";
import { describe, expect, it } from "vitest";
import {
  decidedFactsOf,
  decisionRefusalOf,
  documentEntriesOf,
  documentEntryOf,
  documentFailureOf,
  documentFailureTextOf,
  documentFileProblemOf,
  documentMenuMissingOf,
  downloadNameOf,
  filenameHeaderOf,
  threadLinesOf,
  transmitGateOf,
} from "../src/components/agent-document-view";
import type { ThreadEntry } from "../src/components/agent-thread-view";
import { formatTime } from "../src/components/view-model";
import { messages } from "../src/messages/fr";

const ID = "7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22";
const OTHER = "3d8e5b1a-9c47-4f60-a1b2-5e7d9c0f4a68";
const PARTIES = { brand: "Studio Alpha", creator: "Camille" };
const FRAME = { brandName: "Studio Alpha", creatorAlias: "Camille" };
const t = messages.agentDocuments;

function documentOf(over: Record<string, unknown> = {}) {
  return agentDocumentSchema.parse({
    documentId: ID,
    channel: "common",
    uploaderRole: "advertiser",
    mine: false,
    state: "pending",
    label: "moodboard",
    comment: null,
    originalFilename: "Moodboard v2 final.png",
    rejectionReason: null,
    byteSize: 120_000,
    width: 1200,
    height: 800,
    depositedAt: "2026-12-20T09:30:00.000Z",
    reviewedAt: null,
    reviewedByFirstName: null,
    availableAt: null,
    ...over,
  });
}

describe("L4I-T6: the card of a document in the thread of an agent", () => {
  it("draws a pending document « À contrôler », to the other party, with the file name of the depositor", () => {
    const entry = documentEntryOf(documentOf(), PARTIES);
    expect(entry.toCheck).toBe(true);
    expect(entry.title).toBe("Moodboard");
    // a brand's deposit goes to the creator, and the card says it is not readable by them yet
    expect(entry.transmitTo).toBe("Camille");
    expect(entry.status).toBe(t.card.pendingLine("Camille"));
    // the original name is the agent's alone (RG69): written here
    expect(entry.fileName).toBe(t.card.fileName("Moodboard v2 final.png"));
    expect(entry.by).toContain("Studio Alpha");
    // and in no download name: the label and the day
    expect(downloadNameOf(entry.label, entry.at)).toBe(
      "moodboard-2026-12-20.webp",
    );
    expect(downloadNameOf(entry.label, entry.at)).not.toContain("final");
  });

  it("draws a creator's deposit to the brand, and gives an « autre » its comment in the title", () => {
    const entry = documentEntryOf(
      documentOf({
        uploaderRole: "creator",
        label: "autre",
        comment: "  Devis du studio  ",
      }),
      PARTIES,
    );
    expect(entry.transmitTo).toBe("Studio Alpha");
    expect(entry.title).toBe(t.titleWithComment("Autre", "Devis du studio"));
  });

  it("draws a transmitted, a refused and an INFLUXX document each in its own words, and none is to check", () => {
    const at = "2026-12-20T11:00:00.000Z";
    const approved = documentEntryOf(
      documentOf({
        state: "available",
        reviewedAt: at,
        reviewedByFirstName: "Elio",
        availableAt: at,
      }),
      PARTIES,
    );
    expect(approved.toCheck).toBe(false);
    expect(approved.transmitTo).toBeNull();
    expect(approved.status).toContain("Elio");
    const refused = documentEntryOf(
      documentOf({
        state: "rejected",
        rejectionReason: "hors_sujet",
        reviewedAt: at,
        reviewedByFirstName: "Elio",
      }),
      PARTIES,
    );
    expect(refused.toCheck).toBe(false);
    expect(refused.status).toContain("Hors sujet");
    const own = documentEntryOf(
      documentOf({
        uploaderRole: "agent",
        mine: true,
        state: "available",
        availableAt: at,
      }),
      PARTIES,
    );
    expect(own.status).toBe(t.card.readableAtOnce);
    expect(own.by).toContain("vous");
    // a deposit without a file name says so, and never invents one
    expect(
      documentEntryOf(documentOf({ originalFilename: null }), PARTIES).fileName,
    ).toBe(t.card.fileNameUnknown);
  });

  it("keeps the cards of one channel only, the oldest first", () => {
    const cards = documentEntriesOf(
      [
        documentOf({
          documentId: OTHER,
          depositedAt: "2026-12-21T08:00:00.000Z",
        }),
        documentOf({
          channel: "creator_private",
          documentId: "1" + ID.slice(1),
        }),
        documentOf(),
      ],
      "common",
      FRAME,
    );
    expect(cards.map((card) => card.documentId)).toEqual([ID, OTHER]);
  });

  it("puts each card before the first message that is later than it, with one day line per day", () => {
    const entries: ThreadEntry[] = [
      { kind: "day", key: "day-m1", label: "20/12/2026" },
      { kind: "system", key: "m1", text: "Ouverture", time: "08 h 00" },
      { kind: "system", key: "m2", text: "Suite", time: "10 h 00" },
    ];
    const held = [
      { messageId: "m1", createdAt: "2026-12-20T08:00:00.000Z" },
      { messageId: "m2", createdAt: "2026-12-20T10:00:00.000Z" },
    ];
    const lines = threadLinesOf(entries, held, [
      documentEntryOf(documentOf(), PARTIES),
    ]);
    const kinds = lines.map((line) => line.kind);
    expect(kinds).toEqual(["day", "system", "document", "system"]);
    // no card: the messages come back as they were
    expect(threadLinesOf(entries, held, [])).toEqual(entries);
  });

  it("checks the decision it sends: a transmission carries no reason, a refusal a reason of the closed list", () => {
    expect(
      decideDocumentBodySchema.safeParse({ decision: "approved" }).success,
    ).toBe(true);
    expect(
      decideDocumentBodySchema.safeParse({
        decision: "rejected",
        reasonCode: "illisible",
      }).success,
    ).toBe(true);
    expect(
      decideDocumentBodySchema.safeParse({
        decision: "rejected",
        reasonCode: "inconnu",
      }).success,
    ).toBe(false);
    expect(
      decideDocumentBodySchema.safeParse({ decision: "approved", note: "x" })
        .success,
    ).toBe(false);
  });

  it("announces the loser of two reviews with the name and the time of the winner, and reads the list again", () => {
    const refusal = decisionRefusalOf({
      kind: "failed",
      code: "conflict",
      issues: ["already_decided"],
      details: [
        { path: "decision", issue: "rejected" },
        { path: "decidedBy", issue: "Sofia" },
        { path: "decidedAt", issue: "2026-12-20T11:42:00.000Z" },
      ],
    });
    expect(refusal.reload).toBe(true);
    expect(refusal.text).toContain("refusé");
    expect(refusal.text).toContain("Sofia");
    expect(refusal.text).toContain(formatTime("2026-12-20T11:42:00.000Z"));
    // the name and the instant may land among the plain issues: they are read there too
    expect(
      decidedFactsOf({
        kind: "failed",
        code: "conflict",
        issues: [
          "already_decided",
          "approved",
          "Sofia",
          "2026-12-20T11:42:00.000Z",
        ],
      }),
    ).toEqual({
      decision: "approved",
      by: "Sofia",
      at: "2026-12-20T11:42:00.000Z",
    });
  });

  it("says another's claim, a closed entry and a refused reason in their own words", () => {
    const words = (code: string, issues: string[]) =>
      decisionRefusalOf({ kind: "failed", code, issues }).text;
    expect(words("conflict", ["claimed_by_other"])).toBe(
      t.conflict.claimedByOther,
    );
    expect(words("conflict", ["entry_closed"])).toBe(t.conflict.closed);
    expect(words("validation_failed", [])).toBe(t.conflict.reasonInvalid);
    expect(words("internal_error", [])).toBe(t.conflict.unavailable);
  });
});

describe("L4I-T6: the deposit of an agent", () => {
  it("refuses a file before it leaves, by its type and its size", () => {
    expect(
      documentFileProblemOf({ type: "application/pdf", size: 10 }),
    ).toEqual({ kind: "type" });
    expect(documentFileProblemOf({ type: "image/png", size: 0 })).toEqual({
      kind: "unreadable",
    });
    expect(
      documentFileProblemOf({ type: "image/png", size: 9 * 1024 * 1024 }),
    ).toEqual({
      kind: "size",
    });
    expect(
      documentFileProblemOf({ type: "image/webp", size: 1000 }),
    ).toBeNull();
  });

  it("words a refused deposit by its code and its issues, never by a text of the API", () => {
    const failure = (
      code: string,
      issues: string[] = [],
      retryAfterSeconds?: number,
    ) =>
      documentFailureOf({
        kind: "failed",
        code,
        issues,
        ...(retryAfterSeconds === undefined ? {} : { retryAfterSeconds }),
      });
    expect(failure("conflict", ["document_cap_reached"])).toEqual({
      kind: "cap",
    });
    expect(failure("image_rejected", ["too_many_pixels"])).toEqual({
      kind: "dimensions",
    });
    expect(failure("rate_limited", [], 12)).toEqual({
      kind: "rate",
      seconds: 12,
    });
    expect(documentFailureTextOf({ kind: "rate", seconds: 12 })).toBe(
      t.failure.rateWait(12),
    );
    expect(documentFailureTextOf({ kind: "rate", seconds: null })).toBe(
      t.failure.rate,
    );
    expect(documentFailureTextOf({ kind: "cap" })).toBe(t.failure.cap);
  });

  it("sends the file name as the last element, percent-encoded, and asks the comment of « autre » only", () => {
    expect(filenameHeaderOf("C:\\dossier\\Visuel été.png")).toBe(
      "Visuel%20%C3%A9t%C3%A9.png",
    );
    expect(filenameHeaderOf("   ")).toBeNull();
    expect(documentMenuMissingOf(null, "")).toBe("label");
    expect(documentMenuMissingOf("autre", "   ")).toBe("comment");
    expect(documentMenuMissingOf("autre", "Devis")).toBeNull();
    expect(documentMenuMissingOf("brief", "")).toBeNull();
  });
});

describe("L4IU-J1 « Transmettre » of the thread waits for the image", () => {
  it("stays closed until the image has been read in the session, then opens; « Refuser » never waits", () => {
    const entry = { toCheck: true, documentId: ID };
    expect(transmitGateOf(entry, new Set())).toBe("open_first");
    expect(transmitGateOf(entry, new Set([OTHER]))).toBe("open_first");
    expect(transmitGateOf(entry, new Set([ID]))).toBe("ready");
    expect(
      transmitGateOf({ toCheck: false, documentId: ID }, new Set([ID])),
    ).toBe("closed");
  });

  it("says why in words, and what the confirmation does, naming the party", () => {
    expect(t.card.openFirst).toBe("Ouvrez l’image avant de la transmettre.");
    expect(t.approve.lead("la marque")).toBe(
      "Le document deviendra lisible par la marque. Un contrôle ne se prend qu’une fois.",
    );
  });

  it("writes the limit as 8 Mo, in the help and in the refusal", () => {
    expect(t.add.help).toContain("8 Mo");
    expect(t.failure.size).toContain("8 Mo");
    expect(`${t.add.help}${t.failure.size}`).not.toMatch(/Mio/);
  });
});
