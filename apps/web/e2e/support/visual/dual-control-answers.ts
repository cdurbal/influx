// The answers of the actions awaiting a second administrator as proto-bo-admin.html draws them (RUK-07, E21.2, E21.3):
// the withdrawal of a badge asked by Julien and the exclusion of a country of the Apollo prospecting asked by the
// reader, so that the three states are compared on the same content whatever the shared local database holds. The
// team answers with Julien; the overview that serves the rail with the dashboard's figures. Instants are given on the
// 24/11/2026 in the zone of the browser.
import type { Page } from "@playwright/test";
import { OVERVIEW } from "./dashboard-answers";
import { SETTLE_DELAY_MS } from "./neutralize";

export type DualControlState = "dv-liste" | "dv" | "dv-degrade";

/** A fixed identifier by rank, so that the address of each request is the same at every window and every run. */
function idOf(rank: number): string {
  return `00000000-0000-4000-8000-${String(rank).padStart(12, "0")}`;
}

const JULIEN = idOf(101);
const READER = idOf(102);
const BADGE_REQUEST = idOf(1);
const APOLLO_REQUEST = idOf(2);

export function dualControlPathOf(state: DualControlState): string {
  return state === "dv-liste"
    ? "/double-validation"
    : `/double-validation/${state === "dv" ? BADGE_REQUEST : APOLLO_REQUEST}`;
}

function at(day: number, hour: number, minute: number): string {
  return new Date(2026, 10, day, hour, minute).toISOString();
}

const BADGE = {
  id: BADGE_REQUEST,
  action: {
    code: "verification.revoke_badge",
    accountId: idOf(11),
    badgeId: idOf(12),
    reasonCode: "forged_evidence",
  },
  target: {
    kind: "badge",
    accountId: idOf(11),
    badgeId: idOf(12),
    level: "audience_verified",
    networkCode: "instagram",
    badgeState: "active",
    memberMessage:
      "Une pièce ou une information fournie pour cette vérification s’est révélée inexacte.",
    cascadeCount: 0,
    memberRole: "creator",
    countryCode: "FR",
    companyName: null,
  },
  recap: {
    scope: { kind: "badge", count: 1 },
    consequences: [
      "badge_withdrawn",
      "public_row_recomputed",
      "member_notified",
      "member_may_appeal",
    ],
    reversible: false,
  },
  reasonCode: "forged_evidence",
  reasonNote: null,
  requestedBy: JULIEN,
  requestedAt: at(24, 10, 22),
  expiresAt: at(25, 10, 22),
  state: "pending",
  confirmation: null,
  executed: false,
  next: { kind: "confirm_as_peer" },
};

const APOLLO = {
  id: APOLLO_REQUEST,
  action: {
    code: "leads.change_apollo_setting",
    setting: { key: "apollo_excluded_countries", value: ["CH"] },
  },
  target: null,
  recap: {
    scope: { kind: "setting", count: 1 },
    consequences: ["setting_changed", "skipped_accounts_reevaluated"],
    reversible: true,
  },
  reasonCode: "legal_restriction",
  reasonNote: null,
  requestedBy: READER,
  requestedAt: at(24, 9, 40),
  expiresAt: at(25, 9, 40),
  state: "pending",
  confirmation: null,
  executed: false,
  // The countdown at its start, as the mockup draws it (the clock of the page is paused).
  next: {
    kind: "confirm_degraded",
    confirmableAt: at(24, 9, 41),
    secondsLeft: 60,
  },
};

function member(id: string, firstName: string) {
  return {
    id,
    firstName,
    email: `${firstName.toLowerCase()}@influxx.example.test`,
    role: "admin",
    secondFactorActive: true,
    active: true,
    breakGlass: false,
    absence: null,
    ownedAccounts: 0,
  };
}

/** The requests answered with the mockup's, read again, the screen drawn and still. */
export async function showMockupDualControl(
  page: Page,
  state: DualControlState,
): Promise<void> {
  await page.route("**/api/v1/bo/queues/overview", (route) =>
    route.fulfill({ json: OVERVIEW }),
  );
  await page.route("**/api/v1/bo/internal-accounts", (route) =>
    route.fulfill({
      json: { accounts: [member(JULIEN, "Julien"), member(READER, "Lou")] },
    }),
  );
  await page.route("**/api/v1/bo/dual-control", (route) =>
    route.fulfill({ json: { requests: [BADGE, APOLLO] } }),
  );
  await page.route("**/api/v1/bo/dual-control/*", (route) =>
    route.fulfill({ json: state === "dv" ? BADGE : APOLLO }),
  );
  await page.reload();
  if (state === "dv-liste") {
    await page.locator("main table tbody tr a").first().waitFor();
  } else {
    await page.locator("[data-dual-control] dl").waitFor();
  }
  if (state !== "dv-degrade") {
    // the team read: the requester named
    await page.locator("main").getByText("Julien").first().waitFor();
  }
  await page.mouse.move(0, 0);
  await page.clock.runFor(SETTLE_DELAY_MS);
  await page.evaluate(() => document.fonts.ready);
}
