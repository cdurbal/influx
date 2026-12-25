// Queue 9 in the backoffice (docs/mvp/10 RG2, RG61, RG84; 15 RG26 to RG28, C1 to
// C3, AL23; 03 PD1 to PD7; 17b §2, §3.13.c, I13; jalons/l3g, commit 13, L3G-E2), in French only (the backoffice has no
// English before D36): an agent reads the requests of the brands for a selection by the team, opens one (which takes it
// in charge), reads its criteria and its message as plain text (a hidden bidirectional control is gone, the frame is
// `dir="auto"`), then closes it with a reason of the closed list, the note asked for « Autre » alone. The brand and its
// request are written by the base (the brand's screens are not under test); the screens' words are the locale files',
// never copies. The administrator's half of L3G-E2 (the thresholds of the critical mass, asked by an administrator and
// confirmed by an OTHER one on the screen of the dual control) lives in e2e/backoffice.spec.ts: that serial file is the
// one that seeds admins, whose peers its degraded dual control deactivates (playwright.config.ts). No amount, tariff or creator.
import { randomUUID } from "node:crypto";
import { messages as bo } from "../../backoffice/src/messages/fr";
import { expectNoAxeViolation } from "./support/axe";
import { ownBrand, removeOwnCampaigns } from "./support/campaign-cleanup";
import { publishAsAgent, submittedCampaign } from "./support/campaign-review";
import { watchClaimCalls } from "./support/claim-calls";
import {
  retireSearchCreators,
  seedSearchableCreators,
} from "./support/creator-search";
import { removeIntroductionsOf } from "./support/introductions";
import {
  retireInternals,
  runTag,
  seedColleague,
  seedInternal,
  seedSignup,
} from "./support/backoffice";
import { expect, test } from "./support/journey";
import { expectQueueList } from "./support/queue-list";
import { BACKOFFICE_ORIGIN } from "./support/servers";
import { withSql } from "./support/verification-cycle";

const Q = bo.teamSelectionQueue;
const R = bo.teamSelectionReview;

const brands: string[] = [];
/** L4E-S2: what the proposal journey leaves: the agents who searched, the campaigns, the creators proposed. */
const agents: string[] = [];
const campaigns: string[] = [];
const proposed: string[] = [];
/** The audience country of that journey alone: FO, AX, GL, SJ and BV belong to other files' searches. */
const COUNTRY = "HM";

test.afterAll(async () => {
  await withSql(async (sql) => {
    if (brands.length > 0) {
      await sql`
        delete from search.selection_requests
         where advertiser_account_id = any(${brands}::uuid[])`;
    }
    if (agents.length > 0) {
      await sql`
        delete from search.search_queries where account_id = any(${agents}::uuid[])`;
    }
    if (campaigns.length > 0) {
      await sql`
        delete from search.campaign_prefills where campaign_id = any(${campaigns}::uuid[])`;
    }
  });
  await removeIntroductionsOf([...brands, ...proposed]);
  await removeOwnCampaigns();
  await retireSearchCreators();
  await retireInternals();
});

test("E05.9-T01, L3G-E2, RUJ-T3, E16.1-T06, E16.1-CA01: an agent opens a request of a brand, reads its criteria and its message as plain text, then closes it with a reason of the closed list, the note for « Autre » alone (10 RG61; 15 C1; 17b I13)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const tag = runTag("tq");
  const brandId = await seedSignup({
    tag,
    role: "advertiser",
    countryCode: "FR",
    language: "fr",
    consent: true,
  });
  brands.push(brandId);
  const owner = await seedColleague("agent", "Alice");
  const requestId = randomUUID();
  await withSql(async (sql) => {
    await sql`
      update identity.accounts set owner_agent_id = ${owner.accountId}
       where id = ${brandId}`;
    // a bidirectional control hidden in the text of the brand: the screen must not carry it
    await sql`
      insert into search.selection_requests
        (id, advertiser_account_id, filters, language, message, sla_due_at)
      values (${requestId}, ${brandId}, '{"F1": "beauty"}'::jsonb, 'fr',
              ${"Des créateurs soins du visage.\n‮egarotsni‬ Merci."},
              now() + interval '1 day')`;
  });
  const brandName = await withSql(async (sql) => {
    const [row] = await sql<{ name: string }[]>`
      select legal_name as name from profiles.advertiser_profiles where account_id = ${brandId}`;
    return row?.name ?? "";
  });
  await seedInternal(page, "agent", "Lou");

  // The list: the request among the others, its brand and its lock written; no message, no criterion.
  await page.goto(`${BACKOFFICE_ORIGIN}/files/selections-equipe`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    bo.queue.team_selection,
  );
  const link = page.getByRole("link", { name: Q.openEntryOf(brandName) });
  await expect(link).toBeVisible();
  await expect(page.locator("main")).not.toContainText("soins du visage");
  await expectQueueList(
    page,
    page.getByRole("region", { name: Q.tableLabel, exact: true }),
    [
      Q.columns.brand,
      Q.columns.due,
      Q.columns.campaign,
      Q.columns.language,
      Q.columns.owner,
      Q.columns.holder,
    ],
    ["overdue", "holder", "period"],
  );
  await expectNoAxeViolation(page, "team selection queue, 1 440", {
    wcag22: true,
  });

  // Opening is claiming: the criteria and the message, the message as plain text in a frame `dir="auto"`.
  const calls = watchClaimCalls(page, requestId);
  await link.click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    brandName,
  );
  await expect(page.locator("[data-decision-facts]")).toContainText(
    /prise en charge par vous à \d{2} h \d{2}/,
  );
  await expect(
    page.getByRole("link", { name: bo.queueReview.record }),
  ).toHaveAttribute("href", `/inscrits/${brandId}`);
  const message = page.locator("[data-selection-message]");
  await expect(message).toHaveAttribute("dir", "auto");
  await expect(message).toContainText("Des créateurs soins du visage.");
  expect(await message.innerText()).not.toContain("‮");
  await expect(page.locator("[data-selection-criteria] li")).toHaveCount(1);
  // RUH-10, none joined: no block of the joined selection, not even an empty one
  await expect(
    page.getByRole("heading", { name: R.sections.joined }),
  ).toHaveCount(0);
  const shown = await page.locator("main").innerText();
  for (const forbidden of [
    "€",
    "EUR",
    "Tarif",
    "tarif",
    "commission",
    "Exporter",
  ]) {
    expect(shown, forbidden).not.toContain(forbidden);
  }
  await expectNoAxeViolation(page, "team selection request, 1 440", {
    wcag22: true,
  });

  await page.setViewportSize({ width: 1024, height: 900 });
  await expectNoAxeViolation(page, "team selection request, 1 024", {
    wcag22: true,
  });
  await page.setViewportSize({ width: 1440, height: 900 });

  // The closure: no reason, no closure; « Autre » asks its note; another reason sends none.
  await page.getByRole("button", { name: R.decision.open }).click();
  const panel = page.getByRole("form", { name: R.decision.panelTitle });
  await panel.getByRole("button", { name: R.decision.confirm }).click();
  await expect(panel).toContainText(R.decision.reasonRequired);
  await panel.getByLabel(R.decision.reasons.other ?? "").check();
  await panel.getByRole("button", { name: R.decision.confirm }).click();
  await expect(panel).toContainText(R.decision.noteRequired(10, 500));
  await panel.getByLabel(R.decision.reasons.duplicate ?? "").check();
  await panel.getByRole("button", { name: R.decision.confirm }).click();

  // Closed: the base holds the reason and the agent, no note; nothing was sent to the brand.
  await expect
    .poll(async () =>
      withSql(async (sql) => {
        const [row] = await sql<
          { state: string; reason: string | null; note: string | null }[]
        >`
          select state::text as state, close_reason_code as reason, close_note as note
            from search.selection_requests where id = ${requestId}`;
        return JSON.stringify(row);
      }),
    )
    .toBe(JSON.stringify({ state: "closed", reason: "duplicate", note: null }));
  // said in the column, one call each, the next request offered and never opened by itself (RUJ-T3)
  await expect(page.locator("[data-decision-done]")).toBeVisible();
  expect(calls.actions()).toEqual(["open", "close"]);
  expect(calls.openings()).toEqual([requestId]);
  await page.reload();
  await expect(page.locator("[data-selection-closure]")).toContainText(
    R.decision.reasonsShort.duplicate ?? "",
  );

  // RUH-10: a request that joined a selection lists its creators by alias, each linked to its record, in their
  // place; one whose creators were all hidden says so; neither shows an account id, a name of list or a note.
  const joinedId = randomUUID();
  const emptyId = randomUUID();
  const aliases = await withSql(async (sql) => {
    const found: string[] = [];
    for (const position of [1, 2]) {
      const creatorId = await seedSignup({
        tag,
        role: "creator",
        countryCode: "FR",
        language: "fr",
        consent: true,
      });
      const [profile] = await sql<{ alias: string }[]>`
        insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
        values (${creatorId}, profiles.new_creator_alias(), 'FR')
        returning alias`;
      found.push(profile?.alias ?? "");
      if (position === 1) {
        await sql`
          insert into search.selection_requests
            (id, advertiser_account_id, filters, language, selection_joined, sla_due_at)
          values (${joinedId}, ${brandId}, '{}'::jsonb, 'fr', true, now() + interval '1 day'),
                 (${emptyId}, ${brandId}, '{}'::jsonb, 'fr', true, now() + interval '1 day')`;
      }
      await sql`
        insert into search.selection_request_creators (request_id, creator_account_id, position)
        values (${joinedId}, ${creatorId}, ${position})`;
    }
    return found;
  });
  await page.goto(`${BACKOFFICE_ORIGIN}/files/selections-equipe/${joinedId}`);
  await expect(
    page.getByRole("heading", { name: R.sections.joined }),
  ).toBeVisible();
  const joined = page.locator("[data-selection-joined] li a");
  await expect(joined).toHaveText(aliases);
  for (const link of await joined.all()) {
    await expect(link).toHaveAttribute("href", /^\/inscrits\/[0-9a-f-]{36}$/);
  }
  await expect(page.locator("[data-selection-joined-empty]")).toHaveCount(0);
  await expectNoAxeViolation(page, "team selection joined, 1 440", {
    wcag22: true,
  });
  await page.goto(`${BACKOFFICE_ORIGIN}/files/selections-equipe/${emptyId}`);
  await expect(page.locator("[data-selection-joined-empty]")).toHaveText(
    R.joinedEmpty,
  );
  await expect(page.locator("[data-selection-joined]")).toHaveCount(0);
});

test("L4E-S2, CA32, L3GU-A4: a campaign that is not published keeps « Proposer des créateurs » off with its reason written; from a request of queue 9 the proposal is made on the campaign's search and the request is closed by the batch that was sent (13 RG51, RG52; l4e/modele.md §5, §7)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const tag = runTag("tp");
  const [creator] = await seedSearchableCreators(
    [{ topic: "beauty" }],
    COUNTRY,
  );
  if (creator === undefined) {
    throw new Error("the creator was not seeded");
  }
  proposed.push(creator.accountId);
  const agent = await seedInternal(page, "agent", "Lou");
  agents.push(agent.accountId);
  const owner = await seedColleague("agent", "Alice");
  const title = `Gamme ${tag}`;
  const campaign = await submittedCampaign(page, {
    title,
    ownerAgentId: owner.accountId,
  });
  ownBrand(campaign.accountId);
  brands.push(campaign.accountId);
  campaigns.push(campaign.campaignId);
  await withSql(async (sql) => {
    await sql`
      update campaigns.campaign_audience_countries set country_code = ${COUNTRY}
       where campaign_id = ${campaign.campaignId}`;
  });
  await publishAsAgent(page, campaign.entryId, owner.accountId);
  const P = bo.identifiedSearch.proposal;
  const record = `${BACKOFFICE_ORIGIN}/inscrits/campagnes/${campaign.campaignId}`;
  const search = `/createurs/recherche?campagne=${campaign.campaignId}`;

  // Published: the gesture is a link to the search of the campaign. Paused: it stays, off, and says why in words.
  await page.goto(record);
  const head = page.locator("[data-record-layout] > header");
  await expect(
    head.getByRole("link", { name: bo.campaignRecord.propose }),
  ).toHaveAttribute("href", search);
  await withSql(async (sql) => {
    await sql`update campaigns.campaigns set status = 'paused' where id = ${campaign.campaignId}::uuid`;
  });
  await page.reload();
  const off = head.getByRole("button", { name: bo.campaignRecord.propose });
  await expect(off).toHaveAttribute("aria-disabled", "true");
  await expect(off).toHaveAccessibleDescription(
    P.bar.notPublished(P.bar.statuses.paused ?? ""),
  );
  await expect(
    head.getByRole("link", { name: bo.campaignRecord.propose }),
  ).toHaveCount(0);
  await withSql(async (sql) => {
    await sql`update campaigns.campaigns set status = 'published' where id = ${campaign.campaignId}::uuid`;
  });

  // Queue 9: a request of the brand on that campaign. The way to the proposal is offered, and no sentence of the
  // old closure remains (« traitée hors de l'outil », « la marque n'est pas prévenue »).
  const requestId = randomUUID();
  await withSql(async (sql) => {
    await sql`
      insert into search.selection_requests
        (id, advertiser_account_id, campaign_id, filters, language, sla_due_at)
      values (${requestId}, ${campaign.accountId}, ${campaign.campaignId}, '{}'::jsonb, 'fr',
              now() + interval '1 day')`;
  });
  await page.goto(`${BACKOFFICE_ORIGIN}/files/selections-equipe/${requestId}`);
  const propose = page.getByRole("link", { name: R.decision.propose });
  await expect(propose).toHaveAttribute(
    "href",
    `${search}&demande=${requestId}`,
  );
  const shown = await page.locator("main").innerText();
  expect(shown).not.toMatch(/hors de l[’']outil|n[’']est pas prévenue/);

  // The search of the campaign, opened with the request: one creator, one proposal, the report says the request is closed.
  await propose.click();
  await expect(page).toHaveURL(
    `${BACKOFFICE_ORIGIN}${search}&demande=${requestId}`,
  );
  const results = page.getByRole("region", {
    name: bo.identifiedSearch.results.label,
  });
  await results
    .getByRole("checkbox", { name: P.card.select(creator.alias) })
    .check();
  await page
    .getByRole("region", { name: P.bar.label })
    .getByRole("button", { name: P.bar.launch(title, 1) })
    .click();
  const panel = page.getByRole("dialog", { name: P.panel.title });
  await expect(panel).toContainText(P.panel.willCloseRequest);
  await panel
    .getByRole("textbox", { name: new RegExp(P.panel.reasonLabel) })
    .fill("Le profil colle au brief de la campagne.");
  await panel.getByRole("button", { name: P.panel.send(1) }).click();
  const report = panel.getByRole("status");
  await expect(report).toContainText(P.report.title(1, 0));
  await expect(report).toContainText(P.report.requestClosed);

  // The base: the request is closed by `proposed`, with the very batch of the introduction that was sent.
  const rows = await withSql(async (sql) => {
    const [closed] = await sql<
      { state: string; reason: string | null; batch: string | null }[]
    >`
      select state::text as state, close_reason_code as reason, proposal_batch_id::text as batch
        from search.selection_requests where id = ${requestId}`;
    const [sent] = await sql<{ batch: string | null }[]>`
      select proposal_batch_id::text as batch from matching.introductions
       where creator_account_id = ${creator.accountId}`;
    return { closed, sent };
  });
  expect(rows.closed?.state).toBe("closed");
  expect(rows.closed?.reason).toBe("proposed");
  expect(rows.closed?.batch).not.toBeNull();
  expect(rows.closed?.batch).toBe(rows.sent?.batch);

  // The closed request says how it ended.
  await page.goto(`${BACKOFFICE_ORIGIN}/files/selections-equipe/${requestId}`);
  await expect(page.locator("[data-selection-closure]")).toContainText(
    R.decision.reasonsShort.proposed ?? "",
  );
});
