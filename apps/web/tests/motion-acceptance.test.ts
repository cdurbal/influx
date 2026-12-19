// RUL-T7 (jalon RUL, line 04; docs/mvp/22-refonte-ux-ui/04-animations.md §3 and §5), the static half, without a browser:
// AN-2, every line of the catalogue is proved by a case that exists under its title, or says why no element carries it;
// AN-4, no transition of the connected spaces bears on `all`, `height` or `max-height`, in a class or in a sheet.
// File reading only: deterministic, run by `pnpm test`.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  MOTION_CATALOGUE,
  type MotionLine,
} from "../e2e/support/motion-catalogue";

const WEB_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const E2E = path.join(WEB_ROOT, "e2e");
const REPOSITORY = path.resolve(WEB_ROOT, "..", "..");

/** The lines whose proof is missing: a case title absent from its spec, an empty list, a reason that says nothing. */
function missingProofs(
  catalogue: readonly MotionLine[],
  sourceOf: (spec: string) => string,
): string[] {
  const missing: string[] = [];
  for (const { line, proofs } of catalogue) {
    if (proofs.length === 0) missing.push(`line ${line}: no proof`);
    for (const proof of proofs) {
      if (proof.kind === "none") {
        if (proof.why.trim().length < 40) {
          missing.push(`line ${line}: no reason`);
        }
        continue;
      }
      const titles = [
        ...sourceOf(proof.spec).matchAll(/test\(\s*[`"]([^`"]+)/g),
      ]
        .map((match) => match[1] ?? "")
        // `${AN2_…}` of a title written from the catalogue's own constants stands for its value.
        .join("\n");
      if (!titles.includes(proof.title)) {
        missing.push(`line ${line}: « ${proof.title} » not in ${proof.spec}`);
      }
    }
  }
  return missing;
}

/** The titles of a spec as it is served: the constants of the catalogue written out. */
function specSource(spec: string): string {
  const source = readFileSync(path.join(E2E, spec), "utf8");
  return source
    .replaceAll("${AN2_NETWORK_AND_GAUGE}", "RUL-T7, AN-2 lines 25, 26 and 27")
    .replaceAll("${AN2_FRESH_ROW}", "RUL-T7, AN-2 line 18");
}

describe("the catalogue of the motions, line by line (RUL-T7, AN-2)", () => {
  it("holds the 33 lines of 04 §3, once each and in order", () => {
    expect(MOTION_CATALOGUE.map(({ line }) => line)).toEqual(
      Array.from({ length: 33 }, (_, index) => index + 1),
    );
  });

  it("proves every line by a case that exists under its title, or says why no element carries it", () => {
    expect(missingProofs(MOTION_CATALOGUE, specSource)).toEqual([]);
  });

  it("fails on a case that was renamed or removed, and on a line left without a proof", () => {
    const renamed: MotionLine[] = [
      {
        line: 1,
        element: "x",
        proofs: [
          { kind: "case", spec: "state-board.spec.ts", title: "RUB-AN2 99:" },
        ],
      },
      { line: 2, element: "y", proofs: [] },
      {
        line: 3,
        element: "z",
        proofs: [{ kind: "none", why: "because" }],
      },
    ];
    expect(missingProofs(renamed, specSource)).toEqual([
      "line 1: « RUB-AN2 99: » not in state-board.spec.ts",
      "line 2: no proof",
      "line 3: no reason",
    ]);
  });

  it("keeps the lines without an element to the two the catalogue itself calls without object since D100", () => {
    const without = MOTION_CATALOGUE.filter(({ proofs }) =>
      proofs.some((proof) => proof.kind === "none"),
    ).map(({ line }) => line);
    expect(without).toEqual([26, 28]);
  });
});

/** The files of a directory, by extension, below it. */
function filesBelow(
  directory: string,
  extensions: readonly string[],
): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return entry.name === "node_modules" || entry.name === ".next"
        ? []
        : filesBelow(entryPath, extensions);
    }
    return extensions.some((extension) => entry.name.endsWith(extension))
      ? [entryPath]
      : [];
  });
}

/** A source without its comments: the rule is written there, in words, as often as it is broken in code. */
function withoutComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

/**
 * The transitions of a source that bear on `all`, `height` or `max-height`: the classes of Tailwind (`transition-all`,
 * `transition-[height]`, `transition-[max-height,…]`, under any variant) and the declarations of a sheet.
 */
function forbiddenTransitions(source: string): string[] {
  const code = withoutComments(source);
  return [
    ...code.matchAll(/\btransition-all\b/g),
    ...code.matchAll(
      /\btransition-\[[^\]\s]*\b(?:all|height|max-height)\b[^\]\s]*\]/g,
    ),
    ...code.matchAll(
      /\btransition(?:-property)?\s*:[^;{}]*\b(?:all|height|max-height)\b/g,
    ),
  ].map((match) => match[0]);
}

describe("no transition on `all`, `height` or `max-height` (RUL-T7, AN-4)", () => {
  const SOURCES = [
    path.join(REPOSITORY, "apps", "web", "src"),
    path.join(REPOSITORY, "apps", "backoffice", "src"),
    path.join(REPOSITORY, "packages", "ui", "src"),
  ];

  it("reads the classes and the sheets of both fronts and of the shared package", () => {
    const files = SOURCES.flatMap((directory) =>
      filesBelow(directory, [".ts", ".tsx", ".css"]),
    );
    expect(files.length).toBeGreaterThan(400);
    expect(files.some((file) => file.endsWith("tokens.css"))).toBe(true);
    const found = files.flatMap((file) =>
      forbiddenTransitions(readFileSync(file, "utf8")).map(
        (line) => `${path.relative(REPOSITORY, file)}: ${line}`,
      ),
    );
    expect(found).toEqual([]);
  });

  it("sees a transition on `all`, on a height and on a max-height, in a class and in a sheet, and not a word in a comment", () => {
    expect(
      forbiddenTransitions('const a = "transition-all duration-150";'),
    ).toEqual(["transition-all"]);
    expect(
      forbiddenTransitions('const a = "motion-safe:transition-[height]";'),
    ).toEqual(["transition-[height]"]);
    expect(
      forbiddenTransitions('const a = "transition-[opacity,max-height]";'),
    ).toEqual(["transition-[opacity,max-height]"]);
    expect(forbiddenTransitions(".a { transition: all 120ms ease; }")).toEqual([
      "transition: all",
    ]);
    expect(
      forbiddenTransitions(".a { transition-property: opacity, height; }"),
    ).toEqual(["transition-property: opacity, height"]);
    expect(
      forbiddenTransitions(
        '// never `transition-all`\n/* transition: all */\nconst a = "transition-[width]";',
      ),
    ).toEqual([]);
  });
});
