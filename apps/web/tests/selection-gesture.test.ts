// The press on an add button of a profile (E02b.1-S05, S38, S42, S44; docs/mvp/10 RG51, RG55; jalons/ruh line fix-4,
// RUHT-4, RUH-T5): a press while one is in flight or while the lists are not read calls nothing; a creator in the list is
// dropped, any other added; the region says the add and the removal with the name of the list and its count, and a
// refusal with its own sentence, in both languages. Pure functions, no browser.
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import {
  answerOf,
  type GestureAnswer,
  callOf,
  isWaiting,
  mayPress,
} from "@/components/creator-search/selection-gesture";
import type { SelectionFailure } from "@/components/creator-search/shortlists-view";
import enCreatorSearch from "@/locales/en/creator-search.json";
import frCreatorSearch from "@/locales/fr/creator-search.json";

const FAILURES: readonly SelectionFailure[] = [
  "not_found",
  "limit",
  "full",
  "invalid_name",
  "invalid_note",
  "invalid_message",
  "rate_limited",
  "unavailable",
];

function translatorOf(locale: "en" | "fr") {
  return createTranslator({
    locale,
    messages: {
      creatorSearch: locale === "en" ? enCreatorSearch : frCreatorSearch,
    },
    namespace: "creatorSearch",
  });
}

type Translator = ReturnType<typeof translatorOf>;

/** What the region says for an answer, in the language of the translator. */
function saidBy(t: Translator, answer: GestureAnswer): string {
  const said = answer.announce;
  return "values" in said ? t(said.key, said.values) : t(said.key);
}

describe("RUH-T5: a press on an add button of a profile (RUHT-4)", () => {
  it("a press goes through only when none is in flight and the lists are read", () => {
    expect(mayPress(false, false)).toBe(true);
    expect(mayPress(true, false)).toBe(false);
    expect(mayPress(false, true)).toBe(false);
    expect(mayPress(true, true)).toBe(false);
  });

  it("waits while the lists are not read, or while the creators of the active list are not", () => {
    expect(isWaiting({ phase: "loading", activeId: null, aliases: null })).toBe(
      true,
    );
    expect(isWaiting({ phase: "failed", activeId: null, aliases: null })).toBe(
      true,
    );
    expect(
      isWaiting({ phase: "ready", activeId: "list-1", aliases: null }),
    ).toBe(true);
    // no list yet: nothing to wait for, the first add creates one
    expect(isWaiting({ phase: "ready", activeId: null, aliases: null })).toBe(
      false,
    );
    expect(isWaiting({ phase: "ready", activeId: "list-1", aliases: [] })).toBe(
      false,
    );
    expect(
      isWaiting({ phase: "ready", activeId: "list-1", aliases: ["a"] }),
    ).toBe(false);
  });

  it("drops a creator who is in the list and adds one who is not", () => {
    expect(callOf(true)).toBe("drop");
    expect(callOf(false)).toBe("add");
  });

  it("announces the add and the removal with the name of the list and its count, in both languages", () => {
    const en = translatorOf("en");
    const fr = translatorOf("fr");
    const added = answerOf(
      false,
      { kind: "ok", count: 1 },
      "Marlin-4821",
      "Winter",
    );
    expect(added.refusal).toBeNull();
    expect(added.announce.key).toBe("announce.added");
    expect(saidBy(en, added)).toBe(
      "Profile Marlin-4821 added to “Winter” (1 creator).",
    );
    expect(saidBy(fr, added)).toContain("Marlin-4821");
    const removed = answerOf(
      true,
      { kind: "ok", count: 0 },
      "Marlin-4821",
      "Winter",
    );
    expect(removed.refusal).toBeNull();
    expect(removed.announce.key).toBe("announce.removed");
    expect(saidBy(en, removed)).toBe(
      "Profile Marlin-4821 removed from “Winter” (no creator).",
    );
    const several = answerOf(
      false,
      { kind: "ok", count: 3 },
      "Marlin-4821",
      "Winter",
    );
    expect(saidBy(en, several)).toBe(
      "Profile Marlin-4821 added to “Winter” (3 creators).",
    );
  });

  it("counts none when the API gave no count", () => {
    const answer = answerOf(false, { kind: "ok" }, "Marlin-4821", "Winter");
    expect(answer.announce).toEqual({
      key: "announce.added",
      values: { alias: "Marlin-4821", name: "Winter", count: 0 },
    });
  });

  it("tells every refusal by its own sentence and keeps it for the control pressed", () => {
    const en = translatorOf("en");
    const fr = translatorOf("fr");
    for (const failure of FAILURES) {
      for (const held of [false, true]) {
        const answer = answerOf(
          held,
          { kind: "refused", failure },
          "Marlin-4821",
          "Winter",
        );
        expect(answer.refusal, failure).toBe(failure);
        expect(answer.announce, failure).toEqual({
          key: `shortlist.refusal.${failure}`,
        });
        expect(saidBy(en, answer).length, failure).toBeGreaterThan(0);
        expect(saidBy(fr, answer).length, failure).toBeGreaterThan(0);
      }
    }
    expect(
      saidBy(
        en,
        answerOf(
          false,
          { kind: "refused", failure: "full" },
          "Marlin-4821",
          "Winter",
        ),
      ),
    ).toBe("This selection is full: remove a creator to add another.");
  });
});
