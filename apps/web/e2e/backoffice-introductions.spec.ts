// Queue 8 in the backoffice, the decision screen of one introduction (docs/mvp/11 RG27 to RG37; 13 RG29, RG32, RG33,
// RG45; 15 C1, C2; 17b §2.5, §3.1, I10; 18 TM3.1, TM3.6; archives/jalons/l4c, lines 05 to 07, budget L4C-E1), in French only
// (the backoffice has no English before D36): the brand files a contact request; an agent opens it from the list
// (which takes it in charge and writes ONE line `introduction.reviewed`), reads the five blocks in the order of RG32,
// the texts the brand wrote exactly as written (markup shown as text, a hidden bidirectional control kept), the contact
// written in them pointed at by type and position and never repeated, and the delay in clear; a second agent opens the
// same entry: « déjà prise en charge par ⟨nom⟩ », the delay too, nothing to act on; the first gives the hand back, takes
// it again and refuses it with a typed reason (line 06): it leaves the list. Then the brand reads the refusal and its
// neutral message in « Demandes », and the creator, the party aimed at, has nothing: not a row, not a page, an
// identifier answered as one that is nobody's (RG45, C(18)). The brand and the creator are members signed in by the
// base (their sign-up is not under test), their screens are the ones read; the words are the locale files', never
// copies. No amount, no tariff, no commission anywhere (D48, D78).
import { randomUUID, randomInt } from "node:crypto";
import frIntroductions from "@/locales/fr/introductions.json" with { type: "json" };
import { messages as bo } from "../../backoffice/src/messages/fr";
import { seedMember } from "./support/account";
import { expectNoAxeViolation } from "./support/axe";
import { retireInternals, seedInternal } from "./support/backoffice";
import { removeOwnCampaigns } from "./support/campaign-cleanup";
import { watchClaimCalls } from "./support/claim-calls";
import { removeOwnSelections, signedInBrand } from "./support/creator-search";
import { removeIntroductionsOf } from "./support/introductions";
import { expect, open, test } from "./support/journey";
import { expectNoPrice } from "./support/no-price";
import { BACKOFFICE_ORIGIN, WEB_ORIGIN } from "./support/servers";
import { withSql } from "./support/verification-cycle";

const R = bo.introductionReview;
const Q = bo.introductionQueue;

const accounts: string[] = [];

test.afterAll(async () => {
  await removeIntroductionsOf(accounts);
  await removeOwnSelections();
  await removeOwnCampaigns();
  await retireInternals();
});

/** What a brand wrote: markup and a hidden control stay text, a contact stays in it (RG84: it is shown as written). */
const PITCH =
  "Bonjour <b>équipe</b> & merci, nous préparons un lancement de produit cet automne et cherchons une voix crédible pour le présenter.\nÉcrivez-moi : jean.dupont@exemple.fr\n‮fin‬";

test("L4C-E1, L4C-05, L4C-06, L4C-07, E16.1-T06: two agents open one entry, the first takes it and the second reads « déjà prise en charge par » with the delay, the first refuses with a typed reason, the brand reads the refusal and its neutral message, the creator has nothing (11 RG32; 13 RG29, RG45; 15 C1; 17b §2.5, §3.1; 18 TM3.1, TM3.6)", async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  // The two members, each in a context of its own (their cookies are not the agents'): the brand with a published
  // profile, the creator with the storefront the sign-up writes.
  const brandContext = await browser.newContext({
    baseURL: WEB_ORIGIN,
    viewport: { width: 1280, height: 900 },
  });
  const creatorContext = await browser.newContext({
    baseURL: WEB_ORIGIN,
    viewport: { width: 1280, height: 900 },
  });
  const brandPage = await brandContext.newPage();
  const creatorPage = await creatorContext.newPage();
  const { accountId: brandId } = await signedInBrand(brandPage, "fr");
  const { accountId: creatorId } = await seedMember(creatorPage, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  accounts.push(brandId, creatorId);
  const reference = `MER-2097-${String(randomInt(0, 1_000_000)).padStart(6, "0")}`;
  const introductionId = randomUUID();
  await withSql(async (sql) => {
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
        from identity.terms_versions t
       where t.document_kind = 'terms_of_service' and t.locale = 'fr'
         and t.effective_to is null and t.effective_from <= now()`;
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
  // The measures of the queue stand after its table, not over it (the measures hold tables of their own: the
  // entries' table is named, or the first one found may be a table of the measures, read before the list arrives).
  const tableTop =
    (await page.getByRole("table", { name: Q.tableLabel }).boundingBox())?.y ??
    -1;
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
  // The delay is written in clear (13 RG31; TM3.5): the word of the line, then the instant.
  const due = bo.queueReview.head.due("").trim();
  await expect(page.locator("[data-decision-facts]")).toContainText(due);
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
  await expect(other.locator("[data-decision-facts]")).toContainText(due);
  await expect(
    other.getByRole("region", { name: R.sections.written, exact: true }),
  ).toBeVisible();
  for (const label of [R.decision.approve, R.decision.reject]) {
    await expect(
      other.getByRole("button", { name: label, exact: true }),
    ).toHaveCount(0);
  }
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

  // L4C-07: the brand, the author, reads the refusal and its typed message; the agent is not named in it.
  const fr = frIntroductions.requests;
  await open(brandPage, "/fr/mises-en-relation/demandes");
  const request = brandPage.locator(`[data-request-id="${introductionId}"]`);
  await expect(request).toHaveAttribute("data-request", "refused");
  await expect(request.locator("[data-request-badge]")).toHaveText(
    fr.badge.refused,
  );
  await expect(request.locator("[data-request-state]")).toHaveText(
    fr.state.refused.replace("{reason}", fr.reason.contact_details_in_text),
  );
  const brandRead = await brandPage.locator("main").innerText();
  expect(brandRead).not.toContain("Alice");
  expectNoPrice(brandRead, "requests, refused, fr, 1280");

  // The creator, the party aimed at, has nothing (C(18)): the brand's page is not its own (it is sent home), its
  // applications hold no line of it, and the identifier is answered as one that is nobody's, same status, same body.
  await open(creatorPage, "/fr/mises-en-relation/demandes");
  await expect(creatorPage).not.toHaveURL(/mises-en-relation\/demandes/);
  await expect(creatorPage.locator("[data-request-id]")).toHaveCount(0);
  await open(creatorPage, "/fr/candidatures");
  await expect(creatorPage.locator("[data-application-id]")).toHaveCount(0);
  const creatorRead = await creatorPage.locator("main").innerText();
  for (const trace of [
    reference,
    introductionId,
    fr.reason.contact_details_in_text,
  ]) {
    expect(creatorRead).not.toContain(trace);
  }
  const list = await creatorPage.request.get("/api/v1/me/introductions");
  expect(list.status()).toBe(200);
  expect(await list.text()).not.toContain(introductionId);
  const answer = async (id: string) => {
    const response = await creatorPage.request.get(
      `/api/v1/me/introductions/${id}`,
    );
    return {
      status: response.status(),
      body: (await response.text()).replace(
        /"requestId":"[^"]*"/,
        '"requestId":"-"',
      ),
    };
  };
  const unknown = await answer(randomUUID());
  expect(unknown.status).toBe(404);
  expect(await answer(introductionId)).toEqual(unknown);

  await brandContext.close();
  await creatorContext.close();
});
