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

/** The text at a dotted path of the messages, or undefined when the path leads to no text. */
function textAt(dotted: string): string | undefined {
  let node: unknown = messages;
  for (const segment of dotted.split(".")) {
    if (node === null || typeof node !== "object") {
      return undefined;
    }
    node = (node as Record<string, unknown>)[segment];
  }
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
