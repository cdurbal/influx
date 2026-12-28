// L4F-07 (docs/mvp/12 RG35, RG37, RG39, RG40, RG121; 20 §7.2; archives/jalons/l4f/modele.md §8): the writing zone as pure
// functions. The text is valid from 1 to 10 000 characters counted in points de code (an emoji is one); a refusal has
// its own sentence in both languages and keeps the text; the key of an attempt is kept for the same text and renewed
// for another; the audience and the button name the exception of the space.
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import {
  CONVERSATION_CONFLICT_ISSUES,
  conversationFrameSchema,
} from "@influx/contracts/conversations";
import {
  EMPTY_DRAFTS,
  attemptKeyOf,
  audienceOf,
  draftFlagsOf,
  isRetryable,
  isSendable,
  refusalOf,
  refusalTextOf,
  sendKeyOf,
  warningOnScreenOf,
  type Attempt,
} from "@/components/conversations/composer-view";
import type { Say } from "@/components/conversations/thread-view";
import en from "@/locales/en/conversations.json";
import fr from "@/locales/fr/conversations.json";

const LOCALES = { fr, en } as const;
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
const list = (items: readonly string[]) => items.join(" et ");
const frame = conversationFrameSchema.parse({
  conversationId: "00000000-0000-4000-8000-000000000001",
  introductionId: "00000000-0000-4000-8000-000000000002",
  kind: "introduction",
  subject: null,
  reference: "MER-2026-000123",
  campaignTitle: null,
  revealedAt: "2026-03-12T13:03:00.000Z",
  otherPartyName: "Maison Alpha",
  ownerAgentFirstName: "Thomas",
  agentFirstNames: ["Thomas"],
  state: "active",
  privateChannel: "creator_private",
  lastActivityAt: "2026-03-14T10:00:00.000Z",
  unreadCommon: 0,
  unreadPrivate: 0,
  commonWriteRefusal: null,
  privateWriteRefusal: null,
  otherPartyReadMessageId: null,
  noticeRequired: false,
});

describe("L4F-07 the text of a message", () => {
  it("is valid from 1 to 10 000 characters once the edges are trimmed, a line break kept inside", () => {
    expect(isSendable("")).toBe(false);
    expect(isSendable("  \n ")).toBe(false);
    expect(isSendable("a")).toBe(true);
    expect(isSendable("  a\nb  ")).toBe(true);
    expect(isSendable("a".repeat(10_000))).toBe(true);
    expect(isSendable("a".repeat(10_001))).toBe(false);
  });

  it("counts an emoji as one character, as the base counts points de code, and keeps it as text", () => {
    const emojis = "👍".repeat(10_000);
    expect(emojis.length).toBe(20_000);
    expect(isSendable(emojis)).toBe(true);
    expect(isSendable(`${emojis}👍`)).toBe(false);
    expect(isSendable("👩‍👩‍👧")).toBe(true);
  });
});

describe("L4F-07 the draft of a space", () => {
  it("flags a space only when it holds a text, never the other", () => {
    expect(draftFlagsOf(EMPTY_DRAFTS)).toEqual({
      common: false,
      private: false,
    });
    expect(
      draftFlagsOf({
        ...EMPTY_DRAFTS,
        private: { text: "mon plancher", attempt: { phase: "idle" } },
      }),
    ).toEqual({ common: false, private: true });
    expect(
      draftFlagsOf({
        ...EMPTY_DRAFTS,
        common: { text: "   ", attempt: { phase: "idle" } },
      }).common,
    ).toBe(false);
  });
});

describe("L4F-07 the key of an attempt", () => {
  const failed: Attempt = {
    phase: "failed",
    key: "key-of-the-first-try",
    text: "Bonjour",
    refusal: { kind: "failed" },
  };
  it("is new for a first send and for a text that changed", () => {
    expect(attemptKeyOf({ phase: "idle" }, "Bonjour", () => "new")).toBe("new");
    expect(attemptKeyOf(failed, "Bonjour à tous", () => "new")).toBe("new");
  });
  it("is the same for the same text sent again after a failure", () => {
    expect(attemptKeyOf(failed, "Bonjour", () => "new")).toBe(
      "key-of-the-first-try",
    );
  });
});

describe("L4F-07 the refusals", () => {
  it("reads each 409 by its issue, the 429 by its seconds, the 400 and the 404 by their code", () => {
    for (const issue of CONVERSATION_CONFLICT_ISSUES) {
      expect(
        refusalOf({ kind: "failed", code: "conflict", issues: [issue] }),
      ).toEqual({ kind: "conflict", issue });
    }
    expect(refusalOf({ kind: "failed", code: "conflict", issues: [] })).toEqual(
      { kind: "failed" },
    );
    expect(
      refusalOf({
        kind: "failed",
        code: "rate_limited",
        retryAfterSeconds: 12,
      }),
    ).toEqual({ kind: "rate", seconds: 12 });
    expect(refusalOf({ kind: "failed", code: "rate_limited" })).toEqual({
      kind: "rate",
      seconds: null,
    });
    expect(refusalOf({ kind: "failed", code: "validation_failed" })).toEqual({
      kind: "invalid",
    });
    expect(refusalOf({ kind: "failed", code: "not_found" })).toEqual({
      kind: "missing",
    });
    expect(refusalOf({ kind: "failed" })).toEqual({ kind: "failed" });
  });

  it("gives each its own sentence, in both languages, and says the text is kept", () => {
    const sentences = new Set<string>();
    for (const say of [FR, EN]) {
      for (const issue of CONVERSATION_CONFLICT_ISSUES) {
        const text = refusalTextOf({ kind: "conflict", issue }, say);
        expect(text).not.toContain("composer.refused");
        sentences.add(text);
      }
      for (const refusal of [
        { kind: "rate", seconds: null },
        { kind: "rate", seconds: 30 },
        { kind: "invalid" },
        { kind: "missing" },
        { kind: "failed" },
      ] as const) {
        const text = refusalTextOf(refusal, say);
        expect(text).not.toContain("composer.refused");
        sentences.add(text);
      }
    }
    // six conflicts + five others, twice (two languages), none shared
    expect(sentences.size).toBe(22);
    expect(refusalTextOf({ kind: "rate", seconds: 1 }, FR)).toContain(
      "1 seconde",
    );
    expect(refusalTextOf({ kind: "rate", seconds: 30 }, EN)).toContain(
      "30 seconds",
    );
    expect(refusalTextOf({ kind: "failed" }, FR)).toContain("gardé");
  });

  it("offers a retry for a failure and a ceiling, never for a state that forbids writing", () => {
    expect(isRetryable({ kind: "failed" })).toBe(true);
    expect(isRetryable({ kind: "rate", seconds: 5 })).toBe(true);
    expect(isRetryable({ kind: "invalid" })).toBe(true);
    expect(
      isRetryable({ kind: "conflict", issue: "conversation_paused" }),
    ).toBe(false);
    expect(isRetryable({ kind: "missing" })).toBe(false);
  });
});

describe("L4F-07 the audience and the button", () => {
  it("names the readers of each space, and the exception on the button of the aparté", () => {
    expect(audienceOf("common", frame, "creator", FR, list)).toBe(
      "Lu par Maison Alpha et Thomas — INFLUXX.",
    );
    expect(audienceOf("private", frame, "creator", FR, list)).toBe(
      "Lu par Thomas — INFLUXX. Maison Alpha ne le verra pas.",
    );
    expect(audienceOf("private", frame, "creator", EN, list)).toBe(
      "Read by Thomas — INFLUXX. Maison Alpha won't see it.",
    );
    expect(FR(sendKeyOf("common"))).toBe("Envoyer");
    expect(FR(sendKeyOf("private"))).toBe("Envoyer en privé");
    expect(EN(sendKeyOf("private"))).toBe("Send privately");
  });
});

// L4H-08 (RG43): a warned attempt keeps its key for the same text, so « send anyway » is the same message.
describe("the warned attempt", () => {
  const warning = {
    token: "v1.1.x",
    passages: [{ type: "phone", start: 0, end: 4 }],
  };
  const warned: Attempt = {
    phase: "warned",
    key: "k1",
    text: "0601 call me",
    warning,
  };

  it("keeps its key for the same text and renews it for another", () => {
    expect(attemptKeyOf(warned, "0601 call me", () => "new")).toBe("k1");
    expect(attemptKeyOf(warned, "call me", () => "new")).toBe("new");
  });

  it("shows the warning while it waits for a choice and while « send anyway » is in flight, never otherwise", () => {
    expect(warningOnScreenOf(warned)).toBe(warning);
    expect(
      warningOnScreenOf({
        phase: "sending",
        key: "k1",
        text: "0601 call me",
        warning,
      }),
    ).toBe(warning);
    expect(
      warningOnScreenOf({ phase: "sending", key: "k2", text: "hi" }),
    ).toBeNull();
    expect(warningOnScreenOf({ phase: "idle" })).toBeNull();
  });
});
