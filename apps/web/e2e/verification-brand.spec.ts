// A brand's request for « Marque vérifiée » (docs/mvp/06 RG46 to RG54, RG84, RG97, CA26 to CA29; jalons/l2e,
// commit 20; split off `verification.spec.ts` by jalons/l2f, commit 01), in French at 1 440 px and in
// English at 375 px, against the real API and the local stack: block 4 of the profile, the code of the
// domain, the internal block asked at the request and nowhere before, the request sent, an agent's
// refusal written by the database as his door would, the dated badge, then a badge to refresh. No amount,
// rate or price anywhere (D78).
import { seedMember } from "./support/account";
import { retireInternals, seedColleague } from "./support/backoffice";
import { expect, open, reload, test, title } from "./support/journey";
import { expectNoTypedLink } from "./support/screen-guards";
import {
  brandBlock,
  BRAND_JOURNEY,
  brandRequestsOf,
  COPY,
  expectAxe,
  expectNothingForbidden,
  fixed,
  grantBrandAsAgent,
  internalDetailsOf,
  PROFILE,
  refuseAsAgent,
  revokeBrandCodes,
  setWebsiteDomain,
  WIDTHS,
} from "./support/verification";

/**
 * The page that holds the line of the badge for a draft (RUF-09): a draft opens on its wizard without a
 * step, the line sits under the recap of the review, `?step=review`.
 */
const BRAND_PAGE = {
  fr: `${PROFILE.fr}?step=review`,
  en: `${PROFILE.en}?step=review`,
} as const;

test.afterAll(async () => {
  await retireInternals();
});

test("E10.6-T02: a brand asks for the badge « Marque vérifiée » in French, from the profile to the dated badge, a refusal written on the way (06 RG46 à RG54, RG84, CA26 à CA29)", async ({
  page,
}) => {
  const copy = COPY.fr.own;
  const brand = COPY.fr.brand;
  await page.setViewportSize({ width: 1440, height: 900 });
  const { accountId } = await seedMember(page, {
    role: "advertiser",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  const agent = await seedColleague("agent", "Noa");

  // Block 4, internal layer: nothing asked, what the badge states, and with no domain the badge told
  // impossible BEFORE any button (CA26), the publication of the profile untouched.
  await open(page, BRAND_PAGE.fr);
  const block = brandBlock(page);
  await expect(block).toContainText(brand.badgeLine.toRequest);
  // AP5 (F1): « À demander » is never a missing field, so never in the warning tone (E10-Q20).
  await expect(
    block.getByText(brand.badgeLine.toRequest, { exact: true }),
  ).not.toHaveClass(/feedback-warning/);
  await expect(block).toContainText(copy.brandBlock.affirms);
  await expect(block).toContainText(copy.brandBlock.noDomain);
  await expect(block.locator("a")).toHaveCount(0);
  await expect(block.locator("[data-badge]")).toHaveCount(0);
  await expectNothingForbidden(page, '[data-section="verification"]');
  expect(await brandRequestsOf(accountId)).toEqual([]);

  // Screen 1: what the badge states (two things) and does not state, what is shown with it, dated; no
  // request exists yet (RG49, RG50, RG53).
  await setWebsiteDomain(accountId, "maison-e2e.example");
  await reload(page);
  await block.getByRole("link", { name: brand.badgeLine.title }).click();
  await expect(page).toHaveURL(new RegExp(`${BRAND_JOURNEY.fr}$`));
  await expect(title(page)).toHaveText(copy.brand.title);
  await expect(page.locator("[data-step]")).toHaveText(
    copy.ownership.steps.progress
      .replace("{current}", "1")
      .replace("{total}", "3")
      .replace("{name}", copy.brand.steps.affirm),
  );
  const main = page.getByRole("main");
  for (const name of [
    copy.brand.affirm.title,
    copy.brand.affirm.yesTitle,
    copy.brand.affirm.not.title,
  ]) {
    await expect(main.getByRole("heading", { name })).toBeVisible();
  }
  for (const text of [
    copy.verif.badge.brandVerified.help,
    copy.brand.affirm.intro,
    copy.brand.affirm.items.domain,
    copy.brand.affirm.items.registration,
    copy.brand.affirm.byHand,
    copy.brand.affirm.not.solvency,
    copy.brand.affirm.not.serious,
    copy.brand.affirm.not.experience,
    copy.brand.affirm.not.quality,
    copy.brand.affirm.preview.never,
    copy.brandBlock.optional,
  ]) {
    await expect(main.getByText(text, { exact: true })).toBeVisible();
  }
  await expect(page.locator("[data-preview]")).toContainText(
    new RegExp(
      "Marque vérifiée le \\d{1,2}(er)? \\S+ 20\\d\\d — domaine et immatriculation contrôlés\\.",
    ),
  );
  await expectNothingForbidden(page);
  expect(await brandRequestsOf(accountId)).toEqual([]);

  // Screen 2: the code the API issued, the two ways to publish it, its validity, then the internal block
  // asked HERE and nowhere before (RG47), three fields in the internal layer.
  await page.getByRole("button", { name: copy.brand.affirm.continue }).click();
  const code = page.locator("[data-ownership-code] [data-code-box-value]");
  await expect(code).toHaveText(/^INFLUX-[2-9A-HJKMNP-Z]{8}$/);
  const [draft] = await brandRequestsOf(accountId);
  expect(draft?.status).toBe("draft");
  expect(draft?.code).toBe(await code.innerText());
  await expect(page.locator("[data-step]")).toContainText(
    copy.brand.steps.publish,
  );
  for (const text of [
    copy.brand.publish.ways.dns.title,
    copy.brand.publish.ways.dns.text,
    copy.brand.publish.ways.page.title,
    copy.brand.publish.ways.page.text,
    copy.brand.publish.neverAsk,
    copy.brand.publish.screenshot,
  ]) {
    await expect(main.getByText(text, { exact: true })).toBeVisible();
  }
  await expect(page.locator("[data-code-validity]")).toContainText(
    fixed(copy.verif.ownership.codeExpiry),
  );
  await expect(
    page
      .locator("[data-internal-block]")
      .getByText(brand.layer.internal, { exact: true }),
  ).toHaveCount(3);
  await expectNothingForbidden(page);
  await expectAxe(page, "brand verification, screen 2, fr", WIDTHS);

  // Nothing is sent while a field is missing: the three are named and the first one takes the focus.
  const send = page.getByRole("button", { name: copy.brand.publish.submit });
  await send.click();
  await expect(page.getByText(copy.brand.details.required)).toHaveCount(3);
  await expect(page.locator("#brand-legal-name")).toBeFocused();
  expect((await brandRequestsOf(accountId))[0]?.status).toBe("draft");
  expect(await internalDetailsOf(accountId)).toBeNull();

  // Screen 3: the block is stored, then the request goes (RG46, RG47).
  await page.locator("#brand-legal-name").fill("Maison E2E SAS");
  await page.locator("#brand-registration-country").selectOption("FR");
  await page.locator("#brand-registration-number").fill("123 456 789");
  await send.click();
  await expect(
    page.getByRole("heading", { name: copy.brand.sent.title }),
  ).toBeVisible();
  await expect(main.getByText(copy.brand.sent.body)).toBeVisible();
  await expect(main.getByText(copy.verif.request.pending)).toBeVisible();
  expect((await brandRequestsOf(accountId))[0]?.status).toBe("pending");
  expect(await internalDetailsOf(accountId)).toEqual({
    legal_name: "Maison E2E SAS",
    registration_country_code: "FR",
    registration_number: "123 456 789",
  });
  // The way back leads to the profile, a draft on its wizard (RUF-08); the line of the badge is on the review (RUF-09).
  await page.getByRole("link", { name: copy.brand.sent.back }).click();
  await expect(title(page)).toHaveText(brand.page.title);
  await page.locator("[data-to-check]").click();
  await expect(page.locator("[data-review]")).toBeVisible();
  await expect(block).toContainText(
    new RegExp(
      fixed(copy.state.requested).replace(/\s+$/, "") +
        " \\d{1,2}(er)? \\S+ 20\\d\\d",
    ),
  );
  // the domain code still lives: the one link leads back to it (L2FU-1), never a second request
  await expect(block.locator("a")).toHaveCount(1);
  await expect(block.locator("a")).toHaveText(brand.badgeLine.title);
  // RUFS-1 (E10.6, the line of the badge): the page holds no link to an address typed.
  await expectNoTypedLink(page);

  // The agent refuses (the database writes what his door writes): the reason of the closed list, its
  // text, what to do next; asked again at once, the delay left is the real Retry-After (RG56, RG60).
  const [sent] = await brandRequestsOf(accountId);
  await refuseAsAgent(sent!.id, agent.accountId, "registration_not_found");
  await reload(page);
  const refusal = block.locator('[data-reason="registration_not_found"]');
  await expect(refusal).toContainText(
    copy.brand.refusal.reason.registration_not_found,
  );
  await expect(refusal).toContainText(copy.brand.refusal.next.fixDetails);
  await expectNothingForbidden(page, '[data-section="verification"]');
  await block.getByRole("link", { name: brand.badgeLine.title }).click();
  // the journey says the refusal too, above a new start (RUI-T5), as a warning and not as an error
  const previous = main.locator('[data-reason="registration_not_found"]');
  await expect(previous).toContainText(
    copy.brand.refusal.reason.registration_not_found,
  );
  await expect(previous).toContainText(copy.brand.refusal.next.fixDetails);
  await page.getByRole("button", { name: copy.brand.affirm.continue }).click();
  await expect(page.locator('[data-failure="retryLater"]')).toContainText(
    /dans 24\sheures/,
  );
  await expectAxe(page, "brand verification, refused, fr", WIDTHS);
  expect((await brandRequestsOf(accountId))[0]?.status).toBe("rejected");

  // The badge, granted by an agent: the date complete in the sentence of RG84, on the profile and at the
  // end of the journey; the badge of the account, never one per network (RG53).
  await grantBrandAsAgent(accountId, agent.accountId, "active");
  await open(page, BRAND_PAGE.fr);
  await expect(block.locator('[data-badge="brand_verified"]')).toContainText(
    new RegExp(
      "Marque vérifiée le \\d{1,2}(er)? \\S+ 20\\d\\d — domaine et immatriculation contrôlés\\.",
    ),
  );
  await expect(block).toContainText(copy.verif.badge.brandVerified.help);
  await expect(block.locator("a")).toHaveCount(0);
  await expectNoTypedLink(page);
  await open(page, BRAND_JOURNEY.fr);
  await expect(
    page.getByRole("heading", { name: copy.brand.done.title }),
  ).toBeVisible();
  await expect(main.getByText(/Ce badge arrive à échéance le/)).toBeVisible();
  await expectAxe(page, "brand verification, done, fr", WIDTHS);
});

test("a brand asks for the badge in English at 375 px: block 4, the domain code, the request sent, then a badge to refresh (06 RG54, RG84, RG97)", async ({
  page,
}) => {
  const copy = COPY.en.own;
  const brand = COPY.en.brand;
  await page.setViewportSize({ width: 375, height: 812 });
  const { accountId } = await seedMember(page, {
    role: "advertiser",
    language: "en",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  await setWebsiteDomain(accountId, "maison-e2e.example");
  const agent = await seedColleague("agent", "Noa");

  await open(page, BRAND_PAGE.en);
  // The line of the badge is a row of the review, no section of its own (RUF-09).
  const block = brandBlock(page);
  await expect(block).toContainText(brand.badgeLine.toRequest);
  await expect(block.getByRole("link")).toHaveText(brand.badgeLine.title);
  // RUFS-1: the domain seeded is read on the review as text, and no link on the page leads to it.
  await expect(page.locator("[data-review]")).toContainText(
    "maison-e2e.example",
  );
  await expectNoTypedLink(page);
  await block.getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`${BRAND_JOURNEY.en}$`));
  await expect(page.locator("[data-preview]")).toContainText(
    new RegExp(
      "Brand verified on \\w+ \\d{1,2}, 20\\d\\d — domain and company registration checked\\.",
    ),
  );
  await expectNothingForbidden(page);
  await page.getByRole("button", { name: copy.brand.affirm.continue }).click();
  await expect(
    page.locator("[data-ownership-code] [data-code-box-value]"),
  ).toHaveText(/^INFLUX-[2-9A-HJKMNP-Z]{8}$/);
  await expect(
    page.getByText(copy.brand.publish.ways.dns.title, { exact: true }),
  ).toBeVisible();
  // A code that stops living says so, with the one way to a new one (RUI-T5).
  await revokeBrandCodes(accountId);
  await reload(page);
  await expect(page.locator('[data-request="expired"]')).toHaveText(
    copy.verif.request.expired,
  );
  await page
    .getByRole("button", { name: copy.ownership.code.renewExpired })
    .click();
  await expect(page.locator("[data-code-box-value]")).toBeVisible();
  await expectAxe(page, "brand verification, screen 2, en", WIDTHS);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.locator("#brand-legal-name").fill("Maison E2E Ltd");
  await page.locator("#brand-registration-country").selectOption("GB");
  await page.locator("#brand-registration-number").fill("01234567");
  await page.getByRole("button", { name: copy.brand.publish.submit }).click();
  await expect(
    page.getByRole("main").getByText(copy.brand.sent.body),
  ).toBeVisible();
  expect((await brandRequestsOf(accountId))[0]?.status).toBe("pending");
  await expectAxe(page, "brand verification, sent, en", WIDTHS);
  await page.setViewportSize({ width: 375, height: 812 });

  // A badge past its validity is written as such, dated, with the way to refresh it (RG54, RG97).
  await grantBrandAsAgent(accountId, agent.accountId, "to_refresh");
  await open(page, BRAND_PAGE.en);
  // The line of the badge is a row of the review, no section of its own (RUF-09).
  await expect(block.locator('[data-badge="brand_verified"]')).toContainText(
    new RegExp(
      "Brand verified on \\w+ \\d{1,2}, 20\\d\\d — verification needs refreshing\\.",
    ),
  );
  // …and until when it stays shown, the end of its grace (RG54, l2f/textes.md)
  await expect(
    block.locator('[data-badge-notice="verif.expiry.brandToRefresh"]'),
  ).toContainText(fixed(copy.verif.expiry.brandToRefresh));
  await block.getByRole("link", { name: brand.badgeLine.title }).click();
  await expect(
    page.getByRole("main").getByText(copy.brand.affirm.refresh),
  ).toBeVisible();
});
