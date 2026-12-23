// "Mon profil de marque" (docs/mvp/17 §4.2, M2; 06 RG3, RG5, RG15, RG17, RG19, RG27, RG35, RG83 to RG85, CA1, CA2, CA4,
// CA6, CA7, CA39, CA44, CA46, CA47; jalons/ruf, commit 08: E10.1-T01, T03, E10.2-T01, E10.3-T01, L2BT-4, L2BT-5): the
// wizard of three steps in the address (`?step=`), saved by itself, its formats by network (a format of a network
// unticked never sent, RU-32), its internal zone (C24), the missing fields named and the submission from the page of
// transition, in French at 1 440 px and in English at 375 px; a save that fails (C25); no horizontal scroll at 375, 768
// and 1 440 px; and a creator who finds its own profile, never the brand's (18 T14.3; inverted at L2D). A member seeded
// in the local stack (no code, no mail); the texts are the locale files', never copies.
import { connectAsMigrationRole } from "@influx/test-kit/db";
import type { Page, Route } from "@playwright/test";
import { statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import frCampaign from "@/locales/fr/campaign.json" with { type: "json" };
import enCreatorProfile from "@/locales/en/creator-profile.json" with { type: "json" };
import frCreatorProfile from "@/locales/fr/creator-profile.json" with { type: "json" };
import enBrandProfile from "@/locales/en/brand-profile.json" with { type: "json" };
import frBrandProfile from "@/locales/fr/brand-profile.json" with { type: "json" };
import enMember from "@/locales/en/member.json" with { type: "json" };
import frAccount from "@/locales/fr/account.json" with { type: "json" };
import frAuth from "@/locales/fr/auth.json" with { type: "json" };
import frMember from "@/locales/fr/member.json" with { type: "json" };
import frVerification from "@/locales/fr/verification.json" with { type: "json" };
import { seedMember } from "./support/account";
import { expectNoAxeViolation } from "./support/axe";
import { expectNoAxeAtWidths } from "./support/axe-widths";
import {
  BEFORE_THE_PAUSE_MS,
  clickTogether,
  failCall,
} from "./support/gesture-races";
import {
  expect,
  homeTitleOf,
  open,
  reload,
  test,
  title,
} from "./support/journey";
import { settled } from "./support/rendering";
import { expectNoTypedLink } from "./support/screen-guards";
import { S3_DOUBLE_ORIGIN, WEB_ORIGIN } from "./support/servers";

const COPY = { fr: frBrandProfile, en: enBrandProfile } as const;

const PATHS = { fr: "/fr/compte/profil", en: "/en/account/profile" } as const;

/** The title of the card of the homes before the Lot 3bis (`auth.home.howItWorks`, retired with its last caller, RUE-06). */
const OLD_HOW_IT_WORKS = "Comment ça marche";

/** The status of the automatic save once it holds (C25, RG83): at the foot from 768 px, in the line of meta under. */
function savedLine(page: Page, locale: "fr" | "en") {
  return page.locator('[data-save-state="saved"]:visible', {
    hasText: COPY[locale].wizard.save.saved.split("{")[0]?.trim(),
  });
}

/** The one live region of the page (C29). */
function announcer(page: Page) {
  return page.locator("[data-announcer]");
}

/** The segment of a step (C41), as a screen reader names it. */
function segment(page: Page, locale: "fr" | "en", step: 1 | 2 | 3) {
  return page
    .getByRole("list", { name: COPY[locale].wizard.stepsLabel })
    .getByRole("link")
    .nth(step - 1);
}

/** « Continuer : Ce que vous cherchez », the main button of the foot of a step. */
function nextButton(page: Page, locale: "fr" | "en", step: 2 | 3) {
  const copy = COPY[locale];
  return page.getByRole("button", {
    name: copy.wizard.next.replace("{step}", copy.wizard.steps[step].title),
  });
}

/**
 * L2BT-5: the three steps, from the first, at 375, 768 and 1 440 px, and no link served (RUBS-5); back at 375 px.
 * RUF-AX: each step, in the language asked, at 375 and 1 440 px (E10.1 to E10.3).
 */
async function expectStepsFit(page: Page, locale: "fr" | "en") {
  for (const step of [1, 2, 3] as const) {
    if (step > 1) await segment(page, locale, step).click();
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: COPY[locale].wizard.steps[step].title,
      }),
    ).toBeVisible();
    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await expectNoHorizontalScroll(page, `${locale}, step ${step}, ${width}`);
    }
    await expect(page.getByRole("main").locator('a[href^="http"]')).toHaveCount(
      0,
    );
    await page.setViewportSize({ width: 375, height: 800 });
    await settled(page.locator("[data-wizard] > section"));
    await expectNoAxeAtWidths(
      page,
      `my brand profile, step ${String(step)}, ${locale}`,
    );
  }
}

/** L2BT-5: the page never scrolls sideways, whatever its width. */
async function expectNoHorizontalScroll(page: Page, where: string) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow, where).toBeLessThanOrEqual(0);
}

async function profileStatus(accountId: string): Promise<string> {
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    const [row] = await sql<{ status: string }[]>`
      select status::text as status from profiles.advertiser_profiles
       where account_id = ${accountId}`;
    return row?.status ?? "none";
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** What the autosave has stored of the draft (06 RG83): the base, not the status line, tells it is there. */
async function storedBrandOf(accountId: string): Promise<{
  sector: string | null;
  website: string | null;
  topics: string[];
  formats: string[];
  role: string | null;
}> {
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    const [row] = await sql<
      {
        sector: string | null;
        website: string | null;
        topics: string[];
        formats: string[];
        role: string | null;
      }[]
    >`
      select p.primary_sector_code as sector, p.website_domain as website,
             coalesce((select array_agg(t.topic_code order by t.topic_code)
                         from profiles.advertiser_topics t
                        where t.account_id = p.account_id), '{}') as topics,
             coalesce((select array_agg(f.format_code order by f.format_code)
                         from profiles.advertiser_formats f
                        where f.account_id = p.account_id), '{}') as formats,
             p.contact_role as role
        from profiles.advertiser_profiles p
       where p.account_id = ${accountId}`;
    if (row === undefined) {
      throw new Error("the seeded brand has no profile");
    }
    return row;
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** The tagline typed on step 1 (D106, RUH-R4g). */
const WIZARD_TAGLINE = "Des cosmétiques naturels, pensés pour chaque jour.";

/** What the autosave has stored of the tagline (D106): the base, not the screen. */
async function storedTaglineOf(accountId: string): Promise<string | null> {
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    const [row] = await sql<{ tagline: string | null }[]>`
      select tagline from profiles.advertiser_profiles where account_id = ${accountId}`;
    return row?.tagline ?? null;
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** The contact page typed on step 3: a full address in https, read back as text (RUFS-1). */
const CONTACT_URL = "https://exemple.com/contact";

test("E10.2-CA03, E10.1-T01, E10.2-T01, E10.3-T01, E10.4-T01, E10.5-T01, RUF-AX: a brand fills the wizard of its profile in French at 1 440 px: steps in the address, layers, caps, formats by network, internal zone, autosave, reload, submission", async ({
  page,
}) => {
  const copy = COPY.fr;
  await page.setViewportSize({ width: 1440, height: 900 });
  const member = await seedMember(page, {
    role: "advertiser",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  // RU-32: every body the autosave sends, to prove a format of a network unticked never leaves.
  const patches: Record<string, unknown>[] = [];
  page.on("request", (request) => {
    if (
      request.method() === "PATCH" &&
      request.url().endsWith("/v1/me/brand-profile")
    ) {
      patches.push(request.postDataJSON() as Record<string, unknown>);
    }
  });
  await open(page, PATHS.fr);
  // A draft opens on its first incomplete step, written in the address (RU-32).
  await expect(page).toHaveURL(new RegExp(`${PATHS.fr}\\?step=1$`));
  await expect(title(page)).toHaveText(copy.page.title);
  await expect(
    page.getByText(
      copy.wizard.progress
        .replace("{step, number}", "1")
        .replace("{total, number}", "3"),
    ),
  ).toBeVisible();
  await expect(page.getByText(copy.wizard.draftNote)).toBeVisible();
  // RUF-fix-11 (D97 (2), (3), (5)): at 1 440 px the column lists the three steps (full titles) and « Vérifier et
  // envoyer » under « Mon profil de marque », its ancestor; the step shown carries the one aria-current; no segment shown.
  await expect(page.locator("[data-wizard] ol")).toBeHidden();
  const columnSteps = page
    .getByRole("navigation")
    .getByRole("list", { name: copy.wizard.stepsLabel });
  await expect(columnSteps.getByRole("link")).toHaveText([
    `1 · ${copy.wizard.steps[1].title}, En cours`,
    `2 · ${copy.wizard.steps[2].title}, À venir`,
    `3 · ${copy.wizard.steps[3].title}, À venir`,
    copy.wizard.review.title,
  ]);
  await expect(
    page.getByRole("navigation").locator('[aria-current="page"]'),
  ).toHaveText(`1 · ${copy.wizard.steps[1].title}, En cours`);
  await expect(
    page
      .getByRole("navigation")
      .getByRole("link", { name: "Mon profil de marque", exact: true }),
  ).not.toHaveAttribute("aria-current");
  await expect(
    page.getByText(copy.wizard.totalTime.replace("{minutes, number}", "8")),
  ).toBeVisible();
  // CA1: the name of the sign-up is there.
  await expect(
    page.getByLabel(new RegExp(copy.fields.companyName.label)),
  ).toHaveValue("Maison E2E");
  // CA2, E10-Q4: neither the country nor the language is asked again; the country is read, changed in « Mes informations ».
  await expect(
    page.getByRole("combobox", { name: copy.fields.country.label }),
  ).toHaveCount(0);
  await expect(page.locator('[data-account-value="country"]')).toContainText(
    copy.fields.country.label,
  );
  await expect(
    page.getByRole("link", { name: copy.fields.country.change }),
  ).toBeVisible();
  await expect(
    page.getByLabel(/langue de communication|connexion/i),
  ).toHaveCount(0);
  // E10.1-CA06 (F0 Q5): the label of the step once, icon AND text; the website, internal, carries its own.
  await expect(page.getByText(copy.layer.public, { exact: true })).toHaveCount(
    1,
  );
  await expect(
    page.getByText(copy.layer.public, { exact: true }).locator("svg"),
  ).toHaveCount(1);
  // E10-Q8: no gauge of completeness on the profile.
  await expect(page.getByRole("meter")).toHaveCount(0);
  // E10.1-S07: what is missing, counted, as a link to the review.
  await expect(
    page.getByRole("link", {
      name: /Il manque 10 informations · voir la liste/,
    }),
  ).toBeVisible();
  await expectNoAxeViolation(page, "mon profil de marque, étape 1, fr, 1440", {
    wcag22: true,
  });

  // Step 1. E10.1-CA10: the sectors in the order of the language.
  const sector = page.getByLabel(/^Secteur principal/);
  const sectorLabels = (await sector.locator("option").allTextContents()).slice(
    1,
  );
  expect(sectorLabels).toEqual(
    [...sectorLabels].sort(
      new Intl.Collator("fr", { sensitivity: "base" }).compare,
    ),
  );
  await sector.selectOption({
    label: copy.reference.sector.beauty_personal_care,
  });
  await page
    .getByLabel(new RegExp(`^${copy.fields.companySize.label}`))
    .selectOption({ label: copy.companySize["11_50"] });
  await page
    .getByLabel(new RegExp(`^${copy.fields.presentation.label}`))
    .fill(
      "Une marque de cosmétiques naturels qui cherche des créateurs sincères pour raconter ses produits au quotidien, avec des formats courts, un ton chaleureux et des collaborations suivies sur plusieurs mois.",
    );
  // RUH-R4g (D106): the tagline, one line just before the presentation, said optional, its counter over 120; the live
  // card shows it under the name line, and the autosave keeps it.
  const tagline = page.getByLabel(
    `${copy.fields.tagline.label} ${copy.field.optional}`,
    { exact: true },
  );
  await expect(tagline).toHaveAttribute("maxlength", "120");
  expect(
    await page
      .locator('input[name="tagline"], textarea[name="presentation"]')
      .evaluateAll((fields) =>
        fields.map((field) => field.getAttribute("name")),
      ),
  ).toEqual(["tagline", "presentation"]);
  await tagline.fill(WIZARD_TAGLINE);
  await expect(
    page.getByText(
      copy.field.characters
        .replace("{count, number}", String([...WIZARD_TAGLINE].length))
        .replace("{max, number}", "120"),
    ),
  ).toBeVisible();
  // The live card is closed by default: opened for the tagline, then closed again for the rest of the step.
  const previewToggle = page.getByRole("button", {
    name: copy.preview.toggle,
    exact: true,
  });
  await previewToggle.click();
  await expect(page.locator("[data-preview-tagline]")).toHaveText(
    WIZARD_TAGLINE,
  );
  await previewToggle.click();
  await expect(page.locator("[data-preview-tagline]")).toHaveCount(0);
  await expect
    .poll(() => storedTaglineOf(member.accountId))
    .toBe(WIZARD_TAGLINE);
  // The fold of step 1 (2): the website, internal (RU-23), reduced to its domain (CA4) with where a contact page goes.
  await page.locator("details[data-fold] summary").click();
  await expect(
    page.getByText(copy.layer.internal, { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(copy.fields.website.help)).toBeVisible();
  await page
    .getByLabel(new RegExp(`^${copy.fields.website.label}`))
    .fill("https://exemple.com/contact?utm=abc");
  await expect(
    page.getByText(copy.website.normalized.replace("{domain}", "exemple.com")),
  ).toBeVisible();
  await expect(
    page.getByLabel(new RegExp(`^${copy.fields.website.label}`)),
  ).toHaveValue("exemple.com");

  // Step 2, in the address; the step of the first one is done, the minutes left told.
  await nextButton(page, "fr", 2).click();
  await expect(page).toHaveURL(new RegExp(`\\?step=2$`));
  await expect(
    page.getByRole("heading", { level: 2, name: copy.wizard.steps[2].title }),
  ).toBeFocused();
  await expect(segment(page, "fr", 1)).toHaveAttribute(
    "data-step-state",
    "done",
  );
  await expect(
    page.getByText(copy.wizard.timeLeft.replace("{minutes, number}", "5")),
  ).toBeVisible();
  // E10.2-CA01: the cap of three topics is told before, and nothing more is offered once reached.
  const topics = page.getByLabel(new RegExp(`^${copy.fields.topics.label}`));
  for (const code of ["beauty", "fashion", "food"] as const) {
    await topics.selectOption(code);
  }
  await expect(page.getByText(copy.field.limitReached)).toBeVisible();
  await expect(topics.locator('option[value="travel"]')).toHaveCount(0);
  await page
    .getByRole("button", {
      name: copy.field.remove.replace("{label}", copy.reference.topic.food),
    })
    .click();
  // E10.2-CA03: without a network, a sentence and no format.
  await expect(page.getByText(copy.formats.empty)).toBeVisible();
  await expect(page.locator("[data-formats-network]")).toHaveCount(0);
  const networks = page.getByRole("group", {
    name: new RegExp(copy.fields.networks.label),
  });
  await networks.getByLabel(copy.reference.network.instagram).check();
  // E10.2-CA02: the formats of the network ticked, and the UGC group beside them; said.
  await expect(announcer(page)).toHaveText(
    copy.formats.shown.replace("{network}", copy.reference.network.instagram),
  );
  const instagram = page.getByRole("group", {
    name: copy.reference.network.instagram,
    exact: true,
  });
  await instagram.getByLabel(copy.reference.format.instagram_reel).check();
  await expect(
    page.getByRole("group", { name: copy.formats.ugc }),
  ).toBeVisible();
  await expect.poll(() => patches.some((body) => "formats" in body)).toBe(true);
  // P E10-Q6, RU-32: unticked, its formats are hidden and kept, said; a gesture after it sends the visible ones only.
  await networks.getByLabel(copy.reference.network.instagram).uncheck();
  await expect(announcer(page)).toHaveText(
    copy.formats.hidden.replace("{network}", copy.reference.network.instagram),
  );
  await expect(instagram).toHaveCount(0);
  await networks.getByLabel(copy.reference.network.tiktok).check();
  const sentBefore = patches.length;
  await page
    .getByRole("group", { name: copy.reference.network.tiktok, exact: true })
    .getByLabel(copy.reference.format.tiktok_video)
    .check();
  await expect
    .poll(() => patches.slice(sentBefore).some((body) => "formats" in body))
    .toBe(true);
  for (const body of patches.slice(sentBefore)) {
    expect(JSON.stringify(body.formats ?? [])).not.toContain("instagram_");
  }
  // Ticked again, its format is back, still chosen.
  await networks.getByLabel(copy.reference.network.instagram).check();
  await expect(
    page
      .getByRole("group", {
        name: copy.reference.network.instagram,
        exact: true,
      })
      .getByLabel(copy.reference.format.instagram_reel),
  ).toBeChecked();
  await page
    .getByLabel(new RegExp(`^${copy.fields.audienceCountries.label}`))
    .selectOption({ label: "France" });
  await page
    .getByLabel(new RegExp(`^${copy.fields.targetMarkets.ownLabel}`))
    .selectOption({ label: "France" });
  await page
    .getByLabel(new RegExp(`^${copy.fields.workingLanguages.label}`))
    .selectOption({ label: copy.workingLanguage.fr });
  await expectNoAxeViolation(page, "mon profil de marque, étape 2, fr, 1440", {
    wcag22: true,
  });

  // Step 3 (E10.3-T01): the sentence of D46 before the fields; the role, public, from a closed list of seven; the first
  // name, revealed; the internal zone, its e-mail, phone and contact page in a closed fold; no label of the step.
  await nextButton(page, "fr", 3).click();
  await expect(page).toHaveURL(new RegExp(`\\?step=3$`));
  const notice = page.getByText(copy.contactBlock.notice);
  await expect(notice).toBeVisible();
  const role = page.getByLabel(new RegExp(`^${copy.fields.contactRole.label}`));
  expect(
    await notice.evaluate(
      (sentence, field) =>
        (sentence.compareDocumentPosition(field) &
          Node.DOCUMENT_POSITION_FOLLOWING) !==
        0,
      await role.elementHandle(),
    ),
  ).toBe(true);
  await expect(role.locator("option")).toHaveCount(8);
  await expect(page.getByText(copy.layer.public, { exact: true })).toHaveCount(
    1,
  );
  await expect(
    page.getByText(copy.layer.revealed, { exact: true }),
  ).toHaveCount(1);
  const zone = page.locator("[data-internal-zone]");
  await expect(zone).toContainText(copy.layer.internal);
  await expect(
    zone.getByLabel(new RegExp(`^${copy.fields.contactEmail.label}`)),
  ).toBeHidden();
  await zone.locator("details[data-fold] summary").click();
  await expect(
    zone.getByLabel(new RegExp(`^${copy.fields.contactEmail.label}`)),
  ).toBeVisible();
  // RUFS-1: an address typed in the zone, shown back as text on E10.4 to E10.6, never as a link (RUBS-5).
  await zone
    .getByLabel(new RegExp(`^${copy.fields.contactUrl.label}`))
    .fill(CONTACT_URL);
  await role.selectOption({ label: copy.contactRole.marketing });
  await expectNoAxeAtWidths(page, "mon profil de marque, étape 3, fr");

  // RG83: it saves by itself; CA44: reloaded, the step and the draft are there (the base awaited, L2DT-1).
  await expect(savedLine(page, "fr")).toBeVisible();
  await expect
    .poll(async () => await storedBrandOf(member.accountId))
    .toEqual({
      sector: "beauty_personal_care",
      website: "exemple.com",
      topics: ["beauty", "fashion"],
      formats: ["instagram_reel", "tiktok_video"],
      role: "marketing",
    });
  await reload(page);
  await expect(page).toHaveURL(new RegExp(`\\?step=3$`));
  await expect(role).toHaveValue("marketing");
  // RUFT-5: a choice made, then « Vérifier mon profil » at once: the save leaves before its pause (600 ms) is over and
  // the value is in the database; the history keeps the steps and the choice: back to step 3 with it, forward to the review.
  await Promise.all([
    page.waitForRequest(
      (request) =>
        request.method() === "PATCH" &&
        request.url().endsWith("/v1/me/brand-profile"),
      { timeout: BEFORE_THE_PAUSE_MS },
    ),
    (async () => {
      await role.selectOption({ label: copy.contactRole.communication });
      await page.getByRole("button", { name: copy.wizard.toReview }).click();
    })(),
  ]);
  await expect(page).toHaveURL(new RegExp(`\\?step=verifier$`));
  await expect
    .poll(async () => (await storedBrandOf(member.accountId)).role)
    .toBe("communication");
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`\\?step=3$`));
  await expect(role).toHaveValue("communication");
  await page.goForward();
  await expect(page).toHaveURL(new RegExp(`\\?step=verifier$`));
  await segment(page, "fr", 1).click();
  await expect(page).toHaveURL(new RegExp(`\\?step=1$`));
  await expect(page.getByLabel(/^Secteur principal/)).toHaveValue(
    "beauty_personal_care",
  );
  await expect(
    page.getByRole("link", { name: copy.wizard.allFilled }),
  ).toBeVisible();

  // CA6 (E10.4, E10.5, E10.6): complete, it is reviewed and sent from the review, told once as sent, then read as
  // « Mon profil de marque » once reloaded; visible of no creator before the decision.
  await page.getByRole("link", { name: copy.wizard.allFilled }).click();
  await expect(page).toHaveURL(new RegExp(`\\?step=verifier$`));
  await expect(page.locator("[data-review]")).toContainText(
    copy.preview.heading,
  );
  // RUFS-1, E10.4: the contact page typed and the site reduced to its domain are read as text, no link on the page.
  await expect(page.locator("[data-review]")).toContainText(CONTACT_URL);
  await expect(page.locator("[data-review]")).toContainText("exemple.com");
  await expectNoTypedLink(page);
  await expectNoAxeAtWidths(
    page,
    "mon profil de marque, vérifier et envoyer, fr",
  );
  // RUFT-3: a sending the service cannot take (503) says so on the review, keeps what was typed and leaves the profile a
  // draft; the route lifted, the same button sends it.
  const unavailable = await failCall(page, "POST", "brand-profile/submit", {
    kind: "answer",
    status: 503,
    code: "service_unavailable",
  });
  await page.getByRole("button", { name: copy.submit.label }).click();
  await expect(page.getByText(copy.submit.unavailable)).toBeVisible();
  expect(unavailable.calls()).toBe(1);
  expect(await profileStatus(member.accountId)).toBe("draft");
  await unavailable.release();
  await page.getByRole("button", { name: copy.submit.label }).click();
  await expect(page.locator("[data-sent]")).toContainText(copy.sent.notice);
  await expect(page.locator("[data-sent]")).toContainText(
    copy.state.pending_review,
  );
  // RUFS-1, E10.5.
  await expectNoTypedLink(page);
  await expectNoAxeAtWidths(page, "mon profil de marque, envoyé, fr");
  expect(await profileStatus(member.accountId)).toBe("pending_review");
  await reload(page);
  await expect(page.locator("[data-sent]")).toHaveCount(0);
  await expect(page.locator("[data-profile-page]")).toContainText(
    copy.state.pending_review,
  );
  // RUFS-1, E10.6: « Mon profil de marque » (a line per step while the profile is not suspended), no link on the page.
  await expectNoTypedLink(page);
  await expectNoAxeAtWidths(page, "mon profil de marque, page, fr");
});

test("L2BT-4, L2BT-5, E10.4-T01, RUF-AX: a brand on a phone in English: no horizontal scroll at 375, 768 and 1 440 px, the first missing field focused from the review, a save that fails then succeeds, no French left", async ({
  page,
}) => {
  const copy = COPY.en;
  await page.setViewportSize({ width: 375, height: 800 });
  await seedMember(page, {
    role: "advertiser",
    language: "en",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  await open(page, PATHS.en);
  await expect(page).toHaveURL(new RegExp(`${PATHS.en}\\?step=1$`));
  await expect(title(page)).toHaveText(copy.page.title);
  // L2BT-5: the three steps at three widths, never wider than the screen; no link served (RUBS-5). In English here,
  // in French at the end; the steps reached by their segments, without a reload.
  await expectStepsFit(page, "en");
  // CA7 from the review: the button is never disabled; the step of the first missing field opens, the field focused.
  await open(page, `${PATHS.en}?step=review`);
  await expect(page.locator("[data-publish-missing]")).toHaveCount(0);
  await expectNoAxeAtWidths(page, "my brand profile, review, en");
  await page.getByRole("button", { name: copy.submit.label }).click();
  const summary = page.locator("[data-publish-missing]");
  await expect(summary).toBeFocused();
  await expectNoAxeAtWidths(page, "my brand profile, review with gaps, en");
  await summary.getByRole("link").first().click();
  await expect(page).toHaveURL(new RegExp(`\\?step=1$`));
  await expect(page.locator("#brand-profile-primarySector")).toBeFocused();
  await expect(page.getByText(copy.fieldErrors.required).first()).toBeVisible();

  // L2BT-4 (C25): a save that fails is told with « Retry », the entry kept; « Retry » sends it, the success announced.
  await page.route("**/api/v1/me/brand-profile", (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({
            error: {
              code: "service_unavailable",
              message: "test",
              requestId: "00000000-0000-4000-8000-000000000000",
            },
          }),
        })
      : route.fallback(),
  );
  const name = page.getByLabel(new RegExp(copy.fields.companyName.label));
  await name.fill("Maison E2E Nova");
  const failed = page.locator('[data-save-state="failed"]:visible');
  await expect(failed).toContainText(copy.wizard.save.failed);
  await expect(name).toHaveValue("Maison E2E Nova");
  // RUF-fix-2 (J2): over a save that failed, « Save and finish later » says nothing (C25 says the failure).
  await page.getByRole("button", { name: copy.wizard.leave }).click();
  await expect(failed).toContainText(copy.wizard.save.failed);
  await expect(page.getByText(copy.wizard.leaveNotice)).toHaveCount(0);
  await expect(announcer(page)).not.toHaveText(copy.wizard.leaveAnnounce);
  await page.unroute("**/api/v1/me/brand-profile");
  await failed.getByRole("button", { name: copy.page.retry }).click();
  await expect(savedLine(page, "en")).toBeVisible();
  await expect(announcer(page)).toHaveText(copy.wizard.save.recovered);
  await expect(page.getByText(copy.wizard.leaveNotice)).toHaveCount(0);

  // CA46: not a word of French among the texts of the screen.
  const shown = (await page.locator("main").innerText()).toLowerCase();
  const french = [
    frBrandProfile.state.draft,
    frBrandProfile.wizard.draftNote,
    frBrandProfile.wizard.steps[1].title,
    frBrandProfile.wizard.save.idle,
    frBrandProfile.fields.primarySector.label,
    frBrandProfile.layer.public,
  ];
  for (const text of french) {
    expect(shown, text).not.toContain(text.toLowerCase());
  }

  // L2BT-5 in French.
  await open(page, `${PATHS.fr}?step=1`);
  await expectStepsFit(page, "fr");

  // RUFT-6 at 375 px: « Continuer » (a step changed, its save awaited) and « ‹ Mon compte » clicked in the same task: the
  // way out wins, the address left is the account's, never the step's (EC-RUF-07-6, `useLeavingPage`).
  await open(page, `${PATHS.fr}?step=1`);
  await expect(
    page.getByRole("heading", {
      level: 2,
      name: COPY.fr.wizard.steps[1].title,
    }),
  ).toBeVisible();
  await clickTogether(
    page,
    nextButton(page, "fr", 2),
    page.getByRole("main").getByRole("link", {
      name: `${frAccount.hub.backPrefix} ${frAccount.hub.back}`,
      exact: true,
    }),
  );
  await expect(page).toHaveURL(/\/fr\/compte$/);
  // RUFT-6 at 1 440 px: another entry of the column (« Mes informations ») clicked right after a step of the column.
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, `${PATHS.fr}?step=1`);
  const column = page.getByRole("navigation");
  const details = column.getByRole("link", {
    name: frAccount.nav.accountDetails,
    exact: true,
  });
  const detailsPath = await details.getAttribute("href");
  expect(detailsPath).toMatch(/^\/fr\/compte\/[a-z-]+$/);
  await clickTogether(
    page,
    column
      .getByRole("list", { name: COPY.fr.wizard.stepsLabel })
      .getByRole("link")
      .nth(1),
    details,
  );
  await expect(page).toHaveURL(new RegExp(`${detailsPath}$`));
  // The same entry clicked right after « Continuer » (its save awaited): the step is not written over the way out.
  await open(page, `${PATHS.fr}?step=1`);
  await expect(
    page.getByRole("heading", {
      level: 2,
      name: COPY.fr.wizard.steps[1].title,
    }),
  ).toBeVisible();
  await clickTogether(page, nextButton(page, "fr", 2), details);
  await expect(page).toHaveURL(new RegExp(`${detailsPath}$`));
});

// Inverted at L2D (commit 12): a creator used to find a page that does not exist at this address
// (18 T14.3); the address now holds its own profile, and still nothing of the brand's.
test("a creator finds its own profile, never the brand's: in its column, at the same address (18 T14.3, 17 §5.2)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  await open(page, "/fr/compte");
  await expect(
    page.getByRole("link", { name: "Mon profil de marque" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: frCreatorProfile.page.title }).first(),
  ).toBeVisible();
  await open(page, "/fr/compte/profil");
  await expect(title(page)).toHaveText(frCreatorProfile.page.title);
  await expect(page.getByLabel(/^Secteur principal/)).toHaveCount(0);
});

// E10.4-S06, E10.6-S01 (RUF-09; jalons/ruh R4e, the mockup proto-marque.html is the truth): the page of a published
// brand as a creator sees it, drawn by the body of that page under the band C66, read from the creator view and the
// brand's own list of campaigns (the published one listed, the draft never); the seeded internal values (the site, the
// contact's first name, e-mail, phone and page) are nowhere on it, no address is drawn as a link or an image. The
// badge (served through the creator view, its date added to the answer as the verification grants it) is short, its
// dated sentence in a tip. R7b (recette 7): before, sent and not yet validated, its own page, marked « En modération »;
// published, its new logo waiting, marked. R7c: published, its texts waiting for the review drawn as proposed, each
// marked in place, a removal drawn absent; the creator view keeps the validated ones. One brand, French at 1 440 px then
// English at 375 px, one test for the budget of the line (F0 Q9).
const SEEDED_INTERNALS = [
  "secret-site.example",
  "Prenomsecret",
  "secret.contact@exemple.com",
  "33123456789",
  "secret-page.example",
] as const;

const PREVIEW_BADGE_SINCE = "2026-11-05T12:00:00.000Z";
/** The one line under the name the brand writes on step 1 (D106, RUH-R4g). */
const PREVIEW_TAGLINE = "Des soins du visage simples, formulés en Belgique.";
/** R7c: the presentation a published brand proposes, long enough to be required (06 RG5, 120 characters). */
const PROPOSED_PRESENTATION =
  "Une présentation proposée, en attente de validation : la maison travaille avec des créateurs de contenu depuis plusieurs saisons.";
const PREVIEW_PUBLISHED = {
  id: "7d6f1c43-6a0c-4cc4-9f0b-1c1f5f6d2e01",
  title: "Campagne publiee R4e",
};
const PREVIEW_DRAFT = {
  id: "7d6f1c43-6a0c-4cc4-9f0b-1c1f5f6d2e02",
  title: "Brouillon R4e",
};

/** A line of `GET /v1/me/campaigns` as the contract serves it (campaignSummarySchema). */
function previewSummary(
  campaign: { id: string; title: string },
  status: "published" | "draft",
) {
  return {
    id: campaign.id,
    title: campaign.title,
    status,
    createdAt: "2026-11-01T10:00:00.000Z",
    updatedAt: "2026-11-02T10:00:00.000Z",
    submittedAt: status === "draft" ? null : "2026-11-01T11:00:00.000Z",
    applicationsCloseOn: status === "draft" ? null : "2027-02-10",
    startsOn: null,
    endsOn: null,
    refusal: null,
    missingCount: status === "draft" ? 3 : null,
  };
}

/** The text of a key whose words carry `<b>` (the band of the preview), as the page shows it. */
function plain(text: string): string {
  return text.replace(/<\/?b>/g, "");
}

test("E10.6-S01, RUH-R4e: a brand reads its page as a creator sees it, drawn as the mockup: the band, the brand's name as the title, the glance, its published campaign alone, the box at 1 440 and the bar at 375, the short badge and its dated tip by keyboard, the site and the contact person nowhere, the creator view and the list each read once, in French at 1 440 px then in English at 375 px (06 RG73, D34, D46, D78)", async ({
  page,
}) => {
  const copy = COPY.fr;
  await page.setViewportSize({ width: 1440, height: 900 });
  const member = await seedMember(page, {
    role: "advertiser",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  const patched = await page.request.patch("/api/v1/me/brand-profile", {
    headers: { origin: WEB_ORIGIN, "sec-fetch-site": "same-origin" },
    data: {
      companyName: "Maison Apercu",
      tagline: PREVIEW_TAGLINE,
      primarySector: "beauty_personal_care",
      website: "https://secret-site.example",
      presentation: "Une maison de soins qui travaille avec des créateurs.",
      topics: ["beauty"],
      companySize: "11_50",
      contactRole: "marketing",
      contact: {
        firstName: "Prenomsecret",
        email: "secret.contact@exemple.com",
        phone: "+33123456789",
        url: "https://secret-page.example/contact",
      },
    },
  });
  expect(patched.status(), await patched.text()).toBe(200);
  // jalons/ruh R7b: its logo (its own deposit while it waits) and, once published, a new one waiting for the review.
  await stubLogo(page);
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    // jalons/ruh R7b (recette 7): sent, not yet validated, no creator reads it; the brand reads its own page, drawn from
    // its own public fields and its own logo, one mark « En modération » in the line of the badge, the sentence of its
    // state in the tip; neither the site nor the contact person.
    await sql`
      update profiles.advertiser_profiles
         set status = 'pending_review', submitted_at = now()
       where account_id = ${member.accountId}`;
    await open(page, "/fr/compte/profil/apercu");
    const sent = page.locator('[data-brand-preview="ready"]');
    await expect(title(page)).toHaveText("Maison Apercu");
    await expect(
      sent.getByText("Une maison de soins qui travaille avec des créateurs."),
    ).toBeVisible();
    await expect(
      sent.locator("[data-brand-hero]").getByRole("img", {
        name: "Maison Apercu",
      }),
    ).toHaveAttribute("src", /^data:image\/webp;base64,/);
    await expect(sent.locator("[data-brand-badge]")).toHaveCount(0);
    await expect(
      sent
        .locator('[data-brand-preview-pending="profile"]')
        .getByRole("button", {
          name: frCreatorProfile.portfolio.state.pending,
        }),
    ).toHaveAccessibleDescription(copy.status.pending);
    await expect(
      sent.locator('[data-brand-preview-pending="logo"]'),
    ).toHaveCount(0);
    const sentText = await page.locator("main").innerText();
    const sentDom = await page.locator("main").innerHTML();
    for (const secret of SEEDED_INTERNALS) {
      expect(sentText, secret).not.toContain(secret);
      expect(sentDom, secret).not.toContain(secret);
    }
    await expectNoAxeViolation(page, "my brand page sent, fr, 1440", {
      wcag22: true,
    });

    await sql`
      update profiles.advertiser_profiles
         set status = 'published', submitted_at = now(), first_published_at = now()
       where account_id = ${member.accountId}`;
  } finally {
    await sql.end({ timeout: 1 });
  }
  // The badge as the creator view serves it once granted; one published campaign and one draft of the brand.
  await page.route("**/api/v1/me/brand-profile/creator-view", async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as {
      brand: Record<string, unknown> | null;
    };
    await route.fulfill({
      response,
      json: {
        brand:
          body.brand === null
            ? null
            : { ...body.brand, badge: { since: PREVIEW_BADGE_SINCE } },
      },
    });
  });
  await page.route("**/api/v1/me/campaigns", (route) =>
    route.request().method() === "GET"
      ? route.fulfill({
          json: {
            campaigns: [
              previewSummary(PREVIEW_DRAFT, "draft"),
              previewSummary(PREVIEW_PUBLISHED, "published"),
            ],
          },
        })
      : route.fallback(),
  );

  const reads: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() === "GET" && url.pathname.includes("/v1/me/")) {
      reads.push(url.pathname);
    }
  });
  await open(page, "/fr/compte/profil/apercu");
  const ready = page.locator('[data-brand-preview="ready"]');
  // R4e, replaced: the title of the page was « Ce que voit un créateur »; the mockup's `h1` is the brand's name.
  await expect(title(page)).toHaveText("Maison Apercu");
  await expect(ready.locator("[data-brand-preview-banner]")).toHaveText(
    plain(copy.preview.banner),
  );
  await expect(ready.locator("[data-back-profile]")).toHaveText(
    copy.page.title,
  );
  await expect(
    ready.getByText("Une maison de soins qui travaille avec des créateurs."),
  ).toBeVisible();
  // RUH-R4g (D106): the tagline under the line of the badge and the sector, in the head, after its h1.
  const hero = ready.locator("[data-brand-hero]");
  await expect(hero.locator("h1 ~ p").last()).toHaveText(PREVIEW_TAGLINE);
  // The glance: the verified cell, the open campaigns, the short size over « personnes »; R4g (D106, replaced: three
  // cells): the UTC year of the first publication last, over « sur INFLUXX depuis ».
  const glance = ready.locator('[data-brand-page-section="glance"] dt');
  await expect(glance).toHaveText([
    frCampaign.brandPage.glance.verified,
    "campagne ouverte",
    frCampaign.brandPage.glance.people,
    frCampaign.brandPage.glance.since,
  ]);
  await expect(
    ready.locator('[data-brand-page-section="glance"] dd').nth(3),
  ).toHaveText(String(new Date().getUTCFullYear()));
  await expect(
    ready.locator('[data-brand-page-section="glance"] dd').nth(2),
  ).toHaveText(frCampaign.brandPage.glance.sizeBand["11_50"]);
  // « Campagnes ouvertes »: the published one, never the draft; the box beside the reading at 1 440 px.
  const campaigns = ready.locator("[data-brand-page-campaigns]");
  await expect(
    campaigns.getByRole("heading", {
      level: 2,
      name: frCampaign.brandPage.campaigns.title,
    }),
  ).toBeVisible();
  await expect(campaigns.locator("li")).toHaveText([
    new RegExp(PREVIEW_PUBLISHED.title),
  ]);
  await expect(ready).not.toContainText(PREVIEW_DRAFT.title);
  const aside = page.getByRole("complementary", {
    name: frCampaign.brandPage.aside.label,
  });
  await expect(aside).toBeVisible();
  await expect(aside).toContainText("1 campagne ouverte");
  await expect(page.locator("[data-mobile-action-bar]")).toBeHidden();
  // The badge in two words, its dated sentence and what it does not say in a tip opened by the keyboard (D34).
  const dated = frBrandProfile.badge.label.replace(
    "{date}",
    new Intl.DateTimeFormat("fr", { dateStyle: "medium" }).format(
      new Date(PREVIEW_BADGE_SINCE),
    ),
  );
  const badge = ready.locator("[data-brand-badge]");
  const trigger = badge.getByRole("button", {
    name: frCampaign.brandPage.badgeShort,
  });
  const tip = badge.getByRole("tooltip", { includeHidden: true });
  await expect(tip).toBeHidden();
  await ready.locator("[data-back-profile]").focus();
  await page.keyboard.press("Tab");
  await expect(trigger).toBeFocused();
  await expect(tip).toBeVisible();
  await expect(tip).toContainText(dated);
  await expect(tip).toContainText(
    frVerification.verif.badge.brandVerified.help,
  );
  await page.keyboard.press("Escape");
  await expect(tip).toBeHidden();
  // jalons/ruh R7b: published, its new logo waiting for the review is the brand's alone, beside the badge, marked.
  await expect(
    ready.getByRole("img", { name: copy.logo.pendingAlt }),
  ).toHaveAttribute("src", /^data:image\/webp;base64,/);
  await expect(
    ready
      .locator('[data-brand-preview-pending="logo"]')
      .getByRole("button", { name: frCreatorProfile.portfolio.state.pending }),
  ).toHaveAccessibleDescription(copy.logo.review.set);
  await expect(
    ready.locator('[data-brand-preview-pending="profile"]'),
  ).toHaveCount(0);

  const text = await page.locator("main").innerText();
  const dom = await page.locator("main").innerHTML();
  for (const secret of SEEDED_INTERNALS) {
    expect(text, secret).not.toContain(secret);
    expect(dom, secret).not.toContain(secret);
  }
  await expect(
    page.locator('main a[href^="http"], main [src^="http"]'),
  ).toHaveCount(0);
  // The shell reads the profile once for its column (the state only); the page reads the creator view, the list and,
  // since R7c (replaced: « at most once », the shell's alone), its own profile once, handed whole to its picker.
  expect(
    reads.filter((read) => read.endsWith("/v1/me/brand-profile")).length,
  ).toBeLessThanOrEqual(2);
  expect(reads.filter((read) => read.endsWith("/creator-view"))).toHaveLength(
    1,
  );
  expect(
    reads.filter((read) => read.endsWith("/v1/me/campaigns")),
  ).toHaveLength(1);
  await expectNoHorizontalScroll(page, "my brand page as a creator, fr, 1440");
  await expectNoAxeViolation(page, "my brand page as a creator, fr, 1440", {
    wcag22: true,
  });

  await page.setViewportSize({ width: 375, height: 800 });
  await open(page, "/en/account/profile/preview");
  // R4e, replaced: the title was « What a creator sees ».
  await expect(title(page)).toHaveText("Maison Apercu");
  await expect(page.locator('[data-brand-preview="ready"]')).toBeVisible();
  await expect(page.locator("[data-brand-preview-banner]")).toHaveText(
    plain(COPY.en.preview.banner),
  );
  await expect(page.locator("[data-mobile-action-bar]")).toBeVisible();
  await expect(page.locator("[data-mobile-action-bar]")).toContainText(
    "1 open campaign",
  );
  // R7b: the mark of the logo waiting, in English.
  await expect(
    page
      .locator('[data-brand-preview-pending="logo"]')
      .getByRole("button", { name: enCreatorProfile.portfolio.state.pending }),
  ).toHaveAccessibleDescription(COPY.en.logo.review.set);
  await expectNoHorizontalScroll(page, "my brand page as a creator, en, 375");
  await expectNoTypedLink(page);
  const english = await page.locator("main").innerText();
  for (const secret of SEEDED_INTERNALS) {
    expect(english, secret).not.toContain(secret);
  }
  await expectNoAxeViolation(page, "my brand page as a creator, en, 375", {
    wcag22: true,
  });

  // jalons/ruh R7c (recette 7): published, the brand proposes a new name, sector and presentation and removes its
  // tagline; its own page draws them in place, each marked, the rule in the tip of the first mark alone; the removal
  // is drawn absent, named in the line of the badge. The creator view keeps the validated values.
  const revised = await page.request.patch("/api/v1/me/brand-profile", {
    headers: { origin: WEB_ORIGIN, "sec-fetch-site": "same-origin" },
    data: {
      companyName: "Maison Proposee",
      primarySector: "fashion_accessories",
      tagline: "",
      presentation: PROPOSED_PRESENTATION,
    },
  });
  expect(revised.status(), await revised.text()).toBe(200);
  const served = await page.request.get(
    "/api/v1/me/brand-profile/creator-view",
  );
  expect(
    ((await served.json()) as { brand: { companyName: string } }).brand
      .companyName,
  ).toBe("Maison Apercu");
  await open(page, "/en/account/profile/preview");
  const proposed = page.locator('[data-brand-preview="ready"]');
  await expect(title(page)).toHaveText("Maison Proposee");
  await expect(
    proposed
      .locator('[data-brand-preview-pending="companyName"]')
      .getByRole("button", { name: enCreatorProfile.portfolio.state.pending }),
  ).toHaveAccessibleDescription(COPY.en.review.pending);
  await expect(proposed.locator("[data-brand-hero]")).toContainText(
    COPY.en.reference.sector.fashion_accessories,
  );
  await expect(proposed.getByText(PROPOSED_PRESENTATION)).toBeVisible();
  for (const field of ["primarySector", "presentation"]) {
    const mark = proposed.locator(`[data-brand-preview-pending="${field}"]`);
    await expect(mark, field).toHaveText(
      enCreatorProfile.portfolio.state.pending,
    );
    await expect(mark.getByRole("button"), field).toHaveCount(0);
  }
  await expect(proposed).not.toContainText(PREVIEW_TAGLINE);
  await expect(
    proposed
      .locator('[data-brand-preview-pending="removed"]')
      .getByRole("button", { name: enCreatorProfile.portfolio.state.pending }),
  ).toHaveAccessibleDescription(
    COPY.en.status.pendingFields.replace(
      "{fields}",
      COPY.en.fields.tagline.label,
    ),
  );
  const revisedText = await page.locator("main").innerText();
  for (const secret of SEEDED_INTERNALS) {
    expect(revisedText, secret).not.toContain(secret);
  }
  await expectNoHorizontalScroll(page, "my brand page revised, en, 375");
  await expectNoAxeViolation(page, "my brand page revised, en, 375", {
    wcag22: true,
  });
});

const LOGO_FIXTURE = fileURLToPath(
  new URL("../../api/tests/fixtures/logo-geotagged.jpg", import.meta.url),
);
const LOGO_ROUTE = "**/api/v1/me/brand-profile/logo";

function errorEnvelope(
  code: string,
  status: number,
  issue?: string,
): Parameters<Route["fulfill"]>[0] {
  return {
    status,
    contentType: "application/json",
    body: JSON.stringify({
      error: {
        code,
        message: "test",
        requestId: "00000000-0000-4000-8000-000000000000",
        ...(issue === undefined ? {} : { details: [{ path: "logo", issue }] }),
      },
    }),
  };
}

test("a brand deposits its logo in French at 1 440 px: raw bytes without a name, server preview, score, removal (06 RG15, D80)", async ({
  page,
}) => {
  const copy = COPY.fr;
  await page.setViewportSize({ width: 1440, height: 900 });
  await seedMember(page, {
    role: "advertiser",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  const puts: Record<string, string>[] = [];
  page.on("request", (request) => {
    if (request.method() === "PUT" && request.url().endsWith("/logo")) {
      void request.allHeaders().then((headers) => puts.push(headers));
    }
  });
  // RG58: the score is the API's (the screen no longer shows a gauge, RUF-08): read from it with the page's session.
  type Scored = { completeness: { score: number } };
  const scoreNow = async () =>
    (
      (await (
        await page.request.get("/api/v1/me/brand-profile")
      ).json()) as Scored
    ).completeness.score;
  // The draft opens on its first step, where the logo is.
  await open(page, "/fr/compte/profil");
  const before = await scoreNow();
  await expect(page.getByText(copy.logo.recommended)).toBeVisible();
  // The formats and the size are told before the choice.
  await expect(page.getByText(/PNG, JPEG ou WebP, 2 Mo au plus/)).toBeVisible();

  await page.locator("input[type=file]").setInputFiles(LOGO_FIXTURE);
  const preview = page.getByRole("img", { name: copy.logo.alt });
  await expect(preview).toBeVisible();
  await expect(page.getByText(copy.logo.status.uploaded)).toBeVisible();
  expect(await preview.getAttribute("src")).toMatch(
    /^data:image\/webp;base64,/,
  );
  // The file leaves as raw bytes: no declared type, and its name nowhere, sent or shown.
  expect(puts).toHaveLength(1);
  expect(puts[0]?.["content-type"]).toBe("application/octet-stream");
  expect(puts[0]?.["content-length"]).toBe(String(statSync(LOGO_FIXTURE).size));
  expect(JSON.stringify(puts[0])).not.toContain("geotagged");
  expect(await page.locator("main").innerText()).not.toContain("geotagged");
  // RG58: the score moved with the logo.
  await expect.poll(scoreNow).toBeGreaterThan(before);
  await expectNoAxeViolation(page, "mon profil de marque, logo, fr, 1440", {
    wcag22: true,
  });

  await page.getByRole("button", { name: copy.logo.remove }).click();
  await expect(page.getByText(copy.logo.status.removed)).toBeVisible();
  await expect.poll(scoreNow).toBe(before);
  await expect(preview).toHaveCount(0);
  await expect(page.getByText(copy.logo.recommended)).toBeVisible();
});

test("a brand on a phone in English: a refused image says why, an unavailable service leaves the logo to upload again, the other fields stay", async ({
  page,
}) => {
  const copy = COPY.en;
  await page.setViewportSize({ width: 375, height: 800 });
  await seedMember(page, {
    role: "advertiser",
    language: "en",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  await open(page, "/en/account/profile");
  await expect(title(page)).toHaveText(copy.page.title);
  const name = page.getByLabel(new RegExp(copy.fields.companyName.label));
  await expect(name).toHaveValue("Maison E2E");
  const input = page.locator("input[type=file]");

  // 422 image_rejected: the typed reason of the envelope picks the message (06 cas limite 2).
  await page.route(LOGO_ROUTE, (route) =>
    route.request().method() === "PUT"
      ? route.fulfill(errorEnvelope("image_rejected", 422, "too_small"))
      : route.continue(),
  );
  await input.setInputFiles(LOGO_FIXTURE);
  await expect(page.getByText(copy.logo.errors.too_small)).toBeVisible();
  await expect(page.getByRole("button", { name: copy.logo.retry })).toHaveCount(
    0,
  );

  // The service does not answer (CA45, cas limite 6): the fields are kept, the logo to upload again.
  await name.fill("Maison E2E Nova");
  await page.unroute(LOGO_ROUTE);
  await page.route(LOGO_ROUTE, (route) =>
    route.request().method() === "PUT"
      ? route.fulfill(errorEnvelope("service_unavailable", 503))
      : route.continue(),
  );
  await input.setInputFiles(LOGO_FIXTURE);
  await expect(page.getByText(copy.logo.errors.unavailable)).toBeVisible();
  await expect(name).toHaveValue("Maison E2E Nova");
  await expectNoAxeViolation(page, "my brand profile, logo error, en, 375", {
    wcag22: true,
  });

  // A new attempt, without choosing the file again.
  await page.unroute(LOGO_ROUTE);
  await page.getByRole("button", { name: copy.logo.retry }).click();
  await expect(page.getByRole("img", { name: copy.logo.alt })).toBeVisible();
  await expect(page.getByText(copy.logo.errors.unavailable)).toHaveCount(0);
  await expect(name).toHaveValue("Maison E2E Nova");
});

/** The state a review would leave the profile in: the agents' decision is L2C's, the base is written here. */
async function submitDirectly(accountId: string): Promise<void> {
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    await sql`
      update profiles.advertiser_profiles
         set status = 'pending_review', submitted_at = now()
       where account_id = ${accountId}`;
  } finally {
    await sql.end({ timeout: 1 });
  }
}

test("E01.0-T03, E01.1-T01, E01.1-T03, E01.1-T04, E01.1-CA01, E01.1-CA02, E01.1-CA03, E01.1-CA06, E01.1-CA07, E01.1-CA14: the home and the column of a brand: « Bien démarrer » of five tasks with what is missing, the draft of a campaign before publication, the review said without a delay once submitted, in French at 1 440 px then in English at 375 px (17 §2.3, §2.4; L2AU-4; E01.1; D86)", async ({
  page,
}) => {
  const fr = COPY.fr;
  const home = frMember.home;
  await page.setViewportSize({ width: 1440, height: 900 });
  const member = await seedMember(page, {
    role: "advertiser",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  await open(page, "/fr/marque");
  await expect(title(page)).toHaveText(homeTitleOf("fr"));
  const main = page.locator("main");

  // First visit: the welcome, then one card of five tasks, the account done, the profile named by its missing fields,
  // the review and the search locked with their condition written and no link (RUE-P E01-Q1, E01-Q6).
  await expect(main.getByRole("heading", { name: home.welcome })).toBeVisible();
  await expect(
    main.getByRole("heading", { name: home.guide.title }),
  ).toBeVisible();
  await expect(main.getByRole("listitem")).toHaveCount(5);
  await expect(main.getByText(/10 informations/)).toBeVisible();
  await expect(
    main.getByText(
      home.guide.progress.replace("{done}", "1").replace("{total}", "5"),
    ),
  ).toBeVisible();
  await expect(main.getByText(home.brand.review.locked)).toBeVisible();
  await expect(main.getByText(home.brand.search.locked)).toBeVisible();
  await expect(
    main
      .getByRole("listitem")
      .filter({ hasText: home.brand.review.locked })
      .getByRole("link"),
  ).toHaveCount(0);
  // Told in the profile's words, and nothing of the old home: no « Comment ça marche », no locked cards.
  await expect(main.getByText(OLD_HOW_IT_WORKS)).toHaveCount(0);
  // L2AU-4: the sign-in address and the sign-out button are the column's alone.
  await expect(main.getByText(/Connecté avec/)).toHaveCount(0);
  await expect(
    main.getByRole("button", { name: frAuth.logout.action }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: frMember.shell.footer.signOut }),
  ).toBeVisible();
  // The column: the state, what is missing, the way to the profile (the home's button is the same).
  await expect(
    page.getByText(
      frMember.shell.accountState.state.replace("{state}", fr.state.draft),
    ),
  ).toBeVisible();
  await expect(page.getByText("10 informations manquantes")).toBeVisible();
  const toProfile = page.getByRole("link", {
    name: frMember.shell.accountState.complete,
  });
  await expect(toProfile).toHaveCount(2);
  await expect(toProfile.first()).toBeVisible();

  // D86: a draft of a campaign before the profile is published; it opens its form, and the task is done after it.
  // The form writes its step in the address (`?step=1`) once drawn: the bare address is only the instant before.
  await main.getByRole("button", { name: home.brand.campaign.create }).click();
  await expect(page).toHaveURL(/\/fr\/campagnes\/[0-9a-f-]{36}(\?step=\d+)?$/);
  await open(page, "/fr/marque");
  await expect(
    main.getByRole("link", { name: home.brand.campaign.see }),
  ).toBeVisible();
  await expect(
    main.getByText(
      home.guide.progress.replace("{done}", "2").replace("{total}", "5"),
    ),
  ).toBeVisible();
  // A draft opens on the wizard (RUF-08).
  await toProfile.last().click();
  await expect(title(page)).toHaveText(fr.page.title);

  // Submitted: the review is said as under way, without a link and without a delay, and the column stops asking.
  await submitDirectly(member.accountId);
  await open(page, "/fr/marque");
  await expect(title(page)).toHaveText(homeTitleOf("fr"));
  await expect(main.getByText(home.brand.review.pending)).toBeVisible();
  await expect(
    main
      .getByRole("listitem")
      .filter({ hasText: home.brand.review.pending })
      .getByRole("link"),
  ).toHaveCount(0);
  await expect(
    page.getByText(
      frMember.shell.accountState.state.replace(
        "{state}",
        fr.state.pending_review,
      ),
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: frMember.shell.accountState.complete }),
  ).toHaveCount(0);
  await expectNoAxeViolation(page, "accueil marque, fr, 1440", {
    wcag22: true,
  });

  // On a phone, in English: no column, so the state lives on the home alone; no French left.
  const en = COPY.en;
  await page.setViewportSize({ width: 375, height: 800 });
  await open(page, "/en/brand");
  await expect(title(page)).toHaveText(homeTitleOf("en"));
  await expect(
    main.getByText(enMember.home.brand.review.pending),
  ).toBeVisible();
  await expect(main.getByText(enMember.home.brand.search.locked)).toBeVisible();
  await expect(
    page
      .getByText(
        enMember.shell.accountState.state.replace(
          "{state}",
          en.state.pending_review,
        ),
      )
      .filter({ visible: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: enMember.shell.footer.signOut }),
  ).toBeHidden();
  const shown = (await main.innerText()).toLowerCase();
  for (const text of [
    home.guide.title,
    home.brand.review.pending,
    OLD_HOW_IT_WORKS,
    frBrandProfile.state.pending_review,
  ]) {
    expect(shown, text).not.toContain(text.toLowerCase());
  }
  await expectNoAxeViolation(page, "brand home, en, 375", { wcag22: true });
});

// L2C-15: the profile as the review leaves it. The profile and the logo of a seeded member are read
// from the real API and given the fields the review adds (06 RG9, RG10; `pendingChanges`, `refusal`,
// `pendingLogo`), so that no fixture drifts from the contract; the screens are what is under test.
const PROFILE_ROUTE = "**/api/v1/me/brand-profile";
const LOGO_PATH = "**/api/v1/me/brand-profile/logo";
const TINY_WEBP = "UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==";
const DECIDED = "2026-11-04T09:00:00.000Z";

type Overrides = Record<string, unknown>;

async function stubProfile(page: Page, now: () => Overrides): Promise<void> {
  await page.route(PROFILE_ROUTE, async (route) => {
    if (route.request().method() !== "GET") {
      await route.continue();
      return;
    }
    const real = (await (await route.fetch()).json()) as Overrides;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ...real, ...now() }),
    });
  });
}

async function stubLogo(page: Page): Promise<void> {
  const logo = {
    contentType: "image/webp",
    width: 1,
    height: 1,
    byteSize: 36,
    data: TINY_WEBP,
    updatedAt: DECIDED,
  };
  await page.route(LOGO_PATH, async (route) => {
    if (route.request().method() !== "GET") {
      await route.continue();
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ logo, pendingLogo: logo }),
    });
  });
}

const refusalOf = (kind: "submission" | "revision", message: string) => ({
  kind,
  reasonCode: "presentation_insufficient",
  message,
  memberMessage: null,
  fields: [],
  decidedAt: DECIDED,
});

test("E10.6-T01, E10.6-T03, E10.7-T01, RUF-T5, RUF-AX: a published brand in French at 1 440 px: changes waiting for review shown as sent, the regime told on each moderated field, the logo beside the one in force, then a refused revision (06 RG9, RG10, RG84)", async ({
  page,
}) => {
  const copy = COPY.fr;
  await page.setViewportSize({ width: 1440, height: 900 });
  await seedMember(page, {
    role: "advertiser",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  const refused = "Votre présentation est trop courte.";
  let scenario: Overrides = {
    status: "published",
    submittedAt: DECIDED,
    missingRequired: [],
    refusal: null,
    pendingChanges: [
      {
        field: "presentation",
        change: "set",
        value: "Une présentation plus détaillée, proposée à l'examen.",
        submittedAt: DECIDED,
      },
      { field: "logo", change: "set", value: null, submittedAt: DECIDED },
    ],
  };
  await stubProfile(page, () => scenario);
  await stubLogo(page);
  // Without a step, a published profile opens on its page (E10.6).
  await open(page, "/fr/compte/profil");
  await expect(title(page)).toHaveText(copy.page.title);

  // Published, its changes waiting: the previous version stays visible, said so; nothing is left to submit.
  await expect(
    page.getByText(copy.state.published, { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(copy.status.pendingWithPublished)).toBeVisible();
  await expect(
    page.getByRole("button", { name: copy.submit.label }),
  ).toHaveCount(0);
  // A step opens the wizard to edit: the field waiting for review shows the value sent and says it is
  // being reviewed; the others of the regime say it beforehand; the state is still told.
  await page
    .getByRole("link", {
      name: new RegExp(`^1\\. ${copy.wizard.steps[1].title}`),
    })
    .click();
  await expect(page).toHaveURL(/\?step=1$/);
  await expect(title(page)).toHaveText(copy.page.title);
  // RUF-fix-11 (D97 (3)): E10.7 has no segment at any width; the column lists the three steps alone (moment 3).
  await expect(page.locator("[data-wizard] ol")).toHaveCount(0);
  await expect(
    page
      .getByRole("navigation")
      .getByRole("list", { name: copy.wizard.stepsLabel })
      .getByRole("link"),
  ).toHaveText([
    `1 · ${copy.wizard.steps[1].title}, En cours`,
    `2 · ${copy.wizard.steps[2].title}, Faite`,
    `3 · ${copy.wizard.steps[3].title}, Faite`,
  ]);
  await expect(page.getByText(copy.status.pendingWithPublished)).toBeVisible();
  await expect(
    page.getByLabel(new RegExp(`^${copy.fields.presentation.label}`)),
  ).toHaveValue("Une présentation plus détaillée, proposée à l'examen.");
  await expect(page.getByText(copy.review.pending).first()).toBeVisible();
  await expect(page.getByText(copy.review.regime).first()).toBeVisible();
  await expect(
    page.getByRole("button", { name: copy.submit.label }),
  ).toHaveCount(0);
  // The logo waiting sits beside the one in force, told with words.
  await expect(
    page.getByRole("img", { name: copy.logo.alt, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: copy.logo.pendingAlt }),
  ).toBeVisible();
  await expect(page.getByText(copy.logo.review.set)).toBeVisible();
  await expectNoAxeAtWidths(page, "mon profil de marque, une étape seule, fr");

  // The review refused them: the profile stays published, the reason is written, nothing waits.
  scenario = {
    ...scenario,
    pendingChanges: [],
    refusal: refusalOf("revision", refused),
  };
  await reload(page);
  await expect(
    page.getByText(copy.status.revisionRefused.replace("{reason}", refused)),
  ).toBeVisible();
  await expect(page.getByText(copy.status.pendingWithPublished)).toHaveCount(0);
  await expect(page.getByText(copy.logo.review.set)).toHaveCount(0);
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("E10.6-T03, RUF-T5, RUF-AX: a refused then a suspended brand in English at 375 px: the typed reason and the agent's text, the same words on the home, a suspended profile read-only (06 RG10, RG84)", async ({
  page,
}) => {
  const copy = COPY.en;
  await page.setViewportSize({ width: 375, height: 800 });
  await seedMember(page, {
    role: "advertiser",
    language: "en",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  // The values typed, read back as text once the profile is suspended (RUFS-1, E10.6): the site reduced to its domain.
  const typed = await page.request.patch("/api/v1/me/brand-profile", {
    headers: { origin: WEB_ORIGIN, "sec-fetch-site": "same-origin" },
    data: {
      website: "https://exemple.com/shop",
      contact: { url: CONTACT_URL },
    },
  });
  expect(typed.status(), await typed.text()).toBe(200);
  const reason =
    "Your profile can't be published. Please describe your activity.";
  let scenario: Overrides = {
    status: "rejected",
    refusal: {
      ...refusalOf("submission", "Your profile can't be published."),
      reasonCode: "other",
      memberMessage: "Please describe your activity.",
    },
  };
  await stubProfile(page, () => scenario);
  const refusedText = copy.status.rejected.replace("{reason}", reason);

  // Refused: the reason in clear and what to do, on the page and on the home alike.
  await open(page, "/en/account/profile");
  await expect(title(page)).toHaveText(copy.page.title);
  await expect(page.getByText(refusedText)).toBeVisible();
  await expect(page.getByText(copy.statusText.rejectedNext)).toBeVisible();
  await expectNoAxeAtWidths(page, "my brand profile, refused, en");
  // The home says it as the third task of « Get started »: the same reason in clear, and the way back to the profile.
  await open(page, "/en/brand");
  await expect(
    page.getByText(`${enMember.home.brand.review.rejected} ${reason}`),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: enMember.home.brand.review.fix }),
  ).toBeVisible();
  await expectNoAxeViolation(page, "brand home, refused, en, 375", {
    wcag22: true,
  });

  // Suspended: said, and read-only.
  scenario = { status: "suspended", refusal: null };
  await open(page, "/en/account/profile");
  await expect(page.getByText(copy.statusText.suspended)).toBeVisible();
  await expect(page.getByText(refusedText)).toHaveCount(0);
  // A suspended profile is read, never written (E10.6, RG85): a section per step, no link to a step, no field.
  await expect(page.locator("[data-read-only-step]")).toHaveCount(3);
  await expectNoAxeAtWidths(page, "my brand profile, suspended, en");
  await expect(page.locator("[data-profile-page]")).toContainText(CONTACT_URL);
  await expect(page.locator("[data-profile-page]")).toContainText(
    "exemple.com",
  );
  await expectNoTypedLink(page);
  await expect(page.locator('a[href*="step="]')).toHaveCount(0);
  await expect(page.getByLabel(/^Main sector/)).toHaveCount(0);
  await open(page, "/en/account/profile?step=1");
  await expect(page.locator("[data-read-only-step]")).toHaveCount(3);
  await expect(page.getByLabel(/^Main sector/)).toHaveCount(0);
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

const FORBIDDEN_R2_PATTERNS = [
  /r2\.cloudflarestorage\.com/i,
  /\.r2\.dev/i,
  /:4111/,
  /x-amz-/i,
] as const;

type S3DoubleStateSnapshot = {
  ok: boolean;
  objectCount: number;
  keys: string[];
};

async function doubleLogoKeysOf(
  page: Page,
  accountId: string,
): Promise<string[]> {
  const stateRes = await page.request.get(`${S3_DOUBLE_ORIGIN}/_double/state`);
  expect(stateRes.status()).toBe(200);
  const state = (await stateRes.json()) as S3DoubleStateSnapshot;
  const prefix = `e2e-brand-logo/${accountId}/`;
  return state.keys.filter(
    (key) => key.startsWith(prefix) && key.endsWith(".webp"),
  );
}

function assertNoR2Leak(text: string, where: string): void {
  for (const pattern of FORBIDDEN_R2_PATTERNS) {
    expect(text, `${where}: unexpected R2 match ${pattern}`).not.toMatch(
      pattern,
    );
  }
}

test("R2B-T6: uploading a brand logo stores a WebP under e2e-brand-logo/ in s3-double with zero R2 host or header in DOM or network", async ({
  page,
}) => {
  const copy = COPY.fr;
  await page.setViewportSize({ width: 1440, height: 900 });
  const member = await seedMember(page, {
    role: "advertiser",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  const traffic: string[] = [];
  page.on("request", (request) => {
    traffic.push(request.url());
    void request.allHeaders().then((headers) => {
      traffic.push(JSON.stringify(headers));
    });
  });

  await open(page, "/fr/compte/profil");
  await page.locator("input[type=file]").setInputFiles(LOGO_FIXTURE);
  const preview = page.getByRole("img", { name: copy.logo.alt });
  await expect(preview).toBeVisible();
  await expect(preview).toHaveAttribute("src", /^data:image\/webp;base64,/);

  const keys = await doubleLogoKeysOf(page, member.accountId);
  expect(keys).toHaveLength(1);
  expect(keys[0]).toMatch(
    new RegExp(`^e2e-brand-logo/${member.accountId}/[0-9a-f-]+\\.webp$`),
  );

  const html = await page.evaluate(() => document.documentElement.outerHTML);
  assertNoR2Leak(html, "DOM");
  assertNoR2Leak(traffic.join("\n"), "network");
});

test("R2B-T6: when the logo object is missing from R2, the profile shows the no-logo fallback without broken image or 500 (CA5)", async ({
  page,
}) => {
  const copy = COPY.fr;
  await page.setViewportSize({ width: 1440, height: 900 });
  const member = await seedMember(page, {
    role: "advertiser",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  await open(page, "/fr/compte/profil");
  await page.locator("input[type=file]").setInputFiles(LOGO_FIXTURE);
  const preview = page.getByRole("img", { name: copy.logo.alt });
  await expect(preview).toBeVisible();

  const keys = await doubleLogoKeysOf(page, member.accountId);
  expect(keys).toHaveLength(1);
  const deleteRes = await page.request.post(
    `${S3_DOUBLE_ORIGIN}/_double/delete`,
    { data: { key: keys[0] } },
  );
  expect(deleteRes.status()).toBe(200);
  expect(await deleteRes.json()).toEqual({ ok: true, deleted: true });

  const logoStatuses: number[] = [];
  const serverErrors: string[] = [];
  const traffic: string[] = [];
  page.on("request", (request) => {
    traffic.push(request.url());
    void request.allHeaders().then((headers) => {
      traffic.push(JSON.stringify(headers));
    });
  });
  page.on("response", (response) => {
    if (response.url().includes("/api/v1/me/brand-profile/logo")) {
      logoStatuses.push(response.status());
    }
    if (response.status() >= 500) {
      serverErrors.push(`${response.status()} ${response.url()}`);
    }
  });

  await reload(page);
  await expect(page.getByText(copy.logo.recommended)).toBeVisible();
  await expect(preview).toHaveCount(0);
  expect(logoStatuses).toEqual([200]);
  expect(serverErrors).toEqual([]);
  const brokenImages = await page.evaluate(
    () =>
      Array.from(document.querySelectorAll("img")).filter(
        (img) => !img.complete || img.naturalWidth === 0,
      ).length,
  );
  expect(brokenImages).toBe(0);

  const html = await page.evaluate(() => document.documentElement.outerHTML);
  assertNoR2Leak(html, "DOM after missing object");
  assertNoR2Leak(traffic.join("\n"), "network after missing object");
});
