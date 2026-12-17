// The answers of the record of a campaign as proto-bo-campagne.html draws it (RUK-04, E17.1): « Lancement infusion
// glacée » of « Terre & Thé » in its states `ouverte`, `validation`, `pause`, `close` and `corriger`, so that the five
// states are compared on the same content whatever the shared local database holds. `corriger` answers a draft: a
// published campaign corrects no field (E17-Q01), and the fold opens where the server allows it. The reads of the
// record are answered: the record (its journaled read) and the logo of the brand (none: the plate of initials). Instants
// are given on the days of the mockup in the zone of the browser. The budget is a band by its key (D78): no amount.
import type { Page } from "@playwright/test";
import type { CampaignRecordResponse } from "@influx/contracts/campaign-review";
import { SETTLE_DELAY_MS } from "./neutralize";

/** Fixed identifiers, so that the address of the page is the same at every window and every run. */
const CAMPAIGN_ID = "00000000-0000-4000-8000-000000000701";
const BRAND_ID = "00000000-0000-4000-8000-000000000601";
const JULIEN = "00000000-0000-4000-8000-000000000611";
const CAMILLE = "00000000-0000-4000-8000-000000000612";

export type CampaignRecordState =
  "ouverte" | "validation" | "pause" | "close" | "corriger";

/** An instant of November 2026, in the zone of the browser. */
function at(day: number, hour: number, minute: number): string {
  return new Date(2026, 10, day, hour, minute).toISOString();
}

const JULIEN_OWNER = { accountId: JULIEN, displayName: "Julien" };
const CAMILLE_OWNER = { accountId: CAMILLE, displayName: "Camille D." };

const STATUSES = {
  ouverte: "published",
  validation: "pending_review",
  pause: "paused",
  close: "closed",
  corriger: "draft",
} as const;

function intervention(
  rank: number,
  kind: CampaignRecordResponse["interventions"][number]["kind"],
  createdAt: string,
  agent: typeof JULIEN_OWNER,
  reasonCode: CampaignRecordResponse["interventions"][number]["reasonCode"],
): CampaignRecordResponse["interventions"][number] {
  const corrected = kind === "corrected";
  return {
    id: `00000000-0000-4000-8000-00000000072${rank}`,
    kind,
    fieldCode: corrected ? "content_review_delay" : null,
    oldValueJson: corrected ? '"48h"' : null,
    newValueJson: corrected ? '"5bd"' : null,
    reasonCode,
    agent,
    createdAt,
  };
}

function interventionsOf(
  state: CampaignRecordState,
): CampaignRecordResponse["interventions"] {
  const created = intervention(
    1,
    "created",
    at(18, 15, 40),
    JULIEN_OWNER,
    "brand_request",
  );
  if (state === "validation" || state === "corriger") {
    return [created];
  }
  const corrected = intervention(
    2,
    "corrected",
    at(21, 11, 30),
    JULIEN_OWNER,
    "entry_error",
  );
  if (state === "pause") {
    return [
      intervention(3, "paused", at(24, 9, 10), CAMILLE_OWNER, "brand_request"),
      corrected,
      created,
    ];
  }
  if (state === "close") {
    return [
      intervention(4, "closed", at(24, 10, 2), CAMILLE_OWNER, "brand_request"),
      corrected,
      created,
    ];
  }
  return [corrected, created];
}

function entriesOf(
  state: CampaignRecordState,
): CampaignRecordResponse["entries"] {
  if (state === "corriger") {
    return [];
  }
  const open = state === "validation";
  return [
    {
      id: "00000000-0000-4000-8000-000000000731",
      state: open ? "open" : "published",
      createdAt: open ? at(23, 16, 20) : at(19, 17, 2),
      closedAt: open ? null : at(20, 9, 30),
      slaDueAt: open ? at(24, 16, 20) : at(20, 17, 2),
      overdue: false,
      claim: null,
      decision: open
        ? null
        : {
            decidedAt: at(20, 9, 30),
            decidedBy: JULIEN_OWNER,
            late: false,
            rejectionReasonCode: null,
            memberMessage: null,
          },
      firstReviewedBy: null,
      firstReviewedAt: null,
    },
  ];
}

/** The fields of the form, the same in the five states. */
const FIELDS: CampaignRecordResponse["fields"] = {
  title: "Lancement infusion glacée",
  campaignType: "product_review",
  publicSummary:
    "Nous cherchons des créatrices et créateurs lifestyle pour présenter notre nouvelle infusion glacée, en Reels et en stories, au printemps.",
  brief:
    "Notre infusion glacée se boit sans sucre ajouté. Nous attendons des contenus lumineux, tournés en extérieur, qui montrent la bouteille en situation réelle, au marché, au parc ou en terrasse.",
  internalReference: "PO-2026-118",
  productDescription: "Infusion glacée bio, 3 parfums",
  productSector: "food_beverages",
  sectorIsSensitive: false,
  restrictions: null,
  keyMessages: [],
  productIsSent: true,
  creatorKeepsProduct: true,
  shippingCostsBorneBy: "brand",
  deliverables: [
    { networkCode: "instagram", formatCode: "instagram_reel", quantity: 1 },
    { networkCode: "instagram", formatCode: "instagram_story", quantity: 3 },
  ],
  usageRights: "organic_repost",
  usageRightsDuration: "6m",
  usageRightsTerritoryScope: "selected_countries",
  usageRightsTerritories: ["BE", "FR"],
  exclusivity: "none",
  contentReviewDelay: "5bd",
  contentDueOn: "2027-02-20",
  audienceGender: null,
  audienceCountries: ["BE", "FR"],
  audienceLanguages: ["fr"],
  audienceBands: ["micro", "mid"],
  audienceAgeBands: [],
  audienceTopics: ["food"],
  remunerationKind: "cash_and_gift",
  budgetBandLabelKey: "price_band.500_1000",
  creatorsWanted: 4,
  applicationsCloseOn: "2027-01-15",
  startsOn: "2027-03-01",
  endsOn: "2027-03-31",
  maxApplications: null,
  requestedItems: [],
  photos: [],
};

/** What a creator reads of it: the fields of the form without what stays with the brand and INFLUXX. */
function creatorCampaign(): NonNullable<
  CampaignRecordResponse["creatorView"]
>["campaign"] {
  // the schema is strict: a key that stays with the brand would refuse the whole answer
  const stays: readonly string[] = [
    "internalReference",
    "sectorIsSensitive",
    "budgetBandLabelKey",
    "maxApplications",
  ];
  const read = Object.fromEntries(
    Object.entries(FIELDS).filter(([key]) => !stays.includes(key)),
  ) as Omit<
    CampaignRecordResponse["fields"],
    | "internalReference"
    | "sectorIsSensitive"
    | "budgetBandLabelKey"
    | "maxApplications"
  >;
  return { ...read, networks: ["instagram"] };
}

function campaignRecord(state: CampaignRecordState): CampaignRecordResponse {
  const draft = state === "corriger";
  const first = draft || state === "validation" ? null : at(20, 9, 30);
  return {
    asOf: state === "close" ? at(24, 10, 5) : at(24, 9, 52),
    id: CAMPAIGN_ID,
    brand: {
      accountId: BRAND_ID,
      name: "Terre & Thé",
      countryCode: "BE",
      preferredLanguage: "fr",
      owner: JULIEN_OWNER,
      verified: true,
      publishedCount: first === null ? 0 : 1,
    },
    cycle: {
      status: STATUSES[state],
      submittedAt: draft
        ? null
        : state === "validation"
          ? at(23, 16, 20)
          : at(19, 17, 2),
      createdAt: at(18, 15, 40),
      updatedAt: at(21, 11, 30),
      firstPublishedAt: first,
      pausedAt: state === "pause" ? at(24, 9, 10) : null,
      pauseOrigin: state === "pause" ? "brand" : null,
      closedAt: state === "close" ? at(24, 10, 2) : null,
      owner: JULIEN_OWNER,
      snapshotVersion: first === null ? null : 2,
    },
    fields: FIELDS,
    alerts: [],
    duplicateOf: null,
    entries: entriesOf(state),
    interventions: interventionsOf(state),
    // the link to what a creator reads is drawn once a version exists
    creatorView:
      first === null ? null : { campaign: creatorCampaign(), brand: null },
  };
}

export const CAMPAIGN_RECORD_PATH = `/inscrits/campagnes/${CAMPAIGN_ID}`;

/**
 * Every read of the record answered with the mockup's content, then the page read again; for `corriger`, the fold
 * « Corriger un champ » opened as the agent does (the mockup opens its `details`).
 */
export async function showMockupCampaign(
  page: Page,
  state: CampaignRecordState,
): Promise<void> {
  await page.route(`**/api/v1/bo/campaigns/${CAMPAIGN_ID}`, (route) =>
    route.fulfill({ json: campaignRecord(state) }),
  );
  await page.route(`**/api/v1/bo/accounts/${BRAND_ID}/brand-logo`, (route) =>
    route.fulfill({ json: { logo: null } }),
  );
  await page.reload();
  await page.locator('[data-record-section="history"]').waitFor();
  if (state === "corriger") {
    const fold = page.locator('[data-act="correct"]');
    await fold.locator("summary").click();
    await fold.scrollIntoViewIfNeeded();
  }
  // the pointer leaves the page, so that no control is drawn hovered
  await page.mouse.move(0, 0);
  await page.clock.runFor(SETTLE_DELAY_MS);
  await page.evaluate(() => document.fonts.ready);
}
