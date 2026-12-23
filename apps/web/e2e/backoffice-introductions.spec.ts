// Queue 8 in the backoffice, the decision screen of one introduction (docs/mvp/11 RG27 to RG37; 13 RG32, RG33; 15 C1,
// C2; 17b §2.5, §3.1, I10; jalons/l4c, line 05, budget L4C-E1), in French only (the backoffice has no English before
// D36): an agent opens an introduction from the list (which takes it in charge and writes ONE line
// `introduction.reviewed`), reads the five blocks in the order of RG32, the texts the brand wrote exactly as written
// (markup shown as text, a hidden bidirectional control kept), the contact written in them pointed at by type and
// position and never repeated; a second agent reads the same introduction, the first one named, with nothing to act
// on; the first gives the hand back, then takes it again and refuses it with a typed reason (line 06): it leaves the list. The brand and the creator are written by the base (their screens are not under
// test); the words are the locale file's, never copies. No amount, no tariff, no commission anywhere (D48, D78).
import { randomInt, randomUUID } from "node:crypto";
import { messages as bo } from "../../backoffice/src/messages/fr";
import { expectNoAxeViolation } from "./support/axe";
import {
  retireInternals,
  runTag,
  seedInternal,
  seedSignup,
} from "./support/backoffice";
import { watchClaimCalls } from "./support/claim-calls";
import { removeIntroductionsOf } from "./support/introductions";
import { expect, test } from "./support/journey";
import { expectNoPrice } from "./support/no-price";
import { BACKOFFICE_ORIGIN } from "./support/servers";
import { withSql } from "./support/verification-cycle";

const R = bo.introductionReview;
const Q = bo.introductionQueue;

const accounts: string[] = [];

test.afterAll(async () => {
  await removeIntroductionsOf(accounts);
  await retireInternals();
});

/** What a brand wrote: markup and a hidden control stay text, a contact stays in it (RG84: it is shown as written). */
const PITCH =
  "Bonjour <b>équipe</b> & merci\nÉcrivez-moi : jean.dupont@exemple.fr\n‮fin‬";

test("L4C-E1, L4C-05, L4C-06, E16.1-T06: an agent opens an introduction, reads its five blocks and the texts as written, a second agent reads it with the first one named, the first gives the hand back, then refuses it with a typed reason and it leaves the list (11 RG32; 13 RG83; 15 C1; 17b §2.5, §3.1)", async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const tag = runTag("in");
  const brandId = await seedSignup({
    tag,
    role: "advertiser",
    countryCode: "FR",
    language: "fr",
    consent: true,
  });
  const creatorId = await seedSignup({
    tag,
    role: "creator",
    countryCode: "FR",
    language: "fr",
    consent: true,
  });
  accounts.push(brandId, creatorId);
  const reference = `MER-2097-${String(randomInt(0, 1_000_000)).padStart(6, "0")}`;
  const introductionId = randomUUID();
  await withSql(async (sql) => {
    await sql`
      insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
      values (${creatorId}, profiles.new_creator_alias(), 'FR')`;
    await sql`
      insert into matching.introductions
        (id, reference, origin, advertiser_account_id, creator_account_id,
         advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at)
      values (${introductionId}, ${reference}, 'brand_contact_request', ${brandId}, ${creatorId},
              'FR', 'FR', 'pending_review', now() + interval '1 day')`;
    await sql`
      insert into matching.interest_submissions
        (introduction_id, submitted_by_account_id, submitted_by_role, kind, pitch, terms_version_id)
      select ${introductionId}, ${brandId}, 'advertiser', 'brand_contact_request', ${PITCH}, t.id
        from identity.terms_in_force('terms_of_service', 'fr') t`;
  });

  const brandName = await withSql(async (sql) => {
    const [row] = await sql<{ name: string }[]>`
      select legal_name as name from profiles.advertiser_profiles where account_id = ${brandId}`;
    return row?.name ?? "";
  });

  // The first agent: the list, then the entry; opening is claiming (one call, never one at the clock).
  await seedInternal(page, "agent", "Alice");
  const calls = watchClaimCalls(page, introductionId);
  await page.goto(`${BACKOFFICE_ORIGIN}/files/mises-en-relation`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    bo.queue.introductions,
  );
  // The measures of the queue stand after the table, not over it.
  const tableTop =
    (await page.getByRole("table").first().boundingBox())?.y ?? -1;
  const measuresTop =
    (
      await page
        .getByRole("region", { name: bo.introductionMeasures.title })
        .boundingBox()
    )?.y ?? -1;
  expect(tableTop).toBeGreaterThan(0);
  expect(measuresTop).toBeGreaterThan(tableTop);
  await page
    .getByRole("link", { name: Q.openEntryOf(brandName, reference) })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    reference,
  );
  await expect(page.locator("[data-decision-facts]")).toContainText(
    /Vous avez pris cette entrée en charge à \d{2} h \d{2}/,
  );
  await expect(page.locator("main")).toContainText(
    /Consultation enregistrée : .+, /,
  );
  expect(calls.actions()).toEqual(["open"]);
  const reviewed = await withSql(async (sql) => {
    const [row] = await sql<{ count: number }[]>`
      select count(*)::int as count from audit.audit_events
       where event_type = 'introduction.reviewed' and subject_id = ${introductionId}`;
    return row?.count ?? 0;
  });
  expect(reviewed).toBe(1);

  // The five blocks, each a named section, in the order of RG32.
  const titles = [
    R.sections.situation,
    R.sections.brand,
    R.sections.creator,
    R.sections.written,
    R.sections.alerts,
  ];
  const tops: number[] = [];
  for (const title of titles) {
    const block = page.getByRole("region", { name: title, exact: true });
    await expect(block).toBeVisible();
    tops.push((await block.boundingBox())?.y ?? -1);
  }
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  expect(new Set(tops).size).toBe(5);

  // The creator in the identified view, marked and written; no contact detail of either party.
  const creator = page.getByRole("region", {
    name: R.sections.creator,
    exact: true,
  });
  await expect(
    creator.getByRole("group", { name: R.creator.identifiedLabel }),
  ).toBeVisible();
  await expect(creator).toContainText(R.creator.hat);

  // What the brand wrote, as written: the markup is text, the control is kept, the contact is in it.
  const pitch = page.locator('[data-written-text="pitch"]');
  await expect(pitch).toHaveAttribute("dir", "auto");
  expect(await pitch.textContent()).toBe(PITCH);
  await expect(pitch.locator("b")).toHaveCount(0);

  // The contact is pointed at by type and position, and never repeated outside the text itself.
  const alerts = page.locator("[data-introduction-alerts] li");
  await expect(alerts).toHaveCount(1);
  await expect(alerts.first()).toContainText(/Coordonnée détectée — type : /);
  await expect(alerts.first().locator("svg")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  expect(await alerts.first().innerText()).not.toContain("jean.dupont");

  const shown = await page.locator("main").innerText();
  expectNoPrice(shown, "introduction decision screen");
  expect(shown).not.toContain("Exporter");
  await expectNoAxeViolation(page, "introduction decision, 1 440", {
    wcag22: true,
  });

  // From 1 024 to 1 280 px the parties fold: the toggle says what it does; at 1 440 px there is none.
  await expect(page.locator("[data-fold-toggle]").first()).toBeHidden();
  await page.setViewportSize({ width: 1024, height: 900 });
  const toggle = page.getByRole("button", {
    name: `${R.accordion.close} ${R.sections.brand}`,
  });
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await toggle.click();
  await expect(
    page.getByRole("button", {
      name: `${R.accordion.open} ${R.sections.brand}`,
    }),
  ).toHaveAttribute("aria-expanded", "false");
  await expect(
    page
      .getByRole("region", { name: R.sections.brand, exact: true })
      .locator("[data-fold-body]"),
  ).toBeHidden();
  // A contact request examines the brand: the creator starts folded; from 1 280 px, nothing is folded.
  await expect(
    page.getByRole("button", {
      name: `${R.accordion.open} ${R.sections.creator}`,
    }),
  ).toHaveAttribute("aria-expanded", "false");
  await expect(
    page
      .getByRole("region", { name: R.sections.creator, exact: true })
      .locator("[data-fold-body]"),
  ).toBeHidden();
  await expectNoAxeViolation(page, "introduction decision, 1 024", {
    wcag22: true,
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(
    page
      .getByRole("region", { name: R.sections.creator, exact: true })
      .locator("[data-fold-body]"),
  ).toBeVisible();

  // A second agent: the whole file to read, the first one named, nothing to act on.
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const other = await context.newPage();
  await seedInternal(other, "agent", "Lou");
  await other.goto(
    `${BACKOFFICE_ORIGIN}/files/mises-en-relation/${introductionId}`,
  );
  await expect(other.locator("[data-decision-facts]")).toContainText(
    /Déjà prise en charge par .*Alice.* depuis \d{2} h \d{2}/,
  );
  await expect(
    other.getByRole("region", { name: R.sections.written, exact: true }),
  ).toBeVisible();
  await expect(
    other.getByRole("button", { name: bo.queueReview.decision.release }),
  ).toHaveCount(0);
  await expect(other.locator("main")).toContainText(
    bo.queueReview.banner.readOnly,
  );
  await context.close();

  // The first agent gives the hand back (‹l›): the entry is free again, the list is where she lands.
  await page
    .getByRole("button", { name: bo.queueReview.decision.release })
    .click();
  await expect(page).toHaveURL(/\/files\/mises-en-relation$/);
  expect(calls.actions()).toEqual(["open", "release"]);

  // L4C-06: she takes it again and refuses it with a typed reason; the message goes to the brand alone, the column
  // says « Valider n'est pas révéler », nothing opens the next entry but her click, and the entry leaves the list.
  const reason = bo.introductionMeasures.reasons.contact_details_in_text ?? "";
  await page
    .getByRole("link", { name: Q.openEntryOf(brandName, reference) })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    reference,
  );
  await expect(page.locator("main")).toContainText(
    R.decision.validateNotReveal,
  );
  await expect(
    page.getByRole("button", { name: R.decision.approve, exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: R.decision.reject, exact: true })
    .click();
  await page.getByRole("radio", { name: reason, exact: true }).check();
  await expect(page.locator("[data-member-sentence]")).toContainText(
    R.decision.messageTo.brand,
  );
  await expect(page.locator("[data-member-sentence]")).toContainText(
    R.decision.correctable.brand,
  );
  await page
    .getByRole("button", { name: R.decision.reasonConfirm, exact: true })
    .click();
  await expect(page.locator("[data-decision-done]")).toContainText(
    R.decision.done.rejected(reason),
  );
  await expect(page).toHaveURL(
    new RegExp(`/files/mises-en-relation/${introductionId}$`),
  );
  const decided = await withSql(async (sql) => {
    const [row] = await sql<{ status: string; reason: string | null }[]>`
      select status, rejection_reason_code as reason from matching.introductions
       where id = ${introductionId}`;
    return row;
  });
  expect(decided).toEqual({
    status: "rejected",
    reason: "contact_details_in_text",
  });
  await page.getByRole("link", { name: bo.claimedReview.done.back }).click();
  await expect(page).toHaveURL(/\/files\/mises-en-relation$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    bo.queue.introductions,
  );
  await expect(
    page.getByRole("link", { name: Q.openEntryOf(brandName, reference) }),
  ).toHaveCount(0);
});
