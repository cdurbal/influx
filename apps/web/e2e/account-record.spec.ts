// The record of a brand account in the layout of its mockup (E06.1, E06.1-T02; RUK-01, RUK-T4; jalons/ruk/
// modele-archi.md §2, §3; proto-bo-fiche-compte.html, state `marque`), in French only (D36): the head with the name,
// the role and the state, « À traiter », the profile, the campaigns with their state in words, the activity with the
// reads folded apart, the properties of the column; ONE read of the record per opening (the reads beside it are not
// journaled), and the public page opened in its own tab from what the record already holds. The brand and its
// campaign are written by the API's own routes; the texts are the locale file's, never copies.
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

test.afterAll(async () => {
  await removeOwnCampaigns();
  await retireInternals();
});

const t = bo.accountRecord;

test("E06.1-T02, RUK-T4: the record of a brand reads as its mockup, opened with one read of the record, its public page in a tab of its own", async ({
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

  // RUK-T4: the record is read once for its opening, the side reads apart.
  await expect(
    page.getByRole("status").filter({ hasText: bo.common.loading }),
  ).toHaveCount(0);
  expect(recordReads).toEqual([""]);
  await expectNoAxeViolation(page, "fiche de marque, 1 440", { wcag22: true });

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
  await tab.close();
  expect(recordReads).toEqual([""]);

  // A second opening reads the record once more; the first is now in « Activité », folded apart (D93).
  await page.reload();
  const activity = page.getByRole("region", { name: t.activity.title });
  await expect(activity).toContainText(t.activity.reads);
  await expect(activity).toContainText(t.activity.readsLine("Lou", 1));
  await expect(activity).not.toContainText("history.account_read");
  expect(recordReads).toEqual(["", ""]);
});
