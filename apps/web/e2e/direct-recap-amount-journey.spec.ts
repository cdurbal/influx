// L4J-E1 to E3 (docs/mvp/12 RG147 to RG166, CA85, CA88 to CA92; 03 C(50), C(52), C(53); 17 §4.7, §4.8; 17b §2; D46, D48,
// D78; l4j/annexe.md §Tests; archives line 11): the three journeys of the jalon.
// E1: a creator without any introduction writes to INFLUXX (« Écrire à INFLUXX », a subject, a first message); the
// exchange waits in queue 16 « Messages sans commercial »; an agent takes it and answers; the creator reads « INFLUXX
// vous répond ici » then the answer, and never the name of an agent who is not in the exchange (RG149).
// E2: an agent proposes a recap in the common thread; the brand then the creator each agree once; one `recap.agreed`
// in the thread and one in the register; the agent's card holds no gesture of agreement (RG156, RG158, RG160, RG161).
// E3: the creator writes « 4 550 € » in its aparté; the agent writes « 4550 EUR » to the brand; the alert names the
// creator and no amount; sent anyway; the brand reads it and nothing, on any screen or in any answer of the API of
// either member, says that an alert was shown (RG162 to RG166, CA90).
// No fixed wait: every wait is on a state of the screen or of the base. The threads, their members and the agent of E2
// and E3 are written by the base (the reveal and the agent's other screens are other journeys); French only (D36).
import { connectAsLocalSuperuser } from "@influx/test-kit/db";
import type { Page } from "@playwright/test";
import { messages as bo } from "../../backoffice/src/messages/fr";
import frConversations from "@/locales/fr/conversations.json" with { type: "json" };
import { seedMember } from "./support/account";
import {
  retireInternals,
  seedColleague,
  seedInternal,
} from "./support/backoffice";
import {
  removeConversationsOf,
  removeDirectExchangesOf,
  seedConversation,
  takeNoteOfSupervisionNotice,
} from "./support/conversations";
import { removeIntroductionsOf } from "./support/introductions";
import { expect, open, test } from "./support/journey";
import { expectNoPrice } from "./support/no-price";
import { BACKOFFICE_ORIGIN } from "./support/servers";

const THREAD = frConversations.thread;
const L = bo.agentConversations;
const T = bo.agentThread;
const RECAP = bo.agentRecap;
const WARNING = bo.agentComposer.amountWarning;

const accounts: string[] = [];
const introductions: string[] = [];

/**
 * The budget of the three journeys together, in milliseconds (seeds excluded): measured and annotated on every run;
 * only the ceiling, half as much again, fails the run (wall clock, L4GT-3).
 */
const BUDGET_MS = 15_000;
const CEILING_MS = BUDGET_MS * 1.5;
let spent = 0;

test.afterAll(async () => {
  await removeDirectExchangesOf(accounts);
  await removeConversationsOf(introductions);
  await removeIntroductionsOf(accounts);
  await retireInternals();
});

/** Adds a journey's duration to the total, annotates it and fails once the ceiling of the three is past. */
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

/** What the API serves one member about one conversation and one of its channels, as raw text. */
async function servedTo(
  page: Page,
  conversationId: string,
  channels: readonly string[],
): Promise<string[]> {
  const paths = [
    "/api/v1/me/conversations",
    `/api/v1/me/conversations/${conversationId}`,
    ...channels.map(
      (channel) =>
        `/api/v1/me/conversations/${conversationId}/messages?channel=${channel}`,
    ),
  ];
  const bodies: string[] = [];
  for (const path of paths) {
    const response = await page.request.get(path);
    expect(response.status(), path).toBe(200);
    bodies.push(await response.text());
  }
  return bodies;
}

async function inBase<T>(
  read: (sql: ReturnType<typeof connectAsLocalSuperuser>) => Promise<T>,
): Promise<T> {
  const sql = connectAsLocalSuperuser({ max: 1 });
  try {
    return await read(sql);
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** The direct exchange of a member, as the base holds it. */
async function directOf(accountId: string): Promise<{
  id: string;
  subject: string | null;
  introduction: string | null;
  owner: string | null;
  agents: string[];
}> {
  return inBase(async (sql) => {
    const [row] = await sql<
      {
        id: string;
        subject: string | null;
        introduction: string | null;
        owner: string | null;
        agents: string[];
      }[]
    >`
      select c.id::text, c.subject, c.introduction_id::text as introduction, c.owner_agent_id::text as owner,
             coalesce((select array_agg(a.account_id::text) from messaging.conversation_participants a
                        where a.conversation_id = c.id and a.participant_role = 'agent'), '{}') as agents
        from messaging.conversations c
        join messaging.conversation_participants p
          on p.conversation_id = c.id and p.account_id = ${accountId}::uuid
       where c.kind = 'direct'`;
    if (row === undefined) {
      throw new Error("no direct exchange for this member");
    }
    return row;
  });
}

test.describe.configure({ mode: "serial" });

test("L4J-E1: a creator without any introduction writes to INFLUXX; the exchange waits in queue 16, an agent takes it and answers, and the creator reads « INFLUXX vous répond ici » then the answer, never the name of another agent (12 RG147 to RG150; CA85)", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  const agentContext = await browser.newContext();
  try {
    const agentPage = await agentContext.newPage();
    await agentPage.setViewportSize({ width: 1280, height: 900 });
    const creator = await seedMember(page, {
      role: "creator",
      language: "fr",
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    accounts.push(creator.accountId);
    await takeNoteOfSupervisionNotice(creator.accountId);
    const answering = await seedInternal(agentPage, "agent", "Lina");
    // a colleague who is not in the exchange: his name must never reach the creator
    const colleague = await seedColleague("agent", "Mireille");
    const SUBJECT = `Une question sur mon profil (${creator.accountId.slice(0, 6)})`;
    const FIRST = "Bonjour, pouvez-vous m'aider à préciser mon profil (E1) ?";
    const ANSWER = "Bonjour, Lina d'INFLUXX : voici comment faire (E1).";
    const startedAt = Date.now();

    // RG147, RG148: « Écrire à INFLUXX », a subject, then the member's own space, with the sentence of RG149
    await open(page, "/fr/mises-en-relation/conversations");
    await page.locator("[data-direct-open]").click();
    await expect(page.locator("[data-direct-dialog]")).toBeVisible();
    await page
      .locator("[data-direct-dialog]")
      .getByLabel(THREAD.direct.dialog.label)
      .fill(SUBJECT);
    await page.locator("[data-direct-submit]").click();
    await expect(page.locator("[data-thread-direct-answer]")).toHaveText(
      THREAD.direct.answersHere,
    );
    await expect(page).toHaveURL(/\/conversations\/[0-9a-f-]+\/prive$/);
    await expect(page.locator("[data-thread-space='common']")).toHaveCount(0);
    const field = page.locator("[data-thread-field='private']");
    await field.fill(FIRST);
    await page.locator("[data-thread-send='private']").click();
    await expect(
      page
        .locator("[data-thread-space='private'] [data-thread-bubble='self']")
        .filter({ hasText: FIRST }),
    ).toHaveCount(1);
    await expect(field).toHaveValue("");

    // CA85: no introduction, no responsible, no agent in the exchange: it waits in the queue
    const waiting = await directOf(creator.accountId);
    expect(waiting.subject).toBe(SUBJECT);
    expect(waiting.introduction).toBeNull();
    expect(waiting.owner).toBeNull();
    expect(waiting.agents).toEqual([]);
    const beforeAnswer = (
      await servedTo(page, waiting.id, ["creator_private"])
    ).join("\n");
    for (const name of ["Lina", "Mireille"]) {
      expect(beforeAnswer, `${name} before the take`).not.toContain(name);
    }

    // queue 16: the agent finds the entry by its subject, reads no text of the message, and takes it
    await agentPage.goto(`${BACKOFFICE_ORIGIN}/files/messages-sans-commercial`);
    const entry = agentPage.locator(`[data-direct-queue-row='${waiting.id}']`);
    await expect(entry).toBeVisible();
    await expect(entry.locator("[data-direct-queue-subject]")).toHaveText(
      SUBJECT,
    );
    await expect(agentPage.locator("body")).not.toContainText(FIRST);
    await entry.locator("[data-direct-take]").click();
    await expect(agentPage).toHaveURL(
      new RegExp(`/conversations/${waiting.id}/createur$`),
    );

    // the agent answers in the member's own aparté, the only space of a direct exchange
    await agentPage
      .getByRole("textbox", {
        name: bo.agentComposer.label(L.spaces.creator_private),
      })
      .fill(ANSWER);
    await agentPage.locator('[data-agent-send="creator_private"]').click();
    await expect(
      agentPage.getByRole("region", {
        name: T.messagesLabel(L.spaces.creator_private),
      }),
    ).toContainText(ANSWER);
    const taken = await directOf(creator.accountId);
    expect(taken.owner).toBe(answering.accountId);
    expect(taken.agents).toEqual([answering.accountId]);

    // RG149: the creator reads the answer under the name of the agent who gives it, and never that of a colleague
    await open(page, `/fr/mises-en-relation/conversations/${waiting.id}/prive`);
    const bubble = page
      .locator("[data-thread-space='private'] [data-thread-bubble='agent']")
      .filter({ hasText: ANSWER });
    await expect(bubble).toHaveCount(1);
    await expect(bubble).toContainText("Lina");
    await expect(page.locator("[data-thread-direct-answer]")).toHaveText(
      THREAD.direct.answersHere,
    );
    const body = await page.locator("body").innerText();
    expect(body).not.toContain(colleague.firstName);
    expectNoPrice(body, "L4J-E1 creator's thread");
    const afterAnswer = (
      await servedTo(page, waiting.id, ["creator_private"])
    ).join("\n");
    expect(afterAnswer).toContain("Lina");
    expect(afterAnswer).not.toContain(colleague.firstName);
    expect(afterAnswer).not.toContain(colleague.accountId);
    measured("L4J-E1", startedAt);
  } finally {
    await agentContext.close();
  }
});

/** A revealed thread of a brand and a creator followed by an agent signed in on `agentPage`, a message in « À trois ». */
async function seedThread(
  brandPage: Page,
  creatorPage: Page,
  agentPage: Page,
  agentName: string,
) {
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
  const agent = await seedInternal(agentPage, "agent", agentName);
  for (const side of [brandPage, creatorPage, agentPage]) {
    await side.setViewportSize({ width: 1280, height: 900 });
  }
  const thread = await seedConversation(
    {
      brand: brand.accountId,
      creator: creator.accountId,
      agent: agent.accountId,
    },
    [{ author: "advertiser", channel: "common", seconds: -60 }],
  );
  introductions.push(thread.introductionId);
  return { brand, creator, agent, thread };
}

test("L4J-E2: an agent proposes a recap in the common thread; the brand then the creator each agree once; one `recap.agreed`; the agent's card holds no gesture of agreement (12 RG156 to RG161; CA88, CA89)", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  const contexts = [await browser.newContext(), await browser.newContext()];
  const [creatorContext, agentContext] = contexts as [
    (typeof contexts)[number],
    (typeof contexts)[number],
  ];
  try {
    const brandPage = page;
    const creatorPage = await creatorContext.newPage();
    const agentPage = await agentContext.newPage();
    const { thread } = await seedThread(
      brandPage,
      creatorPage,
      agentPage,
      "Alix",
    );
    const DELIVERABLES = "Deux reels et une story sur le compte du créateur";
    const SCHEDULE = "Publication à la mi-mars, après validation";
    const memberPath = `/fr/mises-en-relation/conversations/${thread.conversationId}`;
    const startedAt = Date.now();

    // RG156: the agent proposes; the dialog is empty (no campaign), the two required fields are written
    await agentPage.goto(
      `${BACKOFFICE_ORIGIN}/conversations/${thread.conversationId}`,
    );
    await agentPage.locator("[data-agent-recap-open]").click();
    await agentPage
      .locator("[data-agent-recap-field='deliverables']")
      .fill(DELIVERABLES);
    await agentPage
      .locator("[data-agent-recap-field='schedule']")
      .fill(SCHEDULE);
    await agentPage.locator("[data-agent-recap-submit]").click();
    const agentCard = agentPage.locator("[data-agent-recap='in-force']");
    await expect(agentCard).toHaveCount(1);
    await expect(agentCard).toContainText(DELIVERABLES);
    // RG158, RG161: nothing for the agent to agree, the mention of the card, « contrat » nowhere else
    await expect(
      agentCard.getByRole("button", { name: THREAD.recap.agree }),
    ).toHaveCount(0);
    await expect(agentCard.locator("[data-agent-recap-notice]")).toHaveText(
      RECAP.card.notice,
    );
    await expect(agentCard.locator("[data-agent-recap-party]")).toHaveCount(2);
    await expect(
      agentCard.locator("[data-agent-recap-party][data-agreed]"),
    ).toHaveCount(0);
    expectNoPrice(await agentCard.innerText(), "L4J-E2 agent's card");

    const { state: stateBefore } = await stateOf(thread.conversationId);
    // RG158: the brand reads the card in « À trois » and agrees; the creator has not agreed yet
    await open(brandPage, memberPath);
    const brandCard = brandPage.locator("[data-thread-recap='in-force']");
    await expect(brandCard).toContainText(DELIVERABLES);
    await expect(brandCard.locator("[data-thread-recap-notice]")).toHaveText(
      THREAD.recap.notice,
    );
    await brandCard.locator("[data-thread-recap-agree]").click();
    await expect(
      brandCard.locator("[data-thread-recap-party='advertiser'][data-agreed]"),
    ).toHaveCount(1);
    await expect(brandCard.locator("[data-thread-recap-agree]")).toHaveCount(0);
    await expect(
      brandCard.locator("[data-thread-recap-party='creator'][data-agreed]"),
    ).toHaveCount(0);
    expect(await recapFacts(thread.conversationId)).toEqual({
      recaps: 1,
      agreements: ["advertiser"],
      agreedInThread: 0,
      agreedInRegister: 0,
    });

    // then the creator: the second agreement writes the card of the thread and the register, once
    await open(creatorPage, memberPath);
    const creatorCard = creatorPage.locator("[data-thread-recap='in-force']");
    await expect(
      creatorCard.locator(
        "[data-thread-recap-party='advertiser'][data-agreed]",
      ),
    ).toHaveCount(1);
    await creatorCard.locator("[data-thread-recap-agree]").click();
    await expect(
      creatorCard.locator("[data-thread-recap-party='creator'][data-agreed]"),
    ).toHaveCount(1);
    await expect(creatorCard.locator("[data-thread-recap-agree]")).toHaveCount(
      0,
    );
    await expect
      .poll(
        async () => (await recapFacts(thread.conversationId)).agreedInThread,
      )
      .toBe(1);
    expect(await recapFacts(thread.conversationId)).toEqual({
      recaps: 1,
      agreements: ["advertiser", "creator"],
      agreedInThread: 1,
      agreedInRegister: 1,
    });
    // RG160: the thread keeps its state, and no deal is made of an agreement of principle
    expect(await stateOf(thread.conversationId)).toEqual({
      state: stateBefore,
      deals: 0,
    });

    // the agent reads both agreements on its card, still without any gesture
    await agentPage.reload();
    await expect(
      agentPage.locator("[data-agent-recap-party][data-agreed]"),
    ).toHaveCount(2);
    await expect(
      agentPage.getByRole("button", { name: THREAD.recap.agree }),
    ).toHaveCount(0);
    measured("L4J-E2", startedAt);
  } finally {
    for (const context of contexts) {
      await context.close();
    }
  }
});

/** What the base holds of the recaps of a thread: their number, who agreed, the card of the thread and the register. */
async function recapFacts(conversationId: string): Promise<{
  recaps: number;
  agreements: string[];
  agreedInThread: number;
  agreedInRegister: number;
}> {
  return inBase(async (sql) => {
    const [recaps] = await sql<{ n: number }[]>`
      select count(*)::int as n from messaging.recaps where conversation_id = ${conversationId}::uuid`;
    const agreements = await sql<{ role: string }[]>`
      select a.participant_role::text as role
        from messaging.recap_agreements a
        join messaging.recaps r on r.id = a.recap_id
       where r.conversation_id = ${conversationId}::uuid
       order by a.agreed_at, a.participant_role`;
    const [thread] = await sql<{ n: number }[]>`
      select count(*)::int as n from messaging.messages
       where conversation_id = ${conversationId}::uuid and system_event_code = 'recap.agreed'`;
    const [register] = await sql<{ n: number }[]>`
      select count(*)::int as n from audit.audit_events e
        join messaging.recaps r on r.id = e.subject_id
       where e.event_type = 'recap.agreed' and r.conversation_id = ${conversationId}::uuid`;
    return {
      recaps: recaps?.n ?? 0,
      agreements: agreements.map((row) => row.role),
      agreedInThread: thread?.n ?? 0,
      agreedInRegister: register?.n ?? 0,
    };
  });
}

async function stateOf(
  conversationId: string,
): Promise<{ state: string; deals: number }> {
  return inBase(async (sql) => {
    const [row] = await sql<{ state: string; deals: number }[]>`
      select c.state::text as state,
             (select count(*)::int from billing.deals d where d.introduction_id = c.introduction_id) as deals
        from messaging.conversations c where c.id = ${conversationId}::uuid`;
    return row ?? { state: "missing", deals: -1 };
  });
}

test("L4J-E3: the creator writes « 4 550 € » in its aparté; the agent writes « 4550 EUR » to the brand; the alert names the creator and holds no amount; sent anyway; the brand reads it and nothing tells it, or the creator, that an alert was shown (12 RG162 to RG166; CA90)", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  const contexts = [await browser.newContext(), await browser.newContext()];
  const [creatorContext, agentContext] = contexts as [
    (typeof contexts)[number],
    (typeof contexts)[number],
  ];
  try {
    const brandPage = page;
    const creatorPage = await creatorContext.newPage();
    const agentPage = await agentContext.newPage();
    const { creator, agent, thread } = await seedThread(
      brandPage,
      creatorPage,
      agentPage,
      "Alix",
    );
    const alias = await inBase(async (sql) => {
      const [row] = await sql<{ alias: string }[]>`
        select alias from profiles.creator_public_profiles where account_id = ${creator.accountId}::uuid`;
      return row?.alias ?? "";
    });
    expect(alias).not.toBe("");
    const CONFIDED = "Je pense à 4 550 € pour ce projet, entre nous.";
    const ASKED = "Bonjour, nous pouvons proposer 4550 EUR pour ce projet.";
    const memberPath = `/fr/mises-en-relation/conversations/${thread.conversationId}`;
    const startedAt = Date.now();

    // the creator confides the amount in its aparté: nobody of the brand reads it
    await open(creatorPage, `${memberPath}/prive`);
    await creatorPage.locator("[data-thread-field='private']").fill(CONFIDED);
    await creatorPage.locator("[data-thread-send='private']").click();
    await expect(
      creatorPage
        .locator("[data-thread-space='private'] [data-thread-bubble='self']")
        .filter({ hasText: CONFIDED }),
    ).toHaveCount(1);

    // RG162, RG163: the agent writes the same amount to the brand; the alert comes before the send and blocks nothing
    await agentPage.goto(
      `${BACKOFFICE_ORIGIN}/conversations/${thread.conversationId}/marque`,
    );
    await agentPage
      .getByRole("textbox", {
        name: bo.agentComposer.label(L.spaces.advertiser_private),
      })
      .fill(ASKED);
    await agentPage.locator('[data-agent-send="advertiser_private"]').click();
    const warning = agentPage.locator("[data-agent-amount-warning]");
    await expect(warning).toBeVisible();
    // it names the creator who confided it, never the brand, never the amount nor a word of the aparté
    const said = await warning.innerText();
    expect(said).toContain(WARNING.text(alias));
    expect(said).not.toContain("Maison E2E");
    expect(said).not.toMatch(/4 ?550/);
    expect(said).not.toContain("entre nous");
    await expect(warning.locator("[data-agent-amount-limit]")).toHaveText(
      WARNING.limit,
    );
    await expect(warning.locator("[data-agent-amount-modify]")).toHaveText(
      WARNING.modify,
    );
    // nothing was sent while the agent chooses (the alert stores nothing, RG165)
    expect(await agentMessages(thread.conversationId)).toBe(0);
    expect(await overrides(thread.conversationId)).toEqual([]);

    // RG163: « Envoyer quand même » sends it; the register keeps who, where, never the amount
    await warning.locator("[data-agent-amount-send]").click();
    await expect(
      agentPage.getByRole("region", {
        name: T.messagesLabel(L.spaces.advertiser_private),
      }),
    ).toContainText(ASKED);
    await expect(agentPage.locator("[data-agent-amount-warning]")).toHaveCount(
      0,
    );
    expect(await agentMessages(thread.conversationId)).toBe(1);
    expect(await overrides(thread.conversationId)).toEqual([
      {
        actor: agent.accountId,
        payload: {
          conversation_id: thread.conversationId,
          channel: "advertiser_private",
        },
      },
    ]);

    // CA90: the brand receives the message as any other; no screen nor answer of either member says an alert was shown
    await open(brandPage, `${memberPath}/prive`);
    await expect(
      brandPage
        .locator("[data-thread-space='private'] [data-thread-bubble='agent']")
        .filter({ hasText: ASKED }),
    ).toHaveCount(1);
    const brandSees = await brandPage.locator("body").innerText();
    const brandServed = (
      await servedTo(brandPage, thread.conversationId, [
        "advertiser_private",
        "common",
      ])
    ).join("\n");
    await open(creatorPage, `${memberPath}/prive`);
    const creatorSees = await creatorPage.locator("body").innerText();
    const creatorServed = (
      await servedTo(creatorPage, thread.conversationId, [
        "creator_private",
        "common",
      ])
    ).join("\n");
    for (const [who, text] of [
      ["brand screen", brandSees],
      ["creator screen", creatorSees],
    ] as const) {
      expect(text, who).not.toMatch(
        /montant confié|alerte|Envoyer quand même|Ne le transmettez/i,
      );
    }
    for (const [who, text] of [
      ["brand answers", brandServed],
      ["creator answers", creatorServed],
    ] as const) {
      expect(text, who).not.toMatch(/amount_warning|AL78|overridden|warning/i);
    }
    // the creator's aparté stays its own: the brand never reads the amount confided
    expect(brandSees).not.toContain("4 550");
    expect(brandServed).not.toContain("4 550");
    // and no card of the system tells the thread about it
    expect(await systemCards(thread.conversationId)).toBe(0);
    measured("L4J-E3", startedAt);
  } finally {
    for (const context of contexts) {
      await context.close();
    }
  }
});

/** The messages an agent wrote in the brand's aparté of a thread. */
async function agentMessages(conversationId: string): Promise<number> {
  return inBase(async (sql) => {
    const [row] = await sql<{ n: number }[]>`
      select count(*)::int as n from messaging.messages
       where conversation_id = ${conversationId}::uuid and channel = 'advertiser_private' and sender_role = 'agent'`;
    return row?.n ?? 0;
  });
}

/** The `amount_warning.overridden` lines of the register for the messages of a thread, and whether one holds an amount. */
async function overrides(
  conversationId: string,
): Promise<{ actor: string; payload: Record<string, unknown> }[]> {
  return inBase(async (sql) => {
    const rows = await sql<
      { actor: string; payload: Record<string, unknown> }[]
    >`
      select e.actor_account_id::text as actor, e.payload
        from audit.audit_events e
        join messaging.messages m on m.id = e.subject_id
       where e.event_type = 'amount_warning.overridden' and m.conversation_id = ${conversationId}::uuid
       order by e.seq`;
    for (const row of rows) {
      expect(JSON.stringify(row.payload)).not.toMatch(/4 ?550|EUR/);
    }
    return rows;
  });
}

/** The cards of the system written in a thread after the seed: the alert leaves none. */
async function systemCards(conversationId: string): Promise<number> {
  return inBase(async (sql) => {
    const [row] = await sql<{ n: number }[]>`
      select count(*)::int as n from messaging.messages
       where conversation_id = ${conversationId}::uuid and kind = 'system'`;
    return row?.n ?? 0;
  });
}
