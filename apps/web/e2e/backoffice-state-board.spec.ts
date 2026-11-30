// The component state board of the backoffice (RUC-01, D88; docs/mvp/archives/jalons/ruc/modele-archi.md §8,
// §10): outside the shell, no session. An index and one page per family, each line of RUC adding its
// own. At 1 280 px only (below 768 px the backoffice is the "poste de travail" screen): the sections
// of the family with their cells, no sideways overflow, and axe (WCAG 2.2 AA, target size included)
// finds nothing. Its absence from a deployed build is proved on the artifact
// (apps/backoffice/tests/build.artifacts.ts).
import { expectNoAxeViolation } from "./support/axe";
import { expect, open, test } from "./support/journey";
import { BACKOFFICE_ORIGIN } from "./support/servers";

/** The families of the board and the sections of each, in the order of the page. */
const FAMILIES: Readonly<Record<string, readonly string[]>> = {
  primitives: ["structure", "surface", "button", "badge", "notice", "list"],
  forms: ["fields", "choices", "folds", "dates", "dialogs"],
  table: ["dense-table", "filter-bar", "pager", "batch-bar"],
  decision: ["decision-layout", "review-checks"],
  record: [
    "record-layout",
    "timeline",
    "identified-view",
    "key-figures",
    "reason-list",
    "reading-layout",
    "preview-frame",
  ],
  identified: ["photo-card", "filters-dialog", "media-gallery"],
};

test("RUC-T1: the backoffice state board serves its index and one page per family at 1 280 px, with its sections and their cells, no sideways overflow and no axe violation; RUC-AN2: its disclosure and its dialog move as written, at once under reduced motion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, `${BACKOFFICE_ORIGIN}/state-board`);
  const board = page.locator("[data-state-board]");
  await expect(board.getByRole("link")).toHaveCount(
    Object.keys(FAMILIES).length,
  );
  for (const [family, components] of Object.entries(FAMILIES)) {
    await open(page, `${BACKOFFICE_ORIGIN}/state-board/${family}`);
    await expect(board).toBeVisible();
    const sections = await board
      .locator("[data-board-component]")
      .evaluateAll((elements) =>
        elements.map((element) => ({
          component: element.getAttribute("data-board-component"),
          cells: element.querySelectorAll("[data-board-state]").length,
          overflow: element.scrollWidth - element.clientWidth,
        })),
      );
    expect(sections.map((section) => section.component)).toEqual(components);
    expect(
      sections.filter((section) => section.cells === 0 || section.overflow > 0),
      `${family}: a section without a cell, or that overflows sideways`,
    ).toEqual([]);
    await expectNoAxeViolation(
      page,
      `planche des états du backoffice, ${family}, 1280 px`,
      { wcag22: true },
    );
  }

  // RUC-AN2 (RUC-02), on the page of the forms: the disclosure and the dialog move over 200 ms on
  // opacity, scale, rotation and translation alone, and at once under reduced motion (AN-1, AN-4)
  await open(page, `${BACKOFFICE_ORIGIN}/state-board/forms`);
  const fold = page.locator('[data-board-state="disclosure"] details');
  await fold.locator("summary").click();
  await page.locator('[data-board-state="dialog"]').getByRole("button").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const motionOfFold = () =>
    fold.locator("summary + div").evaluate((element) => {
      const style = getComputedStyle(element);
      return { name: style.animationName, duration: style.animationDuration };
    });
  const motionOfDialog = () =>
    dialog.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        duration: style.transitionDuration,
        curve: style.transitionTimingFunction,
        properties: style.transitionProperty.split(", "),
      };
    });
  expect(await motionOfFold()).toEqual({ name: "rise-in", duration: "0.2s" });
  const moving = await motionOfDialog();
  expect(moving.duration).toBe("0.2s");
  expect(moving.curve).toContain("cubic-bezier");
  expect(moving.properties).toContain("opacity");
  for (const forbidden of ["all", "height", "max-height", "width"]) {
    expect(moving.properties).not.toContain(forbidden);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect((await motionOfFold()).duration).toBe("0s");
  expect((await motionOfDialog()).duration).toBe("0s");
});
