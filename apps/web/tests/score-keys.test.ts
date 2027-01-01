// SAH-T3 (docs/mvp/jalons/sah/textes.md): every score explanation code and every advice code has its text, FR and EN,
// at the path the screens read; the two languages carry the same score keys. File reading only, no browser.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  SCORE_ADVICE_CODES,
  SCORE_EXPLANATION_CODES,
} from "@influx/contracts/scoring";

type Texts = { [key: string]: Texts | string };
const LOCALES = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "src",
  "locales",
);

function load(locale: "fr" | "en", file: string): Texts {
  return JSON.parse(
    readFileSync(path.join(LOCALES, locale, `${file}.json`), "utf8"),
  ) as Texts;
}

function at(root: Texts, keys: readonly string[]): string | undefined {
  let node: Texts | string | undefined = root;
  for (const key of keys) {
    if (typeof node !== "object") return undefined;
    node = node[key];
  }
  return typeof node === "string" ? node : undefined;
}

function leaves(node: Texts | string | undefined, prefix = ""): string[] {
  if (node === undefined) return [];
  if (typeof node === "string") return [prefix];
  return Object.entries(node).flatMap(([key, child]) =>
    leaves(child, prefix === "" ? key : `${prefix}.${key}`),
  );
}

describe("SAH-T3: the score codes have their text in both languages", () => {
  for (const locale of ["fr", "en"] as const) {
    it(`${locale}: one text per explanation code`, () => {
      const search = load(locale, "creator-search");
      for (const code of SCORE_EXPLANATION_CODES) {
        const text = at(search, ["scores", "code", ...code.split(".")]);
        expect(text, code).toBeTruthy();
      }
    });
    it(`${locale}: one text per advice code`, () => {
      const profile = load(locale, "creator-profile");
      for (const code of SCORE_ADVICE_CODES) {
        const text = at(profile, ["scores", ...code.split(".")]);
        expect(text, code).toBeTruthy();
      }
    });
  }

  it("FR and EN carry the same score keys", () => {
    const pairs: [string, (t: Texts) => Texts | string | undefined][] = [
      ["creator-search", (t) => t.scores],
      ["creator-profile", (t) => t.scores],
      ["verification", (t) => (t.social as Texts).detail],
    ];
    for (const [file, pick] of pairs) {
      expect(leaves(pick(load("en", file))).sort(), file).toEqual(
        leaves(pick(load("fr", file))).sort(),
      );
    }
    const fr = load("fr", "creator-profile").preview as Texts;
    const en = load("en", "creator-profile").preview as Texts;
    expect(leaves(en).sort()).toEqual(leaves(fr).sort());
  });

  it("no reliability label says confidence (SAHU-1)", () => {
    for (const locale of ["fr", "en"] as const) {
      const scores = load(locale, "creator-search").scores as Texts;
      const block = scores.confidence as Texts;
      for (const level of ["high", "medium", "low"]) {
        expect(block[level] as string, `${locale} ${level}`).not.toMatch(
          /confiance|confidence/i,
        );
      }
    }
  });
});
