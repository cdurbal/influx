// L4G-E1 (docs/mvp/12 RG54, RG55 to RG59, RG130 to RG134; 17b §3.4.a to §3.4.d; D45 to D48, D78; archives/jalons/l4g line 11): a
// conversation held by the agent, from the backoffice to the two parties. The participating agent opens the thread with
// no reason, answers in the common space and then in the brand's aparté; the brand and the creator read the common
// space, only the brand reads the aparté, the raw answers of the API comprised (the creator meets a 404 on the brand's
// channel and no byte of the aparté anywhere). A second agent, who does not take part, meets the door of the reason:
// no read request leaves before the choice, none of the messages is on screen, then it reads with « Contrôle qualité ».
// An administrator finds the lines of both agents in the journal of the reads, with the space, the reason and the
// participation, and no message. The agent's side (open, write twice, the colleague's door, the journal) is timed: the
// budget of L4G-E1 is 8 s (annexe « Tests »), the duration is written to the output. French only (D36). The introduction,
// the first message and the members are written by the base (the reveal is another journey, L4D).
import type { Page } from "@playwright/test";
import { messages as bo } from "../../backoffice/src/messages/fr";
import { seedMember } from "./support/account";
import { expectNoAxeViolation } from "./support/axe";
import { retireInternals, seedInternal } from "./support/backoffice";
import {
  bodiesOf,
  removeConversationsOf,
  seedConversation,
  takeNoteOfSupervisionNotice,
} from "./support/conversations";
import { removeIntroductionsOf } from "./support/introductions";
import { expect, open, test } from "./support/journey";
import { expectNoPrice } from "./support/no-price";
import { BACKOFFICE_ORIGIN } from "./support/servers";

const L = bo.agentConversations;
const T = bo.agentThread;
const R = bo.readingGate;
const J = bo.readingLog;

// The journal's words, as the screen writes them (the maps are open: an unknown key would read « undefined »).
const FOLLOW_UP = J.reasons.suivi_de_l_affaire ?? "";
const QUALITY = J.reasons.controle_qualite ?? "";
const SURFACE = J.surfaces.backoffice_conversations ?? "";

const accounts: string[] = [];
const introductions: string[] = [];

/** The budget of L4G-E1 for the agent's side, in milliseconds (annexe « Tests »). */
const BUDGET_MS = 8_000;

test.afterAll(async () => {
  await removeConversationsOf(introductions);
  await removeIntroductionsOf(accounts);
  await retireInternals();
});

/** What the API serves one member about one conversation, as raw text, for one channel. */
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

test("L4G-E1: the agent who takes part opens the thread with no reason and answers in the common space then in the brand's aparté; the brand and the creator read the common space, only the brand the aparté (API included); a second agent chooses a reason before any read; the administrator finds both agents in the journal with space, reason and participation, no message (12 RG54 to RG59, RG130 to RG134; 17b §3.4.a to §3.4.d)", async ({
  page,
  browser,
}) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const contexts = [
    await browser.newContext(),
    await browser.newContext(),
    await browser.newContext(),
    await browser.newContext(),
  ];
  const [brandContext, creatorContext, colleagueContext, adminContext] =
    contexts as [
      (typeof contexts)[number],
      (typeof contexts)[number],
      (typeof contexts)[number],
      (typeof contexts)[number],
    ];
  try {
    const brandPage = await brandContext.newPage();
    const creatorPage = await creatorContext.newPage();
    const colleaguePage = await colleagueContext.newPage();
    const adminPage = await adminContext.newPage();
    for (const side of [colleaguePage, adminPage]) {
      await side.setViewportSize({ width: 1440, height: 900 });
    }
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
    const agent = await seedInternal(page, "agent", "Alix");
    const colleague = await seedInternal(colleaguePage, "agent", "Lou");
    await seedInternal(adminPage, "admin", "Maé");
    const thread = await seedConversation(
      {
        brand: brand.accountId,
        creator: creator.accountId,
        agent: agent.accountId,
      },
      [{ author: "creator", channel: "common", seconds: -120 }],
    );
    introductions.push(thread.introductionId);
    const COMMON = "Bonjour à tous les deux, Alix pour INFLUXX (E1 commun)";
    const APARTE = "Une précision pour la marque seulement (E1 aparté)";
    let measured = 0;

    // The participating agent: the thread opens on the space with news, no reason screen, one write in the common
    // space, one in the brand's aparté.
    const agentReads: { channel?: string; reason?: string }[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && /\/reads(\?|$)/.test(request.url())) {
        agentReads.push(
          request.postDataJSON() as { channel?: string; reason?: string },
        );
      }
    });
    let mark = Date.now();
    await page.goto(
      `${BACKOFFICE_ORIGIN}/conversations/${thread.conversationId}`,
    );
    const tabs = page.getByRole("tablist", { name: T.tabsLabel });
    await expect(tabs).toBeVisible();
    await expect(page.getByText(R.title)).toHaveCount(0);
    await expect(page.getByText(/Lecture enregistrée/)).toBeVisible();
    const commonField = page.getByRole("textbox", {
      name: bo.agentComposer.label(L.spaces.common),
    });
    await commonField.fill(COMMON);
    await page.locator('[data-agent-send="common"]').click();
    await expect(
      page.getByRole("region", { name: T.messagesLabel(L.spaces.common) }),
    ).toContainText(COMMON);
    await tabs
      .getByRole("tab", { name: new RegExp(`^${T.tabs.advertiser_private}`) })
      .click();
    await page
      .getByRole("textbox", {
        name: bo.agentComposer.label(L.spaces.advertiser_private),
      })
      .fill(APARTE);
    await page.locator('[data-agent-send="advertiser_private"]').click();
    await expect(
      page.getByRole("region", {
        name: T.messagesLabel(L.spaces.advertiser_private),
      }),
    ).toContainText(APARTE);
    measured += Date.now() - mark;
    expect(agentReads.length).toBeGreaterThan(0);
    for (const read of agentReads) {
      // no reason travels: the base retains « suivi de l'affaire » for a participant (RG56), the journal shows it
      expect(read.reason).toBeUndefined();
    }
    expect(agentReads.map((read) => read.channel)).toEqual(
      expect.arrayContaining(["common", "advertiser_private"]),
    );
    expect(await bodiesOf(thread.conversationId, "common")).toContain(COMMON);
    expect(await bodiesOf(thread.conversationId, "advertiser_private")).toEqual(
      [APARTE],
    );
    expect(await bodiesOf(thread.conversationId, "creator_private")).toEqual(
      [],
    );
    expectNoPrice(await page.locator("body").innerText(), "L4G-E1 agent");

    // The brand reads the common space and the aparté.
    const threadPath = `/fr/mises-en-relation/conversations/${thread.conversationId}`;
    await open(brandPage, threadPath);
    await expect(
      brandPage
        .locator("[data-thread-space='common'] [data-thread-bubble]")
        .filter({ hasText: COMMON }),
    ).toHaveCount(1);
    await open(brandPage, `${threadPath}/prive`);
    await expect(
      brandPage
        .locator("[data-thread-space='private'] [data-thread-bubble]")
        .filter({ hasText: APARTE }),
    ).toHaveCount(1);
    await expect(brandPage.locator("body")).not.toContainText("Lou");
    const brandServed = await servedTo(
      brandPage,
      thread.conversationId,
      "advertiser_private",
    );
    expect(brandServed.join("\n")).toContain(APARTE);
    expect(brandServed.join("\n")).not.toContain("creator_private");

    // The creator reads the common space, and not a byte of the aparté, on screen or in the answers of the API.
    await open(creatorPage, threadPath);
    await expect(
      creatorPage
        .locator("[data-thread-space='common'] [data-thread-bubble]")
        .filter({ hasText: COMMON }),
    ).toHaveCount(1);
    const creatorServed = await servedTo(
      creatorPage,
      thread.conversationId,
      "creator_private",
    );
    for (const body of creatorServed) {
      expect(body).not.toContain(APARTE);
      expect(body).not.toContain("advertiser_private");
    }
    expect(creatorServed.join("\n")).toContain(COMMON);
    const wrongChannel = await creatorPage.request.get(
      `/api/v1/me/conversations/${thread.conversationId}/messages?channel=advertiser_private`,
    );
    expect(wrongChannel.status()).toBe(404);
    expect(await wrongChannel.text()).not.toContain(APARTE);
    expect(await creatorPage.locator("body").innerText()).not.toContain(APARTE);
    await open(creatorPage, `${threadPath}/prive`);
    expect(await creatorPage.locator("body").innerText()).not.toContain(APARTE);

    // The creator's own reading shows to the brand (« lu »); the snapshot is taken after it, before the colleague reads.
    const brandBefore = await servedTo(
      brandPage,
      thread.conversationId,
      "advertiser_private",
    );

    // The colleague who does not take part: the door of the reason first, no request to read before the choice, none
    // of the messages on screen; then the reason, then the thread.
    const colleagueRequests: string[] = [];
    const colleagueReads: { channel?: string; reason?: string }[] = [];
    colleaguePage.on("request", (request) => {
      if (
        /\/v1\/bo\/conversations\/[^/]+\/(reads|activity)/.test(request.url())
      ) {
        colleagueRequests.push(`${request.method()} ${request.url()}`);
        if (/\/reads(\?|$)/.test(request.url())) {
          colleagueReads.push(
            request.postDataJSON() as { channel?: string; reason?: string },
          );
        }
      }
    });
    mark = Date.now();
    await colleaguePage.goto(
      `${BACKOFFICE_ORIGIN}/conversations/${thread.conversationId}`,
    );
    const gate = colleaguePage.getByRole("region", { name: R.title });
    await expect(gate).toBeVisible();
    await expect(gate.getByRole("radio", { name: /suivi de l/i })).toHaveCount(
      0,
    );
    await expect(colleaguePage.getByText(COMMON)).toHaveCount(0);
    await expect(colleaguePage.getByText(APARTE)).toHaveCount(0);
    await expect(
      colleaguePage.getByRole("tablist", { name: T.tabsLabel }),
    ).toHaveCount(0);
    await gate.getByRole("button", { name: R.open }).click();
    await expect(gate.getByText(R.problems.reasonMissing)).toBeVisible();
    expect(colleagueRequests).toEqual([]);
    await gate.getByRole("radio", { name: R.reasons.controle_qualite }).check();
    await gate.getByRole("button", { name: R.open }).click();
    await expect(
      colleaguePage.getByRole("tablist", { name: T.tabsLabel }),
    ).toBeVisible();
    await expect(
      colleaguePage.getByRole("region", {
        name: T.messagesLabel(L.spaces.common),
      }),
    ).toContainText(COMMON);
    measured += Date.now() - mark;
    expect(colleagueReads.length).toBeGreaterThan(0);
    for (const read of colleagueReads) {
      expect(read.reason).toBe("controle_qualite");
    }
    await expect(colleaguePage.getByRole("textbox")).toHaveCount(0);
    expectNoPrice(
      await colleaguePage.locator("body").innerText(),
      "L4G-E1 colleague",
    );
    // …and the aparté, a second line of the journal with the same reason.
    mark = Date.now();
    await colleaguePage
      .getByRole("tab", { name: new RegExp(`^${T.tabs.advertiser_private}`) })
      .click();
    await expect(
      colleaguePage.getByRole("region", {
        name: T.messagesLabel(L.spaces.advertiser_private),
      }),
    ).toContainText(APARTE);
    measured += Date.now() - mark;
    expect(colleagueReads.map((read) => read.channel)).toEqual(
      expect.arrayContaining(["common", "advertiser_private"]),
    );

    // The parties see nothing of any of these reads: the brand's answers keep the same shape and no name of Lou.
    const brandAfter = await servedTo(
      brandPage,
      thread.conversationId,
      "advertiser_private",
    );
    expect(brandAfter).toEqual(brandBefore);
    expect(brandAfter.join("\n")).not.toContain(colleague.accountId);

    // The administrator: the lines of both agents, with the space, the reason and the participation, no message.
    mark = Date.now();
    await adminPage.goto(`${BACKOFFICE_ORIGIN}/registre/lectures`);
    await expect(adminPage.getByText(J.recorded)).toBeVisible();
    const table = adminPage.getByRole("table", { name: J.table });
    const ofThread = table
      .getByRole("row")
      .filter({ hasText: J.conversation(thread.conversationId) });
    const participantRows = ofThread.filter({ hasText: "Alix" });
    const colleagueRows = ofThread.filter({ hasText: "Lou" });
    for (const space of [L.spaces.common, L.spaces.advertiser_private]) {
      const mine = participantRows.filter({
        has: adminPage.getByRole("cell", { name: space, exact: true }),
      });
      await expect(mine.first()).toBeVisible();
      await expect(mine.first()).toContainText(FOLLOW_UP);
      await expect(mine.first()).toContainText(J.yes);
      const his = colleagueRows.filter({
        has: adminPage.getByRole("cell", { name: space, exact: true }),
      });
      await expect(his.first()).toBeVisible();
      await expect(his.first()).toContainText(QUALITY);
      await expect(his.first()).toContainText(J.no);
      await expect(his.first()).toContainText(SURFACE);
    }
    measured += Date.now() - mark;
    // Whatever the number of lines, the participant is never « non » and the colleague never « suivi de l'affaire ».
    await expect(participantRows.filter({ hasText: QUALITY })).toHaveCount(0);
    await expect(colleagueRows.filter({ hasText: FOLLOW_UP })).toHaveCount(0);
    await expect(colleagueRows.filter({ hasText: J.yes })).toHaveCount(0);
    // The journal holds no message, no excerpt, no preview.
    for (const body of [
      COMMON,
      APARTE,
      ...(await bodiesOf(thread.conversationId, "common")),
      ...(await bodiesOf(thread.conversationId, "advertiser_private")),
    ]) {
      await expect(adminPage.locator("main")).not.toContainText(body);
    }
    expectNoPrice(await adminPage.locator("body").innerText(), "L4G-E1 log");
    await expectNoAxeViolation(adminPage, "L4G-E1 journal");

    // The budget of L4G-E1, measured here and read by whoever runs the suite.
    console.log(`L4G-E1 agent side: ${measured} ms (budget ${BUDGET_MS} ms)`);
    test.info().annotations.push({
      type: "L4G-E1 duration",
      description: `${measured} ms`,
    });
    expect(measured).toBeLessThan(BUDGET_MS);
  } finally {
    for (const context of contexts) {
      await context.close();
    }
  }
});
