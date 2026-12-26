// "Mes campagnes" and the campaign form (docs/mvp/17 §4.3, M3; 09 RG16 to RG85, RG108 to RG110, CA3, CA4,
// CA16, CA56, CA72, CA74, CA76; jalons/l3b, commits 09 and 10, L3B-E1 and L3B-E2): the list with its state written and its
// invitation to write behind a published profile, the first draft, the three steps saved by
// themselves, the draft taken up again after a reload deliverables included (CA72), the warnings of a
// text that block nothing, no field of file anywhere (CA16), a failed save that keeps the entry
// (RG108), in French at 375 px and in English at 1 440 px with axe. A member seeded in the local
// stack (no code, no mail); the texts are the locale files', never copies. States are prepared by the
// API's own routes, the screens being what is under test. Budget: 9 s for the four journeys of
// steps 1 to 3, 9 s for the four of the budget, the calendar and the submission (jalons/l3b annexe).
// L3B-E2: the budget of a gift only asks no band and the creator's box shows the nature and "à
// négocier" without a figure (CA76, D78), the dates in conflict are named (RG70), what is missing is
// listed by step with a way to the field (CA3), a sensitive category is refused without its box then
// accepted (CA56), a campaign submitted is "being reviewed" (CA4), a failed save keeps the entry.
// L3B-E3 (commit 11): what a creator sees is the answer of the creator view alone, the nature and "à négocier", no
// band, no total budget, no internal reference (text and DOM), no way to contact the brand, FR and EN, 7 s.
// RUG-02 (jalons/rug): the form is the wizard C41, its step in the address (`?step=`, the review `?step=verifier`/`review`);
// the product sent is asked at step 4 beside the budget; the submission is the review's; the steps are read on the
// segments (E07.1-T01, T03).
// RUG-04: step 4 tells the layer of each block (the public one with the product, the nature and the number of creators;
// the box C24 with the currency and the bands, D78, S-1); step 5 writes its four dates as texts in the order of the
// language (C47) and keeps what an application may carry in a fold; the preview is reached from the list until the
// review links it (RUG-05); every field of the body has its control on its step (RUG-T2).
// RUG-03: step 2 draws the deliverables as the networks ticked then a quantity per format (C46), the rights and the
// exclusivity as radios, the review time as a list; step 3 draws the audience as tags (C23), the sizes, ages and gender in
// the fold; a format of a network unticked is never sent and comes back when the network is ticked again (E07-Q6, RUG-T3).
// RUG-05: the review (E07.6) shows what is missing as a summary C20 from the arrival, focused by a refused sending, each
// name a link to its field; the card of the feed is the creator view's, with no figure (D78, S-7); a field refused is
// named at the review with a link; the box of RG85 carries the text of the base, never pre-ticked; a profile not
// published replaces the button by the notice of D86; a sending is told once by E07.7 (E07.6-T01 to T03, E07.7-T01).
// RUG-fix-4 (F1 return 3): a field left after an entry, and the fields of a step left, are marked in the page with the
// review's message, from the API's count of what is missing; a field only crossed and the first display mark nothing.
// RUG-fix-11 (F1 return 4, D99), RUG-fix-13 (founder, 2026-12-09): the photos of the campaign follow the public summary
// of step 1, always shown and told « (facultatif) », up to three, none required: the deposit through the real API, the tile gone at three, the removal confirmed, the refusals told, the file name nowhere,
// the calls of the gestures the only ones (RUG-T3), the photos counted at the review, a campaign sent meanwhile frozen.
import { statSync } from "node:fs";
import { connectAsMigrationRole } from "@influx/test-kit/db";
import type { Page } from "@playwright/test";
import enBrandProfile from "@/locales/en/brand-profile.json" with { type: "json" };
import enCampaign from "@/locales/en/campaign.json" with { type: "json" };
import enMember from "@/locales/en/member.json" with { type: "json" };
import frBrandProfile from "@/locales/fr/brand-profile.json" with { type: "json" };
import frCampaign from "@/locales/fr/campaign.json" with { type: "json" };
import frMember from "@/locales/fr/member.json" with { type: "json" };
import { STEP_OF_KEY } from "@/components/campaign/campaign-steps";
import { seedMember } from "./support/account";
import { expectNoAxeViolation } from "./support/axe";
import { campaignCalendar, civilDateIn } from "./support/campaign-calendar";
import { ownBrand, removeOwnCampaigns } from "./support/campaign-cleanup";
import { completeCampaignBody } from "./support/campaign-review";
import { seededCardMeta } from "./support/feed-card-words";
import { expect, open, reload, test, title } from "./support/journey";
import { settled } from "./support/rendering";
import { WEB_ORIGIN } from "./support/servers";
import { EVIDENCE_FIXTURE, PDF_REPORT } from "./support/verification";

// L3CT-1: the campaigns of the journeys leave the stack after the file (outside the time of the cases)
test.afterAll(async () => {
  await removeOwnCampaigns();
});

type Locale = "fr" | "en";

const COPY = { fr: frCampaign, en: enCampaign } as const;
const MEMBER = { fr: frMember.shell, en: enMember.shell } as const;
const LIST_PATH = { fr: "/fr/campagnes", en: "/en/campaigns" } as const;

const SUMMARY =
  "Nous cherchons des créateurs de contenu beauté pour tester notre nouvelle gamme de soins du visage sur Instagram, avec des contenus sincères, courts et soignés.";
const BRIEF =
  "Notre gamme de soins du visage sort en janvier. Nous voulons des vidéos courtes où le créateur essaie les produits pendant une semaine, raconte ce qu'il observe, montre sa routine du matin et du soir, et donne un avis honnête. Le ton est chaleureux, sans promesse excessive. Les produits restent libres de mise en scène, le créateur choisit son décor et son angle, tant que les gestes d'application sont visibles et que le nom de la gamme est cité une fois.";
const PRODUCT =
  "Une gamme de trois soins du visage naturels, testés dermatologiquement.";

/** The state of the save that tells the draft is saved (RG108, C25); two twins exist, one shown at each width. */
function savedLine(page: Page, locale: Locale) {
  return page
    .locator("p[data-save-state=saved]:visible", {
      hasText: COPY[locale].save.saved.split("{")[0]?.trim(),
    })
    .first();
}

/** A sentence of the locale files with its values: `{name}` and `{name, number}` alike. */
function filled(template: string, values: Record<string, string | number>) {
  return template.replaceAll(
    /\{(\w+)(?:, number)?\}/gu,
    (whole, name: string) => (name in values ? String(values[name]) : whole),
  );
}

/** « Continuer : <step> », the button of the foot of the wizard that leads to the next step. */
function nextTo(locale: Locale, step: "2" | "3" | "4" | "5") {
  return filled(COPY[locale].wizard.nextTo, {
    step: COPY[locale].form.steps[step].title,
  });
}

/** What the autosave has stored of the campaign: the base, not the status line, tells it is there. */
async function storedCampaignOf(accountId: string): Promise<{
  title: string | null;
  status: string;
  deliverables: number;
  band: string | null;
  nature: string | null;
  budgetBand: string | null;
  declared: boolean;
} | null> {
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    const [row] = await sql<
      {
        title: string | null;
        status: string;
        deliverables: number;
        band: string | null;
        nature: string | null;
        budgetBand: string | null;
        declared: boolean;
      }[]
    >`
      select c.title, c.status::text as status,
             (select count(*)::int from campaigns.campaign_deliverables d where d.campaign_id = c.id) as deliverables,
             c.product_value_band_code as band,
             c.remuneration_kind::text as nature,
             c.per_creator_budget_band_code as "budgetBand",
             (c.authorizations_declared_at is not null) as declared
        from campaigns.campaigns c
       where c.advertiser_account_id = ${accountId}
       order by c.created_at desc limit 1`;
    return row ?? null;
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** The state a review would leave the profile in: the agents' decision is L2C's, the base is written here. */
/** The profile of the brand in the state INFLUXX would give it (the decisions of its queue are not under test here). */
async function setProfileStatus(
  accountId: string,
  status: "pending_review" | "suspended" | "rejected" | "draft",
): Promise<void> {
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    await sql`
      update profiles.advertiser_profiles set status = ${status}
       where account_id = ${accountId}`;
  } finally {
    await sql.end({ timeout: 1 });
  }
}

async function publishProfile(accountId: string): Promise<void> {
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    await sql`
      update profiles.advertiser_profiles
         set status = 'published', submitted_at = now(), first_published_at = now()
       where account_id = ${accountId}`;
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** What a page's own script sends, which a request of the test runner does not (03 §6.4 A4). */
const SAME_ORIGIN = { origin: WEB_ORIGIN, "sec-fetch-site": "same-origin" };

/** A draft written through the API itself, as the form does: the page asks it as the member's own session. */
async function draftThroughApi(
  page: Page,
  fields: Record<string, unknown>,
): Promise<string> {
  const created = await page.request.post("/api/v1/me/campaigns", {
    data: {},
    headers: SAME_ORIGIN,
  });
  expect(created.status()).toBe(200);
  const id = ((await created.json()) as { id: string }).id;
  if (Object.keys(fields).length > 0) {
    const saved = await page.request.patch(`/api/v1/me/campaigns/${id}`, {
      data: fields,
      headers: SAME_ORIGIN,
    });
    expect(saved.status()).toBe(200);
  }
  return id;
}

/** What the API holds of a campaign, read as the member's own session does. */
async function readCampaignThroughApi(
  page: Page,
  id: string,
): Promise<{
  applicationsCloseOn: string | null;
  requestedItems: string[];
  maxApplications: number | null;
}> {
  const read = await page.request.get(`/api/v1/me/campaigns/${id}`);
  expect(read.status()).toBe(200);
  return (await read.json()) as {
    applicationsCloseOn: string | null;
    requestedItems: string[];
    maxApplications: number | null;
  };
}

/** A campaign written up to step 3 (the brief and the topics lacking at will), through the API itself. */
function wholeOffer(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    title: "Test de notre nouvelle gamme de soins",
    campaignType: "product_review",
    publicSummary: SUMMARY,
    brief: BRIEF,
    productDescription: PRODUCT,
    productSector: "beauty_personal_care",
    productIsSent: true,
    currency: "EUR",
    productValueBand: "100_250",
    creatorKeepsProduct: true,
    shippingCostsBorneBy: "brand",
    deliverables: [
      { networkCode: "instagram", formatCode: "instagram_reel", quantity: 2 },
    ],
    usageRights: "organic_repost",
    usageRightsDuration: "3m",
    usageRightsTerritoryScope: "worldwide",
    exclusivity: "le_1m",
    contentReviewDelay: "5bd",
    audienceCountries: ["FR"],
    audienceLanguages: ["fr"],
    audienceTopics: ["beauty"],
    ...overrides,
  };
}

/** The four dates of a valid campaign, from today (L3BT-9). */
const CALENDAR = campaignCalendar();
/** A start before the deadline and the delivery: the conflict of RG70. */
const START_BEFORE_DEADLINE = civilDateIn(1);

/** A civil date as the field of a date reads it: day, month, year, in French and in English alike (C47, D25). */
function dateText(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

/** The budget and the calendar of step 4 and 5, written through the API. */
const WHOLE_BUDGET_AND_CALENDAR = {
  remunerationKind: "cash",
  budgetBand: "1000_2500",
  creatorsWanted: 3,
  ...CALENDAR,
};

/** The four dates of step 5, each with its calendar (C47 as F1 of RUG amends it). */
const DATE_KEYS = [
  "applicationsCloseOn",
  "contentDueOn",
  "startsOn",
  "endsOn",
] as const;

/** The ISO civil date `days` days after another, in UTC so that no zone moves it. */
function isoPlusDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year!, month! - 1, day! + days))
    .toISOString()
    .slice(0, 10);
}

/** The title of the month of a date in a language, as `Intl` writes it: « février 2027 », « February 2027 ». */
function monthTitleIn(locale: Locale, iso: string): string {
  const [year, month] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year!, month! - 1, 1)));
}

/** The place of a date in its week, Monday first (0) to Sunday (6). */
const weekdayOf = (iso: string) =>
  (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;

/** The ISO date of the day that holds the focus inside the calendar. */
const focusedDay = (page: Page) =>
  page.evaluate(() => document.activeElement?.getAttribute("data-date"));

/** The body of the next autosave of a campaign, as the browser sends it. */
const nextPatchOf = (page: Page, id: string) =>
  page
    .waitForRequest(
      (request) =>
        request.method() === "PATCH" &&
        request.url().includes(`/me/campaigns/${id}`),
    )
    .then((request) => request.postDataJSON() as Record<string, unknown>);

async function noFileField(page: Page): Promise<void> {
  // CA16, RG45 as D99 amends them (RUG-fix-11, replaced assertion): nothing attached to a campaign but its photos, the
  // one button of file of the page is the picker of the photos of step 1; anywhere else, none.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          [...document.querySelectorAll("input[type=file]")].filter(
            (input) => input.closest("[data-section=campaign-photos]") === null,
          ).length,
      ),
    )
    .toBe(0);
}

test("E01.1-T03: L3B-E1: my campaigns: the invitation to write waits for a published profile, then the first draft opens on its first step (CA2, CA74, 17 §2.4, D74)", async ({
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
  ownBrand(member.accountId);

  // Draft profile (D86): the sentence that says the sending waits for it, the way to the profile, and the button to
  // create stays (a draft never waits for the profile, CA2-bis).
  await open(page, LIST_PATH.fr);
  await expect(title(page)).toHaveText(copy.list.title);
  await expect(page).toHaveTitle(copy.meta.list);
  const main = page.locator("main");
  await expect(main.getByText(copy.list.profile.unpublished)).toBeVisible();
  await expect(
    main.getByRole("link", { name: copy.list.profile.complete }),
  ).toBeVisible();
  await expect(
    main.getByRole("button", { name: copy.list.create }),
  ).toBeVisible();
  await expect(main.getByText(copy.list.empty.title)).toBeVisible();
  // D74: "Campagnes" is an entry of the column, active here; no tab, no pill, a single navigation.
  const nav = page.getByRole("navigation", { name: MEMBER.fr.nav.label });
  await expect(
    nav.getByRole("link", {
      name: MEMBER.fr.nav.entries.campaigns,
      exact: true,
    }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.locator("nav")).toHaveCount(1);
  await expectNoAxeViolation(page, "my campaigns, fr, 1440", { wcag22: true });

  // Published profile: « Bien démarrer » gives way to the sections, « Mes campagnes » says it has none yet (E01.1), and the
  // list offers to create.
  await publishProfile(member.accountId);
  await open(page, "/fr/marque");
  await expect(
    page.getByRole("heading", { name: copy.list.title }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: frMember.home.guide.title }),
  ).toHaveCount(0);
  await expect(main.getByText(copy.list.empty.title)).toBeVisible();
  await nav
    .getByRole("link", { name: MEMBER.fr.nav.entries.campaigns, exact: true })
    .click();
  await expect(title(page)).toHaveText(copy.list.title);
  await expect(page.getByText(copy.list.profile.unpublished)).toHaveCount(0);
  await page.getByRole("button", { name: copy.list.create }).click();

  // The first draft: its own address, the state written, the first step, nothing saved yet but the draft.
  await expect(page).toHaveURL(/\/fr\/campagnes\/[0-9a-f-]{36}\?step=1$/);
  await expect(title(page)).toHaveText(copy.wizard.title);
  await expect(page).toHaveTitle(copy.meta.form);
  await expect(
    page.getByRole("heading", { level: 2, name: copy.form.steps["1"].title }),
  ).toBeVisible();
  await expect(
    page.getByText(filled(copy.wizard.progress, { step: 1, total: 5 })),
  ).toBeVisible();
  await expect(page.locator("[data-campaign-name]")).toHaveText(
    copy.wizard.untitled,
  );
  await expect(
    page.getByText(copy.status.label.draft, { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(copy.status.draft)).toBeVisible();
  await noFileField(page);
  expect((await storedCampaignOf(member.accountId))?.status).toBe("draft");

  // D86, E12-Q4: the profile is under review again: the draft is listed under « À faire », the notice stays above it
  // without a way to complete (INFLUXX reads the profile), the sentence of a draft left alone is told, and the button
  // still creates. The row leads to the draft (taken up where it was left), never to a preview.
  await setProfileStatus(member.accountId, "pending_review");
  await open(page, LIST_PATH.fr);
  await expect(main.getByText(copy.list.profile.pending)).toBeVisible();
  await expect(
    main.getByRole("link", { name: copy.list.profile.complete }),
  ).toHaveCount(0);
  const todo = main.locator("[data-list-group=todo]");
  await expect(
    todo.getByRole("heading", {
      level: 2,
      name: new RegExp(copy.list.groups.todo),
    }),
  ).toBeVisible();
  await expect(
    todo.getByText(copy.status.label.draft, { exact: true }),
  ).toBeVisible();
  await expect(main.getByText(copy.list.draftHint)).toBeVisible();
  await expect(
    main.getByRole("button", { name: copy.list.create }),
  ).toBeVisible();
  await expect(main.getByRole("link", { name: copy.preview.link })).toHaveCount(
    0,
  );
  await todo.getByRole("link", { name: copy.list.untitled }).click();
  await expect(page).toHaveURL(/\/fr\/campagnes\/[0-9a-f-]{36}\?step=1$/);
});

test("L3B-E1: the offer, the work expected and the audience, in French at 375 px: saved by themselves, taken up again after a reload with the deliverables, warnings that block nothing (RG108, CA72, RG21 to RG23)", async ({
  page,
}) => {
  const copy = COPY.fr;
  await page.setViewportSize({ width: 375, height: 800 });
  const member = await seedMember(page, {
    role: "advertiser",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  ownBrand(member.accountId);
  await publishProfile(member.accountId);
  const id = await draftThroughApi(page, {
    title: "Test de notre nouvelle gamme de soins",
    campaignType: "product_review",
    publicSummary: SUMMARY,
    productDescription: PRODUCT,
    productSector: "beauty_personal_care",
  });
  await open(page, `/fr/campagnes/${id}`);
  await expect(page.locator("#campaign-title")).toHaveValue(
    "Test de notre nouvelle gamme de soins",
  );

  // Step 1: the brief, with a warning that blocks nothing (the bounds told, the text kept as typed).
  await page
    .locator("#campaign-brief")
    .fill(
      `${BRIEF} Écrivez-nous à partenariats@marque.com ou sur https://marque.example/offre pour 500 €.`,
    );
  for (const kind of ["contactInText", "linkInText", "amountInText"] as const) {
    await expect(page.getByText(copy.errors[kind])).toBeVisible();
  }
  await expect(page.locator("#campaign-brief")).not.toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await page.locator("#campaign-brief").fill(BRIEF);
  await expect(page.getByText(copy.errors.contactInText)).toHaveCount(0);

  // The fold « Facultatif »: the key messages and, in the box never published, the internal reference (E07.1).
  await page.locator("[data-fold] > summary").click();
  await page
    .locator("#campaign-keyMessages")
    .fill("Une routine simple en deux gestes");
  await page.locator("#campaign-internalReference").fill("Janvier-2027");
  await noFileField(page);
  await expectNoAxeViolation(page, "campaign step 1, fr, 375", {
    wcag22: true,
  });

  // Step 2: the networks ticked, a quantity per format, then the rights; a network ticked without a format asks nothing
  // and sends nothing (E07.2-T01, RUG-T3).
  await page.getByRole("button", { name: nextTo("fr", "2") }).click();
  await expect(page).toHaveURL(/[?]step=2$/);
  await expect(
    page.getByRole("heading", { level: 2, name: copy.form.steps["2"].title }),
  ).toBeFocused();
  const networks = page.getByRole("group", {
    name: new RegExp(copy.fields.deliverables.label),
  });
  const quantityMore = (format: string) =>
    page.getByRole("button", {
      name: filled(copy.field.quantityMore, { format }),
    });
  const reel = frBrandProfile.reference.format.instagram_reel;
  const tiktok = frBrandProfile.reference.format.tiktok_video;
  await networks.getByLabel("Instagram", { exact: true }).check();
  await networks.getByLabel("TikTok", { exact: true }).check();
  await networks.getByLabel("YouTube", { exact: true }).check();
  await quantityMore(reel).click();
  await quantityMore(reel).click();
  await quantityMore(tiktok).click();
  await expect(page.locator(`[data-format=instagram_reel] output`)).toHaveText(
    "2",
  );
  await page
    .getByRole("radiogroup", {
      name: new RegExp(copy.fields.usageRights.label),
    })
    .getByLabel(copy.usage_right_short.organic_repost)
    .check();
  await page
    .locator("#campaign-usageRightsDuration")
    .selectOption(copy.usage_duration["3m"]);
  await page
    .locator("#campaign-usageRightsTerritoryScope")
    .selectOption(copy.usage_territory.worldwide);
  await page
    .getByRole("radiogroup", {
      name: new RegExp(copy.fields.exclusivity.label),
    })
    .getByLabel(frBrandProfile.exclusivity.le_1m)
    .check();
  await page
    .locator("#campaign-contentReviewDelay")
    .selectOption(copy.review_delay["5bd"]);
  await expect(savedLine(page, "fr")).toBeVisible();
  await noFileField(page);
  await expectNoAxeViolation(page, "campaign step 2, fr, 375", {
    wcag22: true,
  });

  // RUG-T3, E07-Q6: unticking TikTok sends the lines without its format, and its quantity comes back with the box.
  const sentWithout = page.waitForRequest((request) => {
    if (request.method() !== "PATCH") {
      return false;
    }
    const sent = request.postDataJSON() as { deliverables?: unknown } | null;
    return (
      JSON.stringify(sent?.deliverables) ===
      JSON.stringify([
        {
          networkCode: "instagram",
          formatCode: "instagram_reel",
          quantity: 2,
        },
      ])
    );
  });
  await networks.getByLabel("TikTok", { exact: true }).uncheck();
  await sentWithout;
  await expect(page.locator("[data-formats-network=tiktok]")).toHaveCount(0);
  await expect(savedLine(page, "fr")).toBeVisible();
  expect((await storedCampaignOf(member.accountId))?.deliverables).toBe(1);
  await networks.getByLabel("TikTok", { exact: true }).check();
  await expect(page.locator("[data-format=tiktok_video] output")).toHaveText(
    "1",
  );
  await expect(savedLine(page, "fr")).toBeVisible();
  await expect
    .poll(async () => (await storedCampaignOf(member.accountId))?.deliverables)
    .toBe(2);

  // CA72: the reload comes back to the step, with the two lines of deliverables, their networks ticked.
  await reload(page);
  await expect(
    page.getByRole("heading", { level: 2, name: copy.form.steps["2"].title }),
  ).toBeVisible();
  await expect(networks.getByLabel("Instagram", { exact: true })).toBeChecked();
  await expect(networks.getByLabel("TikTok", { exact: true })).toBeChecked();
  await expect(
    networks.getByLabel("YouTube", { exact: true }),
  ).not.toBeChecked();
  await expect(page.locator("[data-format=instagram_reel] output")).toHaveText(
    "2",
  );
  await expect(page.locator("[data-format=tiktok_video] output")).toHaveText(
    "1",
  );
  expect((await storedCampaignOf(member.accountId))?.deliverables).toBe(2);

  // Step 3: for whom, a choice then its tag (C23).
  await page.getByRole("button", { name: nextTo("fr", "3") }).click();
  await page
    .locator("#campaign-audienceCountries")
    .selectOption({ label: "France" });
  await page
    .locator("#campaign-audienceLanguages")
    .selectOption({ label: "français" });
  await page
    .locator("#campaign-audienceTopics")
    .selectOption({ label: frBrandProfile.reference.topic.beauty });
  await page
    .locator("#campaign-audienceTopics")
    .selectOption({ label: frBrandProfile.reference.topic.wellness });
  await expect(
    page.getByRole("button", {
      name: filled(copy.field.remove, {
        label: frBrandProfile.reference.topic.wellness,
      }),
    }),
  ).toBeVisible();
  await expect(savedLine(page, "fr")).toBeVisible();
  await noFileField(page);
  await expectNoAxeViolation(page, "campaign step 3, fr, 375", {
    wcag22: true,
  });

  // Step 4 (RUG-A §2): the product, a product sent with its band, chosen once the currency of the budget is (a band,
  // never an amount).
  await page.getByRole("button", { name: nextTo("fr", "4") }).click();
  await page
    .getByRole("radiogroup", {
      name: new RegExp(copy.fields.productIsSent.label),
    })
    .getByLabel(copy.field.yes)
    .check();
  await page.locator("#campaign-currency").selectOption("EUR");
  await page.locator("#campaign-productValueBand").selectOption("100_250");
  await page
    .getByRole("radiogroup", {
      name: new RegExp(copy.fields.creatorKeepsProduct.label),
    })
    .getByLabel(copy.field.yes)
    .check();
  await page
    .getByRole("radiogroup", {
      name: new RegExp(copy.fields.shippingCostsBorneBy.label),
    })
    .getByLabel(copy.shipping.brand)
    .check();
  await expect
    .poll(async () => (await storedCampaignOf(member.accountId))?.band)
    .toBe("100_250");

  // The segments tell what is left in each, from the API's own count: steps 1 to 3 are done.
  await expect(
    page.locator("[data-wizard] ol a[data-step-state=done]"),
  ).toHaveCount(3);
});

test("L3B-E1: the form in English at 1 440 px: a campaign taken up where it was left, a type that needs rights refused with its words, axe (RG43)", async ({
  page,
}) => {
  const copy = COPY.en;
  await page.setViewportSize({ width: 1440, height: 900 });
  const member = await seedMember(page, {
    role: "advertiser",
    language: "en",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  ownBrand(member.accountId);
  await publishProfile(member.accountId);
  const id = await draftThroughApi(page, {
    title: "A trial of our new skincare range",
    audienceCountries: ["FR"],
    audienceTopics: ["beauty"],
    usageRights: "none",
  });

  // The campaign as it was left: step 3 from the address, the saved fields in place.
  await open(page, `/en/campaigns/${id}?step=3`);
  await expect(title(page)).toHaveText(copy.wizard.title);
  await expect(page.locator("[data-campaign-name]")).toHaveText(
    "A trial of our new skincare range",
  );
  const stepTitle = page.getByRole("heading", {
    level: 2,
    name: copy.form.steps["3"].title,
  });
  await expect(stepTitle).toBeVisible();
  // the focus moves with a change of step, never on load (E07.1-T01); no link out of the front (RUBS-5)
  await expect(stepTitle).not.toBeFocused();
  await expect(page.locator('main a[href^="http"]')).toHaveCount(0);
  await expect(
    page.getByText(filled(copy.wizard.timeLeft, { minutes: 7 })),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: new RegExp("France") }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: filled(copy.field.remove, {
        label: enBrandProfile.reference.topic.beauty,
      }),
    }),
  ).toBeVisible();
  await noFileField(page);
  await expectNoAxeViolation(page, "campaign step 3, en, 1440", {
    wcag22: true,
  });
  // « Save and finish later » tells it once the save is confirmed (E07.1-CA08).
  await page.getByRole("button", { name: copy.wizard.leave }).click();
  await expect(page.getByText(copy.wizard.leaveNotice)).toBeVisible();

  // The steps are free, from the column (F0 Q4 a): back to step 1, then a type that needs usage rights over rights that
  // are none (RG43).
  const column = page.locator("[data-member-steps]");
  await column
    .getByRole("link", { name: new RegExp(copy.form.steps["1"].title) })
    .click();
  await expect(page).toHaveURL(/\?step=1$/);
  await page
    .locator("#campaign-campaignType")
    .selectOption({ label: copy.campaign_type.ugc_delivered });
  await expect(
    page.getByText(copy.fieldErrors.ugcRequiresRights).first(),
  ).toBeVisible();
  await expect(page.locator("#campaign-campaignType")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  // settled by the rights, in the other step: sent again with the next save
  await column
    .getByRole("link", { name: new RegExp(copy.form.steps["2"].title) })
    .click();
  await page
    .getByRole("radiogroup", {
      name: new RegExp(copy.fields.usageRights.label),
    })
    .getByLabel(copy.usage_right_short.organic_repost)
    .check();
  await expect(savedLine(page, "en")).toBeVisible();
  await expectNoAxeViolation(page, "campaign step 2, en, 1440", {
    wcag22: true,
  });
  await column
    .getByRole("link", { name: new RegExp(copy.form.steps["1"].title) })
    .click();
  await expect(page.locator("#campaign-campaignType")).toHaveValue(
    "ugc_delivered",
  );
  await expect(page.getByText(copy.fieldErrors.ugcRequiresRights)).toHaveCount(
    0,
  );
});

/** "2 photos déposées sur 3" · "2 photos uploaded of 3": the plural of the translation, told as the screen reads it. */
const PHOTOS_COUNT = {
  fr: (count: number) =>
    count === 0
      ? "Aucune photo déposée sur 3"
      : `${count} ${count < 2 ? "photo déposée" : "photos déposées"} sur 3`,
  en: (count: number) =>
    count === 0
      ? "No photo uploaded of 3"
      : `${count} ${count === 1 ? "photo" : "photos"} uploaded of 3`,
} as const;

/** The routes of the calls a page made on the campaigns of the brand, identifiers replaced: « PUT :id/photos ». */
function campaignCallShapes(calls: readonly string[]): string[] {
  return calls.map((call) =>
    call.replaceAll(
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g,
      ":id",
    ),
  );
}

test("RUG-fix-11: the photos of a campaign, three at most and none required, after the public summary of step 1 and never folded: deposited, opened, removed after a confirmation, refused with their words, counted at the review, in French at 375 px, then in English at 1 440 px, a campaign sent meanwhile frozen (D99, RG45, RUG-T3, RUG-AX)", async ({
  page,
}) => {
  const fr = COPY.fr;
  const en = COPY.en;
  await page.setViewportSize({ width: 375, height: 900 });
  const member = await seedMember(page, {
    role: "advertiser",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  ownBrand(member.accountId);
  await publishProfile(member.accountId);
  const id = await draftThroughApi(page, {
    title: "Test de notre nouvelle gamme de soins",
  });

  // RUG-T3: every call the page makes on the campaigns of the brand, and the headers of each deposit.
  const calls: string[] = [];
  const puts: Record<string, string>[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (!path.startsWith("/api/v1/me/campaigns/")) {
      return;
    }
    calls.push(
      `${request.method()} ${path.slice("/api/v1/me/campaigns/".length)}`,
    );
    if (request.method() === "PUT" && path.endsWith("/photos")) {
      void request.allHeaders().then((headers) => puts.push(headers));
    }
  });

  const group = page.locator("[data-section=campaign-photos]");
  const items = group.locator("[data-campaign-photo-item]");
  const tile = group.locator("[data-portfolio-drop]");
  const picker = group.locator("input[type=file]");
  const dialog = page.locator("[data-campaign-photo-dialog]");
  const announcer = page.locator("[data-announcer]");
  const thumb = (copy: typeof fr | typeof en, position: number) =>
    group.getByRole("button", {
      name: filled(copy.photos.thumb, {
        position,
        state: copy.photos.state.stored,
      }),
    });

  // RUG-fix-13: the photos come right after the public summary, before the brief, shown with the fold closed and told
  // « (facultatif) »; the fold counts its three fields only. The tile reads the sentence of the review and the label of
  // the layer before a first deposit; no photo is asked (nothing missing for it).
  await open(page, `/fr/campagnes/${id}?step=1`);
  await expect(page.locator("[data-fold]")).not.toHaveAttribute("open");
  await expect(page.locator("[data-fold] > summary")).toContainText(
    filled(fr.wizard.fold, { count: 3 }),
  );
  await expect(
    page.locator("[data-fold] [data-section=campaign-photos]"),
  ).toHaveCount(0);
  expect(
    await page.evaluate(() => {
      const summary = document.getElementById("campaign-publicSummary");
      const brief = document.getElementById("campaign-brief");
      const photos = document.querySelector("[data-section=campaign-photos]");
      const follows = (a: Node | null, b: Node | null) =>
        a !== null &&
        b !== null &&
        (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
      return follows(summary, photos) && follows(photos, brief);
    }),
  ).toBe(true);
  await expect(
    group.getByText(`${fr.photos.title} (${fr.field.optional})`, {
      exact: true,
    }),
  ).toBeVisible();
  await expect(group.getByText(fr.photos.notice)).toBeVisible();
  await expect(group.getByText(fr.photos.help)).toBeVisible();
  await expect(tile).toHaveAccessibleName(fr.photos.add);
  await expect(tile).toHaveAccessibleDescription(
    new RegExp(fr.photos.notice.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  );
  await expect(items).toHaveCount(0);
  await expect(
    group.getByText(PHOTOS_COUNT.fr(0), { exact: true }),
  ).toBeVisible();
  await expect(picker).toHaveAttribute(
    "accept",
    "image/png,image/jpeg,image/webp",
  );

  // A file that is no image is refused by the API with its reason, in words; nothing is listed.
  await picker.setInputFiles(PDF_REPORT);
  await expect(
    group.getByText(fr.photos.errors.unsupported_type),
  ).toBeVisible();
  await expect(items).toHaveCount(0);

  // Three deposits by the screen, drawn from what the API stored and never from an address; at three the tile goes and
  // the focus it held goes to the last photo; the file leaves as raw bytes, its name nowhere (RUF-S §4 as D99 reuses it).
  for (const count of [1, 2, 3]) {
    await picker.setInputFiles(EVIDENCE_FIXTURE);
    await expect(items).toHaveCount(count);
    await expect(
      group.getByText(PHOTOS_COUNT.fr(count), { exact: true }),
    ).toBeVisible();
  }
  await expect(tile).toHaveCount(0);
  await expect(group.getByText(fr.photos.full)).toBeVisible();
  await expect(announcer).toHaveText(fr.photos.status.uploaded);
  await expect(items.last().getByRole("button")).toBeFocused();
  await expect(
    group
      .locator("[data-item-state]")
      .filter({ hasText: fr.photos.state.stored }),
  ).toHaveCount(3);
  await expect(group.locator("img").first()).toHaveAttribute(
    "src",
    /^data:image\/webp;base64,/,
  );
  await expect.poll(() => puts.length).toBe(4);
  for (const headers of puts) {
    expect(headers["content-type"]).toBe("application/octet-stream");
    expect(JSON.stringify(headers)).not.toMatch(/geotagged|rapport-agence/);
  }
  expect(puts[0]?.["content-length"]).toBe(String(PDF_REPORT.buffer.length));
  expect(puts[3]?.["content-length"]).toBe(
    String(statSync(EVIDENCE_FIXTURE).size),
  );
  expect(await page.locator("main").innerText()).not.toMatch(
    /geotagged|rapport-agence/,
  );
  await noFileField(page);
  await expectNoAxeViolation(page, "campaign step 1, photos, fr, 375", {
    wcag22: true,
  });

  // A photo opened in its dialog (C27): its place, its state, its image; the removal asks first, « Garder » changes
  // nothing and gives the focus back, « Retirer » compacts the places and tells it.
  await thumb(fr, 2).click();
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("heading", {
      name: filled(fr.photos.item, { position: 2 }),
    }),
  ).toBeVisible();
  await expect(dialog.getByText(fr.photos.state.stored)).toBeVisible();
  await expect(dialog.locator("img")).toHaveAttribute(
    "src",
    /^data:image\/webp;base64,/,
  );
  expect(await dialog.innerText()).not.toMatch(/geotagged|rapport-agence/);
  await settled(dialog);
  await expectNoAxeViolation(page, "campaign step 1, photo dialog, fr, 375", {
    wcag22: true,
  });
  const removeFirst = dialog.getByRole("button", {
    name: filled(fr.photos.removeNamed, { position: 2 }),
  });
  await removeFirst.click();
  await expect(dialog.getByText(fr.photos.removeConfirm)).toBeVisible();
  await expect(
    dialog.getByRole("button", {
      name: filled(fr.photos.removeKeepNamed, { position: 2 }),
    }),
  ).toBeFocused();
  await dialog
    .getByRole("button", {
      name: filled(fr.photos.removeKeepNamed, { position: 2 }),
    })
    .click();
  await expect(removeFirst).toBeFocused();
  await expect(items).toHaveCount(3);
  await removeFirst.click();
  await dialog
    .getByRole("button", {
      name: filled(fr.photos.removeNow, { position: 2 }),
    })
    .click();
  await expect(dialog).toBeHidden();
  await expect(items).toHaveCount(2);
  await expect(
    group.getByText(PHOTOS_COUNT.fr(2), { exact: true }),
  ).toBeVisible();
  await expect(announcer).toHaveText(fr.photos.status.removed);
  await expect(tile).toBeVisible();
  // the places are compacted: the photo that was third is second, and takes the focus
  await expect(thumb(fr, 2)).toBeFocused();

  // The photos are the campaign's own, read again from the base by a new page, and counted at the review (E07.6, step 1);
  // the same page in English below reads them as well.
  await open(page, `/fr/campagnes/${id}?step=review`);
  await expect(
    page.locator("[data-review]").getByText("2 photos", { exact: true }),
  ).toBeVisible();

  // RUG-T3: the calls of the gestures are the three of the photos, nothing else wrote: no save carries a photo.
  const shapes = campaignCallShapes(calls);
  expect(shapes.filter((call) => call === "PUT :id/photos")).toHaveLength(4);
  expect(
    shapes.filter((call) => call === "DELETE :id/photos/:id"),
  ).toHaveLength(1);
  expect(
    shapes.filter(
      (call) =>
        call.startsWith("PUT") ||
        call.startsWith("DELETE") ||
        call.startsWith("POST") ||
        call.startsWith("PATCH"),
    ),
  ).toEqual([
    "PUT :id/photos",
    "PUT :id/photos",
    "PUT :id/photos",
    "PUT :id/photos",
    "DELETE :id/photos/:id",
  ]);

  // The same brand in English at 1 440 px: the photos of the campaign are there, a third is added (the tile goes
  // again), and a campaign sent meanwhile no longer takes a photo: the screen reads it and shows its record, frozen.
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, `/en/campaigns/${id}?step=1`);
  await expect(
    group.getByText(`${en.photos.title} (${en.field.optional})`, {
      exact: true,
    }),
  ).toBeVisible();
  await expect(items).toHaveCount(2);
  await expect(
    group.getByText(PHOTOS_COUNT.en(2), { exact: true }),
  ).toBeVisible();
  await expect(tile).toHaveAccessibleName(en.photos.add);
  await picker.setInputFiles({
    name: "x.txt",
    mimeType: "text/plain",
    buffer: Buffer.alloc(0),
  });
  await expect(group.getByText(en.photos.errors.empty)).toBeVisible();
  await picker.setInputFiles(EVIDENCE_FIXTURE);
  await expect(items).toHaveCount(3);
  await expect(tile).toHaveCount(0);
  await expect(group.getByText(en.photos.full)).toBeVisible();
  await expect(announcer).toHaveText(en.photos.status.uploaded);
  await noFileField(page);
  await expectNoAxeViolation(page, "campaign step 1, photos, en, 1440", {
    wcag22: true,
  });

  const sentId = await draftThroughApi(
    page,
    completeCampaignBody("A trial of our new skincare range"),
  );
  await open(page, `/en/campaigns/${sentId}?step=1`);
  await expect(tile).toBeVisible();
  const submitted = await page.request.post(
    `/api/v1/me/campaigns/${sentId}/submit`,
    {
      data: {},
      headers: SAME_ORIGIN,
    },
  );
  expect(submitted.status(), await submitted.text()).toBe(200);
  const refusal = page.waitForResponse(
    (response) =>
      response.request().method() === "PUT" &&
      response.url().endsWith(`/me/campaigns/${sentId}/photos`),
  );
  await picker.setInputFiles(EVIDENCE_FIXTURE);
  expect((await refusal).status()).toBe(409);
  await expect(page.locator("[data-record-section=essentials]")).toBeVisible();
  await expect(page.locator("input[type=file]")).toHaveCount(0);
  expect((await storedCampaignOf(member.accountId))?.status).toBe(
    "pending_review",
  );
});

test("L3B-E1: a save that fails keeps the entry on screen and says so, then goes through on the new attempt (RG108)", async ({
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
  ownBrand(member.accountId);
  await publishProfile(member.accountId);
  const id = await draftThroughApi(page, {});
  await open(page, `/fr/campagnes/${id}`);

  const route = `**/api/v1/me/campaigns/${id}`;
  await page.route(route, (call) =>
    call.request().method() === "PATCH"
      ? call.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({
            error: { code: "service_unavailable", message: "unavailable" },
          }),
        })
      : call.continue(),
  );
  const typed = "Un titre qui ne doit pas se perdre";
  await page.locator("#campaign-title").fill(typed);
  await expect(page.getByText(copy.save.failedTitle)).toBeVisible();
  await expect(page.getByText(copy.save.failedText)).toBeVisible();
  await expect(page.locator("#campaign-title")).toHaveValue(typed);
  expect((await storedCampaignOf(member.accountId))?.title).toBeNull();
  await page.unroute(route);
  await page.getByRole("button", { name: copy.save.retryNow }).click();
  await expect(savedLine(page, "fr")).toBeVisible();
  await expect(page.getByText(copy.save.failedTitle)).toHaveCount(0);
  expect((await storedCampaignOf(member.accountId))?.title).toBe(typed);
});

test("L3B-E2: the budget, the calendar and the submission in French at 1 440 px: a gift only asks no band, no internal value leaves its box, dates in conflict are named, a whole campaign is submitted (CA76, RG70, CA4, D78)", async ({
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
  ownBrand(member.accountId);
  await publishProfile(member.accountId);
  const id = await draftThroughApi(page, wholeOffer());
  await open(page, `/fr/campagnes/${id}?step=4`);
  await expect(
    page.getByRole("heading", { level: 2, name: copy.form.steps["4"].title }),
  ).toBeVisible();

  // The band is told before it is chosen (CA37), in the box that says it is never published.
  const internal = page.locator("[data-internal-box]");
  await expect(internal.getByText(copy.layer.internal)).toBeVisible();
  await expect(internal.getByText(copy.form.internalNotice)).toBeVisible();
  await expect(internal.getByText(copy.budget.internalPilot)).toBeVisible();
  await expect(internal.getByText(copy.budget.bandBrand)).toBeVisible();
  await expect(internal.getByText(copy.budget.negotiate)).toBeVisible();
  // The public block is told by its own label, and holds what a creator reads: the product, the nature, the number.
  const publicBlock = page.locator("[data-public-block]");
  await expect(publicBlock.getByText(copy.layer.public)).toBeVisible();
  const nature = (label: string) =>
    page
      .getByRole("radiogroup", {
        name: new RegExp(copy.fields.remunerationKind.label),
      })
      .getByLabel(label, { exact: true });

  // A gift only asks no band (CA76); its value is told where it is entered, the box, never in the public block.
  await nature(copy.remuneration.gift_only).check();
  await expect(page.locator("#campaign-budgetBand")).toHaveCount(0);
  await expect(internal.getByText(copy.budget.giftOnly)).toBeVisible();
  await expect
    .poll(async () => (await storedCampaignOf(member.accountId))?.nature)
    .toBe("gift_only");
  expect((await storedCampaignOf(member.accountId))?.budgetBand).toBeNull();

  // Back to cash: the band is asked, chosen from the grid of the currency; nothing internal is in the public block and
  // nothing public in the box (D78, RU-31, S-1), no box of « what a creator sees » (E07-Q9: the preview shows it).
  await nature(copy.remuneration.cash).check();
  await page.locator("#campaign-budgetBand").selectOption("1000_2500");
  await page.locator("#campaign-creatorsWanted").fill("3");
  for (const key of ["currency", "productValueBand", "budgetBand"]) {
    await expect(internal.locator(`#campaign-${key}`)).toHaveCount(1);
    await expect(publicBlock.locator(`#campaign-${key}`)).toHaveCount(0);
  }
  for (const key of [
    "productIsSent",
    "creatorKeepsProduct",
    "shippingCostsBorneBy",
    "remunerationKind",
    "creatorsWanted",
  ]) {
    await expect(publicBlock.locator(`#campaign-${key}`)).toHaveCount(1);
    await expect(internal.locator(`#campaign-${key}`)).toHaveCount(0);
  }
  await expect(page.locator("[data-creator-box]")).toHaveCount(0);
  await expect(page.getByText(copy.preview.title)).toHaveCount(0);
  await expect
    .poll(async () => (await storedCampaignOf(member.accountId))?.budgetBand)
    .toBe("1000_2500");
  await noFileField(page);
  await expectNoAxeViolation(page, "campaign step 4, fr, 1440", {
    wcag22: true,
  });

  // Step 5: a start before the deadline names the two dates in conflict, and is kept on screen.
  await page.getByRole("button", { name: nextTo("fr", "5") }).click();
  await expect(page.locator("#campaign-applicationsCloseOn")).toBeVisible();
  await page
    .locator("#campaign-applicationsCloseOn")
    .fill(dateText(CALENDAR.applicationsCloseOn));
  await page
    .locator("#campaign-contentDueOn")
    .fill(dateText(CALENDAR.contentDueOn));
  await page
    .locator("#campaign-startsOn")
    .fill(dateText(START_BEFORE_DEADLINE));
  const conflict = copy.errors.datesOrder
    .replace("{first}", copy.fields.applicationsCloseOn.label)
    .replace(
      "{second}",
      copy.fields.startsOn.label.replace(/^./u, (letter) =>
        letter.toLowerCase(),
      ),
    );
  await expect(page.getByText(conflict).first()).toBeVisible();
  await expect(page.locator("#campaign-startsOn")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(page.locator("#campaign-startsOn")).toHaveValue(
    dateText(START_BEFORE_DEADLINE),
  );
  // no switch "verified profiles only" (RG79), no field of file
  await expect(page.getByLabel(/profils vérifiés/iu)).toHaveCount(0);

  // A sending from the review names the fields refused, each a way to its field (RG110, L3BU-4; RUG-A §4: the
  // submission is the review's, the foot of the wizard leads there; RUG-05: the review stays, E07.6-S24).
  await page.getByRole("button", { name: copy.wizard.toReview }).click();
  await expect(page).toHaveURL(/\?step=verifier$/);
  const review = page.locator("[data-review]");
  await review.getByRole("button", { name: copy.review.send }).click();
  const refused = review.locator("[data-review-refused]");
  const refusedLink = (key: "applicationsCloseOn" | "startsOn") =>
    refused.getByRole("link", {
      name: filled(copy.review.missingItem, {
        step: 5,
        field: copy.fields[key].label,
      }),
    });
  // both dates of the conflict are refused and named; the campaign is not sent
  for (const key of ["applicationsCloseOn", "startsOn"] as const) {
    await expect(refusedLink(key)).toBeVisible();
  }
  await expect(page).toHaveURL(/\?step=verifier$/);
  expect((await storedCampaignOf(member.accountId))?.status).toBe("draft");
  await refusedLink("startsOn").click();
  await expect(page).toHaveURL(/\?step=5$/);
  await expect(page.locator("#campaign-startsOn")).toBeFocused();

  // The dates put in order: the refusal is lifted and they are saved together.
  await page.locator("#campaign-startsOn").fill(dateText(CALENDAR.startsOn));
  await page.locator("#campaign-endsOn").fill(dateText(CALENDAR.endsOn));
  await expect(page.getByText(conflict)).toHaveCount(0);
  await expect(page.locator("#campaign-startsOn")).not.toHaveAttribute(
    "aria-invalid",
    "true",
  );

  // A text that is no date is refused in words, with the format and an example, under the field (C47, E07-Q11).
  const deadline = page.locator("#campaign-applicationsCloseOn");
  await deadline.fill("31/02/2027");
  await deadline.blur();
  await expect(
    page.getByText(
      copy.errors.dateFormat
        .replace("{format}", copy.field.dateFormat)
        .replace("{example}", "15/01/2027"),
    ),
  ).toBeVisible();
  await expect(deadline).toHaveAttribute("aria-invalid", "true");
  // A date already past is a warning that blocks nothing and is saved (RG71); one message at a time.
  await deadline.fill(dateText(civilDateIn(-3)));
  await expect(page.getByText(copy.errors.datePast)).toBeVisible();
  await expect(deadline).not.toHaveAttribute("aria-invalid", "true");
  await expect
    .poll(
      async () => (await readCampaignThroughApi(page, id)).applicationsCloseOn,
    )
    .toBe(civilDateIn(-3));
  // RUG-fix-3 (F1 return 1): each date has its calendar at the end of the field. By mouse, the dialog opens on the date
  // of the field, the days named in French from Monday; the arrows show the month after and before; a day chosen is
  // sent as a typed date is, the focus back on the button; Échap closes without choosing (C47 as F1 amends it, RUG-T3).
  const opener = (key: (typeof DATE_KEYS)[number]) =>
    page.getByRole("button", {
      name: filled(copy.field.datePicker.open, {
        label: copy.fields[key].label,
      }),
    });
  for (const key of DATE_KEYS) {
    await expect(opener(key)).toBeVisible();
  }
  const calendar = page.locator("dialog[data-date-picker][open]");
  const monthTitle = calendar.locator("p[aria-live]");
  const shown = civilDateIn(-3);
  await opener("applicationsCloseOn").click();
  await expect(
    calendar.getByRole("heading", {
      level: 2,
      name: copy.fields.applicationsCloseOn.label,
    }),
  ).toBeVisible();
  expect(await focusedDay(page)).toBe(shown);
  await expect(calendar.locator(`[data-date="${shown}"]`)).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(monthTitle).toHaveText(monthTitleIn("fr", shown));
  await expect(calendar.getByRole("columnheader").first()).toHaveAttribute(
    "abbr",
    "lundi",
  );
  const nextMonthButton = calendar.getByRole("button", {
    name: copy.field.datePicker.nextMonth,
  });
  await nextMonthButton.click();
  await expect(monthTitle).toHaveText(
    monthTitleIn("fr", isoPlusDays(`${shown.slice(0, 7)}-01`, 32)),
  );
  await calendar
    .getByRole("button", { name: copy.field.datePicker.previousMonth })
    .click();
  await expect(monthTitle).toHaveText(monthTitleIn("fr", shown));
  const picked = civilDateIn(11);
  if (picked.slice(0, 7) !== shown.slice(0, 7)) {
    await nextMonthButton.click();
  }
  let patched = nextPatchOf(page, id);
  await calendar.locator(`[data-date="${picked}"]`).click();
  await expect(calendar).toHaveCount(0);
  await expect(opener("applicationsCloseOn")).toBeFocused();
  await expect(deadline).toHaveValue(dateText(picked));
  expect(await patched).toEqual({ applicationsCloseOn: picked });
  await opener("applicationsCloseOn").click();
  expect(await focusedDay(page)).toBe(picked);
  await page.keyboard.press("Escape");
  await expect(calendar).toHaveCount(0);
  await expect(opener("applicationsCloseOn")).toBeFocused();
  await expect(deadline).toHaveValue(dateText(picked));
  // The typing stays: a date written in the field sends the same body.
  patched = nextPatchOf(page, id);
  await deadline.fill(dateText(CALENDAR.applicationsCloseOn));
  expect(await patched).toEqual({
    applicationsCloseOn: CALENDAR.applicationsCloseOn,
  });
  await expect(page.getByText(copy.errors.datePast)).toHaveCount(0);
  // The fold holds what an application may carry (four boxes of a closed list) and the ceiling, saved by themselves
  // (E07.5-T02, RG76, RG77).
  await page.locator("[data-fold] summary").click();
  await page
    .getByRole("group", {
      name: new RegExp(copy.fields.requestedItems.label, "u"),
    })
    .getByLabel(copy.requested_item.availability)
    .check();
  await page.locator("#campaign-maxApplications").fill("40");
  await expect
    .poll(async () => {
      const body = await readCampaignThroughApi(page, id);
      return [body.requestedItems, body.maxApplications];
    })
    .toEqual([["availability"], 40]);
  await noFileField(page);
  await expectNoAxeViolation(page, "campaign step 5, fr, 1440", {
    wcag22: true,
  });

  // The review: nothing is missing, so no summary; the card a creator reads in the feed is the creator view's, its
  // title a heading, what is asked in the short words of the feed and no figure, band, currency or commission (D78,
  // S-7: the controls of the box of step 4 are the card's now); the internal lines of the recap are marked (E07.6-T01).
  // Replaced assertion (D131, founder test 2026-12-26, the mockup proto-cartes-campagnes.html): « Instagram : 2 Reels ·
  // rémunéré », « France · Beauté », as the feed writes them; neither the long nature nor « à négocier » (was: both).
  await page.getByRole("button", { name: copy.wizard.backToReview }).click();
  await expect(page).toHaveURL(/\?step=verifier$/);
  await expect(review.locator("[data-review-missing]")).toHaveCount(0);
  const card = review.locator("[data-review-feed-card]");
  await expect(
    card.getByRole("heading", {
      level: 3,
      name: "Test de notre nouvelle gamme de soins",
    }),
  ).toBeVisible();
  await expect(card.locator("[data-feed-meta]")).toHaveText(
    seededCardMeta("fr"),
  );
  await expect(card).not.toContainText(copy.remuneration.cash);
  await expect(card).not.toContainText(copy.budget.negotiate);
  for (const figure of ["1\u202f000", "2\u202f500", "100 à 250", "€", "EUR"]) {
    await expect(review.locator("[data-review-card]")).not.toContainText(
      figure,
    );
  }
  await expect(review.locator("[data-review-card]")).not.toContainText(
    /commission/iu,
  );
  await expect(review.locator("[data-internal-line]")).toHaveCount(2);
  await expect(
    review.getByRole("link", { name: copy.review.card.link }),
  ).toHaveAttribute(
    "href",
    new RegExp(`/fr/campagnes/${id}/apercu\\?from=verifier$`, "u"),
  );
  await expectNoAxeViolation(page, "campaign review, fr, 1440", {
    wcag22: true,
  });

  // Sent: the campaign is "being reviewed" and no longer editable (CA4, RG5); E07.7 says it once, its title taken by
  // the focus, then the record of the campaign (E07.7-T01).
  await review.getByRole("button", { name: copy.review.send }).click();
  const sent = page.locator("[data-sent]");
  await expect(sent.getByText(copy.sent.text)).toBeVisible();
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Test de notre nouvelle gamme de soins",
    }),
  ).toBeFocused();
  await expect(
    sent.getByText(copy.status.label.pending_review, { exact: true }),
  ).toBeVisible();
  await expect(sent.locator("ol > li")).toHaveCount(2);
  await expect(
    sent.getByRole("link", { name: copy.sent.listLink }),
  ).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/fr/campagnes/${id}$`, "u"));
  await expect(review).toHaveCount(0);
  expect((await storedCampaignOf(member.accountId))?.status).toBe(
    "pending_review",
  );
  // Once: the page drawn again is the record of a campaign being reviewed, never the screen of a sending.
  await page.reload();
  await expect(
    page
      .locator("[data-campaign-record-brand=pending_review] header")
      .getByText(copy.status.label.pending_review, { exact: true }),
  ).toBeVisible();
  await expect(page.locator("[data-record-notice=pending]")).toContainText(
    copy.brandRecord.pending,
  );
  await expect(page.locator("[data-sent]")).toHaveCount(0);
});

test("L3B-E2: a submission names what is missing, step by step, with a way to each field, in English at 375 px (CA3, RG4)", async ({
  page,
}) => {
  const copy = COPY.en;
  await page.setViewportSize({ width: 375, height: 800 });
  const member = await seedMember(page, {
    role: "advertiser",
    language: "en",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  ownBrand(member.accountId);
  await publishProfile(member.accountId);
  const id = await draftThroughApi(
    page,
    wholeOffer({ brief: null, audienceTopics: [] }),
  );
  await open(page, `/en/campaigns/${id}?step=review`);
  const review = page.locator("[data-review]");
  const summary = review.locator("[data-review-missing]");
  const missingLink = (
    step: number,
    key: "brief" | "audienceTopics" | "remunerationKind",
  ) =>
    summary.getByRole("link", {
      name: filled(copy.review.missingItem, {
        step,
        field: copy.fields[key].label,
      }),
    });

  // The button is always there and never disabled; the summary says how much is missing from the arrival on, each
  // name a way to its field (C20, E07.6-T01), and the recap says « To complete » where something is.
  const button = review.getByRole("button", { name: copy.review.send });
  await expect(button).toBeVisible();
  await expect(button).not.toHaveAttribute("aria-disabled", "true");
  await expect(
    summary.getByText(/details are missing to send your campaign/u),
  ).toBeVisible();
  await expect(summary).not.toBeFocused();
  await expect(missingLink(1, "brief")).toBeVisible();
  await expect(missingLink(3, "audienceTopics")).toBeVisible();
  await expect(missingLink(4, "remunerationKind")).toBeVisible();
  await expect(
    review.getByText(
      filled(copy.review.toComplete, {
        field: copy.fields.brief.label.replace(/^./u, (letter) =>
          letter.toLowerCase(),
        ),
      }),
    ),
  ).toBeVisible();

  // A click names them again and takes the focus to the summary; the campaign is not sent.
  await button.click();
  await expect(summary).toBeFocused();
  expect((await storedCampaignOf(member.accountId))?.status).toBe("draft");
  await expectNoAxeViolation(page, "campaign review missing, en, 375", {
    wcag22: true,
  });

  // A name in the summary takes the focus to its field, in the step that holds it.
  await missingLink(1, "brief").click();
  await expect(page).toHaveURL(/\?step=1$/);
  await expect(page.locator("#campaign-brief")).toBeFocused();
  await expect(page.locator("#campaign-brief")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  // The foot of the wizard keeps the way back to the review in reach at the new step, without scrolling.
  const backToReview = page
    .locator("[data-wizard-foot]")
    .getByRole("button", { name: copy.wizard.backToReview });
  await expect(backToReview).toBeInViewport();
  await backToReview.click();
  await expect(page).toHaveURL(/\?step=review$/);

  // Another name, another step.
  await missingLink(3, "audienceTopics").click();
  await expect(page).toHaveURL(/\?step=3$/);
  await expect(page.locator("#campaign-audienceTopics")).toBeFocused();
  expect((await storedCampaignOf(member.accountId))?.status).toBe("draft");
});

/** A text of the locale files as a pattern of its own letters. */
const literally = (text: string) =>
  new RegExp(text.replaceAll(/[.*+?^${}()|[\]\\]/gu, "\\$&"), "u");

/**
 * F1 of RUG, return 3 (fix-4): a field left after an entry, and the fields of a step left, are marked in the page itself
 * with the message the review would give (`missingRequired` read after the answer, never computed), never at the first
 * display nor for a field only crossed; a correction clears it; no new call, no summary, the focus never moved.
 */
async function fieldsMarkedWhenLeft(
  page: Page,
  locale: Locale,
  id: string,
): Promise<void> {
  const copy = COPY[locale];
  await open(page, `${LIST_PATH[locale]}/${id}?step=1`);
  const brief = page.locator("#campaign-brief");
  const summary = page.locator("#campaign-publicSummary");
  const required = page.locator("p", { hasText: copy.fieldErrors.required });
  await expect(brief).toBeVisible();
  // The calls of the page once loaded (the shell's own reads are behind).
  const calls: string[] = [];
  const record = (request: { url: () => string; method: () => string }) => {
    if (request.url().includes("/api/v1/")) {
      calls.push(`${request.method()} ${new URL(request.url()).pathname}`);
    }
  };
  page.on("request", record);

  // The first display marks nothing, and a field only crossed stays as it was (the summary is missing).
  await expect(required).toHaveCount(0);
  await summary.focus();
  await brief.focus();
  await expect(summary).not.toHaveAttribute("aria-invalid", "true");

  // A brief too short, left: marked under the field, tied to it, the minimum still told in its help.
  await brief.fill("Trop court.");
  await page.locator("#campaign-title").focus();
  await expect(brief).toHaveAttribute("aria-invalid", "true");
  await expect(brief).toHaveAccessibleDescription(
    literally(copy.fieldErrors.required),
  );
  await expect(required).toHaveCount(1);
  await expect(page.locator("[data-review-missing]")).toHaveCount(0);
  await expect(page.locator("#campaign-title")).toBeFocused();
  await expect(page).toHaveURL(/[?]step=1$/u);
  await expectNoAxeViolation(page, `campaign field left, ${locale}`, {
    wcag22: true,
  });

  // The brief corrected, then the step left and come back to: what it still lacks is marked (the summary), the brief
  // no longer (its correction cleared it once the API held it).
  await brief.fill(BRIEF);
  await page.getByRole("button", { name: nextTo(locale, "2") }).click();
  await expect(page).toHaveURL(/[?]step=2$/u);
  await expect(page.locator("#campaign-brief")).toHaveCount(0);
  await page.getByRole("button", { name: copy.wizard.previous }).click();
  await expect(page).toHaveURL(/[?]step=1$/u);
  await expect(summary).toHaveAttribute("aria-invalid", "true");
  await expect(required).toHaveCount(1);
  await expect(brief).not.toHaveAttribute("aria-invalid", "true");

  // RUG-T3: the leaving reads what the saves answered; it sends nothing new.
  page.off("request", record);
  expect(
    calls.filter(
      (call) =>
        call !== `PATCH /api/v1/me/campaigns/${id}` &&
        call !== `GET /api/v1/me/campaigns/${id}`,
    ),
  ).toEqual([]);
}

test("RUG-fix-4: a field left after an entry and the fields of a step left are marked in the page, in French at 375 px then in English at 1 440 px (F1 return 3, C19)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  const member = await seedMember(page, {
    role: "advertiser",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  ownBrand(member.accountId);
  await publishProfile(member.accountId);
  const lacking = wholeOffer({ brief: null, publicSummary: null });
  await fieldsMarkedWhenLeft(page, "fr", await draftThroughApi(page, lacking));
  await page.setViewportSize({ width: 1440, height: 900 });
  await fieldsMarkedWhenLeft(page, "en", await draftThroughApi(page, lacking));
});

test("L3B-E2: a sensitive category is refused without its declaration, then accepted once the box is ticked, never pre-ticked; a profile not published replaces the sending by its notice (CA56, RG85, CA2, D86, E07.6-T02, T03)", async ({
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
  ownBrand(member.accountId);
  const id = await draftThroughApi(
    page,
    wholeOffer({
      productSector: "alcohol",
      productIsSent: false,
      productValueBand: null,
      creatorKeepsProduct: null,
      shippingCostsBorneBy: null,
      ...WHOLE_BUDGET_AND_CALENDAR,
    }),
  );

  // The profile not published (D86, E07.6-T02): the notice says why and leads to the profile, no button of sending,
  // the draft kept; the API refuses a sending all the same (CA2).
  await open(page, `/fr/campagnes/${id}?step=verifier`);
  const review = page.locator("[data-review]");
  const notice = review.locator('[data-review-profile="unpublished"]');
  await expect(notice.getByText(copy.review.profile.unpublished)).toBeVisible();
  await expect(
    notice.getByRole("link", { name: copy.review.profile.complete }),
  ).toBeVisible();
  await expect(
    review.getByRole("button", { name: copy.review.send }),
  ).toHaveCount(0);
  await expect(review.getByText(copy.review.draftKept)).toBeVisible();
  const refused = await page.request.post(`/api/v1/me/campaigns/${id}/submit`, {
    data: { declarationLocale: "fr" },
    headers: SAME_ORIGIN,
  });
  expect(refused.status()).toBe(409);
  expect(await refused.text()).toContain("profile_not_published");
  expect((await storedCampaignOf(member.accountId))?.status).toBe("draft");

  // Published: the button is back; the box of RG85 carries the exact text of the base and is never pre-ticked (T03).
  await publishProfile(member.accountId);
  await reload(page);
  await expect(review.locator("[data-review-profile]")).toHaveCount(0);
  const read = await page.request.get(`/api/v1/me/campaigns/${id}`);
  const declarations = (
    (await read.json()) as {
      references: {
        authorizationDeclarations: { locale: string; body: string }[];
      };
    }
  ).references.authorizationDeclarations;
  const text = (
    declarations.find((entry) => entry.locale === "fr") ?? declarations[0]
  )?.body;
  expect(text).toBeTruthy();
  const declaration = review.locator("[data-review-declaration]");
  await expect(
    declaration.getByText(copy.publish.sensitiveNotice),
  ).toBeVisible();
  const box = declaration.getByRole("checkbox", { name: text });
  await expect(box).not.toBeChecked();

  await review.getByRole("button", { name: copy.review.send }).click();
  await expect(
    declaration.getByText(copy.publish.declarationRequired),
  ).toBeVisible();
  await expect(box).toBeFocused();
  await expect(box).toHaveAttribute("aria-invalid", "true");
  expect((await storedCampaignOf(member.accountId))?.status).toBe("draft");

  await box.check();
  await review.getByRole("button", { name: copy.review.send }).click();
  await expect(
    page.locator("[data-sent]").getByText(copy.sent.text),
  ).toBeVisible();
  await expect(
    page.locator("[data-sent]").getByText(copy.publish.sensitiveNotice),
  ).toBeVisible();
  const stored = await storedCampaignOf(member.accountId);
  expect(stored?.status).toBe("pending_review");
  expect(stored?.declared).toBe(true);
});

test("L3B-E2: a save that fails on the budget keeps the entry on screen and says so, then goes through on the new attempt (RG108)", async ({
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
  ownBrand(member.accountId);
  await publishProfile(member.accountId);
  const id = await draftThroughApi(page, wholeOffer());
  await open(page, `/fr/campagnes/${id}?step=4`);

  const route = `**/api/v1/me/campaigns/${id}`;
  await page.route(route, (call) =>
    call.request().method() === "PATCH"
      ? call.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({
            error: { code: "service_unavailable", message: "unavailable" },
          }),
        })
      : call.continue(),
  );
  await page.locator("#campaign-creatorsWanted").fill("4");
  await expect(page.getByText(copy.save.failedTitle)).toBeVisible();
  await expect(page.locator("#campaign-creatorsWanted")).toHaveValue("4");
  await page.unroute(route);
  await page.getByRole("button", { name: copy.save.retryNow }).click();
  await expect(page.getByText(copy.save.failedTitle)).toHaveCount(0);
  await expect(savedLine(page, "fr")).toBeVisible();
  await page.reload();
  await expect(page.locator("#campaign-creatorsWanted")).toHaveValue("4");
});

test("RUG-T2: every field of the body the API reads has its control on its step, and steps 4 and 5 pass axe, in English at 375 px (RU-26, RUG-AX)", async ({
  page,
}) => {
  const copy = COPY.en;
  await page.setViewportSize({ width: 375, height: 800 });
  const member = await seedMember(page, {
    role: "advertiser",
    language: "en",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  ownBrand(member.accountId);
  await publishProfile(member.accountId);
  // Every condition on: the territories of the rights, the product sent with its precisions, a nature that asks a band.
  const id = await draftThroughApi(
    page,
    wholeOffer({
      ...WHOLE_BUDGET_AND_CALENDAR,
      usageRightsTerritoryScope: "selected_countries",
      usageRightsTerritories: ["FR"],
    }),
  );
  const keys = Object.keys(STEP_OF_KEY) as (keyof typeof STEP_OF_KEY)[];
  for (const step of ["1", "2", "3", "4", "5"] as const) {
    await open(page, `/en/campaigns/${id}?step=${step}`);
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: copy.form.steps[step].title,
      }),
    ).toBeVisible();
    for (const key of keys.filter((key) => STEP_OF_KEY[key] === Number(step))) {
      await expect(
        page.locator(`#campaign-${key}`).first(),
        `${key} at step ${step}`,
      ).toBeAttached();
    }
    if (step === "4" || step === "5") {
      await expectNoAxeViolation(page, `campaign step ${step}, en, 375`, {
        wcag22: true,
      });
    }
  }

  // RUG-fix-3: by keyboard, in English: Enter opens the calendar on the date of the field, the days named from Monday;
  // the arrows move by a day and a week, Page by a month, Home and End to the ends of the week; the dialog passes axe;
  // Enter chooses, sends the date as a typed one and gives the focus back (C47 as F1 amends it, RUG-T3, RUG-AX).
  const endOpener = page.getByRole("button", {
    name: filled(copy.field.datePicker.open, {
      label: copy.fields.endsOn.label,
    }),
  });
  const calendar = page.locator("dialog[data-date-picker][open]");
  await endOpener.focus();
  await page.keyboard.press("Enter");
  await expect(calendar).toBeVisible();
  expect(await focusedDay(page)).toBe(CALENDAR.endsOn);
  await expect(calendar.locator("p[aria-live]")).toHaveText(
    monthTitleIn("en", CALENDAR.endsOn),
  );
  await expect(calendar.getByRole("columnheader").first()).toHaveAttribute(
    "abbr",
    "Monday",
  );
  await page.keyboard.press("ArrowRight");
  expect(await focusedDay(page)).toBe(isoPlusDays(CALENDAR.endsOn, 1));
  await page.keyboard.press("ArrowDown");
  const week = isoPlusDays(CALENDAR.endsOn, 8);
  expect(await focusedDay(page)).toBe(week);
  await page.keyboard.press("PageDown");
  const paged = (await focusedDay(page))!;
  expect(paged.slice(0, 7)).toBe(
    isoPlusDays(`${week.slice(0, 7)}-01`, 32).slice(0, 7),
  );
  await expect(calendar.locator("p[aria-live]")).toHaveText(
    monthTitleIn("en", paged),
  );
  await page.keyboard.press("Home");
  expect(weekdayOf((await focusedDay(page))!)).toBe(0);
  await page.keyboard.press("End");
  const sunday = (await focusedDay(page))!;
  expect(weekdayOf(sunday)).toBe(6);
  await expectNoAxeViolation(page, "campaign date picker, en, 375", {
    wcag22: true,
  });
  const sent = nextPatchOf(page, id);
  await page.keyboard.press("Enter");
  await expect(calendar).toHaveCount(0);
  await expect(endOpener).toBeFocused();
  await expect(page.locator("#campaign-endsOn")).toHaveValue(dateText(sunday));
  expect(await sent).toEqual({ endsOn: sunday });
});

/** What the brand must never find in "what a creator sees": the internal reference and the budget, as a code or as a text. */
const INTERNAL_REFERENCE = "REF-INTERNE-4471";

/** A campaign whose internal fields are all filled, so that the preview has something to hide (CA68, D78). */
function withInternalFields(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return wholeOffer({
    internalReference: INTERNAL_REFERENCE,
    ...WHOLE_BUDGET_AND_CALENDAR,
    ...overrides,
  });
}

test("L3B-E3: what a creator sees, in French at 1 440 px: reached from the review, the nature and the notice, no band, no reference, no way to contact the brand, only the creator-view answer is read (RG102, CA15, CA68, D78)", async ({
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
  ownBrand(member.accountId);
  await publishProfile(member.accountId);
  const id = await draftThroughApi(page, withInternalFields());
  // The budget is in its box at step 4, where the band chosen is shown; the preview is not linked from there (E07-Q9).
  await open(page, `/fr/campagnes/${id}?step=4`);
  await expect(page.locator("#campaign-budgetBand")).toHaveValue("1000_2500");
  await expect(page.getByRole("link", { name: copy.preview.link })).toHaveCount(
    0,
  );
  // The list no longer links the preview (RUG-06): it is reached from the review, whose way back it takes.
  await open(page, `/fr/campagnes/${id}?step=verifier`);
  await page.locator("[data-review-feed-card]").waitFor();

  // The preview is read through the creator view alone: the campaign itself is not asked again.
  const reads: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (
      request.method() === "GET" &&
      url.pathname.includes("/v1/me/campaigns")
    ) {
      reads.push(url.pathname);
    }
  });
  await page.getByRole("link", { name: copy.review.card.link }).click();
  await expect(page).toHaveURL(
    new RegExp(`/fr/campagnes/${id}/apercu\\?from=verifier$`),
  );
  await expect(title(page)).toHaveText(copy.preview.title);
  await expect(page.locator("[data-preview-banner]")).toHaveText(
    copy.preview.banner,
  );
  const creatorView = page.locator("[data-creator-preview]");
  // The strip C66 comes before the page title and, with the way back, stays outside the region (RUG-09, S-6).
  const strip = page.locator('[data-preview-frame="strip"]');
  await expect(strip.locator("[data-preview-banner]")).toBeVisible();
  await expect(strip.getByRole("heading", { level: 1 })).toHaveText(
    copy.preview.title,
  );
  await expect(creatorView.locator("[data-preview-banner]")).toHaveCount(0);
  expect(
    await page.evaluate(() => {
      const banner = document.querySelector("[data-preview-banner]");
      const heading = document.querySelector("main h1");
      return (
        banner !== null &&
        heading !== null &&
        (banner.compareDocumentPosition(heading) &
          Node.DOCUMENT_POSITION_FOLLOWING) !==
          0
      );
    }),
  ).toBe(true);
  await expect(
    creatorView.getByRole("heading", {
      level: 2,
      name: "Test de notre nouvelle gamme de soins",
    }),
  ).toBeVisible();
  // « Voir mon profil » is a replica read as text, followed by its sentence: no command (S-6).
  const replica = creatorView.locator("[data-read-profile-replica]");
  await expect(replica).toHaveText(copy.record.profileButton);
  await expect(replica).not.toHaveAttribute("href", /.*/u);
  await expect(replica).not.toHaveAttribute("tabindex", /.*/u);
  await expect(creatorView.locator("[data-read-profile-note]")).toHaveText(
    copy.preview.inertButton,
  );

  // The nature and the notice in « L'essentiel », no figure; the brand as published, no profile notice.
  const remuneration = creatorView.locator("[data-preview-section=essentials]");
  await expect(remuneration.getByText(copy.remuneration.cash)).toBeVisible();
  await expect(remuneration.getByText(copy.budget.negotiate)).toBeVisible();
  await expect(creatorView.locator("[data-preview-brand]")).toBeVisible();
  await expect(
    creatorView.getByText(copy.preview.brandUnpublished),
  ).toHaveCount(0);

  // Visible text and DOM: neither the band, nor a currency, nor the internal reference (L3B-E3).
  const band = copy.price_band["1000_2500"].replace("{currency}", "EUR");
  const text = (await creatorView.innerText()).replaceAll(/[  ]/gu, " ");
  const dom = await creatorView.innerHTML();
  for (const hidden of [
    INTERNAL_REFERENCE,
    band,
    "EUR",
    "1000_2500",
    "2 500",
  ]) {
    expect(text, hidden).not.toContain(hidden);
    expect(dom, hidden).not.toContain(hidden);
  }
  expect(await page.locator("main").innerText()).not.toContain(
    INTERNAL_REFERENCE,
  );

  // CA15: nothing to click, nothing to write to, in what a creator sees.
  await expect(creatorView.locator("a, button, input, [href]")).toHaveCount(0);
  expect(text).not.toMatch(/@|https?:|mailto:|tel:/u);
  await noFileField(page);
  expect(reads.filter((read) => !read.endsWith("/creator-view"))).toEqual([]);
  expect(reads.filter((read) => read.endsWith("/creator-view"))).toHaveLength(
    1,
  );
  await expectNoAxeViolation(page, "campaign preview, fr, 1440", {
    wcag22: true,
  });

  // The way back leads to the review the preview was opened from (L3BU-1), outside the preview.
  await page.getByRole("link", { name: copy.preview.back }).click();
  await expect(page).toHaveURL(
    new RegExp(`/fr/campagnes/${id}\\?step=verifier$`),
  );
});

test("L3B-E3: what a creator sees, in English at 375 px: reached from the review, a gift only says so without a figure, an unpublished profile says it is not shown (RG102, CA68, D78, 06 RG73)", async ({
  page,
}) => {
  const copy = COPY.en;
  await page.setViewportSize({ width: 375, height: 800 });
  const member = await seedMember(page, {
    role: "advertiser",
    language: "en",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  ownBrand(member.accountId);
  const id = await draftThroughApi(
    page,
    withInternalFields({
      remunerationKind: "gift_only",
      budgetBand: null,
      title: "Trial of our new skincare range",
    }),
  );
  await open(page, `/en/campaigns/${id}?step=review`);
  await page.getByRole("link", { name: copy.review.card.link }).click();
  await expect(page).toHaveURL(
    new RegExp(`/en/campaigns/${id}/preview\\?from=review$`),
  );
  await expect(title(page)).toHaveText(copy.preview.title);
  const creatorView = page.locator("[data-creator-preview]");
  const remuneration = creatorView.locator("[data-preview-section=essentials]");
  // The cell of the consideration says the nature then the notice, and nothing else (no figure, D78).
  await expect(
    remuneration
      .getByRole("definition")
      .filter({ hasText: copy.remuneration.gift_only }),
  ).toHaveText(`${copy.remuneration.gift_only} ${copy.budget.negotiate}`, {
    useInnerText: true,
  });
  await expect(remuneration.getByText(copy.budget.negotiate)).toBeVisible();

  // The profile is a draft: a creator would not see the brand, and the page says so.
  await expect(
    creatorView.getByText(copy.preview.brandUnpublished),
  ).toBeVisible();
  await expect(creatorView.locator("[data-preview-brand]")).toBeVisible();
  const text = await creatorView.innerText();
  const dom = await creatorView.innerHTML();
  for (const hidden of [INTERNAL_REFERENCE, "EUR", "1000_2500", "gift_only"]) {
    expect(text, hidden).not.toContain(hidden);
    expect(dom, hidden).not.toContain(hidden);
  }
  await expect(creatorView.locator("a, button, input, [href]")).toHaveCount(0);
  await expectNoAxeViolation(page, "campaign preview, en, 375", {
    wcag22: true,
  });

  // Opened from the review, the way back returns to it (L3BU-1).
  await page.getByRole("link", { name: copy.preview.back }).click();
  await expect(page).toHaveURL(
    new RegExp(`/en/campaigns/${id}\\?step=review$`),
  );
});
