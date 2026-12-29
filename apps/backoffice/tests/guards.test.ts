// Guard tests of apps/backoffice (docs/mvp/18-plan-de-test-mvp.md §5, docs/mvp/21 §4 J1-C and
// J1-E). File reading only: deterministic, no browser, no network. Detectors: @influx/test-kit.
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  BROWSER_RELAY_CLIENT_FILE,
  findBrowserRelayClientMismatches,
  findCatalogueProblems,
  findRoleColorUse,
  findStateBoardViolations,
  findTransitionalCopies,
  findUnreadMessageNames,
  readKeySources,
  findClassListConflicts,
  findMatches,
  findDynamicSegmentViolations,
  findNetworkOrStorageUse,
  findPagesRouterDirectories,
  findPlatformExportViolations,
  findPlatformFileCopies,
  findPrimitiveBaseClassConflicts,
  findRelayContentViolations,
  findRelayFingerprintMismatches,
  findRelayImporterViolations,
  findRouteFileViolations,
  BACKOFFICE_STRUCTURAL_SEGMENTS,
  PLATFORM_NETWORK_FILES,
  HARD_CODED_COLOR_PATTERN,
  HARD_CODED_LENGTH_PATTERN,
  importSpecifiers,
  isValidUtf8,
  listFiles,
  RELAY_FILES,
  relativePath,
  effectiveTokens,
  findCharterFileCopies,
  findFontViolations,
  findTokensImportViolations,
  findNonBoDeclarations,
  findTokenPairFailures,
  findSessionReadViolations,
  findDocumentSmoothing,
  findFluidKeoTypography,
  findKeoTrapViolations,
  findPhotoEffectUse,
  findTokenUseOutside,
  findVitrineTokenUse,
  fluidTypographyClasses,
  DANGER_RED_TOKENS,
  OPAQUE_TOKEN_VALUE,
  TRANSLUCENT_RED_CLASS,
  type Charter,
} from "@influx/test-kit/guards";
import {
  DANGER_PAIRS,
  KEO_COLOR_MIX,
  PHOTO_EFFECT_READERS,
  ROLE_COLOR_COMPONENTS,
} from "@influx/test-kit/charter-data";
import { compile } from "tailwindcss";
import { describe, expect, it } from "vitest";
import nextConfig, { NOINDEX, SECURITY_HEADERS } from "../next.config";
import {
  contentSecurityPolicy,
  createNonce,
} from "../src/config/security-headers";
import { stateBoardConfig } from "../src/config/state-board";
import { mountDecision } from "../src/lib/small-window";
import {
  CATALOGUE_DIRECTORY,
  CATALOGUE_MODULES,
  DUPLICATE_NAMES,
  STATE_BOARD_FILES,
  TRANSITIONAL_COPIES,
  UNCALLED_MODULES,
} from "./catalogue-data";

const BACKOFFICE_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const WEB_ROOT = path.resolve(BACKOFFICE_ROOT, "..", "web");
const SRC = path.join(BACKOFFICE_ROOT, "src");
/** The tokens of both fronts live once, in packages/ui (arbitration PL-07, PL-08). */
const UI_ROOT = path.resolve(BACKOFFICE_ROOT, "..", "..", "packages", "ui");
const TOKENS_FILE = path.join(UI_ROOT, "src", "styles", "tokens.css");
const GLOBALS = "src/app/globals.css";
/** The relay, its browser client, the collector and the marker of both fronts (PL-07, PL-09). */
const PLATFORM_ROOT = path.resolve(
  BACKOFFICE_ROOT,
  "..",
  "..",
  "packages",
  "web-platform",
);
/** The backoffice-only tokens (D73, 02 §21.3 point 6): born with DS-9, a token file like the other. */
const TOKENS_BACKOFFICE = "src/styles/tokens-backoffice.css";

const SOURCE_FILES = listFiles(SRC).filter((file) =>
  /\.(ts|tsx|json|css)$/.test(file),
);

function relative(file: string): string {
  return relativePath(BACKOFFICE_ROOT, file);
}

/** The only label module while D36 is open (18 §5 annex 1, EC-25). */
const LABEL_MODULE = "src/messages/fr.ts";

/** A language code, with or without a region, and with or without an extension: en, pt-BR.ts… */
const LANGUAGE_NAME = /^(?:fr|en|pt|es|de|it)(?:[-_][a-z]{2,4})?(?:\.\w+)?$/i;

/** Directories of translation files, forbidden anywhere under src/. */
const TRANSLATION_DIRECTORIES = new Set(["locales", "i18n"]);

/**
 * Relative paths under src/ that hold a language-named file or directory, or a translation
 * directory. The label module itself is the only exception.
 */
function languageNamedPaths(paths: readonly string[]): string[] {
  return paths.filter(
    (file) =>
      file !== LABEL_MODULE &&
      file
        .split("/")
        .slice(1)
        .some(
          (segment) =>
            LANGUAGE_NAME.test(segment) || TRANSLATION_DIRECTORIES.has(segment),
        ),
  );
}

// G1 tightened at J9 commit 5 (18 §5 G1): the back office has no legal or contact page, so no
// mailto: or tel: link anywhere, without an allowlist.
describe("G1: no mailto or tel link (18 §5 G1)", () => {
  it("finds no mailto: or tel:", () => {
    expect(
      findMatches(/mailto:|\btel:/, SOURCE_FILES, BACKOFFICE_ROOT),
    ).toEqual([]);
  });
});

describe("G3: no hard-coded color or length outside the token file (CA22, E04.1-T09)", () => {
  const files = SOURCE_FILES.filter(
    (file) => relative(file) !== TOKENS_BACKOFFICE,
  );

  it("finds no hexadecimal color or color function", () => {
    expect(
      findMatches(HARD_CODED_COLOR_PATTERN, files, BACKOFFICE_ROOT),
    ).toEqual([]);
  });

  it("finds no literal length (px, rem, em, vh, vw, ch)", () => {
    expect(
      findMatches(HARD_CODED_LENGTH_PATTERN, files, BACKOFFICE_ROOT),
    ).toEqual([]);
  });

  it("keeps no copy of the tokens: apps/backoffice imports those of packages/ui, as apps/web does (J1-E, PL-08)", () => {
    expect(findCharterFileCopies(BACKOFFICE_ROOT)).toEqual([]);
    expect(findTokensImportViolations(BACKOFFICE_ROOT, [GLOBALS])).toEqual([]);
    expect(findTokensImportViolations(WEB_ROOT, [GLOBALS])).toEqual([]);
  });

  it("keeps tokens.css valid UTF-8", () => {
    expect(isValidUtf8(TOKENS_FILE)).toBe(true);
  });

  it("keeps globals.css and tokens-backoffice.css as the only style sheets of the front, colors in tokens only", () => {
    const cssFiles = listFiles(SRC)
      .filter((file) => file.endsWith(".css"))
      .map(relative)
      .sort();
    expect(cssFiles.filter((file) => file !== TOKENS_BACKOFFICE)).toEqual([
      GLOBALS,
    ]);
    expect(
      readFileSync(path.join(SRC, "app", "globals.css"), "utf8"),
    ).not.toMatch(/--color-[\w-]+\s*:/);
  });
});

describe("G3b: the red of danger is opaque and shared by both fronts and both charters (zone-de-danger fiche §5, D73)", () => {
  const tokens = readFileSync(TOKENS_FILE, "utf8");
  const value = (css: string, charter: Charter, name: string): string =>
    effectiveTokens(css, charter).get(name) ?? "";

  // The backoffice is KEO whole (D73), but its file is the one of the vitrine: both charters are
  // read, and the KEO one is the one this front shows.
  for (const charter of ["vitrine", "keo"] as const) {
    it(`gives every danger token a 6-digit hex, transparent or var() value (${charter})`, () => {
      for (const name of DANGER_RED_TOKENS) {
        expect(value(tokens, charter, name), name).toMatch(OPAQUE_TOKEN_VALUE);
      }
    });

    it(`has the same values as the other front, which imports the same file (${charter})`, () => {
      expect(findTokensImportViolations(WEB_ROOT, [GLOBALS])).toEqual([]);
      expect(findCharterFileCopies(WEB_ROOT)).toEqual([]);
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

  it("tints no red with an opacity modifier or a color function", () => {
    expect(
      findMatches(TRANSLUCENT_RED_CLASS, SOURCE_FILES, BACKOFFICE_ROOT),
    ).toEqual([]);
  });
});

// G3f (D73, 18 §5.1, 02 §21.3 point 6): tokens-backoffice.css declares `--*-bo-*` names only, and
// the file exists since DS-9. The other half (no -bo- name in apps/web) is in apps/web/tests.
describe("G3f: tokens-backoffice.css holds backoffice tokens only", () => {
  const file = path.join(SRC, "styles", "tokens-backoffice.css");
  const css = existsSync(file) ? readFileSync(file, "utf8") : "";

  it("exists and declares the rail, row, cell and control tokens of 17b §6.1", () => {
    expect(
      [
        "--spacing-bo-row-h",
        "--spacing-bo-cell-y",
        "--spacing-bo-cell-x",
        "--spacing-bo-rail-w",
        "--size-bo-control",
      ].filter((name) => !css.includes(`${name}:`)),
    ).toEqual([]);
  });

  it("declares nothing but -bo- names", () => {
    expect(findNonBoDeclarations(css)).toEqual([]);
  });

  // RUA-T2 (D88, RUA-01): the Lot 3bis tokens of the backoffice carry -bo-, a -bo- name outside
  // tokens-backoffice.css is no one's, and the two widths of the pages are in :root, never in @theme.
  it("declares the Lot 3bis tokens with -bo- names, the two containers in :root (G3f, G3i a)", () => {
    expect(findNonBoDeclarations(css)).toEqual([]);
    for (const name of [
      "--spacing-bo-panel-w",
      "--grid-bo-panel",
      "--size-bo-kbd",
      "--size-bo-label-dual-control",
    ]) {
      expect(css, name).toContain(`${name}:`);
    }
    expect(css).toMatch(
      /:root\s*\{\s*--container-bo-form: 52rem;\s*--container-bo-page: 60rem;\s*\}/,
    );
    expect(
      findNonBoDeclarations(
        "@theme static { --container-form: 28rem; --grid-bo-panel: 1fr; }",
      ),
    ).toEqual(['--container-form: no "-bo-" marker in tokens-backoffice.css']);
  });

  it("detects a plain name (self-check of the detector)", () => {
    expect(
      findNonBoDeclarations("@theme static { --color-brand-primary: red; }"),
    ).toHaveLength(1);
  });

  it("is imported by globals.css, after tokens.css", () => {
    const globals = readFileSync(path.join(SRC, "app", "globals.css"), "utf8");
    expect(globals.indexOf("tokens-backoffice.css")).toBeGreaterThan(
      globals.indexOf("tokens.css"),
    );
  });
});

// G8 backoffice half (02 §21.3 point 4): the KEO attribute and the font variables are set by the
// root layout and by no other file; the whole backoffice is KEO.
describe("the backoffice is KEO whole, set by the root layout alone", () => {
  const sources = SOURCE_FILES.filter((file) => /\.tsx?$/.test(file));
  const layout = "src/app/layout.tsx";

  it('sets data-theme="keo" on <html> in the root layout', () => {
    expect(readFileSync(path.join(BACKOFFICE_ROOT, layout), "utf8")).toMatch(
      /<html[^>]*data-theme="keo"/,
    );
  });

  it("uses the attribute and imports @influx/ui/fonts nowhere else", () => {
    const others = sources.filter(
      (file) =>
        relative(file) !== layout &&
        /data-theme|@influx\/ui\/fonts/.test(readFileSync(file, "utf8")),
    );
    expect(others.map(relative)).toEqual([]);
  });

  it("holds no copy of fonts.ts: the fonts are those of packages/ui, as in apps/web (G4f)", () => {
    expect(findCharterFileCopies(BACKOFFICE_ROOT)).toEqual([]);
    expect(readFileSync(path.join(BACKOFFICE_ROOT, layout), "utf8")).toContain(
      'from "@influx/ui/fonts"',
    );
  });
});

// The guards of the RK milestone on the backoffice sources (D75; 18 §5.1, TK7.1, TK7.3, TK7.5). A
// case that the code before the milestone fails is an `it.fails` named after the commit that frees
// it (RK-n); that commit turns it into a plain `it`. G3i (b) and TK7.2 read the build (RK-3, RK-5).
describe("G3i (a), TK7.3 and TK7.5: no inscribed KEO token, no fluid size, no smoothing on the document", () => {
  const tokens = readFileSync(TOKENS_FILE, "utf8");

  it("redefines no token of a namespace that Tailwind inscribes, color-mix in the tokens of RK-A only (G3i a)", () => {
    expect(findKeoTrapViolations(tokens, KEO_COLOR_MIX)).toEqual([]);
  });

  it("lets no fluid size nor letter-spacing through to KEO (TK7.3)", () => {
    expect(findFluidKeoTypography(tokens)).toEqual([]);
  });

  // RUA-T2 (RU-04, D88), RUB-09a: the four effects on a photo are read by the backoffice's list of
  // PHOTO_EFFECT_READERS alone (empty until RUC delivers the twin of the photo card: the members' module allows
  // nothing here); the detector is self-tested in the test-kit.
  it("reads the --effect-photo-* tokens in no module but PHOTO_EFFECT_READERS.backoffice (G8)", () => {
    expect(
      findPhotoEffectUse(BACKOFFICE_ROOT, PHOTO_EFFECT_READERS.backoffice),
    ).toEqual([]);
  });

  it("uses no class of the vitrine's fluid typography, the backoffice being KEO whole (TK7.3, G8 extended)", () => {
    expect(
      findVitrineTokenUse(
        BACKOFFICE_ROOT,
        ["src"],
        fluidTypographyClasses(tokens),
      ),
    ).toEqual([]);
  });

  it("declares no font smoothing on :root, html or body (TK7.5)", () => {
    const sheets = [
      TOKENS_FILE,
      path.join(BACKOFFICE_ROOT, TOKENS_BACKOFFICE),
      path.join(BACKOFFICE_ROOT, GLOBALS),
    ];
    expect(
      sheets.flatMap((sheet) =>
        findDocumentSmoothing(readFileSync(sheet, "utf8")),
      ),
    ).toEqual([]);
  });

  // G-4 (RUC-01): the status badge exists in the backoffice (20 §11.8), its error fill confined as
  // the members' (archives/jalons/ruc/modele-archi.md §9).
  it("paints badge-error-bg on the error badge alone, never a notice (TK7.5, D72)", () => {
    const badge = "src/components/ui/status-badge-classes.ts";
    expect(
      findTokenUseOutside(BACKOFFICE_ROOT, "badge-error-bg", [badge]),
    ).toEqual([]);
    // The reader is seen: another module in its place does not allow it.
    expect(
      findTokenUseOutside(BACKOFFICE_ROOT, "badge-error-bg", [
        "src/components/ui/notice-classes.ts",
      ]).join("\n"),
    ).toContain(badge);
  });
});

// G-9 (RUC-06; archives/jalons/ruc/modele-archi.md §9; 17b §4.9, §6.2): the fifth hue of the identified view is never an
// action, a success, an alert nor a screen's own colour: the classes of C62 and, since RUC-07, those of the photo
// card (▮ after the real name of the identified card) alone read it.
describe("G-9: the hue of the identified view in the classes of C62 and of the identified card alone", () => {
  const reader = "src/components/ui/identified-view-classes.ts";
  const readers = [reader, "src/components/ui/photo-card-classes.ts"];

  it("reads bo-identified-accent and bo-identified-bg in those two modules alone", () => {
    for (const token of ["bo-identified-accent", "bo-identified-bg"]) {
      expect(findTokenUseOutside(BACKOFFICE_ROOT, token, readers)).toEqual([]);
    }
    // The reader is seen: a screen in its place does not allow it.
    expect(
      findTokenUseOutside(BACKOFFICE_ROOT, "bo-identified-accent", [
        "src/components/IdentifiedSearchScreen.tsx",
      ]).join("\n"),
    ).toContain(reader);
  });
});

describe("G7: no Tailwind class conflict that cn() cannot resolve (10 #10)", () => {
  it("never sets two widths or two white-space values at the same variant in one class list", () => {
    const componentFiles = listFiles(SRC).filter((file) =>
      file.endsWith(".tsx"),
    );
    expect(findClassListConflicts(componentFiles, BACKOFFICE_ROOT)).toEqual([]);
  });

  it("keeps width and white-space out of the base classes of primitives", () => {
    const primitivesDir = path.join(SRC, "components", "ui");
    const primitiveFiles = existsSync(primitivesDir)
      ? listFiles(primitivesDir).filter((file) => file.endsWith(".tsx"))
      : [];
    expect(
      findPrimitiveBaseClassConflicts(primitiveFiles, BACKOFFICE_ROOT),
    ).toEqual([]);
  });
});

// J4S-7: the error collector sends location.pathname (error-collector.ts l. 42); a name or a handle
// in a backoffice path would reach `ops`. Segments are opaque identifiers or fixed words.
describe("J4S-7: no name or handle in a backoffice path", () => {
  it("carries no dynamic segment outside the closed list in any tree of src/app (L2AT-4)", () => {
    expect(
      findDynamicSegmentViolations(
        path.join(SRC, "app"),
        undefined,
        BACKOFFICE_STRUCTURAL_SEGMENTS,
      ),
    ).toEqual([]);
  });
});

describe("the relay is the only server endpoint (21 J1-C, 03 PP-12)", () => {
  it("has exactly one route file under src/app: the relay", () => {
    expect(findRouteFileViolations(BACKOFFICE_ROOT)).toEqual([]);
  });

  it("has no Pages Router directory, pages/ nor src/pages/ (18 §5 G5 b)", () => {
    expect(findPagesRouterDirectories(BACKOFFICE_ROOT)).toEqual([]);
  });

  it("keeps data-layer imports, Server Actions and environment reads out of the relay", () => {
    expect(findRelayContentViolations(BACKOFFICE_ROOT, PLATFORM_ROOT)).toEqual(
      [],
    );
  });

  it("reaches the API client along a single chain: route, relay, API client, config", () => {
    expect(findRelayImporterViolations(BACKOFFICE_ROOT, PLATFORM_ROOT)).toEqual(
      [],
    );
  });

  it("matches the pinned SHA-256 of the four relay files, the route here and the rest in packages/web-platform (T7.8)", () => {
    expect(
      findRelayFingerprintMismatches(BACKOFFICE_ROOT, PLATFORM_ROOT),
    ).toEqual([]);
  });

  // Formerly "the four relay files identical to those of apps/web": since PL-09 only the route is a
  // copy (arbitration PL-07 point 2); the three others live once, in packages/web-platform.
  it("keeps the route file identical to that of apps/web, and no copy of packages/web-platform in either front", () => {
    expect(readFileSync(path.join(BACKOFFICE_ROOT, RELAY_FILES.route))).toEqual(
      readFileSync(path.join(WEB_ROOT, RELAY_FILES.route)),
    );
    expect(findPlatformFileCopies(BACKOFFICE_ROOT, PLATFORM_ROOT)).toEqual([]);
    expect(findPlatformFileCopies(WEB_ROOT, PLATFORM_ROOT)).toEqual([]);
    expect(findPlatformExportViolations(PLATFORM_ROOT)).toEqual([]);
  });

  it("pins the browser relay client of packages/web-platform, absent from both fronts (J3 commit 12)", () => {
    expect(findBrowserRelayClientMismatches(PLATFORM_ROOT)).toEqual([]);
    for (const front of [BACKOFFICE_ROOT, WEB_ROOT]) {
      expect(
        existsSync(path.join(front, BROWSER_RELAY_CLIENT_FILE)),
        front,
      ).toBe(false);
    }
  });

  it("uses no storage API, and no network API outside the API client and the relay client", () => {
    const codeFiles = SOURCE_FILES.filter((file) => /\.tsx?$/.test(file));
    expect(findNetworkOrStorageUse(codeFiles, BACKOFFICE_ROOT)).toEqual([]);
    const platformFiles = listFiles(path.join(PLATFORM_ROOT, "src")).filter(
      (file) => /\.tsx?$/.test(file),
    );
    expect(
      findNetworkOrStorageUse(
        platformFiles,
        PLATFORM_ROOT,
        PLATFORM_NETWORK_FILES,
      ),
    ).toEqual([]);
  });
});

describe("French only while D36 is open (02 §8, 18 §5 annex 1)", () => {
  it("does not depend on next-intl", () => {
    const manifest = JSON.parse(
      readFileSync(path.join(BACKOFFICE_ROOT, "package.json"), "utf8"),
    ) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    expect(Object.keys(manifest.dependencies ?? {})).not.toContain("next-intl");
    expect(Object.keys(manifest.devDependencies ?? {})).not.toContain(
      "next-intl",
    );
    const importers = SOURCE_FILES.filter((file) =>
      importSpecifiers(readFileSync(file, "utf8")).some((specifier) =>
        /^next-intl(?:\/|$)/.test(specifier),
      ),
    ).map(relative);
    expect(importers).toEqual([]);
  });

  it("has a single label module, in French, and no translation file", () => {
    expect(listFiles(path.join(SRC, "messages")).map(relative)).toEqual([
      LABEL_MODULE,
    ]);
    expect(existsSync(path.join(SRC, "locales"))).toBe(false);
    expect(SOURCE_FILES.filter((file) => file.endsWith(".json"))).toEqual([]);
  });

  // 18 §5 annex 1 (a) and (b), EC-25 widened by 21 J1-J T-4.
  it("names no other file or directory of src/ after a language, and has no locales/ nor i18n/", () => {
    expect(languageNamedPaths(listFiles(SRC).map(relative))).toEqual([]);
  });

  it("detects a language-named path (self-check of the detector)", () => {
    expect(
      languageNamedPaths([
        LABEL_MODULE,
        "src/i18n/en.ts",
        "src/labels/pt-BR.ts",
        "src/labels/fr_FR.ts",
        "src/en/labels.ts",
        "src/app/locales/x.ts",
        "src/app/page.tsx",
        "src/server/relay.ts",
        "src/labels/french.ts",
      ]),
    ).toEqual([
      "src/i18n/en.ts",
      "src/labels/pt-BR.ts",
      "src/labels/fr_FR.ts",
      "src/en/labels.ts",
      "src/app/locales/x.ts",
    ]);
  });
});

describe("never indexed (03 §7.1, D12)", () => {
  it("sends X-Robots-Tag and the security headers of R7 on every path", async () => {
    expect(NOINDEX).toBe("noindex, nofollow, noarchive");
    expect(await nextConfig.headers?.()).toEqual([
      { source: "/:path*", headers: [...SECURITY_HEADERS] },
    ]);
    const byName = Object.fromEntries(
      SECURITY_HEADERS.map((header) => [header.key, header.value]),
    );
    expect(byName).toMatchObject({
      "X-Robots-Tag": NOINDEX,
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    });
    expect(byName["Content-Security-Policy"]).toContain(
      "frame-ancestors 'none'",
    );
    expect(byName["Strict-Transport-Security"]).toMatch(/^max-age=\d{8,}/);
  });

  it("builds the stricter CSP of 03 §6.5: a nonce, no Supabase host (18 T10.2, T10.3, J3S-7)", () => {
    const nonce = createNonce();
    expect(nonce).not.toBe(createNonce());
    const directives = contentSecurityPolicy(nonce).split("; ");
    expect(directives).toContain(`script-src 'self' 'nonce-${nonce}'`);
    expect(directives).toContain(`style-src 'self' 'nonce-${nonce}'`);
    expect(directives).toContain("img-src 'self' blob:");
    expect(contentSecurityPolicy(nonce)).not.toMatch(/unsafe-|supabase/);
  });
});

// G9 (D73; 02 §21.5 point 1, §21.9): the session is read by the shell alone, which hands it to the
// screens through useMe(). The detector is self-tested in the test-kit (TD1.12).
describe("G9: the session read confined to the backoffice shell", () => {
  it("imports readMe in Shell only, and reads GET /v1/bo/me in backoffice-auth only", () => {
    expect(
      findSessionReadViolations(BACKOFFICE_ROOT, {
        module: "src/components/backoffice-auth.ts",
        reader: "readMe",
        endpoint: "/v1/bo/me",
        shells: ["src/components/Shell.tsx"],
      }),
    ).toEqual([]);
  });
});

// RUJ-05b (E05b.2; jalons/ruj/modele-archi.md §5): one file opens a `BroadcastChannel`, so that what crosses from
// the decision screen to its tab is checked in one place.
const CHANNEL_OWNER = "src/lib/preview-channel.ts";

/** The files that name `BroadcastChannel` outside its owner: pure, self-tested below. */
function findChannelViolations(
  files: ReadonlyArray<readonly [string, string]>,
): string[] {
  return files
    .filter(
      ([file, text]) =>
        file !== CHANNEL_OWNER && /\bBroadcastChannel\b\s*\(/.test(text),
    )
    .map(([file]) => `${file}: a BroadcastChannel outside ${CHANNEL_OWNER}`);
}

describe("the channel of the submitted version has one reader", () => {
  it("opens a BroadcastChannel in preview-channel.ts alone", () => {
    const real = SOURCE_FILES.map(
      (file) => [relative(file), readFileSync(file, "utf8")] as const,
    );
    expect(real.map(([file]) => file)).toContain(CHANNEL_OWNER);
    expect(findChannelViolations(real)).toEqual([]);
    expect(
      findChannelViolations([
        ...real,
        ["src/components/Other.tsx", 'new BroadcastChannel("x");'],
      ]),
    ).toEqual([
      `src/components/Other.tsx: a BroadcastChannel outside ${CHANNEL_OWNER}`,
    ]);
  });
});

// F7 (17b §1.7) and RU-03, RU-20 (D88): the window thresholds are declared once, in CSS, beside the backoffice
// tokens: `bo-wide` (1536 px) then `bo-small` (768 px wide, 500 px high), nothing else. The one pre-existing
// guard counted one line per occurrence and expected a single declaring file; it now lists each file once
// (RUA-02, TD1: the only relaxation, named here) and adds what the second variant needs.
// G-10 (RUC-08, TD1: the one exception, named here; 02 §21.5 point 8): `small-window.ts` is the only file
// that may call `matchMedia`, so that no page is mounted for a window too small. It reads the text of
// `--query-bo-small`, declared once beside `bo-small` with the same text, and writes no length of its own;
// `innerWidth` and `innerHeight` are read nowhere.
const THRESHOLD_FILE = "src/styles/tokens-backoffice.css";
const SIZE_READER = "src/lib/small-window.ts";
// D104 (RUH R3j, the one exception, named here): the hover of the front follows the real pointer, with no media
// query. `globals.css` declares that variant, of this exact text, once; any other variant stays refused there.
const HOVER_VARIANT = "@custom-variant hover (&:hover);";
const BO_WIDE =
  /@custom-variant bo-wide \{\s*@media \(width >= 1536px\) \{\s*@slot;/;
const BO_SMALL =
  /@custom-variant bo-small \{\s*@media \(width < 768px\), \(height < 500px\) \{\s*@slot;/;

/** Violations of the thresholds' declaration, over [file, text] pairs: pure, self-tested below. */
function findThresholdViolations(
  files: ReadonlyArray<readonly [string, string]>,
): string[] {
  const variants = files.flatMap(([file, text]) =>
    [
      ...(file === GLOBALS ? text.replace(HOVER_VARIANT, "") : text).matchAll(
        /@custom-variant ([\w-]+)/g,
      ),
    ].map((match) => `${file}: ${match[1]}`),
  );
  const declaring = files.find(([file]) => file === THRESHOLD_FILE)?.[1] ?? "";
  return [
    ...variants
      .filter((entry) => !entry.startsWith(`${THRESHOLD_FILE}: `))
      .map((entry) => `outside ${THRESHOLD_FILE}: ${entry}`),
    ...(variants.join("|") ===
    `${THRESHOLD_FILE}: bo-wide|${THRESHOLD_FILE}: bo-small`
      ? []
      : [
          `expected exactly bo-wide then bo-small in ${THRESHOLD_FILE}, found [${variants.join(", ")}]`,
        ]),
    ...(BO_WIDE.test(declaring) ? [] : ["bo-wide is not at 1536 px wide"]),
    ...(BO_SMALL.test(declaring)
      ? []
      : ["bo-small is not at 768 px wide or 500 px high"]),
    ...files
      .filter(
        ([file, text]) =>
          /innerWidth|innerHeight/.test(text) ||
          (file !== SIZE_READER && /matchMedia/.test(text)),
      )
      .map(([file]) => `${file}: a window size read in JavaScript (RU-20)`),
    ...findQueryViolations(files, declaring),
  ];
}

/** `--query-bo-small`: declared once, with the text of `bo-small`; its reader writes no length. */
function findQueryViolations(
  files: ReadonlyArray<readonly [string, string]>,
  declaring: string,
): string[] {
  const tokens = files.flatMap(([file, text]) =>
    [...text.matchAll(/--query-bo-small:\s*([^;]+);/g)].map(
      (match) => [file, (match[1] ?? "").trim()] as const,
    ),
  );
  const variant = /@custom-variant bo-small \{\s*@media ([^{]+?)\s*\{/.exec(
    declaring,
  )?.[1];
  const [token] = tokens;
  const reader = files.find(([file]) => file === SIZE_READER)?.[1] ?? "";
  return [
    ...(tokens.length === 1 && token?.[0] === THRESHOLD_FILE
      ? token[1] === variant
        ? []
        : ["--query-bo-small is not the query of bo-small"]
      : [`expected --query-bo-small once, in ${THRESHOLD_FILE}`]),
    ...(/\d(?:px|rem|em)\b|\((?:width|height)\b/.test(reader)
      ? [`${SIZE_READER}: a length written in JavaScript (RU-20)`]
      : []),
  ];
}

describe("the workstation thresholds live in tokens-backoffice.css alone", () => {
  const read = (files: readonly string[]) =>
    files.map((file) => [relative(file), readFileSync(file, "utf8")] as const);
  const real = read(SOURCE_FILES);
  const declaring = real.find(([file]) => file === THRESHOLD_FILE)?.[1] ?? "";

  it("E19.1-CA06: declares bo-wide then bo-small there, at 1536 px wide and at md wide and 500 px high, and nowhere else", () => {
    expect(real.length).toBeGreaterThan(10);
    expect(findThresholdViolations(real)).toEqual([]);
    // Two files, each listed once: the guard no longer counts a line per occurrence. The reader of the
    // window's size joins the declaring file (G-10).
    expect(
      [
        ...new Set(
          findMatches(
            /@custom-variant|matchMedia|innerWidth|innerHeight/,
            SOURCE_FILES,
            BACKOFFICE_ROOT,
          ).map((match) => match.split(":")[0] ?? ""),
        ),
      ].sort(),
    ).toEqual([GLOBALS, SIZE_READER, THRESHOLD_FILE]);
  });

  it("reads the window in small-window.ts alone, through the query of bo-small written once, with no length (G-10, E19.1-T04)", () => {
    const reader = real.find(([file]) => file === SIZE_READER)?.[1] ?? "";
    expect(reader).toContain('"--query-bo-small"');
    const withReader = (text: string) => [
      ...real.filter(([file]) => file !== SIZE_READER),
      [SIZE_READER, text] as const,
    ];
    expect(
      findThresholdViolations(
        withReader(`${reader}\nexport const wide = window.innerWidth;`),
      ),
    ).toEqual([`${SIZE_READER}: a window size read in JavaScript (RU-20)`]);
    expect(
      findThresholdViolations(
        withReader(`${reader}\nconst query = "(width < 768px)";`),
      ),
    ).toEqual([`${SIZE_READER}: a length written in JavaScript (RU-20)`]);
    const others = real.filter(([file]) => file !== THRESHOLD_FILE);
    const withToken = (text: string) => [
      ...others,
      [THRESHOLD_FILE, text] as const,
    ];
    const moved = declaring.replace(
      "--query-bo-small: (width < 768px)",
      "--query-bo-small: (width < 767px)",
    );
    expect(moved).not.toBe(declaring);
    expect(findThresholdViolations(withToken(moved))).toEqual([
      "--query-bo-small is not the query of bo-small",
    ]);
    for (const files of [
      withToken(declaring.replace(/\n {2}--query-bo-small:[^;]+;/, "")),
      [
        ...real,
        [
          "src/app/globals.css",
          ":root { --query-bo-small: (width < 768px), (height < 500px); }",
        ] as const,
      ],
    ]) {
      expect(findThresholdViolations(files)).toEqual([
        `expected --query-bo-small once, in ${THRESHOLD_FILE}`,
      ]);
    }
  });

  // RU-20 (02 §21.5 point 8): the decision is pure, and what the shell applies through C67.
  it("E19.1-CA01, E19.1-CA05: mounts no page on arrival in a small window, keeps a held one hidden and unmounts any other (RU-20)", () => {
    const decisions = (["unknown", "large", "small"] as const).map((size) =>
      [
        [false, false],
        [true, false],
        [false, true],
        [true, true],
      ].map(([held, mounted]) =>
        mountDecision(size, held === true, mounted === true),
      ),
    );
    expect(decisions).toEqual([
      ["wait", "wait", "wait", "wait"],
      ["mount", "mount", "mount", "mount"],
      ["wait", "wait", "unmount", "keep-hidden"],
    ]);
  });

  it("refuses a third variant, a variant elsewhere, a reversed order, a moved threshold and a window read in JavaScript", () => {
    const others = real.filter(([file]) => file !== THRESHOLD_FILE);
    const withDeclaring = (text: string) =>
      [...others, [THRESHOLD_FILE, text] as const] as const;
    const third = `${declaring}\n@custom-variant bo-tall {\n  @media (height >= 900px) {\n    @slot;\n  }\n}\n`;
    expect(findThresholdViolations(withDeclaring(third))).toHaveLength(1);
    const elsewhere: ReadonlyArray<readonly [string, string]> = [
      ...real,
      [
        "src/app/globals.css",
        "@custom-variant bo-aside { @media (width >= 1px) { @slot; } }",
      ],
    ];
    expect(findThresholdViolations(elsewhere)).toEqual([
      "outside src/styles/tokens-backoffice.css: src/app/globals.css: bo-aside",
      expect.stringContaining("expected exactly bo-wide then bo-small"),
    ]);
    // the hover variant is admitted in globals.css alone, of its exact text, once (D104)
    const globalsText = real.find(([file]) => file === GLOBALS)?.[1] ?? "";
    expect(globalsText).toContain(HOVER_VARIANT);
    const hoverOutcome = (file: string, text: string) =>
      findThresholdViolations([
        ...real.filter(([name]) => name !== file),
        [file, text] as const,
      ]);
    expect(hoverOutcome(GLOBALS, `${globalsText}\n${HOVER_VARIANT}\n`)).toEqual(
      [
        "outside src/styles/tokens-backoffice.css: src/app/globals.css: hover",
        expect.stringContaining("expected exactly bo-wide then bo-small"),
      ],
    );
    expect(
      hoverOutcome(
        GLOBALS,
        globalsText.replace(HOVER_VARIANT, "@custom-variant hover (&:focus);"),
      ),
    ).toEqual([
      "outside src/styles/tokens-backoffice.css: src/app/globals.css: hover",
      expect.stringContaining("expected exactly bo-wide then bo-small"),
    ]);
    const hoverElsewhere = hoverOutcome("src/styles/other.css", HOVER_VARIANT);
    expect(hoverElsewhere).toEqual([
      "outside src/styles/tokens-backoffice.css: src/styles/other.css: hover",
      expect.stringContaining("expected exactly bo-wide then bo-small"),
    ]);
    const reversed = declaring.replace(
      /(@custom-variant bo-wide \{[\s\S]*?\n\}\n)([\s\S]*?)(@custom-variant bo-small \{[\s\S]*?\n\}\n)/,
      "$3$2$1",
    );
    expect(reversed).not.toBe(declaring);
    expect(findThresholdViolations(withDeclaring(reversed))).toEqual([
      expect.stringContaining("expected exactly bo-wide then bo-small"),
    ]);
    expect(
      findThresholdViolations(
        withDeclaring(declaring.replace("width >= 1536px", "width >= 1440px")),
      ),
    ).toEqual(["bo-wide is not at 1536 px wide"]);
    expect(
      findThresholdViolations([
        ...real,
        ["src/lib/probe.ts", "window.matchMedia('(width < 768px)')"],
      ]),
    ).toEqual(["src/lib/probe.ts: a window size read in JavaScript (RU-20)"]);
  });

  it("serves bo-wide after 2xl and bo-small after bo-wide, form: between sm: and md: (the real stylesheet, compiled)", async () => {
    const require = createRequire(import.meta.url);
    const globals = readFileSync(path.join(BACKOFFICE_ROOT, GLOBALS), "utf8");
    const compiler = await compile(globals, {
      base: path.dirname(path.join(BACKOFFICE_ROOT, GLOBALS)),
      loadStylesheet: async (id, base) => {
        const file = id.startsWith(".")
          ? path.resolve(base, id)
          : require.resolve(
              id === "tailwindcss" ? "tailwindcss/index.css" : id,
            );
        return {
          path: file,
          base: path.dirname(file),
          content: readFileSync(file, "utf8"),
        };
      },
    });
    const css = compiler.build([
      "bo-small:flex",
      "bo-wide:flex",
      "2xl:flex",
      "md:flex",
      "form:flex",
      "sm:flex",
      "max-form:flex",
    ]);
    const order = [
      "max-form",
      "sm",
      "form",
      "md",
      "\\32 xl",
      "bo-wide",
      "bo-small",
    ].map((variant) => css.indexOf(`.${variant}\\:flex`));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(css).toContain("@media (width >= 1536px)");
    expect(css).toContain("@media (width >= 640px)");
  });

  it("serves the hover of both fronts with no media query, before active: and aria-disabled: (D104, the real stylesheets, compiled)", async () => {
    const require = createRequire(import.meta.url);
    const texts = [BACKOFFICE_ROOT, WEB_ROOT].map((root) =>
      readFileSync(path.join(root, GLOBALS), "utf8"),
    );
    expect(texts.map((text) => text.split(HOVER_VARIANT).length - 1)).toEqual([
      1, 1,
    ]);
    for (const root of [BACKOFFICE_ROOT, WEB_ROOT]) {
      const compiler = await compile(
        readFileSync(path.join(root, GLOBALS), "utf8"),
        {
          base: path.dirname(path.join(root, GLOBALS)),
          loadStylesheet: async (id, base) => {
            const file = id.startsWith(".")
              ? path.resolve(base, id)
              : require.resolve(
                  id === "tailwindcss" ? "tailwindcss/index.css" : id,
                );
            return {
              path: file,
              base: path.dirname(file),
              content: readFileSync(file, "utf8"),
            };
          },
        },
      );
      const css = compiler.build([
        "hover:underline",
        "group-hover:underline",
        "group-hover/row:underline",
        "peer-hover:underline",
        "active:underline",
        "aria-disabled:underline",
      ]);
      expect(css).not.toContain("(hover: hover)");
      expect(css).toContain(".hover\\:underline:hover");
      const hover = css.indexOf(".hover\\:underline");
      const active = css.indexOf(".active\\:underline");
      const ariaDisabled = css.indexOf(".aria-disabled\\:underline");
      expect(hover).toBeGreaterThanOrEqual(0);
      expect(hover).toBeLessThan(active);
      expect(active).toBeLessThan(ariaDisabled);
    }
  });
});

// G4f (D73, 18 §5.1, TD1.9): self-hosted fonts, held once in packages/ui (the same check is in apps/web).
describe("G4f: fonts are unmodified, listed, licensed and within budget", () => {
  it("finds no violation in the fonts directory of packages/ui", () => {
    expect(findFontViolations(UI_ROOT)).toEqual([]);
  });
});

// TN9 (D74, SN-4): the section-link pills are gone, and the backoffice draws one <nav>, in its shell
// and the nav component extracted from it. Comment lines are skipped: they may speak of a <nav>.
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
              !/^\s*(?:\/\/|\*|\/\*)/.test(line) && /<nav(?![\w-])/.test(line),
          ),
    )
    .map(({ file }) => file);
}

function findSectionPills(sources: readonly SourceFile[]): string[] {
  return sources
    .filter(({ source }) => source.includes("sectionLinkClasses"))
    .map(({ file }) => file);
}

describe("TN9: no section-link pills, one <nav> in the backoffice (D74)", () => {
  const SHELL_NAV_FILES = [
    "src/components/Shell.tsx",
    "src/components/BoNav.tsx",
    // the views of a phone, in the band of the shell: they stand for the rail, which a small window hides (D58)
    "src/components/PhoneBand.tsx",
  ];
  const sources: SourceFile[] = SOURCE_FILES.filter((file) =>
    /\.tsx?$/.test(file),
  ).map((file) => ({
    file: relative(file),
    source: readFileSync(file, "utf8"),
  }));

  it("keeps no occurrence of sectionLinkClasses in src", () => {
    expect(findSectionPills(sources)).toEqual([]);
  });

  it("draws <nav> in the shell and its nav component only", () => {
    expect(sources.length).toBeGreaterThan(10);
    expect(findNavLandmarks(sources, SHELL_NAV_FILES)).toEqual([]);
  });

  it("refuses a made-up screen that draws its own <nav> or brings the pills back", () => {
    const fake = {
      file: "src/components/Fake.tsx",
      source:
        'const c = sectionLinkClasses(true);\nreturn <nav aria-label="x" />;',
    };
    expect(findNavLandmarks([fake], SHELL_NAV_FILES)).toEqual([fake.file]);
    expect(findSectionPills([fake])).toEqual([fake.file]);
    // A tag that opens its line and puts its attributes on the next ones.
    expect(
      findNavLandmarks(
        [
          {
            file: fake.file,
            source: 'return (\n  <nav\n    aria-label="x"\n  >',
          },
        ],
        SHELL_NAV_FILES,
      ),
    ).toEqual([fake.file]);
    expect(
      findNavLandmarks(
        [{ file: fake.file, source: "// never a <nav>\n * a <nav> here" }],
        SHELL_NAV_FILES,
      ),
    ).toEqual([]);
  });
});

// RUC-01 (D88; archives/jalons/ruc/modele-archi.md §9, G-2 to G-6): the folder of the twins, what it may
// import, the role colors and the state board. The twins themselves are held by G8 and G8b, run with
// the members' guards (apps/web/tests/guards.test.ts).
const BOARD_FORBIDDEN_MODULES = [
  "src/components/backoffice-api",
  "src/components/backoffice-auth",
  "src/messages/fr",
];

/** What a module of the folder never imports: labels, contracts, the API, the platform, Next.js. */
const PURE_FORBIDDEN_IMPORT =
  /^(?:@\/messages(?:\/|$)|@influx\/(?:contracts|web-platform)(?:\/|$)|next(?:\/|$))|(?:^|\/)backoffice-api$/;

function findImpureImports(
  sources: ReadonlyArray<{ file: string; source: string }>,
): string[] {
  return sources.flatMap(({ file, source }) =>
    importSpecifiers(source)
      .filter((specifier) => PURE_FORBIDDEN_IMPORT.test(specifier))
      .map((specifier) => `${file}: imports ${specifier}`),
  );
}

describe("E05.1-T10, G-2 and G-3: the folder of the backoffice components", () => {
  const rules = {
    directory: CATALOGUE_DIRECTORY,
    expectedModules: CATALOGUE_MODULES,
    uncalled: UNCALLED_MODULES,
  };

  it("holds exactly the listed modules, no barrel, and no screen imports an uncalled one", () => {
    expect(findCatalogueProblems(BACKOFFICE_ROOT, rules)).toEqual([]);
    expect(
      findCatalogueProblems(BACKOFFICE_ROOT, {
        ...rules,
        expectedModules: CATALOGUE_MODULES.slice(1),
        uncalled: [],
      }),
    ).toHaveLength(1);
  });

  it("imports neither labels, contracts, the API client, the platform nor Next.js", () => {
    const sources = SOURCE_FILES.filter((file) =>
      relative(file).startsWith(`${CATALOGUE_DIRECTORY}/`),
    ).map((file) => ({
      file: relative(file),
      source: readFileSync(file, "utf8"),
    }));
    expect(sources.length).toBeGreaterThan(CATALOGUE_MODULES.length);
    expect(findImpureImports(sources)).toEqual([]);
    const fake = {
      file: "src/components/ui/Fake.tsx",
      source: [
        'import { messages } from "@/messages/fr";',
        'import type { Role } from "@influx/contracts";',
        'import { read } from "../backoffice-api";',
        'import Link from "next/link";',
      ].join("\n"),
    };
    expect(findImpureImports([fake])).toHaveLength(4);
  });
});

// RUJ (jalons/ruj/modele-archi.md §7): the copies of screen in reprieve stay in the screens that hold them.
describe("RUJ, RUJ-T7: the copies of screen in reprieve", () => {
  it("E05.2-CA01, E05.4-CA01, E05.5-CA01, E05.6-CA01, E05.8-CA01: holds each copy in its listed files alone, and lists no file that lost it", () => {
    expect(
      findTransitionalCopies(BACKOFFICE_ROOT, TRANSITIONAL_COPIES),
    ).toEqual([]);
    // negative case: a file left out of a list is reported
    expect(
      findTransitionalCopies(
        BACKOFFICE_ROOT,
        TRANSITIONAL_COPIES.map((rule) => ({
          ...rule,
          files: rule.files.slice(1),
        })),
      ),
    ).toHaveLength(TRANSITIONAL_COPIES.length);
  });
});

describe("G-5 (G3g): the role colors in the role component of the backoffice alone", () => {
  it("uses them in BU/RoleBadge.tsx alone, whose label is required", () => {
    expect(
      findRoleColorUse(BACKOFFICE_ROOT, ROLE_COLOR_COMPONENTS.backoffice),
    ).toEqual([]);
    expect(findRoleColorUse(BACKOFFICE_ROOT, []).join("\n")).toContain(
      "src/components/ui/RoleBadge.tsx",
    );
  });
});

describe("G-6: the component state board of the backoffice", () => {
  const boardRules = {
    expectedFiles: STATE_BOARD_FILES,
    forbiddenPackages: ["@influx/web-platform", "@influx/contracts"],
    forbiddenModules: BOARD_FORBIDDEN_MODULES,
  };
  const configOf = (front: string) =>
    readFileSync(path.join(front, "src/config/state-board.ts"), "utf8")
      .replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "")
      .replace(/\s+/g, " ")
      .trim();

  it("holds the listed board files, which read no session, no API and no environment", () => {
    expect(findStateBoardViolations(BACKOFFICE_ROOT, boardRules)).toEqual([]);
    expect(
      findStateBoardViolations(BACKOFFICE_ROOT, {
        ...boardRules,
        expectedFiles: STATE_BOARD_FILES.slice(1),
      }),
    ).toHaveLength(1);
  });

  it("is opened by the configuration of apps/web, copied as it is, and by both locks alone", () => {
    expect(configOf(BACKOFFICE_ROOT)).toBe(configOf(WEB_ROOT));
    expect(configOf(BACKOFFICE_ROOT)).toContain("INFLUX_STATE_BOARD");
    expect(
      stateBoardConfig({
        INFLUX_ENV: "development",
        INFLUX_STATE_BOARD: "on",
      }).pageExtensions,
    ).toContain("board.tsx");
    for (const environment of [
      {},
      { INFLUX_ENV: "staging", INFLUX_STATE_BOARD: "on" },
      { INFLUX_ENV: "production", INFLUX_STATE_BOARD: "on" },
      { INFLUX_ENV: "development" },
    ]) {
      expect(stateBoardConfig(environment)).toEqual({});
    }
    expect(nextConfig).not.toHaveProperty("pageExtensions");
  });
});

// RUC-07 (10 RG71, RG76; 17b §4.9; D45, D46): a real name, a handle or the address of a profile leaves apps/api for
// the identified view alone. The structure says it: the identified card is drawn by one screen module (and the state
// board, with synthetic data), the worded row that holds the identity is read by that module alone, and the one screen
// that draws it returns nothing outside C62.
describe("RUC-07: no identity outside the identified view", () => {
  const RESULTS = "src/components/IdentifiedResults.tsx";
  const SCREEN = "src/components/IdentifiedSearchScreen.tsx";
  const sources = SOURCE_FILES.filter((file) => /\.tsx?$/.test(file)).map(
    (file) => ({ file: relative(file), source: readFileSync(file, "utf8") }),
  );
  type Source = (typeof sources)[number];

  const identifiedCardsIn = (files: readonly Source[]): string[] =>
    files
      .filter(({ source }) =>
        /<PhotoCard\b[^>]*?\bvariant="identified"/s.test(source),
      )
      .map(({ file }) => file)
      .sort();

  const importersOf = (module: string, files: readonly Source[]): string[] =>
    files
      .filter(({ source }) =>
        importSpecifiers(source).some((specifier) =>
          specifier.endsWith(`/${module}`),
        ),
      )
      .map(({ file }) => file)
      .sort();

  /** Whether what the component returns opens on the identified zone and closes it, nothing beside it. */
  const returnsInsideTheZone = (source: string): boolean =>
    /return \(\s*<IdentifiedView\s+variant="zone"[\s\S]*?<IdentifiedResults\b[\s\S]*?<\/IdentifiedView>\s*\);/.test(
      source,
    );

  it("draws the identified card in the results of the search and on the state board alone", () => {
    expect(identifiedCardsIn(sources)).toEqual([
      "src/app/state-board/identified.board.tsx",
      RESULTS,
    ]);
    const stray = {
      file: "src/components/Stray.tsx",
      source: '<PhotoCard\n  href="/x"\n  variant="identified"\n/>',
    };
    expect(identifiedCardsIn([stray])).toEqual([stray.file]);
  });

  it("reads the worded row, with its names and handles, in the results alone, drawn by the search screen alone, inside C62", () => {
    expect(
      sources
        .filter(({ source }) =>
          /import \{[^}]*\bcardViewOf\b[^}]*\} from "\.\/identified-search-view"/.test(
            source,
          ),
        )
        .map(({ file }) => file),
    ).toEqual([RESULTS]);
    expect(importersOf("IdentifiedResults", sources)).toEqual([SCREEN]);
    const screen = sources.find(({ file }) => file === SCREEN)?.source ?? "";
    expect(returnsInsideTheZone(screen)).toBe(true);
    // The detector sees a result drawn beside the zone.
    expect(
      returnsInsideTheZone(
        'return (\n <>\n <IdentifiedView variant="zone"></IdentifiedView>\n <IdentifiedResults />\n </>\n );',
      ),
    ).toBe(false);
  });
});

// RUL-T1 (RUL-01, G-RU; docs/mvp/22-refonte-ux-ui/02b §4): the names of the left column of the table of the doubles
// stay in the one place each row says; the folder of the catalogue holds one module per component (G-2, above).
describe("RUL-T1, G-RU: no double of 02b §4 comes back", () => {
  it("holds each name in its listed files alone, and lists no file that lost it", () => {
    expect(findTransitionalCopies(BACKOFFICE_ROOT, DUPLICATE_NAMES)).toEqual(
      [],
    );
  });

  it("sees a name that is gone and comes back, a name outside its module and a listed file that lost it", () => {
    expect(
      findTransitionalCopies(BACKOFFICE_ROOT, [
        {
          name: "a second queue template",
          pattern: /\bfunction QueueTemplate\b/,
          files: [],
        },
      ]),
    ).toHaveLength(1);
    expect(
      findTransitionalCopies(BACKOFFICE_ROOT, [
        {
          name: "a second section",
          pattern: /\bfunction Section\b/,
          files: ["src/components/QueueTemplate.tsx"],
        },
      ]),
    ).toHaveLength(2);
  });
});

// RUL-T2 (RUL-01): a label that no source names is not kept. The labels are French alone (D36); a label is a property
// of the module of labels, read by its name in the sources of the repository.
describe("RUL-T2: every label of the backoffice has a reader", () => {
  const MESSAGES_FILE = path.join(SRC, "messages", "fr.ts");
  // The frozen texts of the jalons (RUJ, RUK) are kept as they were written, read or not: by their last name.
  const FROZEN_NAMES = ["ruj", "ruk"].flatMap((jalon) =>
    Object.keys(
      JSON.parse(
        readFileSync(
          path.join(
            BACKOFFICE_ROOT,
            "tests",
            "fixtures",
            `frozen-keys-${jalon}.json`,
          ),
          "utf8",
        ),
      ) as Record<string, string>,
    ).map((key) => key.split(".").pop() as string),
  );
  const sources = readKeySources(
    [
      path.join(BACKOFFICE_ROOT, ".."),
      path.join(BACKOFFICE_ROOT, "..", "..", "packages"),
    ],
    [MESSAGES_FILE],
  );

  it("names no label that nothing reads", () => {
    expect(sources.length).toBeGreaterThan(100);
    expect(
      findUnreadMessageNames({
        messagesSource: readFileSync(MESSAGES_FILE, "utf8"),
        sources,
        exempt: FROZEN_NAMES,
      }),
    ).toEqual([]);
  });

  it("sees a label that nothing reads, and a frozen text that is read by no one (RUJ, the leave warning of the codes)", () => {
    // built here, so that this very file is not the reader of the label it invents
    const orphan = ["zz", "Orphan", "Label"].join("");
    expect(
      findUnreadMessageNames({
        messagesSource: `export const messages = {\n  group: {\n    ${orphan}: "x",\n  },\n};`,
        sources,
        exempt: [],
      }),
    ).toEqual([orphan]);
    expect(
      findUnreadMessageNames({
        messagesSource: readFileSync(MESSAGES_FILE, "utf8"),
        sources,
        exempt: [],
      }),
    ).toEqual([["leave", "Warning"].join("")]);
  });
});
