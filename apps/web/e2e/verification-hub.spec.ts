// « Mes réseaux », formerly « Mes vérifications » (D107; docs/mvp/17 §5.3; 22-refonte-ux-ui E14.1; 07 RG140 to RG155;
// 08 RG4, RG12, RG13; jalons/rui, line 02; jalons/ruh R6e), in French then in English, at 375 and 1 440 px, against the
// real API and the local stack, and the texts of the locale files, never copies: the page reached by the rubric
// "Compte", its empty state, one section per network line with its rows « Compte » and « Audience », the state of the
// data and the short badges of the verification (the sentence in a tip, read at the keyboard), « Modifier » to the page
// of the line and back, a frozen profile without « Modifier », the sentence a brand reads, a visit that asks nothing
// and the one button that opens a request (E14-Q2). The badges, the refusals and the contests seen from the page are
// verification-lifecycle.spec.ts.
import { seedMember } from "./support/account";
import { expectHeadingOrder } from "./support/axe";
import { expect, open, reload, test, title } from "./support/journey";
import {
  accountRow,
  audienceRow,
  COPY,
  expectAxe,
  expectNothingForbidden,
  JOURNEY,
  requestsOf,
  seedLines,
  WIDTHS,
  withSql,
} from "./support/verification";
import enAccount from "@/locales/en/account.json" with { type: "json" };
import frAccount from "@/locales/fr/account.json" with { type: "json" };
import frCreatorProfile from "@/locales/fr/creator-profile.json" with { type: "json" };
import frMember from "@/locales/fr/member.json" with { type: "json" };

const HUB = {
  fr: "/fr/compte/verifications",
  en: "/en/account/verifications",
} as const;

test("E14.1-T01, E14.1-CA01, E14.1-CA02, E14.1-CA03, E14.1-CA05, E14.1-CA07, RUI-AX, RUH-T10: « Mes réseaux » by the rubric Compte, empty then one section per line, « Modifier » to its page and back, frozen without it, a visit that asks nothing and one button that does, in French and in English (D107)", async ({
  page,
}) => {
  const copy = COPY.fr.own;
  const { accountId } = await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  const opened: string[] = [];
  page.on("request", (sent) => {
    if (
      sent.method() === "POST" &&
      sent.url().endsWith("/api/v1/me/verification/requests")
    ) {
      opened.push(sent.url());
    }
  });

  // By the sub-menu of « Compte » from 1 024 px: the second entry, the one current one; no network, no row.
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "/fr/compte");
  const nav = page.getByRole("navigation", { name: frMember.shell.nav.label });
  await nav
    .getByRole("link", {
      name: frAccount.nav.accountVerifications,
      exact: true,
    })
    .click();
  await expect(page).toHaveURL(new RegExp(`${HUB.fr}$`));
  await expect(title(page)).toHaveText(copy.hub.title);
  await expect(nav.locator('[aria-current="page"]')).toHaveText(
    frAccount.nav.accountVerifications,
  );
  const main = page.getByRole("main");
  await expect(main.getByText(copy.hub.empty.title)).toBeVisible();
  // D107: « Ajouter un réseau » to the list of step 3, come from « Mes réseaux » (RG152)
  await expect(main.getByRole("link", { name: copy.hub.add })).toHaveAttribute(
    "href",
    "/fr/compte/profil?step=3&from=networks",
  );

  // Two networks: a section each with its handle or what is missing, no global badge (RG13), nothing due.
  await seedLines(accountId, true);
  await reload(page);
  await expect(main.getByText(copy.hub.lead)).toBeVisible();
  await expect(main.getByRole("heading", { level: 2 })).toHaveText([
    `${COPY.fr.brand.reference.network.instagram} camille_cuisine`,
    `${COPY.fr.brand.reference.network.tiktok} ${copy.hub.section.noHandle}`,
  ]);
  // D107: the rows « Compte » and « Audience », the state of the data then the short badge of the verification, its
  // sentence in a tip that the keyboard opens (D34; the condition of RG12 written before any action, in the tip)
  await expect(accountRow(page)).toContainText(copy.hub.row.account);
  await expect(audienceRow(page)).toContainText(copy.line.audience);
  await expect(
    accountRow(page).locator('[data-data-state="incomplete"]'),
  ).toHaveText(frCreatorProfile.summary.incomplete);
  await expect(
    audienceRow(page).locator('[data-data-state="incomplete"]'),
  ).toHaveText(frCreatorProfile.summary.incomplete);
  const notVerified = accountRow(page).locator('[data-not-verified="account"]');
  const tip = notVerified.getByRole("tooltip", { includeHidden: true });
  await expect(tip).toBeHidden();
  await page.locator("#reseau-instagram").focus();
  await page.keyboard.press("Tab");
  await expect(notVerified.getByRole("button")).toBeFocused();
  await expect(tip).toBeVisible();
  await expect(tip).toHaveText(copy.line.absent.account);
  await page.keyboard.press("Escape");
  await expect(tip).toBeHidden();
  await expect(
    audienceRow(page).locator(
      '[data-not-verified="audienceNeedsAccount"] [role="tooltip"]',
    ),
  ).toHaveText(copy.line.absent.audienceNeedsAccount);
  await expect(
    audienceRow(page).locator("[data-verification-action]"),
  ).toHaveCount(0);
  // « Modifier » of each row opens the page of the line at its step, come from « Mes réseaux » (RG152)
  for (const [row, step, name] of [
    [accountRow(page), 3, copy.hub.editAccount],
    [audienceRow(page), 4, copy.hub.editAudience],
  ] as const) {
    await expect(
      row.getByRole("link", {
        name: name.replace(
          "{network}",
          COPY.fr.brand.reference.network.instagram,
        ),
        exact: true,
      }),
    ).toHaveAttribute(
      "href",
      `/fr/compte/profil?step=${step}&network=instagram&from=networks`,
    );
  }
  // the handle and the link to fill in: the gesture cedes to « Modifier », the reason in the tip (L2EU-3)
  const tiktok = main.locator('[data-verification-line="tiktok"]');
  await expect(
    tiktok.locator('[data-not-verified="needIdentifier"] [role="tooltip"]'),
  ).toHaveText(copy.line.needIdentifier);
  await expect(tiktok.locator("[data-verification-action]")).toHaveCount(0);
  await expect(
    tiktok.locator('[data-networks-edit="account_verified"]'),
  ).toHaveAttribute(
    "href",
    "/fr/compte/profil?step=3&network=tiktok&from=networks",
  );
  await expect(main.locator("[data-badge]")).toHaveCount(0);
  // the banner counts what waits for him: nothing does, no banner (CA02)
  await expect(main.getByText(/votre attention/)).toHaveCount(0);
  // the sentence a brand reads beside a badge, word for word (RUI-T1)
  await expect(main.getByText(copy.verif.advertiser.disclaimer)).toBeVisible();
  await expectNothingForbidden(page);
  await expectAxe(page, "my verifications, fr", WIDTHS);
  await expectHeadingOrder(page, "my verifications, fr");

  // In English, below 1 024 px: the way back to the page-menu of the rubric.
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page, HUB.en);
  await expect(title(page)).toHaveText(COPY.en.own.hub.title);
  await expect(
    main.getByRole("link", {
      name: `${enAccount.hub.backPrefix} ${enAccount.hub.back}`,
      exact: true,
    }),
  ).toHaveAttribute("href", "/en/account");
  await expectAxe(page, "my verifications, en", WIDTHS);

  // Nothing was asked by the visits; the button asks once, at a double click too, then shows the code.
  await open(page, HUB.fr);
  const start = accountRow(page).getByRole("button", {
    name: new RegExp(copy.line.cta.start),
  });
  await expect(start).toBeVisible();
  expect(opened).toEqual([]);
  expect(await requestsOf(accountId)).toEqual([]);
  await start.dblclick();
  await expect(page).toHaveURL(
    new RegExp(`${JOURNEY.fr}\\?network=instagram$`),
  );
  await expect(
    page.locator("[data-ownership-code] [data-code-box-value]"),
  ).toHaveText(/^INFLUX-/);
  expect(opened).toHaveLength(1);
  expect(await requestsOf(accountId)).toHaveLength(1);

  // A published profile: « Modifier » opens the page of the line, « Revenir à mes réseaux » leads back to its section,
  // focused (RG153); the request opened above is « En examen » or « Non envoyée », dated in its tip.
  const setStatus = (status: "published" | "suspended") =>
    withSql(
      (sql) =>
        sql`update profiles.creator_public_profiles
               set status = ${status}, published_at = now()
             where account_id = ${accountId}`,
    );
  await setStatus("published");
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, HUB.fr);
  await expect(
    accountRow(page).locator('[data-request-badge="started"]'),
  ).toContainText(copy.hub.badge.started);
  await accountRow(page)
    .locator('[data-networks-edit="account_verified"]')
    .click();
  await expect(page).toHaveURL(
    /\/fr\/compte\/profil\?step=3&network=instagram&from=networks$/,
  );
  await page.getByRole("button", { name: copy.hub.return }).click();
  await expect(page).toHaveURL(new RegExp(`${HUB.fr}#reseau-instagram$`));
  await expect(page.locator("#reseau-instagram")).toBeFocused();

  // A frozen profile: said in a notice, neither « Modifier » nor « Ajouter un réseau » (E03-Q13).
  await setStatus("suspended");
  await reload(page);
  await expect(main.locator("[data-networks-frozen]")).toBeVisible();
  await expect(main.locator("[data-networks-edit]")).toHaveCount(0);
  await expect(main.locator("[data-networks-add]")).toHaveCount(0);
  await expectAxe(page, "my networks, frozen, fr", WIDTHS);
});
