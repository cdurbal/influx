// The member shell in a real browser (DS-6; docs/mvp/18 §12.1 TD5.1 to TD5.8, §12.2; 17 §2.2,
// §2.3, §2.5; 02 §21.5): one main navigation, a bar at the bottom below lg and a column on the left
// from lg (the threshold read in tokens.css), nothing under the bar, the keyboard order and the
// focus, the session and the terms read again at each client navigation, reduced motion, the role
// colors written, and axe at four widths. A member seeded in the local stack (no code, no mail).
// "Compte supprimé" without navigation (TD5.6 c) is the journey of account-data.spec.ts.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Locator, Page } from "@playwright/test";
import { effectiveTokens } from "@influx/test-kit/guards";
import enAccount from "@/locales/en/account.json" with { type: "json" };
import enCreatorProfile from "@/locales/en/creator-profile.json" with { type: "json" };
import enMember from "@/locales/en/member.json" with { type: "json" };
import frAccount from "@/locales/fr/account.json" with { type: "json" };
import frAuth from "@/locales/fr/auth.json" with { type: "json" };
import frBrandProfile from "@/locales/fr/brand-profile.json" with { type: "json" };
import frCreatorProfile from "@/locales/fr/creator-profile.json" with { type: "json" };
import frMember from "@/locales/fr/member.json" with { type: "json" };
import frVerification from "@/locales/fr/verification.json" with { type: "json" };
import { revokeSessions, seedMember } from "./support/account";
import { withSql } from "./support/verification-cycle";
import { expectNoAxeViolation } from "./support/axe";
import { focusedElement } from "./support/focus";
import { settled } from "./support/rendering";
import {
  AUTH_LABELS,
  expect,
  homeTitleOf,
  open,
  test,
  title,
} from "./support/journey";

type Locale = "fr" | "en";
type Role = "advertiser" | "creator";

const MEMBER = { fr: frMember.shell, en: enMember.shell } as const;
const ACCOUNT = { fr: frAccount, en: enAccount } as const;
const HOME_PATHS = {
  fr: { advertiser: "/fr/marque", creator: "/fr/createur" },
  en: { advertiser: "/en/brand", creator: "/en/creator" },
} as const;

/** The lg breakpoint of tokens.css: the bar below it, the column from it (02 §21.5 point 3). */
const LG = parseInt(
  effectiveTokens(
    readFileSync(
      path.join(
        path.dirname(fileURLToPath(import.meta.url)),
        "..",
        "..",
        "..",
        "packages",
        "ui",
        "src",
        "styles",
        "tokens.css",
      ),
      "utf8",
    ),
    "keo",
  ).get("--breakpoint-lg") ?? "",
  10,
);

/** A member of `role` on the home of their space, the frame drawn. */
async function openHome(
  page: Page,
  locale: Locale,
  role: Role,
): Promise<{ accountId: string }> {
  const member = await seedMember(page, {
    role,
    language: locale,
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  await open(page, HOME_PATHS[locale][role]);
  await expect(title(page)).toHaveText(homeTitleOf(locale));
  // The reads of the home still in flight end first: a session closed meanwhile would be found by them, not by a click.
  await expect(
    page.getByRole("main").locator('[aria-busy="true"]'),
  ).toHaveCount(0);
  return member;
}

function mainNavigation(page: Page, locale: Locale) {
  return page.getByRole("navigation", {
    name: MEMBER[locale].nav.label,
    exact: true,
  });
}

/** Every landmark exposed, as "role: name" (a header or footer inside a section is none). */
function landmarks(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const implicit: Record<string, string> = {
      NAV: "navigation",
      MAIN: "main",
      ASIDE: "complementary",
      HEADER: "banner",
      FOOTER: "contentinfo",
    };
    const sectioning = "article, aside, main, nav, section";
    return [
      ...document.querySelectorAll("nav, main, aside, header, footer, [role]"),
    ]
      .filter((element) => element.getClientRects().length > 0)
      .flatMap((element) => {
        const role = element.getAttribute("role") ?? implicit[element.tagName];
        if (role === undefined) return [];
        if (
          (role === "banner" || role === "contentinfo") &&
          element.getAttribute("role") === null &&
          element.parentElement?.closest(sectioning) !== null
        ) {
          return [];
        }
        if (
          ![
            "navigation",
            "main",
            "complementary",
            "banner",
            "contentinfo",
            "region",
            "search",
            "form",
          ].includes(role)
        ) {
          return [];
        }
        const labelledBy = element.getAttribute("aria-labelledby");
        const name =
          element.getAttribute("aria-label") ??
          (labelledBy === null
            ? ""
            : (document.getElementById(labelledBy)?.textContent ?? ""));
        return [`${role}: ${name.trim()}`];
      });
  });
}

/** TD5.1: one main navigation, alone of its kind in the DOM, one current entry, names apart. */
async function expectOneMainNavigation(
  page: Page,
  locale: Locale,
  width: number,
): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await expect(mainNavigation(page, locale), `${width} px`).toHaveCount(1);
  await expect(page.getByRole("navigation"), `${width} px`).toHaveCount(1);
  await expect(page.locator("nav"), `${width} px`).toHaveCount(1);
  await expect(
    page.locator('[aria-current="page"]'),
    `${width} px`,
  ).toHaveCount(1);
  const found = await landmarks(page);
  expect(found, `${width} px`).toContain(
    `navigation: ${MEMBER[locale].nav.label}`,
  );
  expect(new Set(found).size, `${width} px: ${found.join(" | ")}`).toBe(
    found.length,
  );
}

test("TD5.1: one main navigation, one current entry and landmarks named apart, from 375 to 1440 px", async ({
  page,
}) => {
  expect(LG).toBe(1024);
  await openHome(page, "fr", "creator");
  for (const width of [375, 768, LG - 1, LG, 1440]) {
    await expectOneMainNavigation(page, "fr", width);
  }
});

test("TD5.1: in English, « Main navigation », at 375 and 1440 px", async ({
  page,
}) => {
  await openHome(page, "en", "advertiser");
  for (const width of [375, 1440]) {
    await expectOneMainNavigation(page, "en", width);
  }
});

test("TD5.2: the bar at the bottom at lg − 1, the column on the left at lg, nothing under the bar", async ({
  page,
}) => {
  await openHome(page, "fr", "creator");
  const nav = mainNavigation(page, "fr");

  await page.setViewportSize({ width: LG - 1, height: 800 });
  const bar = await nav.boundingBox();
  expect(bar).not.toBeNull();
  expect(bar?.x).toBe(0);
  expect(bar?.width).toBe(LG - 1);
  expect((bar?.y ?? 0) + (bar?.height ?? 0)).toBeCloseTo(800, 0);

  await page.setViewportSize({ width: LG, height: 800 });
  const list = await nav.boundingBox();
  const column = await nav.locator("..").boundingBox();
  const main = await page.locator("main").boundingBox();
  expect(column).toMatchObject({ x: 0, y: 0, height: 800 });
  expect(list?.x).toBe(0);
  expect((list?.x ?? 0) + (list?.width ?? 0)).toBeLessThanOrEqual(main?.x ?? 0);
  // The column stays in place while the content scrolls (the creator home, now taller than the
  // window, really scrolls: a sticky box then sits within a sixty-fourth of a pixel of the top).
  await page.mouse.wheel(0, 600);
  expect((await nav.locator("..").boundingBox())?.y).toBeCloseTo(0, 0);

  for (const width of [375, 768]) {
    await page.setViewportSize({ width, height: 600 });
    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight),
    );
    const lowest = await page.locator("main").evaluate((element) =>
      Math.max(
        ...[...element.querySelectorAll("*")]
          .map((child) => child.getBoundingClientRect())
          .filter((box) => box.height > 0)
          .map((box) => box.bottom),
      ),
    );
    const barTop = (await nav.boundingBox())?.y ?? 0;
    expect(lowest, `${width} px`).toBeLessThanOrEqual(barTop);
  }
});

/** Where the focus is: the skip link, the header, the navigation, the foot of the column, the content. */
function focusRegion(page: Page): Promise<string> {
  return page.evaluate(() => {
    const element = document.activeElement;
    if (element === null || element === document.body) return "page";
    if (element.matches('a[href="#main"]')) return "skip";
    if (element.closest("main") !== null) return "content";
    if (element.closest("nav") !== null) return "navigation";
    if (element.closest("header") !== null) return "header";
    return "column";
  });
}

/** The regions met by successive Tabs, each once, until the content is reached. */
async function tabOrder(page: Page): Promise<string[]> {
  const order: string[] = [];
  for (let press = 0; press < 20; press += 1) {
    await page.keyboard.press("Tab");
    const region = await focusRegion(page);
    if (order.at(-1) !== region) order.push(region);
    if (region === "content") break;
  }
  return order;
}

for (const [width, expected] of [
  [375, ["skip", "header", "navigation", "content"]],
  [1440, ["skip", "header", "navigation", "column", "content"]],
] as const) {
  test(`E01.0-T02, E01.0-CA05: TD5.3: the skip link first, then header, navigation and content, Shift+Tab back, at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await openHome(page, "fr", "creator");

    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: MEMBER.fr.skipToContent });
    await expect(skip).toBeFocused();
    expect((await skip.boundingBox())?.width ?? 0).toBeGreaterThan(10);
    await page.keyboard.press("Enter");
    expect(
      await page.evaluate(
        () => document.activeElement?.closest("main") !== null,
      ),
    ).toBe(true);

    await page.reload();
    await expect(title(page)).toHaveText(homeTitleOf("fr"));
    // The card of the profile arrives with its own read: the order is taken once it is in place.
    await expect(
      page
        .getByRole("main")
        .getByRole("link", { name: frCreatorProfile.home.complete }),
    ).toBeVisible();
    expect(await tabOrder(page)).toEqual(expected);
    await page.keyboard.press("Shift+Tab");
    expect(await focusRegion(page)).toBe(expected.at(-2));
  });
}

test("TD5.4: every focusable element shows a ring of 2 px at least, never hidden by the header or the bar, at 375 and 1440 px", async ({
  page,
}) => {
  await openHome(page, "fr", "creator");
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 640 });
    await page.reload();
    await expect(title(page)).toHaveText(homeTitleOf("fr"));
    const seen: string[] = [];
    for (let press = 0; press < 25; press += 1) {
      await page.keyboard.press("Tab");
      const focus = await focusedElement(page);
      if (focus === null || seen.includes(focus.description)) break;
      seen.push(focus.description);
      const where = `${width} px, ${focus.description}`;
      expect(focus.outlineStyle, where).not.toBe("none");
      expect(focus.outlineWidth, where).toBeGreaterThanOrEqual(2);
      expect(focus.covered, `${where} is covered`).toBe(false);
    }
    // The skip link, the shell's links and the home's own actions at least.
    expect(seen.length, `${width} px`).toBeGreaterThanOrEqual(6);
  }
});

test("E01.0-T02, E01.0-CA05: TD5.5: after a navigation through the shell, the focus is on the h1", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openHome(page, "fr", "creator");
  const nav = mainNavigation(page, "fr");

  await nav
    .getByRole("link", { name: MEMBER.fr.nav.entries.account, exact: true })
    .click();
  await expect(title(page)).toHaveText(ACCOUNT.fr.hub.title);
  await expect(title(page)).toBeFocused();
  await expect(
    nav.getByRole("link", { name: MEMBER.fr.nav.entries.account }),
  ).toHaveAttribute("aria-current", "page");

  await nav
    .getByRole("link", { name: MEMBER.fr.nav.entries.home, exact: true })
    .click();
  await expect(title(page)).toHaveText(homeTitleOf("fr"));
  await expect(title(page)).toBeFocused();
});

/** A mark in the window: still there after a click, the page was not reloaded. */
async function markWindow(page: Page): Promise<() => Promise<boolean>> {
  await page.evaluate(() => {
    (window as unknown as { shellMark?: boolean }).shellMark = true;
  });
  return () =>
    page.evaluate(
      () => (window as unknown as { shellMark?: boolean }).shellMark === true,
    );
}

test("TD5.6 a: terms published during the session block the next page, without a reload (05 RG28)", async ({
  page,
}) => {
  await openHome(page, "fr", "creator");
  const stillLoaded = await markWindow(page);
  // A new version comes into force: GET /v1/me now names it (one account only, so that the other
  // journeys keep their terms; the screen then reads the text in force from apps/api).
  await page.route("**/api/v1/me", async (route) => {
    const response = await route.fetch();
    const me = (await response.json()) as Record<string, unknown>;
    await route.fulfill({
      response,
      json: {
        ...me,
        termsToAccept: {
          versionId: "00000000-0000-4000-8000-000000000e2e",
          versionLabel: "E2E",
          locale: "fr",
          effectiveFrom: new Date().toISOString(),
        },
      },
    });
  });

  await mainNavigation(page, "fr")
    .getByRole("link", { name: MEMBER.fr.nav.entries.account, exact: true })
    .click();
  // The page-menu is exempted (sn-fiche): the next page that is not shows the screen.
  await page
    .getByRole("main")
    .getByRole("link", { name: ACCOUNT.fr.nav.accountDetails, exact: true })
    .click();
  await expect(title(page)).toHaveText(ACCOUNT.fr.terms.title);
  await expect(page.getByRole("navigation")).toHaveCount(0);
  expect(await stillLoaded()).toBe(true);
  // A read of the session may still be in flight: the test ends without it.
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("TD5.6 b: a session closed elsewhere leads to sign-in at the next click", async ({
  page,
}) => {
  const member = await openHome(page, "fr", "creator");
  const stillLoaded = await markWindow(page);
  await revokeSessions(member.accountId);

  await mainNavigation(page, "fr")
    .getByRole("link", { name: MEMBER.fr.nav.entries.account, exact: true })
    .click();
  await expect(page).toHaveURL(/\/fr\/connexion$/);
  expect(await stillLoaded()).toBe(true);
});

test("E20.1-T02, E01.0-T02: TD5.6 c: « Se déconnecter » in the column ends on a page without navigation, its h1 focused", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openHome(page, "fr", "advertiser");
  await page
    .getByRole("button", { name: MEMBER.fr.footer.signOut, exact: true })
    .click();
  await expect(title(page)).toHaveText(ACCOUNT.fr.signedOut.title);
  await expect(title(page)).toBeFocused();
  await expect(page.getByRole("navigation")).toHaveCount(0);
  // RUE-T4, L2AT-2: the page of the entry (C50), its way back an underlined link to the sign-in page.
  const again = page.getByRole("link", {
    name: ACCOUNT.fr.signedOut.signInAgain,
  });
  await expect(again).toHaveCSS("text-decoration-line", "underline");
  await expect(again).toHaveAttribute("href", "/fr/connexion");
});

test("17 §2.5: a page of the other space sends to the member's own home", async ({
  page,
}) => {
  await openHome(page, "fr", "creator");
  await open(page, "/fr/marque");
  await expect(page).toHaveURL(/\/fr\/createur$/);
  await expect(title(page)).toHaveText(homeTitleOf("fr"));
});

test("TD5.7: reduced motion: no transition, no endless animation, no transform on hover", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openHome(page, "fr", "creator");
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const controls = page.locator("a, button").filter({ visible: true });
    let checked = 0;
    for (const control of await controls.all()) {
      const inShell = await control.evaluate(
        (element) =>
          element.closest("main") === null &&
          element.getBoundingClientRect().width > 2,
      );
      if (!inShell) continue;
      await control.hover();
      const style = await control.evaluate((element) => {
        const computed = getComputedStyle(element);
        return {
          durations: computed.transitionDuration
            .split(",")
            .map((value) => parseFloat(value)),
          transform: computed.transform,
          scale: computed.scale,
          translate: computed.translate,
        };
      });
      const where = `${width} px, ${await control.textContent()}`;
      expect(
        style.durations.every((value) => value === 0),
        where,
      ).toBe(true);
      expect([style.transform, style.scale, style.translate], where).toEqual([
        "none",
        "none",
        "none",
      ]);
      checked += 1;
    }
    expect(checked, `${width} px`).toBeGreaterThanOrEqual(3);
    const endless = await page.evaluate(
      () =>
        document
          .getAnimations()
          .filter(
            (animation) =>
              animation.effect?.getTiming().iterations === Infinity,
          ).length,
    );
    expect(endless, `${width} px`).toBe(0);
  }
});

test("TD5.8: a role color always beside the role written; the current entry heavier than the others", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openHome(page, "fr", "creator");
  const probe = await page
    .locator('[data-theme="keo"]')
    .evaluate((container, labels) => {
      const span = document.createElement("span");
      container.append(span);
      const colorOf = (value: string) => {
        span.style.color = value;
        return getComputedStyle(span).color;
      };
      const roleColors = [
        colorOf("var(--color-role-advertiser)"),
        colorOf("var(--color-role-creator)"),
      ];
      span.remove();
      const painted = [...container.querySelectorAll("*")].filter((element) => {
        if (element.getClientRects().length === 0) return false;
        const style = getComputedStyle(element);
        const borders =
          parseFloat(style.borderTopWidth) > 0 ||
          parseFloat(style.borderLeftWidth) > 0;
        return [
          style.color,
          style.backgroundColor,
          ...(borders ? [style.borderTopColor, style.borderLeftColor] : []),
        ].some((color) => roleColors.includes(color));
      });
      return {
        painted: painted.length,
        unwritten: painted
          .filter(
            (element) =>
              !labels.some((label) =>
                (element.parentElement?.textContent ?? "").includes(label),
              ),
          )
          .map((element) => element.outerHTML.slice(0, 80)),
      };
    }, Object.values(MEMBER.fr.space));
  expect(probe.painted).toBeGreaterThan(0);
  expect(probe.unwritten).toEqual([]);

  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const weights = await mainNavigation(page, "fr")
      .getByRole("link")
      .evaluateAll((links) =>
        links.map((link) => ({
          current: link.getAttribute("aria-current") === "page",
          weight: Number(getComputedStyle(link).fontWeight),
        })),
      );
    const current = weights.filter((link) => link.current);
    const others = weights.filter((link) => !link.current);
    expect(current, `${width} px`).toHaveLength(1);
    expect(others.length, `${width} px`).toBeGreaterThan(0);
    for (const other of others) {
      expect(current[0]?.weight ?? 0, `${width} px`).toBeGreaterThan(
        other.weight,
      );
    }
  }
});

/** The four pages of "mon compte", in the order of the column and of the page-menu (D74). */
const ACCOUNT_SUB_PAGES = [
  { key: "accountDetails", screen: "details" },
  { key: "accountPreferences", screen: "preferences" },
  { key: "accountSessions", screen: "sessions" },
  { key: "accountData", screen: "data" },
] as const;

/** « ‹ Mon compte » above the h1, read « Retour à Mon compte » (sn-fiche Microcopies). */
function backToHub(page: Page, locale: Locale) {
  const hub = ACCOUNT[locale].hub;
  return page
    .getByRole("main")
    .getByRole("link", { name: `${hub.backPrefix} ${hub.back}`, exact: true });
}

test("TN6: at 1440 px, the four sub-entries under Compte on mes données, the current one marked; none on the home", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openHome(page, "fr", "advertiser");
  const nav = mainNavigation(page, "fr");
  await expect(nav.locator("ul ul")).toHaveCount(0);

  await open(page, "/fr/compte/donnees");
  await expect(title(page)).toHaveText(ACCOUNT.fr.data.title);
  const account = nav.getByRole("listitem").filter({
    has: page.getByRole("link", {
      name: MEMBER.fr.nav.entries.account,
      exact: true,
    }),
  });
  // The member is a brand: its profile (L2B-11) leads the four pages common to both spaces.
  await expect(account.locator("ul a")).toHaveText([
    ACCOUNT.fr.nav.accountProfile,
    ...ACCOUNT_SUB_PAGES.map(({ key }) => ACCOUNT.fr.nav[key]),
  ]);
  await expect(account.locator("ul a").first()).toBeVisible();
  await expect(nav.locator('[aria-current="page"]')).toHaveText(
    ACCOUNT.fr.nav.accountData,
  );
  await expect(
    nav.getByRole("link", { name: MEMBER.fr.nav.entries.account, exact: true }),
  ).not.toHaveAttribute("aria-current");
  // E20-Q6: from 1 024 px the column holds the rubric, the way back is below that width only.
  await expect(backToHub(page, "fr")).toBeHidden();

  // The page-menu: the rubric is the current item, its sub-menu open, no sub-entry current.
  await nav
    .getByRole("link", { name: MEMBER.fr.nav.entries.account, exact: true })
    .click();
  await expect(title(page)).toHaveText(ACCOUNT.fr.hub.title);
  await expect(account.locator("ul a")).toHaveCount(
    ACCOUNT_SUB_PAGES.length + 1,
  );
  await expect(nav.locator('[aria-current="page"]')).toHaveText(
    MEMBER.fr.nav.entries.account,
  );
  await expect(backToHub(page, "fr")).toHaveCount(0);

  await nav
    .getByRole("link", { name: MEMBER.fr.nav.entries.home, exact: true })
    .click();
  await expect(title(page)).toHaveText(homeTitleOf("fr"));
  await expect(nav.locator("ul ul")).toHaveCount(0);
});

for (const width of [375, 768]) {
  test(`E20.1-T01, E20.1-CA01: TN6: at ${width} px, a bar without sub-entries, Compte to the page-menu, each sub-page back to it`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 812 });
    await openHome(page, "fr", "creator");
    const nav = mainNavigation(page, "fr");
    const visibleLinks = () =>
      nav
        .getByRole("link")
        .evaluateAll(
          (links) =>
            links.filter((link) => link.getClientRects().length > 0).length,
        );

    await nav
      .getByRole("link", { name: MEMBER.fr.nav.entries.account, exact: true })
      .click();
    await expect(title(page)).toHaveText(ACCOUNT.fr.hub.title);
    await expect(title(page)).toBeFocused();
    // Accueil, Campagnes (L3D), Candidature (L4B), Relations (L4D) and Compte: the five entries a creator has.
    expect(await visibleLinks()).toBe(5);
    // The creator's profile (L2D, commit 12) and « Mes vérifications » (RUI-02) lead the four pages common to
    // both spaces.
    await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(
      ACCOUNT_SUB_PAGES.length + 2,
    );

    for (const { key, heading } of [
      { key: "accountProfileCreator", heading: frCreatorProfile.page.title },
      { key: "accountVerifications", heading: frVerification.hub.title },
      ...ACCOUNT_SUB_PAGES.map(({ key, screen }) => ({
        key,
        heading: ACCOUNT.fr[screen].title,
      })),
    ] as const) {
      // The creator's profile draws its loading title first, then the wizard's: its read is held until the first one
      // has been seen, so that neither depends on the speed of the machine.
      let release = () => {};
      if (key === "accountProfileCreator") {
        const held = new Promise<void>((resolve) => {
          release = resolve;
        });
        await page.route("**/api/v1/me/creator-profile", async (route) => {
          await held;
          await route.continue();
        });
      }
      await page
        .getByRole("main")
        .getByRole("link", { name: ACCOUNT.fr.nav[key], exact: true })
        .click();
      if (key === "accountProfileCreator") {
        await expect(title(page), key).toHaveText(frCreatorProfile.page.title);
        await expect(title(page), key).toBeFocused();
        release();
      }
      // The loaded title, still focused (17 §2.2).
      await expect(title(page), key).toHaveText(heading);
      await expect(title(page), key).toBeFocused();
      if (key === "accountProfileCreator") {
        await page.unroute("**/api/v1/me/creator-profile");
      }
      expect(await visibleLinks(), key).toBe(5);
      await expect(
        nav.getByRole("link", {
          name: MEMBER.fr.nav.entries.account,
          exact: true,
        }),
      ).toBeVisible();
      await expect(backToHub(page, "fr")).toBeVisible();
      await backToHub(page, "fr").click();
      await expect(title(page), key).toHaveText(ACCOUNT.fr.hub.title);
      await expect(title(page), key).toBeFocused();
    }
  });
}

test("E20.1-T01, E20.1-CA02: TN6: one navigation landmark and one aria-current on the page-menu and a sub-page, at 375, 768, 1024 and 1440 px", async ({
  page,
}) => {
  await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  for (const path of ["/fr/compte", "/fr/compte/donnees"]) {
    await open(page, path);
    await expect(title(page)).toBeVisible();
    for (const width of [375, 768, 1024, 1440]) {
      await expectOneMainNavigation(page, "fr", width);
    }
  }
});

test("E01.0-T03, E01.2-T01, E01.2-T03, E01.2-T04, E01.2-CA01, E01.2-CA02, E01.2-CA03, E01.2-CA04, E01.2-CA06, E01.2-CA07, E01.2-CA08, E01.2-CA13, E01.2-CA14: the creator home is a checklist until the profile is published, then the networks to do, the campaigns and the profile; axe finds nothing at 375, 768, 1024 and 1440 px (WCAG 2.2 AA)", async ({
  page,
}) => {
  const { accountId } = await openHome(page, "fr", "creator");
  const main = page.getByRole("main");
  const guide = frMember.home.guide;
  const home = frMember.home.creator;
  const stateInColumn = page.getByText(
    frMember.shell.accountState.state.replace(
      "{state}",
      frCreatorProfile.state.draft,
    ),
    { exact: true },
  );

  // First visit (E01-Q11): one card of five tasks, the count written, a bar that only illustrates it (no `meter`).
  await expect(
    main.getByRole("heading", { level: 2, name: frMember.home.welcome }),
  ).toBeVisible();
  const card = main.getByRole("region", { name: guide.title });
  await expect(card).toContainText(
    guide.progress.replace("{done}", "1").replace("{total}", "5"),
  );
  await expect(main.getByRole("meter")).toHaveCount(0);
  // The alias, the completeness and what is left by section: the way to the profile and a link to each section.
  await expect(
    main.getByText(/^Les marques lisent votre alias, Profil [A-Z0-9]{6}, /),
  ).toBeVisible();
  await expect(
    main.getByText(/^Complété\sà\s\d+\s%\.\sIl\sreste\s\d+\sinformations\s:$/),
  ).toBeVisible();
  await expect(
    main.getByRole("link", { name: /^Présentation\s\(\d+\)$/ }),
  ).toHaveAttribute("href", "/fr/compte/profil?step=1");
  const way = main.getByRole("link", {
    name: frCreatorProfile.home.complete,
    exact: true,
  });
  await expect(way).toHaveAttribute("href", "/fr/compte/profil");
  await expect(
    main.getByRole("link", { name: home.preview.open }),
    // Replaced assertion (RUF fix-12, D97 (4)): the preview is « Mon profil » itself.
  ).toHaveAttribute("href", "/fr/compte/profil");
  // « Publier votre profil » is locked and says why, without a link; nothing says a delay, an amount or a score.
  const publish = card.getByRole("listitem").filter({
    hasText: home.publish.title,
  });
  await expect(publish).toContainText(home.publish.locked);
  await expect(publish.getByRole("link")).toHaveCount(0);
  await expect(main).not.toContainText(/€/);
  await expect(
    main.getByRole("heading", { level: 2, name: home.campaigns.title }),
  ).toBeVisible();
  await expect(
    main.getByRole("link", { name: home.campaigns.seeAll }),
  ).toHaveAttribute("href", "/fr/campagnes");
  await page.setViewportSize({ width: 375, height: 900 });
  await expect(stateInColumn).toBeHidden();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(stateInColumn).toBeVisible();
  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoAxeViolation(
      page,
      `accueil créateur, première visite, à ${width} px`,
      {
        wcag22: true,
      },
    );
  }

  // Published (E01-Q11): the checklist leaves, and so does « Bien démarrer »; a network without its badge and with
  // figures older than 90 days gives the two lines of « À faire » (E01-Q12), the profile its alias, state and completeness.
  await withSql(async (sql) => {
    await sql`
      update profiles.creator_public_profiles
         set status = 'published', published_at = now()
       where account_id = ${accountId}`;
  });
  await page.reload();
  await expect(title(page)).toHaveText(homeTitleOf("fr"));
  await expect(
    main.getByRole("heading", { level: 2, name: frCreatorProfile.page.title }),
  ).toBeVisible();
  await expect(main.locator('[aria-busy="true"]')).toHaveCount(0);
  await expect(main.getByText(frMember.home.creator.lead)).toBeVisible();
  await expect(main.getByText(guide.title)).toHaveCount(0);
  // CA08: nothing to do, no block (no title, no frame).
  await expect(main.getByText(home.toDo.title, { exact: true })).toHaveCount(0);
  await withSql(async (sql) => {
    await sql`
      insert into profiles.creator_social_accounts
        (account_id, network_code, is_primary, handle, followers_count, figures_measured_at)
      values (${accountId}, 'instagram', true, ${`home_${accountId.slice(0, 8)}`}, 1200,
              now() - interval '100 days')`;
  });
  await page.reload();
  await expect(main.locator('[aria-busy="true"]')).toHaveCount(0);
  const todo = main.getByRole("region", { name: home.toDo.title });
  await expect(todo.getByRole("listitem")).toHaveCount(2);
  await expect(
    todo.getByRole("link", {
      name: /^Faites vérifier votre compte Instagram$/,
    }),
  ).toHaveAttribute(
    "href",
    "/fr/compte/profil/verification/propriete?network=instagram",
  );
  await expect(
    todo.getByRole("link", { name: /^Vos chiffres Instagram datent du / }),
  ).toHaveAttribute("href", "/fr/compte/profil?step=3");
  await expect(main.getByText(/^Profil [A-Z0-9]{6}$/)).toBeVisible();
  await expect(
    main.getByText(frCreatorProfile.state.published, { exact: true }),
  ).toBeVisible();
  await expect(
    main.getByText(frCreatorProfile.completeness.label),
  ).toBeVisible();
  await expect(main.getByRole("meter")).toHaveCount(0);
  await expect(
    main.getByRole("link", { name: frCreatorProfile.home.review }),
  ).toHaveAttribute("href", "/fr/compte/profil");
  await expect(
    main.getByRole("link", { name: frCreatorProfile.preview.title }),
    // Replaced assertion (RUF fix-12, D97 (4)): the preview is « Mon profil » itself.
  ).toHaveAttribute("href", "/fr/compte/profil");
  await expect(
    main.getByRole("link", { name: home.campaigns.seeAll }),
  ).toHaveAttribute("href", "/fr/campagnes");
  await expect(main).not.toContainText(/€/);
  for (const width of [375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoAxeViolation(
      page,
      `accueil créateur, publié, à ${width} px`,
      {
        wcag22: true,
      },
    );
  }
  // The way the card shows really opens the profile (17 §2.4): its page and its title.
  await page.setViewportSize({ width: 1440, height: 900 });
  await main.getByRole("link", { name: frCreatorProfile.home.review }).click();
  await expect(title(page)).toHaveText(frCreatorProfile.page.title);
  await expect(page).toHaveURL(/\/fr\/compte\/profil$/);
});

// L2AU-2 and L2AU-3 (logo test of L2A; 20 §11.3, §11.8; 17 §2.2, §2.3): the space's role pill in
// the header at every width, a dot of 12 px on a neutral ground, nothing cut or overflowing at
// 320 px; the link of the home card underlined and aligned to the left. One case per language.
for (const [locale, role] of [
  ["fr", "creator"],
  ["en", "advertiser"],
] as const) {
  test(`L2AU-2, L2AU-3: the ${role} home in ${locale}, the role pill in the header and an underlined link, at 320, 375 and 1440 px`, async ({
    page,
  }) => {
    await openHome(page, locale, role);
    // The banner: the page's own header, inside <main>, titles the home with the same words.
    for (const width of [320, 375, 1440]) {
      const where = `${width} px`;
      await page.setViewportSize({ width, height: 900 });
      // Under breakpoint-header (360 px) the role is one word, so that the header holds with the bell (17 §2.2, L4K).
      const pill = page
        .getByRole("banner")
        .getByText(
          width < 360
            ? MEMBER[locale].space[`${role}Short`]
            : MEMBER[locale].space[role],
          { exact: true },
        );
      await expect(pill, where).toBeVisible();
      const look = await pill.evaluate((element) => {
        const style = getComputedStyle(element);
        const dot = element.querySelector('[aria-hidden="true"]');
        const header = element.closest("header");
        const probe = document.createElement("span");
        element.append(probe);
        probe.style.backgroundColor = "var(--color-surface-raised)";
        const raised = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return {
          inHeader: header !== null,
          neutral: style.backgroundColor === raised,
          bordered: parseFloat(style.borderTopWidth) > 0,
          dot: dot?.getBoundingClientRect().width ?? 0,
          cut: element.scrollWidth > element.clientWidth,
          lines: Math.round(
            (element.clientHeight -
              parseFloat(style.paddingTop) -
              parseFloat(style.paddingBottom)) /
              parseFloat(style.lineHeight),
          ),
          headerCut:
            header === null ? true : header.scrollWidth > header.clientWidth,
          right: Math.max(
            ...[...(header?.children ?? [])].map(
              (child) => child.getBoundingClientRect().right,
            ),
          ),
        };
      });
      expect(look.inHeader, where).toBe(true);
      expect(look.neutral, where).toBe(true);
      expect(look.bordered, where).toBe(true);
      expect(look.dot, where).toBeGreaterThanOrEqual(12);
      expect([look.cut, look.headerCut, look.lines], where).toEqual([
        false,
        false,
        1,
      ]);
      expect(look.right, where).toBeLessThanOrEqual(width);
      if (width === 320) continue;
      // The link that stays on the home: the pill of its first task, for both roles since RUE-06 (RUE-A §4: no text
      // link is left, the pill is a button in 700, centred, not underlined).
      const link = page.locator("main").getByRole("link", {
        name: MEMBER[locale].accountState.complete,
        exact: true,
      });
      const style = await link.evaluate((element) => {
        const computed = getComputedStyle(element);
        return {
          decoration: computed.textDecorationLine,
          align: computed.textAlign,
          weight: computed.fontWeight,
        };
      });
      expect(style, where).toEqual({
        decoration: "none",
        align: "center",
        weight: "700",
      });
    }
  });
}

// RUB-T10 (archives/jalons/rub/annexe.md; E01.0-CA01 to CA08): the shell of the Lot 3bis. CA05 (skip link,
// focus on the h1) stays with TD5.3 and TD5.5, the single `nav` and `aria-current` with TD5.1.

/** The aside of the account, after the navigation, from lg only (RUB-B §1). */
function accountAside(page: Page) {
  return page.getByRole("complementary", {
    name: MEMBER.fr.accountState.label,
    exact: true,
  });
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  const { x, y, width, height } = box ?? { x: 0, y: 0, width: 0, height: 0 };
  return { x, y, width, height, right: x + width, bottom: y + height };
}

/** The surface of an element and the line its `::before` draws, if any (E01.0-S07, S08). */
function markOf(locator: Locator) {
  return locator.evaluate((element) => {
    const line = getComputedStyle(element, "::before");
    return {
      surface: getComputedStyle(element).backgroundColor !== "rgba(0, 0, 0, 0)",
      line: line.content === "none" ? null : line.width,
    };
  });
}

const outlineOf = (locator: Locator) =>
  locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return [style.outlineStyle, style.outlineWidth, style.outlineOffset].join(
      " ",
    );
  });

/** The contour of AP1: 2 px, inside the edge by the inset offset of the focus ring. */
const CONTOUR = "solid 2px -3px";

/**
 * AP1 (20 §11.8; U-3), under forced colours then back: the contour of the current link, none on an
 * idle one, and at the focus of the current link the ring in its place, at its own offset.
 */
async function expectForcedContour(
  page: Page,
  current: Locator,
  idle: Locator,
  ringOffset: "-3px" | "2px",
  where: string,
): Promise<void> {
  await page.emulateMedia({ forcedColors: "active" });
  await expect.poll(() => outlineOf(current), { message: where }).toBe(CONTOUR);
  await expect(idle, where).toHaveCSS("outline-style", "none");
  // From the keyboard, away and back: the ring shows on `:focus-visible` alone.
  await current.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(current, where).toBeFocused();
  await expect
    .poll(() => outlineOf(current), { message: `${where}, focused` })
    .toBe(`solid 3px ${ringOffset}`);
  await current.blur();
  await page.emulateMedia({ forcedColors: "none" });
  await expect(current, where).toHaveCSS("outline-style", "none");
}

/** The answer of the API, with the profile it holds said published. */
async function answerPublished(page: Page, route: string): Promise<void> {
  await page.route(route, async (intercepted) => {
    const response = await intercepted.fetch();
    const profile = (await response.json()) as Record<string, unknown>;
    await intercepted.fulfill({
      response,
      json: { ...profile, status: "published" },
    });
  });
}

test("RUB-T10, E01.0-T01, E01.0-CA01, E01.0-CA02, E01.0-CA03, E01.0-CA04, E01.0-CA06: the column, the header and the bar of a new brand, its state in words in the aside, from 320 to 1440 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openHome(page, "fr", "advertiser");
  const aside = accountAside(page);
  const banner = page.getByRole("banner");
  const brand = banner.getByRole("link", { name: "INFLUXX", exact: true });
  const pill = banner.getByText(MEMBER.fr.space.advertiser, { exact: true });
  const headerLanguage = banner.locator('a[hreflang="en"]');
  const footLanguage = aside.locator('a[hreflang="en"]');
  await expect(page.locator("[data-announcer]")).toHaveCount(1);

  // CA04: words and one link, 4 px apart, no pill.
  const state = aside.getByText(
    MEMBER.fr.accountState.state.replace("{state}", frBrandProfile.state.draft),
    { exact: true },
  );
  const missing = aside.getByText(/^\d+ informations manquantes$/);
  const way = aside.getByRole("link", {
    name: MEMBER.fr.accountState.complete,
    exact: true,
  });
  await expect(state).toHaveCSS("font-weight", "700");
  await expect(way).toHaveAttribute("href", "/fr/compte/profil");
  await expect(way).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(way).toHaveCSS("border-top-width", "0px");
  expect((await boxOf(way.locator("svg"))).width).toBe(16);

  for (const width of [1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const where = `${width} px`;
    // CA01: the column of 256 px, INFLUXX then the pill under it.
    const column = await boxOf(mainNavigation(page, "fr").locator(".."));
    expect(column.width, where).toBe(256);
    const [top, role] = [await boxOf(brand), await boxOf(pill)];
    expect(role.y, where).toBeGreaterThanOrEqual(top.bottom);
    expect(role.x, where).toBeCloseTo(top.x, 0);
    const [first, second, third] = [
      await boxOf(state),
      await boxOf(missing),
      await boxOf(way),
    ];
    expect(second.y - first.bottom, where).toBeCloseTo(4, 0);
    expect(third.y - second.bottom, where).toBeCloseTo(4, 0);
    expect(third.height, where).toBeGreaterThanOrEqual(44);
    // The aside after the navigation, its foot at the bottom of the column.
    const [list, held] = [
      await boxOf(mainNavigation(page, "fr")),
      await boxOf(aside),
    ];
    expect(held.y, where).toBeGreaterThanOrEqual(list.bottom);
    expect(held.bottom, where).toBeCloseTo(900, 0);
    // CA06, CA07: the language in the foot alone; each control at the width of its content.
    await expect(headerLanguage, where).toBeHidden();
    await expect(footLanguage, where).toHaveAttribute("lang", "en");
    const language = await boxOf(footLanguage);
    expect(language.height, where).toBeGreaterThanOrEqual(44);
    const signOut = await boxOf(
      aside.getByRole("button", {
        name: MEMBER.fr.footer.signOut,
        exact: true,
      }),
    );
    expect(language.x, where).toBeCloseTo(signOut.x, 0);
    for (const control of [language, signOut]) {
      expect(control.width, where).toBeLessThan(held.width - 2 * 16);
    }
    await expect(
      aside.getByText(/^Connecté avec .+@example\.test$/),
    ).toBeVisible();
    // CA02: the current entry has its surface and its line of 2 px.
    expect(
      await markOf(mainNavigation(page, "fr").locator('[aria-current="page"]')),
    ).toEqual({ surface: true, line: "2px" });
    await expectNoAxeViolation(page, `coquille marque à ${width} px`, {
      wcag22: true,
    });
    if (width === 1440) {
      const nav = mainNavigation(page, "fr");
      await expectForcedContour(
        page,
        nav.locator('[aria-current="page"]'),
        nav.getByRole("link", {
          name: MEMBER.fr.nav.entries.account,
          exact: true,
        }),
        "2px",
        where,
      );
    }
  }

  // CA01, CA03, CA06: below lg, the header of 64 px on one line, the bar of 56 px, no aside.
  for (const width of [768, 375]) {
    await page.setViewportSize({ width, height: 812 });
    const where = `${width} px`;
    await expect(aside, where).toBeHidden();
    expect((await boxOf(banner)).height, where).toBe(64);
    const middles = [];
    for (const item of [brand, pill, headerLanguage]) {
      const box = await boxOf(item);
      middles.push(box.y + box.height / 2);
    }
    expect(Math.max(...middles) - Math.min(...middles), where).toBeLessThan(1);
    await expect(headerLanguage, where).toHaveAttribute("lang", "en");
    expect((await boxOf(headerLanguage)).height).toBeGreaterThanOrEqual(44);
    const nav = mainNavigation(page, "fr");
    // The border of the bar sits above its 56 px.
    expect((await boxOf(nav.locator("ul").first())).height, where).toBe(56);
    // Accueil, Campagnes, Créateurs, Relations (L4B-08) and Compte.
    await expect(nav.getByRole("link"), where).toHaveCount(5);
    if (width === 375) {
      await expectForcedContour(
        page,
        nav.locator('[aria-current="page"]'),
        nav.getByRole("link", {
          name: MEMBER.fr.nav.entries.account,
          exact: true,
        }),
        "-3px",
        where,
      );
    }
    await expectNoAxeViolation(page, `coquille marque à ${width} px`, {
      wcag22: true,
    });
  }

  // CA01 at 320 px, both languages: the header holds within its gutters. Under 360 px its pills
  // narrow, the language to 12 px of inset, the role to 8; from 360 they are those of the mockups,
  // 24 and 12 px (RUB-B §1; RUB-11, E01.0-S04).
  for (const locale of ["fr", "en"] as const) {
    // CA06: the link leads to the same page in the other language.
    if (locale === "en") {
      await headerLanguage.click();
      await expect(page).toHaveURL(/\/en\/brand$/);
      // Off the pill, whose hover zoom would widen the box measured below.
      await page.mouse.move(0, 400);
    }
    const other = banner.locator("a[hreflang]");
    // The zoom of the hover goes back to 1 before the boxes are measured, or they are read mid-transition.
    await settled(other);
    await expect(other).toHaveAttribute("lang", locale === "fr" ? "en" : "fr");
    for (const [width, inset, roleInset] of [
      [320, "12px", "8px"],
      [359, "12px", "8px"],
      [360, "24px", "12px"],
      [375, "24px", "12px"],
    ] as const) {
      await page.setViewportSize({ width, height: 812 });
      const where = `${locale}, ${width} px`;
      await expect(other, where).toHaveCSS("padding-left", inset);
      await expect(other, where).toHaveCSS("padding-right", inset);
      const space = banner.getByText(
        width < 360
          ? MEMBER[locale].space.advertiserShort
          : MEMBER[locale].space.advertiser,
        { exact: true },
      );
      await expect(space, where).toHaveCSS("padding-left", roleInset);
      await expect(space, where).toHaveCSS("padding-right", roleInset);
      const [name, language] = [await boxOf(space), await boxOf(other)];
      expect(name.height, where).toBeLessThan(40);
      expect(language.height, where).toBeLessThan(52);
      expect(language.x, where).toBeGreaterThanOrEqual(name.right + 8);
      expect(language.right, where).toBeLessThanOrEqual(width - 16 + 0.5);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        where,
      ).toBeLessThanOrEqual(width);
    }
  }
});

test("RUB-T10, E01.0-T02, E01.0-CA02, E01.0-CA04, E01.0-CA07, E01.0-CA08: one edge of the h1 on a narrow and a wide page, nothing after « Publié », an ancestor without surface, one sign-out per click", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openHome(page, "fr", "creator");
  const aside = accountAside(page);
  const nav = mainNavigation(page, "fr");
  await expect(
    aside.getByRole("link", {
      name: frCreatorProfile.home.complete,
      exact: true,
    }),
  ).toHaveAttribute("href", "/fr/compte/profil");

  /** CA08: where the h1 starts, at each width; 304 px from the column and the gutter at 1440. */
  const edges = async () => {
    const found: number[] = [];
    for (const width of [1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      found.push((await boxOf(title(page))).x);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    return found;
  };
  const narrow = await edges();
  expect(narrow.slice(1)).toEqual([304, 304]);

  /** E01.0-S17 (U-7): the one frame of the page, which carries the glow, and the width it offers. */
  const frameAt1440 = async () => {
    const frame = page.getByRole("main").locator(".bg-header-glow");
    await expect(frame).toHaveCount(1);
    const { width } = await boxOf(frame);
    const content = await frame.evaluate((element) => {
      const style = getComputedStyle(element);
      return (
        element.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight)
      );
    });
    return { width, content };
  };
  const narrowFrame = await frameAt1440();
  expect(narrowFrame.content).toBeLessThanOrEqual(768);
  expect(narrowFrame.content).toBeCloseTo(768, 0);

  // CA02: on a sub-page, the rubric is an ancestor, without surface nor line.
  await nav
    .getByRole("link", { name: MEMBER.fr.nav.entries.account, exact: true })
    .click();
  await expect(title(page)).toHaveText(ACCOUNT.fr.hub.title);
  expect(await edges()).toEqual(narrow);
  // CA04: once published, the state alone: no count, no link but the language's.
  await answerPublished(page, "**/api/v1/me/creator-profile");
  await page
    .getByRole("main")
    .getByRole("link", {
      name: ACCOUNT.fr.nav.accountProfileCreator,
      exact: true,
    })
    .click();
  await expect(title(page)).toHaveText(frCreatorProfile.page.title);
  await expect(
    aside.getByText(
      MEMBER.fr.accountState.state.replace(
        "{state}",
        frCreatorProfile.state.published,
      ),
      { exact: true },
    ),
  ).toBeVisible();
  await expect(aside.getByText(/manquante/)).toHaveCount(0);
  await expect(aside.getByRole("link")).toHaveCount(1);
  expect(await edges()).toEqual(narrow);
  // The wide page's frame is as wide as the narrow one's, its content wider.
  const wideFrame = await frameAt1440();
  expect(wideFrame.width).toBe(narrowFrame.width);
  expect(wideFrame.content).toBeGreaterThan(narrowFrame.content);
  expect(
    await markOf(
      nav.getByRole("link", {
        name: MEMBER.fr.nav.entries.account,
        exact: true,
      }),
    ),
  ).toEqual({ surface: false, line: null });
  expect(await markOf(nav.locator('[aria-current="page"]'))).toEqual({
    surface: true,
    line: "2px",
  });
  // AP1 on this sub-page: the sub-entry in the column, the ancestor in the bar alone.
  const ancestor = nav.getByRole("link", {
    name: MEMBER.fr.nav.entries.account,
    exact: true,
  });
  const home = nav.getByRole("link", {
    name: MEMBER.fr.nav.entries.home,
    exact: true,
  });
  await expectForcedContour(
    page,
    nav.locator('[aria-current="page"]'),
    home,
    "2px",
    "sub-entry at 1440 px",
  );
  await page.emulateMedia({ forcedColors: "active" });
  await expect(ancestor).toHaveCSS("outline-style", "none");
  await page.setViewportSize({ width: 375, height: 812 });
  await expect.poll(() => outlineOf(ancestor)).toBe(CONTOUR);
  await expect(home).toHaveCSS("outline-style", "none");
  await page.emulateMedia({ forcedColors: "none" });
  await expect(ancestor).toHaveCSS("outline-style", "none");
  await page.setViewportSize({ width: 1440, height: 900 });

  // CA07: while the call runs, the busy label, the same width, and no second call.
  let calls = 0;
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/auth/logout", async (route) => {
    calls += 1;
    await held;
    await route.continue();
  });
  const signOut = aside.getByRole("button");
  await expect(signOut).toHaveAccessibleName(MEMBER.fr.footer.signOut);
  const resting = (await boxOf(signOut)).width;
  await signOut.click();
  await expect(signOut).toHaveAccessibleName(frAuth.logout.busy);
  await expect(signOut).toHaveAttribute("aria-busy", "true");
  await expect(signOut).toHaveAttribute("aria-disabled", "true");
  expect((await boxOf(signOut)).width).toBe(resting);
  await signOut.click({ force: true });
  await signOut.press("Enter");
  release();
  await expect(title(page)).toHaveText(ACCOUNT.fr.signedOut.title);
  expect(calls).toBe(1);
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

// E01.1-T05, E01.2-T05 (E01.1-CA14, E01.2-CA14; RUE-fix-2, RUET-3): the reading of the profile that draws a home is held
// at the relay, then answered by a failure. The home announces its loading under its own h1, ends on its message and
// « Réessayer » with the navigation still there (axe at both widths), and draws itself once the reading answers again.
// The brand's home in French, the creator's in English: one case each, the other language of each is the same component.
const HOME_STATES = [
  {
    id: "E01.1-T05, E01.1-CA14",
    locale: "fr",
    role: "advertiser",
    reading: "**/api/v1/me/brand-profile",
    retry: frBrandProfile.page.retry,
  },
  {
    id: "E01.2-T05, E01.2-CA14",
    locale: "en",
    role: "creator",
    reading: "**/api/v1/me/creator-profile",
    retry: enCreatorProfile.page.retry,
  },
] as const;

for (const { id, locale, role, reading, retry } of HOME_STATES) {
  test(`${id}: the ${role} home in ${locale} announces its loading, ends on « ${retry} » when its profile cannot be read, and draws itself again`, async ({
    page,
  }) => {
    const t = AUTH_LABELS[locale];
    await seedMember(page, {
      role,
      language: locale,
      acceptTerms: true,
      sessions: ["chrome.windows"],
    });
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(reading, async (route) => {
      await held;
      await route.fulfill({ status: 503, json: { error: "unavailable" } });
    });
    await open(page, HOME_PATHS[locale][role]);

    // Loading: the h1 and the navigation are there, the frame announces the wait in words (aria-busy, label read).
    await expect(title(page)).toHaveText(homeTitleOf(locale));
    await expect(mainNavigation(page, locale)).toBeVisible();
    await expect(
      page
        .getByRole("main")
        .locator('[aria-busy="true"]')
        .filter({ hasText: t.home.loading }),
    ).toHaveCount(1);

    // Failure: the message and « Réessayer », the navigation unchanged; axe at both widths.
    release();
    const again = page.getByRole("button", { name: retry, exact: true });
    await expect(again).toBeVisible();
    await expect(page.getByText(t.home.unavailable)).toBeVisible();
    await expect(mainNavigation(page, locale)).toBeVisible();
    for (const width of [375, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await expectNoAxeViolation(
        page,
        `accueil ${role} illisible ${locale} à ${width}`,
      );
    }

    // The reading answers again: « Réessayer » draws the home.
    await page.unroute(reading);
    await again.click();
    await expect(page.getByText(t.home.unavailable)).toHaveCount(0);
    await expect(
      page.getByRole("main").getByRole("heading", { level: 2 }).first(),
    ).toBeVisible();
    await expect(title(page)).toHaveText(homeTitleOf(locale));
  });
}
