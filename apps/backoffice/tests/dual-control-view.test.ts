// What the actions awaiting a second administrator say (E21.2, E21.3; jalons/ruk/modele-po.md E21-Q05, Q11,
// modele-secu.md S1, S2): pure functions of src/components/dual-control-view.ts, without a browser.
import type { DualControlViewBody } from "@influx/contracts/backoffice-actions";
import { describe, expect, it } from "vitest";
import {
  actionPhraseOf,
  confirmRefusalOf,
  degradedNoticeOf,
  objectWordsOf,
  pendingRequestsOf,
  recordHrefOf,
  requesterWords,
  targetUnreadable,
  withdrawalWords,
} from "../src/components/dual-control-view";
import { messages } from "../src/messages/fr";

const t = messages.dualControl;
const ACCOUNT = "7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22";
const JULIEN = "0b8e8f6c-5b8a-4d55-9a54-3f8a1d1c2e01";

const BADGE: DualControlViewBody["target"] = {
  kind: "badge",
  accountId: ACCOUNT,
  badgeId: "1c9d2a6e-3b4f-4e5a-8c7d-9e0f1a2b3c4d",
  level: "audience_verified",
  networkCode: "instagram",
  badgeState: "active",
  memberMessage: "Une pièce fournie s’est révélée inexacte.",
  cascadeCount: 0,
  memberRole: "creator",
  countryCode: "FR",
  companyName: "Atelier Secret SAS",
};

function view(
  partial: Partial<Pick<DualControlViewBody, "action" | "target" | "next">>,
): DualControlViewBody {
  return {
    id: "5d3c2b1a-0f9e-4d8c-b7a6-958473625140",
    action: {
      code: "verification.revoke_badge",
      accountId: ACCOUNT,
      badgeId: "1c9d2a6e-3b4f-4e5a-8c7d-9e0f1a2b3c4d",
      reasonCode: "forged_evidence",
    },
    target: BADGE,
    recap: {
      scope: { kind: "badge", count: 1 },
      consequences: ["badge_withdrawn"],
      reversible: false,
    },
    reasonCode: "forged_evidence",
    reasonNote: null,
    requestedBy: JULIEN,
    requestedAt: "2026-11-24T09:22:00.000Z",
    expiresAt: "2026-11-25T09:22:00.000Z",
    state: "pending",
    confirmation: null,
    executed: false,
    next: { kind: "confirm_as_peer" },
    ...partial,
  };
}

describe("E21.2-T01, E21.3-T01, E21-Q11: the requester and the gesture left to the reader", () => {
  const names = new Map([[JULIEN, "Julien"]]);

  it("names the requester by the first name of the team, « Vous » when apps/api leaves the reader the requester's gestures", () => {
    expect(requesterWords(view({}), names, "cell")).toBe("Julien");
    for (const next of [
      { kind: "await_peer" as const },
      {
        kind: "confirm_degraded" as const,
        confirmableAt: "2026-11-24T09:23:00.000Z",
        secondsLeft: 60,
      },
    ]) {
      expect(requesterWords(view({ next }), names, "cell")).toBe(t.you);
      expect(requesterWords(view({ next }), names, "sentence")).toBe(
        t.youInSentence,
      );
    }
    expect(requesterWords(view({}), new Map(), "cell")).toBe(t.unknownPerson);
  });

  it("lets the peer refuse and the requester abandon, by the same call", () => {
    expect(withdrawalWords("confirm_as_peer")).toBe("Refuser la demande");
    expect(withdrawalWords("confirm_degraded")).toBe("Abandonner la demande");
    expect(withdrawalWords("await_peer")).toBe("Abandonner la demande");
  });
});

describe("E21.2-CA01, E21-Q05, PD1: the object of an action in the list", () => {
  it("names a badge by its level, its network, the role and the country of its holder, never its legal name nor its message", () => {
    const phrase = actionPhraseOf(view({}));
    expect(phrase).toBe(
      "Retirer un badge de vérification · Audience vérifiée · Instagram · Créateur, France",
    );
    expect(phrase).not.toContain("Atelier Secret");
    expect(phrase).not.toContain("inexacte");
    expect(phrase).not.toContain(ACCOUNT);
  });

  it("names an invitation by the role it proposes, never by its address; a setting by its words", () => {
    expect(
      objectWordsOf({
        action: {
          code: "identity.invite_admin",
          invitationId: "2a3b4c5d-6e7f-4a8b-9c0d-1e2f3a4b5c6d",
        },
        target: {
          kind: "internal_invitation",
          email: "mae@example.test",
          role: "admin",
          createdAt: "2026-11-24T09:00:00.000Z",
        },
      }),
    ).toEqual(["Administrateur"]);
    expect(
      actionPhraseOf({
        action: {
          code: "leads.change_apollo_setting",
          setting: { key: "apollo_excluded_countries", value: ["CH"] },
        },
        target: null,
      }),
    ).toContain("Suisse");
  });

  it("says an object no longer readable for an action that reaches one, never for a setting (E21.3-CA03)", () => {
    expect(targetUnreadable(view({ target: null }))).toBe(true);
    expect(targetUnreadable(view({}))).toBe(false);
    expect(
      targetUnreadable({
        action: {
          code: "leads.change_apollo_setting",
          setting: { key: "apollo_scope", value: "tous_les_inscrits" },
        },
        target: null,
      }),
    ).toBe(false);
    expect(objectWordsOf(view({ target: null }))).toEqual([]);
  });

  it("opens the record of a member account by its address, and nothing for a setting or an invitation", () => {
    expect(recordHrefOf(BADGE)).toBe(`/inscrits/${ACCOUNT}`);
    expect(recordHrefOf(null)).toBeNull();
  });
});

describe("E21.3-T02, E21.3-T04, RUK-S S2: the words of the confirmation", () => {
  it("bolds the first sentence of the weakened control and gives the frozen text back word for word (RU-30)", () => {
    const { title, rest } = degradedNoticeOf();
    expect(title).toBe("CONTRÔLE AFFAIBLI.");
    expect(`${title} ${rest}`).toBe(t.degraded);
  });

  it("refuses a withdrawal aimed at an account the confirmer holds in its own sentence, never « Rôle requis : administrateur »", () => {
    const refusal = confirmRefusalOf("forbidden", ["conflict_of_interest"]);
    expect(refusal).toBe(t.conflictOfInterest);
    expect(refusal).not.toContain("Rôle requis");
    expect(confirmRefusalOf("forbidden", [])).toBeNull();
    expect(confirmRefusalOf("conflict", ["conflict_of_interest"])).toBeNull();
  });
});

describe("E21.6-CA02, E21-Q19: the requests a settings screen says are waiting", () => {
  const apollo = (
    state: DualControlViewBody["state"],
  ): DualControlViewBody => ({
    ...view({
      action: {
        code: "leads.change_apollo_setting",
        setting: { key: "apollo_excluded_countries", value: ["CH"] },
      },
      target: null,
    }),
    state,
  });

  it("keeps the pending requests of its actions alone, their object in words", () => {
    const codes = ["leads.change_apollo_setting"] as const;
    expect(pendingRequestsOf([apollo("pending"), view({})], codes)).toEqual([
      {
        id: apollo("pending").id,
        object: objectWordsOf(apollo("pending")).join(" · "),
      },
    ]);
    for (const state of [
      "confirmed",
      "degraded",
      "cancelled",
      "expired",
    ] as const) {
      expect(pendingRequestsOf([apollo(state)], codes)).toEqual([]);
    }
    expect(pendingRequestsOf([], codes)).toEqual([]);
  });
});
