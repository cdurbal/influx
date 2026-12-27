// L4G-08: the door of the reason before the first message, for an agent who does not take part (12 RG55 to RG57, RG131,
// RG132; 17b §3.4.a; archives/jalons/l4g/modele.md §1, §7). The closed list without « suivi de l’affaire », the comment asked for
// « Autre », what leaves with every read, and the refusals of the base that send the reader back to the door.
import { describe, expect, it } from "vitest";
import {
  COMMENT_REASON,
  EMPTY_GATE,
  GATE_REASONS,
  accessFieldsOf,
  gateCheck,
  isGateReason,
  isReasonRefusal,
  reasonShortOf,
} from "../src/components/reading-gate-view";
import { messages } from "../src/messages/fr";

describe("reading gate view", () => {
  it("offers the seven reasons of the list, never « suivi de l’affaire » nor an incident of security", () => {
    expect(GATE_REASONS).toEqual([
      "continuite_de_service",
      "reprise_de_dossier",
      "instruction_signalement",
      "litige_ou_contestation",
      "controle_qualite",
      "demande_rgpd",
      "autre",
    ]);
    expect(isGateReason("suivi_de_l_affaire")).toBe(false);
    expect(isGateReason("incident_de_securite")).toBe(false);
    expect(isGateReason("demande_rgpd")).toBe(true);
    for (const code of GATE_REASONS) {
      expect(messages.readingGate.reasons[code]).not.toBe("");
    }
  });

  it("says one label everywhere: « Lire ce fil (lecture journalisée) »", () => {
    expect(messages.readingGate.readThread).toBe(
      "Lire ce fil (lecture journalisée)",
    );
  });

  it("asks a reason before anything: no choice, no access", () => {
    const checked = gateCheck(EMPTY_GATE);
    expect(checked.ok).toBe(false);
    if (!checked.ok) {
      expect(checked.problem.field).toBe("reason");
    }
  });

  it("asks a comment for « Autre » only, and keeps it trimmed", () => {
    const missing = gateCheck({ reason: COMMENT_REASON, comment: "   " });
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.problem.field).toBe("memberMessage");
    }
    expect(
      gateCheck({ reason: COMMENT_REASON, comment: "  contrôle ponctuel " }),
    ).toEqual({
      ok: true,
      access: { reason: "autre", comment: "contrôle ponctuel" },
    });
    // a comment typed for « Autre » then abandoned for another reason does not leave
    expect(
      gateCheck({ reason: "litige_ou_contestation", comment: "oublié" }),
    ).toEqual({
      ok: true,
      access: { reason: "litige_ou_contestation", comment: null },
    });
  });

  it("adds the reason, and the comment of « Autre », to every read; nothing for a participant", () => {
    expect(accessFieldsOf(null)).toEqual({});
    expect(accessFieldsOf({ reason: "demande_rgpd", comment: null })).toEqual({
      reason: "demande_rgpd",
    });
    expect(accessFieldsOf({ reason: "autre", comment: "précision" })).toEqual({
      reason: "autre",
      comment: "précision",
    });
    expect(reasonShortOf({ reason: "controle_qualite", comment: null })).toBe(
      "contrôle qualité",
    );
  });

  it("sends the reader back to the door when the base refuses the reason, and only then", () => {
    expect(
      isReasonRefusal({
        kind: "failed",
        code: "validation_failed",
        issues: ["reason_not_allowed"],
      }),
    ).toBe(true);
    expect(
      isReasonRefusal({
        kind: "failed",
        code: "validation_failed",
        issues: ["comment_required"],
      }),
    ).toBe(true);
    expect(
      isReasonRefusal({
        kind: "failed",
        code: "conflict",
        issues: ["reason_required"],
      }),
    ).toBe(true);
    expect(
      isReasonRefusal({
        kind: "failed",
        code: "conflict",
        issues: ["not_participant"],
      }),
    ).toBe(false);
    expect(isReasonRefusal({ kind: "failed", code: "not_found" })).toBe(false);
  });
});
