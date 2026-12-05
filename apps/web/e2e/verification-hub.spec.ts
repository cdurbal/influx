// "Mes vérifications" (docs/mvp/17 §5.3; 22-refonte-ux-ui E14.1; 08 RG4, RG12, RG13; jalons/rui, line 02), in French
// then in English, at 375 and 1 440 px, against the real API and the local stack, and the texts of the locale files,
// never copies: the page reached by the rubric "Compte", its empty state, one section per network with its two
// levels, the condition written before any action, the sentence a brand reads, a visit that asks nothing and the one
// button that opens a request (E14-Q2). The badges, the refusals and the contests seen from the page are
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
} from "./support/verification";
import enAccount from "@/locales/en/account.json" with { type: "json" };
import frAccount from "@/locales/fr/account.json" with { type: "json" };
import frMember from "@/locales/fr/member.json" with { type: "json" };

const HUB = {
  fr: "/fr/compte/verifications",
  en: "/en/account/verifications",
} as const;

test("E14.1-T01, E14.1-CA01, E14.1-CA02, E14.1-CA03, E14.1-CA05, E14.1-CA07, RUI-AX: « Mes vérifications » by the rubric Compte, empty then one section per network, a visit that asks nothing and one button that does, in French and in English", async ({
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
  await expect(
    main.getByRole("link", { name: copy.hub.empty.cta }),
  ).toHaveAttribute("href", "/fr/compte/profil#creator-section-networks");

  // Two networks: a section each with its handle or what is missing, no global badge (RG13), nothing due.
  await seedLines(accountId, true);
  await reload(page);
  await expect(main.getByText(copy.hub.lead)).toBeVisible();
  await expect(main.getByRole("heading", { level: 2 })).toHaveText([
    `${COPY.fr.brand.reference.network.instagram} camille_cuisine`,
    `${COPY.fr.brand.reference.network.tiktok} ${copy.hub.section.noHandle}`,
  ]);
  await expect(accountRow(page)).toContainText(copy.line.absent.account);
  await expect(audienceRow(page)).toContainText(
    copy.line.absent.audienceNeedsAccount,
  );
  await expect(audienceRow(page).locator("a, button")).toHaveCount(0);
  const tiktok = main.locator('[data-verification-line="tiktok"]');
  await expect(tiktok.getByText(copy.line.needIdentifier)).toBeVisible();
  await expect(
    tiktok.locator('[data-verification-action="fillIdentifier"]'),
  ).toHaveAttribute("href", "/fr/compte/profil#creator-section-networks");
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
});
