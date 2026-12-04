// "Mon compte" in a real browser, at 375 px (J7 commit 9; docs/mvp/17 §6.1, §6.2, §6.4, §6.7;
// 05 RG28, RG34, RG56, RG58, RG95, RG143; CA33, CA34, CA70): the preferences and their origin in
// full, the sessions and "fermer toutes les sessions", the blocking terms screen (accepted, then
// refused), and the change of address up to its waiting state. The rules of each screen are unit
// tests (account-view); these are the journeys only a browser shows. J7T-4 (J8 commit 10): each
// screen passes axe on WCAG 2.1 AA at 375 px ("mes données": account-data.spec.ts).
import type { Page } from "@playwright/test";
import enAccount from "@/locales/en/account.json" with { type: "json" };
import frAccount from "@/locales/fr/account.json" with { type: "json" };
import frAuth from "@/locales/fr/auth.json" with { type: "json" };
import frMember from "@/locales/fr/member.json" with { type: "json" };
import { accountFacts, seedMember } from "./support/account";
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

const ACCOUNT = { fr: frAccount, en: enAccount } as const;

test.use({ viewport: { width: 375, height: 812 } });

/** 17 §6.7: no horizontal scroll at 375 px. */
async function expectNoSideScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

test("E20.4-T01, E20.4-CA02, E20.4-CA03, E20.4-CA04: the preferences show the value, its date and its origin in full; one gesture withdraws (RG34, RG95)", async ({
  page,
}) => {
  const t = ACCOUNT.fr.preferences;
  const member = await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["firefox.windows"],
  });

  await open(page, "/fr/compte/preferences");
  await expect(title(page)).toHaveText(t.title);
  await expect(
    page.getByText(`${t.stateLabel} ${t.granted}`, { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(
      messagePattern(t.since.replace("{origin}", t.origin.signupForm), "date"),
    ),
  ).toBeVisible();
  // RG35, RG94: what withdrawing does not change, said beside the action
  await expect(page.getByText(t.unchanged.code)).toBeVisible();
  await expectNoSideScroll(page);
  await expectNoAxeViolation(page, "mes préférences");

  await page.getByRole("button", { name: t.withdraw }).click();

  // E20-Q23: the notice has no role, the announcer of the page (C29) reads it once.
  await expect(
    page.getByRole("status").filter({ hasText: t.done.withdrawn }),
  ).toBeVisible();
  await expect(
    page.getByRole("main").getByText(t.done.withdrawn),
  ).toBeVisible();
  await expect(page.getByRole("main").getByRole("status")).toHaveCount(0);
  await expect(
    page.getByText(`${t.stateLabel} ${t.withdrawn}`, { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(
      messagePattern(
        t.since.replace("{origin}", t.origin.accountSettings),
        "date",
      ),
    ),
  ).toBeVisible();
  expect((await accountFacts(member.accountId)).consents).toEqual([
    {
      purpose: "commercial_prospection",
      granted: false,
      source: "account_settings",
    },
    { purpose: "marketing_email", granted: false, source: "account_settings" },
  ]);
});

test("E20.5-T01, E20.5-T02, E20.5-CA01, E20.5-CA03, E20.5-CA04, E20.5-CA05, E20.5-CA06: the sessions mark this device; closing all signs this one out, told before (RG143, CA33)", async ({
  page,
}) => {
  const t = ACCOUNT.en.sessions;
  const member = await seedMember(page, {
    role: "advertiser",
    language: "en",
    acceptTerms: true,
    sessions: ["firefox.windows", "safari.ios"],
  });

  await open(page, "/en/account/sessions");
  await expect(title(page)).toHaveText(t.title);
  await expect(page.getByText(t.help)).toBeVisible();
  const cards = page.getByRole("list", { name: t.title }).getByRole("listitem");
  await expect(cards).toHaveCount(2);
  await expect(page.getByRole("region", { name: t.listTitle })).toBeVisible();
  const current = cards.filter({ hasText: t.current });
  await expect(current).toHaveCount(1);
  await expect(current).toContainText(
    fill(fill(t.browser, "family", "Firefox"), "system", "Windows"),
  );
  await expectNoSideScroll(page);
  await expectNoAxeViolation(page, "my sessions");

  // The other browser is closed alone; this one stays signed in.
  await cards
    .filter({
      hasText: fill(fill(t.browser, "family", "Safari"), "system", "iOS"),
    })
    .getByRole("button", { name: t.closeShort })
    .click();
  // E20.5: read once by the announcer of the page, the focus on the title (no row follows).
  await expect(
    page.getByRole("status").filter({ hasText: t.closed }),
  ).toBeVisible();
  await expect(cards).toHaveCount(1);
  await expect(title(page)).toBeFocused();

  // "Close all": a fold; the warning is read before the red button, which opens with it (E20-Q22).
  await expect(page.getByText(t.closeAllWarning)).toBeHidden();
  await page.getByText(t.closeAll, { exact: true }).click();
  await expect(page.getByText(t.closeAllWarning)).toBeVisible();
  await page.getByRole("button", { name: t.closeAllConfirm }).click();
  await expect(title(page)).toHaveText(ACCOUNT.en.signedOut.title);
  await expect(page.getByText(t.allClosed)).toBeVisible();
  expect((await accountFacts(member.accountId)).openSessions).toBe(0);

  // Signed out for good: the page sends to the sign-in screen.
  await page.goto("/en/account/sessions");
  await expect(page).toHaveURL(/\/en\/sign-in$/);
});

test("a version of the terms waiting blocks every page but the rights; accepting lets through (RG28)", async ({
  page,
}) => {
  const t = ACCOUNT.fr.terms;
  const member = await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: false,
    sessions: ["chrome.android"],
  });

  await open(page, "/fr/compte/informations");
  await expect(title(page)).toHaveText(t.title);
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await expect(page.getByText(t.refuseHelp)).toBeVisible();
  await expectNoSideScroll(page);
  await expectNoAxeViolation(page, "conditions en attente");

  // The home shows the same screen, before the page.
  await page.goto("/fr/createur");
  await expect(title(page)).toHaveText(t.title);

  // The rights survive (J7 A3): "mes préférences" opens, with a notice.
  await page.getByRole("link", { name: t.rightsPreferences }).click();
  await expect(title(page)).toHaveText(ACCOUNT.fr.preferences.title);
  await expect(page.getByText(t.pendingNotice)).toBeVisible();

  await page.getByRole("link", { name: t.pendingLink }).click();
  await expect(title(page)).toHaveText(t.title);
  await page.getByRole("button", { name: t.accept }).click();
  await expect(title(page)).toHaveText(ACCOUNT.fr.details.title);
  expect((await accountFacts(member.accountId)).acceptances).toEqual([
    { channel: "re_acceptance" },
  ]);
});

test("refusing the terms signs out without deleting the account (RG28, CA70)", async ({
  page,
}) => {
  const t = ACCOUNT.en.terms;
  const member = await seedMember(page, {
    role: "advertiser",
    language: "en",
    acceptTerms: false,
    sessions: ["edge.windows"],
  });

  await open(page, "/en/brand");
  await expect(title(page)).toHaveText(t.title);
  await page.getByRole("button", { name: t.refuse }).click();
  await expect(page.getByText(t.refused)).toBeVisible();
  const facts = await accountFacts(member.accountId);
  expect(facts.status).toBe("active");
  expect(facts.acceptances).toEqual([]);
  expect(facts.openSessions).toBe(0);
});

/** The steps of the change of address (C51): the one that is current says so. */
function emailSteps(page: Page) {
  return page.getByRole("list", { name: ACCOUNT.fr.email.steps.label });
}

test("E20.3-T03, E20.2-T04, E20.2-CA07, E20.3-CA01, E20.3-CA02, E20.3-CA03, E20.3-CA09: the address is checked before any code is asked: a refusal sends nothing, a good address opens the fresh code, still nothing sent (U33, RG44, RG57)", async ({
  page,
}) => {
  const t = ACCOUNT.fr;
  const member = await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["firefox.windows"],
  });
  await open(page, "/fr/compte/informations");
  await expect(title(page)).toHaveText(t.details.title);
  const start = page.getByRole("button", { name: t.email.start });
  await expect(start).toBeVisible();

  // No call leaves the front for the address or for a code until the fresh code is verified.
  const calls: string[] = [];
  page.on("request", (request) => {
    if (/email-change|reauthenticate/.test(request.url())) {
      calls.push(request.method() + " " + request.url());
    }
  });

  await start.click();
  const field = page.getByLabel(t.email.newLabel);
  await expect(field).toBeFocused();
  await expect(emailSteps(page).locator("[aria-current='step']")).toContainText(
    t.email.steps.address,
  );
  await expect(page.getByText(t.email.checkLocal)).toBeVisible();

  // A mistake of format, then the address of the account itself (case and spaces do not make it another).
  await field.fill("pas-une-adresse");
  await page.getByRole("button", { name: t.email.continue }).click();
  await expect(page.getByText(frAuth.emailErrors.format)).toBeVisible();
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await field.fill("");
  await expect(page.getByText(frAuth.emailErrors.format)).toHaveCount(0);
  await page.getByRole("button", { name: t.email.continue }).click();
  await expect(page.getByText(frAuth.emailErrors.required)).toBeVisible();
  await field.fill(`  ${member.email.toUpperCase()} `);
  await page.getByRole("button", { name: t.email.continue }).click();
  await expect(page.getByText(t.email.messages.sameAsCurrent)).toBeVisible();
  await expectNoAxeViolation(page, "changement d'adresse, étape 1 refusée");
  expect(calls).toEqual([]);

  // « Annuler » leaves step 1 without a word to the server.
  await page.getByRole("button", { name: t.cancel, exact: true }).click();
  await expect(start).toBeVisible();
  expect(calls).toEqual([]);

  // A good address opens step 2: the title takes the focus, and no code has left (RG44).
  await start.click();
  await page.getByLabel(t.email.newLabel).fill("autre-adresse@example.test");
  await page.getByRole("button", { name: t.email.continue }).click();
  await expect(
    page.getByRole("heading", { name: t.freshCode.title }),
  ).toBeFocused();
  await expect(emailSteps(page).locator("[aria-current='step']")).toContainText(
    t.email.steps.verify,
  );
  await expect(emailSteps(page).locator("li").first()).toContainText(
    t.email.steps.state.done,
  );
  await expect(
    page.getByText(fill(t.freshCode.lead, "email", member.email)),
  ).toBeVisible();
  await expectNoAxeViolation(page, "changement d'adresse, étape 2");
  expect(calls).toEqual([]);
});

test("E20.3-T03, E20.3-CA01, E20.3-CA04, E20.3-CA05, E20.3-CA06, E20.3-CA09: a change of address waits for both codes; the sign-in address stays the old one (RG58, CA34)", async ({
  page,
}) => {
  const auth = AUTH_LABELS.fr;
  const t = ACCOUNT.fr;
  const oldAddress = mailboxAddress("account-address-old");
  const newAddress = mailboxAddress("account-address-new");

  // A real member, signed up through the screens: the fresh code needs its sign-in user.
  await open(page, "/fr/inscription/createur");
  // RUE-04: the sign-up ends on the home itself (the click on `goToSpace` replaced by the arrival, E11-Q24).
  await signUpAsCreator(page, auth, oldAddress);
  // « Gérer mon compte » left the home (RUE-06, E01-S): the account is reached by its entry of the navigation.
  await page
    .getByRole("navigation", { name: frMember.shell.nav.label, exact: true })
    .getByRole("link", {
      name: frMember.shell.nav.entries.account,
      exact: true,
    })
    .click();
  await expect(title(page)).toHaveText(t.hub.title);
  await page.getByRole("link", { name: t.nav.accountDetails }).click();
  await expect(title(page)).toHaveText(t.details.title);
  await expectNoSideScroll(page);
  await expectNoAxeViolation(page, "mon compte");

  // Step 1: the new address, checked in the page (E20.3, RUE-S §3).
  await page.getByRole("button", { name: t.email.start }).click();
  await page.getByLabel(t.email.newLabel).fill(newAddress);
  await page.getByRole("button", { name: t.email.continue }).click();

  // Step 2: the fresh code (RG57), sent to the address of the session, its phrase checked against the e-mail (RG48).
  await expect(
    page.getByText(fill(t.freshCode.lead, "email", oldAddress)),
  ).toBeVisible();
  await page.getByRole("button", { name: t.freshCode.send }).click();
  await expect(
    page.getByText(fill(t.freshCode.sent, "email", oldAddress)),
  ).toBeVisible();
  const reauth = await lastCodeEmail(page, oldAddress);
  const phrase = page
    .getByText(t.freshCode.phraseLabel)
    .locator("xpath=following-sibling::p[1]");
  expect(reauth.text).toContain((await phrase.textContent()) ?? "-");
  await expect(page.getByText(t.freshCode.phraseHelp)).toBeVisible();
  await expectNoAxeViolation(page, "changement d'adresse, code frais");
  // The sixth digit sends the code; the new address leaves with it, fixed at step 1.
  await page.getByLabel(t.freshCode.codeLabel).fill(reauth.code);

  // Step 3: the waiting state.
  await expect(
    page.getByText(
      messagePattern(
        t.email.pending.status.replace("{confirmed}", "0"),
        "date",
      ),
    ),
  ).toBeVisible();
  await expect(
    page.getByText(fill(t.email.pending.stays, "email", oldAddress)),
  ).toBeVisible();
  await expect(emailSteps(page).locator("[aria-current='step']")).toContainText(
    t.email.steps.codes,
  );
  await expectNoAxeViolation(page, "changement d'adresse, les deux codes");

  // The code of the current address: one of two.
  const oldSide = await lastCodeEmail(page, oldAddress);
  expect(oldSide.code).not.toBe(reauth.code);
  await page
    .getByLabel(fill(t.email.pending.oldLabel, "email", oldAddress))
    .fill(oldSide.code);
  await page
    .getByRole("button", { name: t.email.pending.confirm })
    .first()
    .click();
  await expect(
    page.getByText(
      messagePattern(
        t.email.pending.status.replace("{confirmed}", "1"),
        "date",
      ),
    ),
  ).toBeVisible();
  // The confirmed side keeps its label and says it is done; the other still waits for its code.
  await expect(
    page.getByText(fill(t.email.pending.oldLabel, "email", oldAddress)),
  ).toBeVisible();
  await expect(page.getByText(t.email.pending.confirmed)).toBeVisible();
  await expect(
    page.getByLabel(fill(t.email.pending.newLabel, "email", newAddress)),
  ).toBeVisible();
  // Until the second code, nothing changed: the page read again still says the old address.
  await page.reload();
  await expect(
    page.getByText(fill(t.email.pending.stays, "email", oldAddress)),
  ).toBeVisible();
});

/** The language link the screen shows (header below lg, foot of the column from lg). */
function languageLink(page: Page, to: "fr" | "en") {
  return page.locator(`a[hreflang="${to}"]:visible`);
}

// The creator's profile (L2D, commit 12) and « Mes vérifications » (RUI-02, E14.1-CA01) lead the four pages
// common to both spaces.
const HUB_ROWS = [
  "accountProfileCreator",
  "accountVerifications",
  "accountDetails",
  "accountPreferences",
  "accountSessions",
  "accountData",
] as const;

const HUB_PATHS = {
  fr: {
    accountProfileCreator: "/fr/compte/profil",
    accountVerifications: "/fr/compte/verifications",
    accountDetails: "/fr/compte/informations",
    accountPreferences: "/fr/compte/preferences",
    accountSessions: "/fr/compte/sessions",
    accountData: "/fr/compte/donnees",
  },
  en: {
    accountProfileCreator: "/en/account/profile",
    accountVerifications: "/en/account/verifications",
    accountDetails: "/en/account/details",
    accountPreferences: "/en/account/preferences",
    accountSessions: "/en/account/sessions",
    accountData: "/en/account/data",
  },
} as const;

test("E20.1-T01, E20.1-CA01, E20.1-CA02: the page-menu lists the six pages of mon compte of a creator, its profile first, in French then in English (17 §6.0, D74)", async ({
  page,
}) => {
  await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.android"],
  });
  await open(page, "/fr/compte");
  for (const locale of ["fr", "en"] as const) {
    const t = ACCOUNT[locale];
    await expect(title(page)).toHaveText(t.hub.title);
    const rows = page.getByRole("main").getByRole("listitem");
    await expect(rows).toHaveCount(HUB_ROWS.length);
    for (const [index, key] of HUB_ROWS.entries()) {
      const row = rows.nth(index);
      await expect(row.getByRole("link")).toHaveText(t.nav[key]);
      await expect(row.getByRole("link")).toHaveAttribute(
        "href",
        HUB_PATHS[locale][key],
      );
      await expect(row).toContainText(t.hub.items[key]);
    }
    await expect(page.getByRole("main").getByRole("navigation")).toHaveCount(0);
    await expectNoSideScroll(page);
    if (locale === "fr") {
      await expect(languageLink(page, "en")).toHaveAttribute(
        "href",
        "/en/account",
      );
      await languageLink(page, "en").click();
      await expect(page).toHaveURL(/\/en\/account$/);
    }
  }
  await expect(languageLink(page, "fr")).toHaveAttribute("href", "/fr/compte");
});

test("« Mes informations » links to its own page in the other language (sn-fiche Adresses)", async ({
  page,
}) => {
  await seedMember(page, {
    role: "advertiser",
    language: "fr",
    acceptTerms: true,
    sessions: ["edge.windows"],
  });
  await open(page, "/fr/compte/informations");
  await expect(title(page)).toHaveText(ACCOUNT.fr.details.title);
  await expect(languageLink(page, "en")).toHaveAttribute(
    "href",
    "/en/account/details",
  );
  await languageLink(page, "en").click();
  await expect(page).toHaveURL(/\/en\/account\/details$/);
  await expect(title(page)).toHaveText(ACCOUNT.en.details.title);
});

test("while terms wait, the page-menu leads to the exempted pages and « Mes informations » to the screen (RG28, J7 A3)", async ({
  page,
}) => {
  const t = ACCOUNT.fr;
  await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: false,
    sessions: ["chrome.android"],
  });
  await open(page, "/fr/compte");
  await expect(title(page)).toHaveText(t.hub.title);
  await expectNoAxeViolation(page, "page-menu, CGU en attente");

  await page
    .getByRole("link", { name: t.nav.accountPreferences, exact: true })
    .click();
  await expect(title(page)).toHaveText(t.preferences.title);

  await open(page, "/fr/compte");
  await page
    .getByRole("link", { name: t.nav.accountData, exact: true })
    .click();
  await expect(title(page)).toHaveText(t.data.title);

  await open(page, "/fr/compte");
  await page
    .getByRole("link", { name: t.nav.accountDetails, exact: true })
    .click();
  await expect(title(page)).toHaveText(t.terms.title);
  await expect(page.getByRole("navigation")).toHaveCount(0);
});

/** The PATCH /v1/me calls of the page, with their bodies, counted as they leave (RUE-A §2; E20-Q3). */
function watchPatches(page: Page): Record<string, unknown>[] {
  const bodies: Record<string, unknown>[] = [];
  page.on("request", (request) => {
    if (
      request.method() === "PATCH" &&
      new URL(request.url()).pathname === "/api/v1/me"
    ) {
      bodies.push(request.postDataJSON() as Record<string, unknown>);
    }
  });
  return bodies;
}

test("E20.2-T02, E20.2-CA02, E20.2-CA03, E20.2-CA05: « Mes informations » saves by itself: one PATCH per burst, one body, a round trip sends nothing, never the trading name (RUE-A §2, RG22)", async ({
  page,
}) => {
  const t = ACCOUNT.fr.details;
  await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  // The pauses of the form (600 ms, 1 500 ms) are the page's timers: the clock of the page runs them at once.
  await page.clock.install();
  await open(page, "/fr/compte/informations");
  await expect(title(page)).toHaveText(t.title);
  const patches = watchPatches(page);
  const country = page.getByLabel(t.country.label, { exact: true });
  const language = page.getByRole("group", { name: t.language.label });
  const saved = page
    .getByRole("main")
    .getByText(messagePattern(t.autosave.saved, "time"));

  // Five countries in a burst: one call, the last one (the arrows of a native list change it five times).
  for (const code of ["BE", "CH", "DE", "ES", "IT"]) {
    await country.selectOption(code);
  }
  await page.clock.fastForward(1_600);
  await expect.poll(() => patches.length).toBe(1);
  expect(patches[0]).toEqual({ countryCode: "IT" });
  await expect(saved).toBeVisible();

  // A language then a status inside the pause: one call, two fields.
  await language.getByText(t.language.en, { exact: true }).click();
  await page.getByRole("radio", { name: t.status.business }).check();
  await page.clock.fastForward(700);
  await expect.poll(() => patches.length).toBe(2);
  expect(patches[1]).toEqual({
    preferredLanguage: "en",
    declaredStatus: "business",
  });

  // Back to the served values inside the pause: nothing is sent.
  await language.getByText(t.language.fr, { exact: true }).click();
  await language.getByText(t.language.en, { exact: true }).click();
  await page.clock.fastForward(5_000);
  expect(patches).toHaveLength(2);
  expect(patches.every((body) => !("companyName" in body))).toBe(true);
});

test("E20.2-T02, E20.2-CA02, E20.2-CA03: « Mes informations »: a failed save keeps the answers and tries nothing by itself; « Réessayer » is one call, said once (E20-Q3)", async ({
  page,
}) => {
  const t = ACCOUNT.fr;
  await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  await page.clock.install();
  await open(page, "/fr/compte/informations");
  await expect(title(page)).toHaveText(t.details.title);
  const patches = watchPatches(page);
  let down = true;
  await page.route("**/api/v1/me", async (route) => {
    if (route.request().method() === "PATCH" && down) {
      await route.fulfill({ status: 503, body: "{}" });
      return;
    }
    await route.continue();
  });

  await page.getByRole("radio", { name: t.details.status.business }).check();
  await page.clock.fastForward(700);
  await expect(
    page.getByRole("main").getByText(t.details.autosave.failed),
  ).toBeVisible();
  expect(patches).toHaveLength(1);
  await page.clock.fastForward(5_000);
  expect(patches).toHaveLength(1);
  await expect(
    page.getByRole("radio", { name: t.details.status.business }),
  ).toBeChecked();

  down = false;
  await page.getByRole("button", { name: t.retry }).click();
  await expect.poll(() => patches.length).toBe(2);
  expect(patches[1]).toEqual({ declaredStatus: "business" });
  await expect(
    page.getByRole("status").filter({ hasText: t.details.autosave.recovered }),
  ).toBeVisible();
});

test("E20.2-T03, E20.2-CA04, E20.2-CA06: « Mes informations » of a brand: the trading name is read-only with a link to the profile, no status, and nothing of them is sent (E20-Q1, E20-Q2)", async ({
  page,
}) => {
  const t = ACCOUNT.fr.details;
  await seedMember(page, {
    role: "advertiser",
    language: "fr",
    acceptTerms: true,
    sessions: ["edge.windows"],
  });
  await page.clock.install();
  await open(page, "/fr/compte/informations");
  await expect(title(page)).toHaveText(t.title);
  const patches = watchPatches(page);
  const name = page.getByLabel(t.company.label, { exact: true });
  await expect(name).toHaveAttribute("readonly", "");
  await expect(name).toHaveValue("Maison E2E");
  await expect(
    page.getByRole("link", { name: t.company.edit }),
  ).toHaveAttribute("href", "/fr/compte/profil");
  await expect(page.getByText(t.status.legend)).toHaveCount(0);
  await expectNoAxeViolation(page, "mes informations, marque");

  await page.getByLabel(t.country.label, { exact: true }).selectOption("BE");
  await page.clock.fastForward(1_600);
  await expect.poll(() => patches.length).toBe(1);
  expect(patches[0]).toEqual({ countryCode: "BE" });
});

test("E20.1-T02, E20.1-CA03, E20.2-CA01: the page-menu holds « Se déconnecter » below 1 024 px only, and the sub-pages their way back only there (E20-Q4, E20-Q6)", async ({
  page,
}) => {
  const t = ACCOUNT.fr;
  await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.android"],
  });
  const main = page.getByRole("main");
  const back = main.getByRole("link", {
    name: `${t.hub.backPrefix} ${t.hub.back}`,
  });
  await page.setViewportSize({ width: 1023, height: 900 });
  await open(page, "/fr/compte/sessions");
  await expect(back).toBeVisible();
  await page.setViewportSize({ width: 1024, height: 900 });
  await expect(back).toBeHidden();

  const signOut = main.getByRole("button", {
    name: frMember.shell.footer.signOut,
  });
  await open(page, "/fr/compte");
  await expect(signOut).toBeHidden();
  await page.setViewportSize({ width: 1023, height: 900 });
  await expect(
    main.getByText(messagePattern(frAuth.home.signedInAs, "email")),
  ).toBeVisible();
  await signOut.click();
  await expect(title(page)).toHaveText(t.signedOut.title);
});
