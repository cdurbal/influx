// L4I-E1 (docs/mvp/12 RG65 to RG78, CA36, CA37, CA39, CA40; 17 §4.8; 17b §2.8; D46, D48, D78; l4i/annexe.md §Tests; archives
// line 07): an image held for review, then delivered. The brand joins an image to the common thread: it reads it « en cours
// de contrôle », and the creator, reloaded, sees no card, no unread, and the API serves it the very same bytes as before
// (RG72). An agent takes it in queue 11 and transmits it: the creator now reads the card, opens the image in large and its
// list moved. The creator then joins an image to its aparté: the agent reads it at once, the brand's API answers hold not
// a trace of it. A PDF is refused with the sentence that names the constraint, and nothing is stored. No fixed wait: every
// wait is on a state of the screen or of the base. The thread, its members and the agent are written by the base (the
// reveal and the agent's screens are other journeys); French only on both sides (D36).
import { connectAsLocalSuperuser } from "@influx/test-kit/db";
import type { Page } from "@playwright/test";
import { messages as bo } from "../../backoffice/src/messages/fr";
import frConversations from "@/locales/fr/conversations.json" with { type: "json" };
import { seedMember } from "./support/account";
import { retireInternals, seedInternal } from "./support/backoffice";
import {
  removeConversationsOf,
  seedConversation,
  takeNoteOfSupervisionNotice,
} from "./support/conversations";
import { imageFile, pdfFile } from "./support/document-image";
import { removeIntroductionsOf } from "./support/introductions";
import { expect, open, test } from "./support/journey";
import { expectNoPrice } from "./support/no-price";
import { BACKOFFICE_ORIGIN } from "./support/servers";

const DOCS = frConversations.thread.documents;
const QUEUE = bo.documentsQueue;

const accounts: string[] = [];
const introductions: string[] = [];

/**
 * The budget of L4I-E1, in milliseconds (the whole journey, seeds excluded): measured and annotated on every run; only
 * the 20 s ceiling fails the run (wall clock, L4GT-3).
 */
const BUDGET_MS = 10_000;
const CEILING_MS = 20_000;

test.afterAll(async () => {
  await removeConversationsOf(introductions);
  await removeIntroductionsOf(accounts);
  await retireInternals();
});

/** What the API serves one member about one conversation, documents included, as raw text. */
async function servedTo(page: Page, conversationId: string): Promise<string[]> {
  const paths = [
    "/api/v1/me/conversations",
    `/api/v1/me/conversations/${conversationId}`,
    `/api/v1/me/conversations/${conversationId}/messages?channel=common`,
    `/api/v1/me/conversations/${conversationId}/documents`,
  ];
  const bodies: string[] = [];
  for (const path of paths) {
    const response = await page.request.get(path);
    expect(response.status()).toBe(200);
    bodies.push(await response.text());
  }
  return bodies;
}

type StoredDocument = {
  id: string;
  channel: string;
  stored: boolean;
  available: boolean;
  status: string | null;
};

/** The documents of a conversation as the base holds them (the journey reads them, never the screens). */
async function storedIn(conversationId: string): Promise<StoredDocument[]> {
  const sql = connectAsLocalSuperuser({ max: 1 });
  try {
    const rows = await sql<
      {
        id: string;
        channel: string;
        available: boolean;
        status: string | null;
      }[]
    >`
      select id::text, channel::text, available_at is not null as available, moderation_status::text as status
        from messaging.documents
       where conversation_id = ${conversationId}::uuid
       order by created_at`;
    return rows.map((row) => ({ ...row, stored: true }));
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** « Ajouter un document »: the image, its label, « Ajouter », then « Déposer le document »; the draft is gone once it is deposited. */
async function attach(
  page: Page,
  space: "common" | "private",
  label: string,
): Promise<void> {
  await page.locator(`[data-thread-document-add='${space}']`).click();
  const menu = page.locator(`[data-thread-document-menu='${space}']`);
  await expect(menu).toBeVisible();
  await menu
    .locator("[data-thread-document-input]")
    .setInputFiles(imageFile("brief-final-0612345678.png"));
  await menu.locator("select").selectOption(label);
  await menu.locator("[data-thread-document-menu-confirm]").click();
  const draft = page.locator(`[data-thread-document-draft='${space}']`);
  await expect(draft).toBeVisible();
  await draft.locator("[data-thread-document-deposit]").click();
  await expect(draft).toHaveCount(0);
  // L4IU-J2: the focus goes back to the field and the page says it (the shared live region, C29)
  await expect(page.locator(`[data-thread-field='${space}']`)).toBeFocused();
  await expect(page.locator("[data-announcer]")).toHaveText(
    space === "common"
      ? DOCS.notice.depositedCommon
      : DOCS.notice.depositedPrivate,
  );
}

test("L4I-E1: the brand joins an image to the common thread and the creator sees nothing; an agent transmits it from queue 11 and the creator reads it in large; the creator joins an image to its aparté, the agent reads it at once and the brand sees nothing; a PDF is refused (12 RG65 to RG78; CA36, CA37, CA39, CA40)", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  const contexts = [
    await browser.newContext(),
    await browser.newContext(),
    await browser.newContext(),
  ];
  const [creatorContext, brandContext, agentContext] = contexts as [
    (typeof contexts)[number],
    (typeof contexts)[number],
    (typeof contexts)[number],
  ];
  try {
    const creatorPage = await creatorContext.newPage();
    const brandPage = await brandContext.newPage();
    const agentPage = await agentContext.newPage();
    for (const side of [creatorPage, brandPage, agentPage]) {
      await side.setViewportSize({ width: 1280, height: 900 });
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
    const agent = await seedInternal(agentPage, "agent", "Lina");
    const thread = await seedConversation(
      {
        brand: brand.accountId,
        creator: creator.accountId,
        agent: agent.accountId,
      },
      [{ author: "advertiser", channel: "common", seconds: -60 }],
    );
    introductions.push(thread.introductionId);
    const threadPath = `/fr/mises-en-relation/conversations/${thread.conversationId}`;
    const startedAt = Date.now();

    // the creator has read the thread: what the API serves it now is the reference of RG72
    await open(creatorPage, threadPath);
    await expect(
      creatorPage.locator("[data-thread-space='common']"),
    ).toBeVisible();
    await expect
      .poll(async () => (await servedTo(creatorPage, thread.conversationId))[0])
      .toContain('"unreadCommon":0');
    const creatorBefore = await servedTo(creatorPage, thread.conversationId);

    // RG65, RG72: the brand joins an image to the common thread and reads it « en cours de contrôle »
    await open(brandPage, threadPath);
    await attach(brandPage, "common", "brief");
    const pending = brandPage.locator(
      "[data-thread-space='common'] [data-thread-document='pending']",
    );
    await expect(pending).toHaveCount(1);
    await expect(
      pending.locator("[data-thread-document-status]"),
    ).toContainText("En cours de contrôle");
    // the name of the file is never drawn (RG69, D46)
    await expect(brandPage.locator("body")).not.toContainText("0612345678");
    const held = await storedIn(thread.conversationId);
    expect(held).toHaveLength(1);
    expect(held[0]?.channel).toBe("common");
    expect(held[0]?.available).toBe(false);

    // RG72, CA37: the creator, reloaded, sees no card and no unread; the API serves it the same answers as before
    await open(creatorPage, threadPath);
    await expect(
      creatorPage.locator("[data-thread-space='common']"),
    ).toBeVisible();
    await expect(creatorPage.locator("[data-thread-document]")).toHaveCount(0);
    await expect(creatorPage.locator("[data-thread-unread]")).toHaveCount(0);
    expect(await servedTo(creatorPage, thread.conversationId)).toEqual(
      creatorBefore,
    );

    // queue 11: the agent finds it, takes it by opening it, reads the image and transmits it
    await agentPage.goto(`${BACKOFFICE_ORIGIN}/files/documents`);
    await agentPage
      .getByRole("link", { name: QUEUE.openEntryOf(thread.reference, "Brief") })
      .click();
    await expect(agentPage.locator("[data-document-image]")).toBeVisible();
    await agentPage.locator("[data-document-approve]").click();
    await agentPage.locator("[data-document-approve-confirm]").click();
    await expect(
      agentPage.getByText(
        bo.documentsReview.decision.decidedNotice(
          thread.reference,
          bo.documentsReview.decision.approvedWord,
        ),
      ),
    ).toBeVisible();
    expectNoPrice(await agentPage.locator("body").innerText(), "L4I-E1 queue");
    await expect
      .poll(async () => (await storedIn(thread.conversationId))[0]?.available)
      .toBe(true);

    // RG74: the creator now reads the card, at the date of the transmission, and opens the image in large
    const creatorAfter = await servedTo(creatorPage, thread.conversationId);
    expect(creatorAfter[0]).toContain('"unreadCommon":1');
    expect(creatorAfter[3]).not.toBe(creatorBefore[3]);
    await open(creatorPage, threadPath);
    const card = creatorPage.locator(
      "[data-thread-space='common'] [data-thread-document='available']",
    );
    await expect(card).toHaveCount(1);
    await expect(card).toContainText("Brief");
    await card.locator("[data-thread-document-open]").click();
    await expect(
      creatorPage.locator("[data-thread-document-image]"),
    ).toBeVisible();
    await creatorPage.locator("[data-thread-document-close]").click();

    // RG71, RG74: the creator joins an image to its aparté; it is available at once
    await creatorPage.locator("[data-thread-tab='private']").click();
    await attach(creatorPage, "private", "planning");
    await expect(
      creatorPage.locator(
        "[data-thread-space='private'] [data-thread-document='available']",
      ),
    ).toHaveCount(1);
    const afterAparte = await storedIn(thread.conversationId);
    const aparte = afterAparte.find((row) => row.channel === "creator_private");
    expect(aparte?.available).toBe(true);

    // the agent reads it aussitôt, in the creator's aparté, without going through queue 11
    await agentPage.goto(
      `${BACKOFFICE_ORIGIN}/conversations/${thread.conversationId}/createur`,
    );
    const agentCard = agentPage.locator(
      `[data-agent-document-id='${aparte?.id ?? ""}']`,
    );
    await expect(agentCard).toHaveAttribute("data-agent-document", "available");

    // RG71, invariant 2: the brand reads nothing of it, the raw answers of the API comprised
    await open(brandPage, threadPath);
    await expect(
      brandPage.locator("[data-thread-space='common']"),
    ).toBeVisible();
    await expect(
      brandPage.locator("[data-thread-document-channel='private']"),
    ).toHaveCount(0);
    const brandServed = (await servedTo(brandPage, thread.conversationId)).join(
      "\n",
    );
    expect(brandServed).not.toContain(aparte?.id ?? "unreachable");
    expect(brandServed).not.toContain("creator_private");

    // CA36: a PDF is refused with the sentence that names the constraint; nothing is stored
    await creatorPage.locator("[data-thread-document-add='private']").click();
    const menu = creatorPage.locator("[data-thread-document-menu='private']");
    await menu
      .locator("[data-thread-document-input]")
      .setInputFiles(pdfFile("contrat.pdf"));
    await expect(menu.getByText(DOCS.failure.type)).toBeVisible();
    await menu.locator("[data-thread-document-menu-cancel]").click();
    expect(await storedIn(thread.conversationId)).toHaveLength(2);

    // the budget of L4I-E1, measured here and read by whoever runs the suite
    const measured = Date.now() - startedAt;
    console.log(`L4I-E1: ${measured} ms (budget ${BUDGET_MS} ms)`);
    test.info().annotations.push({
      type: "L4I-E1 duration",
      description: `${measured} ms`,
    });
    expect(measured).toBeLessThan(CEILING_MS);
  } finally {
    for (const context of contexts) {
      await context.close();
    }
  }
});
