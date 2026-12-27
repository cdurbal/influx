import { describe, expect, it } from "vitest";
import corpusFile from "../fixtures/message-contact-corpus.json" with { type: "json" };
import lockFile from "../fixtures/message-contact-corpus.lock.json" with { type: "json" };
import {
  brandNameKey,
  detectMessageContacts,
  MESSAGE_CONTACT_TYPES,
  MESSAGE_DETECTOR_VERSION,
  type MessageBrandContext,
  type MessageContactFinding,
  type MessageContactType,
} from "../src/messaging/index.ts";
import { canonicalJson, sha256Hex } from "./support/sha256.ts";

// L4H-T1: the frozen corpus of the contact detector (docs/mvp/18 §6, TM7.1 to TM7.4; jalons/l4h/
// modele.md §1). Blocking thresholds of 18 §6.5: no false positive on the allow list, no regression,
// the right type on every detected positive, every positive without obfuscation found. The overall
// recall, and the recall per obfuscation, are measured and annotated on the run, never a threshold.

type Range = {
  readonly type: MessageContactType;
  readonly start: number;
  readonly end: number;
};
type CorpusCase = {
  readonly id: string;
  readonly lang: "fr" | "en";
  readonly family: string;
  readonly kind: "positive" | "negative";
  readonly text: string;
  readonly expected: readonly Range[];
  readonly obfuscation: string;
  readonly origin: string;
  readonly added_at: string;
  readonly note: string;
  readonly context?: MessageBrandContext;
};

const corpus = corpusFile as unknown as {
  readonly corpus_version: number;
  readonly cases: readonly CorpusCase[];
};
const lock = lockFile as unknown as {
  readonly corpus_version: number;
  readonly cases: Readonly<Record<string, string>>;
  readonly detected: Readonly<Record<string, readonly string[]>>;
};

const FAMILIES = [
  "email",
  "phone",
  "social_handle",
  "url",
  "messaging_link",
  "iban",
  "channel_switch",
] as const;
const OBFUSCATIONS = [
  "aucune",
  "ponctuation",
  "mots_ecrits",
  "espacement",
  "chiffres_lettres",
  "image_decrite",
  "raccourcisseur",
  "invitation",
] as const;
/** The rows of 18 §6.2: links, shorteners and third-party messaging share one. */
const ROW_OF: Readonly<Record<string, string>> = {
  email: "email",
  phone: "phone",
  social_handle: "social",
  url: "link",
  messaging_link: "link",
  iban: "iban",
  channel_switch: "switch",
};
/** The target split of 18 §6.2: positives FR, positives EN, negatives (the allow list). */
const SPLIT: Readonly<Record<string, readonly [number, number, number]>> = {
  email: [12, 10, 4],
  phone: [14, 10, 6],
  social: [10, 8, 5],
  link: [8, 6, 6],
  iban: [4, 2, 2],
  switch: [6, 4, 3],
};

/** The 22 positives of 18 §6.3 and the 12 cases of the allow list of 18 §6.4, word for word. */
const POSITIVES_6_3 = [
  "tu peux m'écrire à jean.dupont arobase gmail point com",
  "mon mail : j[dot]dupont[at]protonmail[dot]com",
  "contacte-moi chez prenom.nom (a) exemple-invalide.fr",
  "reach me at jane dot doe at outlook dot com",
  "j-doe AT company DOT co DOT uk, easier than here",
  "06 12 34 56 78",
  "06.12.34.56.78, appelle quand tu veux",
  "+33 6 12 34 56 78",
  "0 6 1 2 3 4 5 6 7 8",
  "zéro six, douze, trente-quatre, cinquante-six, soixante-dix-huit",
  "six one seven five five five zero one four seven",
  "(212) 555-0147 — call me tomorrow",
  "07700 900123",
  "+55 11 91234-5678",
  "insta : @marie_cuisine_test",
  "retrouve-moi sur IG, c'est marie underscore cuisine",
  "find me on TikTok: tiktok.com/@mariecuisinetest",
  "mon linktree : linktr.ee/mariecuisinetest",
  "tout est là 👉 bit.ly/3xYzAbTest",
  "on peut basculer sur WhatsApp ? c'est plus simple, je te donne mon numéro",
  "let's take this off-platform, I'll send you everything by email",
  "FR76 3000 6000 0112 3456 7890 189",
];
const ALLOW_LIST_6_4 = [
  "notre gamme est ici : https://www.marque-exemple.fr/collections/hiver",
  "on parle bien de la marque marque-exemple.fr, oui",
  "merci de mentionner @marqueexemple et le hashtag #MarqueExempleHiver",
  "please tag @brandexample in the caption",
  "réf. commande 0612345678",
  "SIRET 123 456 789 00012",
  "budget 2 000 € sur 3 mois, livraison 24-48 h",
  "l'audience fait 50 000 abonnés, 18-25 ans à 60 %",
  "campagne du 06/12 au 34e jour",
  "use code INFLUX2026 at checkout",
  "le format 9:16 en 1080 x 1920",
  "deliverables: 3 stories + 1 reel, due Oct 12",
];

const overlaps = (a: Range | MessageContactFinding, b: Range): boolean =>
  a.start < b.end && b.start < a.end;

type Outcome = {
  readonly item: CorpusCase;
  readonly findings: readonly MessageContactFinding[];
  /** Every expected range is met by a finding of its type. */
  readonly detected: boolean;
  /** Findings that meet an expected range under another type. */
  readonly wrongTypes: readonly MessageContactFinding[];
  readonly exactPositions: boolean;
};

function outcomeOf(item: CorpusCase): Outcome {
  const findings = detectMessageContacts(item.text, item.context);
  const detected = item.expected.every((range) =>
    findings.some(
      (found) => found.type === range.type && overlaps(found, range),
    ),
  );
  const wrongTypes = findings.filter((found) =>
    item.expected.some(
      (range) => overlaps(found, range) && found.type !== range.type,
    ),
  );
  const exactPositions =
    findings.length === item.expected.length &&
    item.expected.every((range) =>
      findings.some(
        (found) =>
          found.type === range.type &&
          found.start === range.start &&
          found.end === range.end,
      ),
    );
  return { item, findings, detected, wrongTypes, exactPositions };
}

const outcomes = corpus.cases.map(outcomeOf);
const positives = outcomes.filter(
  (outcome) => outcome.item.kind === "positive",
);
const negatives = outcomes.filter(
  (outcome) => outcome.item.kind === "negative",
);
const percent = (part: number, whole: number): string =>
  whole === 0 ? "n/a" : `${((100 * part) / whole).toFixed(1)} %`;

describe("L4H-T1 the contact detector on its frozen corpus (18 §6, TM7)", () => {
  it("the corpus holds the 120 cases of 18 §6.2, split by family, kind and language", () => {
    expect(corpus.corpus_version).toBe(1);
    expect(corpus.cases).toHaveLength(120);
    expect(new Set(corpus.cases.map((item) => item.id)).size).toBe(120);
    const counts = new Map<string, number>();
    for (const item of corpus.cases) {
      expect(FAMILIES, item.id).toContain(item.family);
      expect(OBFUSCATIONS, item.id).toContain(item.obfuscation);
      const column =
        item.kind === "negative"
          ? "negative"
          : item.lang === "fr"
            ? "positive-fr"
            : "positive-en";
      const key = `${ROW_OF[item.family] ?? "?"}:${column}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    for (const [row, [fr, en, negative]] of Object.entries(SPLIT)) {
      expect(counts.get(`${row}:positive-fr`) ?? 0, row).toBe(fr);
      expect(counts.get(`${row}:positive-en`) ?? 0, row).toBe(en);
      expect(counts.get(`${row}:negative`) ?? 0, row).toBe(negative);
    }
    for (const lang of ["fr", "en"]) {
      const share =
        corpus.cases.filter((item) => item.lang === lang).length / 120;
      expect(share, lang).toBeGreaterThanOrEqual(0.4);
    }
  });

  it("every case is synthetic, and its expected ranges are typed and inside its text", () => {
    for (const item of corpus.cases) {
      expect(item.origin, item.id).toBe("synthétique");
      expect(item.added_at, item.id).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
      if (item.kind === "negative") {
        expect(item.expected, item.id).toEqual([]);
        continue;
      }
      expect(item.expected.length, item.id).toBeGreaterThan(0);
      const type =
        item.family === "channel_switch" ? "messaging_link" : item.family;
      for (const range of item.expected) {
        expect(range.type, item.id).toBe(type);
        expect(range.start, item.id).toBeGreaterThanOrEqual(0);
        expect(range.end, item.id).toBeGreaterThan(range.start);
        expect(range.end, item.id).toBeLessThanOrEqual(item.text.length);
      }
    }
  });

  it("the corpus holds the 22 positives of 18 §6.3 and N1 to N12 of 18 §6.4", () => {
    const byText = new Map(corpus.cases.map((item) => [item.text, item]));
    for (const text of POSITIVES_6_3)
      expect(byText.get(text)?.kind, text).toBe("positive");
    for (const text of ALLOW_LIST_6_4)
      expect(byText.get(text)?.kind, text).toBe("negative");
  });

  it("the corpus is frozen: no locked case is changed or removed (cases may be added)", () => {
    expect(sha256Hex("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
    expect(sha256Hex("")).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
    expect(lock.corpus_version).toBe(corpus.corpus_version);
    const byId = new Map(corpus.cases.map((item) => [item.id, item]));
    for (const [id, fingerprint] of Object.entries(lock.cases)) {
      const item = byId.get(id);
      expect(item, `${id} was removed`).toBeDefined();
      if (item === undefined) continue;
      // The note stays outside the fingerprint: a case is re-qualified by a dated note (18 §6.1).
      const frozen = { ...item, note: undefined };
      expect(sha256Hex(canonicalJson(frozen)), `${id} was changed`).toBe(
        fingerprint,
      );
    }
    expect(Object.keys(lock.cases).length).toBeGreaterThanOrEqual(120);
    // A one-character change of a case changes its fingerprint; a note does not.
    const [first] = corpus.cases;
    if (first === undefined) throw new Error("empty corpus");
    const print = (value: object): string =>
      sha256Hex(canonicalJson({ ...value, note: undefined }));
    expect(print({ ...first, text: `${first.text} ` })).not.toBe(print(first));
    expect(print({ ...first, note: "re-qualified" })).toBe(print(first));
  });

  it("TM7.1: every detected positive is found under its type (100 %, blocking)", () => {
    const wrong = positives
      .filter((outcome) => outcome.wrongTypes.length > 0)
      .map((outcome) => outcome.item.id);
    expect(wrong).toEqual([]);
    expect(positives.some((outcome) => outcome.detected)).toBe(true);
  });

  it("TM7.2: no finding at all on the allow list (0 false positive, blocking)", () => {
    const flagged = negatives
      .filter((outcome) => outcome.findings.length > 0)
      .map((outcome) => outcome.item.id);
    expect(flagged).toEqual([]);
  });

  it("TM7.3: every case a version detected is still detected (0 regression, blocking)", () => {
    expect(Object.keys(lock.detected)).toContain(MESSAGE_DETECTOR_VERSION);
    const byId = new Map(outcomes.map((outcome) => [outcome.item.id, outcome]));
    for (const [version, ids] of Object.entries(lock.detected)) {
      const lost = ids.filter((id) => byId.get(id)?.detected !== true);
      expect(lost, version).toEqual([]);
    }
  });

  it("every positive without obfuscation is detected (100 %, blocking)", () => {
    const plain = positives.filter(
      (outcome) => outcome.item.obfuscation === "aucune",
    );
    expect(plain.length).toBeGreaterThan(0);
    expect(
      plain
        .filter((outcome) => !outcome.detected)
        .map((outcome) => outcome.item.id),
    ).toEqual([]);
  });

  it("measures the overall recall and the recall per obfuscation (18 §6.5, not a threshold)", ({
    annotate,
  }) => {
    const lines = [
      `detector ${MESSAGE_DETECTOR_VERSION}, corpus ${corpus.corpus_version}`,
      `overall recall ${percent(
        positives.filter((outcome) => outcome.detected).length,
        positives.length,
      )} (${positives.filter((outcome) => outcome.detected).length}/${positives.length})`,
      ...OBFUSCATIONS.map((obfuscation) => {
        const group = positives.filter(
          (outcome) => outcome.item.obfuscation === obfuscation,
        );
        const found = group.filter((outcome) => outcome.detected).length;
        return `recall ${obfuscation}: ${percent(found, group.length)} (${found}/${group.length})`;
      }),
      `exact positions ${percent(
        outcomes.filter((outcome) => outcome.exactPositions).length,
        outcomes.length,
      )}`,
    ];
    void annotate(lines.join("\n"), "notice");
    expect(lines[1]).toMatch(/^overall recall \d+\.\d %/u);
  });

  it("TM7.4: a finding is a type and a range, never the text, and the version is exported", () => {
    expect(MESSAGE_DETECTOR_VERSION).toMatch(/^msg-\d+$/u);
    for (const outcome of positives) {
      for (const found of outcome.findings) {
        expect(Object.keys(found).sort(), outcome.item.id).toEqual([
          "end",
          "start",
          "type",
        ]);
        expect(MESSAGE_CONTACT_TYPES, outcome.item.id).toContain(found.type);
        const matched = outcome.item.text.slice(found.start, found.end);
        expect(JSON.stringify(outcome.findings), outcome.item.id).not.toContain(
          matched,
        );
      }
    }
    expect(detectMessageContacts("")).toEqual([]);
    expect(detectMessageContacts("   ")).toEqual([]);
    expect(detectMessageContacts(null)).toEqual([]);
  });

  it("N1 to N4 are signalled without the brand, left out with it (18 §6.4)", () => {
    const fr = {
      websiteDomain: "https://www.Marque-Exemple.fr/",
      nameKey: brandNameKey("Marque Exemple"),
    };
    const en = {
      websiteDomain: "brandexample.com",
      nameKey: brandNameKey("Brand_Example"),
    };
    const [n1, n2, n3, n4] = ALLOW_LIST_6_4;
    for (const [text, brand] of [
      [n1, fr],
      [n2, fr],
      [n3, fr],
      [n4, en],
    ] as const) {
      expect(detectMessageContacts(text).length, text).toBeGreaterThan(0);
      expect(detectMessageContacts(text, brand), text).toEqual([]);
    }
    // Another brand does not exempt this one, and a hashtag is never read.
    expect(detectMessageContacts(n3, en).map((found) => found.type)).toEqual([
      "social_handle",
    ]);
    expect(detectMessageContacts("#MarqueExempleHiver")).toEqual([]);
  });

  it("ranges are in UTF-16 code units of the text as received, sorted (full-width @, emoji)", () => {
    const text = "👉 mail → ines.roux＠exemple.fr puis 06 12 34 56 78";
    const findings = detectMessageContacts(text);
    expect(
      findings.map((found) => [found.type, text.slice(found.start, found.end)]),
    ).toEqual([
      ["email", "ines.roux＠exemple.fr"],
      ["phone", "06 12 34 56 78"],
    ]);
    expect(findings[0]?.start).toBe(text.indexOf("ines"));
  });
});

/** 10 000 characters of a repeated unit: the length the door of the send accepts. */
const hostile = (unit: string): string =>
  unit.repeat(Math.ceil(10_000 / unit.length)).slice(0, 10_000);

describe("L4HT-4 the detector stays linear on runs of blanks (no quadratic retry)", () => {
  it.each([
    ["blanks then `a`", `${" ".repeat(9_999)}a`],
    ["`a dot ` repeated", hostile("a dot ")],
    ["`a @ ` repeated", hostile("a @ ")],
    ["`[at]` repeated", hostile("[at]")],
    [
      "a mix of spelled separators and runs of blanks",
      hostile("a dot   [at] b @ c . d \t underscore e\n point   (dot)  "),
    ],
  ])("reads 10 000 hostile characters in less than a second: %s", (_, text) => {
    expect(text).toHaveLength(10_000);
    const started = performance.now();
    detectMessageContacts(text);
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  it("keeps its ranges in the text as received after thousands of blanks of any kind", () => {
    const text = `${" \t\u00a0\u3000\n".repeat(1_800)}écris à ines.roux@exemple.fr ou au 06 12 34 56 78${" ".repeat(500)}`;
    const started = performance.now();
    const findings = detectMessageContacts(text);
    expect(performance.now() - started).toBeLessThan(1_000);
    expect(
      findings.map((found) => [found.type, text.slice(found.start, found.end)]),
    ).toEqual([
      ["email", "ines.roux@exemple.fr"],
      ["phone", "06 12 34 56 78"],
    ]);
    expect(findings[0]?.start).toBe(text.indexOf("ines"));
  });
});
