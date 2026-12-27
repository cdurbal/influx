// L4H-08 (docs/mvp/12 RG79 to RG89; 17 §4.7; jalons/l4h/modele.md §5, §6): report and block from a thread as pure
// functions. A refusal has its own sentence read from the code and the issues only; every reason of the three closed
// lists has a label in both languages; the form is ready when a reason is chosen and its comment is there when asked.
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import {
  BLOCK_REASON_CODES,
  LIFT_REASON_CODES,
  REPORT_REASON_CODES,
  type OwnReport,
} from "@influx/contracts/conversations";
import {
  commentOf,
  isSafetyReady,
  reasonLabelOf,
  reportCountsOf,
  safetyRefusalOf,
  safetyRefusalTextOf,
  type SafetyRefusal,
} from "@/components/conversations/safety-view";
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
const failed = (code: string, issues?: string[]) => ({
  kind: "failed" as const,
  code,
  ...(issues === undefined ? {} : { issues }),
});

describe("safetyRefusalOf", () => {
  it("reads each refusal from the code and the issues", () => {
    expect(safetyRefusalOf(failed("conflict", ["report_limit"]))).toBe("limit");
    expect(safetyRefusalOf(failed("conflict", ["already_blocked"]))).toBe(
      "already_blocked",
    );
    expect(safetyRefusalOf(failed("conflict", ["not_blocked"]))).toBe(
      "not_blocked",
    );
    expect(safetyRefusalOf(failed("conflict", ["other"]))).toBe("failed");
    expect(
      safetyRefusalOf(failed("validation_failed", ["comment_required"])),
    ).toBe("comment");
    expect(safetyRefusalOf(failed("validation_failed"))).toBe("failed");
    expect(safetyRefusalOf(failed("rate_limited"))).toBe("rate");
    expect(safetyRefusalOf(failed("not_found"))).toBe("missing");
    expect(safetyRefusalOf(failed("forbidden"))).toBe("forbidden");
    expect(safetyRefusalOf(failed("internal"))).toBe("failed");
    expect(safetyRefusalOf({ kind: "failed" })).toBe("failed");
  });

  it("has a sentence of its own for each refusal, in both languages, naming no code", () => {
    const refusals: SafetyRefusal[] = [
      "limit",
      "already_blocked",
      "not_blocked",
      "comment",
      "rate",
      "missing",
      "forbidden",
      "failed",
    ];
    const sentences = new Set<string>();
    for (const say of [FR, EN]) {
      for (const refusal of refusals) {
        const text = safetyRefusalTextOf(refusal, say);
        expect(text.length).toBeGreaterThan(10);
        expect(text).not.toMatch(/safety\.|report_limit|already_blocked/);
        sentences.add(text);
      }
    }
    expect(sentences.size).toBe(refusals.length * 2);
  });
});

describe("reasonLabelOf", () => {
  it("labels every reason of the three closed lists in both languages", () => {
    const lists = [
      ["report", REPORT_REASON_CODES],
      ["block", BLOCK_REASON_CODES],
      ["lift", LIFT_REASON_CODES],
    ] as const;
    for (const [mode, codes] of lists) {
      for (const code of codes) {
        for (const say of [FR, EN]) {
          const label = reasonLabelOf(mode, code, say);
          expect(label).not.toBe("");
          expect(label).not.toContain(code);
          expect(label).not.toContain("safety.");
        }
      }
    }
  });

  it("gives a neutral label to a code it does not know, never the code", () => {
    expect(reasonLabelOf("block", "brand_new_code", FR)).toBe("Autre motif");
    expect(reasonLabelOf("report", "brand_new_code", EN)).not.toContain(
      "brand_new_code",
    );
  });

  it("does not tell a party which internal reasons exist (the INFLUXX-only reasons read as a neutral « other »)", () => {
    expect(reasonLabelOf("block", "policy_breach", FR)).toBe("Autre motif");
    expect(reasonLabelOf("block", "fraud_suspicion", FR)).toBe("Autre motif");
  });
});

describe("isSafetyReady and commentOf", () => {
  it("needs a reason, and a comment when the reason asks for one", () => {
    expect(isSafetyReady(null, "")).toBe(false);
    expect(isSafetyReady({ code: "a", commentRequired: false }, "")).toBe(true);
    expect(isSafetyReady({ code: "autre", commentRequired: true }, "   ")).toBe(
      false,
    );
    expect(
      isSafetyReady({ code: "autre", commentRequired: true }, " why "),
    ).toBe(true);
  });

  it("trims the comment and sends none when it is blank", () => {
    expect(commentOf("  hello ")).toBe("hello");
    expect(commentOf("   ")).toBeUndefined();
    expect(commentOf("")).toBeUndefined();
  });
});

describe("reportCountsOf", () => {
  const report = (
    conversationId: string,
    state: "pending" | "handled",
  ): OwnReport => ({
    reportId: "00000000-0000-4000-8000-0000000000aa",
    conversationId,
    messageId: null,
    reasonCode: "autre",
    state,
    createdAt: "2026-12-27T10:00:00.000Z",
    handledAt: state === "handled" ? "2026-12-27T11:00:00.000Z" : null,
  });
  it("counts the session's reports of this thread only, pending and handled apart", () => {
    const here = "00000000-0000-4000-8000-000000000001";
    const there = "00000000-0000-4000-8000-000000000002";
    expect(
      reportCountsOf(
        [
          report(here, "pending"),
          report(here, "handled"),
          report(here, "handled"),
          report(there, "pending"),
        ],
        here,
      ),
    ).toEqual({ pending: 1, handled: 2 });
    expect(reportCountsOf([], here)).toEqual({ pending: 0, handled: 0 });
  });
});
