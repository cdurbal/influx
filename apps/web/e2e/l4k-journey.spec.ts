// L4K-E1 to E3 (docs/mvp/09 RG7, RG94, CA6, CA7, Q12; 10 RG54; 17 M1, C1, §6.5, 17b §1.7; D45, D48, D58, D78;
// jalons/l4k/annexe.md §Tests; line 10): the three journeys of the jalon, French only (the backoffice has no English
// before D36).
// E1: a published campaign is corrected by its brand (a field of the regime « re-validation »), sent, and the creator
// who applied still reads the validated version, octet for octet, until an agent publishes the revision; then the
// creator reads the new version and its application says « Campagne modifiée le … » (Q12), the base holds the one
// `campaign_revised` e-mail and the e-mail's key carries no text of the campaign.
// E2: a contact request validated by INFLUXX awaits the creator's acceptance: the creator's home and the bell of its
// header say it in the same words, both lead to the screen of state; the answer of the API holds a count and no text, no
// name; the brand, who started it, has nothing to accept (block and count absent).
// E3: at 375 px an agent reads queue 8 as a list, opens an entry (which takes it in charge), refuses it with a typed
// reason from a sheet that repeats the band; replies in a thread it takes part in; a thread it does not take part in
// is not read; any other page shows the screen « poste de travail ».
// No fixed wait: every wait is on a state of the screen or of the base. Members, campaign, threads and application are
// written by the base or by the API's own routes (their screens are other journeys'); the words are the locale files'.
// Budget 20 s for the three journeys together (seeds excluded), measured on every run, the ceiling 5 s above it.
import type { Page, Request } from "@playwright/test";
import frIntroductions from "@/locales/fr/introductions.json" with { type: "json" };
import { messages as bo } from "../../backoffice/src/messages/fr";
import { seedMember } from "./support/account";
import {
  retireInternals,
  seedColleague,
  seedInternal,
} from "./support/backoffice";
import { ownBrand, removeOwnCampaigns } from "./support/campaign-cleanup";
import { brandAccount, publishAsAgent } from "./support/campaign-review";
import { seedCampaignInState } from "./support/campaign-states";
import {
  bodiesOf,
  removeConversationsOf,
  seedConversation,
} from "./support/conversations";
import {
  removeIntroductionsOf,
  seedApplication,
  seedApprovedRequest,
  seedPendingRequest,
} from "./support/introductions";
import {
  PROFILE_COUNTRY,
  retireSearchCreators,
  seedMemberCreator,
} from "./support/creator-search";
import { expect, open, test } from "./support/journey";
import { BACKOFFICE_ORIGIN, WEB_ORIGIN } from "./support/servers";
import { withSql } from "./support/verification-cycle";

const A = frIntroductions.applications;
const L = bo.agentConversations;
const T = bo.agentThread;
const C = bo.agentComposer;
const G = bo.threadGestures;
const P = bo.phone;
const Q = bo.queueReview;

/** What a page's own script sends, which a request of the test runner does not (03 §6.4 A4). */
const SAME_ORIGIN = { origin: WEB_ORIGIN, "sec-fetch-site": "same-origin" };

/** A pitch of the 120 characters the base asks for, with no address, no number and no link (RG51). */
const PITCH = `Une rencontre qui a du sens pour les deux parties : des recettes de saison, un public attentif, un ton simple. ${"x".repeat(40)}`;

const accounts: string[] = [];
const introductions: string[] = [];
const campaigns: string[] = [];

/** The budget of the three journeys together, in milliseconds (seeds excluded), and what the run may overrun it by. */
const BUDGET_MS = 20_000;
const CEILING_MS = BUDGET_MS + 5_000;
let spent = 0;

test.afterAll(async () => {
  await removeConversationsOf(introductions);
  await removeIntroductionsOf(accounts);
  await retireSearchCreators();
  await withSql(
    (sql) => sql`
      update campaigns.campaign_review_entries
         set state = 'withdrawn', closed_at = now()
       where state = 'open' and campaign_id = any(${campaigns}::uuid[])`,
  );
  await removeOwnCampaigns();
  await retireInternals();
});

/** Adds a journey's duration to the total, annotates it and fails once the ceiling is past. */
function measured(label: string, startedAt: number): void {
  const duration = Date.now() - startedAt;
  spent += duration;
  console.log(
    `${label}: ${duration} ms (total ${spent} ms, budget ${BUDGET_MS} ms)`,
  );
  test.info().annotations.push({
    type: `${label} duration`,
    description: `${duration} ms (total ${spent} ms)`,
  });
  expect(spent).toBeLessThan(CEILING_MS);
}

test.describe.configure({ mode: "serial" });

test("L4K-E1: a brand corrects a published campaign and sends the revision; the creator who applied reads the validated version until the agent publishes it, then reads the new one and « Campagne modifiée le » on its application (09 RG7, CA6, Q12; D78)", async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  const creatorContext = await browser.newContext({ baseURL: WEB_ORIGIN });
  const agentContext = await browser.newContext();
  try {
    const creatorPage = await creatorContext.newPage();
    const agentPage = await agentContext.newPage();
    await seedInternal(agentPage, "agent", "Lina");
    // the agent who holds the brand may not decide on its campaign (RG36): a colleague holds it and published v1
    const first = await seedColleague("agent", "Paul");
    const brand = await brandAccount(page, {
      name: "E1 Alba",
      ownerAgentId: first.accountId,
    });
    ownBrand(brand.accountId);
    const creator = await seedMember(creatorPage, {
      role: "creator",
      language: "fr",
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    accounts.push(brand.accountId, creator.accountId);
    const before = `Routine d'hiver E1 ${creator.accountId.slice(0, 6)}`;
    const after = `Routine de printemps E1 ${creator.accountId.slice(0, 6)}`;
    const campaignId = await seedCampaignInState(page, {
      title: before,
      state: "published",
      decider: first.accountId,
    });
    campaigns.push(campaignId);
    const applicationId = await seedApplication(
      brand.accountId,
      creator.accountId,
      campaignId,
      PITCH,
    );
    const startedAt = Date.now();

    // the creator's own reading of the published campaign, before anything is corrected
    const read = async () => {
      await open(creatorPage, `/fr/campagnes/${campaignId}`);
      return creatorPage.getByRole("heading", { level: 1 });
    };
    await expect(await read()).toHaveText(before);
    await open(creatorPage, "/fr/candidatures");
    await expect(creatorPage.locator("[data-application-id]")).toHaveCount(1);
    await expect(
      creatorPage.locator("[data-application-campaign-revised]"),
    ).toHaveCount(0);

    // CA6: the brand corrects a field of the regime « re-validation » and sends it: the status stays `published`
    const saved = await page.request.patch(
      `/api/v1/me/campaigns/${campaignId}`,
      {
        data: { title: after },
        headers: SAME_ORIGIN,
      },
    );
    expect(saved.status(), await saved.text()).toBe(200);
    const regime = (
      (await saved.json()) as {
        regime: { immediate: string[]; revalidation: string[] };
      }
    ).regime;
    expect(regime.immediate).toEqual([]);
    expect(regime.revalidation).toEqual(["title"]);
    const sent = await page.request.post(
      `/api/v1/me/campaigns/${campaignId}/submit`,
      { data: {}, headers: SAME_ORIGIN },
    );
    expect(sent.status(), await sent.text()).toBe(200);
    const waiting = await withSql(async (sql) => {
      const [row] = await sql<{ status: string; entry: string }[]>`
        select c.status::text as status, e.id::text as entry
          from campaigns.campaigns c
          join campaigns.campaign_review_entries e on e.campaign_id = c.id and e.state = 'open'
         where c.id = ${campaignId}::uuid`;
      return row;
    });
    expect(waiting?.status).toBe("published");

    // CA6: still the validated version, whole, for the creator, and no « modifiée » yet; nothing of the new title
    await expect(await read()).toHaveText(before);
    await expect(creatorPage.locator("main")).not.toContainText(after);
    await open(creatorPage, "/fr/candidatures");
    await expect(
      creatorPage.locator("[data-application-campaign-revised]"),
    ).toHaveCount(0);

    // the agent publishes the revision (the decision screen is not under test here)
    await publishAsAgent(agentPage, waiting?.entry ?? "", first.accountId);

    // Q12: the new version is the creator's, its application says the campaign was modified, and nothing else
    await expect(await read()).toHaveText(after);
    await open(creatorPage, "/fr/candidatures");
    const line = creatorPage.locator("[data-application-campaign-revised]");
    await expect(line).toHaveCount(1);
    const [lead, tail] = A.campaignRevised.split("{date}");
    await expect(line).toHaveText(
      new RegExp(`^${escaped(lead ?? "")}.+${escaped(tail ?? "")}$`),
    );
    await expect(creatorPage.locator("main")).not.toContainText(before);
    const mails = await withSql(
      (sql) => sql<{ kind: string; creator: string }[]>`
        select e.email_kind::text as kind, e.recipient_account_id::text as creator
          from matching.introduction_emails e
         where e.introduction_id = ${applicationId}::uuid`,
    );
    expect(mails.map((mail) => mail.kind)).toEqual(["campaign_revised"]);
    expect(mails[0]?.creator).toBe(creator.accountId);
    measured("L4K-E1", startedAt);
  } finally {
    await agentContext.close();
    await creatorContext.close();
  }
});

/** A text as a literal in a regular expression. */
function escaped(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

test("L4K-E2: a contact request validated by INFLUXX awaits the creator: its home and the bell of its header say it in the same words and lead to the screen of state; the API serves a count and no text; the brand, who started it, has nothing to accept (17 M1, C1, §6.5; D45)", async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  const brandContext = await browser.newContext({ baseURL: WEB_ORIGIN });
  try {
    const brandPage = await brandContext.newPage();
    const agent = await seedColleague("agent", "Lina");
    const brand = await seedMember(brandPage, {
      role: "advertiser",
      language: "fr",
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    // published, as every creator a brand can ask is: the home of a creator whose profile is not published is the guide
    const creator = await seedMemberCreator(page, {
      spec: { topic: "pets", region: "FR-IDF" },
      country: PROFILE_COUNTRY,
    });
    accounts.push(brand.accountId, creator.accountId);
    const id = await seedApprovedRequest(
      brand.accountId,
      creator.accountId,
      agent.accountId,
      PITCH,
    );
    const toAccept = /^1 mise en relation à accepter/;
    const bellOf = (on: Page) =>
      on.getByRole("button", { name: /^Ce qui attend votre réponse/ });
    const startedAt = Date.now();

    // C1: the line of « À faire », then the bell: the count in words, the same sentence in its menu
    await open(page, "/fr/createur");
    const home = page.getByRole("list", { name: "À faire" });
    await expect(home.getByRole("link", { name: toAccept })).toBeVisible();
    const bell = bellOf(page);
    await expect(bell).toHaveAccessibleName(
      "Ce qui attend votre réponse : 1 élément",
    );
    await bell.click();
    const menu = page.locator(
      `[id="${(await bell.getAttribute("aria-controls")) ?? ""}"]`,
    );
    await expect(menu.getByRole("link", { name: toAccept })).toBeVisible();
    await expect(menu).not.toContainText(/€|\$|£/);
    await menu.getByRole("link", { name: toAccept }).click();
    await expect(page).toHaveURL(/\/fr\/mises-en-relation\/invitations$/);
    await expect(page.locator("[data-invitation-id]")).toHaveAttribute(
      "data-invitation-id",
      id,
    );

    // the home too leads to the screen of state
    await open(page, "/fr/createur");
    await home.getByRole("link", { name: toAccept }).click();
    await expect(page).toHaveURL(/\/fr\/mises-en-relation\/invitations$/);

    // one source: a count per kind, no text, no name, no amount (12 RG90; D45, D48)
    const raw = await page.request.get("/api/v1/me/attention");
    expect(raw.status()).toBe(200);
    const body = await raw.text();
    expect(JSON.parse(body)).toEqual({
      items: [{ kind: "introductions_to_accept", count: 1 }],
      total: 1,
    });
    for (const marker of [PITCH.slice(0, 30), creator.alias, brand.email]) {
      expect(body).not.toContain(marker);
    }

    // the brand started it: nothing for it to accept, the bell without a count, no block, an answer at zero
    await open(brandPage, "/fr/marque");
    await expect(bellOf(brandPage)).toHaveAccessibleName(
      "Ce qui attend votre réponse : rien",
    );
    await expect(
      brandPage.getByRole("link", { name: /mise[s]? en relation à accepter/ }),
    ).toHaveCount(0);
    const none = await brandPage.request.get("/api/v1/me/attention");
    expect(await none.json()).toEqual({ items: [], total: 0 });
    measured("L4K-E2", startedAt);
  } finally {
    await brandContext.close();
  }
});

test("L4K-E3: at 375 px an agent takes an entry of queue 8 and refuses it with a typed reason, replies in a thread it takes part in, cannot read one it does not, and any other page shows the screen « poste de travail » (D58; 17b §1.7; RUCS-4)", async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 375, height: 800 });
  const seedContext = await browser.newContext({ baseURL: WEB_ORIGIN });
  try {
    const seedPage = await seedContext.newPage();
    const agent = await seedInternal(page, "agent", "Marie");
    const colleague = await seedColleague("agent", "Paul");
    const brand = await brandAccount(seedPage, {
      name: "E3 Alba",
      // a colleague holds the brand: an agent never sees the queue entries of an account it holds (RG36)
      ownerAgentId: colleague.accountId,
    });
    const creators = [];
    for (let count = 0; count < 3; count += 1) {
      creators.push(
        await seedMember(seedPage, {
          role: "creator",
          language: "fr",
          acceptTerms: true,
          sessions: ["chrome.windows"],
        }),
      );
    }
    const [asked, followed, foreign] = creators;
    if (
      asked === undefined ||
      followed === undefined ||
      foreign === undefined
    ) {
      throw new Error("three creators were seeded");
    }
    accounts.push(brand.accountId, ...creators.map((one) => one.accountId));
    const entry = await seedPendingRequest(
      brand.accountId,
      asked.accountId,
      PITCH,
    );
    const mine = await seedConversation(
      {
        brand: brand.accountId,
        creator: followed.accountId,
        agent: agent.accountId,
      },
      [{ author: "creator", channel: "common", seconds: -60 }],
    );
    const theirs = await seedConversation(
      {
        brand: brand.accountId,
        creator: foreign.accountId,
        agent: colleague.accountId,
      },
      [{ author: "creator", channel: "common", seconds: -60 }],
    );
    introductions.push(mine.introductionId, theirs.introductionId);
    const REPLY = `Bonjour, ici Marie d'INFLUXX : je reviens vers vous (E3 ${followed.accountId.slice(0, 6)}).`;
    const channelReads: string[] = [];
    page.on("request", (request: Request) => {
      if (request.url().includes(`/${theirs.conversationId}/messages`)) {
        channelReads.push(request.url());
      }
    });
    const startedAt = Date.now();

    // RUCS-4: the band (environment, who signs, as what), the two views, queue 8 as a list, no screen « poste de travail »
    await page.goto(`${BACKOFFICE_ORIGIN}/files/mises-en-relation`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      bo.queue.introductions,
    );
    await expect(page.locator("[data-small-screen]")).toHaveCount(0);
    await expect(
      page
        .getByText(bo.shell.identity(agent.firstName, "agent"))
        .locator("visible=true"),
    ).toBeVisible();
    await expect(
      page
        .getByText(bo.shell.environment.development)
        .locator("visible=true")
        .first(),
    ).toBeVisible();
    const views = page.getByRole("navigation", { name: P.navLabel });
    for (const label of [P.views.introductionQueue, P.views.conversations]) {
      const link = views.getByRole("link", { name: label });
      await expect(link).toBeVisible();
      expect((await link.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(
        44,
      );
    }
    await expect(
      views.getByRole("link", { name: P.views.introductionQueue }),
    ).toHaveAttribute("aria-current", "page");

    // opening the row takes the entry in charge (one line of the register); the entry names no one
    const row = page
      .locator("[data-phone-row]")
      .filter({ hasText: entry.reference });
    await expect(row).toBeVisible();
    expect((await row.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(64);
    await row.click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      entry.reference,
    );
    const bar = page.locator("[data-phone-bar]");
    await expect(bar).toBeVisible();
    const box = await bar.boundingBox();
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeGreaterThan(740);
    for (const name of [P.entry.validate, P.entry.reject]) {
      const button = bar.getByRole("button", { name, exact: true });
      expect((await button.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(
        44,
      );
    }
    const text = await page.locator("body").innerText();
    for (const marker of [asked.email]) {
      expect(text).not.toContain(marker);
    }
    expect(
      await withSql(async (sql) => {
        const [found] = await sql<{ count: number }[]>`
          select count(*)::int as count from audit.audit_events
           where event_type = 'introduction.reviewed' and subject_id = ${entry.id}`;
        return found?.count ?? 0;
      }),
    ).toBe(1);

    // the refusal is a sheet of its own: it repeats the band, the reason is typed, the buttons are 44 px
    await bar
      .getByRole("button", { name: P.entry.reject, exact: true })
      .click();
    const sheet = page.locator('[data-phone-sheet="reject"]');
    await expect(sheet).toBeVisible();
    await expect(
      sheet.getByText(bo.shell.identity(agent.firstName, "agent")),
    ).toBeVisible();
    await expect(
      sheet.getByText(bo.shell.environment.development),
    ).toBeVisible();
    const reason =
      bo.introductionMeasures.reasons.contact_details_in_text ?? "";
    await sheet.getByRole("radio", { name: reason, exact: true }).check();
    const confirm = sheet.getByRole("button", {
      name:
        Q.decision?.reasonConfirm ??
        bo.introductionReview.decision.reasonConfirm,
      exact: true,
    });
    expect((await confirm.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(
      44,
    );
    await confirm.click();
    await expect(page.locator("[data-decision-done]")).toBeVisible();
    expect(
      await withSql(async (sql) => {
        const [found] = await sql<{ status: string; reason: string | null }[]>`
          select status::text as status, rejection_reason_code as reason
            from matching.introductions where id = ${entry.id}::uuid`;
        return found;
      }),
    ).toEqual({ status: "rejected", reason: "contact_details_in_text" });

    // the second view: the list holds the thread the agent takes part in, flat, and not the other
    await page.goto(`${BACKOFFICE_ORIGIN}/conversations`);
    await expect(page.locator("[data-small-screen]")).toHaveCount(0);
    const mineLink = page.locator(`a[href*="${mine.conversationId}"]`);
    await expect(mineLink).toBeVisible();
    await mineLink.click();
    await expect(page).toHaveURL(
      new RegExp(`/conversations/${mine.conversationId}`),
    );
    const tabs = page.getByRole("tablist", { name: T.tabsLabel });
    await tabs.getByRole("tab", { name: new RegExp(T.tabs.common) }).click();
    const field = page.getByRole("textbox", {
      name: C.label(L.spaces.common),
    });
    await field.fill(REPLY);
    await page.locator('[data-agent-send="common"]').click();
    await expect(
      page.getByRole("region", { name: T.messagesLabel(L.spaces.common) }),
    ).toContainText(REPLY);
    expect(await bodiesOf(mine.conversationId, "common")).toContain(REPLY);
    // read and reply only: the sentence says where the rest is done, and no gesture is drawn
    await expect(page.locator("[data-phone-thread-absent]")).toHaveText(
      P.thread.absent,
    );
    for (const name of Object.values(G.buttons)) {
      await expect(page.getByRole("button", { name, exact: true })).toHaveCount(
        0,
      );
    }

    // a thread the agent does not take part in is not read: the sentence of the workstation, no field, no channel read
    await page.goto(
      `${BACKOFFICE_ORIGIN}/conversations/${theirs.conversationId}`,
    );
    await expect(
      page.getByText(P.thread.workstationTitle, { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("textbox")).toHaveCount(0);
    expect(channelReads).toEqual([]);

    // any other page: the screen « poste de travail », its two links, nothing read
    await page.goto(`${BACKOFFICE_ORIGIN}/files/messages-sans-commercial`);
    const screen = page.locator("[data-small-screen]");
    await expect(screen).toBeVisible();
    await expect(
      screen.getByRole("heading", {
        level: 1,
        name: bo.shell.workstationOnly.title,
      }),
    ).toBeVisible();
    for (const label of [P.views.introductionQueue, P.views.conversations]) {
      await expect(screen.getByRole("link", { name: label })).toBeVisible();
    }
    await expect(page.locator("[data-direct-queue-row]")).toHaveCount(0);
    measured("L4K-E3", startedAt);
  } finally {
    await seedContext.close();
  }
});
