// L4E-07 (docs/mvp/13 RG63, RG64, CA36, CA37; archives/jalons/l4e/modele.md §1, §2, §7; 17b §3.2; D48, D78, D84): the two acts an
// INFLUXX proposal can still undergo, in French only (the backoffice has no English before D36), at 1 440 px.
// L4E-S3: the agent who proposed opens the file of a proposal the brand had accepted and withdraws it. The dialog writes
// the consequence first and asks the reason (10 to 1 000 characters, the field and its counter named); a 409 and a 404
// each read in their own sentence, the reason and the dialog are kept; the withdrawal then leaves the file with its
// reason and the brand reads the neutral sentence of the member's screen, never the reason; a proposal whose identities
// are revealed offers no gesture. CA36: a creator whose proposal a party declined on the campaign is shown, in the
// search, with the sentence of RG64 and a box that cannot be ticked; the agent has no « Autoriser » (nor the route: the
// 404 of an address that does not exist), the administrator has, with a compulsory reason that the base keeps; the
// search is read again and the box can then be ticked. The brand, the creators, the agents and the introductions are
// written by the base (their own screens are not under test); the texts are the locale files', never copies. The
// creators live in ONE audience country that no other file uses (TF). No amount anywhere (D48, D78). Budget: 12 s.
// L4E-E1 (L4E-08; 13 CA27 to CA29, CA31, CA34, CA35; 18 TM3.4; D45, D46, D78): the whole of an INFLUXX proposal. Five
// creators are ticked, one of them having an introduction in progress on the campaign since the search was read: three
// clicks (« Tout », « Proposer », « Envoyer »), the report says 4 sent and 1 left out, in the words of RG60. The base
// holds four introductions of one batch (distinct references, the reason copied, the author in charge, nothing
// revealed), no object of a batch beside them, one line of the register. The brand then opens its invitation: the
// creator by its alias, and neither the page nor the answer of the API holds a handle, a link, an « @ » or an exact
// figure; the creator opens its own: the brand named without any way to reach it, the reason, the name of the agent, no
// amount. Budget of the whole file for the journey: 6 s on top of the 12 s of the two acts above.
import { randomInt, randomUUID } from "node:crypto";
import frIntroductions from "@/locales/fr/introductions.json" with { type: "json" };
import type { Page } from "@playwright/test";
import failures from "../../api/src/locales/fr/proposal-failures.json" with { type: "json" };
import { messages as bo } from "../../backoffice/src/messages/fr";
import { signInExisting } from "./support/account";
import { expectNoAxeViolation } from "./support/axe";
import {
  retireInternals,
  runTag,
  seedColleague,
  seedInternal,
} from "./support/backoffice";
import { ownBrand, removeOwnCampaigns } from "./support/campaign-cleanup";
import { publishAsAgent, submittedCampaign } from "./support/campaign-review";
import {
  retireSearchCreators,
  seedSearchableCreators,
} from "./support/creator-search";
import { removeIntroductionsOf } from "./support/introductions";
import { expect, open, test } from "./support/journey";
import { expectNoPrice, priceTracesOf } from "./support/no-price";
import { BACKOFFICE_ORIGIN } from "./support/servers";
import { withSql } from "./support/verification-cycle";
import { EXACT_FOLLOWERS } from "./support/creator-search";
import { connectAsLocalSuperuser } from "@influx/test-kit/db";

const P = bo.proposalAct;
const S = bo.identifiedSearch;
const CARD = S.proposal.card;
const COUNTRY = "TF";
const REASON = "Le créateur ne correspond plus au calendrier de la marque.";
const SAME_ORIGIN = {
  origin: BACKOFFICE_ORIGIN,
  "sec-fetch-site": "same-origin",
};

const agents: string[] = [];
const brands: string[] = [];
const campaigns: string[] = [];
const creators: string[] = [];

test.afterAll(async () => {
  await withSql(async (sql) => {
    if (agents.length > 0) {
      await sql`
        delete from search.search_queries where account_id = any(${agents}::uuid[])`;
    }
    if (campaigns.length > 0) {
      await sql`
        delete from search.campaign_prefills where campaign_id = any(${campaigns}::uuid[])`;
      await sql`
        delete from matching.proposal_renewals where campaign_id = any(${campaigns}::uuid[])`;
    }
  });
  await removeIntroductionsOf([...brands, ...creators]);
  await removeOwnCampaigns();
  await retireSearchCreators();
  await retireInternals();
});

/** The migration role cannot read the terms in force; the local superuser (the base seeds of the other journeys) can. */
async function asSuperuser<Result>(
  work: (sql: ReturnType<typeof connectAsLocalSuperuser>) => Promise<Result>,
): Promise<Result> {
  const sql = connectAsLocalSuperuser({ max: 1 });
  try {
    return await work(sql);
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** An INFLUXX proposal as the base leaves it once the brand accepted: approved, never revealed, owned by its author. */
async function seedProposal(
  campaignId: string,
  brand: string,
  creator: string,
  author: string,
  revealed: boolean,
): Promise<{ id: string; reference: string }> {
  const reference = `MER-2094-${String(randomInt(0, 999_999)).padStart(6, "0")}`;
  return asSuperuser(async (sql) => {
    const [terms] = await sql<{ id: string }[]>`
      select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
    if (terms === undefined) {
      throw new Error("no CGU version in force");
    }
    const [row] = await sql<{ id: string }[]>`
      insert into matching.introductions
        (reference, origin, origin_reason, proposal_batch_id, advertiser_account_id, creator_account_id,
         campaign_id, owner_agent_id, advertiser_country_at_intro, creator_country_at_intro, status,
         advertiser_accepted_at, advertiser_terms_version_id, creator_accepted_at,
         creator_terms_version_id, identity_revealed_at, decided_at)
      values (${reference}, 'influx_proposal', 'Le profil colle au brief de la campagne.', ${randomUUID()},
              ${brand}, ${creator}, ${campaignId}, ${author}, 'FR', 'FR', 'approved'::matching.introduction_status,
              now(), ${terms.id}::uuid,
              ${revealed ? sql`now()` : null}, ${revealed ? terms.id : null}::uuid,
              ${revealed ? sql`now()` : null}, now())
      returning id::text`;
    if (row === undefined) {
      throw new Error("no introduction");
    }
    return { id: row.id, reference };
  });
}

/** A proposal that the creator declined on the campaign, written as the base would (a refusal of a party, RG64). */
async function seedDeclined(
  campaignId: string,
  brand: string,
  creator: string,
  author: string,
): Promise<string> {
  const reference = `MER-2094-${String(randomInt(0, 999_999)).padStart(6, "0")}`;
  return asSuperuser(async (sql) => {
    const [terms] = await sql<{ id: string }[]>`
      select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
    const [row] = await sql<{ id: string }[]>`
      insert into matching.introductions
        (reference, origin, origin_reason, proposal_batch_id, advertiser_account_id, creator_account_id,
         campaign_id, owner_agent_id, advertiser_country_at_intro, creator_country_at_intro, status,
         advertiser_accepted_at, advertiser_terms_version_id, rejection_reason_code, declining_side,
         decline_reason_code, declined_at, declined_by_account_id, decided_at)
      values (${reference}, 'influx_proposal', 'Le profil colle au brief de la campagne.', ${randomUUID()},
              ${brand}, ${creator}, ${campaignId}, ${author}, 'FR', 'FR', 'rejected'::matching.introduction_status,
              now(), ${terms?.id ?? null}::uuid, 'declined_by_party', 'creator', 'not_available', now(),
              ${creator}, now())
      returning id::text`;
    if (row === undefined) {
      throw new Error("no introduction");
    }
    return row.id;
  });
}

test("L4E-S3, CA36, CA37: the proposal not yet revealed is withdrawn with a reason (the brand reads one neutral sentence); a refusal on the campaign is told and an administrator alone authorises its renewal, with a reason", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const tag = runTag("W");
  const [open1, revealed, declined] = await seedSearchableCreators(
    [{ topic: "beauty" }, { topic: "beauty" }, { topic: "beauty" }],
    COUNTRY,
  );
  if (open1 === undefined || revealed === undefined || declined === undefined) {
    throw new Error("the creators were not seeded");
  }
  creators.push(open1.accountId, revealed.accountId, declined.accountId);
  const agent = await seedInternal(page, "agent", "Lou");
  agents.push(agent.accountId);
  const colleague = await seedColleague("agent", "Alice");
  const campaign = await submittedCampaign(page, {
    title: `Gamme ${tag}`,
    ownerAgentId: colleague.accountId,
  });
  ownBrand(campaign.accountId);
  brands.push(campaign.accountId);
  campaigns.push(campaign.campaignId);
  await withSql(async (sql) => {
    await sql`
      update campaigns.campaign_audience_countries set country_code = ${COUNTRY}
       where campaign_id = ${campaign.campaignId}`;
  });
  await publishAsAgent(page, campaign.entryId, colleague.accountId);

  const proposal = await seedProposal(
    campaign.campaignId,
    campaign.accountId,
    open1.accountId,
    agent.accountId,
    false,
  );
  const sealed = await seedProposal(
    campaign.campaignId,
    campaign.accountId,
    revealed.accountId,
    agent.accountId,
    true,
  );
  const refusal = await seedDeclined(
    campaign.campaignId,
    campaign.accountId,
    declined.accountId,
    agent.accountId,
  );
  const invitation = `/fr/mises-en-relation/invitations/${proposal.id}`;

  // The brand accepted: it waits, and reads nothing of the creator (the member's own screen, not under test here).
  await open(page, invitation);
  await expect(page.locator('[data-acceptance-stage="waiting"]')).toBeVisible();

  // --- L4E-S3: the withdrawal ---------------------------------------------------------------------------------
  await page.goto(
    `${BACKOFFICE_ORIGIN}/files/mises-en-relation/${proposal.id}`,
  );
  const area = page.locator("[data-proposal-withdraw]");
  const opener = area.getByRole("button", { name: P.withdraw.button });
  await expect(opener).toBeVisible();
  await opener.click();
  const dialog = page.getByRole("dialog", { name: P.withdraw.title });
  await expect(dialog).toBeVisible();
  // the consequence is written before the gesture; no amount, no rate
  await expect(dialog).toContainText(P.withdraw.lead);
  const box = dialog.getByRole("textbox", {
    name: new RegExp(P.withdraw.label),
  });
  await expect(box).toBeFocused();
  await expectNoAxeViolation(page, "proposal withdrawal dialog, 1 440", {
    wcag22: true,
  });
  const confirm = dialog.getByRole("button", { name: P.withdraw.confirm });
  // no reason: nothing is sent, the field keeps the focus and its counter says why
  await confirm.click();
  await expect(box).toBeFocused();
  await expect(dialog).toContainText("Minimum 10 caractères");
  // a 409 and a 404 each in their own words; the dialog and the reason stay
  await box.fill(REASON);
  await page.route("**/api/v1/bo/introductions/*/withdraw", (route) =>
    route.fulfill({
      status: 409,
      json: {
        error: { code: "conflict", details: [{ issue: "introduction_state" }] },
      },
    }),
  );
  await confirm.click();
  await expect(dialog.locator("[data-act-refusal]")).toHaveText(
    P.withdraw.conflict,
  );
  await expect(box).toHaveValue(REASON);
  await page.unroute("**/api/v1/bo/introductions/*/withdraw");
  await page.route("**/api/v1/bo/introductions/*/withdraw", (route) =>
    route.fulfill({ status: 404, json: { error: { code: "not_found" } } }),
  );
  await confirm.click();
  await expect(dialog.locator("[data-act-refusal]")).toHaveText(
    P.withdraw.notFound,
  );
  await page.unroute("**/api/v1/bo/introductions/*/withdraw");
  // Échap closes it and the focus is back on the button that opened it
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  // really withdrawn, with the reason
  await opener.click();
  await box.fill(REASON);
  await confirm.click();
  await expect(area).toContainText(P.withdraw.done);
  const kept = await withSql(async (sql) => {
    const [row] = await sql<
      { status: string; reason: string | null; by: string | null }[]
    >`
      select status::text, withdrawal_reason as reason, withdrawn_by_account_id::text as by
        from matching.introductions where id = ${proposal.id}`;
    return row;
  });
  expect(kept).toEqual({
    status: "withdrawn",
    reason: REASON,
    by: agent.accountId,
  });
  // read again, the file says when and why (the staff's), and offers no second gesture
  await page.reload();
  await expect(area).toContainText("Proposition retirée");
  await expect(area).toContainText(REASON);
  await expect(
    area.getByRole("button", { name: P.withdraw.button }),
  ).toHaveCount(0);
  // a proposal whose identities are revealed cannot be withdrawn: the sentence, no button
  await page.goto(`${BACKOFFICE_ORIGIN}/files/mises-en-relation/${sealed.id}`);
  await expect(area).toContainText(P.withdraw.revealed);
  await expect(
    area.getByRole("button", { name: P.withdraw.button }),
  ).toHaveCount(0);
  // the brand reads the member's neutral sentence of a withdrawn introduction, and not the reason
  await open(page, invitation);
  const withdrawn = page.locator('[data-acceptance-stage="withdrawn"]');
  await expect(withdrawn).toContainText(
    frIntroductions.acceptance.withdrawn.text,
  );
  expect(
    await page.locator("[data-acceptance-page]").innerText(),
  ).not.toContain(REASON);

  // --- CA36: the refusal on the campaign and the renewal --------------------------------------------------------
  const search = `${BACKOFFICE_ORIGIN}/createurs/recherche?campagne=${campaign.campaignId}`;
  await page.goto(search);
  const results = page.getByRole("region", { name: S.results.label });
  const card = results.locator(`[data-creator-row="${declined.alias}"]`);
  await expect(card).toBeVisible();
  const note = card.locator("[data-proposal-note]");
  await expect(note).toHaveAttribute("data-proposal-note", "declined");
  await expect(note).toContainText(CARD.declined(null).replace("Refusée ", ""));
  await expect(
    card.getByRole("checkbox", { name: CARD.select(declined.alias) }),
  ).toBeDisabled();
  // the agent has no « Autoriser », and the route is the 404 of an address that does not exist for him
  await expect(card.locator("[data-renewal-authorise]")).toHaveCount(0);
  const refused = await page.request.post(
    `${BACKOFFICE_ORIGIN}/api/v1/bo/introductions/${refusal}/renewal`,
    { headers: SAME_ORIGIN, data: { reason: REASON } },
  );
  expect(refused.status()).toBe(404);

  // the administrator has it, with a compulsory reason
  const admin = await seedInternal(page, "admin", "Ada");
  agents.push(admin.accountId);
  await page.goto(search);
  const authorise = card.getByRole("button", {
    name: P.renewal.buttonFor(declined.alias),
  });
  await expect(authorise).toHaveText(P.renewal.button);
  await authorise.click();
  const renewalDialog = page.getByRole("dialog", { name: P.renewal.title });
  await expect(renewalDialog).toContainText(P.renewal.lead);
  const renewalBox = renewalDialog.getByRole("textbox", {
    name: new RegExp(P.renewal.label),
  });
  await expect(renewalBox).toBeFocused();
  await renewalDialog.getByRole("button", { name: P.renewal.confirm }).click();
  await expect(renewalBox).toBeFocused();
  await renewalBox.fill(
    "Le créateur a changé d’avis après un échange avec le commercial.",
  );
  await renewalDialog.getByRole("button", { name: P.renewal.confirm }).click();
  // the search is read again: the sentence of the refusal gives way to the renewal, and the box can be ticked
  await expect(card.locator('[data-proposal-note="renewal"]')).toBeVisible();
  await expect(
    card.getByRole("checkbox", { name: CARD.select(declined.alias) }),
  ).toBeEnabled();
  await expect(card.locator("[data-renewal-authorise]")).toHaveCount(0);
  const living = await withSql(async (sql) => {
    const [row] = await sql<{ total: number; reason: string }[]>`
      select count(*)::int as total, max(reason) as reason from matching.proposal_renewals
       where declined_introduction_id = ${refusal} and consumed_at is null`;
    return row;
  });
  expect(living?.total).toBe(1);
  expect(living?.reason).toContain("a changé d’avis");
  // no amount, no tariff on the screen
  const text = await results.innerText();
  for (const word of [
    "Tarif",
    "tarif",
    "€",
    "EUR",
    "commission",
    "net créateur",
  ]) {
    expect(text).not.toContain(word);
  }
});

const FAILURES = failures.cause;

/** The answers of the API a page was served about the introductions of its member, read when asked (CA34, CA35). */
function watchIntroductionAnswers(page: Page): {
  read: () => Promise<string[]>;
} {
  const pending: Promise<string>[] = [];
  page.on("response", (response) => {
    if (
      /\/api\/v1\/me\/introductions\//.test(response.url()) &&
      (response.headers()["content-type"] ?? "").includes("json")
    ) {
      pending.push(response.text().catch(() => ""));
    }
  });
  return { read: () => Promise.all(pending) };
}

/** A key that would name a way to reach the other party or a price, in a JSON answer about an introduction (D46, D48, D78). */
const FORBIDDEN_KEY =
  /contact_?(?:email|phone|url|page)|phone|telephone|amount|price|tarif|budget|commission|handle|profile_?url|followers/i;

function keysOf(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap(keysOf);
  }
  if (typeof value === "object" && value !== null) {
    return Object.entries(value).flatMap(([key, inner]) => [
      key,
      ...keysOf(inner),
    ]);
  }
  return [];
}

test("L4E-E1, CA27 to CA29, CA31, CA34, CA35, TM3.4: five creators ticked, one already in progress: three clicks send four proposals and name the fifth; the brand reads the creator anonymised, the creator reads the brand, the reason and the agent, no amount (D45, D46, D48, D78)", async ({
  page,
  browser,
}) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const tag = runTag("E");
  const five = await seedSearchableCreators(
    Array.from({ length: 5 }, () => ({ topic: "beauty" })),
    COUNTRY,
  );
  const [first, second, third, fourth, busy] = five;
  if (
    first === undefined ||
    second === undefined ||
    third === undefined ||
    fourth === undefined ||
    busy === undefined
  ) {
    throw new Error("the creators were not seeded");
  }
  creators.push(...five.map((creator) => creator.accountId));
  const agent = await seedInternal(page, "agent", "Lou");
  agents.push(agent.accountId);
  const colleague = await seedColleague("agent", "Alice");
  const campaign = await submittedCampaign(page, {
    title: `Gamme ${tag}`,
    ownerAgentId: colleague.accountId,
  });
  ownBrand(campaign.accountId);
  brands.push(campaign.accountId);
  campaigns.push(campaign.campaignId);
  await withSql(async (sql) => {
    await sql`
      update campaigns.campaign_audience_countries set country_code = ${COUNTRY}
       where campaign_id = ${campaign.campaignId}`;
  });
  await publishAsAgent(page, campaign.entryId, colleague.accountId);
  const P = S.proposal;
  const reason = "Le profil colle au brief et au calendrier de la campagne.";

  // The search of the campaign, read with the five creators; then one of them is taken by an introduction in progress.
  await page.goto(
    `${BACKOFFICE_ORIGIN}/createurs/recherche?campagne=${campaign.campaignId}`,
  );
  const results = page.getByRole("region", { name: S.results.label });
  await expect(results.locator("[data-result-count]")).toHaveAttribute(
    "data-result-count",
    "5",
  );
  await seedProposal(
    campaign.campaignId,
    campaign.accountId,
    busy.accountId,
    colleague.accountId,
    false,
  );

  // CA27, L4E-E1: three clicks, the reason typed between the second and the third.
  let clicks = 0;
  await results.getByRole("checkbox", { name: P.bar.selectPage }).check();
  clicks += 1;
  const bar = page.getByRole("region", { name: P.bar.label });
  await expect(bar).toContainText(P.bar.count(5));
  await bar
    .getByRole("button", { name: P.bar.launch(campaign.title, 5) })
    .click();
  clicks += 1;
  const panel = page.getByRole("dialog", { name: P.panel.title });
  await panel
    .getByRole("textbox", { name: new RegExp(P.panel.reasonLabel) })
    .fill(reason);
  await panel.getByRole("button", { name: P.panel.send(5) }).click();
  clicks += 1;
  expect(clicks).toBe(3);

  // CA31: 4 + 1, the one left out named with the words of RG60, never who started the other relation.
  const report = panel.getByRole("status");
  await expect(report).toContainText(P.report.title(4, 1));
  await expect(report).toContainText(P.report.sent(4));
  await expect(report).toContainText(P.report.skipped(1));
  await expect(report).toContainText(
    FAILURES.active_introduction.replace("{creator}", busy.alias),
  );
  for (const creator of [first, second, third, fourth]) {
    await expect(report).toContainText(creator.alias);
  }

  // CA28, CA29, TM3.4: the base. Four introductions of ONE batch, nothing revealed, nothing accepted yet.
  const sent = [first, second, third, fourth].map((c) => c.accountId);
  const written = await withSql(async (sql) => {
    const rows = await sql<
      {
        creator: string;
        id: string;
        reference: string;
        origin: string;
        status: string;
        reason: string | null;
        owner: string | null;
        batch: string | null;
        revealed: boolean;
        accepted: boolean;
      }[]
    >`
      select creator_account_id::text as creator, id::text as id, reference, origin::text as origin,
             status::text as status, origin_reason as reason, owner_agent_id::text as owner,
             proposal_batch_id::text as batch, (identity_revealed_at is not null) as revealed,
             (advertiser_accepted_at is not null or creator_accepted_at is not null) as accepted
        from matching.introductions
       where campaign_id = ${campaign.campaignId} and creator_account_id = any(${sent}::uuid[])`;
    return rows;
  });
  expect(written).toHaveLength(4);
  expect(new Set(written.map((row) => row.reference)).size).toBe(4);
  expect(new Set(written.map((row) => row.batch)).size).toBe(1);
  for (const row of written) {
    expect(row).toMatchObject({
      origin: "influx_proposal",
      status: "approved",
      reason,
      owner: agent.accountId,
      revealed: false,
      accepted: false,
    });
  }
  const batch = written[0]?.batch ?? "";
  const beside = await asSuperuser(async (sql) => {
    const objects = await sql<{ name: string }[]>`
      select table_schema || '.' || table_name as name from information_schema.tables
       where table_name ilike '%batch%' and table_schema in ('matching', 'search', 'backoffice')`;
    const lines = await sql<{ total: number }[]>`
      select count(*)::int as total from audit.audit_events
       where event_type = 'introduction.batch_created' and subject_id = ${batch}::uuid`;
    return { objects: objects.map((row) => row.name), lines: lines[0]?.total };
  });
  expect(beside.objects).toEqual([]);
  expect(beside.lines).toBe(1);
  // the screens say nothing of an amount, a tariff or a rate
  expectNoPrice(
    `${await results.innerText()} ${await panel.innerText()}`,
    "the proposal screen of the agent",
  );

  // CA34: the brand opens its invitation. The creator is its alias, and no handle, link, « @ » nor exact figure
  // reaches the browser, the answer of the API included.
  const forCreator = written.find((row) => row.creator === first.accountId);
  if (forCreator === undefined) {
    throw new Error("no introduction for the first creator");
  }
  const brandServed = watchIntroductionAnswers(page);
  await open(page, `/fr/mises-en-relation/invitations/${forCreator.id}`);
  const brandMain = page.locator("[data-acceptance-page]");
  await expect(
    brandMain.locator('[data-acceptance-banner="brandProposal"]'),
  ).toBeVisible();
  await expect(
    brandMain.locator('[data-invitation-point="otherParty"]'),
  ).toContainText(first.alias);
  await expect(
    brandMain.locator('[data-invitation-point="proposer"]'),
  ).toContainText("Lou");
  const brandText = await brandMain.innerText();
  const brandAnswers = await brandServed.read();
  expect(brandAnswers.length).toBeGreaterThan(0);
  for (const [label, text] of [
    ["the page", brandText],
    ...brandAnswers.map((body): [string, string] => [
      "an answer of the API",
      body,
    ]),
  ] as [string, string][]) {
    for (const secret of [
      first.handle,
      first.profileUrl,
      "instagram.com",
      "@",
      "http",
      String(EXACT_FOLLOWERS),
      "47 312",
      "47\u202f312",
    ]) {
      expect(text, `CA34: ${label} holds ${secret}`).not.toContain(secret);
    }
  }
  for (const body of brandAnswers) {
    for (const key of keysOf(JSON.parse(body) as unknown)) {
      expect(
        key,
        "CA34, D48: no such key in an answer for the brand",
      ).not.toMatch(FORBIDDEN_KEY);
    }
  }

  // CA35 (D78): the creator opens its own. The brand named, no way to reach it, the reason and the agent's name, no amount.
  const creatorContext = await browser.newContext();
  try {
    const creatorPage = await creatorContext.newPage();
    await creatorPage.setViewportSize({ width: 1280, height: 900 });
    await signInExisting(creatorPage, first.accountId, "fr");
    const creatorServed = watchIntroductionAnswers(creatorPage);
    await open(
      creatorPage,
      `/fr/mises-en-relation/invitations/${forCreator.id}`,
    );
    const main = creatorPage.locator("[data-acceptance-page]");
    await expect(
      main.locator('[data-acceptance-banner="creatorProposal"]'),
    ).toBeVisible();
    await expect(
      main.locator('[data-invitation-point="otherParty"]'),
    ).toContainText(campaign.brandName);
    await expect(
      main.locator('[data-invitation-point="proposer"]'),
    ).toContainText("Lou");
    await expect(main.locator('[data-invitation-point="reason"]')).toHaveText(
      reason,
    );
    const creatorText = await main.innerText();
    // the fixed sentence of the remuneration names the commission only to say it is included and told by the agent
    const withoutFixed = creatorText.replace(
      "Précisée par Lou, commission incluse.",
      "",
    );
    expect(withoutFixed).not.toBe(creatorText);
    expect(priceTracesOf(withoutFixed), "CA35 (D78): no amount").toEqual([]);
    expect(creatorText).not.toMatch(/\d+\s?%/);
    const creatorAnswers = await creatorServed.read();
    expect(creatorAnswers.length).toBeGreaterThan(0);
    for (const [label, text] of [
      ["the page", creatorText],
      ...creatorAnswers.map((body): [string, string] => [
        "an answer of the API",
        body,
      ]),
    ] as [string, string][]) {
      expect(text, `D46: ${label} holds an « @ »`).not.toContain("@");
      expect(text, `D46: ${label} holds a link`).not.toContain("http");
    }
    for (const body of creatorAnswers) {
      for (const key of keysOf(JSON.parse(body) as unknown)) {
        expect(
          key,
          "D46, D48: no such key in an answer for the creator",
        ).not.toMatch(FORBIDDEN_KEY);
      }
    }
  } finally {
    await creatorContext.close();
  }
});
