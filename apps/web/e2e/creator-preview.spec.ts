// "Ce que voit une marque" (docs/mvp/07 RG49, RG84, RG102, RG104, RG113; 17 §5.2, §7.1; jalons/l2g, commit 14;
// jalons/ruh line 09, E15.1-T01 to T04): since RUF fix-12 (D97 (4)) the preview is « Mon profil » itself, under its h1;
// since RUH-09 it is the body of the anonymous profile a brand opens (ProfileBody, the same components), in the frame of
// a preview (C66), with two grey tabs (the draft without a visual: creator-portfolio.spec.ts). A creator published with
// two approved visuals reads, in French at 375 px
// the tab before (the visuals drawn from what the API stored, the title, the badge, the bands, the example of « Proposé
// car », never the handle, the address nor an exact figure; the buttons of the brand a decor, inert and announced once,
// under the hat), at 768 px the heart of the decor beside the title, then in English at 1 440 px the tab after (the
// handle and the address as text, never a link, the exact figures and shares marked as revealed, the sentence of the
// decor in the box), the tabs moved by the keyboard. One creator, one seed and one test for both languages, to keep
// the added time short. The texts are the locale files', never copies; no amount, rate or price anywhere (D48, D78).
import { seedMember } from "./support/account";
import { retireInternals, seedColleague } from "./support/backoffice";
import { expectNoAxeViolation } from "./support/axe";
import {
  approveVisualsAsAgent,
  BIO,
  depositVisuals,
  HEADLINE,
  publishProfileAsAgent,
  seedCreatorWithoutPortfolio,
  seededHandle,
} from "./support/creator-portfolio";
import { expect, open, test } from "./support/journey";
import enCreatorProfile from "@/locales/en/creator-profile.json" with { type: "json" };
import frCreatorProfile from "@/locales/fr/creator-profile.json" with { type: "json" };
import frCreatorSearch from "@/locales/fr/creator-search.json" with { type: "json" };

const PATHS = {
  fr: { profile: "/fr/compte/profil" },
  en: { profile: "/en/account/profile" },
} as const;
const CAPTION = "Mon plat du jour";
/** What a decor must never hold: a control, a link, a field or a stop of the tab order (S §5). */
const FOCUSABLE_IN_DECOR =
  "[inert] button, [inert] a, [inert] input, [inert] [href], [inert] [tabindex], [inert] [role=button]";

test.afterAll(async () => {
  await retireInternals();
});

test("E15.1-T01 to T04: a creator reads his page as a brand sees it, before an introduction in French at 375 and 768 px, then after it in English at 1 440 px (07 RG84, RG102, RG104, RG113)", async ({
  page,
}) => {
  const fr = frCreatorProfile;
  const en = enCreatorProfile;
  const agent = await seedColleague("agent", "Alice");
  const { accountId } = await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  await seedCreatorWithoutPortfolio(page, accountId, agent.accountId);
  const handle = seededHandle(accountId);

  // E15.1-T03, a draft not published and without an approved visual: creator-portfolio.spec.ts, which reads that page
  // already (no visit more here, for the budget of the line).
  await page.setViewportSize({ width: 375, height: 900 });
  await depositVisuals(page, 2);
  await approveVisualsAsAgent(accountId, agent.accountId, CAPTION);
  await publishProfileAsAgent(accountId, agent.accountId);

  // The way in (the link of the summary of "mon profil") is proved by creator-portfolio.spec.ts, which
  // already opens that page: no second visit of it here, for the budget of the line.
  await open(page, PATHS.fr.profile);
  // Replaced assertion (D97 (4)): the h1 of the preview becomes the h2 of its section on « Mon profil ».
  await expect(
    page.getByRole("heading", { level: 2, name: fr.preview.title }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 1, name: fr.page.title }),
  ).toBeVisible();
  await expect(page.getByText(fr.preview.explain)).toBeVisible();
  await expect(page.getByText(fr.preview.notPublished)).toHaveCount(0);
  await expect(page.locator("main [data-edit-step]")).toHaveCount(5);
  const card = page.locator("[data-preview-card]");

  // E15.1-T01, T02: the tab before, layer A, in the frame of a preview: the grey tabs, the sentence of the tab and of
  // the frame; the short title as h2 (replaced assertion: « Profil {alias} » is the one name under it, no more the
  // heading), the bio, the two approved visuals drawn from what the API stored (never an address), the caption in
  // their name, the badge dated, the bands, the source of the figures (RG49).
  const before = page.getByRole("tab", { name: fr.preview.before });
  await expect(before).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText(fr.preview.beforeIntro)).toBeVisible();
  await expect(page.locator("[data-preview-frame=zone]")).toContainText(
    fr.preview.frameTitle,
  );
  await expect(
    card.getByRole("heading", { level: 2, name: HEADLINE }),
  ).toBeVisible();
  await expect(card.getByText(/^Profil \S+$/)).toBeVisible();
  await expect(card.locator("[data-preview-mode=before]")).toHaveText(
    fr.preview.mode.before,
  );
  await expect(card.getByText(BIO)).toBeVisible();
  // Replaced assertion: the visuals are the gallery of E02b (C34), a carousel at 375 px, no more a list of figures.
  const carousel = card.locator("[data-gallery-carousel] img");
  await expect(carousel).toHaveCount(2);
  await expect(carousel.first()).toHaveAttribute(
    "src",
    /^data:image\/webp;base64,/,
  );
  await expect(carousel.first()).toHaveAttribute("alt", new RegExp(CAPTION));
  await expect(card.locator("[data-preview-no-visual]")).toHaveCount(0);
  const line = card.locator("[data-network=instagram]");
  await expect(line.locator("[data-badge=account_verified]")).toBeVisible();
  // Replaced assertion: the band is a figure of C35 in the line, no more a row `data-field`.
  await expect(line.getByText(fr.reference.audience_band.micro)).toBeVisible();
  await expect(line).toContainText(fr.preview.source.declared);
  await expect(card.getByText(fr.preview.networksNote)).toBeVisible();
  // E15-Q2, M §7: « Proposé car » announced as an example, built of the served values.
  await expect(card.locator("[data-preview-example]")).toContainText(
    fr.preview.exampleTag,
  );
  // RG102: before an introduction, no handle, no address, no exact figure, nothing marked as revealed.
  const text = (await page.locator("main").innerText()).replace(/\s/g, "");
  for (const secret of [handle, "instagram.com", "48000", "48123"]) {
    expect(text, secret).not.toContain(secret);
  }
  await expect(card.locator("[data-revealed]")).toHaveCount(0);
  await expect(card.getByText(fr.layer.revealed)).toHaveCount(0);
  // E15.1-T04, RU-43: the decor of the brand, inert, without a control, announced once, under the hat below 1 024 px.
  await expect(page.locator(FOCUSABLE_IN_DECOR)).toHaveCount(0);
  await expect(page.getByText(fr.preview.decor)).toHaveCount(1);
  await expect(
    page.locator("[data-preview-frame=zone] > [data-preview-decor-note]"),
  ).toBeVisible();
  await expect(card.locator("[data-preview-decor=heart]")).toBeHidden();
  await expect(card.locator("[data-sticky-aside]")).toBeHidden();
  await expectNoAxeViolation(page, "what a brand sees, before, fr, 375", {
    wcag22: true,
  });

  // E15.1-T01 at 768 px: the mosaic, the heart of the decor beside the title, the sentence still under the hat.
  await page.setViewportSize({ width: 768, height: 900 });
  await expect(card.locator("[data-gallery-mosaic]")).toBeVisible();
  await expect(card.locator("[data-preview-decor=heart]")).toBeVisible();
  await expect(card.locator("[data-preview-decor=heart]")).toContainText(
    frCreatorSearch.shortlist.add,
  );
  await expect(page.getByText(fr.preview.decor)).toBeVisible();

  // The same creator in English at 1 440 px, the tab after: the handle and the address as text, never a link, the
  // exact figures in place of the bands and the exact shares, marked as revealed; the tabs answer the arrows.
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, PATHS.en.profile);
  await expect(
    page.getByRole("heading", { level: 1, name: en.page.title }),
  ).toBeVisible();
  await page.getByRole("tab", { name: en.preview.after }).click();
  await expect(page.getByText(en.preview.afterIntro)).toBeVisible();
  await expect(card.locator("[data-preview-mode=after]")).toHaveText(
    en.preview.mode.after,
  );
  const after = card.locator("[data-network=instagram]");
  await expect(after).toContainText(handle);
  await expect(after).toContainText(`instagram.com/${handle}`);
  // E15-Q4: the handle and the address are text, never a link out of INFLUXX.
  await expect(page.locator('main a[href*="instagram"]')).toHaveCount(0);
  // Replaced assertion: the exact figure stands in place of its band (S13, S18), no more beside it.
  await expect(card.locator("[data-key-figures-of=main]")).toContainText(
    "48,000 followers",
  );
  await expect(
    after.locator("[data-revealed=identity]").getByText(en.layer.revealed),
  ).toBeVisible();
  await expect(
    after.locator("[data-revealed=figures]").getByText(en.layer.revealed),
  ).toBeVisible();
  await expect(card.locator("[data-revealed=shares]")).toContainText("70 %");
  await expect(page.locator("[data-preview-after-empty]")).toHaveCount(0);
  await expect(card.locator("[data-gallery-mosaic] img")).toHaveCount(2);
  // From 1 024 px the sentence of the decor is in the box, once.
  await expect(
    card.locator("[data-sticky-aside] [data-preview-decor-note]"),
  ).toHaveText(en.preview.decor);
  await expect(page.getByText(en.preview.decor)).toHaveCount(1);
  await expect(page.locator(FOCUSABLE_IN_DECOR)).toHaveCount(0);
  await expectNoAxeViolation(page, "what a brand sees, after, en, 1440", {
    wcag22: true,
  });
  await page.getByRole("tab", { name: en.preview.after }).press("ArrowLeft");
  await expect(
    page.getByRole("tab", { name: en.preview.before }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(
    page.getByRole("tab", { name: en.preview.before }),
  ).toBeFocused();
  await expect(page.locator("[data-preview-panel=before]")).toBeVisible();
  await expect(page.locator("main")).not.toContainText(handle);
});
