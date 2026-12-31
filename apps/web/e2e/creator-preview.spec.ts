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
import { addListedLine } from "./support/creator-search";
import { expect, open, test } from "./support/journey";
import { expectNoPrice } from "./support/no-price";
import { overflowsOf } from "./support/overflow";
import enCreatorProfile from "@/locales/en/creator-profile.json" with { type: "json" };
import enCreatorSearch from "@/locales/en/creator-search.json" with { type: "json" };
import frCreatorProfile from "@/locales/fr/creator-profile.json" with { type: "json" };
import frCreatorSearch from "@/locales/fr/creator-search.json" with { type: "json" };

const PATHS = {
  fr: { profile: "/fr/compte/profil" },
  en: { profile: "/en/account/profile" },
} as const;
const CAPTION = "Mon plat du jour";
/**
 * RUH-T2 (S2 §3, §4): the first publication, alone of its day, the last hour of a month in UTC (the first of the next
 * one in Paris): only its month may be read, never the day, never the month after.
 */
const PUBLISHED_AT = "2025-03-31T23:30:00Z";
const PUBLISHED_DAY = [
  "2025-03-31",
  "2025-04-01",
  "31 mars",
  "1 avril",
  "1er avril",
  "avril 2025",
  "March 31",
  "April 1",
  "April 2025",
];
/** The narrow telephones at which the tab « after » must hold (RULU-2; WCAG 1.4.10). */
const NARROW_WIDTHS = [320, 360, 375];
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
  await publishProfileAsAgent(accountId, agent.accountId, PUBLISHED_AT);
  // jalons/ruh R7a (recette 7): a visual added to the published profile waits for its review.
  await depositVisuals(page, 1);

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
  // Replaced assertion (jalons/ruh R1, recette constat 3): the alias is written under the title and beside the
  // pastille, and « Profil vérifié » is the name of the mark; the alias is read from the first.
  const aliases = card.getByText(/^Profil [0-9A-Z]+$/);
  await expect(aliases).toHaveCount(2);
  await expect(aliases.first()).toBeVisible();
  // D129 (1), tester review F5: the logos of the declared networks follow the alias under the title, a list named
  // once; beside the pastille they are repeated, hidden from the reading (as on the brand's record).
  const logos = card.getByRole("list", {
    name: frCreatorSearch.profile.networks,
  });
  await expect(logos).toHaveCount(1);
  await expect(logos.getByRole("listitem").first()).toBeVisible();
  await expect(
    card.locator('[data-network-logos="decorative"][aria-hidden="true"]'),
  ).toHaveCount(1);
  await expect(card.locator("[data-preview-mode=before]")).toHaveText(
    fr.preview.mode.before,
  );
  // D102 (founder, 2026-12-11), replaced by jalons/ruh R1 (recette constat 5: no date in a badge, the detail in a
  // tooltip): beside the alias, the icon « Profil vérifié » of the mockup, a button named so whose tooltip says the
  // dated badge of the main line (08 RG4); a tap opens it, Escape closes it, and it never hides an essential text.
  const alias = (await aliases.first().innerText()).split(" ")[1] ?? "";
  const verified = card.locator("[data-profile-verified]");
  await expect(verified.locator("svg")).toHaveAttribute("aria-hidden", "true");
  const mark = verified.getByRole("button", {
    name: frCreatorSearch.profile.verified,
  });
  const tip = verified.getByRole("tooltip", { includeHidden: true });
  await expect(tip).toBeHidden();
  await mark.click();
  await expect(tip).toBeVisible();
  await expect(tip).toContainText("Instagram");
  await expect(mark).toHaveAttribute(
    "aria-describedby",
    (await tip.getAttribute("id")) ?? "",
  );
  await page.keyboard.press("Escape");
  await expect(tip).toBeHidden();
  // RUH-T2 new form (S2 §4, SA-4): one element repeats the two first characters of the alias, the pastille, hidden
  // from the reading, text alone; the month served as « mois année » in a `time` of its month, never its day.
  const pastilles = await page.locator("main").evaluate(
    (root, two) =>
      [...root.querySelectorAll("*")]
        .filter(
          (element) =>
            element.children.length === 0 &&
            element.textContent?.trim() === two,
        )
        .map((element) => [
          element.tagName,
          element.getAttribute("aria-hidden"),
          element
            .getAttributeNames()
            .filter((name) => name !== "class" && name !== "aria-hidden")
            .join(","),
        ]),
    alias.slice(0, 2),
  );
  expect(pastilles).toEqual([["SPAN", "true", ""]]);
  const since = card.locator("time");
  await expect(since).toHaveText(
    frCreatorSearch.profile.onInfluxxSince.replace("{month}", "mars 2025"),
  );
  await expect(since).toHaveAttribute("datetime", "2025-03");
  const traces = await page.evaluate(() =>
    JSON.stringify([
      document.querySelector("[data-preview-card]")?.innerHTML ?? "",
      location.href,
      history.state,
      // eslint-disable-next-line no-restricted-globals -- RUH-T2 reads the storage to prove it holds no day
      { ...localStorage },
      // eslint-disable-next-line no-restricted-globals -- RUH-T2 reads the storage to prove it holds no day
      { ...sessionStorage },
    ]),
  );
  for (const day of PUBLISHED_DAY) {
    expect(traces, day).not.toContain(day);
  }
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
  // jalons/ruh R7a (recette 7): the visual added to the published profile, his alone, after the gallery a brand is
  // served (still two), marked « En modération »; its tooltip says that no brand sees it yet.
  const waiting = card.locator("[data-preview-pending]");
  await expect(waiting.locator("img")).toHaveCount(1);
  await expect(waiting.locator("img")).toHaveAttribute(
    "src",
    /^data:image\/webp;base64,/,
  );
  await expect(waiting.locator("img")).toHaveAttribute(
    "alt",
    fr.portfolio.item.replace("{position}", "3"),
  );
  const waitingMark = waiting.getByRole("button", {
    name: fr.portfolio.state.pending,
  });
  const waitingTip = waiting.getByRole("tooltip", { includeHidden: true });
  await waitingMark.click();
  await expect(waitingTip).toHaveText(fr.portfolio.pending);
  await page.keyboard.press("Escape");
  await expect(waitingTip).toBeHidden();
  const line = card.locator("[data-network=instagram]");
  await expect(line.locator("[data-badge=account_verified]")).toBeVisible();
  // Replaced assertion: the band is a figure of C35 in the line, no more a row `data-field`; since jalons/ruh R1
  // (recette constat 2) its short form without brackets, and the source of the figures is the tab after's alone, as
  // in the mockup proto-apercu.html (replaced assertion of RG49 before an introduction).
  await expect(
    line.getByText(fr.reference.audience_band_short.micro),
  ).toBeVisible();
  // Replaced assertion (archives/jalons/sae line 07, modele §4 and §6, RG-CONF02): the tab « avant » is the brand's page, whose
  // every listed line now says the provenance of its figures, its icon and its date.
  await expect(
    line.locator("[data-figures-source] [data-provenance]"),
  ).toBeVisible();
  // jalons/ruh R1 (recette constat 5): « Compte vérifié », two words, its date in a tooltip; the network's logo.
  await expect(line.locator("[data-badge=account_verified]")).toContainText(
    frCreatorSearch.filters.badge.account_verified,
  );
  await expect(line.locator("h3 svg").first()).toBeVisible();
  await expect(card.getByText(fr.preview.networksNote)).toBeVisible();
  // E15-Q2: « Proposé car » announced as an example, built of the served values; replaced assertion (jalons/ruh R1,
  // the mockup proto-apercu.html): the sentence of the example alone, no tag « Exemple » beside it.
  await expect(card.locator("[data-preview-example]")).toContainText(
    fr.preview.example.split("{topic}")[0] ?? "",
  );
  // RG102: before an introduction, no handle, no address, no exact figure, nothing marked as revealed.
  const text = (await page.locator("main").innerText()).replace(/\s/g, "");
  for (const secret of [handle, "instagram.com", "48000", "48123"]) {
    expect(text, secret).not.toContain(secret);
  }
  await expect(card.locator("[data-revealed]")).toHaveCount(0);
  await expect(card.getByText(fr.layer.revealed)).toHaveCount(0);
  // RUH-T7 (RUHT-9): the page of the creator as a brand sees it, before an introduction, shows no price
  expectNoPrice(await page.locator("main").innerText(), "preview before, fr");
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
  await expect(card.locator("time")).toHaveText(
    enCreatorSearch.profile.onInfluxxSince.replace("{month}", "March 2025"),
  );
  const after = card.locator("[data-network=instagram]");
  await expect(after).toContainText(handle);
  await expect(after).toContainText(`instagram.com/${handle}`);
  // E15-Q4: the handle and the address are text, never a link out of INFLUXX.
  await expect(page.locator('main a[href*="instagram"]')).toHaveCount(0);
  // Replaced assertion: the exact figure stands in place of its band (S13, S18), no more beside it.
  // Replaced (jalons/ruh R2): the figure alone in large, its unit once in small, the two read in that order.
  const keyFigures = card.locator("[data-key-figures-of=main]");
  await expect(keyFigures.locator("dd", { hasText: /^48,000$/ })).toHaveCount(
    1,
  );
  await expect(
    keyFigures.locator("dt", { hasText: /^followers$/ }),
  ).toHaveCount(1);
  await expect(
    after.locator("[data-revealed=identity]").getByText(en.layer.revealed),
  ).toBeVisible();
  await expect(
    after.locator("[data-revealed=figures]").getByText(en.layer.revealed),
  ).toBeVisible();
  await expect(after.locator("[data-figures-source]")).toBeVisible();
  await expect(card.locator("[data-revealed=shares]")).toContainText("70 %");
  await expect(page.locator("[data-preview-after-empty]")).toHaveCount(0);
  await expect(card.locator("[data-gallery-mosaic] img")).toHaveCount(2);
  // R7a: his visual waiting, after the tab « after » too, its mark in English.
  await expect(
    card
      .locator("[data-preview-pending]")
      .getByRole("button", { name: en.portfolio.state.pending }),
  ).toHaveAccessibleDescription(en.portfolio.pending);
  // From 1 024 px the sentence of the decor is in the box, once.
  await expect(
    card.locator("[data-sticky-aside] [data-preview-decor-note]"),
  ).toHaveText(en.preview.decor);
  await expect(page.getByText(en.preview.decor)).toHaveCount(1);
  await expect(page.locator(FOCUSABLE_IN_DECOR)).toHaveCount(0);
  // RUH-T7: nor after it, the exact figures and shares being no price either
  expectNoPrice(await page.locator("main").innerText(), "preview after, en");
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

  // RUL-fix-2 (RULU-2, D46): the tab after on a narrow telephone. The sentence of what is revealed wraps: every mark is
  // read in full inside the window, never folded into its icon, and the page never scrolls sideways.
  for (const [locale, copy] of [
    ["fr", fr],
    ["en", en],
  ] as const) {
    await open(page, PATHS[locale].profile);
    await page.getByRole("tab", { name: copy.preview.after }).click();
    const marks = card.getByText(copy.layer.revealed, { exact: true });
    await expect(marks.first()).toBeVisible();
    for (const width of NARROW_WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      const at = `${locale}, ${width}`;
      expect(await overflowsOf(page, {}), at).toEqual([]);
      await expect(card.locator("[data-layer-icon-only]"), at).toHaveCount(0);
      const cut = await marks.evaluateAll((elements) =>
        elements.filter(
          (element) =>
            element.getBoundingClientRect().right >
              document.documentElement.clientWidth ||
            element.scrollWidth > element.clientWidth ||
            element.scrollHeight > element.clientHeight,
        ),
      );
      expect(cut, at).toEqual([]);
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  // D110 (ux-audience-carousel.md §9): a second listed line with its audience; the arrows in the tab before, before
  // « Modifier », which stays the last of the head; the network chosen is kept in the tab after, its own exact shares
  const second = await addListedLine(accountId, "youtube");
  await open(page, PATHS.en.profile);
  await expect(page.locator("[data-preview-panel=before]")).toBeVisible();
  const audience = card.locator("[data-audience]");
  const next = audience.locator('[data-audience-arrow="next"]');
  await expect(audience).toHaveAttribute("data-audience-network", "instagram");
  const head = next.locator("xpath=..");
  await expect(head.locator(":scope > *")).toHaveCount(3);
  await expect(head.locator(":scope > *").last()).toHaveAttribute(
    "data-edit-step",
    /.+/,
  );
  await expect(audience).not.toContainText("61 %");
  await next.click();
  await expect(audience).toHaveAttribute("data-audience-network", "youtube");
  await expect(audience).toContainText(
    `${enCreatorSearch.profile.audience.network} · YouTube`,
  );
  await page.getByRole("tab", { name: en.preview.after }).click();
  await expect(page.locator("[data-preview-panel=after]")).toBeVisible();
  await expect(audience).toHaveAttribute("data-audience-network", "youtube");
  const shown = audience.locator("[data-audience-slide][data-current]");
  await expect(shown).toHaveAttribute("data-audience-slide", "youtube-1");
  await expect(shown.locator("[data-revealed=shares]")).toContainText("61 %");
  await expect(shown.locator("[data-revealed=shares]")).toContainText("23 %");
  // the slides not shown are inert (their marks out of the tab order); no other inert region holds a control
  await expect(
    audience.locator("[data-audience-slide]:not([data-current])"),
  ).toHaveAttribute("inert", "");
  await expect(
    page.locator(
      FOCUSABLE_IN_DECOR.replaceAll(
        "[inert]",
        "[inert]:not([data-audience-slide])",
      ),
    ),
  ).toHaveCount(0);
  await expectNoAxeViolation(page, "audience carousel, after, en, 1440", {
    wcag22: true,
  });
  // the tab before again: the network kept, its bands, never its handle
  await page.getByRole("tab", { name: en.preview.before }).click();
  await expect(audience).toHaveAttribute("data-audience-network", "youtube");
  await expect(audience).not.toContainText("61 %");
  await expect(page.locator("main")).not.toContainText(second.handle);
});
