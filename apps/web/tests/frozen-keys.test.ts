// RUE-T1 (docs/mvp/jalons/rue/modele-secu.md §2; rue-fiche invariant 4; RU-30, D87): the 26 regulatory keys of the
// entry, the consent and the account, FR and EN, keep the value of the opening of the jalon (commit 78d36cc6), at the
// same path: a key that is renamed, moved or reworded fails here. The snapshot is read from
// tests/fixtures/frozen-keys-rue.json, never written by a test. That the text is also on the screen, unfolded, is the
// `toBeVisible` of the spec of each screen. File reading only: deterministic, no browser.
// RUI-T1 (docs/mvp/jalons/rui/modele-secu.md §2): the same for the 67 keys of the verifications (opening commit
// fe1cfe8e), tests/fixtures/frozen-keys-rui.json.
// RUF-T1 (docs/mvp/jalons/ruf/modele-secu.md §1): the same for the 16 keys of the two profiles (opening commit
// 2533fdde), tests/fixtures/frozen-keys-ruf.json.
// RUG-T1 (docs/mvp/jalons/rug/modele-secu.md §1): the same for the 8 keys of the campaigns (opening commit 70c12594),
// tests/fixtures/frozen-keys-rug.json.
// RUH-T1 (docs/mvp/jalons/ruh/modele-secu.md §1): the same for the 17 keys of the search and of the preview that the
// jalon opens with (opening commit b93716c6), tests/fixtures/frozen-keys-ruh.json; the 18 keys born in
// docs/mvp/jalons/ruh/textes.md are added to the file by the line that writes them.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const WEB_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

type Namespace =
  | "auth"
  | "account"
  | "verification"
  | "brand-profile"
  | "creator-profile"
  | "creator-search"
  | "campaign";
type Locale = "fr" | "en";
type Texts = { [key: string]: Texts | string };
type Snapshot = Record<Locale, Record<string, string>>;

function snapshotOf(jalon: "rue" | "rui" | "ruf" | "rug" | "ruh"): Snapshot {
  return JSON.parse(
    readFileSync(
      path.join(WEB_ROOT, "tests", "fixtures", `frozen-keys-${jalon}.json`),
      "utf8",
    ),
  ) as Snapshot;
}

const SNAPSHOT = snapshotOf("rue");
const RUI_SNAPSHOT = snapshotOf("rui");
const RUF_SNAPSHOT = snapshotOf("ruf");
const RUG_SNAPSHOT = snapshotOf("rug");
const RUH_SNAPSHOT = snapshotOf("ruh");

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
      const files: Record<"auth" | "account", Texts> = {
        auth: localeFile(locale, "auth"),
        account: localeFile(locale, "account"),
      };
      expect(
        frozenKeyDifferences(SNAPSHOT[locale], (namespace, dotted) =>
          textAt(files[namespace as keyof typeof files], dotted),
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

describe("RUI-T1: the regulatory keys of the verifications keep their opening value (RU-30)", () => {
  it("holds 67 keys, the same in French and in English", () => {
    expect(Object.keys(RUI_SNAPSHOT.fr)).toHaveLength(67);
    expect(Object.keys(RUI_SNAPSHOT.en)).toEqual(Object.keys(RUI_SNAPSHOT.fr));
  });

  for (const locale of ["fr", "en"] as const) {
    it(`finds each of them at its path in ${locale}, word for word`, () => {
      const files = {
        verification: localeFile(locale, "verification"),
        "brand-profile": localeFile(locale, "brand-profile"),
      };
      expect(
        frozenKeyDifferences(RUI_SNAPSHOT[locale], (namespace, dotted) =>
          textAt(files[namespace as keyof typeof files], dotted),
        ),
      ).toEqual([]);
    });
  }
});

describe("RUF-T1: the regulatory keys of the two profiles keep their opening value (RU-30)", () => {
  it("holds 16 keys, the same in French and in English", () => {
    expect(Object.keys(RUF_SNAPSHOT.fr)).toHaveLength(16);
    expect(Object.keys(RUF_SNAPSHOT.en)).toEqual(Object.keys(RUF_SNAPSHOT.fr));
  });

  for (const locale of ["fr", "en"] as const) {
    it(`finds each of them at its path in ${locale}, word for word`, () => {
      const files = {
        "creator-profile": localeFile(locale, "creator-profile"),
        "brand-profile": localeFile(locale, "brand-profile"),
        verification: localeFile(locale, "verification"),
      };
      expect(
        frozenKeyDifferences(RUF_SNAPSHOT[locale], (namespace, dotted) =>
          textAt(files[namespace as keyof typeof files], dotted),
        ),
      ).toEqual([]);
    });
  }
});

describe("RUG-T1: the regulatory keys of the campaigns keep their opening value (RU-30)", () => {
  it("holds 8 keys, the same in French and in English", () => {
    expect(Object.keys(RUG_SNAPSHOT.fr)).toHaveLength(8);
    expect(Object.keys(RUG_SNAPSHOT.en)).toEqual(Object.keys(RUG_SNAPSHOT.fr));
  });

  for (const locale of ["fr", "en"] as const) {
    it(`finds each of them at its path in ${locale}, word for word`, () => {
      const files = { campaign: localeFile(locale, "campaign") };
      expect(
        frozenKeyDifferences(RUG_SNAPSHOT[locale], (namespace, dotted) =>
          textAt(files[namespace as keyof typeof files], dotted),
        ),
      ).toEqual([]);
    });
  }
});

describe("RUH-T1: the regulatory keys of the search and of the preview keep their opening value (RU-30)", () => {
  // the 17 of the opening, then the keys born in 01 as their line writes them: S04 of E02b.1 with line 04; S22, S36,
  // S40 and S42 with line 05; S03 of E09.1 with line 06; S06 and the help of the note of E09.2 with line 07; S01, S03, S06 and S09 of E09.3 with line 08; S09 (two), S14,
  // S16 and S21 of E15.1 with line 09; « Rien n'a été envoyé. » of the block « Publier » with line 12
  it("holds the 17 keys of the opening and those written since (35), the same in French and in English", () => {
    expect(Object.keys(RUH_SNAPSHOT.fr)).toHaveLength(35);
    expect(Object.keys(RUH_SNAPSHOT.en)).toEqual(Object.keys(RUH_SNAPSHOT.fr));
  });

  for (const locale of ["fr", "en"] as const) {
    it(`finds each of them at its path in ${locale}, word for word`, () => {
      const files = {
        "creator-search": localeFile(locale, "creator-search"),
        "creator-profile": localeFile(locale, "creator-profile"),
      };
      expect(
        frozenKeyDifferences(RUH_SNAPSHOT[locale], (namespace, dotted) =>
          textAt(files[namespace as keyof typeof files], dotted),
        ),
      ).toEqual([]);
    });
  }
});
