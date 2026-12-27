// L4G-08: the writing zone of a thread in words (12 RG35, RG37, RG39, RG121, RG123; 17b §3.4.b; 20 §7.2; archives/jalons/l4g/modele.md
// §2, §7). One draft per space, the idempotency key kept on a retry, the sentence of the readers tied to the space, the
// character count of an emoji, the refusals worded from their code, the field absent when writing is closed.
import type { AgentConversationFrame } from "@influx/contracts/backoffice-conversations";
import { describe, expect, it } from "vitest";
import {
  EMPTY_DRAFTS,
  MESSAGE_MAX_CHARACTERS,
  attemptKeyOf,
  composerAudienceOf,
  composerAvailabilityOf,
  countCharacters,
  draftFlagsOf,
  isCounterDue,
  isRetryable,
  isSendable,
  limitCharacters,
  placeholderOf,
  refusalOf,
  refusalTextOf,
  sendWordsOf,
  spaceAnnouncementOf,
  staleFrameRefusal,
} from "../src/components/agent-composer-view";

const parties = { brandName: "Maison Dupont", creatorAlias: "Créateur 1234" };
const named = {
  ...parties,
  ownerAgentFirstName: "Alice",
  agents: [
    { accountId: "aaaaaaaa-2d0b-4a52-9c5e-0d3b8f7a1b22", firstName: "Alice" },
  ],
};

function open(
  over: Partial<
    Pick<AgentConversationFrame, "state" | "isParticipant" | "writeRefusal">
  > = {},
) {
  return {
    state: "active" as const,
    isParticipant: true,
    writeRefusal: null,
    ...over,
  };
}

describe("agent composer view", () => {
  it("counts an emoji as one character and cuts a paste at the limit by characters", () => {
    expect(countCharacters("a😀b")).toBe(3);
    const pasted = "😀".repeat(MESSAGE_MAX_CHARACTERS + 5);
    expect(
      countCharacters(limitCharacters(pasted, MESSAGE_MAX_CHARACTERS)),
    ).toBe(MESSAGE_MAX_CHARACTERS);
    expect(limitCharacters("court", 10)).toBe("court");
  });

  it("sends 1 to 10 000 characters once the edges are trimmed, never a blank text", () => {
    expect(isSendable("   ")).toBe(false);
    expect(isSendable(" 😀 ")).toBe(true);
    expect(isSendable("a".repeat(MESSAGE_MAX_CHARACTERS))).toBe(true);
    expect(isSendable("a".repeat(MESSAGE_MAX_CHARACTERS + 1))).toBe(false);
    expect(isCounterDue(7_999)).toBe(false);
    expect(isCounterDue(8_000)).toBe(true);
  });

  it("holds one draft per space and flags only the spaces where a text is held", () => {
    expect(draftFlagsOf(EMPTY_DRAFTS)).toEqual({
      advertiser_private: false,
      common: false,
      creator_private: false,
    });
    const flags = draftFlagsOf({
      ...EMPTY_DRAFTS,
      creator_private: { text: "bonjour", attempt: { phase: "idle" } },
      common: { text: "   ", attempt: { phase: "idle" } },
    });
    expect(flags).toEqual({
      advertiser_private: false,
      common: false,
      creator_private: true,
    });
  });

  it("keeps the idempotency key of a failed attempt for the same text and renews it for another", () => {
    const failed = {
      phase: "failed" as const,
      key: "key-1",
      text: "bonjour",
      refusal: { kind: "failed" as const },
    };
    expect(attemptKeyOf(failed, "bonjour", () => "key-2")).toBe("key-1");
    expect(attemptKeyOf(failed, "bonjour !", () => "key-2")).toBe("key-2");
    expect(attemptKeyOf({ phase: "idle" }, "bonjour", () => "key-3")).toBe(
      "key-3",
    );
  });

  it("names the readers of the space written to, in the sentence tied to the field", () => {
    expect(composerAudienceOf("common", named)).toBe(
      "Lu par Maison Dupont, Créateur 1234 et Alice (INFLUXX).",
    );
    expect(composerAudienceOf("advertiser_private", named)).toBe(
      "Envoyé à Maison Dupont seulement. Créateur 1234 ne le verra pas.",
    );
    expect(composerAudienceOf("creator_private", named)).toBe(
      "Envoyé à Créateur 1234 seulement. Maison Dupont ne le verra pas.",
    );
    expect(
      composerAudienceOf("common", {
        ...parties,
        ownerAgentFirstName: null,
        agents: [],
      }),
    ).toBe("Lu par Maison Dupont et Créateur 1234.");
  });

  it("words the button and the placeholder by the space: the party only in an aparté", () => {
    expect(sendWordsOf("common", parties)).toBe("Envoyer");
    expect(sendWordsOf("advertiser_private", parties)).toBe(
      "Envoyer à Maison Dupont seulement",
    );
    expect(sendWordsOf("creator_private", parties)).toBe(
      "Envoyer à Créateur 1234 seulement",
    );
    expect(placeholderOf("common", parties)).toBe("Écrire dans le fil commun…");
    expect(placeholderOf("creator_private", parties)).toBe(
      "Écrire à Créateur 1234 seulement…",
    );
  });

  it("words a refusal from its code and its issues, never from the text of the API", () => {
    const state = refusalOf({
      kind: "failed",
      code: "conflict",
      issues: ["state_changed"],
    });
    expect(state).toEqual({ kind: "conflict", issue: "state_changed" });
    expect(refusalTextOf(state)).toContain(
      "L’état de la conversation a changé",
    );
    expect(
      refusalTextOf(
        refusalOf({
          kind: "failed",
          code: "rate_limited",
          retryAfterSeconds: 12,
        }),
      ),
    ).toContain("12 s");
    expect(
      refusalTextOf(refusalOf({ kind: "failed", code: "rate_limited" })),
    ).toBe("Trop de messages envoyés. Réessayez dans un instant.");
    expect(refusalOf({ kind: "failed", code: "validation_failed" })).toEqual({
      kind: "invalid",
    });
    expect(refusalOf({ kind: "failed", code: "not_found" })).toEqual({
      kind: "missing",
    });
    expect(refusalOf({ kind: "failed" })).toEqual({ kind: "failed" });
  });

  it("retries a text only when the state allows it, and reads the frame again when the state moved", () => {
    expect(isRetryable({ kind: "rate", seconds: null })).toBe(true);
    expect(isRetryable({ kind: "failed" })).toBe(true);
    expect(
      isRetryable({ kind: "conflict", issue: "conversation_not_writable" }),
    ).toBe(false);
    expect(staleFrameRefusal({ kind: "missing" })).toBe(true);
    expect(
      staleFrameRefusal({ kind: "conflict", issue: "state_changed" }),
    ).toBe(true);
    expect(staleFrameRefusal({ kind: "rate", seconds: 3 })).toBe(false);
  });

  it("has no field when writing is closed: closed, archived, not a participant, or refused by the base", () => {
    expect(composerAvailabilityOf(open())).toEqual({ open: true });
    expect(composerAvailabilityOf(open({ state: "paused" }))).toEqual({
      open: true,
    });
    expect(composerAvailabilityOf(open({ state: "closed" }))).toEqual({
      open: false,
      words: "Écriture fermée : la conversation est close.",
    });
    expect(composerAvailabilityOf(open({ state: "archived" })).open).toBe(
      false,
    );
    expect(composerAvailabilityOf(open({ isParticipant: false })).open).toBe(
      false,
    );
    expect(
      composerAvailabilityOf(open({ writeRefusal: "not_participant" })).open,
    ).toBe(false);
    expect(
      composerAvailabilityOf(
        open({ writeRefusal: "conversation_not_writable" }),
      ),
    ).toEqual({
      open: false,
      words: "La conversation n’accepte plus de message.",
    });
  });
});

describe("L4G-fix-1 J4: the change of space is said", () => {
  it("names the space and its readers when writing is open there, the space alone when it is not", () => {
    expect(spaceAnnouncementOf("creator_private", named, true)).toBe(
      "Vous écrivez maintenant dans l’espace Créateur. Envoyé à Créateur 1234 seulement. Maison Dupont ne le verra pas.",
    );
    expect(spaceAnnouncementOf("common", named, true)).toContain(
      "Lu par Maison Dupont, Créateur 1234 et Alice (INFLUXX).",
    );
    expect(spaceAnnouncementOf("advertiser_private", named, false)).toBe(
      "Espace Marque.",
    );
  });
});
