// L4G-S1 (docs/mvp/12 RG54, RG56, RG123; 17b §3.4.b; 20 §7.4, §7.5; D45 to D48, D58, D78, D132; jalons/l4g line 07), in
// French only (the backoffice has no English before D36): an agent opens « Conversations » in the rail and reads, in
// the list, the parties, the state, the unread messages of each of the three spaces and « À répondre », and NO excerpt
// of any message. The thread opens on the space that has news, in a `tablist` of three spaces, with the notice
// « Lecture enregistrée » and no screen asking for a reason (the participant's is « suivi de l'affaire »). Only the
// channel on screen is requested; the agent's own message stands on the right with its name and its role; a body that
// holds markup is shown as text. A colleague who is not in the conversation reads nothing: a locked state, no read.
// No amount, no tariff, no commission anywhere (D48, D78). The brand, the creator, the agent, the introduction and the
// messages are written by the base (the reveal and the sending are other journeys).
import { messages as bo } from "../../backoffice/src/messages/fr";
import { seedMember } from "./support/account";
import { expectNoAxeViolation } from "./support/axe";
import { retireInternals, seedInternal } from "./support/backoffice";
import {
  removeConversationsOf,
  seedConversation,
} from "./support/conversations";
import { removeIntroductionsOf } from "./support/introductions";
import { expect, test } from "./support/journey";
import { expectNoPrice } from "./support/no-price";
import { BACKOFFICE_ORIGIN } from "./support/servers";
import { withSql } from "./support/verification-cycle";

const L = bo.agentConversations;
const T = bo.agentThread;

const accounts: string[] = [];
const introductions: string[] = [];

test.afterAll(async () => {
  await removeConversationsOf(introductions);
  await removeIntroductionsOf(accounts);
  await retireInternals();
});

/** What a brand wrote: markup stays text. */
const MARKUP = "Bonjour <b>équipe</b> & merci";

test("L4G-S1, L4G-07: the list shows the unread messages of each space and no excerpt, the thread opens on the space with news in three tabs with « Lecture enregistrée » and no reason screen, one channel at a time, a stranger reads nothing (12 RG54, RG56; 17b §3.4.b; 20 §7.4)", async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const creatorContext = await browser.newContext();
  const otherContext = await browser.newContext();
  try {
    const creatorPage = await creatorContext.newPage();
    const brand = await seedMember(await otherContext.newPage(), {
      role: "advertiser",
      language: "fr",
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    const creator = await seedMember(creatorPage, {
      role: "creator",
      language: "fr",
      acceptTerms: true,
      sessions: ["firefox.linux"],
    });
    accounts.push(brand.accountId, creator.accountId);
    const agent = await seedInternal(page, "agent", "Alice");
    const parties = {
      brand: brand.accountId,
      creator: creator.accountId,
      agent: agent.accountId,
    };
    // The creator speaks in the common space (the agent has not answered: « À répondre »), the brand twice in its own
    // space (the one with news that comes first), and the agent writes once to the creator.
    const thread = await seedConversation(parties, [
      { author: "creator", channel: "common", seconds: -300 },
      { author: "agent", channel: "common", seconds: -250 },
      { author: "creator", channel: "common", seconds: -200 },
      { author: "advertiser", channel: "advertiser_private", seconds: -100 },
      { author: "advertiser", channel: "advertiser_private", seconds: -90 },
      { author: "agent", channel: "creator_private", seconds: -50 },
    ]);
    introductions.push(thread.introductionId);
    // A body that holds markup, and a word no list may repeat.
    const SECRET = "mot-secret-du-fil";
    await withSql((sql) =>
      sql.begin(async (tx) => {
        await tx`set local session_replication_role = replica`;
        await tx`
          update messaging.messages set body = ${`${MARKUP} ${SECRET}`}
           where id = (select id from messaging.messages
                        where conversation_id = ${thread.conversationId}::uuid
                          and channel = 'advertiser_private'
                        order by created_at desc limit 1)`;
        await tx`
          update messaging.messages set body = ${`${SECRET} côté commun`}
           where conversation_id = ${thread.conversationId}::uuid and channel = 'common'`;
      }),
    );

    const reads: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && /\/reads(\?|$)/.test(request.url())) {
        const data = request.postDataJSON() as { channel?: string } | null;
        reads.push(data?.channel ?? "?");
      }
    });

    // The rail: « Conversations » opens the list.
    await page.goto(`${BACKOFFICE_ORIGIN}/createurs/recherche`);
    await page
      .getByRole("navigation", { name: bo.nav.label })
      .getByRole("link", { name: bo.nav.conversations })
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(L.title);
    const list = page.getByRole("region", { name: L.listLabel });
    const row = list.getByRole("link").filter({ hasText: thread.reference });
    await expect(row).toBeVisible();
    // The row: the state, « À répondre », the unread of each space in its own words; no excerpt, none of the words
    // of the messages, even those the search does not read.
    await expect(row).toContainText(L.awaiting.badge);
    await expect(row).toContainText(L.spaces.advertiser_private);
    const group = row.getByRole("group", { name: L.row.unreadLabel });
    await expect(group).toContainText(
      L.row.unread(L.spaces.advertiser_private, 2),
    );
    await expect(group).toContainText(L.row.unread(L.spaces.common, 2));
    await expect(group).toContainText(
      L.row.unread(L.spaces.creator_private, 0),
    );
    await expect(list).not.toContainText(SECRET);
    await expect(list).not.toContainText("équipe");
    // The search says what it covers.
    await expect(page.getByText(L.search.hint)).toBeVisible();
    expect(reads).toEqual([]);

    // The thread: opened from the list, in the space with news (« Marque »), three tabs, one channel read.
    const openedAt = Date.now();
    await row.click();
    const tabs = page.getByRole("tablist", { name: T.tabsLabel });
    await expect(tabs).toBeVisible();
    await expect(tabs.getByRole("tab")).toHaveCount(3);
    await expect(tabs.getByRole("tab").nth(0)).toContainText(
      T.tabs.advertiser_private,
    );
    await expect(tabs.getByRole("tab").nth(1)).toContainText(T.tabs.common);
    await expect(tabs.getByRole("tab").nth(2)).toContainText(
      T.tabs.creator_private,
    );
    await expect(
      tabs.getByRole("tab", { name: new RegExp(T.tabs.advertiser_private) }),
    ).toHaveAttribute("aria-selected", "true");
    const messagesRegion = page.getByRole("region", {
      name: T.messagesLabel(L.spaces.advertiser_private),
    });
    await expect(messagesRegion).toContainText(SECRET);
    // L4G-S1 budget: the thread reads in 4 s.
    expect(Date.now() - openedAt).toBeLessThan(4_000);
    // Markup is text, never HTML.
    await expect(messagesRegion).toContainText("<b>équipe</b>");
    expect(await messagesRegion.locator("b").count()).toBe(0);
    // The notice of the logged reading; no screen of reason for a participant.
    await expect(page.getByText(/Lecture enregistrée/)).toBeVisible();
    await expect(page.getByText(/suivi de l’affaire/)).toBeVisible();
    await expect(page.getByLabel(/motif/i)).toHaveCount(0);
    await expect(page.getByRole("textbox")).toHaveCount(0);
    await expect(page.getByText(T.notParticipant.title)).toHaveCount(0);
    expect(reads).toEqual(["advertiser_private"]);
    // The context column names the parties, the reference and the agents.
    const context = page.getByRole("complementary", { name: T.context.label });
    await expect(context).toContainText(thread.reference);
    await expect(context).toContainText("Alice");
    await expectNoAxeViolation(page, "L4G-S1 thread");

    // The common space: the agent's own message on the right, with its name and its role.
    await tabs.getByRole("tab", { name: new RegExp(T.tabs.common) }).click();
    const common = page.getByRole("region", {
      name: T.messagesLabel(L.spaces.common),
    });
    await expect(common).toContainText(`${SECRET} côté commun`);
    const own = common
      .locator("div")
      .filter({ hasText: T.bubble.roleAgent })
      .filter({
        hasText: "Alice",
      });
    await expect(own.first()).toBeVisible();
    await expect(common).toContainText(T.bubble.roleCreator);
    expect(reads).toEqual(["advertiser_private", "common"]);

    // The list and the thread hold no price.
    expectNoPrice(await page.locator("body").innerText(), "L4G-S1");

    // A colleague who is not in the conversation: the thread is locked, no channel is read.
    const strangerContext = await browser.newContext();
    const stranger = await strangerContext.newPage();
    await stranger.setViewportSize({ width: 1440, height: 900 });
    await seedInternal(stranger, "agent", "Lou");
    const strangerReads: string[] = [];
    stranger.on("request", (request) => {
      if (request.method() === "POST" && /\/reads(\?|$)/.test(request.url())) {
        strangerReads.push(request.url());
      }
    });
    await stranger.goto(
      `${BACKOFFICE_ORIGIN}/conversations/${thread.conversationId}`,
    );
    await expect(stranger.getByText(T.notParticipant.title)).toBeVisible();
    await expect(stranger.getByText(SECRET)).toHaveCount(0);
    expect(strangerReads).toEqual([]);
  } finally {
    await creatorContext.close();
    await otherContext.close();
  }
});
