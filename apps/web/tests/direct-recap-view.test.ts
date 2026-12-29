// L4J-T7 (docs/mvp/12 RG147 to RG150, RG156 to RG161; 20 §7; D46, D48, D78; l4j/modele.md §8): « Écrire à INFLUXX » and
// the recap card, in the view. The subject (3 to 80 characters, the constraint named), the refusals of the opening, the
// row of a direct exchange (« Hors campagne », one space, no reference), the recap in force first, « remplacé », the
// agreement offered once to the reader's own side, the mention of RG161 and the words of both languages, with no amount.
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import {
  DIRECT_SUBJECT_MAX_LENGTH,
  DIRECT_SUBJECT_MIN_LENGTH,
  conversationListResponseSchema,
  memberRecapSchema,
  type MemberRecap,
} from "@influx/contracts/conversations";
import { pageOf } from "@/components/conversations/conversations-view";
import {
  openRefusalOf,
  openRefusalText,
  subjectLengthOf,
  subjectProblemOf,
  subjectProblemText,
} from "@/components/conversations/direct-view";
import {
  agreeRefusalOf,
  agreeRefusalText,
  recapsViewOf,
} from "@/components/conversations/recap-view";
import { clockOf, type Say } from "@/components/conversations/thread-view";
import en from "@/locales/en/conversations.json";
import fr from "@/locales/fr/conversations.json";

const LOCALES = { fr, en } as const;
const ID = "3f2b8c1d-7a4e-4b6f-9c2d-1e5a7b9c0d4f";

function sayOf(locale: "fr" | "en"): Say {
  const t = createTranslator({
    locale,
    messages: { conversations: LOCALES[locale] },
    namespace: "conversations.thread",
  });
  return (key, values) => t(key as Parameters<typeof t>[0], values);
}

function recapOf(over: Partial<MemberRecap> = {}): MemberRecap {
  return memberRecapSchema.parse({
    recapSeq: 2,
    inForce: true,
    deliverables: "Deux vidéos de 30 secondes",
    schedule: "Livraison avant le 20 janvier",
    validation: null,
    usageRights: null,
    proposedByFirstName: "Lina",
    proposedAt: "2026-12-20T10:00:00.000Z",
    advertiserAgreedAt: null,
    creatorAgreedAt: null,
    ...over,
  });
}

describe("L4J-T7: the subject of « Écrire à INFLUXX » (RG148)", () => {
  it("accepts 3 to 80 characters once trimmed and counts a person's characters", () => {
    expect(subjectProblemOf("abc")).toBeNull();
    expect(subjectProblemOf("a".repeat(DIRECT_SUBJECT_MAX_LENGTH))).toBeNull();
    expect(subjectProblemOf("   abc   ")).toBeNull();
    expect(subjectLengthOf("  été 🙂  ")).toBe(5);
  });

  it("refuses under 3 and over 80, the spaces around not counted", () => {
    expect(subjectProblemOf("")).toEqual({ kind: "tooShort" });
    expect(subjectProblemOf("  ab  ")).toEqual({ kind: "tooShort" });
    expect(subjectProblemOf("a".repeat(81))).toEqual({
      kind: "tooLong",
      length: 81,
    });
  });

  it("names the constraint in both languages, never the text typed", () => {
    for (const locale of ["fr", "en"] as const) {
      const say = sayOf(locale);
      const short = subjectProblemText({ kind: "tooShort" }, say);
      const long = subjectProblemText({ kind: "tooLong", length: 95 }, say);
      expect(short).toContain(String(DIRECT_SUBJECT_MIN_LENGTH));
      expect(short).toContain(String(DIRECT_SUBJECT_MAX_LENGTH));
      expect(long).toContain(String(DIRECT_SUBJECT_MAX_LENGTH));
      expect(long).toContain("95");
    }
  });

  it("reads the refusal of the opening from its code and issues and says it in both languages", () => {
    const failed = (
      code: string,
      issues?: string[],
      retryAfterSeconds?: number,
    ) => ({
      kind: "failed" as const,
      code,
      ...(issues === undefined ? {} : { issues }),
      ...(retryAfterSeconds === undefined ? {} : { retryAfterSeconds }),
    });
    expect(
      openRefusalOf(failed("validation_failed", ["subject_invalid"])),
    ).toEqual({ kind: "subject" });
    expect(openRefusalOf(failed("rate_limited", undefined, 40))).toEqual({
      kind: "rate",
      seconds: 40,
    });
    expect(
      openRefusalOf(failed("conflict", ["direct_exchange_retry"])),
    ).toEqual({ kind: "retry" });
    expect(openRefusalOf(failed("conflict", ["account_suspended"]))).toEqual({
      kind: "suspended",
    });
    expect(openRefusalOf(failed("internal"))).toEqual({ kind: "failed" });
    for (const locale of ["fr", "en"] as const) {
      for (const kind of ["subject", "retry", "suspended", "failed"] as const) {
        expect(openRefusalText({ kind }, sayOf(locale))).toBeTruthy();
      }
      expect(
        openRefusalText({ kind: "rate", seconds: 3 }, sayOf(locale)),
      ).toBeTruthy();
    }
  });
});

describe("L4J-T7: the row of a direct exchange (RG147, RG149, RG150)", () => {
  const served = conversationListResponseSchema.parse({
    conversations: [
      {
        conversationId: ID,
        introductionId: null,
        kind: "direct",
        subject: "Question sur mon profil",
        reference: null,
        campaignTitle: null,
        otherPartyName: null,
        state: "open",
        lastActivityAt: "2026-12-20T10:00:00.000Z",
        unreadCommon: 0,
        unreadPrivate: 2,
      },
    ],
    nextBefore: null,
  });

  it("carries its subject, has no reference nor campaign nor other party, and opens its one space", () => {
    const [row] = pageOf(served).rows;
    expect(row).toMatchObject({
      kind: "direct",
      subject: "Question sur mon profil",
      reference: null,
      campaignTitle: null,
      otherParty: null,
      opens: "private",
      unreadPrivate: 2,
    });
  });

  it("opens the private page even with news in the common one (it has none to read)", () => {
    const [row] = pageOf(
      conversationListResponseSchema.parse({
        conversations: [
          { ...served.conversations[0], unreadCommon: 4, unreadPrivate: 0 },
        ],
        nextBefore: null,
      }),
    ).rows;
    expect(row?.opens).toBe("private");
  });

  it("says « Hors campagne » and « INFLUXX vous répond ici » in both languages, naming no agent", () => {
    expect(fr.list.direct.outsideCampaign).toBe("Hors campagne");
    expect(fr.thread.direct.answersHere).toBe("INFLUXX vous répond ici");
    expect(en.thread.direct.answersHere).toBe("INFLUXX will answer you here");
    for (const locale of ["fr", "en"] as const) {
      const text = JSON.stringify([
        LOCALES[locale].list.direct,
        LOCALES[locale].thread.direct,
      ]);
      expect(text).not.toMatch(/\{agent|\{other|\{name\}/);
    }
  });
});

describe("L4J-T7: the recap card (RG156 to RG159)", () => {
  const clock = clockOf("fr");
  const say = sayOf("fr");
  const old = recapOf({
    recapSeq: 1,
    inForce: false,
    deliverables: "Une vidéo",
    advertiserAgreedAt: "2026-12-18T09:00:00.000Z",
  });
  const current = recapOf({ advertiserAgreedAt: "2026-12-21T09:00:00.000Z" });

  it("puts the one in force at the head and keeps the replaced ones readable, with their agreements", () => {
    const view = recapsViewOf(
      [current, old],
      "creator",
      "Maison Alpha",
      true,
      clock,
      say,
    );
    expect(view.inForce?.seq).toBe(2);
    expect(view.replaced.map((card) => card.seq)).toEqual([1]);
    expect(view.replaced[0]?.inForce).toBe(false);
    expect(view.replaced[0]?.fields[0]?.value).toBe("Une vidéo");
    expect(view.replaced[0]?.parties[0]?.agreed).toBe(true);
  });

  it("shows the agreement of each party in words and names the reader as « vous »", () => {
    const view = recapsViewOf(
      [current],
      "creator",
      "Maison Alpha",
      true,
      clock,
      say,
    );
    const [brand, creator] = view.inForce?.parties ?? [];
    expect(brand).toMatchObject({
      side: "advertiser",
      role: "Marque",
      name: "Maison Alpha",
      agreed: true,
    });
    expect(brand?.status).toMatch(/^d'accord le /);
    expect(creator).toMatchObject({
      side: "creator",
      role: "Créateur",
      name: "vous",
      agreed: false,
      status: "en attente",
    });
  });

  it("says « sans réponse », not « en attente », for a party that never answered on a replaced card (J3)", () => {
    const view = recapsViewOf(
      [current, old],
      "creator",
      "Maison Alpha",
      true,
      clock,
      say,
    );
    const [brand, creator] = view.replaced[0]?.parties ?? [];
    expect(brand).toMatchObject({ agreed: true, waiting: false });
    expect(brand?.status).toMatch(/^d'accord le /);
    expect(creator).toMatchObject({
      agreed: false,
      waiting: false,
      status: "sans réponse",
    });
    // in force, the same party is still expected
    expect(view.inForce?.parties[1]).toMatchObject({
      waiting: true,
      status: "en attente",
    });
    expect(en.thread.recap.noAnswer).toBe("no answer");
  });

  it("offers « Je suis d'accord » once, to the reader's own side, on the one in force, while the thread is writable", () => {
    const offered = (
      recaps: MemberRecap[],
      viewer: "advertiser" | "creator",
      writable = true,
    ) =>
      recapsViewOf(recaps, viewer, "Autre", writable, clock, say).inForce
        ?.canAgree;
    expect(offered([current], "creator")).toBe(true);
    // the brand already agreed: nothing more is offered to it, the creator still has its gesture
    expect(offered([current], "advertiser")).toBe(false);
    expect(offered([current], "creator", false)).toBe(false);
    // a replaced recap never receives an agreement
    const replaced = recapsViewOf(
      [current, old],
      "creator",
      "Autre",
      true,
      clock,
      say,
    ).replaced[0];
    expect(replaced?.canAgree).toBe(false);
  });

  it("draws the fields the API served only: no amount, no rate, the empty optional ones left out", () => {
    const view = recapsViewOf([current], "creator", "Autre", true, clock, say);
    expect(view.inForce?.fields.map((field) => field.key)).toEqual([
      "deliverables",
      "schedule",
    ]);
    const full = recapsViewOf(
      [
        recapOf({
          validation: "Validation sous 48 h",
          usageRights: "Trois mois",
        }),
      ],
      "creator",
      "Autre",
      true,
      clock,
      say,
    );
    expect(full.inForce?.fields.map((field) => field.key)).toEqual([
      "deliverables",
      "schedule",
      "validation",
      "usageRights",
    ]);
    expect(JSON.stringify(view)).not.toMatch(
      /amount|montant|price|commission|rate/i,
    );
  });

  it("names the agent that proposed it by first name, « Prénom — INFLUXX »", () => {
    const view = recapsViewOf([current], "creator", "Autre", true, clock, say);
    expect(view.inForce?.proposed).toContain("Lina — INFLUXX");
  });

  it("reads the refusal of an agreement from its issues", () => {
    const failed = (code: string, issues?: string[]) => ({
      kind: "failed" as const,
      code,
      ...(issues === undefined ? {} : { issues }),
    });
    expect(agreeRefusalOf(failed("conflict", ["recap_replaced"]))).toEqual({
      kind: "replaced",
    });
    expect(agreeRefusalOf(failed("conflict", ["already_agreed"]))).toEqual({
      kind: "already",
    });
    expect(agreeRefusalOf(failed("conflict", ["conversation_paused"]))).toEqual(
      {
        kind: "closed",
      },
    );
    expect(agreeRefusalOf(failed("not_found"))).toEqual({ kind: "missing" });
    expect(agreeRefusalOf(failed("rate_limited"))).toEqual({ kind: "rate" });
    for (const locale of ["fr", "en"] as const) {
      for (const kind of [
        "replaced",
        "already",
        "closed",
        "missing",
        "rate",
        "failed",
      ] as const) {
        expect(agreeRefusalText({ kind }, sayOf(locale))).toBeTruthy();
      }
    }
  });
});

describe("L4J-T7: the words of the card (RG161), FR and EN", () => {
  it("says on every card « Un accord de principe, pas un contrat. »", () => {
    expect(fr.thread.recap.notice).toMatch(
      /^Un accord de principe, pas un contrat\./,
    );
    expect(en.thread.recap.notice).toMatch(
      /^An agreement in principle, not a contract\./,
    );
  });

  it("holds « contrat », « signer » and « engagement » nowhere else in the card, in either language", () => {
    for (const locale of ["fr", "en"] as const) {
      const { notice, ...others } = LOCALES[locale].thread.recap;
      expect(notice).toBeTruthy();
      expect(JSON.stringify(others)).not.toMatch(
        /contrat|signer|signature|engagement|contract|sign|commitment|binding/i,
      );
    }
  });

  it("holds no amount, no percentage and no coordinate in the new words (D46, D48, D78)", () => {
    for (const locale of ["fr", "en"] as const) {
      const text = JSON.stringify([
        LOCALES[locale].thread.recap,
        LOCALES[locale].thread.direct,
        LOCALES[locale].list.direct,
      ]);
      expect(text).not.toMatch(/@|https?:|\d\s?%|€|\$/);
    }
  });
});
