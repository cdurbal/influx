// The two nominal sign-ups of the J5, one per door (21 §J5 "Tests"; 18 §7.1 E1 and E2 in their J5
// form; 05 CA1, CA2, CA22; 17 §3): door, address, code read in the Brevo double, information,
// space. Then what the sign-up left: the account and its role, the terms in force accepted, the
// consent given under the exact wording on screen (RG32), and the three lines of EC-10.
// RUE-04 (E11.5 to E11.7): screen 3 of each door is read on the way, then the address signed up comes back through the
// door of the other role (E11.7, RG67), one sense per test: the cases of E11.7 ride on the account each test has just
// made (EC-04-2), where `journey-resume.spec.ts` would have to make one more.
import type { Page, Route } from "@playwright/test";
import { advertiserSignupBodySchema } from "@influx/contracts/signup";
import { expectNoAxeViolation } from "./support/axe";
import { signedUpAccount } from "./support/database";
import {
  AUTH_LABELS,
  consentBox,
  enterCode,
  expect,
  expectArrivalAt,
  fill,
  lastCodeEmail,
  mailboxAddress,
  open,
  requestCode,
  termsBox,
  test,
  title,
  type AuthLabels,
} from "./support/journey";

/** The value of `{role, select, advertiser {…} other {…}}` in a wording, for a role (E11.7, EC-RUE-01-6). */
function withRole(wording: string, role: "advertiser" | "creator"): string {
  return wording.replace(
    /\{role, select, advertiser \{([^}]*)\} other \{([^}]*)\}\}/g,
    (_match, advertiser: string, other: string) =>
      role === "advertiser" ? advertiser : other,
  );
}

/** The role written in bold in the notice of E11.7, still a `select` of ICU. */
function roleWordOf(t: AuthLabels): string {
  return /<strong>(.*?)<\/strong>/.exec(t.roleMismatch.notice)?.[1] ?? "";
}

/** The plural of `{count, plural, one {…} other {…}}` for a count over one. */
function pluralOf(wording: string, count: number): string {
  return (/other \{([^}]*)\}\}$/.exec(wording)?.[1] ?? "").replace(
    "#",
    String(count),
  );
}

/** The meta line of a step: the paragraph right before its h1 (E11a §2). */
function metaLine(page: Page) {
  return page.locator("p:has(+ h1)");
}

/** « Step 3 of 3 » in the language of the labels. */
function stepThree(t: AuthLabels): string {
  return t.progress.replace("{current}", "3").replace("{total}", "3");
}

/** The delay put on the reading of the profile that the home draws (RUET-6): a real load, not the local one. */
const SLOW_PROFILE_MS = 500;

/**
 * Slows down the reading of the profile of the home of a role by 500 ms (RUET-6: E11.5-CA10, E11.7-CA02, RUE-A §4),
 * so that the h1 is proved focused after the home has really loaded. Gives back the lifting of the route, which says
 * the reading was indeed slowed down.
 */
async function slowProfileOf(
  page: Page,
  role: "advertiser" | "creator",
): Promise<() => Promise<void>> {
  const pattern =
    role === "advertiser"
      ? "**/api/v1/me/brand-profile"
      : "**/api/v1/me/creator-profile";
  let slowed = 0;
  const handler = async (route: Route): Promise<void> => {
    slowed += 1;
    await new Promise((resolve) => setTimeout(resolve, SLOW_PROFILE_MS));
    // A reading the page gave up during the delay (an effect run twice in development) is already settled: the
    // reading that follows it is the one the home draws.
    await route.continue().catch((error: unknown) => {
      if (!String(error).includes("already handled")) {
        throw error;
      }
    });
  };
  await page.route(pattern, handler);
  return async () => {
    await page.unroute(pattern, handler);
    expect(slowed, `${pattern} slowed down`).toBeGreaterThan(0);
  };
}

const QUEUE_OF_A_SIGNUP = [
  "apollo_contact",
  "brevo_contact",
  "brevo_transactional",
].sort();

test("E11.4-T03, E11.5-T01, E11.5-T02, E11.5-T04, E11.7-T01, E11.7-T02, E11.4-CA04, E11.4-CA05, E11.4-CA06, E11.5-CA01, E11.5-CA05, E11.5-CA06, E11.5-CA07, E11.5-CA08, E11.5-CA09, E11.5-CA10, E11.7-CA01, E11.7-CA03: a brand signs up through its door, in French (CA1, CA2, CA22, EC-10)", async ({
  page,
}) => {
  const t = AUTH_LABELS.fr;
  const address = mailboxAddress("brand-nominal");

  await open(page, "/fr/inscription/marque");
  await requestCode(page, t, address);
  // E11.4-T03 (RUE-03; E11.4-CA04 to CA06): one field for the six boxes; a wrong code draws the six in red, says
  // the tries left, stays selected for the next one; the next key takes the message away. Then the code pasted
  // with its space is spread and sent at once, without the button that says what it does.
  const field = page.getByLabel(t.step2.codeLabel);
  const boxes = page.locator("[data-otp-box]");
  await expect(boxes).toHaveCount(6);
  await expect(
    page.getByRole("button", { name: t.step2.continueSignup }),
  ).toBeVisible();
  const { code } = await lastCodeEmail(page, address);
  await field.fill(code === "000000" ? "111111" : "000000");
  const refusal = page.locator("main").getByRole("alert");
  await expect(refusal).toContainText(
    t.code.errors.invalid.split("{")[0]?.trim() ?? "",
  );
  await expect(field).toHaveAttribute("aria-invalid", "true");
  for (let index = 0; index < 6; index += 1) {
    await expect(boxes.nth(index)).toHaveAttribute("data-otp-box", "invalid");
  }
  await expect(field).toBeFocused();
  expect(
    await field.evaluate((input) => [
      (input as HTMLInputElement).selectionStart,
      (input as HTMLInputElement).selectionEnd,
    ]),
  ).toEqual([0, 6]);
  await field.press("1");
  await expect(refusal).toHaveCount(0);
  await expect(field).toHaveValue("1");
  await enterCode(page, t, address, { spaced: true });

  // E11.5-T01 (RUE-04; E11b §2, §3; RUE-P E11-Q15, Q18; RUE-S §2): the meta line says the step, the verified
  // address and « Change » (the door); the sentence under the h1 replaces the asterisks; two groups; a brand is asked
  // neither a status nor the 18 years; the frozen wordings of the boxes are on the screen (RUE-T1). axe: the creator's
  // screen 3 with its summary, below (one pass for the two variants, the e2e budget of RUE-04).
  await expect(title(page)).toHaveText(t.signup.title.advertiser);
  await expect(metaLine(page)).toContainText(stepThree(t));
  await expect(metaLine(page)).toContainText(
    fill(t.signup.verifiedMeta, "email", address),
  );
  await expect(
    metaLine(page).getByRole("button", { name: t.step1.roleChange }),
  ).toBeVisible();
  await expect(title(page)).toHaveAccessibleDescription(stepThree(t));
  await expect(page.getByText(t.signup.requiredNote)).toBeVisible();
  await expect(page.locator("main").getByText("*")).toHaveCount(0);
  for (const legend of [t.signup.group.you, t.signup.group.commitments]) {
    await expect(page.locator("legend", { hasText: legend })).toBeVisible();
  }
  await expect(
    page.getByRole("radio", { name: t.signup.status.individual }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("checkbox", { name: t.signup.adult.label }),
  ).toHaveCount(0);
  await expect(page.getByText(t.signup.terms.label)).toBeVisible();
  await expect(page.getByText(t.signup.consent.advertiser.label)).toBeVisible();
  await expect(page.getByRole("radio", { name: t.language.fr })).toBeChecked();
  // E11-Q19: the six answers of the contract, after the empty one.
  await expect(
    page.getByLabel(t.signup.heardFrom.label).locator("option"),
  ).toHaveCount(7);
  // D63, RG23: neither box is ever ticked for the member.
  await expect(termsBox(page, t)).not.toBeChecked();
  await expect(consentBox(page, t, "advertiser")).not.toBeChecked();

  // E11.5-T04 (RG24, RUE-B §6): « Read the terms » opens the dialog of the spaces; `Escape` closes it, the focus comes
  // back to the link, and nothing typed or ticked has moved.
  await page.getByLabel(t.signup.company.label).fill("Maison E2E");
  const read = page.getByRole("link", { name: t.signup.terms.read });
  await read.click();
  const dialog = page.getByRole("dialog", { name: t.signup.terms.title });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(read).toBeFocused();
  await expect(termsBox(page, t)).not.toBeChecked();
  await expect(page.getByLabel(t.signup.company.label)).toHaveValue(
    "Maison E2E",
  );

  await page.getByLabel(t.signup.country.label.advertiser).selectOption("GB");
  await termsBox(page, t).check();
  await consentBox(page, t, "advertiser").check();
  // RUE-T2 (E11-Q15, I-4): what leaves is the strict body of a brand, nothing more.
  const sent = page.waitForRequest(
    (request) =>
      request.method() === "POST" && request.url().endsWith("/api/v1/signup"),
  );
  const liftBrandDelay = await slowProfileOf(page, "advertiser");
  await page.getByRole("button", { name: t.signup.submit }).click();
  const body: unknown = (await sent).postDataJSON();
  expect(advertiserSignupBodySchema.safeParse(body).success).toBe(true);
  expect(body).not.toHaveProperty("declaredStatus");
  expect(body).not.toHaveProperty("adultAttested");

  // E11.5-CA10, E11-Q24 (the assertions of `signup.success` and `goToSpace` replaced): the home of the brand at once,
  // its h1 focused, its profile read 500 ms late (RUET-6).
  await expectArrivalAt(page, t, "advertiser");
  await liftBrandDelay();

  const account = await signedUpAccount(address);
  expect(account).toEqual({
    role: "advertiser",
    countryCode: "GB",
    preferredLanguage: "fr",
    declaredStatus: "business", // RG22
    adultAttestedDated: false,
    legalName: "Maison E2E",
    acceptedTermsInForce: true,
    acceptanceLocale: "fr",
    consents: [
      {
        purpose: "commercial_prospection",
        granted: true,
        wording: t.signup.consent.advertiser.label,
      },
      {
        purpose: "marketing_email",
        granted: true,
        wording: t.signup.consent.advertiser.label,
      },
    ],
    queue: QUEUE_OF_A_SIGNUP,
  });

  // E11.7-T01, T02 (RUE-P, RUE-S E11-Q22; RG67; I-4): the same address through the creator door. After the code, the
  // card names the real role and offers two actions. A sign-out that fails keeps the card, with its error and « Try
  // again », never the address step with the session open; once it succeeds, the address step of the creator door
  // opens with an empty field, and the session is closed (GET /v1/me answers 401).
  await open(page, "/fr/inscription/createur");
  await requestCode(page, t, address);
  await enterCode(page, t, address);
  await expect(title(page)).toHaveText(t.roleMismatch.title);
  await expect(metaLine(page)).toHaveText(t.context.signup.creator);
  await expect(page.locator("main p > b")).toHaveText(
    withRole(roleWordOf(t), "advertiser"),
  );
  await expect(
    page.getByRole("button", {
      name: withRole(t.roleMismatch.goToSpace, "advertiser"),
    }),
  ).toBeVisible();
  await page.route("**/api/v1/auth/logout", (route) =>
    route.abort("internetdisconnected"),
  );
  await page.getByRole("button", { name: t.roleMismatch.otherAddress }).click();
  await expect(page.locator("main").getByRole("alert")).toHaveText(
    t.roleMismatch.signOutError,
  );
  await expect(title(page)).toHaveText(t.roleMismatch.title);
  await page.unrouteAll({ behavior: "ignoreErrors" });
  const signedOut = page.waitForResponse("**/api/v1/auth/logout");
  await page.getByRole("button", { name: t.roleMismatch.retry }).click();
  expect((await signedOut).ok()).toBe(true);
  await expect(title(page)).toHaveText(t.step1.title);
  await expect(metaLine(page)).toContainText(t.context.signup.creator);
  await expect(page.getByLabel(t.step1.emailLabel)).toHaveValue("");
  // The space of the brand reads the session again: GET /v1/me answers 401, and the shell sends to the sign-in page.
  const me = page.waitForResponse("**/api/v1/me");
  await page.goto("/fr/marque");
  expect((await me).status()).toBe(401);
});

test("E11.5-T03, E11.6-T01, E11.6-T02, E11.6-T03, E11.7-T01, E11.5-CA02, E11.6-CA01, E11.6-CA03, E11.6-CA04, E11.7-CA01, E11.7-CA02: a creator chooses the creator door and signs up, in English (CA1, CA2, RG20, EC-10)", async ({
  page,
}) => {
  const t = AUTH_LABELS.en;
  const address = mailboxAddress("creator-nominal");

  await open(page, "/en/signup");
  await expect(title(page)).toContainText(t.door.title);
  await page.getByRole("button", { name: t.door.creator.action }).click();
  await expect(page).toHaveURL(/\/en\/signup\/creator$/);
  await requestCode(page, t, address);
  await enterCode(page, t, address);

  await expect(title(page)).toHaveText(t.signup.title.creator);
  await expect(termsBox(page, t)).not.toBeChecked();
  await expect(consentBox(page, t, "creator")).not.toBeChecked();
  const adult = page.getByRole("checkbox", { name: t.signup.adult.label });
  await expect(adult).not.toBeChecked();
  // RUE-T1: the frozen wordings of the creator's boxes are on the screen.
  await expect(page.getByText(t.signup.adult.label)).toBeVisible();
  await expect(page.getByText(t.signup.consent.creator.label)).toBeVisible();

  // E11.6-T01, T03, E11.5-T03 (RUE-P E11-Q21, RUE-B E11-Q20; E11.5-CA02, E11.6-CA03, CA04): an empty submission
  // brings the summary of the five missing answers, which takes the focus (the assertion of the focus on the first
  // invalid field replaced); each box in error says it in words; a link of the summary focuses its field, and an
  // answer given leaves the summary. axe holds at 375 px with the summary, in English.
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole("button", { name: t.signup.submit }).click();
  const summary = page.getByRole("group", {
    name: pluralOf(t.signup.summary.title, 5),
  });
  await expect(summary).toBeFocused();
  await expect(summary.getByRole("link")).toHaveCount(5);
  await expect(adult).toHaveAttribute("aria-invalid", "true");
  await expect(adult).toHaveAccessibleDescription(
    t.signup.adult.errors.required,
  );
  await expectNoAxeViolation(page, "creator screen 3 with its summary, 375 px");
  await summary
    .getByRole("link", { name: t.signup.summary.item.country })
    .click();
  const country = page.getByLabel(t.signup.country.label.creator);
  await expect(country).toBeFocused();
  await country.selectOption("FR");
  // The summary follows the answers: its title counts four now, and so do its links.
  const remaining = page.getByRole("group", {
    name: pluralOf(t.signup.summary.title, 4),
  });
  await expect(remaining.getByRole("link")).toHaveCount(4);

  await page
    .getByRole("radio", { name: t.signup.status.individual, exact: true })
    .check();
  await adult.check();
  await termsBox(page, t).check();
  await consentBox(page, t, "creator").check();
  await expect(page.locator("form > [role=group][tabindex='-1']")).toHaveCount(
    0,
  );
  const liftCreatorDelay = await slowProfileOf(page, "creator");
  await page.getByRole("button", { name: t.signup.submit }).click();

  // E11.6-CA01, E11-Q24: the home of the creator at once, its h1 focused (`signup.success`, `goToSpace` replaced), its
  // profile read 500 ms late (RUET-6).
  await expectArrivalAt(page, t, "creator");
  await liftCreatorDelay();

  const account = await signedUpAccount(address);
  expect(account).toEqual({
    role: "creator",
    countryCode: "FR",
    preferredLanguage: "en",
    declaredStatus: "individual",
    adultAttestedDated: true, // RG20: the attestation is dated
    legalName: null,
    acceptedTermsInForce: true,
    acceptanceLocale: "en",
    consents: [
      {
        purpose: "commercial_prospection",
        granted: true,
        wording: t.signup.consent.creator.label,
      },
      {
        purpose: "marketing_email",
        granted: true,
        wording: t.signup.consent.creator.label,
      },
    ],
    queue: QUEUE_OF_A_SIGNUP,
  });

  // E11.7-T01 (RG67), the other sense: through the brand door, the card names the creator account, and « Go to my
  // creator space » opens its home, its h1 focused (RUE-A §4).
  await open(page, "/en/signup/brand");
  await requestCode(page, t, address);
  await enterCode(page, t, address);
  await expect(title(page)).toHaveText(t.roleMismatch.title);
  await expect(metaLine(page)).toHaveText(t.context.signup.advertiser);
  await expect(page.locator("main p > b")).toHaveText(
    withRole(roleWordOf(t), "creator"),
  );
  const liftDirectDelay = await slowProfileOf(page, "creator");
  await page
    .getByRole("button", {
      name: withRole(t.roleMismatch.goToSpace, "creator"),
    })
    .click();
  await expectArrivalAt(page, t, "creator");
  await liftDirectDelay();
});
