// L4I-05 (docs/mvp/12 RG65, RG66, RG68, RG70, RG72 to RG75; 17 §4.8; jalons/l4i/modele.md §8): the view of a document
// in a thread. L4I-T5: the states of the card (pending, refused with its typed reason, available), the sentence of RG65
// per channel, no name of file anywhere on a card, the failures named, the download named `<label>-<date>.webp`.
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import {
  memberDocumentSchema,
  type MemberDocument,
} from "@influx/contracts/message-document";
import {
  DOCUMENT_LABEL_ORDER,
  bytesOfBase64,
  documentCommentOf,
  documentEntryOf,
  documentFailureOf,
  documentFailureTextOf,
  documentFileProblemOf,
  documentMenuMissingOf,
  documentOutcomeKeyOf,
  documentOutcomeOf,
  documentPhraseKeyOf,
  documentsOfChannel,
  downloadNameOf,
  draftTitleOf,
  filenameHeaderOf,
  headerValueOf,
  isDocumentRetryable,
  needsNewKey,
  percentOf,
  spaceOfChannel,
  transmittedCountOf,
  type DocumentFailure,
} from "@/components/conversations/document-card-view";
import type { Say } from "@/components/conversations/thread-view";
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
const FR = sayOf("fr");
const EN = sayOf("en");
const day = (iso: string) => iso.slice(0, 10);

function documentOf(
  n: number,
  over: Partial<MemberDocument> = {},
): MemberDocument {
  return memberDocumentSchema.parse({
    documentId: ID(n),
    channel: "common",
    uploaderRole: "advertiser",
    mine: true,
    state: "pending",
    label: "moodboard",
    comment: null,
    rejectionReason: null,
    byteSize: 1200,
    width: 800,
    height: 600,
    depositedAt: "2026-03-12T10:00:00.000Z",
    availableAt: null,
    ...over,
  });
}

describe("L4I-T5 the card of a document, by state", () => {
  const context = { say: FR, other: "Maison Alpha", day };

  it("says « en cours de contrôle » to its depositor and names who it is passed to", () => {
    const entry = documentEntryOf(documentOf(1), context);
    expect(entry).toMatchObject({
      kind: "document",
      state: "pending",
      title: "Moodboard",
      by: "vous, 2026-03-12",
      openable: true,
    });
    expect(entry?.status).toContain("En cours de contrôle");
    expect(entry?.status).toContain("Maison Alpha");
  });

  it("says a refusal with its typed reason, visible of the depositor and INFLUXX, in both languages", () => {
    const refused = documentOf(2, {
      state: "rejected",
      rejectionReason: "coordonnees_dans_le_document",
    });
    expect(documentEntryOf(refused, context)?.status).toBe(
      "Non transmis : coordonnées personnelles visibles. Visible de vous et d'INFLUXX.",
    );
    expect(documentEntryOf(refused, { ...context, say: EN })?.status).toBe(
      "Not passed on: personal contact details visible. Visible to you and INFLUXX.",
    );
    // a reason of every kind has its own words
    const reasons = [
      "illisible",
      "hors_sujet",
      "coordonnees_dans_le_document",
      "format_non_conforme",
      "contenu_contractuel",
      "autre",
    ] as const;
    const seen = new Set(
      reasons.map(
        (rejectionReason) =>
          documentEntryOf(
            documentOf(3, { state: "rejected", rejectionReason }),
            context,
          )?.status,
      ),
    );
    expect(seen.size).toBe(reasons.length);
  });

  it("draws an available document of the other party at its availability, by its agent or its role, without a status", () => {
    const entry = documentEntryOf(
      documentOf(4, {
        mine: false,
        uploaderRole: "creator",
        state: "available",
        depositedAt: null,
        availableAt: "2026-03-13T09:00:00.000Z",
      }),
      context,
    );
    expect(entry).toMatchObject({
      state: "available",
      by: "Maison Alpha, 2026-03-13",
      status: null,
      at: "2026-03-13T09:00:00.000Z",
      openable: true,
    });
    const agent = documentEntryOf(
      documentOf(5, {
        mine: false,
        uploaderRole: "agent",
        state: "available",
        depositedAt: null,
        availableAt: "2026-03-13T09:00:00.000Z",
      }),
      context,
    );
    expect(agent?.by).toBe("INFLUXX, 2026-03-13");
  });

  it("says an aparté document readable at once by INFLUXX, and never in the common space", () => {
    const aside = documentOf(6, {
      channel: "creator_private",
      state: "available",
      availableAt: "2026-03-12T10:00:01.000Z",
    });
    expect(documentEntryOf(aside, context)?.status).toBe(
      "Lisible aussitôt par INFLUXX.",
    );
    const common = documentOf(7, {
      state: "available",
      availableAt: "2026-03-12T10:00:01.000Z",
    });
    expect(documentEntryOf(common, context)?.status).toBeNull();
  });

  it("opens only what the reader may read: its own, or another's once available", () => {
    expect(documentEntryOf(documentOf(8), context)?.openable).toBe(true);
    expect(
      documentEntryOf(
        documentOf(9, {
          mine: false,
          state: "available",
          depositedAt: null,
          availableAt: "2026-03-13T09:00:00.000Z",
        }),
        context,
      )?.openable,
    ).toBe(true);
    expect(
      documentEntryOf(
        documentOf(10, { mine: false, state: "pending" }),
        context,
      )?.openable,
    ).toBe(false);
  });

  it("adds the comment of `autre` to the title of the depositor, and nothing else, and draws nothing without a date", () => {
    const autre = documentEntryOf(
      documentOf(11, { label: "autre", comment: "Plan du stand" }),
      context,
    );
    expect(autre?.title).toBe("Autre : Plan du stand");
    expect(
      documentEntryOf(documentOf(12, { depositedAt: null }), context),
    ).toBeNull();
  });

  it("carries no name of file, no address and no account: the same closed set of fields for every state", () => {
    const keys = [
      "at",
      "by",
      "channel",
      "documentId",
      "key",
      "kind",
      "label",
      "mine",
      "openable",
      "state",
      "status",
      "title",
    ];
    for (const over of [
      {},
      { state: "rejected", rejectionReason: "autre" },
      { channel: "advertiser_private", state: "available" },
    ] as const) {
      const entry = documentEntryOf(documentOf(13, over), context);
      expect(Object.keys(entry ?? {}).sort()).toEqual(keys);
      expect(JSON.stringify(entry)).not.toMatch(/\.(png|jpe?g|webp|pdf)/i);
    }
  });

  it("keeps the documents of a channel, the oldest first, and the space a channel is read in", () => {
    const late = documentOf(14, { depositedAt: "2026-03-12T12:00:00.000Z" });
    const early = documentOf(15, { depositedAt: "2026-03-12T08:00:00.000Z" });
    const other = documentOf(16, { channel: "creator_private" });
    expect(
      documentsOfChannel([late, other, early], "common").map(
        (d) => d.documentId,
      ),
    ).toEqual([ID(15), ID(14)]);
    expect(spaceOfChannel("common")).toBe("common");
    expect(spaceOfChannel("advertiser_private")).toBe("private");
  });
});

describe("L4I-T5 the sentence before a document, per channel (RG65)", () => {
  it("is not the same in the common space and in an aparté, in both languages", () => {
    expect(FR(documentPhraseKeyOf("common"))).toBe(
      "Images seulement. INFLUXX contrôle chaque document avant de le transmettre.",
    );
    expect(FR(documentPhraseKeyOf("private"))).toBe(
      "Images seulement. Contrats et factures passent hors de la messagerie.",
    );
    expect(EN(documentPhraseKeyOf("common"))).toBe(
      "Images only. INFLUXX checks every document before passing it on.",
    );
    expect(EN(documentPhraseKeyOf("private"))).toBe(
      "Images only. Contracts and invoices stay outside the messaging.",
    );
  });
});

describe("L4I-05 the file before it leaves, and the failures", () => {
  it("refuses a type, an empty file and more than 8 MiB, keeps a file whose type the system does not give", () => {
    expect(
      documentFileProblemOf({ type: "application/pdf", size: 10 }),
    ).toEqual({ kind: "type" });
    expect(documentFileProblemOf({ type: "image/gif", size: 10 })).toEqual({
      kind: "type",
    });
    expect(documentFileProblemOf({ type: "image/png", size: 0 })).toEqual({
      kind: "unreadable",
    });
    expect(
      documentFileProblemOf({ type: "image/png", size: 8_388_609 }),
    ).toEqual({ kind: "size" });
    expect(documentFileProblemOf({ type: "image/png", size: 8_388_608 })).toBe(
      null,
    );
    expect(documentFileProblemOf({ type: "", size: 10 })).toBeNull();
    expect(documentFileProblemOf({ type: "image/webp", size: 10 })).toBeNull();
  });

  it("reads a failure from the code and the issues of the API, never from its text", () => {
    const failed = (
      code: string,
      issues?: string[],
      retryAfterSeconds?: number,
    ) =>
      documentFailureOf({
        kind: "failed",
        code,
        ...(issues === undefined ? {} : { issues }),
        ...(retryAfterSeconds === undefined ? {} : { retryAfterSeconds }),
      });
    expect(failed("image_rejected", ["unsupported_type"])).toEqual({
      kind: "type",
    });
    expect(failed("image_rejected", ["too_many_pixels"])).toEqual({
      kind: "dimensions",
    });
    expect(failed("image_rejected", ["output_too_large"])).toEqual({
      kind: "size",
    });
    expect(failed("image_rejected", ["undecodable"])).toEqual({
      kind: "unreadable",
    });
    expect(failed("payload_too_large")).toEqual({ kind: "size" });
    expect(failed("conflict", ["document_cap_reached"])).toEqual({
      kind: "cap",
    });
    expect(failed("conflict", ["upload_in_progress"])).toEqual({
      kind: "inProgress",
    });
    expect(failed("conflict", ["upload_failed"])).toEqual({ kind: "retryNew" });
    expect(failed("conflict", ["conversation_paused"])).toEqual({
      kind: "closed",
    });
    expect(failed("conflict", [])).toEqual({ kind: "unavailable" });
    expect(failed("upload_quota_exceeded")).toEqual({ kind: "quota" });
    expect(failed("rate_limited", undefined, 7)).toEqual({
      kind: "rate",
      seconds: 7,
    });
    expect(failed("rate_limited")).toEqual({ kind: "rate", seconds: null });
    expect(failed("validation_failed")).toEqual({ kind: "invalid" });
    expect(failed("not_found")).toEqual({ kind: "missing" });
    expect(failed("cancelled")).toEqual({ kind: "cancelled" });
    expect(failed("anything_else")).toEqual({ kind: "unavailable" });
  });

  it("has its own sentence for each failure in both languages, the cap saying nothing of the other party", () => {
    const failures: DocumentFailure[] = [
      { kind: "type" },
      { kind: "size" },
      { kind: "dimensions" },
      { kind: "unreadable" },
      { kind: "cap" },
      { kind: "inProgress" },
      { kind: "retryNew" },
      { kind: "quota" },
      { kind: "rate", seconds: null },
      { kind: "rate", seconds: 1 },
      { kind: "rate", seconds: 30 },
      { kind: "invalid" },
      { kind: "closed" },
      { kind: "missing" },
      { kind: "cancelled" },
      { kind: "unavailable" },
    ];
    for (const say of [FR, EN]) {
      const texts = failures.map((failure) =>
        documentFailureTextOf(failure, say),
      );
      expect(new Set(texts).size).toBe(failures.length);
      for (const text of texts) {
        expect(text).not.toContain("{");
        expect(text).not.toContain("documents.failure");
      }
    }
    expect(documentFailureTextOf({ kind: "rate", seconds: 1 }, FR)).toContain(
      "1 seconde",
    );
    expect(documentFailureTextOf({ kind: "rate", seconds: 30 }, FR)).toContain(
      "30 secondes",
    );
    expect(documentFailureTextOf({ kind: "cap" }, FR)).toContain(
      "10 documents",
    );
    expect(documentFailureTextOf({ kind: "cap" }, FR)).not.toMatch(
      /autre partie|marque|créateur/i,
    );
  });

  it("offers a retry for the failures the same file can pass, a new key only after a failure of the server", () => {
    expect(isDocumentRetryable({ kind: "unavailable" })).toBe(true);
    expect(isDocumentRetryable({ kind: "rate", seconds: 3 })).toBe(true);
    expect(isDocumentRetryable({ kind: "cancelled" })).toBe(true);
    expect(isDocumentRetryable({ kind: "type" })).toBe(false);
    expect(isDocumentRetryable({ kind: "cap" })).toBe(false);
    expect(needsNewKey({ kind: "retryNew" })).toBe(true);
    expect(needsNewKey({ kind: "unavailable" })).toBe(false);
  });
});

describe("L4I-05 the menu, the headers and the download", () => {
  it("asks the label, then the comment of `autre` alone, trimmed and within 500 characters", () => {
    expect(documentMenuMissingOf(null, "")).toBe("label");
    expect(documentMenuMissingOf("brief", "")).toBeNull();
    expect(documentMenuMissingOf("autre", "")).toBe("comment");
    expect(documentMenuMissingOf("autre", "   ")).toBe("comment");
    expect(documentMenuMissingOf("autre", "Plan")).toBeNull();
    expect(documentMenuMissingOf("autre", "x".repeat(500))).toBeNull();
    expect(documentMenuMissingOf("autre", "x".repeat(501))).toBe("comment");
    expect(documentCommentOf("autre", "  Plan  ")).toBe("Plan");
    expect(documentCommentOf("brief", "Plan")).toBeNull();
    expect(documentCommentOf("autre", " ")).toBeNull();
    expect(DOCUMENT_LABEL_ORDER).toHaveLength(6);
  });

  it("titles the document being joined with its label and, for `autre`, its comment", () => {
    expect(draftTitleOf("planning", "ignored", FR)).toBe("Planning");
    expect(draftTitleOf("autre", " Plan du stand ", FR)).toBe(
      "Autre : Plan du stand",
    );
    expect(draftTitleOf("autre", "", EN)).toBe("Other");
  });

  it("percent-encodes a header down to plain characters and keeps only the last element of a name, cut", () => {
    expect(headerValueOf("Fond d'été (v2)!")).toBe(
      "Fond%20d%27%C3%A9t%C3%A9%20%28v2%29%21",
    );
    expect(headerValueOf("Fond d'été (v2)!")).toMatch(/^[A-Za-z0-9._~%-]+$/);
    expect(filenameHeaderOf("C:\\Users\\moi\\photo été.png")).toBe(
      "photo%20%C3%A9t%C3%A9.png",
    );
    expect(filenameHeaderOf("/tmp/a/b.webp")).toBe("b.webp");
    expect(filenameHeaderOf("   ")).toBeNull();
    expect(filenameHeaderOf("")).toBeNull();
    expect(decodeURIComponent(filenameHeaderOf("é".repeat(300)) ?? "")).toBe(
      "é".repeat(120),
    );
  });

  it("writes the percentage as a whole number between 0 and 100", () => {
    expect(percentOf(0, 100)).toBe(0);
    expect(percentOf(1, 3)).toBe(33);
    expect(percentOf(100, 100)).toBe(100);
    expect(percentOf(150, 100)).toBe(100);
    expect(percentOf(-5, 100)).toBe(0);
    expect(percentOf(5, 0)).toBe(0);
  });

  it("names a download after its label and its date, never the file", () => {
    expect(downloadNameOf("charte_de_marque", "2026-03-12T10:00:00.000Z")).toBe(
      "charte_de_marque-2026-03-12.webp",
    );
    expect(Array.from(bytesOfBase64("AQID"))).toEqual([1, 2, 3]);
  });
});

describe("L4IU-J2 what the composer announces after a deposit, a removal or a transmission", () => {
  it("reads a deposit in a running upload that ends with nothing held, a removal in any other end, nothing elsewhere", () => {
    expect(documentOutcomeOf("uploading", "none")).toBe("deposited");
    expect(documentOutcomeOf("chosen", "none")).toBe("removed");
    expect(documentOutcomeOf("failed", "none")).toBe("removed");
    expect(documentOutcomeOf("none", "none")).toBeNull();
    expect(documentOutcomeOf("none", "chosen")).toBeNull();
    expect(documentOutcomeOf("chosen", "uploading")).toBeNull();
    expect(documentOutcomeOf("uploading", "failed")).toBeNull();
  });

  it("says the deposit by channel, never a word of the other party, in French and in English", () => {
    expect(documentOutcomeKeyOf("deposited", "common")).toBe("depositedCommon");
    expect(documentOutcomeKeyOf("deposited", "private")).toBe(
      "depositedPrivate",
    );
    expect(documentOutcomeKeyOf("removed", "common")).toBe("removed");
    expect(documentOutcomeKeyOf("removed", "private")).toBe("removed");
    expect(FR("documents.notice.depositedCommon")).toBe(
      "Document déposé. INFLUXX le contrôle avant de le transmettre.",
    );
    expect(FR("documents.notice.depositedPrivate")).toBe(
      "Document ajouté à l'échange privé.",
    );
    expect(FR("documents.notice.removed")).toBe("Document retiré.");
    expect(EN("documents.notice.depositedCommon")).toBe(
      "Document uploaded. INFLUXX checks it before passing it on.",
    );
    expect(EN("documents.notice.depositedPrivate")).toBe(
      "Document added to the private exchange.",
    );
    expect(EN("documents.notice.removed")).toBe("Document removed.");
    expect(FR("documents.notice.transmitted", { count: 1 })).toContain(
      "transmis",
    );
    expect(EN("documents.notice.transmitted", { count: 2 })).toContain(
      "documents have been",
    );
  });

  it("counts the own documents that went from being checked to passed on between two readings, and only those", () => {
    const pending = [documentOf(1), documentOf(2)];
    const moved = [
      documentOf(1, {
        state: "available",
        availableAt: "2026-03-12T11:00:00Z",
      }),
      documentOf(2),
    ];
    expect(transmittedCountOf(pending, moved)).toBe(1);
    expect(transmittedCountOf(pending, pending)).toBe(0);
    // unknown first reading, or a document already available at the first reading: not news
    expect(transmittedCountOf(null, moved)).toBe(0);
    expect(transmittedCountOf(moved, null)).toBe(0);
    expect(transmittedCountOf(moved, moved)).toBe(0);
    // the other party's document, available when it shows up, is not the reader's transmission
    expect(
      transmittedCountOf(
        [],
        [
          documentOf(3, {
            mine: false,
            state: "available",
            availableAt: "2026-03-12T11:00:00Z",
          }),
        ],
      ),
    ).toBe(0);
  });

  it("writes the limit as 8 Mo and 8 MB, never Mio nor MiB", () => {
    expect(FR("documents.menu.help")).toContain("8 Mo");
    expect(FR("documents.failure.size")).toContain("8 Mo");
    expect(EN("documents.menu.help")).toContain("8 MB");
    expect(EN("documents.failure.size")).toContain("8 MB");
    for (const key of ["menu.help", "failure.size"]) {
      expect(FR(`documents.${key}`)).not.toMatch(/Mio/);
      expect(EN(`documents.${key}`)).not.toMatch(/MiB/);
    }
  });
});
