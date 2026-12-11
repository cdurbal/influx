// M4, the brand's anonymous creator search (docs/mvp/10 RG1, RG3, RG6, RG41, RG44, RG57 to RG60, RG64, CA35, CA37,
// CA59; 17 §4.4, §7.1; D38, D48, D78; jalons/l3f, commit 10, L3F-E1): the search closed keeps the criteria and the
// request (French, 375 px, axe); below the threshold the screen is the same for 0 and for 4 profiles and its
// widenings are the contract's list (French); the results come as cards with their reasons « Proposé car », the
// sort, the pills and the dialog of the criteria change the search, nothing identifying is on the page (English,
// 1 440 px, axe); the bucket of the account full is told and the request stays, a pill refused by it leaves the
// address and the pill as they were (French; jalons/ruh line 02, E02.1-T01, T02, T07 to T09); the results are photo
// cards, summed up, with nothing identifying in their attributes either (jalons/ruh line 03, E02.1-T03, T11, RUH-T2,
// T7). The brand, its creators, the switch and the bucket
// are written by the base (the decisions are not under test); the texts are the locale files', never copies. The
// switch is held under an advisory lock (support/creator-search.ts). No amount anywhere. Budget 12 s.
import enCreatorSearch from "@/locales/en/creator-search.json" with { type: "json" };
import frCreatorSearch from "@/locales/fr/creator-search.json" with { type: "json" };
import { expectNoAxeViolation } from "./support/axe";
import { removeOwnCampaigns } from "./support/campaign-cleanup";
import {
  EXACT_FOLLOWERS,
  fillSearchBucket,
  retireSearchCreators,
  SEARCH_COUNTRY,
  seedSearchableCreators,
  signedInBrand,
  withSearchSwitch,
} from "./support/creator-search";
import { expect, open, test, title } from "./support/journey";

test.afterAll(async () => {
  await retireSearchCreators();
  await removeOwnCampaigns();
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

test("L3F-E1: the search closed keeps the criteria and the request for a selection (D38, CA59), in French at 375 px", async ({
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
    await expect(main.locator('[data-pill="F6"]')).toBeVisible();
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

test("L3F-E1: below the threshold the screen is the same for 0 and for 4 profiles, and the widenings are the contract's (RG58, RG60, CA35, CA37), in French", async ({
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

test("L3F-E1: the results come as cards with their reasons, the sort and the criteria change the search, nothing identifying is shown (RG41, RG44, RG48), in English at 1 440 px", async ({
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
    for (const forbidden of ["€", "EUR", "commission", "budget", "tarif"]) {
      expect(screen, forbidden).not.toContain(forbidden);
    }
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
    const dialog = page.getByRole("dialog", { name: copy.filters.open });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(copy.page.explain)).toBeVisible();
    await expect(
      dialog.getByRole("group", { name: copy.facets.F3 }).locator(":focus"),
    ).toHaveCount(1);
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
    await expect(main.locator('[data-pill="F6"]')).toBeVisible();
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
