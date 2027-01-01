// SAH-E3 (jalons/sah, line 11; modele.md §3 and §4; docs/social-apis 08 SAH): the journey of the Trust and Performance
// scores, from the channel to the two readings. A published creator connects a YouTube line on the social API double
// (5 long videos and 5 Shorts), one turn of the sync worker writes the snapshot, one turn of the score worker computes
// (support/social.ts; no worker process, 16 RG148; no `page.route` on `/api/v1/*`). The creator reads, in « Mes
// scores », both scores with their confidence and their period, the detail by format (Shorts computed, long videos not
// computable yet, D120), the six components of the Trust Score and the advice (invariant 7). The brand reads the same
// notes, confidence and period with the codes in words, and no format, no point, no advice, no raw figure, no handle and
// no link (D114, D117, RG-SC04, invariant 1); its results card carries no score (D101, D122). The texts are the locale
// files', never copies. No amount anywhere. Budget 8 s.
import type { Browser, Page } from "@playwright/test";
import {
  retireSearchCreators,
  seedMemberCreator,
  seedSearchableCreators,
  signedInBrand,
  withSearchSwitch,
  PROFILE_COUNTRY,
  SEARCH_COUNTRY,
} from "./support/creator-search";
import { expect, open, test } from "./support/journey";
import {
  connectYoutubeLine,
  disableYoutubeProvider,
  enableYoutubeProvider,
  prepareSocialSyncTurn,
  publishYoutubeLine,
  resetDouble,
  runSocialScoreTurn,
  runSocialSyncTurn,
  scoredChannelSeed,
  seedChannel,
  seedYoutubeLine,
} from "./support/social";
import { WEB_ORIGIN } from "./support/servers";
import frCreatorProfile from "@/locales/fr/creator-profile.json" with { type: "json" };
import frCreatorSearch from "@/locales/fr/creator-search.json" with { type: "json" };

const scores = frCreatorSearch.scores;
const mine = frCreatorProfile.scores;

/** The exact figures of the channel the double serves: none of them may reach a brand's page (RG-SC04). */
const CHANNEL_TITLE = "E2E scored channel";
const RAW_FIGURES = ["12400", "12 400", "12,400", "610000", "610 000", "30000"];

test.beforeAll(async () => {
  await prepareSocialSyncTurn();
});

test.afterAll(async () => {
  await disableYoutubeProvider();
  await retireSearchCreators();
});

type Scored = {
  alias: string;
  channelId: string;
  handle: string;
  profileUrl: string;
};

/**
 * A creator signed in on `page`, published and searchable, with a YouTube line connected on the double, one sync turn
 * and one score turn behind it, the channel holding an audience band (Performance computed for the Shorts).
 */
async function scoredCreator(
  page: Page,
  country: string = PROFILE_COUNTRY,
): Promise<Scored> {
  const creator = await seedMemberCreator(page, {
    spec: { topic: "pets", region: "FR-IDF" },
    country,
  });
  const lineId = await seedYoutubeLine(creator.accountId, {
    primary: false,
    listed: true,
  });
  await enableYoutubeProvider();
  await resetDouble();
  const channelId = `UC_E2E_J_${Date.now().toString(36)}`;
  await seedChannel(scoredChannelSeed(channelId));
  expect(await connectYoutubeLine(page, lineId)).toBe("connected");
  expect(await runSocialSyncTurn()).toBeGreaterThanOrEqual(1);
  await publishYoutubeLine(creator.accountId, lineId, "nano");
  expect(await runSocialScoreTurn()).toBeGreaterThanOrEqual(1);
  return {
    alias: creator.alias,
    channelId,
    handle: creator.handle,
    profileUrl: creator.profileUrl,
  };
}

async function brandPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext({
    baseURL: WEB_ORIGIN,
    viewport: { width: 1280, height: 900 },
  });
  return context.newPage();
}

const gauge = (scope: ReturnType<Page["locator"]>, kind: string) =>
  scope
    .locator(`[data-scores-network="youtube"] [data-score="${kind}"]`)
    .first();

test("SAH-E3, D117, D120, invariant 7: the creator reads both scores with confidence and period, the detail by format, the six components and the advice, after one sync turn and one score turn", async ({
  page,
}) => {
  await scoredCreator(page);
  await open(page, "/fr/compte/verifications");
  const section = page.locator("[data-creator-scores]");
  await expect(section).toBeVisible();
  await expect(
    section.getByRole("heading", { level: 2, name: mine.title }),
  ).toBeVisible();

  // SAHU-3: « Mes réseaux » leads to the scores from its top, and the advice comes before the formats
  const toScores = page.getByRole("link", { name: "Voir mes scores" });
  await expect(toScores).toHaveCount(1);
  await expect(toScores).toHaveAttribute("href", "#scores");
  await toScores.click();
  await expect(page).toHaveURL(/#scores$/);
  await expect(
    section.getByRole("heading", { level: 2, name: mine.title }),
  ).toBeInViewport();
  await expect(section.locator("[data-scores-advice]").first()).toBeVisible();
  // in the DOM, the advice of a card comes before its formats and its points; the doubled accounts
  // never give one card both, so the order is read on the whole section too
  const order = await section.evaluate((root) => {
    const before = (a: Element | null, b: Element | null): boolean =>
      a !== null &&
      b !== null &&
      (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    const cards = [...root.querySelectorAll("[data-scores-network]")];
    return {
      section: before(
        root.querySelector("[data-scores-advice]"),
        root.querySelector("[data-scores-formats]"),
      ),
      cards: cards.every((card) => {
        const advice = card.querySelector("[data-scores-advice]");
        return (
          advice === null ||
          ["[data-scores-formats]", "[data-scores-points]"].every((sel) => {
            const later = card.querySelector(sel);
            return later === null || before(advice, later);
          })
        );
      }),
    };
  });
  expect(order).toEqual({ section: true, cards: true });

  // both scores, each with its confidence and its period (D117)
  for (const kind of ["trust", "performance"]) {
    const block = gauge(section, kind);
    await expect(block).toHaveAttribute("data-status", /^(computed|partial)$/);
    await expect(block).toContainText(scores.kind[kind as "trust"]);
    await expect(block).toContainText(/Fiabilité (élevée|moyenne|faible)/);
    await expect(block).toContainText("Période de référence : du");
  }

  // the detail by format: the Shorts computed, the long videos not computable yet (D120), never a zero
  const formats = section.locator("[data-scores-formats]");
  await expect(formats).toContainText(mine.formats.title);
  await expect(
    formats.locator('[data-scores-format="short_video"] [data-score]'),
  ).toHaveAttribute("data-status", "computed");
  await expect(
    formats.locator('[data-scores-format="long_video"] [data-score]'),
  ).toHaveAttribute("data-status", "insufficient_data");
  await expect(formats).toContainText(mine.format.short_video);
  await expect(formats).toContainText(mine.format.long_video);
  await expect(formats).toContainText(scores.status.insufficient_data);

  // the six components of the Trust Score, T6 in a neutral word (D34)
  const points = section.locator(
    '[data-scores-network="youtube"] [data-scores-points]',
  );
  await expect(points.locator("[data-points]")).toHaveCount(6);
  await expect(points).toContainText(mine.points.t6);
  await expect(points).toContainText(/\d+ sur \d+/);

  // the advice: a sentence each, three at most, no counter (EC-SAH-4)
  const advice = section.locator("[data-scores-advice] li");
  expect(await advice.count()).toBeGreaterThanOrEqual(1);
  expect(await advice.count()).toBeLessThanOrEqual(3);
  await expect(advice.first()).not.toContainText(/\d/);
  await expect(section.locator("[data-scores-composite]")).toHaveCount(0);

  // nothing accusatory, whatever the state (D34)
  const text = await section.innerText();
  for (const word of ["certifié", "faux abonnés", "fraude"]) {
    expect(text.toLowerCase(), word).not.toContain(word);
  }
});

test("SAH-E3, D114, D117, D122, RG-SC04: the brand reads the note, the confidence, the period and the codes in words, no format, no point, no advice, no raw figure, no handle nor link, and its results card carries no score", async ({
  page,
  browser,
}) => {
  // four other profiles in the country, so that the search is above its threshold and shows cards (RG58)
  await seedSearchableCreators(
    Array.from({ length: 4 }, () => ({ topic: "pets" })),
  );
  const creator = await scoredCreator(page, SEARCH_COUNTRY);
  const brand = await brandPage(browser);
  try {
    await withSearchSwitch("open", async () => {
      await signedInBrand(brand, "fr");

      // the results card: no score (D101, D122)
      await open(brand, `/fr/createurs?F6=${SEARCH_COUNTRY}`);
      const card = brand.locator(`[data-search-card="${creator.alias}"]`);
      await expect(card).toBeVisible();
      await expect(card.locator("[data-score]")).toHaveCount(0);
      await expect(card).not.toContainText(scores.kind.trust);
      await expect(card).not.toContainText(scores.kind.performance);
      await expect(card).not.toContainText(scores.kind.global);

      // the profile: the scores, with their confidence and their period
      await open(brand, `/fr/createurs/profil/${creator.alias}`);
      const section = brand.locator("[data-profile-scores]");
      await expect(
        section.getByRole("heading", { level: 2, name: scores.title }),
      ).toBeVisible();
      await expect(section).toContainText(scores.note);
      for (const kind of ["trust", "performance"]) {
        const block = gauge(section, kind);
        await expect(block).toHaveAttribute(
          "data-status",
          /^(computed|partial)$/,
        );
        await expect(block).toContainText(/Fiabilité (élevée|moyenne|faible)/);
        await expect(block).toContainText("Période de référence : du");
      }
      // one network: no overall score in place of nor beside it (D122)
      await expect(section.locator("[data-scores-composite]")).toHaveCount(0);

      // the codes are words of the catalogue, never a raw code
      const explanations = await section
        .locator('[data-scores-network="youtube"]')
        .innerText();
      expect(explanations).toContain(scores.explain);
      expect(explanations).not.toMatch(/\b(trust|perf)\.[a-z_]+\./);

      // nothing of the creator's own reading (invariant 1)
      await expect(section.locator("[data-scores-formats]")).toHaveCount(0);
      await expect(section.locator("[data-scores-points]")).toHaveCount(0);
      await expect(section.locator("[data-scores-advice]")).toHaveCount(0);
      for (const title of [
        mine.formats.title,
        mine.points.title,
        mine.advice.title,
      ]) {
        await expect(section).not.toContainText(title);
      }

      // no raw figure, no handle, no link, no channel in the page
      const html = await brand.content();
      for (const secret of [
        ...RAW_FIGURES,
        CHANNEL_TITLE,
        creator.channelId,
        creator.channelId.toLowerCase(),
        "e2e_channel",
        creator.handle,
        creator.profileUrl,
      ]) {
        expect(html, secret).not.toContain(secret);
      }
    });
  } finally {
    await brand.context().close();
  }
});
