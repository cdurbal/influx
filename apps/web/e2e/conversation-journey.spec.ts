// L4F-E1 (docs/mvp/12 RG28, RG53, RG54, RG93 to RG98, RG118, RG123, RG135, RG138, CA59 to CA62, CA69, CA73, CA75;
// 17 §4.7; 20 §7; D46, D48, D78; archives/jalons/l4f line 10): a revealed conversation from the brand's first word to the
// creator's private reply. The brand writes in « À trois », the creator reads it (« lu » on the brand's side); an agent
// writes in the creator's aparté (through the base: no agent screen before L4G), the creator answers « Envoyer en
// privé ». The brand's side: not a message, not a number, not a change of order or state, the raw answers of the API
// comprised; the e-mail queued for the creator is the private one, identifiers only. A pause laid by the base closes
// « À trois » and leaves the aparté open, at 375 px and in English. The introduction and the agent's message are
// written by the base: the reveal and the agent's screen are other journeys (L4D, L4G).
import type { Page } from "@playwright/test";
import enConversations from "@/locales/en/conversations.json" with { type: "json" };
import frConversations from "@/locales/fr/conversations.json" with { type: "json" };
import { seedMember } from "./support/account";
import { retireInternals, seedColleague } from "./support/backoffice";
import {
  bodiesOf,
  notificationsOf,
  pauseConversation,
  removeConversationsOf,
  say,
  seedConversation,
  takeNoteOfSupervisionNotice,
} from "./support/conversations";
import { expectNoAxeViolation } from "./support/axe";
import { removeIntroductionsOf } from "./support/introductions";
import { expect, open, test } from "./support/journey";
import { expectNoPrice } from "./support/no-price";
import { overflowsOf } from "./support/overflow";

const accounts: string[] = [];
const introductions: string[] = [];

const THREAD_FR = frConversations.thread;
const THREAD_EN = enConversations.thread;

test.afterAll(async () => {
  await removeConversationsOf(introductions);
  await removeIntroductionsOf(accounts);
  await retireInternals();
});

/** What the API serves one member about one conversation, as raw text: the list, the thread, both channels' messages. */
async function servedTo(
  page: Page,
  conversationId: string,
  channel: string,
): Promise<string[]> {
  const paths = [
    "/api/v1/me/conversations",
    `/api/v1/me/conversations/${conversationId}`,
    `/api/v1/me/conversations/${conversationId}/messages?channel=common`,
    `/api/v1/me/conversations/${conversationId}/messages?channel=${channel}`,
  ];
  const bodies: string[] = [];
  for (const path of paths) {
    const response = await page.request.get(path);
    expect(response.status()).toBe(200);
    bodies.push(await response.text());
  }
  return bodies;
}

test("L4F-E1: a conversation from the reveal to a private reply: « À trois » written and read (« lu »), an agent's aparté answered « Envoyer en privé », nothing of it on the brand's side (API included), the private e-mail queued without text, a pause closing « À trois » only, at 375 px in English (12 RG53, RG93, RG118, RG123; 17 §4.7; D46, D48, D78)", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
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
    const creator = await seedMember(creatorPage, {
      role: "creator",
      language: "fr",
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    accounts.push(creator.accountId);
    const creatorTwoPage = await otherContext.newPage();
    const creatorTwo = await seedMember(creatorTwoPage, {
      role: "creator",
      language: "fr",
      acceptTerms: true,
      sessions: ["firefox.linux"],
    });
    accounts.push(creatorTwo.accountId);
    await takeNoteOfSupervisionNotice(brand.accountId);
    await takeNoteOfSupervisionNotice(creator.accountId);
    await takeNoteOfSupervisionNotice(creatorTwo.accountId);
    const agent = await seedColleague("agent", "Lina");
    const parties = {
      brand: brand.accountId,
      creator: creator.accountId,
      agent: agent.accountId,
    };

    // CA59: a conversation just revealed, nothing written; a second one for the order of the brand's list
    const first = await seedConversation(parties, []);
    introductions.push(first.introductionId);
    const partiesTwo = { ...parties, creator: creatorTwo.accountId };
    const second = await seedConversation(partiesTwo, [
      { author: "agent", channel: "common", seconds: -600 },
    ]);
    introductions.push(second.introductionId);
    const threadPath = (id: string) =>
      `/fr/mises-en-relation/conversations/${id}`;

    // the brand writes in « À trois »
    await open(page, threadPath(first.conversationId));
    const tablist = page.getByRole("tablist", { name: THREAD_FR.tabs.label });
    await expect(tablist.getByRole("tab")).toHaveCount(2);
    const field = page.locator("[data-thread-field='common']");
    await field.fill("Bonjour, ravis de faire votre connaissance (E1)");
    await page.locator("[data-thread-send='common']").click();
    const sent = page
      .locator("[data-thread-space='common'] [data-thread-bubble='self']")
      .filter({ hasText: "ravis de faire votre connaissance (E1)" });
    await expect(sent).toHaveCount(1);
    await expect(sent.locator("[data-thread-read]")).toHaveCount(0);

    // the creator reads it: its cursor goes to the brand's message
    await open(creatorPage, threadPath(first.conversationId));
    await expect(
      creatorPage
        .locator("[data-thread-space='common'] [data-thread-bubble='other']")
        .filter({ hasText: "ravis de faire votre connaissance (E1)" }),
    ).toHaveCount(1);
    await expect
      .poll(
        async () => {
          const response = await creatorPage.request.get(
            `/api/v1/me/conversations/${first.conversationId}`,
          );
          const body = (await response.json()) as {
            conversation: { unreadCommon: number };
          };
          return body.conversation.unreadCommon;
        },
        { timeout: 10_000 },
      )
      .toBe(0);

    // CA75 in reverse: the brand sees « lu » in « À trois »; no accusé in an aparté
    await open(page, threadPath(first.conversationId));
    await expect(
      page
        .locator("[data-thread-space='common'] [data-thread-bubble='self']")
        .locator("[data-thread-read]"),
    ).toHaveText(THREAD_FR.bubble.read);

    // the other conversation is the more recent for the brand: it heads the list before the creator's aparté speaks
    await say(partiesTwo, second.conversationId, {
      author: "agent",
      channel: "common",
      seconds: 0,
    });
    await expect
      .poll(
        async () => {
          const response = await page.request.get("/api/v1/me/conversations");
          const body = (await response.json()) as {
            conversations: { conversationId: string }[];
          };
          return body.conversations.map((row) => row.conversationId);
        },
        { timeout: 10_000 },
      )
      .toEqual([second.conversationId, first.conversationId]);
    const before = await servedTo(
      page,
      first.conversationId,
      "advertiser_private",
    );

    // an agent writes in the creator's aparté (the door of 0405); the creator reads it and answers « Envoyer en privé »
    await say(parties, first.conversationId, {
      author: "agent",
      channel: "creator_private",
      seconds: 0,
    });
    await open(creatorPage, `${threadPath(first.conversationId)}/prive`);
    const privatePanel = creatorPage.locator("[data-thread-space='private']");
    await expect(
      privatePanel.locator("[data-thread-bubble='agent']"),
    ).toContainText("Lina — INFLUXX");
    const privateField = creatorPage.locator("[data-thread-field='private']");
    await privateField.fill("Merci Lina, voici ma réponse privée (E1)");
    const privateSend = creatorPage.locator("[data-thread-send='private']");
    await expect(privateSend).toContainText(THREAD_FR.composer.send.private);
    await privateSend.click();
    await expect(
      privatePanel
        .locator("[data-thread-bubble='self']")
        .filter({ hasText: "ma réponse privée (E1)" }),
    ).toHaveCount(1);
    await expect(privateField).toHaveValue("");
    await expect(privatePanel.locator("[data-thread-read]")).toHaveCount(0);
    await expect(
      creatorPage.locator("[data-thread-space='common']"),
    ).toHaveCount(0);

    // CA61, RG118: the brand's answers are the same, byte for byte, and its screens show nothing of it
    const after = await servedTo(
      page,
      first.conversationId,
      "advertiser_private",
    );
    expect(after).toEqual(before);
    const agentText =
      (await bodiesOf(first.conversationId, "creator_private"))[0] ?? "";
    expect(agentText).not.toBe("");
    for (const body of after) {
      expect(body).not.toContain(agentText);
      expect(body).not.toContain("ma réponse privée");
      expect(body).not.toContain("creator_private");
    }
    await open(page, "/fr/mises-en-relation/conversations");
    await expect(page.locator("[data-conversation-id]")).toHaveCount(2);
    expect(
      await page
        .locator("[data-conversation-id]")
        .evaluateAll((nodes) =>
          nodes.map((node) => node.getAttribute("data-conversation-id")),
        ),
    ).toEqual([second.conversationId, first.conversationId]);
    await open(page, threadPath(first.conversationId));
    await expect(
      tablist.getByRole("tab", { name: /^INFLUXX · en privé$/ }),
    ).toBeVisible();
    await expect(
      page.locator("[data-thread-space='common'] [data-thread-bubble]"),
    ).toHaveCount(1);
    await expect(page.locator("[data-thread-encart]")).toHaveCount(0);
    const brandText = await page.locator("body").innerText();
    expect(brandText).not.toContain("ma réponse privée");
    expect(brandText).not.toContain(agentText);
    // the member's own address sits in the shell; the thread itself holds none of the other party's (D46)
    const threadText = [
      await page.locator("[data-thread-facts]").innerText(),
      await page.locator("[data-thread-space='common']").innerText(),
    ].join("\n");
    expect(threadText).not.toContain("@");
    expectNoPrice(brandText, "L4F-E1: the brand thread");

    // CA73: the creator's e-mails queued, identifiers only; the brand has none (RG95)
    const queued = await notificationsOf(first.conversationId);
    expect(queued.map((line) => line.eventType).sort()).toEqual([
      "message.notification",
      "message.private_notification",
    ]);
    for (const line of queued) {
      expect(line.recipientAccountId).toBe(creator.accountId);
      expect(Object.keys(line.payload).sort()).toEqual([
        "channel",
        "conversation_id",
        "email_code",
        "message_id",
        "recipient_account_id",
        "stage",
      ]);
      const serialised = JSON.stringify(line.payload);
      expect(serialised).not.toContain(line.messageBody);
      expect(serialised).not.toContain("réponse privée");
      expect(serialised).not.toContain("connaissance");
    }
    const privateLine = queued.find(
      (line) => line.eventType === "message.private_notification",
    );
    expect(privateLine?.channel).toBe("creator_private");
    expect(privateLine?.messageBody).toBe(agentText);
    expect(
      queued.filter((line) => line.recipientAccountId === brand.accountId),
    ).toHaveLength(0);

    // CA69, CA70: a pause laid by the base; « À trois » closes, the aparté stays open — at 375 px, in English
    await pauseConversation(first.conversationId, agent.accountId);
    await creatorPage.setViewportSize({ width: 375, height: 800 });
    await open(
      creatorPage,
      `/en/introductions/conversations/${first.conversationId}`,
    );
    await expect(
      creatorPage.locator("[data-thread-encart='paused']"),
    ).toContainText(THREAD_EN.encart.pausedCommon);
    await expect(creatorPage.locator("[data-thread-composer]")).toHaveCount(0);
    await creatorPage.locator("[data-thread-encart-private]").click();
    await expect(
      creatorPage.locator("[data-thread-composer='private']"),
    ).toBeVisible();
    await expect(
      creatorPage.locator("[data-thread-send='private']"),
    ).toContainText(THREAD_EN.composer.send.private);
    await expect(
      creatorPage
        .locator("[data-thread-space='private'] [data-thread-bubble='self']")
        .filter({ hasText: "ma réponse privée (E1)" }),
    ).toHaveCount(1);
    expect(
      await overflowsOf(creatorPage, {
        space: "[data-thread-space='private']",
        composer: "[data-thread-composer='private']",
      }),
    ).toEqual([]);
    await expectNoAxeViolation(
      creatorPage,
      "L4F-E1: the aparté of a paused thread, 375 px, English",
    );
  } finally {
    await creatorContext.close();
    await otherContext.close();
  }
});
