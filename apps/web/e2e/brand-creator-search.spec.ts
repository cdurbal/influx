// M4, the brand's anonymous creator search (docs/mvp/10 RG1, RG3, RG6, RG41, RG44, RG57 to RG60, RG64, CA35, CA37,
// CA59; 17 §4.4, §7.1; D38, D48, D78; jalons/l3f, commit 10, L3F-E1): the search closed keeps the criteria and the
// request (French, 375 px, axe); below the threshold the screen is the same for 0 and for 4 profiles and its
// widenings are the contract's list (French); the results come as cards with their reasons « Proposé car », the
// sort, the pills and the dialog of the criteria change the search, nothing identifying is on the page (English,
// 1 440 px, axe); the bucket of the account full is told and the request stays, a pill refused by it leaves the
// address and the pill as they were (French; jalons/ruh line 02, E02.1-T01, T02, T07 to T09); the results are photo
// cards, summed up, with nothing identifying in their attributes either (jalons/ruh line 03, E02.1-T03, T11, RUH-T2,
// T7); then the same screens by the keyboard alone (RUH-T6). The brand, its creators, the switch and the bucket
// are written by the base (the decisions are not under test); the texts are the locale files', never copies. The
// switch is held under an advisory lock (support/creator-search.ts). No amount anywhere. Budget 15 s.
import enCreatorSearch from "@/locales/en/creator-search.json" with { type: "json" };
import frCreatorSearch from "@/locales/fr/creator-search.json" with { type: "json" };
import type { Locator, Page } from "@playwright/test";
import { expectNoAxeViolation } from "./support/axe";
import { retireInternals, seedColleague } from "./support/backoffice";
import { removeOwnCampaigns } from "./support/campaign-cleanup";
import { seedCampaignInState } from "./support/campaign-states";
import {
  EXACT_FOLLOWERS,
  fillSearchBucket,
  listsOf,
  removeOwnSelections,
  retireSearchCreators,
  SEARCH_COUNTRY,
  seedCreatorWithVisuals,
  seedSearchableCreators,
  signedInBrand,
  withSearchSwitch,
} from "./support/creator-search";
import { focusedElement } from "./support/focus";
import { expect, open, test, title } from "./support/journey";
import { expectNoPrice } from "./support/no-price";
import { overflowsOf } from "./support/overflow";

test.afterAll(async () => {
  await retireSearchCreators();
  await removeOwnSelections();
  await removeOwnCampaigns();
  await retireInternals();
});

/** Six creators in SEARCH_COUNTRY: four of one topic, two of another (so that a topic alone falls under k = 5). */
const SIX = [
  { topic: "pets" },
  { topic: "pets" },
  { topic: "pets" },
  { topic: "pets" },
  { topic: "gaming" },
  { topic: "gaming" },
];

test("E02.1-CA29: L3F-E1: the search closed keeps the criteria and the request for a selection (D38, CA59), in French at 375 px", async ({
  page,
}) => {
  const copy = frCreatorSearch;
  await page.setViewportSize({ width: 375, height: 800 });
  await withSearchSwitch("closed", async () => {
    await signedInBrand(page, "fr");
    await open(page, `/fr/createurs?F6=${SEARCH_COUNTRY}`);
    await expect(title(page)).toHaveText(copy.page.title);
    const main = page.locator("main");
    await expect(main.getByText(copy.closed.notice)).toBeVisible();
    await expect(main.locator("[data-search-card]")).toHaveCount(0);
    await expect(main.locator("[data-count-band]")).toHaveCount(0);
    // the criteria are kept, and the request carries them (reprise): the pill of the criterion, in the bar; at 375 px
    // the button of the state and the link of the bar « Ma sélection » (the head's is from 1 024 px, RG61)
    await expect(
      main.locator(`[data-pill="F6:${SEARCH_COUNTRY}"]`),
    ).toBeVisible();
    const requests = [
      main.getByRole("link", { name: copy.request.link }),
      main
        .locator("[data-selection-bar]")
        .getByRole("link", { name: copy.request.linkShort, exact: true }),
    ];
    for (const request of requests) {
      await expect(request).toHaveCount(1);
      await expect(request).toHaveAttribute(
        "href",
        `/fr/createurs/demande-de-selection?F6=${SEARCH_COUNTRY}`,
      );
    }
    // no search bar, and the explanation says why (RG6): in the dialog of the criteria, visible as it opens (E02-Q12)
    await expect(main.getByRole("searchbox")).toHaveCount(0);
    await main.getByRole("button", { name: /^Filtres/ }).click();
    const dialog = page.getByRole("dialog", { name: copy.filters.open });
    await expect(dialog.getByText(copy.page.explain)).toBeVisible();
    // the main topics in boxes in the whole form too (RUH-R3d, D103)
    await expect(
      dialog.getByRole("group", { name: copy.facets.F1 }),
    ).toBeVisible();
    await expectNoAxeViolation(page, "the dialog of the criteria, fr, 375", {
      wcag22: true,
    });
    await dialog
      .getByRole("button", { name: copy.filters.closeDialog })
      .click();
    await expect(dialog).toBeHidden();
    // « Mes sélections » has its own way on a phone, the search closed or not (D74, L3FU-3): « Voir » of the bar
    await expect(main.locator("[data-shortlists-link]")).toBeVisible();
    await expect(main.locator("[data-shortlists-link]")).toHaveAttribute(
      "href",
      "/fr/createurs/selections",
    );
    await expectNoAxeViolation(page, "creator search closed, fr, 375", {
      wcag22: true,
    });
  });
});

test("E02.1-CA22: L3F-E1: below the threshold the screen is the same for 0 and for 4 profiles, and the widenings are the contract's (RG58, RG60, CA35, CA37), in French", async ({
  page,
}) => {
  const copy = frCreatorSearch;
  await page.setViewportSize({ width: 375, height: 800 });
  await seedSearchableCreators(SIX);
  await withSearchSwitch("open", async () => {
    await signedInBrand(page, "fr");
    const main = page.locator("main");
    const readNarrow = async (topic: string) => {
      await open(page, `/fr/createurs?F6=${SEARCH_COUNTRY}&F1=${topic}`);
      const card = main.locator('[data-state="too_narrow"]').locator("..");
      await expect(card).toContainText(copy.tooNarrow.title);
      await expect(main.locator("[data-count-band]")).toHaveCount(0);
      await expect(main.locator("[data-search-card]")).toHaveCount(0);
      return card.innerText();
    };
    // four profiles (pets) and none (travel): one and the same screen, word for word
    const four = await readNarrow("pets");
    const none = await readNarrow("travel");
    expect(four).toBe(none);
    // the widenings: the facets the query holds, in the order of WIDENING_ORDER (F6 before F1), nothing asked
    const widenings = main.locator("[data-widen]");
    await expect(widenings).toHaveCount(2);
    expect(
      await widenings.evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("data-widen")),
      ),
    ).toEqual(["F6", "F1"]);
    // removing the topic widens the search to the six creators of the country
    await main.locator('[data-widen="F1"]').click();
    await expect(page).toHaveURL(
      new RegExp(`/fr/createurs\\?F6=${SEARCH_COUNTRY}$`),
    );
    await expect(main.locator("[data-search-card]")).toHaveCount(6);
    await expect(main.locator('[data-count-band="5_9"]')).toHaveText(
      copy.bands["5_9"],
    );
  });
});

test("E02.1-CA07: L3F-E1: the results come as cards with their reasons, the sort and the criteria change the search, nothing identifying is shown (RG41, RG44, RG48), in English at 1 440 px", async ({
  page,
}) => {
  const copy = enCreatorSearch;
  await page.setViewportSize({ width: 1440, height: 900 });
  const creators = await seedSearchableCreators(SIX);
  await withSearchSwitch("open", async () => {
    await signedInBrand(page, "en");
    await open(page, `/en/creators?F6=${SEARCH_COUNTRY}`);
    await expect(title(page)).toHaveText(copy.page.title);
    const main = page.locator("main");
    const cards = main.locator("[data-search-card]");
    await expect(cards).toHaveCount(6);
    await expect(main.locator("[data-count-band]")).toHaveText(
      copy.bands["5_9"],
    );
    // each card (C31, E02.1-T03): its alias, the one link to its profile, the short band of its main line, then
    // « Suggested because » and its reasons in words; no handle nor figure
    for (const creator of creators) {
      const card = main.locator(`[data-search-card="${creator.alias}"]`);
      await expect(card).toBeVisible();
      await expect(
        card.getByRole("link", { name: `Profile ${creator.alias}` }),
      ).toHaveAttribute(
        "href",
        `/en/creators/profile/${creator.alias}?F6=${SEARCH_COUNTRY}`,
      );
      await expect(card).toContainText("Instagram · 10K–50K followers");
      const reasons = card.locator("[data-reasons]");
      await expect(reasons).toContainText(copy.reasons.title);
      expect((await reasons.innerText()).length).toBeGreaterThan(
        copy.reasons.title.length + 2,
      );
    }
    const screen = await main.innerText();
    for (const creator of creators) {
      expect(screen).not.toContain(creator.handle);
      expect(screen).not.toContain(creator.profileUrl);
    }
    expect(screen).not.toContain(String(EXACT_FOLLOWERS));
    expectNoPrice(screen, "creator search results, en, 1440");
    // RUH-T2 (RUBS-3): no name carried by an attribute, no link out, no picture but a data: one, no initial of an alias
    const carriers = await main.evaluate((root) => ({
      alts: [...root.querySelectorAll("img[alt]")]
        .map((image) => image.getAttribute("alt"))
        .filter((alt) => alt !== ""),
      titles: root.querySelectorAll("[title]").length,
      external: root.querySelectorAll('a[href^="http"]').length,
      sources: [...root.querySelectorAll("img")]
        .map((image) => image.getAttribute("src") ?? "")
        .filter((src) => !src.startsWith("data:")),
      texts: [...root.querySelectorAll("*")]
        .filter((element) => element.children.length === 0)
        .map((element) => element.textContent?.trim() ?? ""),
    }));
    expect(carriers.alts).toEqual([]);
    expect(carriers.titles).toBe(0);
    expect(carriers.external).toBe(0);
    expect(carriers.sources).toEqual([]);
    for (const creator of creators) {
      expect(carriers.texts).not.toContain(creator.alias.slice(0, 2));
    }
    // S2 SA-4: the month of the first publication is served with the card, never drawn on it (C31)
    await expect(main.locator("time")).toHaveCount(0);
    // the foot says the page and no total (RG59): six cards hold on one page, no foot
    await expect(main.locator("[data-pager]")).toHaveCount(0);
    // the sort is explained under its fold (C26, E02-Q15), the description of the list (CA10)
    const sort = main.getByLabel(copy.sort.label, { exact: true });
    const explain = main.locator("[data-sort-explain]");
    await explain.getByText(copy.sort.notAScore, { exact: true }).click();
    await expect(explain.getByText(copy.sort.explain)).toBeVisible();
    await expect(sort).toHaveAccessibleDescription(copy.sort.explain);
    // no action of introduction: the card offers none (RG55, D45)
    await expect(
      main.getByRole("button", { name: /introduc|in touch/i }),
    ).toHaveCount(0);

    // the native lists are drawn dark: the entries of the sort are not white on white (RUH R3b)
    await expect(sort).toHaveCSS("color-scheme", "dark");
    await expect(sort.locator("option").first()).toHaveCSS(
      "background-color",
      "rgb(26, 29, 27)",
    );
    // the sort is named, and a change is a new search carried by the address
    await sort.selectOption("audience");
    await expect(page).toHaveURL(
      new RegExp(`/en/creators\\?F6=${SEARCH_COUNTRY}&sort=audience$`),
    );
    await expect(cards).toHaveCount(6);

    // a pill opens the dialog on its group (E02-Q11): the focus is in it; the dialog given up applies nothing; a
    // criterion ticked is applied by « See the results » (one search), then retired by the cross of its pill
    const bar = main.getByRole("group", { name: copy.filters.title });
    await bar.getByRole("button", { name: copy.facets.F3 }).click();
    // a pill opens its group alone, under its own name (RUH R3b); « Filters » keeps them all
    const dialog = page.getByRole("dialog", { name: copy.facets.F3 });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(copy.page.explain)).toBeVisible();
    await expect(
      dialog.getByRole("group", { name: copy.facets.F3 }).locator(":focus"),
    ).toHaveCount(1);
    await expect(
      dialog.getByRole("group", { name: copy.facets.F4 }),
    ).toHaveCount(0);
    await expect(dialog.getByRole("group")).toHaveCount(1);
    await dialog.getByLabel("Instagram", { exact: true }).check();
    await dialog
      .getByRole("button", { name: copy.filters.closeDialog })
      .click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(
      new RegExp(`/en/creators\\?F6=${SEARCH_COUNTRY}&sort=audience$`),
    );
    await bar.getByRole("button", { name: copy.facets.F3 }).click();
    await expect(
      dialog.getByLabel("Instagram", { exact: true }),
    ).not.toBeChecked();
    await dialog.getByLabel("Instagram", { exact: true }).check();
    await dialog.getByRole("button", { name: copy.filters.apply }).click();
    await expect(page).toHaveURL(
      new RegExp(
        `/en/creators\\?F3=instagram&F6=${SEARCH_COUNTRY}&sort=audience$`,
      ),
    );
    await expect(cards).toHaveCount(6);
    await bar
      .getByRole("button", {
        name: copy.criteria.remove.replace("{label}", "Instagram"),
      })
      .click();
    await expect(page).toHaveURL(
      new RegExp(`/en/creators\\?F6=${SEARCH_COUNTRY}&sort=audience$`),
    );
    await expect(cards).toHaveCount(6);

    // RUH-R3d (D103): « Topic » opens its boxes alone, several topics are one OR in the address, the pill counts them,
    // and « Clear » of the dialog takes the facet away, applies and closes
    const topicPill = bar.getByRole("button", { name: copy.filters.topic });
    await topicPill.click();
    const topics = page.getByRole("dialog", { name: copy.filters.topic });
    const topicGroup = topics.getByRole("group", { name: copy.facets.F1 });
    await expect(topicGroup.locator(":focus")).toHaveCount(1);
    await expect(topics.getByText(copy.filters.multiHint)).toBeVisible();
    const clear = topics.getByRole("button", {
      name: copy.filters.clearFacet,
      exact: true,
    });
    await expect(clear).toHaveAttribute("aria-disabled", "true");
    await topics.getByLabel("Pets", { exact: true }).check();
    await topics.getByLabel("Gaming", { exact: true }).check();
    await expectNoAxeViolation(page, "the topic dialog, en, 1440", {
      wcag22: true,
    });
    await topics.getByRole("button", { name: copy.filters.apply }).click();
    await expect(page).toHaveURL(
      new RegExp(
        `/en/creators\\?F1=pets,gaming&F6=${SEARCH_COUNTRY}&sort=audience$`,
      ),
    );
    await expect(cards).toHaveCount(6);
    await expect(
      bar.getByRole("button", { name: `${copy.filters.topic} · 2` }),
    ).toBeVisible();
    await topicPill.click();
    await expect(topics.getByLabel("Pets", { exact: true })).toBeChecked();
    await clear.click();
    await expect(topics).toBeHidden();
    await expect(page).toHaveURL(
      new RegExp(`/en/creators\\?F6=${SEARCH_COUNTRY}&sort=audience$`),
    );
    await expect(cards).toHaveCount(6);

    // the quick pill « Verified audience » is one search: pressed in the address, then back
    const verified = bar.getByRole("button", {
      name: copy.filters.badge.audience_verified,
    });
    await expect(verified).toHaveAttribute("aria-pressed", "false");
    await verified.click();
    await expect(page).toHaveURL(/F17=audience_verified/);
    await expect(verified).toHaveAttribute("aria-pressed", "true");
    await verified.click();
    await expect(page).toHaveURL(
      new RegExp(`/en/creators\\?F6=${SEARCH_COUNTRY}&sort=audience$`),
    );
    await expect(verified).toHaveAttribute("aria-pressed", "false");
    await expect(cards).toHaveCount(6);
    await expectNoAxeViolation(page, "creator search results, en, 1440", {
      wcag22: true,
    });
  });
});

/** The columns a grid draws: the tracks of its computed template. */
function columnsOf(grid: Locator): Promise<number> {
  return grid.evaluate(
    (node) => getComputedStyle(node).gridTemplateColumns.split(" ").length,
  );
}

test("RUH-R5a: the search takes the whole width beside the column, four results a row from 1 440 px, unchanged below (founder, accepted deviation from the mockup), in English", async ({
  page,
}) => {
  const copy = enCreatorSearch;
  await page.setViewportSize({ width: 1440, height: 900 });
  await seedSearchableCreators(SIX);
  await withSearchSwitch("open", async () => {
    await signedInBrand(page, "en");
    // the search is held: the loading state is drawn in the grid of the results
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const isSearch = (url: URL) => url.pathname.endsWith("/v1/creator-search");
    await page.route(isSearch, async (route) => {
      await held;
      await route.continue();
    });
    await open(page, `/en/creators?F6=${SEARCH_COUNTRY}`);
    const main = page.locator("main");
    const skeletons = main.locator('[data-state="loading"] > [aria-hidden]');
    await expect(skeletons).toBeAttached();
    expect(await columnsOf(skeletons)).toBe(4);
    release();
    const cards = main.locator("[data-search-card]");
    await expect(cards).toHaveCount(6);
    await page.unroute(isSearch);

    const grid = main.getByRole("list", { name: copy.results.title });
    const bar = main.getByRole("group", { name: copy.filters.title });
    /** What is left at the right of the content of an element (its padding box bleeds for the focus ring). */
    const rightOf = (target: Locator) =>
      target.evaluate((node) =>
        Math.round(
          document.documentElement.clientWidth -
            node.getBoundingClientRect().right +
            parseFloat(getComputedStyle(node).paddingRight),
        ),
      );
    const sideways = () =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
    for (const [width, columns] of [
      [1920, 4],
      [1440, 4],
      [1439, 3],
      [375, 1],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => columnsOf(grid), `${width} px`).toBe(columns);
      expect(await sideways(), `${width} px: no sideways scroll`).toBe(false);
      // a card holds in its column
      expect(
        await cards.evaluateAll((nodes) =>
          nodes.filter((node) => node.scrollWidth > node.clientWidth),
        ),
        `${width} px: nothing spills out of a card`,
      ).toEqual([]);
      if (width >= 1440) {
        // the page gutter alone at the right (48 px at these widths), for the grid and for the bar of the criteria
        expect(await rightOf(grid), `${width} px: the grid`).toBe(48);
        expect(await rightOf(bar), `${width} px: the bar`).toBe(48);
      }
    }
  });
});

/** The second audience country of the journey of RUH-R4b (none of the other files uses it). */
const OTHER_COUNTRY = "BV";

test("RUH-R4b: several audience countries are one OR in the address, chosen in the dialog and retired one by one (D105), in English at 1 440 px", async ({
  page,
}) => {
  const copy = enCreatorSearch;
  await page.setViewportSize({ width: 1440, height: 900 });
  await seedSearchableCreators(SIX);
  await seedSearchableCreators(
    [{ topic: "pets" }, { topic: "pets" }],
    OTHER_COUNTRY,
  );
  await withSearchSwitch("open", async () => {
    await signedInBrand(page, "en");
    await open(page, `/en/creators?F6=${SEARCH_COUNTRY}`);
    const main = page.locator("main");
    const cards = main.locator("[data-search-card]");
    await expect(cards).toHaveCount(6);
    // « Filters » holds the countries in a picker, 20 at most: a choice adds a tag, the address carries both codes
    await main.getByRole("button", { name: /^Filters/ }).click();
    const dialog = page.getByRole("dialog", { name: copy.filters.open });
    const picker = dialog.getByLabel(copy.facets.F6, { exact: true });
    await expect(picker).toBeVisible();
    // the cap is the help of the picker itself (RUH-R4c: the languages picker says the same sentence)
    await expect(picker).toHaveAccessibleDescription(
      new RegExp(
        copy.filters.pickerLimit
          .replace("{max}", "20")
          .replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      ),
    );
    await picker.selectOption(OTHER_COUNTRY);
    await expect(
      dialog.getByRole("list", { name: copy.filters.pickerSelected }),
    ).toContainText("Bouvet");
    await expectNoAxeViolation(page, "the countries dialog, en, 1440", {
      wcag22: true,
    });
    await dialog.getByRole("button", { name: copy.filters.apply }).click();
    await expect(page).toHaveURL(
      new RegExp(`/en/creators\\?F6=${SEARCH_COUNTRY},${OTHER_COUNTRY}$`),
    );
    await expect(cards).toHaveCount(8);
    // one criterion per country, each retired alone: the other stays in the address
    await expect(
      main.locator(`[data-pill="F6:${SEARCH_COUNTRY}"]`),
    ).toBeVisible();
    await main
      .locator(`[data-pill="F6:${OTHER_COUNTRY}"]`)
      .getByRole("button")
      .click();
    await expect(page).toHaveURL(
      new RegExp(`/en/creators\\?F6=${SEARCH_COUNTRY}$`),
    );
    await expect(cards).toHaveCount(6);
    await expect(main.locator(`[data-pill="F6:${OTHER_COUNTRY}"]`)).toHaveCount(
      0,
    );
    // an address lists the countries as written: both are read, in that order
    await open(page, `/en/creators?F6=${OTHER_COUNTRY},${SEARCH_COUNTRY}`);
    await expect(cards).toHaveCount(8);
  });
});

test("RUH-R4c: every publication language is offered to the brand, named in the language of the page (D105), in French at 1 440 px", async ({
  page,
}) => {
  const copy = frCreatorSearch;
  await page.setViewportSize({ width: 1440, height: 900 });
  // six creators publishing in German, one in French: German alone holds above k
  const creators = await seedSearchableCreators([
    ...SIX.map((spec) => ({ ...spec, language: "de" })),
    { topic: "pets", language: "fr" },
  ]);
  const french = creators.at(-1)?.alias ?? "";
  await withSearchSwitch("open", async () => {
    await signedInBrand(page, "fr");
    await open(page, `/fr/createurs?F6=${SEARCH_COUNTRY}`);
    const main = page.locator("main");
    const cards = main.locator("[data-search-card]");
    await expect(cards).toHaveCount(7);
    // « Filtres » holds the languages in a picker: every active language, not French and English only
    await main.getByRole("button", { name: /^Filtres/ }).click();
    const dialog = page.getByRole("dialog", { name: copy.filters.open });
    const picker = dialog.getByLabel(copy.facets.F8, { exact: true });
    await expect(picker).toBeVisible();
    expect(await picker.locator("option").count()).toBeGreaterThan(20);
    await picker.selectOption({ label: "allemand" });
    // one list of choices per picker: the country of the address, then the language chosen
    const chosen = dialog.getByRole("list", {
      name: copy.filters.pickerSelected,
    });
    await expect(chosen).toHaveCount(2);
    await expect(chosen.filter({ hasText: "allemand" })).toHaveCount(1);
    await expect(
      picker.locator("option", { hasText: /^allemand$/ }),
    ).toHaveCount(0);
    await expectNoAxeViolation(page, "the languages dialog, fr, 1440", {
      wcag22: true,
    });
    await dialog.getByRole("button", { name: copy.filters.apply }).click();
    await expect(page).toHaveURL(
      new RegExp(`/fr/createurs\\?F6=${SEARCH_COUNTRY}&F8=de$`),
    );
    // one criterion, and the cards of the creators publishing in German only
    await expect(main.locator('[data-pill^="F8:"]')).toHaveCount(1);
    await expect(main.locator('[data-pill="F8:de"]')).toContainText("allemand");
    await expect(cards).toHaveCount(6);
    await expect(main.locator(`[data-search-card="${french}"]`)).toHaveCount(0);
  });
});

test("L3F-E1: the bucket of the account full is told and the request stays (RG64), in French", async ({
  page,
}) => {
  const copy = frCreatorSearch;
  await page.setViewportSize({ width: 375, height: 800 });
  await withSearchSwitch("open", async () => {
    const brand = await signedInBrand(page, "fr");
    await fillSearchBucket(brand.accountId);
    await open(page, `/fr/createurs?F6=${SEARCH_COUNTRY}`);
    const main = page.locator("main");
    await expect(main.locator('[data-state="rate_limited"]')).toHaveText(
      copy.rateLimited.text,
    );
    await expect(main.locator("[data-search-card]")).toHaveCount(0);
    // the request is still there, with the criteria; the criteria stay editable
    await expect(
      main.getByRole("link", { name: copy.request.link }).last(),
    ).toHaveAttribute(
      "href",
      `/fr/createurs/demande-de-selection?F6=${SEARCH_COUNTRY}`,
    );
    await expect(
      main.locator(`[data-pill="F6:${SEARCH_COUNTRY}"]`),
    ).toBeVisible();
    await expect(main.getByRole("button", { name: /^Filtres/ })).toBeVisible();
  });
});

test("RUH-02: a pill refused by the bucket (429) leaves the address, the pill and the results as they were, and says it (E02-Q2), in French", async ({
  page,
}) => {
  const copy = frCreatorSearch;
  await page.setViewportSize({ width: 375, height: 800 });
  await seedSearchableCreators(SIX);
  await withSearchSwitch("open", async () => {
    const brand = await signedInBrand(page, "fr");
    await open(page, `/fr/createurs?F6=${SEARCH_COUNTRY}`);
    const main = page.locator("main");
    await expect(main.locator("[data-search-card]")).toHaveCount(6);
    await fillSearchBucket(brand.accountId);
    const verified = main.getByRole("button", {
      name: copy.filters.badge.audience_verified,
    });
    await verified.click();
    await expect(main.locator('[data-state="rate_limited"]')).toHaveText(
      copy.rateLimited.text,
    );
    // the address did not move, the pill is as it was, the results of the address stay readable
    await expect(page).toHaveURL(
      new RegExp(`/fr/createurs\\?F6=${SEARCH_COUNTRY}$`),
    );
    await expect(verified).toHaveAttribute("aria-pressed", "false");
    await expect(main.locator("[data-search-card]")).toHaveCount(6);
    await expect(
      main.getByRole("link", { name: copy.request.link }).last(),
    ).toBeVisible();
  });
});

/** 120 characters, under the 140 of a campaign title: one long option is enough to widen a native list (RULU-1). */
const LONG_CAMPAIGN_TITLE =
  "Routine éclat d'hiver : sérum à la vitamine C, crème de nuit et huile sèche, pour toutes les peaux sensibles ".padEnd(
    120,
    "e",
  );

test("RUL-fix-1: a campaign title of 120 characters in « Liée à » never scrolls the page sideways (WCAG 1.4.10), in French and in English at 320 and 375 px", async ({
  page,
}) => {
  await seedSearchableCreators(SIX);
  await withSearchSwitch("open", async () => {
    const brand = await signedInBrand(page, "fr");
    const id = await seedCampaignInState(page, {
      title: LONG_CAMPAIGN_TITLE,
      state: "pending_review",
      decider: brand.accountId,
    });
    // the address holds the campaign (the list shows its title), the search is served without it: the journal of the
    // search is only ever added to, and a line naming the campaign would keep the cleanup from removing it
    await page.route(
      (url) => url.pathname.endsWith("/v1/creator-search"),
      async (route) => {
        const body = route.request().postDataJSON() as { campaignId?: string };
        delete body.campaignId;
        await route.continue({ postData: JSON.stringify(body) });
      },
    );
    for (const [locale, segment] of [
      ["fr", "createurs"],
      ["en", "creators"],
    ] as const) {
      for (const width of [320, 375]) {
        await page.setViewportSize({ width, height: 800 });
        await open(
          page,
          `/${locale}/${segment}?F6=${SEARCH_COUNTRY}&campaign=${id}`,
        );
        const main = page.locator("main");
        await expect(main.locator("[data-search-card]")).toHaveCount(6);
        const list = main.locator('select[name="campaign"]');
        await expect(list.locator("option:checked")).toHaveText(
          LONG_CAMPAIGN_TITLE,
        );
        expect(await overflowsOf(page, {}), `${locale}, ${width}`).toEqual([]);
      }
    }
  });
});

/**
 * The answer of the search with the pages of a longer list (D103): the real page of the base (six creators), told to be
 * `pages` pages long and read as the page asked, so that the foot of the results is drawn without seeding sixty creators.
 */
async function servePages(page: Page, pages: number): Promise<void> {
  await page.route(
    (url) => url.pathname.endsWith("/v1/creator-search"),
    async (route) => {
      const asked =
        (route.request().postDataJSON() as { page?: number }).page ?? 1;
      const response = await route.fetch({
        postData: JSON.stringify({
          ...(route.request().postDataJSON() as object),
          page: 1,
        }),
      });
      const body = (await response.json()) as Record<string, unknown>;
      await route.fulfill({
        response,
        json: {
          ...body,
          page: asked,
          pageCount: pages,
          nextPage: asked < pages ? asked + 1 : null,
        },
      });
    },
  );
}

test("RUH-R3e: the foot of the results says « Page n of N », offers every page and takes a far one in one click (D103, ux-recette-3 section 3), in English at 1 440 px then in French at 375 px", async ({
  page,
}) => {
  await seedSearchableCreators(SIX);
  await servePages(page, 5);
  await withSearchSwitch("open", async () => {
    await signedInBrand(page, "en");
    for (const [locale, segment, copy, width] of [
      ["en", "creators", enCreatorSearch, 1440],
      ["fr", "createurs", frCreatorSearch, 375],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, `/${locale}/${segment}?F6=${SEARCH_COUNTRY}`);
      const main = page.locator("main");
      const pager = main.getByRole("group", { name: copy.results.pager });
      const text = (n: number) =>
        copy.results.pageOf
          .replace("{page}", String(n))
          .replace("{total}", "5");
      await expect(pager).toBeVisible();
      await expect(pager).toContainText(text(1));
      // every number, the page shown told by more than its colour (aria-current), the way back absent on the first page
      const numbers = pager.locator("[data-page-number]");
      await expect(numbers).toHaveCount(5);
      await expect(pager.locator('[data-page-number="1"]')).toHaveAttribute(
        "aria-current",
        "page",
      );
      await expect(pager.locator("[aria-current]")).toHaveCount(1);
      await expect(pager.locator('[data-direction="previous"]')).toBeHidden();
      await expectNoAxeViolation(
        page,
        `the foot of the results, ${locale}, ${width}`,
        {
          wcag22: true,
        },
      );
      // a far page in one click: the address follows the answer, the position and the current number change, the
      // focus goes to the top of the results and the page is told
      await pager
        .getByRole("button", {
          name: copy.results.goToPage.replace("{page}", "4"),
          exact: true,
        })
        .click();
      await expect(pager).toContainText(text(4));
      await expect(page).toHaveURL(/[?&]page=4(&|$)/);
      await expect(pager.locator('[data-page-number="4"]')).toHaveAttribute(
        "aria-current",
        "page",
      );
      await expect(main.locator("[data-count-band]")).toBeFocused();
      await expect(page.locator("[data-announcer]")).toContainText(
        copy.results.pageAnnounce
          .replace("{page}", "4")
          .replace("{total}", "5"),
      );
      // the way back and the way on both exist in the middle, with their one name at each width
      await expect(
        pager.getByRole("button", { name: copy.results.previous }),
      ).toBeVisible();
      await pager.getByRole("button", { name: copy.results.next }).click();
      await expect(pager).toContainText(text(5));
      await expect(pager.locator('[data-direction="next"]')).toBeHidden();
      // 375 px: the row of numbers holds in the width of the page
      const row = await pager.boundingBox();
      expect(row?.width ?? 0).toBeLessThanOrEqual(width);
      await expectNoAxeViolation(
        page,
        `the foot, page 5, ${locale}, ${width}`,
        {
          wcag22: true,
        },
      );
    }
  });
});

/**
 * Presses `Tab` until `target` holds the focus (at once if it already does): the keyboard alone, never a `focus()`.
 * A target not reached in `limit` presses is a stop of the tab order that does not exist: the journey fails there.
 */
async function tabTo(
  page: Page,
  target: Locator,
  name: string,
  limit = 80,
): Promise<void> {
  // the element is read once: a press of the keyboard then costs one round trip, not a search of the page
  const element = await target.elementHandle();
  if (element === null) {
    throw new Error(`${name} is not on the page`);
  }
  for (let presses = 0; presses <= limit; presses += 1) {
    if (
      await page.evaluate(
        (candidate) => candidate === document.activeElement,
        element,
      )
    ) {
      return;
    }
    await page.keyboard.press("Tab");
  }
  throw new Error(`${name} is not reached by Tab in ${limit} presses`);
}

/** The focus shows: a ring drawn, nothing painted over the centre of the element (WCAG 2.4.7, 2.4.11). */
async function expectFocusShown(page: Page, name: string): Promise<void> {
  const focus = await focusedElement(page);
  expect(focus, `${name}: the focus is on an element`).not.toBeNull();
  expect(focus?.outlineStyle, `${name}: a ring is drawn`).not.toBe("none");
  expect(focus?.outlineWidth, `${name}: the ring has a width`).toBeGreaterThan(
    0,
  );
  expect(focus?.covered, `${name}: nothing covers it`).toBe(false);
}

test("RUH-T6: from the search to a selection by the keyboard alone, the focus shown and given back at each closing (WCAG 2.1.1, 2.4.3, 2.4.7), in English at 1 440 px", async ({
  page,
}) => {
  const copy = enCreatorSearch;
  await page.setViewportSize({ width: 1440, height: 900 });
  const agent = await seedColleague("agent", "Alice");
  await seedSearchableCreators(
    Array.from({ length: 5 }, () => ({ topic: "pets" })),
  );
  const visual = await seedCreatorWithVisuals(page, {
    spec: { topic: "pets" },
    country: SEARCH_COUNTRY,
    visuals: 2,
    agentId: agent.accountId,
    caption: "Mon plat du jour",
  });
  await withSearchSwitch("open", async () => {
    const brand = await signedInBrand(page, "en");
    await open(page, `/en/creators?F6=${SEARCH_COUNTRY}`);
    const main = page.locator("main");
    const cards = main.locator("[data-search-card]");
    await expect(cards).toHaveCount(6);

    // the hand over the visuals, which open the profile (RUH R3b)
    await expect(main.locator("[data-photo-track]").first()).toHaveCSS(
      "cursor",
      "pointer",
    );

    // the pill of a group opens the dialog on it (Enter); Space ticks a criterion; Escape gives the draft up and the
    // focus goes back to the pill; the dialog opened again starts clean, and « See the results » (Enter) applies
    const bar = main.getByRole("group", { name: copy.filters.title });
    const pill = bar.getByRole("button", { name: copy.facets.F4 });
    await tabTo(page, pill, "the pill of the audience bands");
    await expectFocusShown(page, "the pill of the audience bands");
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: copy.facets.F4 });
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("group", { name: copy.facets.F4 }).locator(":focus"),
    ).toHaveCount(1);
    const micro = dialog.getByLabel(/^Micro/);
    await tabTo(page, micro, "the band Micro in the dialog");
    await expectFocusShown(page, "the band Micro in the dialog");
    await page.keyboard.press("Space");
    await expect(micro).toBeChecked();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(pill).toBeFocused();
    await expectFocusShown(page, "the pill, the dialog given up");
    await expect(page).toHaveURL(
      new RegExp(`/en/creators\\?F6=${SEARCH_COUNTRY}$`),
    );
    await page.keyboard.press("Enter");
    await expect(dialog).toBeVisible();
    await tabTo(page, micro, "the band Micro, opened again");
    await expect(micro).not.toBeChecked();
    await page.keyboard.press("Space");
    const apply = dialog.getByRole("button", { name: copy.filters.apply });
    await tabTo(page, apply, "« See the results »");
    await expectFocusShown(page, "« See the results »");
    await page.keyboard.press("Enter");
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(
      new RegExp(`/en/creators\\?F4=micro&F6=${SEARCH_COUNTRY}$`),
    );
    await expect(cards).toHaveCount(6);
    // the dialog closed by an application leaves the focus on an element of the page, never on <body>
    await expectFocusShown(page, "the page, the criteria applied");

    // the card: its track is a stop of the order and answers the arrows; the heart and the alias follow it, and
    // Shift+Tab walks back
    const card = main.locator(`[data-search-card="${visual.alias}"]`);
    const track = card.locator("[data-photo-track]");

    // the arrows of the photo (RUH R3f): the pictures arrive after the first drawing (the ground, then the picture) and
    // the arrows follow the visual in view; the next one appears on hover, leads to the 2nd visual, the previous one
    // is then active and appears in its turn
    const pictures = track.locator("img");
    await expect(pictures).toHaveCount(2);
    await expect(pictures.nth(0)).toHaveAttribute("src", /^data:image\//);
    // the waiting ground is itself a data: image (a gif): the picture has arrived when the source is no longer it
    await expect(pictures.nth(0)).not.toHaveAttribute(
      "src",
      /^data:image\/gif/,
    );
    await track.hover();
    const next = card.locator('[data-photo-arrow="next"]');
    const previous = card.locator('[data-photo-arrow="previous"]');
    await expect(next).toBeVisible();
    await expect(next).toHaveCSS("opacity", "1");
    await expect(previous).toBeHidden();
    await next.click();
    await expect(pictures.nth(1)).toHaveAttribute("src", /^data:image\//);
    await expect(pictures.nth(1)).not.toHaveAttribute(
      "src",
      /^data:image\/gif/,
    );
    await expect(card.locator("[data-photo-dots] span").nth(1)).toHaveAttribute(
      "data-current",
      "",
    );
    await expect(previous).toBeEnabled();
    await track.hover();
    await expect(previous).toHaveCSS("opacity", "1");
    await previous.click();
    await expect(card.locator("[data-photo-dots] span").nth(0)).toHaveAttribute(
      "data-current",
      "",
    );
    await expect(previous).toBeDisabled();

    // the same arrows on a screen that declares touch (RUH R3h): the hover is the real one of the pointer, never a
    // media query, so a touch-capable laptop with a mouse (Surface, hover: none) still shows them
    const touchContext = await page
      .context()
      .browser()!
      .newContext({
        viewport: { width: 1440, height: 900 },
        hasTouch: true,
        storageState: await page.context().storageState(),
      });
    try {
      const touchPage = await touchContext.newPage();
      await touchPage.goto(page.url());
      const touchCard = touchPage.locator(
        `main [data-search-card="${visual.alias}"]`,
      );
      const touchTrack = touchCard.locator("[data-photo-track]");
      const touchPictures = touchTrack.locator("img");
      await expect(touchPictures).toHaveCount(2);
      await expect(touchPictures.nth(0)).not.toHaveAttribute(
        "src",
        /^data:image\/gif/,
      );
      const touchNext = touchCard.locator('[data-photo-arrow="next"]');
      const touchPrevious = touchCard.locator('[data-photo-arrow="previous"]');
      await touchTrack.hover();
      await expect(touchNext).toBeVisible();
      await expect(touchNext).toHaveCSS("opacity", "1");
      await touchNext.click();
      await expect(
        touchCard.locator("[data-photo-dots] span").nth(1),
      ).toHaveAttribute("data-current", "");
      await expect(touchPrevious).toBeEnabled();
      await touchTrack.hover();
      await expect(touchPrevious).toBeVisible();
      await expect(touchPrevious).toHaveCSS("opacity", "1");

      // the hover of the whole application (D104, RUH R3j): a link of the column takes its hover ground on a screen
      // that declares touch, never a media query (the line `@custom-variant hover` of the stylesheet)
      const touchLink = touchPage
        .locator("[data-member-nav] a:not([aria-current])")
        .first();
      await expect(touchLink).toBeVisible();
      await touchPage.mouse.move(0, 0);
      const restGround = await touchLink.evaluate(
        (node) => getComputedStyle(node).backgroundColor,
      );
      await touchLink.hover();
      await expect
        .poll(() =>
          touchLink.evaluate((node) => getComputedStyle(node).backgroundColor),
        )
        .not.toBe(restGround);
    } finally {
      await touchContext.close();
    }

    await tabTo(page, track, "the track of the visuals of a card");
    await expectFocusShown(page, "the track of the visuals");
    await expect(track).toHaveAccessibleName(/^Visual 1 of 2 /);
    await page.keyboard.press("ArrowRight");
    await expect(track).toHaveAccessibleName(/^Visual 2 of 2 /);
    await page.keyboard.press("ArrowLeft");
    await expect(track).toHaveAccessibleName(/^Visual 1 of 2 /);
    const heart = card.locator("[data-photo-heart]");
    await tabTo(page, heart, "the heart of a card");
    await expectFocusShown(page, "the heart of a card");
    await expect(heart).toHaveAttribute("aria-pressed", "false");
    await page.keyboard.press("Shift+Tab");
    await expect(card.locator(":focus")).toHaveCount(1);
    await expect(heart).not.toBeFocused();
    const profileLink = card.getByRole("link", {
      name: `Profile ${visual.alias}`,
    });
    await tabTo(page, profileLink, "the alias of a card");
    await expectFocusShown(page, "the alias of a card");

    // the profile: Enter on the alias, the title takes the focus, then the add (Space) is the next stop
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(
      new RegExp(
        `/en/creators/profile/${visual.alias}\\?F4=micro&F6=${SEARCH_COUNTRY}$`,
      ),
    );
    await expect(title(page)).toHaveText(copy.profile.title);
    await expect(title(page)).toBeFocused();
    const save = main.locator("[data-add-to-selection-mirror]:visible");
    await tabTo(page, save, "the add to the selection");
    await expectFocusShown(page, "the add to the selection");
    await expect(save).toHaveText(copy.shortlist.add);
    // the selection of the brand is read after the page is drawn: the add is `aria-disabled` until then
    await expect(save).not.toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Space");
    await expect(save).toHaveAttribute("data-held", "yes");
    await expect(save).toHaveText(copy.shortlist.remove);
    await expect(page.locator("[data-announcer]")).toHaveText(
      `Profile ${visual.alias} added to “${copy.shortlist.defaultName}” (1 creator).`,
    );
    await expectFocusShown(page, "the add, once pressed");
    await expect(save).toBeFocused();

    // the gallery: « Show all » opens it (Enter), the focus is on its chevron and stays in it (Tab), Escape closes it
    // and gives the focus back to the button that opened it
    const all = main.locator("[data-gallery-all]");
    await tabTo(page, all, "« Show all 2 visuals »");
    await expectFocusShown(page, "« Show all 2 visuals »");
    await page.keyboard.press("Enter");
    const gallery = page.locator('dialog[data-dialog="gallery"]');
    await expect(gallery).toBeVisible();
    await expect(
      gallery.getByRole("button", { name: copy.profile.gallery.close }),
    ).toBeFocused();
    await expectFocusShown(page, "the gallery");
    await page.keyboard.press("Tab");
    await expect(gallery.locator(":focus")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(gallery).toBeHidden();
    await expect(all).toBeFocused();
    await expectFocusShown(page, "« Show all 2 visuals », the gallery closed");

    // what the keys did is the base's: the creator is in the one list of the brand; no price on the way
    expect(await listsOf(brand.accountId)).toEqual([
      {
        name: copy.shortlist.defaultName,
        campaignId: null,
        aliases: [visual.alias],
        notes: [null],
      },
    ]);
    expectNoPrice(await main.innerText(), "anonymous profile by keyboard, en");
  });
});
