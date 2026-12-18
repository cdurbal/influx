// The answers of the account screens as proto-compte.html types them (RUL-03: E20.3 `email-codes` and `email-fait`, E20.6
// `donnees`, E20.7 `supprimer`), so that the states the mockup draws from an open request are compared without any request
// opened for real: the change of address is answered « one code confirmed of two » and its last code « done », the
// requests of « Mes données » hold the export in progress. No code is sent, no address changes, nothing is erased: every
// call the screens make is answered here, and the one that would change something is never made (RUL-03 stop rule).
import type { Page } from "@playwright/test";
import type {
  DataRequestsResponse,
  EmailChangeStateResponse,
} from "@influx/contracts/account";
import { SETTLE_DELAY_MS } from "./neutralize";

/** The new address the mockup types and the day its request expires (25/11/2026 at 10 h 12, Paris). */
export const MOCKUP_NEW_ADDRESS = "claire@maison-azur.example";
const REQUEST_ID = "00000000-0000-4000-8000-0000000e2003";
const EXPIRES_AT = "2026-11-25T09:12:00.000Z";

/** The open request of the mockup: the code of the current address typed, the one of the new address awaited. */
const OPEN_REQUEST: EmailChangeStateResponse = {
  request: {
    id: REQUEST_ID,
    newEmail: MOCKUP_NEW_ADDRESS,
    expiresAt: EXPIRES_AT,
    oldConfirmed: true,
    newConfirmed: false,
  },
};

/** The export of the mockup: deposited on 20/11/2026, to answer by 20/12/2026. */
const EXPORT_IN_PROGRESS: DataRequestsResponse = {
  requests: [
    {
      id: "00000000-0000-4000-8000-0000000e2006",
      type: "access",
      receivedAt: "2026-11-20T08:00:00.000Z",
      dueAt: "2026-12-20T08:00:00.000Z",
      status: "in_progress",
      completedAt: null,
      outcome: null,
    },
  ],
};

async function settled(page: Page): Promise<void> {
  await page.clock.runFor(SETTLE_DELAY_MS);
  await page.evaluate(() => document.fonts.ready);
  await page.clock.runFor(SETTLE_DELAY_MS);
}

/** The page opened again once its reads are answered: the screens read their state when they mount. */
async function reopenAnswered(page: Page, ready: string): Promise<void> {
  await page.reload();
  await page.locator(ready).first().waitFor();
  await settled(page);
}

/** The request of the change of address as the mockup shows it open (E20.3-S08 to S14). */
async function answerOpenRequest(page: Page): Promise<void> {
  await page.route("**/api/v1/me/email-change", (route) =>
    route.request().method() === "GET"
      ? route.fulfill({ json: OPEN_REQUEST })
      : route.abort(),
  );
}

/** `email-codes`: the two codes, the one of the current address confirmed, the one of the new address awaited. */
export async function showMockupEmailCodes(page: Page): Promise<void> {
  await answerOpenRequest(page);
  await reopenAnswered(page, "input[autocomplete=one-time-code]");
}

/** `email-fait`: the last code typed and sent, the request answered « completed » (E20.3-S15). */
export async function showMockupEmailDone(page: Page): Promise<void> {
  await answerOpenRequest(page);
  await page.route("**/api/v1/me/email-change/confirm", (route) =>
    route.fulfill({ json: { outcome: "completed" } }),
  );
  await reopenAnswered(page, "input[autocomplete=one-time-code]");
  await page.locator("input[autocomplete=one-time-code]").fill("123456");
  await page.getByRole("button", { name: "Confirmer ce code" }).click();
  await page.getByText("C'est fait").first().waitFor();
  await settled(page);
}

/** « Mes données » with the export of the mockup in progress (E20.6-S03, S05). */
export async function showMockupData(page: Page): Promise<void> {
  await page.route("**/api/v1/me/data-requests", (route) =>
    route.request().method() === "GET"
      ? route.fulfill({ json: EXPORT_IN_PROGRESS })
      : route.abort(),
  );
  await reopenAnswered(page, "section h2");
}

/** `supprimer`: the same page, the fold of the deletion opened by its summary (E20.7). */
export async function showMockupDeletion(page: Page): Promise<void> {
  await showMockupData(page);
  await page
    .locator("details > summary", { hasText: "Supprimer mon compte" })
    .click();
  await settled(page);
}
