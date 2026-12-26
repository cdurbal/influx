// Guard tests of apps/web (docs/landing-page/01-architecture.md §9.3, docs/mvp/02 §13.1, 18 §5).
// File reading only: deterministic, no browser, no network. Shared detectors live in
// @influx/test-kit (docs/mvp/18-plan-de-test-mvp.md §5, docs/mvp/21 §4 J1-E).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  BROWSER_RELAY_CLIENT_FILE,
  findBrowserRelayClientMismatches,
  findClassListConflicts,
  findMatches as findMatchesIn,
  findDynamicSegmentViolations,
  findNetworkOrStorageUse,
  findNonLiteralSlugs,
  findPagesRouterDirectories,
  findPlatformExportViolations,
  findPlatformFileCopies,
  findPrimitiveBaseClassConflicts,
  findRelayContentViolations,
  findRelayFingerprintMismatches,
  findRelayImporterViolations,
  findRouteFileViolations,
  findVitrineSnapshotChanges,
  findPhotoEffectUse,
  PLATFORM_EXPORTS,
  WEB_STRUCTURAL_SEGMENTS,
  PLATFORM_NETWORK_FILES,
  HARD_CODED_COLOR_PATTERN,
  HARD_CODED_LENGTH_PATTERN,
  isValidUtf8,
  listFiles,
  relativePath,
  BO_TOKEN_MARKER,
  effectiveTokens,
  findAliasClosureGaps,
  findKeoActivationViolations,
  findMemberGroupMismatches,
  findPortalUse,
  findCatalogueProblems,
  findLocaleKeyGaps,
  findSharedCatalogueProblems,
  findStateBoardViolations,
  findStateTransforms,
  findTransitionalCopies,
  findUnreadLocaleKeys,
  localeLeaves,
  readKeySources,
  findVitrineImportsUnder,
  findVitrineTokenUse,
  tokenScopes,
  findCharterFileCopies,
  findTokensImportViolations,
  findFontViolations,
  findForbiddenClassPairs,
  findRoleColorUse,
  findSessionReadViolations,
  findKeoBlocksOutside,
  findKeoBlockViolations,
  findTokenPairFailures,
  findDocumentSmoothing,
  findFluidKeoTypography,
  findKeoTrapViolations,
  findTokenUseOutside,
  fluidTypographyClasses,
  hueGap,
  keoBlocks,
  DANGER_RED_TOKENS,
  OPAQUE_TOKEN_VALUE,
  TRANSLUCENT_RED_CLASS,
  withMixOver,
  type Charter,
} from "@influx/test-kit/guards";
import {
  CONTRAST_MATRIX,
  DANGER_PAIRS,
  FORBIDDEN_CLASS_PAIRS,
  GLOW_PEAK,
  GLOW_PEAK_PAIRS,
  KEO_COLOR_MIX,
  KEO_HERO_ROLES,
  KEO_INHERITS,
  KEO_RETARGETED,
  PHOTO_EFFECT_READERS,
  PHOTO_SCRIM,
  PHOTO_SCRIM_PAIRS,
  PHOTO_SCRIM_SOFT,
  PHOTO_SCRIM_STRONG,
  PHOTO_WORST,
  ROLE_COLOR_COMPONENTS,
  SHARED_CATALOGUE,
  SUCCESS_MIN_HUE_GAP,
  VITRINE_ONLY,
  VITRINE_TOKEN_MARKERS,
} from "@influx/test-kit/charter-data";
import { MEMBER_PAGE_SLUGS } from "@/lib/member-paths";
import {
  CATALOGUE_DIRECTORY,
  CATALOGUE_MODULES,
  DUPLICATE_NAMES,
  PINNED_KEYS,
  TRANSITIONAL_COPIES,
  UNCALLED_MODULES,
  VALUE_KEY_GROUPS,
} from "./catalogue-data";
import { findModuleState, findRouterImports } from "./link-guards";
import { describe, expect, it } from "vitest";

const WEB_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

/** apps/web serves its public health route (EC-22) and the social OAuth callback route (SAB-06) beside the relay. */
const WEB_ROUTES = {
  healthRoute: true,
  socialOAuthCallbackRoute: true,
} as const;
const SRC = path.join(WEB_ROOT, "src");
/** packages/ui: the tokens and the fonts of both fronts live there (arbitration PL-07, PL-08). */
const BACKOFFICE_ROOT = path.resolve(WEB_ROOT, "..", "backoffice");
const UI_ROOT = path.resolve(WEB_ROOT, "..", "..", "packages", "ui");
const UI_SRC = path.join(UI_ROOT, "src");
const TOKENS_FILE = path.join(UI_SRC, "styles", "tokens.css");
const GLOBALS = "src/app/globals.css";
/** packages/web-platform: the relay, its browser client, the collector and the marker (PL-07, PL-09). */
const PLATFORM_ROOT = path.resolve(
  WEB_ROOT,
  "..",
  "..",
  "packages",
  "web-platform",
);
const PLATFORM_SRC = path.join(PLATFORM_ROOT, "src");

function relative(file: string): string {
  return relativePath(WEB_ROOT, file);
}

/** Scope of G1 to G3: every source file of the landing page (docs/landing-page/01-architecture.md §9.3) */
const SCOPED_FILES = listFiles(SRC).filter((file) =>
  /\.(ts|tsx|json|css)$/.test(file),
);

function findMatches(pattern: RegExp, files: readonly string[]): string[] {
  return findMatchesIn(pattern, files, WEB_ROOT);
}

// Tightened at J9 commit 5 (02 §13.1, 18 §5 G1): a mailto: or tel: link is a way out of the
// platform. Allowed only in the legal pages and the public contact page, each file named here,
// never a folder. Empty today: the legal texts come from apps/api without links (EC-62), and no
// contact page exists yet.
const G1_ALLOWED_FILES: readonly string[] = [];

describe("G1 tightened: no mailto or tel outside named legal and contact files (18 §5 G1)", () => {
  it("finds no mailto: or tel: outside the allowlist", () => {
    const files = SCOPED_FILES.filter(
      (file) => !G1_ALLOWED_FILES.includes(relative(file)),
    );
    expect(findMatches(/mailto:|\btel:/, files)).toEqual([]);
  });

  it("names existing files only, never a folder", () => {
    for (const file of G1_ALLOWED_FILES) {
      expect(file).toMatch(/^src\/.+\.(tsx?|json)$/);
      expect(existsSync(path.join(WEB_ROOT, file)), file).toBe(true);
    }
  });
});

// G2 lifted at J9 commit 4, in the commit of its three replacements (18 §5, EC-J9-1): this
// tightened guard (a), the CSP tested on the production build (b, e2e/security-headers.spec.ts,
// T10.6), and the ESLint ban of `fetch` outside src/server/api-client.ts (c, J1), in
// packages/web-platform since PL-09.
describe("G2 replaced: no literal URL outside src/config/ and src/locales/ (18 §5 G2 a)", () => {
  const URL_ALLOWED_DIRS = ["config", "locales"].map(
    (dir) => path.join(SRC, dir) + path.sep,
  );

  it("finds no http(s):// or ws(s):// URL anywhere else in src/", () => {
    const files = SCOPED_FILES.filter(
      (file) => !URL_ALLOWED_DIRS.some((dir) => file.startsWith(dir)),
    );
    expect(files.length).toBeGreaterThan(0);
    expect(findMatches(/\b(?:https?|wss?):\/\//, files)).toEqual([]);
  });
});

describe("G3: no hard-coded color or length outside the token files (CA22)", () => {
  const TOKEN_FILES = new Set(["src/styles/image-sizes.ts"]);
  const files = SCOPED_FILES.filter((file) => !TOKEN_FILES.has(relative(file)));

  it("finds no hexadecimal color or color function", () => {
    expect(findMatches(HARD_CODED_COLOR_PATTERN, files)).toEqual([]);
  });

  it("finds no literal length (px, rem, em, vh, vw, ch)", () => {
    expect(findMatches(HARD_CODED_LENGTH_PATTERN, files)).toEqual([]);
  });

  it("keeps tokens.css valid UTF-8", () => {
    expect(isValidUtf8(TOKENS_FILE)).toBe(true);
  });

  it("finds no hexadecimal color or literal length in the files of packages/ui beside its tokens", () => {
    const uiFiles = listFiles(UI_SRC).filter(
      (file) => /.(ts|tsx|json|css)$/.test(file) && file !== TOKENS_FILE,
    );
    expect(uiFiles.length).toBeGreaterThan(0);
    for (const pattern of [
      HARD_CODED_COLOR_PATTERN,
      HARD_CODED_LENGTH_PATTERN,
    ]) {
      expect(findMatchesIn(pattern, uiFiles, UI_ROOT)).toEqual([]);
    }
  });

  it("finds no hexadecimal color, literal length, literal URL or mailto in packages/web-platform (G1 to G3, PL-09)", () => {
    const platformFiles = listFiles(PLATFORM_SRC).filter((file) =>
      /\.(ts|tsx|json|css)$/.test(file),
    );
    expect(platformFiles.length).toBeGreaterThan(5);
    for (const pattern of [
      HARD_CODED_COLOR_PATTERN,
      HARD_CODED_LENGTH_PATTERN,
      /\b(?:https?|wss?):\/\//,
      /mailto:|\btel:/,
    ]) {
      expect(findMatchesIn(pattern, platformFiles, PLATFORM_ROOT)).toEqual([]);
    }
  });

  it("keeps a single tokens file, in packages/ui, marked with its D6 and D73 status", () => {
    const cssFiles = listFiles(SRC)
      .filter((file) => file.endsWith(".css"))
      .map(relative);
    expect(cssFiles.sort()).toEqual([GLOBALS]);
    expect(
      listFiles(UI_SRC)
        .filter((file) => file.endsWith(".css"))
        .map((file) => relativePath(UI_ROOT, file)),
    ).toEqual(["src/styles/tokens.css"]);
    expect(findCharterFileCopies(WEB_ROOT)).toEqual([]);
    expect(findTokensImportViolations(WEB_ROOT, [GLOBALS])).toEqual([]);
    const tokens = readFileSync(TOKENS_FILE, "utf8");
    expect(tokens.slice(0, 400)).toContain("D6 tranchée");
    expect(tokens.slice(0, 400)).toContain("D73");
    expect(
      readFileSync(path.join(SRC, "app", "globals.css"), "utf8"),
    ).not.toMatch(/--color-[\w-]+\s*:/);
  });
});

/** The tokens.css with one more declaration at the end of its KEO block, where it wins (negative cases). */
function withKeoDeclaration(css: string, declaration: string): string {
  const lastDeclaration = "    --radius-card: 1rem;\n";
  expect(css).toContain(lastDeclaration);
  return css.replace(lastDeclaration, `${lastDeclaration}    ${declaration}\n`);
}

const CHARTERS = ["vitrine", "keo"] as const;

describe("G3b: the red of danger is opaque and shared by both fronts and both charters (zone-de-danger fiche §5, D73)", () => {
  const tokens = readFileSync(TOKENS_FILE, "utf8");
  // Read per charter, aliases followed: tokenValue reads the first occurrence, the vitrine, and
  // would leave the KEO block unchecked.
  const value = (css: string, charter: Charter, name: string): string =>
    effectiveTokens(css, charter).get(name) ?? "";

  for (const charter of CHARTERS) {
    it(`gives every danger token a 6-digit hex, transparent or var() value (${charter})`, () => {
      for (const name of DANGER_RED_TOKENS) {
        expect(value(tokens, charter, name), name).toMatch(OPAQUE_TOKEN_VALUE);
      }
    });

    it(`has the same values as the other front, which imports the same file (${charter})`, () => {
      expect(findTokensImportViolations(BACKOFFICE_ROOT, [GLOBALS])).toEqual(
        [],
      );
      expect(findCharterFileCopies(BACKOFFICE_ROOT)).toEqual([]);
      for (const name of DANGER_RED_TOKENS) {
        expect(value(tokens, charter, name), name).toMatch(OPAQUE_TOKEN_VALUE);
      }
    });

    it(`keeps the contrast ratios of §5, recomputed from the file (${charter})`, () => {
      expect(
        findTokenPairFailures(effectiveTokens(tokens, charter), DANGER_PAIRS),
      ).toEqual([]);
    });
  }

  it("keeps the same red under KEO as in the vitrine (KEO_INHERITS), the text on it excepted", () => {
    for (const name of DANGER_RED_TOKENS) {
      if (name === "--color-text-on-danger") continue;
      expect(value(tokens, "keo", name), name).toBe(
        value(tokens, "vitrine", name),
      );
    }
  });

  it("fails on a KEO red that is too weak, while the vitrine still passes (negative case)", () => {
    const weak = withKeoDeclaration(
      tokens,
      "--color-feedback-error-text: #7a1f1f;",
    );
    expect(
      findTokenPairFailures(effectiveTokens(weak, "keo"), DANGER_PAIRS),
    ).not.toEqual([]);
    expect(
      findTokenPairFailures(effectiveTokens(weak, "vitrine"), DANGER_PAIRS),
    ).toEqual([]);
  });

  it("tints no red with an opacity modifier or a color function", () => {
    expect(findMatches(TRANSLUCENT_RED_CLASS, SCOPED_FILES)).toEqual([]);
  });
});

// G3c (D73, 02 §21.3, 18 §5.1): one KEO block, in tokens.css; every color redefined, inherited
// (KEO_INHERITS) or vitrine-only (VITRINE_ONLY); no value that is not opaque; the aliases closed.
describe("G3c: the KEO block is unique, complete, opaque and closes its aliases (02 §21.3)", () => {
  const tokens = readFileSync(TOKENS_FILE, "utf8");
  const lists = { inherits: KEO_INHERITS, vitrineOnly: VITRINE_ONLY } as const;

  it("holds exactly one KEO block, inside @layer base, in tokens.css and in no other sheet", () => {
    expect(keoBlocks(tokens)).toHaveLength(1);
    expect(tokens).toMatch(/@layer base\s*\{\s*\[data-theme="keo"\]\s*\{/);
    const sheets = [...listFiles(SRC), ...listFiles(UI_SRC)].filter((file) =>
      file.endsWith(".css"),
    );
    expect(sheets).toContain(TOKENS_FILE);
    expect(findKeoBlocksOutside(sheets, TOKENS_FILE, WEB_ROOT)).toEqual([]);
  });

  it("declares declared names only, opaque, and accounts for every --color-*", () => {
    expect(findKeoBlockViolations(tokens, lists)).toEqual([]);
  });

  it("redeclares every alias whose target KEO redefines (the browser resolves aliases on :root)", () => {
    expect(findAliasClosureGaps(tokens, VITRINE_ONLY, KEO_RETARGETED)).toEqual(
      [],
    );
  });

  it("fails on an alias left on its vitrine value, a translucent color and a forgotten color (negative cases)", () => {
    const forgotten = tokens.replace(
      "    --color-text-on-danger: var(--color-text-primary);\n",
      "",
    );
    expect(forgotten).not.toBe(tokens);
    expect(
      findAliasClosureGaps(forgotten, VITRINE_ONLY, KEO_RETARGETED),
    ).toEqual([
      "--color-text-on-danger: alias of --color-text-primary, redefined in the KEO block, " +
        "but not redeclared there (it would keep its vitrine value)",
    ]);
    expect(
      findKeoBlockViolations(
        withKeoDeclaration(
          tokens,
          "--color-brand-primary: rgba(29, 214, 138, 0.14);",
        ),
        lists,
      ),
    ).toEqual([
      '--color-brand-primary: "rgba(29, 214, 138, 0.14)" is not an opaque value',
    ]);
    expect(
      findKeoBlockViolations(tokens, {
        inherits: KEO_INHERITS.filter((name) => name !== "--color-data-3"),
        vitrineOnly: VITRINE_ONLY,
      }),
    ).toEqual([
      "--color-data-3: neither redefined in the KEO block, nor in KEO_INHERITS, nor in VITRINE_ONLY",
    ]);
  });
});

// The guards of the RK milestone on the sources (D75; 02 §21.3 point 3; 18 §5.1, TK7.1, TK7.3, TK7.5).
// A case that the code before the milestone fails is an `it.fails` named after the commit that frees
// it (RK-n); that commit turns it into a plain `it`. G3i (b) and TK7.2 read the build (RK-3, RK-5).
describe("G3i (a), TK7.3 and TK7.5: no inscribed KEO token, no fluid size, no smoothing on the document", () => {
  const tokens = readFileSync(TOKENS_FILE, "utf8");

  it("redefines no token of a namespace that Tailwind inscribes, color-mix in the tokens of RK-A only (G3i a)", () => {
    expect(findKeoTrapViolations(tokens, KEO_COLOR_MIX)).toEqual([]);
  });

  // RUA-T2 (RU-04, D88): the four effects on a photo, valued in the KEO block alone, exact share, exact base.
  it("fails on a scrim at 80 %, a green scrim, a scrim valued in @theme and an alpha color in an --effect-* (G3i a, negative cases)", () => {
    expect(
      findKeoTrapViolations(
        withKeoDeclaration(
          tokens,
          "--effect-photo-scrim: color-mix(in srgb, var(--color-surface-page) 80%, transparent);",
        ),
        KEO_COLOR_MIX,
      ),
    ).toEqual(["--effect-photo-scrim: 80% instead of the 75% allowed"]);
    expect(
      findKeoTrapViolations(
        withKeoDeclaration(
          tokens,
          "--effect-photo-scrim: color-mix(in srgb, var(--color-brand-primary) 75%, transparent);",
        ),
        KEO_COLOR_MIX,
      ),
    ).toEqual([
      '--effect-photo-scrim: "color-mix(in srgb, var(--color-brand-primary) 75%, transparent)" is not the page surface mixed with transparency',
    ]);
    expect(
      findKeoTrapViolations(
        tokens.replace(
          "--effect-photo-scrim-soft: transparent;",
          "--effect-photo-scrim-soft: color-mix(in srgb, var(--color-surface-page) 50%, transparent);",
        ),
        KEO_COLOR_MIX,
      ),
    ).toEqual([
      '--effect-photo-scrim-soft: "color-mix(in srgb, var(--color-surface-page) 50%, transparent)" outside the tokens of RK-A (not in the KEO block)',
    ]);
    expect(
      findKeoTrapViolations(
        withKeoDeclaration(
          tokens,
          "--effect-photo-shadow: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.5));",
        ),
        KEO_COLOR_MIX,
      ),
    ).toEqual([
      '--effect-photo-shadow: "drop-shadow(0 1px 2px rgba(0, 0, 0, 0.5))" holds an alpha color, a color-mix over transparency replaces it',
    ]);
  });

  it("lets no fluid size nor letter-spacing through to KEO (TK7.3)", () => {
    expect(findFluidKeoTypography(tokens)).toEqual([]);
  });

  it("declares no font smoothing on :root, html or body (TK7.5)", () => {
    const sheets = [TOKENS_FILE, path.join(SRC, "app", "globals.css")];
    expect(
      sheets.flatMap((sheet) =>
        findDocumentSmoothing(readFileSync(sheet, "utf8")),
      ),
    ).toEqual([]);
  });

  it("paints badge-error-bg on the error badge alone, never a notice (TK7.5, D72)", () => {
    expect(
      findTokenUseOutside(WEB_ROOT, "badge-error-bg", [
        "src/components/member/ui/status-badge-classes.ts",
      ]),
    ).toEqual([]);
  });
});

// G3d (D73, 18 §5.1, 20 §11.4): the matrix of contrasts per charter and the hue gap of the success.
// The pairs, the floors and SUCCESS_MIN_HUE_GAP are data (@influx/test-kit/charter-data): the guard
// computes, it decides nothing. What it does not see (a usage not listed) is left to axe and TD3.
describe("G3d: contrasts and success hue, per charter (20 §11.3, §11.4)", () => {
  const tokens = readFileSync(TOKENS_FILE, "utf8");

  for (const charter of CHARTERS) {
    it(`holds every pair of the ${charter} matrix at its floor`, () => {
      expect(CONTRAST_MATRIX[charter].length).toBeGreaterThan(30);
      expect(
        findTokenPairFailures(
          effectiveTokens(tokens, charter),
          CONTRAST_MATRIX[charter],
        ),
      ).toEqual([]);
    });
  }

  it("holds the texts and the field border at the peak of the header glow, about #0d291d (RK-9)", () => {
    const keo = effectiveTokens(tokens, "keo");
    const withPeak = withMixOver(
      keo,
      "--background-image-header-glow",
      "--color-surface-page",
      GLOW_PEAK,
    );
    expect(withPeak.get(GLOW_PEAK)).toBe("#0d291d");
    expect(findTokenPairFailures(withPeak, GLOW_PEAK_PAIRS)).toEqual([]);
    // A glow past the 15 % ceiling sinks the tertiary text and the error red: the pairs see it.
    const strong = withMixOver(
      effectiveTokens(
        withKeoDeclaration(
          tokens,
          "--background-image-header-glow: radial-gradient(ellipse 50% 16rem at 50% 0%, color-mix(in srgb, var(--color-brand-primary) 45%, transparent), transparent);",
        ),
        "keo",
      ),
      "--background-image-header-glow",
      "--color-surface-page",
      GLOW_PEAK,
    );
    expect(findTokenPairFailures(strong, GLOW_PEAK_PAIRS)).not.toEqual([]);
  });

  // RUA-T2 (RU-04, D88): the text of a badge or a counter on the scrims of 82 and 75 %, over the
  // lightest photo. Changed for the tester review F3 of D129: the glyph of a network chip, on the soft
  // scrim, carries information, so the soft scrim (raised from 45 to 50 %) is held at 3:1 too.
  it("holds the primary text on the scrims of 82 and 75 % and a glyph on the one of 50 %, laid over a white photo (RU-04)", () => {
    const scrimsOver = (css: string) =>
      withMixOver(
        withMixOver(
          withMixOver(
            effectiveTokens(css, "keo"),
            "--effect-photo-scrim-strong",
            PHOTO_WORST,
            PHOTO_SCRIM_STRONG,
          ),
          "--effect-photo-scrim",
          PHOTO_WORST,
          PHOTO_SCRIM,
        ),
        "--effect-photo-scrim-soft",
        PHOTO_WORST,
        PHOTO_SCRIM_SOFT,
      );
    expect(
      findTokenPairFailures(scrimsOver(tokens), PHOTO_SCRIM_PAIRS),
    ).toEqual([]);
    // A scrim down to 45 % no longer carries the text: the pairs see it (negative case).
    expect(
      findTokenPairFailures(
        scrimsOver(
          withKeoDeclaration(
            tokens,
            "--effect-photo-scrim-strong: color-mix(in srgb, var(--color-surface-page) 45%, transparent);",
          ),
        ),
        PHOTO_SCRIM_PAIRS,
      ),
    ).not.toEqual([]);
    // The soft scrim back at 45 % leaves the glyph at 2.90:1, under 3:1 (negative case).
    expect(
      findTokenPairFailures(
        scrimsOver(
          withKeoDeclaration(
            tokens,
            "--effect-photo-scrim-soft: color-mix(in srgb, var(--color-surface-page) 45%, transparent);",
          ),
        ),
        PHOTO_SCRIM_PAIRS,
      ),
    ).toEqual([
      "--color-text-primary (#f4f6f5) / --derived-photo-scrim-soft (#919191): contrast 2.90 under 3",
    ]);
  });

  it("gives the success its own color per charter, 20 degrees or more from the action", () => {
    const keo = effectiveTokens(tokens, "keo");
    const vitrine = effectiveTokens(tokens, "vitrine");
    expect(keo.get("--color-feedback-success-text")).toBe("#3ccfcf");
    expect(vitrine.get("--color-feedback-success-text")).toBe("#3ccfcf");
    for (const tokenSet of [keo, vitrine]) {
      expect(
        hueGap(
          tokenSet.get("--color-feedback-success-text") ?? "",
          tokenSet.get("--color-action-primary-bg") ?? "",
        ),
      ).toBeGreaterThanOrEqual(SUCCESS_MIN_HUE_GAP);
    }
  });

  it("fails on a KEO success too close to the green and on a KEO surface that sinks a text (negative cases)", () => {
    const failures = findTokenPairFailures(
      effectiveTokens(
        withKeoDeclaration(
          withKeoDeclaration(tokens, "--color-feedback-success-text: #4ade80;"),
          "--color-surface-card: #3a3a3a;",
        ),
        "keo",
      ),
      CONTRAST_MATRIX.keo,
    );
    expect(failures.some((line) => line.includes(": hue 1"))).toBe(true);
    expect(
      failures.some((line) =>
        line.includes("/ --color-surface-card (#3a3a3a)"),
      ),
    ).toBe(true);
    // The same surface edit, made in the KEO block, leaves the vitrine matrix untouched.
    expect(
      findTokenPairFailures(
        effectiveTokens(
          withKeoDeclaration(tokens, "--color-surface-card: #3a3a3a;"),
          "vitrine",
        ),
        CONTRAST_MATRIX.vitrine,
      ),
    ).toEqual([]);
  });
});

// G3f skeleton (D73, 18 §5.1): the backoffice-only tokens stay in the backoffice. The other half,
// tokens-backoffice.css declaring `--*-bo-*` only, is in apps/backoffice/tests/guards.test.ts.
describe("G3f: no backoffice token in apps/web", () => {
  it("finds no -bo- name anywhere in src/", () => {
    expect(findMatches(BO_TOKEN_MARKER, SCOPED_FILES)).toEqual([]);
  });
});

// G8 (D73, 02 §21.3 to §21.6, 18 §5.1): the two charters of apps/web kept apart, one case per
// rule. The detectors are self-tested in the test-kit (TD1.10).
describe("G8: the KEO charter stays inside the member pages, the vitrine outside them", () => {
  const MEMBER_LAYOUT = "src/app/[locale]/(member)/layout.tsx";
  /** What renders under KEO: the member group and the components only it uses. */
  const KEO_SCOPES = [
    "src/app/[locale]/(member)",
    "src/components/member",
    "src/components/auth",
    "src/components/account",
  ];
  /** Modules of the landing (D59), each one checked to exist. */
  const VITRINE_MODULES = [
    "src/components/landing",
    "src/content/landing-content.ts",
    "src/content/landing-images.ts",
    "src/content/images",
    "src/components/ui/AudienceDoors.tsx",
    "src/components/ui/PhoneFrame.tsx",
    "src/components/ui/ResponsiveImage.tsx",
    "src/components/ui/ShortVideoOverlay.tsx",
  ];
  const tokens = readFileSync(TOKENS_FILE, "utf8");

  it("sets data-theme and imports @influx/ui/fonts in the member layout only", () => {
    expect(findKeoActivationViolations(WEB_ROOT, [MEMBER_LAYOUT])).toEqual([]);
  });

  it("uses no createPortal anywhere in src/ (02 §21.3 point 5)", () => {
    expect(findPortalUse(WEB_ROOT)).toEqual([]);
  });

  it("imports no module of the landing under the KEO scopes", () => {
    expect(
      findVitrineImportsUnder(WEB_ROOT, KEO_SCOPES, VITRINE_MODULES),
    ).toEqual([]);
  });

  it("consumes no vitrine-only token under the KEO scopes (VITRINE_ONLY, landing effects)", () => {
    const { theme, root } = tokenScopes(tokens);
    const marker = new RegExp(VITRINE_TOKEN_MARKERS.join("|"));
    // The two members' roles named "hero" are not effects of the landing (KEO_HERO_ROLES, RUB-03); every
    // other token that holds a marker still is, the hero effects of the landing first.
    const effects = [...theme.keys(), ...root.keys()].flatMap((name) => {
      const at = name.search(marker);
      const exempt = KEO_HERO_ROLES.some(
        (role) => name === role || name.startsWith(`${role}--`),
      );
      return at === -1 || exempt ? [] : [name.slice(at)];
    });
    expect(effects).not.toContain("hero");
    expect(effects).toContain("hero-main-x");
    const colors = VITRINE_ONLY.map((name) => name.replace("--color-", ""));
    expect(effects).toContain("metal-card");
    expect(
      findVitrineTokenUse(WEB_ROOT, KEO_SCOPES, [...colors, ...effects]),
    ).toEqual([]);
  });

  // RUA-T2 (RU-04, D88), RUB-09a and 09b: the effects on a photo are read by the modules of the members' list of
  // PHOTO_EFFECT_READERS only (the classes of the photo card and of the gallery); the detector, and a module listed
  // for one front that allows nothing in the other, are self-tested in the test-kit.
  it("reads the --effect-photo-* tokens in no module but PHOTO_EFFECT_READERS.web", () => {
    expect(findPhotoEffectUse(WEB_ROOT, PHOTO_EFFECT_READERS.web)).toEqual([]);
  });

  it("transforms a state under motion-safe: only and never transitions all (20 §11.5, F6)", () => {
    expect(findStateTransforms(WEB_ROOT, KEO_SCOPES)).toEqual([]);
  });

  // G8 extended (D75 RK-5; 18 §5.1, TK7.3): the fluid sizes stay with the vitrine.
  it("uses no class of the vitrine's fluid typography under the KEO scopes (TK7.3)", () => {
    expect(
      findVitrineTokenUse(WEB_ROOT, KEO_SCOPES, fluidTypographyClasses(tokens)),
    ).toEqual([]);
  });

  // RUA-T8 (jalons/rua/modele-archi.md §6): the board is the set of its files, imported by none of the
  // product, and knows no session, no API client, no translation; the detector is self-tested in the test-kit.
  // RUB-fix-10a (rub/modele-archi.md §4): the index, its frame, and one page per family in a folder of its own.
  it("keeps the state board to its own files, with no session, API client or translation", () => {
    const board = "src/app/[locale]/(member)/state-board";
    const families = [
      "badge",
      "card",
      "choice",
      "dialog",
      "field",
      "list",
      "reading",
      "structure",
      "surface",
      "wizard",
    ];
    const files = [
      "announcer.board.tsx",
      "badge.board.tsx",
      "board-section.board.tsx",
      "button.board.tsx",
      "card.board.tsx",
      "choice.board.tsx",
      "dialog.board.tsx",
      "field.board.tsx",
      "inline-edit-cell.board.tsx",
      "layout.board.tsx",
      "list.board.tsx",
      "notice.board.tsx",
      "page.board.tsx",
      "reading.board.tsx",
      "structure.board.tsx",
      "surface.board.tsx",
      "wizard.board.tsx",
      ...families.map((family) => `${family}/page.board.tsx`),
    ];
    expect(
      findStateBoardViolations(WEB_ROOT, {
        expectedFiles: files.map((file) => `${board}/${file}`),
        forbiddenPackages: ["@influx/web-platform", "next-intl"],
        forbiddenModules: [
          "src/components/auth/member-auth",
          "src/components/member/member-context",
          "src/components/member/MemberShell",
        ],
      }),
    ).toEqual([]);
  });

  // RUB (D89; archives/jalons/rub/modele-archi.md §1, §7): the folder of the components is the set of the catalogue, with
  // no barrel, and the modules of RUB that no screen calls yet are imported by the folder and the board alone.
  // The detector is self-tested in the test-kit.
  it("keeps the member components to the modules of the catalogue, with no barrel and no import of an uncalled module", () => {
    expect(
      findCatalogueProblems(WEB_ROOT, {
        directory: CATALOGUE_DIRECTORY,
        expectedModules: CATALOGUE_MODULES,
        uncalled: UNCALLED_MODULES,
      }),
    ).toEqual([]);
  });

  // RUB-A §2: the copies of screen in reprieve stay in the screens that hold them, until their migration.
  it("holds each copy of screen in reprieve in its listed files alone, and lists no file that lost it", () => {
    expect(findTransitionalCopies(WEB_ROOT, TRANSITIONAL_COPIES)).toEqual([]);
  });

  // RU-18, RUB-A §3: the components held under one name by the two fronts, the twin of the backoffice pending or equal.
  it("holds the shared catalogue: props typed from React alone, a pending twin absent, a delivered twin equal, no component in packages/ui", () => {
    expect(
      findSharedCatalogueProblems(
        {
          memberDirectory: path.join(WEB_ROOT, CATALOGUE_DIRECTORY),
          backofficeDirectory: path.join(
            BACKOFFICE_ROOT,
            "src",
            "components",
            "ui",
          ),
          uiPackageRoot: UI_ROOT,
          memberSourceRoot: path.join(WEB_ROOT, "src"),
          backofficeSourceRoot: path.join(BACKOFFICE_ROOT, "src"),
        },
        SHARED_CATALOGUE,
      ),
    ).toEqual([]);
  });

  it("serves exactly the pages of MEMBER_PAGE_SLUGS from the (member) group, URLs unchanged", () => {
    const memberPaths = Object.values(MEMBER_PAGE_SLUGS).flatMap((slugs) =>
      Object.values(slugs),
    );
    expect(memberPaths).toHaveLength(72); // 36 pages, two languages (L4F-05: the conversations of a member and one thread address per space; L4D-08: the invitations of a member, both roles; L4D-07: the invitation of an introduction, both roles; L4B-08: the requests of a brand and the page-menu above them; L4B-07: my applications; L4B-06: the application of a creator to a campaign; RUI-05: the page of a brand under an open campaign; RUI-02: my verifications; L3F-11: the anonymous profile of a creator, the lists of a brand and one of them; L3F-10: the anonymous search of a brand, and the request for a selection below it; L3B-11: what a creator sees of a campaign, the brand's preview; L3B-09: the campaigns of a brand, the list and the form; SN-1: the page-menu of mon compte; L2B-11: the brand profile; L2E-18, 19 and 20: the ownership, the audience and the brand journeys; L2F-17: the contest of a decision; L2G-14: what a brand sees)
    expect(
      findMemberGroupMismatches(
        WEB_ROOT,
        "src/app/[locale]",
        "(member)",
        memberPaths,
      ),
    ).toEqual([]);
  });
});

// G2 of RUE (RUE-A §1; RUE-S): the modules of the catalogue keep their plain `<a>`, the one listener of the member
// group taking the click (ClientLinks, G1 in client-links.test.ts); and the context of a tab survives from one account
// to the next, so no source of apps/web holds state of module outside the files named here. The detectors are
// self-tested below, a negative case each (link-guards.ts).
describe("G2 of RUE: no router in the catalogue, no module state outside journey-memory and arrival", () => {
  /**
   * The files that hold state of module, each with its reason. journey-memory is emptied by `forget()` and
   * arrival.ts (commit 04 of RUE) is the focus flag of a single use. The two others are not the members': the
   * cookie choice of the vitrine, and the focus flag of the language menu (one boolean, reset when read).
   */
  const MODULE_STATE_FILES = [
    "src/components/auth/journey-memory.ts",
    "src/components/member/arrival.ts",
    "src/components/landing/cookie-consent.ts",
    "src/components/ui/LanguageSwitcher.tsx",
  ];
  const sourcesIn = (directory: string): string[] =>
    listFiles(path.join(WEB_ROOT, directory)).filter((file) =>
      /\.(ts|tsx)$/.test(file),
    );

  it("imports no router, no localized link and no translation in any module of the catalogue", () => {
    const findings = sourcesIn(CATALOGUE_DIRECTORY).flatMap((file) =>
      findRouterImports(readFileSync(file, "utf8")).map(
        (specifier) => `${relative(file)}: imports ${specifier}`,
      ),
    );
    expect(findings).toEqual([]);
  });

  it("holds no state of module in apps/web outside the files that name it, and names no file that lost it", () => {
    const sources = sourcesIn("src");
    const findings = sources.flatMap((file) =>
      MODULE_STATE_FILES.includes(relative(file))
        ? []
        : findModuleState(readFileSync(file, "utf8")).map(
            (declaration) => `${relative(file)}: ${declaration}`,
          ),
    );
    expect(findings).toEqual([]);
    // A named file exists and holds its state (arrival.ts since commit 04 of RUE).
    const lost = MODULE_STATE_FILES.filter((name) => {
      const file = path.join(WEB_ROOT, name);
      return (
        !existsSync(file) ||
        findModuleState(readFileSync(file, "utf8")).length === 0
      );
    });
    expect(lost).toEqual([]);
  });

  it("fails on a router imported by a module of the catalogue, whatever the way it is written (negative case)", () => {
    for (const source of [
      'import Link from "next/link";',
      'import { useRouter } from "next/navigation";',
      'import { useTranslations } from "next-intl";',
      'import { getTranslations } from "next-intl/server";',
      'import { Link } from "@/i18n/navigation";',
      'export { Link } from "@/i18n/navigation";',
      'const router = await import("next/navigation");',
    ]) {
      expect(findRouterImports(source), source).toHaveLength(1);
    }
    expect(
      findRouterImports(
        'import { cn } from "@/components/ui/class-names";\nimport type { ReactNode } from "react";',
      ),
    ).toEqual([]);
  });

  it("fails on a state of module, a let, a var or an empty collection, and passes a constant with its content (negative case)", () => {
    for (const source of [
      "let snapshot: Snapshot | null = null;",
      "export var counter = 0;",
      "const cache = new Map<string, number>();",
      "const seen = new Set();",
      "const queue: string[] = [];",
      "const memory = {} as Record<string, string>;",
    ]) {
      expect(findModuleState(source), source).toHaveLength(1);
    }
    expect(
      findModuleState(
        'const REQUIRED = new Set(["a", "b"]);\nconst LIMIT = 3;\nexport const SLUGS = { fr: "x" };\nfunction f() {\n  let local = 1;\n  return local;\n}',
      ),
    ).toEqual([]);
  });
});

// G9 (D73; 02 §21.5 point 1, §21.9): the session is read by the member shell alone, which hands
// it to the pages through useMember(). The detector is self-tested in the test-kit (TD1.12).
describe("G9: the session read confined to the member shell", () => {
  it("imports readMe in MemberShell only, and reads GET /v1/me in member-auth only", () => {
    expect(
      findSessionReadViolations(WEB_ROOT, {
        module: "src/components/auth/member-auth.ts",
        reader: "readMe",
        endpoint: "/v1/me",
        shells: ["src/components/member/MemberShell.tsx"],
      }),
    ).toEqual([]);
  });
});

// G3g (D73, 20 §11.3, F4): the role colors mark a role visually and nothing else; one component
// consumes them and requires the role written. The detector is self-tested in the test-kit.
describe("G3g: the role colors are consumed by the role component alone (P7, 12 RG7)", () => {
  it("uses role-advertiser and role-creator nowhere but in RoleBadge, whose label is required", () => {
    expect(findRoleColorUse(WEB_ROOT, ROLE_COLOR_COMPONENTS.web)).toEqual([]);
  });
});

// G3h (D73, 20 §11.4): no tertiary text, no error text on surface-active, which carries text-primary
// only. A weak net by design (the same literal); axe checks the rest.
describe("G3h: no forbidden pair of classes in one literal (20 §11.4)", () => {
  it("paints neither tertiary text nor error text on surface-active under the KEO scopes", () => {
    expect(
      findForbiddenClassPairs(
        WEB_ROOT,
        [
          "src/app/[locale]/(member)",
          "src/components/member",
          "src/components/auth",
          "src/components/account",
        ],
        FORBIDDEN_CLASS_PAIRS,
      ),
    ).toEqual([]);
  });
});

// G4f (D73, 18 §5.1, TD1.9): self-hosted fonts. The detector is self-tested in the test-kit.
describe("G4f: fonts are unmodified, listed, licensed, within budget and held once, in packages/ui", () => {
  it("finds no violation in the fonts directory of packages/ui", () => {
    expect(findFontViolations(UI_ROOT)).toEqual([]);
  });

  it("keeps no copy of the fonts, the manifest or fonts.ts in apps/web and apps/backoffice", () => {
    expect(findCharterFileCopies(WEB_ROOT)).toEqual([]);
    expect(findCharterFileCopies(BACKOFFICE_ROOT)).toEqual([]);
  });
});

// G3e (D73, 18 §5.1, TD4.1): the vitrine frozen before the first change of the DS milestone (DS-1).
// The snapshot holds every declaration of @theme, :root and the @media blocks; additions are
// allowed, a change or a removal fails. Changing the snapshot is a commit that names the values.
// It sees neither a shared component nor globals.css: e2e/vitrine-unchanged.spec.ts (TD4.2) does.
describe("G3e: the vitrine tokens stay those of the snapshot (D59, TD4.1)", () => {
  const snapshot = JSON.parse(
    readFileSync(
      path.join(WEB_ROOT, "tests", "fixtures", "vitrine-tokens-d59.json"),
      "utf8",
    ),
  ) as Record<string, Record<string, string>>;
  const tokens = readFileSync(TOKENS_FILE, "utf8");

  it("keeps every declaration of @theme, :root and @media", () => {
    expect(Object.keys(snapshot)).toEqual(
      expect.arrayContaining([
        "@theme static",
        ":root",
        "@media (width >= 768px) > :root",
        "@media (width >= 1024px) > :root",
        "@media (prefers-reduced-motion: reduce) > :root",
      ]),
    );
    expect(findVitrineSnapshotChanges(snapshot, tokens)).toEqual([]);
  });

  it("fails on a changed vitrine value (self-check on the real file)", () => {
    const changed = tokens.replace(
      "--color-action-primary-bg: #1dd68a;",
      "--color-action-primary-bg: #29e075;",
    );
    expect(changed).not.toBe(tokens);
    expect(findVitrineSnapshotChanges(snapshot, changed)).toEqual([
      '@theme static --color-action-primary-bg: "#1dd68a" became "#29e075"',
    ]);
  });
});

// G4 left with src/content/placeholders/ at J9 commit 5 and was replaced by this absence guard
// (18 §5 G4): no image file anywhere in apps/web outside the declared manifest of brand assets.
// The manifest is CREDITS.md (the photos, final since 2026-10-21, each still credited) plus the
// one uncredited pictogram declared here. Creators' visuals are uploaded and moderated (T9).
const IMAGES_DIR = path.join(SRC, "content", "images");
const CREDITS = readFileSync(path.join(IMAGES_DIR, "CREDITS.md"), "utf8");
const CREDITED_PHOTOS = [...CREDITS.matchAll(/^\|\s*(img-[\w-]+\.jpg)\s*\|/gm)]
  .map((match) => `src/content/images/${match[1]}`)
  .sort();
const BRAND_ASSET_MANIFEST: readonly string[] = [
  ...CREDITED_PHOTOS,
  "public/brand/influxx-logo-dark.png",
  "public/brand/influxx-logo-light.png",
  "public/favicon-96x96.png",
  "public/web-app-manifest-192x192.png",
  "public/web-app-manifest-512x512.png",
  "src/app/apple-icon.png",
  "src/app/favicon.ico",
  "src/app/icon.svg",
  "src/components/ui/camera.png",
];

const IMAGE_FILE = /\.(jpe?g|png|webp|avif|gif|svg|ico|bmp|tiff?|heic)$/i;

/** Folders that are not source: dependencies, build and test outputs. */
const NON_SOURCE_DIRECTORIES = new Set([
  "node_modules",
  ".next",
  ".turbo",
  "out",
  "build",
  "coverage",
  "test-results",
  "playwright-report",
]);

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    if (!entry.isDirectory()) {
      return [fullPath];
    }
    return NON_SOURCE_DIRECTORIES.has(entry.name) ? [] : sourceFiles(fullPath);
  });
}

describe("G4 replaced: no image outside the brand asset manifest (18 §5 G4)", () => {
  it("finds no image file in apps/web outside the manifest", () => {
    const images = sourceFiles(WEB_ROOT)
      .map(relative)
      .filter((file) => IMAGE_FILE.test(file))
      .sort();
    expect(images).toEqual([...BRAND_ASSET_MANIFEST].sort());
  });

  it("credits each photo: author, Pexels source page and license (CA26)", () => {
    expect(CREDITED_PHOTOS.length).toBeGreaterThan(0);
    for (const file of CREDITED_PHOTOS) {
      // Table cells may be padded by Prettier: compare trimmed first cells.
      const line = CREDITS.split("\n").find(
        (row) => row.split("|")[1]?.trim() === path.basename(file),
      );
      expect(line, file).toBeDefined();
      expect(line, file).toMatch(/https:\/\/www\.pexels\.com\/@/);
      expect(line, file).toMatch(/https:\/\/www\.pexels\.com\/photo\//);
      expect(line, file).toContain("Licence Pexels");
    }
  });
});

// J4S-7: the error collector sends location.pathname (error-collector.ts l. 42); a name or a handle
// in a connected-space path would reach `ops`. Segments are opaque identifiers or fixed words.
describe("J4S-7: no name or handle in a member path", () => {
  it("carries no dynamic segment outside the closed list in any tree of src/app (L2AT-4)", () => {
    expect(
      findDynamicSegmentViolations(
        path.join(WEB_ROOT, "src", "app"),
        undefined,
        WEB_STRUCTURAL_SEGMENTS,
      ),
    ).toEqual([]);
  });

  it("writes every localized page slug as a literal of letters, digits, hyphens and slashes", () => {
    expect(findNonLiteralSlugs(MEMBER_PAGE_SLUGS)).toEqual([]);
  });
});

// G5 ("no route.ts under src/app", CA8) was lifted at J1 in the commit that introduced the relay,
// and replaced by this stricter guard (02 §13.1, 18 §5, 21 §4 J1-C). The landing page still never
// reaches the network: only the route file imports the relay, which alone imports the API client.
describe("G5 replaced: the relay is the only server endpoint (21 J1-C, 03 PP-12)", () => {
  it("has exactly three route files under src/app: the relay, the health route (EC-22) and the social OAuth callback (SAB-06)", () => {
    expect(findRouteFileViolations(WEB_ROOT, WEB_ROUTES)).toEqual([]);
  });

  it("has no Pages Router directory, pages/ nor src/pages/ (18 §5 G5 b)", () => {
    expect(findPagesRouterDirectories(WEB_ROOT)).toEqual([]);
  });

  it("keeps data-layer imports, Server Actions and environment reads out of the relay", () => {
    expect(
      findRelayContentViolations(WEB_ROOT, PLATFORM_ROOT, WEB_ROUTES),
    ).toEqual([]);
  });

  it("reaches the API client along a single chain: route files, relay, API client, config", () => {
    expect(
      findRelayImporterViolations(WEB_ROOT, PLATFORM_ROOT, WEB_ROUTES),
    ).toEqual([]);
  });

  it("matches the pinned SHA-256 of the four relay files, the route here and the rest in packages/web-platform (T7.8)", () => {
    expect(findRelayFingerprintMismatches(WEB_ROOT, PLATFORM_ROOT)).toEqual([]);
  });

  it("keeps no copy of a file of packages/web-platform, whose exports stay frozen (arbitration PL-07)", () => {
    expect(findPlatformFileCopies(WEB_ROOT, PLATFORM_ROOT)).toEqual([]);
    expect(findPlatformExportViolations(PLATFORM_ROOT)).toEqual([]);
    expect(Object.keys(PLATFORM_EXPORTS)).not.toContain("./api-client");
    expect(existsSync(path.join(SRC, "server", "relay.ts"))).toBe(false);
  });
});

// G6 (IS_MOCKUP === true) and annex 3 (fictitious values confined) left with the fictitious module
// at J9 commit 5, replaced by this absence guard (18 §5 G6 a, annex 3): the module, the constant
// and the banner cannot come back silently. Indexing is a matter of environment (J4S-3 below).
describe("G6 and annex 3 replaced: no fictitious module, mockup constant or banner (18 §5 G6)", () => {
  const CODE_FILES = [
    ...SCOPED_FILES,
    path.join(WEB_ROOT, "eslint.config.mjs"),
    path.join(WEB_ROOT, "next.config.ts"),
  ];
  // Comments may tell the history of the mockup: only code and messages are checked.
  const stripComments = (source: string) =>
    source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

  it("has no src/content/placeholders/ and no banner component", () => {
    expect(existsSync(path.join(SRC, "content", "placeholders"))).toBe(false);
    const banners = listFiles(SRC)
      .map(relative)
      .filter((file) => /mockup-?banner/i.test(path.basename(file)));
    expect(banners).toEqual([]);
  });

  it("never names the module, the constant or the banner in code", () => {
    const names =
      /\bIS_MOCKUP\b|\bMockupBanner\b|getPlaceholderContent|content\/placeholders/;
    const hits = CODE_FILES.filter((file) =>
      names.test(stripComments(readFileSync(file, "utf8"))),
    ).map(relative);
    expect(hits).toEqual([]);
  });

  it("carries none of the former fictitious values (CA15)", () => {
    const fictitiousValues = [
      "contact@influxx-app.com",
      "Lysmouré",
      "Kaffrune",
      "Ondarive",
      "Bolbruyère",
      "Clavembre",
      "Cousevaine",
      "Pédalune",
      "Aurifane",
      "Crêtenval",
      "Vuescarde",
      "Fjelmora",
      "Flammoisy",
      "Croquembel",
      "Semavrille",
      "Infuvelle",
      "contenus fictifs",
      "fictitious content",
      "rien n’a été envoyé",
      "nothing was sent",
      "Votre univers cuisine",
      "Your cooking content",
      "Donnée fictive",
      "Fictitious figure",
      "Maquette",
      "Mockup",
    ];
    const leaks = CODE_FILES.flatMap((file) => {
      const content = stripComments(readFileSync(file, "utf8"));
      return fictitiousValues
        .filter((value) => content.includes(value))
        .map((value) => `${relative(file)}: ${value}`);
    });
    expect(leaks).toEqual([]);
  });
});

describe("Additional guards", () => {
  it("has identical FR and EN translation keys (CA23)", () => {
    type Messages = { [key: string]: string | Messages };
    const flatten = (messages: Messages, prefix = ""): string[] =>
      Object.entries(messages).flatMap(([key, value]) =>
        typeof value === "string"
          ? [`${prefix}${key}`]
          : flatten(value, `${prefix}${key}.`),
      );
    // Every translation file, not only landing.json (02 §13.1, garde annexe).
    const files = readdirSync(path.join(SRC, "locales", "fr")).sort();
    expect(readdirSync(path.join(SRC, "locales", "en")).sort()).toEqual(files);
    expect(files).toEqual([
      "account.json",
      "auth.json",
      "brand-profile.json",
      "campaign.json",
      "conversations.json",
      "creator-profile.json",
      "creator-search.json",
      "errors.json",
      "introductions.json",
      "landing.json",
      "legal.json",
      "member.json",
      "verification.json",
    ]);
    for (const file of files) {
      const read = (locale: string) =>
        JSON.parse(
          readFileSync(path.join(SRC, "locales", locale, file), "utf8"),
        ) as Messages;
      expect(flatten(read("en")).sort()).toEqual(flatten(read("fr")).sort());
    }
  });

  it("pins the browser relay client, the only browser module that calls the network (J3 commit 12)", () => {
    expect(findBrowserRelayClientMismatches(PLATFORM_ROOT)).toEqual([]);
    const source = readFileSync(
      path.join(PLATFORM_ROOT, BROWSER_RELAY_CLIENT_FILE),
      "utf8",
    );
    // Same origin only: one fetch, on the relay prefix, never an absolute URL. The query (J5,
    // EC-62) is made of plain characters only: nothing is percent-encoded.
    expect(source.match(/\bfetch\(/g)).toHaveLength(1);
    expect(source).toMatch(/fetch\(`\$\{RELAY_PREFIX\}\$\{path\}\$\{search\}`/);
    expect(source).toContain(
      "const QUERY_PART_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;",
    );
    expect(source).toMatch(/credentials: "same-origin"/);
    expect(source).toMatch(/redirect: "error"/);
  });

  // Split at J1 (02 §13.2, 18 §5 annex 2): network only in src/server/api-client.ts, storage never.
  // Since PL-09 both network files are in packages/web-platform: no file of apps/web calls fetch.
  it("uses no storage API, and no network API outside the API client (CA8, CA11)", () => {
    const codeFiles = SCOPED_FILES.filter((file) => /\.tsx?$/.test(file));
    expect(findNetworkOrStorageUse(codeFiles, WEB_ROOT)).toEqual([]);
    const platformFiles = listFiles(PLATFORM_SRC).filter((file) =>
      /\.tsx?$/.test(file),
    );
    expect(
      findNetworkOrStorageUse(
        platformFiles,
        PLATFORM_ROOT,
        PLATFORM_NETWORK_FILES,
      ),
    ).toEqual([]);
  });

  it("loads no tracker, keeps the cookie banner off and the footer Cookies link (EC-J9-3, J9T-6)", () => {
    const codeFiles = SCOPED_FILES.filter((file) => /\.tsx?$/.test(file));
    // a tracker comes in by next/script or a <script src>: none exists while the banner is off
    expect(findMatches(/from\s+["']next\/script["']/, codeFiles)).toEqual([]);
    expect(findMatches(/<script\b[^>]*\bsrc=/, codeFiles)).toEqual([]);
    const consent = readFileSync(
      path.join(SRC, "components/landing/cookie-consent.ts"),
      "utf8",
    );
    expect(consent).toMatch(
      /export const IS_COOKIE_BANNER_ENABLED: boolean = false;/,
    );
    const footer = readFileSync(
      path.join(SRC, "components/landing/SiteFooter.tsx"),
      "utf8",
    );
    expect(footer).toMatch(/id: "cookies", document: "cookie_policy"/);
  });

  it("gives the CreatorCard type no identity field (D16, CA17)", () => {
    const source = readFileSync(
      path.join(SRC, "content", "landing-content.ts"),
      "utf8",
    );
    const block = source.match(/export type CreatorCard = \{([\s\S]*?)\n\};/);
    expect(block).not.toBeNull();
    const fields = [...(block?.[1] ?? "").matchAll(/^\s*(\w+)\??:/gm)].map(
      (match) => match[1],
    );
    expect(fields.sort()).toEqual(
      [
        "audienceMax",
        "audienceMin",
        "country",
        "id",
        "image",
        "theme",
        "verified",
      ].sort(),
    );
  });
});

describe("G7: no Tailwind class conflict that cn() cannot resolve (10 #10)", () => {
  // Detector and its self-check: @influx/test-kit (packages/test-kit/tests/guards.test.ts).
  it("never sets two widths or two white-space values at the same variant in one class list", () => {
    const componentFiles = listFiles(SRC).filter((file) =>
      file.endsWith(".tsx"),
    );
    expect(findClassListConflicts(componentFiles, WEB_ROOT)).toEqual([]);
  });

  it("keeps width and white-space out of the base classes of primitives that accept className", () => {
    // The primitives of the spaces too (DS-5): they take className like the landing's.
    const primitiveFiles = [
      ...listFiles(path.join(SRC, "components", "ui")),
      ...listFiles(path.join(SRC, "components", "member", "ui")),
    ].filter((file) => file.endsWith(".tsx"));
    expect(findPrimitiveBaseClassConflicts(primitiveFiles, WEB_ROOT)).toEqual(
      [],
    );
  });
});

describe("R7 headers and the browser error collector (21 §4 J4 points 3 and 5)", () => {
  const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const COLLECTOR = "src/observability/error-collector.ts";

  it("sends the security headers of R7 on every path", async () => {
    const { default: config, SECURITY_HEADERS } =
      await import("../next.config");
    expect(await config.headers?.()).toEqual([
      { source: "/:path*", headers: [...SECURITY_HEADERS] },
    ]);
    const byName = Object.fromEntries(
      SECURITY_HEADERS.map((header) => [header.key, header.value]),
    );
    expect(byName).toMatchObject({
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    });
    expect(byName["Content-Security-Policy"]).toContain(
      "frame-ancestors 'none'",
    );
  });

  it("builds the CSP of 03 §6.5 with a nonce, without 'unsafe-inline' (18 T10.3)", async () => {
    const { contentSecurityPolicy, createNonce } =
      await import("../src/config/security-headers");
    const nonce = createNonce();
    expect(nonce).not.toBe(createNonce());
    const directives = contentSecurityPolicy(nonce).split("; ");
    expect(directives).toContain(
      `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    );
    expect(directives).toContain(`style-src 'self' 'nonce-${nonce}'`);
    expect(contentSecurityPolicy(nonce)).not.toMatch(/unsafe-/);
    expect(contentSecurityPolicy()).not.toMatch(
      /nonce-|unsafe-|strict-dynamic/,
    );
  });

  it("is never indexed outside production (J4S-3)", async () => {
    const { securityHeadersFor, NOINDEX } = await import("../next.config");
    const robots = (environment: string | undefined) =>
      securityHeadersFor(environment).find(
        (header) => header.key === "X-Robots-Tag",
      )?.value;
    expect(robots(undefined)).toBe(NOINDEX);
    expect(robots("staging")).toBe(NOINDEX);
    expect(robots("production")).toBeUndefined();
  });

  // Formerly "identical to that of apps/backoffice": the copy became one file of
  // packages/web-platform (PL-09), mounted by the shell of each connected space only.
  it("keeps the collector once, in packages/web-platform, imported by the two shells only", () => {
    expect(existsSync(path.join(PLATFORM_ROOT, COLLECTOR))).toBe(true);
    for (const front of [WEB, BACKOFFICE_ROOT]) {
      expect(existsSync(path.join(front, COLLECTOR)), front).toBe(false);
    }
    const importers = [WEB, BACKOFFICE_ROOT].flatMap((front) =>
      listFiles(path.join(front, "src"))
        .filter((file) => /\.tsx?$/.test(file))
        .filter((file) =>
          readFileSync(file, "utf8").includes(
            '"@influx/web-platform/error-collector"',
          ),
        )
        .map((file) => relativePath(path.dirname(front), file)),
    );
    expect(importers.sort()).toEqual([
      "backoffice/src/components/Shell.tsx",
      "web/src/components/member/MemberShell.tsx",
    ]);
  });

  it("never mounts the collector on the landing (02 §20.5)", () => {
    const landing = [
      path.join(WEB, "src/app/[locale]/page.tsx"),
      ...readdirSync(path.join(WEB, "src/components/landing"), {
        recursive: true,
      })
        .map(String)
        .filter((file) => /\.tsx?$/.test(file))
        .map((file) => path.join(WEB, "src/components/landing", file)),
    ];
    // The specifier is @influx/web-platform/error-collector since PL-09: both names are checked.
    const importers = landing.filter((file) =>
      /observability|error-collector/.test(readFileSync(file, "utf8")),
    );
    expect(importers).toEqual([]);
  });
});

// TN9 (D74, SN-4): the section-link pills are gone, and the connected space draws one <nav>, in its
// shell and the nav component extracted from it. Comment lines are skipped: they may speak of a <nav>.
type SourceFile = { file: string; source: string };

function findNavLandmarks(
  sources: readonly SourceFile[],
  allowed: readonly string[],
): string[] {
  return sources
    .filter(
      ({ file, source }) =>
        !allowed.includes(file) &&
        source
          .split("\n")
          .some(
            (line) =>
              !/^\s*(?:\/\/|\*|\/\*)/.test(line) && /<nav[\s>]/.test(line),
          ),
    )
    .map(({ file }) => file);
}

function findSectionPills(sources: readonly SourceFile[]): string[] {
  return sources
    .filter(({ source }) => source.includes("sectionLinkClasses"))
    .map(({ file }) => file);
}

describe("TN9: no section-link pills, one <nav> in the member space (D74)", () => {
  const MEMBER_NAV_FILES = [
    "src/components/member/MemberShell.tsx",
    "src/components/member/MemberNav.tsx",
  ];
  const sources: SourceFile[] = SCOPED_FILES.filter((file) =>
    /\.tsx?$/.test(file),
  ).map((file) => ({
    file: relative(file),
    source: readFileSync(file, "utf8"),
  }));
  const memberSpace = sources.filter(({ file }) =>
    /^src\/(?:components\/(?:member|account)|app\/\[locale\]\/\(member\))\//.test(
      file,
    ),
  );

  it("keeps no occurrence of sectionLinkClasses in src", () => {
    expect(findSectionPills(sources)).toEqual([]);
  });

  it("draws <nav> in the member shell and its nav component only", () => {
    expect(memberSpace.length).toBeGreaterThan(10);
    expect(findNavLandmarks(memberSpace, MEMBER_NAV_FILES)).toEqual([]);
  });

  it("refuses a made-up page that draws its own <nav> or brings the pills back", () => {
    const fake = {
      file: "src/components/account/Fake.tsx",
      source:
        'const c = sectionLinkClasses(true);\nreturn <nav aria-label="x" />;',
    };
    expect(findNavLandmarks([fake], MEMBER_NAV_FILES)).toEqual([fake.file]);
    expect(findSectionPills([fake])).toEqual([fake.file]);
    expect(
      findNavLandmarks(
        [{ file: fake.file, source: "// never a <nav>\n * a <nav> here" }],
        MEMBER_NAV_FILES,
      ),
    ).toEqual([]);
  });
});

// G-8 (RUC-07; archives/jalons/ruc/modele-archi.md §5 M1, §9): the identified variant of the photo card shows a real name; the
// member front holds it only because the two twins are one text, and no member module draws it (D45, D46).
describe("G-8: the identified card is drawn by no member module", () => {
  const OWNER = "src/components/member/ui/PhotoCard.tsx";
  const identifiedUse = (
    sources: ReadonlyArray<{ file: string; source: string }>,
  ): string[] =>
    sources
      .filter(
        ({ file, source }) =>
          file !== OWNER &&
          /\bvariant\s*(?::|=\s*\{?)\s*["']identified["']/.test(source),
      )
      .map(({ file }) => file);

  it("passes variant identified in no module of apps/web/src but the card itself", () => {
    const sources = SCOPED_FILES.filter((file) => /\.tsx?$/.test(file)).map(
      (file) => ({ file: relative(file), source: readFileSync(file, "utf8") }),
    );
    expect(sources.map(({ file }) => file)).toContain(OWNER);
    expect(identifiedUse(sources)).toEqual([]);
  });

  it("sees a member screen that passes it, as a property or as a field", () => {
    const screens = [
      {
        file: "src/components/account/A.tsx",
        source: '<PhotoCard variant="identified" />',
      },
      {
        file: "src/components/account/B.tsx",
        source: 'const props = { variant: "identified" as const };',
      },
    ];
    expect(identifiedUse(screens)).toEqual(screens.map(({ file }) => file));
  });
});

// RUL-T1 (RUL-01, G-RU; docs/mvp/22-refonte-ux-ui/02b §4): the names of the left column of the table of the doubles
// stay in the one place each row says, and the folder of the catalogue holds one module per component (G8, above).
describe("RUL-T1, G-RU: no double of 02b §4 comes back", () => {
  it("holds each name in its listed files alone, and lists no file that lost it", () => {
    expect(findTransitionalCopies(WEB_ROOT, DUPLICATE_NAMES)).toEqual([]);
  });

  it("sees a name that is gone and comes back, a name outside its module and a listed file that lost it", () => {
    expect(
      findTransitionalCopies(WEB_ROOT, [
        {
          name: "a second SaveStatus",
          pattern: /\bfunction SaveStatus\b/,
          files: [],
        },
      ]),
    ).toHaveLength(1);
    expect(
      findTransitionalCopies(WEB_ROOT, [
        {
          name: "a second Section",
          pattern: /\bfunction Section\b/,
          files: ["src/components/member/ui/SaveStatus.tsx"],
        },
      ]),
    ).toHaveLength(2);
  });
});

/**
 * The case that invents keys scans every source of the front three times: about 4 s alone, past the default 5 s under
 * the load of the whole suite as the locales grow (D129 (3) added the campaign search's keys).
 */
const UNREAD_KEYS_SCAN_TIMEOUT_MS = 20_000;

// RUL-T2 (RUL-01): a text that no source reads is not kept. The reading is found in the text of the sources of the
// repository (the two fronts, the API that sends the e-mails, the specs, the packages), by the detector of the test-kit.
describe("RUL-T2: every key of the locales has a reader, in French as in English", () => {
  const LOCALES_ROOT = path.join(SRC, "locales");
  const camelCase = (name: string): string =>
    name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());
  const localeOf = (locale: "fr" | "en"): Record<string, unknown> =>
    Object.fromEntries(
      readdirSync(path.join(LOCALES_ROOT, locale)).map((file) => [
        camelCase(file.replace(/\.json$/, "")),
        JSON.parse(
          readFileSync(path.join(LOCALES_ROOT, locale, file), "utf8"),
        ) as unknown,
      ]),
    );
  const sources = readKeySources([
    path.join(WEB_ROOT, ".."),
    path.join(WEB_ROOT, "..", "..", "packages"),
  ]);

  it("holds the same keys in both languages, and a key that has a reader", () => {
    expect(localeLeaves(localeOf("fr")).length).toBeGreaterThan(0);
    expect(findLocaleKeyGaps(localeOf("fr"), localeOf("en"))).toEqual([]);
    expect(
      findUnreadLocaleKeys({
        locale: localeOf("fr"),
        sources,
        valueGroups: VALUE_KEY_GROUPS,
        exempt: PINNED_KEYS,
      }),
    ).toEqual([]);
  });

  it(
    "sees a key that nothing reads, a group read by value that lost its values, and a key of one language alone",
    () => {
      // built here, so that this very file is not the reader of the keys it invents
      const group = ["never", "Read"].join("");
      const stale = ["stale", "List"].join("");
      const leaf = ["zz", "Title"].join("");
      const fr = localeOf("fr");
      const withNobodysKey = {
        ...fr,
        account: { ...(fr.account as object), [group]: { [leaf]: "x" } },
      };
      expect(
        findUnreadLocaleKeys({
          locale: withNobodysKey,
          sources,
          valueGroups: VALUE_KEY_GROUPS,
          exempt: PINNED_KEYS,
        }),
      ).toEqual([`account.${group}.${leaf}`]);
      expect(
        findUnreadLocaleKeys({
          locale: {
            ...fr,
            account: { ...(fr.account as object), [stale]: { [leaf]: "x" } },
          },
          sources,
          valueGroups: [...VALUE_KEY_GROUPS, `account.${stale}`],
          exempt: PINNED_KEYS,
        }),
      ).toEqual([`account.${stale}.${leaf}`]);
      expect(
        findLocaleKeyGaps(fr, {
          ...fr,
          account: { ...(fr.account as object), [group]: "x" },
        }),
      ).toHaveLength(1);
    },
    UNREAD_KEYS_SCAN_TIMEOUT_MS,
  );
});
