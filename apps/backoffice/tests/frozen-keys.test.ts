// RUJ-T1 (docs/mvp/jalons/ruj/modele-secu.md §1; RU-30, D87): the 268 regulatory keys of the backoffice keep the text
// of the opening of the jalon (commit f3f5a5f8), at the same path: a key that is renamed, moved or reworded fails here.
// The six keys of « Ce n'était pas moi » are born frozen with RUJ-01b (§2): 274; the hat of C62 with RUJ-05 (§7): 275.
// The selection is fixed: it is read from tests/fixtures/frozen-keys-ruj.json, never recomputed nor written by a test.
// A text built by a function is rendered with the arguments `{0}`, `{1}`… A replacement or a birth granted by the
// security model is written in the file by the line that makes it. French alone (D36). No browser.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { messages } from "../src/messages/fr";

const SNAPSHOT = JSON.parse(
  readFileSync(
    new URL("./fixtures/frozen-keys-ruj.json", import.meta.url),
    "utf8",
  ),
) as Record<string, string>;

// RUK-T1 (docs/mvp/jalons/ruk/modele-secu.md §1; RU-30): the 187 regulatory keys of the record, the campaign, the
// identified search and the administration keep the text of `fr` at f86dc1f9, at the same path. The selection is
// fixed (M 49, J 25, V 10, D 14, P 47, I 7, C 19, Q 9, R 3, H 4), read from tests/fixtures/frozen-keys-ruk.json, never
// recomputed nor written by a test; a replacement or a birth granted by S is written in the file by its line (fin 194):
// RUK-03 adds the logged read of a creator (`accountCreator.journaled`, the hat C62 of the creator, B §2), 188;
// RUK-06 the two sentences of the normal cases (`syncFailures`, E21.1-S10 and S12), 190; RUK-07 the note of the
// distinct screen (`dualControl.distinctNote`, E21.3-S09) and the refusal of a conflict of interest (S2), 192;
// RUK-08 replaces `internalAccounts.namedPerson`, `byInvitation` (the head of the mockup) and `breakGlass` (« second
// facteur hors ligne », E21-Q26), as S §1 grants it, 192; RUK-09 adds the refusal of the search settings
// (`searchSettings.forbidden`, S6), 193; RUK-10 adds the lead of the technical health (`health.lead`, E21-Q23), 194.
const SNAPSHOT_RUK = JSON.parse(
  readFileSync(
    new URL("./fixtures/frozen-keys-ruk.json", import.meta.url),
    "utf8",
  ),
) as Record<string, string>;

/**
 * The node at the segments of a dotted path, a key that holds a dot itself (`dualControl.actions` is keyed by codes
 * such as `identity.grant_role`) being matched whole: undefined when no reading of the path leads anywhere.
 */
function nodeAt(node: unknown, segments: readonly string[]): unknown {
  if (segments.length === 0) {
    return node;
  }
  if (node === null || typeof node !== "object") {
    return undefined;
  }
  for (let length = 1; length <= segments.length; length += 1) {
    const key = segments.slice(0, length).join(".");
    if (Object.hasOwn(node, key)) {
      const found = nodeAt(
        (node as Record<string, unknown>)[key],
        segments.slice(length),
      );
      if (found !== undefined) {
        return found;
      }
    }
  }
  return undefined;
}

/** The text at a dotted path of the messages, or undefined when the path leads to no text. */
function textAt(dotted: string): string | undefined {
  let node: unknown = nodeAt(messages, dotted.split("."));
  if (typeof node === "function") {
    const render = node as (...args: string[]) => unknown;
    node = render(
      ...Array.from({ length: render.length }, (_, at) => `{${String(at)}}`),
    );
  }
  return typeof node === "string" ? node : undefined;
}

/** The keys of a snapshot whose text is not, at the same path, the text of the opening. */
function frozenKeyDifferences(
  snapshot: Record<string, string>,
  read: (dotted: string) => string | undefined,
): string[] {
  return Object.entries(snapshot).flatMap(([key, expected]) =>
    read(key) === expected ? [] : [key],
  );
}

describe("RUJ-T1: the regulatory keys of the backoffice keep their opening value (RU-30)", () => {
  it("holds 275 keys", () => {
    expect(Object.keys(SNAPSHOT)).toHaveLength(275);
  });

  it("finds each of them at its path, word for word", () => {
    expect(frozenKeyDifferences(SNAPSHOT, textAt)).toEqual([]);
  });

  it("fails on a key reworded, moved or removed (negative case)", () => {
    const snapshot = { "common.sent": "Envoyé." };
    expect(frozenKeyDifferences(snapshot, () => "Envoyé !")).toEqual([
      "common.sent",
    ]);
    expect(frozenKeyDifferences(snapshot, () => undefined)).toEqual([
      "common.sent",
    ]);
    expect(frozenKeyDifferences(snapshot, () => "Envoyé.")).toEqual([]);
  });
});

describe("RUK-T1: the regulatory keys of the RUK screens keep their opening value (RU-30)", () => {
  it("holds 194 keys, none of them already frozen by RUJ-T1", () => {
    expect(Object.keys(SNAPSHOT_RUK)).toHaveLength(194);
    expect(Object.keys(SNAPSHOT_RUK).filter((key) => key in SNAPSHOT)).toEqual(
      [],
    );
  });

  it("finds each of them at its path, word for word", () => {
    expect(frozenKeyDifferences(SNAPSHOT_RUK, textAt)).toEqual([]);
  });
});
