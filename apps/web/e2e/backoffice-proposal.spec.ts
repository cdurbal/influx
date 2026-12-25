// L4E-07 (docs/mvp/13 RG63, RG64, CA36, CA37; jalons/l4e/modele.md §1, §2, §7; 17b §3.2; D48, D78, D84): the two acts an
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
import { randomInt, randomUUID } from "node:crypto";
import frIntroductions from "@/locales/fr/introductions.json" with { type: "json" };
import { messages as bo } from "../../backoffice/src/messages/fr";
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
import { BACKOFFICE_ORIGIN } from "./support/servers";
import { withSql } from "./support/verification-cycle";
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
