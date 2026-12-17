// The answers of the queue of the synchronisation failures as proto-bo-admin.html draws it (RUK-06, E21.1): the three
// failed lines of « À traiter », the three lines of « Cas normaux » and the figures of the head and of the views, so
// that its two states are compared on the same content whatever the shared local database holds. The overview that
// serves the rail answers with the mockup's three failures. Instants are given on the 24/11/2026 in the zone of the
// browser, so that the attempts are those of the day.
import type { Page } from "@playwright/test";
import { OVERVIEW } from "./dashboard-answers";
import { SETTLE_DELAY_MS } from "./neutralize";

export type SyncFailuresState = "synchro" | "synchro-normaux";

export function syncFailuresPathOf(state: SyncFailuresState): string {
  return state === "synchro"
    ? "/files/echecs-synchronisation"
    : "/files/echecs-synchronisation?vue=cas-normaux";
}

const AS_OF = new Date(2026, 10, 24, 10, 0);

/** A fixed identifier by rank, so that the address of each line is the same at every window and every run. */
function idOf(rank: number): string {
  return `00000000-0000-4000-8000-${String(rank).padStart(12, "0")}`;
}

function failure(
  rank: number,
  publicName: string,
  role: "advertiser" | "creator",
  destination: "brevo" | "apollo",
  cause: string,
  attempts: number,
  [hour, minute]: readonly [number, number],
) {
  return {
    accountId: idOf(rank),
    role,
    publicName,
    destination,
    cause,
    setting: null,
    attempts,
    lastAttemptAt: new Date(2026, 10, 24, hour, minute).toISOString(),
  };
}

const FAILURES = [
  failure(
    1,
    "Vélo Urbain Bruxelles",
    "advertiser",
    "apollo",
    "access_key_refused",
    5,
    [8, 12],
  ),
  failure(
    2,
    "Profil 93JMS4",
    "creator",
    "brevo",
    "address_refused",
    3,
    [8, 14],
  ),
  failure(3, "Profil 6C2RTM", "creator", "brevo", "quota_exceeded", 2, [9, 2]),
];

const SUMMARY = {
  failed: { brevo: 2, apollo: 1 },
  oldestAt: new Date(AS_OF.getTime() - 1560 * 60_000).toISOString(),
  normalCases: { brevo: 0, apollo: 25 },
};

const SYNCED = {
  state: "synced",
  nature: "success",
  cause: "synced",
  setting: null,
  retryAt: null,
  lastAttemptAt: null,
};

function skippedRow(
  rank: number,
  publicName: string,
  role: "advertiser" | "creator",
  cause: string,
) {
  return {
    id: idOf(rank),
    createdAt: new Date(2026, 10, 22, 10, 0).toISOString(),
    role,
    status: "active",
    countryCode: "FR",
    preferredLanguage: "fr",
    declaredStatus: role === "advertiser" ? "business" : "individual",
    source: {
      viaInvitation: false,
      utmSource: null,
      utmMedium: null,
      utmCampaign: null,
      referrerDomain: null,
      heardFrom: null,
    },
    consent: null,
    sync: {
      brevo: SYNCED,
      apollo: {
        ...SYNCED,
        state: "skipped",
        nature: "normal_case",
        cause,
      },
    },
    owner: null,
    lastSeenAt: null,
    publicName,
  };
}

const SKIPPED = [
  skippedRow(4, "Kintsugi Studio", "advertiser", "country_excluded"),
  skippedRow(3, "Profil 6C2RTM", "creator", "no_consent"),
  skippedRow(5, "Profil 4FD8LZ", "creator", "out_of_apollo_scope_individual"),
];

/** The queue answered with the mockup's lines, read again; in « À traiter », its first two boxes checked. */
export async function showMockupSyncFailures(
  page: Page,
  state: SyncFailuresState,
): Promise<void> {
  await page.route("**/api/v1/bo/queues/overview", (route) =>
    route.fulfill({ json: OVERVIEW }),
  );
  await page.route("**/api/v1/bo/sync-failures/search", (route) =>
    route.fulfill({
      json: {
        asOf: AS_OF.toISOString(),
        items: FAILURES,
        nextCursor: null,
        summary: SUMMARY,
      },
    }),
  );
  await page.route("**/api/v1/bo/accounts/search", (route) =>
    route.fulfill({
      json: { items: SKIPPED, nextCursor: null, search: "none" },
    }),
  );
  await page.reload();
  await page.locator("main table tbody tr a").first().waitFor();
  await page.getByText("plus ancien").waitFor();
  if (state === "synchro") {
    const boxes = page.locator('main tbody input[type="checkbox"]');
    await boxes.nth(0).check();
    await boxes.nth(1).check();
    await page.getByText(/^2 sélectionnés/).waitFor();
    await page.evaluate(() => {
      (document.activeElement as HTMLElement | null)?.blur();
    });
    await page.mouse.move(0, 0);
  }
  await page.clock.runFor(SETTLE_DELAY_MS);
  await page.evaluate(() => document.fonts.ready);
}
