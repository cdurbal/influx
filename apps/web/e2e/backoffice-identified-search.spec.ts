// The identified creator search of the backoffice (docs/mvp/10 RG16, RG71 to RG73, RG76 to RG78, CA56, CA58; 17b §3.3,
// §4.9; jalons/l3g, commit 12, L3G-E1), in French only (the backoffice has no English before D36, so the second axe
// pass is the narrow desktop width): an agent opens the search and reads the marker (the bar of 4 px, the written
// heading) before any name, then the identities and the exact figures (the name and the alias, the handle as a link
// that opens outside INFLUXX, the figures folded, no box to tick without a campaign, no export, no tariff); a profile not published is
// labelled in words and a pair blocked with the brand of the campaign says its sentence, never a motive; the
// compatible creators of a campaign open the search with the facets of its brief, then one facet is taken away and
// both searches are in the journal with the proposal they come from. The creators, the brand, its campaign and the
// block are written by the base (their decisions are not under test); the screens' words are the locale files',
// never copies. The creators live in ONE audience country that no other file uses (SJ). No amount anywhere.
// RUC-07 (RUC-T7, folded into the first case for the budget of the line): the results are identified cards and the
// facets a dialog behind the pill « Filtres » that applies nothing until « Voir les résultats »; no identity and no
// violet stands outside the identified view.
// RUK-05 (E13.1-T01, T03, T05; RUK-T4): the screen of the mockup — the count and its context, the notice of a search
// without a campaign, the pages; the cover of a card read at the gesture alone, once (its read answered here: the
// journal line is RUD-03's, under test in the base); « Liée à » reads the admitted campaigns at its opening; « Vider le
// pré-remplissage » keeps the campaign, and its search is journaled with the proposal.
// Budget 9 s per case.
import { messages as bo } from "../../backoffice/src/messages/fr";
import { expectNoAxeViolation } from "./support/axe";
import {
  retireInternals,
  runTag,
  seedColleague,
  seedInternal,
} from "./support/backoffice";
import { ownBrand, removeOwnCampaigns } from "./support/campaign-cleanup";
import { publishAsAgent, submittedCampaign } from "./support/campaign-review";
import {
  retireSearchCreators,
  seedSearchableCreators,
  EXACT_FOLLOWERS,
} from "./support/creator-search";
import { removeIntroductionsOf } from "./support/introductions";
import { expect, test } from "./support/journey";
import { BACKOFFICE_ORIGIN } from "./support/servers";
import { withSql } from "./support/verification-cycle";

const S = bo.identifiedSearch;

/** The audience country of the creators of this file: FO and AX are the brand search's, GL the base tests'. */
const COUNTRY = "SJ";
const COUNTRY_NAME = "Svalbard et Jan Mayen";

/** The violet of the identified view as the browser computes it (--color-bo-identified-accent). */
const VIOLET = "rgb(167, 139, 250)";

/** What the cleanup needs to find again: the agents who searched, the brands, the campaigns. */
const agents: string[] = [];
const brands: string[] = [];
const campaigns: string[] = [];
/** The creators of the proposal journey: their introductions leave before the campaign they name. */
const proposed: string[] = [];

test.afterAll(async () => {
  // The journal and the proposals of the searches go before the campaigns they name (a foreign key); the
  // pairs blocked go with their brand. The migration role is free to delete: the journal is append-only for
  // the application's roles only.
  await withSql(async (sql) => {
    if (agents.length > 0) {
      await sql`
        delete from search.search_queries where account_id = any(${agents}::uuid[])`;
    }
    if (campaigns.length > 0) {
      await sql`
        delete from search.campaign_prefills where campaign_id = any(${campaigns}::uuid[])`;
    }
    if (brands.length > 0) {
      await sql`
        delete from matching.party_blocks where advertiser_account_id = any(${brands}::uuid[])`;
    }
    // The reason this file inserts goes too, even when a test failed: left behind, it fails
    // matching-party-blocks (L3E-T4, which expects the seeded reasons only) on a whole local run.
    await sql`
      delete from matching.block_reasons where code = 'lg_search_block'`;
  });
  await removeIntroductionsOf([...brands, ...proposed]);
  await removeOwnCampaigns();
  await retireSearchCreators();
  await retireInternals();
});

let ownerOnce: ReturnType<typeof seedColleague> | null = null;
/** The colleague who owns the brands of the journeys. */
function owner(): ReturnType<typeof seedColleague> {
  ownerOnce ??= seedColleague("agent", "Alice");
  return ownerOnce;
}

/**
 * Under a campaign, the bar « Sélection » is sticky at the foot of the work area: until the area is scrolled to its end
 * it lies over the cards, and axe measures `target-size` at the scroll position of the instant. A card's name a few
 * pixels lower than here (the fonts of CI set it 4 px lower, run 51849919956) passes under « Proposer » and is read as
 * a target obscured by the button. Scrolled to its end, the bar rests after the cards and covers none: the one position
 * that does not depend on the fonts of the machine. Awaited until no card reaches into the bar.
 */
async function clearOfSelectionBar(
  page: Parameters<typeof expectNoAxeViolation>[0],
): Promise<void> {
  const bar = page.getByRole("region", { name: S.proposal.bar.label });
  await bar.evaluate((element) => {
    let area = element.parentElement;
    while (
      area !== null &&
      !(
        area.scrollHeight > area.clientHeight &&
        /auto|scroll/.test(getComputedStyle(area).overflowY)
      )
    ) {
      area = area.parentElement;
    }
    area?.scrollTo(0, area.scrollHeight);
  });
  await expect
    .poll(() =>
      bar.evaluate((element) => {
        const top = element.getBoundingClientRect().top;
        return [...document.querySelectorAll("article[data-photo-card]")].every(
          (card) => card.getBoundingClientRect().bottom <= top,
        );
      }),
    )
    .toBe(true);
}

/** A campaign waiting in queue 7 (admitted to the search), its audience country moved to the journeys' own. */
async function campaignInCountry(
  page: Parameters<typeof submittedCampaign>[0],
  tag: string,
): Promise<{
  campaignId: string;
  accountId: string;
  entryId: string;
  title: string;
}> {
  const title = `Gamme ${tag}`;
  const campaign = await submittedCampaign(page, {
    title,
    ownerAgentId: (await owner()).accountId,
  });
  ownBrand(campaign.accountId);
  brands.push(campaign.accountId);
  campaigns.push(campaign.campaignId);
  await withSql(async (sql) => {
    await sql`
      update campaigns.campaign_audience_countries set country_code = ${COUNTRY}
       where campaign_id = ${campaign.campaignId}`;
  });
  return { ...campaign, title };
}

/** The legal name and the city of a creator, as the identity object holds them (layer N: only an agent reads them). */
async function nameCreator(
  accountId: string,
  first: string,
  last: string,
  city: string,
): Promise<void> {
  await withSql(async (sql) => {
    await sql`
      update profiles.creator_identities
         set legal_first_name = ${first}, legal_last_name = ${last}, city = ${city}
       where account_id = ${accountId}`;
  });
}

test("L3G-E1, E13.1-CA01, E13.1-CA03, E13.1-CA05, E13.1-CA09, E13.1-CA12, E13.1-CA14: the marker comes before the names; the identities, the handle as an outside link and the exact figures are read, with no box to tick, no export and no tariff (RG71, RG76, CA61), at 1 440 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const tag = runTag("S");
  const [first, second] = await seedSearchableCreators(
    [{ topic: "beauty" }, { topic: "beauty" }],
    COUNTRY,
  );
  if (first === undefined || second === undefined) {
    throw new Error("the creators were not seeded");
  }
  await nameCreator(first.accountId, "Camille", `Seed ${tag}`, "Lyon");
  const agent = await seedInternal(page, "agent", "Lou");
  agents.push(agent.accountId);

  // RUK-T4: the cover of the first card is served (the answer is completed here) and read at the gesture alone.
  const coverId = "3c7a1f20-5b9e-4d4c-8a21-6f0e2b9d4a10";
  // the cover of the second card fails (500): the focus of the gesture goes on to « Réessayer » (RUKU-2)
  const failingId = "8d1e5b74-2a6c-4f30-9b17-c4a0e3d52f68";
  await page.route("**/api/v1/bo/creator-search", async (route) => {
    const response = await route.fetch();
    const json = (await response.json()) as {
      rows: { accountId: string; coverVisual: unknown }[];
    };
    for (const row of json.rows) {
      if (row.accountId === first.accountId) {
        row.coverVisual = { id: coverId, width: 1, height: 1 };
      }
      if (row.accountId === second.accountId) {
        row.coverVisual = { id: failingId, width: 1, height: 1 };
      }
    }
    await route.fulfill({ response, json });
  });
  const coverReads: string[] = [];
  // a picture of 1 × 1 px, as the route serves the bytes of a visual (base64 in JSON)
  const webp = "UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA";
  const failedReads: string[] = [];
  await page.route(`**/api/v1/bo/creators/*/visuals/${failingId}*`, (route) => {
    failedReads.push(route.request().url());
    return route.fulfill({ status: 500, json: { error: "unavailable" } });
  });
  await page.route(`**/api/v1/bo/creators/*/visuals/${coverId}*`, (route) => {
    coverReads.push(route.request().url());
    return route.fulfill({
      json: {
        contentType: "image/webp",
        width: 1,
        height: 1,
        byteSize: Buffer.from(webp, "base64").length,
        data: webp,
      },
    });
  });

  await page.goto(`${BACKOFFICE_ORIGIN}/createurs/recherche`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(S.title);

  // The marker: a bar of 4 px, a written heading, the warning; the rail holds the entry, current.
  const frame = page.locator('[data-identified-frame="zone"]');
  await expect(frame).toContainText(S.frame.mark);
  await expect(frame).toContainText(S.frame.lead);
  await expect(frame).toContainText(S.frame.warning);
  const bar = frame.locator("> [data-identified-bar]");
  await expect(bar).toBeVisible();
  expect(Math.round((await bar.boundingBox())?.width ?? 0)).toBe(4);
  await expect(
    page
      .getByRole("navigation", { name: bo.nav.label })
      .getByRole("link", { name: bo.nav.creatorSearch }),
  ).toHaveAttribute("aria-current", "page");

  // The facets of the brand's search and the internal ones; the country of the journeys narrows to its creators.
  const searches = () =>
    withSql(async (sql) => {
      const [found] = await sql<{ total: number }[]>`
        select count(*)::int as total from search.search_queries
         where account_id = ${agent.accountId}`;
      return found?.total;
    });
  const results = page.getByRole("region", { name: S.results.label });
  await expect(results.locator("[data-result-count]")).toBeVisible();
  // E13.1-S15, S16: no score, and a search without a campaign says the proposal is unavailable.
  await expect(results).toContainText(S.results.notScore);
  await expect(results).toContainText(S.origin.none);
  const opener = page
    .getByRole("group", { name: S.criteria.label })
    .getByRole("button", { name: S.facets.pill });
  await opener.click();
  const facets = page.getByRole("dialog", { name: S.facets.pill });
  await expect(facets).toContainText(S.facets.shared);
  await expect(facets).toContainText(S.facets.internal);
  // The internal facets stand inside the identified block (C62).
  await expect(facets.locator('[data-identified-frame="block"]')).toContainText(
    S.facets.internal,
  );
  await expectNoAxeViolation(page, "identified filters, 1 440", {
    wcag22: true,
  });

  // The draft is given up by Escape: no search leaves, the focus is back on the pill.
  const country = facets.getByLabel(S.facets.audienceCountry);
  await country.selectOption(COUNTRY);
  await page.keyboard.press("Escape");
  await expect(facets).toBeHidden();
  await expect(opener).toBeFocused();
  expect(await searches()).toBe(1);
  await opener.click();
  await expect(country).toHaveValue("");
  await country.selectOption(COUNTRY);
  // E13.1-CA09, E13.1-CA03: the dialog holds every facet served (F1, F3, F4, F6 and its shares, F8, F11, F17), the
  // internal ones (G1, G2, G8, G9, G10) inside the identified block alone; the shared ones stand outside it.
  const block = facets.locator('[data-identified-frame="block"]');
  const shared = [
    ["combobox", S.facets.topic],
    ["group", S.facets.networks],
    ["combobox", S.facets.audienceCountry],
    ["group", S.facets.shareBands],
    ["group", S.facets.languages],
    ["group", S.facets.audienceBands],
    ["group", S.facets.formats],
    ["group", S.facets.badges],
  ] as const;
  const internal = [
    ["group", S.facets.profileState],
    ["combobox", S.facets.owner],
    ["group", S.facets.declaredStatus],
    ["combobox", S.facets.residence],
    ["group", S.facets.refusedSectors],
  ] as const;
  for (const [role, name] of shared) {
    await expect(facets.getByRole(role, { name, exact: true })).toHaveCount(1);
    await expect(block.getByRole(role, { name, exact: true })).toHaveCount(0);
  }
  for (const [role, name] of internal) {
    await expect(block.getByRole(role, { name, exact: true })).toHaveCount(1);
  }
  await facets.getByRole("button", { name: S.facets.submit }).click();
  await expect(facets).toBeHidden();

  await expect(results.locator("[data-result-count]")).toHaveAttribute(
    "data-result-count",
    "2",
  );
  await expect(results).toContainText(S.results.exactNote);
  await expect(results.locator("[data-result-count]")).toBeFocused();
  expect(await searches()).toBe(2);
  // The results are drawn, and the one navigation is still the shell's (D74): their pages are none.
  await expect(page.getByRole("navigation")).toHaveCount(1);

  // The identities: the name and the alias, the handle as a link that opens outside INFLUXX (E13.1-S20).
  const row = results.locator(`[data-creator-row="${first.alias}"]`);
  await expect(row).toContainText(`Camille Seed ${tag}`);
  await expect(row).toContainText(first.alias);
  const handle = row.getByRole("link", { name: new RegExp(first.handle) });
  await expect(handle).toHaveAttribute("href", first.profileUrl);
  await expect(handle).toHaveAttribute("target", "_blank");
  await expect(handle).toHaveAttribute("rel", /noopener/);
  await expect(handle).toContainText(S.row.opensOutside("Instagram"));
  await expect(row).toContainText(S.row.brandSees);
  await expect(row).toContainText(S.row.exactValues);
  // The exact figures are folded, then read.
  const exact = row.locator("details");
  await expect(exact).not.toHaveAttribute("open", "");
  await exact.locator("summary").click();
  // the exact figure as the screen writes it (French thousands separator, a non-breaking space)
  const figure = new Intl.NumberFormat("fr-FR").format(EXACT_FOLLOWERS);
  await expect(exact).toContainText(`${figure} abonnés`);
  await expect(exact).toContainText("Lyon");
  // The card is named by the real name; its one record link says that the read is logged. No picture.
  const name = `Camille Seed ${tag}`;
  await expect(
    row
      .getByRole("article", { name, exact: true })
      .getByRole("link", { name: `${name} ${S.row.loggedRead}` }),
  ).toHaveAttribute("href", `/inscrits/${first.accountId}`);
  await expect(results.locator("img")).toHaveCount(0);
  // E13.1-CA11: the pages, said with their count (one page here).
  await expect(
    results.getByRole("group", { name: S.results.pages }),
  ).toContainText(S.results.page(1, 1));

  // RUK-T4, RU-42: no cover is read by a search; « Voir le visuel » reads it once, a second press reads nothing.
  expect(coverReads).toEqual([]);
  const cover = row.getByRole("button", { name: S.row.cover.name(name) });
  // RUKU-2, by the keyboard: the focus is on the frame of the card from the gesture on (loading, then drawn), and ‹j›
  // or ‹k› go to the neighbour of that card; the read stays one per gesture.
  const coverFrame = row.locator("[data-cover-frame]");
  const names = await results
    .locator('[data-creator-row] a[href^="/inscrits/"]')
    .evaluateAll((links) =>
      links.map((link) => (link as HTMLAnchorElement).textContent ?? ""),
    );
  const at = await results
    .locator("[data-creator-row]")
    .evaluateAll(
      (rows, alias) =>
        rows.findIndex((r) => r.getAttribute("data-creator-row") === alias),
      first.alias,
    );
  await cover.focus();
  await page.keyboard.press("Enter");
  await expect(coverFrame).toBeFocused();
  await expect(row.locator("img")).toHaveCount(1);
  expect(coverReads).toHaveLength(1);
  expect(coverReads[0]).toContain("context=identified_search");
  await expect(cover).toHaveCount(0);
  await expect(coverFrame).toBeFocused();
  await expect(coverFrame).toHaveCSS("outline-style", "solid");
  await page.keyboard.press(at === 0 ? "j" : "k");
  const neighbour = names[at === 0 ? 1 : at - 1] ?? "";
  expect(neighbour).not.toBe("");
  await expect(page.locator('a[href^="/inscrits/"]:focus')).toContainText(
    neighbour.trim(),
  );
  expect(coverReads).toHaveLength(1);
  // the failure of the second card: « Réessayer » holds the focus the gesture gave, and asks again at its own gesture
  const failingRow = results.locator(`[data-creator-row="${second.alias}"]`);
  await failingRow.locator("[data-cover-frame] button").focus();
  await page.keyboard.press("Enter");
  const retry = failingRow.locator("[data-cover-frame] button");
  await expect(retry).toContainText(S.row.cover.retry);
  await expect(retry).toBeFocused();
  expect(failedReads).toHaveLength(1);
  await page.keyboard.press("Enter");
  await expect(retry).toBeFocused();
  expect(failedReads).toHaveLength(2);
  expect(coverReads).toHaveLength(1);

  // Taken out of the identified view, the document, its title and its address hold no identity and no violet.
  const outside = await page.evaluate(
    ({ identities, violet }) => {
      const copy = document.documentElement.cloneNode(true) as HTMLElement;
      for (const area of copy.querySelectorAll("[data-identified-frame]")) {
        area.remove();
      }
      const rest = `${copy.outerHTML} ${document.title} ${window.location.href}`;
      const violetOnes = [...document.querySelectorAll("body *")].filter(
        (element) => {
          const style = getComputedStyle(element);
          return [style.color, style.backgroundColor].includes(violet);
        },
      );
      return {
        leaked: identities.filter((identity) => rest.includes(identity)),
        violetSeen: violetOnes.length > 0,
        violetOutside: violetOnes.filter(
          (element) => element.closest("[data-identified-frame]") === null,
        ).length,
      };
    },
    {
      identities: [name, first.handle, first.profileUrl],
      violet: VIOLET,
    },
  );
  expect(outside).toEqual({ leaked: [], violetSeen: true, violetOutside: 0 });

  // E13.1-CA12: no box to tick without a campaign (the selection comes with « Proposer », L4E-05), no export, no tariff, no amount (D78, D48).
  await expect(results.locator('input[type="checkbox"]')).toHaveCount(0);
  const screen = await page.locator("main").innerText();
  for (const forbidden of [
    "Exporter",
    "Export",
    "Tarif",
    "tarif",
    "€",
    "EUR",
    "commission",
    "net créateur",
  ]) {
    expect(screen, forbidden).not.toContain(forbidden);
  }
  await expectNoAxeViolation(page, "identified search, 1 440", {
    wcag22: true,
  });
  await page.setViewportSize({ width: 768, height: 900 });
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);
});

test("L3G-E1, E13.1-CA01, E13.1-CA14: the marker stands while the search is read (the answer held back), a profile not published is labelled in words and a pair blocked with the brand of the campaign says one sentence, never its motive nor its author (RG71, 17b l. 868-869), at 1 280 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const tag = runTag("B");
  const [blocked, draft] = await seedSearchableCreators(
    [{ topic: "beauty" }, { topic: "beauty" }],
    COUNTRY,
  );
  if (blocked === undefined || draft === undefined) {
    throw new Error("the creators were not seeded");
  }
  const campaign = await campaignInCountry(page, tag);
  const agent = await seedInternal(page, "agent", "Lou");
  agents.push(agent.accountId);
  const motive = `motif-${tag}`;
  const author = `auteur-${tag}`;
  await withSql(async (sql) => {
    await sql`
      update profiles.creator_public_profiles
         set status = 'draft', published_at = null
       where account_id = ${draft.accountId}`;
    await sql`
      insert into matching.block_reasons (code, label_key, available_to_side)
      values ('lg_search_block', 'block.reason.lg_search_block', 'any')
      on conflict (code) do nothing`;
    await sql`
      insert into matching.party_blocks
        (advertiser_account_id, creator_account_id, blocked_by_account_id, blocked_by_side,
         reason_code, comment)
      values (${campaign.accountId}, ${blocked.accountId}, ${agent.accountId}, 'influx',
              'lg_search_block', ${`${motive} ${author}`})`;
  });

  // E13.1-CA14, E13.1-CA01: the answer of the search is held back by the test: the results say they are read, and the
  // frame of the identified view, its bar and its heading stand already.
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/bo/creator-search", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto(
    `${BACKOFFICE_ORIGIN}/createurs/recherche?campagne=${campaign.campaignId}`,
  );
  const results = page.getByRole("region", { name: S.results.label });
  await expect(results).toHaveAttribute("aria-busy", "true");
  await expect(
    results.getByRole("status").filter({ hasText: S.results.loading }),
  ).toHaveCount(1);
  const marker = page.locator('[data-identified-frame="zone"]');
  await expect(marker).toContainText(S.frame.mark);
  await expect(marker.locator("> [data-identified-bar]")).toBeVisible();
  await expectNoAxeViolation(page, "identified search loading, 1 280", {
    wcag22: true,
  });
  release();
  await expect(results).toHaveAttribute("aria-busy", "false");
  await expect(results.locator("[data-result-count]")).toHaveAttribute(
    "data-result-count",
    "2",
  );

  // The profile not published: its state in words, as a text, beside the words « Non publié ».
  const draftRow = results.locator(`[data-creator-row="${draft.alias}"]`);
  await expect(draftRow).toContainText(`${S.unpublished} · ${S.states.draft}`);
  await expect(draftRow).not.toContainText(S.row.blockedPhrase);

  // The pair blocked stays in the list with its sentence and nothing else: neither what the brand sees nor the exact
  // values (E13.1-CA10).
  const blockedRow = results.locator(`[data-creator-row="${blocked.alias}"]`);
  await expect(blockedRow).toContainText(S.row.blockedPhrase);
  await expect(blockedRow).not.toContainText(S.row.brandSees);
  await expect(blockedRow).not.toContainText(S.row.exactValues);
  const screen = await page.locator("main").innerText();
  expect(screen).not.toContain(motive);
  expect(screen).not.toContain(author);
  expect(screen).not.toContain("lg_search_block");
  await clearOfSelectionBar(page);
  await expectNoAxeViolation(page, "identified search blocked, 1 280", {
    wcag22: true,
  });
});

test("L3G-E1, E13.1-CA05: the compatible creators of a campaign open the search with the facets of its brief; one facet taken away, both searches are in the journal with the proposal they come from (RG73, CA56)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const tag = runTag("P");
  await seedSearchableCreators(
    [{ topic: "beauty" }, { topic: "beauty" }],
    COUNTRY,
  );
  const campaign = await campaignInCountry(page, tag);
  const agent = await seedInternal(page, "agent", "Lou");
  agents.push(agent.accountId);

  // From the record of the campaign: the button of the head, what the opening journals said beside it (E17.1).
  await page.goto(
    `${BACKOFFICE_ORIGIN}/inscrits/campagnes/${campaign.campaignId}`,
  );
  const head = page.locator("[data-record-layout] > header");
  await expect(head).toContainText(S.compatible.lead);
  await head.getByRole("link", { name: S.compatible.title }).click();
  await expect(page).toHaveURL(
    `${BACKOFFICE_ORIGIN}/createurs/recherche?campagne=${campaign.campaignId}`,
  );

  // The facets are those of the brief, the campaign named by « Liée à »; the results are the creators that match all.
  const linked = page.getByRole("button", {
    name: S.linked.name(campaign.title),
  });
  await expect(page.locator("[data-prefill-line]")).toContainText(
    campaign.title,
  );
  await expect(linked).toBeVisible();
  await expect(page.getByText(S.origin.none)).toHaveCount(0);
  const chips = page.getByRole("group", { name: S.criteria.label });
  await expect(chips).toContainText(S.criteria.topic("Beauté"));
  await expect(chips).toContainText(S.criteria.networks("Instagram"));
  await expect(chips).toContainText(S.criteria.audienceCountry(COUNTRY_NAME));
  await expect(chips).toContainText(S.criteria.languages("français"));
  const results = page.getByRole("region", { name: S.results.label });
  await expect(results.locator("[data-result-count]")).toHaveAttribute(
    "data-result-count",
    "2",
  );

  // One facet taken away: its chip goes, the search is made again, the proposal is still the one.
  await page
    .getByRole("button", {
      name: S.criteria.remove(S.criteria.languages("français")),
    })
    .click();
  await expect(chips).not.toContainText(S.criteria.languages("français"));
  await expect(chips).toContainText(S.criteria.topic("Beauté"));
  await expect(results.locator("[data-result-count]")).toHaveAttribute(
    "data-result-count",
    "2",
  );

  // The journal: two searches, each naming the proposal it comes from; the second holds one facet fewer than the
  // proposal (what is kept, removed and added is derived from the pair by search.prefill_diff(), CA56).
  const journal = await withSql(
    (sql) => sql<
      { proposed: Record<string, unknown>; filters: Record<string, unknown> }[]
    >`
      select p.proposed, q.filters
        from search.search_queries q
        join search.campaign_prefills p on p.id = q.prefill_id
       where q.account_id = ${agent.accountId}
       order by q.created_at, q.id`,
  );
  expect(journal).toHaveLength(2);
  expect(Object.keys(journal[0]?.proposed ?? {})).toContain("F8");
  expect(journal[0]?.filters).toEqual(journal[0]?.proposed);
  expect(Object.keys(journal[1]?.filters ?? {})).not.toContain("F8");
  expect(Object.keys(journal[1]?.filters ?? {})).toContain("F1");

  // « Liée à » reads the admitted campaigns at its opening, once, and names this one among them (E13.1-S12).
  let linkableReads = 0;
  page.on("request", (request) => {
    if (request.url().includes("/v1/bo/campaigns/linkable/search")) {
      linkableReads += 1;
    }
  });
  await linked.click();
  const panel = page.getByRole("group", { name: S.linked.panel });
  await expect(
    panel.getByRole("button", { name: new RegExp(campaign.title) }),
  ).toBeVisible();
  expect(linkableReads).toBe(1);
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(linked).toBeFocused();

  // « Vider le pré-remplissage »: the facets go, the campaign stays linked, the search names the proposal (E13-Q08).
  await page.getByRole("button", { name: S.origin.clear }).click();
  await expect(page.getByRole("button", { name: S.origin.clear })).toHaveCount(
    0,
  );
  await expect(linked).toBeVisible();
  await expect(page.getByText(S.origin.none)).toHaveCount(0);
  await expect(results.locator("[data-result-count]")).toBeFocused();
  const cleared = await withSql(
    (sql) => sql<
      { filters: Record<string, unknown>; prefill: string | null }[]
    >`
      select q.filters, q.prefill_id::text as prefill from search.search_queries q
       where q.account_id = ${agent.accountId}
       order by q.created_at desc, q.id desc limit 1`,
  );
  expect(cleared[0]?.filters).toEqual({});
  expect(cleared[0]?.prefill).not.toBeNull();
  // E13.1-CA05: a facet added afterwards is journaled with the same proposal.
  await page.getByRole("button", { name: S.facets.pill }).click();
  const added = page.getByRole("dialog", { name: S.facets.pill });
  await added.getByLabel(S.facets.audienceCountry).selectOption(COUNTRY);
  await added.getByRole("button", { name: S.facets.submit }).click();
  await expect(added).toBeHidden();
  await expect(chips).toContainText(S.criteria.audienceCountry(COUNTRY_NAME));
  // The chip is the page's own state: the search it sends is journaled when apps/api answers, a moment later.
  const latestLine = () =>
    withSql(
      (sql) => sql<
        { filters: Record<string, unknown>; prefill: string | null }[]
      >`
        select q.filters, q.prefill_id::text as prefill from search.search_queries q
         where q.account_id = ${agent.accountId}
         order by q.created_at desc, q.id desc limit 1`,
    );
  await expect
    .poll(async () => Object.keys((await latestLine())[0]?.filters ?? {}))
    .toEqual(["F6"]);
  const addedLine = await latestLine();
  expect(addedLine[0]?.prefill).toBe(cleared[0]?.prefill);
  await clearOfSelectionBar(page);
  await expectNoAxeViolation(page, "identified search prefilled, 1 440", {
    wcag22: true,
  });
});

test("L4E-S1, CA27: from a campaign, three clicks propose the creators ticked (« Tout », « Proposer », « Envoyer »); Échap and a failed send keep what was typed; the report in a status names who left and who did not, with its cause", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const tag = runTag("L");
  const [first, second, third] = await seedSearchableCreators(
    [{ topic: "beauty" }, { topic: "beauty" }, { topic: "beauty" }],
    COUNTRY,
  );
  if (first === undefined || second === undefined || third === undefined) {
    throw new Error("the creators were not seeded");
  }
  proposed.push(first.accountId, second.accountId, third.accountId);
  const agent = await seedInternal(page, "agent", "Lou");
  agents.push(agent.accountId);
  const campaign = await campaignInCountry(page, tag);
  await publishAsAgent(page, campaign.entryId, (await owner()).accountId);
  const P = S.proposal;

  await page.goto(
    `${BACKOFFICE_ORIGIN}/createurs/recherche?campagne=${campaign.campaignId}`,
  );
  const results = page.getByRole("region", { name: S.results.label });
  await expect(results.locator("[data-result-count]")).toHaveAttribute(
    "data-result-count",
    "3",
  );
  // The bar: a region « Sélection », its button off with its reason written until a creator is ticked.
  const bar = page.getByRole("region", { name: P.bar.label });
  const launch = bar.getByRole("button", {
    name: P.bar.launch(campaign.title, 0),
  });
  await expect(launch).toHaveAttribute("aria-disabled", "true");
  await expect(bar).toContainText(P.bar.selectOne);
  for (const creator of [first, second, third]) {
    await expect(
      results.getByRole("checkbox", { name: P.card.select(creator.alias) }),
    ).toBeEnabled();
  }

  // One creator leaves the profile published between the search and the send: the base will say so in the report.
  await withSql(async (sql) => {
    await sql`
      update profiles.creator_public_profiles set status = 'draft'
       where account_id = ${third.accountId}`;
  });

  // J6, J8: ‹j› then ‹Espace› ticks the focused card and the bar counts it; a second ‹Espace› unticks; under a
  // search tied to a campaign the foot says only « Aucun export. ».
  await expect(results).toContainText(S.results.noExport);
  await expect(results).not.toContainText(S.results.noSelection);
  await page.keyboard.press("j");
  await page.keyboard.press(" ");
  await expect(bar).toContainText(P.bar.count(1));
  await page.keyboard.press(" ");
  await expect(bar).not.toContainText(P.bar.count(1));

  // Click 1: « Tout » ticks the page.
  await results.getByRole("checkbox", { name: P.bar.selectPage }).check();
  await expect(bar).toContainText(P.bar.count(3));
  const proposeButton = bar.getByRole("button", {
    name: P.bar.launch(campaign.title, 3),
  });
  await expect(proposeButton).not.toHaveAttribute("aria-disabled", "true");

  // Click 2: « Proposer à la campagne … (3) » opens the panel, which lists the three aliases (never a name).
  // J1: on the shortest window the backoffice serves (500 px) the panel overflows (checked, not assumed) and « Envoyer » stays in sight (sticky foot).
  await page.setViewportSize({ width: 1440, height: 500 });
  await proposeButton.click();
  const panel = page.getByRole("dialog", { name: P.panel.title });
  await expect(panel).toBeVisible();
  await expect(panel).toContainText(P.panel.selected(3));
  await expect(panel).toContainText(first.alias);
  expect(
    await panel.evaluate((node) => node.scrollHeight > node.clientHeight),
  ).toBe(true);
  await expect(
    panel.getByRole("button", { name: P.panel.send(3) }),
  ).toBeInViewport();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(panel).toContainText(P.panel.willCreate(3));
  const box = panel.getByRole("textbox", {
    name: new RegExp(P.panel.reasonLabel),
  });
  const send = panel.getByRole("button", { name: P.panel.send(3) });
  await expect(send).toHaveAttribute("aria-disabled", "true");
  expect(Math.round((await panel.boundingBox())?.width ?? 0)).toBe(480);
  // The panel opens on the reason; a send refused for a short reason says what lacks, in words, and returns to the field.
  await expect(box).toBeFocused();
  await box.fill("court");
  await send.focus();
  await page.keyboard.press("Enter");
  await expect(panel).toContainText(P.panel.reasonMissing(10, 5));
  await expect(box).toBeFocused();
  await box.fill("Le profil colle au brief de la campagne.");
  await expect(send).not.toHaveAttribute("aria-disabled", "true");
  // Removing a creator with the keyboard: the focus goes to the next cross (J5); the creator is ticked again behind.
  const crosses = panel.locator("[data-picked-remove]");
  const removedId = await crosses.first().getAttribute("data-picked-remove");
  const removed = [first, second, third].find(
    (creator) => creator.accountId === removedId,
  );
  if (removed === undefined) {
    throw new Error("the first cross is not one of the creators");
  }
  await crosses.first().focus();
  await page.keyboard.press("Enter");
  await expect(panel).toContainText(P.panel.selected(2));
  await expect(crosses.first()).toBeFocused();
  // the card is behind the panel: the box is reached by the keyboard
  await results
    .getByRole("checkbox", { name: P.card.select(removed.alias) })
    .focus();
  await page.keyboard.press("Space");
  await expect(panel).toContainText(P.panel.selected(3));

  // `Échap` closes the panel and keeps the input; the focus is back on « Proposer ».
  await box.focus();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(proposeButton).toBeFocused();
  await proposeButton.click();
  await expect(box).toHaveValue("Le profil colle au brief de la campagne.");

  // A send that does not leave (the service is down): the input is intact and the sentence says so.
  await page.route("**/api/v1/bo/proposals", (route) =>
    route.fulfill({ status: 503, json: { error: "service_unavailable" } }),
  );
  await send.click();
  await expect(panel.getByRole("alert")).toContainText(P.panel.failed.lead);
  await expect(box).toHaveValue("Le profil colle au brief de la campagne.");
  await expect(panel).toContainText(P.panel.selected(3));
  await page.unroute("**/api/v1/bo/proposals");

  // J4: « Réessayer » leaves on an answer the test holds; while « Envoi… » shows, `Échap` changes nothing (the panel
  // stays, the reason intact) and the cross and « Annuler » are off. Released, the request goes on to the real API.
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/bo/proposals", async (route) => {
    await held;
    await route.continue();
  });
  await panel.getByRole("button", { name: P.panel.retry }).click();
  await expect(
    panel.getByRole("button", { name: P.panel.sending }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeVisible();
  await expect(box).toHaveValue("Le profil colle au brief de la campagne.");
  await expect(
    panel.getByRole("button", { name: P.panel.close }),
  ).toBeDisabled();
  await expect(
    panel.getByRole("button", { name: P.panel.cancel }),
  ).toBeDisabled();
  release();

  // Click 3: « Envoyer » (« Réessayer »): the report, in a status, takes the focus and names each creator.
  const report = panel.getByRole("status");
  await expect(report).toContainText(P.report.title(2, 1));
  await expect(report).toBeFocused();
  await expect(report).toContainText(P.report.sent(2));
  await expect(report).toContainText(P.report.skipped(1));
  await expect(report).toContainText(third.alias);
  await expect(report).toContainText(/Rejouable|Non rejouable/);
  await expect(report).toContainText(P.report.kept(2));
  await expect(report.locator("details summary")).toContainText(
    P.report.see(2),
  );
  // Nothing of an amount, a tariff or a commission anywhere on the screen or in the panel.
  const text = `${await results.innerText()} ${await panel.innerText()}`;
  for (const word of [
    "Tarif",
    "tarif",
    "€",
    "EUR",
    "commission",
    "net créateur",
  ]) {
    expect(text).not.toContain(word);
  }
  await clearOfSelectionBar(page);
  await expectNoAxeViolation(
    page,
    "identified search, proposal report, 1 440",
    {
      wcag22: true,
    },
  );

  // « Retour à la recherche »: the panel closes; the one left out for a replayable cause (a profile not published)
  // stays ticked (EC-L4E-U-2); the sent ones leave the selection.
  await report.getByRole("button", { name: P.report.back }).click();
  await expect(panel).toBeHidden();
  await expect(bar).toContainText(P.bar.count(1));
  await expect(
    results.getByRole("checkbox", { name: P.card.select(third.alias) }),
  ).toBeChecked();
  const refreshed = await withSql(async (sql) => {
    const [found] = await sql<{ total: number }[]>`
      select count(*)::int as total from matching.introductions
       where creator_account_id = any(${[first.accountId, second.accountId, third.accountId]}::uuid[])`;
    return found?.total;
  });
  expect(refreshed).toBe(2);
});
