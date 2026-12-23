// E04.1, the dashboard (docs/mvp/jalons/ruj, RUJ-01b; E04.1-T06, T08): the morning and the calm states,
// « Actualiser » and what it says, the errors block by block, axe. The reads of the dashboard are
// answered here: the local database is shared with the other journeys, so no state of it is the
// journey's own (backoffice-queue.spec.ts counts the real queues). Agents only: an admin belongs to
// backoffice.spec.ts (playwright.config.ts), where the blocks of an admin are proven (RUJ-T5).
import { OVERVIEW_QUEUE_CODES } from "@influx/contracts/backoffice-queues";
import type { Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { messages } from "../../backoffice/src/messages/fr";
import { expectNoAxeViolation } from "./support/axe";
import { retireInternals, seedInternal } from "./support/backoffice";
import { expect, test } from "./support/journey";
import { BACKOFFICE_ORIGIN } from "./support/servers";

const m = messages;
const t = m.home;

const AS_OF = "2026-11-22T08:41:00.000Z";
const CREATOR_ENTRY = randomUUID();
const CAMPAIGN_ENTRY = randomUUID();
const BRAND_ENTRY = randomUUID();

test.use({ viewport: { width: 1440, height: 900 } });

test.afterAll(async () => {
  await retireInternals();
});

function before(minutes: number): string {
  return new Date(Date.parse(AS_OF) - minutes * 60_000).toISOString();
}

/** Pending, past the deadline and without a holder, by queue; a queue absent here is empty. */
type Figures = Partial<
  Record<(typeof OVERVIEW_QUEUE_CODES)[number], [number, number, number]>
>;

// Past the deadline in two queues whose threshold of age the dashboard does not say: no list is read.
const MORNING: Figures = {
  profiles_advertiser: [6, 0, 5],
  profiles_creator: [12, 4, 9],
  verification_creators: [3, 0, 3],
  verification_brands: [1, 0, 1],
  identity_change_review: [2, 0, 2],
  campaigns: [5, 1, 4],
  team_selection: [1, 0, 1],
};

function overview(figures: Figures, failures = { brevo: 0, apollo: 0 }) {
  const queues = OVERVIEW_QUEUE_CODES.map((queue) => {
    const [pending, overdue, unclaimed] = figures[queue] ?? [0, 0, 0];
    return {
      queue,
      pending,
      oldestCreatedAt: pending === 0 ? null : before(595),
      overdue,
      unclaimed,
      lastDecidedAt: null,
      policy: {
        decisionMinutes: queue === "verification_disputes" ? 2880 : 480,
        claimTargetMinutes: null,
        escalateAfterMinutes: null,
        businessHours: queue !== "verification_disputes",
      },
    };
  });
  const failed = failures.brevo + failures.apollo;
  return {
    asOf: AS_OF,
    queues,
    syncFailures: { ...failures, oldestAt: failed === 0 ? null : before(1560) },
    dualControl: null,
    totals: {
      pending: queues.reduce((sum, row) => sum + row.pending, failed),
      overdue: queues.reduce((sum, row) => sum + row.overdue, 0),
    },
  };
}

function item(
  queue: string,
  entryId: string,
  label: string,
  minutesLate: number,
  claimedAt: string | null = null,
) {
  return {
    queue,
    entryId,
    label,
    slaDueAt: before(minutesLate),
    claimedAt,
  };
}

const ATTENTION = {
  asOf: AS_OF,
  overdue: {
    items: [
      item("profiles_creator", CREATOR_ENTRY, "Camille R.", 185),
      item("campaigns", CAMPAIGN_ENTRY, "Soldes d’hiver", 40),
    ],
    more: false,
  },
  claims: {
    items: [
      item("profiles_advertiser", BRAND_ENTRY, "Maison Lune", -120, before(12)),
    ],
    more: false,
  },
};

const NOTHING = { items: [], more: false };

function alert(code: string, cause: string, count: number) {
  return {
    code,
    cause,
    destination: "apollo",
    setting: null,
    count,
    since: before(1430),
  };
}

const ALERTS = {
  evaluatedAt: AS_OF,
  alerts: [
    alert("AL25", "access_key_refused", 3),
    alert("AL26", "queue_late", 5),
    { ...alert("AL23", "selection_past_deadline", 2), destination: null },
  ],
  newBrowserSignIns: [],
  adminRoleGrants: [],
};

const COUNTERS = {
  day: "2026-11-22",
  signups: { total: 12, advertiser: 4, creator: 8 },
  topCountries: [
    { countryCode: "FR", count: 6 },
    { countryCode: "BE", count: 2 },
  ],
  otherCountries: 4,
  brevoWithinHour: { synced: 98, eligible: 100 },
  apolloWithin24Hours: { synced: 40, eligible: 40 },
  unhandledFailures: { brevo: 2, apollo: 1 },
};

const ROUTES = {
  overview: "**/api/v1/bo/queues/overview",
  attention: "**/api/v1/bo/queues/attention",
  alerts: "**/api/v1/bo/alerts",
  counters: "**/api/v1/bo/accounts/counters",
} as const;

type Block = keyof typeof ROUTES;

/** What each read of the dashboard answers from now on; `null`: a failure of apps/api. */
type Answers = Record<Block, object | null>;

async function answer(page: Page, answers: Answers): Promise<void> {
  for (const block of Object.keys(ROUTES) as Block[]) {
    await page.route(ROUTES[block], (route) => {
      const body = answers[block];
      return body === null
        ? route.fulfill({
            status: 500,
            json: {
              error: {
                code: "internal_error",
                message: "refused",
                requestId: randomUUID(),
                details: [],
              },
            },
          })
        : route.fulfill({ json: body });
    });
  }
}

async function openDashboard(page: Page, answers: Answers): Promise<void> {
  await seedInternal(page, "agent", "Lou");
  await answer(page, answers);
  await page.goto(`${BACKOFFICE_ORIGIN}/accueil`);
}

function morning(): Answers {
  return {
    overview: overview(MORNING, { brevo: 2, apollo: 1 }),
    attention: ATTENTION,
    alerts: ALERTS,
    counters: COUNTERS,
  };
}

function region(page: Page, name: string) {
  return page.getByRole("region", { name, exact: true });
}

test("E04.1-T06, E04.1-CA13, E04.1-CA14, E04.1-CA16, E04.1-CA19: in the morning, what to handle now, then the files, the alerts and the day, each figure as served", async ({
  page,
}) => {
  await openDashboard(page, morning());
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.title);
  await expect(
    page.locator("main").getByRole("heading", { level: 2 }),
  ).toHaveText([
    t.attention.title,
    t.files.title,
    t.alertsCount(3, 3),
    t.countersTitle("22/11/2026"),
  ]);
  await expect(page.locator("main")).toContainText(
    new RegExp(`${t.stoppedAt} \\d{2} h \\d{2}`),
  );
  await expect(page.locator("main")).not.toContainText(t.degraded.title);

  // the late entries in red and words, then those the caller holds; each name leads to its decision
  const attention = region(page, t.attention.title);
  await expect(attention).toContainText(t.attention.late(2));
  await expect(attention).toContainText(t.attention.claims(1));
  await expect(attention).toContainText(t.attention.since("3 h 05"));
  await expect(attention).toContainText(/prise à \d{2} h \d{2}/);
  await expect(
    attention.getByRole("link", { name: "Camille R." }),
  ).toHaveAttribute("href", `/files/profils-createur/${CREATOR_ENTRY}`);

  // one line per file served to an agent, in the order of the rail: none of the actions to validate
  const files = region(page, t.files.title);
  const names = t.files.names;
  await expect(files.locator("tbody tr > td:first-child")).toHaveText([
    names.brandReviewQueue,
    names.creatorReviewQueue,
    names.portfolioQueue,
    names.verificationCreators,
    names.verificationBrands,
    names.verificationDisputes,
    names.identifierChanges,
    names.campaignReviewQueue,
    names.teamSelectionQueue,
    names.introductionQueue,
    names.syncFailures,
  ]);
  await expect(files).toContainText(
    `${t.files.delay("8 h ouvrées")}${t.files.delayException(names.verificationDisputes, "2 j en continu")}`,
  );
  const line = (name: string) =>
    files.getByRole("row").filter({ hasText: name }).getByRole("cell");
  await expect(line(names.creatorReviewQueue)).toHaveText([
    names.creatorReviewQueue,
    "12",
    "9 h 55",
    "4",
    "9",
  ]);
  await expect(line(names.portfolioQueue)).toHaveText([
    names.portfolioQueue,
    t.files.empty,
  ]);
  // nothing serves the late failures: no figure is made up for them
  await expect(line(names.syncFailures)).toHaveText([
    names.syncFailures,
    "3",
    "1 j 2 h",
    t.files.none,
    t.files.none,
  ]);

  const alerts = region(page, t.alertsCount(3, 3));
  await expect(alerts.getByRole("listitem")).toHaveCount(3);
  await expect(alerts.getByRole("listitem").first()).toContainText("AL25");
  await expect(alerts).toContainText(t.since("23 h 50"));
  await expect(
    alerts.getByRole("link", { name: m.alert.openTeamSelection }),
  ).toHaveAttribute("href", "/files/selections-equipe");

  // two shares, never added up; the one under its objective says it in words
  const day = region(page, t.countersTitle("22/11/2026"));
  await expect(day).toContainText(t.signups(12, 4, 8));
  await expect(day).toContainText("autres pays : 4");
  await expect(day).toContainText(
    `${t.share(98, 98, 100)}${t.belowObjectiveRead}`,
  );
  await expect(day).toContainText(t.share(100, 40, 40));
  await expect(day).toContainText(t.failures(2, 1));
  await expect(day.getByRole("link", { name: t.seeFailures })).toHaveAttribute(
    "href",
    "/files/echecs-synchronisation",
  );
});

test("E04.1-T06: « Actualiser » reads every block again, lights what changed and says it once; a failure keeps the figures", async ({
  page,
}) => {
  const answers = morning();
  await openDashboard(page, answers);
  const files = region(page, t.files.title);
  const brand = files
    .getByRole("row")
    .filter({ hasText: t.files.names.brandReviewQueue })
    .getByRole("cell");
  await expect(brand.nth(1)).toHaveText("6");
  const refresh = page.getByRole("button", { name: t.refresh });
  const said = page.locator("[data-announcer]");

  answers.overview = overview(
    { ...MORNING, profiles_advertiser: [7, 0, 6] },
    { brevo: 2, apollo: 1 },
  );
  await refresh.click();
  await expect(brand.nth(1)).toHaveText("7");
  await expect(said).toHaveText(
    new RegExp(
      `actualisé à \\d{2} h \\d{2} : ${t.newEntry(t.files.names.brandReviewQueue).replace(".", "\\.")}`,
    ),
  );
  await expect(
    files.locator('[data-figure="brandReviewQueue.pending"]'),
  ).toHaveClass(/animate-flash-strong/);
  await expect(
    files.locator('[data-figure="creatorReviewQueue.pending"]'),
  ).not.toHaveClass(/animate-flash-strong/);
  // under reduced motion nothing is animated
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(
    files.locator('[data-figure="brandReviewQueue.pending"]'),
  ).toHaveCSS("animation-name", "none");

  await refresh.click();
  await expect(said).toContainText(t.unchanged);

  answers.counters = null;
  await refresh.click();
  await expect(
    page.getByRole("alert").filter({ hasText: /Actualisation impossible/ }),
  ).toBeVisible();
  // the figures of the day read before are still there
  await expect(page.locator("main")).toContainText(t.signups(12, 4, 8));
});

test("E04.1-T06, T08, E04.1-CA13: the calm state says so in words and passes axe (WCAG 2.2 AA), as the morning does, at 1024 and 1440 px", async ({
  page,
}) => {
  const answers: Answers = {
    overview: overview({}),
    attention: { asOf: AS_OF, overdue: NOTHING, claims: NOTHING },
    alerts: { ...ALERTS, alerts: [] },
    counters: COUNTERS,
  };
  await openDashboard(page, answers);
  await expect(region(page, t.attention.title)).toContainText(t.attention.calm);
  await expect(
    region(page, t.files.title).getByText(t.files.empty),
  ).toHaveCount(11);
  await expect(region(page, t.alertsTitle)).toContainText(t.noAlert);
  for (const state of ["calme", "matin"]) {
    if (state === "matin") {
      Object.assign(answers, morning());
      await page.reload();
      await expect(region(page, t.attention.title)).toContainText(
        t.attention.late(2),
      );
    }
    for (const width of [1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await expectNoAxeViolation(page, `${state} à ${String(width)} px`, {
        wcag22: true,
      });
    }
  }
});

test("E04.1-CA21: each block loads and fails on its own, without holding back the others", async ({
  page,
}) => {
  const answers: Answers = { ...morning(), attention: null, counters: null };
  await openDashboard(page, answers);
  const failure = (words: string) =>
    page.getByRole("alert").filter({ hasText: words });
  await expect(failure(t.attention.error)).toBeVisible();
  await expect(failure(t.countersError)).toBeVisible();
  await expect(region(page, t.files.title)).toContainText("12");
  await expect(region(page, t.alertsCount(3, 3))).toContainText("AL25");

  Object.assign(answers, { ...morning(), overview: null, alerts: null });
  await page.reload();
  await expect(failure(m.queueSummary.error)).toBeVisible();
  await expect(failure(t.alertsError)).toBeVisible();
  await expect(region(page, t.attention.title)).toContainText("Camille R.");
  await expect(page.locator("main")).toContainText(t.signups(12, 4, 8));
});
