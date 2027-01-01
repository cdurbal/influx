// SAH-E2 (jalons/sah, line 10; modele.md §2 to §5; docs/social-apis 08 SAH): the screens of the Trust and Performance
// scores, in French then in English, with no axe violation and the titles in order: the creator's space (a score not
// computable yet, then computed), the profile a brand opens, and the creator's preview. Every state is reached by the
// real routes and the real turns of the sync and score workers on the social API double (support/social.ts; no worker
// process, 16 RG148): no `page.route` on `/api/v1/*`, except the two failures of « Mes scores » that the stack does
// not give (SAHT-1): the read of `/api/v1/me/social/scores` aborted, then lifted (« Réessayer », then the empty state),
// and answered 401 (the page of the ended session); no other route. The states are the ones the stack gives: a YouTube
// line without an audience band leaves its Performance `insufficient_data`; the band, and one more turn, compute it.
import type { Browser, Page } from "@playwright/test";
import { seedMember } from "./support/account";
import { expectHeadingOrder, expectNoAxeViolation } from "./support/axe";
import {
  retireSearchCreators,
  seedMemberCreator,
  signedInBrand,
  withSearchSwitch,
  PROFILE_COUNTRY,
} from "./support/creator-search";
import { expect, open, test, title } from "./support/journey";
import {
  connectYoutubeLine,
  disableYoutubeProvider,
  enableYoutubeProvider,
  prepareSocialSyncTurn,
  publishYoutubeLine,
  requeueScoreJob,
  resetDouble,
  runSocialScoreTurn,
  runSocialSyncTurn,
  scoredChannelSeed,
  seedChannel,
  seedYoutubeLine,
} from "./support/social";
import { WEB_ORIGIN } from "./support/servers";
import frAccount from "@/locales/fr/account.json" with { type: "json" };
import frCreatorProfile from "@/locales/fr/creator-profile.json" with { type: "json" };
import enCreatorSearch from "@/locales/en/creator-search.json" with { type: "json" };
import frCreatorSearch from "@/locales/fr/creator-search.json" with { type: "json" };

const LOCALES = {
  fr: {
    hub: "/fr/compte/verifications",
    preview: "/fr/compte/profil",
    profile: (alias: string) => `/fr/createurs/profil/${alias}`,
    scores: frCreatorSearch.scores,
  },
  en: {
    hub: "/en/account/verifications",
    preview: "/en/account/profile",
    profile: (alias: string) => `/en/creators/profile/${alias}`,
    scores: enCreatorSearch.scores,
  },
} as const;
type Locale = keyof typeof LOCALES;
const BOTH: readonly Locale[] = ["fr", "en"];

test.beforeAll(async () => {
  await prepareSocialSyncTurn();
});

test.afterAll(async () => {
  await disableYoutubeProvider();
  await retireSearchCreators();
});

/** The checks every new state passes: axe on WCAG 2.2 AA, then the order of the titles. */
async function expectAccessible(page: Page, screen: string): Promise<void> {
  await expectNoAxeViolation(page, screen, { wcag22: true });
  await expectHeadingOrder(page, screen);
}

/** The channel the double knows, the connection made by the real routes, then one sync turn (the audience band stays empty). */
async function connectedAndSynced(
  page: Page,
  accountId: string,
  lineId: string,
): Promise<void> {
  await enableYoutubeProvider();
  await resetDouble();
  await seedChannel(scoredChannelSeed(`UC_E2E_H_${Date.now().toString(36)}`));
  expect(await connectYoutubeLine(page, lineId)).toBe("connected");
  expect(await runSocialSyncTurn()).toBeGreaterThanOrEqual(1);
  expect(accountId).not.toBe("");
}

/** The English page of each French one, kept for the whole case (a state is read in both languages at the same time). */
const englishPages = new Map<Page, Page>();

test.afterEach(async () => {
  for (const english of englishPages.values()) {
    await english.close();
  }
  englishPages.clear();
});

/** The same path in both languages, each on its own page of one context (the session is shared). */
async function inBothLocales(
  page: Page,
  run: (shown: Page, locale: Locale) => Promise<void>,
  path: (locale: Locale) => string,
): Promise<void> {
  let english = englishPages.get(page);
  if (english === undefined) {
    english = await page.context().newPage();
    englishPages.set(page, english);
  }
  const byLocale = { fr: page, en: english } as const;
  await Promise.all(
    BOTH.map(async (locale) => {
      await open(byLocale[locale], path(locale));
      await run(byLocale[locale], locale);
    }),
  );
}

const gaugeOf = (page: Page, scope: string, kind: "trust" | "performance") =>
  page
    .locator(`${scope} [data-scores-network="youtube"] [data-score="${kind}"]`)
    .first();

test("SAH-E2, D117, D120: the creator's scores, Performance not computable yet then computed, in French and in English, with no axe violation and the titles in order", async ({
  page,
}) => {
  const { accountId } = await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  const lineId = await seedYoutubeLine(accountId);
  await connectedAndSynced(page, accountId, lineId);
  // No band yet: the turn writes a Trust Score and leaves Performance without enough to compare (EC-SAG-05-1).
  expect(await runSocialScoreTurn()).toBeGreaterThanOrEqual(1);

  const expectState = (performance: string, trust: string) =>
    inBothLocales(
      page,
      async (shown, locale) => {
        const words = LOCALES[locale].scores.status;
        const section = shown.locator("[data-creator-scores]");
        await expect(
          gaugeOf(shown, "[data-creator-scores]", "trust"),
        ).toHaveAttribute("data-status", trust);
        const perf = gaugeOf(shown, "[data-creator-scores]", "performance");
        await expect(perf).toHaveAttribute("data-status", performance);
        await expect(perf).toContainText(
          words[performance as keyof typeof words],
        );
        await expectAccessible(
          shown,
          `creator scores, ${performance}, ${locale}`,
        );
        await expect(section).toBeVisible();
      },
      (locale) => LOCALES[locale].hub,
    );

  await expectState("insufficient_data", "partial");
  // the band, and one more turn: Performance is computed, never before (D120)
  await publishYoutubeLine(accountId, lineId, "nano");
  await requeueScoreJob(accountId, lineId);
  expect(await runSocialScoreTurn()).toBeGreaterThanOrEqual(1);
  await expectState("computed", "partial");
});

/** A creator signed in on `page`, published and searchable, with a connected, synced and scored YouTube line. */
async function scoredCreator(
  page: Page,
): Promise<{ accountId: string; alias: string }> {
  const creator = await seedMemberCreator(page, {
    spec: { topic: "pets", region: "FR-IDF" },
    country: PROFILE_COUNTRY,
  });
  const lineId = await seedYoutubeLine(creator.accountId, {
    primary: false,
    listed: true,
  });
  await connectedAndSynced(page, creator.accountId, lineId);
  await publishYoutubeLine(creator.accountId, lineId, "nano");
  expect(await runSocialScoreTurn()).toBeGreaterThanOrEqual(1);
  return { accountId: creator.accountId, alias: creator.alias };
}

async function brandPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext({
    baseURL: WEB_ORIGIN,
    viewport: { width: 1280, height: 900 },
  });
  return context.newPage();
}

test("SAH-E2, D114, D117, RG-SC04: the profile a brand opens and the creator's preview carry the served scores, in French and in English, with no axe violation and the titles in order", async ({
  page,
  browser,
}) => {
  const creator = await scoredCreator(page);
  const brand = await brandPage(browser);
  try {
    await withSearchSwitch("open", async () => {
      await signedInBrand(brand, "fr");
      await inBothLocales(
        brand,
        async (shown, locale) => {
          const words = LOCALES[locale].scores;
          const section = shown.locator("[data-profile-scores]");
          await expect(section).toBeVisible();
          const perf = gaugeOf(shown, "[data-profile-scores]", "performance");
          await expect(perf).toHaveAttribute("data-status", "computed");
          await expect(perf).toContainText(words.status.computed);
          // the brand reads no format, no point and no advice (invariant 1)
          await expect(section.locator("[data-scores-formats]")).toHaveCount(0);
          await expect(section.locator("[data-scores-points]")).toHaveCount(0);
          await expect(section.locator("[data-scores-advice]")).toHaveCount(0);
          await expectAccessible(shown, `brand profile, scores, ${locale}`);
        },
        (locale) => LOCALES[locale].profile(creator.alias),
      );
    });
    // the preview of the creator's own page: the same scores under the tab « avant »
    await inBothLocales(
      page,
      async (shown, locale) => {
        const words = LOCALES[locale].scores;
        const section = shown.locator(
          '[data-preview-panel="before"] [data-profile-scores]',
        );
        await expect(section).toBeVisible();
        await expect(
          section
            .locator(
              '[data-scores-network="youtube"] [data-score="performance"]',
            )
            .first(),
        ).toContainText(words.status.computed);
        await expectAccessible(shown, `creator preview, scores, ${locale}`);
      },
      (locale) => LOCALES[locale].preview,
    );
  } finally {
    await brand.context().close();
  }
});

const SCORES_READ = "**/api/v1/me/social/scores";

test("SAHT-1, D120: a failed read of my scores says so with no axe violation, then « Réessayer » shows the empty state of an account with no line", async ({
  page,
}) => {
  await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  const words = frCreatorProfile.scores;
  await page.route(SCORES_READ, (route) => route.abort());
  await open(page, LOCALES.fr.hub);
  const failed = page.locator("[data-scores-failed]");
  await expect(failed).toBeVisible();
  await expect(failed).toContainText(words.failed);
  await expectAccessible(page, "creator scores, failed, fr");
  await page.unroute(SCORES_READ);
  await failed.getByRole("button", { name: words.retry }).click();
  const empty = page.locator("[data-scores-empty]");
  await expect(empty).toBeVisible();
  await expect(empty).toContainText(words.empty);
  await expect(failed).toHaveCount(0);
  await expectAccessible(page, "creator scores, empty, fr");
});

test("SAHT-1: a 401 on the read of my scores leaves the page for the ended session (account.signedOut)", async ({
  page,
}) => {
  await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  await page.route(SCORES_READ, (route) =>
    route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ error: "unauthenticated" }),
    }),
  );
  await open(page, LOCALES.fr.hub);
  await expect(title(page)).toHaveText(frAccount.signedOut.title);
  await expect(page.locator("[data-creator-scores]")).toHaveCount(0);
});
