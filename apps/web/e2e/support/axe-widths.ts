// RUF-AX (jalons/ruf, fix-8; invariant 15): the same automated check at the two widths of the profile screens, on the
// page a journey already holds open. The language is the one of the page (a journey reads each screen in the language
// of its address); the viewport is the only thing that changes here, and it is restored for what follows.
import type { Locator, Page } from "@playwright/test";
import { expectNoAxeViolation } from "./axe";
import { settled } from "./rendering";

/** The two widths of RUF-AX: the phone and the workstation of the profile screens. */
export const AXE_WIDTHS = [375, 1440] as const;

/**
 * `expectNoAxeViolation` (WCAG 2.2 AA) at 375 then 1 440 px, the width the page holds now first. Nothing but the width
 * of the viewport changes (its height stays); each pass waits for the layout of its width to be drawn. `wait` names an
 * element whose animations end first (a dialog coming in).
 */
export async function expectNoAxeAtWidths(
  page: Page,
  screen: string,
  { wait }: { wait?: Locator } = {},
): Promise<void> {
  const original = page.viewportSize();
  if (original === null) throw new Error(`${screen}: no viewport to resize`);
  const widths = [
    ...AXE_WIDTHS.filter((width) => width === original.width),
    ...AXE_WIDTHS.filter((width) => width !== original.width),
  ];
  try {
    for (const width of widths) {
      if (page.viewportSize()?.width !== width) {
        await page.setViewportSize({ width, height: original.height });
      }
      // Two frames: the layout of the new width is drawn (no animation of the page runs on a resize).
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
      if (wait !== undefined) await settled(wait);
      await expectNoAxeViolation(page, `${screen}, ${String(width)}`, {
        wcag22: true,
      });
    }
  } finally {
    if (page.viewportSize()?.width !== original.width) {
      await page.setViewportSize(original);
    }
  }
}
