// What no screen of the profiles may show, swept the same way everywhere (jalons/ruf, fix-5; RUF-S §3): no link made of
// an address a member typed (RUBS-5, RUFS-1), no amount, rate or price on a creator screen (D48, D78; RUFT-4), and
// none of the values only INFLUXX reads on a screen a brand reads (RUBS-4, RUFS-5). Read on `main` and never on the
// page: the shell around it has its own links.
import { expect, type Page } from "@playwright/test";
import { YOUTUBE_LEGAL_LINKS } from "@/config/youtube-connection";

/**
 * SAET-2: the three mentions of the official YouTube connection (06 §5.3, D127) are fixed addresses of src/config/, never
 * typed by a member, and the connection block must show them: the sweep leaves out these three exact addresses, and only
 * them.
 */
const NOT_A_LEGAL_LINK = Object.values(YOUTUBE_LEGAL_LINKS)
  .map((href) => `:not([href="${href}"])`)
  .join("");

/**
 * A currency sign, or one of the words of a tariff, a price or an amount, in French and English. « rate » is not
 * there: « engagement rate » is a metric (D61), not a price.
 */
export const NO_AMOUNT = /[€$£]|\b(tarifs?|prix|montants?|price|fee|amount)\b/i;

/**
 * `main a[href^="http"]`, the legal links of YouTube and Google aside, is empty: an address typed is a value of its field
 * or a line of text, never a link.
 */
export async function expectNoTypedLink(page: Page): Promise<void> {
  await expect(
    page.locator(`main a[href^="http"]${NOT_A_LEGAL_LINK}`),
  ).toHaveCount(0);
}

/**
 * No amount in the text of `main`, hidden DOM included (`textContent`, which `innerText` is not): the sweep of
 * invariant 7, run over what the screen holds and not only over what it shows.
 */
export async function expectNoAmount(page: Page, where: string): Promise<void> {
  // The pattern itself: a metric is not a price.
  expect("Engagement rate · taux d'engagement").not.toMatch(NO_AMOUNT);
  const text = (await page.locator("main").textContent()) ?? "";
  expect(text, `${where}: no amount`).not.toMatch(NO_AMOUNT);
}

/** None of the values of `values` in the text of `main`, hidden DOM included (RUFS-5). */
export async function expectNoInternalValue(
  page: Page,
  where: string,
  values: readonly string[],
): Promise<void> {
  const text = (await page.locator("main").textContent()) ?? "";
  for (const value of values) {
    expect(text, `${where}: ${value}`).not.toContain(value);
  }
}

/**
 * The card of « Mon profil » in its two tabs, each one swept: no link from the address typed (which the tab « après »
 * shows, as text), no amount, none of the internal values. Leaves the tab « avant » selected.
 */
export async function expectPreviewClean(
  page: Page,
  where: string,
  {
    internals,
    typedAddress,
  }: { internals: readonly string[]; typedAddress: string },
): Promise<void> {
  for (const tab of ["after", "before"] as const) {
    await page.locator(`[data-preview-tab=${tab}]`).click();
    await expect(page.locator(`[data-preview-panel=${tab}]`)).toBeVisible();
    if (tab === "after") {
      // The value is really drawn, so that the absence of a link means something.
      await expect(page.locator("[data-preview-card]")).toContainText(
        typedAddress,
      );
    }
    await expectNoTypedLink(page);
    await expectNoAmount(page, `${where}, tab ${tab}`);
    await expectNoInternalValue(page, `${where}, tab ${tab}`, internals);
  }
}
