// RUA-03 (jalons/rua/03.md, modele-archi.md §5; 22-refonte-ux-ui/05 §1 to §3): the mockup comparison
// tool without a browser. The comparators of N1 and N2 and their tolerances, the options and masks
// of N3, the manifest of the frozen mockups (954e009) and the 147 states of the survey, RU-19 refused
// by the data, the couples (the member shell's from RUB line 11, screen × state of its mockup, A §6),
// the `visual` project defined only under E2E_VISUAL, its `app` spec apart, and no
// image under apps/web/e2e. File reading only: deterministic, run by `pnpm test` in CI.
import { createHash } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CASE_FLOORS as APP_CASE_FLOORS } from "../e2e/visual/app-case-floors";
import {
  expectedDifferences,
  RENAME_CAUSES,
  RENAME_DEVIATIONS,
  RUF_CAUSES,
  RUG_CAUSES,
  SUBMITTED_DEVIATIONS,
  type SubmittedDeviation,
} from "../e2e/visual/app-deviations";
import { RUH_CAUSES } from "../e2e/visual/app-deviations-ruh";
import { RUJ_CAUSES } from "../e2e/visual/app-deviations-ruj";
import { RUK_CAUSES } from "../e2e/visual/app-deviations-ruk";
import { RUL_CAUSES } from "../e2e/visual/app-deviations-rul";
import { CASE_FLOORS as MOCKUP_CASE_FLOORS } from "../e2e/visual/case-floors";
import {
  canonicalFamily,
  compareStructure,
  compareStyleRecord,
  compareStyles,
  isMaskKind,
  MASK_KINDS,
  N2_TOLERANCES,
  N3_SCREENSHOT_OPTIONS,
  normalizedAria,
  sameColor,
  withoutBorderOfNoWidth,
  zonesOf,
  type StyleRecord,
  type VisualColor,
} from "../e2e/support/visual/compare";
import {
  coupleProblems,
  VISUAL_COUPLES,
  type VisualCouple,
} from "../e2e/support/visual/couples";
import {
  CAMPAIGN_CARDS_MOCKUP_COMMIT,
  CAMPAIGN_CARDS_MOCKUP_MANIFEST,
  FAMILY_SAMPLES,
  INTRODUCTION_MOCKUP_COMMIT,
  INTRODUCTION_MOCKUP_MANIFEST,
  MESSAGING_MOCKUP_COMMIT,
  MESSAGING_MOCKUP_MANIFEST,
  MOCKUP_COMMIT,
  MOCKUP_DIRECTORY,
  MOCKUP_MANIFEST,
  MOCKUPS,
  mockupOf,
  statesOf,
  SURVEY_COUNTS,
  surveyCaptures,
  VISUAL_WINDOWS,
  visualWindowRefusal,
} from "../e2e/support/visual/mockups";

const WEB_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

/** The parse of `rgbaOf` (e2e/support/rendering.ts) for the two serializations of Chromium. */
function color(r: number, g: number, b: number, a = 1): VisualColor {
  return { r, g, b, a };
}

function record(overrides: Partial<StyleRecord> = {}): StyleRecord {
  return {
    probe: "heading",
    rank: 0,
    tag: "h1",
    colors: {
      color: color(240, 244, 242),
      "background-color": color(0, 0, 0, 0),
    },
    exact: { "font-size": "32px", "line-height": "40px", "padding-top": "0px" },
    family: "manrope",
    familyLoaded: true,
    stacking: { position: "static", zIndex: "auto" },
    box: { x: 240, y: 96, width: 640, height: 40 },
    ...overrides,
  };
}

describe("N1: structure and texts (05 §3)", () => {
  const aria = [
    '- navigation "Navigation principale":',
    '  - link "Accueil"',
    "- main:",
    '  - heading "Accueil" [level=1]',
    "  - text: 12 profils correspondent",
  ].join("\n");

  it("finds no difference between a page and itself", () => {
    expect(
      compareStructure({ aria, icons: ["home"] }, { aria, icons: ["home"] }),
    ).toEqual([]);
  });

  it("sees a wording that changed", () => {
    const differences = compareStructure(
      { aria, icons: [] },
      {
        aria: aria.replace('"Accueil" [level=1]', '"Accueil !" [level=1]'),
        icons: [],
      },
    );
    expect(differences).toHaveLength(1);
    expect(differences[0]).toMatch(/^aria line 4: .*Accueil !/);
  });

  it("excludes the {variable} values, and only them", () => {
    const other = aria.replace("12 profils", "40 profils");
    expect(
      compareStructure({ aria, icons: [] }, { aria: other, icons: [] }, [
        /\d+ profils/,
      ]),
    ).toEqual([]);
    expect(
      compareStructure({ aria, icons: [] }, { aria: other, icons: [] }),
    ).toHaveLength(1);
    expect(
      normalizedAria("- text: 12 profils, 3 profils", [/\d+ profils/]),
    ).toEqual(["- text: {variable}, {variable}"]);
  });

  it("sees the zones in another order", () => {
    const swapped = [
      "- main:",
      '  - heading "Accueil" [level=1]',
      "  - text: 12 profils correspondent",
      '- navigation "Navigation principale":',
      '  - link "Accueil"',
    ].join("\n");
    expect(zonesOf(normalizedAria(aria))).toEqual([
      'navigation "Navigation principale"',
      "main",
    ]);
    const differences = compareStructure(
      { aria, icons: [] },
      { aria: swapped, icons: [] },
    );
    expect(differences[0]).toBe(
      'zones: navigation "Navigation principale" | main → main | navigation "Navigation principale"',
    );
  });

  it("counts a line added or removed once, without shifting the lines after it (RUB-11)", () => {
    const added = aria.replace(
      "- main:",
      ['  - link "Campagnes"', "- main:"].join("\n"),
    );
    expect(
      compareStructure({ aria, icons: [] }, { aria: added, icons: [] }),
    ).toEqual(['aria line 3: null → "  - link \\"Campagnes\\""']);
    expect(
      compareStructure({ aria: added, icons: [] }, { aria, icons: [] }),
    ).toEqual(['aria line 3: "  - link \\"Campagnes\\"" → null']);
    // A button that became a link: its line differs, the link's address is one line more.
    expect(
      compareStructure(
        { aria: '- button "English"\n- main', icons: [] },
        { aria: '- link "English":\n  - /url: /en\n- main', icons: [] },
      ),
    ).toEqual([
      'aria line 1: "- button \\"English\\"" → "- link \\"English\\":"',
      'aria line 2: null → "  - /url: /en"',
    ]);
  });

  it("drops an unnamed image and a text repeating its holder's name, keeps any other (RUB-11)", () => {
    // A mockup's link holds its icon (`<svg>` in the tree) and its text; the application's, its
    // text alone (icon `aria-hidden`): the same link, the icons compared apart.
    const mockup = [
      '- link "Accueil":',
      '  - /url: "#contenu"',
      "  - img",
      "  - text: Accueil",
    ].join("\n");
    const app = ['- link "Accueil":', "  - /url: /fr/marque"].join("\n");
    expect(
      compareStructure(
        { aria: mockup, icons: ["house"] },
        { aria: app, icons: ["house"] },
        [/(?<=\/url: ).+/],
      ),
    ).toEqual([]);
    // Negative cases: a named image, a text other than the name, the same text out of its holder.
    expect(normalizedAria('- img "Logo"')).toEqual(['- img "Logo"']);
    expect(
      normalizedAria(['- link "Accueil":', "  - text: Accueil !"].join("\n")),
    ).toEqual(['- link "Accueil":', "  - text: Accueil !"]);
    expect(
      normalizedAria(
        ['- link "Accueil":', "  - /url: /", "- text: Accueil"].join("\n"),
      ),
    ).toEqual(['- link "Accueil":', "  - /url: /", "- text: Accueil"]);
  });

  it("sees an icon replaced or moved", () => {
    expect(
      compareStructure(
        { aria, icons: ["home", "search"] },
        { aria, icons: ["search", "home"] },
      ),
    ).toEqual(["icons: home,search → search,home"]);
  });
});

describe("N2: computed styles and geometry (05 §3)", () => {
  it("finds no difference between an element and itself", () => {
    expect(compareStyleRecord(record(), record())).toEqual([]);
  });

  it("equals color-mix and rgba at equal value, sees a channel off by one", () => {
    // `color(srgb 0.0392157 0.0784314 0.117647 / 0.5)` and `rgba(10, 20, 30, 0.5)`, as rgbaOf reads them.
    const mixed = color(0.0392157 * 255, 0.0784314 * 255, 0.117647 * 255, 0.5);
    expect(sameColor(mixed, color(10, 20, 30, 0.5))).toBe(true);
    expect(sameColor(mixed, color(11, 20, 30, 0.5))).toBe(false);
    expect(sameColor(color(10, 20, 30, 0.5), color(10, 20, 30, 0.51))).toBe(
      false,
    );
    expect(sameColor(null, null)).toBe(true);
    expect(sameColor(null, color(0, 0, 0))).toBe(false);
    const differences = compareStyleRecord(
      record(),
      record({ colors: { ...record().colors, color: color(241, 244, 242) } }),
    );
    expect(differences).toEqual([
      "heading[0] <h1> color: rgba(240, 244, 242, 1) → rgba(241, 244, 242, 1)",
    ]);
  });

  it("allows 1 px on a position, a width, a height; not 2", () => {
    expect(N2_TOLERANCES.geometryPx).toBe(1);
    const moved = (box: Partial<StyleRecord["box"]>) =>
      compareStyleRecord(
        record(),
        record({ box: { ...record().box, ...box } }),
      );
    expect(moved({ x: 241, width: 639.5, height: 41 })).toEqual([]);
    expect(moved({ x: 242 })).toEqual([
      "heading[0] <h1> x: 240 → 242 (2.00 px > 1 px)",
    ]);
    // A line more: a multiple of the line height, far beyond the pixel.
    expect(moved({ height: 80 })).toHaveLength(1);
  });

  it("has no tolerance on a size, a spacing, a line height", () => {
    for (const [property, value] of [
      ["font-size", "32.5px"],
      ["line-height", "41px"],
      ["padding-top", "1px"],
    ] as const) {
      expect(
        compareStyleRecord(
          record(),
          record({ exact: { ...record().exact, [property]: value } }),
        ),
        property,
      ).toHaveLength(1);
    }
  });

  it("sees another family, a family not loaded, another stacking", () => {
    expect(
      compareStyleRecord(record(), record({ family: "source sans 3" })),
    ).toEqual(["heading[0] <h1> font family: manrope → source sans 3"]);
    expect(
      compareStyleRecord(record(), record({ familyLoaded: false })),
    ).toEqual(["heading[0] <h1> font loaded: true → false"]);
    expect(
      compareStyleRecord(
        record(),
        record({ stacking: { position: "sticky", zIndex: "auto" } }),
      ),
    ).toEqual(["heading[0] <h1> stacking: static/auto → sticky/auto"]);
  });

  it("pairs the elements by rank and sees one missing on either side", () => {
    const second = record({ rank: 1, tag: "p" });
    expect(compareStyles([record(), second], [record(), second])).toEqual([]);
    expect(compareStyles([record(), second], [record()])).toEqual([
      "heading[1] <p>: missing from the candidate",
    ]);
    expect(compareStyles([record()], [record(), second])).toEqual([
      "heading[1] <p>: missing from the reference",
    ]);
  });

  it("reads a family of next/font and of a mockup alike, a fallback apart", () => {
    expect(canonicalFamily("__Manrope_3c2a1b")).toBe("manrope");
    expect(canonicalFamily('"Manrope"')).toBe("manrope");
    expect(canonicalFamily("__Source_Sans_3_a1b2c3")).toBe("source sans 3");
    expect(canonicalFamily("Source Sans 3")).toBe("source sans 3");
    expect(canonicalFamily("Manrope Fallback")).toBe("manrope fallback");
  });

  it("reads the constants of fonts.ts as their typeface, a closed list (RUB-11)", () => {
    expect(canonicalFamily("__SOURCE_SANS_LATIN_9f8e7d")).toBe("source sans 3");
    expect(canonicalFamily("__MANROPE_LATIN_EXT_9f8e7d")).toBe("manrope");
    expect(canonicalFamily("__SOURCE_SANS_LATIN_Fallback_9f8e7d")).toBe(
      "source sans latin fallback",
    );
    expect(canonicalFamily("Inter Latin")).toBe("inter latin");
  });

  it("reads a border of no width as no border, whatever its style and color; not a border of 1 px (RUB-11)", () => {
    const tailwind = record({
      exact: {
        "border-top-width": "0px",
        "border-top-style": "solid",
        "border-left-width": "1px",
        "border-left-style": "solid",
      },
      colors: {
        "border-top-color": color(42, 47, 44),
        "border-left-color": color(42, 47, 44),
      },
    });
    const mockup = record({
      exact: {
        ...tailwind.exact,
        "border-top-style": "none",
        "border-left-style": "dashed",
      },
      colors: {
        "border-top-color": color(244, 246, 245),
        "border-left-color": color(244, 246, 245),
      },
    });
    expect(withoutBorderOfNoWidth(tailwind).exact["border-top-style"]).toBe(
      "none",
    );
    expect(withoutBorderOfNoWidth(tailwind).colors["border-top-color"]).toBe(
      null,
    );
    expect(
      compareStyleRecord(
        withoutBorderOfNoWidth(mockup),
        withoutBorderOfNoWidth(tailwind),
      ),
    ).toEqual([
      "heading[0] <h1> border-left-color: rgba(244, 246, 245, 1) → rgba(42, 47, 44, 1)",
      "heading[0] <h1> border-left-style: dashed → solid",
    ]);
  });
});

describe("N3: captures and masks (05 §3)", () => {
  it("allows 0.5 % of a zone beyond a distance of 0.1", () => {
    expect(N3_SCREENSHOT_OPTIONS.maxDiffPixelRatio).toBe(0.005);
    expect(N3_SCREENSHOT_OPTIONS.threshold).toBe(0.1);
  });

  it("masks photos and logos, current dates, the account address, the environment band: nothing else", () => {
    expect([...MASK_KINDS].sort()).toEqual(
      [
        "account-email",
        "current-time",
        "environment-banner",
        "logo",
        "photo",
      ].sort(),
    );
    expect(isMaskKind("photo")).toBe(true);
    expect(isMaskKind("title")).toBe(false);
  });
});

/** The options of `#demo-state` of a mockup, read in its HTML. */
function selectorOptions(html: string): string[] {
  const select = /<select id="demo-state">([\s\S]*?)<\/select>/.exec(html);
  return [...(select?.[1] ?? "").matchAll(/<option value="([^"]*)"/g)].map(
    (option) => option[1] ?? "",
  );
}

describe(`the frozen mockups (${MOCKUP_COMMIT}, 05 §1)`, () => {
  const files = [
    ...readdirSync(MOCKUP_DIRECTORY).filter((file) =>
      /^proto-.*\.html$/.test(file),
    ),
    ...readdirSync(path.join(MOCKUP_DIRECTORY, "assets")).map(
      (file) => `assets/${file}`,
    ),
  ].sort();

  it("has the SHA-256 of its frozen commit for every proto-*.html and every asset, nothing more", () => {
    // Four closed manifests, no file in two: the survey of the Lot 3bis, the messaging of the Lot 4,
    // the introductions of the L4B, the campaign cards of D131.
    const frozen = [
      ...Object.entries(MOCKUP_MANIFEST).map(
        ([file, sha]) => [file, sha, MOCKUP_COMMIT] as const,
      ),
      ...Object.entries(MESSAGING_MOCKUP_MANIFEST).map(
        ([file, sha]) => [file, sha, MESSAGING_MOCKUP_COMMIT] as const,
      ),
      ...Object.entries(INTRODUCTION_MOCKUP_MANIFEST).map(
        ([file, sha]) => [file, sha, INTRODUCTION_MOCKUP_COMMIT] as const,
      ),
      ...Object.entries(CAMPAIGN_CARDS_MOCKUP_MANIFEST).map(
        ([file, sha]) => [file, sha, CAMPAIGN_CARDS_MOCKUP_COMMIT] as const,
      ),
    ];
    expect(files).toEqual(frozen.map(([file]) => file).sort());
    for (const [file, frozenSha, commit] of frozen) {
      // The manifest is computed on the committed blobs (LF): fold the CRLF of a Windows checkout.
      const bytes = readFileSync(path.join(MOCKUP_DIRECTORY, file));
      const sha = createHash("sha256")
        .update(
          Buffer.from(
            bytes.toString("latin1").replaceAll("\r\n", "\n"),
            "latin1",
          ),
        )
        .digest("hex");
      expect(sha, `${file} changed after ${commit}: tell the founder`).toBe(
        frozenSha,
      );
    }
  });

  it("counts 23 mockups, 138 states of the selector, 9 of the anchor, 147 states, 588 captures", () => {
    expect(MOCKUPS.map((mockup) => mockup.file)).toEqual(
      files.filter(
        (file) =>
          file.startsWith("proto-") &&
          !Object.hasOwn(MESSAGING_MOCKUP_MANIFEST, file) &&
          !Object.hasOwn(INTRODUCTION_MOCKUP_MANIFEST, file) &&
          !Object.hasOwn(CAMPAIGN_CARDS_MOCKUP_MANIFEST, file),
      ),
    );
    const sum = (count: (mockup: (typeof MOCKUPS)[number]) => number) =>
      MOCKUPS.reduce((total, mockup) => total + count(mockup), 0);
    expect(MOCKUPS).toHaveLength(SURVEY_COUNTS.mockups);
    expect(sum((mockup) => mockup.selectorStates.length)).toBe(
      SURVEY_COUNTS.selectorStates,
    );
    expect(sum((mockup) => mockup.anchorStates.length)).toBe(
      SURVEY_COUNTS.anchorStates,
    );
    expect(sum((mockup) => statesOf(mockup).length)).toBe(SURVEY_COUNTS.states);
    expect(surveyCaptures()).toHaveLength(SURVEY_COUNTS.captures);
  });

  it("lists the options of each mockup's selector, in order, and its default among them", () => {
    for (const mockup of MOCKUPS) {
      const html = readFileSync(
        path.join(MOCKUP_DIRECTORY, mockup.file),
        "utf8",
      );
      expect(mockup.selectorStates, mockup.file).toEqual(selectorOptions(html));
      const fallback = /<body[^>]*data-default="([^"]+)"/.exec(html)?.[1];
      expect(mockup.selectorStates, mockup.file).toContain(fallback);
      for (const state of mockup.anchorStates) {
        expect(mockup.selectorStates, `${mockup.file}#${state}`).not.toContain(
          state,
        );
      }
    }
  });

  it("names the 9 states of the anchor of 05 §1", () => {
    expect(
      MOCKUPS.flatMap((mockup) =>
        mockup.anchorStates.map((state) => `${mockup.file}#${state}`),
      ),
    ).toEqual([
      "proto-entree.html#email-createur",
      "proto-profil-marque.html#modif-1",
      "proto-profil-marque.html#modif-3",
      "proto-profil.html#etape-2",
      "proto-profil.html#etape-4",
      "proto-profil.html#modif-1",
      "proto-profil.html#modif-2",
      "proto-profil.html#modif-4",
      "proto-profil.html#modif-5",
    ]);
  });

  it("samples one state per family, a state of its mockup", () => {
    for (const [family, sample] of Object.entries(FAMILY_SAMPLES)) {
      const mockup = mockupOf(sample.file);
      expect(mockup.family, family).toBe(family);
      expect(statesOf(mockup), family).toContain(sample.state);
    }
    expect(() => mockupOf("ecran-1-accueils.html")).toThrow(/not a mockup/);
  });
});

describe("RU-19: the backoffice from 768 to 1 023 px is out of N1 to N3", () => {
  it("has no window of the backoffice in that band", () => {
    for (const space of ["backoffice", "small-window"] as const) {
      for (const window of VISUAL_WINDOWS[space]) {
        expect(
          visualWindowRefusal(space, window),
          `${space} ${window.width}`,
        ).toBeNull();
      }
    }
    expect(VISUAL_WINDOWS.member.map((window) => window.width)).toEqual([
      375, 768, 1280, 1440,
    ]);
  });

  it("refuses 768 and 1 023 to the backoffice, allows 767, 1 024 and 768 to the members", () => {
    expect(
      visualWindowRefusal("backoffice", { width: 768, height: 1024 }),
    ).toMatch(/^RU-19/);
    expect(
      visualWindowRefusal("backoffice", { width: 1023, height: 768 }),
    ).toMatch(/^RU-19/);
    expect(
      visualWindowRefusal("small-window", { width: 900, height: 600 }),
    ).toMatch(/^RU-19/);
    expect(
      visualWindowRefusal("backoffice", { width: 767, height: 900 }),
    ).toBeNull();
    expect(
      visualWindowRefusal("backoffice", { width: 1024, height: 768 }),
    ).toBeNull();
    expect(
      visualWindowRefusal("member", { width: 768, height: 1024 }),
    ).toBeNull();
  });
});

/** The couples of RUL line 03: the states that had none (the entry, the account, the steps of the profiles modified). */
const RUL_03_COUPLES: ReadonlySet<string> = new Set([
  "E20.3:email-codes",
  "E20.3:email-fait",
  "E20.6:donnees",
  "E20.7:supprimer",
  "E03.8:modif-1",
  "E03.8:modif-2",
  "E03.8:modif-4",
  "E03.8:modif-5",
  "E10.7:modif-1",
  "E10.7:modif-3",
  "E11.2:email-createur",
]);

describe("the couples mockup ↔ application", () => {
  const couple = (overrides: Partial<VisualCouple> = {}): VisualCouple => ({
    id: "E04:matin",
    mockup: { file: "proto-bo-accueil.html", state: "matin" },
    app: {
      front: "backoffice",
      path: "/accueil",
      load: { space: "backoffice", options: {} },
      ready: "main h1",
    },
    structure: { mockup: "body", app: "body" },
    parts: [],
    matrix: [{ name: "E04-S01", mockup: "main h1", app: "main h1" }],
    zones: [{ name: "main", mockup: "main", app: "main" }],
    masks: [],
    variables: [],
    ...overrides,
  });

  it("are valid: the four states of the member shell from RUB line 11, the four of the entry from RUE line 02, the four of the code from RUE line 03, the three of the details from RUE line 04, the five of the account from RUE lines 07 and 08 the four of the verifications from RUI line 02 and the four of the audience from RUI line 03 and the brand page from RUI line 05 and the two steps of the profile wizard from RUF line 03 and the two states of its third step from RUF line 04 and the four states of the brand's wizard from RUF line 08 and step 1 of the campaign wizard from RUG line 02 and its steps 2 and 3 from RUG line 03 and its steps 4 and 5 from RUG line 04 and its review (three states) and the page sent from RUG line 05 and the feed (two states) and the record of a creator from RUG line 08, each a couple that can be compared", () => {
    expect(VISUAL_COUPLES.map((each) => each.id)).toEqual([
      "E01.0:marque-neuve",
      "E01.0:marque",
      "E01.0:createur-neuf",
      "E01.0:createur",
      "E01.1:marque-neuve",
      "E11.1:porte",
      "E11.2:email",
      "E11.2:email-erreur",
      "E11.3:connexion",
      "E11.4:code",
      "E11.4:code-connexion",
      "E11.4:code-erreur",
      "E11.4:code-aide",
      "E11.5:infos-marque",
      "E11.6:infos-createur",
      "E11.7:autre-role",
      "E20.1:hub",
      "E20.2:infos",
      "E20.3:email",
      "E20.4:preferences",
      "E20.5:sessions",
      "E14.1:hub",
      "E14.1:hub-vide",
      "E14.2:propriete",
      "E14.2:propriete-envoyee",
      "E14.3:audience",
      "E14.3:audience-examen",
      "E14.3:audience-refusee",
      "E14.3:audience-accordee",
      "E14.4:contestation",
      "E14.4:contestation-envoyee",
      "E14.4:contestation-maintenue",
      "E14.4:contestation-infirmee",
      "E05b.1:createur",
      "E03.1:etape-1",
      "E03.2:etape-2",
      "E03.3:etape-3",
      "E03.3:etape-3-tout",
      "E03.4:etape-4",
      "E03.5:etape-5",
      "E03.6:verifier",
      "E03.7:profil",
      "E03.8:modif-3",
      "E10.1:etape-1",
      "E10.2:etape-2",
      "E10.2:etape-2-vide",
      "E10.3:etape-3",
      "E10.4:verifier",
      "E10.4:verifier-complet",
      "E10.5:envoye",
      "E10.6:profil",
      "E10.7:modif-2",
      "E07.1:etape-1",
      "E07.2:etape-2",
      "E07.3:etape-3",
      "E07.4:etape-4",
      "E07.5:etape-5",
      "E07.6:verifier",
      "E07.6:verifier-complet",
      "E07.6:profil-attente",
      "E07.7:envoyee",
      "E12.1:liste",
      "E12.1:pause",
      "E12.1:un-brouillon",
      "E12.1:neuve",
      "E18.1:publiee",
      "E18.1:pause",
      "E18.1:close",
      "E18.1:validation",
      "E18.1:corriger",
      "E08.1:fil",
      "E08.1:vide",
      "E08.2:fiche",
      "E04.1:matin",
      "E04.1:calme",
      "E16.1:file",
      "E16.1:file-retard",
      "E16.1:file-vide",
      "E16.2:inscrits",
      "E16.2:inscrits-recherche",
      "E05.1:decision",
      "E05.1:modification",
      "E05.1:refus",
      "E05.1:publie",
      "E05b.2:soumise",
      "E19.1:provisoire",
      "E06.1:marque",
      "E06.1:calme",
      "E06.1:corriger",
      "E06.2:createur",
      "E17.1:ouverte",
      "E17.1:validation",
      "E17.1:pause",
      "E17.1:close",
      "E17.1:corriger",
      "E13.1:prerempli",
      "E13.1:libre",
      "E13.1:vide",
      "E13.1:chargement",
      "E21.1:synchro",
      "E21.1:synchro-normaux",
      "E21.2:dv-liste",
      "E21.3:dv",
      "E21.3:dv-degrade",
      "E21.4:invitations",
      "E21.4:invitation-creee",
      "E21.5:comptes",
      "E21.6:apollo",
      "E21.7:sante",
      "E02.1:resultats",
      "E02.1:chargement",
      "E02.1:vide",
      "E02b.1:profil",
      "E02b.1:ajoute",
      "E02b.1:galerie",
      "E09.1:liste",
      "E09.1:liste-vide",
      "E09.2:selection",
      "E09.2:tableau",
      "E09.3:demande",
      "E09.3:demande-envoyee",
      "E15.1:avant",
      "E15.1:apres",
      "E15.1:non-publie",
      "E15.1:sans-visuel",
      "E20.3:email-codes",
      "E20.3:email-fait",
      "E20.6:donnees",
      "E20.7:supprimer",
      "E03.8:modif-1",
      "E03.8:modif-2",
      "E03.8:modif-4",
      "E03.8:modif-5",
      "E10.7:modif-1",
      "E10.7:modif-3",
      "E11.2:email-createur",
    ]);
    expect(new Set(VISUAL_COUPLES.map((each) => each.mockup.file))).toEqual(
      new Set([
        "proto-accueils.html",
        "proto-entree.html",
        "proto-compte.html",
        "proto-verifications.html",
        "proto-marque.html",
        "proto-profil.html",
        "proto-profil-marque.html",
        "proto-campagne.html",
        "proto-mes-campagnes.html",
        "proto-campagne-marque.html",
        "proto-campagnes-createur.html",
        "proto-bo-accueil.html",
        "proto-bo-campagne.html",
        "proto-bo-listes.html",
        "proto-bo-decision.html",
        "proto-bo-mobile.html",
        "proto-bo-fiche-compte.html",
        "proto-bo-recherche.html",
        "proto-bo-admin.html",
        "proto-recherche.html",
        "proto-profil-anonyme.html",
        "proto-selections.html",
        "proto-apercu.html",
      ]),
    );
    expect(coupleProblems(VISUAL_COUPLES)).toEqual([]);
    expect(coupleProblems([couple()])).toEqual([]);
    for (const each of VISUAL_COUPLES.filter((one) =>
      one.id.startsWith("E01.0:"),
    )) {
      // S02 to S16 but S08 and S09 (proto-compte's), the zones of A §6, the address masked only.
      expect(each.matrix.map((line) => line.name)).toEqual(
        [2, 3, 4, 5, 6, 7, 10, 11, 12, 13, 14, 15, 16].map(
          (line) => `E01.0-S${String(line).padStart(2, "0")}`,
        ),
      );
      expect(each.parts.map((part) => part.name)).toEqual([
        "header",
        "navigation",
        "state",
        "foot",
      ]);
      expect(each.zones.map((zone) => zone.name)).toEqual([
        "column",
        "header",
        "navigation",
      ]);
      expect(each.masks.map((mask) => mask.kind)).toEqual(["account-email"]);
      expect(each.app.front).toBe("web");
    }
  });

  it("hold the eleven couples of the entry: the visitor, the head and the main read part by part, the lines of E11a §3 and E11b §3, no mask", () => {
    const entry = VISUAL_COUPLES.filter(
      (one) => one.id.startsWith("E11") && !RUL_03_COUPLES.has(one.id),
    );
    const names = (index: number) =>
      (entry[index]?.matrix ?? []).map((line) => line.name).sort();
    expect(names(0)).toEqual(
      [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `E11.1-S0${n}`),
    );
    expect(names(1)).toEqual([1, 2, 3, 4, 5, 7, 9].map((n) => `E11.2-S0${n}`));
    expect(names(2)).toEqual(
      [1, 2, 3, 4, 5, 6, 7, 9].map((n) => `E11.2-S0${n}`),
    );
    expect(names(3)).toEqual([1, 2, 3].map((n) => `E11.3-S0${n}`));
    // RUE-03: the code (E11.4), after a wrong code, with its panel of help.
    const code = (lines: readonly number[]) =>
      lines.map((n) => `E11.4-S${String(n).padStart(2, "0")}`).sort();
    const codeLines = [1, 2, 3, 4, 5, 8, 9, 10, 12];
    expect(names(4)).toEqual(code(codeLines));
    expect(names(5)).toEqual(code(codeLines));
    expect(names(6)).toEqual(code([...codeLines, 7]));
    expect(names(7)).toEqual(code([...codeLines, 13, 14, 15, 16, 17]));
    // RUE-04: screen 3 of each door (a brand shows neither S09 nor S10, E11-Q15) and the account of the other role.
    const line = (screen: string, lines: readonly number[]) =>
      lines.map((n) => `${screen}-S${String(n).padStart(2, "0")}`).sort();
    expect(names(8)).toEqual(
      line("E11.5", [1, 2, 3, 5, 6, 8, 11, 12, 13, 14, 15]),
    );
    expect(names(9)).toEqual(line("E11.6", [1, 2, 3, 4, 6, 7, 8, 9]));
    expect(names(10)).toEqual(line("E11.7", [1, 2, 3, 4, 5]));
    for (const each of entry) {
      expect(each.app.load).toEqual({ space: "visitor" });
      expect(each.app.front).toBe("web");
      expect(each.parts.map((part) => part.name)).toEqual(["header", "main"]);
      expect(each.zones.map((zone) => zone.name)).toEqual(["header", "main"]);
      expect(each.masks).toEqual([]);
      expect(each.windows).toBeUndefined();
    }
    // The states that show an address or a mistake bring the page there by a gesture; the others are read as drawn.
    expect(entry.map((one) => one.app.prepare !== undefined)).toEqual([
      false,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
    ]);
  });

  it("hold the five couples of the account: a brand seeded, the page read whole against its mockup, the lines of E20a and E20b §3, the address masked where the mockup writes it", () => {
    const account = VISUAL_COUPLES.filter(
      (one) => one.id.startsWith("E20") && !RUL_03_COUPLES.has(one.id),
    );
    const line = (screen: string, lines: readonly number[]) =>
      lines.map((n) => `${screen}-S${String(n).padStart(2, "0")}`);
    expect(account.map((one) => one.matrix.map((probe) => probe.name))).toEqual(
      [
        line("E20.1", [1, 2, 3, 4, 5, 6]),
        // S09, the status, is the mockup's alone (E20-Q2): N1 shows it, no line of N2 compares it
        line("E20.2", [1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13]),
        // the first step of the change of address: the two states with a request open need a loader that no one writes (EC-RUE-08-1)
        line("E20.3", [1, 3, 5, 6]),
        line("E20.4", [1, 2, 3, 4, 5, 7, 8]),
        line("E20.5", [1, 2, 3, 4, 5, 6, 7, 8]),
      ],
    );
    for (const each of account) {
      expect(each.mockup.file).toBe("proto-compte.html");
      expect(each.app.front).toBe("web");
      expect(each.app.load).toEqual({
        space: "brand",
        options: { profile: "draft" },
      });
      expect(each.parts).toEqual([]);
      expect(each.zones.map((zone) => zone.name)).toEqual(["content"]);
      expect(each.windows).toBeUndefined();
    }
    expect(account.map((one) => one.masks.length)).toEqual([1, 1, 0, 0, 0]);
    for (const mask of account.flatMap((one) => one.masks)) {
      expect(mask.kind).toBe("account-email");
    }
  });

  it("hold the eleven couples of RUL line 03: each state answered without a request that changes anything, its lines of E20a, E20b, E03b, E10b and E11a, the address masked nowhere", () => {
    const own = VISUAL_COUPLES.filter((one) => RUL_03_COUPLES.has(one.id));
    expect(own.map((one) => one.id)).toEqual([...RUL_03_COUPLES]);
    expect(own.every((one) => one.app.prepare !== undefined)).toBe(true);
    expect(own.map((one) => one.mockup.file)).toEqual([
      "proto-compte.html",
      "proto-compte.html",
      "proto-compte.html",
      "proto-compte.html",
      "proto-profil.html",
      "proto-profil.html",
      "proto-profil.html",
      "proto-profil.html",
      "proto-profil-marque.html",
      "proto-profil-marque.html",
      "proto-entree.html",
    ]);
    for (const each of own) {
      expect(each.app.front, each.id).toBe("web");
      expect(each.masks, each.id).toEqual([]);
      expect(each.matrix.length, each.id).toBeGreaterThan(0);
    }
  });

  it("hold the twelve couples of the verifications: a creator seeded as each state draws him, the page read whole against its mockup, the lines of E14 §3, no mask", () => {
    const own = VISUAL_COUPLES.filter((one) => one.id.startsWith("E14"));
    const line = (screen: string, lines: readonly number[]) =>
      lines.map((n) => `${screen}-S${String(n).padStart(2, "0")}`);
    expect(own.map((one) => one.matrix.map((probe) => probe.name))).toEqual([
      // S01, the entry of the sub-menu, is the shell's: out of the page compared here
      line("E14.1", [2, 3, 4, 5, 7, 8, 9, 10, 11]),
      line("E14.1", [2, 4, 6, 10, 11]),
      line("E14.2", [1, 2, 3, 4, 5, 6, 7]),
      line("E14.2", [1, 3, 5, 8, 9]),
      line("E14.3", [1, 3, 4, 5, 6]),
      line("E14.3", [1, 4, 7]),
      line("E14.3", [1, 8]),
      line("E14.3", [1, 9, 11]),
      line("E14.4", [1, 2, 3, 4, 5]),
      line("E14.4", [1, 6, 7]),
      line("E14.4", [1, 7, 8]),
      line("E14.4", [1, 7, 8]),
    ]);
    for (const each of own) {
      expect(each.mockup.file).toBe("proto-verifications.html");
      expect(each.app.front).toBe("web");
      expect(each.app.load.space).toBe("creator");
      expect(each.parts).toEqual([]);
      expect(each.zones.map((zone) => zone.name)).toEqual(["content"]);
      expect(each.masks).toEqual([]);
      expect(each.windows).toBeUndefined();
    }
    // A request is opened by the member's gestures alone, in the two states of the proof and the two of the
    // deposit (E14-Q2); the refusal and the grant are seeded. The four states of the appeal follow the member's own
    // link from the hub, the decisions written by the database after his send.
    expect(own.map((one) => one.app.prepare !== undefined)).toEqual([
      false,
      false,
      true,
      true,
      true,
      true,
      false,
      false,
      true,
      true,
      true,
      true,
    ]);
  });

  it("hold for each couple the deviations granted at F1 and written in the journal, each a line of N1 to N3 in a window of its space (05 §3)", () => {
    expect(Object.keys(SUBMITTED_DEVIATIONS).sort()).toEqual(
      VISUAL_COUPLES.map((each) => each.id).sort(),
    );
    const [, journal] = readFileSync(
      path.resolve(
        WEB_ROOT,
        "../../docs/mvp/22-refonte-ux-ui/06b-ecarts-et-anomalies.md",
      ),
      "utf8",
    ).split("## 7. Journal des écarts accordés");
    for (const [id, deviations] of Object.entries(SUBMITTED_DEVIATIONS)) {
      const ids = deviations.map((deviation) => deviation.id);
      expect(new Set(ids).size, id).toBe(ids.length);
      for (const deviation of deviations) {
        // Every difference is granted (RUFT-1): a status other than granted fails. Those of RUB, RUE and RUI
        // carry their identifier in the journal of 06b §7 with the founder's consent (rue-fiche invariant 13);
        // those of RUF and of RUG were granted at F1 by cause, so that their `why` is one of RUF_CAUSES or
        // RUG_CAUSES, and 06b §7 names that list and its number, never an identifier per difference (checked below).
        if (deviation.id.startsWith("RENAME-")) {
          expect(deviation.id.startsWith(`RENAME-${id}-D`), deviation.id).toBe(
            true,
          );
          expect(deviation.status, deviation.id).toBe("granted");
          expect(Object.values(RENAME_CAUSES), deviation.id).toContain(
            deviation.why,
          );
        } else if (deviation.id.startsWith("RUG-")) {
          expect(id, deviation.id).toMatch(/^E(07|08|12|18)\./);
          expect(deviation.status, deviation.id).toBe("granted");
          expect(Object.values(RUG_CAUSES), deviation.id).toContain(
            deviation.why,
          );
        } else if (deviation.id.startsWith("RUH-")) {
          expect(deviation.status, deviation.id).toBe("granted");
          expect(deviation.id.startsWith(`RUH-${id}-D`), deviation.id).toBe(
            true,
          );
          expect(Object.values(RUH_CAUSES), deviation.id).toContain(
            deviation.why,
          );
        } else if (deviation.id.startsWith("RUJ-")) {
          // The dashboard (01b), the list of queue 1 (02), the registered members (04), the decision on a brand profile (05), its submitted version (05b) and the window too small (10) of RUJ: written by cause, submitted to the founder at F1 of RUJ, then granted in 06b §7.
          expect(deviation.status, deviation.id).toBe("submitted");
          expect(id, deviation.id).toMatch(
            /^(E04\.1|E16\.[12]|E05\.1|E05b\.2|E19\.1):/,
          );
          expect(deviation.id.startsWith(`RUJ-${id}-D`), deviation.id).toBe(
            true,
          );
          expect(Object.values(RUJ_CAUSES), deviation.id).toContain(
            deviation.why,
          );
        } else if (deviation.id.startsWith("RUK-")) {
          // The brand record (01, 02), the creator record (03), the campaign record (04), the identified search (05), the synchronisation failures (06, with E16.2), the actions awaiting a second administrator (07), the invitations and the internal accounts (08), the Apollo settings (09) of RUK: written by cause, submitted to the founder at F1a and F1b of RUK, then granted in 06b §7. D131 adds the cards of the feed, on E08.1 and on the brand's review E07.6.
          expect(deviation.status, deviation.id).toBe("submitted");
          expect(id, deviation.id).toMatch(
            /^(E06\.[12]|E07\.6|E08\.1|E17\.1|E13\.1|E16\.2|E21\.[1-7]):/,
          );
          expect(deviation.id.startsWith(`RUK-${id}-D`), deviation.id).toBe(
            true,
          );
          expect(Object.values(RUK_CAUSES), deviation.id).toContain(
            deviation.why,
          );
        } else if (deviation.id.startsWith("RUL-")) {
          // The search (E02.1), the anonymous profile (E02b.1), the selections (E09.1 to E09.3) and the preview of the creator (E15.1) of RUL-02, the account (E20.3, E20.6, E20.7), the profile steps (E03.8, E10.7) and the creator's door (E11.2) of RUL-03: written by cause, granted at F1 of RUL in 06b §7.
          expect(deviation.status, deviation.id).toBe("granted");
          expect(id, deviation.id).toMatch(
            /^(E02\.1|E02b\.1|E09\.[123]|E15\.1|E20\.[367]|E03\.8|E10\.7|E11\.2):/,
          );
          expect(deviation.id.startsWith(`RUL-${id}-D`), deviation.id).toBe(
            true,
          );
          expect(Object.values(RUL_CAUSES), deviation.id).toContain(
            deviation.why,
          );
        } else if (deviation.id.startsWith("RUF-")) {
          expect(deviation.status, deviation.id).toBe("granted");
          expect(id, deviation.id).toMatch(/^E(03|10)\./);
          expect(Object.values(RUF_CAUSES), deviation.id).toContain(
            deviation.why,
          );
        } else {
          expect(deviation.status, deviation.id).toBe("granted");
          expect(journal, `${id} ${deviation.id}`).toContain(
            `(${deviation.id})`,
          );
        }
        expect(deviation.why.length, deviation.id).toBeGreaterThan(20);
        for (const width of deviation.widths) {
          expect([375, 768, 1024, 1280, 1440], deviation.id).toContain(width);
        }
        for (const line of deviation.lines) {
          expect(line, deviation.id).toMatch(/^N[123] /);
        }
      }
      expect(
        expectedDifferences(deviations, 1280).every((line) =>
          line.startsWith("1280: "),
        ),
      ).toBe(true);
    }
  });

  it("keeps the differences of RUF granted by cause: the list and its number in 06b §7, the bound pinned, no identifier per difference (RUFT-1)", () => {
    const [, journal] = readFileSync(
      path.resolve(
        WEB_ROOT,
        "../../docs/mvp/22-refonte-ux-ui/06b-ecarts-et-anomalies.md",
      ),
      "utf8",
    ).split("## 7. Journal des écarts accordés");
    const line = (journal ?? "")
      .split("\n")
      .find((each) => each.includes("`RUF_CAUSES`"));
    expect(line, "the line of 06b §7 that grants RUF by cause").toBeDefined();
    // « Environ 400 écarts visuels en 40 causes (`RUF_CAUSES`, … »: the number of causes is the number of keys.
    const stated =
      /Environ 400 écarts visuels en (\d+) causes \(`RUF_CAUSES`/.exec(
        line ?? "",
      );
    expect(stated?.[1], "the number of causes in 06b §7").toBe(
      String(Object.keys(RUF_CAUSES).length),
    );
    const deviations = Object.values(SUBMITTED_DEVIATIONS)
      .flat()
      .filter((deviation) => deviation.id.startsWith("RUF-"));
    // « Environ 400 »: the bound of 300 granted at F1 (2026-12-06) raised at the closing, for the same causes and no new nature of
    // difference: the recalibration on D97 (RUF-X) writes the lines by cause and by set of widths, 385 differences instead of about 300;
    // a difference beyond it goes back to the founder.
    expect(deviations.length).toBeGreaterThan(0);
    expect(deviations.length).toBeLessThanOrEqual(400);
    // Every cause is used (`zone` and `reviewZone` say the same words), and none is kept for a difference that no longer shows.
    expect(
      [...new Set(deviations.map((deviation) => deviation.why))].sort(),
    ).toEqual([...new Set(Object.values(RUF_CAUSES))].sort());
    expect(journal).not.toMatch(/RUF-\d{2}-[DT]\d/);
  });

  it("keeps the differences of RUG granted by cause: the list and its number in 06b §7, the bound pinned, no identifier per difference (RUGT-4)", () => {
    const [, journal] = readFileSync(
      path.resolve(
        WEB_ROOT,
        "../../docs/mvp/22-refonte-ux-ui/06b-ecarts-et-anomalies.md",
      ),
      "utf8",
    ).split("## 7. Journal des écarts accordés");
    const line = (journal ?? "")
      .split("\n")
      .find((each) => each.includes("`RUG_CAUSES`"));
    expect(line, "the line of 06b §7 that grants RUG by cause").toBeDefined();
    // « 179 écarts visuels en 13 causes (`RUG_CAUSES`, … »: the number of causes is the number of keys, and the
    // number of differences is the bound pinned below.
    const stated = /(\d+) écarts visuels en (\d+) causes \(`RUG_CAUSES`/.exec(
      line ?? "",
    );
    expect(stated?.[2], "the number of causes in 06b §7").toBe(
      String(Object.keys(RUG_CAUSES).length),
    );
    const deviations = Object.values(SUBMITTED_DEVIATIONS)
      .flat()
      .filter((deviation) => deviation.id.startsWith("RUG-"));
    const RUG_DEVIATIONS_BOUND = 179;
    // The bound granted at F1 (2026-12-10): the number of differences written by cause and by set of widths; a
    // difference beyond it goes back to the founder.
    expect(deviations.length).toBeGreaterThan(0);
    expect(stated?.[1], "the bound of differences in 06b §7").toBe(
      String(RUG_DEVIATIONS_BOUND),
    );
    expect(deviations.length).toBeLessThanOrEqual(RUG_DEVIATIONS_BOUND);
    // Every cause is used, and none is kept for a difference that no longer shows.
    expect(
      [...new Set(deviations.map((deviation) => deviation.why))].sort(),
    ).toEqual([...new Set(Object.values(RUG_CAUSES))].sort());
    expect(journal).not.toMatch(/RUG-E\d{2}\.\d:[^\s]+-D\d/);
  });

  it("keeps the differences of RUH granted by cause: the list and its number in 06b §7, the bound pinned, no replaced line without its older one (F1 of RUH, Q8 b)", () => {
    const [, journal] = readFileSync(
      path.resolve(
        WEB_ROOT,
        "../../docs/mvp/22-refonte-ux-ui/06b-ecarts-et-anomalies.md",
      ),
      "utf8",
    ).split("## 7. Journal des écarts accordés");
    const line = (journal ?? "")
      .split("\n")
      .find((each) => each.includes("`RUH_CAUSES`"));
    const stated = /(\d+) écarts visuels en (\d+) causes \(`RUH_CAUSES`/.exec(
      line ?? "",
    );
    expect(stated?.[2], "the number of causes in 06b §7").toBe(
      String(Object.keys(RUH_CAUSES).length),
    );
    const deviations = Object.values(SUBMITTED_DEVIATIONS)
      .flat()
      .filter((deviation) => deviation.id.startsWith("RUH-"));
    const RUH_DEVIATIONS_BOUND = 77;
    expect(stated?.[1], "the bound of differences in 06b §7").toBe(
      String(RUH_DEVIATIONS_BOUND),
    );
    expect(deviations.length).toBeGreaterThan(0);
    expect(deviations.length).toBeLessThanOrEqual(RUH_DEVIATIONS_BOUND);
    expect(
      [...new Set(deviations.map((deviation) => deviation.why))].sort(),
    ).toEqual([...new Set(Object.values(RUH_CAUSES))].sort());
    for (const [id, couple] of Object.entries(SUBMITTED_DEVIATIONS)) {
      for (const width of [375, 768, 1280, 1440]) {
        const shown = couple.filter((each) => each.widths.includes(width));
        const older = shown.flatMap((each) => each.lines);
        for (const gone of shown.flatMap((each) => each.replaces ?? [])) {
          const at = older.indexOf(gone);
          expect(at, `${id} at ${width}: ${gone}`).toBeGreaterThanOrEqual(0);
          older.splice(at, 1);
        }
      }
    }
  });

  // The rename INFLUX → INFLUXX (9c4e4d21), granted as one cause by the founder on 2026-12-10 (option 1). The bounds are
  // pinned here and stated in 06b §7: a couple or a difference beyond them goes back to the founder.
  const RENAME_COUPLES_BOUND = 39;
  const RENAME_DEVIATIONS_BOUND = 62;

  /** What the grant of the rename forbids: a bound passed, another cause, another status, a couple that does not exist. */
  function renameProblems(
    rename: Readonly<Record<string, readonly SubmittedDeviation[]>>,
  ): string[] {
    const problems: string[] = [];
    const couples = Object.keys(rename);
    const deviations = Object.values(rename).flat();
    if (couples.length > RENAME_COUPLES_BOUND) {
      problems.push(
        `${couples.length} couples beyond the bound of ${RENAME_COUPLES_BOUND}`,
      );
    }
    if (deviations.length > RENAME_DEVIATIONS_BOUND) {
      problems.push(
        `${deviations.length} differences beyond the bound of ${RENAME_DEVIATIONS_BOUND}`,
      );
    }
    for (const [id, each] of Object.entries(rename)) {
      if (!(id in SUBMITTED_DEVIATIONS)) problems.push(`${id}: not a couple`);
      for (const deviation of each) {
        if (!deviation.id.startsWith(`RENAME-${id}-D`)) {
          problems.push(`${deviation.id}: not an identifier of ${id}`);
        }
        if (deviation.status !== "granted") {
          problems.push(`${deviation.id}: not granted`);
        }
        if (!Object.values(RENAME_CAUSES).includes(deviation.why as never)) {
          problems.push(`${deviation.id}: not a cause of the rename`);
        }
      }
    }
    const used = new Set(deviations.map((deviation) => deviation.why));
    for (const cause of Object.values(RENAME_CAUSES)) {
      if (!used.has(cause)) problems.push("a cause of the rename is unused");
    }
    return problems;
  }

  it("keeps the differences of the rename granted as one cause: the list, its number and its bounds in 06b §7, pinned, no identifier per difference", () => {
    const [, journal] = readFileSync(
      path.resolve(
        WEB_ROOT,
        "../../docs/mvp/22-refonte-ux-ui/06b-ecarts-et-anomalies.md",
      ),
      "utf8",
    ).split("## 7. Journal des écarts accordés");
    const line = (journal ?? "")
      .split("\n")
      .find((each) => each.includes("`RENAME_CAUSES`"));
    expect(line, "the line of 06b §7 that grants the rename").toBeDefined();
    // « 62 écarts visuels en 1 cause (`RENAME_CAUSES`, … ) sur 39 couples »: the numbers of 06b §7 are the pinned bounds and
    // the number of causes is the number of keys.
    const stated =
      /(\d+) écarts visuels en (\d+) cause \(`RENAME_CAUSES`[^|]*?sur (\d+) couples/.exec(
        line ?? "",
      );
    expect(stated?.[2], "the number of causes in 06b §7").toBe(
      String(Object.keys(RENAME_CAUSES).length),
    );
    expect(stated?.[1], "the bound of differences in 06b §7").toBe(
      String(RENAME_DEVIATIONS_BOUND),
    );
    expect(stated?.[3], "the bound of couples in 06b §7").toBe(
      String(RENAME_COUPLES_BOUND),
    );
    expect(renameProblems(RENAME_DEVIATIONS)).toEqual([]);
    expect(Object.keys(RENAME_DEVIATIONS)).toHaveLength(RENAME_COUPLES_BOUND);
    expect(Object.values(RENAME_DEVIATIONS).flat()).toHaveLength(
      RENAME_DEVIATIONS_BOUND,
    );
    expect(journal).not.toMatch(/RENAME-E\d{2}\.\d:[^\s]+-D\d/);
  });

  it("goes red when the rename passes its bounds, takes another cause, another status or a couple of its own", () => {
    const [couple, first] = Object.entries(RENAME_DEVIATIONS)[0] ?? [];
    const sample = first?.[0];
    if (couple === undefined || sample === undefined) {
      throw new Error("no deviation of the rename");
    }
    const extra = (id: string): SubmittedDeviation => ({
      ...sample,
      id: `RENAME-${id}-D99`,
    });
    // One difference more on a couple that has some: past the bound of differences, not of couples.
    expect(
      renameProblems({
        ...RENAME_DEVIATIONS,
        [couple]: [...(RENAME_DEVIATIONS[couple] ?? []), extra(couple)],
      }),
    ).toEqual([
      `${RENAME_DEVIATIONS_BOUND + 1} differences beyond the bound of ${RENAME_DEVIATIONS_BOUND}`,
    ]);
    // One couple more, which the rename does not touch: past both bounds.
    const untouched = Object.keys(SUBMITTED_DEVIATIONS).find(
      (id) => !(id in RENAME_DEVIATIONS),
    );
    expect(untouched, "a couple the rename does not touch").toBeDefined();
    expect(
      renameProblems({
        ...RENAME_DEVIATIONS,
        [untouched ?? ""]: [extra(untouched ?? "")],
      }),
    ).toEqual([
      `${RENAME_COUPLES_BOUND + 1} couples beyond the bound of ${RENAME_COUPLES_BOUND}`,
      `${RENAME_DEVIATIONS_BOUND + 1} differences beyond the bound of ${RENAME_DEVIATIONS_BOUND}`,
    ]);
    // Another cause, another status: the first difference of the couple replaced by an altered copy.
    const rest = (RENAME_DEVIATIONS[couple] ?? []).slice(1);
    expect(
      renameProblems({
        ...RENAME_DEVIATIONS,
        [couple]: [
          { ...sample, why: "Something else, not the label." },
          ...rest,
        ],
      }),
    ).toEqual([`${sample.id}: not a cause of the rename`]);
    expect(
      renameProblems({
        ...RENAME_DEVIATIONS,
        [couple]: [{ ...sample, status: "submitted" }, ...rest],
      }),
    ).toEqual([`${sample.id}: not granted`]);
    // A couple that does not exist.
    expect(
      renameProblems({ ...RENAME_DEVIATIONS, "E99.9:nothing": [] }),
    ).toContain("E99.9:nothing: not a couple");
  });

  it("refuses a line E..-S.. as identifier, a state other than the mockup's, a line of another screen", () => {
    expect(coupleProblems([couple({ id: "E01.0-S02" as never })])).toEqual([
      "E01.0-S02: not an identifier E..:<state>",
    ]);
    expect(coupleProblems([couple({ id: "E04:calme" })])).toEqual([
      "E04:calme: the state of the identifier is not matin",
    ]);
    expect(
      coupleProblems([
        couple({
          matrix: [{ name: "E05-S01", mockup: "main h1", app: "main h1" }],
        }),
      ]),
    ).toEqual(["E04:matin: E05-S01 is not a line of the matrix of E04"]);
    expect(
      coupleProblems([
        couple({
          matrix: [{ name: "E04.1-S01", mockup: "main h1", app: "main h1" }],
        }),
      ]),
    ).toEqual(["E04:matin: E04.1-S01 is not a line of the matrix of E04"]);
  });

  it("refuses a backoffice couple at 900 px, a foreign mask, an unknown state or mockup", () => {
    expect(
      coupleProblems([couple({ windows: [{ width: 900, height: 800 }] })]),
    ).toEqual([expect.stringMatching(/^E04:matin: RU-19/)]);
    expect(
      coupleProblems([
        couple({
          masks: [{ kind: "title" as never, mockup: "h1", app: "h1" }],
        }),
      ]),
    ).toEqual(['E04:matin: "title" is not a mask of 05 §3']);
    expect(
      coupleProblems([
        couple({
          id: "E04:nuit",
          mockup: { file: "proto-bo-accueil.html", state: "nuit" },
        }),
      ]),
    ).toEqual(["E04:nuit: nuit is not a state of proto-bo-accueil.html"]);
    expect(
      coupleProblems([
        couple({ id: "E04:a", mockup: { file: "proto-x.html", state: "a" } }),
      ]),
    ).toEqual(["E04:a: proto-x.html is not a mockup"]);
  });

  it("refuses an identifier that is not E..:<state>, twice the same, an empty matrix or no zone", () => {
    expect(coupleProblems([couple({ id: "E4:matin" })])).toEqual([
      "E4:matin: not an identifier E..:<state>",
    ]);
    expect(coupleProblems([couple(), couple()])).toEqual([
      "E04:matin: declared twice",
    ]);
    expect(coupleProblems([couple({ matrix: [], zones: [] })])).toEqual([
      "E04:matin: no line of the N2 matrix",
      "E04:matin: no N3 zone",
    ]);
  });
});

describe("the `visual` project exists only under E2E_VISUAL (modele-archi.md §5)", () => {
  const initial = process.env.E2E_VISUAL;

  afterEach(() => {
    if (initial === undefined) delete process.env.E2E_VISUAL;
    else process.env.E2E_VISUAL = initial;
    vi.resetModules();
  });

  async function config(value: string | undefined) {
    if (value === undefined) delete process.env.E2E_VISUAL;
    else process.env.E2E_VISUAL = value;
    vi.resetModules();
    return (await import("../playwright.config")).default;
  }

  it("unset: chromium ignores e2e/visual/, no project `visual`, no reference template", async () => {
    const unset = await config(undefined);
    const names = (unset.projects ?? []).map((project) => project.name);
    expect(names).toEqual(["chromium", "social", "charter-headings"]);
    const chromium = unset.projects?.[0];
    const ignored = [chromium?.testIgnore ?? []].flat() as RegExp[];
    expect(
      ignored.some((pattern) => pattern.test("e2e/visual/survey.spec.ts")),
    ).toBe(true);
    // SAET-1: the three files of the social API double, in a project of one worker, and only there.
    const social = unset.projects?.[1];
    expect(social?.workers).toBe(1);
    for (const file of [
      "e2e/social-double.spec.ts",
      "e2e/social-screens.spec.ts",
      "e2e/social-consent-journey.spec.ts",
    ]) {
      expect(ignored.some((pattern) => pattern.test(file))).toBe(true);
      expect((social?.testMatch as RegExp).test(file)).toBe(true);
    }
    expect(unset.snapshotPathTemplate).toBeUndefined();
    expect(unset.globalSetup).toBe("./e2e/global-setup.ts");
  });

  it("mockup: the project alone, fr-FR and reduced motion, no server, no global setup, never -u", async () => {
    const mockup = await config("mockup");
    expect((mockup.projects ?? []).map((project) => project.name)).toEqual([
      "visual",
    ]);
    const visual = mockup.projects?.[0];
    expect(visual?.use?.locale).toBe("fr-FR");
    expect(visual?.use?.reducedMotion).toBe("reduce");
    const match = visual?.testMatch as RegExp;
    expect(match.test("e2e/visual/survey.spec.ts")).toBe(true);
    expect(match.test("e2e/visual/mockup-self.spec.ts")).toBe(true);
    expect(match.test("e2e/visual/app.spec.ts")).toBe(false);
    expect(match.test("e2e/backoffice.spec.ts")).toBe(false);
    expect(mockup.webServer).toEqual([]);
    expect(mockup.globalSetup).toBeUndefined();
    expect(mockup.updateSnapshots).toBe("none");
    expect(mockup.snapshotPathTemplate).toMatch(
      /^\{testDir\}\/\.\.\/test-results\//,
    );
  });

  it("app: the servers of the ordinary mode; any other value is refused", async () => {
    const app = await config("app");
    expect((app.projects ?? []).map((project) => project.name)).toEqual([
      "visual",
    ]);
    expect([app.webServer].flat()).toHaveLength(6);
    const match = app.projects?.[0]?.testMatch as RegExp;
    expect(match.test("e2e/visual/app.spec.ts")).toBe(true);
    expect(match.test("e2e/visual/survey.spec.ts")).toBe(false);
    expect(match.test("e2e/visual/mockup-self.spec.ts")).toBe(false);
    await expect(config("all")).rejects.toThrow(
      /E2E_VISUAL is "mockup" or "app"/,
    );
  });
});

/** The image files under a directory, relative to it. */
function imagesUnder(directory: string): string[] {
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter(
      (entry) =>
        entry.isFile() && /\.(png|jpe?g|webp|gif|avif|bmp)$/i.test(entry.name),
    )
    .map((entry) =>
      path.relative(directory, path.join(entry.parentPath, entry.name)),
    );
}

describe("no image under apps/web/e2e (05 §3: a reference is never committed)", () => {
  it("finds none", () => {
    expect(imagesUnder(path.join(WEB_ROOT, "e2e"))).toEqual([]);
  });

  it("would find one (negative case)", () => {
    const directory = mkdtempSync(path.join(tmpdir(), "visual-guard-"));
    try {
      mkdirSync(path.join(directory, "visual", "survey.spec.ts-snapshots"), {
        recursive: true,
      });
      writeFileSync(
        path.join(directory, "visual", "survey.spec.ts-snapshots", "main.png"),
        "",
      );
      expect(imagesUnder(directory)).toEqual([
        path.join("visual", "survey.spec.ts-snapshots", "main.png"),
      ]);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});

// RUAT-4 (archives/jalons/rub/modele-archi.md §6): the floors of the visual specs are read by a test, not only
// by a script run by hand after a local run. A floor names a spec that exists, is a positive integer,
// and every spec of e2e/visual has its floor (the mockups' or the `app` project's).
function floorProblems(
  floors: Readonly<Record<string, number>>,
  specs: readonly string[],
  mustExist: boolean,
): string[] {
  const problems: string[] = [];
  for (const [file, floor] of Object.entries(floors)) {
    if (!Number.isInteger(floor) || floor <= 0) {
      problems.push(`${file}: the floor ${floor} is not a positive integer`);
    }
    if (mustExist && !specs.includes(file)) {
      problems.push(`${file}: a floor without a spec`);
    }
  }
  return problems;
}

describe("the floors of the visual specs (RUAT-4)", () => {
  const specs = readdirSync(path.join(WEB_ROOT, "e2e", "visual"))
    .filter((name) => name.endsWith(".spec.ts"))
    .map((name) => `e2e/visual/${name}`)
    .sort();

  it("name existing specs, with a positive floor, every spec of e2e/visual with its floor", () => {
    expect(floorProblems(MOCKUP_CASE_FLOORS, specs, true)).toEqual([]);
    expect(floorProblems(APP_CASE_FLOORS, specs, true)).toEqual([]);
    expect(
      [
        ...Object.keys(MOCKUP_CASE_FLOORS),
        ...Object.keys(APP_CASE_FLOORS),
      ].sort(),
    ).toEqual(specs);
  });

  it("hold the app floor of the mockup tool in a module of its own: a case per couple, and two", () => {
    // app.spec.ts is written by RUB line 11: its file is required from then on.
    expect(Object.keys(APP_CASE_FLOORS)).toEqual(["e2e/visual/app.spec.ts"]);
    expect(specs).toContain("e2e/visual/app.spec.ts");
    expect(APP_CASE_FLOORS["e2e/visual/app.spec.ts"]).toBeGreaterThanOrEqual(
      Math.max(4, VISUAL_COUPLES.length + 2),
    );
  });

  it("would refuse a floor without a spec and a floor that is not positive (negative case)", () => {
    expect(
      floorProblems(
        { "e2e/visual/gone.spec.ts": 3, "e2e/visual/survey.spec.ts": 0 },
        specs,
        true,
      ),
    ).toEqual([
      "e2e/visual/gone.spec.ts: a floor without a spec",
      "e2e/visual/survey.spec.ts: the floor 0 is not a positive integer",
    ]);
    expect(
      floorProblems({ "e2e/visual/survey.spec.ts": 1.5 }, specs, true),
    ).toEqual([
      "e2e/visual/survey.spec.ts: the floor 1.5 is not a positive integer",
    ]);
  });
});
