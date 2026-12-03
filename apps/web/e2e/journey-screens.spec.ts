// The screens of the sign-in and sign-up journey in the KEO theme (DS-7; docs/mvp/18 §12.2, §12.3):
// axe on the address screens (default and empty submit) at the widths of the matrix, and no
// horizontal scroll at 320 px. Nothing here reaches the mailbox: the code and details screens are
// covered by signup-nominal and journey-resume, which stay unchanged.
import { expectNoAxeViolation } from "./support/axe";
import { AUTH_LABELS, expect, open, test } from "./support/journey";

const T = AUTH_LABELS.fr;

const PAGES = [
  { path: "/fr/connexion", name: "connexion", ids: "E11.3-T01" },
  { path: "/fr/inscription", name: "choix de porte", ids: "E11.1-T01" },
  {
    path: "/fr/inscription/marque",
    name: "inscription marque",
    ids: "E11.2-T01",
  },
] as const;

for (const { path, name, ids } of PAGES) {
  for (const width of [375, 768, 1440]) {
    test(`${ids}: axe finds nothing on ${name} at ${width} px, by default and after an empty submit`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, path);
      await expect(page.locator("h1")).toBeVisible();
      await expectNoAxeViolation(page, `${name} à ${width} px`);
      const submit = page.getByRole("button", { name: T.step1.submit });
      if (await submit.count()) {
        await submit.click();
        await expect(page.getByRole("alert").first()).toBeVisible();
        await expectNoAxeViolation(page, `${name} en erreur à ${width} px`);
      }
    });
  }

  test(`${ids}: ${name} does not scroll horizontally at 320 px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page, path);
    await expect(page.locator("h1")).toBeVisible();
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

// E11.2-T01, E11.3-T01 (RUE-02; ecrans/E11a-entree.md; RUE-B E11-Q3, Q4, Q11). The address screen says its step and
// its role once, in the meta line above the h1 (the sign-in page draws no meta line at all), the h1 cites the step
// alone, the notice of the address (RG6) is on the screen and its link underlined, to the left, in 600. The mediation
// line and the role pill of L2AU-1 left with the mockup (E11-Q4, deviation of the founder): their assertion is
// replaced by the absence of the pill and by the role said once. One case per language, the widths in the case; the
// English pages hold under axe at both widths too (RUE-AX; the French ones are the cases above).
const SCREEN_1 = {
  fr: { signIn: "/fr/connexion", signup: "/fr/inscription/marque" },
  en: { signIn: "/en/sign-in", signup: "/en/signup/brand" },
} as const;

for (const locale of ["fr", "en"] as const) {
  test(`E11.2-T01, E11.3-T01, E11.2-CA01, E11.2-CA06, E11.3-CA01: screen 1 in ${locale}, the step and the role said once, the notice of the address visible, an underlined link, at 375 and 1440 px`, async ({
    page,
  }) => {
    const t = AUTH_LABELS[locale];
    const step = t.progress.replace("{current}", "1").replace("{total}", "3");
    const roleDots = page.locator('[class*="bg-role-"]');
    for (const [path, role] of [
      [SCREEN_1[locale].signIn, null],
      [SCREEN_1[locale].signup, t.context.signup.advertiser],
    ] as const) {
      await open(page, path);
      for (const width of [375, 1440]) {
        const where = `${path} à ${width} px`;
        await page.setViewportSize({ width, height: 900 });
        const heading = page.locator("h1");
        await expect(heading, where).toBeVisible();
        await expect(roleDots, where).toHaveCount(0);
        const headingBox = await heading.boundingBox();
        const change = page.getByRole("button", { name: t.step1.roleChange });
        if (role === null) {
          await expect(heading, where).toHaveText(t.signIn.title);
          await expect(page.getByText(step), where).toHaveCount(0);
          await expect(change, where).toHaveCount(0);
        } else {
          await expect(heading, where).toHaveText(t.step1.title);
          await expect(
            page.getByText(step, { exact: true }),
            where,
          ).toBeVisible();
          await expect(heading, where).toHaveAccessibleDescription(step);
          // The group of the role holds its « · » (drawn from 640 px): the text is read, not matched whole.
          const roleLine = page.getByText(role);
          await expect(roleLine, where).toHaveCount(1);
          expect((await roleLine.boundingBox())?.y ?? 0, where).toBeLessThan(
            headingBox?.y ?? 0,
          );
          await expect(change, where).toBeVisible();
        }
        if (locale === "en") {
          await expectNoAxeViolation(page, where);
        }
        // RG6, RUE-S E11-Q1: the notice is on the screen, never folded away.
        await expect(page.getByText(t.privacy.notice), where).toBeVisible();
        const link = page.getByRole("link", { name: t.privacy.link });
        const style = await link.evaluate((element) => {
          const computed = getComputedStyle(element);
          return {
            decoration: computed.textDecorationLine,
            align: computed.textAlign,
            weight: computed.fontWeight,
          };
        });
        expect(style, where).toEqual({
          decoration: "underline",
          align: "left",
          weight: "600",
        });
        expect((await link.boundingBox())?.x ?? 0, where).toBeCloseTo(
          headingBox?.x ?? 0,
          0,
        );
      }
    }
  });
}

// E11.1-T02, E11.2-CA02, E11.3-CA02 (RUE-02): the doors are two buttons (E11-Q14) and the line under the card leads to
// the other page, a client navigation that reloads nothing (RUE-A §1, G3 counted by the net). The line is the same
// before any typing and whatever the address (RUE-S §5): no `?email=` in its address.
test("E11.1-T02, E11.3-T02, E11.1-CA03, E11.1-CA04, E11.3-CA02: the doors are buttons and the line under the card leads to the other page", async ({
  page,
}) => {
  const t = T;
  const paths = { doors: "/fr/inscription", signIn: "/fr/connexion" };
  await open(page, paths.doors);
  await expect(page.locator("h1")).toHaveText(t.door.title);
  for (const door of ["advertiser", "creator"] as const) {
    const card = page.getByRole("button", { name: t.door[door].action });
    await expect(card).toBeVisible();
    await expect(card).toHaveAccessibleDescription(t.door[door].audience);
  }
  // « Already registered? » leads to the sign-in page, and « No account yet? » comes back to the doors.
  const signIn = page.getByRole("link", { name: t.door.signIn });
  await expect(signIn).toHaveAttribute("href", paths.signIn);
  await signIn.click();
  await expect(page).toHaveURL(new RegExp(`${paths.signIn}$`));
  await expect(page.locator("h1")).toHaveText(t.signIn.title);
  await page.getByRole("link", { name: t.signIn.join }).click();
  await expect(page).toHaveURL(new RegExp(`${paths.doors}$`));
  await expect(page.locator("h1")).toHaveText(t.door.title);
  // RUE-AX: the doors in English hold too, at 375 px.
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page, "/en/signup");
  await expect(page.locator("h1")).toHaveText(AUTH_LABELS.en.door.title);
  await expectNoAxeViolation(page, "doors in English at 375 px");
});

// RUE-T4 (E11b §10; RUE-B §6; RG68, RG69, RG140): after a code, an internal account and a suspended one end the journey
// on their notice, in the card of the entry (C50): the title, the notice, « Recommencer avec une autre adresse » as a
// text button, and no link at all inside the card (no internal host). The answers of apps/api are doubled here: the
// screens depend on the outcome alone (RG138), nothing reaches the mailbox.
test("RUE-T4: an internal account and a suspended one end the journey on their notice, without a link (RG140)", async ({
  page,
}) => {
  const t = T;
  // RUE-AX (RUET-4): the third outcome is the card of an address that has the other role (E11.7, RG67), on a door.
  const outcomes: object[] = [
    { outcome: "internal_account" },
    { outcome: "account_unavailable" },
    { outcome: "signed_in", role: "creator", roleMismatch: true },
  ];
  await page.route("**/api/v1/auth/request-code", (route) =>
    route.fulfill({
      json: {
        outcome: "sent",
        retryAfterSeconds: 60,
        matchingPhrase: "lune claire",
      },
    }),
  );
  await page.route("**/api/v1/auth/verify-code", (route) =>
    route.fulfill({ json: outcomes.shift() }),
  );
  await open(page, "/fr/connexion");
  for (const notice of [t.internalAccount, t.suspended]) {
    await page.getByLabel(t.step1.emailLabel).fill("rue-t4@example.test");
    await page.getByRole("button", { name: t.step1.submit }).click();
    await page.getByLabel(t.step2.codeLabel).fill("123456");
    await expect(page.locator("h1")).toHaveText(notice.title);
    await expect(
      page
        .locator("main")
        .getByRole("status")
        .filter({ hasText: notice.notice }),
    ).toBeVisible();
    await expect(page.locator("main").getByRole("link")).toHaveCount(0);
    await page.getByRole("button", { name: t.restart }).click();
    await expect(page.locator("h1")).toHaveText(t.signIn.title);
  }
  await open(page, "/fr/inscription/marque");
  await page.getByLabel(t.step1.emailLabel).fill("rue-t4@example.test");
  await page.getByRole("button", { name: t.step1.submit }).click();
  await page.getByLabel(t.step2.codeLabel).fill("123456");
  await expect(page.locator("h1")).toHaveText(t.roleMismatch.title);
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoAxeViolation(page, `E11.7 à ${width} px`);
  }
});
