// RUF-03 (E03.2-T01): step 2 under one public label, its fold of three optional fields and of the two values of the
// account, the tags (the main topic left out of the secondary ones, a removal said), the tones with their limit.
// RUF-02 (jalons/ruf; E03.1-T01 to T05): the profile is a wizard of five steps, the step in the address (`?step=`), the
// frame C41, step 1 with its internal zone, the save that fails and « Réessayer »; blocks 3 to 5 are now steps 3 to 5,
// their assertions kept. Before:
// "Mon profil" of a creator, blocks 1 and 2 (docs/mvp/17 §5.2, C2; 07 RG16, RG23, RG27, RG29, RG40,
// RG111, RG112, CA3, CA6, CA29; jalons/l2d, commit 12): the alias explained before any entry, the
// five sections of the summary with working anchors, the layer of each field told by an icon AND a
// text, no photo and no age or gender of the creator, no tariff, the autosave and the warning of the
// detection, in French and in English, at 375 and 1 440 px (the widths in a loop, one entry per
// language to keep the added time short), then block 3 (commit 13): the networks, the three metrics in
// order, the source and date of the figures, the confirmation, the bands, the link of another network,
// the main account, then blocks 4 and 5 (commit 14): the audience, always about the audience, a sum
// over 100 refused, the others left as they are; the offer, with no tariff, two lists of usage rights,
// the availability with its date. A creator seeded in the local stack with its storefront
// (no code, no mail); the texts are the locale files', never copies.
import { connectAsMigrationRole } from "@influx/test-kit/db";
import type { Locator, Page } from "@playwright/test";
import enAccount from "@/locales/en/account.json" with { type: "json" };
import enBrandProfile from "@/locales/en/brand-profile.json" with { type: "json" };
import enCreatorProfile from "@/locales/en/creator-profile.json" with { type: "json" };
import frBrandProfile from "@/locales/fr/brand-profile.json" with { type: "json" };
import frCreatorProfile from "@/locales/fr/creator-profile.json" with { type: "json" };
import frAccount from "@/locales/fr/account.json" with { type: "json" };
import frVerification from "@/locales/fr/verification.json" with { type: "json" };
import { seedMember } from "./support/account";
import { expectNoAxeViolation } from "./support/axe";
import { expectNoAxeAtWidths } from "./support/axe-widths";
import { BEFORE_THE_PAUSE_MS, clickTogether } from "./support/gesture-races";
import { expect, open, test, title } from "./support/journey";
import { expectNoTypedLink, NO_AMOUNT } from "./support/screen-guards";
import { contrast, type Rgba, rgbaOf, settled } from "./support/rendering";
import { expectHead, expectPageStates, withSql } from "./support/verification";
import { seedNetworkLine } from "./support/verification-cycle";

const COPY = {
  fr: { own: frCreatorProfile, brand: frBrandProfile },
  en: { own: enCreatorProfile, brand: enBrandProfile },
} as const;
const PATHS = { fr: "/fr/compte/profil", en: "/en/account/profile" } as const;
/** The headline typed and left at once (RUFT-5). */
const TYPED_HEADLINE = "Seasonal cooking for busy families";

type Locale = keyof typeof COPY;

/** The alias the storefront was given at sign-up, and what the autosave has stored. */
async function storedOf(accountId: string): Promise<{
  alias: string;
  headline: string | null;
  topic: string | null;
  languages: string[];
  city: string | null;
  secondary: string[];
  tones: string[];
  travel: string | null;
}> {
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    const [row] = await sql<
      {
        alias: string;
        headline: string | null;
        topic: string | null;
        languages: string[];
        city: string | null;
        secondary: string[];
        tones: string[];
        travel: string | null;
      }[]
    >`
      select p.alias, p.headline, p.primary_topic_code as topic,
             coalesce((select array_agg(language_code::text order by language_code)
                         from profiles.creator_publication_languages l
                        where l.account_id = p.account_id), '{}') as languages,
             (select i.city from profiles.creator_identities i
               where i.account_id = p.account_id) as city,
             coalesce((select array_agg(topic_code::text order by slot)
                         from profiles.creator_topics t
                        where t.account_id = p.account_id), '{}') as secondary,
             coalesce((select array_agg(tone_code::text order by slot)
                         from profiles.creator_tones o
                        where o.account_id = p.account_id), '{}') as tones,
             p.travel_scope as travel
        from profiles.creator_public_profiles p
       where p.account_id = ${accountId}`;
    if (row === undefined) {
      throw new Error("the seeded creator has no storefront");
    }
    return row;
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** What the database holds of the network lines of a creator, and of the date of their figures. */
async function linesOf(accountId: string): Promise<
  {
    network: string;
    handle: string | null;
    url: string | null;
    followers: number | null;
    posts: number | null;
    comments: number | null;
    primary: boolean;
    dated: boolean;
  }[]
> {
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    return await sql`
      select network_code::text as network, handle, profile_url as url, followers_count::int as followers,
             posts_last_30_days as posts, avg_comments_per_post::int as comments,
             is_primary as primary, figures_measured_at is not null as dated
        from profiles.creator_social_accounts
       where account_id = ${accountId}
       order by created_at, id`;
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** A main YouTube line whose figures were confirmed 100 days ago, as if the creator had typed them then. */
async function seedYoutubeLine(accountId: string): Promise<void> {
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    await sql`
      insert into profiles.creator_social_accounts
        (account_id, network_code, is_primary, handle, profile_url, followers_count,
         posts_last_30_days, avg_comments_per_post, figures_measured_at)
      values (${accountId}, 'youtube', true, 'camille_cuisine',
              'https://www.youtube.com/@camille', 1500, 30, 3, now() - interval '100 days')`;
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** What the database holds of the audience of the creator (main country and share, age bands). */
async function audienceOf(accountId: string): Promise<{
  main: string | null;
  share: number | null;
  ages: Record<string, number>;
}> {
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    const [row] = await sql<
      {
        main: string | null;
        share: number | null;
        ages: Record<string, number>;
      }[]
    >`
      select (select country_code::text from profiles.creator_audience_countries
               where account_id = ${accountId} and slot = 0) as main,
             (select share_percent::int from profiles.creator_audience_countries
               where account_id = ${accountId} and slot = 0) as share,
             coalesce((select jsonb_object_agg(age_band_code, share_percent)
                         from profiles.creator_audience_ages
                        where account_id = ${accountId}), '{}'::jsonb) as ages`;
    return row ?? { main: null, share: null, ages: {} };
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/** What the database holds of the offer of the creator: no tariff exists to read. */
async function offerOf(accountId: string): Promise<{
  formats: string[];
  rights: Record<string, string>;
  availability: string | null;
  declared: boolean;
  nonMonetary: boolean;
  sectors: string[];
}> {
  const sql = connectAsMigrationRole({ max: 1 });
  try {
    const [row] = await sql<
      {
        formats: string[];
        rights: Record<string, string>;
        availability: string | null;
        declared: boolean;
        nonMonetary: boolean;
        sectors: string[];
      }[]
    >`
      select coalesce((select array_agg(format_code order by format_code)
                         from profiles.creator_formats where account_id = p.account_id), '{}') as formats,
             coalesce((select jsonb_object_agg(usage_right_code, inclusion)
                         from profiles.creator_usage_rights
                        where account_id = p.account_id), '{}'::jsonb) as rights,
             p.availability_band as availability,
             p.availability_declared_at is not null as declared,
             p.accepts_non_monetary as "nonMonetary",
             coalesce((select array_agg(sector_code order by sector_code)
                         from profiles.creator_refused_sectors
                        where account_id = p.account_id), '{}') as sectors
        from profiles.creator_public_profiles p
       where p.account_id = ${accountId}`;
    if (row === undefined) {
      throw new Error("the seeded creator has no storefront");
    }
    return row;
  } finally {
    await sql.end({ timeout: 1 });
  }
}

/**
 * E03.1-CA07 (WCAG 2.4.11, R05 §6) on a phone: the foot of the wizard rests above the bottom bar, gesture zone
 * included, a field reached by `Tab` from the top stops above the foot, and the end of the page stays above it.
 * Chromium reads `env(safe-area-inset-bottom)` as 0: the gesture zone is emulated through the protocol where it
 * accepts it; the returned flag tells whether it did (the foot then clears the bar by the zone, not by chance).
 */
async function expectFootClearOfBar(page: Page): Promise<boolean> {
  await page.setViewportSize({ width: 375, height: 520 });
  const session = await page.context().newCDPSession(page);
  const gesture = await session
    .send("Emulation.setSafeAreaInsetsOverride", { insets: { bottom: 34 } })
    .then(
      () => true,
      () => false,
    );
  const foot = page.locator("[data-wizard-foot]");
  const bar = page.locator("[data-member-nav]");
  await expect(foot).toBeVisible();
  const top = async (locator: Locator) =>
    (await locator.boundingBox())?.y ?? Number.NaN;
  const bottom = async (locator: Locator) => {
    const box = await locator.boundingBox();
    return (box?.y ?? Number.NaN) + (box?.height ?? Number.NaN);
  };
  expect(await bottom(foot)).toBeLessThanOrEqual((await top(bar)) + 0.5);

  // Tab from the first control of the page to the foot, then back to the last field before it: that field, reached
  // from the top, ends above the foot, never under it.
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    document
      .querySelector<HTMLElement>(
        "main :is(input, select, textarea, a[href], button)",
      )
      ?.focus({ preventScroll: true });
  });
  const inFoot = () =>
    page.evaluate(
      () => document.activeElement?.closest("[data-wizard-foot]") !== null,
    );
  for (let press = 0; press < 80 && !(await inFoot()); press++) {
    await page.keyboard.press("Tab");
  }
  expect(await inFoot()).toBe(true);
  await page.keyboard.press("Shift+Tab");
  expect(await inFoot()).toBe(false);
  await page.evaluate(() =>
    document.activeElement?.setAttribute("data-last-control", ""),
  );
  const last = page.locator("[data-last-control]");
  await expect
    .poll(async () => bottom(last))
    .toBeLessThanOrEqual(await top(foot));
  await last.evaluate((element) =>
    element.removeAttribute("data-last-control"),
  );

  // At the end of the page the step ends above the foot, the foot of two lines included.
  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  const step = page.locator("[data-wizard] > section");
  await expect
    .poll(async () => bottom(step))
    .toBeLessThanOrEqual(await top(foot));
  if (gesture) {
    await session.send("Emulation.setSafeAreaInsetsOverride", {
      insets: { bottom: 0 },
    });
  }
  await session.detach();
  return gesture;
}

/** The address of a step of the wizard (RU-32): `?step=n`. */
function stepPath(locale: Locale, step: number): string {
  return `${PATHS[locale]}?step=${step}`;
}

/** The status of the automatic save that tells the draft is saved (RG111, C25); a phone shows its twin in the meta. */
function savedLine(page: Page, locale: Locale) {
  return page.locator('[data-save-state="saved"]:visible', {
    hasText: COPY[locale].own.save.saved.split("{")[0]?.trim(),
  });
}

/** The segments of C41, in the order of the steps. */
function segments(page: Page, locale: Locale) {
  return page
    .getByRole("list", { name: COPY[locale].own.wizard.stepsLabel })
    .getByRole("link");
}

/** The steps of the column under « Mon profil », from 1 024 px (RUF-fix-11, D97 (2)). */
function columnSteps(page: Page) {
  return page
    .getByRole("navigation")
    .getByRole("list", { name: COPY.fr.own.wizard.stepsLabel });
}

/** The segment of a step, named as a screen reader reads it (« Étape 2 : Votre ligne éditoriale, à venir »). */
function segment(page: Page, step: number) {
  return segments(page, "fr").nth(step - 1);
}

/** The `h2` of a step, which takes the focus when the step changes (E03.1-CA06). */
function stepHeading(page: Page, locale: Locale, step: 1 | 2 | 3 | 4 | 5) {
  return page.getByRole("heading", {
    level: 2,
    name: COPY[locale].own.wizard.steps[step].title,
  });
}

/**
 * AP3 (F1, 2026-12-06): the thin contour of a step to come stands at 3:1 at least against the ground under it, the card
 * from 768 px, the page below (WCAG 1.4.11; axe does not measure it). A contour not quite opaque is laid on that ground.
 */
async function expectTodoContour(page: Page, locale: Locale): Promise<void> {
  const todo = segments(page, locale)
    .and(page.locator('[data-step-state="todo"]'))
    .first();
  const { outline, grounds } = await todo.evaluate((element) => {
    const grounds: string[] = [];
    for (let up = element.parentElement; up !== null; up = up.parentElement) {
      grounds.push(getComputedStyle(up).backgroundColor);
    }
    return { outline: getComputedStyle(element).outlineColor, grounds };
  });
  const ground = grounds
    .map(rgbaOf)
    .find((color): color is Rgba => color !== null && color.a > 0);
  const line = rgbaOf(outline);
  expect(ground, "an opaque ground under the segments").toBeDefined();
  expect(line, outline).not.toBeNull();
  if (ground === undefined || line === null) return;
  const laid = {
    r: line.r * line.a + ground.r * (1 - line.a),
    g: line.g * line.a + ground.g * (1 - line.a),
    b: line.b * line.a + ground.b * (1 - line.a),
    a: 1,
  };
  expect(contrast(laid, ground)).toBeGreaterThanOrEqual(3);
}

/** The one live region of the page (C29). */
function announcer(page: Page) {
  return page.locator("[data-announcer]");
}

/**
 * Step 1 of the wizard whatever the width (E03.1): the frame C41 (title, count, five segments as links, time), the alias
 * explained first (RG23), the layer told once for the step and once for the internal zone, each field described by it
 * (CA3, F0 Q5), the internal zone with the e-mail and the city in a closed fold (C24, C26), no photo, no age nor gender
 * of the creator (CA6, CA29, RG29, RG40), no tariff (D78), no gauge (E03-Q16).
 */
async function expectStepOne(
  page: Page,
  locale: Locale,
  alias: string,
  width: number,
): Promise<void> {
  const copy = COPY[locale].own;
  await expect(title(page)).toHaveText(copy.page.title);
  await expect(
    page.getByText(
      copy.wizard.progress
        .replace("{step, number}", "1")
        .replace("{total, number}", "5"),
    ),
  ).toBeVisible();
  if (width < 1024) {
    await expect(segments(page, locale)).toHaveCount(5);
    await expect(segments(page, locale).first()).toHaveAttribute(
      "aria-current",
      "step",
    );
    await expect(segments(page, locale).nth(2)).toHaveAttribute(
      "href",
      stepPath(locale, 3),
    );
    await expectTodoContour(page, locale);
  } else {
    // RUF-fix-11 (D97 (3)): from 1 024 px the segments are hidden, the column's steps take their place: the five steps
    // and the review, the current one aria-current="page", each a link to its step, a step to come said by its word.
    await expect(page.locator("[data-wizard] ol")).toBeHidden();
    const column = page
      .getByRole("navigation")
      .getByRole("list", { name: copy.wizard.stepsLabel })
      .getByRole("link");
    await expect(column).toHaveCount(6);
    await expect(column.first()).toHaveAttribute("aria-current", "page");
    await expect(column.nth(2)).toHaveAttribute("href", stepPath(locale, 3));
    await expect(column.nth(2)).toHaveAttribute("data-step-state", "todo");
  }
  await expect(
    page.getByText(copy.wizard.totalTime.replace("{minutes, number}", "12")),
  ).toBeVisible();
  // F0 Q6: nothing before step 1, so no step is to complete yet.
  await expect(page.locator("[data-to-complete]")).toHaveCount(0);
  await expect(stepHeading(page, locale, 1)).toBeVisible();
  await expect(
    page.getByText(
      copy.alias.explain.replace(
        "{alias}",
        copy.alias.name.replace("{alias}", alias),
      ),
    ),
  ).toBeVisible();
  await expect(page.getByText(copy.alias.forLife)).toBeVisible();

  // CA3, F0 Q5: one label for the step (public), one for the internal zone, never a badge per field; each field is
  // described by the label of its step or of its zone.
  const visible = (text: string) =>
    page.getByText(text, { exact: true }).filter({ visible: true });
  await expect(visible(copy.layer.public)).toHaveCount(1);
  await expect(visible(copy.layer.revealed)).toHaveCount(0);
  await expect(visible(copy.layer.internal)).toHaveCount(1);
  await expect(
    page
      .locator("[data-internal-zone]")
      .getByText(copy.layer.internal)
      .filter({ visible: true }),
  ).toBeVisible();
  const described = (layer: string) =>
    new RegExp(layer.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  await expect(
    page.getByLabel(new RegExp(`^${copy.fields.headline.label}`)),
  ).toHaveAccessibleDescription(described(copy.layer.public));
  await expect(
    page.getByLabel(new RegExp(`^${copy.fields.legalFirstName.label}`)),
  ).toHaveAccessibleDescription(described(copy.layer.internal));
  await expect(
    page.getByLabel(new RegExp(`^${copy.fields.contactPhone.label}`)),
  ).toHaveAccessibleDescription(described(copy.layer.internal));

  // C24 and C26: the e-mail and the city wait in a closed fold inside the zone, its count written.
  const fold = page.locator("[data-internal-zone] details[data-fold]");
  await expect(fold).not.toHaveAttribute("open", "");
  await expect(fold.locator("summary")).toHaveText(
    copy.wizard.fold.replace("{count, number}", "2"),
  );

  // CA6, CA29: no photo, no avatar, no age nor gender of the creator, no file asked on this step; D78: no tariff.
  const main = page.getByRole("main");
  await expect(main.locator("input[type=file]")).toHaveCount(0);
  await expect(
    main.getByLabel(/\b(photo|avatar|age|gender|âge|genre)\b/i),
  ).toHaveCount(0);
  expect(await main.innerText()).not.toMatch(
    /\b(tarifs?|prix|price|rates?|net|fee)\b|[€$]/i,
  );
  // E03-Q16: the gauge of the completeness stays on the home, never on the profile.
  await expect(main.getByRole("meter")).toHaveCount(0);
  await expect(page.getByText(/bientôt|coming soon/i)).toHaveCount(0);
  await expect(page.getByText(copy.field.required).first()).toBeVisible();
  await expectNoAxeViolation(
    page,
    `my creator profile, step 1, ${locale}, ${width}`,
    { wcag22: true },
  );
}

/**
 * Step 2, in French then in English (E03.2), the check of axe at both widths: one public label for the step, never a badge per field, the two fields asked
 * described by it; the fold of three optional fields, which also reads the country of residence (changed in « Mon
 * compte ») and the language of the account, the only value of another layer and so labelled (F0 Q4, Q5).
 */
async function expectStepTwo(page: Page, locale: Locale): Promise<void> {
  const copy = COPY[locale].own;
  const step = page.locator('[data-section="editorial"]');
  const visible = (text: string) =>
    page.getByText(text, { exact: true }).filter({ visible: true });
  await expect(stepHeading(page, locale, 2)).toBeVisible();
  await expect(page.getByText(copy.wizard.steps[2].intro)).toBeVisible();
  await expect(visible(copy.layer.public)).toHaveCount(1);
  for (const label of [
    copy.fields.primaryTopic.label,
    copy.fields.publicationLanguages.label,
  ]) {
    await expect(
      step.getByLabel(new RegExp(`^${label}`)),
    ).toHaveAccessibleDescription(new RegExp(copy.layer.public.slice(0, -1)));
  }
  const fold = step.locator("details[data-fold]");
  if ((await fold.getAttribute("open")) === null) {
    await expect(visible(copy.layer.internal)).toHaveCount(0);
    await expect(fold.locator("summary")).toHaveText(
      copy.wizard.fold.replace("{count, number}", "3"),
    );
    await fold.locator("summary").click();
  }
  for (const group of [
    fold.getByRole("group", { name: copy.fields.tones.label }),
    fold.getByRole("radiogroup", { name: copy.fields.travelScope.label }),
  ]) {
    await expect(group).toHaveAccessibleDescription(
      new RegExp(copy.layer.public.slice(0, -1)),
    );
  }
  const residence = fold.locator('[data-account-value="residenceCountry"]');
  await expect(residence).toContainText(copy.fields.residenceCountry.help);
  await expect(
    residence.getByRole("link", {
      name: copy.fields.residenceCountry.change,
    }),
  ).toHaveAttribute("href", /\/(compte|account)\//);
  await expect(
    fold.locator('[data-account-value="accountLanguage"]'),
  ).toContainText(copy.layer.internal);
  // RUF-AX: at both widths, whichever one the page holds (the journeys read the step at one only).
  await expectNoAxeAtWidths(page, `my creator profile, step 2, ${locale}`);
}

test("a creator in French: the wizard, step 1 and its internal zone, the steps in the address, the save that fails and comes back, then steps 2 to 5 (07 RG23, RG27, RG111, CA3, CA6, CA29; E03.1-T01 to T05, E03.2-T01, E03.3-T01 to T03, E03.4-T01, E03.5-T01, RUF-AX)", async ({
  page,
}) => {
  const copy = COPY.fr.own;
  const { accountId } = await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  const { alias } = await storedOf(accountId);
  // RU-32: the bare address opens the first step still incomplete, and writes it.
  await page.setViewportSize({ width: 375, height: 900 });
  await open(page, PATHS.fr);
  await expect(page).toHaveURL(new RegExp(`${PATHS.fr}\\?step=1$`));
  await expectStepOne(page, "fr", alias, 375);
  // RUF-fix-11 (D97 (2), (3)): below 1 024 px the segments are the only way between the steps; the bottom bar lists none.
  await expect(
    page.getByRole("main").getByRole("list", { name: copy.wizard.stepsLabel }),
  ).toBeVisible();
  await expect(segments(page, "fr")).toHaveCount(5);
  await expect(
    page.getByRole("navigation").getByRole("list", {
      name: copy.wizard.stepsLabel,
    }),
  ).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expectStepOne(page, "fr", alias, 1440);
  // From 1 024 px the column lists the steps under « Mon profil », with their words, and the review; the segments are
  // hidden; the step shown carries the one aria-current, « Mon profil » is its ancestor; the draft's lead under the h1.
  await expect(page.locator("[data-wizard] ol")).toBeHidden();
  await expect(columnSteps(page).getByRole("link")).toHaveText([
    `1 · ${copy.wizard.steps[1].short}, En cours`,
    `2 · ${copy.wizard.steps[2].short}, À venir`,
    `3 · ${copy.wizard.steps[3].short}, À venir`,
    `4 · ${copy.wizard.steps[4].short}, À venir`,
    `5 · ${copy.wizard.steps[5].short}, À venir`,
    copy.wizard.review.title,
  ]);
  await expect(
    page.getByRole("navigation").locator('[aria-current="page"]'),
  ).toHaveText(`1 · ${copy.wizard.steps[1].short}, En cours`);
  await expect(page.getByText(copy.wizard.draftLead)).toBeVisible();
  await expect(page.getByRole("main").locator('a[href^="http"]')).toHaveCount(
    0,
  );

  // Step 1 saved by itself (its headline last, below). RG27: a handle in the bio is a warning, never an error, and the
  // text is saved as typed.
  await page
    .getByLabel(new RegExp(`^${copy.fields.bio.label}`))
    .fill(
      "Je partage chaque semaine des recettes végétales simples, des idées de menus pour toute la famille et mes escapades gourmandes, avec des conseils pratiques pour cuisiner mieux : suivez-moi sur @camille_cuisine.",
    );
  await page.locator("[data-internal-zone] details[data-fold] summary").click();
  await page.getByLabel(new RegExp(`^${copy.fields.city.label}`)).fill("Lyon");
  await expect(savedLine(page, "fr")).toBeVisible();
  await expect(page.getByText(copy.errors.identifierInText)).toBeVisible();

  // E03.1-T04 (RG111, C25): a save that fails is told with « Réessayer », the entry kept; « Réessayer » sends it at once
  // and the success after the failure is announced.
  await page.route("**/api/v1/me/creator-profile", (route) =>
    route.request().method() === "PATCH" ? route.abort() : route.fallback(),
  );
  await page
    .getByLabel(new RegExp(`^${copy.fields.legalFirstName.label}`))
    .fill("Camille");
  const failed = page.locator('[data-save-state="failed"]:visible');
  await expect(failed).toContainText(copy.save.retry);
  // RUF-fix-2 (J2): over a save that failed, « Enregistrer et reprendre plus tard » says nothing (C25 says the failure).
  await page.getByRole("button", { name: copy.wizard.leave }).click();
  await expect(failed).toContainText(copy.save.retry);
  await expect(page.getByText(copy.wizard.leaveNotice)).toHaveCount(0);
  await expect(announcer(page)).not.toHaveText(copy.wizard.leaveAnnounce);
  await page.unroute("**/api/v1/me/creator-profile");
  await failed.getByRole("button", { name: copy.page.retry }).click();
  await expect(savedLine(page, "fr")).toBeVisible();
  await expect(announcer(page)).toHaveText(copy.save.recovered);
  await expect(page.getByText(copy.wizard.leaveNotice)).toHaveCount(0);

  // E03.1-T03: « Enregistrer et reprendre plus tard » tells the draft is saved and stays on the step.
  await page.getByRole("button", { name: copy.wizard.leave }).click();
  await expect(page.getByText(copy.wizard.leaveNotice)).toBeVisible();
  await expect(announcer(page)).toHaveText(copy.wizard.leaveAnnounce);
  await expect(page).toHaveURL(new RegExp(`\\?step=1$`));

  // E03.1-T02: « Continuer » goes to step 2 in the address, the focus on its h2, the step announced.
  // RUF-fix-9: the last required field typed and « Continuer » clicked within the pause, its save slowed down: the step
  // changes once the save has its answer, so that the segment left is done as soon as step 2 is drawn (never a gap the
  // answer corrects later), with no step to complete, and step 2 is announced without a gap.
  await page.route("**/api/v1/me/creator-profile", async (route) => {
    if (route.request().method() === "PATCH") {
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
    await route.fallback();
  });
  await page
    .getByLabel(new RegExp(`^${copy.fields.headline.label}`))
    .fill("Cuisine végétale et voyages en famille");
  await page.getByRole("button", { name: copy.wizard.next }).click();
  await expect(stepHeading(page, "fr", 2)).toBeFocused();
  expect(await segment(page, 1).getAttribute("data-step-state")).toBe("done");
  expect(await page.locator("[data-to-complete]").count()).toBe(0);
  await page.unroute("**/api/v1/me/creator-profile");
  await expect(page).toHaveURL(new RegExp(`\\?step=2$`));
  await expect(announcer(page)).toHaveText(
    copy.wizard.announceStep
      .replace("{step, number}", "2")
      .replace("{total, number}", "5")
      .replace("{title}", copy.wizard.steps[2].title),
  );
  await expect(segment(page, 1)).toHaveAttribute("data-step-state", "done");
  await expect(
    page.getByText(copy.wizard.timeLeft.replace("{minutes, number}", "9")),
  ).toBeVisible();
  await page.setViewportSize({ width: 375, height: 900 });
  await expectStepTwo(page, "fr");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page
    .getByLabel(new RegExp(`^${copy.fields.primaryTopic.label}`))
    .selectOption({ label: COPY.fr.brand.reference.topic.food });
  await page
    .getByLabel(new RegExp(`^${copy.fields.publicationLanguages.label}`))
    .selectOption("fr");
  await expect(
    page.getByRole("button", {
      name: copy.field.remove.replace("{label}", "français"),
    }),
  ).toBeVisible();
  // E03.2-T01 (RG33, RG34): the main topic is not offered again; a tag removed is said; two tones at most.
  const secondary = page.getByLabel(
    new RegExp(`^${copy.fields.secondaryTopics.label}`),
  );
  await expect(secondary.locator('option[value="food"]')).toHaveCount(0);
  await secondary.selectOption("family");
  const family = COPY.fr.brand.reference.topic.family;
  await page
    .getByRole("button", {
      name: copy.field.remove.replace("{label}", family),
    })
    .click();
  await expect(
    page.getByText(copy.field.removed.replace("{label}", family)),
  ).toBeVisible();
  await expect(secondary).toBeFocused();
  await secondary.selectOption("family");
  const tones = page.getByRole("group", { name: copy.fields.tones.label });
  await tones.getByLabel(copy.reference.tone.inspiring).check();
  await tones.getByLabel(copy.reference.tone.family_friendly).check();
  await expect(tones.getByText(copy.field.limitReached)).toBeVisible();
  await expect(tones.getByLabel(copy.reference.tone.humorous)).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await page.getByLabel(copy.travel.international).check();
  await expect
    .poll(async () => await storedOf(accountId))
    .toMatchObject({
      headline: "Cuisine végétale et voyages en famille",
      topic: "food",
      languages: ["fr"],
      city: "Lyon",
      secondary: ["family"],
      tones: ["inspiring", "family_friendly"],
      travel: "international",
    });

  // After a reload of the bare address: the first step still incomplete is the networks'; steps 1 and 2 are done, and a
  // segment leads back to step 1 with its values (no anchor any more: the step is the address's).
  await open(page, PATHS.fr);
  await expect(page).toHaveURL(new RegExp(`\\?step=3$`));
  await expect(segment(page, 1)).toHaveAttribute("data-step-state", "done");
  await expect(segment(page, 2)).toHaveAttribute("data-step-state", "done");
  // RUF-fix-11: at 1 440 px that link is the column's (the segments hidden), its state the segment's, and its gesture
  // writes the history like a segment's: the step changes and nothing typed is lost.
  await expect(page.locator("[data-wizard] ol")).toBeHidden();
  await expect(columnSteps(page).getByRole("link").nth(0)).toHaveText(
    `1 · ${copy.wizard.steps[1].short}, Faite`,
  );
  await expect(columnSteps(page).getByRole("link").nth(2)).toHaveAttribute(
    "aria-current",
    "page",
  );
  await columnSteps(page).getByRole("link").nth(0).click();
  await expect(page).toHaveURL(new RegExp(`\\?step=1$`));
  await expect(stepHeading(page, "fr", 1)).toBeFocused();
  await expect(
    page.getByLabel(new RegExp(`^${copy.fields.headline.label}`)),
  ).toHaveValue("Cuisine végétale et voyages en famille");
  await expect(
    page.getByLabel(new RegExp(`^${copy.fields.city.label}`)),
  ).toHaveValue("Lyon");
  await expect(
    page.getByLabel(new RegExp(`^${copy.fields.legalFirstName.label}`)),
  ).toHaveValue("Camille");
  await segment(page, 3).click();
  await expect(stepHeading(page, "fr", 3)).toBeFocused();

  // Step 3 (CA10 to CA12, CA18). The first line is the main account; the three metrics come first and in order, the
  // secondary indicators after them (RG113). It starts empty and says so.
  await expect(page.getByText(copy.networks.empty)).toBeVisible();
  await page
    .getByLabel(new RegExp(`^${copy.networks.add.label}`))
    .selectOption({ label: COPY.fr.brand.reference.network.instagram });
  // RUR-T3 (D100, RG131, CA87, H4): the line added opens its page, the address names the network, the focus is on the
  // title, « Compte principal » is read, the way back is above the title.
  const instagram = page.locator('[data-network-line="instagram"]');
  const star = (line: Locator, key: "current" | "make", network: string) =>
    line.getByRole("button", {
      name: copy.networks.primary[key].replace("{network}", network),
    });
  const instagramName = COPY.fr.brand.reference.network.instagram;
  const tiktokName = COPY.fr.brand.reference.network.tiktok;
  await expect(page).toHaveURL(/\?step=3&network=instagram$/);
  await expect(
    page.getByRole("heading", { level: 2, name: instagramName, exact: true }),
  ).toBeFocused();
  await expect(page.locator("[data-network-back]")).toHaveText(
    copy.wizard.steps[3].title,
  );
  await expect(page.locator("[data-primary-mention]")).toHaveText(
    copy.networks.primary.label,
  );
  // RUF-fix-13: a line still to fill says « to complete », then the check left to ask (RUH line 12), never « not verified ».
  await expectPageStates(page, [
    copy.summary.incomplete,
    copy.networkCheck.toRequest,
  ]);
  const fieldNames = await instagram
    .locator("input")
    .evaluateAll((inputs) =>
      inputs.map((input) => (input as HTMLInputElement).name.slice(37)),
    );
  expect(fieldNames).toEqual([
    "handle",
    "profileUrl",
    "followers",
    "posts",
    "comments",
    "pseudonym",
    "reach",
    "engagement",
  ]);
  await expect(page.getByText(copy.priorityMetrics.explain)).toBeVisible();
  await expect(page.getByText(copy.posts30d.hint)).toBeVisible();
  await expect(page.getByText(copy.comments.hint)).toBeVisible();
  // The optional values wait in the fold of the line.
  await expect(page.getByText(copy.engagement.unverified)).toBeHidden();
  await instagram.locator("details[data-fold] summary").click();
  await expect(page.getByText(copy.engagement.unverified)).toBeVisible();
  const typeIn = (label: string, value: string) =>
    instagram.getByLabel(new RegExp(`^${label}`)).fill(value);
  const names = copy.networks.fields;

  // CA12: a link to another network is refused with its own message, and holds back no other field.
  await typeIn(names.handle.label, "camille_cuisine");
  await typeIn(names.profileUrl.label, "https://www.tiktok.com/@camille");
  await typeIn(names.followers.label, "47312");
  await typeIn(names.posts.label, "12");
  await typeIn(names.comments.label, "85");
  await expect(instagram.getByText(copy.issues.wrong_network)).toBeVisible();
  await expectPageStates(page, [
    copy.networks.state.wrongLink,
    copy.networkCheck.toRequest,
  ]);
  // H3: the title follows what is typed, as typed, and the address carries nothing of it (D60).
  await expect(
    page.getByRole("heading", {
      level: 2,
      name: copy.networks.page.title
        .replace("{network}", instagramName)
        .replace("{handle}", "camille_cuisine"),
    }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\?step=3&network=instagram$/);
  await expect
    .poll(async () => (await linesOf(accountId))[0])
    .toMatchObject({
      network: "instagram",
      handle: "camille_cuisine",
      followers: 47312,
      posts: 12,
      comments: 85,
      primary: true,
      dated: false,
    });
  await typeIn(names.profileUrl.label, "https://www.instagram.com/camille");

  // CA18: figures typed alone keep no date; the message asks for the confirmation, source said.
  const source = copy.figures.source.declared;
  await expect(
    instagram.getByText(copy.figures.undated.replace("{source}", source)),
  ).toBeVisible();
  await expect(instagram.getByText(copy.figures.confirmAll)).toBeVisible();
  await expect(instagram.getByText(copy.issues.wrong_network)).toHaveCount(0);
  await instagram.getByRole("button", { name: copy.figures.confirm }).click();
  await expect(instagram.getByText(copy.figures.confirmAll)).toHaveCount(0);
  await expect(
    instagram.getByText(
      new RegExp(
        `^${copy.figures.dated.replace("{source}", source).split("{")[0]}`,
      ),
    ),
  ).toBeVisible();
  await expect
    .poll(async () => (await linesOf(accountId))[0]?.dated)
    .toBe(true);
  await expectPageStates(page, [
    copy.summary.complete,
    copy.networkCheck.toRequest,
  ]);
  await expect(announcer(page)).toHaveText(
    copy.networks.state.completed.replace("{network}", instagramName),
  );

  // The bands the brands will see, derived by the system from the exact figures (RG22, RG114, RG115), under each of the
  // three metrics (L2DU-7).
  await expect(instagram.locator("[data-band-of=followers]")).toContainText(
    copy.reference.audience_band.micro,
  );
  await expect(instagram.locator("[data-band-of=posts]")).toContainText(
    copy.reference.publication_frequency.several_per_week,
  );
  await expect(instagram.locator("[data-band-of=comments]")).toContainText(
    copy.reference.comment_band["50_199"],
  );
  await expect(
    instagram.getByText(copy.reference.audience_band.micro),
  ).toBeVisible();
  await expect(
    instagram.getByText(copy.reference.publication_frequency.several_per_week),
  ).toBeVisible();
  await expect(
    instagram.getByText(copy.reference.comment_band["50_199"]),
  ).toBeVisible();
  await expect
    .poll(async () => (await linesOf(accountId))[0]?.url)
    .toBe("https://www.instagram.com/camille");
  // RUBS-5: the link typed is a value of its field, never a link of the page.
  await expect(page.locator('main a[href^="http"]')).toHaveCount(0);
  await expectNoAxeViolation(page, "my creator profile, step 3, fr, 1440", {
    wcag22: true,
  });
  await page.setViewportSize({ width: 375, height: 900 });
  await expectNoAxeViolation(page, "my creator profile, step 3, fr, 375", {
    wcag22: true,
  });
  await page.setViewportSize({ width: 1440, height: 900 });

  // Step 4 (CA26 to CA28): every label is about the audience; 140 in a dimension is refused and told, nothing of the
  // audience is saved meanwhile; 70 is accepted and the 30 left read "others", which the API says and the screen never
  // completes. The networks are done: step 3 reads « faite » from step 4.
  await page.getByRole("button", { name: copy.wizard.next }).click();
  await expect(stepHeading(page, "fr", 4)).toBeFocused();
  await expect(page).toHaveURL(/\?step=4$/);
  await expect(segment(page, 3)).toHaveAttribute("data-step-state", "done");
  const aud = copy.audience;
  const audience = page.locator('[data-audience-line="instagram"]');
  const share = (label: string) => audience.getByLabel(label);
  // Replaced assertion (E03.4-S01, cause D107): the choice of one network among the lines gave way to the LIST of the
  // lines (RG140 to RG142): a row per line, its state in words, « Compte principal » said, the star a mark and never a
  // control; no field in the list; the row leads to the page of its network, its title focused (RG146).
  const audienceRow = (code: string) =>
    page.locator(`li[data-audience-row="${code}"]`);
  const instagramAudience = audienceRow("instagram");
  const openAudience = instagramAudience.getByRole("link", {
    name: aud.row.open.replace("{network}", instagramName),
  });
  await expectHead(instagramAudience, [
    copy.summary.incomplete,
    copy.networks.primary.label,
  ]);
  await expect(instagramAudience.getByRole("button")).toHaveCount(0);
  await expect(instagramAudience.locator("[data-star-mark] svg")).toHaveCount(
    1,
  );
  await expect(openAudience).toHaveAttribute(
    "href",
    /\?step=4&network=instagram$/,
  );
  await expect(
    page.locator('[data-section="audience"] :is(input, select)'),
  ).toHaveCount(0);
  await expectNoAxeAtWidths(page, "my creator profile, step 4 list, fr");
  await openAudience.click();
  await expect(page).toHaveURL(/\?step=4&network=instagram$/);
  const audienceTitle = page.getByRole("heading", {
    level: 2,
    name: /^Instagram · camille_cuisine$/,
  });
  await expect(audienceTitle).toBeFocused();
  await expectPageStates(page, [copy.summary.incomplete]);
  await expect(page.locator("[data-primary-mention]")).toHaveText(
    copy.networks.primary.label,
  );
  await expect(page.getByText(aud.intro)).toBeVisible();

  // E03-Q4: the shares are described by the label of the step, which wraps and never shrinks to its icon; the list of
  // countries by its own, since a country is seen by every brand. The short labels keep the whole ones as names.
  await expect(share(aud.countries.mainShare)).toHaveAccessibleDescription(
    new RegExp(copy.layer.revealed.replace(".", "\\.")),
  );
  await expect(share(aud.countries.main)).toHaveAccessibleDescription(
    new RegExp(copy.layer.public.replace(".", "\\.")),
  );
  await expect(audience.getByText(aud.countries.mainShareShort)).toBeVisible();
  await expect(audience.locator("[data-total=countries]")).toHaveText(
    aud.total.replace("{sum, number}", "0"),
  );
  await expect(audience.locator("[data-remainder]")).toHaveCount(0);

  await share(aud.countries.main).selectOption("FR");
  await share(aud.countries.mainShare).fill("72");
  await share(aud.ages.band["18_24"]).fill("60");
  await share(aud.ages.band["25_34"]).fill("80");
  await expect(
    audience.getByText(copy.issues.sum_exceeds_100.replace("{sum}", "140")),
  ).toBeVisible();
  await expect(audience.locator("[data-total=ages]")).toHaveText(
    aud.total.replace("{sum, number}", "140"),
  );
  await expect(audience.locator("[data-remainder=ages]")).toHaveCount(0);
  await expect(share(aud.ages.band["25_34"])).toHaveAccessibleDescription(
    new RegExp(
      copy.issues.sum_exceeds_100.split(".")[0]!.replace("{sum}", "140"),
    ),
  );
  expect((await audienceOf(accountId)).main).toBeNull();
  await share(aud.ages.band["25_34"]).fill("10");

  // L2DU-5: each other country is numbered, the focus follows the row added then the row removed.
  const addCountry = audience.getByRole("button", {
    name: aud.countries.add,
  });
  await addCountry.click();
  await expect(
    audience.getByLabel(aud.countries.other.replace("{index}", "1")),
  ).toBeFocused();
  await audience
    .getByRole("button", {
      name: aud.countries.removeOther.replace("{index}", "1"),
    })
    .click();
  await expect(addCountry).toBeFocused();
  await expect
    .poll(async () => await audienceOf(accountId))
    .toEqual({ main: "FR", share: 72, ages: { "18_24": 60, "25_34": 10 } });
  await expect(
    audience.getByText(aud.remainder.replace("{share, number}", "28")),
  ).toBeVisible();
  await expect(
    audience.getByText(aud.remainder.replace("{share, number}", "30")),
  ).toBeVisible();
  await expect(audience.locator("[data-total=ages]")).toHaveText(
    aud.total.replace("{sum, number}", "70"),
  );
  await expectPageStates(page, [copy.summary.complete]);
  await expectNoAxeAtWidths(page, "my creator profile, step 4, fr");

  // RG147: back to the list by the link, by the step of the column and by the button of the browser, the focus on the
  // row of the network left; « Précédent » of the wizard leads to step 3, without a network.
  await page.locator("[data-network-back]").click();
  await expect(page).toHaveURL(/\?step=4$/);
  await expect(openAudience).toBeFocused();
  await expectHead(instagramAudience, [
    copy.summary.complete,
    copy.networks.primary.label,
  ]);
  await openAudience.click();
  await expect(audienceTitle).toBeFocused();
  await columnSteps(page).getByRole("link").nth(3).click();
  await expect(page).toHaveURL(/\?step=4$/);
  await expect(openAudience).toBeFocused();
  await page.goBack();
  await expect(audienceTitle).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\?step=4$/);
  await expect(openAudience).toBeFocused();
  await openAudience.click();
  await page.getByRole("button", { name: copy.wizard.previous }).click();
  await expect(page).toHaveURL(/\?step=3$/);
  await expect(stepHeading(page, "fr", 3)).toBeFocused();
  // RG144, RG147: a reload shows the page again, no focus taken at the arrival; an unknown code is the list.
  await open(page, `${stepPath("fr", 4)}&network=instagram`);
  await expect(audienceTitle).toBeVisible();
  await expect(audienceTitle).not.toBeFocused();
  await expect(page).toHaveURL(/\?step=4&network=instagram$/);
  await open(page, `${stepPath("fr", 4)}&network=instagram-2`);
  await expect(stepHeading(page, "fr", 4)).toBeVisible();
  await expect(page).toHaveURL(/\?step=4$/);
  await expect(page.locator("[data-network-back]")).toHaveCount(0);

  // Step 5: no tariff, costs said to be negotiated; a usage right is in one list only (RG73). The one file picker of
  // the wizard is the portfolio's (visuals of the work, never a photo of the creator).
  await page.getByRole("button", { name: copy.wizard.next }).click();
  await expect(stepHeading(page, "fr", 5)).toBeFocused();
  await expect(
    page.getByRole("button", { name: copy.wizard.toReview }),
  ).toBeVisible();
  await expect(page.locator("input[type=file]")).toHaveCount(1);
  await expect(
    page.locator("[data-section=portfolio] input[type=file]"),
  ).toHaveCount(1);
  await expect(
    page
      .locator("[data-section=offer]")
      .getByLabel(/\b(avatar|age|gender|âge|genre)\b/i),
  ).toHaveCount(0);
  const offer = page.locator('[data-section="offer"]');
  const group = (name: string) => offer.getByRole("group", { name });
  const reference = COPY.fr.brand.reference;
  await expect(offer.getByText(copy.offer.negotiation)).toBeVisible();
  await offer.getByLabel(reference.format.instagram_reel).check();
  await offer.getByLabel(reference.format.ugc_video).check();
  // Replaced assertions (E03.5-S05, F0 Q4): the rights wait in the fold of step 5, one line each with three choices
  // (« Non proposé », « Inclus », « En option »); a right is offered one way only (RG73), whatever was chosen before.
  await offer.locator('details[data-disclosure="optional"] > summary').click();
  const right = (code: keyof typeof copy.offer.rights.names) =>
    offer.getByRole("group", { name: copy.offer.rights.names[code] });
  await right("organic_repost")
    .getByLabel(copy.offer.rights.choice.included)
    .check();
  await right("media_buy")
    .getByLabel(copy.offer.rights.choice.optional)
    .check();
  await right("media_buy")
    .getByLabel(copy.offer.rights.choice.included)
    .check();
  await expect(
    right("media_buy").getByLabel(copy.offer.rights.choice.optional),
  ).not.toBeChecked();
  // Replaced assertion: the delivery time is a list (E03.5-S06).
  await offer.getByLabel(copy.fields.deliveryLead.label).selectOption("7_14d");
  await offer
    .getByRole("radiogroup", { name: copy.fields.acceptsNonMonetary.label })
    .getByLabel(copy.field.yes)
    .check();
  // Replaced assertion: the availability is said short on the step (`offer.availabilityShort`).
  await offer.getByLabel(copy.offer.availabilityShort.lt_2w).check();
  // L2DU-4: the formats of the networks without a line are folded, the refused sectors too, each fold saying how many
  // boxes are checked.
  await expect(
    offer.getByText(copy.offer.otherNetworks.split("(")[0]!.trim(), {
      exact: false,
    }),
  ).toContainText("(");
  const sectors = group(copy.fields.refusedSectors.label);
  await expect(sectors.getByLabel(reference.sector.gambling)).toBeHidden();
  await sectors.getByText(copy.offer.sectorsFold.split("(")[0]!.trim()).click();
  await sectors.getByLabel(reference.sector.gambling).check();
  await expect(
    sectors.getByText(copy.offer.sectorsFold.split("(")[0]!.trim()),
  ).toContainText("1 choix");
  await expect
    .poll(async () => await offerOf(accountId))
    .toEqual({
      formats: ["instagram_reel", "ugc_video"],
      rights: { organic_repost: "included", media_buy: "included" },
      availability: "lt_2w",
      declared: true,
      nonMonetary: true,
      sectors: ["gambling"],
    });
  await expect(
    offer.getByText(copy.offer.availabilityDeclared.split("{")[0]!.trim()),
  ).toBeVisible();
  // The four first steps are done; step 5 still waits for its three visuals (07 RG77).
  for (const step of [1, 2, 3, 4]) {
    await expect(segment(page, step)).toHaveAttribute(
      "data-step-state",
      "done",
    );
  }

  // D78, D48: not one amount, tariff, net or currency on the screen, nor an attribute of the old mock-up.
  expect(await page.locator("main").innerText()).not.toMatch(
    /\b(tarifs?|prix|montants?|net)\b|[€$£]/i,
  );
  await expect(
    page.locator("[data-net-creator], [data-advertiser-share]"),
  ).toHaveCount(0);
  await expectNoAxeAtWidths(page, "my creator profile, step 5, fr");

  // RUR-T1, RUR-T2 (D100, RG120 to RG123, RG129; CA75, CA76, CA78 to CA79, CA84): step 3 again is the LIST. The line is
  // complete, so nothing opens by itself: a row per network, its mark, its name, its handle in plain text, its state in
  // words, the star of the main account; no field to type in the list; a click on the row, the star apart, leads to the
  // page of the network and a click on the star never changes the address.
  await segment(page, 3).click();
  await expect(stepHeading(page, "fr", 3)).toBeFocused();
  await expect(page).toHaveURL(/\?step=3$/);
  const row = (code: string) => page.locator(`li[data-network-line="${code}"]`);
  const instagramRow = row("instagram");
  await expect(page.locator("[data-network-line] input")).toHaveCount(0);
  await expect(instagramRow.locator("[data-network-handle]")).toHaveText(
    "camille_cuisine",
  );
  await expect(instagramRow.locator("a[href^='http']")).toHaveCount(0);
  await expectHead(instagramRow, [
    copy.summary.complete,
    copy.networkCheck.toRequest,
  ]);
  await expect(star(instagramRow, "current", instagramName)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    instagramRow.getByRole("link", {
      name: copy.networks.row.open.replace("{network}", instagramName),
    }),
  ).toHaveAttribute("href", /\?step=3&network=instagram$/);
  await expect(page.getByText(copy.networks.intro)).toBeVisible();
  await expect(page.locator("[data-primary-legend]")).toBeVisible();
  await expect(
    page.getByLabel(new RegExp(`^${copy.networks.add.label}`)),
  ).toBeVisible();
  await expectNoAxeAtWidths(page, "my creator profile, step 3 list, fr");
  // The row of the head leads, wherever it is touched but on the star, and the page comes with its title focused.
  const toldAtArrival = (await announcer(page).textContent()) ?? "";
  const box = await instagramRow.boundingBox();
  await instagramRow.click({
    position: { x: box!.width / 2, y: box!.height / 2 },
  });
  await expect(page).toHaveURL(/\?step=3&network=instagram$/);
  await expect(
    page.getByRole("heading", {
      level: 2,
      name: /^Instagram · camille_cuisine$/,
    }),
  ).toBeFocused();
  // No announcement of a step, and the column keeps its three levels: step 3 alone is current (RG128).
  expect(["", toldAtArrival]).toContain(
    (await announcer(page).textContent()) ?? "",
  );
  await expect(columnSteps(page).locator("[aria-current]")).toHaveCount(1);
  await expect(columnSteps(page).locator("[aria-current]")).toHaveAttribute(
    "href",
    stepPath("fr", 3),
  );
  await page.locator("[data-network-back]").click();
  await expect(page).toHaveURL(/\?step=3$/);
  await expect(
    instagramRow.getByRole("link", { name: /Instagram/ }),
  ).toBeFocused();
  await page.goBack();
  await expect(page).toHaveURL(/\?step=3&network=instagram$/);
  await page.goForward();
  await expect(page).toHaveURL(/\?step=3$/);

  // CA87: choosing a network then « Ajouter » opens its page, « À compléter », the focus on its title.
  await page
    .getByLabel(new RegExp(`^${copy.networks.add.label}`))
    .selectOption({ label: tiktokName });
  const tiktok = page.locator('div[data-network-line="tiktok"]');
  await expect(page).toHaveURL(/\?step=3&network=tiktok$/);
  await expect(
    page.getByRole("heading", { level: 2, name: tiktokName, exact: true }),
  ).toBeFocused();
  await expectPageStates(page, [
    copy.summary.incomplete,
    copy.networkCheck.toRequest,
  ]);
  // The page of a line that is not the main account says nothing of the star (Q4), and carries no stars to touch.
  await expect(page.locator("[data-primary-mention]")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /Compte principal|compte principal/ }),
  ).toHaveCount(0);
  // RG130 (RUR-T4): back at once, before the pause is over, the entry is sent at the departure and the row says it.
  await Promise.all([
    page.waitForRequest(
      (request) =>
        request.method() === "PATCH" && request.url().includes("/networks/"),
      { timeout: BEFORE_THE_PAUSE_MS },
    ),
    (async () => {
      await tiktok
        .getByLabel(new RegExp(`^${names.handle.label}`))
        .fill("camille_tiktok");
      await page.locator("[data-network-back]").click();
    })(),
  ]);
  await expect(page).toHaveURL(/\?step=3$/);
  await expect(row("tiktok").locator("[data-network-handle]")).toHaveText(
    "camille_tiktok",
  );
  await expect
    .poll(async () => (await linesOf(accountId)).map((l) => l.handle))
    .toEqual(["camille_cuisine", "camille_tiktok"]);

  // CA11 and CA79: the star of a second line takes the main account from the first from the list, said once; touching
  // the main account's star says it already is; the address does not change.
  const tiktokRow = row("tiktok");
  await expect(star(tiktokRow, "make", tiktokName)).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await star(tiktokRow, "make", tiktokName).click();
  await expect(announcer(page)).toHaveText(
    copy.networks.primary.moved
      .replace("{to}", tiktokName)
      .replace("{from}", instagramName),
  );
  await expect(page).toHaveURL(/\?step=3$/);
  await expect(star(tiktokRow, "current", tiktokName)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(star(instagramRow, "make", instagramName)).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await star(tiktokRow, "current", tiktokName).click();
  await expect(announcer(page)).toHaveText(
    copy.networks.primary.already.replace("{network}", tiktokName),
  );
  await expect
    .poll(async () => (await linesOf(accountId)).map((l) => l.primary))
    .toEqual([false, true]);
  // What was typed on a page is still there when it is reopened (the draft and the base).
  await tiktokRow.getByRole("link", { name: /TikTok/ }).click();
  await expect(
    tiktok.getByLabel(new RegExp(`^${names.handle.label}`)),
  ).toHaveValue("camille_tiktok");
  await expect(page.locator("[data-primary-mention]")).toHaveText(
    copy.networks.primary.label,
  );
  await page.locator("[data-network-back]").click();

  // RUR-T3 (RG132, CA89, L2DU-10): a removal is asked on the page, before the call: "Garder" has the focus, gives the
  // removal up and the focus goes back to "Retirer"; confirmed, it is said, the address is REPLACED by the list's and the
  // focus goes to the row that took its place.
  await instagramRow.getByRole("link", { name: /Instagram/ }).click();
  await expect(page).toHaveURL(/\?step=3&network=instagram$/);
  const removeOf = (network: string) =>
    instagram.getByRole("button", {
      name: copy.networks.removeNamed.replace("{network}", network),
    });
  const keep = instagram.getByRole("button", {
    name: copy.networks.removeKeepNamed.replace("{network}", instagramName),
  });
  await removeOf(instagramName).click();
  await expect(
    instagram.getByText(
      copy.networks.removeConfirm.replace("{network}", instagramName),
    ),
  ).toBeVisible();
  await expect(keep).toBeFocused();
  await keep.click();
  await expect(removeOf(instagramName)).toBeFocused();
  await expect(page).toHaveURL(/\?step=3&network=instagram$/);
  await removeOf(instagramName).click();
  await instagram
    .getByRole("button", {
      name: copy.networks.removeNow.replace("{network}", instagramName),
    })
    .click();
  await expect(page).toHaveURL(/\?step=3$/);
  await expect(page.locator("li[data-network-line]")).toHaveCount(1);
  await expect(announcer(page)).toHaveText(
    copy.networks.removed.replace("{network}", instagramName),
  );
  await expect(
    row("tiktok").getByRole("link", { name: /TikTok/ }),
  ).toBeFocused();
  // The button of the browser never leads to the page of a network that is gone: it is the list that was before.
  await page.goBack();
  await expect(page.locator("[data-network-back]")).toHaveCount(0);

  // RUR-T2 (RG125, CA90): a code that the draft does not know, a code badly formed and a network param on another step
  // are never errors: the list (or the step) is shown and the address rewritten, with no message.
  for (const unknown of [
    "snapchat",
    "Instagram",
    "tiktok-1",
    "tiktok-2",
    "inconnu",
  ]) {
    await open(page, `${stepPath("fr", 3)}&network=${unknown}`);
    await expect(stepHeading(page, "fr", 3)).toBeVisible();
    await expect(page).toHaveURL(/\?step=3$/);
    await expect(page.locator("[data-network-back]")).toHaveCount(0);
    // no message of error (the empty alert is the route announcer of Next)
    await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(
      0,
    );
  }
  await open(page, `${stepPath("fr", 2)}&network=tiktok`);
  await expect(page).toHaveURL(/\?step=2$/);
  await expect(stepHeading(page, "fr", 2)).toBeVisible();
  // The page of a network is reloaded as it was: the address carries the network (RG124).
  await open(page, `${stepPath("fr", 3)}&network=tiktok`);
  await expect(
    page.getByRole("heading", { level: 2, name: /^TikTok · camille_tiktok$/ }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\?step=3&network=tiktok$/);
  await expectNoAxeAtWidths(page, "my creator profile, step 3 page, fr");

  // D107 (RG141, RG143): a second account of a network has its own row and its own page at step 4, `tiktok-2`; its
  // audience, optional, is « Non renseignée », never « À compléter » as the main account's.
  await withSql((sql) =>
    seedNetworkLine(sql, accountId, "tiktok", "camille_tt"),
  );
  await open(page, stepPath("fr", 4));
  await expectHead(audienceRow("tiktok").first(), [
    copy.summary.incomplete,
    copy.networks.primary.label,
  ]);
  await expectHead(audienceRow("tiktok").nth(1), [aud.state.empty]);
  await expect(audienceRow("tiktok").nth(1).getByRole("link")).toHaveAttribute(
    "href",
    /\?step=4&network=tiktok-2$/,
  );
  await audienceRow("tiktok").nth(1).getByRole("link").click();
  await expect(
    page.getByRole("heading", { level: 2, name: /^TikTok · camille_tt$/ }),
  ).toBeFocused();
  await expectPageStates(page, [aud.state.empty]);
  await expect(page.locator("[data-primary-mention]")).toHaveCount(0);

  // RG150: a missing audience of the main account leads from the review to the page of the main account at step 4, the
  // entry replaced, the focus on the field.
  await open(page, `${PATHS.fr}?step=verifier`);
  await page
    .locator("[data-publish-missing]")
    .getByRole("link", { name: new RegExp(copy.required.mainAudienceCountry) })
    .click();
  await expect(page).toHaveURL(/\?step=4&network=tiktok$/);
  await expect(
    page
      .locator('[data-audience-line="tiktok"]')
      .getByLabel(aud.countries.main),
  ).toBeFocused();
});

test("a published creator come from « Mes réseaux » : back there from a network page, the origin kept on its step alone (07 RG152, RG153, CA101, CA102)", async ({
  page,
}) => {
  const copy = COPY.fr.own;
  const { accountId } = await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  const setStatus = (status: "published" | "suspended") =>
    withSql(
      (sql) =>
        sql`update profiles.creator_public_profiles
               set status = ${status}, published_at = now()
             where account_id = ${accountId}`,
    );
  await withSql((sql) =>
    seedNetworkLine(sql, accountId, "instagram", "camille_cuisine"),
  );
  // A draft (moment 1): the top link alone changes, and « Continuer » changes step, which drops the origin.
  await open(page, `${stepPath("fr", 3)}&from=networks`);
  await expect(page.locator("[data-back-networks]")).toBeVisible();
  await page.getByRole("button", { name: copy.wizard.next }).click();
  await expect(page).toHaveURL(/\?step=4$/);
  await expect(page.locator("[data-back-networks]")).toHaveCount(0);

  await setStatus("published");
  const origin = /\?step=3&network=instagram&from=networks$/;
  const address = `${stepPath("fr", 3)}&network=instagram&from=networks`;
  const topLink = page.locator("[data-back-networks]");
  const footer = page.getByRole("button", {
    name: frVerification.hub.return,
  });
  const section = page.locator("#reseau-instagram");

  // The top link, at both widths, in place of « Mon profil »; a reload keeps the origin.
  await open(page, address);
  await expect(topLink).toHaveText(frAccount.nav.accountVerifications);
  await expect(page.locator("[data-back-profile]")).toHaveCount(0);
  await page.reload();
  await expect(page).toHaveURL(origin);
  await expect(topLink).toBeVisible();
  await topLink.click();
  await expect(page).toHaveURL(/\/fr\/compte\/verifications#reseau-instagram$/);
  await expect(section).toBeFocused();

  // The footer, from the page; the list and back keep the origin.
  await open(page, address);
  await page.locator("[data-network-back]").click();
  await expect(page).toHaveURL(/\?step=3&from=networks$/);
  await page
    .getByRole("link", { name: /Instagram/ })
    .first()
    .click();
  await expect(page).toHaveURL(origin);
  await footer.click();
  await expect(page).toHaveURL(/\/fr\/compte\/verifications#reseau-instagram$/);
  await expect(section).toBeFocused();

  // Another step drops it (the column), an unknown word too; « Ajouter un réseau » focuses the field that adds.
  await open(page, address);
  await columnSteps(page).getByRole("link").nth(3).click();
  await expect(page).toHaveURL(/\?step=4$/);
  await expect(topLink).toHaveCount(0);
  await open(page, `${stepPath("fr", 3)}&from=x`);
  await expect(page).toHaveURL(/\?step=3$/);
  await open(page, `${stepPath("fr", 3)}&from=networks`);
  await expect(
    page.getByLabel(new RegExp(`^${copy.networks.add.label}`)),
  ).toBeFocused();

  // A frozen profile: « Mon profil », nothing of the origin left.
  await setStatus("suspended");
  await open(page, address);
  await expect(page).toHaveURL(new RegExp(`${PATHS.fr}$`));
  await expect(topLink).toHaveCount(0);
});

test("a creator in English: step 1 at 375 then 1 440 px, a step left with gaps, then steps 3 to 5, no French left (07 RG112; RUF-AX)", async ({
  page,
}) => {
  const copy = COPY.en.own;
  const { accountId } = await seedMember(page, {
    role: "creator",
    language: "en",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  const { alias } = await storedOf(accountId);
  await page.setViewportSize({ width: 375, height: 900 });
  await open(page, stepPath("en", 1));
  await expectStepOne(page, "en", alias, 375);
  // E03.1-CA07: the foot clear of the bar and of the focused field (fix-1; the gesture zone emulated where Chromium can).
  expect(await expectFootClearOfBar(page)).toBe(true);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expectStepOne(page, "en", alias, 1440);
  const shown: string[] = [await page.locator("main").innerText()];

  // E03.1-T02: « Continue » never blocks; leaving a step with gaps says how many are left, then the step; the step
  // left is then a gap, written in the meta (F0 Q6), never by the colour alone.
  await page.getByRole("button", { name: copy.wizard.next }).click();
  await expect(stepHeading(page, "en", 2)).toBeFocused();
  // « 2 essential details are still missing on this step: you can come back to it. Step 2 of 5: Your editorial line. »
  await expect(announcer(page)).toHaveText(
    `2 essential details are still missing on this step: you can come back to it. ${copy.wizard.announceStep
      .replace("{step, number}", "2")
      .replace("{total, number}", "5")
      .replace("{title}", copy.wizard.steps[2].title)}`,
  );
  await expect(segments(page, "en").first()).toHaveAttribute(
    "data-step-state",
    "gap",
  );
  await expect(page.locator("[data-to-complete]")).toHaveText(
    "1 step to complete",
  );
  await expectStepTwo(page, "en");
  shown.push(await page.locator("main").innerText());
  await page.getByRole("button", { name: copy.wizard.previous }).click();
  await expect(stepHeading(page, "en", 1)).toBeFocused();

  // RUFT-5: typed, then « Continue » at once: the save leaves before its pause (600 ms) is over and the value is in the
  // database; the history then keeps the steps and what was typed: back to step 1 with the value, forward to step 2.
  const headline = page.getByLabel(
    new RegExp(`^${copy.fields.headline.label}`),
  );
  await Promise.all([
    page.waitForRequest(
      (request) =>
        request.method() === "PATCH" &&
        request.url().endsWith("/creator-profile"),
      { timeout: BEFORE_THE_PAUSE_MS },
    ),
    (async () => {
      await headline.fill(TYPED_HEADLINE);
      await page.getByRole("button", { name: copy.wizard.next }).click();
    })(),
  ]);
  await expect(page).toHaveURL(/\?step=2$/);
  await expect
    .poll(async () => (await storedOf(accountId)).headline)
    .toBe(TYPED_HEADLINE);
  await page.goBack();
  await expect(page).toHaveURL(/\?step=1$/);
  await expect(headline).toHaveValue(TYPED_HEADLINE);
  await page.goForward();
  await expect(page).toHaveURL(/\?step=2$/);
  await expect(stepHeading(page, "en", 2)).toBeVisible();

  // Step 3 in English (a line seeded with figures dated 100 days ago, none of it typed): the source and the date of the
  // figures (RG49), the past 90 days said and nothing hidden (RG50), the bands in English.
  await seedYoutubeLine(accountId);
  await open(page, stepPath("en", 3));
  // Figures past their 90 days are said on the row of the list, in words (RUR CA77).
  const youtubeRow = page.locator('li[data-network-line="youtube"]');
  await expectHead(youtubeRow, [
    new RegExp(`^${copy.networks.state.stale.split("{")[0]!.trim()}`),
    copy.networkCheck.toRequest,
  ]);
  await expect(
    page.getByLabel(new RegExp(`^${copy.networks.add.label}`)),
  ).toBeVisible();
  await expectNoAxeAtWidths(page, "my creator profile, step 3 list, en");
  shown.push(await page.locator("main").innerText());
  await youtubeRow
    .getByRole("link", {
      name: copy.networks.row.open.replace(
        "{network}",
        COPY.en.brand.reference.network.youtube,
      ),
    })
    .click();
  await expect(page).toHaveURL(/\?step=3&network=youtube$/);
  const youtube = page.locator('div[data-network-line="youtube"]');
  await expect(
    youtube.getByText(copy.reference.audience_band.nano),
  ).toBeVisible();
  await expect(
    youtube.getByText(copy.reference.publication_frequency.daily),
  ).toBeVisible();
  await expect(
    youtube.getByText(copy.reference.comment_band["0_9"]),
  ).toBeVisible();
  await expect(
    youtube.getByText(
      new RegExp(
        `^${copy.figures.dated.replace("{source}", copy.figures.source.declared).split("{")[0]}`,
      ),
    ),
  ).toBeVisible();
  await expect(
    page.getByText(copy.figures.stale.split("{")[0]!.trim()),
  ).toBeVisible();
  await expect(
    youtube.getByRole("button", { name: copy.figures.confirm }),
  ).toBeVisible();
  await page.setViewportSize({ width: 375, height: 900 });
  await expectNoAxeViolation(page, "my creator profile, step 3, en, 375", {
    wcag22: true,
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await expectNoAxeViolation(page, "my creator profile, step 3, en, 1440", {
    wcag22: true,
  });
  shown.push(await page.locator("main").innerText());
  // RUFS-1: no link of the step leads to an address typed.
  await expectNoTypedLink(page);

  // Steps 4 and 5 in English: the audience labels about the audience, the offer without a tariff; step 4 is a list, its
  // row leading to the page of the network (D107).
  await page.getByRole("button", { name: copy.wizard.next }).click();
  await page
    .getByRole("link", {
      name: copy.audience.row.open.replace(
        "{network}",
        COPY.en.brand.reference.network.youtube,
      ),
    })
    .click();
  await expect(page).toHaveURL(/\?step=4&network=youtube$/);
  const audienceLine = page.locator('[data-audience-line="youtube"]');
  await expect(
    audienceLine.getByLabel(copy.audience.ages.band["25_34"]),
  ).toBeVisible();
  await expect(
    audienceLine.getByLabel(copy.audience.genders.share.female),
  ).toBeVisible();
  await expect(
    audienceLine.getByText(copy.audience.ages.short["25_34"]),
  ).toBeVisible();
  // The step in, its fade over (120 ms): measured mid-fade, its layer label read a contrast no member sees.
  await settled(page.locator("[data-wizard] > section"));
  await expectNoAxeAtWidths(page, "my creator profile, step 4, en");
  await expect(page.getByText(copy.audience.intro)).toBeVisible();
  shown.push(await page.locator("main").innerText());
  await page.getByRole("button", { name: copy.wizard.next }).click();
  const offer = page.locator('[data-section="offer"]');
  await expect(offer.getByText(copy.offer.negotiation)).toBeVisible();
  // L2DU-4: the formats of the YouTube line come first, the other networks wait in a fold.
  await expect(
    offer.getByLabel(COPY.en.brand.reference.format.youtube_video),
  ).toBeVisible();
  await expect(
    offer.getByLabel(COPY.en.brand.reference.format.tiktok_video),
  ).toBeHidden();
  await offer.getByText(copy.offer.otherNetworks.split("(")[0]!.trim()).click();
  await expect(
    offer.getByLabel(COPY.en.brand.reference.format.tiktok_video),
  ).toBeVisible();
  await expect(
    offer.getByRole("radiogroup", { name: copy.fields.availability.label }),
  ).toBeVisible();
  await expectNoAxeAtWidths(page, "my creator profile, step 5, en");
  shown.push(await page.locator("main").innerText());

  // RUFT-4: not an amount, tariff, price or currency among the texts of the steps in English either (D48, D78).
  expect(shown.join("\n"), "the steps, en: no amount").not.toMatch(NO_AMOUNT);
  // Not a word of French among the texts of the steps.
  const all = shown.join("\n").toLowerCase();
  for (const text of [
    frCreatorProfile.page.title,
    frCreatorProfile.wizard.steps[1].title,
    frCreatorProfile.wizard.next,
    frCreatorProfile.layer.public,
    frCreatorProfile.layer.internal,
    frCreatorProfile.wizard.steps[2].title,
    frCreatorProfile.fields.travelScope.label,
    frCreatorProfile.fields.accountLanguage.label,
    frCreatorProfile.alias.forLife,
    frCreatorProfile.wizard.review.title,
    frCreatorProfile.save.idle,
    frCreatorProfile.fields.headline.label,
    frCreatorProfile.networks.primary.label,
    frCreatorProfile.figures.confirm,
    frCreatorProfile.networks.bands.seen,
    frCreatorProfile.offer.negotiation,
    frCreatorProfile.audience.intro,
    frCreatorProfile.fields.formats.label,
  ]) {
    expect(all, text).not.toContain(text.toLowerCase());
  }

  // RUFT-6 at 375 px: « Continue » (a step changed, its save awaited) and « ‹ My account » clicked in the same task: the
  // way out wins, the address left is the account's, never the step's (EC-RUF-07-6, `useLeavingPage`).
  await page.setViewportSize({ width: 375, height: 900 });
  await open(page, stepPath("en", 1));
  await expect(stepHeading(page, "en", 1)).toBeVisible();
  await clickTogether(
    page,
    page.getByRole("button", { name: copy.wizard.next }),
    page.getByRole("main").getByRole("link", {
      name: `${enAccount.hub.backPrefix} ${enAccount.hub.back}`,
      exact: true,
    }),
  );
  await expect(page).toHaveURL(/\/en\/account$/);
  await expect(title(page)).toHaveText(enAccount.hub.title);
  // RUFT-6 at 1 440 px: another entry of the column (« My details ») clicked right after a step of the column.
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, stepPath("en", 1));
  await expect(stepHeading(page, "en", 1)).toBeVisible();
  const column = page.getByRole("navigation");
  const details = column.getByRole("link", {
    name: enAccount.nav.accountDetails,
    exact: true,
  });
  const detailsPath = await details.getAttribute("href");
  expect(detailsPath).toMatch(/^\/en\/account\/[a-z-]+$/);
  await clickTogether(
    page,
    column
      .getByRole("list", { name: copy.wizard.stepsLabel })
      .getByRole("link")
      .nth(3),
    details,
  );
  await expect(page).toHaveURL(new RegExp(`${detailsPath}$`));
  // The same entry clicked right after « Continue » (its save awaited): the step is not written over the way out.
  await open(page, stepPath("en", 1));
  await expect(stepHeading(page, "en", 1)).toBeVisible();
  await clickTogether(
    page,
    page.getByRole("button", { name: copy.wizard.next }),
    details,
  );
  await expect(page).toHaveURL(new RegExp(`${detailsPath}$`));
});
