// "Campagnes" of a creator, the feed C5 (docs/mvp/11 RG15, RG26, RG33 to RG36; 17 §5.5; D11, D46, D48, D78; jalons/l3d,
// commit 04, L3D-E1). A brand with a published profile publishes four campaigns through the API's own routes (the
// brand's screens are not under test): three open ones with three deadlines and one whose applications closed two
// days ago (greyed, RG26). A creator then reads the feed in French at 375 px (the count BEFORE the list, the cards,
// what is asked in the short words of D131 (the notice is the record's alone), no figure and no contact, the
// greyed card with no way in, the two sorts) and in English at 1 440 px (the entry of the column, the same cards,
// the same sort). A third journey draws the states the base cannot make cheaply from the same screen with the
// network answers it would give: unreadable and retried, read too often, « Page n sur N » (D129 (3), RG36 amended),
// the cap said, and the empty feed; a fourth the search of D129 (3) in the style of the brand's: the pills off on
// arrival, « Mes thématiques » naming the creator's own topics, « Mes réseaux » absent for a profile without a
// network, « Produit envoyé », the dialog « Filtres » and its chip, the empty result under criteria (RG30), the pages
// and the address kept by a reload. The texts are the locale files', never copies. No amount, rate
// or price anywhere (CLAUDE.md §2, D48, D78). Two more journeys read the record C6 (commit 05): from a card, in French
// at 375 px (the brief, the brand without contact (its role at most), the notice of the commercial nature, no way to apply or to
// write), and in English at 1 440 px for a campaign with the heaviest usage rights (both notices), paused then
// unknown: « n'est plus ouverte », the same words, never a technical error (RG24, T14). Two more read the page of the
// brand E05b.1 (RUI line 05): from the record in French at 375 px against the base, with markers of the website, the
// contact and the internal block that reach neither the address, the page nor an answer, one `brand-campaigns` per
// display; then in English at 1 440 px, from the answers it would give, a brand with its badge, both facts and more
// campaigns than listed, then the states without a mockup, down to the record and its campaigns refused. The last
// journey (RUG-fix-12, D99) draws the photos of a campaign: the gallery of the preview, of the brand's own record
// (RUG-fix-14) and of the creator's record, the first photo on the card of the feed and of the review, each read once, a
// campaign without a photo unchanged.
import type { Locator, Page, Response } from "@playwright/test";
import { seedMember } from "./support/account";
import { expectNoAxeViolation } from "./support/axe";
import { retireInternals, runTag, seedColleague } from "./support/backoffice";
import { ownBrand, removeOwnCampaigns } from "./support/campaign-cleanup";
import {
  civilDateIn,
  civilDaysUntil,
  localCivilDateIn,
} from "./support/campaign-calendar";
import { brandAccount, completeCampaignBody } from "./support/campaign-review";
import { seedCampaignInState } from "./support/campaign-states";
import { seededCardMeta } from "./support/feed-card-words";
import { expect, open, test } from "./support/journey";
import { longWord, overflowsOf } from "./support/overflow";
import { WEB_ORIGIN } from "./support/servers";
import { withSql } from "./support/verification-cycle";
import enBrandProfile from "@/locales/en/brand-profile.json" with { type: "json" };
import enCampaign from "@/locales/en/campaign.json" with { type: "json" };
import enMember from "@/locales/en/member.json" with { type: "json" };
import enIntroductions from "@/locales/en/introductions.json" with { type: "json" };
import frBrandProfile from "@/locales/fr/brand-profile.json" with { type: "json" };
import frCampaign from "@/locales/fr/campaign.json" with { type: "json" };
import frCreatorSearch from "@/locales/fr/creator-search.json" with { type: "json" };
import frIntroductions from "@/locales/fr/introductions.json" with { type: "json" };
import frMember from "@/locales/fr/member.json" with { type: "json" };

test.describe.configure({ mode: "serial" });

test.afterAll(async () => {
  await removeOwnCampaigns();
  await retireInternals();
});

/** D129 (3): the screen reads the feed under its filters, `POST /v1/open-campaigns/search`, the criteria in the body. */
const FEED_PATH = /\/api\/v1\/open-campaigns\/search$/;
const PROFILE_PATH = /\/api\/v1\/me\/creator-profile$/;
const NETWORKS_PATH = /\/api\/v1\/me\/creator-profile\/networks$/;

/** What the screen asked of the feed: the body of its search. */
type FeedBody = {
  filters: Record<string, unknown>;
  sort: string;
  page: number;
};

type Seeded = {
  tag: string;
  accountId: string;
  brandName: string;
  titles: Record<string, string>;
  ids: Record<string, string>;
  /** The deadline the four snapshots carry (the day the campaigns were published, UTC + 10). */
  snapshotCloseOn: string;
};

let seeded: Seeded | null = null;

/** The days from today of the deadline of each campaign, and the one of the campaign greyed since two days. */
const DEADLINE_DAYS = { alpha: 10, bravo: 20, charlie: 5 } as const;
const GREYED_SINCE_DAYS = 2;

/**
 * A brand and its four published campaigns, written once for the file. The deadline is the live column the feed
 * sorts and greys by (L3D-A §2), moved by the base as a calendar would move it: the snapshot keeps the day the
 * campaign was published with.
 */
async function seedFeed(page: Page): Promise<Seeded> {
  if (seeded !== null) {
    return seeded;
  }
  const tag = runTag("F");
  // The deadline of the snapshot, which the card tells as a delay: dated by the server's UTC day when it is published.
  const snapshotCloseOn = civilDateIn(DEADLINE_DAYS.alpha);
  const agent = await seedColleague("agent", "Alice");
  const brand = await brandAccount(page, {
    name: tag,
    ownerAgentId: agent.accountId,
  });
  ownBrand(brand.accountId);
  const titles = {
    alpha: `Alpha ${tag}`,
    bravo: `Bravo ${tag}`,
    charlie: `Charlie ${tag}`,
    greyed: `Grisee ${tag}`,
  };
  const ids: Record<string, string> = {};
  for (const key of ["alpha", "bravo", "charlie", "greyed"] as const) {
    ids[key] = await seedCampaignInState(page, {
      title: titles[key],
      state: "published",
      decider: agent.accountId,
    });
  }
  await withSql(async (sql) => {
    const days = { ...DEADLINE_DAYS, greyed: -GREYED_SINCE_DAYS };
    for (const [key, id] of Object.entries(ids)) {
      await sql`
        update campaigns.campaigns
           set applications_close_on = ${civilDateIn(days[key as keyof typeof days])}::date
         where id = ${id}::uuid`;
    }
  });
  seeded = {
    tag,
    accountId: brand.accountId,
    brandName: brand.brandName,
    titles,
    ids,
    snapshotCloseOn,
  };
  return seeded;
}

async function signInAsCreator(
  page: Page,
  language: "fr" | "en",
): Promise<void> {
  await seedMember(page, {
    role: "creator",
    language,
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
}

/** The titles of the cards of this run, in the order of the feed. */
async function ownTitles(page: Page, tag: string): Promise<string[]> {
  const titles = await page.locator("[data-feed-card] h2").allInnerTexts();
  return titles.filter((title) => title.includes(tag));
}

test("L3D-E1: a creator reads the feed in French at 375 px: the count before the cards, what is asked in short words, no figure, a greyed card with no way in, two sorts (11 RG15, RG26, RG33, RG35, D78)", async ({
  page,
}) => {
  const fr = frCampaign.feed;
  const { tag, brandName, titles, snapshotCloseOn } = await seedFeed(page);
  await signInAsCreator(page, "fr");
  await page.setViewportSize({ width: 375, height: 900 });
  await open(page, "/fr/campagnes");
  await expect(
    page.getByRole("heading", { level: 1, name: fr.title }),
  ).toBeVisible();
  // L3DU-4: the page title is shared by both roles, so it says "Campagnes", not "Mes campagnes".
  await expect(page).toHaveTitle(frCampaign.meta.list);

  // The count of RG35 is in the page BEFORE the first card, and counts every card of the feed.
  const count = page.locator("[data-feed-count]");
  await expect(count).toBeVisible();
  expect(
    Number(await count.getAttribute("data-feed-count")),
  ).toBeGreaterThanOrEqual(4);
  expect(
    await page.evaluate(() => {
      const first = document.querySelector("[data-feed-count]");
      const card = document.querySelector("[data-feed-card]");
      return (
        first !== null &&
        card !== null &&
        (first.compareDocumentPosition(card) &
          Node.DOCUMENT_POSITION_FOLLOWING) !==
          0
      );
    }),
  ).toBe(true);

  // The most recent first (RG33): the last published, then back; the greyed one was published last.
  await expect
    .poll(() => ownTitles(page, tag))
    .toEqual([titles.greyed, titles.charlie, titles.bravo, titles.alpha]);

  // An open card: the brand, the title that opens the campaign, what is asked then where, the delay (E08.1-S08).
  // Replaced assertion (D131, founder test 2026-12-26, the mockup proto-cartes-campagnes.html): « Instagram : 2 Reels ·
  // rémunéré », « France · Beauté »; neither the long nature nor the notice (was: both, `data-feed-notice`).
  const alpha = page
    .locator("[data-feed-card]")
    .filter({ hasText: titles.alpha });
  await expect(alpha.locator("[data-feed-brand]")).toHaveText(brandName);
  await expect(alpha.locator("[data-feed-meta]")).toHaveText(
    seededCardMeta("fr"),
  );
  await expect(alpha).not.toContainText(frCampaign.remuneration.cash);
  await expect(alpha).not.toContainText(frCampaign.budget.negotiate);
  // RUG-fix-16: the card counts the days of its snapshot from the browser's civil day (RG73): 10 from the UTC day,
  // fewer or more between 00:00 and 01:00 in Paris, as the day of the browser differs from the UTC day.
  const daysLeft = await civilDaysUntil(page, snapshotCloseOn);
  await expect(alpha.locator("[data-feed-due]")).toHaveText(
    fr.card.daysLeft
      .replace(/<\/?b>/g, "")
      .replaceAll("''", "'")
      .split("other {")[1]!
      .replace("# jours}}", `${daysLeft} jours`),
  );
  // D131: the card of C31 without a photo, its decorative ground and its brand's logo in front, the badge « Nouvelle »
  // of a campaign published today.
  await expect(alpha.locator("[data-feed-ground]")).toHaveCount(1);
  await expect(alpha.locator("[data-feed-ground]")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  await expect(alpha.locator("[data-feed-badge]")).toHaveText(
    fr.card.badge.new,
  );
  await expect(alpha.locator("[data-feed-due]")).toHaveAttribute(
    "data-feed-due",
    "",
  );
  // The whole card opens the campaign by its title, the only link of the card (E08.1-S05, S07).
  await expect(alpha.getByRole("link")).toHaveCount(1);
  await expect(
    alpha.getByRole("link", { name: titles.alpha, exact: true }),
  ).toHaveAttribute("href", /^\/fr\/campagnes\/[0-9a-f-]{36}$/);
  await expect(
    page.getByRole("heading", { level: 2, name: titles.alpha }),
  ).toBeVisible();

  // The greyed card (applications closed two days ago): its state in words, and nothing to open (RG26).
  const greyed = page
    .locator("[data-feed-card][data-closed]")
    .filter({ hasText: titles.greyed });
  await expect(greyed.locator('[data-feed-badge="closed"]')).toHaveText(
    fr.closed,
  );
  await expect(greyed.getByRole("link")).toHaveCount(0);
  await expect(greyed.locator("[data-feed-due]")).toHaveCount(0);

  // No figure, no commission, no way to contact the brand (D46, D48, D78).
  const screen = await page.locator("main").innerText();
  for (const forbidden of [
    "€",
    "EUR",
    "commission",
    "net créateur",
    "candidatures reçues",
  ]) {
    expect(screen, forbidden).not.toContain(forbidden);
  }
  await expect(
    page.locator("main a[href^='mailto:'], main a[href^='tel:']"),
  ).toHaveCount(0);
  await expectNoAxeViolation(page, "creator campaigns feed, FR 375", {
    wcag22: true,
  });

  // The other sort (RG33): the nearest deadline first, the open ones before the greyed one.
  await page.getByLabel(fr.sort.label).selectOption("deadline");
  await expect
    .poll(() => ownTitles(page, tag))
    .toEqual([titles.charlie, titles.alpha, titles.bravo, titles.greyed]);
});

test("L3D-E1: a creator reaches the feed by the column in English at 1 440 px: the entry current, the same cards, the sort in English (17 §2.1, §5.5)", async ({
  page,
}) => {
  const en = enCampaign.feed;
  const { tag, titles } = await seedFeed(page);
  await signInAsCreator(page, "en");
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "/en/creator");
  const nav = page.getByRole("navigation", { name: enMember.shell.nav.label });
  await nav
    .getByRole("link", {
      name: enMember.shell.nav.entries.campaigns,
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: en.title }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/en\/campaigns$/);
  await expect(nav.locator('[aria-current="page"]')).toHaveText(
    enMember.shell.nav.entries.campaigns,
  );

  await expect
    .poll(() => ownTitles(page, tag))
    .toEqual([titles.greyed, titles.charlie, titles.bravo, titles.alpha]);
  const card = page
    .locator("[data-feed-card]")
    .filter({ hasText: titles.alpha });
  // Replaced assertion (D131, founder test 2026-12-26): « Instagram: 2 Reels · paid », « France · Beauty » (was: the
  // long nature and the notice).
  await expect(card.locator("[data-feed-meta]")).toHaveText(
    seededCardMeta("en"),
  );
  await expect(card).not.toContainText(enCampaign.budget.negotiate);
  await expect(
    page
      .locator("[data-feed-card][data-closed]")
      .filter({ hasText: titles.greyed }),
  ).toContainText(en.closed);
  await expect(page.getByLabel(en.sort.label)).toHaveValue("recent");
  await expectNoAxeViolation(page, "creator campaigns feed, EN 1 440", {
    wcag22: true,
  });
});

test("D129 (3), tester review F4: a filtered search goes through the real relay to the API, accepted, and its results follow the seed: « Produit envoyé » keeps the four campaigns, a topic they lack removes them (11 RG27, RG29, RG35)", async ({
  page,
}) => {
  const fr = frCampaign.feed;
  const { tag, titles } = await seedFeed(page);
  await signInAsCreator(page, "fr");
  await page.setViewportSize({ width: 1440, height: 900 });
  // No route is simulated: each search is read as the browser sent it to the Next relay and as the API answered it.
  const searched = () =>
    page.waitForResponse(
      (response) =>
        FEED_PATH.test(new URL(response.url()).pathname) &&
        response.request().method() === "POST",
    );
  const read = async (answer: Promise<Response>) => {
    const response = await answer;
    expect(response.url().startsWith(WEB_ORIGIN), response.url()).toBe(true);
    expect(response.request().headers()["content-type"]).toContain(
      "application/json",
    );
    expect(response.status(), await response.text()).toBe(200);
    return {
      body: response.request().postDataJSON() as FeedBody,
      total: ((await response.json()) as { total: number }).total,
    };
  };
  const all = [titles.greyed, titles.charlie, titles.bravo, titles.alpha];

  const arrival = searched();
  await open(page, "/fr/campagnes");
  const unfiltered = await read(arrival);
  expect(unfiltered.body.filters).toEqual({});
  await expect.poll(() => ownTitles(page, tag)).toEqual(all);

  // « Produit envoyé »: every campaign of the seed sends its product, so the four stay, among fewer or as many.
  const bar = page.getByRole("group", { name: fr.filters.title });
  const productSent = bar.getByRole("button", {
    name: fr.filters.productSent,
  });
  const sentAnswer = searched();
  await productSent.click();
  const sent = await read(sentAnswer);
  expect(sent.body.filters).toEqual({ productSent: true });
  await expect(productSent).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/\/fr\/campagnes\?product=1$/);
  expect(sent.total).toBeLessThanOrEqual(unfiltered.total);
  await expect.poll(() => ownTitles(page, tag)).toEqual(all);
  await expect(page.locator("[data-feed-count]")).toHaveAttribute(
    "data-feed-count",
    String(sent.total),
  );

  // A topic the seed lacks (« Cuisine et gastronomie », the campaigns are « Beauté »), from the dialog: the four leave,
  // so the count loses them at least.
  await bar.getByRole("button", { name: new RegExp(fr.filters.open) }).click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByRole("group", { name: fr.filters.topics })
    .getByRole("checkbox", { name: frBrandProfile.reference.topic.food })
    .check();
  const topicAnswer = searched();
  await dialog.getByRole("button", { name: fr.filters.apply }).click();
  const topic = await read(topicAnswer);
  await expect(dialog).toHaveCount(0);
  expect(topic.body.filters).toEqual({ topics: ["food"], productSent: true });
  expect(topic.total).toBeLessThanOrEqual(sent.total - all.length);
  await expect.poll(() => ownTitles(page, tag)).toEqual([]);
});

/** A card of the feed as the API serves it, numbered; the first one closes tomorrow. */
function mockCard(n: number, tomorrow: string) {
  return {
    id: `7d6f1c43-6a0c-4cc4-9f0b-1c1f5f6d2a0${n}`,
    publishedOn: "2026-11-10",
    applicationsClosed: false,
    campaign: {
      title: `Mock ${n}`,
      audienceTopics: ["beauty"],
      deliverables: [
        { networkCode: "instagram", formatCode: "instagram_reel", quantity: 1 },
      ],
      remunerationKind: "cash",
      audienceCountries: ["FR"],
      startsOn: null,
      endsOn: null,
      // The first card closes tomorrow: its delay in the tone of an alert (E08.1-S08, CA07).
      applicationsCloseOn: n === 1 ? tomorrow : null,
      photos: [],
    },
    brand: {
      companyName: `Marque ${n}`,
      hasLogo: false,
      primarySector: null,
      companySize: null,
      badge: null,
    },
    remunerationNotice: "campaign.budget.negotiate",
  };
}

const EMPTY_FEED = {
  total: 0,
  page: 1,
  pageCount: 1,
  nextPage: null,
  capReached: false,
  items: [],
};

test("L3D-E1: the feed says what happens: a refusal and an error retried, « Page n sur N », the cap said, the empty feed (11 RG21, RG35, RG36 as D129 amends it; 17 §5.5)", async ({
  page,
}) => {
  const fr = frCampaign.feed;
  await signInAsCreator(page, "fr");
  await page.setViewportSize({ width: 375, height: 900 });
  // RUG-fix-16: « tomorrow » is the browser's, the day the card counts its delay from.
  const tomorrow = await localCivilDateIn(page, 1);
  const page1 = {
    total: 3,
    page: 1,
    pageCount: 2,
    nextPage: 2,
    capReached: false,
    items: [mockCard(1, tomorrow), mockCard(2, tomorrow)],
  };
  const page2 = {
    total: 3,
    page: 2,
    pageCount: 2,
    nextPage: null,
    capReached: true,
    items: [mockCard(3, tomorrow)],
  };
  const refusal = (status: number, code: string, headers = {}) => ({
    status,
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify({ error: { code, message: code } }),
  });
  const answers: (
    | { status: number; headers: Record<string, string>; body: string }
    | "page1"
    | "empty"
  )[] = [
    refusal(429, "rate_limited", { "retry-after": "7" }),
    refusal(500, "internal_error"),
    "page1",
  ];
  const asked: string[] = [];
  await page.route(FEED_PATH, async (route) => {
    const body = route.request().postDataJSON() as FeedBody;
    asked.push(`${body.sort}:${body.page}`);
    if (body.page === 2) {
      await route.fulfill({ json: page2 });
      return;
    }
    const next = answers.shift() ?? "empty";
    if (next === "page1") {
      await route.fulfill({ json: page1 });
    } else if (next === "empty") {
      await route.fulfill({ json: EMPTY_FEED });
    } else {
      await route.fulfill(next);
    }
  });

  await open(page, "/fr/campagnes");
  // A read too often: the delay the API asked, in words, and a way to try again.
  const waitPrefix = fr.rateLimitedWait.split(" {seconds")[0];
  await expect(page.getByText(`${waitPrefix} 7 secondes.`)).toBeVisible();
  await page.getByRole("button", { name: fr.retry }).click();
  await expect(page.getByText(fr.unavailable)).toBeVisible();
  await page.getByRole("button", { name: fr.retry }).click();

  // The first page, the count of every card before it, and « Page 1 sur 2 » (never an endless scroll).
  await expect(page.locator("[data-feed-count]")).toHaveText(
    "3 campagnes ouvertes",
  );
  await expect(page.locator("[data-feed-card]")).toHaveCount(2);
  const soon = page.locator('[data-feed-card] [data-feed-due="soon"]');
  await expect(soon).toHaveCount(1);
  await expect(soon).toHaveText(
    fr.card.daysLeftSoon
      .replace(/<\/?b>/g, "")
      .replaceAll("''", "'")
      .split("one {")[1]!
      .split("}")[0]!,
  );
  // D131 (3): the same card badges its photo with the days left, hidden from a screen reader (the line above says it).
  const closing = page.locator(
    '[data-feed-card] [data-feed-badge="closingSoon"]',
  );
  await expect(closing).toHaveCount(1);
  await expect(closing).toHaveText(
    fr.card.badge.closingSoon.split("one {")[1]!.split("}")[0]!,
  );
  await expect(closing).toHaveAttribute("aria-hidden", "true");
  // A card without a deadline draws no delay.
  await expect(page.locator("[data-feed-due]")).toHaveCount(1);
  const pager = page.locator('[data-pager="pages"]');
  await expect(pager).toContainText(
    frCreatorSearch.results.pageOf
      .replace("{page}", "1")
      .replace("{total}", "2"),
  );
  await pager
    .getByRole("button", {
      name: frCreatorSearch.results.goToPage.replace("{page}", "2"),
    })
    .click();
  // The second page: its cards, the cap said, the address carrying it, the focus at the top of the results.
  await expect(page.locator("[data-feed-card]")).toHaveCount(1);
  await expect(page.getByText(fr.capReached)).toBeVisible();
  await expect(page).toHaveURL(/\/fr\/campagnes\?page=2$/);
  await expect(page.locator("[data-feed-count]")).toBeFocused();
  expect(asked).toEqual(["recent:1", "recent:1", "recent:1", "recent:2"]);

  // The empty feed: what a creator can do, not an error; neither the bar nor the band has anything to act on.
  await open(page, "/fr/campagnes");
  await expect(page.getByText(fr.empty.title)).toBeVisible();
  await expect(page.getByText(fr.empty.text)).toBeVisible();
  await expect(page.locator("[data-feed-card]")).toHaveCount(0);
  await expect(page.locator("[data-feed-filters]")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: fr.empty.profileLink }),
  ).toHaveAttribute("href", "/fr/compte/profil");
  expect(frMember.shell.nav.entries.campaigns).toBe("Campagnes");
});

test("D129 (3): a creator searches the campaigns in French at 375 px as a brand searches profiles: the pills off on arrival, « Mes thématiques » naming the profile's topics, « Produit envoyé », the dialog and its chip, the empty result under criteria, the pages and the address kept (11 RG27, RG29 to RG31, RG36 amended)", async ({
  page,
}) => {
  const fr = frCampaign.feed;
  const topic = frBrandProfile.reference.topic;
  await signInAsCreator(page, "fr");
  await page.setViewportSize({ width: 375, height: 900 });
  const tomorrow = await localCivilDateIn(page, 1);
  // The creator's own profile declares two topics and no network line: the pill « Mes réseaux » is not drawn.
  // The shell reads the profile again at each change of address (its summary): a read still running when the page
  // reloads would lose its answer (« Response has been disposed »). Each read of the base is made once, before any
  // gesture, and every later read is answered from it, never fetched again.
  const patched = (
    path: RegExp,
    patch: (body: Record<string, unknown>) => Record<string, unknown>,
  ) => {
    let answer: { status: number; json: Record<string, unknown> } | null = null;
    return page.route(path, async (route) => {
      if (answer === null) {
        const response = await route.fetch();
        answer = {
          status: response.status(),
          json: patch((await response.json()) as Record<string, unknown>),
        };
      }
      await route.fulfill(answer);
    });
  };
  await patched(PROFILE_PATH, (body) => ({
    ...body,
    primaryTopic: "food",
    secondaryTopics: ["travel"],
  }));
  await patched(NETWORKS_PATH, (body) => ({ ...body, lines: [] }));
  const bodies: FeedBody[] = [];
  await page.route(FEED_PATH, async (route) => {
    const body = route.request().postDataJSON() as FeedBody;
    bodies.push(body);
    if (body.filters.productSent === true) {
      await route.fulfill({ json: EMPTY_FEED });
      return;
    }
    await route.fulfill({
      json: {
        total: 3,
        page: body.page,
        pageCount: 2,
        nextPage: body.page === 1 ? 2 : null,
        capReached: false,
        items:
          body.page === 1
            ? [mockCard(1, tomorrow), mockCard(2, tomorrow)]
            : [mockCard(3, tomorrow)],
      },
    });
  });

  await open(page, "/fr/campagnes");
  const bar = page.getByRole("group", { name: fr.filters.title });
  const myTopics = bar.getByRole("button", { name: fr.filters.myTopics });
  const productSent = bar.getByRole("button", {
    name: fr.filters.productSent,
  });
  // Every pill off on arrival (D129: the mockup), in the order of the mockup; no pill for networks the profile lacks.
  await expect(myTopics).toHaveAttribute("aria-pressed", "false");
  await expect(
    bar.getByRole("button", { name: fr.filters.country }),
  ).toHaveAttribute("aria-expanded", "false");
  await expect(productSent).toHaveAttribute("aria-pressed", "false");
  await expect(
    bar.getByRole("button", { name: fr.filters.myNetworks }),
  ).toHaveCount(0);
  await expect(page.locator("[data-feed-card]")).toHaveCount(2);
  expect(bodies.at(-1)).toEqual({ filters: {}, sort: "recent", page: 1 });
  await expectNoAxeViolation(page, "creator campaign search, FR 375", {
    wcag22: true,
  });

  // « Mes thématiques »: on, it names the creator's topics (RG31: visible, named, retired in one press).
  await myTopics.click();
  const named = fr.filters.myTopicsOn.replace(
    "{values}",
    `${topic.food}, ${topic.travel}`,
  );
  await expect(bar.getByRole("button", { name: named })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page).toHaveURL(/\/fr\/campagnes\?topics=food,travel$/);
  expect(bodies.at(-1)?.filters).toEqual({ topics: ["food", "travel"] });

  // « Produit envoyé » too: nothing matches, the screen names the three criteria and offers to remove them (RG30).
  await productSent.click();
  const filtered = page.locator('[data-feed-empty="filtered"]');
  await expect(filtered).toContainText(
    fr.empty.filtered
      .replace(/\{count, plural.*\}\}/u, "3 filtres")
      .split(".")[0]!,
  );
  expect(bodies.at(-1)?.filters).toEqual({
    topics: ["food", "travel"],
    productSent: true,
  });
  await filtered.getByRole("button", { name: fr.empty.clearFilters }).click();
  await expect(page.locator("[data-feed-card]")).toHaveCount(2);
  await expect(page).toHaveURL(/\/fr\/campagnes$/);

  // The dialog « Filtres »: C7 applied by « Voir les campagnes », then shown as a chip retired by its cross.
  await bar.getByRole("button", { name: new RegExp(fr.filters.open) }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("checkbox", { name: fr.filters.canApply }).check();
  await dialog.getByRole("button", { name: fr.filters.apply }).click();
  await expect(dialog).toHaveCount(0);
  expect(bodies.at(-1)?.filters).toEqual({ canApply: true });
  await expect(page).toHaveURL(/\/fr\/campagnes\?open=1$/);
  await bar
    .getByRole("button", {
      name: fr.criteria.remove.replace("{label}", fr.criteria.canApply),
    })
    .click();
  await expect(page).toHaveURL(/\/fr\/campagnes$/);
  expect(bodies.at(-1)?.filters).toEqual({});

  // The sort and a page are in the address: a reload asks the same search again.
  await page.getByLabel(fr.sort.label).selectOption("deadline");
  await page
    .locator('[data-pager="pages"]')
    .getByRole("button", {
      name: frCreatorSearch.results.goToPage.replace("{page}", "2"),
    })
    .click();
  await expect(page).toHaveURL(/\/fr\/campagnes\?sort=deadline&page=2$/);
  await expect(page.locator("[data-feed-card]")).toHaveCount(1);
  await page.reload();
  await expect(page.locator("[data-feed-card]")).toHaveCount(1);
  expect(bodies.at(-1)).toEqual({ filters: {}, sort: "deadline", page: 2 });
  await expect(page.getByLabel(fr.sort.label)).toHaveValue("deadline");
  // No figure anywhere on the search (D48, D78).
  const screen = await page.locator("main").innerText();
  for (const forbidden of ["€", "EUR", "commission", "%"]) {
    expect(screen, forbidden).not.toContain(forbidden);
  }
});

test("L3D-E2: a creator opens the record of a campaign from its card in French at 375 px: the brief, the brand without contact (its role at most), the notice of the commercial nature, no way to apply or to write (09 RG32, RG81; 11 RG16)", async ({
  page,
}) => {
  const fr = frCampaign;
  const { titles, ids, brandName } = await seedFeed(page);
  await signInAsCreator(page, "fr");
  await page.setViewportSize({ width: 375, height: 900 });
  await open(page, "/fr/campagnes");
  await page
    .locator("[data-feed-card]")
    .filter({ hasText: titles.alpha })
    .getByRole("link", { name: titles.alpha, exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(`/fr/campagnes/${ids.alpha}$`));
  await expect(
    page.getByRole("heading", { level: 1, name: titles.alpha }),
  ).toBeVisible();
  await expect(page).toHaveTitle(fr.meta.form);

  // What the card carries, plus the brief and the brand as published, the role of its contact and nothing more.
  const record = page.locator("[data-campaign-record]");
  await expect(record.locator('[data-field="brief"]')).toBeVisible();
  // « L'essentiel »: the nature then the notice, never a figure (C35, D78).
  const essentials = record.locator('[data-preview-section="essentials"]');
  await expect(essentials).toContainText(fr.remuneration.cash);
  await expect(essentials).toContainText(fr.budget.negotiate);
  // « Pour candidater » closes the column at every width (E08-Q7, S-4), the notice of the commercial in it.
  await expect(record.locator("[data-preview-section]").last()).toHaveAttribute(
    "data-preview-section",
    "apply",
  );
  await expect(record.locator("[data-read-negotiate]")).toHaveText(
    fr.budget.negotiate,
  );
  // « Ce qui vous concerne » is absent without a fact served (E08.2-S06): this creator has no profile.
  await expect(record.locator('[data-preview-section="facts"]')).toHaveCount(0);
  // The way to the brand's page, and the creator's own profile in the bar under 1 024 px (E08.2-S10, S13).
  await expect(record.locator("[data-brand-page-link]")).toHaveAttribute(
    "href",
    `/fr/campagnes/${ids.alpha}/marque`,
  );
  await expect(
    record.locator('[data-read-profile-link="bar"]'),
  ).toHaveAttribute("href", "/fr/compte/profil");
  await expect(record.locator('[data-read-profile-link="aside"]')).toBeHidden();
  await expect(record.locator("[data-preview-brand]")).toBeVisible();
  await expect(record).toContainText(brandName);

  // The notice of the commercial nature (RG32); the usage rights are light, so no warning (RG40).
  await expect(
    record.locator('[data-campaign-notice="disclosure"]'),
  ).toHaveText(fr.disclosure.notice);
  await expect(
    record.locator('[data-campaign-notice="usageRights"]'),
  ).toHaveCount(0);

  // « Candidater » under the notice of validation (L4B-06): this creator has no published profile and no format in
  // common, so the button is unavailable and each condition says itself, with its gesture (11 RG46).
  const apply = record.locator('[data-preview-section="apply"]');
  await expect(
    record.locator('[data-campaign-notice="noApplication"]'),
  ).toHaveCount(0);
  await expect(apply.locator("[data-apply-state]")).toHaveAttribute(
    "data-apply-state",
    "blocked",
  );
  await expect(apply.locator('[data-apply-blocker="profileDraft"]')).toHaveText(
    new RegExp(frIntroductions.application.blocked.profileDraft),
  );
  await expect(apply.locator('[data-apply-blocker="noFormat"]')).toHaveCount(1);
  await expect(
    apply.locator('[data-apply-gesture="profileDraft"]'),
  ).toHaveAttribute("href", "/fr/compte/profil");

  // No way to reach the brand (RG81), no figure (D48, D78): no button but the brief's fold and « Candidater ».
  await expect(
    record
      .getByRole("button")
      .filter({ hasNotText: fr.record.brief.more })
      .filter({ hasNotText: fr.record.brief.less })
      .filter({ hasNotText: frIntroductions.application.apply })
      .or(record.locator("form, input, textarea")),
  ).toHaveCount(0);
  await expect(
    record.locator("a[href^='mailto:'], a[href^='tel:'], a[href^='http']"),
  ).toHaveCount(0);
  const text = await record.innerText();
  for (const forbidden of ["€", "EUR", "commission", "net créateur", "@"]) {
    expect(text, forbidden).not.toContain(forbidden);
  }
  await expectNoAxeViolation(page, "creator campaign record, FR 375", {
    wcag22: true,
  });

  // The way back leads to the feed.
  await record.getByRole("link", { name: fr.record.back }).first().click();
  await expect(page).toHaveURL(/\/fr\/campagnes$/);
});

test("L3D-E2: the record of a campaign with the heaviest usage rights says both notices in English at 1 440 px; once paused, and for an unknown one, the same words: no longer open (09 RG32, RG40; 11 RG24; 18 T14)", async ({
  page,
}) => {
  const en = enCampaign;
  const tag = runTag("H");
  const agent = await seedColleague("agent", "Bruno");
  const brand = await brandAccount(page, {
    name: tag,
    ownerAgentId: agent.accountId,
  });
  ownBrand(brand.accountId);
  const title = `Lourde ${tag}`;
  const id = await seedCampaignInState(page, {
    title,
    state: "published",
    decider: agent.accountId,
    overrides: {
      usageRights: "media_buy",
      usageRightsDuration: "unlimited",
      usageRightsTerritoryScope: "worldwide",
    },
  });
  await signInAsCreator(page, "en");
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, `/en/campaigns/${id}`);
  await expect(
    page.getByRole("heading", { level: 1, name: title }),
  ).toBeVisible();
  const record = page.locator("[data-campaign-record]");
  await expect(
    record.locator('[data-campaign-notice="usageRights"]'),
  ).toHaveText(en.usageRights.warning);
  await expect(record.locator('[data-field="usageRights"]')).toContainText(
    en.usage_right.media_buy,
  );
  await expect(
    record.locator('[data-campaign-notice="disclosure"]'),
  ).toHaveText(en.disclosure.notice);
  await expect(
    record.locator('[data-campaign-notice="noApplication"]'),
  ).toHaveCount(0);
  await expect(
    record.locator('[data-apply-blocker="profileDraft"]'),
  ).toHaveText(new RegExp(enIntroductions.application.blocked.profileDraft));
  // The box C39 beside the reading from 1 024 px: the creator's own profile, and no bar (E08.2-S11, S13).
  const box = page.getByRole("complementary", {
    name: en.record.applications,
  });
  await expect(
    box.getByRole("link", { name: en.record.profileButton }),
  ).toHaveAttribute("href", "/en/account/profile");
  await expect(record.locator('[data-read-profile-link="bar"]')).toBeHidden();
  await expectNoAxeViolation(page, "creator campaign record, EN 1 440", {
    wcag22: true,
  });

  // Paused by INFLUXX: the record is no longer served, and the page says so in words.
  await withSql(async (sql) => {
    await sql`update campaigns.campaigns set status = 'paused' where id = ${id}::uuid`;
  });
  await page.reload();
  const gone = page.getByRole("heading", {
    level: 1,
    name: en.record.gone.title,
  });
  await expect(gone).toBeVisible();
  await expect(page.getByText(en.record.gone.text)).toBeVisible();
  await expect(page.locator("[data-record-gone-link]")).toHaveAttribute(
    "href",
    "/en/campaigns",
  );
  await expect(record.locator("[data-preview-brand]")).toHaveCount(0);
  await expect(record.locator("[data-apply-button]")).toHaveCount(0);

  // An identifier that is nobody's, and one that is not an identifier: the same page (T14).
  for (const unknown of ["2f4d6c1e-8a3b-4b7e-9d0a-5c1e7b9f3a21", "not-an-id"]) {
    await open(page, `/en/campaigns/${unknown}`);
    await expect(gone, unknown).toBeVisible();
  }
});

/** What must reach neither the address, the page nor an answer read by a creator (RUI-T3; D46, RU-23, RU-24). */
const BRAND_MARKERS = {
  website: "rui05-brand-site.example",
  contactFirstName: "Ondine-RUI05",
  contactEmail: "ondine.rui05@brand.example.test",
  contactPhone: "+33612390505",
  contactUrl: "https://www.example.test/rui05-contact",
  internalLegalName: "RUI05 Internal Legal Name",
  registrationNumber: "RUI05REG4455",
} as const;

/** A presentation longer than four lines at 375 px (E05b.1-CA07). */
const LONG_PRESENTATION = Array.from(
  { length: 12 },
  (_, index) =>
    `Phrase ${index + 1} de la présentation de la marque, assez longue pour passer à la ligne.`,
).join(" ");

/** The one line under the brand's name (D106, RUH-R4g). */
const BRAND_TAGLINE = "Des cosmétiques naturels, pensés pour chaque jour.";

const BRAND_CAMPAIGNS_PATH =
  /\/api\/v1\/open-campaigns\/[^/]+\/brand-campaigns$/;

test("E05b.1-T01, E05b.1-T03, E05b.1-T06, RUI-T3: a creator opens the page of the brand from the record in French at 375 px: its campaigns read once, the presentation cut, no website, contact nor identifier of the brand anywhere, the way back (E05b.1-CA01, E05b.1-CA05, E05b.1-CA07, E05b.1-CA10, E05b.1-CA13, E05b.1-CA15, E05b.1-CA16)", async ({
  page,
}) => {
  const fr = frCampaign;
  const { accountId, brandName, titles, ids } = await seedFeed(page);
  await withSql(async (sql) => {
    await sql`
      update profiles.advertiser_profiles
         set website_domain = ${BRAND_MARKERS.website}, presentation = ${LONG_PRESENTATION},
             company_size_band = '11_50', tagline = ${BRAND_TAGLINE},
             first_published_at = '2025-12-31T23:30:00-05:00'
       where account_id = ${accountId}`;
    await sql`
      insert into profiles.advertiser_contact_details
        (account_id, contact_first_name, contact_email, contact_phone, contact_url)
      values (${accountId}, ${BRAND_MARKERS.contactFirstName}, ${BRAND_MARKERS.contactEmail},
              ${BRAND_MARKERS.contactPhone}, ${BRAND_MARKERS.contactUrl})
      on conflict (account_id) do nothing`;
    await sql`
      insert into profiles.advertiser_internal_details
        (account_id, legal_name, registration_country_code, registration_number)
      values (${accountId}, ${BRAND_MARKERS.internalLegalName}, 'FR', ${BRAND_MARKERS.registrationNumber})
      on conflict (account_id) do nothing`;
  });
  await signInAsCreator(page, "fr");
  await page.setViewportSize({ width: 375, height: 900 });

  // Every answer of the API the page reads, its headers and its body, and the reads of the campaigns of the brand.
  const read: string[] = [];
  let brandCampaignReads = 0;
  page.on("response", (response: Response) => {
    const url = response.url();
    if (!url.includes("/api/v1/")) return;
    if (BRAND_CAMPAIGNS_PATH.test(new URL(url).pathname))
      brandCampaignReads += 1;
    read.push(url, JSON.stringify(response.headers()));
    void response
      .text()
      .then((body) => read.push(body))
      .catch(() => undefined);
  });

  await open(page, `/fr/campagnes/${ids.alpha}`);
  await page.locator("[data-brand-page-link]").click();
  await expect(page).toHaveURL(
    new RegExp(`/fr/campagnes/${ids.alpha}/marque$`),
  );
  await expect(
    page.getByRole("heading", { level: 1, name: brandName }),
  ).toBeVisible();
  await expect(page).toHaveTitle(fr.meta.brandPage);

  // The campaigns of the brand, the nearest deadline first, from one read (E05b.1-CA05; RU-24).
  const rows = page.locator("[data-brand-page-campaigns] li");
  await expect(rows).toHaveText([
    new RegExp(titles.charlie ?? ""),
    new RegExp(titles.alpha ?? ""),
    new RegExp(titles.bravo ?? ""),
  ]);
  await expect(page.locator("[data-brand-page-section=glance]")).toContainText(
    "3",
  );
  await expect(
    page.locator('[data-brand-page-work] [data-work="contactRole"]'),
  ).toHaveCount(0);
  await expect(page.locator("[data-mobile-action-bar]")).toBeVisible();
  // jalons/ruh R4e, replaced: the end of the page below 1 024 px held the sentence of no contact; the mockup has none
  // there, the sentence is the box's alone, and the size is its short band over « personnes ».
  await expect(page.locator("[data-brand-page-end]")).toHaveCount(0);
  await expect(page.locator("[data-brand-page-no-contact]")).toHaveText(
    fr.brandPage.noContact,
  );
  await expect(page.locator("[data-brand-page-section=glance]")).toContainText(
    `${fr.brandPage.glance.people}${fr.brandPage.glance.sizeBand["11_50"]}`,
  );
  // RUH-R4g (D106): the tagline under the line of the badge and the sector; the UTC year of the first publication
  // (23:30 in New York on 31 December 2025 is 2026 in UTC) in the last cell, over « sur INFLUXX depuis ».
  await expect(page.locator("[data-brand-hero] h1 ~ p").last()).toHaveText(
    BRAND_TAGLINE,
  );
  await expect(
    page.locator("[data-brand-page-section=glance] [data-key-figure]").last(),
  ).toHaveText(`${fr.brandPage.glance.since}2026`);

  // « Lire la suite » unfolds the presentation cut at four lines (E05b.1-T03, CA07), then folds it.
  const more = page.getByRole("button", {
    name: fr.brandPage.presentation.more,
  });
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await more.click();
  const less = page.getByRole("button", {
    name: fr.brandPage.presentation.less,
  });
  await expect(less).toHaveAttribute("aria-expanded", "true");
  await less.click();
  await expect(more).toBeVisible();

  // The bar takes the focus to the campaigns (E05b.1-S28).
  await page
    .locator("[data-mobile-action-bar]")
    .getByRole("link", { name: fr.brandPage.aside.see })
    .click();
  await expect(
    page.getByRole("heading", { level: 2, name: fr.brandPage.campaigns.title }),
  ).toBeFocused();

  // RUI-T3: no website, contact, internal value nor identifier of the brand in the address, the page or an answer.
  const main = await page.locator("main").innerHTML();
  const text = await page.locator("main").innerText();
  for (const [name, value] of Object.entries({
    ...BRAND_MARKERS,
    accountId,
  })) {
    expect(page.url(), name).not.toContain(value);
    expect(main, name).not.toContain(value);
    expect(read.join("\n"), name).not.toContain(value);
  }
  for (const forbidden of ["€", "EUR", "commission", "net créateur", "@"]) {
    expect(text, forbidden).not.toContain(forbidden);
  }
  await expect(
    page.locator(
      "main a[href^='mailto:'], main a[href^='tel:'], main a[href^='http']",
    ),
  ).toHaveCount(0);
  await expect(
    page.locator("main form, main input, main textarea"),
  ).toHaveCount(0);
  expect(brandCampaignReads, "one read of the campaigns of the brand").toBe(1);
  await expectNoAxeViolation(page, "brand page, FR 375", { wcag22: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await expectNoAxeViolation(page, "brand page, FR 1 440", { wcag22: true });
  await page.setViewportSize({ width: 375, height: 900 });

  // The way back names the campaign and leads to it (E05b.1-CA01).
  await page
    .getByRole("link", {
      name: `${fr.form.backPrefix} ${fr.brandPage.back.replace("{title}", titles.alpha ?? "")}`,
      exact: true,
    })
    .click();
  await expect(page).toHaveURL(new RegExp(`/fr/campagnes/${ids.alpha}$`));
});

/** A record as `GET /v1/open-campaigns/:id` serves it, the brand without badge nor logo (RUI-T5). */
function mockRecord(id: string) {
  return {
    id,
    publishedOn: "2026-11-10",
    campaign: {
      title: "Mock RUI05",
      campaignType: "product_review",
      publicSummary: null,
      brief: null,
      productDescription: null,
      productSector: null,
      restrictions: null,
      keyMessages: [],
      productIsSent: null,
      creatorKeepsProduct: null,
      shippingCostsBorneBy: null,
      deliverables: [],
      networks: [],
      usageRights: null,
      usageRightsDuration: null,
      usageRightsTerritoryScope: null,
      usageRightsTerritories: [],
      exclusivity: null,
      contentReviewDelay: null,
      audienceCountries: [],
      audienceLanguages: [],
      audienceTopics: [],
      audienceBands: [],
      audienceAgeBands: [],
      audienceGender: null,
      remunerationKind: null,
      creatorsWanted: null,
      applicationsCloseOn: "2027-02-10",
      contentDueOn: null,
      startsOn: null,
      endsOn: null,
      requestedItems: [],
      photos: [],
    },
    brand: {
      companyName: "Atelier Seve",
      tagline: null,
      hasLogo: false,
      primarySector: null,
      secondarySectors: [],
      companySize: null,
      country: "BE",
      targetMarkets: [],
      workingLanguages: [],
      presentation: null,
      topics: [],
      networks: [],
      formats: [],
      audienceCountries: [],
      usageRights: [],
      exclusivityBand: null,
      collaborationRhythm: null,
      offersNonMonetary: null,
      contactRole: null,
      badge: null,
      firstPublishedYear: null,
    },
    remunerationNotice: "campaign.budget.negotiate",
    comparedFacts: { campaign: [], brand: [] },
  };
}

test("RUI-T5, RUI-AX: the page of the brand in English at 1 440 px with its badge, both facts and more campaigns than listed, then without badge, logo nor fact and with one campaign; a refusal and a read too soon retried, then the campaigns refused, then the record refused: no longer open (E05b §5; E05b.1-CA03, E05b.1-CA04, E05b.1-CA06, E05b.1-CA14, E05b.1-CA16)", async ({
  page,
}) => {
  const en = enCampaign;
  const id = "7d6f1c43-6a0c-4cc4-9f0b-1c1f5f6d2a99";
  await signInAsCreator(page, "en");
  await page.setViewportSize({ width: 1440, height: 900 });
  const refusal = (status: number, code: string, headers = {}) => ({
    status,
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify({ error: { code, message: code } }),
  });
  const one = {
    items: [
      {
        id,
        publishedOn: "2026-11-10",
        campaign: { title: "Mock RUI05", applicationsCloseOn: "2027-02-10" },
      },
    ],
    more: false,
  };
  // The first display (RUIT-3): a badge, both compared facts, the 10 campaigns served and the brand having others.
  const bare = mockRecord(id);
  const full = {
    ...bare,
    brand: { ...bare.brand, badge: { since: "2026-11-05T12:00:00.000Z" } },
    comparedFacts: {
      campaign: [],
      brand: [
        { kind: "topic", topics: ["beauty", "fashion"] },
        { kind: "audience_country", country: "FR" },
      ],
    },
  };
  const ten = {
    items: Array.from({ length: 10 }, (_, index) => ({
      ...one.items[0],
      id: `7d6f1c43-6a0c-4cc4-9f0b-1c1f5f6d2b${10 + index}`,
    })),
    more: true,
  };
  const answers = [
    { json: ten },
    refusal(500, "internal_error"),
    refusal(429, "rate_limited", { "retry-after": "9" }),
    { json: one },
    refusal(404, "not_found"),
  ];
  let records = 0;
  let recordRefused = false;
  let brandCampaignReads = 0;
  await page.route(`**/api/v1/open-campaigns/${id}`, async (route) => {
    records += 1;
    await route.fulfill(
      recordRefused
        ? refusal(404, "not_found")
        : { json: records === 1 ? full : bare },
    );
  });
  await page.route(`**/api/v1/open-campaigns/${id}/brand-logo`, (route) =>
    route.fulfill({ json: { logo: null } }),
  );
  await page.route(
    `**/api/v1/open-campaigns/${id}/brand-campaigns`,
    async (route) => {
      brandCampaignReads += 1;
      await route.fulfill(answers.shift() ?? refusal(404, "not_found"));
    },
  );

  await open(page, `/en/campaigns/${id}/brand`);
  await expect(
    page.getByRole("heading", { level: 1, name: "Atelier Seve" }),
  ).toBeVisible();
  const aside = page.getByRole("complementary", {
    name: en.brandPage.aside.label,
  });
  // The badge, dated, in the head and in the glance; the two facts and « not a score »; 10 campaigns and others.
  const badge = enBrandProfile.badge.label.replace("{date}", "Nov 5, 2026");
  const glance = page.locator('[data-brand-page-section="glance"]');
  await expect(page.locator("[data-brand-hero]")).toContainText(badge);
  await expect(glance.locator('[data-key-figure="verified"]')).toContainText(
    badge,
  );
  // jalons/ruh R4e (D34): the badge of the head is short, the dated sentence its tip; the glance names INFLUXX's check.
  await expect(
    page
      .locator("[data-brand-badge]")
      .getByRole("button", { name: en.brandPage.badgeShort }),
  ).toBeVisible();
  await expect(glance.locator('[data-key-figure="verified"] dt')).toHaveText(
    en.brandPage.glance.verified,
  );
  await expect(glance).toContainText(
    en.brandPage.countMore.replace("{count}", "10"),
  );
  const facts = page.locator('[data-brand-page-section="facts"]');
  for (const sentence of [
    "It is looking for your topics: Beauty and Fashion",
    en.brandPage.facts.topic.detail,
    en.brandPage.facts.country.title.replace("{country}", "France"),
    en.brandPage.facts.country.detail,
    en.brandPage.facts.notAScore,
  ]) {
    await expect(facts.getByText(sentence), sentence).toBeVisible();
  }
  await expect(
    page.getByText(en.brandPage.campaigns.more.replace("{count}", "10")),
  ).toBeVisible();
  await expect(aside).toContainText(
    en.brandPage.aside.countMore.replace("{count}", "10"),
  );
  await page.setViewportSize({ width: 375, height: 900 });
  await expectNoAxeViolation(page, "brand page, EN 375", { wcag22: true });
  await page.setViewportSize({ width: 1440, height: 900 });

  // A refusal of the campaigns: the words of the record and « Try again », which reads both again.
  await page.reload();
  await expect(page.getByText(en.record.unavailable)).toBeVisible();
  await page.getByRole("button", { name: en.record.retry }).click();
  const waitPrefix = en.record.rateLimitedWait.split(" {seconds")[0];
  await expect(page.getByText(`${waitPrefix} 9 seconds.`)).toBeVisible();
  await page.getByRole("button", { name: en.record.retry }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Atelier Seve" }),
  ).toBeVisible();
  expect(records).toBe(4);

  // Without a badge: neither in the head nor in the glance; without a logo: the initials, named by the brand.
  await expect(page.locator('[data-key-figure="verified"]')).toHaveCount(0);
  await expect(page.locator("[data-brand-hero]")).not.toContainText(
    enBrandProfile.badge.label.split(" {date}")[0] ?? "",
  );
  await expect(page.getByRole("img", { name: "Atelier Seve" })).toBeVisible();
  // One campaign: the singular (ICU); no fact, no presentation, no group: their sections are absent.
  await expect(aside).toContainText("1 open campaign");
  await expect(page.locator("[data-mobile-action-bar]")).toBeHidden();
  await expect(page.locator('[data-brand-page-section="facts"]')).toHaveCount(
    0,
  );
  await expect(page.locator("[data-brand-page-presentation]")).toHaveCount(0);
  await expect(page.locator("[data-brand-page-looking]")).toHaveCount(0);
  await expect(page.locator("[data-brand-page-campaigns] li")).toHaveCount(1);
  await expect(page.locator("[data-brand-page-end]")).toBeHidden();
  await expectNoAxeViolation(page, "brand page, EN 1 440", { wcag22: true });

  // The campaigns refused as unknown: the one page « no longer open » (E05b.1-CA14).
  await page.reload();
  await expect(
    page.getByRole("heading", { level: 1, name: en.record.gone.title }),
  ).toBeVisible();
  await expect(page.getByText(en.record.gone.text)).toBeVisible();
  expect(brandCampaignReads).toBe(5);

  // The record refused as unknown: the same page, and the campaigns of the brand are not asked (S §4, E05b.1-CA14).
  recordRefused = true;
  await page.reload();
  await expect(
    page.getByRole("heading", { level: 1, name: en.record.gone.title }),
  ).toBeVisible();
  await expect(page.getByText(en.record.gone.text)).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(records).toBe(6);
  expect(brandCampaignReads, "no read of the campaigns of the brand").toBe(5);
});

test("RUG-fix-1: words with no space in the title, the brief and the brand wrap on the feed and the record at 375 px, in French then in English, the whole word kept (jalons/rug, J1)", async ({
  page,
}) => {
  const tag = runTag("W");
  const words = {
    title: longWord(tag, "titre"),
    brief: longWord(tag, "brief"),
    brand: longWord(tag, "marque"),
    presentation: longWord(tag, "presentation"),
  };
  const agent = await seedColleague("agent", "Carla");
  const brand = await brandAccount(page, {
    name: tag,
    ownerAgentId: agent.accountId,
  });
  ownBrand(brand.accountId);
  await withSql(async (sql) => {
    await sql`
      update profiles.advertiser_profiles
         set legal_name = ${words.brand},
             presentation = ${`Nous aimons ${words.presentation} et les marques qui durent.`}
       where account_id = ${brand.accountId}`;
  });
  const brief = completeCampaignBody("").brief as string;
  const id = await seedCampaignInState(page, {
    title: `Offre ${words.title}`,
    state: "published",
    decider: agent.accountId,
    overrides: { brief: `Le mot ${words.brief} ouvre ce brief. ${brief}` },
  });

  await signInAsCreator(page, "fr");
  await page.setViewportSize({ width: 375, height: 900 });
  for (const language of ["fr", "en"] as const) {
    const label = `${language} 375`;

    // The card of the feed: the title and the lines of meta wrap in the card. Replaced assertion (D131, founder test
    // 2026-12-26, the mockup's `.pc__brand`): the brand holds one line, cut by an ellipsis, its whole name read and shown
    // on hover (was: wrapping whole).
    await open(page, language === "fr" ? "/fr/campagnes" : "/en/campaigns");
    const card = page
      .locator("[data-feed-card]")
      .filter({ hasText: words.title });
    await expect(card).toBeVisible();
    await expect(card).toContainText(words.brand);
    const cardBrand = card.locator("[data-feed-brand]");
    await expect(cardBrand).toHaveAttribute("title", words.brand);
    await expect(cardBrand).toHaveCSS("text-overflow", "ellipsis");
    await expect(cardBrand).toHaveCSS("white-space", "nowrap");
    expect
      .soft(
        await overflowsOf(page, {
          "feed card": "[data-feed-card]",
          "feed title": "[data-feed-card] h2",
          "feed meta": "[data-feed-card] [data-feed-meta]",
        }),
        `the feed, ${label}`,
      )
      .toEqual([]);
    await open(
      page,
      `/${language}/${language === "fr" ? "campagnes" : "campaigns"}/${id}`,
    );

    // The record: the head of the brand, the title, the presentation and the brief wrap; none of them is cut.
    const record = page.locator("[data-campaign-record]");
    await expect(
      page.getByRole("heading", { level: 1, name: `Offre ${words.title}` }),
    ).toBeVisible();
    await expect(record.locator("[data-read-brand]")).toContainText(
      words.brand,
    );
    await expect(record.locator('[data-field="presentation"]')).toContainText(
      words.presentation,
    );
    await expect(record.locator('[data-field="brief"]')).toContainText(
      words.brief,
    );
    expect
      .soft(
        await overflowsOf(page, {
          "record title": "main h1",
          "record brand name": "[data-read-brand] p:first-child",
          "record presentation": '[data-field="presentation"]',
          "record brief": "[data-record-brief]",
        }),
        `the record, ${label}`,
      )
      .toEqual([]);
  }
});

/** The pictures of a gallery as its carousel holds them (the DOM of both layouts is there at any width). */
async function galleryOf(
  scope: Locator,
): Promise<{ alts: string[]; sources: string[] }> {
  const pictures = scope.locator(
    "[data-gallery-carousel] [data-gallery-visual] img",
  );
  return {
    alts: await pictures.evaluateAll((images) =>
      images.map((image) => (image as HTMLImageElement).alt),
    ),
    sources: await pictures.evaluateAll((images) =>
      images.map((image) => (image as HTMLImageElement).src),
    ),
  };
}

/** Every picture of the page that matches has been decoded (a `data:` source that came, never a broken image). */
async function expectDrawn(pictures: Locator, count: number): Promise<void> {
  await expect(pictures).toHaveCount(count);
  await expect
    .poll(() =>
      pictures.evaluateAll((images) =>
        images.every(
          (image) =>
            (image as HTMLImageElement).complete &&
            (image as HTMLImageElement).naturalWidth > 0,
        ),
      ),
    )
    .toBe(true);
}

test("RUG-fix-12: the photos of a campaign in the preview of the brand, on the record and on the card of the feed of the creator, in French at 375 px then in English at 1 440 px, the same for the preview and the record, none read twice, a campaign without a photo unchanged (D99, RG102, RUG-T7)", async ({
  page,
}) => {
  const tag = runTag("G");
  const agent = await seedColleague("agent", "Gaelle");
  const brand = await brandAccount(page, {
    name: tag,
    ownerAgentId: agent.accountId,
  });
  ownBrand(brand.accountId);
  const titles = { photos: `Avec photos ${tag}`, plain: `Sans photo ${tag}` };
  const ids = {
    photos: await seedCampaignInState(page, {
      title: titles.photos,
      state: "published",
      decider: agent.accountId,
      photos: 2,
    }),
    plain: await seedCampaignInState(page, {
      title: titles.plain,
      state: "published",
      decider: agent.accountId,
    }),
    draft: await seedCampaignInState(page, {
      title: `Brouillon ${tag}`,
      state: "draft",
      decider: agent.accountId,
      photos: 1,
    }),
  };
  const filled = await page.request.patch(`/api/v1/me/campaigns/${ids.draft}`, {
    data: completeCampaignBody(`Brouillon ${tag}`),
    headers: { origin: WEB_ORIGIN, "sec-fetch-site": "same-origin" },
  });
  expect(filled.status(), await filled.text()).toBe(200);

  // E07.6: the first photo of the creator view heads the card of the review, and its preview carries the gallery;
  // RUG-fix-14 (founder, 2026-12-09): the review draws the same gallery under the card, the photo read once for both
  // (step 1 alone reads the bytes of the wizard).
  const reviewReads: string[] = [];
  const countReviewRead = (request: { url: () => string }) => {
    const path = new URL(request.url()).pathname;
    if (/\/photos\/[0-9a-f-]{36}\/image$/u.test(path)) {
      reviewReads.push(path);
    }
  };
  page.on("request", countReviewRead);
  await page.setViewportSize({ width: 375, height: 900 });
  await open(page, `/fr/campagnes/${ids.draft}?step=verifier`);
  const reviewCard = page.locator("[data-review-feed-card]");
  await expectDrawn(reviewCard.locator("img[data-feed-photo]"), 1);
  await expect(reviewCard.locator("img[data-feed-photo]")).toHaveAttribute(
    "alt",
    "",
  );
  const reviewPhotos = page.locator("[data-review-photos]");
  await expect(reviewPhotos.locator(":scope > p")).toHaveText(
    frCampaign.photos.title,
  );
  await expectDrawn(reviewPhotos.locator("[data-gallery-carousel] img"), 1);
  expect((await galleryOf(reviewPhotos)).alts).toEqual(["Photo 1 sur 1"]);
  expect(reviewReads).toHaveLength(1);
  page.off("request", countReviewRead);
  await expectNoAxeViolation(page, "campaign review with a photo, fr, 375", {
    wcag22: true,
  });
  await open(page, `/fr/campagnes/${ids.photos}/apercu`);
  const preview = page.locator("[data-creator-preview]");
  await expectDrawn(preview.locator("[data-gallery-carousel] img"), 2);
  const previewGallery = await galleryOf(preview);
  expect(previewGallery.alts).toEqual(["Photo 1 sur 2", "Photo 2 sur 2"]);

  // RUG-fix-14 (founder, 2026-12-09): the brand's own record of the campaign draws the same gallery under its head, each
  // photo read once through the brand's route; the record of a campaign without a photo draws none.
  const brandReads: string[] = [];
  const countBrandRead = (request: { url: () => string }) => {
    const path = new URL(request.url()).pathname;
    if (
      /\/me\/campaigns\/[0-9a-f-]{36}\/photos\/[0-9a-f-]{36}\/image$/u.test(
        path,
      )
    ) {
      brandReads.push(path);
    }
  };
  page.on("request", countBrandRead);
  await open(page, `/fr/campagnes/${ids.photos}`);
  const brandRecord = page.locator("[data-campaign-record-brand]");
  await expectDrawn(brandRecord.locator("[data-gallery-carousel] img"), 2);
  await expect(
    brandRecord.locator("[data-record-section=photos]"),
  ).toBeVisible();
  expect(await galleryOf(brandRecord)).toEqual(previewGallery);
  expect(brandReads).toHaveLength(2);
  expect(new Set(brandReads).size).toBe(2);
  page.off("request", countBrandRead);
  await expectNoAxeViolation(
    page,
    "brand campaign record with photos, fr, 375",
    {
      wcag22: true,
    },
  );
  await open(page, `/fr/campagnes/${ids.plain}`);
  await expect(
    page.getByRole("heading", { level: 1, name: titles.plain }),
  ).toBeVisible();
  await expect(page.locator("[data-media-gallery]")).toHaveCount(0);

  // The creator: the feed card of the campaign with photos heads with its first photo only, the other has none.
  await signInAsCreator(page, "fr");
  await open(page, "/fr/campagnes");
  const withPhotos = page
    .locator("[data-feed-card]")
    .filter({ hasText: titles.photos });
  const without = page
    .locator("[data-feed-card]")
    .filter({ hasText: titles.plain });
  await expect(without).toBeVisible();
  await expectDrawn(withPhotos.locator("img[data-feed-photo]"), 1);
  await expect(withPhotos.locator("img[data-feed-photo]")).toHaveAttribute(
    "alt",
    "",
  );
  // D131 (4): without a photo, the stand-in ground and the brand's logo or initials in front, never a photo.
  await expect(without.locator("img[data-feed-photo]")).toHaveCount(0);
  await expect(without.locator("[data-feed-ground]")).toHaveCount(1);
  await expect(withPhotos.locator("[data-feed-ground]")).toHaveCount(0);
  expect(await withPhotos.innerText()).not.toMatch(/€|EUR/u);

  // The record, at 375 px: the carousel alone, the two photos named by their place, each read once, the same as the
  // preview the brand read (RG102).
  const reads: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (/\/photos\/[0-9a-f-]{36}$/u.test(path)) {
      reads.push(path);
    }
  });
  await open(page, `/fr/campagnes/${ids.photos}`);
  const record = page.locator("[data-campaign-record]");
  await expectDrawn(record.locator("[data-gallery-carousel] img"), 2);
  await expect(record.locator("[data-gallery-carousel]")).toBeVisible();
  await expect(record.locator("[data-gallery-mosaic]")).toBeHidden();
  expect(await galleryOf(record)).toEqual(previewGallery);
  expect(reads).toHaveLength(2);
  expect(new Set(reads).size).toBe(2);
  await expect(
    record.getByRole("region", { name: frCampaign.record.gallery.label }),
  ).toBeVisible();
  expect(await record.innerText()).not.toMatch(/€|EUR/u);
  expect(
    await overflowsOf(page, { "record gallery": "[data-media-gallery]" }),
  ).toEqual([]);
  await expectNoAxeViolation(page, "campaign record with photos, fr, 375", {
    wcag22: true,
  });

  // Without a photo: no gallery on the record.
  await open(page, `/fr/campagnes/${ids.plain}`);
  await expect(
    page.getByRole("heading", { level: 1, name: titles.plain }),
  ).toBeVisible();
  await expect(page.locator("[data-media-gallery]")).toHaveCount(0);

  // English at 1 440 px: the mosaic alone, its button, the dialog by the keyboard and its way back.
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, `/en/campaigns/${ids.photos}`);
  const enRecord = page.locator("[data-campaign-record]");
  await expect(enRecord.locator("[data-gallery-mosaic]")).toBeVisible();
  await expect(enRecord.locator("[data-gallery-carousel]")).toBeHidden();
  await expectDrawn(enRecord.locator("[data-gallery-mosaic] img"), 2);
  expect((await galleryOf(enRecord)).alts).toEqual([
    "Photo 1 of 2",
    "Photo 2 of 2",
  ]);
  await expect(
    enRecord.getByRole("button", { name: "See all 2 photos" }),
  ).toBeVisible();
  const first = enRecord.locator(
    '[data-gallery-mosaic] [data-gallery-visual="0"]',
  );
  await first.focus();
  await page.keyboard.press("Enter");
  const dialog = page.locator('[data-dialog="gallery"]');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("figure")).toHaveCount(2);
  await expect(
    dialog.getByRole("button", { name: enCampaign.record.gallery.close }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(first).toBeFocused();
  await expectNoAxeViolation(page, "campaign record with photos, en, 1440", {
    wcag22: true,
  });
});
