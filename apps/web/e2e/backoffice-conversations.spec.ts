// L4G-S1 (docs/mvp/12 RG54, RG56, RG123; 17b §3.4.b; 20 §7.4, §7.5; D45 to D48, D58, D78, D132; archives/jalons/l4g line 07), in
// French only (the backoffice has no English before D36): an agent opens « Conversations » in the rail and reads, in
// the list, the parties, the state, the unread messages of each of the three spaces and « À répondre », and NO excerpt
// of any message. The thread opens on the space that has news, in a `tablist` of three spaces, with the notice
// « Lecture enregistrée » and no screen asking for a reason (the participant's is « suivi de l'affaire »). Only the
// channel on screen is requested; the agent's own message stands on the right with its name and its role; a body that
// holds markup is shown as text. A colleague who is not in the conversation reads nothing: a locked state, no read.
// No amount, no tariff, no commission anywhere (D48, D78). The brand, the creator, the agent, the introduction and the
// messages are written by the base (the reveal and the sending are other journeys).
import { fileURLToPath } from "node:url";
import type { Browser, Page } from "@playwright/test";
import frConversations from "@/locales/fr/conversations.json" with { type: "json" };
import { messages as bo } from "../../backoffice/src/messages/fr";
import { seedMember } from "./support/account";
import { expectNoAxeViolation } from "./support/axe";
import {
  retireInternals,
  seedColleague,
  seedInternal,
} from "./support/backoffice";
import {
  bodiesOf,
  removeConversationsOf,
  say,
  seedConversation,
  takeNoteOfSupervisionNotice,
  type SeededMessage,
} from "./support/conversations";
import { removeIntroductionsOf } from "./support/introductions";
import { expect, open, test } from "./support/journey";
import { expectNoPrice } from "./support/no-price";
import { BACKOFFICE_ORIGIN } from "./support/servers";
import { withSql } from "./support/verification-cycle";

const L = bo.agentConversations;
const T = bo.agentThread;

/** Below `bo-wide` (1 536 px) the context is folded under the head: open it, then read it (L4G-fix-1 J1). */
async function openContext(page: Page) {
  await expect(
    page.getByRole("complementary", { name: bo.agentThread.context.label }),
  ).toHaveCount(0);
  const fold = page.locator("details[data-thread-context-fold]");
  await fold.locator("summary").click();
  return fold;
}

const accounts: string[] = [];
const introductions: string[] = [];

test.afterAll(async () => {
  await removeConversationsOf(introductions);
  await removeIntroductionsOf(accounts);
  await retireInternals();
});

/** What a brand wrote: markup stays text. */
const MARKUP = "Bonjour <b>équipe</b> & merci";

test("L4G-S1, L4G-07: the list shows the unread messages of each space and no excerpt, the thread opens on the space with news in three tabs with « Lecture enregistrée » and no reason screen, one channel at a time, a stranger meets the door of the reason and reads nothing (12 RG54, RG56; 17b §3.4.b; 20 §7.4)", async ({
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
    // L4G-08: a participant writes, in the space on screen only, and no door of reason stands in front of the thread.
    await expect(
      page.getByRole("textbox", {
        name: bo.agentComposer.label(L.spaces.advertiser_private),
      }),
    ).toBeVisible();
    await expect(page.getByRole("textbox")).toHaveCount(1);
    await expect(page.getByText(bo.readingGate.title)).toHaveCount(0);
    expect(reads).toEqual(["advertiser_private"]);
    // The context column names the parties, the reference and the agents.
    // At 1 440 px the context is folded under the head (L4G-fix-1 J1): the column only comes from `bo-wide`.
    const context = await openContext(page);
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

    // A colleague who is not in the conversation: the door of the reason stands in front of the thread, no channel is read.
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
    await expect(stranger.getByText(bo.readingGate.title)).toBeVisible();
    await expect(stranger.getByText(SECRET)).toHaveCount(0);
    expect(strangerReads).toEqual([]);
  } finally {
    await creatorContext.close();
    await otherContext.close();
  }
});

/** The room of the second journey: a brand, a creator, an agent in the thread. */
async function seedParties(
  page: Page,
  browser: Browser,
  agentName: string,
  withMessages = true,
  custom?: readonly SeededMessage[],
) {
  const brandContext = await browser.newContext();
  const creatorContext = await browser.newContext();
  try {
    const brand = await seedMember(await brandContext.newPage(), {
      role: "advertiser",
      language: "fr",
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    const creator = await seedMember(await creatorContext.newPage(), {
      role: "creator",
      language: "fr",
      acceptTerms: true,
      sessions: ["firefox.linux"],
    });
    accounts.push(brand.accountId, creator.accountId);
    const agent = await seedInternal(page, "agent", agentName);
    const parties = {
      brand: brand.accountId,
      creator: creator.accountId,
      agent: agent.accountId,
    };
    const thread = await seedConversation(
      parties,
      custom ??
        (withMessages
          ? [
              {
                author: "advertiser",
                channel: "advertiser_private",
                seconds: -60,
              },
            ]
          : []),
    );
    introductions.push(thread.introductionId);
    return { parties, thread };
  } finally {
    await brandContext.close();
    await creatorContext.close();
  }
}

test("L4G-S2, L4G-08: an agent writes in the space on screen only, with the sentence of its readers tied to the field, one draft per space, an emoji kept, then pauses, resumes, closes with a comment for « Autre » and reopens, the consequence said before each gesture (12 RG17 to RG25, RG35, RG37; 17b §3.4.b, §3.4.c; 20 §7.2)", async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const { thread } = await seedParties(page, browser, "Alice");
  const states = bo.agentConversations.row.states;
  const G = bo.threadGestures;
  const C = bo.agentComposer;

  const startedAt = Date.now();
  await page.goto(
    `${BACKOFFICE_ORIGIN}/conversations/${thread.conversationId}/marque`,
  );
  const tabs = page.getByRole("tablist", { name: T.tabsLabel });
  const brandField = page.getByRole("textbox", {
    name: C.label(L.spaces.advertiser_private),
  });
  await expect(brandField).toBeVisible();
  // The sentence of the readers is tied to the field (its accessible description), and says who does NOT see an aparté.
  await expect(brandField).toHaveAccessibleDescription(/seulement\./);
  await expect(brandField).toHaveAccessibleDescription(/ne le verra pas/);

  // One draft per space: a text written in the aparté stays there, the common tab says it holds a draft.
  await brandField.fill("Brouillon pour la marque 😀");
  await tabs.getByRole("tab", { name: new RegExp(T.tabs.common) }).click();
  const commonField = page.getByRole("textbox", {
    name: C.label(L.spaces.common),
  });
  await expect(commonField).toHaveValue("");
  await expect(commonField).toHaveAccessibleDescription(/Lu par /);
  await commonField.fill("Texte du fil commun");
  await expect(
    tabs.getByRole("tab", { name: new RegExp(T.draftMarker) }),
  ).toHaveCount(2);
  await tabs
    .getByRole("tab", { name: new RegExp(T.tabs.advertiser_private) })
    .click();
  await expect(brandField).toHaveValue("Brouillon pour la marque 😀");

  // Sent in the space on screen only: the aparté of the brand, nowhere else; the emoji is kept as typed.
  await page.locator('[data-agent-send="advertiser_private"]').click();
  await expect(
    page.getByRole("region", {
      name: T.messagesLabel(L.spaces.advertiser_private),
    }),
  ).toContainText("Brouillon pour la marque 😀");
  await expect(brandField).toHaveValue("");
  expect(await bodiesOf(thread.conversationId, "advertiser_private")).toContain(
    "Brouillon pour la marque 😀",
  );
  expect(await bodiesOf(thread.conversationId, "common")).toEqual([]);
  expect(await bodiesOf(thread.conversationId, "creator_private")).toEqual([]);
  // The draft of the common space is still there, and unsent.
  await tabs.getByRole("tab", { name: new RegExp(T.tabs.common) }).click();
  await expect(commonField).toHaveValue("Texte du fil commun");

  // L4G-S2 budget: opening the thread, writing and sending take 5 s at most.
  const writtenIn = Date.now() - startedAt;
  expect(writtenIn).toBeLessThan(5_000);

  // Pause: the consequence is said before the gesture, a reason from the closed list, the state follows the base.
  const badge = (label: string) =>
    page.getByText(label, { exact: true }).first();
  await page.locator('[data-thread-gesture="pause"]').click();
  const pausePanel = page.locator('[data-thread-gesture-panel="pause"]');
  await expect(pausePanel).toContainText(G.consequences.pause);
  await expect(pausePanel.getByRole("radio")).toHaveCount(6);
  await pausePanel.getByRole("button", { name: G.buttons.pause }).click();
  await expect(pausePanel.getByText(G.problems.reasonMissing)).toBeVisible();
  await pausePanel
    .getByRole("radio", { name: G.reasons.pause.mediation })
    .check();
  await pausePanel.getByRole("button", { name: G.buttons.pause }).click();
  await expect(badge(states.paused)).toBeVisible();
  // An agent still writes during a pause (0405).
  await expect(commonField).toBeVisible();

  // Resume: confirmed without a reason, the consequence said.
  await page.locator('[data-thread-gesture="resume"]').click();
  const resumePanel = page.locator('[data-thread-gesture-panel="resume"]');
  await expect(resumePanel).toContainText(G.consequences.resume);
  await resumePanel.getByRole("button", { name: G.buttons.resume }).click();
  await expect(page.locator('[data-thread-gesture="pause"]')).toBeVisible();

  // Closure: « Autre » asks a comment; once closed there is no field, only a sentence.
  await page.locator('[data-thread-gesture="close"]').click();
  const closePanel = page.locator('[data-thread-gesture-panel="close"]');
  await expect(closePanel).toContainText(G.consequences.close);
  await closePanel.getByRole("radio", { name: G.reasons.close.autre }).check();
  await closePanel.getByRole("button", { name: G.buttons.close }).click();
  await expect(closePanel.getByText(G.problems.commentMissing)).toBeVisible();
  await closePanel
    .getByRole("textbox")
    .fill("Échange terminé à la demande des parties");
  await closePanel.getByRole("button", { name: G.buttons.close }).click();
  await expect(page.locator("[data-composer-closed]")).toContainText(
    C.closed.closed,
  );
  await expect(page.getByRole("textbox")).toHaveCount(0);

  // Reopening: its own list of reasons, the consequence said, the field is back.
  await page.locator('[data-thread-gesture="reopen"]').click();
  const reopenPanel = page.locator('[data-thread-gesture-panel="reopen"]');
  await expect(reopenPanel).toContainText(G.consequences.reopen);
  await expect(reopenPanel.getByRole("radio")).toHaveCount(4);
  await reopenPanel
    .getByRole("radio", { name: G.reasons.reopen.reprise_des_echanges })
    .check();
  await reopenPanel.getByRole("button", { name: G.buttons.reopen }).click();
  await expect(commonField).toBeVisible();

  expectNoPrice(await page.locator("body").innerText(), "L4G-S2");
  await expectNoAxeViolation(page, "L4G-S2 thread");
});

test("L4G-S2, L4G-08: an administrator who does not take part meets the door of the reason before any message, with no read before the choice and « suivi de l’affaire » absent, « Autre » asking a comment; it reads without writing, then adds an agent, the two parties told by a system message (12 RG55 to RG57, RG131; 17b §3.4.a, §3.4.c)", async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const agentContext = await browser.newContext();
  try {
    const { thread } = await seedParties(
      await agentContext.newPage(),
      browser,
      "Alice",
    );
    const colleague = await seedColleague("agent", "Marcelin");
    const admin = await seedInternal(page, "admin", "Lou");
    expect(admin.accountId).not.toBe(colleague.accountId);
    const G = bo.threadGestures;
    const R = bo.readingGate;
    const requests: string[] = [];
    page.on("request", (request) => {
      if (
        /\/v1\/bo\/conversations\/[^/]+\/(reads|activity)/.test(request.url())
      ) {
        requests.push(
          `${request.method()} ${request.url().replace(/^.*\/v1\/bo\//, "")}`,
        );
      }
    });
    const readBodies: { reason?: string; comment?: string }[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && /\/reads(\?|$)/.test(request.url())) {
        readBodies.push(
          request.postDataJSON() as { reason?: string; comment?: string },
        );
      }
    });

    await page.goto(
      `${BACKOFFICE_ORIGIN}/conversations/${thread.conversationId}`,
    );
    // The door first: the reference and the parties, who is in charge, the notice; the reasons, never the participant's.
    const gate = page.getByRole("region", { name: R.title });
    await expect(gate).toBeVisible();
    await expect(gate).toContainText(R.owner("Alice"));
    await expect(gate).toContainText(R.notice);
    await expect(gate.getByRole("radio")).toHaveCount(7);
    await expect(gate.getByRole("radio", { name: /suivi de l/i })).toHaveCount(
      0,
    );
    await expect(page.getByRole("tablist", { name: T.tabsLabel })).toHaveCount(
      0,
    );
    expect(requests).toEqual([]);

    // No reason, no message; « Autre » asks a comment; nothing is read meanwhile.
    await gate.getByRole("button", { name: R.open }).click();
    await expect(gate.getByText(R.problems.reasonMissing)).toBeVisible();
    await gate.getByRole("radio", { name: R.reasons.autre }).check();
    await gate.getByRole("button", { name: R.open }).click();
    await expect(gate.getByText(R.problems.commentMissing)).toBeVisible();
    expect(requests).toEqual([]);
    await gate.getByRole("textbox").fill("Contrôle d’un échantillon de fils");
    await gate.getByRole("button", { name: R.open }).click();

    // The thread opens, its reads carry the reason and the comment, the notice names the reason, there is no field.
    await expect(
      page.getByRole("tablist", { name: T.tabsLabel }),
    ).toBeVisible();
    await expect(
      page.getByText(/Lecture enregistrée : .*motif « autre »/),
    ).toBeVisible();
    expect(readBodies.length).toBeGreaterThan(0);
    for (const body of readBodies) {
      expect(body.reason).toBe("autre");
      expect(body.comment).toBe("Contrôle d’un échantillon de fils");
    }
    await expect(page.getByRole("textbox")).toHaveCount(0);
    await expect(page.locator("[data-composer-closed]")).toContainText(
      bo.agentComposer.closed.notParticipant,
    );

    // Adding an agent: the agent, the reason, and the sentence of the two parties told by a system message.
    await page.locator('[data-thread-gesture="addAgent"]').click();
    const panel = page.locator('[data-thread-gesture-panel="addAgent"]');
    await expect(panel).toContainText(
      "Les deux parties verront un message système",
    );
    await panel.getByRole("button", { name: G.buttons.addAgent }).click();
    await expect(panel.getByText(G.problems.agentMissing)).toBeVisible();
    await panel
      .getByRole("combobox", { name: G.agent.label, exact: true })
      .selectOption({ label: "Marcelin" });
    await panel.getByRole("button", { name: G.buttons.addAgent }).click();
    await expect(panel.getByText(G.problems.reasonMissing)).toBeVisible();
    await panel
      .getByRole("radio", { name: G.reasons.addAgent.continuite_de_service })
      .check();
    await panel.getByRole("button", { name: G.buttons.addAgent }).click();
    const context = await openContext(page);
    await expect(context).toContainText("Marcelin");
    expectNoPrice(await page.locator("body").innerText(), "L4G-S2 gate");
  } finally {
    await agentContext.close();
  }
});

test("L4G-S3, L4G-09: the reads of a thread appear in the journal with their reason, the reader's participation, the space and the screen, never a message; the ranking isolates the apartés read by a non-participant with their reason; each view says « Cette consultation est enregistrée. »; an agent reads his own lines and has no ranking (12 RG58 to RG61, RG134; 15 RG23; 17b §3.4.d)", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const agentContext = await browser.newContext();
  try {
    const agentPage = await agentContext.newPage();
    await agentPage.setViewportSize({ width: 1440, height: 900 });
    const { thread } = await seedParties(agentPage, browser, "Alice");
    const admin = await seedInternal(page, "admin", "Lou");
    expect(admin.accountId).not.toBe("");
    const R = bo.readingGate;
    const J = bo.readingLog;
    const T = bo.agentThread;

    // The participant reads without a reason screen: a line with « Suivi de l'affaire » and « Oui ».
    await agentPage.goto(
      `${BACKOFFICE_ORIGIN}/conversations/${thread.conversationId}`,
    );
    await expect(
      agentPage.getByRole("tablist", { name: T.tabsLabel }),
    ).toBeVisible();

    // The administrator, who does not take part, chooses a reason and reads one private space.
    await page.goto(
      `${BACKOFFICE_ORIGIN}/conversations/${thread.conversationId}`,
    );
    const gate = page.getByRole("region", { name: R.title });
    await gate.getByRole("radio", { name: R.reasons.controle_qualite }).check();
    await gate.getByRole("button", { name: R.open }).click();
    await expect(
      page.getByRole("tablist", { name: T.tabsLabel }),
    ).toBeVisible();
    // Then the brand's private space: the read the weekly review isolates.
    const privateRead = page.waitForResponse(
      (response) =>
        /\/reads(\?|$)/.test(response.url()) &&
        (response.request().postDataJSON() as { channel?: string } | null)
          ?.channel === "advertiser_private",
    );
    await page
      .getByRole("tab", { name: new RegExp(`^${T.tabs.advertiser_private}`) })
      .click();
    expect((await privateRead).ok()).toBe(true);

    // The journal, in the rail, within the budget: the announcement first, then the lines.
    const startedAt = Date.now();
    await page
      .getByRole("navigation", { name: bo.nav.label })
      .getByRole("link", { name: bo.nav.readingLog })
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(J.title);
    await expect(page.getByText(J.recorded)).toBeVisible();
    const table = page.getByRole("table", { name: J.table });
    const adminRow = table
      .getByRole("row")
      .filter({ hasText: "Lou" })
      .filter({ hasText: J.reasons.controle_qualite });
    await expect(adminRow.first()).toBeVisible();
    expect(Date.now() - startedAt).toBeLessThan(3000);
    await expect(adminRow.first()).toContainText(bo.roles.admin);
    await expect(adminRow.first()).toContainText(J.no);
    await expect(adminRow.first()).toContainText("Conversations");
    const participantRow = table
      .getByRole("row")
      .filter({ hasText: "Alice" })
      .filter({ hasText: J.reasons.suivi_de_l_affaire });
    await expect(participantRow.first()).toContainText(J.yes);
    // The journal holds no message: the body of the seeded message is nowhere on the screen.
    const bodies = await bodiesOf(thread.conversationId, "advertiser_private");
    expect(bodies).not.toHaveLength(0);
    for (const body of bodies) {
      await expect(page.locator("main")).not.toContainText(body);
    }

    // The ranking: the announcement again, the agent by his reads, and the private spaces read outside participation.
    await page.getByRole("radio", { name: J.rankingView }).click();
    await expect(page.getByText(J.recorded)).toBeVisible();
    await expect(
      page.getByRole("table", { name: J.ranking.table }),
    ).toContainText("Lou");
    const aparts = page.locator("[data-reading-aparts]");
    await expect(aparts).toContainText(J.ranking.apartsTitle);
    await expect(aparts).toContainText("Lou");
    await expect(aparts).toContainText(
      J.ranking.reasonCount("Contrôle qualité", 1),
    );
    expectNoPrice(await page.locator("body").innerText(), "L4G-S3");
    await expectNoAxeViolation(page, "L4G-S3 ranking");

    // An agent reads his own lines only and has no ranking.
    const agentCalls: string[] = [];
    agentPage.on("request", (request) => {
      if (/\/v1\/bo\/conversation-reads/.test(request.url())) {
        agentCalls.push(request.url().replace(/^.*\/v1\/bo\//, ""));
      }
    });
    await agentPage.goto(`${BACKOFFICE_ORIGIN}/registre/lectures`);
    await expect(agentPage.getByText(J.recorded)).toBeVisible();
    await expect(agentPage.getByText(J.leadOwn)).toBeVisible();
    const own = agentPage.getByRole("table", { name: J.table });
    await expect(own).toContainText("Alice");
    await expect(own).not.toContainText("Lou");
    await expect(
      agentPage.getByRole("radio", { name: J.rankingView }),
    ).toHaveCount(0);
    expect(agentCalls.some((call) => call.includes("ranking"))).toBe(false);
    await agentPage.goto(
      `${BACKOFFICE_ORIGIN}/registre/lectures?vue=classement`,
    );
    await expect(agentPage.getByText(J.rankingForbidden)).toBeVisible();
  } finally {
    await agentContext.close();
  }
});

test("L4G-fix-1 J1 to J5: the thread keeps its width at 1 024, 1 280 and 1 440 px, its writing zone stays in view with 30 messages, the scroll never jumps, the change of space is said, the aparté is told by a padlock and a frame (20 §7.4, §7.5, §7.8)", async ({
  page,
  browser,
}) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  const many: SeededMessage[] = Array.from({ length: 30 }, (_, index) => ({
    author:
      index % 3 === 0 ? "agent" : index % 2 === 0 ? "creator" : "advertiser",
    channel: "common",
    seconds: -3_000 + index * 10,
  }));
  const { parties, thread } = await seedParties(
    page,
    browser,
    "Alice",
    true,
    many,
  );
  const C = bo.agentComposer;
  const url = `${BACKOFFICE_ORIGIN}/conversations/${thread.conversationId}`;
  const widths: Record<number, number> = {};
  for (const [width, minimum] of [
    [1024, 650],
    [1280, 600],
    [1440, 740],
  ] as const) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(url);
    const panel = page.getByRole("tabpanel");
    await expect(panel).toBeVisible();
    const box = await panel.boundingBox();
    widths[width] = Math.round(box?.width ?? 0);
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(minimum);
    // J2: with 30 messages the writing zone stays in the window, the messages scroll in their own region, at the foot.
    const field = page.getByRole("textbox", {
      name: C.label(L.spaces.common),
    });
    await expect(field).toBeInViewport({ ratio: 1 });
    await expect(
      page.getByRole("button", { name: C.send.common, exact: true }),
    ).toBeInViewport({ ratio: 1 });
    const region = page.getByRole("region", {
      name: T.messagesLabel(L.spaces.common),
    });
    const metrics = await region.evaluate((element) => ({
      scrollable: element.scrollHeight > element.clientHeight,
      gap: element.scrollHeight - element.scrollTop - element.clientHeight,
    }));
    expect(metrics.scrollable).toBe(true);
    expect(metrics.gap).toBeLessThanOrEqual(24);
    // The head keeps what the folded context hides: the reference, the state and the agents.
    await expect(
      page.getByRole("heading", { name: new RegExp(thread.reference) }),
    ).toBeVisible();
    await expect(
      page.getByText(T.header.followedBy("Alice"), { exact: true }),
    ).toBeVisible();
    // J1: no column of context below `bo-wide`; the fold is there, closed.
    await expect(
      page.getByRole("complementary", { name: T.context.label }),
    ).toHaveCount(0);
    await expect(
      page.locator("details[data-thread-context-fold]"),
    ).toBeVisible();
    // No horizontal scroll of the page.
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
  expect(widths[1440]).toBeGreaterThan(widths[1280] ?? 0);

  // From `bo-wide` the context is a column beside the thread and the fold is gone.
  await page.setViewportSize({ width: 1600, height: 900 });
  await expect(
    page.getByRole("complementary", { name: T.context.label }),
  ).toBeVisible();
  await expect(page.locator("details[data-thread-context-fold]")).toBeHidden();

  // J3: the agent reads higher up; a message arrives (the poll of 5 s): the view stays, a counter says it.
  await page.setViewportSize({ width: 1280, height: 800 });
  const region = page.getByRole("region", {
    name: T.messagesLabel(L.spaces.common),
  });
  await expect(region).toBeVisible();
  await region.evaluate((element) => {
    element.scrollTop = 0;
  });
  await expect.poll(() => region.evaluate((e) => e.scrollTop)).toBe(0);
  await say(parties, thread.conversationId, {
    author: "creator",
    channel: "common",
    seconds: 0,
  });
  const news = page.locator("[data-thread-news]");
  await expect(news).toHaveText(T.newMessages(1), { timeout: 20_000 });
  expect(await region.evaluate((element) => element.scrollTop)).toBe(0);
  await news.click();
  await expect(news).toHaveCount(0);
  expect(
    await region.evaluate(
      (element) =>
        element.scrollHeight - element.scrollTop - element.clientHeight,
    ),
  ).toBeLessThanOrEqual(24);

  // J4: the change of space is announced with who reads; the tabs carry their unread count in their name.
  const tabs = page.getByRole("tablist", { name: T.tabsLabel });
  await tabs
    .getByRole("tab", { name: new RegExp(T.tabs.creator_private) })
    .click();
  await expect(page.locator("[data-announcer]")).toContainText(
    `Vous écrivez maintenant dans l’espace ${L.spaces.creator_private}.`,
  );
  await expect(page.locator("[data-announcer]")).toContainText(
    "ne le verra pas",
  );

  // J5: the aparté has a padlock in its tab and its audience line, and its field a frame of 2 px in the private colour.
  await expect(
    tabs
      .getByRole("tab", { name: new RegExp(T.tabs.creator_private) })
      .locator("svg"),
  ).toHaveCount(1);
  await expect(
    tabs.getByRole("tab", { name: new RegExp(T.tabs.common) }).locator("svg"),
  ).toHaveCount(0);
  const privateField = page.getByRole("textbox", {
    name: C.label(L.spaces.creator_private),
  });
  expect(
    await privateField.evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.borderTopWidth, style.borderTopStyle];
    }),
  ).toEqual(["2px", "solid"]);
  await tabs.getByRole("tab", { name: new RegExp(T.tabs.common) }).click();
  const commonField = page.getByRole("textbox", {
    name: C.label(L.spaces.common),
  });
  expect(
    await commonField.evaluate(
      (element) => getComputedStyle(element).borderTopWidth,
    ),
  ).toBe("1px");
});

const DOCUMENT_FIXTURE = fileURLToPath(
  new URL("../../api/tests/fixtures/logo-geotagged.jpg", import.meta.url),
);
const MEMBER_DOCUMENTS = frConversations.thread.documents;

/** A member joins the fixture to the common space of the thread and deposits it (the web screen of L4I-05). */
async function depositAsMember(page: Page, url: string) {
  await open(page, url);
  await page.locator("[data-thread-document-add='common']").click();
  const menu = page.locator("[data-thread-document-menu='common']");
  await menu.getByLabel(MEMBER_DOCUMENTS.menu.label).selectOption("moodboard");
  await menu
    .locator("[data-thread-document-input]")
    .setInputFiles(DOCUMENT_FIXTURE);
  await menu.locator("[data-thread-document-menu-confirm]").click();
  await page
    .locator(
      "[data-thread-document-draft='common'] [data-thread-document-deposit]",
    )
    .click();
}

test("L4I-T6: a document deposited by a member waits « À contrôler » in the thread of the agent, which shows the file name and transmits it to the other party; the next one is reviewed from queue 11, the image read once it is taken in charge, refused with a typed reason the depositor reads (12 RG65 to RG75; 15 file 11; 17b §2.8; D46)", async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  const brandContext = await browser.newContext();
  const creatorContext = await browser.newContext();
  try {
    const brandPage = await brandContext.newPage();
    const creatorPage = await creatorContext.newPage();
    const brand = await seedMember(brandPage, {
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
    await takeNoteOfSupervisionNotice(brand.accountId);
    await takeNoteOfSupervisionNotice(creator.accountId);
    const agent = await seedInternal(page, "agent", "Elio");
    const thread = await seedConversation(
      {
        brand: brand.accountId,
        creator: creator.accountId,
        agent: agent.accountId,
      },
      [{ author: "agent", channel: "common", seconds: -300 }],
    );
    introductions.push(thread.introductionId);
    const memberUrl = `/fr/mises-en-relation/conversations/${thread.conversationId}`;
    const D = bo.agentDocuments;

    // the brand deposits: its own card waits for the check
    await depositAsMember(brandPage, memberUrl);
    await expect(
      brandPage.locator("[data-thread-list] [data-thread-document='pending']"),
    ).toHaveCount(1);

    // the agent of the thread: the card « À contrôler », the file name of the depositor on it, the two gestures
    await page.goto(
      `${BACKOFFICE_ORIGIN}/conversations/${thread.conversationId}`,
    );
    const card = page.locator("[data-agent-document='pending']");
    await expect(card).toHaveCount(1);
    await expect(card).toContainText(D.card.toCheck);
    await expect(card).toContainText(D.labels["moodboard"] ?? "");
    await expect(card.locator("[data-agent-document-file]")).toHaveText(
      D.card.fileName("logo-geotagged.jpg"),
    );
    await expect(card.locator("[data-agent-document-transmit]")).toBeVisible();
    await expect(card.locator("[data-agent-document-refuse]")).toBeVisible();
    await expectNoAxeViolation(page, "L4I-T6: the card to check");
    expectNoPrice(await page.locator("body").innerText(), "L4I-T6 card");

    // the other party reads nothing before the transmission
    await open(creatorPage, memberUrl);
    await expect(creatorPage.locator("[data-thread-document]")).toHaveCount(0);

    // « Transmettre » waits until the image has been opened (L4IU-J1), then asks for a confirmation
    await expect(card.locator("[data-agent-document-transmit]")).toBeDisabled();
    await card.locator("[data-agent-document-open]").click();
    await expect(page.locator("[data-agent-document-image]")).toBeVisible();
    await page.locator("[data-agent-document-close]").first().click();
    await expect(card.locator("[data-agent-document-transmit]")).toBeEnabled();

    // the card says it is transmitted, and the creator now reads it
    await card.locator("[data-agent-document-transmit]").click();
    await page.locator("[data-agent-document-transmit-confirm]").click();
    await expect(page.locator("[data-agent-document='available']")).toHaveCount(
      1,
    );
    await expect(page.locator("[data-agent-document-status]")).toContainText(
      "Transmis",
    );
    await open(creatorPage, memberUrl);
    await expect(
      creatorPage.locator(
        "[data-thread-list] [data-thread-document='available']",
      ),
    ).toHaveCount(1);
    // the original file name goes to neither member
    await expect(creatorPage.getByText("logo-geotagged")).toHaveCount(0);
    await expect(brandPage.getByText("logo-geotagged")).toHaveCount(0);

    // a second deposit, reviewed from the queue
    await depositAsMember(brandPage, memberUrl);
    await page.goto(`${BACKOFFICE_ORIGIN}/files/documents`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      bo.nav.documentsQueue,
    );
    const row = page
      .getByRole("link", { name: new RegExp(thread.reference) })
      .first();
    await expect(row).toBeVisible();
    await expect(
      page.locator("[data-document-vignette]").first(),
    ).toBeVisible();
    await expect(
      page.locator("[data-document-thread-state='open']").first(),
    ).toHaveText(bo.documentsQueue.threadOpen);
    // the list names no file
    await expect(page.getByText("logo-geotagged")).toHaveCount(0);
    await expectNoAxeViolation(page, "L4I-T6: queue 11");
    await row.click();

    // the screen of the document: taken in charge, the image read, the name of the file written
    await expect(page.locator("[data-document-image]")).toBeVisible();
    await expect(page.locator("[data-review-block='document']")).toContainText(
      "logo-geotagged.jpg",
    );
    await expectNoAxeViolation(page, "L4I-T6: the document of queue 11");
    await page.locator("[data-document-refuse]").click();
    // a refusal without a reason is told and sends nothing
    await page
      .getByRole("button", { name: bo.documentsReview.decision.confirm })
      .click();
    await expect(
      page.getByText(bo.documentsReview.decision.reasonRequired),
    ).toBeVisible();
    await page
      .getByRole("radio", {
        name: bo.agentDocuments.reasons["hors_sujet"] ?? "",
      })
      .check();
    await page
      .getByRole("button", { name: bo.documentsReview.decision.confirm })
      .click();
    await expect(page.locator("[data-decision-done]")).toContainText(
      bo.documentsReview.decision.rejectedWord,
    );

    // the depositor reads the refusal, the creator never saw the document
    await open(brandPage, memberUrl);
    await expect(
      brandPage.locator("[data-thread-list] [data-thread-document='rejected']"),
    ).toHaveCount(1);
    await expect(
      creatorPage.locator("[data-thread-document='pending']"),
    ).toHaveCount(0);

    // the queue is empty of it
    await page.goto(`${BACKOFFICE_ORIGIN}/files/documents`);
    await expect(
      page.getByRole("link", { name: new RegExp(thread.reference) }),
    ).toHaveCount(0);
  } finally {
    await brandContext.close();
    await creatorContext.close();
  }
});
