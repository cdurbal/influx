// The answers of the dashboard E04.1 as proto-bo-accueil.html draws them (RUJ-01b, RUJ-T4): the four reads
// of the page, with the figures and the names of the mockup, so that its two states are compared on the
// same content whatever the shared local database holds. Instants are given from « Arrêté à 09 h 41 » on the
// 22/11/2026, in the zone of the browser, as the mockup writes them.
import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { SETTLE_DELAY_MS } from "./neutralize";

const AS_OF = new Date(2026, 10, 22, 9, 41);

function before(minutes: number): string {
  return new Date(AS_OF.getTime() - minutes * 60_000).toISOString();
}

type Queue = [
  code: string,
  pending: number,
  oldest: number,
  overdue: number,
  unclaimed: number,
];

// The ten lines of « Files » that are queues (the ninth and tenth, failures and actions, come beside).
const QUEUES: readonly Queue[] = [
  ["profiles_advertiser", 6, 595, 1, 5],
  ["profiles_creator", 5, 370, 0, 4],
  ["portfolio_moderation", 12, 182, 0, 12],
  ["verification_creators", 7, 579, 1, 6],
  ["verification_brands", 3, 579, 1, 3],
  ["verification_disputes", 4, 598, 0, 4],
  ["identity_change_review", 0, 0, 0, 0],
  ["campaigns", 3, 320, 0, 2],
  ["team_selection", 1, 1560, 1, 1],
];

export const OVERVIEW = {
  asOf: AS_OF.toISOString(),
  queues: QUEUES.map(([queue, pending, oldest, overdue, unclaimed]) => ({
    queue,
    pending,
    oldestCreatedAt: pending === 0 ? null : before(oldest),
    overdue,
    unclaimed,
    lastDecidedAt: null,
    policy: {
      decisionMinutes: 480,
      claimTargetMinutes: null,
      escalateAfterMinutes: null,
      businessHours: true,
    },
  })),
  syncFailures: { brevo: 2, apollo: 1, oldestAt: before(1560) },
  dualControl: { pending: 2, oldestRequestedAt: before(79) },
  totals: { pending: 47, overdue: 4 },
};

function late(queue: string, label: string, minutes: number) {
  return {
    queue,
    entryId: randomUUID(),
    label,
    slaDueAt: before(minutes),
    claimedAt: null,
  };
}

function held(queue: string, label: string, hour: number, minute: number) {
  return {
    queue,
    entryId: randomUUID(),
    label,
    slaDueAt: before(-120),
    claimedAt: new Date(2026, 10, 22, hour, minute).toISOString(),
  };
}

/** `calm`: nothing past its deadline, nothing held (the state « calme »). */
function attention(calm: boolean) {
  return {
    asOf: AS_OF.toISOString(),
    overdue: {
      items: calm
        ? []
        : [
            late("profiles_advertiser", "Terre & Thé", 49),
            late("verification_creators", "Profil 7K3MQA", 72),
            late("verification_brands", "Maison Kintsugi", 125),
            late("team_selection", "Atelier Sève", 1440),
          ],
      more: false,
    },
    claims: {
      items: calm
        ? []
        : [
            held("profiles_advertiser", "Vélo Urbain Bruxelles", 9, 28),
            held("verification_creators", "Profil 6PRGS4", 9, 12),
          ],
      more: false,
    },
  };
}

const ACCOUNTS = [
  "Atelier Sève",
  "Maison 14271d48",
  "Kintsugi Studio",
  "Terre & Thé",
  ...Array.from({ length: 8 }, (_, rank) => `Maison 0000000${rank}`),
];

const ALERTS = {
  evaluatedAt: AS_OF.toISOString(),
  alerts: [
    ...ACCOUNTS.map((brandName) => ({
      code: "AL21",
      cause: "rate_limited",
      destination: null,
      setting: null,
      accountId: randomUUID(),
      brandName,
      count: 1,
      since: before(1427),
    })),
    {
      code: "AL26",
      cause: "queue_late",
      destination: "brevo",
      setting: null,
      count: 50,
      since: before(1423),
    },
    {
      code: "AL27",
      cause: "unsubscribe_gap",
      destination: null,
      setting: null,
      count: 4,
      since: before(1423),
    },
    {
      code: "AL23",
      cause: "selection_past_deadline",
      destination: null,
      setting: null,
      count: 1,
      since: before(1440),
    },
    {
      code: "AL22",
      cause: "k_blocked_share",
      destination: null,
      setting: null,
      count: 4400,
      since: before(1418),
    },
    {
      code: "AL65",
      cause: "counters_stale",
      destination: null,
      setting: null,
      count: 30,
      since: new Date(2026, 0, 1, 12).toISOString(),
    },
  ],
  newBrowserSignIns: [
    {
      accountId: randomUUID(),
      firstName: "Camille",
      signedInAt: new Date(2026, 10, 21, 23, 43).toISOString(),
      browser: "chrome.windows",
    },
  ],
  adminRoleGrants: [],
};

const COUNTERS = {
  day: "2026-11-22",
  signups: { total: 28, advertiser: 8, creator: 20 },
  topCountries: [
    { countryCode: "BE", count: 13 },
    { countryCode: "FR", count: 13 },
    { countryCode: "CH", count: 1 },
    { countryCode: "LU", count: 1 },
  ],
  otherCountries: 0,
  brevoWithinHour: { synced: 0, eligible: 2 },
  apolloWithin24Hours: { synced: 0, eligible: 2 },
  unhandledFailures: { brevo: 0, apollo: 0 },
};

/**
 * The reads of the dashboard answered with the mockup's figures, then the page read again: the lists of overdue
 * entries are empty (the mockup says no threshold of age), and the weekly review, which the mockup does not
 * draw, holds no week.
 */
export async function showMockupDashboard(
  page: Page,
  calm: boolean,
): Promise<void> {
  const answers: [string, object][] = [
    ["**/api/v1/bo/queues/overview", OVERVIEW],
    ["**/api/v1/bo/queues/attention", attention(calm)],
    ["**/api/v1/bo/alerts", ALERTS],
    ["**/api/v1/bo/accounts/counters", COUNTERS],
    [
      "**/api/v1/bo/dual-control/degraded",
      { weeks: 8, evaluatedAt: AS_OF.toISOString(), review: [] },
    ],
    [
      "**/api/v1/bo/queues/*/entries**",
      { asOf: AS_OF.toISOString(), items: [], nextCursor: null },
    ],
  ];
  for (const [url, json] of answers) {
    await page.route(url, (route) => route.fulfill({ json }));
  }
  await page.reload();
  await page.locator("main table tbody tr").first().waitFor();
  await page.locator("main section").last().waitFor();
  await page.clock.runFor(SETTLE_DELAY_MS);
  await page.evaluate(() => document.fonts.ready);
}
