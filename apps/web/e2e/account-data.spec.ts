// "Mes données" in a real browser, at 375 px (J7T-5, J8 commit 10; docs/mvp/17 §6.3; 05 RG57, RG70; 15 §G; RUE-09,
// E20b E20.6, E20.7): a member signed up through the screens downloads an export (E20.6-T02, the export served by a
// double: no admin publishes one here), asks for the export of their data, then for the deletion of their account, in
// the fold that ends the page — the two lists, the word SUPPRIMER (refused when mistyped), and a fresh code for each
// gesture. The export stays a REQUEST, nothing says that anything was exported; the deletion is authorised by the
// fresh code alone (D72): the member is signed out at once and the worker erases the account. RUE-S §3 (I-4): nothing
// leaves without the word and the code, closing the fold forgets the word, an accepted deletion ends on its page even
// when the fold was closed meanwhile, and GET /v1/me answers 401 after it. The screen passes axe on WCAG 2.1 AA.
import type { Page, Request } from "@playwright/test";
import frAccount from "@/locales/fr/account.json" with { type: "json" };
import { dataRequestFacts } from "./support/account";
import { expectNoAxeViolation } from "./support/axe";
import {
  AUTH_LABELS,
  expect,
  fill,
  lastCodeEmail,
  mailboxAddress,
  messagePattern,
  open,
  signUpAsCreator,
  test,
  title,
} from "./support/journey";

const t = frAccount;

test.use({ viewport: { width: 375, height: 812 } });

/** 17 §6.7: no horizontal scroll at 375 px. */
async function expectNoSideScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

/** The fresh code of RG57: sent to the address of the session, its phrase checked, then typed. */
async function freshCode(page: Page, address: string): Promise<void> {
  await page.getByRole("button", { name: t.freshCode.send }).click();
  await expect(
    page.getByText(fill(t.freshCode.sent, "email", address)),
  ).toBeVisible();
  const email = await lastCodeEmail(page, address);
  const phrase = page
    .getByText(t.freshCode.phraseLabel)
    .locator("xpath=following-sibling::p[1]");
  expect(email.text).toContain((await phrase.textContent()) ?? "-");
  await page.getByLabel(t.freshCode.codeLabel).fill(email.code);
}

const EXPORT_ID = "00000000-0000-4000-8000-0000000e2e09";
const FILE_NAME = "influx-data-export-2026-12-03.json";

/** E20.6-T02: an export published, ready to download twice more; its download answers the file. */
async function serveReadyExport(page: Page): Promise<void> {
  await page.route("**/api/v1/me/data-export", (route) =>
    route.fulfill({
      json: {
        export: {
          id: EXPORT_ID,
          requestId: "00000000-0000-4000-8000-0000000e2e10",
          publishedAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
          downloadsLeft: 3,
          available: true,
        },
      },
    }),
  );
  await page.route(`**/api/v1/me/data-export/${EXPORT_ID}/download`, (route) =>
    route.fulfill({
      json: {
        export: {
          id: EXPORT_ID,
          fileName: FILE_NAME,
          content: "{}",
          sha256: "0".repeat(64),
          sizeBytes: 2,
          downloadsLeft: 2,
        },
      },
    }),
  );
}

const DOUBLED_PHRASE = "lune claire";

/** The fresh code of a download, doubled: sent, then verified for `data_export`. */
async function serveDownloadCode(page: Page): Promise<void> {
  await page.route("**/api/v1/me/reauthenticate/**", (route) =>
    route.fulfill({
      json: route.request().url().endsWith("/request-code")
        ? {
            outcome: "sent",
            retryAfterSeconds: 60,
            matchingPhrase: DOUBLED_PHRASE,
            reauthToken: "e2e-download-token",
          }
        : {
            outcome: "reauthenticated",
            purpose: "data_export",
            validForSeconds: 300,
          },
    }),
  );
}

/** What leaves for the deletion: its code asked for, and its request. */
function deletionCalls(page: Page): Request[] {
  const calls: Request[] = [];
  page.on("request", (request) => {
    const url = request.url();
    const asksCode =
      url.includes("/v1/me/reauthenticate/request-code") &&
      (request.postData() ?? "").includes("account_deletion");
    const requests =
      url.endsWith("/v1/me/data-requests") && request.method() === "POST";
    if (
      asksCode ||
      (requests && (request.postData() ?? "").includes("erasure"))
    ) {
      calls.push(request);
    }
  });
  return calls;
}

test("E20.6-T01, E20.6-T02, E20.7-T01, E20.6-CA01, E20.6-CA02, E20.6-CA03, E20.6-CA04, E20.6-CA05, E20.6-CA06, E20.7-CA01, E20.7-CA02, E20.7-CA03, E20.7-CA04, E20.7-CA05: a download, an export, then a deletion in its fold: the word SUPPRIMER and a fresh code each (RG57, RG70, D72, 17 §6.3)", async ({
  page,
}) => {
  const address = mailboxAddress("data-requests");
  await open(page, "/fr/inscription/createur");
  await signUpAsCreator(page, AUTH_LABELS.fr, address);

  await serveReadyExport(page);
  const erasure = deletionCalls(page);
  await open(page, "/fr/compte/donnees");
  await expect(title(page)).toHaveText(t.data.title);
  await expectNoSideScroll(page);
  await expectNoAxeViolation(page, "mes données");

  // E20.6-T02: the ready export comes first; each download asks for a fresh code, then saves the file as received.
  // Its code is doubled too: the codes of an address are limited in a short time (RG57), and the two real ones of the
  // export and the deletion follow.
  const ready = page.getByRole("region", { name: t.data.download.title });
  await expect(
    page.getByRole("main").locator("section").first(),
  ).toHaveAccessibleName(t.data.download.title);
  await serveDownloadCode(page);
  await ready.getByRole("button", { name: t.data.download.action }).click();
  const saved = page.waitForEvent("download");
  await ready.getByRole("button", { name: t.freshCode.send }).click();
  await expect(ready.getByText(DOUBLED_PHRASE)).toBeVisible();
  await ready.getByLabel(t.freshCode.codeLabel).fill("123456");
  expect((await saved).suggestedFilename()).toBe(FILE_NAME);
  await page.unroute("**/api/v1/me/reauthenticate/**");
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: fill(t.data.download.saved, "name", FILE_NAME) }),
  ).toBeVisible();

  // The export: a fresh code, then the request received, with its legal deadline.
  await page.getByRole("button", { name: t.data.export.action }).click();
  await freshCode(page, address);
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: messagePattern(t.data.done.access, "date") }),
  ).toBeVisible();
  await expect(page.getByText(t.data.export.open)).toBeVisible();
  await expect(
    page.getByText(
      t.data.requests.line
        .replace("{type}", t.data.requests.type.access)
        .replace("{status}", t.data.requests.status.received),
    ),
  ).toBeVisible();

  // E20.6-CA06, E20-Q16: the deletion is the last part of the page, named by its h2, a fold closed on arrival whose
  // summary says it in the red of an error (T11).
  const part = page.getByRole("region", { name: t.data.danger.deleteTitle });
  await expect(
    part.getByRole("heading", { level: 2, name: t.data.danger.deleteTitle }),
  ).toHaveCount(1);
  await expect(
    page.locator("[data-member-main] > div > *").last(),
  ).toHaveAccessibleName(t.data.danger.deleteTitle);
  const fold = part.locator("details");
  await expect(fold).not.toHaveAttribute("open");
  await expect(fold.locator("summary")).toHaveCSS("color", "rgb(236, 93, 94)");
  const word = t.data.confirm.word;
  const wordField = page.getByLabel(
    fill(t.data.confirm.wordLabel, "word", word),
  );
  await expect(wordField).toBeHidden();

  // Opened: the warning in bold, « Téléchargez d'abord » (an export exists), the two lists, the field, the red button.
  await fold.locator("summary").click();
  await expect(fold.locator("strong")).toBeVisible();
  await expect(fold.getByText(t.data.danger.exportFirst)).toBeVisible();
  for (const heading of [t.data.confirm.goneTitle, t.data.confirm.keptTitle]) {
    await expect(
      fold.getByRole("heading", { level: 3, name: heading }),
    ).toBeVisible();
  }
  for (const kept of [
    t.data.confirm.kept.emails,
    t.data.confirm.kept.journal,
    t.data.confirm.durations,
    t.data.confirm.newAccount,
  ]) {
    await expect(fold.getByText(kept, { exact: false })).toBeVisible();
  }
  const submit = fold.getByRole("button", { name: t.data.confirm.submit });
  await expect(submit).toHaveCSS("background-color", "rgb(185, 44, 44)");
  await expectNoSideScroll(page);
  await expectNoAxeViolation(page, "supprimer mon compte");

  // Closing the fold is giving up: the word typed is gone when it opens again, and nothing left.
  await wordField.fill(word);
  await fold.locator("summary").click();
  await fold.locator("summary").click();
  await expect(wordField).toHaveValue("");

  // A wrong word sends nothing: its message under the field, which keeps the focus.
  await wordField.fill("SUPRIMER");
  await submit.click();
  await expect(wordField).toBeFocused();
  await expect(wordField).toHaveAttribute("aria-invalid", "true");
  await expect(wordField).toHaveAccessibleDescription(
    fill(t.data.confirm.wordError, "word", word),
  );
  expect(erasure).toHaveLength(0);

  // The right word opens the fresh code; the request leaves once it is verified. Held there, the fold is closed: the
  // deletion accepted still ends on its page (RUE-S §3).
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let leaving = () => {};
  const left = new Promise<void>((resolve) => {
    leaving = resolve;
  });
  await page.route("**/api/v1/me/data-requests", async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }
    leaving();
    await held;
    await route.continue();
  });
  await wordField.fill(word);
  await submit.click();
  await freshCode(page, address);
  await left;
  await fold.locator("summary").click();
  release();
  // D72: authorised by the fresh code alone, every session closed; the worker erases the account.
  // The final screen has no account navigation (T10); its way home is an underlined link (L2AT-2).
  await expect(title(page)).toHaveText(t.data.deleted.title);
  await expect(page.getByRole("status")).toHaveText(t.data.deleted.text);
  const home = page.getByRole("link", { name: t.data.deleted.home });
  await expect(home).toHaveCSS("text-decoration-line", "underline");
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await expectNoAxeViolation(page, "compte supprimé");
  await page.unrouteAll({ behavior: "ignoreErrors" });
  // The session is gone with the account: GET /v1/me answers 401, and the space sends to the sign-in page.
  const me = page.waitForResponse("**/api/v1/me");
  await page.goto("/fr/compte");
  expect((await me).status()).toBe(401);
  await expect(page).toHaveURL(/\/fr\/connexion$/);

  // Two self-service requests: the export waits for an admin, the erasure is already in progress.
  const facts = await dataRequestFacts(address);
  expect(facts.requests).toEqual([
    { type: "access", status: "received", channel: "self_service" },
    { type: "erasure", status: "in_progress", channel: "self_service" },
  ]);
});
