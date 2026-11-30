// Whether a page of the backoffice scrolls sideways. From `lg` the work zone around `main` scrolls instead of the
// window (D92; docs/mvp/archives/jalons/ruc/modele-defilement.md §1): a measure of the window alone would always say no
// (RUCT-1). The breakpoints are read in the tokens (18 §12.5 point 5), tokens.css of packages/ui.
import type { Page } from "@playwright/test";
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
