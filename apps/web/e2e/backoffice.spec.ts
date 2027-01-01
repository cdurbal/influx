// The backoffice v0 in a real browser (J8 commit 10; docs/mvp/05 CA56 to CA63; 03 §1.3 PD1 to
// PD7; 15 RG107; 05 RG116 to RG120; 17b §3.11 to §3.13): the list of the day, the cause in clear,
// the unit and batch replays, the absence of replay for a normal case, two agents on one line,
// the alert of a refused key, the refusals of an agent, the degraded dual control of a single admin
// (its target named, J8S-2, and its line in the weekly review of the home, J8S-1), the invitation
// that makes its author the responsible salesperson, and the exact search and the period filters
// (J8T-7), the term never in the address bar (J8S-7). The rules are apps/api's and the database's
// (T14 files, t8-dual-control-service); here, what only the screens show. J8T-4 (J9 commit 10):
// axe-core, WCAG 2.1 AA, on the list, the record, the Apollo settings with excluded countries
// (0141), the dual control (peer and degraded), the invitations and the "Santé technique" screen.
// CA59 at 250 lines is beyond one page (50 rows at most, 15 RG34): the cap of 200 is t14-backoffice-
// actions-route's; here the batch replay of a selection and its counted report.
// The people are seeded with a session proven by TOTP now (support/backoffice.ts): R holds, no
// password is typed. Serial: the degraded dual control deactivates the other admins for a while, so
// this file never runs beside another that needs an admin (J8T-8; playwright.config.ts).
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Browser, Locator, Page } from "@playwright/test";
import { messages } from "../../backoffice/src/messages/fr";
import { expectNoAxeViolation } from "./support/axe";
import { refuseWrite } from "./support/refused-write";
import {
  apolloSetting,
  attributionOf,
  closedLine,
  dateBackAttempts,
  dualControlFacts,
  linesOf,
  onlyAdmin,
  pastTheDelay,
  refusedKeyLines,
  registerLinesBy,
  removeQueueLines,
  restoreAdmins,
  restoreApolloSetting,
  retireInternals,
  runTag,
  seededAddress,
  seedColleague,
  seedInternal,
  seedSignup,
} from "./support/backoffice";
import { watchClaimCalls } from "./support/claim-calls";
import {
  AUTH_LABELS,
  expect,
  mailboxAddress,
  open,
  signUpAsCreator,
  test,
} from "./support/journey";
import { focusedElement } from "./support/focus";
import {
  reviewEntryFacts,
  seedReviewEntry,
  withdrawReviewEntries,
} from "./support/review-queue";
import {
  brandGreen,
  computed,
  displayFamily,
  drawnRatio,
  expectGreenGlow,
  expectHeadingTracking,
  expectKeoTypefaces,
  expectNoGlow,
  expectSoftGlow,
  expectStill,
  expectWholeGlow,
  expectZoomAndPress,
  firstFamily,
  glowFacts,
  glowProbe,
  hovered,
  luminance,
  rgbaOf,
  sameColor,
  settled,
  sidewaysFacts,
  tokenColor,
  visibleShadows,
} from "./support/rendering";
import { BACKOFFICE_ORIGIN } from "./support/servers";
import { withSql } from "./support/verification-cycle";
import {
  BREAKPOINTS,
  expectWithinWorkZone,
  LG,
  pageScrollsSideways,
} from "./support/work-zone";

const m = messages;

test.describe.configure({ mode: "serial" });
test.use({ viewport: { width: 1440, height: 900 } });

/** L3G-E2: the thresholds of the critical mass before the journey that changes them, put back afterwards. */
let originalThresholds: unknown = null;

test.afterAll(async () => {
  if (originalThresholds !== null) {
    const value = originalThresholds;
    await withSql(
      (sql) => sql`
        update search.search_settings
           set value = ${sql.json(value as never)}
         where key = 'critical_mass_thresholds'`,
    );
  }
  await restoreAdmins();
  await removeQueueLines();
  await withdrawReviewEntries();
  await retireInternals();
});

const regionNames = new Intl.DisplayNames(["fr-FR"], { type: "region" });

function country(code: string): string {
  return regionNames.of(code) ?? code;
}

function bo(path: string): string {
  return `${BACKOFFICE_ORIGIN}${path}`;
}

/** A second person on the backoffice: their own browser context, their own session. */
async function otherBrowser(browser: Browser): Promise<Page> {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  return context.newPage();
}

function accountRows(page: Page) {
  return page
    .getByRole("table", { name: m.accounts.title })
    .locator("tbody")
    .getByRole("row");
}

/**
 * Types a term in the search of the list and sends it with Enter (RG98; J8S-7: never in the URL); « Chercher » is read
 * out and reached by the keyboard, drawn only when focused (E16-Q07).
 */
async function searchList(page: Page, term: string): Promise<void> {
  const field = page.getByLabel(m.accounts.search, { exact: true });
  await field.fill(term);
  await field.press("Enter");
}

/** The line over the table: its count, its order and what the search was (E16.2-S06). */
function countLine(page: Page) {
  return page.locator("[data-accounts-count]");
}

/** The list filtered by a partial search on the tag of the seeded addresses (RG98). */
async function openList(page: Page, tag: string): Promise<void> {
  await page.goto(bo("/inscrits"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    m.accounts.title,
  );
  await searchList(page, tag);
  await expect(countLine(page)).toContainText(m.accounts.searchJournaled);
  expect(page.url()).not.toContain(tag);
}

const FAILURES_PATH = "/files/echecs-synchronisation";

/** The lines of the failures (E21.1), one by account and destination. */
function failureRows(page: Page) {
  return page
    .getByRole("table", { name: m.syncFailures.failuresTable })
    .locator("tbody")
    .getByRole("row");
}

/** The line of one account, and of one destination when it is named, in a table of the queue. */
function lineOf(
  rows: Locator,
  account: string,
  destination?: "brevo" | "apollo",
): Locator {
  const page = rows.page();
  const own = rows.filter({
    has: page.locator(`a[href="/inscrits/${account}"]`),
  });
  return destination === undefined
    ? own
    : own.filter({
        has: page.getByRole("cell", {
          name: m.destinations[destination],
          exact: true,
        }),
      });
}

/** The period of the sign-up, typed as the language writes it in the dialog of its pill, then applied (C47). */
async function applyPeriod(
  page: Page,
  period: { from: string | null; to: string | null },
): Promise<void> {
  const typed = (day: string | null) =>
    day === null ? "" : day.split("-").reverse().join("/");
  await page
    .getByRole("button", { name: new RegExp(`^${m.accounts.period}`) })
    .click();
  const dialog = page.getByRole("dialog", { name: m.accounts.period });
  await dialog
    .getByLabel(m.queueList.periodFrom, { exact: true })
    .fill(typed(period.from));
  await dialog
    .getByLabel(m.queueList.periodTo, { exact: true })
    .fill(typed(period.to));
  await dialog.getByRole("button", { name: m.queueList.periodApply }).click();
}

/** A local calendar day "YYYY-MM-DD", `daysAgo` days before today (the browser's zone is ours). */
function localDay(daysAgo: number): string {
  const day = new Date();
  day.setDate(day.getDate() - daysAgo);
  const month = String(day.getMonth() + 1).padStart(2, "0");
  return `${day.getFullYear()}-${month}-${String(day.getDate()).padStart(2, "0")}`;
}

test("CA56, E16.2-T01, RUJ-T6, E16.2-CA01, E16.2-CA06: ten sign-ups of the day, each with role, status, country, language, consent, Brevo and Apollo in the eight columns of the mockup, no address, no export", async ({
  page,
}) => {
  const tag = runTag("ca56");
  const seeded: {
    role: "advertiser" | "creator";
    countryCode: string;
    language: "fr" | "en";
    consent: boolean;
  }[] = [];
  for (let index = 0; index < 10; index += 1) {
    const spec = {
      role: index % 2 === 0 ? ("creator" as const) : ("advertiser" as const),
      countryCode: ["FR", "BE", "DE", "ES", "IT"][index % 5] ?? "FR",
      language: index % 3 === 0 ? ("en" as const) : ("fr" as const),
      consent: index % 4 !== 0,
    };
    seeded.push(spec);
    await seedSignup({ tag, ...spec });
  }
  await seedInternal(page, "agent", "Camille");

  await openList(page, tag);
  const rows = accountRows(page);
  await expect(rows).toHaveCount(10);
  // RG97, D93: no address in the list, not even the tag of the seeded ones or a masked one, and no term shown again.
  const table = page.getByRole("table", { name: m.accounts.title });
  await expect(table.getByRole("columnheader")).toHaveText([
    m.accounts.columns.member,
    m.accounts.columns.role,
    m.accounts.columns.place,
    m.accounts.columns.consent,
    m.accounts.columns.brevo,
    m.accounts.columns.apollo,
    m.accounts.columns.owner,
    m.accounts.columns.createdAt,
  ]);
  await expect(table).not.toContainText("@");
  await expect(table).not.toContainText("***");
  await expect(page.locator("main")).not.toContainText(tag);
  // Newest first: the last seeded is the first row; found by an address, none of them is named (S-2).
  for (const [index, spec] of [...seeded].reverse().entries()) {
    const cells = rows.nth(index).getByRole("cell");
    await expect(cells.nth(0)).toHaveText(m.accounts.openRecord);
    await expect(cells.nth(1)).toHaveText(
      `${m.roles[spec.role]} · ${m.declaredStatus[spec.role === "advertiser" ? "business" : "individual"].toLowerCase()}`,
    );
    await expect(cells.nth(2)).toHaveText(
      `${country(spec.countryCode)} · ${m.languages[spec.language]}`,
    );
    await expect(cells.nth(3)).toHaveText(
      spec.consent ? m.accounts.consentGranted : m.accounts.consentWithdrawn,
    );
    // the state is written; its cause is the record's, and the view of the failures'
    for (const column of [4, 5]) {
      await expect(cells.nth(column)).toHaveText(m.syncState.not_attempted);
    }
  }
  // RG106: no export, said on the screen with the opening of a record journaled, no gesture for it.
  await expect(page.locator("main")).toContainText(m.accounts.lead);
  await expect(page.getByRole("button", { name: /export/i })).toHaveCount(0);
});

test("CA57 to CA60, E06.1-CA12, E16.2-T02, E16.2-CA08, E21.1-T01, E21.1-T02, E21.1-CA01, E21.1-CA02, E21.1-CA03 to CA06, RUK-T3, RUK-T7: in the queue of the failures, the cause in clear, a unit replay, a batch replay that the API may refuse without losing the reason or the selection; a normal case apart, with no box and no replay; none in the list", async ({
  page,
}) => {
  const tag = runTag("lot");
  const unit = await seedSignup({
    tag,
    role: "creator",
    countryCode: "FR",
    language: "fr",
    consent: true,
  });
  await closedLine(unit, "brevo_contact", {
    status: "failed",
    errorCode: "brevo.unavailable",
  });
  const first = await seedSignup({
    tag,
    role: "advertiser",
    countryCode: "BE",
    language: "fr",
    consent: true,
  });
  await closedLine(first, "brevo_contact", {
    status: "failed",
    errorCode: "brevo.rejected",
  });
  await closedLine(first, "apollo_contact", {
    status: "failed",
    errorCode: "apollo.rate_limited",
  });
  const second = await seedSignup({
    tag,
    role: "advertiser",
    countryCode: "DE",
    language: "en",
    consent: true,
  });
  await closedLine(second, "apollo_contact", {
    status: "failed",
    errorCode: "apollo.unreachable",
  });
  const normal = await seedSignup({
    tag,
    role: "creator",
    countryCode: "ES",
    language: "fr",
    consent: false,
  });
  await closedLine(normal, "brevo_contact", {
    status: "skipped",
    skipReason: "no_consent",
  });
  const agent = await seedInternal(page, "agent", "Sacha");

  // CA60: the ordinary list has no box and no replay, whatever the line; a normal case says its short cause.
  await openList(page, tag);
  const listed = accountRows(page);
  await expect(listed).toHaveCount(4);
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await expect(page.getByText(m.replay.selection(0, 200))).toHaveCount(0);
  await expect(listed.filter({ hasText: country("ES") })).toContainText(
    m.accounts.skippedCauses.no_consent,
  );
  await expect(listed.filter({ hasText: country("FR") })).toContainText(
    m.syncState.failed,
  );
  // the cause of a failure is the view of the failures' and the record's, not the list's
  await expect(listed.filter({ hasText: country("FR") })).not.toContainText(
    m.syncCause.service_unavailable,
  );

  // The address of the failures filtered in the list leads to their queue (RUK F0 1), under Files for an agent, who
  // sees no action to confirm (RUK-T7).
  await dateBackAttempts([unit, first, second]);
  await page.goto(bo("/inscrits?syncState=failed"));
  await expect(page).toHaveURL(bo(FAILURES_PATH));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    m.syncFailures.title,
  );
  await expect(page.locator("[aria-current=page]")).toHaveText(
    new RegExp(`^${m.nav.syncFailures}`),
  );
  await expect(page.getByRole("link", { name: m.nav.dualControl })).toHaveCount(
    0,
  );

  // CA57: in the queue, the cause in French, never the raw code; a normal case is not there.
  const rows = failureRows(page);
  const unitRow = lineOf(rows, unit, "brevo");
  await expect(unitRow).toContainText(m.syncCause.service_unavailable);
  await expect(lineOf(rows, first)).toHaveCount(2);
  await expect(lineOf(rows, second)).toHaveCount(1);
  await expect(lineOf(rows, normal)).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("brevo.");
  await expect(page.locator("main")).not.toContainText("unavailable");
  await expect(page.getByRole("button", { name: /export/i })).toHaveCount(0);
  await expectNoAxeViolation(page, "échecs de synchronisation", {
    wcag22: true,
  });

  // E21.1-CA02: the summary says what is served and invents nothing; the age of the oldest not served is left out, and a
  // summary not read leaves no figure, neither in the head nor on the views.
  let summaryAnswer: "served" | "no-oldest" | "refused" = "no-oldest";
  await page.route("**/api/v1/bo/sync-failures/search", async (route) => {
    if (summaryAnswer === "refused") {
      return route.fulfill({ status: 503, json: {} });
    }
    const response = await route.fetch();
    const json = (await response.json()) as {
      summary: { oldestAt: string | null };
    };
    if (summaryAnswer === "no-oldest") {
      json.summary.oldestAt = null;
    }
    return route.fulfill({ response, json });
  });
  await page.reload();
  await expect(page.getByText(/ à traiter/)).toBeVisible();
  await expect(page.getByText(/plus ancien/)).toHaveCount(0);
  summaryAnswer = "refused";
  await page.reload();
  await expect(page.getByText(m.syncFailures.error)).toBeVisible();
  await expect(page.getByText(/ à traiter/)).toHaveCount(0);
  await expect(page.getByText(/plus ancien/)).toHaveCount(0);
  summaryAnswer = "served";
  await page.reload();
  await expect(page.getByText(/plus ancien/)).toBeVisible();

  // A change of filter empties the selection.
  await lineOf(rows, first, "apollo").getByRole("checkbox").check();
  await expect(page.getByText(m.replay.selection(1, 200))).toBeVisible();
  await page
    .getByRole("combobox", { name: m.syncFailures.destination })
    .selectOption("apollo");
  await expect(page.getByText(m.replay.selection(0, 200))).toBeVisible();
  await expect(lineOf(rows, unit)).toHaveCount(0);
  await page
    .getByRole("combobox", { name: m.syncFailures.destination })
    .selectOption("");

  // CA59: a selection replayed in one batch, summed up before, counted after.
  await lineOf(rows, first, "brevo").getByRole("checkbox").check();
  await lineOf(rows, first, "apollo").getByRole("checkbox").check();
  await lineOf(rows, second).getByRole("checkbox").check();
  await expect(page.getByText(m.replay.selection(3, 200))).toBeVisible();
  await page.getByRole("button", { name: m.replay.open(3) }).click();
  const panel = page.getByRole("region", { name: m.replay.title });
  await expect(panel).toContainText(m.replay.preview(3, 2));
  await panel
    .getByLabel(m.common.reason)
    .selectOption({ label: m.replay.reasons.provider_recovered });
  // E21.1-CA05, RUK-T3 (15 RG116): the API refuses the batch (400); it is said in the panel, which stays open on its
  // summary and its reason, the selection is still of three lines, and the same gesture goes through once lifted.
  const refusedReplay = await refuseWrite(page, "**/api/v1/bo/leads/replays", {
    status: 400,
    code: "validation_failed",
    issue: "items",
  });
  await panel.getByRole("button", { name: m.replay.confirm }).click();
  await expect(
    panel.getByRole("alert").filter({ hasText: m.failure.validation }),
  ).toBeVisible();
  expect(refusedReplay.sent).toHaveLength(1);
  expect(JSON.parse(refusedReplay.sent[0] ?? "{}")).toMatchObject({
    reasonCode: "provider_recovered",
  });
  await expect(panel).toContainText(m.replay.preview(3, 2));
  await expect(panel.getByLabel(m.common.reason)).toHaveValue(
    "provider_recovered",
  );
  await expect(page.getByText(m.replay.selection(3, 200))).toBeVisible();
  await refusedReplay.lift();
  await panel.getByRole("button", { name: m.replay.confirm }).click();
  await expect(panel.getByRole("status")).toHaveText(m.replay.report(3, 0, 0));
  await expect(panel.getByRole("listitem")).toHaveCount(3);
  await panel.getByRole("button", { name: m.replay.close }).click();
  await expect(lineOf(rows, first)).toHaveCount(0);
  await expect(page.getByText(m.replay.selection(0, 200))).toBeVisible();

  // The normal cases, a view apart: why it is not sent, no box, no replay.
  await page
    .getByRole("link", { name: new RegExp(`^${m.syncFailures.normalView}`) })
    .click();
  await expect(page).toHaveURL(bo(`${FAILURES_PATH}?vue=cas-normaux`));
  const normalRows = page
    .getByRole("table", { name: m.syncFailures.normalTable })
    .locator("tbody")
    .getByRole("row");
  await expect(lineOf(normalRows, normal)).toContainText(
    m.syncCause.no_consent,
  );
  await expect(lineOf(normalRows, unit)).toHaveCount(0);
  await expect(page.getByText(m.syncFailures.normalNoReplay)).toBeVisible();
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Rejouer/ })).toHaveCount(0);
  await page.setViewportSize({ width: LG, height: 900 });
  await expectNoAxeViolation(page, "cas normaux de synchronisation", {
    wcag22: true,
  });
  await page.setViewportSize({ width: 1440, height: 900 });

  // CA60 on the record.
  await openList(page, tag);
  await accountRows(page)
    .filter({ hasText: country("ES") })
    .getByRole("link", { name: m.accounts.openRecord })
    .click();
  // RUK-03: the normal case is a creator, whose logged read is the identified line (jalons/ruk/modele-ux.md §2).
  await expect(
    page.getByText(m.accountCreator.journaled, { exact: true }),
  ).toBeVisible();
  const normalSync = page.getByRole("region", { name: m.account.sync });
  await expect(normalSync).toContainText(m.account.noReplay);
  await expect(normalSync.getByRole("button", { name: /Rejouer/ })).toHaveCount(
    0,
  );

  // CA57, CA58: the unit replay from the record, journaled with the agent, no duplicate.
  const [before] = await linesOf(unit);
  await page.goto(bo(`/inscrits/${unit}`));
  const sync = page.getByRole("region", { name: m.account.sync });
  await expect(sync).toContainText(m.syncCause.service_unavailable);
  await sync
    .getByRole("button", { name: m.replay.unit(m.destinations.brevo) })
    .click();
  const unitPanel = page.getByRole("region", { name: m.replay.title });
  await unitPanel
    .getByLabel(m.common.reason)
    .selectOption({ label: m.replay.reasons.transient_failure });
  await unitPanel.getByRole("button", { name: m.replay.confirm }).click();
  await expect(unitPanel.getByRole("status")).toHaveText(
    m.replay.report(1, 0, 0),
  );
  const after = await linesOf(unit);
  expect(after).toHaveLength(1);
  expect(after[0]).toMatchObject({
    status: "pending",
    attempts: 0,
    idempotencyKey: before?.idempotencyKey,
  });
  const journal = await registerLinesBy(
    "leads.replay_requested",
    agent.accountId,
  );
  expect(journal).toHaveLength(2);
  expect(journal.at(-1)?.payload).toMatchObject({
    reason_code: "transient_failure",
    requeued: 1,
  });
});

test("CA61: two agents replay the same line at once; one requeues it, the other is told it is in progress", async ({
  page,
  browser,
}) => {
  const tag = runTag("ca61");
  const member = await seedSignup({
    tag,
    role: "creator",
    countryCode: "FR",
    language: "fr",
    consent: true,
  });
  await closedLine(member, "brevo_contact", {
    status: "failed",
    errorCode: "brevo.unavailable",
  });
  const other = await otherBrowser(browser);
  await seedInternal(page, "agent", "Alex");
  await seedInternal(other, "agent", "Noa");

  const panels = [];
  for (const screen of [page, other]) {
    await screen.goto(bo(`/inscrits/${member}`));
    await screen
      .getByRole("region", { name: m.account.sync })
      .getByRole("button", { name: m.replay.unit(m.destinations.brevo) })
      .click();
    const panel = screen.getByRole("region", { name: m.replay.title });
    await panel
      .getByLabel(m.common.reason)
      .selectOption({ label: m.replay.reasons.provider_recovered });
    panels.push(panel);
  }
  await Promise.all(
    panels.map((panel) =>
      panel.getByRole("button", { name: m.replay.confirm }).click(),
    ),
  );
  const reports = await Promise.all(
    panels.map(async (panel) => {
      await expect(panel.getByRole("status")).toBeVisible();
      return (await panel.getByRole("listitem").textContent()) ?? "";
    }),
  );
  const line = (outcome: string) =>
    m.replay.outcomeLine(m.destinations.brevo, outcome);
  expect(reports.sort()).toEqual(
    [
      line(m.replay.outcome.requeued),
      line(m.replay.outcome.already_in_progress),
    ].sort(),
  );
  expect(await linesOf(member)).toHaveLength(1);
  await other.context().close();
});

test("CA62: a refused Apollo key raises a visible alert for the admin, with the lines waiting", async ({
  page,
}) => {
  const member = await seedSignup({
    tag: runTag("ca62"),
    role: "advertiser",
    countryCode: "FR",
    language: "fr",
    consent: true,
  });
  await refusedKeyLines(member, "apollo_contact", 3, 20);
  await seedInternal(page, "admin", "Lou");

  await page.goto(bo("/accueil"));
  const alerts = page.getByRole("region", { name: m.home.alertsTitle });
  const alert = alerts.getByRole("listitem").filter({
    hasText: "La clé d’accès Apollo est refusée.",
  });
  await expect(alert).toHaveCount(1);
  await expect(alert).toContainText("AL25");
  const waiting = Number(
    /(\d+) envois? en attente/.exec((await alert.textContent()) ?? "")?.[1],
  );
  expect(waiting).toBeGreaterThanOrEqual(3);
});

/** E21.6-S04: a country added to the list being asked for, from the fold of the excluded countries. */
async function addExcludedCountry(
  section: Locator,
  code: string,
): Promise<void> {
  await section.getByText(m.apollo.countriesFold).click();
  await section
    .getByRole("combobox", { name: m.apollo.country, exact: true })
    .selectOption(code);
  await section
    .getByRole("button", { name: m.apollo.addCountry, exact: true })
    .click();
}

test("CA63, RUK-T7, E21.2-CA02, E21.5-T01, E21.7-CA01: an agent sees no Apollo setting, action to validate nor internal account, is refused on their address, and the attempt is journaled once", async ({
  page,
}) => {
  const agent = await seedInternal(page, "agent", "Eden");
  await page.goto(bo("/accueil"));
  const nav = page.getByRole("navigation", { name: m.nav.label });
  await expect(nav.getByRole("link", { name: m.nav.accounts })).toBeVisible();
  for (const adminOnly of [
    m.nav.apollo,
    m.nav.registrySources,
    m.nav.dualControl,
    m.nav.internalAccounts,
    m.nav.health,
  ]) {
    await expect(nav.getByRole("link", { name: adminOnly })).toHaveCount(0);
  }

  await page.goto(bo("/reglages/apollo"));
  await expect(
    page.getByRole("alert").filter({ hasText: m.failure.forbidden }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: m.apollo.change })).toHaveCount(
    0,
  );
  await expect
    .poll(async () =>
      (await registerLinesBy("backoffice.action_refused", agent.accountId)).map(
        (line) => line.payload.action_code,
      ),
    )
    .toContain("leads.read_apollo_settings");

  // RUK-09 (S6): the refusal of the search settings is not journaled (EC-L3G-10-1), so it says no attempt was.
  await page.goto(bo("/reglages/recherche"));
  await expect(
    page.getByRole("alert").filter({ hasText: m.searchSettings.forbidden }),
  ).toBeVisible();

  // RUK-07 (S5): on the actions awaiting validation, one read and one refusal, never the team's list besides.
  await page.goto(bo("/double-validation"));
  await expect(
    page.getByRole("alert").filter({ hasText: m.failure.forbidden }),
  ).toBeVisible();
  await expect
    .poll(async () =>
      (await registerLinesBy("backoffice.action_refused", agent.accountId)).map(
        (line) => line.payload.action_code,
      ),
    )
    .toContain("backoffice.dual_control");
  expect(
    (await registerLinesBy("backoffice.action_refused", agent.accountId)).map(
      (line) => line.payload.action_code,
    ),
  ).not.toContain("identity.internal_invitation");

  // RUK-08 (S5): on the internal accounts, the main read alone, refused and traced once; never the invitations.
  const reads: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (/\/api\/v1\/bo\/internal-(accounts|invitations)/.test(pathname)) {
      reads.push(`${request.method()} ${pathname.replace(/^\/api/, "")}`);
    }
  });
  await page.goto(bo("/comptes-internes"));
  await expect(
    page.getByRole("alert").filter({ hasText: m.failure.forbidden }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: m.internalAccounts.invite }),
  ).toHaveCount(0);
  await expect
    .poll(async () =>
      (await registerLinesBy("backoffice.action_refused", agent.accountId))
        .map((line) => line.payload.action_code)
        .filter((code) => code === "identity.internal_invitation"),
    )
    .toHaveLength(1);
  expect(reads).toEqual(["GET /v1/bo/internal-accounts"]);

  // E21.7, RUK-10: the technical health is refused and the attempt traced.
  await page.goto(bo("/sante-technique"));
  await expect(
    page.getByRole("alert").filter({ hasText: m.health.forbidden }),
  ).toBeVisible();
  await expect
    .poll(async () =>
      (await registerLinesBy("backoffice.action_refused", agent.accountId)).map(
        (line) => line.payload.action_code,
      ),
    )
    .toContain("ops.read_health");
});

test("RUJ-T5, E04.1-T10, E04.1-CA09, E04.1-CA20: what the dashboard holds for the admins is neither shown nor read for an agent; « Ce n’était pas moi » says its steps and calls nothing", async ({
  page,
  browser,
}) => {
  const at = new Date().toISOString();
  const alerts = {
    evaluatedAt: at,
    alerts: ["A", "B", "C", "D", "E"].map((brand) => ({
      code: "AL21",
      cause: "rate_limited",
      destination: null,
      setting: null,
      accountId: randomUUID(),
      brandName: `Maison ${brand}`,
      count: 2,
      since: at,
    })),
    newBrowserSignIns: [
      {
        accountId: randomUUID(),
        firstName: "Camille",
        signedInAt: at,
        browser: "chrome.windows",
      },
    ],
    adminRoleGrants: [
      {
        accountId: randomUUID(),
        firstName: "Dominique",
        grantedBy: randomUUID(),
        grantedByFirstName: "Ada",
        grantedAt: at,
      },
    ],
  };
  await seedInternal(page, "admin", "Lou");
  await page.route("**/api/v1/bo/alerts", (route) =>
    route.fulfill({ json: alerts }),
  );
  await page.goto(bo("/accueil"));
  const files = page.getByRole("region", {
    name: m.home.files.title,
    exact: true,
  });
  await expect(files).toContainText(m.home.files.names.dualControl);
  await expect(
    page.getByRole("region", { name: m.home.degraded.title }),
  ).toBeVisible();

  // the accounts of one code are one line, four of them named (E04.1-CA17, CA18)
  const region = page.getByRole("region", {
    name: m.home.alertsCount(7, 3),
  });
  await region.getByText(m.home.seeAccounts(5)).click();
  await expect(region.getByRole("link", { name: /^Maison / })).toHaveCount(4);
  await expect(region).toContainText(m.home.moreAccounts(1));
  await expect(region).toContainText(
    m.alert.adminGrant.body("Dominique", "Ada"),
  );

  // the steps of « Ce n'était pas moi » (F0 8): a dialog that closes, no call to apps/api
  await expect(
    page.getByRole("status").filter({ hasText: m.common.loading }),
  ).toHaveCount(0);
  const calls: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/")) {
      calls.push(request.url());
    }
  });
  const open = region.getByRole("button", { name: m.alert.newBrowser.notMe });
  await open.click();
  const dialog = page.getByRole("dialog", { name: m.alert.newBrowser.notMe });
  await expect(dialog).toContainText(m.alert.newBrowser.step2);
  const close = dialog.getByRole("button", {
    name: m.alert.newBrowser.close,
    exact: true,
  });
  await expect(close.last()).toBeFocused();
  await expectNoAxeViolation(page, "le dialogue « Ce n’était pas moi »", {
    wcag22: true,
  });
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
  expect(calls).toEqual([]);

  // the same dashboard for an agent: nothing reserved on the screen, nothing reserved asked for
  const other = await browser.newContext();
  const agent = await other.newPage();
  const asked: string[] = [];
  agent.on("request", (request) => asked.push(request.url()));
  await seedInternal(agent, "agent", "Eden");
  await agent.goto(bo("/accueil"));
  const agentFiles = agent.getByRole("region", {
    name: m.home.files.title,
    exact: true,
  });
  await expect(agentFiles).toContainText(m.home.files.names.brandReviewQueue);
  await expect(agent.locator("main")).toContainText(m.home.brevoWithinHour);
  await expect(agent.locator("main")).not.toContainText(
    m.home.files.names.dualControl,
  );
  await expect(agent.locator("main")).not.toContainText(m.home.security);
  await expect(agent.locator("main")).not.toContainText(m.home.degraded.title);
  expect(asked.some((url) => url.includes("/v1/bo/alerts"))).toBe(true);
  expect(asked.filter((url) => url.includes("/dual-control"))).toEqual([]);
  await other.close();
});

test("J8T-4, E21.6-T01, E21.6-CA01, E21.6-CA03, E21.7-T01, E21.7-CA01, E21.7-CA02, E21.7-CA03, RUK-T2: the screens of an admin pass axe (WCAG 2.1 AA), Apollo with its excluded countries, a change only asked", async ({
  page,
}) => {
  const tag = runTag("axe");
  const member = await seedSignup({
    tag,
    role: "advertiser",
    countryCode: "BE",
    language: "fr",
    consent: true,
  });
  await closedLine(member, "apollo_contact", {
    status: "failed",
    errorCode: "apollo.unavailable",
  });
  const admin = await seedInternal(page, "admin", "Maé");
  const excludedBefore = await apolloSetting("apollo_excluded_countries");
  try {
    await openList(page, tag);
    await expect(accountRows(page)).toHaveCount(1);
    await expectNoAxeViolation(page, "liste des inscrits");

    await page.goto(bo(`/inscrits/${member}`));
    await expect(page.getByText(m.account.journaled)).toBeVisible();
    await expectNoAxeViolation(page, "fiche d’inscrit");
    // RUC-T6: one opening of the record, one read in the journal (03 C(38)), whatever the blocks it draws
    const reads = await registerLinesBy(
      "history.account_read",
      admin.accountId,
    );
    expect(reads.filter((line) => line.subjectId === member)).toHaveLength(1);

    // 0141: a block-list; empty, it says it excludes no country (E21.6-CA03).
    await restoreApolloSetting("apollo_excluded_countries", []);
    await page.goto(bo("/reglages/apollo"));
    const exclusions = page.getByRole("region", {
      name: m.apollo.countries,
    });
    await expect(exclusions).toContainText(m.apollo.countriesEmpty);

    // Here with two countries, named in words, each with its cross.
    await restoreApolloSetting("apollo_excluded_countries", ["DE", "IT"]);
    await page.reload();
    await expect(exclusions.getByRole("listitem")).toHaveText([
      m.apollo.countryTag(country("DE"), "DE"),
      m.apollo.countryTag(country("IT"), "IT"),
    ]);

    // The dual control of a change of the list: its own screen (PD2), then abandoned.
    await addExcludedCountry(exclusions, "ES");
    await exclusions
      .getByRole("button", { name: m.apollo.removeCountry(country("IT")) })
      .click();
    await expect(exclusions.getByRole("listitem")).toHaveCount(2);
    await expectNoAxeViolation(page, "réglages Apollo");
    await exclusions.getByRole("button", { name: m.apollo.change }).click();
    // the reason is demanded, and what was chosen stays (RG116)
    await expect(exclusions.getByRole("alert")).toContainText(
      m.common.reasonPlaceholder,
    );
    await exclusions
      .getByLabel(m.common.reason)
      .selectOption({ label: m.apollo.reasons.legal_restriction });
    await exclusions.getByRole("button", { name: m.apollo.change }).click();
    await expect(page).toHaveURL(/\/double-validation\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      m.dualControl.requestTitle,
    );
    await expectNoAxeViolation(page, "double validation");
    // nothing is changed from the settings screen (E21.6-CA01)
    expect(await apolloSetting("apollo_excluded_countries")).toEqual([
      "DE",
      "IT",
    ]);
    await page.getByRole("button", { name: m.dualControl.refuse }).click();
    await expect(
      page.getByRole("status").filter({ hasText: m.dualControl.cancelled }),
    ).toBeVisible();

    await page.goto(bo("/invitations"));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      m.invitations.memberTitle,
    );
    // An invitation of its own, so that the table shows on any base (D76: the journeys no longer
    // run after the database tests, whose invitations this check used to rely on). RUK-08: the form opens in the
    // page (E21.4-S02), and the link takes its place once created (E21.4-S06).
    await page
      .getByRole("button", { name: m.invitations.inviteMember })
      .click();
    const invite = page.getByRole("form", {
      name: m.invitations.memberFormTitle,
    });
    await invite
      .getByLabel(m.invitations.email)
      .fill(`${tag}-invited@example.test`);
    await invite
      .getByLabel(m.invitations.proposedRole)
      .selectOption({ label: m.roles.advertiser });
    await invite
      .getByLabel(m.invitations.language)
      .selectOption({ label: m.languages.fr });
    await invite.getByRole("button", { name: m.invitations.create }).click();
    await expect(
      page
        .getByRole("region", {
          name: m.invitations.createdFor(`${tag}-invited@example.test`),
        })
        .getByText(m.invitations.linkOnce),
    ).toBeVisible();
    await expect(
      page.getByRole("table", { name: m.invitations.listTitle }),
    ).toBeVisible();
    await expectNoAxeViolation(page, "invitations de membres");

    // J9S-7: a browser error group whose text is a member's free text (a link, markup): shown as
    // "source navigateur, texte non vérifié", inert text, never a link. The answer is stubbed
    // (no member's browser writes into the database of the run).
    const hostile =
      'Click <a href="https://evil.example/x">here</a> https://evil.example/y';
    const hostileGroup = {
      id: "6f1c1c6e-2d57-4a43-9d0e-5b9f6a7d3c11",
      source: "browser",
      service: "web",
      errorType: "TypeError",
      message: hostile,
      route: null,
      status: "new",
      occurrenceCount: 1,
      regressionCount: 0,
      firstSeenAt: "2026-10-31T10:00:00.000Z",
      lastSeenAt: "2026-10-31T10:00:00.000Z",
      lastRegressedAt: null,
      firstVersion: "1.0.0",
      lastVersion: "1.0.0",
      regression: false,
    };
    await page.route("**/api/v1/bo/ops/errors/*", (route) =>
      route.fulfill({
        json: {
          group: hostileGroup,
          occurrences: [
            {
              occurredAt: "2026-10-31T10:00:00.000Z",
              service: "web",
              version: "1.0.0",
              route: null,
              requestId: null,
              accountId: null,
              message: hostile,
              stack: null,
              userAgentSummary: null,
            },
          ],
        },
      }),
    );
    await page.route(/\/api\/v1\/bo\/ops\/errors\?/, (route) =>
      route.fulfill({
        json: {
          state: "open",
          source: null,
          counts: {
            new: 1,
            acknowledged: 0,
            fixed: 0,
            ignored: 0,
            regression: 0,
          },
          groups: [hostileGroup],
          truncated: false,
        },
      }),
    );

    // E21.7: a clock of the page's own, so that the minute of the next reading passes at once.
    await page.clock.install();
    await page.goto(bo("/sante-technique"));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      m.health.title,
    );
    await expect(page.getByText(m.health.loading)).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 2 })).toHaveText([
      m.health.availability.title,
      m.health.worker.title,
      m.health.errors.title,
      m.health.alerts.title,
      m.health.social.title,
      m.health.traffic.title,
      m.health.processes.title,
    ]);
    const reread = page.waitForRequest("**/api/v1/bo/ops/status");
    await page.clock.fastForward(60_000);
    await reread;
    const errorRow = page.getByRole("row", { name: /TypeError/ });
    await expect(errorRow).toContainText(m.health.errors.unverified);
    await expect(errorRow).toContainText(hostile);
    await errorRow.getByRole("button", { name: m.health.errors.show }).click();
    const occurrences = page
      .getByRole("region", {
        name: m.health.errors.detailTitle("TypeError"),
      })
      .first();
    await expect(occurrences).toContainText(m.health.errors.unverified);
    await expect(occurrences).toContainText(hostile);
    await expect(
      page.locator("main a[href*='evil.example'], main a:has-text('here')"),
    ).toHaveCount(0);
    // RUKU-6: the groups of errors keep to the work zone, their first sighting and versions in the detail
    await expect(occurrences).toContainText(m.health.errors.columns.first);
    await expectWithinWorkZone(page, { only: [m.health.errors.title] });
    await expectNoAxeViolation(page, "santé technique");
  } finally {
    await restoreApolloSetting("apollo_excluded_countries", excludedBefore);
  }
});

test("PD1 to PD7, E06.2-CA07, E21.3-CA02: a single admin confirms alone, after 60 s and in writing, under the weakened-control banner", async ({
  page,
}) => {
  const creator = await seedSignup({
    tag: runTag("pd"),
    role: "creator",
    countryCode: "FR",
    language: "fr",
    consent: true,
  });
  const admin = await seedInternal(page, "admin", "Ilan");
  try {
    await onlyAdmin(admin.accountId);

    // RG107: the permanent banner while there is no second admin.
    await page.goto(bo(`/inscrits/${creator}`));
    await expect(
      page.getByRole("status").filter({ hasText: m.peerControlBanner }),
    ).toBeVisible();
    // RUK-02 (E06.2-S12): the role change is a fold of the rare gestures, closed at rest.
    await page.locator("summary", { hasText: m.account.roleChange }).click();
    const form = page.getByRole("form", { name: m.account.roleChange });
    await form.getByLabel(m.account.legalName).fill("Atelier Ilan");
    await form
      .getByLabel(m.common.reason)
      .selectOption({ label: m.account.roleChangeReasons.member_request });
    await form
      .getByRole("button", { name: m.account.requestDualControl })
      .click();

    // PD2: the distinct screen, the word "affaibli", the countdown, the button held.
    await expect(page).toHaveURL(/\/double-validation\/[0-9a-f-]{36}$/);
    const requestId = page.url().split("/").at(-1) ?? "";
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      m.dualControl.requestTitle,
    );
    await expect(
      page.getByRole("status").filter({ hasText: m.dualControl.degraded }),
    ).toBeVisible();
    await expect(
      page.getByText(/Confirmation possible dans \d+ s\./),
    ).toBeVisible();
    // E21.3-CA02: the seconds are counted aloud
    await expect(
      page.getByText(/Confirmation possible dans \d+ s\./),
    ).toHaveAttribute("aria-live", "polite");
    const confirm = page.getByRole("button", { name: m.dualControl.confirm });
    await expect(confirm).toHaveAttribute("aria-disabled", "true");
    await expectNoAxeViolation(page, "double validation en mode différé");
    await expect(page.getByText("Atelier Ilan")).toBeVisible();
    // J8S-2 (PD1): the account is named by role, country and sign-up, never by an identifier.
    await expect(
      page.getByText(
        m.dualControl.target.member(
          m.roles.creator,
          country("FR"),
          new Intl.DateTimeFormat("fr-FR", { dateStyle: "short" }).format(
            new Date(),
          ),
        ),
      ),
    ).toBeVisible();
    await expect(page.locator("main")).not.toContainText(creator);

    // Past the 60 s (moved back in the base, the database counts): a justification is required.
    await pastTheDelay(requestId);
    // The page opened after the delay (a count of 0 from apps/api) lets the admin confirm.
    await page.reload();
    await expect(page.getByText(m.dualControl.countdown(0))).toBeVisible();
    await page.getByRole("button", { name: m.dualControl.confirm }).click();
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: m.dualControl.justificationInvalid(20) }),
    ).toBeVisible();
    await page
      .getByLabel(/^Justification écrite/)
      .fill("Seul administrateur au lancement, demande du membre vérifiée.");
    await page.getByRole("button", { name: m.dualControl.confirm }).click();
    await expect(
      page.getByRole("status").filter({ hasText: m.dualControl.done(true) }),
    ).toBeVisible();
    expect(await dualControlFacts(requestId)).toEqual({
      state: "degraded",
      degraded: true,
      justified: true,
    });

    // The member is now a brand.
    await page.goto(bo(`/inscrits/${creator}`));
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      m.roles.advertiser,
    );

    // J8S-1 (PD6): the confirmation made alone is in the weekly review of the home.
    await page.goto(bo("/accueil"));
    const review = page.getByRole("region", {
      name: m.home.degraded.title,
    });
    // folded at the foot of the dashboard: opened by its summary
    await review.locator("summary").click();
    const line = review.getByRole("listitem").filter({
      has: page.locator(`a[href="/double-validation/${requestId}"]`),
    });
    await expect(line).toContainText(
      m.dualControl.actions["identity.change_member_role"] ?? "",
    );
    await expect(line).toContainText("demandée par Ilan");
  } finally {
    await restoreAdmins();
  }
});

// RUK-07 (jalons/ruk/modele-secu.md S1, S2): the requests of the list and of one action, answered here so that the
// gestures of a peer can be played by one admin; the team is read for real. The confirmation answers R first, then
// the same call passes; a second action answers the conflict of interest of a withdrawal.
test("RUK-T3, E21.2-T01, E21.3-T01, E21.3-T03, E21.3-T04, E21.2-CA01, E21.3-CA01, E21.3-CA04, E21.3-CA05, E21.3-CA06: the list and one action call what they called; R appears only on the 403 of the confirmation, where the mockup draws the second factor, and the same call goes again; a conflict of interest is said without « Rôle requis »", async ({
  page,
}) => {
  await seedInternal(page, "admin", "Lou");
  const peer = randomUUID();
  const own = randomUUID();
  const conflict = randomUUID();
  const base = {
    target: {
      kind: "badge",
      accountId: randomUUID(),
      badgeId: randomUUID(),
      level: "audience_verified",
      networkCode: "instagram",
      badgeState: "active",
      memberMessage: null,
      cascadeCount: 0,
      memberRole: "creator",
      countryCode: "FR",
      companyName: null,
    },
    recap: {
      scope: { kind: "badge", count: 1 },
      consequences: ["badge_withdrawn"],
      reversible: false,
    },
    reasonCode: "forged_evidence",
    reasonNote: null,
    requestedBy: randomUUID(),
    requestedAt: new Date(Date.now() - 60_000).toISOString(),
    expiresAt: new Date(Date.now() + 86_000_000).toISOString(),
    state: "pending",
    confirmation: null,
    executed: false,
  };
  const viewOf = (id: string, next: Record<string, unknown>) => ({
    ...base,
    id,
    action: {
      code: "verification.revoke_badge",
      accountId: base.target.accountId,
      badgeId: base.target.badgeId,
      reasonCode: "forged_evidence",
    },
    next,
  });
  const views = [
    viewOf(peer, { kind: "confirm_as_peer" }),
    viewOf(own, { kind: "await_peer" }),
    viewOf(conflict, { kind: "confirm_as_peer" }),
  ];
  // E21.3-CA06: an action already confirmed, expired or given up (read by its address, not listed)
  const settled = (state: "confirmed" | "expired" | "cancelled") => ({
    ...viewOf(randomUUID(), { kind: "none" }),
    state,
    executed: state === "confirmed",
    confirmation:
      state === "confirmed"
        ? {
            mode: "peer",
            by: randomUUID(),
            at: new Date(Date.now() - 3_600_000).toISOString(),
          }
        : null,
  });
  const closed = [
    { view: settled("confirmed"), words: /^Déjà confirmée le / },
    { view: settled("expired"), words: m.dualControl.states.expired },
    { view: settled("cancelled"), words: m.dualControl.states.cancelled },
  ];
  const refusal = (code: string, issue: string | null) => ({
    error: {
      code,
      message: "refused",
      requestId: randomUUID(),
      details: issue === null ? [] : [{ path: "entry", issue }],
    },
  });
  const calls: string[] = [];
  const bodies: unknown[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (
      /\/api\/v1\/bo\/(dual-control|internal-accounts|auth\/reauthenticate|settings\/search)/.test(
        url.pathname,
      )
    ) {
      calls.push(
        `${request.method()} ${url.pathname.replace(/^\/api/, "").replace(/[0-9a-f-]{36}/g, ":id")}`,
      );
    }
  });
  await page.route("**/api/v1/bo/dual-control", (route) =>
    route.fulfill({ json: { requests: views } }),
  );
  let confirmations = 0;
  await page.route("**/api/v1/bo/dual-control/*", (route) => {
    const id = new URL(route.request().url()).pathname.split("/").at(-1);
    return route.fulfill({
      json: [...views, ...closed.map(({ view }) => view)].find(
        (view) => view.id === id,
      ),
    });
  });
  await page.route("**/api/v1/bo/dual-control/*/confirm", (route) => {
    confirmations += 1;
    bodies.push(route.request().postDataJSON());
    if (route.request().url().includes(conflict)) {
      return route.fulfill({
        status: 403,
        json: refusal("forbidden", "conflict_of_interest"),
      });
    }
    return confirmations === 1
      ? route.fulfill({
          status: 403,
          json: refusal("reauthentication_required", null),
        })
      : route.fulfill({ json: { mode: "peer", reevaluated: null } });
  });
  await page.route("**/api/v1/bo/auth/reauthenticate", (route) =>
    route.fulfill({ json: { outcome: "confirmed" } }),
  );

  // E21.2: the list, one row per request, its object without an identifier; « Vous » for the requester.
  await page.goto(bo("/double-validation"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    m.dualControl.title,
  );
  const rows = page.locator("main tbody tr");
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText(
    `${m.dualControl.actions["verification.revoke_badge"]} · Audience vérifiée · Instagram · Créateur, France`,
  );
  await expect(rows.nth(1)).toContainText(m.dualControl.you);
  await expect(page.locator("main")).not.toContainText(base.target.accountId);
  expect(calls.sort()).toEqual([
    "GET /v1/bo/dual-control",
    "GET /v1/bo/internal-accounts",
  ]);

  // E21.3, a peer: the distinct screen, no R before the confirmation; R on its 403, then the same call.
  calls.length = 0;
  await rows.nth(0).getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    m.dualControl.requestTitle,
  );
  await expect(page.getByText(m.dualControl.distinctNote)).toBeVisible();
  await expect(
    page.getByRole("button", { name: m.dualControl.decline }),
  ).toBeVisible();
  await expect(page.getByLabel(m.reauth.passwordLabel)).toHaveCount(0);
  await page.getByRole("button", { name: m.dualControl.confirm }).click();
  const identity = page.getByRole("group", { name: m.reauth.title });
  await expect(identity.getByLabel(m.reauth.passwordLabel)).toBeFocused();
  await identity.getByLabel(m.reauth.passwordLabel).fill("un mot de passe");
  await identity.getByLabel(m.reauth.codeLabel).fill("123456");
  await identity.getByRole("button", { name: m.reauth.submit }).click();
  await expect(
    page.getByRole("status").filter({ hasText: m.dualControl.done(false) }),
  ).toBeVisible();
  expect(bodies).toEqual([
    { degradedJustification: null },
    { degradedJustification: null },
  ]);
  expect(calls.sort()).toEqual([
    "GET /v1/bo/dual-control/:id",
    "GET /v1/bo/internal-accounts",
    "POST /v1/bo/auth/reauthenticate",
    "POST /v1/bo/dual-control/:id/confirm",
    "POST /v1/bo/dual-control/:id/confirm",
  ]);

  // The requester waiting for a peer abandons; a withdrawal of a badge of an account the confirmer holds is said so.
  await page.goto(bo(`/double-validation/${own}`));
  await expect(page.getByText(m.dualControl.awaitPeer)).toBeVisible();
  await expect(
    page.getByRole("button", { name: m.dualControl.refuse }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: m.dualControl.confirm }),
  ).toHaveCount(0);
  await page.goto(bo(`/double-validation/${conflict}`));
  await page.getByRole("button", { name: m.dualControl.confirm }).click();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: m.dualControl.conflictOfInterest }),
  ).toBeVisible();
  await expect(page.locator("main")).not.toContainText("Rôle requis");
  await expect(page.getByLabel(m.reauth.passwordLabel)).toHaveCount(0);

  // E21.3-CA06: confirmed, expired or given up, the action offers no gesture and says why.
  const confirmationsBefore = confirmations;
  for (const { view, words } of closed) {
    await page.goto(bo(`/double-validation/${view.id}`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      m.dualControl.requestTitle,
    );
    await expect(page.locator("main").getByText(words)).toBeVisible();
    for (const gesture of [
      m.dualControl.confirm,
      m.dualControl.refuse,
      m.dualControl.decline,
    ]) {
      await expect(page.getByRole("button", { name: gesture })).toHaveCount(0);
    }
  }
  expect(confirmations).toBe(confirmationsBefore);
});

test("J8T-7, E16.2-T03, RUJ-T6, E16.2-CA03: the exact search finds one address, the period filters narrow the list; no term in the address bar, in the line of the count nor beside a name", async ({
  page,
}) => {
  const tag = runTag("j8t7");
  await seedSignup({
    tag,
    role: "creator",
    countryCode: "FR",
    language: "fr",
    consent: true,
  });
  const older = await seedSignup({
    tag,
    role: "advertiser",
    countryCode: "BE",
    language: "fr",
    consent: true,
    daysAgo: 3,
  });
  await seedInternal(page, "agent", "Noa");
  await page.goto(bo("/inscrits"));

  // E16-Q07: the list says its count and its order, and a name is the public one (or none), never an address.
  await expect(countLine(page)).toContainText(/plus récents d’abord/i);
  await expect(
    page.getByRole("table", { name: m.accounts.title }),
  ).not.toContainText("@");

  // RG98: a whole address is the exact search, free and said so; the address stays out of the URL, out of the line of
  // the count (« pour cette adresse ») and out of the page; the record is named by its one gesture (S-2).
  const address = seededAddress(tag, older);
  await searchList(page, address.toUpperCase());
  await expect(countLine(page)).toHaveText(
    `${m.accounts.countFor(1, "exact")} · ${m.accounts.searchExact}`,
  );
  const rows = accountRows(page);
  await expect(rows).toHaveCount(1);
  await expect(rows.first().getByRole("cell").nth(2)).toContainText(
    country("BE"),
  );
  await expect(rows.first().getByRole("cell").nth(0)).toHaveText(
    m.accounts.openRecord,
  );
  expect(page.url()).not.toContain("@");
  expect(page.url()).not.toContain(tag);
  const text = (await page.locator("main").textContent()) ?? "";
  expect(text).not.toContain(address);
  expect(text).not.toContain(tag);
  expect(text.toLowerCase()).not.toContain(address.split("@")[0] ?? "@");

  // The partial search of the tag, then the period (RG97), the term kept in the screen only.
  await searchList(page, tag);
  await expect(countLine(page)).toHaveText(
    `${m.accounts.countFor(2, "partial")} · ${m.accounts.searchJournaled}`,
  );
  await expect(rows).toHaveCount(2);
  await applyPeriod(page, { from: localDay(1), to: null });
  await expect(page).toHaveURL(new RegExp(`from=${localDay(1)}`));
  await expect(rows).toHaveCount(1);
  await expect(rows.first().getByRole("cell").nth(2)).toContainText(
    country("FR"),
  );
  await applyPeriod(page, { from: null, to: localDay(2) });
  await expect(rows).toHaveCount(1);
  await expect(rows.first().getByRole("cell").nth(2)).toContainText(
    country("BE"),
  );
  // A period that ends before it starts is said in its dialog, never sent.
  await page
    .getByRole("button", { name: new RegExp(`^${m.accounts.period}`) })
    .click();
  const dialog = page.getByRole("dialog", { name: m.accounts.period });
  await dialog
    .getByLabel(m.queueList.periodFrom, { exact: true })
    .fill(localDay(0).split("-").reverse().join("/"));
  await expect(
    dialog.getByRole("alert").filter({ hasText: m.accounts.periodInvalid }),
  ).toBeVisible();
  expect(page.url()).not.toContain(tag);
  await dialog.getByRole("button", { name: m.queueList.periodCancel }).click();
  expect(page.url()).not.toContain(tag);
});

test("D54, RG119: the invitation of an agent makes them the responsible salesperson of the account created", async ({
  page,
  browser,
}) => {
  const address = mailboxAddress("bo-invited-member");
  const backoffice = await otherBrowser(browser);
  const agent = await seedInternal(backoffice, "agent", "Morgane");

  await backoffice.goto(bo("/invitations"));
  await expect(backoffice.getByRole("heading", { level: 1 })).toHaveText(
    m.invitations.memberTitle,
  );
  await backoffice
    .getByRole("button", { name: m.invitations.inviteMember })
    .click();
  const form = backoffice.getByRole("form", {
    name: m.invitations.memberFormTitle,
  });
  await form.getByLabel(m.invitations.email).fill(address);
  await form
    .getByLabel(m.invitations.proposedRole)
    .selectOption({ label: m.roles.creator });
  await form
    .getByLabel(m.invitations.language)
    .selectOption({ label: m.languages.fr });
  await form.getByRole("button", { name: m.invitations.create }).click();
  // RUK-08 (E21.4-S06): the link in place of the form, under its own title
  const created = backoffice.getByRole("region", {
    name: m.invitations.createdFor(address),
  });
  await expect(created.getByText(m.invitations.linkOnce)).toBeVisible();
  const link =
    (await created.getByText(/#invitation=/).textContent())?.trim() ?? "";
  expect(link).toMatch(/\/fr\/inscription\/createur#invitation=[\w-]+$/);

  // The person opens the link and signs up through the screens.
  await open(page, link);
  await signUpAsCreator(page, AUTH_LABELS.fr, address);

  const attribution = await attributionOf(address);
  expect(attribution).toMatchObject({
    ownerAgentId: agent.accountId,
    invitationRedeemed: true,
  });
  expect(
    attribution?.assignments.map((assignment) => assignment.agentAccountId),
  ).toEqual([agent.accountId]);

  // The backoffice says it: the invitation used, the source and the responsible salesperson.
  await backoffice.reload();
  await expect(
    backoffice
      .getByRole("table", { name: m.invitations.listTitle })
      .getByRole("row")
      .filter({ hasText: address }),
  ).toContainText(m.invitations.memberStates.redeemed);
  await openList(backoffice, address.split("@")[0] ?? "");
  const row = accountRows(backoffice);
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Morgane");
  // the source is read on the record (F0 7), not in the list
  await row.getByRole("link", { name: m.accounts.openRecord }).click();
  await expect(backoffice.getByText(m.account.sourceInvitation)).toBeVisible();
  await backoffice.context().close();
});

test("RUC-T2 (U41): the identity confirmation of a gesture is a group under it, never a form in its form: Enter in it sends nothing and cancelling keeps what was typed", async ({
  page,
}) => {
  await seedInternal(page, "agent", "Nour");
  // apps/api asks R for the gesture: the session of the seed holds it, so the answer is played here
  let sent = 0;
  await page.route("**/api/v1/bo/member-invitations", (route) => {
    if (route.request().method() !== "POST") {
      return route.continue();
    }
    sent += 1;
    return route.fulfill({
      status: 403,
      json: {
        error: {
          code: "reauthentication_required",
          message: "refused",
          requestId: randomUUID(),
          details: [],
        },
      },
    });
  });
  await page.goto(bo("/invitations"));
  await page.getByRole("button", { name: m.invitations.inviteMember }).click();
  const form = page.getByRole("form", { name: m.invitations.memberFormTitle });
  const address = "personne@brand.example.test";
  await form.getByLabel(m.invitations.email).fill(address);
  await form.getByRole("button", { name: m.invitations.create }).click();

  const identity = form.getByRole("group", { name: m.reauth.title });
  await expect(identity).toBeVisible();
  await expect(page.locator("form form")).toHaveCount(0);
  await identity.getByLabel(m.reauth.passwordLabel).press("Enter");
  await expect(identity.getByRole("alert")).toContainText(m.reauth.generic);
  await identity.getByRole("button", { name: m.common.cancel }).click();
  await expect(identity).toHaveCount(0);
  await expect(form.getByLabel(m.invitations.email)).toHaveValue(address);
  expect(sent).toBe(1);
});

test("E21.4-T01, E21.4-CA01 to E21.4-CA05, RUK-T1: the member invitations of an agent, the form in the page, the link shown once, revoked with a reason, reinvited by the form", async ({
  page,
}) => {
  await seedInternal(page, "agent", "Yanis");
  const at = (day: number, hour: number) =>
    new Date(2026, 10, day, hour, 12).toISOString();
  const row = (
    rank: number,
    email: string,
    state: "pending" | "redeemed" | "expired",
  ) => ({
    id: `00000000-0000-4000-8000-${String(rank).padStart(12, "0")}`,
    email,
    proposedRole: "advertiser",
    preferredLanguage: "en",
    createdBy: randomUUID(),
    createdAt: at(20 + rank, 10),
    expiresAt: at(23 + rank, 10),
    state,
    accountId: state === "redeemed" ? randomUUID() : null,
  });
  const listed = [
    row(3, "atelier@lumen.example", "pending"),
    row(2, "contact@terre-et-the.example", "redeemed"),
    row(1, "hello@velo-urbain.example", "expired"),
  ];
  const posted: { path: string; body: unknown }[] = [];
  await page.route("**/api/v1/bo/member-invitations", (route) => {
    if (route.request().method() === "GET") {
      return route.fulfill({ json: { invitations: listed } });
    }
    posted.push({ path: "create", body: route.request().postDataJSON() });
    return route.fulfill({
      json: {
        invitationId: randomUUID(),
        expiresAt: at(27, 10),
        link: "http://localhost:3000/fr/inscription/marque#invitation=7Q2K-9XWD-L4MP",
      },
    });
  });
  await page.route("**/api/v1/bo/member-invitations/*/revoke", (route) => {
    posted.push({ path: "revoke", body: route.request().postDataJSON() });
    return route.fulfill({ json: { revoked: true } });
  });

  await page.goto(bo("/invitations"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    m.invitations.memberTitle,
  );
  await expect(page.getByText(m.invitations.memberIntro)).toBeVisible();
  // E21.4-CA01: the link to the internal accounts is an administrator's
  await expect(
    page.getByRole("link", { name: m.invitations.memberToTeam.link }),
  ).toHaveCount(0);
  // E21-Q15: the address whole, as served; the mockup's masking sentence is not written
  const table = page.getByRole("table", { name: m.invitations.listTitle });
  await expect(table.getByRole("row")).toHaveCount(4);
  await expect(table).toContainText("atelier@lumen.example");
  await expect(page.locator("main")).not.toContainText("masquées");
  await expect(
    table.getByRole("link", {
      name: m.invitations.recordOf("contact@terre-et-the.example"),
    }),
  ).toHaveAttribute("href", `/inscrits/${listed[1]?.accountId ?? ""}`);
  await expect(table.getByRole("row").nth(2)).toContainText(
    m.invitations.memberStates.redeemed,
  );

  // E21.4-CA02: the form in the page, the address focused; a malformed address sends nothing
  const opener = page.getByRole("button", { name: m.invitations.inviteMember });
  await expect(opener).toHaveAttribute("aria-expanded", "false");
  await opener.click();
  await expect(opener).toHaveAttribute("aria-expanded", "true");
  const form = page.getByRole("form", { name: m.invitations.memberFormTitle });
  const email = form.getByLabel(m.invitations.email);
  await expect(email).toBeFocused();
  await expect(form.getByText(m.invitations.proposedRoleHelp)).toBeVisible();
  await email.fill("pas-une-adresse");
  await form.getByRole("button", { name: m.invitations.create }).click();
  await expect(form.getByText(m.invitations.emailInvalid)).toBeVisible();
  await expect(email).toHaveAttribute("aria-invalid", "true");
  expect(posted).toEqual([]);
  // « Annuler » folds the form, gives the focus back and keeps what was typed (RG116)
  await form.getByRole("button", { name: m.common.cancel }).click();
  await expect(opener).toBeFocused();
  await opener.click();
  await expect(email).toHaveValue("pas-une-adresse");

  // E21.4-CA03: the link in place of the form, shown once, its title focused; gone once the form opens again
  await email.fill("nouvelle@lumen.example");
  await form.getByRole("button", { name: m.invitations.create }).click();
  const created = page.getByRole("region", {
    name: m.invitations.createdFor("nouvelle@lumen.example"),
  });
  await expect(created.getByRole("heading", { level: 2 })).toBeFocused();
  await expect(form).toHaveCount(0);
  await expect(created.getByText(m.invitations.memberLead)).toBeVisible();
  await expect(created.getByText(m.invitations.linkOnce)).toBeVisible();
  await expect(page.getByText(/#invitation=7Q2K-9XWD-L4MP/)).toHaveCount(1);
  expect(page.url()).not.toContain("7Q2K");
  expect(posted).toEqual([
    {
      path: "create",
      body: {
        email: "nouvelle@lumen.example",
        proposedRole: "creator",
        preferredLanguage: "fr",
      },
    },
  ]);
  await opener.click();
  await expect(page.getByText(/#invitation=7Q2K-9XWD-L4MP/)).toHaveCount(0);
  await form.getByRole("button", { name: m.common.cancel }).click();

  // E21.4-CA05 (E21-Q16): « Révoquer » asks its closed reason in the line under the row, then sends it
  posted.length = 0;
  await table
    .getByRole("button", {
      name: m.invitations.revokeOf("atelier@lumen.example"),
    })
    .click();
  const reason = page.getByLabel(
    m.invitations.revokeReason("atelier@lumen.example"),
  );
  await expect(reason).toBeFocused();
  const confirm = page.getByRole("button", {
    name: m.invitations.revokeConfirm,
  });
  await expect(confirm).toHaveAttribute("aria-disabled", "true");
  await reason.selectOption({
    label: m.invitations.revokeReasons.no_longer_needed,
  });
  await confirm.click();
  await expect(table.locator("tr[data-row-note]")).toHaveCount(0);
  expect(posted).toEqual([
    { path: "revoke", body: { reasonCode: "no_longer_needed" } },
  ]);

  // « Réinviter » puts the expired one back into the form, sends nothing
  posted.length = 0;
  await table
    .getByRole("button", {
      name: m.invitations.reinviteOf("hello@velo-urbain.example"),
    })
    .click();
  await expect(email).toBeFocused();
  await expect(email).toHaveValue("hello@velo-urbain.example");
  await expect(form.getByLabel(m.invitations.proposedRole)).toHaveValue(
    "advertiser",
  );
  await expect(form.getByLabel(m.invitations.language)).toHaveValue("en");
  expect(posted).toEqual([]);
  expect(page.url()).not.toContain("velo-urbain");
  await expectNoAxeViolation(page, "invitations, formulaire prérempli");
});

test("E21.5-T01 to E21.5-T03, E21.5-CA02, E21.5-CA03, RUK-T3, RUK-T1: the internal accounts, the break-glass notice and row, no gesture on a line, an admin invitation led to its dual control", async ({
  page,
}) => {
  const admin = await seedInternal(page, "admin", "Inès");
  const address = `${runTag("admininvite")}-${randomUUID().slice(0, 6)}@influxx.example.test`;
  await page.route("**/api/v1/bo/internal-accounts", async (route) => {
    // the reader's own line as served (its address), and the break-glass account the local base does not hold
    const served = (await (await route.fetch()).json()) as {
      accounts: { id: string }[];
    };
    return route.fulfill({
      json: {
        accounts: [
          ...served.accounts.filter(
            (account) => account.id === admin.accountId,
          ),
          {
            id: randomUUID(),
            firstName: "SECOURS",
            email: "secours@influxx.example.test",
            role: "admin",
            secondFactorActive: true,
            active: true,
            breakGlass: true,
            absence: null,
            ownedAccounts: 0,
          },
        ],
      },
    });
  });

  // E21.4-CA01: an administrator is pointed to the internal accounts from the member invitations
  await page.goto(bo("/invitations"));
  await page
    .getByRole("link", { name: m.invitations.memberToTeam.link })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    m.internalAccounts.title,
  );
  await expect(
    page.getByText(
      `${m.internalAccounts.namedPerson} ${m.internalAccounts.byInvitation}`,
    ),
  ).toBeVisible();
  // E21.5-CA02: the permanent notice, the row said in words; E21.5-CA03: no gesture on any line (E21-Q17)
  await expect(page.locator("main")).toContainText(
    m.internalAccounts.breakGlass,
  );
  const accounts = page.getByRole("table", { name: m.internalAccounts.title });
  await expect(accounts.locator("tr[data-break-glass]")).toContainText(
    m.internalAccounts.breakGlassState,
  );
  await expect(
    accounts.getByRole("row").filter({ hasText: "Inès" }),
  ).toContainText(`Inès ${m.internalAccounts.you}`);
  await expect(accounts.getByRole("button")).toHaveCount(0);
  await expect(page.getByText("Désactiver")).toHaveCount(0);

  // RUK-T3, E21.5-CA04: an admin invitation, its link shown once, led to its dual control, then revoked
  await page.getByRole("button", { name: m.internalAccounts.invite }).click();
  const form = page.getByRole("form", {
    name: m.invitations.internalTitle,
  });
  await expect(form.getByLabel(m.invitations.email)).toBeFocused();
  await form.getByLabel(m.invitations.email).fill(address);
  await form
    .getByLabel(m.invitations.role)
    .selectOption({ label: m.roles.admin });
  await form
    .getByLabel(m.common.reason)
    .selectOption({ label: m.invitations.reasons.new_team_member });
  await form.getByRole("button", { name: m.invitations.create }).click();
  const created = page.getByRole("region", {
    name: m.invitations.createdFor(address),
  });
  await expect(created.getByText(m.invitations.adminPending)).toBeVisible();
  const link = (await created.locator("code").textContent()) ?? "";
  expect(link).not.toBe("");
  await expect(page.getByText(link, { exact: true })).toHaveCount(1);
  const invitations = page.getByRole("table", {
    name: m.invitations.listTitle,
  });
  const line = invitations.getByRole("row").filter({ hasText: address });
  await expect(line).toContainText(
    m.invitations.internalStates.awaiting_dual_control,
  );
  await expect(line).not.toContainText(link);
  await created
    .getByRole("link", { name: m.invitations.openDualControl })
    .click();
  await expect(page).toHaveURL(/\/double-validation\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    m.dualControl.requestTitle,
  );

  await page.goto(bo("/comptes-internes"));
  await expect(page.getByText(link, { exact: true })).toHaveCount(0);
  await invitations
    .getByRole("button", { name: m.invitations.revokeOf(address) })
    .click();
  await page
    .getByLabel(m.invitations.revokeReason(address))
    .selectOption({ label: m.invitations.revokeReasons.no_longer_needed });
  await page.getByRole("button", { name: m.invitations.revokeConfirm }).click();
  await expect(invitations.locator("tr[data-row-note]")).toHaveCount(0);
  await expect(
    invitations.getByRole("row").filter({ hasText: address }),
  ).toContainText(m.invitations.internalStates.revoked);
});

// DS-10 (D73; 18 §12.1 TD6.1 to TD6.4; 17b §1.4, §1.7; 02 §21.5 point 8): the shell of the backoffice,
// mounted once by (app)/layout.tsx. The breakpoints are read in the tokens (18 §12.5 point 5): md and
// lg in tokens.css (packages/ui, through support/work-zone.ts), the height of the window too small in the
// bo-small variant of tokens-backoffice.css.
const BACKOFFICE_STYLES = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "backoffice",
  "src",
  "styles",
);
const MD = parseInt(BREAKPOINTS.get("--breakpoint-md") ?? "", 10);
const MIN_HEIGHT = parseInt(
  /\(height < (\d+)px\)/.exec(
    readFileSync(path.join(BACKOFFICE_STYLES, "tokens-backoffice.css"), "utf8"),
  )?.[1] ?? "",
  10,
);

/** The environment word of the band, whichever the run is (16 RG118). */
const ENVIRONMENT_WORD = new RegExp(
  Object.values(m.shell.environment).join("|"),
);

function mainNavigation(page: Page) {
  return page.getByRole("navigation", { name: m.nav.label });
}

/** A line of the rail: its label, then the figures the counters may have written (E04.1-CA06, CA07). */
function railLine(label: string): RegExp {
  return new RegExp(
    `^${label}(\\s*(\\d+|${m.shell.emptyQueue}))?(\\s*\\d+ ${m.shell.overdue})?$`,
  );
}

/** The sub-entries of « Files » an agent sees, as the rail writes them (D109). */
const FILES_LINES = [
  m.nav.rail.brandReviewQueue,
  m.nav.rail.creatorReviewQueue,
  m.nav.rail.portfolioQueue,
  m.nav.verificationCreators,
  m.nav.verificationBrands,
  m.nav.verificationDisputes,
  m.nav.identifierChanges,
  m.nav.rail.campaignReviewQueue,
  m.nav.teamSelectionQueue,
  m.nav.introductionQueue,
  m.nav.reportsQueue, // L4H: the reports queue, file 10
  m.nav.documentsQueue, // L4I: the documents queue, file 11
  m.nav.detectionsQueue, // L4H: the detections to classify
  m.nav.directQueue, // L4J: the direct exchanges without an agent, file 16
  m.nav.syncFailures,
].map(railLine);

test("TD6.1, E04.1-T03, E04.1-CA02, E04.1-CA06: one main navigation, no admin entry for an agent, the skip link first, the focus on the h1 after a navigation", async ({
  page,
}) => {
  expect([MD, LG, MIN_HEIGHT].every(Number.isFinite)).toBe(true);
  await seedInternal(page, "agent", "Elio");
  const served = page.waitForResponse((response) =>
    response.url().endsWith("/v1/bo/queues/overview"),
  );
  await page.goto(bo("/accueil"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    m.home.title,
  );
  await expect(page.getByRole("navigation")).toHaveCount(1);
  const nav = mainNavigation(page);
  // « Files » unfolded on the dashboard (D109), nothing reserved to an admin among its lines.
  await expect(nav.getByRole("link")).toHaveText([
    m.nav.dashboard,
    railLine(m.nav.queues),
    ...FILES_LINES,
    m.nav.conversations, // L4G: the agent's own conversations, for every agent
    m.nav.accounts,
    m.nav.creatorSearch,
    m.nav.alerts, // L4H: the event alerts entry, for every agent
  ]);
  await expect(nav.getByRole("link", { name: m.nav.admin })).toHaveCount(0);
  // the total of « Files » is the one served to the role, without the actions awaiting (CA63)
  const overview = (await (await served).json()) as {
    dualControl: unknown;
    totals: { pending: number };
  };
  expect(overview.dualControl).toBeNull();
  await expect(
    nav.getByRole("link", { name: railLine(m.nav.queues) }),
  ).toHaveText(
    new RegExp(`^${m.nav.queues}\\s*${overview.totals.pending}(\\D|$)`),
  );
  await expect(nav.locator("[aria-current=page]")).toHaveText(m.nav.dashboard);

  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: m.nav.skip })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();

  // A client navigation: the rail stays, the focus goes to the h1 of the new page.
  await nav.getByRole("link", { name: m.nav.accounts }).click();
  await expect(page).toHaveURL(bo("/inscrits"));
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveText(m.accounts.title);
  await expect(heading).toBeFocused();
  // The screens of the entry, as its sub-entries in the same <nav> (D74): the screen is current.
  await expect(page.getByRole("navigation")).toHaveCount(1);
  await expect(nav.locator("[aria-current=page]")).toHaveText(m.nav.signups);
  await expect(nav.getByRole("link")).toHaveText([
    m.nav.dashboard,
    railLine(m.nav.queues),
    m.nav.conversations,
    m.nav.accounts,
    m.nav.signups,
    m.nav.memberInvitations,
    m.nav.creatorSearch,
    m.nav.alerts,
  ]);
});

test("L2C-16: an admin reaches the brand profile queue through Files, the first of its screens, as an agent does", async ({
  page,
}) => {
  await seedInternal(page, "admin", "Alix");
  await page.goto(bo("/accueil"));
  const nav = mainNavigation(page);
  await nav.getByRole("link", { name: railLine(m.nav.queues) }).click();
  await expect(page).toHaveURL(bo("/files/profils-marque"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    m.queue.profiles_advertiser,
  );
  // Files opens its first screen and shows its three as sub-entries, that one current (D74, L2E-21)
  await expect(nav.locator("[aria-current=page]")).toHaveText(
    railLine(m.nav.rail.brandReviewQueue),
  );
  await expect(
    nav.getByRole("link", { name: m.nav.verificationCreators }),
  ).toBeVisible();
  await expect(
    nav.getByRole("link", { name: m.nav.verificationBrands }),
  ).toBeVisible();
  // the list answers an admin: a table or the empty queue, never an error
  await expect(
    page
      .getByRole("table", { name: m.queueList.tableLabel })
      .or(page.getByText(m.queueList.emptyTitle)),
  ).toBeVisible();
  await expect(page.getByText(m.queueList.error)).toHaveCount(0);
});

test("L2C-17, RUJ-T3: an admin lifts a colleague's claim with a typed reason and takes the entry, by one call and one new opening; the holder is told at the next opening", async ({
  page,
}) => {
  const admin = await seedInternal(page, "admin", "Alix");
  const owner = await seedColleague("agent", "Noa");
  const holder = await seedColleague("agent", "Marie");
  const held = await seedReviewEntry({
    ownerAgentId: owner.accountId,
    name: `Maison ${runTag("lift")}`,
    dueInMinutes: 200,
    heldByAgentId: holder.accountId,
  });
  const r = m.queueReview;
  const calls = watchClaimCalls(page, held.entryId);
  await page.goto(bo(`/files/profils-marque/${held.entryId}`));
  const facts = page.locator("[data-decision-facts]");
  await expect(facts).toContainText(/En cours — Marie, depuis /);
  await page.getByRole("button", { name: r.force.button }).click();
  // a typed reason is asked for; the lifting is the administrator's, then the entry is his to decide
  await page.getByRole("button", { name: r.force.confirm }).click();
  await expect(page.getByText(r.force.required)).toBeVisible();
  // RUJ-T3: no reason, no call
  expect(calls.actions()).toEqual(["open"]);
  await page
    .getByRole("radio", { name: r.force.reasons.holder_absent })
    .check();
  await page.getByRole("button", { name: r.force.confirm }).click();
  await expect(page.getByText(r.notices.lifted_by_you("Marie"))).toBeVisible();
  // RUJ-T3: one forced release with its reason, then one opening that takes the entry
  expect(calls.actions()).toEqual(["open", "force-release", "open"]);
  expect(calls.sent[1]?.body).toEqual({ reasonCode: "holder_absent" });
  await expect(facts).toContainText(/prise en charge par vous à /);
  await expect(
    page.getByRole("button", { name: new RegExp(`^${r.decision.publish}`) }),
  ).toBeVisible();
  expect((await reviewEntryFacts(held.entryId)).claimedBy).toBe(
    admin.accountId,
  );
  const lines = await registerLinesBy(
    "queue.claim_forced_release",
    admin.accountId,
  );
  expect(lines.at(-1)?.payload).toMatchObject({
    reason_code: "holder_absent",
    holder_account_id: holder.accountId,
  });
});

test("TD6.2, RUC-T8, RUC-AX, E19.1-T01, E19.1-T02, E19.1-T06 (RU-20, E19.1), E19.1-CA01, E19.1-CA02, E19.1-CA03, E19.1-CA04, E19.1-CA05: the rail from lg, the compact list from md, the workstation screen below md or below 500 px high; arriving there opens nothing; a page that holds a claim or a typing stays mounted, hidden, and comes back as it was; any other is unmounted, and none reached while small is mounted", async ({
  page,
}) => {
  await seedInternal(page, "admin", "Rémi");
  await page.goto(bo("/inscrits"));
  const table = page.getByRole("table", { name: m.accounts.title });
  await expect(table).toBeVisible();
  const nav = mainNavigation(page);
  const workstation = page.getByRole("heading", {
    level: 1,
    name: m.shell.workstationOnly.title,
  });

  // From lg: the rail at the left edge, from the top of the window.
  for (const width of [LG, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(nav.getByRole("link")).toHaveText([
      m.nav.dashboard,
      railLine(m.nav.queues),
      m.nav.conversations,
      m.nav.accounts,
      m.nav.signups,
      m.nav.memberInvitations,
      m.nav.creatorSearch,
      m.nav.alerts,
      m.nav.admin,
    ]);
    const box = await nav.boundingBox();
    const main = await page.locator("#main").boundingBox();
    expect(box?.x ?? Infinity).toBeLessThan(main?.x ?? 0);
    await expect(workstation).toHaveCount(0);
  }

  // From md to lg: the same single <nav>, a horizontal list under the band, every link reachable.
  for (const width of [MD, LG - 1]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(mainNavigation(page)).toHaveCount(1);
    // The entries and the sub-entries of Comptes, with the alerts of L4H, every one in the window (its lines: TN7).
    const links = nav.getByRole("link");
    await expect(links).toHaveCount(9);
    for (const link of await links.all()) {
      await expect(link).toBeInViewport();
    }
    const band = await page.locator("header").first().boundingBox();
    const box = await nav.boundingBox();
    expect(box?.y ?? 0).toBeGreaterThanOrEqual(
      (band?.y ?? 0) + (band?.height ?? 0) - 1,
    );
    await expect(table).toBeVisible();
    await expect(workstation).toHaveCount(0);
    expect(await pageScrollsSideways(page)).toBe(false);
  }

  // Below md wide, or below 500 px high (a phone held sideways): no business content at all.
  for (const [width, height] of [
    [MD - 1, 900],
    [375, 812],
    [LG, MIN_HEIGHT - 1],
    [844, 390],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(workstation).toBeVisible();
    // E19 §2 (U-J5): 24 px between the parts of the body, 24 above and 32 below
    const body = page.locator("main");
    await expect(body).toHaveCSS("row-gap", "24px");
    await expect(body).toHaveCSS("padding-top", "24px");
    await expect(body).toHaveCSS("padding-bottom", "32px");
    // nothing was typed nor claimed: the page is unmounted, not only hidden (RU-20)
    await expect(page.locator("#main")).toHaveCount(0);
    await expect(mainNavigation(page)).toHaveCount(0);
    await expect(page.getByRole("table")).toHaveCount(0);
    await expect(
      page.getByRole("heading", { level: 1, name: m.accounts.title }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: m.shell.signOut }),
    ).toBeVisible();
    await expect(page.locator("body")).toContainText(ENVIRONMENT_WORD);
    expect(await pageScrollsSideways(page)).toBe(false);
  }

  // Exactly 500 px high: the whole backoffice.
  await page.setViewportSize({ width: LG, height: MIN_HEIGHT });
  await expect(workstation).toHaveCount(0);
  await expect(table).toBeVisible();

  const owner = await seedColleague("agent", "Noa");
  const mine = await seedReviewEntry({
    ownerAgentId: owner.accountId,
    name: `Maison ${runTag("small")}`,
    dueInMinutes: 200,
  });
  const openings: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/open")) {
      openings.push(request.url());
    }
  });
  const words = m.shell.workstationOnly;
  const title = page.getByRole("heading", { level: 1, name: words.title });
  const signOut = page.getByRole("button", { name: m.shell.signOut });
  const wide = { width: 1440, height: 900 };
  const narrow = { width: MD - 1, height: 900 };

  // arrival: neither claim nor read, one main, one h1, the first Tab on the one action, of 44 px
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(bo(`/files/profils-marque/${mine.entryId}`));
  await expect(title).toBeVisible();
  await expect(page.getByText(words.unopened)).toBeVisible();
  await expect(page.locator("main")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("#main, aside")).toHaveCount(0);
  // the one navigation is the phone's two links (D58, L4K), not the rail
  await expect(mainNavigation(page)).toHaveCount(0);
  await expect(
    page.getByRole("navigation", { name: m.phone.navLabel }),
  ).toHaveCount(1);
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: m.phone.views.introductionQueue }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(signOut).toBeFocused();
  expect((await signOut.boundingBox())?.height).toBe(44);
  expect(openings).toEqual([]);
  expect((await reviewEntryFacts(mine.entryId)).claimedBy).toBeNull();

  // large: the page mounts and claims, as on any arrival
  await page.setViewportSize(wide);
  const comment = page.getByLabel(m.queueReview.decision.comment);
  await expect(comment).toBeVisible();
  await expect(title).toHaveCount(0);
  expect(openings).toHaveLength(1);

  // the claim alone keeps it, even under a modal dialog; the sign-out stays within reach
  await page
    .getByRole("button", { name: m.shell.shortcuts, exact: true })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.setViewportSize(narrow);
  await expect(page.getByText(words.kept)).toBeVisible();
  await expect(comment).toBeAttached();
  await expect(comment).toBeHidden();
  await expectNoAxeViolation(page, "fenêtre trop petite, page gardée", {
    wcag22: true,
  });
  await page.keyboard.press("Escape");
  await expect(page.getByText(words.kept)).toBeVisible();
  // no key reaches what is hidden: ‹l› would give the claim back unseen
  await page.keyboard.press("l");
  await signOut.focus();
  await expect(signOut).toBeFocused();
  await signOut.click({ trial: true });
  await page.setViewportSize(wide);
  await expect(title).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(bo(`/files/profils-marque/${mine.entryId}`));
  expect((await reviewEntryFacts(mine.entryId)).claimedBy).not.toBeNull();

  // what was typed comes back as it was, and nothing was opened again
  await comment.fill("Saisie à garder.");
  await page.setViewportSize(narrow);
  await expect(comment).toBeHidden();
  await page.setViewportSize(wide);
  await expect(comment).toBeVisible();
  await expect(comment).toHaveValue("Saisie à garder.");
  expect(openings).toHaveLength(1);

  // behind the screen, the keys of the shell leave the kept page where it is
  await comment.blur();
  await page.setViewportSize(narrow);
  await expect(page.getByText(words.kept)).toBeVisible();
  await page.keyboard.press("g");
  await page.keyboard.press("c");
  await expect(page).toHaveURL(bo(`/files/profils-marque/${mine.entryId}`));

  // with a typing alone (no claim), kept
  await page.setViewportSize(wide);
  await mainNavigation(page)
    .getByRole("link", { name: m.nav.accounts })
    .click();
  const search = page.getByLabel(m.accounts.search, { exact: true });
  await search.fill("introuvable");
  await page.setViewportSize(narrow);
  await expect(page.getByText(words.kept)).toBeVisible();
  await expect(search).toHaveValue("introuvable");

  // another page reached while small (the history) is not mounted: C67's h1 takes the focus
  await page.goBack();
  await expect(page).toHaveURL(bo(`/files/profils-marque/${mine.entryId}`));
  await expect(page.getByText(words.unopened)).toBeVisible();
  await expect(page.locator("#main")).toHaveCount(0);
  await expect(title).toBeFocused();
  expect(openings).toHaveLength(1);
});

/** The links of the sub-menu nested in the <li> of `entry` (D74). */
function subEntriesIn(page: Page, entry: string) {
  return mainNavigation(page)
    .getByRole("listitem")
    .filter({ has: page.getByRole("link", { name: entry, exact: true }) })
    .getByRole("list")
    .getByRole("link");
}

/** The widths of the matrix of sn-fiche (critère de fin, ligne 7). */
const SN_WIDTHS = [320, 375, 768, 1024, 1440] as const;

test("TN7: the screens of the active entry as sub-entries of the rail, a second line at 900 px, one landmark and one aria-current (D74)", async ({
  page,
}) => {
  await seedInternal(page, "admin", "Noé");
  const record = await seedSignup({
    tag: runTag("tn7"),
    role: "creator",
    countryCode: "FR",
    language: "fr",
    consent: true,
  });
  const nav = mainNavigation(page);
  const current = page.locator("[aria-current]");

  // 1 440 px: Comptes on its list and on a record, Inscrits current; then Administration.
  for (const address of ["/inscrits", `/inscrits/${record}`]) {
    await page.goto(bo(address));
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("navigation")).toHaveCount(1);
    await expect(subEntriesIn(page, m.nav.accounts)).toHaveText([
      m.nav.signups,
      m.nav.memberInvitations,
    ]);
    await expect(current).toHaveCount(1);
    await expect(current).toHaveText(m.nav.signups);
    await expect(
      nav.getByRole("link", { name: m.nav.accounts, exact: true }),
    ).not.toHaveAttribute("aria-current");
  }
  await page.goto(bo("/reglages/apollo"));
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(subEntriesIn(page, m.nav.admin)).toHaveText([
    m.nav.internalAccounts,
    m.nav.apollo,
    m.nav.searchSettings,
    m.nav.registrySources,
    m.nav.health,
  ]);
  await expect(nav.getByRole("link", { name: m.nav.signups })).toHaveCount(0);
  await expect(current).toHaveCount(1);
  await expect(current).toHaveText(m.nav.apollo);

  // The failures, a queue of their own (E21.1): under Files (D109). The view shown says `true`, never `page` (TD5.1).
  await page.goto(bo(FAILURES_PATH));
  const currentPage = page.locator('[aria-current="page"]');
  await expect(currentPage).toHaveCount(1);
  await expect(currentPage).toHaveText(railLine(m.nav.syncFailures));
  await expect(
    page
      .getByRole("list", { name: m.syncFailures.views })
      .locator("a[aria-current]"),
  ).toHaveAttribute("aria-current", "true");
  await expect(
    page.getByRole("list", { name: m.shell.breadcrumb }).getByRole("listitem"),
  ).toHaveText([m.nav.queues, m.nav.syncFailures]);

  // 900 px: Comptes and its sub-entries on a line of their own, at their place, never scrolling.
  await page.goto(bo("/inscrits"));
  await page.setViewportSize({ width: 900, height: 900 });
  await expect(
    page.getByRole("table", { name: m.accounts.title }),
  ).toBeVisible();
  const topOf = async (name: string): Promise<number> =>
    (await nav.getByRole("link", { name, exact: true }).boundingBox())?.y ??
    NaN;
  const dashboardTop = await topOf(m.nav.dashboard);
  const accountsTop = await topOf(m.nav.accounts);
  expect(accountsTop).toBeGreaterThan(dashboardTop);
  expect(await topOf(m.nav.signups)).toBeGreaterThanOrEqual(accountsTop - 1);
  expect(await topOf(m.nav.admin)).toBeGreaterThan(accountsTop);
  for (const link of await nav.getByRole("link").all()) {
    await expect(link).toBeInViewport();
  }
  expect(await pageScrollsSideways(page)).toBe(false);
  await expect(current).toHaveCount(1);

  // One landmark from md, none on the "poste de travail" screen (F7, unchanged).
  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(mainNavigation(page)).toHaveCount(width < MD ? 0 : 1);
    await expect(page.locator("[aria-current]:visible")).toHaveCount(
      width < MD ? 0 : 1,
    );
  }
});

test("TN8: two screens with a sub-menu pass axe (WCAG 2.1 and 2.2 AA) at the five widths of the matrix", async ({
  page,
}) => {
  await seedInternal(page, "admin", "Lou");
  for (const [address, screen] of [
    ["/inscrits", "inscrits"],
    ["/double-validation", "doubles validations"],
  ] as const) {
    await page.goto(bo(address));
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    for (const width of SN_WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await pageScrollsSideways(page)).toBe(false);
      await expectNoAxeViolation(page, `${screen} à ${String(width)} px`, {
        wcag22: true,
      });
    }
  }
});

test("RUC-T4, RUC-AN2: the shell at 1 440 px measures as drawn (E04.1-CA01, E04.1-CA10), writes its environment, its breadcrumb and one aria-current; `g` then a letter reaches an entry, never from a field nor behind the list of the shortcuts, which `?` and the button open and which gives the focus back", async ({
  page,
}) => {
  await seedInternal(page, "admin", "Ada");
  await page.goto(bo("/accueil"));
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveText(m.home.title);
  const crumbs = page.getByRole("list", { name: m.shell.breadcrumb });
  await expect(crumbs).toHaveCount(0);

  // the dashboard declares no key: its list is the shell's, the entries then the rows and the help
  await page.keyboard.press("?");
  const shellList = page.getByRole("dialog", { name: m.shell.help.title });
  await expect(shellList.locator("dd")).toHaveText([
    m.nav.dashboard,
    m.nav.queues,
    m.nav.conversations,
    m.nav.accounts,
    m.nav.creatorSearch,
    m.nav.alerts,
    m.nav.admin,
    m.shell.help.rows,
    m.shell.help.open,
    m.shell.help.help,
  ]);
  await expect(shellList.locator("kbd")).toHaveText([
    ...["g", "t", "g", "f", "g", "m", "g", "c", "g", "s", "g", "e", "g", "a"],
    ...["j", "k", m.shell.help.openKey, m.shell.help.helpKey],
  ]);
  await page.keyboard.press("Escape");
  await expect(shellList).toBeHidden();

  const band = page.locator("header").first().locator(":scope > div").first();
  await expect(band).toContainText(ENVIRONMENT_WORD);
  const bandBox = await band.boundingBox();
  expect(bandBox?.x).toBe(240);
  expect(Math.abs((bandBox?.height ?? 0) - 40.7)).toBeLessThanOrEqual(1);
  expect(rgbaOf(await computed(band, "background-color"))).toEqual(
    await tokenColor(page, "--color-bo-env-nonprod-bg"),
  );
  const rail = await page.locator("aside").boundingBox();
  expect([rail?.x, rail?.width, rail?.height]).toEqual([0, 240, 900]);
  expect(
    await page.locator("#main").evaluate((main) => {
      const box = main.getBoundingClientRect();
      const style = getComputedStyle(main);
      const start = parseFloat(style.paddingLeft);
      return [
        box.x + start,
        box.width - start - parseFloat(style.paddingRight),
      ];
    }),
  ).toEqual([288, 1104]);

  // AN-4: the entries of the rail move their colours alone
  const moved = await mainNavigation(page)
    .getByRole("link", { name: m.nav.accounts })
    .evaluate((link) => getComputedStyle(link).transitionProperty);
  for (const forbidden of ["all", "height", "width"]) {
    expect(moved.split(", ")).not.toContain(forbidden);
  }

  // « g » then c: Comptes, the h1 of its screen focused, under its breadcrumb
  await page.keyboard.press("g");
  await page.keyboard.press("c");
  await expect(page).toHaveURL(bo("/inscrits"));
  await expect(heading).toBeFocused();
  await expect(crumbs.getByRole("listitem")).toHaveText([
    m.nav.accounts,
    m.nav.signups,
  ]);
  await expect(page.locator("[aria-current]")).toHaveCount(1);

  // typed in a field, both keys are the field's own
  const search = page.getByLabel(m.accounts.search, { exact: true });
  await search.pressSequentially("gt?");
  await expect(search).toHaveValue("gt?");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(bo("/inscrits"));
  await heading.focus();

  const opener = page.getByRole("button", {
    name: m.shell.shortcuts,
    exact: true,
  });
  await opener.click();
  const list = page.getByRole("dialog", { name: m.shell.help.title });
  const help = m.shell.help;
  // the screen of the registered members declares its keys (E16.2): the list holds those
  await expect(list.locator("dd")).toHaveText([
    m.queueList.keyRows.move,
    m.queueList.keyRows.open,
    m.queueList.keyRows.help,
  ]);
  await expect(list.locator("kbd")).toHaveText([
    ...["j", "k", help.openKey, help.helpKey],
  ]);
  // the cross and the button close alike; the button takes the focus
  const close = list
    .getByRole("button", { name: help.close })
    .filter({ hasText: help.close });
  await expect(close).toBeFocused();
  await page.keyboard.press("g");
  await page.keyboard.press("t");
  await expect(page).toHaveURL(bo("/inscrits"));
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
  await expect(opener).toBeFocused();

  // from the button too: a letter without an entry does nothing, the next one is read
  await page.keyboard.press("g");
  await page.keyboard.press("d");
  await page.keyboard.press("g");
  await page.keyboard.press("t");
  await expect(page).toHaveURL(bo("/accueil"));
  await expect(heading).toBeFocused();
  await page.keyboard.press("?");
  await expect(list).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
});

test("RUC-AX: the shell, its surtitles and the list of its shortcuts pass axe (WCAG 2.2 AA) without a sideways scroll from 768 to 1 440 px, as does the screen under 768 px", async ({
  page,
}) => {
  await seedInternal(page, "agent", "Axel");
  await page.goto(bo("/files/profils-marque"));
  const nav = mainNavigation(page);
  const surtitle = m.shell.navGroups.verifications;
  await expect(
    nav.getByRole("list", { name: surtitle }).getByRole("link"),
  ).toHaveCount(4);
  await expect(page.getByText(m.queueList.loading)).toHaveCount(0);
  for (const width of [1440, 1280, LG, MD]) {
    await page.setViewportSize({ width, height: 900 });
    // RU-19: in the strip, the surtitles are read and not seen
    const seen = await nav
      .getByText(surtitle, { exact: true })
      .evaluate((element) => element.getBoundingClientRect().width > 1);
    expect(seen, `surtitle at ${String(width)} px`).toBe(width >= LG);
    expect(await pageScrollsSideways(page)).toBe(false);
    if (width >= LG) {
      await expectNoAxeViolation(page, `coquille à ${String(width)} px`, {
        wcag22: true,
      });
    }
  }
  await page.setViewportSize({ width: LG, height: 900 });
  await page
    .getByRole("button", { name: m.shell.shortcuts, exact: true })
    .first()
    .click();
  // read once it has faded in: axe measures the colours as they are drawn
  await expect(page.getByRole("dialog")).toHaveCSS("opacity", "1");
  await expectNoAxeViolation(page, "raccourcis de la coquille à 1024 px", {
    wcag22: true,
  });
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: m.shell.workstationOnly.title,
    }),
  ).toBeVisible();
  await expectNoAxeViolation(page, "coquille sous 768 px", { wcag22: true });
});

test("RUC-T6, RUC-AX: a record lays its properties in a column of 352 px beside the content from 1 280 px, which scrolls with the page, and under it below; the identified view is a bar of 4 px in its own hue, a zone with no ground, a block on its soft ground; the reads of a history are folded; axe finds nothing at 1 024, 1 280 and 1 440 px", async ({
  page,
}) => {
  // the board of the components (outside the shell, no session): RecordLayout has no screen before RUK
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(bo("/state-board/record"));
  const record = page.locator(
    '[data-board-state="actions"] [data-record-layout]',
  );
  const side = record.locator("[data-record-side]");
  const main = side.locator("xpath=preceding-sibling::div[1]");
  await expect(side).toHaveAttribute("aria-label", "Propriétés du compte");
  const boxes = async () => {
    const [content, column] = await Promise.all([
      main.boundingBox(),
      side.boundingBox(),
    ]);
    if (content === null || column === null) {
      throw new Error("the record is not drawn");
    }
    return { content, column };
  };
  const wide = await boxes();
  expect(Math.round(wide.column.width)).toBe(352);
  expect(wide.column.x).toBeGreaterThan(wide.content.x + wide.content.width);
  // never sticky (asked by the founder): the column scrolls with the page
  await expect(side).toHaveCSS("position", "static");

  const zone = page.locator('[data-identified-frame="zone"]');
  const bar = zone.locator("[data-identified-bar]");
  expect(Math.round((await bar.boundingBox())?.width ?? 0)).toBe(4);
  await expect(bar).toHaveCSS("background-color", "rgb(167, 139, 250)");
  await expect(zone).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(zone.locator("[data-identified-bar] + div")).toHaveCSS(
    "background-color",
    "rgba(0, 0, 0, 0)",
  );
  const block = page.locator('[data-identified-frame="block"]');
  await expect(block.locator("[data-identified-bar] + div")).toHaveCSS(
    "background-color",
    "rgb(23, 18, 31)",
  );
  await expect(page.locator("[data-timeline-reads]")).not.toHaveAttribute(
    "open",
    "",
  );
  for (const width of [1440, 1280, LG]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await pageScrollsSideways(page)).toBe(false);
    await expectNoAxeViolation(page, `fiche (planche) à ${String(width)} px`, {
      wcag22: true,
    });
  }
  // below 1 280 px the properties come under the content, at its width
  const narrow = await boxes();
  expect(narrow.column.y).toBeGreaterThanOrEqual(
    narrow.content.y + narrow.content.height,
  );
  expect(Math.round(narrow.column.width)).toBe(
    Math.round(narrow.content.width),
  );
});

test("TD6.3: the banners are read again at each client navigation; the environment is always written", async ({
  page,
  browser,
}) => {
  const other = await otherBrowser(browser);
  await seedInternal(other, "admin", "Yaël");
  const admin = await seedInternal(page, "admin", "Sami");
  try {
    await page.goto(bo("/accueil"));
    const band = page.locator("header").first();
    await expect(band).toContainText(ENVIRONMENT_WORD);
    await expect(
      page.getByRole("status").filter({ hasText: m.peerControlBanner }),
    ).toHaveCount(0);

    // The other admins leave; the next click shows the banner, without a reload.
    await onlyAdmin(admin.accountId);
    await page.evaluate(() => {
      (window as unknown as { stayed: boolean }).stayed = true;
    });
    await mainNavigation(page)
      .getByRole("link", { name: m.nav.accounts })
      .click();
    await expect(page).toHaveURL(bo("/inscrits"));
    await expect(
      page.getByRole("status").filter({ hasText: m.peerControlBanner }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => (window as unknown as { stayed?: boolean }).stayed,
      ),
    ).toBe(true);
    await expect(band).toContainText(ENVIRONMENT_WORD);
  } finally {
    await restoreAdmins();
    await other.context().close();
  }
});

test("TD6.4, E19.1-T03, E04.1-CA02, E19.1-CA04: without a session a click goes to sign-in; after sign-out, the signed-out screen, its h1 focused, no navigation", async ({
  page,
}) => {
  await seedInternal(page, "agent", "Jade");
  await page.goto(bo("/accueil"));
  await expect(mainNavigation(page)).toBeVisible();
  await page.context().clearCookies();
  await mainNavigation(page)
    .getByRole("link", { name: m.nav.accounts })
    .click();
  await expect(page).toHaveURL(bo("/"));

  await seedInternal(page, "agent", "Jade");
  await page.goto(bo("/accueil"));
  await page.getByRole("button", { name: m.shell.signOut }).click();
  const done = page.getByRole("heading", { level: 1, name: m.logout.done });
  await expect(done).toBeVisible();
  await expect(done).toBeFocused();
  await expect(page.getByRole("navigation")).toHaveCount(0);
});

test("DS-10: the home of an admin passes axe (WCAG 2.2 AA) at 1024 and 1440 px", async ({
  page,
}) => {
  await seedInternal(page, "admin", "Inès");
  await page.goto(bo("/accueil"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    m.home.title,
  );
  // The home reads (alerts included) run server-side after the h1 shows; the
  // next test deactivates this admin (`onlyAdmin`), so wait for them to end.
  const alerts = page.getByRole("region", { name: m.home.alertsTitle });
  await expect(alerts).toBeVisible();
  await expect(alerts.getByText(m.common.loading)).toHaveCount(0);
  await expect(alerts.getByText(m.home.alertsError)).toHaveCount(0);
  await expect(page.getByText(m.common.loading)).toHaveCount(0);
  for (const width of [LG, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(mainNavigation(page)).toBeVisible();
    await expectNoAxeViolation(page, `accueil à ${String(width)} px`, {
      wcag22: true,
    });
  }
});

test("DS-12b, E21.6-T01, E21.3-CA02, E21.3-CA07, E21.6-CA02, E21.7-CA04, RUK-T3: the dual control, the settings, the internal accounts and the technical health pass axe (WCAG 2.2 AA) at 1024 and 1440 px; an open request is said, and a single administrator asks no change of the search", async ({
  page,
}) => {
  const admin = await seedInternal(page, "admin", "Zoé");
  const excludedBefore = await apolloSetting("apollo_excluded_countries");
  const axeAt = async (screen: string): Promise<void> => {
    for (const width of [LG, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await pageScrollsSideways(page)).toBe(false);
      await expectNoAxeViolation(page, `${screen} à ${String(width)} px`, {
        wcag22: true,
      });
    }
  };
  try {
    await onlyAdmin(admin.accountId);

    // A pending request (the weakened form, the one that holds a countdown) and its list.
    await restoreApolloSetting("apollo_excluded_countries", ["DE"]);
    await page.goto(bo("/reglages/apollo"));
    const exclusions = page.getByRole("region", {
      name: m.apollo.countries,
    });
    await expect(exclusions.getByRole("listitem")).toHaveText([
      m.apollo.countryTag(country("DE"), "DE"),
    ]);
    await axeAt("réglages Apollo");
    await addExcludedCountry(exclusions, "IT");
    await exclusions
      .getByLabel(m.common.reason)
      .selectOption({ label: m.apollo.reasons.legal_restriction });
    await exclusions.getByRole("button", { name: m.apollo.change }).click();
    await expect(page).toHaveURL(/\/double-validation\/[0-9a-f-]{36}$/);
    await expect(
      page.getByRole("status").filter({ hasText: m.dualControl.degraded }),
    ).toBeVisible();
    await axeAt("double validation en mode différé");
    const requestPath = new URL(page.url()).pathname;

    // E21.6-CA02: the open request is said on the settings screen, with the way to its own screen.
    await page.goto(bo("/reglages/apollo"));
    await expect(
      page.locator(`[data-pending-request] a[href="${requestPath}"]`),
    ).toHaveText(m.invitations.openDualControl);

    // RUK-T3: the search settings have no degraded mode; alone, the change is refused and nothing is asked.
    await page.goto(bo("/reglages/recherche"));
    const anonymity = page.getByRole("form", {
      name: m.searchSettings.anonymity.title,
    });
    const k = anonymity.getByLabel(m.searchSettings.anonymity.label);
    await anonymity.getByText(m.searchSettings.change, { exact: true }).click();
    await k.fill(String(Number(await k.inputValue()) === 50 ? 49 : 50));
    await anonymity
      .getByLabel(m.searchSettings.reasonLabel)
      .selectOption({ label: m.searchSettings.reasons.founder_decision });
    await axeAt("réglages de la recherche");
    await anonymity
      .getByRole("button", { name: m.searchSettings.submit })
      .click();
    await expect(anonymity.getByRole("alert")).toContainText(
      m.dualControl.noPeerAdmin,
    );
    expect(new URL(page.url()).pathname).toBe("/reglages/recherche");

    await page.goto(bo("/double-validation"));
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await axeAt("liste des doubles validations");

    await page.goto(bo("/comptes-internes"));
    await expect(
      page.getByRole("heading", { level: 1, name: m.internalAccounts.title }),
    ).toBeVisible();
    await expect(page.getByText(m.common.loading)).toHaveCount(0);
    await axeAt("comptes internes");

    await page.goto(bo("/sante-technique"));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      m.health.title,
    );
    await expect(page.getByText(m.health.loading)).toHaveCount(0);
    await axeAt("santé technique");
  } finally {
    await restoreApolloSetting("apollo_excluded_countries", excludedBefore);
    await restoreAdmins();
  }
});

// The RK milestone (D75; 18 §12.6, TK1 to TK6; jalons/rk-fiche.md R1 to R4): the rendered state of
// the KEO charter on the backoffice, read on the real element in the state it concerns (helpers of
// support/rendering.ts, shared with charter-rendering.spec.ts). A case that the code before the
// milestone fails is a test.fail() named after the commit that frees it (RK-n), which turns it into
// a plain test; an absence is a case of its own (R2).

/**
 * The small buttons of the screens (RK-4: sober, neither glow nor zoom); one not found fails. « Chercher » is read out and
 * drawn only when focused (E16-Q07): it takes the focus first. The small secondary is the retry of a list that failed.
 */
const SMALL_BUTTONS = [
  { path: "/inscrits", name: m.accounts.searchSubmit, focus: true },
  { path: "/invitations", name: m.invitations.inviteMember },
  { path: "/inscrits", name: m.common.retry, failing: true },
] as const;

/** The reads of the list of the registered members fail: its retry is drawn (E16.2-S13). */
async function failTheList(page: Page): Promise<void> {
  await page.route("**/api/v1/bo/accounts/search", (route) =>
    route.fulfill({ status: 503, json: {} }),
  );
}

function signInButton(page: Page) {
  return page.getByRole("button", { name: m.login.submit });
}

/** The sign-in page, its h1 focused on arrival (DS-11): the standalone screen of the backoffice. */
async function openSignIn(page: Page): Promise<void> {
  await page.goto(bo("/"));
  await expect(
    page.getByRole("heading", { level: 1, name: m.login.title }),
  ).toBeFocused();
}

/** Two sign-ups of one tag, their list on screen: the rows of the dense table (TK6). */
async function twoRows(page: Page, name: string) {
  const tag = runTag(name);
  for (const role of ["creator", "advertiser"] as const) {
    await seedSignup({
      tag,
      role,
      countryCode: "BE",
      language: "fr",
      consent: true,
    });
  }
  await seedInternal(page, "agent", "Lina");
  await openList(page, tag);
  const rows = accountRows(page);
  await expect(rows).toHaveCount(2);
  await page.mouse.move(1, 1);
  return {
    rows,
    firstCell: (index: number) => rows.nth(index).locator("td").first(),
  };
}

/** The layers of an inset shadow of 2 px on the left, in the brand green (TK6.2). */
async function rowIndicators(page: Page, cell: Locator) {
  const green = await brandGreen(page);
  return visibleShadows(await computed(cell, "box-shadow")).filter(
    (layer) =>
      layer.inset && layer.x === 2 && layer.y === 0 && sameColor(layer, green),
  );
}

test("TK1.1 (backoffice): the sign-in button glows in the brand green at rest, wider on hover", async ({
  page,
}) => {
  await openSignIn(page);
  await expectGreenGlow(page, signInButton(page));
});

test("TK1.1 (backoffice): no glow on a disabled or unavailable button, at rest nor on hover", async ({
  page,
}) => {
  await openSignIn(page);
  const button = signInButton(page);
  for (const state of ["disabled", "aria-disabled"] as const) {
    await button.evaluate((element, attribute) => {
      element.setAttribute(attribute, "true");
    }, state);
    await expectNoGlow(button, { force: true });
    await page.mouse.move(1, 1);
    await button.evaluate((element, attribute) => {
      element.removeAttribute(attribute);
    }, state);
  }
});

test("TK1.2 (backoffice): the sign-in button grows to 1.03 on hover and shrinks to 0.98 while pressed", async ({
  page,
}) => {
  await openSignIn(page);
  await expectZoomAndPress(page, signInButton(page));
});

test("TK1.2 (backoffice): neither zoom nor press under reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openSignIn(page);
  await expectStill(page, signInButton(page));
});

test("TK1.2 (backoffice): neither zoom nor press on a disabled button", async ({
  page,
}) => {
  await openSignIn(page);
  const button = signInButton(page);
  await button.evaluate((element) => element.setAttribute("disabled", ""));
  await expectStill(page, button, { force: true });
});

test("EC-RK-REC-1 (backoffice): a live button shows the hand, a disabled one the not-allowed cursor", async ({
  page,
}) => {
  await openSignIn(page);
  const button = signInButton(page);
  expect(await computed(button, "cursor"), "live").toBe("pointer");
  await button.evaluate((element) => element.setAttribute("disabled", ""));
  expect(await computed(button, "cursor"), "disabled").toBe("not-allowed");
});

test("UX-1 (backoffice): the sign-in screen drawn in the KEO typefaces, Manrope loaded", async ({
  page,
}) => {
  await openSignIn(page);
  await expectKeoTypefaces(
    page,
    page.getByRole("heading", { level: 1 }),
    signInButton(page),
  );
});

test("UX-1 (backoffice): a screen of the space drawn in the KEO typefaces, Manrope loaded", async ({
  page,
}) => {
  await seedInternal(page, "agent", "Noa");
  await page.goto(bo("/accueil"));
  await expectKeoTypefaces(
    page,
    page.getByRole("heading", { level: 1 }),
    page.getByRole("button", { name: m.shell.signOut }),
  );
});

test("TK1.3 (backoffice): the primary button in 700", async ({ page }) => {
  await openSignIn(page);
  expect(await computed(signInButton(page), "font-weight")).toBe("700");
});

test("TK1.3 (backoffice): the secondary button and the text button in 600", async ({
  page,
}) => {
  await openSignIn(page);
  const text = page.getByRole("button", { name: m.login.useRecoveryCode });
  expect(await computed(text, "font-weight"), "text button").toBe("600");
  await page.goto(bo("/introuvable-rk"));
  const secondary = page.getByRole("link", { name: m.errorPages.home });
  expect(await computed(secondary, "font-weight"), "secondary").toBe("600");
});

test("TK1.4: the small buttons of the screens stay sober: neither glow nor zoom, at rest, on hover, pressed", async ({
  page,
}) => {
  await seedInternal(page, "agent", "Sacha");
  for (const small of SMALL_BUTTONS) {
    const { path: screen, name } = small;
    if ("failing" in small) {
      await failTheList(page);
    }
    await page.goto(bo(screen));
    const button = page.getByRole("button", { name, exact: true }).first();
    if ("focus" in small) {
      await button.focus();
    }
    await expect(button, `${screen}: ${name}`).toBeVisible();
    await expectNoGlow(button);
    await expectStill(page, button);
    await page.unroute("**/api/v1/bo/accounts/search");
  }
});

/**
 * The five button classes of the backoffice, each on a real button of a screen (UX-2; 20 §11.8,
 * state D). The secondary button is reachable as a link only (the not-found page: its buttons sit
 * on the recovery-codes step, behind an activation that no seed gives), and a link takes no
 * `disabled`: it is read with `aria-disabled` alone (EC-RK-UX4-1).
 */
const DISABLED_LOOKS = [
  {
    name: "small primary",
    filled: true,
    attributes: ["aria-disabled", "disabled"],
    open: async (page: Page) => {
      // RUK-08: the invitations moved to ui/Button; « Chercher » (drawn when focused, E16-Q07) keeps the class
      await seedInternal(page, "agent", "Ugo");
      await page.goto(bo("/inscrits"));
      const button = page.getByRole("button", {
        name: m.accounts.searchSubmit,
        exact: true,
      });
      await button.focus();
      return button;
    },
  },
  {
    name: "small secondary",
    filled: true,
    attributes: ["aria-disabled", "disabled"],
    open: async (page: Page) => {
      await seedInternal(page, "agent", "Ugo");
      await failTheList(page);
      await page.goto(bo("/inscrits"));
      return page.getByRole("button", { name: m.common.retry, exact: true });
    },
  },
  {
    name: "sign-in primary",
    filled: true,
    attributes: ["aria-disabled", "disabled"],
    open: async (page: Page) => {
      await openSignIn(page);
      return signInButton(page);
    },
  },
  {
    name: "secondary (link)",
    filled: true,
    attributes: ["aria-disabled"],
    open: async (page: Page) => {
      await page.goto(bo("/introuvable-rk"));
      return page.getByRole("link", { name: m.errorPages.home });
    },
  },
  {
    name: "text",
    filled: false,
    attributes: ["aria-disabled", "disabled"],
    open: async (page: Page) => {
      await openSignIn(page);
      return page.getByRole("button", { name: m.login.useRecoveryCode });
    },
  },
] as const;

for (const look of DISABLED_LOOKS) {
  test(`UX-2 (backoffice): the ${look.name} button looks disabled with ${look.attributes.join(" and ")}, at rest and on hover`, async ({
    page,
  }) => {
    const button = await look.open(page);
    await expect(button).toBeVisible();
    const disabledGround = await tokenColor(page, "--color-action-disabled-bg");
    const disabledText = await tokenColor(page, "--color-text-disabled");
    if (disabledGround === null || disabledText === null) {
      throw new Error("a disabled token is not declared");
    }
    for (const attribute of look.attributes) {
      await button.evaluate((element, name) => {
        element.setAttribute(name, name === "disabled" ? "" : "true");
      }, attribute);
      for (const state of ["at rest", "on hover"]) {
        if (state === "on hover") await button.hover({ force: true });
        await settled(button);
        const where = `${look.name} ${attribute} ${state}`;
        const ground = rgbaOf(await computed(button, "background-color"));
        const text = rgbaOf(await computed(button, "color"));
        const border = rgbaOf(await computed(button, "border-top-color"));
        if (ground === null || text === null || border === null) {
          throw new Error(`${where}: an unread color`);
        }
        if (look.filled) {
          expect(sameColor(ground, disabledGround), `${where}: ground`).toBe(
            true,
          );
          expect(ground.a, `${where}: ground opaque`).toBe(1);
        } else {
          expect(ground.a, `${where}: no ground`).toBe(0);
        }
        expect(sameColor(text, disabledText), `${where}: text`).toBe(true);
        if (look.name.includes("secondary")) {
          expect(border.a, `${where}: border transparent`).toBe(0);
        }
        expect(
          visibleShadows(await computed(button, "box-shadow")),
          `${where}: no shadow`,
        ).toEqual([]);
        expect(await drawnRatio(button), `${where}: ratio`).toBeCloseTo(1, 3);
      }
      await expectStill(page, button, { force: true });
      await page.mouse.move(1, 1);
      await button.evaluate((element, name) => {
        element.removeAttribute(name);
      }, attribute);
    }
  });
}

test("TK1.5 (backoffice): a card is rounded at 16 px", async ({ page }) => {
  await openSignIn(page);
  const card = page.locator("form").first();
  for (const corner of [
    "top-left",
    "top-right",
    "bottom-right",
    "bottom-left",
  ]) {
    expect(await computed(card, `border-${corner}-radius`), corner).toBe(
      "16px",
    );
  }
});

test("TK2.1 (backoffice), the screen container carries the glow, whole, the only one of the page", async ({
  page,
}) => {
  await openSignIn(page);
  expectWholeGlow("sign-in", await glowFacts(page));
});

test("TK2.2 (backoffice), the glow without an edge, 16 to 25/255 over the page under the centre", async ({
  page,
}) => {
  await openSignIn(page);
  expectSoftGlow("sign-in at 1440 px", await glowProbe(page));
});

test("TK2.3 (backoffice): no sideways scroll at 375 and 768 px, the glow drawn", async ({
  page,
}) => {
  await openSignIn(page);
  for (const width of [375, 768]) {
    await page.setViewportSize({ width, height: 800 });
    const facts = await sidewaysFacts(page);
    expect(facts.glows, `${width} px: the glow drawn`).toBeGreaterThan(0);
    expect(facts.overflow, `${width} px`).toBeLessThanOrEqual(0);
  }
});

/** A work page of the backoffice, an agent seeded: the dashboard, whose h1 sits straight in <main>. */
async function openWorkPage(page: Page) {
  await seedInternal(page, "agent", "Eden");
  await page.goto(bo("/accueil"));
  await expect(
    page.getByRole("heading", { level: 1, name: m.home.title }),
  ).toBeVisible();
}

test("TK2.1 (backoffice), the container of a work page carries the glow, whole, the only one", async ({
  page,
}) => {
  await openWorkPage(page);
  const facts = await glowFacts(page);
  expectWholeGlow("home", facts);
  // Whatever its content (loading included), the container is as high as the glow.
  expect(
    parseFloat(await computed(page.locator("main"), "min-height")),
    "home: min-height of the container",
  ).toBeGreaterThanOrEqual(facts?.glowHeight ?? Infinity);
});

test("TK2.2 (backoffice), the glow of a work page without an edge, 16 to 25/255 over the page", async ({
  page,
}) => {
  await openWorkPage(page);
  expectSoftGlow("home at 1440 px", await glowProbe(page));
});

test("TK2.3 (backoffice), a work page: no sideways scroll at 375 and 768 px, the glow drawn at 768 only", async ({
  page,
}) => {
  await openWorkPage(page);
  await page.setViewportSize({ width: 768, height: 800 });
  const work = await sidewaysFacts(page);
  expect(work.drawn, "768 px: the glow drawn").toBe(1);
  expect(work.overflow, "768 px").toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 375, height: 800 });
  const small = await sidewaysFacts(page);
  expect(small.drawn, "375 px: the workstation screen has no glow").toBe(0);
  expect(small.overflow, "375 px").toBeLessThanOrEqual(0);
});

test("TK3.3 (backoffice): the h1 tightened by --tracking-heading, a negative token", async ({
  page,
}) => {
  await openSignIn(page);
  await expectHeadingTracking(page, page.getByRole("heading", { level: 1 }));
});

test("TK3.3 (backoffice), a section title (h2) tightened by --tracking-heading, a negative token", async ({
  page,
}) => {
  await seedInternal(page, "agent", "Eden");
  // the titles of the dashboard are those of its blocks (C03 `bo`), left at their natural spacing
  await page.goto(bo("/invitations"));
  await expectHeadingTracking(
    page,
    page.getByRole("heading", { level: 2 }).first(),
  );
});

test("TK3.3 (backoffice), a block title (h3) in Manrope 700", async ({
  page,
}) => {
  await seedInternal(page, "admin", "Ilian");
  await page.goto(bo("/sante-technique"));
  await expect(page.getByText(m.health.loading)).toHaveCount(0);
  const heading = page.getByRole("heading", { level: 3 }).first();
  await expect(heading).toBeVisible();
  expect(firstFamily(await computed(heading, "font-family"))).toBe(
    await displayFamily(page),
  );
  expect(await computed(heading, "font-weight")).toBe("700");
});

test("TK3.4 (backoffice), the html smoothed (antialiased)", async ({
  page,
}) => {
  await openSignIn(page);
  expect(await computed(page.locator("html"), "-webkit-font-smoothing")).toBe(
    "antialiased",
  );
});

test("TK5.1 (backoffice), on arrival, the h1 focused without a ring", async ({
  page,
}) => {
  await openSignIn(page);
  expect((await focusedElement(page))?.outlineStyle).toBe("none");
});

/** The dashboard of a seeded agent, drawn (its h1 written) before any key is pressed. */
async function openDashboard(page: Page): Promise<void> {
  await seedInternal(page, "agent", "Mila");
  await page.goto(bo("/accueil"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    m.home.title,
  );
}

test("TK5.1 (backoffice): after a click in the rail, the h1 focused without a ring", async ({
  page,
}) => {
  await openDashboard(page);
  await mainNavigation(page)
    .getByRole("link", { name: m.nav.accounts })
    .click();
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveText(m.accounts.title);
  await expect(heading).toBeFocused();
  expect((await focusedElement(page))?.outlineStyle).toBe("none");
});

test("TK5.1 (backoffice), after Enter on a link of the rail, the h1 focused without a ring", async ({
  page,
}) => {
  await openDashboard(page);
  await mainNavigation(page)
    .getByRole("link", { name: m.nav.accounts })
    .focus();
  await page.keyboard.press("Enter");
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveText(m.accounts.title);
  await expect(heading).toBeFocused();
  expect((await focusedElement(page))?.outlineStyle).toBe("none");
});

test("TK5.1 (backoffice), after the skip link, main focused without a ring", async ({
  page,
}) => {
  await openDashboard(page);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: m.nav.skip })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
  expect((await focusedElement(page))?.outlineStyle).toBe("none");
});

test("TK5.2 (backoffice): at Tab, a link, a button, a field and the region of a table keep a ring of 2 px, never covered", async ({
  page,
}) => {
  const { rows } = await twoRows(page, "tk52");
  await expect(rows.first()).toBeVisible();
  // The walk starts at the head of the page: the link of a row draws its ring as the marker of its
  // row (TK6.2), the links with an outline of their own are those of the rail.
  await page.getByRole("link", { name: m.nav.skip }).focus();
  const seen = new Set<string>();
  for (let press = 0; press < 80 && seen.size < 4; press += 1) {
    await page.keyboard.press("Tab");
    // The centre of the element's first fragment: « Ouvrir la fiche » wraps on two lines in its
    // cell, and the centre of its whole box falls between them, on the cell itself.
    const focus = await page.evaluate(() => {
      const element = document.activeElement;
      if (element === null) return null;
      const style = getComputedStyle(element);
      const box =
        element.getClientRects()[0] ?? element.getBoundingClientRect();
      const top = document.elementFromPoint(
        box.x + box.width / 2,
        box.y + box.height / 2,
      );
      return {
        kind:
          element.getAttribute("role") === "region"
            ? "region"
            : element.tagName.toLowerCase(),
        outlineStyle: style.outlineStyle,
        outlineWidth: parseFloat(style.outlineWidth),
        covered: top === null || !(top === element || element.contains(top)),
      };
    });
    if (
      focus === null ||
      !["a", "button", "input", "region"].includes(focus.kind) ||
      seen.has(focus.kind)
    ) {
      continue;
    }
    seen.add(focus.kind);
    expect(focus.outlineStyle, focus.kind).not.toBe("none");
    expect(focus.outlineWidth, focus.kind).toBeGreaterThanOrEqual(2);
    expect(focus.covered, `${focus.kind} is covered`).toBe(false);
  }
  expect([...seen].sort()).toEqual(["a", "button", "input", "region"]);
});

test("TK6.1: the head of the dense table lighter than its rows, in Manrope 700", async ({
  page,
}) => {
  const { rows } = await twoRows(page, "tk61");
  const head = page
    .getByRole("table", { name: m.accounts.title })
    .locator("thead th")
    .first();
  const ground = async (cell: Locator) =>
    cell.evaluate((element) => {
      for (
        let node: Element | null = element;
        node !== null;
        node = node.parentElement
      ) {
        const color = getComputedStyle(node).backgroundColor;
        if (!/^rgba\(.*,\s*0\)$|^transparent$/.test(color)) return color;
      }
      return getComputedStyle(document.body).backgroundColor;
    });
  const headGround = rgbaOf(await ground(head));
  const rowGround = rgbaOf(await ground(rows.first().locator("td").first()));
  if (headGround === null || rowGround === null) {
    throw new Error("unread grounds");
  }
  expect(luminance(headGround), "the head lighter").toBeGreaterThan(
    luminance(rowGround),
  );
  expect(firstFamily(await computed(head, "font-family"))).toBe(
    await displayFamily(page),
  );
  expect(await computed(head, "font-weight")).toBe("700");
});

test("TK6.2: a hovered row marked by 2 px of the brand green on its first cell", async ({
  page,
}) => {
  const { rows, firstCell } = await twoRows(page, "tk62-hover");
  await hovered(rows.first());
  await expect
    .poll(async () => (await rowIndicators(page, firstCell(0))).length)
    .toBe(1);
});

test("TK6.2: a row whose link has the keyboard focus marked by 2 px of the brand green", async ({
  page,
}) => {
  const { rows, firstCell } = await twoRows(page, "tk62-focus");
  await rows.first().getByRole("link", { name: m.accounts.openRecord }).focus();
  expect(await rowIndicators(page, firstCell(0))).toHaveLength(1);
});

test("TK6.2: no row marked at rest, nor the neighbour of the hovered one", async ({
  page,
}) => {
  const { rows, firstCell } = await twoRows(page, "tk62-none");
  expect(await rowIndicators(page, firstCell(0)), "at rest").toEqual([]);
  expect(await rowIndicators(page, firstCell(1)), "at rest").toEqual([]);
  await hovered(rows.first());
  expect(
    await rowIndicators(page, firstCell(1)),
    "the neighbour of the hovered row",
  ).toEqual([]);
});

test("L3G-E2: an administrator asks to change the thresholds of the critical mass and another administrator confirms it on the dual control screen (D84, L3ES-2; 03 PD2)", async ({
  page,
}) => {
  const searchSettings = m.searchSettings;
  const number = new Intl.NumberFormat("fr-FR");
  originalThresholds = await withSql(async (sql) => {
    const [row] = await sql<{ value: unknown }[]>`
      select value from search.search_settings where key = 'critical_mass_thresholds'`;
    return row?.value ?? null;
  });
  const current = originalThresholds as {
    publishedProfiles: number;
    perTopic: number;
  };
  const wanted = String(current.publishedProfiles + 1);

  // The search settings change under a peer's control or not at all (10 RG2, D38 Q2): the peer who can confirm is
  // seeded here, never an admin another journey happens to have left active (a request without one is refused).
  await seedColleague("admin", "Noa");
  await seedInternal(page, "admin", "Ilan");
  await page.goto(bo("/reglages/recherche"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    searchSettings.title,
  );
  // the opening is read, never decided here by a counter (CA60), and the register note is honest
  await expect(page.locator("[data-search-opening]")).toBeVisible();
  await expect(page.locator("main")).toContainText(searchSettings.historyNote);

  const form = page.getByRole("form", {
    name: searchSettings.mass.thresholdsTitle,
  });
  await expect(
    form.getByLabel(searchSettings.mass.publishedProfiles),
  ).toHaveValue(String(current.publishedProfiles));
  // the same value asks nothing; a reason is demanded
  await form.getByText(searchSettings.change, { exact: true }).click();
  await form.getByRole("button", { name: searchSettings.submit }).click();
  await expect(form).toContainText(searchSettings.problems.unchanged);
  await form.getByLabel(searchSettings.mass.publishedProfiles).fill(wanted);
  await form.getByRole("button", { name: searchSettings.submit }).click();
  await expect(form).toContainText(searchSettings.problems.reason);
  await form
    .getByLabel(searchSettings.reasonLabel)
    .selectOption({ label: searchSettings.reasons.founder_decision });
  await form.getByRole("button", { name: searchSettings.submit }).click();

  // The request waits for a peer: the proposed value is said, the requester has no confirmation to give.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    m.dualControl.requestTitle,
  );
  // RUK-07 (E21.3-S04): the action is the line « Action » of the properties, no longer a heading of its own.
  await expect(
    page
      .getByRole("definition")
      .filter({ hasText: m.dualControl.actions["search.change_setting"] }),
  ).toBeVisible();
  await expect(page.getByText(m.dualControl.awaitPeer)).toBeVisible();
  const requestUrl = page.url();

  // Another administrator (the session of the page is replaced by his) reads the same recap, the new value in
  // words, and confirms it.
  await seedInternal(page, "admin", "Maé");
  await page.goto(requestUrl);
  await expect(
    page.getByText(
      searchSettings.words.thresholds(
        number.format(current.publishedProfiles + 1),
        number.format(current.perTopic),
      ),
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("listitem").filter({
      hasText: m.dualControl.consequences.setting_changed,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: m.dualControl.confirm }).click();
  await expect(
    page.getByRole("status").filter({ hasText: m.dualControl.done(false) }),
  ).toBeVisible();

  // The base holds the new thresholds.
  const stored = await withSql(async (sql) => {
    const [row] = await sql<{ value: { publishedProfiles: number } }[]>`
      select value from search.search_settings where key = 'critical_mass_thresholds'`;
    return row?.value.publishedProfiles;
  });
  expect(stored).toBe(current.publishedProfiles + 1);
});
