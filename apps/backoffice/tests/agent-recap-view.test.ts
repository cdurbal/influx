// L4J-T9 (L4J-10): the recap an agent proposes and the alert before an agent's send, in words and in rules of the screen
// (12 RG156 to RG161, RG163, RG166; 20 §7; l4j/modele.md §6, §7). The prefill from the campaign and its limits, the two
// required fields, an amount refused with its field named, a card with no agreement for the agent and the mention of
// RG161 alone, the alert with its two actions and the limit said, never an amount nor a text of an aparté.
import type {
  AgentRecap,
  RecapDraftResponse,
} from "@influx/contracts/backoffice-conversations";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { describe, expect, it } from "vitest";
import {
  amountWarningOf,
  amountWarningTextOf,
  attemptKeyOf,
} from "../src/components/agent-composer-view";
import {
  EMPTY_RECAP_FORM,
  agentRecapsViewOf,
  canProposeRecapOf,
  recapPayloadOf,
  recapPrefillOf,
  recapProblemsOf,
  recapRefusalOf,
  recapRefusalTextOf,
} from "../src/components/agent-recap-view";
import { messages } from "../src/messages/fr";

type Failed = Extract<RelayResult<unknown>, { kind: "failed" }>;
const failed = (over: Omit<Failed, "kind">): Failed => ({
  kind: "failed",
  ...over,
});

const draft: RecapDraftResponse["draft"] = {
  deliverables: [
    { networkCode: "instagram", formatCode: "reel", quantity: 2 },
    { networkCode: "tiktok", formatCode: null, quantity: null },
  ],
  contentDueOn: "2027-03-15",
  startsOn: "2027-03-01",
  endsOn: "2027-04-30",
  contentReviewDelay: "48h",
  usageRightsCode: "organic_social",
  usageRightsDuration: "6m",
  usageRightsTerritoryScope: "worldwide",
  usageRightsTerritories: [],
};

const recap = (over: Partial<AgentRecap> = {}): AgentRecap => ({
  recapSeq: 2,
  inForce: true,
  deliverables: "2 Reels",
  schedule: "Mars",
  validation: null,
  usageRights: "",
  proposedByAccountId: "11111111-2d0b-4a52-9c5e-0d3b8f7a1b22",
  proposedByFirstName: "Alice",
  proposedAt: "2027-02-01T10:00:00.000Z",
  advertiserAgreedAt: "2027-02-02T09:00:00.000Z",
  creatorAgreedAt: null,
  ...over,
});

describe("agent recap view", () => {
  it("offers the proposal in the common space of an open or active introduction, to a participant only", () => {
    const frame = {
      kind: "introduction" as const,
      state: "active" as const,
      isParticipant: true,
      writeRefusal: null,
    };
    expect(canProposeRecapOf(frame, "common")).toBe(true);
    expect(canProposeRecapOf({ ...frame, state: "open" }, "common")).toBe(true);
    expect(canProposeRecapOf(frame, "advertiser_private")).toBe(false);
    expect(canProposeRecapOf(frame, "creator_private")).toBe(false);
    expect(canProposeRecapOf({ ...frame, kind: "direct" }, "common")).toBe(
      false,
    );
    expect(
      canProposeRecapOf({ ...frame, isParticipant: false }, "common"),
    ).toBe(false);
    expect(canProposeRecapOf({ ...frame, state: "paused" }, "common")).toBe(
      false,
    );
    expect(canProposeRecapOf({ ...frame, state: "closed" }, "common")).toBe(
      false,
    );
  });

  it("prefills the four texts from the published campaign, in words, never a budget nor a currency", () => {
    const form = recapPrefillOf(draft);
    expect(form.deliverables).toContain("2 ×");
    expect(form.deliverables.split("\n")).toHaveLength(2);
    expect(form.schedule).toContain("15/03/2027");
    expect(form.schedule).toContain("01/03/2027");
    expect(form.schedule).toContain("30/04/2027");
    expect(form.validation).toContain("48 heures");
    expect(form.usageRights).toContain("6 mois");
    expect(form.usageRights).toContain("monde entier");
    const all = Object.values(form).join(" ");
    expect(all).not.toMatch(/[€$£]|\b(?:eur|euros?|usd|budget)\b/i);
    expect(recapPrefillOf(null)).toEqual(EMPTY_RECAP_FORM);
  });

  it("keeps the prefill within 500 characters a field", () => {
    const long = recapPrefillOf({
      ...draft,
      deliverables: Array.from({ length: 80 }, () => ({
        networkCode: "instagram",
        formatCode: "reel",
        quantity: 3,
      })),
    });
    expect([...long.deliverables].length).toBeLessThanOrEqual(500);
  });

  it("requires the deliverables and the calendar, leaves validation and rights optional, counts 500 characters", () => {
    expect(Object.keys(recapProblemsOf(EMPTY_RECAP_FORM))).toEqual([
      "deliverables",
      "schedule",
    ]);
    const form = { ...EMPTY_RECAP_FORM, deliverables: "  ", schedule: "Mars" };
    expect(recapProblemsOf(form)).toEqual({ deliverables: "required" });
    const over = {
      ...EMPTY_RECAP_FORM,
      deliverables: "a",
      schedule: "😀".repeat(500),
      validation: "b".repeat(501),
    };
    expect(recapProblemsOf(over)).toEqual({ validation: "long" });
  });

  it("sends the texts trimmed, an optional one left empty as null", () => {
    expect(
      recapPayloadOf({
        deliverables: " 2 Reels ",
        schedule: "Mars\n",
        validation: "   ",
        usageRights: "6 mois",
      }),
    ).toEqual({
      deliverables: "2 Reels",
      schedule: "Mars",
      validation: null,
      usageRights: "6 mois",
    });
  });

  it("explains the refusal of an amount, names its fields, keeps the text and never repeats the amount", () => {
    const refusal = recapRefusalOf(
      failed({
        code: "amount_forbidden",
        details: [
          {
            path: "deliverables",
            issue: "bo.conversation.recap.amountForbidden",
          },
          {
            path: "usageRights",
            issue: "bo.conversation.recap.amountForbidden",
          },
        ],
      }),
    );
    expect(refusal).toEqual({
      kind: "amount",
      fields: ["deliverables", "usageRights"],
    });
    const words = recapRefusalTextOf(refusal);
    expect(words).toContain("Livrables et Droits d’usage");
    expect(words).toContain("La rémunération se voit en privé avec INFLUXX");
    expect(words).toContain("saisie est gardée");
    expect(words).not.toMatch(/\d/);
    // an answer that names no field still says why
    expect(
      recapRefusalTextOf(recapRefusalOf(failed({ code: "amount_forbidden" }))),
    ).toContain("rémunération");
  });

  it("words the other refusals from their code and their issues, never from a text of the API", () => {
    expect(recapRefusalOf(failed({ code: "contact_forbidden" }))).toEqual({
      kind: "contact",
    });
    expect(recapRefusalOf(failed({ code: "validation_failed" }))).toEqual({
      kind: "invalid",
    });
    expect(
      recapRefusalOf(
        failed({ code: "conflict", issues: ["conversation_paused"] }),
      ),
    ).toEqual({ kind: "conversation_paused" });
    expect(recapRefusalOf(failed({ code: "conflict" }))).toEqual({
      kind: "failed",
    });
    expect(recapRefusalOf(failed({ code: "rate_limited" }))).toEqual({
      kind: "rate",
    });
    expect(recapRefusalOf(failed({ code: "not_found" }))).toEqual({
      kind: "missing",
    });
    expect(recapRefusalTextOf({ kind: "contact" })).toContain("coordonnée");
  });

  it("draws the card with both parties, no agreement for the agent, and the mention of RG161 alone", () => {
    const view = agentRecapsViewOf(
      [recap(), recap({ recapSeq: 1, inForce: false })],
      { brand: "Maison Dupont", creator: "Créateur 1234" },
    );
    expect(view.inForce?.seq).toBe(2);
    expect(view.replaced.map((card) => card.seq)).toEqual([1]);
    const card = view.inForce;
    expect(card?.parties.map((party) => [party.side, party.agreed])).toEqual([
      ["advertiser", true],
      ["creator", false],
    ]);
    expect(card?.parties[0]?.name).toBe("Maison Dupont");
    // J3: still expected in force, « sans réponse » once the card is replaced
    expect(card?.parties[1]).toMatchObject({
      waiting: true,
      status: messages.agentRecap.card.pending,
    });
    expect(view.replaced[0]?.parties[1]).toMatchObject({
      waiting: false,
      status: messages.agentRecap.card.noAnswer,
    });
    expect(card?.proposed).toContain("Alice — INFLUXX");
    // an agent never agrees (RG158): nothing of the card is a gesture
    expect(Object.keys(card ?? {}).sort()).toEqual([
      "fields",
      "inForce",
      "parties",
      "proposed",
      "seq",
    ]);
    // « contrat », « signer », « engagement » only in the mention (RG161)
    const t = messages.agentRecap;
    const around = [
      ...Object.values(t.card).filter((w) => typeof w === "string"),
      ...Object.values(t.fields),
      ...(card?.fields.map((f) => f.label) ?? []),
      ...(card?.parties.flatMap((p) => [p.role, p.status]) ?? []),
      card?.proposed ?? "",
      t.dialog.lead,
      t.dialog.title,
      t.open,
    ].filter((w) => w !== t.card.notice);
    expect(around.join(" ")).not.toMatch(/contrat|sign|engagement|commitment/i);
    expect(t.card.notice).toBe("Un accord de principe, pas un contrat.");
  });

  it("reads the amount alert from the conflict: the parties and the token, never an amount", () => {
    const warning = amountWarningOf(
      failed({
        code: "conflict",
        issues: ["amount_warning", "advertiser"],
        details: [
          { path: "amountWarningToken", issue: "a1.1790000000.sig-x_y" },
        ],
      }),
    );
    expect(warning).toEqual({
      parties: ["advertiser"],
      token: "a1.1790000000.sig-x_y",
    });
    // a conflict without the token, or without a party, or of another kind, is no alert
    expect(
      amountWarningOf(
        failed({ code: "conflict", issues: ["amount_warning", "creator"] }),
      ),
    ).toBeNull();
    expect(
      amountWarningOf(
        failed({
          code: "conflict",
          issues: ["amount_warning"],
          details: [{ path: "amountWarningToken", issue: "a1.1.x" }],
        }),
      ),
    ).toBeNull();
    expect(
      amountWarningOf(failed({ code: "conflict", issues: ["state_changed"] })),
    ).toBeNull();
  });

  it("says whose private conversation the amount comes from, the two actions and the limit of RG166", () => {
    const frame = { brandName: "Maison Dupont", creatorAlias: "Créateur 1234" };
    expect(amountWarningTextOf({ parties: ["advertiser"] }, frame)).toBe(
      "Ce montant vient de votre échange privé avec Maison Dupont. Ne le transmettez qu’avec son accord écrit.",
    );
    expect(
      amountWarningTextOf({ parties: ["advertiser", "creator"] }, frame),
    ).toContain("Maison Dupont et Créateur 1234");
    const w = messages.agentComposer.amountWarning;
    expect(w.modify).toBe("Modifier");
    expect(w.sendAnyway).toBe("Envoyer quand même");
    // RG166: only a number followed by a currency, identical; rounded, in words or without currency passes
    expect(w.limit).toMatch(/nombre suivi d’une devise/);
    expect(w.limit).toMatch(/arrondi/);
    expect(w.limit).toMatch(/lettres/);
    expect(w.limit).toMatch(/sans devise/);
    expect(w.limit).toMatch(/ne remplace pas la règle de conduite/);
    expect(
      `${amountWarningTextOf({ parties: ["creator"] }, { ...frame, creatorAlias: "Créateur" })} ${w.limit}`,
    ).not.toMatch(/\d/);
  });

  it("keeps the idempotency key of a warned text for « Envoyer quand même », a new one for another text", () => {
    const warned = {
      phase: "warned" as const,
      key: "key-1",
      text: "Voici le texte",
      warning: { parties: ["creator" as const], token: "a1.1.x" },
    };
    expect(attemptKeyOf(warned, "Voici le texte", () => "key-2")).toBe("key-1");
    expect(attemptKeyOf(warned, "Un autre texte", () => "key-2")).toBe("key-2");
  });
});
