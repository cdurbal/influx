// RUB-T11, the member shell compared with its mockup (docs/mvp/22-refonte-ux-ui/05 §3, §8; archives/jalons/rub/
// 11.md, modele-archi.md §6): each couple of e2e/support/visual/couples.ts, the application signed in by
// a loader of the acceptance data set (05 §4) then opened on the mockups' frozen clock (RUAT-8), against
// the state of its mockup, at N1 (structure and texts of the shell), N2 (the lines of the matrix) and N3
// (the zones), in every window of its space. What differs is listed, then compared with the deviations
// submitted to the founder (F1, R05 §3: corrected or written in 06b §7 with the founder's consent, no
// third way): a new difference fails, and so does a submitted one that no longer shows. A deliberate
// difference on the application's side is seen at each level, and a request out of the front is
// refused and counted. Local only, under E2E_VISUAL=app (playwright.config.ts).
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import {
  compareStructure,
  compareStyles,
  normalizedAria,
  zonesOf,
} from "../support/visual/compare";
import {
  expectZoneMatches,
  readStructure,
  readStyles,
  writeReference,
  type VisualMask,
  type VisualZone,
} from "../support/visual/capture";
import {
  coupleProblems,
  VISUAL_COUPLES,
  type AppLoad,
  type VisualCouple,
} from "../support/visual/couples";
import {
  captureName,
  mockupOf,
  VISUAL_WINDOWS,
  type MockupSpace,
  type VisualWindow,
} from "../support/visual/mockups";
import {
  openAppPage,
  openMockupState,
  watchAppPage,
  watchMockupPage,
  type MockupFindings,
} from "../support/visual/neutralize";
import {
  cleanRecette,
  loadBackofficeSpace,
  loadBrandSpace,
  loadCreatorSpace,
} from "../support/recette";
import { BACKOFFICE_ORIGIN, WEB_ORIGIN } from "../support/servers";
import { expectNoAxeViolation } from "../support/axe";
import { overflowsOf } from "../support/overflow";
import { expectedDifferences, SUBMITTED_DEVIATIONS } from "./app-deviations";

test.beforeAll(() => {
  // A reference is never recorded on purpose (05 §3): `-u` would let a run write one.
  expect(
    test.info().config.updateSnapshots,
    "the visual tool runs without -u",
  ).toBe("none");
  expect(coupleProblems(VISUAL_COUPLES), "the couples").toEqual([]);
});

test.afterAll(async () => {
  await cleanRecette();
});

function originOf(couple: VisualCouple): string {
  return couple.app.front === "web" ? WEB_ORIGIN : BACKOFFICE_ORIGIN;
}

/** Signs the page in with the loader of the couple (05 §4), in real time. */
async function signIn(page: Page, load: AppLoad): Promise<void> {
  if (load.space === "brand") await loadBrandSpace(page, load.options);
  else if (load.space === "creator") await loadCreatorSpace(page, load.options);
  else if (load.space === "backoffice")
    await loadBackofficeSpace(page, load.options);
  // A visitor (the entry pages, RUE): no session to write.
}

type Sides = {
  reference: Page;
  candidate: Page;
  findings: MockupFindings[];
};

/** The mockup's state and the application's page of a couple, both opened and watched. */
async function openCouple(
  newPage: () => Promise<Page>,
  couple: VisualCouple,
): Promise<Sides> {
  const reference = await newPage();
  const candidate = await newPage();
  const findings = [
    await watchMockupPage(reference),
    await watchAppPage(candidate, originOf(couple)),
  ];
  await openMockupState(reference, couple.mockup.file, couple.mockup.state);
  await signIn(candidate, couple.app.load);
  await openAppPage(
    candidate,
    `${originOf(couple)}${couple.app.path}`,
    async (page) => {
      await page
        .locator(couple.app.ready)
        .first()
        .waitFor({ state: "attached" });
    },
  );
  // The gestures that bring the page to the state of the mockup (the address typed, the form sent wrongly).
  await couple.app.prepare?.(candidate);
  return { reference, candidate, findings };
}

function expectQuiet(findings: readonly MockupFindings[]): void {
  for (const { networkRequests, scriptErrors } of findings) {
    expect(networkRequests, "no request out of the disk or the front").toEqual(
      [],
    );
    expect(scriptErrors, "no script error").toEqual([]);
  }
}

/**
 * Whether a zone is drawn: a box of its own, visible (as readStyles reads an element). A frame laid out
 * as `display: contents` (the column below lg) has none: it is no zone at that width, on either side.
 */
async function shows(page: Page, selector: string | null): Promise<boolean> {
  if (selector === null) return true;
  return page.evaluate(
    (selector) =>
      Array.from(document.querySelectorAll(selector)).some(
        (element) =>
          element.getClientRects().length > 0 &&
          getComputedStyle(element).display !== "contents" &&
          getComputedStyle(element).visibility === "visible",
      ),
    selector,
  );
}

/** N1 of a part: its ARIA snapshot and icons, empty when the part is absent or drawn nowhere. */
async function structureOf(
  page: Page,
  selector: string,
): Promise<{ aria: string; icons: string[] }> {
  if ((await page.locator(selector).count()) === 0) {
    return { aria: "", icons: [] };
  }
  return readStructure(page, selector);
}

/** How long a failing zone retries before it is listed: the capture is stable, the clock frozen. */
const N3_RETRY_MS = 1_000;

/** How long a page is given to re-render after a resize, its media-query hooks included. */
const RESIZE_SETTLE_MS = 250;

/**
 * Resizes a page and waits for the window to answer: a resize that races a re-render of the page has been seen to
 * leave the previous width in place, and every box then read belongs to the wrong layout.
 */
async function resizeTo(page: Page, window: VisualWindow): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await page.setViewportSize(window);
    // The layout viewport, which a resize racing a re-render has been seen to leave at the previous width while
    // the window already answers with the new one.
    // The media queries must agree with the width too, the layout being read once they do.
    const laidOut = await page.evaluate(() =>
      globalThis.matchMedia(
        `(width: ${document.documentElement.clientWidth}px)`,
      ).matches
        ? document.documentElement.clientWidth
        : -1,
    );
    if (laidOut === window.width) {
      // The screens whose DOM follows a media query (a hook re-rendering after the change event) answer a frame
      // later: nothing is read before they have.
      await page.waitForTimeout(RESIZE_SETTLE_MS);
      return;
    }
    await page.setViewportSize({ ...window, width: window.width + 1 });
    await page.waitForTimeout(100);
  }
  throw new Error(`The page never took the width ${window.width}`);
}

/**
 * RUL-T6 (05 §6, invariant 9): the widths at which axe reads each state of a space: 375 and 1 440 for the members,
 * 1 280 and 1 440 for the backoffice. Screen 19 (the window too small) is read at the widths of its own couple.
 */
const AXE_WIDTHS: Readonly<Record<MockupSpace, readonly number[]>> = {
  member: [375, 1440],
  backoffice: [1280, 1440],
  "small-window": [375, 1280],
};

/**
 * RUL-T8 (05 §6, invariant 9): the two widths at which no state may scroll sideways, the narrowest a telephone has
 * (WCAG 1.4.10, 320 px) and the first width of the workstation (1 024 px).
 */
const OVERFLOW_WINDOWS: readonly VisualWindow[] = [
  { width: 320, height: 800 },
  { width: 1024, height: 768 },
];

/**
 * RUL-fix-1 (to the founder): the states whose page still scrolls sideways at 320 px, found by RUL-T8 and not corrected in
 * this line (product code is not touched here): the sort of the search results, which does not shrink to the window (the
 * label of its `select` ends at 343 px), and the line of badges of the preview after the send, which does not wrap (377 px).
 * Listed as the deviations are: a difference not listed fails, and so does a listed one that no longer shows.
 */
const SUBMITTED_REFLOW: Readonly<Record<string, readonly string[]>> = {
  "E02.1:resultats": ["overflow 320: document: 343 > 320"],
  "E02.1:chargement": ["overflow 320: document: 343 > 320"],
  "E02.1:vide": ["overflow 320: document: 343 > 320"],
  "E15.1:apres": ["overflow 320: document: 377 > 320"],
};

/** The five outermost elements whose box ends past the window, outside any scrolling or clipping box, each as `tag.classes: right edge`. */
async function widestPastWindow(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const edge = document.documentElement.clientWidth;
    return (
      Array.from(document.body.querySelectorAll("*"))
        .map((element) => ({
          element,
          right: Math.round(element.getBoundingClientRect().right),
        }))
        .filter(({ right }) => right > edge)
        // What a scrolling or clipping box holds does not widen the page.
        .filter(({ element }) => {
          for (
            let ancestor = element.parentElement;
            ancestor !== null && ancestor !== document.body;
            ancestor = ancestor.parentElement
          ) {
            if (getComputedStyle(ancestor).overflowX !== "visible")
              return false;
          }
          return true;
        })
        .sort((a, b) => b.right - a.right)
        .slice(0, 5)
        .map(
          ({ element, right }) =>
            `${element.tagName.toLowerCase()}${element.id === "" ? "" : `#${element.id}`}.${(element.getAttribute("class") ?? "").split(/\s+/).slice(0, 3).join(".")}: ${right}`,
        )
    );
  });
}

/**
 * The accessibility and reflow findings of a couple's state, once its comparison is done: axe (WCAG 2.2 AA, the tags of
 * `expectNoAxeViolation`) at the widths of its space, then the page's own width at 320 and 1 024 px. Its clock is run
 * again first (axe and the animations wait on real timers); the state is the one the comparison left, resized.
 */
async function acceptanceFindings(
  page: Page,
  couple: VisualCouple,
): Promise<string[]> {
  const space = mockupOf(couple.mockup.file).space;
  const windows = couple.windows ?? VISUAL_WINDOWS[space];
  const findings: string[] = [];
  await page.clock.resume();
  const axeWindows = AXE_WIDTHS[space].map(
    (width) =>
      windows.find((window) => window.width === width) ?? {
        width,
        height: 900,
      },
  );
  for (const window of axeWindows) {
    await resizeTo(page, window);
    await expectNoAxeViolation(page, `${couple.id}, ${window.width} px`, {
      wcag22: true,
    }).catch((error: unknown) => {
      findings.push(
        `axe ${window.width}: ${error instanceof Error ? error.message.split("\n").slice(0, 12).join("\n") : String(error)}`,
      );
    });
  }
  for (const window of OVERFLOW_WINDOWS) {
    await resizeTo(page, window);
    const overflows = await overflowsOf(page, {});
    findings.push(
      ...overflows.map((line) => `overflow ${window.width}: ${line}`),
    );
    if (overflows.length > 0) {
      // The widest boxes past the window, to name what the fix has to reach.
      findings.push(
        ...(await widestPastWindow(page)).map(
          (line) => `overflow ${window.width}, past the window: ${line}`,
        ),
      );
    }
  }
  return findings;
}

/** N1, N2 and N3 of a couple in one window: every difference, one line each. */
async function differencesOf(
  { reference, candidate }: Sides,
  couple: VisualCouple,
  window: VisualWindow,
  testInfo: TestInfo,
): Promise<string[]> {
  for (const side of [reference, candidate]) {
    await resizeTo(side, window);
  }
  // What a resize sets running (a transition of the layout) is let finish before anything is read.
  for (const side of [reference, candidate]) {
    await side.evaluate(() =>
      Promise.all(
        document.getAnimations().map((animation) => animation.finished),
      ).then(() => undefined),
    );
  }
  const differences: string[] = [];
  const whole = {
    mockup: await structureOf(reference, couple.structure.mockup),
    app: await structureOf(candidate, couple.structure.app),
  };
  await testInfo.attach(`${couple.id}@${window.width}.structure.json`, {
    body: JSON.stringify(whole, null, 2),
    contentType: "application/json",
  });
  const zones = {
    mockup: zonesOf(normalizedAria(whole.mockup.aria)).join(" | "),
    app: zonesOf(normalizedAria(whole.app.aria)).join(" | "),
  };
  if (zones.mockup !== zones.app) {
    differences.push(`N1 zones: ${zones.mockup} → ${zones.app}`);
  }
  const parts =
    couple.parts.length > 0
      ? couple.parts
      : [{ name: "page", ...couple.structure }];
  for (const part of parts) {
    differences.push(
      ...compareStructure(
        await structureOf(reference, part.mockup),
        await structureOf(candidate, part.app),
        couple.variables,
      )
        // The zones are compared once, above, on the whole.
        .filter((line) => !line.startsWith("zones: "))
        .map((line) => `N1 ${part.name}: ${line}`),
    );
  }
  differences.push(
    ...compareStyles(
      await readStyles(
        reference,
        couple.matrix.map(({ name, mockup }) => ({ name, selector: mockup })),
      ),
      await readStyles(
        candidate,
        couple.matrix.map(({ name, app }) => ({ name, selector: app })),
      ),
    ).map((line) => `N2 ${line}`),
  );
  const masks = (side: "mockup" | "app"): VisualMask[] =>
    couple.masks.map((mask) => ({ kind: mask.kind, selector: mask[side] }));
  for (const zone of couple.zones) {
    const inReference = await shows(reference, zone.mockup);
    const inCandidate = await shows(candidate, zone.app);
    if (!inReference && !inCandidate) continue;
    if (inReference !== inCandidate) {
      differences.push(
        `N3 ${zone.name}: shown by the ${inReference ? "mockup" : "application"} only`,
      );
      continue;
    }
    const shot = `${captureName(couple.mockup.file, couple.mockup.state, window)}.${zone.name}.png`;
    const side = (selector: string | null): VisualZone => ({
      name: zone.name,
      selector,
    });
    await writeReference(
      reference,
      side(zone.mockup),
      shot,
      testInfo,
      masks("mockup"),
    );
    const failure = await expectZoneMatches(
      candidate,
      side(zone.app),
      shot,
      masks("app"),
      false,
      N3_RETRY_MS,
    ).then(
      () => null,
      (error: unknown) => error,
    );
    if (failure !== null) {
      differences.push(`N3 ${zone.name}: beyond 0.5 % of the zone`);
    }
  }
  return differences.map((line) => `${window.width}: ${line}`);
}

/**
 * The cases of the fiches (E01a to E20b §6, §7) that the comparison of a couple proves by its structure and its measures,
 * named in the title of its case (RUE-T3 for the couples of RUE, RUB-T11 for the shell's).
 */
const CASES_OF_COUPLE: Readonly<Record<string, string>> = {
  "E01.0:marque-neuve": "E01.0-T01, E01.0-CA01",
  "E01.0:marque": "E01.0-T01, E01.0-CA01",
  "E01.0:createur-neuf": "E01.0-T01, E01.0-CA01",
  "E01.0:createur": "E01.0-T01, E01.0-CA01",
  "E01.1:marque-neuve": "RUE-T3, E01.1-T01, E01.1-CA02, E01.1-CA03",
  "E11.1:porte": "RUE-T3, E11.1-T01, E11.1-CA01, E11.1-CA02",
  "E11.2:email": "RUE-T3, E11.2-T01, E11.2-CA01",
  "E11.2:email-erreur": "RUE-T3, E11.2-T01, E11.2-CA04",
  "E11.3:connexion": "RUE-T3, E11.3-T01, E11.3-CA01",
  "E11.4:code": "RUE-T3, E11.4-T01, E11.4-CA01, E11.4-CA03, E11.4-CA04",
  "E11.4:code-connexion": "RUE-T3, E11.4-T01, E11.4-CA01",
  "E11.4:code-erreur": "RUE-T3, E11.4-T01, E11.4-CA05",
  "E11.4:code-aide": "RUE-T3, E11.4-T01, E11.4-CA08",
  "E11.5:infos-marque":
    "RUE-T3, E11.5-T01, E11.5-CA01, E11.5-CA04, E11.5-CA06, E11.5-CA09",
  "E11.6:infos-createur": "RUE-T3, E11.6-T01, E11.6-CA01, E11.6-CA03",
  "E11.7:autre-role": "RUE-T3, E11.7-CA01",
  "E20.1:hub": "RUE-T3, E20.1-T01, E20.1-CA02",
  "E20.2:infos": "RUE-T3, E20.2-T01, E20.2-CA01, E20.2-CA07",
  "E20.3:email": "RUE-T3, E20.3-T01, E20.3-CA01",
  "E20.4:preferences": "RUE-T3, E20.4-T01, E20.4-CA01, E20.4-CA02",
  "E20.5:sessions": "RUE-T3, E20.5-T01, E20.5-CA01, E20.5-CA03",
  "E14.1:hub": "RUI-T4, E14.1-T02, E14.1-CA02, E14.1-CA04, E14.1-CA06",
  "E14.1:hub-vide": "RUI-T4, E14.1-T01, E14.1-CA05",
  "E14.2:propriete":
    "RUI-T4, E14.2-T01, E14.2-CA02, E14.2-CA03, E14.2-CA04, E14.2-CA05",
  "E14.2:propriete-envoyee": "RUI-T4, E14.2-T02, E14.2-CA06",
  "E14.3:audience": "RUI-T4, E14.3-T01, E14.3-CA02, E14.3-CA03, E14.3-CA04",
  "E14.3:audience-examen": "RUI-T4, E14.3-T02",
  "E14.3:audience-refusee": "RUI-T4, E14.3-T03, E14.3-CA06",
  "E14.3:audience-accordee": "RUI-T4, E14.3-T02, E14.3-CA07",
  "E14.4:contestation": "RUI-T4, E14.4-T01, E14.4-CA01, E14.4-CA03",
  "E14.4:contestation-envoyee": "RUI-T4, E14.4-T02, E14.4-CA04",
  "E14.4:contestation-maintenue": "RUI-T4, E14.4-T03, E14.4-CA05",
  "E14.4:contestation-infirmee": "RUI-T4, E14.4-T03, E14.4-CA05",
  "E05b.1:createur":
    "RUI-T4, E05b.1-T05, E05b.1-CA02, E05b.1-CA04, E05b.1-CA07, E05b.1-CA08, E05b.1-CA09, E05b.1-CA11, E05b.1-CA12",
  "E07.1:etape-1":
    "RUG-T4, E07.1-T01, E07.1-CA03, E07.1-CA04, E07.1-CA05, E07.1-CA06, E07.1-CA14, E07.1-CA15",
  "E07.2:etape-2":
    "RUG-T4, E07.2-T01, E07.2-CA01, E07.2-CA02, E07.2-CA03, E07.2-CA05",
  "E07.3:etape-3": "RUG-T4, E07.3-T01, E07.3-CA01, E07.3-CA02, E07.3-CA03",
  "E07.4:etape-4":
    "RUG-T4, E07.4-T01, E07.4-CA01, E07.4-CA02, E07.4-CA03, E07.4-CA04, E07.4-CA05",
  "E07.5:etape-5":
    "RUG-T4, E07.5-T01, E07.5-T02, E07.5-CA01, E07.5-CA02, E07.5-CA03, E07.5-CA04",
  "E07.6:verifier":
    "RUG-T4, E07.6-T01, E07.6-CA02, E07.6-CA05, E07.6-CA06, E07.6-CA07, E07.6-CA08, E07.6-CA09",
  "E07.6:verifier-complet":
    "RUG-T4, E07.6-T01, E07.6-CA05, E07.6-CA07, E07.6-CA11",
  "E07.6:profil-attente": "RUG-T4, E07.6-T02, E07.6-CA03",
  "E07.7:envoyee": "RUG-T4, E07.7-T01, E07.7-CA01, E07.7-CA02, E07.7-CA03",
  "E12.1:liste":
    "RUG-T4, E12.1-T01, E12.1-T03, E12.1-CA01, E12.1-CA03, E12.1-CA04, E12.1-CA05, E12.1-CA06, E12.1-CA07, E12.1-CA09",
  "E12.1:pause": "RUG-T4, E12.1-T01, E12.1-CA07",
  "E12.1:un-brouillon": "RUG-T4, E12.1-T01, E12.1-CA10",
  "E12.1:neuve": "RUG-T4, E12.1-T02, E12.1-CA11, E12.1-CA12",
  "E18.1:publiee":
    "RUG-T4, E18.1-T01, E18.1-CA01, E18.1-CA03, E18.1-CA06, E18.1-CA10, E18.1-CA11, E18.1-CA14",
  "E18.1:pause": "RUG-T4, E18.1-T01, E18.1-CA14",
  "E18.1:close": "RUG-T4, E18.1-T01, E18.1-CA15",
  "E18.1:validation": "RUG-T4, E18.1-T01, E18.1-CA03",
  "E18.1:corriger": "RUG-T4, E18.1-T02, E18.1-CA05",
  "E08.1:fil":
    "RUG-T4, E08.1-T01, E08.1-CA01, E08.1-CA02, E08.1-CA03, E08.1-CA05, E08.1-CA06, E08.1-CA07, E08.1-CA08",
  "E08.1:vide": "RUG-T4, E08.1-T02, E08.1-CA09",
  "E04.1:matin":
    "RUJ-T4, E04.1-T06, E04.1-T07, E04.1-CA13, E04.1-CA15, E04.1-CA16, E04.1-CA17",
  "E04.1:calme": "RUJ-T4, E04.1-T06, E04.1-CA13",
  "E16.1:file":
    "RUJ-T4, E16.1-T01, E16.1-T02, E16.1-T07, E16.1-CA02, E16.1-CA06, E16.1-CA08",
  "E16.1:file-retard": "RUJ-T4, E16.1-T03",
  "E16.1:file-vide": "RUJ-T4, E16.1-T05, E16.1-CA11",
  "E16.2:inscrits":
    "RUJ-T4, E16.2-T01, E16.2-CA01, E16.2-CA04, E16.2-CA05, E16.2-CA07",
  "E16.2:inscrits-recherche": "RUJ-T4, E16.2-T03, E16.2-CA05",
  "E21.1:synchro": "RUK-T2, E21.1-T01, E21.1-CA03, E21.1-CA04, E21.1-CA05",
  "E21.1:synchro-normaux": "RUK-T2, E21.1-T01, E21.1-CA03",
  "E21.2:dv-liste": "RUK-T2, RUK-T5, E21.2-T01, E21.3-T04, E21.2-CA01",
  "E21.3:dv": "RUK-T2, RUK-T5, E21.3-T01, E21.3-T04, E21.3-CA01, E21.3-CA03",
  "E21.3:dv-degrade": "RUK-T2, RUK-T5, E21.3-T02, E21.3-T04, E21.3-CA02",
  "E21.4:invitations": "RUK-T2, RUK-T5, E21.4-T01, E21.4-CA01, E21.4-CA04",
  "E21.4:invitation-creee": "RUK-T2, RUK-T5, E21.4-T01, E21.4-CA03",
  "E21.5:comptes": "RUK-T2, RUK-T5, E21.5-T01, E21.5-CA01, E21.5-CA02",
  "E21.6:apollo": "RUK-T2, RUK-T5, E21.6-T01, E21.6-CA02, E21.6-CA03",
  "E21.7:sante":
    "RUK-T2, RUK-T5, E21.7-T02, E21.7-CA01, E21.7-CA02, E21.7-CA03",
  "E05.1:decision":
    "RUJ-T4, E05.1-T01, E05.1-T04, E05.1-CA01, E05.1-CA03, E05.1-CA06, E05.1-CA11, E05.1-CA12, E05.1-CA13, E05.1-CA14, E05.1-CA16",
  "E05.1:modification": "RUJ-T4, E05.1-T01, E05.1-CA06, E05.1-CA10",
  "E05.1:refus": "RUJ-T4, E05.1-T02, E05.1-CA18",
  "E05.1:publie": "RUJ-T4, E05.1-T02, E05.1-CA02",
  "E05b.2:soumise": "RUJ-T4, E05b.2-T01, E05b.2-CA01",
  "E19.1:provisoire": "RUJ-T4, E19.1-T05, E19.1-CA02",
  "E06.1:marque":
    "RUK-T2, E06.1-T01, E06.1-T02, E06.1-CA01, E06.1-CA02, E06.1-CA06, E06.1-CA07, E06.1-CA08",
  "E06.1:calme": "RUK-T2, E06.1-T02, E06.1-CA06",
  "E06.1:corriger": "RUK-T2, E06.1-T07",
  "E06.2:createur":
    "RUK-T2, E06.2-T05, E06.2-CA01, E06.2-CA02, E06.2-CA03, E06.2-CA04, E06.2-CA05",
  "E17.1:ouverte":
    "RUK-T2, E17.1-T05, E17.1-CA01, E17.1-CA04, E17.1-CA07, E17.1-CA08",
  "E17.1:validation": "RUK-T2, E17.1-T05, E17.1-CA06",
  "E17.1:pause": "RUK-T2, E17.1-T05, E17.1-CA12",
  "E17.1:close": "RUK-T2, E17.1-T05, E17.1-CA13",
  "E17.1:corriger": "RUK-T2, E17.1-T05, E17.1-CA11",
  "E13.1:prerempli":
    "RUK-T2, E13.1-T04, E13.1-CA01, E13.1-CA02, E13.1-CA04, E13.1-CA06, E13.1-CA07, E13.1-CA10, E13.1-CA11",
  "E13.1:libre": "RUK-T2, E13.1-T04, E13.1-CA02, E13.1-CA05",
  "E13.1:vide": "RUK-T2, E13.1-T04, E13.1-CA13",
  "E13.1:chargement": "RUK-T2, E13.1-T04, E13.1-CA14",
  "E08.2:fiche":
    "RUG-T4, E08.2-T01, E08.2-CA01, E08.2-CA02, E08.2-CA04, E08.2-CA05, E08.2-CA06, E08.2-CA07, E08.2-CA08, E08.2-CA09, E08.2-CA10",
};

for (const couple of VISUAL_COUPLES) {
  const windows =
    couple.windows ?? VISUAL_WINDOWS[mockupOf(couple.mockup.file).space];
  test(`RUB-T11 ${couple.id}, ${CASES_OF_COUPLE[couple.id] ?? ""}: N1, N2, N3 at ${windows.map((window) => window.width).join(", ")}`, async ({
    context,
  }, testInfo) => {
    test.setTimeout(300_000);
    const sides = await openCouple(() => context.newPage(), couple);
    const deviations = SUBMITTED_DEVIATIONS[couple.id] ?? [];
    for (const window of windows) {
      const differences = await differencesOf(sides, couple, window, testInfo);
      await testInfo.attach(`${couple.id}@${window.width}.differences.txt`, {
        body: differences.join("\n"),
        contentType: "text/plain",
      });
      // Soft: every window is compared and reported, the first one off does not hide the others.
      expect
        .soft(
          [...differences].sort(),
          `${window.width}: the differences submitted to the founder (F1), and no other`,
        )
        .toEqual(expectedDifferences(deviations, window.width));
    }
    // RUL-T6, RUL-T8: axe 0 at the widths of the space, no sideways scroll of the page at 320 and 1 024 px.
    const found = await acceptanceFindings(sides.candidate, couple);
    expect(
      found.filter((line) => !line.includes(", past the window: ")),
      `axe at the widths of the space, and no sideways scroll at 320 and 1 024 px, but those submitted to the founder:\n${found.join("\n")}`,
    ).toEqual(SUBMITTED_REFLOW[couple.id] ?? []);
    expectQuiet(sides.findings);
  });
}

const DELIBERATE = {
  couple: VISUAL_COUPLES.find((couple) => couple.id === "E01.0:marque"),
  window: { width: 1280, height: 800 },
} as const;

test.describe("RUB-T11 a deliberate difference of the application is seen", () => {
  test("a wording at N1, a shift of 2 px at N2 and N3", async ({
    context,
  }, testInfo) => {
    test.setTimeout(120_000);
    const couple = DELIBERATE.couple;
    if (couple === undefined) throw new Error("no couple E01.0:marque");
    const sides = await openCouple(() => context.newPage(), couple);
    const before = await differencesOf(
      sides,
      couple,
      DELIBERATE.window,
      testInfo,
    );
    await sides.candidate
      .locator('[data-member-nav] a[aria-current="page"]')
      .evaluate((link) => {
        link.append(" !");
      });
    // The list inside the navigation: the zone keeps its box, its content moves.
    await sides.candidate.locator("[data-member-nav] > ul").evaluate((list) => {
      const element = list as HTMLElement;
      element.style.position = "relative";
      element.style.left = "2px";
    });
    const after = await differencesOf(
      sides,
      couple,
      DELIBERATE.window,
      testInfo,
    );
    const added = after.filter((line) => !before.includes(line));
    expect(added.join("\n")).toMatch(/N1 navigation: aria line \d+: .* !/);
    expect(added.join("\n")).toMatch(
      /N2 E01\.0-S07\[0\] <a> x: .*\(2\.00 px > 1 px\)/,
    );
    expect(after).toContain("1280: N3 navigation: beyond 0.5 % of the zone");
    expect(before).not.toContain(
      "1280: N3 navigation: beyond 0.5 % of the zone",
    );
    expectQuiet(sides.findings);
  });
});

test.describe("RUB-T11 a request out of the front is refused and counted", () => {
  // The page's own requests are held by its CSP before the network: the refusal is shown on a
  // navigation, which the CSP does not govern.
  test("a navigation to another origin, while the front itself answers", async ({
    context,
  }) => {
    const couple = VISUAL_COUPLES[0];
    if (couple === undefined) throw new Error("no couple");
    const page = await context.newPage();
    const findings = await watchAppPage(page, originOf(couple));
    await signIn(page, couple.app.load);
    await openAppPage(
      page,
      `${originOf(couple)}${couple.app.path}`,
      async (opened) => {
        await opened
          .locator(couple.app.ready)
          .first()
          .waitFor({ state: "attached" });
      },
    );
    expect(findings.networkRequests, "the front alone answered").toEqual([]);
    const refused = await page.goto("https://example.test/data.png").then(
      () => null,
      (error: unknown) => error,
    );
    expect(refused, "the navigation never reached the network").toBeInstanceOf(
      Error,
    );
    expect(findings.networkRequests).toEqual(["https://example.test/data.png"]);
    expect(findings.scriptErrors).toEqual([]);
  });
});
