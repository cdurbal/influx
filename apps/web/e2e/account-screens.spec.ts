// The homes and the "mon compte" screens in the KEO theme (DS-8; docs/mvp/18 §12.2, §12.3; 17 §2.4,
// §6.1 to §6.4): axe at the widths of the matrix (four on "mes données", the longest page; two on
// the others; the two homes, the preferences and "my data" again in English; the fold of the deletion open, RUE-09), a single `h1` per page, and
// no horizontal scroll at 320 px. A member seeded in the local stack (no code, no mail). The logic
// and the texts are those of account.spec and account-data.spec, which stay unchanged.
import { randomUUID } from "node:crypto";
import enAccount from "@/locales/en/account.json" with { type: "json" };
import enErrors from "@/locales/en/errors.json" with { type: "json" };
import enMember from "@/locales/en/member.json" with { type: "json" };
import frAccount from "@/locales/fr/account.json" with { type: "json" };
import frErrors from "@/locales/fr/errors.json" with { type: "json" };
import frMember from "@/locales/fr/member.json" with { type: "json" };
import { seedMember } from "./support/account";
import { expectNoAxeViolation } from "./support/axe";
import {
  expect,
  fill,
  homeTitleOf,
  open,
  test,
  title,
} from "./support/journey";

type Locale = "fr" | "en";

const ACCOUNT = { fr: frAccount, en: enAccount } as const;

const HOMES = [
  { locale: "fr", role: "advertiser", path: "/fr/marque", widths: [375, 1440] },
  {
    locale: "fr",
    role: "creator",
    path: "/fr/createur",
    widths: [375, 768, 1024, 1440],
  },
  { locale: "en", role: "advertiser", path: "/en/brand", widths: [375, 1440] },
  { locale: "en", role: "creator", path: "/en/creator", widths: [375, 1440] },
] as const;

const SCREENS = [
  {
    locale: "fr",
    path: "/fr/compte",
    key: "hub",
    widths: [320, 375, 768, 1024, 1440],
  },
  { locale: "en", path: "/en/account", key: "hub", widths: [375, 1440] },
  {
    locale: "fr",
    path: "/fr/compte/informations",
    key: "details",
    widths: [375, 1440],
  },
  {
    locale: "fr",
    path: "/fr/compte/preferences",
    key: "preferences",
    widths: [375, 1440],
  },
  {
    locale: "fr",
    path: "/fr/compte/sessions",
    key: "sessions",
    widths: [375, 1440],
  },
  {
    locale: "fr",
    path: "/fr/compte/donnees",
    key: "data",
    widths: [320, 375, 768, 1024, 1440],
  },
  {
    locale: "en",
    path: "/en/account/preferences",
    key: "preferences",
    widths: [375, 1440],
  },
  // RUE-AX, E20.7-CA06: "my data" in English too; the fold of the deletion is read open as well (below).
  { locale: "en", path: "/en/account/data", key: "data", widths: [375, 1440] },
] as const;

async function expectNoSideScroll320(page: import("@playwright/test").Page) {
  await page.setViewportSize({ width: 320, height: 640 });
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

async function seed(
  page: import("@playwright/test").Page,
  locale: Locale,
  role: "advertiser" | "creator",
  acceptTerms: boolean,
) {
  await seedMember(page, {
    role,
    language: locale,
    acceptTerms,
    sessions: ["chrome.windows", "firefox.macos"],
  });
}

// The cases of the fiches (E01a, E01b, E20a, E20b §7) that each home and each page proves here, named in its title.
const HOME_CASES = {
  advertiser: "E01.1-T01, E01.1-CA14",
  creator: "E01.2-T01, E01.2-CA14",
} as const;

const SCREEN_CASES = {
  hub: "E20.1-T01",
  details: "E20.2-T01",
  preferences: "E20.4-T01",
  sessions: "E20.5-T01",
  data: "E20.7-CA06",
} as const;

for (const { locale, role, path, widths } of HOMES) {
  test(`${HOME_CASES[role]}: axe finds nothing on the ${role} home in ${locale}, with one h1 and no side scroll`, async ({
    page,
  }) => {
    await seed(page, locale, role, true);
    await open(page, path);
    await expect(title(page)).toHaveText(homeTitleOf(locale));
    await expect(page.locator("h1")).toHaveCount(1);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await expectNoAxeViolation(page, `accueil ${role} ${locale} à ${width}`);
    }
    await expectNoSideScroll320(page);
  });
}

test("axe finds nothing on a home whose terms wait", async ({ page }) => {
  await seed(page, "fr", "advertiser", false);
  await open(page, "/fr/marque");
  await expect(page.locator("h1")).toHaveCount(1);
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoAxeViolation(page, `accueil, CGU en attente à ${width}`);
  }
});

for (const { locale, path, key, widths } of SCREENS) {
  test(`${SCREEN_CASES[key]}: axe finds nothing on "${key}" in ${locale}, with one h1 and no side scroll`, async ({
    page,
  }) => {
    await seed(page, locale, "creator", true);
    await open(page, path);
    await expect(title(page)).toHaveText(ACCOUNT[locale][key].title);
    await expect(page.locator("h1")).toHaveCount(1);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await expectNoAxeViolation(page, `${key} ${locale} à ${width}`, {
        wcag22: true,
      });
    }
    if (key === "data") {
      // E20.7-CA06: the fold of the deletion open, at the two widths of the jalon.
      await page
        .locator("summary", {
          hasText: ACCOUNT[locale].data.danger.deleteTitle,
        })
        .click();
      await expect(
        page.getByLabel(
          ACCOUNT[locale].data.confirm.wordLabel.replace(
            "{word}",
            ACCOUNT[locale].data.confirm.word,
          ),
        ),
      ).toBeVisible();
      for (const width of [375, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await expectNoAxeViolation(
          page,
          `${key} replié ouvert ${locale} à ${width}`,
          {
            wcag22: true,
          },
        );
      }
    }
    await expectNoSideScroll320(page);
  });
}

// E20.3-T01 (E20.3-CA01, CA09): the first step of the change of address, its three steps drawn, passes axe at the
// widths of the matrix, in French and in English. Steps 2 and 3 need a real code: account.spec.ts reads them.
for (const { locale, path, widths } of [
  {
    locale: "fr",
    path: "/fr/compte/informations",
    widths: [320, 375, 768, 1024, 1440],
  },
  { locale: "en", path: "/en/account/details", widths: [375, 1440] },
] as const) {
  test(`E20.3-T01, E20.3-CA01, E20.3-CA09: axe finds nothing on the first step of the change of address in ${locale}, its steps named and no side scroll`, async ({
    page,
  }) => {
    await seed(page, locale, "creator", true);
    await open(page, path);
    const t = ACCOUNT[locale];
    await expect(title(page)).toHaveText(t.details.title);
    await page.getByRole("button", { name: t.email.start }).click();
    const steps = page.getByRole("list", { name: t.email.steps.label });
    await expect(steps.locator("li")).toHaveCount(3);
    await expect(steps.locator("[aria-current='step']")).toContainText(
      t.email.steps.address,
    );
    await expect(page.locator("h1")).toHaveCount(1);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await expectNoAxeViolation(
        page,
        `changement d'adresse, étape 1 ${locale} à ${width}`,
        { wcag22: true },
      );
    }
    await expectNoSideScroll320(page);
  });
}

// RUE-T4, RUE-AX (RUET-4; E11b §10, E20b §10): the member 404, the member error and the account deleted, under axe at
// 375 and 1 440 px, the language alternating from one screen to the next (French, English, French; the texts of the
// other language are the same components). One brand member, the states travelled in one browser:
// - the member 404 (a campaign that is not the brand's: one text for a page that does not exist and one that is not
//   theirs), the way back an underlined link;
// - the member error (a page of the space whose code cannot be loaded: the chunks are refused, so that Next's error
//   boundary catches the render), its way home an underlined link to the language's root;
// - the deletion authorised (the fresh code and the request doubled: nothing is erased), whose page ends the space.
test("RUE-T4, RUE-AX, E20.7-CA05: the member 404, the member error and the account deleted hold under axe, with their way back underlined", async ({
  page,
}) => {
  const fr = { account: frAccount, errors: frErrors, member: frMember };
  const en = { account: enAccount, errors: enErrors, member: enMember };
  await seed(page, "fr", "advertiser", true);
  const underAxe = async (screen: string) => {
    for (const width of [375, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await expectNoAxeViolation(page, `${screen} à ${width}`);
    }
  };

  // The 404, in French.
  await open(page, `/fr/campagnes/${randomUUID()}`);
  await expect(title(page)).toHaveText(fr.errors.memberNotFound.title);
  await expect(
    page.getByRole("link", { name: fr.errors.memberNotFound.home }),
  ).toHaveCSS("text-decoration-line", "underline");
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await underAxe("404 membre fr");

  // The error, in English: the chunks of the pages not yet loaded are refused, then a click on another page of the
  // space. The browser's own report of a render error is answered here: a deliberate case, nothing is recorded.
  await open(page, "/en/brand");
  await expect(title(page)).toHaveText(homeTitleOf("en"));
  const refuseChunks = (route: import("@playwright/test").Route) =>
    route.abort();
  await page.route("**/api/v1/ops/client-errors", (route) =>
    route.fulfill({ json: { status: "ok" } }),
  );
  await page.route("**/_next/static/chunks/**", refuseChunks);
  await page
    .getByRole("navigation")
    .getByRole("link", { name: en.member.shell.nav.entries.campaigns })
    .click();
  await expect(title(page)).toHaveText(en.errors.error.title);
  await expect(
    page.getByRole("button", { name: en.errors.error.retry }),
  ).toBeVisible();
  const home = page.getByRole("link", { name: en.errors.error.home });
  await expect(home).toHaveCSS("text-decoration-line", "underline");
  await expect(home).toHaveAttribute("href", "/en");
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await underAxe("erreur membre en");
  await page.unroute("**/_next/static/chunks/**", refuseChunks);

  // The account deleted, in French: the word, the fresh code and the request, the last two doubled.
  const t = fr.account;
  await page.route("**/api/v1/me/reauthenticate/**", (route) =>
    route.fulfill({
      json: route.request().url().endsWith("/request-code")
        ? {
            outcome: "sent",
            retryAfterSeconds: 60,
            matchingPhrase: "lune claire",
            reauthToken: "e2e-deletion-token",
          }
        : {
            outcome: "reauthenticated",
            purpose: "account_deletion",
            validForSeconds: 300,
          },
    }),
  );
  await page.route("**/api/v1/me/data-requests", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({
          json: {
            outcome: "erasure_authorised",
            requestId: randomUUID(),
            status: "in_progress",
          },
        })
      : route.continue(),
  );
  await open(page, "/fr/compte/donnees");
  await page.locator("summary", { hasText: t.data.danger.deleteTitle }).click();
  await page
    .getByLabel(fill(t.data.confirm.wordLabel, "word", t.data.confirm.word))
    .fill(t.data.confirm.word);
  await page.getByRole("button", { name: t.data.confirm.submit }).click();
  await page.getByRole("button", { name: t.freshCode.send }).click();
  await page.getByLabel(t.freshCode.codeLabel).fill("123456");
  await expect(title(page)).toHaveText(t.data.deleted.title);
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await underAxe("compte supprimé fr");
});
