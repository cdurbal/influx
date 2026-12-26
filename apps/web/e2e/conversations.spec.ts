// L4F-S1 (docs/mvp/12 RG28, RG118, RG135; 17 §2.1, §4.7; 20 §7; D45 to D48, D74, D78; jalons/l4f line 05, modele §1, §8): the
// conversations of both members. A brand with two conversations reads them in the order the API serves (the most recent
// activity of the channels IT sees, first), the unread messages of each of its two spaces in digits, and each link opens
// the space that has news (the private one when both have, « À trois » when only the common one). The creator's own
// private channel and the agent's messages to it change none of the brand's numbers nor its order (RG118). The creator
// reads its own list, in English too, its column holds « Invitations » and « Conversations »; the list reads again by
// itself (P7), and no page shows a way to reach the other party nor an amount (D46, D48, D78). The brand, the creators,
// the agent, the introductions and the messages are written by the base (the reveal and the thread are other journeys).
import type { Locator, Page } from "@playwright/test";
import frConversations from "@/locales/fr/conversations.json" with { type: "json" };
import enConversations from "@/locales/en/conversations.json" with { type: "json" };
import { seedMember } from "./support/account";
import { retireInternals, seedColleague } from "./support/backoffice";
import {
  removeConversationsOf,
  say,
  seedConversation,
  type SeededConversation,
} from "./support/conversations";
import { expectNoAxeViolation } from "./support/axe";
import { expect, open, test } from "./support/journey";
import { removeIntroductionsOf } from "./support/introductions";
import { expectNoPrice } from "./support/no-price";

const accounts: string[] = [];
const introductions: string[] = [];

const FR = frConversations.list;
const EN = enConversations.list;

test.afterAll(async () => {
  await removeConversationsOf(introductions);
  await removeIntroductionsOf(accounts);
  await retireInternals();
});

/** The rows of the list as the screen draws them: id, the space the link opens, the numbers. */
async function rowsOf(page: Page) {
  const cards = page.locator("[data-conversation-id]");
  return cards.evaluateAll((nodes) =>
    nodes.map((node) => ({
      id: node.getAttribute("data-conversation-id"),
      opens: node.getAttribute("data-conversation-opens"),
      common: Number(
        node
          .querySelector(
            '[data-conversation-space="common"] [data-conversation-unread]',
          )
          ?.getAttribute("data-conversation-unread"),
      ),
      private: Number(
        node
          .querySelector(
            '[data-conversation-space="private"] [data-conversation-unread]',
          )
          ?.getAttribute("data-conversation-unread"),
      ),
      href: node
        .querySelector("[data-conversation-open]")
        ?.getAttribute("href"),
    })),
  );
}

/** What the API served the page, read the way the page reads it: the numbers the screen must show. */
async function servedBy(page: Page) {
  const response = await page.request.get("/api/v1/me/conversations");
  expect(response.status()).toBe(200);
  const body = (await response.json()) as {
    conversations: {
      conversationId: string;
      unreadCommon: number;
      unreadPrivate: number;
    }[];
  };
  return body.conversations;
}

function textOf(locator: Locator): Promise<string> {
  return locator.innerText();
}

test("L4F-S1: the list of a brand and of a creator, in the API's order, the unread messages of each space in digits, the link opening the space that has news; the other party's aparté changes nothing (12 RG118; D46, D48, D78)", async ({
  page,
  browser,
}) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  const creatorContext = await browser.newContext();
  const otherContext = await browser.newContext();
  try {
    const creatorPage = await creatorContext.newPage();
    await creatorPage.setViewportSize({ width: 1280, height: 900 });
    const brand = await seedMember(page, {
      role: "advertiser",
      language: "fr",
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    accounts.push(brand.accountId);
    const creatorOne = await seedMember(creatorPage, {
      role: "creator",
      language: "fr",
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    accounts.push(creatorOne.accountId);
    const creatorTwo = await seedMember(await otherContext.newPage(), {
      role: "creator",
      language: "fr",
      acceptTerms: true,
      sessions: ["firefox.linux"],
    });
    accounts.push(creatorTwo.accountId);
    const agent = await seedColleague("agent", "Lina");

    const partiesOne = {
      brand: brand.accountId,
      creator: creatorOne.accountId,
      agent: agent.accountId,
    };
    const partiesTwo = { ...partiesOne, creator: creatorTwo.accountId };
    // One: three messages in the common space (the agent twice, the creator once), one agent message in the brand's own
    // private space; then, the most recent of all, the creator and the agent in the CREATOR's private space.
    const one: SeededConversation = await seedConversation(partiesOne, [
      { author: "agent", channel: "common", seconds: -300 },
      { author: "creator", channel: "common", seconds: -200 },
      { author: "agent", channel: "common", seconds: -100 },
      { author: "agent", channel: "advertiser_private", seconds: -50 },
      { author: "creator", channel: "creator_private", seconds: -5 },
      { author: "agent", channel: "creator_private", seconds: -3 },
    ]);
    introductions.push(one.introductionId);
    // Two: one agent message in the common space, more recent than anything the brand sees of One.
    const two: SeededConversation = await seedConversation(partiesTwo, [
      { author: "agent", channel: "common", seconds: -10 },
    ]);
    introductions.push(two.introductionId);

    // the brand, French; the clock of its page is the test's, to read the list again without waiting 30 s (P7)
    await page.clock.install();
    await open(page, "/fr/mises-en-relation/conversations");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      FR.titleBrand,
    );
    const list = page.locator("[data-conversations-list]");
    await expect(list).toBeVisible();
    const served = await servedBy(page);
    const rows = await rowsOf(page);
    // the order of the API, whatever it is: nothing sorted at the front, and the creator's aparté ranks nothing
    expect(rows.map((row) => row.id)).toEqual(
      served.map((row) => row.conversationId),
    );
    expect(rows.map((row) => row.id)).toEqual([
      two.conversationId,
      one.conversationId,
    ]);
    // the numbers are the API's, in digits, per visible space
    for (const row of rows) {
      const found = served.find((item) => item.conversationId === row.id);
      expect(row.common).toBe(found?.unreadCommon);
      expect(row.private).toBe(found?.unreadPrivate);
    }
    const [rowTwo, rowOne] = rows;
    // Two: news in the common space alone, the link opens « À trois »
    expect([rowTwo?.common, rowTwo?.private, rowTwo?.opens]).toEqual([
      1,
      0,
      "common",
    ]);
    expect(rowTwo?.href).toBe(
      `/fr/mises-en-relation/conversations/${two.conversationId}`,
    );
    // One: news in both spaces (the common one: three, the brand's own private one: one), the link opens the private one
    // (Q2); nothing the creator and the agent wrote in the creator's private space is counted nor dates the row
    expect([rowOne?.common, rowOne?.private, rowOne?.opens]).toEqual([
      3,
      1,
      "private",
    ]);
    expect(rowOne?.href).toBe(
      `/fr/mises-en-relation/conversations/${one.conversationId}/prive`,
    );
    const cardOne = page.locator(
      `[data-conversation-id="${one.conversationId}"]`,
    );
    await expect(cardOne.locator("[data-conversation-reference]")).toHaveText(
      one.reference,
    );
    await expect(cardOne.locator("[data-conversation-state]")).toHaveText(
      FR.state.active,
    );
    await expect(cardOne.locator("[data-conversation-open]")).toHaveText(
      FR.open.private,
    );
    const text = await textOf(list);
    expectNoPrice(text, "the list of a brand");
    expect(text).not.toContain("@");
    // the brand's column: its three pages, the conversations among them
    await expect(
      page.getByRole("link", { name: "Conversations" }).first(),
    ).toBeVisible();
    await expectNoAxeViolation(page, "L4F-S1: the list of a brand");

    // P7: the list reads again by itself: a message in Two's common space, and the page is clocked 30 s on
    await say(partiesTwo, two.conversationId, {
      author: "agent",
      channel: "common",
      seconds: -1,
    });
    await page.clock.fastForward(31_000);
    await expect
      .poll(async () => (await rowsOf(page))[0]?.common, { timeout: 10_000 })
      .toBe(2);

    // the creator, French: its own two spaces of One, the private one has news and the common one too
    await open(creatorPage, "/fr/mises-en-relation/conversations");
    await expect(creatorPage.getByRole("heading", { level: 1 })).toHaveText(
      FR.titleCreator,
    );
    await expect(
      creatorPage.locator("[data-conversations-list]"),
    ).toBeVisible();
    const creatorRows = await rowsOf(creatorPage);
    expect(creatorRows.map((row) => row.id)).toEqual([one.conversationId]);
    // the agent's two messages of the common space, and its one of the creator's private space; not the brand's own
    expect([
      creatorRows[0]?.common,
      creatorRows[0]?.private,
      creatorRows[0]?.opens,
    ]).toEqual([2, 1, "private"]);
    expect(creatorRows[0]?.href).toBe(
      `/fr/mises-en-relation/conversations/${one.conversationId}/prive`,
    );
    // « Mes relations »: its invitations and its conversations, no « Demandes »
    await expect(
      creatorPage.getByRole("link", { name: "Conversations" }).first(),
    ).toBeVisible();
    await expect(
      creatorPage.getByRole("link", { name: "Invitations" }).first(),
    ).toBeVisible();
    await expect(
      creatorPage.getByRole("link", { name: "Demandes" }),
    ).toHaveCount(0);

    // English, the creator: the same list under its English address and words
    await open(creatorPage, "/en/introductions/conversations");
    await expect(creatorPage.getByRole("heading", { level: 1 })).toHaveText(
      EN.titleCreator,
    );
    const english = creatorPage.locator(
      `[data-conversation-id="${one.conversationId}"]`,
    );
    await expect(english.locator("[data-conversation-open]")).toHaveText(
      EN.open.private,
    );
    await expect(english.locator("[data-conversation-state]")).toHaveText(
      EN.state.active,
    );
    expect(
      await english.locator("[data-conversation-open]").getAttribute("href"),
    ).toBe(`/en/introductions/conversations/${one.conversationId}/private`);
    expectNoPrice(await textOf(english), "the list of a creator");
  } finally {
    await creatorContext.close();
    await otherContext.close();
  }
});
