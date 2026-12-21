// Reflow and keyboard of the Lot 3bis accepted in a browser (RUL-T8, jalon RUL line 04; docs/mvp/22-refonte-ux-ui/05
// §6): the keyboard goes through one screen of each of the four spaces, in the order the eye reads it, never into a trap,
// every stop showing a ring of 2 px at least and never covered by a bar (TD5.4); and the same screen does not scroll
// sideways at 320 px (WCAG 1.4.10) nor at 1 024 px, the two widths the couples of the redesign do not compare on every
// state. The four spaces are those of the screen reader's journeys (05 §6): the sign-up, a campaign, the creator's profile
// and a decision. The states of the other screens are read at these two widths by the visual tool (`E2E_VISUAL=app`).
import type { Page } from "@playwright/test";
import frCampaign from "@/locales/fr/campaign.json" with { type: "json" };
import { focusedElement } from "./support/focus";
import { expect, open, test } from "./support/journey";
import { overflowsOf } from "./support/overflow";
import {
  cleanRecette,
  loadBackofficeSpace,
  loadBrandSpace,
  loadCreatorSpace,
} from "./support/recette";
import { BACKOFFICE_ORIGIN } from "./support/servers";

test.afterAll(async () => {
  await cleanRecette();
});

/** The most stops a screen is walked for: a repeat of a stop ends the walk sooner. */
const MOST_STOPS = 80;

/** The widths of the walk: the telephone and the workstation of TD5.4. */
const WALK_WIDTHS = [375, 1440] as const;

/** The widths of the reflow: the narrowest screen (WCAG 1.4.10) and the first width of the workstation. */
const REFLOW_WIDTHS = [320, 1024] as const;

/**
 * Walks the page by Tab from its start: every stop draws a ring of 2 px at least that nothing covers, and the walk
 * reaches `least` distinct stops before it loops or ends. The page is reloaded at each width, so the walk starts at the top.
 */
async function walk(
  page: Page,
  label: string,
  least: number,
  prepare: () => Promise<void>,
  widths: readonly number[] = WALK_WIDTHS,
): Promise<void> {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });
    await prepare();
    const seen: string[] = [];
    let stops = 0;
    for (let press = 0; press < MOST_STOPS; press += 1) {
      await page.keyboard.press("Tab");
      const focus = await focusedElement(page);
      if (focus === null || seen.includes(focus.description)) break;
      seen.push(focus.description);
      // The title the page gives the focus to on arrival wears no ring by design (TK5.1): it is no stop of the walk.
      if (/^(?:h1|main) /.test(focus.description)) continue;
      stops += 1;
      const where = `${label}, ${width} px, stop ${stops + 1} (${focus.description})`;
      expect(focus.outlineStyle, where).not.toBe("none");
      expect(focus.outlineWidth, where).toBeGreaterThanOrEqual(2);
      expect(focus.covered, `${where} is covered`).toBe(false);
    }
    expect(stops, `${label}, ${width} px: stops`).toBeGreaterThanOrEqual(least);
  }
}

/** The screen at 320 and 1 024 px: the page itself holds its width, and the screen is still there. */
async function expectReflow(page: Page, label: string): Promise<void> {
  for (const width of REFLOW_WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    // Two frames: the layout of the width is drawn.
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    expect(await overflowsOf(page, {}), `${label}, ${width} px`).toEqual([]);
  }
}

test("RUL-T8: the sign-up door goes through by the keyboard and holds at 320 and 1 024 px", async ({
  page,
}) => {
  const prepare = () => open(page, "/fr/inscription");
  await walk(page, "sign-up", 2, prepare);
  await expectReflow(page, "sign-up");
});

test("RUL-T8: the first step of a campaign goes through by the keyboard and holds at 320 and 1 024 px", async ({
  page,
}) => {
  await loadBrandSpace(page);
  const prepare = async () => {
    await open(page, "/fr/campagnes");
    await page.getByRole("button", { name: frCampaign.list.create }).click();
    await page.locator("[data-wizard] section h2:visible").waitFor();
  };
  await walk(page, "campaign", 8, prepare);
  await expectReflow(page, "campaign");
});

test("RUL-T8: the first step of the creator's profile goes through by the keyboard and holds at 320 and 1 024 px", async ({
  page,
}) => {
  await loadCreatorSpace(page, { profile: "bare" });
  const prepare = async () => {
    await open(page, "/fr/compte/profil?step=1");
    await page.locator("[data-wizard] h1").waitFor();
  };
  await walk(page, "creator profile", 8, prepare);
  await expectReflow(page, "creator profile");
});

test("RUL-T8: a decision of the backoffice goes through by the keyboard and holds at 1 024 px, and at 320 px where the window is too small", async ({
  page,
}) => {
  const space = await loadBackofficeSpace(page, {
    role: "agent",
    brandEntries: 1,
  });
  const entry = space.brandEntries[0];
  if (entry === undefined) throw new Error("no entry in the queue");
  const prepare = async () => {
    await open(
      page,
      `${BACKOFFICE_ORIGIN}/files/profils-marque/${entry.entryId}`,
    );
    await page.locator("main h1").waitFor();
  };
  // The workstation only: below 768 px the backoffice is the screen of the window too small (D58).
  await walk(page, "decision", 8, prepare, [1280, 1440]);
  await expectReflow(page, "decision");
});
