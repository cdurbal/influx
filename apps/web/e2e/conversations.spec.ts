// L4F-S2 follows S1: a thread in its common and private spaces (line 06); L4F-S3 writing (line 07); L4F-S4 the
// information before the first message and « Qui peut lire ? » (line 08).
// L4F-S1 (docs/mvp/12 RG28, RG118, RG135; 17 §2.1, §4.7; 20 §7; D45 to D48, D74, D78; archives/jalons/l4f line 05, modele §1, §8): the
// conversations of both members. A brand with two conversations reads them in the order the API serves (the most recent
// activity of the channels IT sees, first), the unread messages of each of its two spaces in digits, and each link opens
// the space that has news (the private one when both have, « À trois » when only the common one). The creator's own
// private channel and the agent's messages to it change none of the brand's numbers nor its order (RG118). The creator
// reads its own list, in English too, its column holds « Invitations » and « Conversations »; the list reads again by
// itself (P7), and no page shows a way to reach the other party nor an amount (D46, D48, D78). The brand, the creators,
// the agent, the introductions and the messages are written by the base (the reveal and the thread are other journeys).
import { fileURLToPath } from "node:url";
import type { Locator, Page } from "@playwright/test";
import frConversations from "@/locales/fr/conversations.json" with { type: "json" };
import enConversations from "@/locales/en/conversations.json" with { type: "json" };
import { seedMember } from "./support/account";
import { retireInternals, seedColleague } from "./support/backoffice";
import {
  pauseConversation,
  publishSupervisionNotice,
  removeConversationsOf,
  say,
  saySystem,
  seedConversation,
  takeNoteOfSupervisionNotice,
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
const THREAD_FR = frConversations.thread;
const THREAD_EN = enConversations.thread;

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

test("L4F-S2: a thread in its two spaces: the header on screen, the line of supervision, the selector, a system message apart from the bubbles, « lu » in the common space alone, the encart of a pause that points to the aparté, a neutral 404 (12 RG28, RG31, RG53, RG123; 17 §4.7; 20 §7; D46, D112)", async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  const creatorContext = await browser.newContext();
  try {
    const creatorPage = await creatorContext.newPage();
    const brand = await seedMember(page, {
      role: "advertiser",
      language: "fr",
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    accounts.push(brand.accountId);
    const creator = await seedMember(creatorPage, {
      role: "creator",
      language: "fr",
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    accounts.push(creator.accountId);
    await takeNoteOfSupervisionNotice(brand.accountId);
    await takeNoteOfSupervisionNotice(creator.accountId);
    const agent = await seedColleague("agent", "Lina");
    const parties = {
      brand: brand.accountId,
      creator: creator.accountId,
      agent: agent.accountId,
    };
    const thread: SeededConversation = await seedConversation(parties, [
      { author: "agent", channel: "common", seconds: -300 },
      { author: "creator", channel: "common", seconds: -200 },
      { author: "advertiser", channel: "common", seconds: -150 },
      { author: "agent", channel: "advertiser_private", seconds: -100 },
      { author: "advertiser", channel: "advertiser_private", seconds: -90 },
    ]);
    introductions.push(thread.introductionId);
    await saySystem(thread.conversationId, "conversation.opened", -400);

    // the creator reads the common space: its cursor goes to the last message, the brand's own
    await open(
      creatorPage,
      `/fr/mises-en-relation/conversations/${thread.conversationId}`,
    );
    await expect(
      creatorPage.locator("[data-thread-bubble]").first(),
    ).toBeVisible();
    await expect
      .poll(
        async () => {
          const response = await creatorPage.request.get(
            `/api/v1/me/conversations/${thread.conversationId}`,
          );
          const body = (await response.json()) as {
            conversation: { unreadCommon: number };
          };
          return body.conversation.unreadCommon;
        },
        { timeout: 10_000 },
      )
      .toBe(0);

    // the brand opens « À trois »
    await open(
      page,
      `/fr/mises-en-relation/conversations/${thread.conversationId}`,
    );
    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toHaveText(thread.reference);
    // the header holds the reference, the campaign line, the parties, the agent, the date and time of the reveal, and
    // is on screen without scrolling (RG28)
    const facts = page.locator("[data-thread-facts]");
    await expect(facts).toContainText(
      THREAD_FR.header.withOther.split("{")[0] ?? "",
    );
    await expect(facts).toContainText("Lina — INFLUXX");
    await expect(page.locator("[data-thread-revealed]")).toBeVisible();
    for (const locator of [
      title,
      facts,
      page.locator("[data-thread-supervision]"),
    ]) {
      const box = await locator.boundingBox();
      expect(box).not.toBeNull();
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(900);
    }
    // the line of supervision, with its detail of five points
    const banner = page.locator("[data-thread-supervision]");
    await expect(banner).toContainText(THREAD_FR.supervision.text);
    await page.locator("[data-thread-supervision-toggle]").click();
    await expect(page.locator("[data-thread-who='common'] li")).toHaveCount(5);
    await page.locator("[data-thread-who-close]").click();
    await expect(page.locator("[data-thread-who-dialog]")).toBeHidden();

    // the selector: a tablist of two tabs, the unread messages of the aparté in the accessible name
    const tablist = page.getByRole("tablist", { name: THREAD_FR.tabs.label });
    await expect(tablist.getByRole("tab")).toHaveCount(2);
    const common = tablist.getByRole("tab", { name: /^À trois/ });
    await expect(common).toHaveAttribute("aria-selected", "true");
    const aside = tablist.getByRole("tab", {
      name: "INFLUXX · en privé, 1 message non lu",
    });
    await expect(aside).toHaveAttribute("aria-selected", "false");

    // the common space: the system message is no bubble, the agent's bubble is written, the brand's is on the right,
    // « lu » once (the creator read up to it), and no word of an aparté
    const panel = page.locator("[data-thread-space='common']");
    const system = panel.locator("[data-thread-system]");
    await expect(system).toHaveCount(1);
    await expect(system).toContainText(
      `Conversation ouverte · ${thread.reference}`,
    );
    await expect(
      system.locator("xpath=ancestor::*[@data-thread-bubble]"),
    ).toHaveCount(0);
    const agentBubble = panel.locator("[data-thread-bubble='agent']");
    await expect(agentBubble).toContainText("Lina — INFLUXX");
    await expect(agentBubble.locator("[data-thread-role]")).toHaveText(
      THREAD_FR.bubble.roleAgent,
    );
    const mine = panel.locator("[data-thread-bubble='self']");
    await expect(mine).toContainText(THREAD_FR.bubble.self);
    const theirs = panel.locator("[data-thread-bubble='other']");
    await expect(theirs.locator("[data-thread-role]")).toHaveText(
      THREAD_FR.bubble.roleCreator,
    );
    const mineBox = await mine.boundingBox();
    const theirsBox = await theirs.boundingBox();
    expect((mineBox?.x ?? 0) > (theirsBox?.x ?? 0)).toBe(true);
    await expect(panel.locator("[data-thread-read]")).toHaveCount(1);
    await expect(mine.locator("[data-thread-read]")).toHaveText(
      THREAD_FR.bubble.read,
    );
    expect(await panel.innerText()).not.toMatch(/priv|aparté/i);
    expect(await panel.innerText()).not.toContain("@");

    // the other party's sheet: its revealed layers, never a way to reach them
    await page.locator("[data-thread-sheet-toggle]").click();
    const sheet = page.locator("[data-thread-sheet]");
    await expect(sheet).toBeVisible();
    await expect(sheet.locator("[data-thread-sheet-name]")).toBeVisible();
    expect(await sheet.innerText()).not.toContain("@");
    await expect(sheet).toContainText(THREAD_FR.sheet.noContact);
    await page.locator("[data-thread-sheet-toggle]").click();
    await expectNoAxeViolation(page, "L4F-S2: a thread, the common space");

    // the aparté: the address follows, the banner names the agent, no accusé, nothing of the creator's own aparté
    await aside.click();
    await expect(aside).toHaveAttribute("aria-selected", "true");
    await expect(page).toHaveURL(
      new RegExp(`/conversations/${thread.conversationId}/prive$`),
    );
    const privateBanner = page.locator("[data-thread-private-banner]");
    await expect(privateBanner).toContainText("Lina — INFLUXX");
    await expect(privateBanner).toContainText(
      THREAD_FR.privateBanner.text.split("{")[0] ?? "",
    );
    const privatePanel = page.locator("[data-thread-space='private']");
    await expect(privatePanel.locator("[data-thread-bubble]")).toHaveCount(2);
    await expect(privatePanel.locator("[data-thread-read]")).toHaveCount(0);
    await page.locator("[data-thread-who-toggle]").click();
    await expect(page.locator("[data-thread-who='private'] li")).toHaveCount(4);
    await page.locator("[data-thread-who-close]").click();
    expect(await privatePanel.innerText()).not.toMatch(
      /seuls vous|confidenti|secret|strictement privé/i,
    );
    await expectNoAxeViolation(page, "L4F-S2: a thread, the private space");

    // the creator on a phone, 375 × 667 (L4FU-B1, RG28): the header with its five elements, the selector, the field and the
    // button of sending are all in the window, the page does not scroll, only the messages do
    await creatorPage.setViewportSize({ width: 375, height: 667 });
    await open(
      creatorPage,
      `/fr/mises-en-relation/conversations/${thread.conversationId}`,
    );
    const phoneField = creatorPage.locator("[data-thread-field='common']");
    await expect(phoneField).toBeVisible();
    const inWindow = async (locator: Locator) => {
      const box = await locator.boundingBox();
      expect(box).not.toBeNull();
      expect(box?.y ?? -1).toBeGreaterThanOrEqual(0);
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(667);
    };
    const phoneProof = async (space: "common" | "private") => {
      for (const locator of [
        creatorPage.getByRole("heading", { level: 1 }),
        creatorPage.locator("[data-thread-header]"),
        creatorPage.getByRole("tablist", { name: THREAD_FR.tabs.label }),
        creatorPage.locator(`[data-thread-field='${space}']`),
        creatorPage.locator(`[data-thread-send='${space}']`),
      ]) {
        await inWindow(locator);
      }
      expect(
        await creatorPage.evaluate(
          () => document.documentElement.scrollHeight <= window.innerHeight,
        ),
      ).toBe(true);
    };
    const phoneHeader = creatorPage.locator("[data-thread-header]");
    for (const element of [
      "[data-thread-parties]",
      "[data-thread-agent]",
      "[data-thread-revealed]",
    ]) {
      await expect(phoneHeader.locator(element)).toBeVisible();
    }
    await expect(creatorPage.getByRole("heading", { level: 1 })).toHaveText(
      thread.reference,
    );
    await phoneProof("common");
    await creatorPage.getByRole("tab", { name: /^INFLUXX · en privé/ }).click();
    await phoneProof("private");
    await creatorPage.getByRole("tab", { name: /^À trois/ }).click();

    // a pause: « À trois » closes with an encart that points to the aparté, which stays open; the creator who was
    // writing hears it, the encart takes the focus and shows the draft that is kept (L4FU-J1)
    await phoneField.fill("Un brouillon écrit pendant la pause");
    await pauseConversation(thread.conversationId, agent.accountId);
    await creatorPage.locator("[data-thread-send='common']").click();
    const phoneEncart = creatorPage.locator("[data-thread-encart='paused']");
    await expect(phoneEncart).toBeVisible();
    await expect(phoneEncart).toHaveAttribute("role", "status");
    await expect(creatorPage.locator("[data-thread-encart-box]")).toBeFocused();
    await expect(creatorPage.locator("[data-thread-encart-draft]")).toHaveValue(
      "Un brouillon écrit pendant la pause",
    );
    await expect(creatorPage.locator("[data-thread-encart-box]")).toContainText(
      THREAD_FR.encart.draftKept,
    );
    await open(
      page,
      `/fr/mises-en-relation/conversations/${thread.conversationId}`,
    );
    const encart = page.locator("[data-thread-encart='paused']");
    await expect(encart).toContainText(THREAD_FR.encart.pausedCommon);
    await page.locator("[data-thread-encart-private]").click();
    await expect(
      page.getByRole("tab", { name: /^INFLUXX · en privé/ }),
    ).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("[data-thread-encart]")).toHaveCount(0);

    // English, under its own address
    await open(
      page,
      `/en/introductions/conversations/${thread.conversationId}`,
    );
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      thread.reference,
    );
    await expect(page.locator("[data-thread-supervision]")).toContainText(
      THREAD_EN.supervision.text,
    );
    await expect(page.locator("[data-thread-encart='paused']")).toContainText(
      THREAD_EN.encart.pausedCommon,
    );

    // a thread that is not there: the same neutral page, whatever the reason (RG34)
    await open(
      page,
      "/fr/mises-en-relation/conversations/8f6c2d1a-3b4e-4c5d-9e0f-1a2b3c4d5e6f",
    );
    await expect(page.locator("[data-thread-missing]")).toBeVisible();
    await expect(page.locator("[data-thread-missing]")).toContainText(
      THREAD_FR.missing.title,
    );
    await expect(page.locator("[data-thread-bubble]")).toHaveCount(0);
  } finally {
    await creatorContext.close();
  }
});

const SEND_PATH = /\/api\/v1\/me\/conversations\/[^/]+\/messages(\?.*)?$/;

test("L4F-S3: writing by channel: the audience and the button name the space, the draft stays in its space, a failure keeps the text and sends it again with the same key, a 409 and a 429 each have their sentence, emojis are text, offline suspends the send, and nothing of the aparté reaches the other party (12 RG35, RG37, RG39, RG40, RG121; 20 §7.2; D37, D46)", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 1000 });
  const creatorContext = await browser.newContext();
  try {
    const creatorPage = await creatorContext.newPage();
    const brand = await seedMember(page, {
      role: "advertiser",
      language: "fr",
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    accounts.push(brand.accountId);
    const creator = await seedMember(creatorPage, {
      role: "creator",
      language: "fr",
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    accounts.push(creator.accountId);
    await takeNoteOfSupervisionNotice(brand.accountId);
    await takeNoteOfSupervisionNotice(creator.accountId);
    const agent = await seedColleague("agent", "Lina");
    const thread = await seedConversation(
      {
        brand: brand.accountId,
        creator: creator.accountId,
        agent: agent.accountId,
      },
      [
        { author: "agent", channel: "common", seconds: -300 },
        { author: "creator", channel: "common", seconds: -200 },
      ],
    );
    introductions.push(thread.introductionId);
    const COMPOSER = THREAD_FR.composer;

    await open(
      page,
      `/fr/mises-en-relation/conversations/${thread.conversationId}`,
    );
    const commonField = page.locator("[data-thread-field='common']");
    const commonSend = page.locator("[data-thread-send='common']");
    await expect(commonField).toBeVisible();

    // « À trois »: the audience names the readers, tied to the field; the button is « Envoyer »; the only document button is « Ajouter un document » (L4I)
    const audience = page.locator("[data-thread-audience='common']");
    await expect(audience).toContainText("Lina — INFLUXX");
    await expect(audience).toContainText(
      COMPOSER.audience.common.split("{")[0] ?? "",
    );
    const audienceId = await audience.getAttribute("id");
    expect(await commonField.getAttribute("aria-describedby")).toContain(
      audienceId ?? "none",
    );
    await expect(
      page.getByRole("button", { name: COMPOSER.send.common, exact: true }),
    ).toBeVisible();
    await expect(commonSend).toHaveAttribute("aria-disabled", "true");
    // L4I: a single way to join a document, the button of the menu, and no other word of attachment
    await expect(
      page.getByRole("button", { name: THREAD_FR.documents.add, exact: true }),
    ).toHaveCount(1);
    await expect(
      page.getByRole("button", { name: /fichier|pièce jointe/i }),
    ).toHaveCount(0);

    // the counter, and the limit
    await commonField.fill("a");
    await expect(page.locator("[data-thread-counter]")).toHaveText(
      /^1\s\/\s10\s000\scaractères$/,
    );
    await commonField.fill("b".repeat(10_005));
    await expect(page.locator("[data-thread-counter]")).toHaveText(
      /^10\s000\s\/\s10\s000\scaractères$/,
    );

    // a draft in « À trois », then the aparté: its own field, empty, the frame of 2 px, the button naming the exception
    await commonField.fill("Brouillon pour les trois");
    const privateTab = page.getByRole("tab", { name: /^INFLUXX · en privé/ });
    await privateTab.click();
    const privateField = page.locator("[data-thread-field='private']");
    await expect(privateField).toHaveValue("");
    await expect(page.locator("[data-thread-send='private']")).toContainText(
      COMPOSER.send.private,
    );
    await expect(
      page.locator("[data-thread-audience='private']"),
    ).toContainText("Lina — INFLUXX");
    await expect(
      page.locator("[data-thread-audience='private']"),
    ).toContainText("ne le verra pas");
    expect(
      await privateField.evaluate(
        (node) => getComputedStyle(node).borderTopWidth,
      ),
    ).toBe("2px");
    await expect(page.locator("[data-announcer]")).toContainText(
      "Vous écrivez maintenant à",
    );
    // the draft is flagged on the tab where it lives
    await expect(page.locator("[data-thread-draft='common']")).toHaveText(
      THREAD_FR.tabs.draft,
    );
    await expect(page.locator("[data-thread-draft='private']")).toHaveCount(0);
    await expectNoAxeViolation(page, "L4F-S3: a thread, the writing zone");

    await privateField.fill("Mon budget maximum est de 900 EUR");
    await page.getByRole("tab", { name: /^À trois/ }).click();
    await expect(commonField).toHaveValue("Brouillon pour les trois");

    // a failure: not sent, the text intact, « Réessayer »; the same key goes again, once
    const keys: string[] = [];
    let attempts = 0;
    await page.route(SEND_PATH, async (route) => {
      if (route.request().method() !== "POST") {
        await route.continue();
        return;
      }
      const sent = route.request().postDataJSON() as {
        channel: string;
        idempotencyKey: string;
      };
      keys.push(`${sent.channel}:${sent.idempotencyKey}`);
      attempts += 1;
      if (attempts === 1) {
        await route.abort();
        return;
      }
      await route.continue();
    });
    await commonSend.click();
    const failed = page.locator("[data-thread-failed]");
    await expect(failed).toContainText(COMPOSER.notSent);
    await expect(commonField).toHaveValue("Brouillon pour les trois");
    await page.locator("[data-thread-retry]").click();
    const mine = page
      .locator("[data-thread-space='common'] [data-thread-bubble='self']")
      .filter({ hasText: "Brouillon pour les trois" });
    await expect(mine).toHaveCount(1);
    await expect(commonField).toHaveValue("");
    await expect(failed).toHaveCount(0);
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
    expect(keys[0]?.startsWith("common:")).toBe(true);
    await page.unroute(SEND_PATH);

    // a ceiling and a state that forbids writing: a sentence each, the text kept
    await commonField.fill("Encore un message");
    await page.route(SEND_PATH, async (route) => {
      if (route.request().method() !== "POST") {
        await route.continue();
        return;
      }
      await route.fulfill({
        status: 429,
        headers: { "retry-after": "7", "content-type": "application/json" },
        body: JSON.stringify({
          error: {
            code: "rate_limited",
            message: "Too many requests",
            details: [],
          },
        }),
      });
    });
    await commonSend.click();
    await expect(failed).toContainText("Patientez 7 secondes");
    await expect(commonField).toHaveValue("Encore un message");
    await page.unroute(SEND_PATH);
    await page.route(SEND_PATH, async (route) => {
      if (route.request().method() !== "POST") {
        await route.continue();
        return;
      }
      await route.fulfill({
        status: 409,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          error: {
            code: "conflict",
            message: "Conflict",
            details: [{ path: "id", issue: "conversation_paused" }],
          },
        }),
      });
    });
    await page.locator("[data-thread-retry]").click();
    await expect(failed).toContainText(COMPOSER.refused.conversation_paused);
    await expect(page.locator("[data-thread-retry]")).toHaveCount(0);
    await expect(commonField).toHaveValue("Encore un message");
    await page.unroute(SEND_PATH);

    // an emoji is text, kept in the body and counted as one character
    await commonField.fill("Merci 👍");
    await expect(page.locator("[data-thread-counter]")).toHaveText(
      /^7\s\/\s10\s000\scaractères$/,
    );
    await commonSend.click();
    await expect(
      page
        .locator("[data-thread-space='common'] [data-thread-bubble='self']")
        .filter({ hasText: "Merci 👍" }),
    ).toHaveCount(1);

    // offline: the send is suspended and explained, the text is kept, the send is manual on the way back
    await commonField.fill("Écrit hors ligne");
    await page.context().setOffline(true);
    await expect(page.locator("[data-thread-offline]")).toBeVisible();
    await expect(commonSend).toHaveAttribute("aria-disabled", "true");
    await expect(page.locator("[data-thread-reason]")).toContainText(
      COMPOSER.offline,
    );
    await commonSend.click({ force: true });
    await expect(commonField).toHaveValue("Écrit hors ligne");
    await page.context().setOffline(false);
    await expect(page.locator("[data-thread-offline]")).toHaveCount(0);
    await expect(commonSend).not.toHaveAttribute("aria-disabled", "true");
    await commonField.fill("");

    // the aparté: sent in its channel, shown in its space only, the other party reads nothing of it
    await privateTab.click();
    await expect(privateField).toHaveValue("Mon budget maximum est de 900 EUR");
    await page.locator("[data-thread-send='private']").click();
    await expect(
      page
        .locator("[data-thread-space='private'] [data-thread-bubble='self']")
        .filter({ hasText: "Mon budget maximum est de 900 EUR" }),
    ).toHaveCount(1);
    await expect(privateField).toHaveValue("");
    const commonRead = await page.request.get(
      `/api/v1/me/conversations/${thread.conversationId}/messages?channel=common`,
    );
    expect(JSON.stringify(await commonRead.json())).not.toContain("900 EUR");
    await open(
      creatorPage,
      `/fr/mises-en-relation/conversations/${thread.conversationId}`,
    );
    await expect(
      creatorPage
        .locator("[data-thread-space='common'] [data-thread-bubble='self']")
        .or(creatorPage.locator("[data-thread-bubble='other']"))
        .filter({ hasText: "Merci 👍" }),
    ).toHaveCount(1);
    expect(await creatorPage.locator("body").innerText()).not.toContain(
      "900 EUR",
    );
    await expect(
      creatorPage.locator("[data-thread-unread='private']"),
    ).toHaveCount(0);
    expect(await creatorPage.locator("body").innerText()).not.toMatch(
      /Mon budget|priv[ée] de la marque/i,
    );

    // a pause closes the common writing zone and leaves the aparté's
    await pauseConversation(thread.conversationId, agent.accountId);
    await open(
      page,
      `/fr/mises-en-relation/conversations/${thread.conversationId}`,
    );
    await expect(page.locator("[data-thread-encart='paused']")).toBeVisible();
    await expect(page.locator("[data-thread-composer]")).toHaveCount(0);
    await page.locator("[data-thread-encart-private]").click();
    await expect(
      page.locator("[data-thread-composer='private']"),
    ).toBeVisible();
    await expect(page.locator("[data-thread-send='private']")).toContainText(
      COMPOSER.send.private,
    );
  } finally {
    await creatorContext.close();
  }
});

const NOTICE_PATH = "/api/v1/me/supervision-notice";
const FORBIDDEN_WORDS =
  /peut écrire|can write|seuls vous|only you|confidenti|secret|strictement privé|preuve légale|horodatage certifié|valeur probante|legal proof|probative/i;

function noticeText(locale: string, count = 7): string {
  const points = Array.from(
    { length: count },
    (_, index) =>
      `${index + 1}. Point ${index + 1} of the L4F-S4 notice (${locale}).`,
  );
  return `# L4F-S4 notice ${locale}\n\n${points.join("\n")}\n`;
}

test("L4F-S4: the information before the first message: the points as the API serves them, a single « J'ai compris » with no checkbox and no way out, once per account and per version, in the reader's language; « Qui peut lire ? » speaks of the supervision and of the readers of the space, never of the other party's aparté (12 RG102 to RG105, RG141, RG142; 17 §4.7; D112)", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 1000 });
  const creatorContext = await browser.newContext();
  const secondContext = await browser.newContext();
  let withdraw: (() => Promise<void>) | null = null;
  try {
    const creatorPage = await creatorContext.newPage();
    const brand = await seedMember(page, {
      role: "advertiser",
      language: "fr",
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    accounts.push(brand.accountId);
    const creator = await seedMember(creatorPage, {
      role: "creator",
      language: "en",
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    accounts.push(creator.accountId);
    const second = await seedMember(await secondContext.newPage(), {
      role: "creator",
      language: "fr",
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    accounts.push(second.accountId);
    const agent = await seedColleague("agent", "Lina");
    const parties = { creator: creator.accountId, agent: agent.accountId };
    const first = await seedConversation(
      { brand: brand.accountId, ...parties },
      [{ author: "agent", channel: "common", seconds: -300 }],
    );
    introductions.push(first.introductionId);
    const another = await seedConversation(
      {
        brand: brand.accountId,
        creator: second.accountId,
        agent: agent.accountId,
      },
      [{ author: "agent", channel: "common", seconds: -200 }],
    );
    introductions.push(another.introductionId);
    withdraw = await publishSupervisionNotice(
      `l4f-s4-${Date.now().toString(36)}`,
      { fr: noticeText("fr"), en: noticeText("en") },
    );

    // the brand, first thread: the screen, with the 7 points of the version served, in order
    await open(
      page,
      `/fr/mises-en-relation/conversations/${first.conversationId}`,
    );
    const screen = page.locator("[data-supervision-notice]");
    await expect(screen).toBeVisible();
    await expect(screen.getByRole("heading", { level: 2 })).toHaveText(
      "L4F-S4 notice fr",
    );
    const items = screen.locator("li");
    await expect(items).toHaveCount(7);
    await expect(items.first()).toHaveText(
      "Point 1 of the L4F-S4 notice (fr).",
    );
    await expect(items.last()).toHaveText("Point 7 of the L4F-S4 notice (fr).");
    // not a consent: no box, no refusal, a single button, no way to close it unread
    await expect(screen.locator("input")).toHaveCount(0);
    await expect(screen.getByRole("button")).toHaveCount(1);
    await expect(screen.getByRole("button")).toContainText(
      frConversations.notice.acknowledge,
    );
    await page.keyboard.press("Escape");
    await expect(screen).toBeVisible();
    expect(await screen.innerText()).not.toMatch(FORBIDDEN_WORDS);
    await expectNoAxeViolation(page, "L4F-S4: the information, open");

    // « J'ai compris »: the screen goes, the answer is « nothing due »
    await screen.getByRole("button").click();
    await expect(screen).toBeHidden();
    const served = await page.request.get(NOTICE_PATH);
    expect((await served.json()) as { required: boolean }).toMatchObject({
      required: false,
    });

    // once per account: neither again on this thread, nor on the brand's other one
    await open(
      page,
      `/fr/mises-en-relation/conversations/${first.conversationId}`,
    );
    await expect(page.locator("[data-thread-field='common']")).toBeVisible();
    await expect(screen).toBeHidden();
    await open(
      page,
      `/fr/mises-en-relation/conversations/${another.conversationId}`,
    );
    await expect(page.locator("[data-thread-field='common']")).toBeVisible();
    await expect(screen).toBeHidden();

    // « Qui peut lire ? »: the supervision in « À trois », the readers of the space in the aparté
    await page.locator("[data-thread-supervision-toggle]").click();
    const who = page.locator("[data-thread-who]");
    await expect(who.locator("li")).toHaveCount(5);
    const commonWho = await page
      .locator("[data-thread-who-dialog]")
      .innerText();
    expect(commonWho).not.toMatch(FORBIDDEN_WORDS);
    await expectNoAxeViolation(page, "L4F-S4: who can read, common space");
    await page.locator("[data-thread-who-close]").click();
    await page.getByRole("tab", { name: /^INFLUXX · en privé/ }).click();
    await page.locator("[data-thread-who-toggle]").click();
    await expect(who.locator("li")).toHaveCount(4);
    const privateWho = await page
      .locator("[data-thread-who-dialog]")
      .innerText();
    expect(privateWho).not.toMatch(FORBIDDEN_WORDS);
    expect(privateWho).toContain("rapporte jamais");
    await page.locator("[data-thread-who-close]").click();

    // the creator, in English: its own account, its own notice, in its language
    await open(
      creatorPage,
      `/en/introductions/conversations/${first.conversationId}`,
    );
    const creatorScreen = creatorPage.locator("[data-supervision-notice]");
    await expect(creatorScreen).toBeVisible();
    await expect(creatorScreen.locator("li").first()).toHaveText(
      "Point 1 of the L4F-S4 notice (en).",
    );
    await expect(creatorScreen.getByRole("button")).toContainText(
      enConversations.notice.acknowledge,
    );
    await creatorScreen.getByRole("button").click();
    await expect(creatorScreen).toBeHidden();
  } finally {
    await withdraw?.();
    await creatorContext.close();
    await secondContext.close();
  }
});

const DOCUMENT_FIXTURE = fileURLToPath(
  new URL("../../api/tests/fixtures/logo-geotagged.jpg", import.meta.url),
);

test("L4I-T5: joining a document: the menu says the sentence of its channel, a PDF is refused by name with the choice kept, the image chosen is shown without its file name, the deposit makes a card « en cours de contrôle » seen by its depositor alone, the panel lists it, the image opens in large and downloads as <label>-<date>.webp, an aparté document is readable at once (12 RG65, RG66, RG72 to RG75; 17 §4.8; D46)", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 1000 });
  const creatorContext = await browser.newContext();
  try {
    const creatorPage = await creatorContext.newPage();
    const brand = await seedMember(page, {
      role: "advertiser",
      language: "fr",
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    accounts.push(brand.accountId);
    const creator = await seedMember(creatorPage, {
      role: "creator",
      language: "fr",
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    accounts.push(creator.accountId);
    await takeNoteOfSupervisionNotice(brand.accountId);
    await takeNoteOfSupervisionNotice(creator.accountId);
    const agent = await seedColleague("agent", "Lina");
    const thread = await seedConversation(
      {
        brand: brand.accountId,
        creator: creator.accountId,
        agent: agent.accountId,
      },
      [{ author: "agent", channel: "common", seconds: -300 }],
    );
    introductions.push(thread.introductionId);
    const DOCUMENTS = THREAD_FR.documents;
    const url = `/fr/mises-en-relation/conversations/${thread.conversationId}`;

    await open(page, url);
    await expect(page.locator("[data-thread-field='common']")).toBeVisible();

    // the panel of context says it when nothing is shared
    await page.locator("[data-thread-sheet-toggle]").click();
    await expect(page.locator("[data-thread-documents-empty]")).toHaveText(
      DOCUMENTS.panel.empty,
    );
    await page.locator("[data-thread-sheet-toggle]").click();

    // the menu: the sentence of the channel, a PDF refused by its type with the label kept
    await page.locator("[data-thread-document-add='common']").click();
    const menu = page.locator("[data-thread-document-menu='common']");
    await expect(menu).toBeVisible();
    await expect(menu.locator("[data-thread-document-phrase]")).toHaveText(
      DOCUMENTS.phrase.common,
    );
    await menu.getByLabel(DOCUMENTS.menu.label).selectOption("moodboard");
    await menu.locator("[data-thread-document-input]").setInputFiles({
      name: "contrat-signe.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4 not an image"),
    });
    await expect(menu.getByRole("alert")).toContainText(
      DOCUMENTS.failure.type.split(".")[0] ?? "",
    );
    await expect(menu.getByLabel(DOCUMENTS.menu.label)).toHaveValue(
      "moodboard",
    );
    // without an image, the menu says what is missing
    await menu.locator("[data-thread-document-menu-confirm]").click();
    await expect(menu.getByRole("alert")).toContainText(
      DOCUMENTS.menu.missingImage,
    );

    // an image: shown above the field as a preview, by its label, never by its file name
    await menu
      .locator("[data-thread-document-input]")
      .setInputFiles(DOCUMENT_FIXTURE);
    await menu.locator("[data-thread-document-menu-confirm]").click();
    await expect(menu).toBeHidden();
    const preview = page.locator("[data-thread-document-draft='common']");
    await expect(preview).toBeVisible();
    await expect(preview.locator("[data-thread-document-title]")).toHaveText(
      DOCUMENTS.label.moodboard,
    );
    await expect(page.getByText("logo-geotagged")).toHaveCount(0);
    await expect(page.getByText("contrat-signe")).toHaveCount(0);
    await expectNoAxeViolation(page, "L4I-T5: the document joined");

    // the deposit: a card « en cours de contrôle » for its depositor, the preview gone
    await preview.locator("[data-thread-document-deposit]").click();
    const card = page.locator(
      "[data-thread-list] [data-thread-document='pending']",
    );
    await expect(card).toHaveCount(1);
    await expect(card).toContainText(DOCUMENTS.label.moodboard);
    await expect(card).toContainText("En cours de contrôle");
    await expect(preview).toHaveCount(0);
    await expect(page.getByText("logo-geotagged")).toHaveCount(0);
    // the panel lists it
    await page.locator("[data-thread-sheet-toggle]").click();
    await expect(
      page.locator("[data-thread-documents] [data-thread-document='pending']"),
    ).toHaveCount(1);
    await page.locator("[data-thread-sheet-toggle]").click();

    // the image in large, and its download named after its label and its date
    await card.locator("[data-thread-document-open]").click();
    await expect(page.locator("[data-thread-document-image]")).toBeVisible();
    const download = page.waitForEvent("download");
    await page.locator("[data-thread-document-download]").click();
    expect((await download).suggestedFilename()).toMatch(
      /^moodboard-\d{4}-\d{2}-\d{2}\.webp$/,
    );
    await page.locator("[data-thread-document-close]").click();

    // the other party sees nothing of a document held for the check
    await open(creatorPage, url);
    await expect(
      creatorPage.locator("[data-thread-field='common']"),
    ).toBeVisible();
    await expect(creatorPage.locator("[data-thread-document]")).toHaveCount(0);

    // the aparté: its own sentence, a label with its comment, readable by INFLUXX at once
    await page.getByRole("tab", { name: /^INFLUXX · en privé/ }).click();
    await page.locator("[data-thread-document-add='private']").click();
    const privateMenu = page.locator("[data-thread-document-menu='private']");
    await expect(
      privateMenu.locator("[data-thread-document-phrase]"),
    ).toHaveText(DOCUMENTS.phrase.private);
    await privateMenu.getByLabel(DOCUMENTS.menu.label).selectOption("autre");
    await privateMenu.getByLabel(DOCUMENTS.menu.comment).fill("Plan du stand");
    await privateMenu
      .locator("[data-thread-document-input]")
      .setInputFiles(DOCUMENT_FIXTURE);
    await privateMenu.locator("[data-thread-document-menu-confirm]").click();
    await page
      .locator(
        "[data-thread-document-draft='private'] [data-thread-document-deposit]",
      )
      .click();
    const asideCard = page.locator(
      "[data-thread-list] [data-thread-document='available']",
    );
    await expect(asideCard).toHaveCount(1);
    await expect(asideCard).toContainText("Autre : Plan du stand");
    await expect(asideCard).toContainText(DOCUMENTS.readableAtOnce);
    await expectNoAxeViolation(page, "L4I-T5: the documents of a thread");
    expectNoPrice(
      await page.locator("body").innerText(),
      "the documents of a thread",
    );
  } finally {
    await creatorContext.close();
  }
});
