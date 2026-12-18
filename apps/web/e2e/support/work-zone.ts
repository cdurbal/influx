// Whether a page of the backoffice scrolls sideways. From `lg` the work zone around `main` scrolls instead of the
// window (D92; docs/mvp/archives/jalons/ruc/modele-defilement.md §1): a measure of the window alone would always say no
// (RUCT-1). The breakpoints are read in the tokens (18 §12.5 point 5), tokens.css of packages/ui.
import { expect, type Page } from "@playwright/test";
import { messages } from "../../../backoffice/src/messages/fr";
import { effectiveTokens } from "@influx/test-kit/guards";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const BREAKPOINTS = effectiveTokens(
  readFileSync(
    path.join(
      path.dirname(fileURLToPath(import.meta.url)),
      "..",
      "..",
      "..",
      "..",
      "packages",
      "ui",
      "src",
      "styles",
      "tokens.css",
    ),
    "utf8",
  ),
  "keo",
);

export const LG = parseInt(BREAKPOINTS.get("--breakpoint-lg") ?? "", 10);

/**
 * Whether the page scrolls sideways (never: a wide table scrolls in its own region). From `lg` the work zone
 * around `main` scrolls instead of the window (D92): it is measured too, or the window would always say no.
 */
export function pageScrollsSideways(page: Page): Promise<boolean> {
  return page.evaluate((lg) => {
    const root = document.documentElement;
    const zone = document.getElementById("main")?.parentElement;
    const zoneScrolls =
      window.innerWidth >= lg &&
      zone instanceof HTMLElement &&
      zone.scrollWidth > zone.clientWidth;
    return root.scrollWidth > root.clientWidth || zoneScrolls;
  }, LG);
}

/**
 * The dense tables of the page that scroll sideways in their own region: a column then sits under the scroll, out of
 * sight (RUKU-1, RUKU-6, RUKU-7). A table region is the focusable region named by its caption (C58); the names come
 * back, with the two widths, so that a failure says which one and by how much.
 */
export function overflowingTables(
  page: Page,
  only?: readonly string[],
): Promise<string[]> {
  return page.evaluate(
    (names) =>
      Array.from(
        document.querySelectorAll<HTMLElement>(
          'main [role="region"][tabindex]',
        ),
      )
        .filter(
          (region) =>
            region.querySelector("table") !== null &&
            (names === undefined ||
              names.includes(region.getAttribute("aria-label") ?? "")) &&
            region.scrollWidth > region.clientWidth,
        )
        .map(
          (region) =>
            `${region.getAttribute("aria-label") ?? "(unnamed)"}: ${region.scrollWidth} px under ${region.clientWidth}`,
        ),
    only,
  );
}

/**
 * How far the page of a record starts from the breadcrumb of the shell, in px, at the left edge: 0 when the frame holds
 * no gutter of its own (RUKU-1: a second gutter pushed the heading 48 px right of the crumb).
 */
export function offsetFromCrumb(
  page: Page,
  crumbLabel: string,
): Promise<number> {
  return page.evaluate((label) => {
    const crumb = document.querySelector(`[aria-label="${label}"]`);
    const frame = document.querySelector("main#main > *");
    if (crumb === null || frame === null) {
      throw new Error("the crumb or the frame of the page is missing");
    }
    return Math.round(
      frame.getBoundingClientRect().left - crumb.getBoundingClientRect().left,
    );
  }, crumbLabel);
}

/** The layout after a resize is read one frame later: two frames, or the measure is that of the window before. */
function settled(page: Page): Promise<void> {
  return page.evaluate(
    () =>
      new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      ),
  );
}

/**
 * A page of the backoffice sits within its work zone at 1 440 and at 1 280 px (RUKU-1, RUKU-6, RUKU-7): no sideways
 * scroll of the zone, no table under a scroll of its own, and, from the crumb, no gutter of the frame's own when
 * `crumb` is asked (the records). `only` names the table regions looked at, for a screen that holds others the jalon
 * does not correct. The window comes back to 1 440 px.
 */
export async function expectWithinWorkZone(
  page: Page,
  { crumb = false, only }: { crumb?: boolean; only?: readonly string[] } = {},
): Promise<void> {
  for (const width of [1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await settled(page);
    expect({ width, zone: await pageScrollsSideways(page) }).toEqual({
      width,
      zone: false,
    });
    expect({ width, tables: await overflowingTables(page, only) }).toEqual({
      width,
      tables: [],
    });
    if (crumb) {
      expect({
        width,
        offset: await offsetFromCrumb(page, messages.shell.breadcrumb),
      }).toEqual({ width, offset: 0 });
    }
  }
}
