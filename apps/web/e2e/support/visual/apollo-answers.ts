// The answers of the Apollo settings as proto-bo-admin.html draws them (RUK-09, E21.6, state `apollo`): the scope, the
// two excluded countries, the default legal basis without exception, and the one change still waiting (the exclusion of
// Switzerland), so that the state is compared on the same content whatever the shared local database holds. The
// overview that serves the rail answers with the dashboard's figures.
import type { Page } from "@playwright/test";
import { OVERVIEW } from "./dashboard-answers";
import { SETTLE_DELAY_MS } from "./neutralize";

export type ApolloState = "apollo";

export const APOLLO_PATH = "/reglages/apollo";

/** A fixed identifier by rank, so that the address of the request is the same at every window and every run. */
function idOf(rank: number): string {
  return `00000000-0000-4000-8000-${String(rank).padStart(12, "0")}`;
}

function at(day: number, hour: number, minute: number): string {
  return new Date(2026, 10, day, hour, minute).toISOString();
}

function row(setting: { key: string; value: unknown }) {
  return { setting, updatedAt: at(12, 12, 0), updatedBy: null };
}

const SETTINGS = [
  row({ key: "apollo_scope", value: "annonceurs_et_createurs_pro" }),
  row({ key: "apollo_excluded_countries", value: ["DE", "CA"] }),
  row({
    key: "apollo_legal_basis",
    value: { default: "consentement_requis", byCountry: [] },
  }),
];

const PENDING = {
  id: idOf(2),
  action: {
    code: "leads.change_apollo_setting",
    setting: { key: "apollo_excluded_countries", value: ["DE", "CA", "CH"] },
  },
  target: null,
  recap: {
    scope: { kind: "setting", count: 1 },
    consequences: ["setting_changed", "skipped_accounts_reevaluated"],
    reversible: true,
  },
  reasonCode: "legal_restriction",
  reasonNote: null,
  requestedBy: idOf(102),
  requestedAt: at(24, 9, 40),
  expiresAt: at(25, 9, 40),
  state: "pending",
  confirmation: null,
  executed: false,
  next: { kind: "await_peer" },
};

/** The requests answered with the mockup's, read again, the screen drawn and still. */
export async function showMockupApollo(page: Page): Promise<void> {
  await page.route("**/api/v1/bo/queues/overview", (route) =>
    route.fulfill({ json: OVERVIEW }),
  );
  await page.route("**/api/v1/bo/settings/apollo", (route) =>
    route.fulfill({ json: { settings: SETTINGS } }),
  );
  await page.route("**/api/v1/bo/dual-control", (route) =>
    route.fulfill({ json: { requests: [PENDING] } }),
  );
  await page.reload();
  await page.locator("main section[data-setting]").first().waitFor();
  await page.locator("main [data-pending-request]").waitFor();
  await page.mouse.move(0, 0);
  await page.clock.runFor(SETTLE_DELAY_MS);
  await page.evaluate(() => document.fonts.ready);
}
