// The record of a creator account in the backoffice (docs/mvp/07 RG71, RG4, RG88; 15 RG40; 17b §3.6 blocks 2 to
// 4; jalons/l2g, commit 17), in French only (the backoffice has no English before D36): an agent opens the record
// and reads the networks with their exact figures, their date and their source, the line added since the last
// validation said in words, the rates that say none was entered (D78), and the portfolio as counts with the way to
// its queue narrowed to the profile. One creator, one seed and one test, to keep the added time short. The texts are
// the locale files', never copies. No amount, rate or price anywhere (D48, D78).
// RUK-03 (E06.2-T01, T02, T05; RUK-T2, RUK-T4; proto-bo-fiche-compte.html, state `createur`; jalons/ruk/
// modele-secu.md §3): the head names the legal name marked ▮, the public alias under it, and the logged read in the
// identified line; the networks stand in the identified view (C62); the portfolio draws no visual until the gesture,
// then reads each visual once (one `GET …/visuals/:id?context=account_record` per gesture and per visual, never twice).
// Replaced assertions: the heading « Tarifs » becomes the fact « Tarifs » of « Profil » (E06.2-S06), the line
// « 2 visuels déposés · 1 en attente de modération » the count of « Portfolio » (E06.2-S09), and the link « Voir ces
// visuels dans la file de modération » the link « Voir les {n} visuels » to the same queue (E06.2-S10).
// RUK-03b (E06-Q05, EC-RUK-03-1; modele-secu.md S3, S4): « Voir le profil anonyme » opens the layer A in a tab of its
// own, fed by the record that stays open: the visual the agent drew is drawn; the tab reads neither the record nor a
// visual (zero logged read), and shows no legal name, handle nor exact figure.
import type { Locator } from "@playwright/test";
import { messages as bo } from "../../backoffice/src/messages/fr";
import { seedMember } from "./support/account";
import { expectNoAxeViolation } from "./support/axe";
import { retireInternals, seedInternal } from "./support/backoffice";
import {
  approveVisualsAsAgent,
  depositVisuals,
  seedRecordOfCreator,
} from "./support/creator-portfolio";
import { expect, test } from "./support/journey";
import { BACKOFFICE_ORIGIN } from "./support/servers";
import { expectWithinWorkZone } from "./support/work-zone";
import { withSql } from "./support/verification-cycle";

test.afterAll(async () => {
  await retireInternals();
});

const C = bo.accountCreator;
const A = bo.anonymousProfile;
const VISUAL_READ =
  /\/api\/v1\/bo\/creators\/[0-9a-f-]{36}\/visuals\/[0-9a-f-]{36}\?context=account_record$/;

test("E06.2-T01 T02 T05 E06.2-CA01 E06.2-CA02 E06.2-CA03 E06.2-CA04 E06.2-CA05 E06.2-CA07 E06.2-CA08 E06.2-CA09 RUK-T4: an agent opens the record of a creator, reads the legal name and the alias in the head, the exact figures of each network with their date and source in the identified view, the line awaiting validation said in words, the rates, the portfolio as counts leading to its queue, and reads a visual only at the gesture, once (07 RG71, RG4, RG88; 17b §3.6; RU-42)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { accountId } = await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  // one visual deposited through the door of the member, so that its bytes are stored and can be read (the rows the
  // seed below adds without bytes are counted, never listed)
  await depositVisuals(page, 1);
  const agent = await seedInternal(page, "agent", "Lou");
  await approveVisualsAsAgent(accountId, agent.accountId, "Bol d'automne");
  await seedRecordOfCreator(accountId, agent.accountId);
  await withSql(async (sql) => {
    await sql`
      insert into profiles.creator_identities (account_id, legal_first_name, legal_last_name)
      values (${accountId}, 'Léa', 'Vandamme')
      on conflict (account_id) do update
         set legal_first_name = excluded.legal_first_name, legal_last_name = excluded.legal_last_name`;
  });

  const visualReads: string[] = [];
  const recordReads: string[] = [];
  page.context().on("request", (request) => {
    if (VISUAL_READ.test(request.url())) {
      visualReads.push(request.url());
    }
    const url = new URL(request.url());
    if (
      request.method() === "GET" &&
      url.pathname === `/api/v1/bo/accounts/${accountId}`
    ) {
      recordReads.push(url.search);
    }
  });
  await page.goto(`${BACKOFFICE_ORIGIN}/inscrits/${accountId}`);

  // E06.2-T01: the legal name and its mark said in words, the role, the alias, the identified logged read
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toContainText("Léa Vandamme");
  await expect(heading).toContainText(C.legalMarkLabel);
  await expect(heading).toContainText(bo.roles.creator);
  await expect(page.locator("main header")).toContainText(C.aliasLabel);
  await expect(page.getByText(C.journaled, { exact: true })).toBeVisible();
  const networksTitle = page.getByRole("heading", {
    level: 2,
    name: new RegExp(`^${C.networksTitle}`),
  });
  await expect(networksTitle).toBeVisible();
  // RUKU-4: the mark of the title « Réseaux et audience » has the colour of the mark of the h1
  const markOf = (heading: Locator) =>
    heading
      .locator('[aria-hidden="true"]', { hasText: "▮" })
      .first()
      .evaluate((node) => getComputedStyle(node).color);
  expect(await markOf(networksTitle)).toBe(await markOf(heading));

  // Block 2: exact figures (never a band), the date of the measure and the source, one row per line, in C62
  // SAI-06: the social block carries its own identified frame: the networks and audience one is the first
  const identified = page
    .getByRole("group", { name: C.identifiedLabel })
    .first();
  await expect(identified).toContainText(C.networksHat);
  const table = identified.getByRole("region", {
    name: C.tableLabel,
    exact: true,
  });
  // E06.2-CA02: the hat of the identified view comes first, above every exact figure, and the head says that the
  // consultation is logged
  const hat = identified.getByText(C.networksHat);
  expect((await hat.boundingBox())?.y ?? Infinity).toBeLessThan(
    (await table.boundingBox())?.y ?? 0,
  );
  await expect(page.getByText(C.journaled, { exact: true })).toContainText(
    /consultation enregistrée/,
  );
  const rows = table.locator("tbody tr[data-creator-network]");
  await expect(rows).toHaveCount(2);
  const main = rows.nth(0);
  await expect(main).toContainText("Instagram");
  await expect(main).toContainText(C.primary);
  await expect(main).toContainText(/48\s210/);
  await expect(main).toContainText("3,5 %");
  await expect(main).toContainText("21/08");
  await expect(main).toContainText(C.sources.declared ?? "");
  await expect(main).not.toContainText(C.unlisted);
  // the line added since: said in words, and the figures it never had are said, never a zero or a band
  const added = rows.nth(1);
  await expect(added).toContainText("TikTok");
  await expect(added).toContainText(C.unlisted);
  await expect(added).toContainText(/3\s200/);
  await expect(added).toContainText(bo.queueReview.unset);

  // E06.2-T02 « Profil »: no rate was entered (D78)
  const profile = page.locator('[data-record-section="profile"]');
  await expect(
    profile.getByRole("term").filter({ hasText: C.ratesTitle }),
  ).toHaveCount(1);
  await expect(profile.getByText(C.rates, { exact: true })).toBeVisible();
  // E06.2-CA03: no price, no commission, no currency anywhere on the record (D48, D78)
  await expect(page.locator("main")).not.toContainText(
    /€|\$|£|\b(?:EUR|USD|GBP)\b|commission/i,
  );

  // Block 4: counts, and the queue narrowed to the profile
  const portfolio = page.locator('[data-record-section="portfolio"]');
  await expect(portfolio).toContainText(
    C.portfolioLine(C.portfolioCount(3), C.portfolioPending(1)),
  );
  await expect(
    page.getByRole("link", { name: C.openVisuals(3) }),
  ).toHaveAttribute("href", `/files/visuels?account=${accountId}`);

  // E06.2-CA07: an agent sees the role change as a gesture reserved to an administrator, with no form
  // (the administrator's path to the double validation: backoffice.spec.ts, PD1 to PD7)
  const roleFold = page.locator('[data-rare-gesture="role"]');
  await roleFold.locator("summary").click();
  await expect(
    roleFold.getByRole("button", { name: bo.account.adminReserved }),
  ).toHaveAttribute("aria-disabled", "true");
  await expect(
    page.getByRole("form", { name: bo.account.roleChange }),
  ).toHaveCount(0);
  // E06.2-CA08: neither a rate, a price nor a message in the entries, the activity or the properties
  for (const zone of [
    page.getByRole("region", { name: bo.accountRecord.todo.title }),
    page.getByRole("region", { name: bo.accountRecord.activity.title }),
    page.getByRole("region", { name: bo.accountRecord.account.title }),
  ]) {
    await expect(zone).not.toContainText(/tarif|prix|€|message/i);
  }
  // RUK-T4 (RU-42): no visual is read nor drawn at the opening
  await expect(page.locator("main img")).toHaveCount(0);
  const gestures = portfolio.getByRole("button", { name: /^Voir le visuel/ });
  await expect(gestures).toHaveCount(1);
  expect(visualReads).toEqual([]);
  // E06.2-CA09: axe finds nothing at 1 440, the mark ▮ is said in words and the main network in words (1 024 and
  // below: RUKT-6)
  await expectNoAxeViolation(page, "creator account record, 1 440", {
    wcag22: true,
  });
  // RUKU-1: no second gutter; no table under a scroll of its own, at 1 440 and 1 280
  await expectWithinWorkZone(page, { crumb: true });

  // the gesture reads the visual it names, once, even when the agent clicks twice, and draws it
  await gestures.dblclick();
  await expect(
    portfolio.locator('[data-creator-visual="ready"] img'),
  ).toHaveCount(1);
  await expect(gestures).toHaveCount(0);
  expect(visualReads).toHaveLength(1);

  // RUK-03b: the anonymous profile, in a tab of its own, answered by the record without a read
  const link = page.getByRole("link", { name: new RegExp(A.link) });
  const address = `/inscrits/${accountId}?apercu=profil-anonyme`;
  await expect(link).toHaveAttribute("href", address);
  await expect(link).toHaveAttribute("target", "_blank");
  const tab = await page.context().newPage();
  const tabCalls: string[] = [];
  tab.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/")) {
      tabCalls.push(url.pathname);
    }
  });
  await tab.goto(`${BACKOFFICE_ORIGIN}${address}`);
  await expect(tab.getByText(A.bannerTitle)).toBeVisible();
  await expect(tab.getByRole("heading", { level: 1 })).toHaveText(/^Profil /);
  await expect(
    tab.getByRole("heading", { level: 2, name: A.sections.networks }),
  ).toBeVisible();
  const frames = tab.getByRole("list", { name: A.visualsLabel });
  await expect(
    frames.locator('[data-anonymous-visual="held"] img'),
  ).toHaveCount(1);
  const body = tab.locator('[data-anonymous-profile="ready"]');
  await expect(body).not.toContainText("Vandamme");
  await expect(body).not.toContainText("@");
  await expect(body).not.toContainText(/48\s210/);
  await expectNoAxeViolation(tab, "anonymous profile of a creator, 1 440", {
    wcag22: true,
  });
  await tab.close();
  expect(visualReads).toHaveLength(1);
  expect(recordReads).toEqual([""]);
  expect(
    tabCalls.filter(
      (path) => !/^\/api\/v1\/bo\/(me|queues\/overview|documents)$/.test(path),
    ),
  ).toEqual([]);
});
