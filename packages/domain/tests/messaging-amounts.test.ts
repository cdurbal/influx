import { describe, expect, it } from "vitest";
import corpusFile from "../fixtures/message-amount-corpus.json" with { type: "json" };
import {
  AMOUNT_INTEGER_DIGITS_MAX,
  AMOUNT_ISO_CURRENCIES,
  AMOUNT_PATTERN,
  AMOUNT_RULE_VERSION,
  AMOUNT_TOKEN_LIMIT,
  extractAmounts,
} from "../src/messaging/index.ts";

// L4J-T3, the unit half: the amount rule amt-1 (12 RG162, RG166, CA90; jalons/l4j/modele.md §5) on its shared
// corpus. apps/api/db-tests/l4j-private-amount.test.ts plays the same corpus on messaging.extract_amounts() and
// compares the two sides on generated texts.

type CorpusCase = {
  readonly id: string;
  readonly lang: "fr" | "en";
  readonly family: string;
  readonly text: string;
  readonly expected: readonly string[];
  readonly note: string;
};

const corpus = corpusFile as unknown as {
  readonly rule_version: string;
  readonly cases: readonly CorpusCase[];
};

const FAMILIES = [
  "ca90",
  "separator",
  "decimal",
  "thousand",
  "prefix",
  "marker",
  "word",
  "nothing",
  "limit",
  "boundary",
  "several",
] as const;

const TOKEN = /^[A-Z]{3}:(0|[1-9][0-9]{0,14})(\.[0-9]?[1-9])?$/;

function textOf(id: string): string {
  const found = corpus.cases.find((entry) => entry.id === id);
  if (!found) throw new Error(`no corpus case ${id}`);
  return found.text;
}

describe("L4J-T3 the amount rule amt-1 on its shared corpus (12 RG162, RG166, CA90)", () => {
  it.each(corpus.cases.map((entry) => [entry.id, entry] as const))(
    "%s gives its expected tokens",
    (_id, entry) => {
      expect(extractAmounts(entry.text)).toEqual(entry.expected);
    },
  );

  it("the corpus is of amt-1, its ids distinct, every family and both languages present", () => {
    expect(corpus.rule_version).toBe(AMOUNT_RULE_VERSION);
    expect(AMOUNT_RULE_VERSION).toBe("amt-1");
    const ids = corpus.cases.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(
      [...new Set(corpus.cases.map((entry) => entry.family))].sort(),
    ).toEqual([...FAMILIES].sort());
    expect(new Set(corpus.cases.map((entry) => entry.lang))).toEqual(
      new Set(["fr", "en"]),
    );
    for (const entry of corpus.cases) {
      for (const token of entry.expected) expect(token).toMatch(TOKEN);
      expect(entry.expected.length).toBeLessThanOrEqual(AMOUNT_TOKEN_LIMIT);
    }
  });

  it("12 CA90: « 4 550 € » and « 4550 EUR » are one token; rounded, in words or without a currency, none is", () => {
    const creator = extractAmounts(textOf("A01"));
    const agent = extractAmounts(textOf("A02"));
    expect(creator).toEqual(["EUR:4550"]);
    expect(agent).toEqual(creator);
    for (const id of ["A03", "A04", "A05", "A06", "A07", "A08"]) {
      expect(extractAmounts(textOf(id))).toEqual(creator);
    }
    expect(extractAmounts(textOf("H03"))).not.toContain("EUR:4550");
    expect(extractAmounts(textOf("H01"))).toEqual([]);
    expect(extractAmounts(textOf("H02"))).toEqual([]);
  });

  it("every code of reference.currencies is a marker in capitals, before or after; lowercase only for four", () => {
    expect(AMOUNT_ISO_CURRENCIES).toHaveLength(155);
    expect(new Set(AMOUNT_ISO_CURRENCIES).size).toBe(155);
    for (const code of AMOUNT_ISO_CURRENCIES) {
      expect(code).toMatch(/^[A-Z]{3}$/);
      expect(extractAmounts(`7 ${code}`)).toEqual([`${code}:7`]);
      expect(extractAmounts(`${code} 7`)).toEqual([`${code}:7`]);
    }
    const lowercase = AMOUNT_ISO_CURRENCIES.filter(
      (code) => extractAmounts(`7 ${code.toLowerCase()}`).length > 0,
    );
    expect(lowercase.sort()).toEqual(["CHF", "EUR", "GBP", "USD"]);
  });

  it("a token is a currency and a number, never the text; nothing for an empty text", () => {
    expect(extractAmounts(null)).toEqual([]);
    expect(extractAmounts(undefined)).toEqual([]);
    expect(extractAmounts("")).toEqual([]);
    expect(extractAmounts("Contactez-moi : 4 550 € pour Lyon")).toEqual([
      "EUR:4550",
    ]);
    expect(AMOUNT_INTEGER_DIGITS_MAX).toBe(12);
  });

  it("the pattern is written for both engines: \\uXXXX outside printable ASCII, no \\d, no back-reference, no lazy quantifier", () => {
    expect(AMOUNT_PATTERN).toMatch(/^[\x20-\x7e]+$/);
    expect(AMOUNT_PATTERN).not.toMatch(/\\d|\\[1-9]|\?\?|\*\?|\+\?|\}\?/);
  });

  it("stays linear on long runs of digits and groups, and finds nothing in them", () => {
    expect(extractAmounts(`${"9".repeat(20000)} €`)).toEqual([]);
    expect(extractAmounts(`${"123 ".repeat(5000)}€`)).toEqual([]);
    expect(extractAmounts(`${"1 ".repeat(10000)}`)).toEqual([]);
  });
});
