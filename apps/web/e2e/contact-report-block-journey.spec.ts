// L4H-E1 (docs/mvp/12 RG42 to RG50, RG79 to RG89, CA20, CA22, CA24, CA42 to CA45; 17 §4.7; D30, D46, D48, D78; l4h/modele.md
// §8; archives/jalons/l4h line 11): a number written in a thread, from the warning to the block. The creator writes a
// phone number: before anything is sent the screen shows the passage and « Modifier » / « Envoyer quand même », and the
// base holds no message and no detection; « Modifier » gives the draft back, « Envoyer quand même » sends it byte for byte
// and the base writes one detection (type, range, the two indicators), never the text. The brand reads the message whole,
// with no mark and no word of a detection, the raw answers of the API comprised; it reports it, the creator's answers do
// not change. An agent takes the report in queue 10 and decides; the brand reads « traité », never the measure. The brand
// then blocks: the writing in « À trois » closes for both, the reading stays, a system message says it and the commercial
// is alerted. No fixed wait: every wait is on a state of the screen or of the base. The thread, its members and the agent
// are written by the base (the reveal and the agent's screens are other journeys); French only on both sides (D36).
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
import { removeIntroductionsOf } from "./support/introductions";
import { expect, open, test } from "./support/journey";
import { expectNoPrice } from "./support/no-price";
import { BACKOFFICE_ORIGIN } from "./support/servers";

const THREAD = frConversations.thread;
const QUEUE = bo.reportsQueue;
const REVIEW = bo.reportsReview;

const accounts: string[] = [];
const introductions: string[] = [];

/**
 * The budget of L4H-E1, in milliseconds (modele.md §8: the whole journey, seeds excluded): measured and
 * annotated on every run; only the 20 s ceiling of the jalon fails the run (wall clock, L4GT-3).
 */
const BUDGET_MS = 10_000;
const CEILING_MS = 20_000;

const NUMBER = "06 12 34 56 78";
const TEXT = `Appelle-moi au ${NUMBER} pour en parler (E1)`;

test.afterAll(async () => {
  await removeConversationsOf(introductions);
  await removeIntroductionsOf(accounts);
  await retireInternals();
});

/** What the API serves one member about one conversation, as raw text. */
async function servedTo(page: Page, conversationId: string): Promise<string[]> {
  const paths = [
    "/api/v1/me/conversations",
    `/api/v1/me/conversations/${conversationId}`,
    `/api/v1/me/conversations/${conversationId}/messages?channel=common`,
  ];
  const bodies: string[] = [];
  for (const path of paths) {
    const response = await page.request.get(path);
    expect(response.status()).toBe(200);
    bodies.push(await response.text());
  }
  return bodies;
}

type StoredDetection = {
  body: string;
  type: string;
  start: number;
  end: number;
  warned: boolean;
  sentAnyway: boolean;
};

/** The messages of the common space and the detections written for them, as the base holds them. */
async function storedIn(conversationId: string): Promise<{
  bodies: string[];
  detections: StoredDetection[];
}> {
  const sql = connectAsLocalSuperuser({ max: 1 });
  try {
    const bodies = await sql<{ body: string }[]>`
      select body from messaging.messages
       where conversation_id = ${conversationId}::uuid and kind = 'member' and channel = 'common'
       order by created_at`;
    const detections = await sql<
      {
        body: string;
        type: string;
        start: number;
        end: number;
        warned: boolean;
        sent_anyway: boolean;
      }[]
    >`
      select m.body, d.detection_type::text as type, d.match_start as start, d.match_end as end,
             d.warned_before_send as warned, d.sent_despite_warning as sent_anyway
        from messaging.contact_detections d
        join messaging.messages m on m.id = d.message_id
       where m.conversation_id = ${conversationId}::uuid`;
    return {
      bodies: bodies.map((row) => row.body),
      detections: detections.map((row) => ({
        body: row.body,
        type: row.type,
        start: row.start,
        end: row.end,
        warned: row.warned,
        sentAnyway: row.sent_anyway,
      })),
    };
  } finally {
    await sql.end({ timeout: 1 });
  }
}

async function stateOf(conversationId: string): Promise<{
  report: string | null;
  outcome: string | null;
  blocks: number;
  alerts: number; // AL75, the block alert (the commercial responsible)
}> {
  const sql = connectAsLocalSuperuser({ max: 1 });
  try {
    const [report] = await sql<{ status: string; outcome: string | null }[]>`
      select status, outcome_code as outcome from messaging.reports
       where conversation_id = ${conversationId}::uuid`;
    const [blocks] = await sql<{ n: number }[]>`
      select count(*)::int as n
        from matching.party_blocks b
        join matching.introductions i
          on i.advertiser_account_id = b.advertiser_account_id
         and i.creator_account_id = b.creator_account_id
        join messaging.conversations c on c.introduction_id = i.id
       where c.id = ${conversationId}::uuid and b.lifted_at is null`;
    const [alerts] = await sql<{ n: number }[]>`
      select count(*)::int as n
        from backoffice.alert_instances a
        join matching.party_blocks b on b.id::text = a.subject_id
        join matching.introductions i
          on i.advertiser_account_id = b.advertiser_account_id
         and i.creator_account_id = b.creator_account_id
        join messaging.conversations c on c.introduction_id = i.id
       where c.id = ${conversationId}::uuid and a.alert_code = 'AL75'`;
    return {
      report: report === undefined ? null : report.status,
      outcome: report?.outcome ?? null,
      blocks: blocks?.n ?? 0,
      alerts: alerts?.n ?? 0,
    };
  } finally {
    await sql.end({ timeout: 1 });
  }
}

test("L4H-E1: a creator writes a number, sees the warning, sends anyway; the brand reads the message whole with no sign, reports it; an agent decides; the brand reads « traité », then blocks and the writing closes for both (12 RG42 to RG50, RG79 to RG89; CA20, CA22, CA24, CA42 to CA45)", async ({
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

    // CA20: « Envoyer » with a number: the passage is marked and the two actions are offered; nothing is sent, nothing stored
    await open(creatorPage, threadPath);
    const field = creatorPage.locator("[data-thread-field='common']");
    await field.fill(TEXT);
    await creatorPage.locator("[data-thread-send='common']").click();
    const warning = creatorPage.locator("[data-thread-warning]");
    await expect(warning).toBeVisible();
    // announced in two sentences by the page's live region, not by the panel (which holds the draft)
    const announced = creatorPage.locator("[data-announcer]");
    await expect(announced).toContainText(THREAD.warning.title);
    await expect(announced).not.toContainText(NUMBER);
    await expect(warning).not.toHaveAttribute("role", "alert");
    await expect(warning.locator("[data-thread-passage]")).toHaveText(
      new RegExp(`^${NUMBER}`),
    );
    await expect(
      warning.getByRole("button", { name: THREAD.warning.amend }),
    ).toBeVisible();
    await expect(
      warning.getByRole("button", { name: THREAD.warning.sendAnyway }),
    ).toBeVisible();
    const held = await storedIn(thread.conversationId);
    expect(held.bodies.some((body) => body.includes(NUMBER))).toBe(false);
    expect(held.detections).toEqual([]);

    // « Modifier »: the draft comes back as it was, still not sent
    await warning.getByRole("button", { name: THREAD.warning.amend }).click();
    await expect(field).toHaveValue(TEXT);
    await expect(warning).toHaveCount(0);

    // CA22: « Envoyer quand même »: the message leaves as it was written, one detection with its range, never the text
    await creatorPage.locator("[data-thread-send='common']").click();
    await expect(warning).toBeVisible();
    await warning
      .getByRole("button", { name: THREAD.warning.sendAnyway })
      .click();
    await expect(
      creatorPage
        .locator("[data-thread-space='common'] [data-thread-bubble='self']")
        .filter({ hasText: "pour en parler (E1)" }),
    ).toHaveCount(1);
    const sent = await storedIn(thread.conversationId);
    expect(sent.bodies).toContain(TEXT);
    expect(sent.detections).toHaveLength(1);
    const [detection] = sent.detections;
    expect(detection?.body).toBe(TEXT);
    expect(detection?.type).toBe("phone");
    expect(detection?.warned).toBe(true);
    expect(detection?.sentAnyway).toBe(true);
    expect(
      TEXT.slice(detection?.start ?? 0, detection?.end ?? 0).replace(/\D/g, ""),
    ).toBe("0612345678");

    // CA24: the brand reads the message whole, no mark, no warning, and not a word of a detection in the answers
    await open(brandPage, threadPath);
    const received = brandPage
      .locator("[data-thread-space='common'] [data-thread-bubble='other']")
      .filter({ hasText: "pour en parler (E1)" });
    await expect(received).toHaveCount(1);
    await expect(received).toContainText(TEXT);
    await expect(brandPage.locator("[data-thread-passage]")).toHaveCount(0);
    await expect(brandPage.locator("[data-thread-warning]")).toHaveCount(0);
    const brandServed = await servedTo(brandPage, thread.conversationId);
    expect(brandServed.join("\n")).toContain(TEXT);
    for (const body of brandServed) {
      expect(body).not.toMatch(
        /detect|warned|sent_despite|contact_warning|match_start/i,
      );
    }

    // CA42: the brand reports that message; it is confirmed, the thread stays open, and the creator learns nothing (RG83)
    const creatorBefore = await servedTo(creatorPage, thread.conversationId);
    await received.locator("[data-thread-report-message]").click();
    const dialog = brandPage.locator("[data-thread-safety-dialog='report']");
    await expect(dialog).toBeVisible();
    await dialog
      .getByRole("radio", {
        name: THREAD.safety.reasons.report.tentative_de_sortie_de_plateforme,
      })
      .check();
    await dialog.locator("[data-thread-safety-submit='report']").click();
    await expect(
      dialog.locator("[data-thread-safety-done='report']"),
    ).toContainText("supervisée");
    await dialog.locator("[data-thread-safety-close]").click();
    await expect(
      brandPage.locator("[data-thread-field='common']"),
    ).toBeVisible();
    expect(await servedTo(creatorPage, thread.conversationId)).toEqual(
      creatorBefore,
    );
    expect((await stateOf(thread.conversationId)).report).toBe("open");

    // queue 10: the agent finds the report, takes it by opening it, and decides « Sans suite »
    await agentPage.goto(`${BACKOFFICE_ORIGIN}/files/signalements`);
    await agentPage
      .getByRole("link", {
        name: QUEUE.openEntryOf(
          thread.reference,
          QUEUE.reasons.tentative_de_sortie_de_plateforme ?? "",
        ),
      })
      .click();
    await agentPage.getByRole("button", { name: REVIEW.decision.open }).click();
    const panel = agentPage.getByRole("form", {
      name: REVIEW.decision.panelTitle,
    });
    await panel.getByLabel(REVIEW.decision.outcomes.sans_suite ?? "").check();
    await panel.getByRole("button", { name: REVIEW.decision.confirm }).click();
    await expect(agentPage.locator("[data-decision-done]")).toBeVisible();
    await expect
      .poll(async () => (await stateOf(thread.conversationId)).outcome)
      .toBe("sans_suite");
    expectNoPrice(await agentPage.locator("body").innerText(), "L4H-E1 queue");

    // CA43, RG84: the brand reads « traité » and nothing of the measure
    await open(brandPage, threadPath);
    await brandPage.locator("[data-thread-sheet-toggle]").click();
    await expect(brandPage.locator("[data-thread-reports]")).toHaveText(
      "1 signalement traité",
    );
    expect(
      await brandPage.locator("[data-thread-sheet]").innerText(),
    ).not.toContain("sans_suite");

    // CA45: the brand blocks; the writing in « À trois » closes for both, the reading stays, the commercial is alerted
    await brandPage.locator("[data-thread-block]").click();
    const blockDialog = brandPage.locator(
      "[data-thread-safety-dialog='block']",
    );
    await expect(blockDialog).toBeVisible();
    await blockDialog
      .getByRole("radio", { name: THREAD.safety.reasons.block.not_interested })
      .check();
    await blockDialog.locator("[data-thread-safety-submit='block']").click();
    await expect(
      blockDialog.locator("[data-thread-safety-done='block']"),
    ).toBeVisible();
    await expect
      .poll(async () => (await stateOf(thread.conversationId)).alerts)
      .toBe(1);
    expect((await stateOf(thread.conversationId)).blocks).toBe(1);
    for (const side of [brandPage, creatorPage]) {
      await open(side, threadPath);
      await expect(
        side.locator("[data-thread-encart='blocked']"),
      ).toBeVisible();
      await expect(side.locator("[data-thread-field='common']")).toHaveCount(0);
      await expect(
        side
          .locator("[data-thread-space='common'] [data-thread-bubble]")
          .filter({ hasText: "pour en parler (E1)" }),
      ).toHaveCount(1);
      await expect(side.locator("[data-thread-system]")).not.toHaveCount(0);
    }
    // nothing was deleted: the message and its detection are still there, the report is decided
    const end = await storedIn(thread.conversationId);
    expect(end.bodies).toContain(TEXT);
    expect(end.detections).toHaveLength(1);

    // the budget of L4H-E1, measured here and read by whoever runs the suite
    const measured = Date.now() - startedAt;
    console.log(`L4H-E1: ${measured} ms (budget ${BUDGET_MS} ms)`);
    test.info().annotations.push({
      type: "L4H-E1 duration",
      description: `${measured} ms`,
    });
    expect(measured).toBeLessThan(CEILING_MS);
  } finally {
    for (const context of contexts) {
      await context.close();
    }
  }
});
