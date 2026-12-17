// The answers of the invitations and of the internal accounts as proto-bo-admin.html draws them (RUK-08, E21.4, E21.5):
// the member invitations of the list (an address whole, as served: E21-Q15), the one created for atelier@lumen.example
// with its link, and the team of the mockup with its break-glass account, the reader being Camille (« (vous) », found
// by the session's own address). The internal invitations answer with none: the mockup draws no list of them. The
// overview that serves the rail answers with the dashboard's figures. Instants are given in November 2026 in the zone
// of the browser.
import type { Page } from "@playwright/test";
import { OVERVIEW } from "./dashboard-answers";
import { SETTLE_DELAY_MS } from "./neutralize";

export type InvitationsState = "invitations" | "invitation-creee" | "comptes";

export function invitationsPathOf(state: InvitationsState): string {
  return state === "comptes" ? "/comptes-internes" : "/invitations";
}

/** A fixed identifier by rank, so that each row is the same at every window and every run. */
function idOf(rank: number): string {
  return `00000000-0000-4000-8000-${String(rank).padStart(12, "0")}`;
}

function at(day: number, hour: number, minute: number): string {
  return new Date(2026, 10, day, hour, minute).toISOString();
}

function invitation(
  rank: number,
  email: string,
  proposedRole: "advertiser" | "creator",
  [day, hour, minute]: readonly [number, number, number],
  state: "pending" | "redeemed" | "expired",
) {
  return {
    id: idOf(rank),
    email,
    proposedRole,
    preferredLanguage: "fr",
    createdBy: idOf(101),
    createdAt: at(day, hour, minute),
    expiresAt: at(day + 3, hour, minute),
    state,
    accountId: state === "redeemed" ? idOf(201) : null,
  };
}

const CREATED = invitation(
  4,
  "atelier@lumen.example",
  "advertiser",
  [24, 10, 12],
  "pending",
);

const LISTED = [
  invitation(3, "lea@example.be", "creator", [22, 15, 2], "pending"),
  invitation(
    2,
    "contact@terre-et-the.example",
    "advertiser",
    [18, 9, 30],
    "redeemed",
  ),
  invitation(
    1,
    "hello@velo-urbain.example",
    "advertiser",
    [10, 11, 20],
    "expired",
  ),
];

function account(
  rank: number,
  firstName: string,
  email: string,
  role: "agent" | "admin",
  ownedAccounts: number,
  extra: {
    breakGlass?: boolean;
    absence?: { from: string; to: string };
  } = {},
) {
  return {
    id: idOf(100 + rank),
    firstName,
    email,
    role,
    secondFactorActive: true,
    active: true,
    breakGlass: extra.breakGlass ?? false,
    absence: extra.absence ?? null,
    ownedAccounts,
  };
}

/** The requests answered with the mockup's, read again, the screen drawn and still. */
export async function showMockupInvitations(
  page: Page,
  state: InvitationsState,
): Promise<void> {
  await page.route("**/api/v1/bo/queues/overview", (route) =>
    route.fulfill({ json: OVERVIEW }),
  );
  let created = false;
  await page.route("**/api/v1/bo/member-invitations", (route) => {
    if (route.request().method() === "GET") {
      return route.fulfill({
        json: { invitations: created ? [CREATED, ...LISTED] : LISTED },
      });
    }
    created = true;
    return route.fulfill({
      json: {
        invitationId: CREATED.id,
        expiresAt: CREATED.expiresAt,
        link: "http://localhost:3000/fr/inscription/marque#invitation=7Q2K-9XWD-L4MP",
      },
    });
  });
  if (state === "comptes") {
    // the session's own address, read as the shell reads it, so that the reader's line says « (vous) »
    let reader = "";
    await page.route("**/api/v1/bo/me", async (route) => {
      const answer = await route.fetch();
      const me = (await answer.json()) as { email: string };
      reader = me.email;
      return route.fulfill({ response: answer, json: me });
    });
    await page.route("**/api/v1/bo/internal-accounts", (route) =>
      route.fulfill({
        json: {
          accounts: [
            account(1, "Camille D.", reader, "admin", 12),
            account(2, "Julien M.", "julien@influxx.example.test", "agent", 42),
            account(3, "Sofia R.", "sofia@influxx.example.test", "agent", 0, {
              absence: { from: "2026-11-02", to: "2026-12-02" },
            }),
            account(4, "SECOURS", "secours@influxx.example.test", "admin", 0, {
              breakGlass: true,
            }),
          ],
        },
      }),
    );
    await page.route("**/api/v1/bo/internal-invitations", (route) =>
      route.fulfill({ json: { invitations: [] } }),
    );
  }
  await page.reload();
  await page.locator("main table tbody tr").first().waitFor();
  if (state === "invitation-creee") {
    await page.getByRole("button", { name: "Inviter un membre" }).click();
    await page.getByLabel("Adresse e-mail").fill(CREATED.email);
    await page.getByLabel("Rôle proposé").selectOption({ label: "Marque" });
    await page.getByRole("button", { name: "Créer l’invitation" }).click();
    await page.locator("[data-invitation-link] code").waitFor();
    await page.locator("main table tbody tr").nth(3).waitFor();
    await page.evaluate(() => {
      (document.activeElement as HTMLElement | null)?.blur();
    });
  }
  await page.mouse.move(0, 0);
  await page.clock.runFor(SETTLE_DELAY_MS);
  await page.evaluate(() => document.fonts.ready);
}
