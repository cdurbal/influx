// The record of a campaign in the backoffice (docs/mvp/09 RG1, RG8, RG9, RG83, RG93, RG94, CA60, CA61; 15 RG36; 17b
// §3.5 block 4, §3.8; jalons/l3c, commit 09, L3C-E2), in French only (the backoffice has no English before D36):
// an agent opens a draft for a brand from its account record (a title and a type, nothing else: the brand
// completes and submits it) then corrects ONE field of it (the value now, the new value, a typed reason that is
// compulsory, the brand told); and, on a published campaign, pauses it, resumes it and closes it for good (a reason
// each time, a comment for « Autre », the closing confirmed). RUK-04 (E17.1): the record reads in the layout of its mockup, its gestures are
// folds, a campaign in validation waits by its entry, and « Voir ce que voit un créateur » opens in a tab
// answered by the record. The brands and their campaigns are written by the
// API's own routes (the brand's screens are not under test); the acts are the screens'. The texts are the locale
// files', never copies. No amount, rate or price anywhere: the budget is a band by its label, the total is
// « non communiqué » (D78, D48).
import { messages as bo } from "../../backoffice/src/messages/fr";
import { expectNoAxeViolation } from "./support/axe";
import { refuseWrite } from "./support/refused-write";
import {
  retireInternals,
  runTag,
  seedColleague,
  seedInternal,
} from "./support/backoffice";
import { ownBrand, removeOwnCampaigns } from "./support/campaign-cleanup";
import {
  brandAccount,
  campaignActsOf,
  campaignReadsOf,
  publishAsAgent,
  submittedCampaign,
} from "./support/campaign-review";
import { expect, test } from "./support/journey";
import type { Page } from "@playwright/test";
import { BACKOFFICE_ORIGIN } from "./support/servers";
import { expectWithinWorkZone } from "./support/work-zone";

test.afterAll(async () => {
  await removeOwnCampaigns();
  await retireInternals();
});

const C = bo.campaignRecord;

type Act = "correct" | "pause" | "resume" | "close";

/** A fold of « Gestes », by the act it holds. */
function fold(page: Page, act: Act) {
  return page.locator(`details[data-act="${act}"]`);
}

/** Opens a fold and hands its form. */
async function openFold(page: Page, act: Act) {
  await fold(page, act).locator("summary").click();
  return page.getByRole("form", { name: C.actions[act] });
}

/**
 * RUK-T3 (15 RG116): an act the API refuses (409, the rule named) is said in its fold, the write was sent once, and the
 * reason and the comment typed are still there, also after the fold is closed then opened again. The refusal is lifted
 * and the comment cleared (the acts the journey keeps below carry none), so that the act is then sent for real.
 */
async function refuseThenKeep(
  page: Page,
  act: Exclude<Act, "correct">,
  refusal: { issue: string; words: string },
  typed: { reason: string; comment: string },
) {
  const form = page.getByRole("form", { name: C.actions[act] });
  const comment = form.getByLabel(C.actions.comment);
  await comment.fill(typed.comment);
  const refused = await refuseWrite(
    page,
    new RegExp(`/api/v1/bo/campaigns/[0-9a-f-]{36}/${act}$`),
    { status: 409, code: "conflict", issue: refusal.issue },
  );
  await form.getByRole("button", { name: C.passage[act].confirm }).click();
  await expect(
    fold(page, act).getByRole("alert").filter({ hasText: refusal.words }),
  ).toBeVisible();
  expect(refused.sent).toHaveLength(1);
  await fold(page, act).locator("summary").click();
  await expect(form).toBeHidden();
  await fold(page, act).locator("summary").click();
  await expect(
    form.getByLabel(C.actions.reasonLegend, { exact: true }),
  ).toHaveValue(typed.reason);
  await expect(comment).toHaveValue(typed.comment);
  await refused.lift();
}

/** The colleague who owns the brands of the journeys: an agent acts on a campaign of an account he does not hold. */
let commercialOnce: ReturnType<typeof seedColleague> | null = null;
function commercial(): ReturnType<typeof seedColleague> {
  commercialOnce ??= seedColleague("agent", "Alice");
  return commercialOnce;
}

test("E17.1-T01, E17.1-T06, E06.1-CA04, E17.1-CA05, E17.1-CA11, E17.1-CA15, RUK-T3, RUK-T4: an agent opens a draft for a brand (a title and a type), then corrects its title: the value now shown, a typed reason compulsory, every act kept, the brand told; a refused write says so and loses nothing typed (09 RG1, RG94, CA60, CA61; 15 RG116)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const owner = await commercial();
  const tag = runTag("D");
  const title = `Brouillon ${tag}`;
  const corrected = `Brouillon corrigé ${tag}`;
  const brand = await brandAccount(page, {
    name: tag,
    ownerAgentId: owner.accountId,
  });
  ownBrand(brand.accountId);
  const agent = await seedInternal(page, "agent", "Lou");

  // The account record: a title and a type, nothing else; the type is compulsory. RUK-02 (E06.1-S08, S17, S18):
  // the draft is a panel of « Campagnes », opened by the button of the head, the keyboard on its title.
  await page.goto(`${BACKOFFICE_ORIGIN}/inscrits/${brand.accountId}`);
  const opener = page.getByRole("button", {
    name: bo.accountRecord.draft.open,
  });
  await expect(opener).toHaveAttribute("aria-expanded", "false");
  await opener.click();
  await expect(opener).toHaveAttribute("aria-expanded", "true");
  const block = page.getByRole("form", { name: C.create.panelTitle });
  await expect(block.getByLabel(C.create.titleLabel)).toBeFocused();
  await expect(block).toContainText(C.create.lead);
  await block.getByLabel(C.create.titleLabel).fill(title);
  await block.getByRole("button", { name: C.create.confirm }).click();
  await expect(page.getByText(C.create.typeRequired)).toBeVisible();
  await block.getByLabel(C.create.typeLabel).selectOption("contest");
  // E06.1-CA04, RUK-T3: the API refuses the account (409); the refusal is said in the panel, the title and the type
  // typed stay, and the same gesture, sent again once the refusal is lifted, opens the draft.
  const refusedDraft = await refuseWrite(page, "**/api/v1/bo/campaigns", {
    status: 409,
    code: "conflict",
    issue: "brand_not_active",
  });
  await block.getByRole("button", { name: C.create.confirm }).click();
  await expect(
    block
      .getByRole("alert")
      .filter({ hasText: bo.claimedReview.refusals.brandNotActive }),
  ).toBeVisible();
  expect(refusedDraft.sent).toHaveLength(1);
  await expect(block.getByLabel(C.create.titleLabel)).toHaveValue(title);
  await expect(block.getByLabel(C.create.typeLabel)).toHaveValue("contest");
  await refusedDraft.lift();
  await block.getByRole("button", { name: C.create.confirm }).click();
  await expect(page.getByText(C.create.done(title))).toBeVisible();
  const recordRead = page.waitForResponse(
    (response) =>
      response.request().method() === "GET" &&
      /\/api\/v1\/bo\/campaigns\/[0-9a-f-]{36}$/.test(
        new URL(response.url()).pathname,
      ),
  );
  await page.getByRole("link", { name: C.create.open }).click();

  // The record of the draft: the brand, the state, the act in the history, the internal block with no figure.
  await expect(page.getByRole("heading", { level: 1 })).toContainText(title);
  await expect(
    page.getByText(/Consultation enregistrée à votre nom, le /),
  ).toBeVisible();
  // E17.1-CA05, RUK-T4: the opening wrote one line of the register, and the hour said is the server's (`asOf` of the
  // answer, written in the browser's zone as the screen writes it), not the clock of the page.
  const { asOf } = (await (await recordRead).json()) as { asOf: string };
  const hour = await page.evaluate(
    (instant) =>
      new Intl.DateTimeFormat("fr-FR", { timeStyle: "short" })
        .format(new Date(instant))
        .replace(":", " h "),
    asOf,
  );
  await expect(
    page.getByRole("status").filter({ hasText: " à " + hour + "." }),
  ).toHaveCount(1);
  const head = page.locator("[data-record-layout] > header");
  await expect(
    head.getByRole("link", { name: brand.brandName }),
  ).toHaveAttribute("href", `/inscrits/${brand.accountId}`);
  await expect(head).toContainText("concours ou jeu concours");
  await expect(
    page.getByRole("region", { name: C.sections.cycle }),
  ).toContainText("Brouillon");
  await expect(
    page.getByRole("region", { name: C.sections.history }),
  ).toContainText("a créé la campagne pour la marque");
  await expect(
    page.getByRole("region", { name: C.sections.todo }),
  ).toContainText(C.todo.draft);
  await expect(
    page.getByRole("region", { name: C.sections.internal }),
  ).toContainText(C.internal.totalBudgetValue);
  const screen = await page.locator("main").innerText();
  for (const forbidden of ["€", "EUR", "commission", "net créateur"]) {
    expect(screen, forbidden).not.toContain(forbidden);
  }
  await expectNoAxeViolation(page, "campaign record, 1 440", { wcag22: true });
  // RUKU-1: no second gutter; no table under a scroll of its own, at 1 440 and 1 280
  await expectWithinWorkZone(page, { crumb: true });
  const campaignId = page.url().split("/").pop() ?? "";
  expect(await campaignReadsOf(campaignId)).toBe(1);

  // The correction: the field, its value now, the new value; no reason, no correction.
  const panel = await openFold(page, "correct");
  await expect(panel).toContainText(C.correct.scope);
  await panel
    .getByLabel(C.correct.field, { exact: true })
    .selectOption("title");
  await expect(panel.locator("[data-current-value]")).toHaveText(title);
  await panel.getByLabel(C.correct.newValue).fill(corrected);
  await panel.getByRole("button", { name: C.correct.confirm }).click();
  await expect(page.getByText(C.actions.reasonRequired)).toBeVisible();
  expect(
    (await campaignActsOf(campaignId)).interventions.map(({ kind }) => kind),
  ).toEqual(["created"]);

  const motive = panel.getByLabel(C.actions.reasonLegend, { exact: true });
  await expect(motive).toBeFocused();
  // E17.1-CA11: « Autre » asks for its comment before anything is sent.
  await motive.selectOption("other");
  await panel.getByRole("button", { name: C.correct.confirm }).click();
  await expect(page.getByText(C.actions.commentRequired)).toBeVisible();
  expect(
    (await campaignActsOf(campaignId)).interventions.map(({ kind }) => kind),
  ).toEqual(["created"]);
  await motive.selectOption("entry_error");
  await expect(panel).toContainText(C.actions.informed("français"));
  // E17.1-CA11, RUK-T3: the value is refused (400, the rule named); the field, the new value, the reason and the
  // comment typed stay through the refusal and through a fold closed then opened; sent again once the refusal is
  // lifted (the comment cleared: the acts below are kept without one).
  const note = panel.getByLabel(C.actions.comment);
  await note.fill(`Titre repris ${tag}`);
  const refusedCorrection = await refuseWrite(
    page,
    `**/api/v1/bo/campaigns/${campaignId}/corrections`,
    { status: 400, code: "validation_failed", issue: "invalid_value" },
  );
  await panel.getByRole("button", { name: C.correct.confirm }).click();
  await expect(
    fold(page, "correct")
      .getByRole("alert")
      .filter({ hasText: C.failures.valueRefused }),
  ).toBeVisible();
  expect(refusedCorrection.sent).toHaveLength(1);
  await fold(page, "correct").locator("summary").click();
  await expect(panel).toBeHidden();
  await fold(page, "correct").locator("summary").click();
  await expect(panel.getByLabel(C.correct.field, { exact: true })).toHaveValue(
    "title",
  );
  await expect(panel.getByLabel(C.correct.newValue)).toHaveValue(corrected);
  await expect(motive).toHaveValue("entry_error");
  await expect(note).toHaveValue(`Titre repris ${tag}`);
  await refusedCorrection.lift();
  await note.fill("");
  await panel.getByRole("button", { name: C.correct.confirm }).click();
  await expect(page.getByText(C.correct.done)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    corrected,
  );
  const history = page.getByRole("region", { name: C.sections.history });
  await expect(history).toContainText("a corrigé un champ");
  await expect(history).toContainText(`${title}, puis ${corrected}`);

  const acts = await campaignActsOf(campaignId);
  expect(acts.title).toBe(corrected);
  expect(acts.status).toBe("draft");
  expect(acts.interventions).toEqual([
    {
      kind: "created",
      fieldCode: null,
      oldValue: null,
      newValue: { title, campaignType: "contest" },
      reasonCode: "brand_request",
      internalComment: null,
      agentAccountId: agent.accountId,
    },
    {
      kind: "corrected",
      fieldCode: "title",
      oldValue: title,
      newValue: corrected,
      reasonCode: "entry_error",
      internalComment: null,
      agentAccountId: agent.accountId,
    },
  ]);
});

test("E17.1-T02, E17.1-CA07, E17.1-CA11, E17.1-CA12, E17.1-CA13, RUK-T3: a published campaign is paused, resumed and closed by an agent: a reason each time, a comment for « Autre », the closing final; each act refused by the API says so and keeps what is typed, through a fold closed then opened (09 RG8, RG9, RG93; 15 RG116)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const owner = await commercial();
  const tag = runTag("P");
  const campaign = await submittedCampaign(page, {
    title: `Gamme ${tag}`,
    ownerAgentId: owner.accountId,
  });
  ownBrand(campaign.accountId);
  const agent = await seedInternal(page, "agent", "Lou");

  // In validation: the entry waits under « À traiter », and no field is corrected without its claim.
  await page.goto(
    `${BACKOFFICE_ORIGIN}/inscrits/campagnes/${campaign.campaignId}`,
  );
  await expect(
    page
      .getByRole("region", { name: C.sections.todo })
      .getByRole("link", { name: C.todo.title }),
  ).toHaveAttribute("href", `/files/campagnes/${campaign.entryId}`);
  // RUKU-5: the chevron of the mockup ends the row, drawn and kept out of the accessible tree
  const chevron = page
    .getByRole("region", { name: C.sections.todo })
    .getByRole("listitem")
    .locator("svg.lucide-chevron-right");
  await expect(chevron).toHaveCount(1);
  await expect(chevron).toHaveAttribute("aria-hidden", "true");
  await expect(fold(page, "correct")).toHaveCount(0);
  await expect(page.getByText(C.correct.queue)).toBeVisible();
  // E17.1-CA07: before any publication no version is cited, neither by the offer nor by the cycle.
  const offer = page.locator('[data-record-section="offer"]');
  await expect(offer).toBeVisible();
  await expect(offer).not.toContainText(/version \d+ lue des créateurs/);
  await expect(
    page.getByRole("region", { name: C.sections.cycle }),
  ).not.toContainText(/version \d/);
  await expectNoAxeViolation(page, "campaign record in validation, 1 440", {
    wcag22: true,
  });

  // Published (by the API's own routes): the correction is offered (09 RG7, L4K-03) with the pause and the closing.
  await publishAsAgent(page, campaign.entryId, agent.accountId);
  await page.reload();
  const cycle = page.getByRole("region", { name: C.sections.cycle });
  await expect(cycle).toContainText("Publiée");
  await expect(cycle).toContainText("version 1");
  await expect(offer).toContainText(C.offer.version(1));
  await expect(page.getByText(C.actions.liveNote)).toBeVisible();
  await expect(fold(page, "correct")).toHaveCount(1);

  // « Voir ce que voit un créateur »: a tab of its own, answered by the record, its banner and the title.
  const opening = page.waitForEvent("popup");
  await page.getByRole("link", { name: C.creatorViewLink }).click();
  const tab = await opening;
  await expect(tab.getByText(C.creatorPage.banner)).toBeVisible();
  await expect(tab.getByRole("heading", { level: 1 })).toHaveText(
    `Gamme ${tag}`,
  );
  await expectNoAxeViolation(tab, "creator view of a campaign, 1 280");
  await tab.close();

  const pause = await openFold(page, "pause");
  await pause.getByRole("button", { name: C.passage.pause.confirm }).click();
  await expect(page.getByText(C.actions.reasonRequired)).toBeVisible();
  await pause
    .getByLabel(C.actions.reasonLegend, { exact: true })
    .selectOption("brand_request");
  await refuseThenKeep(
    page,
    "pause",
    {
      issue: "campaign_not_pausable",
      words: bo.claimedReview.refusals.campaignNotPausable,
    },
    { reason: "brand_request", comment: `Pause demandée ${tag}` },
  );
  await pause.getByLabel(C.actions.comment).fill("");
  await pause.getByRole("button", { name: C.passage.pause.confirm }).click();
  await expect(page.getByText(C.passage.pause.done)).toBeVisible();
  await expect(cycle).toContainText("En pause");
  await expect(cycle).toContainText("INFLUXX");
  // L4K-03: a paused campaign is corrected under the two regimes, as a published one is.
  await expect(fold(page, "correct")).toHaveCount(1);
  await expectNoAxeViolation(page, "paused campaign record, 1 440", {
    wcag22: true,
  });

  const resume = await openFold(page, "resume");
  await resume
    .getByLabel(C.actions.reasonLegend, { exact: true })
    .selectOption("entry_error");
  await refuseThenKeep(
    page,
    "resume",
    {
      issue: "campaign_not_resumable",
      words: bo.claimedReview.refusals.campaignNotResumable,
    },
    { reason: "entry_error", comment: `Reprise ${tag}` },
  );
  await resume.getByLabel(C.actions.comment).fill("");
  await resume.getByRole("button", { name: C.passage.resume.confirm }).click();
  await expect(page.getByText(C.passage.resume.done)).toBeVisible();
  await expect(cycle).toContainText("Publiée");

  // The closing is confirmed, « Autre » asks for its comment, and nothing is offered afterwards.
  const close = await openFold(page, "close");
  await expect(close).toContainText(C.passage.close.lead);
  await close
    .getByLabel(C.actions.reasonLegend, { exact: true })
    .selectOption("other");
  const confirm = close.getByRole("button", { name: C.passage.close.confirm });
  await expect(confirm).toHaveAttribute("aria-disabled", "true");
  await close.getByLabel(C.actions.confirmClose).check();
  await confirm.click();
  await expect(page.getByText(C.actions.commentRequired)).toBeVisible();
  await close.getByLabel(C.actions.comment).fill("Doublon constaté à l’appel.");
  // the closing refused: the box ticked, the reason and the comment stay, the act is not lost
  const refusedClose = await refuseWrite(
    page,
    new RegExp(`/api/v1/bo/campaigns/${campaign.campaignId}/close$`),
    { status: 409, code: "conflict", issue: "campaign_not_closable" },
  );
  await confirm.click();
  await expect(
    fold(page, "close")
      .getByRole("alert")
      .filter({ hasText: bo.claimedReview.refusals.campaignNotClosable }),
  ).toBeVisible();
  expect(refusedClose.sent).toHaveLength(1);
  await fold(page, "close").locator("summary").click();
  await expect(close).toBeHidden();
  await fold(page, "close").locator("summary").click();
  await expect(
    close.getByLabel(C.actions.reasonLegend, { exact: true }),
  ).toHaveValue("other");
  await expect(close.getByLabel(C.actions.comment)).toHaveValue(
    "Doublon constaté à l’appel.",
  );
  await expect(close.getByLabel(C.actions.confirmClose)).toBeChecked();
  await refusedClose.lift();
  await close.getByRole("button", { name: C.passage.close.confirm }).click();
  await expect(page.getByText(C.passage.close.done)).toBeVisible();
  await expect(cycle).toContainText("Close");
  await expect(page.getByText(C.actions.closedNote)).toBeVisible();
  await expect(fold(page, "close")).toHaveCount(0);
  await expectNoAxeViolation(page, "closed campaign record, 1 440", {
    wcag22: true,
  });

  const acts = await campaignActsOf(campaign.campaignId);
  expect(acts.status).toBe("closed");
  expect(acts.closedAt).not.toBeNull();
  expect(
    acts.interventions.map(({ kind, reasonCode, internalComment }) => ({
      kind,
      reasonCode,
      internalComment,
    })),
  ).toEqual([
    { kind: "paused", reasonCode: "brand_request", internalComment: null },
    { kind: "resumed", reasonCode: "entry_error", internalComment: null },
    {
      kind: "closed",
      reasonCode: "other",
      internalComment: "Doublon constaté à l’appel.",
    },
  ]);
  expect(
    acts.interventions.every((act) => act.agentAccountId === agent.accountId),
  ).toBe(true);
});
