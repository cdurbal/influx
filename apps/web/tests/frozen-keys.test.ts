// RUE-T1 (docs/mvp/jalons/rue/modele-secu.md §2; rue-fiche invariant 4; RU-30, D87): the 26 regulatory keys of the
// entry, the consent and the account, FR and EN, keep the value of the opening of the jalon (commit 78d36cc6), at the
// same path: a key that is renamed, moved or reworded fails here. The snapshot is read from
// tests/fixtures/frozen-keys-rue.json, never written by a test. That the text is also on the screen, unfolded, is the
// `toBeVisible` of the spec of each screen. File reading only: deterministic, no browser.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const WEB_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

type Namespace = "auth" | "account";
type Locale = "fr" | "en";
type Texts = { [key: string]: Texts | string };
type Snapshot = Record<Locale, Record<string, string>>;

const SNAPSHOT = JSON.parse(
  readFileSync(
    path.join(WEB_ROOT, "tests", "fixtures", "frozen-keys-rue.json"),
    "utf8",
  ),
) as Snapshot;

function localeFile(locale: Locale, namespace: Namespace): Texts {
  return JSON.parse(
    readFileSync(
      path.join(WEB_ROOT, "src", "locales", locale, `${namespace}.json`),
      "utf8",
    ),
  ) as Texts;
}

/** The text at a dotted path of a locale file, or undefined when the path leads to no text. */
function textAt(texts: Texts, dotted: string): string | undefined {
  let node: Texts | string | undefined = texts;
  for (const segment of dotted.split(".")) {
    if (node === undefined || typeof node === "string") {
      return undefined;
    }
    node = node[segment];
  }
  return typeof node === "string" ? node : undefined;
}

/** The keys of a snapshot whose text is not, at the same path, the text of the opening: one line each. */
function frozenKeyDifferences(
  snapshot: Record<string, string>,
  read: (namespace: Namespace, dotted: string) => string | undefined,
): string[] {
  return Object.entries(snapshot).flatMap(([key, expected]) => {
    const [namespace, dotted = ""] = key.split(":");
    const found = read(namespace as Namespace, dotted);
    return found === expected ? [] : [key];
  });
}

describe("RUE-T1: the regulatory keys keep their opening value (RU-30)", () => {
  it("holds 26 keys, the same in French and in English", () => {
    expect(Object.keys(SNAPSHOT.fr)).toHaveLength(26);
    expect(Object.keys(SNAPSHOT.en)).toEqual(Object.keys(SNAPSHOT.fr));
  });

  for (const locale of ["fr", "en"] as const) {
    it(`finds each of them at its path in ${locale}, word for word`, () => {
      const files: Record<Namespace, Texts> = {
        auth: localeFile(locale, "auth"),
        account: localeFile(locale, "account"),
      };
      expect(
        frozenKeyDifferences(SNAPSHOT[locale], (namespace, dotted) =>
          textAt(files[namespace], dotted),
        ),
      ).toEqual([]);
    });
  }

  it("fails on a key reworded, moved or removed (negative case)", () => {
    const snapshot = { "auth:code.sent": "Sent." };
    expect(frozenKeyDifferences(snapshot, () => "Sent!")).toEqual([
      "auth:code.sent",
    ]);
    expect(frozenKeyDifferences(snapshot, () => undefined)).toEqual([
      "auth:code.sent",
    ]);
    expect(frozenKeyDifferences(snapshot, () => "Sent.")).toEqual([]);
  });
});
