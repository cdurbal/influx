// The answers of the decision on a brand profile as proto-bo-decision.html draws it (RUJ-05, E05.1): the opening of
// « Terre & Thé », taken by the agent at 09 h 41 and late by 49 min, its publication at 09 h 47 with « Vélo Urbain
// Bruxelles » next, so that the four states of the mockup are compared on the same content whatever the shared local
// database holds. Instants are given on the 22/11/2026, in the zone of the browser, as the mockup writes them. What
// the API serves as a code (a sector, a theme) stays a code: the screen words it. The submitted version of the brand
// page (E05b.2, RUJ-05b) is answered by the decision screen of a second tab, with the brand proto-marque.html draws.
import type { Page } from "@playwright/test";
import type { OpenEntryResponse } from "@influx/contracts/backoffice-queues";
import { SETTLE_DELAY_MS } from "./neutralize";

/** A fixed identifier, so that the address of the page is the same at every window and every run. */
export const DECISION_ENTRY_ID = "00000000-0000-4000-8000-000000000501";
const NEXT_ENTRY_ID = "00000000-0000-4000-8000-000000000502";
const ACCOUNT_ID = "00000000-0000-4000-8000-000000000503";
const AGENT_ID = "00000000-0000-4000-8000-000000000504";
const OWNER_ID = "00000000-0000-4000-8000-000000000505";

function at(hour: number, minute: number): string {
  return new Date(2026, 10, 22, hour, minute).toISOString();
}

const PRESENTATION =
  "We design durable outdoor gear for people who spend their weekends on the trails.";
const PRESENTATION_BEFORE =
  "Thés et infusions bio, cultivés en Belgique, pour les moments calmes de la journée.";

const REASONS: OpenEntryResponse["reasons"] = [
  "contact_in_public_field",
  "presentation_insufficient",
  "logo_non_compliant",
  "misleading_brand_name",
  "sector_inconsistent",
  "illicit_content",
  "duplicate_brand",
  "other",
].map((code, position) => ({
  code: code as OpenEntryResponse["reasons"][number]["code"],
  position: position + 1,
  requiresMemberMessage: code === "other",
  message: "Votre profil n’a pas été publié.",
  nextStep: "Corrigez-le, puis soumettez-le à nouveau.",
}));

/** The opening of the entry: a first submission, or a revision of the presentation and of the primary sector. */
function openingOf(state: "decision" | "modification"): OpenEntryResponse {
  const revised = state === "modification";
  return {
    asOf: at(9, 41),
    outcome: "claimed",
    reviewToken: "a".repeat(64),
    entry: {
      id: DECISION_ENTRY_ID,
      kind: revised ? "revision" : "submission",
      state: "open",
      createdAt: at(0, 53),
      slaDueAt: at(8, 52),
      escalateAt: null,
      overdue: true,
      claim: {
        holder: { accountId: AGENT_ID, displayName: "Camille D." },
        claimedAt: at(9, 41),
        claimExpiresAt: at(10, 11),
        heldByCaller: true,
      },
      lastForcedRelease: null,
      decision: null,
    },
    account: {
      id: ACCOUNT_ID,
      countryCode: "BE",
      preferredLanguage: "fr",
      owner: { accountId: OWNER_ID, displayName: "Julien" },
    },
    profile: {
      status: revised ? "published" : "pending_review",
      submittedAt: at(0, 53),
      firstPublishedAt: revised ? at(0, 0) : null,
      completenessPercent: 80,
      brandName: "Terre & Thé",
      primarySector: revised ? "food_beverages" : "sports_leisure",
      companySize: "11_50",
      websiteDomain: null,
      tagline: null,
      presentation: revised ? PRESENTATION_BEFORE : PRESENTATION,
      exclusivityBand: null,
      collaborationRhythm: null,
      offersNonMonetary: null,
      contactRole: "marketing",
      lists: {
        secondarySectors: [],
        targetMarkets: ["FR"],
        workingLanguages: ["fr"],
        topics: ["fashion"],
        networks: ["instagram"],
        formats: ["post"],
        audienceCountries: ["FR"],
        usageRights: [],
      },
      logos: { active: null, inReview: null },
      contact: {
        firstName: "Inès",
        email: "ines@terre-et-the.example",
        phone: "+32 2 555 01 23",
        url: null,
      },
    },
    revisions: revised
      ? [
          {
            id: "00000000-0000-4000-8000-000000000506",
            fieldCode: "advertiser.presentation",
            submittedAt: at(0, 53),
            validated: { kind: "text", text: PRESENTATION_BEFORE },
            proposed: { kind: "text", text: PRESENTATION },
          },
          {
            id: "00000000-0000-4000-8000-000000000507",
            fieldCode: "advertiser.primary_sector",
            submittedAt: at(0, 53),
            validated: { kind: "text", text: "food_beverages" },
            proposed: { kind: "text", text: "sports_leisure" },
          },
        ]
      : [],
    alerts: [],
    reasons: REASONS,
    creatorPreview: {
      companyName: "Terre & Thé",
      tagline: null,
      hasLogo: false,
      primarySector: "sports_leisure",
      secondarySectors: [],
      companySize: "11_50",
      country: "BE",
      targetMarkets: ["FR"],
      workingLanguages: ["fr"],
      presentation: PRESENTATION,
      topics: ["fashion"],
      networks: ["instagram"],
      formats: ["post"],
      audienceCountries: ["FR"],
      usageRights: [],
      exclusivityBand: null,
      collaborationRhythm: null,
      offersNonMonetary: null,
      contactRole: "marketing",
      badge: null,
      firstPublishedYear: null,
    },
  };
}

/**
 * The decision answered with the mockup's entry, then the page read again; `refus` opens the choice of the reason,
 * `publie` publishes it through the recap, as the agent does.
 */
export async function showMockupDecision(
  page: Page,
  state: "decision" | "modification" | "refus" | "publie",
): Promise<void> {
  const entries = "**/api/v1/bo/queues/profiles-advertiser/entries";
  const opening = openingOf(
    state === "modification" ? "modification" : "decision",
  );
  await page.route(`${entries}/${DECISION_ENTRY_ID}/open`, (route) =>
    route.fulfill({ json: opening }),
  );
  await page.route(`${entries}/${DECISION_ENTRY_ID}/publish`, (route) =>
    route.fulfill({
      json: {
        decidedAt: at(9, 47),
        late: true,
        firstPublication: true,
        next: { entryId: NEXT_ENTRY_ID, label: "Vélo Urbain Bruxelles" },
      },
    }),
  );
  await page.reload();
  const column = page.locator("[data-decision-panel]");
  await column.getByRole("button", { name: /^Valider/ }).waitFor();
  if (state === "refus") {
    await column.getByRole("button", { name: /^Refuser avec motif/ }).click();
    await column.getByRole("radiogroup").waitFor();
  } else if (state === "publie") {
    await column.getByRole("button", { name: /^Valider/ }).click();
    await column
      .getByRole("button", { name: "Confirmer la publication" })
      .click();
    await page.locator("[data-decision-done]").waitFor();
  }
  // the pointer leaves the page, so that no control is drawn hovered
  await page.mouse.move(0, 0);
  await page.clock.runFor(SETTLE_DELAY_MS);
  await page.evaluate(() => document.fonts.ready);
}

/** The brand of proto-marque.html, state `soumise`, as the opening of its entry would serve it: codes, not words. */
function submittedOpening(): OpenEntryResponse {
  const opening = openingOf("decision");
  return {
    ...opening,
    profile: { ...opening.profile, websiteDomain: "terre-et-the.example" },
    creatorPreview: {
      ...opening.creatorPreview,
      tagline:
        "Thés et infusions bio, cultivés en Belgique, pour les moments calmes de la journée.",
      primarySector: "food_beverages",
      presentation:
        "Terre & Thé cultive et assemble des thés et des infusions biologiques en Belgique depuis 2019. Nous travaillons avec de petites exploitations, nous emballons sans plastique et nous racontons d'où viennent nos feuilles. Nous cherchons des créateurs qui aiment cuisiner de saison, prendre le temps, et parler de ce qu'ils consomment avec sincérité. Nos campagnes mêlent recettes, rituels du matin et visites de nos jardins.",
      topics: ["food", "wellness"],
      networks: ["instagram", "tiktok"],
      formats: ["instagram_reel", "instagram_story", "tiktok_video"],
      audienceCountries: ["BE", "FR"],
      workingLanguages: ["fr"],
      usageRights: ["organic_repost"],
      exclusivityBand: "none",
      collaborationRhythm: "recurring",
      offersNonMonetary: true,
      badge: { since: at(0, 0) },
      firstPublishedYear: 2025,
    },
  };
}

/**
 * The submitted version drawn: the decision screen of the entry is opened in a second tab, which answers, then the
 * page is read again (its request is sent as it appears).
 */
export async function showMockupSubmittedVersion(page: Page): Promise<void> {
  const source = await page.context().newPage();
  await source.route(
    `**/api/v1/bo/queues/profiles-advertiser/entries/${DECISION_ENTRY_ID}/open`,
    (route) => route.fulfill({ json: submittedOpening() }),
  );
  await source.goto(
    `${new URL(page.url()).origin}/files/profils-marque/${DECISION_ENTRY_ID}`,
  );
  await source.locator("[data-decision-panel]").waitFor();
  await page.reload();
  await page.locator('[data-submitted-page="ready"]').waitFor();
  await page.mouse.move(0, 0);
  await page.clock.runFor(SETTLE_DELAY_MS);
  await page.evaluate(() => document.fonts.ready);
}
