// The anonymous profile, the private lists and the request to the INFLUXX team (docs/mvp/10 RG1, RG15, RG48, RG50,
// RG51, RG55, RG61, RG63; 17 §4.4, §4.9, §7.1; D38, D45, D46, D48, D78; jalons/l3f, commit 11, L3F-E2): a brand opens
// a profile from its search (English, 1 440 px then 375 px, axe: its head, the mosaic, the gallery and the carousel of
// the visuals read once from stored objects, the region the base serves, the key figures, the line and the audience of
// the main network, only « Ajouter à ma sélection » and the request, nothing identifying, jalons/ruh line 04; the
// reading cut at four lines, the box of the private selection, its choice of the list and a new list, the bar and the
// block below 1 024 px, jalons/ruh line 05; then « Mes sélections » in rows with their piles of thumbnails, their last
// addition and the panel of a new one, jalons/ruh line 06, E09.1-T01 to T03; in French at 375 px, a profile without a visual), builds a list from
// its cards and manages it (French, 375 px, axe: the hearts of the photo cards and the bar « Ma sélection » above the
// bottom bar, jalons/ruh line 03, E02.1-T04, T05, RUH-T3; the page of its lists, its
// page: rename, attach to a campaign, note, then « Et ensuite ? » sends the selection to the INFLUXX team (joined, unticked,
// kept draft, a doubled press one call, the page of the request with its `list`, an empty list), remove, delete) and asks
// the INFLUXX team for a selection with the search CLOSED (French, 375 px: the criteria and the campaign taken back, a delay named, never a promise). The brand, its
// creators, the visuals, the switch and the campaign are written by the base and the API's own doors (the decisions
// are not under test); the texts are the locale files', never copies. No amount anywhere. Budget 13 s.
import { SHORTLIST_FULL_ISSUE } from "@influx/contracts/shortlists";
import enCreatorProfile from "@/locales/en/creator-profile.json" with { type: "json" };
import enCreatorSearch from "@/locales/en/creator-search.json" with { type: "json" };
import enIntroductions from "@/locales/en/introductions.json" with { type: "json" };
import frCampaign from "@/locales/fr/campaign.json" with { type: "json" };
import frCreatorSearch from "@/locales/fr/creator-search.json" with { type: "json" };
import frMember from "@/locales/fr/member.json" with { type: "json" };
import { retireInternals, seedColleague } from "./support/backoffice";
import { expectNoAxeViolation } from "./support/axe";
import { removeOwnCampaigns } from "./support/campaign-cleanup";
import { seedCampaignInState } from "./support/campaign-states";
import {
  addListedLine,
  EXACT_FOLLOWERS,
  listsOf,
  PROFILE_COUNTRY,
  removeOwnSelections,
  requestsOf,
  retireSearchCreators,
  seedCreatorWithVisuals,
  seedSearchableCreators,
  signedInBrand,
  withSearchSwitch,
} from "./support/creator-search";
import { expect, open, test, title } from "./support/journey";
import { expectNoPrice } from "./support/no-price";

test.afterAll(async () => {
  await retireSearchCreators();
  await removeOwnSelections();
  await removeOwnCampaigns();
  await retireInternals();
});

/** Five creators of one topic, all of one region of residence (RG15 shows it from five storefronts sharing it). */
const FIVE = Array.from({ length: 5 }, () => ({
  topic: "pets",
  region: "FR-IDF",
}));
const CAPTION = "Mon plat du jour";
/**
 * RUH-T2 (S2 §3, §4): the first publication, alone of its day, the last hour of a month in UTC (the first of the next
 * one in Paris): only « March 2025 » may be read, never the day, never April.
 */
const PUBLISHED_AT = "2025-03-31T23:30:00Z";
const PUBLISHED_DAY = [
  "2025-03-31",
  "2025-04-01",
  "31 March",
  "March 31",
  "1 April",
  "April 1",
  "April 2025",
];
/** A presentation longer than four lines of the reading column at 1 440 px (E02b.1-S20, S21). */
const LONG_BIO = Array.from(
  { length: 5 },
  (_, index) =>
    `Semaine ${index + 1} : des recettes de saison pour toute la famille, testées en cuisine et filmées en lumière naturelle, avec des produits simples.`,
).join(" ");

test("E02b.1-T08: L3F-E2: a brand opens a profile: the card whole, three visuals, the region, its actions and nothing identifying (RG15, RG48, RG50, RG55), in English at 1 440 px", async ({
  page,
}) => {
  const copy = enCreatorSearch;
  const agent = await seedColleague("agent", "Alice");
  const [other] = await seedSearchableCreators(FIVE, PROFILE_COUNTRY);
  const visual = await seedCreatorWithVisuals(page, {
    spec: {
      topic: "pets",
      region: "FR-IDF",
      bio: LONG_BIO,
      publishedAt: PUBLISHED_AT,
    },
    country: PROFILE_COUNTRY,
    visuals: 3,
    agentId: agent.accountId,
    caption: CAPTION,
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await withSearchSwitch("open", async () => {
    const brand = await signedInBrand(page, "en");
    // RUH-T3 (A §3): the visuals each card reads, by alias
    const reads = new Map<string, number>();
    // and the profile it opens (RG66: one read per alias, never again for the gallery, a width or a re-render)
    let opens = 0;
    // and the writes of the lists (RUH-T3, A §1: `POST` a list, `PUT` and `DELETE` an item, nothing else)
    const writes: string[] = [];
    // and the reads of one list (RUH-06: « Mes sélections » reads the lists once, never one read per list)
    let listReads = 0;
    page.on("request", (request) => {
      const { pathname } = new URL(request.url());
      const list =
        /^\/api\/v1\/me\/shortlists(\/[^/]+(\/items\/[^/]+)?)?$/.exec(pathname);
      if (list?.[1] !== undefined && request.method() === "GET") {
        listReads += 1;
      }
      if (list !== null && request.method() !== "GET") {
        writes.push(
          `${request.method()} ${list[2] === undefined ? (list[1] === undefined ? "list" : "one") : "item"}`,
        );
      }
      const read = /\/profiles\/([^/]+)\/visuals\/[^/?]+$/.exec(pathname);
      if (read?.[1] !== undefined) {
        reads.set(read[1], (reads.get(read[1]) ?? 0) + 1);
      }
      if (pathname.endsWith(`/profiles/${visual.alias}`)) {
        opens += 1;
      }
    });
    // RUH-T2, RUHS-1 (0345): the search and the profile a brand is served, read whole
    const served: Promise<string>[] = [];
    page.on("response", (response) => {
      const { pathname } = new URL(response.url());
      if (
        pathname.endsWith("/v1/creator-search") ||
        pathname.endsWith(`/v1/creator-search/profiles/${visual.alias}`)
      ) {
        served.push(response.text().catch(() => ""));
      }
    });
    await open(page, `/en/creators?F6=${PROFILE_COUNTRY}`);
    const main = page.locator("main");
    const found = main.locator(`[data-search-card="${visual.alias}"]`);
    await expect(found).toBeVisible();
    // D129 (1): the logos of the networks right after the alias repeat the chips of the photo, the one named list
    await expect(
      found.getByRole("list", { name: copy.card.networks }),
    ).toHaveCount(1);
    await expect(
      found.locator('[data-network-logos="decorative"][aria-hidden="true"]'),
    ).toHaveCount(1);
    // E02.1-T05: the card of the grid reads its first visual as it is drawn; its track holds three, with dots and
    // arrows; the focus reads nothing more, an arrow key on the track reads the second and the third, once
    const track = found.locator("[data-photo-track]");
    await expect(track).toHaveAccessibleName(
      copy.card.visual
        .replace("{n}", "1")
        .replace("{total}", "3")
        .replace("{alias}", visual.alias),
    );
    const pictures = track.locator('img[src^="data:image/webp"]');
    await expect(pictures).toHaveCount(1);
    await expect(track.locator("img")).toHaveCount(3);
    await expect(track.locator('img:not([alt=""])')).toHaveCount(0);
    await track.focus();
    expect(reads.get(visual.alias)).toBe(1);
    await page.keyboard.press("ArrowRight");
    await expect(pictures).toHaveCount(3);
    await expect(track).toHaveAccessibleName(/^Visual 2 of 3 /);
    expect(reads.get(visual.alias)).toBe(3);
    // the other cards of the page read their first visual alone (no gesture), none of them twice
    for (const [alias, count] of reads) {
      expect(count, alias).toBeLessThanOrEqual(alias === visual.alias ? 3 : 1);
    }
    // U-8: a click on the track, no gesture, opens the profile as the rest of the card does
    await track.click();
    await expect(page).toHaveURL(
      new RegExp(
        `/en/creators/profile/${visual.alias}\\?F6=${PROFILE_COUNTRY}$`,
      ),
    );
    // E02b.1-T01: the title (no short title was written: the title of the page), « Profile {alias} » the one name, the
    // sentence of anonymity; no badge on the main line, so no « Verified profile » (D102)
    await expect(title(page)).toHaveText(copy.profile.title);
    // the title takes the focus on arrival (B §5, E02b §5)
    await expect(title(page)).toBeFocused();
    const profileName = `Profile ${visual.alias}`;
    // Replaced assertion (jalons/ruh R1, recette constat 3): the alias is also written beside the pastille, twice.
    await expect(main.getByText(profileName, { exact: true })).toHaveCount(2);
    await expect(
      main.getByText(profileName, { exact: true }).first(),
    ).toBeVisible();
    await expect(main.getByText(copy.profile.anonymous)).toBeVisible();
    await expect(main.locator("[data-profile-verified]")).toHaveCount(0);
    // D129 (1): the logos of the declared networks follow the alias under the title, a list named once; beside the
    // pastille they are repeated, hidden from the reading
    const logos = main.getByRole("list", { name: copy.profile.networks });
    await expect(logos).toHaveCount(1);
    await expect(logos.getByRole("listitem").first()).toBeVisible();
    await expect(
      main.locator('[data-network-logos="decorative"][aria-hidden="true"]'),
    ).toHaveCount(1);
    // Replaced assertion (D102, S2 SA-4; was « no date of sign-up »): the month of the first publication as served,
    // in UTC, in a `time` of its month, once; never its day, never the month after; no other date of the account
    const since = main.locator("time");
    await expect(since).toHaveCount(1);
    await expect(since).toHaveText(
      copy.profile.onInfluxxSince.replace("{month}", "March 2025"),
    );
    await expect(since).toHaveAttribute("datetime", "2025-03");
    await expect(main.getByText(/member since|signed up/i)).toHaveCount(0);

    // E02b.1-T03: from 768 px the mosaic of the three visuals read from the stored objects, each a button named by its
    // caption (EC-RUH-04-1), one read each (RG66: one read of the profile, A §3)
    const mosaic = main.locator("[data-gallery-mosaic]");
    const tiles = mosaic.locator("[data-gallery-visual]");
    await expect(tiles.locator('img[src^="data:image/webp"]')).toHaveCount(3);
    await expect(tiles.first()).toHaveAccessibleName(
      copy.profile.visual.replace("{n}", "1").replace("{caption}", CAPTION),
    );
    await expect(main.locator("[data-gallery-carousel]")).toBeHidden();
    expect(reads.get(visual.alias)).toBe(6);
    expect(opens).toBe(1);

    // the gallery whole-screen: the focus on its chevron, the captions under the visuals, `Échap` closes and the focus
    // goes back to « Show all 3 visuals »; nothing is read again
    const all = mosaic.locator("[data-gallery-all]");
    await expect(all).toHaveText(/^Show all 3 visuals$/);
    await all.click();
    const gallery = page.locator('dialog[data-dialog="gallery"]');
    await expect(gallery).toBeVisible();
    await expect(gallery.getByRole("heading", { level: 2 })).toHaveText(
      copy.profile.gallery.title.replace("{alias}", visual.alias),
    );
    await expect(
      gallery.getByRole("button", { name: copy.profile.gallery.close }),
    ).toBeFocused();
    await expect(gallery.locator("figcaption").first()).toHaveText(CAPTION);
    await page.keyboard.press("Escape");
    await expect(gallery).toBeHidden();
    await expect(all).toBeFocused();
    expect(reads.get(visual.alias)).toBe(6);
    expect(opens).toBe(1);

    // the line of who with the region of the base, the key figures of the main line, its line, its audience in bands
    const profile = main.locator("[data-profile]");
    await expect(
      profile.locator('[data-field="residenceRegion"]'),
    ).toContainText("FR-IDF");
    const figures = profile.locator("[data-key-figures-of]");
    await expect(figures).toContainText(copy.profile.keyFigure.followers);
    // Replaced assertions (jalons/ruh R1, the mockup proto-apercu.html): the short band without brackets; the star of
    // the main line is an image named so; the source of the figures is said after an introduction only.
    await expect(figures).toContainText(
      enCreatorProfile.reference.audience_band_short.micro,
    );
    const line = profile.locator('[data-network="instagram"]');
    await expect(
      line.getByRole("img", { name: enCreatorProfile.networks.primary.label }),
    ).toBeVisible();
    // Replaced assertion (archives/jalons/sae line 07, modele §4 and §6, RG-CONF02): every listed line says the provenance
    // of its figures as served, its icon and its date, before any introduction; never a handle nor an exact figure.
    await expect(
      line.locator("[data-figures-source] [data-provenance]"),
    ).toBeVisible();
    await expect(profile.locator("[data-badge-notice]")).toHaveCount(0);
    const audience = profile.locator("[data-audience]");
    await expect(audience).toContainText(
      `${copy.profile.audience.network} · Instagram`,
    );
    await expect(audience.locator("[data-range-bar] li")).toContainText(
      enCreatorProfile.preview.share.ge_80,
    );
    await expect(profile.locator("[data-reasons] li").first()).toBeVisible();
    await expect(profile.locator("[data-reasons]")).toContainText(
      copy.profile.notAScore,
    );
    // S22: what a brand sees of the lines and when, frozen (RU-30)
    await expect(profile.locator("[data-networks]")).toContainText(
      copy.profile.networksNote,
    );

    // E02b.1-T05: the presentation cut at four lines, « Read more » opens it whole and « Show less » cuts it again
    const bio = profile.locator('[data-field="bio"]');
    const readMore = profile.locator("[data-read-more]");
    const cut = (await bio.boundingBox())?.height ?? 0;
    await expect(readMore).toHaveText(copy.profile.readMore);
    await expect(readMore).toHaveAttribute("aria-expanded", "false");
    await readMore.click();
    await expect(readMore).toHaveText(copy.profile.readLess);
    await expect(readMore).toHaveAttribute("aria-expanded", "true");
    expect((await bio.boundingBox())?.height ?? 0).toBeGreaterThan(cut);
    await readMore.click();
    await expect(readMore).toHaveAttribute("aria-expanded", "false");

    // E02b.1-T01, T02: the box beside the reading from 1 024 px (C39): the sentence of the selection, the add, the costs
    // (S40, frozen) and the request (S41); its block below 1 024 px and the bar are away
    const box = profile.locator("[data-sticky-aside]");
    await expect(box).toBeVisible();
    await expect(box).toContainText(copy.profile.selection.private);
    await expect(box.locator("[data-costs]")).toHaveText(copy.profile.costs);
    await expect(main.locator("[data-selection-end]")).toBeHidden();
    await expect(main.locator("[data-profile-bar]")).toBeHidden();

    // the actions are those the pilot has and those whose next step exists (RG55 only forbids a button whose sequel
    // does not exist): the add (S05 by the title, S38 in the box, one state), the request for a selection, and since
    // jalons/l4b line 05 « Request an introduction » of the block « Introduction » with the detail of its sentence;
    // « Read more » is the one other button. Nothing else: no button to a conversation or to a list yet
    // Replaced assertion (archives/jalons/sae line 07, modele §4): the mark of provenance of a declared line, or of one to
    // refresh, is the trigger of its tip, one per line; the actions are counted without it.
    const provenanceTip = new RegExp(
      `^(${enCreatorProfile.preview.source.declared}|${enCreatorProfile.preview.source.official_api_stale}) · `,
    );
    await expect(
      profile.locator("[data-figures-source]").getByRole("button"),
    ).toHaveText([provenanceTip]);
    const profileButtons = profile
      .getByRole("button")
      .filter({ hasNotText: provenanceTip });
    await expect(profileButtons).toHaveCount(4);
    await expect(profileButtons).toHaveText([
      copy.profile.readMore,
      enIntroductions.action.request,
      enIntroductions.action.detail,
      copy.shortlist.add,
    ]);
    await expect(profile.locator("[data-add-to-selection]")).toHaveText(
      copy.shortlist.add,
    );
    const save = main.locator("[data-add-to-selection-mirror]:visible");
    await expect(save).toHaveCount(1);
    await expect(save).toHaveText(copy.shortlist.add);
    await expect(
      profile.getByRole("link", { name: copy.request.link }),
    ).toHaveAttribute(
      "href",
      `/en/creators/selection-request?F6=${PROFILE_COUNTRY}`,
    );
    // the introduction is asked by one named button of the block; nothing else leads to one
    await expect(
      main.getByRole("button", { name: /introduc|in touch/i }),
    ).toHaveText(enIntroductions.action.request);

    // nothing identifying, no amount (the handle and the link the seed gave are never on the page)
    const screen = await main.innerText();
    expect(screen).not.toContain(visual.handle);
    expect(screen).not.toContain(visual.profileUrl);
    expect(screen).not.toContain(String(EXACT_FOLLOWERS));
    expectNoPrice(screen, "anonymous profile, en, 1440");
    // RUH-T2 (RUBS-3): no title, no link out, no picture but a data: one; the one name a picture carries is its place
    // and its moderated caption (C34 names a visual by its `alt`, EC-RUH-04-1)
    const initials = visual.alias.slice(0, 2);
    const carriers = await main.evaluate(
      (root, two) => ({
        alts: [...root.querySelectorAll("img[alt]")]
          .map((image) => image.getAttribute("alt") ?? "")
          .filter((alt) => alt !== ""),
        titles: root.querySelectorAll("[title]").length,
        external: root.querySelectorAll('a[href^="http"]').length,
        sources: [...root.querySelectorAll("img")]
          .map((image) => image.getAttribute("src") ?? "")
          .filter((src) => !src.startsWith("data:")),
        pastilles: [...root.querySelectorAll("*")]
          .filter(
            (element) =>
              element.children.length === 0 &&
              element.textContent?.trim() === two,
          )
          .map((element) => ({
            tag: element.tagName,
            hidden: element.getAttribute("aria-hidden"),
            attributes: element
              .getAttributeNames()
              .filter((name) => name !== "class" && name !== "aria-hidden"),
          })),
      }),
      initials,
    );
    for (const alt of carriers.alts) {
      expect(alt).toMatch(
        new RegExp(
          `^(Visual \\d: ${CAPTION}|Visual \\d of 3 from the portfolio of Profile ${visual.alias})$`,
        ),
      );
    }
    expect(carriers.titles).toBe(0);
    expect(carriers.external).toBe(0);
    expect(carriers.sources).toEqual([]);
    // Replaced assertion (RUH-T2 new form, S2 §4; was « no element whose text is the two first characters of the
    // alias »): one element only repeats them, the pastille of the head, `aria-hidden`, text alone, no title, role nor
    // data-*; the day of the first publication is nowhere, in the page, the address, the history or a storage (SA-4)
    expect(carriers.pastilles).toEqual([
      { tag: "SPAN", hidden: "true", attributes: [] },
    ]);
    const pastille = main.locator('span[aria-hidden="true"]', {
      hasText: new RegExp(`^${initials}$`),
    });
    const pastilleLook = await pastille.evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.backgroundColor, style.color, style.borderRadius];
    });
    const traces = await page.evaluate(() =>
      JSON.stringify([
        document.querySelector("main")?.innerHTML ?? "",
        location.href,
        history.state,
        // eslint-disable-next-line no-restricted-globals -- RUH-T2 reads the storage to prove it holds no day
        { ...localStorage },
        // eslint-disable-next-line no-restricted-globals -- RUH-T2 reads the storage to prove it holds no day
        { ...sessionStorage },
      ]),
    );
    for (const day of PUBLISHED_DAY) {
      expect(traces, day).not.toContain(day);
    }
    // RUH-T2, RUHS-1 (0345): the date of the figures and of a badge reach the brand by the UTC day, never an hour
    const bodies = await Promise.all(served);
    expect(bodies.length).toBeGreaterThanOrEqual(2);
    for (const body of bodies) {
      expect(body).not.toMatch(/"(since|figuresMeasuredAt)":"[^"]*T/);
    }
    expect(bodies.join("\n")).toMatch(
      /"figuresMeasuredAt":"\d{4}-\d{2}-\d{2}"/,
    );

    // E02b.1-T03 below 768 px: the carousel edge to edge above the title, its counter; the mosaic hidden; nothing read
    await page.setViewportSize({ width: 375, height: 800 });
    const carousel = main.locator("[data-gallery-carousel]");
    await expect(carousel).toBeVisible();
    await expect(mosaic).toBeHidden();
    await expect(carousel.locator("[data-gallery-track]")).toHaveAccessibleName(
      copy.profile.gallery.title.replace("{alias}", visual.alias),
    );
    await expect(carousel.locator("[data-gallery-count]")).toHaveText("1 / 3");
    const strip = await carousel.boundingBox();
    expect(strip?.x).toBe(0);
    expect(strip?.width).toBe(375);
    expect((strip?.y ?? 0) + (strip?.height ?? 0)).toBeLessThanOrEqual(
      (await title(page).boundingBox())?.y ?? 0,
    );
    // E02b.1-T02 below 1 024 px (B Q8): the bar over the bottom bar, its few words (frozen) and « Add »; the block
    // « My private selection » ends the column with the costs and the request, never hidden by the bar (CA22)
    const bar = main.locator("[data-profile-bar]");
    await expect(bar).toBeVisible();
    await expect(bar).toContainText(copy.profile.bar.private);
    await expect(bar.locator("[data-add-to-selection-mirror]")).toHaveText(
      copy.profile.bar.add,
    );
    await expect(box).toBeHidden();
    const end = main.locator("[data-selection-end]");
    await expect(end).toBeVisible();
    await expect(end.locator("[data-costs]")).toHaveText(copy.profile.costs);
    const endRequest = end.getByRole("link", { name: copy.request.link });
    await endRequest.scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 10_000);
    const endBox = await endRequest.boundingBox();
    expect((endBox?.y ?? 0) + (endBox?.height ?? 0)).toBeLessThanOrEqual(
      (await bar.boundingBox())?.y ?? 0,
    );
    await expectNoAxeViolation(page, "anonymous profile, en, 375", {
      wcag22: true,
    });
    expect(reads.get(visual.alias)).toBe(6);
    expect(opens).toBe(1);
    await page.setViewportSize({ width: 1440, height: 900 });

    // RUH-T6, E02b.1-T02: the add by the keyboard alone, from the title (the focus of the arrival) to S05; the list is
    // made on the spot, the three buttons follow the API, S39 names the list and its count, the region says it
    await title(page).focus();
    await page.keyboard.press("Tab");
    await expect(save).toBeFocused();
    await page.keyboard.press("Enter");
    const add = profile.locator("[data-add-to-selection]");
    await expect(add).toHaveAttribute("data-held", "yes");
    // RUH-fix-1: these buttons say their state by their changing verb, never by `aria-pressed` (WCAG 4.1.2)
    await expect(add).not.toHaveAttribute("aria-pressed");
    await expect(add).toHaveText(copy.shortlist.remove);
    await expect(save).not.toHaveAttribute("aria-pressed");
    await expect(save).toHaveAttribute("data-held", "yes");
    await expect(box.locator("[data-in-list]")).toHaveText(
      `In “${copy.shortlist.defaultName}” · 1 creator`,
    );
    await expect(page.locator("[data-announcer]")).toHaveText(
      `Profile ${visual.alias} added to “${copy.shortlist.defaultName}” (1 creator).`,
    );
    expect(await listsOf(brand.accountId)).toEqual([
      {
        name: copy.shortlist.defaultName,
        campaignId: null,
        aliases: [visual.alias],
        notes: [null],
      },
    ]);
    await expectNoAxeViolation(page, "anonymous profile, en, 1440", {
      wcag22: true,
    });

    // taken out by S38: the choice of the list comes back (S37), the lists with their count, then « New selection… »
    await add.click();
    await expect(add).toHaveAttribute("data-held", "no");
    await expect(page.locator("[data-announcer]")).toHaveText(
      `Profile ${visual.alias} removed from “${copy.shortlist.defaultName}” (no creator).`,
    );
    const choice = box.locator("[data-list-choice]");
    await expect(choice.locator("option")).toHaveText([
      `${copy.shortlist.defaultName} (no creator)`,
      copy.profile.selection.new,
    ]);
    // E02b-Q6: a new list, named in the box; an empty name sends nothing
    await choice.selectOption({ label: copy.profile.selection.new });
    const listName = box.getByLabel(copy.lists.form.name);
    await expect(listName).toBeFocused();
    await box.locator("[data-create-list]").click();
    await expect(box).toContainText(copy.lists.problem.empty);
    await listName.fill("Winter");
    await box.locator("[data-create-list]").click();
    // the address takes the new list, the profile is not opened again (A §1, RG66), the add follows the list chosen
    await expect(page).toHaveURL(/[?&]list=[0-9a-f-]{36}$/);
    await expect(choice.locator("option:checked")).toHaveText(
      "Winter (no creator)",
    );
    await expect(add).toHaveAttribute("data-held", "no");
    // RUH-T5, RUHT-4 (B §1, F5): the API refuses the add (a full list, 409; only that call is answered): the refusal is
    // said under the heart that was pressed and by the region, the heart is unchanged and keeps the focus, the list holds
    // nothing; the press that goes through takes the refusal away
    const refusedAt = writes.length;
    const refusing = /\/api\/v1\/me\/shortlists\/[^/]+\/items\/[^/]+$/;
    await page.route(refusing, (route) =>
      route.request().method() === "PUT"
        ? route.fulfill({
            status: 409,
            json: {
              error: {
                code: "conflict",
                message: "refused by the double",
                details: [{ issue: SHORTLIST_FULL_ISSUE }],
              },
            },
          })
        : route.fallback(),
    );
    await add.click();
    const failed = box.locator('[data-selection-failure="full"]');
    await expect(failed).toHaveText(copy.shortlist.refusal.full);
    await expect(add).toHaveAttribute("data-held", "no");
    await expect(add).toHaveText(copy.shortlist.add);
    await expect(add).toBeFocused();
    await expect(add).toHaveAttribute(
      "aria-describedby",
      (await failed.getAttribute("id")) ?? "",
    );
    await expect(page.locator("[data-announcer]")).toHaveText(
      copy.shortlist.refusal.full,
    );
    await expect(box.locator("[data-in-list]")).toHaveCount(0);
    await page.unroute(refusing);
    // the refused press reached the API and changed nothing: it is not one of the writes of the lists (RUH-T3)
    expect(writes.splice(refusedAt)).toEqual(["PUT item"]);
    await add.click();
    await expect(add).toHaveAttribute("data-held", "yes");
    await expect(failed).toHaveCount(0);
    await expect(box.locator("[data-in-list]")).toHaveText(
      "In “Winter” · 1 creator",
    );
    await expect(
      profile.getByRole("link", { name: copy.request.link }),
    ).toHaveAttribute("href", /[?&]list=[0-9a-f-]{36}$/);
    expect(await listsOf(brand.accountId)).toEqual([
      {
        name: "Winter",
        campaignId: null,
        aliases: [visual.alias],
        notes: [null],
      },
      {
        name: copy.shortlist.defaultName,
        campaignId: null,
        aliases: [],
        notes: [],
      },
    ]);
    // RUH-T3: the writes are these and no other, the profile was read once
    expect(writes).toEqual([
      "POST list",
      "PUT item",
      "DELETE item",
      "POST list",
      "PUT item",
    ]);
    expect(opens).toBe(1);

    // back to the search: « My private selection » of the band counts the creator, whose heart is filled
    await main.getByRole("link", { name: copy.profile.back }).click();
    const link = main.locator("[data-selection-link]");
    await expect(link).toContainText(copy.selectionBar.title);
    await expect(link).toContainText("1");
    const held = main.locator(`[data-add-to-selection="${visual.alias}"]`);
    await expect(held).toHaveAttribute("data-held", "yes");
    await expect(held.locator("[data-photo-heart]")).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // E09.1-T01, T03, RUH-T2, RUH-T3: « My selections » (E09.1) in rows: the newest list first with its pile of one
    // thumbnail (its only creator holds one visual, read once from the visuals the list came with), its campaign, its
    // count and the day of its last addition; the older, empty one with the dashed tile and neither date nor count of
    // creators; no read of one list, no write; nothing of a creator in a row but a picture without a name
    const readsBefore = new Map(reads);
    const listReadsBefore = listReads;
    const writesBefore = writes.length;
    await open(page, "/en/creators/selections");
    await expect(title(page)).toHaveText(copy.lists.title);
    await expect(main.getByText(copy.lists.private)).toBeVisible();
    const rows = main.locator("[data-shortlist-rows] > li");
    await expect(rows).toHaveCount(2);
    const [winter, firstList] = [rows.nth(0), rows.nth(1)];
    await expect(winter.getByRole("link")).toHaveText("Winter");
    await expect(winter).toContainText(copy.lists.noCampaign);
    await expect(winter).toContainText("1 creator");
    await expect(winter).toContainText(/Last added (just now|today)/);
    const thumbs = winter.locator('img[src^="data:image/webp"]');
    await expect(thumbs).toHaveCount(1);
    await expect(thumbs.first()).toHaveAttribute("alt", "");
    await expect(firstList.getByRole("link")).toHaveText(
      copy.shortlist.defaultName,
    );
    await expect(firstList).toContainText("No creator");
    await expect(firstList).not.toContainText("Last added");
    await expect(firstList.locator("img")).toHaveCount(0);
    expect(
      await main.locator("[data-shortlist-rows] > li").first().innerHTML(),
    ).not.toContain(visual.alias);
    expect(reads.get(visual.alias) ?? 0).toBe(
      (readsBefore.get(visual.alias) ?? 0) + 1,
    );
    expect(listReads).toBe(listReadsBefore);
    expect(writes).toHaveLength(writesBefore);
    // RUH-T7 (RUHT-9): « My selections » (E09.1) shows no price
    expectNoPrice(await main.innerText(), "my selections, en, 1440");
    await expectNoAxeViolation(page, "shortlists, en, 1440", { wcag22: true });

    // E09.1-T02, RUH-T6: « New selection » opens the panel (the button says so), the focus goes to the name; an empty
    // name sends nothing; « Cancel » folds it and gives the focus back; a name and « Create » put the new list first,
    // flashing, announced, with the focus on its link
    const opener = main.getByRole("button", { name: copy.lists.form.title });
    await expect(opener).toHaveAttribute("aria-expanded", "false");
    await opener.click();
    await expect(opener).toHaveAttribute("aria-expanded", "true");
    const panel = main.locator("[data-new-shortlist-panel]");
    const nameField = panel.getByLabel(copy.lists.form.name);
    await expect(nameField).toBeFocused();
    await panel.locator("[data-shortlist-submit]").click();
    await expect(panel).toContainText(copy.lists.problem.empty);
    await panel.getByRole("button", { name: copy.list.delete.cancel }).click();
    await expect(panel).toHaveCount(0);
    await expect(opener).toBeFocused();
    await expect(opener).toHaveAttribute("aria-expanded", "false");
    await opener.click();
    await nameField.fill("Spring ideas");
    await panel.locator("[data-shortlist-submit]").click();
    await expect(panel).toHaveCount(0);
    await expect(rows).toHaveCount(3);
    await expect(rows.first().getByRole("link")).toHaveText("Spring ideas");
    await expect(rows.first().getByRole("link")).toBeFocused();
    await expect(page.locator("[data-announcer]")).toHaveText(
      "Selection “Spring ideas” created.",
    );
    await expect(rows.first()).toContainText("No creator");
    expect(writes.slice(writesBefore)).toEqual(["POST list"]);
    expect(listReads).toBe(listReadsBefore);

    // E09.2-T01, T03, RUH-T3, RUH-T6: « Winter » opens on its cards (one visual, the heart that removes it, the note); from
    // 768 px « Table » swaps them for the comparison table without reading anything again (C54: a named region the
    // keyboard reaches, eight columns, the creator pinned, the figures dated once per row, no export); below 768 px the
    // table and the choice are gone and the cards stand alone
    await rows.filter({ hasText: "Winter" }).getByRole("link").click();
    await expect(title(page)).toHaveText("Winter");
    const cards = main.locator("[data-shortlist-item]");
    await expect(cards).toHaveCount(1);
    await expect(cards.locator('img[src^="data:image/webp"]')).toHaveCount(1);
    // RUH-fix-2: the heart of a selection keeps one name whatever its state, and says « pressed » (WCAG 4.1.2)
    const cardHeart = cards.locator("[data-photo-heart]");
    await expect(cardHeart).toHaveAccessibleName(
      copy.card.selectionName.replace("{alias}", visual.alias),
    );
    await expect(cardHeart).toHaveAttribute("aria-pressed", "true");
    // RUH-T7: the cards of « My selection » (E09.2) show no price
    expectNoPrice(await main.innerText(), "my selection in cards, en, 1440");
    await expectNoAxeViolation(page, "shortlist cards, en, 1440", {
      wcag22: true,
    });
    await expect(main.locator("[data-comparison-table]")).toHaveCount(0);
    await expect(
      main.getByText(/^1 creator · private: no creator is told/),
    ).toBeVisible();
    const view = main.locator("[data-list-view]");
    await expect(view.getByLabel(copy.list.view.cards)).toBeChecked();
    const readsOnList = reads.get(visual.alias) ?? 0;
    const writesOnList = writes.length;
    await view.getByText(copy.list.view.table, { exact: true }).click();
    const table = main.locator("[data-comparison-table]");
    await expect(table).toHaveAccessibleName(copy.list.table.caption);
    await expect(cards).toHaveCount(0);
    await expect(table.getByRole("columnheader")).toHaveCount(8);
    await expect(table.getByRole("columnheader").first()).toHaveText(
      copy.list.table.creator,
    );
    const tableRow = table.locator("tbody tr");
    await expect(tableRow).toHaveCount(1);
    await expect(tableRow.getByRole("rowheader")).toContainText(
      `Profile ${visual.alias}`,
    );
    await expect(
      tableRow.getByRole("link", { name: `Profile ${visual.alias}` }),
    ).toHaveAttribute(
      "href",
      new RegExp(`/en/creators/profile/${visual.alias}\\?list=[0-9a-f-]{36}$`),
    );
    await expect(tableRow).toContainText(
      enCreatorProfile.reference.audience_band_short.micro,
    );
    await expect(tableRow).toContainText(
      /Declared by the creator · figures as of /,
    );
    await expect(
      main.getByRole("button", { name: /export|download|select all/i }),
    ).toHaveCount(0);
    await table.focus();
    await expect(table).toBeFocused();
    expect(reads.get(visual.alias) ?? 0).toBe(readsOnList);
    expect(writes).toHaveLength(writesOnList);
    // RUH-T7: nor the comparison table, its caption, its heads and its dated figures
    expectNoPrice(await main.innerText(), "my selection in a table, en, 1440");
    await expectNoAxeViolation(page, "shortlist table, en, 1440", {
      wcag22: true,
    });
    await page.setViewportSize({ width: 375, height: 800 });
    await expect(table).toHaveCount(0);
    await expect(view).toHaveCount(0);
    await expect(cards).toHaveCount(1);
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(table).toBeVisible();
    expect(reads.get(visual.alias) ?? 0).toBe(readsOnList);
    // RUH-T2, S2 SA-4: neither the pastille nor the month on the cards and the table of a list (C31, C54)
    await expect(main.locator("time")).toHaveCount(0);
    expect(
      await main.evaluate(
        (root, two) =>
          [...root.querySelectorAll("*")].filter(
            (element) =>
              element.children.length === 0 &&
              element.textContent?.trim() === two,
          ).length,
        initials,
      ),
    ).toBe(0);

    // RUH-T2 (S2 §4): another alias, the same look of its pastille (ground, colour, shape): nothing drawn from the alias
    // but its two characters
    if (other === undefined) {
      throw new Error("five creators were seeded");
    }
    await open(
      page,
      `/en/creators/profile/${other.alias}?F6=${PROFILE_COUNTRY}`,
    );
    const otherPastille = main.locator('span[aria-hidden="true"]', {
      hasText: new RegExp(`^${other.alias.slice(0, 2)}$`),
    });
    await expect(otherPastille).toHaveCount(1);
    expect(
      await otherPastille.evaluate((element) => {
        const style = getComputedStyle(element);
        return [style.backgroundColor, style.color, style.borderRadius];
      }),
    ).toEqual(pastilleLook);
  });
});

test("E01.1-T04, E01.1-CA12, E09.2-T06, E09.2-T07: L3F-E2: the panel sticks above the bottom bar, the lists are made, renamed, attached to a campaign, noted, emptied and deleted, no one told (RG51, RG63, D45), in French at 375 px", async ({
  page,
}) => {
  const copy = frCreatorSearch;
  await page.setViewportSize({ width: 375, height: 800 });
  const creators = await seedSearchableCreators(
    [...FIVE, ...FIVE.slice(0, 1)],
    PROFILE_COUNTRY,
  );
  await withSearchSwitch("open", async () => {
    const brand = await signedInBrand(page, "fr");
    const campaignId = await seedCampaignInState(page, {
      title: "Rentrée 2026",
      state: "pending_review",
      decider: brand.accountId,
    });
    await open(page, `/fr/createurs?F6=${PROFILE_COUNTRY}`);
    const main = page.locator("main");
    await expect(main.locator("[data-search-card]")).toHaveCount(6);

    // the first card is on the first screen, above the bar « Ma sélection privée » fixed over the bottom bar (S35,
    // L3FU-1, L3FU-4), whose « Voir » is the way to the selection (L3FU-3, B Q10)
    const selectionBar = main.locator('[data-selection-bar="ready"]');
    await expect(selectionBar).toBeVisible();
    await expect(selectionBar).toContainText(copy.selectionBar.title);
    await expect(main.locator("[data-shortlists-link]")).toBeVisible();
    const firstTop =
      (await main.locator("[data-search-card]").first().boundingBox())?.y ??
      Number.POSITIVE_INFINITY;
    expect(firstTop).toBeLessThan((await selectionBar.boundingBox())?.y ?? 0);

    // the dialog of the filters closes on « Voir les résultats »: the focus goes back to the pill that opened it, not
    // to <body> (L3FU-2, RUH-02: the focus is given back at each closing)
    const filters = main.getByRole("button", { name: /^Filtres/ });
    await filters.click();
    await page
      .getByRole("dialog", { name: copy.filters.open })
      .getByRole("button", { name: copy.filters.apply })
      .click();
    await expect(filters).toBeFocused();

    // E02.1-T04: two creators added one at a time by the hearts of their cards (S20), the second while the first
    // list is being made (one list, A §1): no « tout sélectionner », nothing else offered; the region says each
    const [first, second] = creators;
    const hearts = [first, second].map((creator) =>
      main.locator(`[data-add-to-selection="${creator?.alias}"]`),
    );
    // RUH-fix-2: the heart of a result card, pressed from false to true, keeps its constant name before and after
    const heartName = (alias: string | undefined) =>
      copy.card.selectionName.replace("{alias}", alias ?? "");
    for (const [index, heart] of hearts.entries()) {
      const control = heart.locator("[data-photo-heart]");
      const name = heartName([first, second][index]?.alias);
      await expect(control).toHaveAccessibleName(name);
      await expect(control).toHaveAttribute("aria-pressed", "false");
      await control.click();
      await expect(control).toHaveAttribute("aria-pressed", "true");
      await expect(control).toHaveAccessibleName(name);
    }
    for (const heart of hearts) {
      await expect(heart).toHaveAttribute("data-held", "yes");
    }
    await expect(page.locator("[data-announcer]")).toContainText(
      /^Profil \S+ ajouté à « Ma sélection » \(2 créateurs\)\.$/,
    );
    await expect(main.getByText(/tout sélectionner|tout ajouter/i)).toHaveCount(
      0,
    );

    // the bar is fixed above the bottom navigation, its counter follows the API, its boxes apart (B Q14)
    await expect(selectionBar).toContainText("2");
    await expect(selectionBar).toBeInViewport();
    const bar = await selectionBar.boundingBox();
    const nav = await page.locator("[data-member-nav]").boundingBox();
    expect((bar?.y ?? 0) + (bar?.height ?? 0)).toBeLessThanOrEqual(
      (nav?.y ?? 0) + 1,
    );
    const boxes = await Promise.all(
      [
        selectionBar.getByRole("link", {
          name: copy.request.linkShort,
          exact: true,
        }),
        selectionBar.locator("[data-shortlists-link]"),
      ].map((part) => part.boundingBox()),
    );
    const [request, see] = boxes;
    expect((request?.x ?? 0) + (request?.width ?? 0)).toBeLessThanOrEqual(
      see?.x ?? 0,
    );
    await expectNoAxeViolation(page, "creator search results, fr, 375", {
      wcag22: true,
    });

    // E02b.1 in French at 375 px, without a visual: neither mosaic nor carousel, the title then the body (E02b §5);
    // the way back takes the search again (E02b.1-CA01)
    await main.getByRole("link", { name: `Profil ${first?.alias}` }).click();
    await expect(page).toHaveURL(
      new RegExp(
        `/fr/createurs/profil/${first?.alias}\\?F6=${PROFILE_COUNTRY}$`,
      ),
    );
    // R3g: the other language of the profile keeps the alias and the query of the address (never `[id]`), both ways
    await page.locator('a[hreflang="en"]:visible').click();
    await expect(page).toHaveURL(
      new RegExp(
        `/en/creators/profile/${first?.alias}\\?F6=${PROFILE_COUNTRY}$`,
      ),
    );
    await expect(title(page)).toHaveText(enCreatorSearch.profile.title);
    await page.locator('a[hreflang="fr"]:visible').click();
    await expect(page).toHaveURL(
      new RegExp(
        `/fr/createurs/profil/${first?.alias}\\?F6=${PROFILE_COUNTRY}$`,
      ),
    );
    await expect(title(page)).toHaveText(copy.profile.title);
    await expect(main.locator("[data-profile]")).toBeVisible();
    await expect(main.locator("[data-media-gallery]")).toHaveCount(0);
    await expect(main.getByText(copy.profile.anonymous)).toBeVisible();
    await expect(main.locator("[data-key-figures-of]")).toContainText(
      copy.profile.keyFigure.followers,
    );
    // the selection of the brand is read after the page is drawn: its hearts are disabled (grey) until then, then held
    // and lit by a transition. Axe reads the colours as drawn at one instant, so it waits for the settled heart, whose
    // final colours it measures (CI found it mid-way: `color-contrast` on `.bg-action-primary-bg`).
    const profileHeart = page.locator(
      "[data-profile-bar] [data-add-to-selection-mirror]",
    );
    await expect(profileHeart).toHaveAttribute("data-held", "yes");
    await expect(profileHeart).not.toHaveAttribute("aria-disabled", "true");
    await expectNoAxeViolation(page, "anonymous profile, fr, 375", {
      wcag22: true,
    });
    await main.getByRole("link", { name: copy.profile.back }).click();
    await expect(page).toHaveURL(
      new RegExp(`/fr/createurs\\?F6=${PROFILE_COUNTRY}$`),
    );
    await expect(selectionBar).toContainText("2");

    // « Voir » leads to the active list; « Mes sélections »: the list, its count, then its page
    await selectionBar.locator("[data-shortlists-link]").click();
    await expect(page).toHaveURL(/\/fr\/createurs\/selections\/[0-9a-f-]{36}$/);
    await open(page, "/fr/createurs/selections");
    await expect(title(page)).toHaveText(copy.lists.title);
    const listCard = main.locator("[data-shortlist-rows] > li");
    await expect(listCard).toHaveCount(1);
    await expect(listCard).toContainText("2 créateurs");
    expectNoPrice(await main.innerText(), "mes sélections, fr, 375");
    await listCard.getByRole("link").click();
    await expect(page).toHaveURL(/\/fr\/createurs\/selections\/[0-9a-f-]{36}$/);

    // E09.2-T02, RUH-T6: rename it and attach it to a campaign, each in place by its pencil (C55): `Entrée` saves, the
    // focus goes back to the pencil, the region says it; an empty name sends nothing; the base keeps both, whole
    const nameEdit = main.locator('[data-edit="name"]');
    const campaignEdit = main.locator('[data-edit="campaign"]');
    const renamePencil = nameEdit.getByRole("button", {
      name: copy.list.rename,
    });
    await renamePencil.click();
    const nameField = nameEdit.getByLabel(copy.lists.form.name);
    await expect(nameField).toBeFocused();
    await nameField.fill("");
    await nameEdit.locator("[data-inline-edit-save]").click();
    await expect(nameField).toHaveAttribute("aria-invalid", "true");
    await expect(nameEdit).toContainText(copy.lists.problem.empty);
    await nameField.fill("Rentrée beauté");
    await nameField.press("Enter");
    await expect(page.locator("[data-announcer]")).toHaveText(
      copy.list.announce.renamed,
    );
    await expect(title(page)).toHaveText("Rentrée beauté");
    await expect(renamePencil).toBeFocused();
    await campaignEdit
      .getByRole("button", { name: copy.list.changeCampaign })
      .click();
    await campaignEdit
      .getByLabel(copy.list.edit.campaign)
      .selectOption({ label: "Rentrée 2026" });
    await campaignEdit.locator("[data-inline-edit-save]").click();
    await expect(page.locator("[data-announcer]")).toHaveText(
      copy.list.announce.campaignSaved,
    );
    await expect(campaignEdit).toContainText("Rentrée 2026");
    const [renamed] = await listsOf(brand.accountId);
    expect(renamed).toMatchObject({ name: "Rentrée beauté", campaignId });

    // E01.1: the home of a published brand drops « Bien démarrer », lists the campaign with its state written and the list
    // attached to it by the campaign's title (E01-Q7, CA12), then the page of the list is taken up again
    const listUrl = page.url();
    await open(page, "/fr/marque");
    await expect(
      main.getByRole("heading", { name: frMember.home.guide.title }),
    ).toHaveCount(0);
    await expect(
      main.getByRole("link", { name: "Rentrée 2026" }),
    ).toBeVisible();
    await expect(
      main.getByText(frCampaign.status.label.pending_review),
    ).toBeVisible();
    await expect(
      main.getByRole("link", { name: "Rentrée beauté" }),
    ).toBeVisible();
    await expect(
      main.getByText(/2 créateurs.*rattachée à .+Rentrée 2026/),
    ).toBeVisible();
    await open(page, listUrl);

    // E09.2-T05, RUH-T3, RUH-T6: the brand's own note on a creator, read by nobody else; it is saved 600 ms after the last
    // key, once for a pause (never once per key), then « Terminer » folds it and the quoted note is read
    const noteWrites: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "PUT" && request.url().endsWith("/note")) {
        noteWrites.push(request.url());
      }
    });
    const items = main.locator("[data-shortlist-item]");
    await expect(items).toHaveCount(2);
    const target = main.locator(`[data-shortlist-item="${first?.alias}"]`);
    await target.locator("[data-note-edit]").click();
    const noteField = target.getByLabel(copy.list.note.label);
    await expect(noteField).toBeFocused();
    await expect(target).toContainText(copy.list.note.help);
    await noteField.pressSequentially("À rappeler en septembre", { delay: 20 });
    await expect(target.locator('[data-save-state="saved"]')).toContainText(
      /^Enregistrée à /,
    );
    expect(noteWrites).toHaveLength(1);
    const [noted] = await listsOf(brand.accountId);
    expect(noted?.notes).toContain("À rappeler en septembre");
    await target.locator("[data-note-done]").click();
    await expect(target.locator("[data-note-text]")).toHaveText(
      "À rappeler en septembre",
    );
    await expect(target.locator("[data-note-edit]")).toHaveText(
      copy.list.note.edit,
    );
    await expect(target.locator("[data-note-edit]")).toBeFocused();
    expect(noteWrites).toHaveLength(1);

    // RUH-T5, RUHT-4 (B §4, F6): the note reopened and written on, the API answers 500 (the call of the note alone): the
    // line says « Modifications non enregistrées » once and offers « Réessayer », the text stays in the field, and nothing
    // is sent again by itself once the pause has passed; « Réessayer » sends the text as it stands
    const noting = /\/api\/v1\/me\/shortlists\/[^/]+\/items\/[^/]+\/note$/;
    await page.route(noting, (route) =>
      route.fulfill({
        status: 500,
        json: { error: { code: "internal_error", message: "refused" } },
      }),
    );
    await target.locator("[data-note-edit]").click();
    await expect(noteField).toBeFocused();
    await noteField.press("End");
    await noteField.pressSequentially(" !");
    const unsaved = target.locator('[data-save-state="failed"]');
    await expect(unsaved).toContainText(copy.list.note.unsaved);
    await expect(noteField).toHaveValue("À rappeler en septembre !");
    await expect(page.locator("[data-announcer]")).toHaveText(
      copy.list.note.unsaved,
    );
    expect(noteWrites).toHaveLength(2);
    // 600 ms is the pause of the note: a send by itself would have left by now
    await page.waitForTimeout(800);
    expect(noteWrites).toHaveLength(2);
    await expect(unsaved).toBeVisible();
    await page.unroute(noting);
    await unsaved.getByRole("button", { name: copy.failed.retry }).click();
    await expect(target.locator('[data-save-state="saved"]')).toContainText(
      /^Enregistrée à /,
    );
    expect(noteWrites).toHaveLength(3);
    expect((await listsOf(brand.accountId))[0]?.notes).toContain(
      "À rappeler en septembre !",
    );
    await target.locator("[data-note-done]").click();
    await expect(target.locator("[data-note-text]")).toHaveText(
      "À rappeler en septembre !",
    );
    await expect(target.locator("[data-note-edit]")).toBeFocused();
    expectNoPrice(await main.innerText(), "ma sélection en cartes, fr, 375");
    await expectNoAxeViolation(page, "shortlist, fr, 375", { wcag22: true });

    // E09.3-T01, T02, RUH-T3, RUH-T5, RUH-T6: « Et ensuite ? » at the foot of the list. At rest, a sentence (frozen) and
    // the one action; opened by the keyboard, the focus is on the box of the selection (ticked by default, S03), the
    // campaign of the list is chosen, the sentence of RG61.6 is read; « Annuler » folds it, keeps the draft and gives
    // the focus back (E09-Q12); a doubled press is one call whose body names the list by its identifier and no alias
    const listId = /\/selections\/([0-9a-f-]{36})$/.exec(page.url())?.[1] ?? "";
    expect(listId).not.toBe("");
    const asks: unknown[] = [];
    page.on("request", (request) => {
      if (
        request.method() === "POST" &&
        request.url().endsWith("/v1/me/selection-requests")
      ) {
        asks.push(request.postDataJSON());
      }
    });
    const next = main.locator("[data-request-block]");
    await expect(
      next.getByRole("heading", { name: copy.selectionRequest.next.title }),
    ).toBeVisible();
    await expect(next).toContainText(copy.selectionRequest.next.text);
    const openAsk = next.locator("[data-open-request]");
    await expect(openAsk).toHaveText(copy.request.link);
    await openAsk.focus();
    await openAsk.press("Enter");
    const attach = next.locator("[data-attach-selection]");
    await expect(attach).toBeFocused();
    await expect(attach).toBeChecked();
    await expect(
      next.getByText(
        "Joindre cette sélection : Rentrée beauté (2 créateurs). Vos notes restent privées.",
        { exact: true },
      ),
    ).toBeVisible();
    await expect(next.getByLabel(copy.selectionRequest.campaign)).toHaveValue(
      campaignId,
    );
    await expect(next.locator("[data-request-reassure]")).toHaveText(
      copy.selectionRequest.reassure,
    );
    await expect(
      next.getByText(copy.selectionRequest.messageHelp),
    ).toBeVisible();
    const ask = "Des profils cuisine, un ton posé.";
    await next.getByLabel(copy.selectionRequest.message).fill(ask);
    // RUH-T7: the request to the team within the selection (E09.3), opened, shows no price
    expectNoPrice(await next.innerText(), "request in the selection, fr, 375");
    await expectNoAxeViolation(page, "shortlist request, fr, 375", {
      wcag22: true,
    });
    await next.locator("[data-cancel-request]").click();
    await expect(openAsk).toBeFocused();
    await expect(next.locator("[data-send-request]")).toHaveCount(0);
    await openAsk.click();
    await expect(next.getByLabel(copy.selectionRequest.message)).toHaveValue(
      ask,
    );
    // RUH-T5, RUHT-4 (B §1, F4): the day's bound is reached (429, the request call alone is answered): the refusal is told
    // in the form, which stays open with its message, its campaign and its box; nothing is sent, nothing says « sent »;
    // the same press, let through, then goes
    const asking = /\/api\/v1\/me\/selection-requests$/;
    await page.route(asking, (route) =>
      route.fulfill({
        status: 429,
        headers: { "retry-after": "3600" },
        json: { error: { code: "rate_limited", message: "refused" } },
      }),
    );
    await next.locator("[data-send-request]").click();
    await expect(next.locator("[data-request-failure]")).toHaveText(
      copy.selectionRequest.refusal.rate_limited,
    );
    await expect(next.getByLabel(copy.selectionRequest.message)).toHaveValue(
      ask,
    );
    await expect(next.getByLabel(copy.selectionRequest.campaign)).toHaveValue(
      campaignId,
    );
    await expect(attach).toBeChecked();
    await expect(next.locator("[data-send-request]")).toBeVisible();
    await expect(next.locator("[data-request-sent]")).toHaveCount(0);
    expect(await requestsOf(brand.accountId)).toEqual([]);
    // the refused press carried the request as the brand wrote it (CA39.5), and is not one of the requests sent
    expect(asks.splice(0)).toEqual([
      { filters: {}, campaignId, message: ask, shortlistId: listId },
    ]);
    await page.unroute(asking);
    await next.locator("[data-send-request]").dblclick();
    await expect(next.locator("[data-request-sent]")).toBeFocused();
    await expect(next.locator("[data-request-sent]")).toHaveText(
      copy.selectionRequest.sent.title,
    );
    expect(asks).toEqual([
      { filters: {}, campaignId, message: ask, shortlistId: listId },
    ]);
    const [sentJoined] = await requestsOf(brand.accountId);
    expect(sentJoined).toMatchObject({
      campaignId,
      filters: {},
      message: ask,
      joined: true,
    });
    expect([...(sentJoined?.frozenAliases ?? [])].sort()).toEqual(
      [first?.alias, second?.alias].sort(),
    );
    const answerDay = new Intl.DateTimeFormat("fr", {
      dateStyle: "long",
    }).format(sentJoined?.dueAt);
    await expect(
      next.getByText(
        copy.selectionRequest.sent.text.replace("{date}", answerDay),
      ),
    ).toBeVisible();
    await expect(next.getByText(copy.selectionRequest.sent.note)).toBeVisible();
    await expect(next.locator("[data-request-frozen]")).toHaveText(
      copy.selectionRequest.frozen,
    );
    await expect(page.locator("[data-announcer]")).toHaveText(
      copy.selectionRequest.sent.announce.replace("{date}", answerDay),
    );
    await expect(next.locator("[data-open-request]")).toHaveCount(0);
    expectNoPrice(await next.innerText(), "request sent in the selection, fr");
    await expectNoAxeViolation(page, "shortlist request sent, fr, 375", {
      wcag22: true,
    });

    // E09.3-T02: the same list asked again, the box unticked: the request goes without the selection, and the sentence
    // of the box no longer speaks of its profiles (the neutral one of the page is read instead)
    await open(page, listUrl);
    await expect(items).toHaveCount(2);
    await next.locator("[data-open-request]").click();
    await attach.uncheck();
    await expect(next.locator("[data-request-reassure]")).toHaveText(
      copy.selectionRequest.explain,
    );
    await next.locator("[data-send-request]").click();
    await expect(next.locator("[data-request-sent]")).toBeFocused();
    await expect(next.locator("[data-request-frozen]")).toHaveCount(0);
    expect(asks.at(-1)).toEqual({
      filters: {},
      campaignId,
      message: null,
      shortlistId: null,
    });
    expect((await requestsOf(brand.accountId))[0]).toMatchObject({
      joined: false,
      frozenAliases: [],
    });

    // E09.3-T01, E09-Q9, RUH-T3: the page of the request, opened from the list (`list` in its address): one box, ticked,
    // for the selection the brand read; the body carries its identifier, the criteria none; the confirmation is the
    // page's own, with the sentence of the fixed profiles
    await open(page, `/fr/createurs/demande-de-selection?list=${listId}`);
    const joinBox = main.locator("[data-attach-selection]");
    await expect(joinBox).toBeChecked();
    await expect(main.locator("[data-request-criteria]")).toHaveCount(0);
    expectNoPrice(await main.innerText(), "request page with a list, fr, 375");
    await expectNoAxeViolation(page, "selection request with a list, fr, 375", {
      wcag22: true,
    });
    await main.locator("[data-send-request]").click();
    await expect(main.locator("[data-request-sent]")).toBeFocused();
    await expect(main.locator("[data-request-frozen]")).toHaveText(
      copy.selectionRequest.frozen,
    );
    expect(asks.at(-1)).toEqual({
      filters: {},
      campaignId: null,
      message: null,
      shortlistId: listId,
    });
    expect((await requestsOf(brand.accountId))[0]).toMatchObject({
      joined: true,
    });
    // a list that is not the brand's own is not offered: the request goes without (CA39.5)
    await open(
      page,
      "/fr/createurs/demande-de-selection?list=00000000-0000-4000-8000-000000000000",
    );
    await expect(main.locator("[data-send-request]")).toBeVisible();
    await expect(main.locator("[data-attach-selection]")).toHaveCount(0);
    await open(page, listUrl);
    await expect(items).toHaveCount(2);

    // E09.2-T04: one creator taken out by its heart (the card fades out after the answer), the other stays and takes the
    // focus; the region says it; then the list deleted after the fold, the button and a confirmation that no one is told
    await main
      .locator(`[data-remove-item="${second?.alias}"] [data-photo-heart]`)
      .click();
    await expect(items).toHaveCount(1);
    await expect(page.locator("[data-announcer]")).toHaveText(
      `Profil ${second?.alias} retiré de la sélection.`,
    );
    await expect(
      main.locator(`[data-remove-item="${first?.alias}"] [data-photo-heart]`),
    ).toBeFocused();
    const [emptied] = await listsOf(brand.accountId);
    expect(emptied?.aliases).toEqual([first?.alias]);

    // E09.3-T02, E09-Q8: the last creator out, the list is empty: the request is still possible, with no box to tick, a
    // sentence that does not speak of profiles, and a body without a list; the profiles joined before stay fixed (RG61.2)
    await main
      .locator(`[data-remove-item="${first?.alias}"] [data-photo-heart]`)
      .click();
    await expect(main.locator('[data-state="no_items"]')).toBeVisible();
    await expect(next).toContainText(copy.selectionRequest.explain);
    await next.locator("[data-open-request]").click();
    await expect(next.locator("[data-attach-selection]")).toHaveCount(0);
    await expect(next.getByLabel(copy.selectionRequest.campaign)).toBeFocused();
    await next.locator("[data-send-request]").click();
    await expect(next.locator("[data-request-sent]")).toBeFocused();
    await expect(next.locator("[data-request-frozen]")).toHaveCount(0);
    expect(asks.at(-1)).toMatchObject({ shortlistId: null });
    expect(asks).toHaveLength(4);
    const afterwards = await requestsOf(brand.accountId);
    expect(afterwards[0]).toMatchObject({ joined: false, frozenAliases: [] });
    expect(afterwards[1]?.frozenAliases).toHaveLength(2);
    await main.getByText(copy.list.manage).click();
    await main.locator("[data-delete-list]").click();
    await expect(main.locator("[data-delete-confirm]")).toHaveText(
      copy.list.delete.confirm,
    );
    await main.locator("[data-delete-confirmed]").click();
    await expect(page).toHaveURL(/\/fr\/createurs\/selections$/);
    // E09.1-T01 (liste-vide): the empty state, a title, a sentence and one action to the search
    const noLists = main.locator('[data-state="no_lists"]');
    await expect(noLists).toContainText(copy.lists.emptyState.title);
    await expect(noLists).toContainText(copy.lists.emptyState.text);
    await expect(
      noLists.getByRole("link", { name: copy.lists.toSearch }),
    ).toBeVisible();
    expect(await listsOf(brand.accountId)).toEqual([]);
    expectNoPrice(await main.innerText(), "mes sélections vide, fr, 375");
    await expectNoAxeViolation(page, "shortlists, fr, 375", { wcag22: true });
  });
});

test("E09.3-T03: L3F-E2: the request for a selection takes the criteria and the campaign back, names a delay and no promise, with the search closed (RG61, D38, D46), in French at 375 px", async ({
  page,
}) => {
  const copy = frCreatorSearch;
  await page.setViewportSize({ width: 375, height: 800 });
  await withSearchSwitch("closed", async () => {
    const brand = await signedInBrand(page, "fr");
    const campaignId = await seedCampaignInState(page, {
      title: "Rentrée 2026",
      state: "pending_review",
      decider: brand.accountId,
    });
    await open(
      page,
      `/fr/createurs/demande-de-selection?F6=${PROFILE_COUNTRY}&campaign=${campaignId}`,
    );
    const main = page.locator("main");
    const calls: unknown[] = [];
    page.on("request", (request) => {
      if (
        request.method() === "POST" &&
        request.url().endsWith("/v1/me/selection-requests")
      ) {
        calls.push(request.postDataJSON());
      }
    });
    await expect(title(page)).toHaveText(copy.selectionRequest.title);
    // the criteria of the search come back, the campaign is chosen, nothing asks for a contact
    await expect(main.locator("[data-request-criteria] li")).toHaveCount(1);
    await expect(main.getByLabel(copy.selectionRequest.campaign)).toHaveValue(
      campaignId,
    );
    await expect(
      main.getByText(copy.selectionRequest.messageHelp),
    ).toBeVisible();
    expectNoPrice(await main.innerText(), "request page, fr, 375");
    await expectNoAxeViolation(page, "selection request, fr, 375", {
      wcag22: true,
    });
    await main
      .getByLabel(copy.selectionRequest.message)
      .fill("Des profils animaliers, un ton posé, pour septembre.");
    // no `list` in the address: no box to tick, nothing read of the lists (E09-Q9)
    await expect(main.locator("[data-attach-selection]")).toHaveCount(0);
    await main.locator("[data-send-request]").dblclick();

    // the confirmation names the day the team answers by, the one the base fixed, and promises no result
    await expect(main.locator("[data-request-sent]")).toHaveText(
      copy.selectionRequest.sent.title,
    );
    // the confirmation replaced the form: its title takes the focus (L3FU-5)
    await expect(main.locator("[data-request-sent]")).toBeFocused();
    const [stored] = await requestsOf(brand.accountId);
    expect(stored).toMatchObject({
      campaignId,
      filters: { F6: { country: [PROFILE_COUNTRY] } },
      language: "fr",
      message: "Des profils animaliers, un ton posé, pour septembre.",
      state: "open",
      joined: false,
    });
    // RUH-T3: a doubled press is one call, the body is closed and names no list
    expect(calls).toEqual([
      {
        filters: { F6: { country: [PROFILE_COUNTRY] } },
        campaignId,
        message: "Des profils animaliers, un ton posé, pour septembre.",
        shortlistId: null,
      },
    ]);
    const day = new Intl.DateTimeFormat("fr", { dateStyle: "long" }).format(
      stored?.dueAt,
    );
    await expect(
      main.getByText(copy.selectionRequest.sent.text.replace("{date}", day)),
    ).toBeVisible();
    await expect(main.getByText(copy.selectionRequest.sent.note)).toBeVisible();
    await expect(
      main.getByRole("button", { name: /introduc|mise en relation/i }),
    ).toHaveCount(0);

    // RUH-AX: the page of the request again, in English at 1 440 px, its form and its confirmation (the same component
    // as the block of a selection, whose own axe runs in French at 375 px)
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, `/en/creators/selection-request?F6=${PROFILE_COUNTRY}`);
    await expect(main.locator("[data-send-request]")).toBeVisible();
    await expect(
      main.getByText(enCreatorSearch.selectionRequest.messageHelp),
    ).toBeVisible();
    expectNoPrice(await main.innerText(), "request page, en, 1440");
    await expectNoAxeViolation(page, "selection request, en, 1440", {
      wcag22: true,
    });
    await main.locator("[data-send-request]").click();
    await expect(main.locator("[data-request-sent]")).toHaveText(
      enCreatorSearch.selectionRequest.sent.title,
    );
    expectNoPrice(await main.innerText(), "request page sent, en, 1440");
    await expectNoAxeViolation(page, "selection request sent, en, 1440", {
      wcag22: true,
    });
  });
});

test("D110 (ux-audience-carousel.md §9): the audience of every network behind two arrows, the first slide unchanged, one network without any arrow, in English at 1 440 then 375 px", async ({
  page,
}) => {
  const copy = enCreatorSearch;
  const [twoLines, oneLine] = await seedSearchableCreators(
    FIVE,
    PROFILE_COUNTRY,
  );
  if (twoLines === undefined || oneLine === undefined) {
    throw new Error("five creators expected");
  }
  const secret = await addListedLine(twoLines.accountId, "youtube");
  await page.setViewportSize({ width: 1440, height: 900 });
  await withSearchSwitch("open", async () => {
    await signedInBrand(page, "en");
    const served: Promise<string>[] = [];
    page.on("response", (response) => {
      if (
        new URL(response.url()).pathname.endsWith(
          `/v1/creator-search/profiles/${twoLines.alias}`,
        )
      ) {
        served.push(response.text().catch(() => ""));
      }
    });
    await open(page, `/en/creators?F6=${PROFILE_COUNTRY}`);
    const main = page.locator("main");
    await expect(
      main.locator(`[data-search-card="${twoLines.alias}"]`),
    ).toBeVisible();
    await open(
      page,
      `/en/creators/profile/${twoLines.alias}?F6=${PROFILE_COUNTRY}`,
    );
    const audience = main.locator("[data-audience]");
    const previous = audience.locator('[data-audience-arrow="previous"]');
    const next = audience.locator('[data-audience-arrow="next"]');
    // the position is said by the page's one live region (C29)
    const status = page.locator("[data-announcer]");
    const position = (network: string, index: number) =>
      copy.profile.audience.position
        .replace("{network}", network)
        .replace("{index}", String(index))
        .replace("{total}", "2");

    // the first slide is the main line's, as before D110; the arrows say where they lead, the start is a stop
    await expect(audience).toContainText(
      `${copy.profile.audience.network} · Instagram`,
    );
    await expect(audience).toHaveAttribute(
      "data-audience-network",
      "instagram",
    );
    await expect(audience).toHaveAttribute(
      "aria-roledescription",
      copy.profile.audience.carousel,
    );
    await expect(previous).toHaveAccessibleName(copy.profile.audience.previous);
    await expect(next).toHaveAccessibleName(copy.profile.audience.next);
    await expect(previous).toHaveAttribute("aria-disabled", "true");
    await expect(next).not.toHaveAttribute("aria-disabled");
    await expect(status).not.toContainText(position("Instagram", 1));
    const current = audience.locator("[data-audience-slide][data-current]");
    await expect(current).toHaveAttribute("data-audience-slide", "instagram-1");
    await expect(current).toHaveAccessibleName(position("Instagram", 1));
    await expect(current.locator("[data-range-bar] li")).toContainText(
      enCreatorProfile.preview.share.ge_80,
    );
    const height = (await audience.boundingBox())?.height ?? 0;

    // « next »: YouTube, its bands, said to a screen reader; the end is a stop, the focus stays on the arrow
    await next.click();
    await expect(audience).toHaveAttribute("data-audience-network", "youtube");
    await expect(audience).toContainText(
      `${copy.profile.audience.network} · YouTube`,
    );
    await expect(status).toHaveText(position("YouTube", 2));
    await expect(current).toHaveAttribute("data-audience-slide", "youtube-1");
    await expect(current.locator("[data-range-bar] li").first()).toContainText(
      enCreatorProfile.preview.share["50_80"],
    );
    await expect(current).toContainText(
      enCreatorProfile.preview.gender.male_majority,
    );
    await expect(next).toHaveAttribute("aria-disabled", "true");
    await expect(next).toBeFocused();
    // an unavailable arrow stays focusable and does nothing (no loop); Playwright refuses to click an
    // `aria-disabled` control, the keyboard presses it
    await page.keyboard.press("Enter");
    await expect(current).toHaveAttribute("data-audience-slide", "youtube-1");
    // the height of the section never moves with the slide
    expect((await audience.boundingBox())?.height ?? 0).toBe(height);

    // the keyboard on the arrows: ← back, End and Home to either end, the focus kept
    await page.keyboard.press("ArrowLeft");
    await expect(current).toHaveAttribute("data-audience-slide", "instagram-1");
    await expect(next).toBeFocused();
    await page.keyboard.press("End");
    await expect(current).toHaveAttribute("data-audience-slide", "youtube-1");
    await page.keyboard.press("Home");
    await expect(current).toHaveAttribute("data-audience-slide", "instagram-1");
    await expect(status).toHaveText(position("Instagram", 1));

    // nothing identifying of the second line, no exact share, in the page nor in the answer read whole
    const raw = (await Promise.all(served)).join("\n");
    expect(raw).toContain('"youtube"');
    for (const text of [raw, await main.innerText()]) {
      expect(text).not.toContain(secret.handle);
      expect(text).not.toContain(secret.profileUrl);
      expect(text).not.toMatch(/\b(61|23|66|34) ?%|"share(Percent)?"\s*:/);
    }
    await expectNoAxeViolation(page, "audience carousel, en, 1440", {
      wcag22: true,
    });

    // 375 px: the zone of each arrow reaches 44 × 44 px, nothing overflows across
    await page.setViewportSize({ width: 375, height: 800 });
    await expect(next).toBeVisible();
    for (const arrow of [previous, next]) {
      const zone = await arrow.evaluate((element) => {
        const drawn = getComputedStyle(element, "::before");
        return {
          width: Number.parseFloat(drawn.width),
          height: Number.parseFloat(drawn.height),
        };
      });
      expect(zone.width).toBeGreaterThanOrEqual(44);
      expect(zone.height).toBeGreaterThanOrEqual(44);
    }
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
    ).toBe(true);
    await expectNoAxeViolation(page, "audience carousel, en, 375", {
      wcag22: true,
    });

    // one network: the drawing of before D110, no arrow, no carousel
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(
      page,
      `/en/creators/profile/${oneLine.alias}?F6=${PROFILE_COUNTRY}`,
    );
    const alone = main.locator("[data-audience]");
    await expect(alone).toContainText(
      `${copy.profile.audience.network} · Instagram`,
    );
    await expect(alone.locator("[data-audience-arrow]")).toHaveCount(0);
    await expect(alone.locator("[data-audience-slide]")).toHaveCount(0);
    await expect(alone).not.toHaveAttribute("aria-roledescription");
    await expect(alone).not.toHaveAttribute("data-audience-network");
  });
});
