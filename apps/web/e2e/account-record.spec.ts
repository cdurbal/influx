// The record of a brand account in the layout of its mockup (E06.1, E06.1-T02; RUK-01, RUK-T4; jalons/ruk/
// modele-archi.md §2, §3; proto-bo-fiche-compte.html, state `marque`), in French only (D36): the head with the name,
// the role and the state, « À traiter », the profile, the campaigns with their state in words, the activity with the
// reads folded apart, the properties of the column; ONE read of the record per opening (the reads beside it are not
// journaled), and the public page opened in its own tab from what the record already holds. The brand and its
// campaign are written by the API's own routes; the texts are the locale file's, never copies.
import type { Locator } from "@playwright/test";
import { messages as bo } from "../../backoffice/src/messages/fr";
import { expectNoAxeViolation } from "./support/axe";
import {
  retireInternals,
  runTag,
  seedColleague,
  seedInternal,
} from "./support/backoffice";
import { ownBrand, removeOwnCampaigns } from "./support/campaign-cleanup";
import { submittedCampaign } from "./support/campaign-review";
import { expect, test } from "./support/journey";
import { BACKOFFICE_ORIGIN } from "./support/servers";
import { expectWithinWorkZone, offsetFromCrumb } from "./support/work-zone";

test.afterAll(async () => {
  await removeOwnCampaigns();
  await retireInternals();
});

const t = bo.accountRecord;

test("E06.1-T02, E06.1-T07, RUK-T2, RUK-T4: the record of a brand reads as its mockup, opened with one read of the record, its public page in a tab of its own; its rare gestures are folded, open on the account's values and keep what is typed, the draft opens in « Campagnes », and no fold reads the record", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const owner = await seedColleague("agent", "Alice");
  const tag = runTag("R");
  const campaign = await submittedCampaign(page, {
    title: `Campagne ${tag}`,
    ownerAgentId: owner.accountId,
  });
  ownBrand(campaign.accountId);
  await seedInternal(page, "agent", "Lou");

  const recordReads: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (
      request.method() === "GET" &&
      url.pathname === `/api/v1/bo/accounts/${campaign.accountId}`
    ) {
      recordReads.push(url.search);
    }
  });
  const address = `${BACKOFFICE_ORIGIN}/inscrits/${campaign.accountId}`;
  await page.goto(address);

  // The head: the public name, the role and the state, the line of facts, the read said.
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toContainText(campaign.brandName);
  await expect(title).toContainText(bo.roles.advertiser);
  await expect(title).toContainText(t.accountState.active);
  await expect(page.getByText(bo.account.journaled)).toBeVisible();

  // The main column, in the order of 17b (RUK-00, D111).
  // « À traiter »: the campaign waiting in its queue, a link to its entry, free.
  const todo = page.getByRole("region", { name: t.todo.title });
  await expect(todo.getByRole("listitem")).toHaveCount(1);
  await expect(todo.getByRole("link")).toHaveAttribute(
    "href",
    `/files/campagnes/${campaign.entryId}`,
  );
  await expect(todo).toContainText(t.todo.free);
  // RUKU-5: the chevron of the mockup ends the row, drawn and kept out of the accessible tree
  const chevron = todo
    .getByRole("listitem")
    .locator("svg.lucide-chevron-right");
  await expect(chevron).toHaveCount(1);
  await expect(chevron).toHaveAttribute("aria-hidden", "true");
  await expect(
    page.getByRole("region", {
      name: bo.accountBrand.profileTitle,
      exact: true,
    }),
  ).toBeVisible();
  // the heading carries the count of the listed campaigns when they are all there
  const campaigns = page.getByRole("region", {
    name: new RegExp(`^${t.campaigns.title}( \\d+)?$`),
  });
  const row = campaigns.getByRole("row").filter({ hasText: campaign.title });
  await expect(row).toContainText(t.campaigns.statuses.pending_review ?? "");
  await expect(row).toContainText(bo.languages.fr);
  // The column: the properties of the account, the contact person in the identified view, the rare gestures.
  const properties = page.getByRole("region", {
    name: t.account.title,
    exact: true,
  });
  await expect(properties).toContainText(bo.account.owner);
  await expect(
    page.getByRole("region", {
      name: new RegExp(`^${bo.accountBrand.contactTitle}`),
    }),
  ).toContainText(t.contactHat);
  await expect(
    page.getByRole("region", { name: bo.account.sync }),
  ).toBeVisible();
  await expect(page.getByText(t.rare, { exact: true })).toBeVisible();
  // RUKU-3: « synchronisé » is said once by a service that is up to date, never again as a cause
  const syncItems = page
    .getByRole("region", { name: bo.account.sync })
    .getByRole("listitem");
  for (const item of await syncItems.all()) {
    const words = (await item.innerText()).match(/synchronisé/gi) ?? [];
    expect(words.length).toBeLessThanOrEqual(1);
  }
  // RUKU-4: the mark of « Interlocuteur » is drawn in the hue of the identified view, not in that of the title
  const contactTitle = page
    .getByRole("region", {
      name: new RegExp(`^${bo.accountBrand.contactTitle}`),
    })
    .getByRole("heading");
  const contactMark = contactTitle.locator('[aria-hidden="true"]', {
    hasText: "▮",
  });
  await expect(contactMark).toHaveCount(1);
  const colorOf = (node: Locator) =>
    node.evaluate((element) => getComputedStyle(element).color);
  expect(await colorOf(contactMark)).not.toBe(await colorOf(contactTitle));

  // RUK-T4: the record is read once for its opening, the side reads apart.
  await expect(
    page.getByRole("status").filter({ hasText: bo.common.loading }),
  ).toHaveCount(0);
  expect(recordReads).toEqual([""]);
  await expectNoAxeViolation(page, "fiche de marque, 1 440", { wcag22: true });
  // RUKU-1: no second gutter; no table under a scroll of its own, at 1 440 and 1 280
  await expectWithinWorkZone(page, { crumb: true });

  // The public page: a tab of its own, fed by the record that stays open, never read again from the API.
  const link = page.getByRole("link", { name: new RegExp(t.publicPage) });
  await expect(link).toHaveAttribute(
    "href",
    `/inscrits/${campaign.accountId}?apercu=page-publique`,
  );
  const tab = await page.context().newPage();
  await tab.goto(`${address}?apercu=page-publique`);
  await expect(tab.getByText(t.preview.bannerTitle)).toBeVisible();
  await expect(
    tab.getByRole("heading", { level: 1 }).filter({
      hasText: campaign.brandName,
    }),
  ).toBeVisible();
  // RUKU-1: the preview of the same main holds no gutter of its own either
  expect(await offsetFromCrumb(tab, bo.shell.breadcrumb)).toBe(0);
  await tab.close();
  expect(recordReads).toEqual([""]);

  // A second opening reads the record once more; the first is now in « Activité », folded apart (D93).
  await page.reload();
  const activity = page.getByRole("region", { name: t.activity.title });
  await expect(activity).toContainText(t.activity.reads);
  await expect(activity).toContainText(t.activity.readsLine("Lou", 1));
  await expect(activity).not.toContainText("history.account_read");
  expect(recordReads).toEqual(["", ""]);

  // RUK-02 (E06.1-T07, RUK-T2): the gestures of the record, on the same record, none of them reading it again.
  // The draft (E06.1-S08, S17, S18): the head and the section open the same panel, the keyboard on its title;
  // « Annuler » closes it and gives the focus back to the button of the section.
  const headDraft = page.getByRole("button", { name: t.draft.open });
  const sectionDraft = page.getByRole("button", {
    name: t.draft.openShort,
    exact: true,
  });
  await expect(headDraft).toHaveAttribute("aria-expanded", "false");
  await sectionDraft.click();
  await expect(headDraft).toHaveAttribute("aria-expanded", "true");
  await expect(sectionDraft).toHaveAttribute("aria-expanded", "true");
  const draft = page.getByRole("form", {
    name: bo.campaignRecord.create.panelTitle,
  });
  await expect(
    draft.getByLabel(bo.campaignRecord.create.titleLabel),
  ).toBeFocused();
  await draft.getByRole("button", { name: bo.common.cancel }).click();
  await expect(draft).toHaveCount(0);
  await expect(sectionDraft).toBeFocused();

  // The rare gestures: folds closed at rest, under the overline; no role change for a brand.
  const rare = page.locator("[data-record-group=rare]");
  await expect(rare).toContainText(t.rare);
  await expect(rare.locator("details")).toHaveCount(2);
  for (const fold of await rare.locator("details").all()) {
    await expect(fold).not.toHaveAttribute("open", "");
  }
  await expect(rare).not.toContainText(bo.account.roleChange);

  // « Corriger statut, pays ou langue » (E06.1-S28 to S30, CA15): the values of the account, nothing changed said
  // first, then the reason; what is typed survives a closed fold (15 RG116).
  const summary = rare.locator("summary", { hasText: bo.account.correction });
  await summary.click();
  const form = page.getByRole("form", { name: bo.account.correction });
  await expect(form).toContainText(bo.account.correctionsLead);
  const language = form.getByLabel(bo.account.languageOfAccount);
  const was = await language.inputValue();
  expect(["fr", "en"]).toContain(was);
  await form.getByRole("button", { name: bo.account.correctionSubmit }).click();
  await expect(
    form.getByRole("alert").filter({ hasText: bo.account.nothingChanged }),
  ).toBeVisible();
  await language.selectOption(was === "fr" ? "en" : "fr");
  await form.getByRole("button", { name: bo.account.correctionSubmit }).click();
  await expect(
    form.getByRole("alert").filter({ hasText: bo.account.reasonMissing }),
  ).toBeVisible();
  await expect(form.getByLabel(bo.common.reason)).toBeFocused();
  await form
    .getByLabel(bo.common.reason)
    .selectOption({ label: bo.account.correctionsReasons.data_quality });
  await form
    .getByLabel(bo.account.commentOptional)
    .fill(`Langue corrigée ${tag}`);
  await summary.click();
  await expect(form).toBeHidden();
  await summary.click();
  await expect(form.getByLabel(bo.account.commentOptional)).toHaveValue(
    `Langue corrigée ${tag}`,
  );
  await expect(language).toHaveValue(was === "fr" ? "en" : "fr");
  expect(recordReads).toEqual(["", ""]);

  // « Données personnelles » (E06.1-S31, CA16): the requests and the lift of a suppression, reserved for an agent.
  const data = rare.locator("summary", { hasText: bo.account.personalData });
  await data.click();
  await expect(rare).toContainText(bo.account.noDataRequestLine);
  await expect(rare).toContainText(bo.account.suppressionLead);
  await expect(
    rare.getByRole("button", { name: bo.account.adminReserved }),
  ).toHaveAttribute("aria-disabled", "true");
  await expectNoAxeViolation(page, "fiche de marque, gestes rares ouverts", {
    wcag22: true,
  });

  // The correction is sent: said in place of the button, the record read once more (a writing that changes it).
  await form.getByRole("button", { name: bo.account.correctionSubmit }).click();
  await expect(
    form.getByRole("status").filter({ hasText: bo.account.corrected }),
  ).toBeVisible();
  await expect.poll(() => recordReads).toEqual(["", "", ""]);
});
