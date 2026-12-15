// What every list of the backoffice shares (docs/mvp/jalons/ruj/modele-po.md §2; E16.1): the heads of its columns,
// in order, and the pills of its bar, in order — the switch « Hors délai seuls », the common lists the queue has,
// those of the queue, then the period. One cheap read of the page already on screen, so that each queue proves its
// own columns and filters without a journey of its own.
import type { Locator, Page } from "@playwright/test";
import { expect } from "./journey";

export async function expectQueueList(
  page: Page,
  table: Locator,
  columns: readonly string[],
  pills: readonly string[],
): Promise<void> {
  await expect(table.getByRole("columnheader")).toHaveText([...columns]);
  expect(
    await page
      .locator('[data-filter-bar="bo"] [data-pill]')
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("data-pill")),
      ),
  ).toEqual([...pills]);
}
