// L4G-08: the gestures of an agent on a thread and the addition of an agent (12 RG17 to RG25; 13 RG48; 17b §3.4.c; jalons/
// l4g/modele.md §4, P9). Which gesture a state offers and to whom, the closed lists of reasons, the comment of « Autre »,
// the consequence said before each gesture, the refusals worded from their code, the candidates without an address.
import { describe, expect, it } from "vitest";
import {
  EMPTY_GESTURE,
  GESTURE_REASONS,
  asksReason,
  candidatesOf,
  consequenceOf,
  gestureCheck,
  gestureRefusalOf,
  gesturesOf,
  reasonOptionsOf,
  staleGesture,
} from "../src/components/thread-gestures-view";

const participant = { role: "agent" as const, isParticipant: true };

describe("thread gestures view", () => {
  it("offers pause and closure on a live thread, resumption on a paused one, reopening and archiving on a closed one", () => {
    expect(gesturesOf("open", participant)).toEqual(["pause", "close"]);
    expect(gesturesOf("active", participant)).toEqual(["pause", "close"]);
    expect(gesturesOf("paused", participant)).toEqual(["resume", "close"]);
    expect(gesturesOf("closed", participant)).toEqual(["reopen", "archive"]);
    expect(gesturesOf("archived", participant)).toEqual([]);
  });

  it("gives the gestures to a participant and to an administrator, adding an agent to the administrator only", () => {
    expect(
      gesturesOf("active", { role: "agent", isParticipant: false }),
    ).toEqual([]);
    expect(
      gesturesOf("active", { role: "admin", isParticipant: false }),
    ).toEqual(["pause", "close", "addAgent"]);
    expect(
      gesturesOf("active", { role: "admin", isParticipant: true }),
    ).toContain("addAgent");
    expect(gesturesOf("active", participant)).not.toContain("addAgent");
    expect(
      gesturesOf("archived", { role: "admin", isParticipant: true }),
    ).toEqual([]);
  });

  it("asks a reason for pause, closure, reopening and adding an agent, none for resumption and archiving", () => {
    expect(asksReason("pause")).toBe(true);
    expect(asksReason("close")).toBe(true);
    expect(asksReason("reopen")).toBe(true);
    expect(asksReason("addAgent")).toBe(true);
    expect(asksReason("resume")).toBe(false);
    expect(asksReason("archive")).toBe(false);
  });

  it("closes each list: the system and direct reasons are never offered, « Autre » ends every list", () => {
    const all = Object.values(GESTURE_REASONS).flat();
    for (const excluded of [
      "blocage_entre_parties",
      "compte_supprime",
      "compte_suspendu",
      "demande_traitee",
    ]) {
      expect(all).not.toContain(excluded);
    }
    for (const kind of ["pause", "close", "reopen", "addAgent"] as const) {
      const options = reasonOptionsOf(kind);
      expect(options.at(-1)?.code).toBe("autre");
      expect(options.every((option) => option.label !== option.code)).toBe(
        true,
      );
    }
    expect(reasonOptionsOf("reopen").map((option) => option.code)).toEqual([
      "reprise_des_echanges",
      "nouvelle_affaire",
      "cloture_erronee",
      "autre",
    ]);
  });

  it("words no price: the commercial disagreement is not named after a budget", () => {
    const words = JSON.stringify(
      (["pause", "close", "reopen", "addAgent"] as const).flatMap((kind) =>
        reasonOptionsOf(kind).map((option) => option.label),
      ),
    );
    expect(words).not.toMatch(/budget|tarif|prix|commission|€/i);
  });

  it("says the consequence before every gesture, the two parties and the system message for the addition of an agent", () => {
    for (const kind of [
      "pause",
      "resume",
      "close",
      "reopen",
      "archive",
      "addAgent",
    ] as const) {
      expect(consequenceOf(kind).length).toBeGreaterThan(20);
    }
    expect(consequenceOf("addAgent")).toContain(
      "Les deux parties verront un message système",
    );
  });

  it("checks the choice before it leaves: a reason, an agent for the addition, a comment for « Autre »", () => {
    const noReason = gestureCheck("pause", EMPTY_GESTURE);
    expect(noReason.ok).toBe(false);
    if (!noReason.ok) {
      expect(noReason.problem.field).toBe("reason");
    }
    const noAgent = gestureCheck("addAgent", {
      ...EMPTY_GESTURE,
      reason: "controle_qualite",
    });
    expect(noAgent.ok).toBe(false);
    if (!noAgent.ok) {
      expect(noAgent.problem.field).toBe("agent");
    }
    const noComment = gestureCheck("close", {
      ...EMPTY_GESTURE,
      reason: "autre",
      comment: " ",
    });
    expect(noComment.ok).toBe(false);
    if (!noComment.ok) {
      expect(noComment.problem.field).toBe("memberMessage");
    }
    expect(
      gestureCheck("close", {
        ...EMPTY_GESTURE,
        reason: "refus_marque",
        comment: "ignoré",
      }),
    ).toEqual({
      ok: true,
      payload: { reason: "refus_marque" },
    });
    expect(
      gestureCheck("addAgent", {
        reason: "autre",
        comment: " continuité ",
        agentAccountId: "aaaaaaaa-2d0b-4a52-9c5e-0d3b8f7a1b22",
      }),
    ).toEqual({
      ok: true,
      payload: {
        reason: "autre",
        comment: "continuité",
        agentAccountId: "aaaaaaaa-2d0b-4a52-9c5e-0d3b8f7a1b22",
      },
    });
  });

  it("words a refusal from its code and its issues, and reads the frame again when the state moved", () => {
    const lost = {
      kind: "failed" as const,
      code: "conflict",
      issues: ["state_changed"],
    };
    expect(gestureRefusalOf(lost)).toContain("a changé entre-temps");
    expect(staleGesture(lost)).toBe(true);
    expect(
      gestureRefusalOf({
        kind: "failed",
        code: "conflict",
        issues: ["reopen_forbidden"],
      }),
    ).toContain("ne se rouvre pas");
    expect(
      gestureRefusalOf({
        kind: "failed",
        code: "conflict",
        issues: ["already_participant"],
      }),
    ).toContain("participe déjà");
    expect(
      gestureRefusalOf({
        kind: "failed",
        code: "validation_failed",
        issues: ["reason_not_allowed"],
      }),
    ).toContain("Nouvelle affaire");
    expect(
      gestureRefusalOf({ kind: "failed", code: "rate_limited" }),
    ).toContain("Trop de gestes");
    expect(gestureRefusalOf({ kind: "failed" })).toBe(
      "Le geste n’a pas abouti. Rien n’a été modifié.",
    );
    expect(staleGesture({ kind: "failed", code: "rate_limited" })).toBe(false);
  });

  it("lists the agents to add by first name only, active and not already in the thread", () => {
    const accounts = [
      { id: "a1", firstName: "Alice", active: true, role: "agent" as const },
      { id: "a2", firstName: "Lina", active: true, role: "admin" as const },
      { id: "a3", firstName: "Omar", active: false, role: "agent" as const },
      { id: "a4", firstName: null, active: true, role: "agent" as const },
    ];
    expect(candidatesOf(accounts, ["a1"])).toEqual([
      { id: "a2", label: "Lina" },
      { id: "a4", label: "Agent sans prénom" },
    ]);
  });
});
