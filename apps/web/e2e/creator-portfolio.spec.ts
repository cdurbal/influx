// Block 6 of "mon profil" of a creator, the portfolio, and « Publier mon profil » (docs/mvp/07 RG4 to
// RG10, RG77 to RG84, RG90, RG96, RG111; 17 §5.2; jalons/l2g, commit 13; RUF-06): the notice of anonymity read
// by the tile of the deposit (RG85), the deposit of a real image through the real API (re-encoded, listed with its
// state written), the caption with the box of RG83, the order, « Mon profil » (D97: the preview in place of E03.6 and
// E03.7) with what is missing as links and « Publier » inactive while something is, a « Modifier » per step and the
// focus given back to it, the profile submitted once and read only; then what only an agent does, written by
// the database as the agent's own door would leave it (a refusal with its reason and its step, a
// publication, a change waiting for its review while the published version stays) and the switch of RG8.
// In French at 375 px, then the same creator in English at 1 440 px (one width per language, one member
// and one seed for both, to keep the added time short: the budget of the line is 6 s, F0), the texts of
// the locale files, never copies, no amount, rate or price anywhere (D78). The decisions of the
// backoffice are the next commits': only their outcome is seeded. RUF fix-7: the states of E03b §5 without a mockup
// (RUF-T5) close the journey, each one a `test.step`: a change refused on a published profile, the preview loading,
// unavailable and offline, an account without a storefront.
import { statSync } from "node:fs";
import { seedMember } from "./support/account";
import { retireInternals, seedColleague } from "./support/backoffice";
import { expectNoAxeViolation } from "./support/axe";
import { expectNoAxeAtWidths } from "./support/axe-widths";
import {
  changeHeadline,
  declareCity,
  depositVisuals,
  INTERNAL_VALUES,
  pendingHeadlineOf,
  profileFacts,
  publishProfileAsAgent,
  refuseProfileAsAgent,
  refuseRevisionAsAgent,
  REFUSED_SECTOR,
  seedCreatorWithoutPortfolio,
  seedInternalValues,
  suspendProfileAsAgent,
  visualsOf,
} from "./support/creator-portfolio";
import {
  BEFORE_THE_PAUSE_MS,
  failCall,
  holdCall,
} from "./support/gesture-races";
import { expect, open, test } from "./support/journey";
import { settled } from "./support/rendering";
import {
  expectNoAmount,
  expectNoTypedLink,
  expectPreviewClean,
} from "./support/screen-guards";
import { EVIDENCE_FIXTURE } from "./support/verification";
import enAccount from "@/locales/en/account.json" with { type: "json" };
import enBrandProfile from "@/locales/en/brand-profile.json" with { type: "json" };
import enCreatorProfile from "@/locales/en/creator-profile.json" with { type: "json" };
import frBrandProfile from "@/locales/fr/brand-profile.json" with { type: "json" };
import frCreatorProfile from "@/locales/fr/creator-profile.json" with { type: "json" };

const COPY = { fr: frCreatorProfile, en: enCreatorProfile } as const;
/** What only INFLUXX reads, in the words of the screens: the values seeded, and the label of the sector refused (RUFS-5). */
const INTERNALS = {
  fr: [...INTERNAL_VALUES, frBrandProfile.reference.sector[REFUSED_SECTOR]],
  en: [...INTERNAL_VALUES, enBrandProfile.reference.sector[REFUSED_SECTOR]],
} as const;
const PATHS = { fr: "/fr/compte/profil", en: "/en/account/profile" } as const;
/** The headline typed on the step alone, and left at once (RUFT-5). */
const TYPED_HEADLINE = "Seasonal cooking for busy families";
/** "3 visuels déposés sur 8" · "3 of 8 visuals uploaded": the plural of the translation, told as the screen reads it. */
const COUNT = {
  fr: (count: number) =>
    `${count} ${count < 2 ? "visuel déposé" : "visuels déposés"} sur 8`,
  en: (count: number) =>
    `${count} of 8 ${count === 1 ? "visual" : "visuals"} uploaded`,
} as const;
/** "2 visuels sur 3 au minimum": the count below the minimum of RG77 (RUF-06, ruf/textes.md E03.5). */
const COUNT_BELOW = {
  fr: (count: number) =>
    `${count} ${count < 2 ? "visuel" : "visuels"} sur 3 au minimum`,
} as const;

test.afterAll(async () => {
  await retireInternals();
});

test("E03.5-T02, E03.6-T01, E03.6-T02, E03.6-T03, E03.7-T02, E03.8-T01, RUF-T5, RUF-AX: a creator deposits visuals and submits the profile in French at 375 px, then reads its refusal, its publication and its switch in English at 1 440 px, then the states of « My profile » without a mockup (07 RG4, RG8, RG9, RG10, RG77 à RG84, RG90, RG96, RG111)", async ({
  page,
}) => {
  const fr = COPY.fr;
  const en = COPY.en;
  const agent = await seedColleague("agent", "Alice");
  const { accountId } = await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  await seedCreatorWithoutPortfolio(page, accountId, agent.accountId);
  // Two visuals are already there, through the door of the API as the screen's deposit calls it: the
  // screen deposits the third (the count of RG77 is three, so that the list of what is missing names it).
  await depositVisuals(page, 2);
  await declareCity(page, "Lyon");
  await seedInternalValues(page);
  // The address typed on the line of the network, drawn as text on the tab « after » and never as a link (RUBS-5).
  const typedAddress = `instagram.com/l2g_${accountId.slice(0, 8)}`;
  await page.setViewportSize({ width: 375, height: 900 });
  await open(page, PATHS.fr);
  // RU-32: the bare address leads to the first step still incomplete, the one of the portfolio (step 5).
  await expect(page).toHaveURL(/\?step=5$/);

  const block = page.locator("[data-section=portfolio]");
  const items = block.locator("[data-portfolio-item]");
  const publish = page.getByRole("button", { name: fr.publish.submitProfile });
  const dialog = page.locator("[data-portfolio-dialog]");
  const thumb = (position: number, state: string) =>
    block.getByRole("button", {
      name: fr.portfolio.thumb
        .replace("{position}", String(position))
        .replace("{state}", state),
    });

  // RUF-06 (RUF-S §1, replaced assertion): the notices sit under the grid, never folded, and the tile of the deposit
  // reads who sees the visuals and the face before a first deposit (RG85), instead of the notice above the zone.
  const tile = block.locator("[data-portfolio-drop]");
  await expect(block.getByText(fr.portfolio.notice)).toBeVisible();
  await expect(block.getByText(fr.portfolio.faceNotice)).toBeVisible();
  await expect(block.getByText(fr.portfolio.help)).toBeVisible();
  await expect(tile).toHaveAccessibleName(fr.portfolio.add);
  await expect(tile).toHaveAccessibleDescription(
    `${fr.portfolio.notice} ${fr.portfolio.faceNotice}`,
  );
  await expect(items).toHaveCount(2);
  // Replaced assertion: below the minimum the count says it (`countBelowMinimum`), from 3 the maximum of 8.
  await expect(
    block.getByText(COUNT_BELOW.fr(2), { exact: true }),
  ).toBeVisible();

  // RUF-fix-12 (D97 (1), (4)): « Vérifier et publier » is « Mon profil » with what is missing (moment 1): the h1 of the
  // page, the block « Publier » first (its masked h2, the verified account, the switch of RG8), then the card a brand
  // reads with a « Modifier » per step; never a file name, never an internal field (RUBS-4: the city seeded above),
  // never a link to an address typed (RUBS-5).
  await page.getByRole("button", { name: fr.wizard.toReview }).click();
  await expect(page).toHaveURL(/\?step=verifier$/);
  // Replaced assertion: the h2 of the review focused becomes the h1 of « Mon profil » focused, the h2 kept, masked.
  await expect(
    page.getByRole("heading", { level: 1, name: fr.page.title }),
  ).toBeFocused();
  await expect(
    page.getByRole("heading", { level: 2, name: fr.wizard.review.title }),
  ).toHaveCount(1);
  await expect(page.locator("[data-publication=draft]")).toHaveCount(1);
  // Replaced assertion: five sections of the recap become five « Modifier », one per step, each to its step.
  const edits = page.locator("main [data-edit-step]");
  await expect(edits).toHaveCount(5);
  const editOf = (copy: typeof fr, step: 1 | 2 | 3 | 4 | 5) =>
    page.getByRole("link", {
      name: new RegExp(
        `^${copy.recap.edit}\\s*: ${copy.wizard.steps[step].short}$`,
      ),
    });
  for (const step of [1, 2, 3, 4, 5] as const) {
    await expect(editOf(fr, step)).toHaveAttribute(
      "href",
      `${PATHS.fr}?step=${step}`,
    );
  }
  await expect(
    page.getByRole("heading", { level: 2, name: fr.preview.title }),
  ).toBeVisible();
  await expect(page.locator("[data-preview-card]")).toBeVisible();
  // E15.1-T03 (RUH-09): the draft says that no brand sees it yet; its visuals wait for their review, so no gallery.
  await expect(page.getByText(fr.preview.notPublished)).toBeVisible();
  await expect(page.locator("[data-preview-no-visual]")).toHaveText(
    fr.preview.noVisual,
  );
  await expect(
    page.locator("[data-preview-card] [data-media-gallery]"),
  ).toHaveCount(0);
  // jalons/ruh R7a (recette 7, before the profile is sent): the creator sees his own visuals that wait for their review
  // in his preview, drawn from what the API stored (never an address), each marked « En modération », its detail in a
  // tooltip; the gallery a brand is served stays without them.
  const waiting = page.locator("[data-preview-card] [data-preview-pending]");
  await expect(waiting.locator("img")).toHaveCount(2);
  await expect(waiting.locator("img").first()).toHaveAttribute(
    "src",
    /^data:image\/webp;base64,/,
  );
  const waitingMark = waiting
    .getByRole("button", { name: fr.portfolio.state.pending })
    .first();
  await expect(waitingMark).toHaveAccessibleDescription(fr.portfolio.pending);
  // Replaced assertion: the city once read « (privé) » on the review is absent from the preview, read in its step.
  const mainText = await page.locator("main").innerText();
  expect(mainText).not.toContain("Lyon");
  expect(mainText).not.toContain("geotagged");
  // RUFS-1, RUFT-4, RUFS-5: the draft with its block « Publier », both tabs, in French at 375 px.
  await expect(page.locator("[data-publish-block]")).toHaveCount(1);
  await expectPreviewClean(page, "my profile, draft, fr, 375", {
    internals: INTERNALS.fr,
    typedAddress,
  });
  // RUF-AX: the draft with its block « Publier » and its gaps, at both widths.
  await expectNoAxeAtWidths(page, "my profile, draft, fr");
  await expect(page.locator("[data-section=trust]")).toHaveCount(1);
  await expect(page.locator("[data-trust-verified=true]")).toContainText(
    fr.trust.verified,
  );

  // RUF-fix-12 (D97 (4)): a « Modifier » opens its step, whose way back gives it the focus back.
  await editOf(fr, 1).click();
  await expect(page).toHaveURL(/\?step=1$/);
  await expect(
    page.getByRole("heading", { level: 2, name: fr.wizard.steps["1"].title }),
  ).toBeFocused();
  await page.getByRole("button", { name: fr.wizard.backToReview }).click();
  await expect(page).toHaveURL(/\?step=verifier$/);
  await expect(editOf(fr, 1)).toBeFocused();

  // RG90: what is missing is named as links from the first render, each to its step; replaced assertion (D97 (4)):
  // « Publier » is inactive while something is missing, its click gives the list the focus and sends nothing.
  const missing = page.locator("[data-publish-missing]");
  await expect(missing).toContainText(fr.required.portfolio);
  await expect(publish).toHaveAttribute("aria-disabled", "true");
  // L2GU-16: « Publier » says that a salesperson reads first.
  await expect(page.getByText(fr.wizard.review.intro)).toBeVisible();
  const submits: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/creator-profile/submit")) {
      submits.push(request.method());
    }
  });
  // `aria-disabled` keeps the button focusable and pressable (Playwright refuses to click it): pressed by the keyboard.
  await publish.press("Enter");
  await expect(missing).toBeFocused();
  expect(submits).toEqual([]);
  const missingLink = missing.getByRole("link", {
    name: fr.required.portfolio,
  });
  await expect(missingLink).toHaveAttribute("href", `${PATHS.fr}?step=5`);
  // E03.6-T02: the link opens the step with the focus on what is missing, and the step leads back to the review.
  await missingLink.click();
  await expect(page).toHaveURL(/\?step=5$/);
  await expect(tile).toBeFocused();
  await expect(
    page.getByRole("button", { name: fr.wizard.backToReview }),
  ).toBeVisible();
  expect((await profileFacts(accountId)).status).toBe("draft");

  // The deposit by the screen: the third visual, listed with its state written (RG78), drawn from what
  // the API stored and never from an address (T9.2); the list of what is missing loses the portfolio. The file leaves as
  // raw bytes, its name nowhere: neither sent, nor shown in the page or the dialog (RUF-S §4).
  const puts: Record<string, string>[] = [];
  page.on("request", (request) => {
    if (request.method() === "PUT" && request.url().endsWith("/portfolio")) {
      void request.allHeaders().then((headers) => puts.push(headers));
    }
  });
  await block.locator("input[type=file]").setInputFiles(EVIDENCE_FIXTURE);
  await expect(items).toHaveCount(3);
  await expect(block.getByText(COUNT.fr(3), { exact: true })).toBeVisible();
  await expect(page.locator("[data-announcer]")).toHaveText(
    fr.portfolio.status.uploaded,
  );
  // Replaced assertion: the state under a thumbnail is its short word (`portfolio.state.pending`).
  await expect(
    block
      .locator("[data-item-state]")
      .filter({ hasText: fr.portfolio.state.pending }),
  ).toHaveCount(3);
  await expect(block.locator("img").first()).toHaveAttribute(
    "src",
    /^data:image\/webp;base64,/,
  );
  expect(puts).toHaveLength(1);
  expect(puts[0]?.["content-type"]).toBe("application/octet-stream");
  expect(puts[0]?.["content-length"]).toBe(
    String(statSync(EVIDENCE_FIXTURE).size),
  );
  expect(JSON.stringify(puts[0])).not.toContain("geotagged");
  expect(await page.locator("main").innerText()).not.toContain("geotagged");
  await expect(missing).toHaveCount(0);
  // RG82, RG83 (F0 Q8: the visual is edited in its dialog): the box of authorisation appears with a caption and is
  // never pre-ticked; saved together, the declaration is kept.
  await thumb(1, fr.portfolio.state.pending).click();
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("heading", {
      name: fr.portfolio.item.replace("{position}", "1"),
    }),
  ).toBeVisible();
  await expect(dialog.getByText(fr.portfolio.faceNotice)).toBeVisible();
  expect(await dialog.innerText()).not.toContain("geotagged");
  // RUF-AX: the step and the dialog of a visual, at 375 px, once the dialog has come in: measured mid-fade (opacity,
  // 200 ms), its texts read a contrast no member sees (CI red on 424bbff6).
  await settled(dialog);
  await expectNoAxeViolation(
    page,
    "my creator profile, step 5, visual dialog, fr, 375",
    {
      wcag22: true,
    },
  );
  const consent = dialog.getByRole("checkbox", {
    name: fr.portfolio.brandConsent,
  });
  await expect(consent).toHaveCount(0);
  await dialog
    .getByLabel(new RegExp(`^${fr.portfolio.caption.split(" (")[0]}`))
    .fill("Mon plat du jour");
  await expect(consent).not.toBeChecked();
  await expect(dialog.getByText(fr.portfolio.brandConsentHelp)).toBeVisible();
  await consent.check();
  // L2GU-5: the change not yet sent is written under the field, and the thumbnail says it once the dialog is closed.
  await expect(dialog.getByText(fr.portfolio.unsaved)).toBeVisible();
  await dialog.getByRole("button", { name: fr.portfolio.close }).click();
  await expect(dialog).toBeHidden();
  await expect(thumb(1, fr.portfolio.state.unsaved)).toBeFocused();
  await thumb(1, fr.portfolio.state.unsaved).click();
  await expect(consent).toBeChecked();
  await dialog
    .getByRole("button", {
      name: fr.portfolio.saveCaptionNamed.replace("{position}", "1"),
    })
    .click();
  await expect(dialog.getByText(fr.portfolio.unsaved)).toHaveCount(0);
  await expect(page.locator("[data-announcer]")).toHaveText(
    fr.portfolio.status.captionApplied,
  );
  // L2GU-4: the removal asks first; « Garder » leaves the visual where it is (nothing is sent).
  await dialog
    .getByRole("button", {
      name: fr.portfolio.removeNamed.replace("{position}", "1"),
    })
    .click();
  await expect(dialog.getByText(fr.portfolio.removeConfirm)).toBeVisible();
  await dialog
    .getByRole("button", {
      name: fr.portfolio.removeKeepNamed.replace("{position}", "1"),
    })
    .click();
  await expect(dialog.getByText(fr.portfolio.removeConfirm)).toHaveCount(0);
  await expect(items).toHaveCount(3);
  // RG84: the order is the creator's, moved one place at a time; the move is told with the place it reached.
  const idsOf = () =>
    items.evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("data-portfolio-item")),
    );
  const before = await idsOf();
  const moveDown = dialog.getByRole("button", {
    name: fr.portfolio.moveDown.replace("{position}", "1"),
  });
  await expect(moveDown).toHaveText(fr.portfolio.short.moveDown);
  await moveDown.click();
  // Replaced assertion: « Ordre enregistré. » becomes the place reached (`portfolio.status.moved`).
  await expect(page.locator("[data-announcer]")).toHaveText(
    fr.portfolio.status.moved
      .replace("{position}", "2")
      .replace("{total}", "3"),
  );
  const after = await idsOf();
  expect(after).toEqual([before[1], before[0], before[2]]);
  await dialog.getByRole("button", { name: fr.portfolio.close }).click();
  await expect(dialog).toBeHidden();
  // What the database holds: the three visuals pending, re-encoded without metadata (T9.10), in the order
  // the creator gave, the caption of the first one kept with its declaration (RG83).
  const stored = await visualsOf(accountId);
  expect(stored.map((visual) => visual.id)).toEqual(after);
  expect(stored.map((visual) => [visual.state, visual.exifStripped])).toEqual(
    Array.from({ length: 3 }, () => ["pending", true]),
  );
  expect(stored.find((visual) => visual.id === before[0])).toMatchObject({
    caption: "Mon plat du jour",
    declarations: 1,
    order: 2,
  });

  // The submission, from « Mon profil »: nothing is missing any more (moment 2, the address without a step); one call
  // whatever the clicks, then « Mon profil » read only, the profile waiting for its answer (RG10).
  await page.getByRole("button", { name: fr.wizard.backToReview }).click();
  await expect(page).toHaveURL(new RegExp(`${PATHS.fr}$`));
  await expect(missing).toHaveCount(0);
  await expect(publish).not.toHaveAttribute("aria-disabled", "true");
  // RUFT-3: a submission refused (409: a decision came meanwhile), then lost on the way (no answer), says so in the block
  // « Publier », leaves the profile a draft and sends nothing but the one call each time; the route lifted, the same
  // gesture goes through (the exact writes of the gesture are read just below).
  const publishFailed = page
    .locator("[data-publish-block]")
    .getByText(fr.publish.failed);
  const refusedSubmit = await failCall(page, "POST", "creator-profile/submit", {
    kind: "answer",
    status: 409,
    code: "conflict",
  });
  await publish.click();
  await expect(publishFailed).toBeVisible();
  expect(refusedSubmit.calls()).toBe(1);
  await refusedSubmit.release();
  const lostSubmit = await failCall(page, "POST", "creator-profile/submit", {
    kind: "network",
  });
  await publish.click();
  await expect.poll(() => lostSubmit.calls()).toBe(1);
  await expect(publishFailed).toBeVisible();
  await lostSubmit.release();
  expect((await profileFacts(accountId)).status).toBe("draft");
  // RUF-T3: the gesture sends the one call it sent before, without a body.
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET" && request.url().includes("/api/")) {
      const path = new URL(request.url()).pathname;
      writes.push(`${request.method()} ${path} ${request.postData() ?? ""}`);
    }
  });
  await publish.dblclick();
  const mine = page.locator("[data-profile-page]");
  await expect(mine).toHaveAttribute("data-publication", "pending_review");
  await expect(
    page.getByRole("heading", { level: 1, name: fr.page.title }),
  ).toBeFocused();
  await expect(page.getByText(fr.publish.submitted)).toBeVisible();
  expect(writes).toEqual(["POST /api/v1/me/creator-profile/submit "]);
  // L2GU-3: the frozen profile says why.
  await expect(page.getByText(fr.frozen.pending_review)).toBeVisible();
  await expect(publish).toHaveCount(0);
  // Replaced assertion (D97 (1)): the five sections read only become the card a brand reads, without any « Modifier »
  // nor block « Publier »; the city still absent (RUBS-4).
  await expect(page.locator("[data-preview-card]")).toBeVisible();
  await expect(page.locator("[data-edit-step]")).toHaveCount(0);
  await expect(page.locator("[data-publish-block]")).toHaveCount(0);
  await expect(page.locator(`a[href^="${PATHS.fr}?step="]`)).toHaveCount(0);
  expect(await page.locator("main").innerText()).not.toContain("Lyon");
  await expectPreviewClean(page, "my profile, pending, fr, 375", {
    internals: INTERNALS.fr,
    typedAddress,
  });
  // RUF-AX: the frozen profile (read only, no « Modifier »), at both widths.
  await expectNoAxeAtWidths(page, "my profile, frozen, fr");
  // RUFS-6: a preview address carrying a step and a way out leads to « Mon profil » and carries nothing over.
  await open(page, `${PATHS.fr}/apercu?step=2&next=//x`);
  await expect(page).toHaveURL(new RegExp(`${PATHS.fr}$`));
  // Replaced assertion (D97 (4)): the link to the preview becomes the preview's address leading to « Mon profil ».
  await open(page, `${PATHS.fr}/apercu`);
  await expect(page).toHaveURL(new RegExp(`${PATHS.fr}$`));
  await expect(
    page.getByRole("heading", { level: 1, name: fr.page.title }),
  ).toBeVisible();
  await open(page, `${PATHS.fr}?step=1`);
  await expect(page).toHaveURL(new RegExp(`${PATHS.fr}$`));
  await expect(
    page.getByLabel(new RegExp(`^${fr.fields.headline.label}`)),
  ).toHaveCount(0);
  await expect(page.getByText(fr.frozen.pending_review)).toBeVisible();
  expect(await profileFacts(accountId)).toMatchObject({
    status: "pending_review",
    entries: [{ kind: "submission", state: "open" }],
  });

  // The same creator in English at 1 440 px. The refusal: its reason from the closed list and the step
  // that follows, never the agent nor the comment; the profile is editable again (RG10, RG96, CA51).
  await refuseProfileAsAgent(accountId, agent.accountId, "bio_insufficient");
  await page.setViewportSize({ width: 1440, height: 900 });
  // Replaced assertion (D97 (1)): a refused profile opens « Mon profil » (moment 2), no longer its review; the
  // preview's address of the other language leads there too.
  await open(page, "/en/account/profile/preview");
  await expect(page).toHaveURL(new RegExp(`${PATHS.en}$`));
  // RUFS-6, on a profile still editable (a frozen one cleans the address by itself, which would hide a parameter
  // carried over): the step and the way out of the preview address are not carried to « Mon profil ».
  await open(page, "/en/account/profile/preview?step=2&next=//x");
  await expect(page).toHaveURL(new RegExp(`${PATHS.en}$`));
  await expect(
    page.getByText(
      en.status.rejected.replace("{reason}", en.rejection.bio_insufficient),
    ),
  ).toBeVisible();
  await expect(page.getByText(en.refusal.fix)).toBeVisible();
  await expect(
    page.getByText(en.state.rejected, { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/Alice|INTERNAL-NOTE-L2G-13/)).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: en.publish.submitProfile }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: en.publish.submitProfile }),
  ).not.toHaveAttribute("aria-disabled", "true");
  await expect(page.locator("main [data-edit-step]")).toHaveCount(5);
  await expect(page.locator("[data-publish-block]")).toHaveCount(1);
  await expectPreviewClean(page, "my profile, refused, en, 1440", {
    internals: INTERNALS.en,
    typedAddress,
  });
  // RUF-AX: the draft refused, its block « Publier » and its « Modify » per step, in English at both widths.
  await expectNoAxeAtWidths(page, "my profile, draft refused, en");
  await editOf(en, 5).click();
  await expect(block.getByText(en.portfolio.notice)).toBeVisible();
  await expect(block.getByText(COUNT.en(3), { exact: true })).toBeVisible();
  await page.locator(`a[href="${PATHS.en}?step=1"]`).first().click();
  await expect(
    page.getByLabel(new RegExp(`^${en.fields.headline.label}`)),
  ).toBeEnabled();

  // The publication, then a change of a moderated field: the version validated stays, the change
  // waits and is named (RG9, CA48); the switch of RG8 answers with its consequence written.
  await publishProfileAsAgent(accountId, agent.accountId);
  await changeHeadline(page);
  await open(page, PATHS.en);
  await expect(page.getByText(en.status.published)).toBeVisible();
  await expect(page.getByText(en.status.pendingWithPublished)).toBeVisible();
  await expect(
    page.getByText(
      en.status.pendingFields.replace("{fields}", en.revisionField.headline),
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: en.publish.submitProfile }),
  ).toHaveCount(0);
  // Replaced assertion: a verified account is told on the review; « Mon profil » speaks only when it is missing.
  await expect(page.locator("[data-trust-verified]")).toHaveCount(0);
  const switcher = page.getByRole("switch", { name: en.visibility.label });
  await expect(switcher).toBeChecked();
  await expect(page.getByText(en.visibility.on, { exact: true })).toBeVisible();
  // The busiest state, in English, 1 440 px: the published profile, its changes waiting, the switch
  // (L2GU-8; the pass moved here from the French deposit, the budget of the line being 6 s).
  await expectNoAxeAtWidths(
    page,
    "my profile, published with a change waiting, en",
  );
  // Replaced assertion (D97 (4), the lines of E03.7 retired): a « Modifier » per step, each reopening its step alone
  // (E03.8), no block « Publier » once published.
  for (const step of [1, 2, 3, 4, 5] as const) {
    await expect(editOf(en, step)).toHaveAttribute(
      "href",
      `${PATHS.en}?step=${step}`,
    );
  }
  await expect(page.locator("[data-publish-block]")).toHaveCount(0);
  await expectPreviewClean(page, "my profile, published, en, 1440", {
    internals: INTERNALS.en,
    typedAddress,
  });
  // RUFT-3: a switch that does not reach the API says so under it, keeps its value, and the next gesture goes through.
  const lostSwitch = await failCall(page, "PUT", "creator-profile/visibility", {
    kind: "network",
  });
  await switcher.click();
  await expect(
    page.locator("[data-visibility]").getByText(en.visibility.failed),
  ).toBeVisible();
  await expect(switcher).toBeChecked();
  expect(lostSwitch.calls()).toBe(1);
  await lostSwitch.release();
  const visibilityCalls: (string | null)[] = [];
  page.on("request", (request) => {
    if (request.method() === "PUT" && request.url().endsWith("/visibility")) {
      visibilityCalls.push(request.postData());
    }
  });
  await switcher.uncheck();
  await expect(
    page.getByText(en.visibility.off, { exact: true }),
  ).toBeVisible();
  await expect
    .poll(async () => (await profileFacts(accountId)).searchable)
    .toBe(false);
  expect(visibilityCalls).toEqual([JSON.stringify({ isSearchable: false })]);
  await expect(
    page.locator("[data-visibility]").getByText(en.visibility.failed),
  ).toHaveCount(0);

  // RUFS-1, RUFT-4: the step alone (moment 3) of the networks, where the address typed is the value of its field, in
  // English; then « Back to my profile », which leaves nothing to save.
  await editOf(en, 3).click();
  await expect(page).toHaveURL(/\?step=3$/);
  // D100: the address is a value of a field of the page of the network, opened from the list (RUR-T6, RUFS-1 on both).
  await expectNoTypedLink(page);
  await page.locator("li[data-network-line] h3 a").first().click();
  await expect(
    page.getByLabel(new RegExp(`^${en.networks.fields.profileUrl.label}`)),
  ).toHaveValue(new RegExp(`${typedAddress}$`));
  await expectNoTypedLink(page);
  await expectNoAmount(page, "step 3 alone, en, 1440");
  // RUF-AX: the step alone (E03.8) with the head of its network lines, at both widths.
  await expectNoAxeAtWidths(page, "step 3 alone, en");
  await page.getByRole("button", { name: en.wizard.backToProfile }).click();
  await expect(page).toHaveURL(new RegExp(`${PATHS.en}$`));

  // E03.8-T01: the step alone, no segment, time, « previous » nor « finish later »; what is typed is saved, and
  // « Back to my profile » gives the focus back to its title.
  await editOf(en, 1).click();
  await expect(page).toHaveURL(/\?step=1$/);
  await expect(
    page.getByRole("heading", { level: 1, name: en.page.title }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 2, name: en.wizard.steps["1"].title }),
  ).toBeFocused();
  await expect(page.locator("[data-back-profile]")).toHaveText(en.preview.back);
  await expectNoAxeAtWidths(page, "step 1 alone, en");
  // RUF-fix-11 (D97 (2), (3)): no segment in the frame, at any width; at 1 440 px the column lists the five steps alone
  // (moment 3: no « Check and publish »), the step changed its one aria-current, « My profile » an ancestor.
  await expect(page.locator("[data-wizard] ol")).toHaveCount(0);
  await expect(
    page.getByRole("main").getByRole("list", { name: en.wizard.stepsLabel }),
  ).toHaveCount(0);
  const columnSteps = page
    .getByRole("navigation")
    .getByRole("list", { name: en.wizard.stepsLabel });
  await expect(columnSteps.getByRole("link")).toHaveText([
    `1 · ${en.wizard.steps["1"].short}, Current`,
    `2 · ${en.wizard.steps["2"].short}, Done`,
    `3 · ${en.wizard.steps["3"].short}, Done`,
    `4 · ${en.wizard.steps["4"].short}, Done`,
    `5 · ${en.wizard.steps["5"].short}, Done`,
  ]);
  await expect(
    page.getByRole("navigation").locator('[aria-current="page"]'),
  ).toHaveText(`1 · ${en.wizard.steps["1"].short}, Current`);
  for (const name of [en.wizard.previous, en.wizard.leave]) {
    await expect(page.getByRole("button", { name })).toHaveCount(0);
  }
  // RUFT-5 (moment 3): typed, then « Back to my profile » at once, the save leaves before its pause (600 ms) is over and
  // the value is in the database (EC-RUF-fix-6-1: a moderated field, so the preview, which shows the one in force, cannot read it).
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === "PATCH" &&
      response.url().endsWith("/creator-profile"),
  );
  await Promise.all([
    page.waitForRequest(
      (request) =>
        request.method() === "PATCH" &&
        request.url().endsWith("/creator-profile"),
      { timeout: BEFORE_THE_PAUSE_MS },
    ),
    (async () => {
      await page
        .getByLabel(new RegExp(`^${en.fields.headline.label}`))
        .fill(TYPED_HEADLINE);
      await page.getByRole("button", { name: en.wizard.backToProfile }).click();
    })(),
  ]);
  expect((await saved).ok()).toBe(true);
  await expect(page).toHaveURL(new RegExp(`${PATHS.en}$`));
  // Replaced assertion (D97 (1), `wizard.profileAnnounce` retired): the h1 focused and announced becomes the
  // « Modifier » of origin focused, its name read.
  await expect(editOf(en, 1)).toBeFocused();
  // « My profile » (E03.7, moment 2): no step in the column, the sub-entry current again.
  await expect(columnSteps).toHaveCount(0);
  await expect(
    page.getByRole("navigation").locator('[aria-current="page"]'),
  ).toHaveText(en.page.title);
  // The card a brand reads still shows the headline in force (RG9); the typed one waits in the database for its review.
  expect(await pendingHeadlineOf(accountId)).toBe(TYPED_HEADLINE);
  await expect(page.locator("[data-preview-card]")).not.toContainText(
    TYPED_HEADLINE,
  );

  // RUF-AX: the same published profile, in French, at both widths.
  await open(page, PATHS.fr);
  await expect(page.locator("[data-preview-card]")).toBeVisible();
  await expectNoAxeAtWidths(page, "my profile, published, fr");

  // RUFS-1, RUFT-4 in French: the same step alone, at the French address of the same member.
  await open(page, `${PATHS.fr}?step=3`);
  await expect(page).toHaveURL(/\?step=3$/);
  await expectNoTypedLink(page);
  await page.locator("li[data-network-line] h3 a").first().click();
  await expect(
    page.getByLabel(new RegExp(`^${fr.networks.fields.profileUrl.label}`)),
  ).toHaveValue(new RegExp(`${typedAddress}$`));
  await expectNoTypedLink(page);
  await expectNoAmount(page, "step 3 alone, fr, 1440");
  await expectNoAxeAtWidths(page, "step 3 alone, fr");

  // RUF-T5, « modification refusée » (E03b §5; RUFT-8): a change of the published profile refused by an agent is read on
  // « My profile », above the card, with its reason from the closed list and what stays published; nothing waits any
  // more, and a « Modify » per step is still there to correct it.
  await test.step("RUF-T5: the refusal of a change of a published profile, read on « My profile », its « Modify » kept", async () => {
    await refuseRevisionAsAgent(accountId, agent.accountId, "bio_insufficient");
    await open(page, PATHS.en);
    await expect(page.locator("[data-profile-page]")).toHaveAttribute(
      "data-publication",
      "published",
    );
    await expect(
      page.getByText(
        en.status.revisionRejected.replace(
          "{reason}",
          en.rejection.bio_insufficient,
        ),
      ),
    ).toBeVisible();
    await expect(page.getByText(en.status.revisionKept)).toBeVisible();
    await expect(page.getByText(en.refusal.fix)).toBeVisible();
    await expect(page.getByText(/Alice|INTERNAL-NOTE-L2G-13/)).toHaveCount(0);
    await expect(page.getByText(en.status.pendingWithPublished)).toHaveCount(0);
    await expect(page.locator("[data-preview-card]")).toBeVisible();
    await expect(page.locator("main [data-edit-step]")).toHaveCount(5);
    await expect(page.locator("[data-publish-block]")).toHaveCount(0);
  });

  // RUF-T5, loading, unavailable, offline (E03b §5; maquette § 4): the page is there and says what the card waits for.
  await test.step("RUF-T5: the preview loading, unavailable then read again, and the page offline", async () => {
    const preview = page.locator("[data-preview]");
    // Loading: the answer held, the title and the state are drawn, the card is not, no « Modify » yet.
    const held = await holdCall(page, "GET", "creator-profile/preview");
    await open(page, PATHS.en);
    // Replaced assertion (RUH-09): the loading is C09, a busy placeholder that names what loads, no more a live region.
    await expect(preview.locator("[aria-busy=true]").first()).toHaveText(
      en.preview.loading,
    );
    await expect(
      page.getByRole("heading", { level: 1, name: en.page.title }),
    ).toBeVisible();
    await expect(page.locator("[data-preview-card]")).toHaveCount(0);
    await expect(page.locator("[data-edit-step]")).toHaveCount(0);
    held.release();
    await expect(page.locator("[data-preview-card]")).toBeVisible();
    // Unavailable: the notice and « Try again », no card; the call made again once the route is lifted.
    const down = await failCall(page, "GET", "creator-profile/preview", {
      kind: "answer",
      status: 503,
      code: "unavailable",
    });
    await open(page, PATHS.en);
    await expect(preview.getByText(en.preview.unavailable)).toBeVisible();
    await expect(preview.locator("[aria-busy=true]")).toHaveCount(0);
    await expect(page.locator("[data-preview-card]")).toHaveCount(0);
    await expect(page.locator("[data-edit-step]")).toHaveCount(0);
    expect(down.calls()).toBe(1);
    await down.release();
    await preview.getByRole("button", { name: en.page.retry }).click();
    await expect(page.locator("[data-preview-card]")).toBeVisible();
    await expect(preview.getByText(en.preview.unavailable)).toHaveCount(0);
    await expect(page.locator("main [data-edit-step]")).toHaveCount(5);
    // Offline: the banner says it, the card read stays on screen, the banner leaves with the connection back.
    const offline = page.getByText(enAccount.offline);
    await expect(offline).toHaveCount(0);
    await page.context().setOffline(true);
    await expect(offline).toBeVisible();
    await expect(page.locator("[data-preview-card]")).toBeVisible();
    await page.context().setOffline(false);
    await expect(offline).toHaveCount(0);
  });

  // Suspended (E03-Q13): its badge and its reason, read only whatever the address, the switch inert.
  await suspendProfileAsAgent(accountId);
  await open(page, `${PATHS.en}?step=5`);
  await expect(page).toHaveURL(new RegExp(`${PATHS.en}$`));
  await expect(
    page.getByText(en.state.suspended, { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(en.frozen.suspended)).toBeVisible();
  // Replaced assertion (D97 (1)): the card a brand reads, without any « Modifier » nor block « Publier ».
  await expect(page.locator("[data-preview-card]")).toBeVisible();
  await expect(page.locator("[data-edit-step]")).toHaveCount(0);
  await expect(page.locator("[data-publish-block]")).toHaveCount(0);
  await expect(switcher).toBeDisabled();
  await expectNoAxeAtWidths(page, "my profile, suspended, en");

  // RUF-T5, « sans alias » (E03b §5; ruf/modele-ux.md §2): an account granted the role without a storefront is asked
  // nothing: the notice, the switch inert, no step in the column, no card, no « Modify », no block « Publier ».
  await test.step("RUF-T5: a creator without a storefront finds the notice, the switch inert and no step", async () => {
    await seedMember(page, {
      role: "creator",
      language: "en",
      acceptTerms: true,
      sessions: ["chrome.windows"],
      storefront: false,
    });
    await open(page, PATHS.en);
    await expect(
      page.getByRole("heading", { level: 1, name: en.page.title }),
    ).toBeVisible();
    await expect(page.getByText(en.page.noStorefront)).toBeVisible();
    await expect(
      page.getByRole("switch", { name: en.visibility.label }),
    ).toBeDisabled();
    await expect(
      page.getByRole("navigation").getByRole("list", {
        name: en.wizard.stepsLabel,
      }),
    ).toHaveCount(0);
    await expect(page.locator("[data-wizard]")).toHaveCount(0);
    await expect(page.locator("[data-preview-card]")).toHaveCount(0);
    await expect(page.locator("[data-edit-step]")).toHaveCount(0);
    await expect(page.locator("[data-publish-block]")).toHaveCount(0);
    await expect(page.locator('main a[href*="?step="]')).toHaveCount(0);
    await expectNoAmount(page, "no storefront, en, 1440");
  });
});
