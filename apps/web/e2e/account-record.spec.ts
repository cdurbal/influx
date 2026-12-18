// The record of a brand account in the layout of its mockup (E06.1, E06.1-T02; RUK-01, RUK-T4; jalons/ruk/
// modele-archi.md §2, §3; proto-bo-fiche-compte.html, state `marque`), in French only (D36): the head with the name,
// the role and the state, « À traiter », the profile, the campaigns with their state in words, the activity with the
// reads folded apart, the properties of the column; ONE read of the record per opening (the reads beside it are not
// journaled), and the public page opened in its own tab from what the record already holds. The brand and its
// campaign are written by the API's own routes; the texts are the locale file's, never copies.
import type { Locator } from "@playwright/test";
import { messages as bo } from "../../backoffice/src/messages/fr";
import { expectNoAxeViolation } from "./support/axe";
import { refuseWrite } from "./support/refused-write";
import {
  dualControlFacts,
  retireInternals,
  runTag,
  seedColleague,
  seedInternal,
} from "./support/backoffice";
import {
  appendHistory,
  liftLines,
  openDataRequest,
  recordReadLines,
  removeDataRequestFixtures,
  suppressBrevoContact,
  suppressionFacts,
} from "./support/account-record-data";
import { seedMember } from "./support/account";
import { ownBrand, removeOwnCampaigns } from "./support/campaign-cleanup";
import { submittedCampaign } from "./support/campaign-review";
import { expect, test } from "./support/journey";
import { BACKOFFICE_ORIGIN } from "./support/servers";
import { withSql } from "./support/verification-cycle";
import { expectWithinWorkZone, offsetFromCrumb } from "./support/work-zone";

test.afterAll(async () => {
  await removeOwnCampaigns();
  await retireInternals();
});

const t = bo.accountRecord;

test("E06.1-T02, E06.1-T07, E06.1-CA01, E06.1-CA02, E06.1-CA05, E06.1-CA06, E06.1-CA08, E06.1-CA11, E06.1-CA13, E06.1-CA14, E06.1-CA15, E06.1-CA17, RUK-T2, RUK-T3, RUK-T4: the record of a brand reads as its mockup, opened with one read of the record, its public page in a tab of its own; its rare gestures are folded, open on the account's values and keep what is typed, the draft opens in « Campagnes », and no fold reads the record; a correction the API refuses says so and loses nothing typed", async ({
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
  // the contact person of the brand, with the three ways to reach it that only the identified frame may show
  await withSql(async (sql) => {
    await sql`
      insert into profiles.advertiser_contact_details
        (account_id, contact_first_name, contact_email, contact_phone, contact_url)
      values (${campaign.accountId}, 'Contact', 'interlocutrice@brand.example.test', '+33612345678',
              'https://interlocutrice.example.test/contact')
      on conflict (account_id) do update
         set contact_first_name = excluded.contact_first_name, contact_email = excluded.contact_email,
             contact_phone = excluded.contact_phone, contact_url = excluded.contact_url`;
  });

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
  // E06.1-CA01: the name and never « Fiche d'inscrit », a breadcrumb of three levels, the logo plate of 56 px
  await expect(title).not.toContainText(bo.account.title);
  await expect(
    page.getByRole("list", { name: bo.shell.breadcrumb }).getByRole("listitem"),
  ).toHaveCount(3);
  const plate = await page
    .getByRole("img", { name: campaign.brandName })
    .boundingBox();
  expect([plate?.width, plate?.height]).toEqual([56, 56]);
  // E06.1-CA02: the line of facts says the language and the sign-up, and writes no empty value
  const facts = page.locator("main header");
  await expect(facts).toContainText(t.meta.language("").trim());
  await expect(facts).toContainText(t.meta.signedUp("").trim());
  await expect(facts).not.toContainText(/null|undefined|Invalid/);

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
  // E06.1-CA08: the campaign leads to its own record; no amount, bracket or currency in the table
  await expect(row.getByRole("link", { name: campaign.title })).toHaveAttribute(
    "href",
    /^\/inscrits\/campagnes\/[0-9a-f-]{36}$/,
  );
  await expect(campaigns).not.toContainText(/€|\$|£|\b(?:EUR|USD|GBP)\b/);
  // The column: the properties of the account, the contact person in the identified view, the rare gestures.
  const properties = page.getByRole("region", {
    name: t.account.title,
    exact: true,
  });
  await expect(properties).toContainText(bo.account.owner);
  // E06.1-CA11: the e-mail with its deliverability, the consent, the source of the sign-up and the responsible
  await expect(properties).toContainText(bo.account.email);
  await expect(properties).toContainText(
    new RegExp(
      `${bo.account.emailStatus.unknown}|${bo.account.emailStatus.deliverable}`,
    ),
  );
  await expect(properties).toContainText(bo.account.consent);
  await expect(properties).toContainText(bo.account.source);
  const contact = page.getByRole("region", {
    name: new RegExp(`^${bo.accountBrand.contactTitle}`),
  });
  await expect(contact).toContainText(t.contactHat);
  // E06.1-CA13: the contact person stands in the identified frame, with the sentence of D46 and the mark said in
  // words; no address, telephone or link of it outside that frame
  const frame = contact.locator("[data-identified-frame]");
  await expect(frame).toHaveCount(1);
  await expect(frame).toContainText(bo.accountBrand.contactLead);
  await expect(
    contact.getByRole("heading").getByText(bo.accountBrand.contactMarkLabel),
  ).toHaveCount(1);
  const personal =
    /interlocutrice@brand\.example\.test|\+33612345678|interlocutrice\.example\.test\/contact/;
  const inFrame = await frame.getByText(personal).count();
  expect(inFrame).toBeGreaterThan(0);
  await expect(
    page.locator('main [data-record-section="profile"]').getByText(personal),
  ).toHaveCount(0);
  await expect(
    page.locator('main [data-record-section="campaigns"]').getByText(personal),
  ).toHaveCount(0);
  await expect(properties.getByText(personal)).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: t.activity.title }).getByText(personal),
  ).toHaveCount(0);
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
  // E06.1-CA17: axe finds nothing at 1 440 and the page never scrolls sideways (1 024 and 768: RUKT-6)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await expectNoAxeViolation(page, "fiche de marque, 1 440", { wcag22: true });
  // RUKU-1: no second gutter; no table under a scroll of its own, at 1 440 and 1 280
  await expectWithinWorkZone(page, { crumb: true });

  // The public page: a tab of its own, fed by the record that stays open, never read again from the API.
  // E06.1-CA14: the link stands because its target exists (the tab below opens it)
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

  // E06.1-CA15, RUK-T3 (15 RG116): the API refuses the correction (409); the refusal is said in the fold, which is
  // open, the language, the reason and the comment typed stay, the record is not read again, and the same gesture is
  // sent again once the refusal is lifted.
  const refused = await refuseWrite(
    page,
    `**/api/v1/bo/accounts/${campaign.accountId}/corrections`,
    { status: 409, code: "conflict", issue: "unchanged" },
  );
  await form.getByRole("button", { name: bo.account.correctionSubmit }).click();
  await expect(
    form.getByRole("alert").filter({ hasText: bo.failure.conflict }),
  ).toBeVisible();
  expect(refused.sent).toHaveLength(1);
  expect(JSON.parse(refused.sent[0] ?? "{}")).toMatchObject({
    reasonCode: "data_quality",
  });
  await expect(language).toHaveValue(was === "fr" ? "en" : "fr");
  await expect(form.getByLabel(bo.common.reason)).toHaveValue("data_quality");
  await expect(form.getByLabel(bo.account.commentOptional)).toHaveValue(
    `Langue corrigée ${tag}`,
  );
  expect(recordReads).toEqual(["", ""]);
  await refused.lift();

  // The correction is sent: said in place of the button, the record read once more (a writing that changes it).
  await form.getByRole("button", { name: bo.account.correctionSubmit }).click();
  await expect(
    form.getByRole("status").filter({ hasText: bo.account.corrected }),
  ).toBeVisible();
  await expect.poll(() => recordReads).toEqual(["", "", ""]);
});

// An open request, a recorded suppression and 120 events for the record of the next journey.
const dataBrands: string[] = [];
test.afterAll(async () => {
  await removeDataRequestFixtures(dataBrands);
});

test("E06.1-T02, E06.1-CA05, E06.1-CA06, E06.1-CA10, E06.1-CA14, E06.1-CA16, RUK-T2, RUK-T4: an administrator lifts a Brevo suppression with one call and its reason, sends an open « mes données » request to a second administrator, and reads older events fifty at a time, one journaled read each, the events already read kept when a page fails", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const brand = await seedMember(page, {
    role: "advertiser",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.linux"],
  });
  dataBrands.push(brand.accountId);
  await openDataRequest(brand.accountId);
  await suppressBrevoContact(brand.accountId);
  await appendHistory(brand.accountId, 120);
  await seedInternal(page, "admin", "Ada");

  const lifts: { body: string | null }[] = [];
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      request.url().endsWith(`/brevo-suppression/lift`)
    ) {
      lifts.push({ body: request.postData() });
    }
  });
  await page.goto(`${BACKOFFICE_ORIGIN}/inscrits/${brand.accountId}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // E06.1-CA06: nothing open for this account, the sentence of S13 says so
  await expect(page.getByText(t.todo.allClear)).toBeVisible();
  // E06.1-CA14: a brand with no public view has no link to a page that does not exist, in the head or the section
  await expect(page.getByRole("link", { name: /page publique/i })).toHaveCount(
    0,
  );

  // The opening: one read of the record in the register, 50 events on the page of « Activité ».
  const activity = page.getByRole("region", { name: t.activity.title });
  const words = t.activity.events["account.role_granted"];
  const sentences = activity.getByText(
    new RegExp(`^(${words?.alone ?? ""}|${words?.actor ?? ""})$`),
  );
  await expect(sentences).toHaveCount(50);
  // E06.1-CA10: the events are sentences, never a code of the register
  await expect(activity).not.toContainText(
    /\b(?:account|lead|history|consent|email|elevated)\.[a-z_.]+/,
  );
  expect(await recordReadLines(brand.accountId)).toEqual([null]);

  // « Données personnelles »: the open request, and the lift, offered to an administrator.
  const rare = page.locator("[data-record-group=rare]");
  await rare.locator("summary", { hasText: bo.account.personalData }).click();
  const requests = rare.locator("[data-data-requests]");
  await expect(requests).toContainText(bo.account.dataRequests);
  await expect(requests).toContainText(bo.account.dataRequestType.access);
  await expect(requests).toContainText(bo.account.dataRequestStatus.received);

  // The lift (05 RG93, CA55): no reason, no call; one reason, ONE call carrying it, the outcome said.
  const lift = page.getByRole("form", { name: bo.account.suppression });
  const submit = lift.getByRole("button", {
    name: bo.account.suppressionSubmit,
  });
  await expect(submit).toHaveAttribute("aria-disabled", "true");
  await submit.focus();
  await page.keyboard.press("Enter");
  expect(lifts).toEqual([]);
  await lift
    .getByLabel(bo.common.reason)
    .selectOption({ label: bo.account.suppressionReasons.member_request });
  await submit.click();
  await expect(
    lift.getByText(bo.account.suppressionDone(true), { exact: true }),
  ).toBeVisible();
  expect(lifts).toHaveLength(1);
  expect(JSON.parse(lifts[0]?.body ?? "{}")).toEqual({
    reasonCode: "member_request",
  });
  expect(await suppressionFacts(brand.accountId)).toEqual({
    suppressedReason: null,
    consentLines: 1,
  });
  expect(await liftLines(brand.accountId)).toEqual([
    {
      reason_code: "member_request",
      previous_reason: "spam_complaint",
      resync_queued: true,
    },
  ]);
  // the lift writes its own line and reads nothing of the record
  expect(await recordReadLines(brand.accountId)).toEqual([null]);

  // « Événements plus anciens »: one read of the next page per gesture, the button busy while it runs. The first
  // page asked fails (500): the 50 events already read stay, the button is available again, the register holds no
  // read (the answer never reached the API).
  const more = activity.getByRole("button", { name: bo.account.historyMore });
  const pages: { release: () => void; answer: "fail" | "serve" }[] = [];
  const asked: string[] = [];
  const nextPage = new RegExp(
    `/api/v1/bo/accounts/${brand.accountId}\\?historyBefore=`,
  );
  await page.route(nextPage, async (route) => {
    asked.push(new URL(route.request().url()).search);
    const turn = pages[asked.length - 1];
    await new Promise<void>((resolve) => {
      if (turn !== undefined) {
        turn.release = resolve;
      }
    });
    if (turn?.answer === "serve") {
      await route.continue();
    } else {
      await route.fulfill({ status: 500, json: { error: "unavailable" } });
    }
  });
  pages.push(
    { release: () => undefined, answer: "fail" },
    { release: () => undefined, answer: "serve" },
  );
  await more.click();
  await expect(more).toHaveAttribute("aria-busy", "true");
  expect(asked).toHaveLength(1);
  pages[0]?.release();
  await expect(more).not.toHaveAttribute("aria-busy", "true");
  await expect(sentences).toHaveCount(50);
  expect(await recordReadLines(brand.accountId)).toEqual([null]);

  await more.click();
  await expect(more).toHaveAttribute("aria-busy", "true");
  expect(asked).toHaveLength(2);
  expect(asked[1]).toBe(asked[0]);
  pages[1]?.release();
  await expect(sentences).toHaveCount(100);
  await expect(more).not.toHaveAttribute("aria-busy", "true");
  // RG40 (D111): one more line for the page read, carrying the cursor it read from
  const reads = await recordReadLines(brand.accountId);
  expect(reads).toHaveLength(2);
  expect(reads[0]).toBeNull();
  expect(`?historyBefore=${String(reads[1])}`).toBe(asked[0]);
  await page.unroute(nextPage);

  // The approval: the request goes to the double validation, awaiting a second administrator.
  await requests
    .getByRole("button", { name: bo.account.dataRequestApprove })
    .click();
  await page.waitForURL(/\/double-validation\/[0-9a-f-]{36}$/);
  const dualControlId = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  expect(await dualControlFacts(dualControlId)).toEqual({
    state: "pending",
    degraded: false,
    justified: false,
  });
});
