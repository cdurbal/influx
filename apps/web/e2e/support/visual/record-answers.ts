// The answers of the record of a member account as proto-bo-fiche-compte.html draws it (RUK-03 for RUK-01 to 03; E06.1,
// E06.2): « Terre & Thé » in its states `marque`, `calme` and `corriger`, and « Léa Vandamme » (alias « Profil 93JMS4 ») in
// its state `createur`, so that the four states are compared on the same content whatever the shared local database
// holds. Each read of the record is answered: the record (its journaled read), the open entries, the badges, the targets
// of a verification and, for the brand, its campaigns and its logo (none: the plate of initials). Instants are given on
// the days of the mockup in the zone of the browser; the frozen clock reads 24/11/2026 at 09 h 00 (MOCKUP_INSTANT). What
// the API serves as a code stays a code: the screen words it. No visual is read: the frames wait for the gesture (RU-42).
import type { Page } from "@playwright/test";
import type {
  AccountCampaignsResponse,
  AccountDetailResponse,
  HistoryEvent,
} from "@influx/contracts/backoffice-accounts";
import type { AccountEntriesResponse } from "@influx/contracts/backoffice-queues";
import type {
  AccountBadgesResponse,
  AccountOpeningsResponse,
} from "@influx/contracts/verification";
import { SETTLE_DELAY_MS } from "./neutralize";

/** Fixed identifiers, so that the address of the page is the same at every window and every run. */
export const BRAND_RECORD_ID = "00000000-0000-4000-8000-000000000601";
export const CREATOR_RECORD_ID = "00000000-0000-4000-8000-000000000602";
const JULIEN = "00000000-0000-4000-8000-000000000611";
const CAMILLE = "00000000-0000-4000-8000-000000000612";
const SAMI = "00000000-0000-4000-8000-000000000613";

export type RecordState = "marque" | "calme" | "corriger" | "createur";

/** An instant of November 2026, in the zone of the browser. */
function at(day: number, hour: number, minute: number): string {
  return new Date(2026, 10, day, hour, minute).toISOString();
}

function on(month: number, day: number, year: number): string {
  return new Date(year, month - 1, day, 12, 0).toISOString();
}

const JULIEN_OWNER = { accountId: JULIEN, displayName: "Julien" };
const CAMILLE_OWNER = { accountId: CAMILLE, displayName: "Camille D." };

let seq = 1000;
function event(
  occurredAt: string,
  eventType: string,
  actor: "member" | "agent" | "system",
  name: string | null = null,
  actorAccountId: string | null = null,
): HistoryEvent {
  seq -= 1;
  return {
    seq,
    occurredAt,
    eventType,
    actorType: actor,
    actorAccountId,
    actorDisplayName: actor === "agent" ? name : null,
    details: [],
  };
}

function read(occurredAt: string, name: string, id: string): HistoryEvent {
  return event(occurredAt, "history.account_read", "agent", name, id);
}

const SYNCED = (lastAttemptAt: string) =>
  ({
    state: "synced",
    nature: "success",
    cause: "synced",
    setting: null,
    retryAt: null,
    lastAttemptAt,
  }) as const;

/** « Terre & Thé », a brand of Belgium (states `marque`, `calme`, `corriger`). */
function brandRecord(state: RecordState): AccountDetailResponse {
  const calm = state === "calme";
  return {
    account: {
      id: BRAND_RECORD_ID,
      createdAt: at(18, 10, 0),
      role: "advertiser",
      status: "active",
      countryCode: "BE",
      preferredLanguage: "fr",
      declaredStatus: "business",
      source: {
        viaInvitation: false,
        utmSource: "linkedin",
        utmMedium: "social",
        utmCampaign: "lancement-be",
        referrerDomain: null,
        heardFrom: null,
      },
      consent: {
        granted: true,
        occurredAt: at(18, 10, 0),
        source: "signup_form",
      },
      sync: {
        brevo: SYNCED(at(22, 0, 54)),
        apollo: {
          state: "failed",
          nature: "failure",
          cause: "service_unavailable",
          setting: null,
          retryAt: at(24, 10, 54),
          lastAttemptAt: at(22, 0, 54),
        },
      },
      owner: JULIEN_OWNER,
      lastSeenAt: at(22, 0, 53),
      publicName: "Terre & Thé",
      email: "contact@terre-et-the.example",
      emailStatus: "deliverable",
      companyName: "Terre et Thé SRL",
      suspendedAt: null,
      deletedAt: null,
    },
    ownership: [
      {
        agentAccountId: JULIEN,
        agentDisplayName: "Julien",
        assignedAt: at(18, 10, 0),
        unassignedAt: null,
        reasonCode: "signup_assignment",
      },
    ],
    invitation: null,
    brand: {
      contact: {
        firstName: "Inès",
        role: "marketing",
        email: "ines@terre-et-the.example",
        phone: "+32 2 555 01 23",
        url: null,
      },
      profile: {
        status: "published",
        completenessPercent: 80,
        primarySector: "food_beverages",
        changedFields: calm
          ? []
          : ["advertiser.presentation", "advertiser.primary_sector"],
        decisions: [
          {
            outcome: "published",
            decidedAt: at(19, 10, 12),
            decidedBy: JULIEN_OWNER,
            late: false,
            reasonCode: null,
          },
          {
            outcome: "rejected",
            decidedAt: at(18, 15, 40),
            decidedBy: JULIEN_OWNER,
            late: false,
            reasonCode: "presentation_insufficient",
          },
        ],
        hasMoreDecisions: false,
      },
      publicView: {
        companyName: "Terre & Thé",
        tagline:
          "Thés et infusions bio, cultivés en Belgique, pour les moments calmes de la journée.",
        hasLogo: false,
        primarySector: "food_beverages",
        secondarySectors: [],
        companySize: null,
        country: "BE",
        targetMarkets: ["BE"],
        workingLanguages: ["fr"],
        presentation:
          "Terre & Thé cultive et assemble des thés et des infusions biologiques en Belgique depuis 2019.",
        topics: [],
        networks: [],
        formats: [],
        audienceCountries: [],
        usageRights: [],
        exclusivityBand: null,
        collaborationRhythm: null,
        offersNonMonetary: null,
        contactRole: "marketing",
        badge: null,
        firstPublishedYear: 2026,
      },
    },
    creator: null,
    dataRequests: [],
    history: {
      events: [
        event(
          at(24, 8, 41),
          "ownership.assigned",
          "agent",
          "Camille D.",
          CAMILLE,
        ),
        read(at(24, 8, 40), "Camille D.", CAMILLE),
        read(at(24, 8, 30), "Camille D.", CAMILLE),
        read(at(24, 8, 10), "Julien", JULIEN),
        event(at(23, 16, 20), "lead.updated", "member"),
        read(at(23, 15, 0), "Julien", JULIEN),
        read(at(23, 14, 0), "Sami R.", SAMI),
        event(at(22, 0, 54), "elevated.leads.drain_outbox", "system"),
        event(at(22, 0, 53), "lead.updated", "member"),
        read(at(22, 9, 0), "Julien", JULIEN),
        event(
          at(19, 10, 12),
          "ownership.reassigned",
          "agent",
          "Julien",
          JULIEN,
        ),
      ],
      nextBefore: 900,
    },
  };
}

/** « Léa Vandamme », a creator of Belgium, alias « Profil 93JMS4 » (state `createur`). */
function creatorRecord(): AccountDetailResponse {
  return {
    account: {
      id: CREATOR_RECORD_ID,
      createdAt: at(12, 10, 0),
      role: "creator",
      status: "active",
      countryCode: "BE",
      preferredLanguage: "fr",
      declaredStatus: "individual",
      source: {
        viaInvitation: true,
        utmSource: null,
        utmMedium: null,
        utmCampaign: null,
        referrerDomain: null,
        heardFrom: null,
      },
      consent: {
        granted: true,
        occurredAt: at(12, 10, 0),
        source: "signup_form",
      },
      sync: { brevo: SYNCED(at(22, 0, 54)), apollo: SYNCED(at(12, 10, 3)) },
      owner: CAMILLE_OWNER,
      lastSeenAt: at(24, 8, 15),
      publicName: "Profil 93JMS4",
      email: "lea.vandamme@example.be",
      emailStatus: "deliverable",
      companyName: null,
      suspendedAt: null,
      deletedAt: null,
    },
    ownership: [
      {
        agentAccountId: CAMILLE,
        agentDisplayName: "Camille D.",
        assignedAt: at(12, 10, 0),
        unassignedAt: null,
        reasonCode: "invitation",
      },
    ],
    invitation: { invitedBy: CAMILLE_OWNER, invitedAt: at(10, 9, 0) },
    brand: null,
    creator: {
      networks: [
        {
          id: "00000000-0000-4000-8000-000000000621",
          networkCode: "instagram",
          isPrimary: true,
          awaitingValidation: false,
          followers: 23412,
          postsLast30Days: 14,
          avgComments: 87,
          engagementRateBp: 410,
          measuredAt: at(22, 14, 30),
          source: "agent_observed",
          handle: "lea.cuisine.saison",
          pseudonym: null,
          audienceShares: [
            { dimension: "country", code: "BE", sharePercent: 41 },
            { dimension: "country", code: "FR", sharePercent: 24 },
          ],
        },
        {
          id: "00000000-0000-4000-8000-000000000622",
          networkCode: "youtube",
          isPrimary: false,
          awaitingValidation: false,
          followers: 12870,
          postsLast30Days: 5,
          avgComments: 31,
          engagementRateBp: 260,
          measuredAt: at(20, 10, 0),
          source: "declared",
          handle: null,
          pseudonym: "Léa en cuisine",
          audienceShares: [],
        },
        {
          id: "00000000-0000-4000-8000-000000000623",
          networkCode: "tiktok",
          isPrimary: false,
          awaitingValidation: false,
          followers: 6204,
          postsLast30Days: 9,
          avgComments: 22,
          engagementRateBp: 330,
          measuredAt: at(20, 10, 0),
          source: "declared",
          handle: "lea.saison",
          pseudonym: null,
          audienceShares: [],
        },
      ],
      portfolio: {
        deposited: 6,
        pending: 1,
        visuals: [1, 2, 3].map((order) => ({
          id: `00000000-0000-4000-8000-00000000063${String(order)}`,
          order,
          width: 1080,
          height: 810,
        })),
      },
      identity: {
        legalFirstName: "Léa",
        legalLastName: "Vandamme",
        alias: "Profil 93JMS4",
      },
      topics: { primary: "food", secondary: [] },
      profile: {
        status: "published",
        completenessPercent: 100,
        changedFields: [],
        decisions: [
          {
            outcome: "published",
            decidedAt: at(13, 11, 5),
            decidedBy: CAMILLE_OWNER,
            late: false,
            reasonCode: null,
          },
        ],
        hasMoreDecisions: false,
      },
      // RUK-03b: the published profile serves its layer A, so that the record offers « Voir le profil anonyme »
      anonymousView: {
        alias: "93JMS4",
        headline: null,
        bio: null,
        primaryTopic: "food",
        secondaryTopics: [],
        tones: [],
        publicationLanguages: ["fr"],
        residenceCountry: "BE",
        travelScope: null,
        collaborationExperience: null,
        mainAudienceCountry: "BE",
        mainAudienceShareBand: "lt_50",
        audienceGenderBand: null,
        audienceBands: [],
        formats: [],
        usageRights: [],
        deliveryLead: null,
        maxExclusivity: null,
        acceptsNonMonetary: false,
        availability: null,
        firstPublishedMonth: "2026-11",
        networks: [],
        visuals: [1, 2, 3].map((order) => ({
          id: `00000000-0000-4000-8000-00000000063${String(order)}`,
          order,
          caption: null,
        })),
      },
    },
    dataRequests: [],
    history: {
      events: [
        event(at(24, 8, 15), "lead.updated", "member"),
        read(at(24, 8, 50), "Camille D.", CAMILLE),
        event(at(23, 18, 2), "consent.granted", "member"),
        read(at(23, 17, 0), "Julien", JULIEN),
        event(
          at(22, 14, 30),
          "ownership.assigned",
          "agent",
          "Camille D.",
          CAMILLE,
        ),
      ],
      nextBefore: 900,
    },
  };
}

function entriesOf(state: RecordState): AccountEntriesResponse {
  const asOf = at(24, 9, 0);
  if (state === "calme") {
    return { asOf, heldByCaller: false, items: [], more: false };
  }
  if (state === "createur") {
    return {
      asOf,
      heldByCaller: false,
      items: [
        {
          queue: "verification_creators",
          entryId: "00000000-0000-4000-8000-000000000641",
          createdAt: at(23, 18, 2),
          slaDueAt: at(24, 18, 2),
          overdue: false,
          holder: null,
          heldByCaller: false,
        },
        {
          queue: "portfolio_moderation",
          entryId: "00000000-0000-4000-8000-000000000642",
          createdAt: at(24, 8, 15),
          slaDueAt: at(25, 8, 15),
          overdue: false,
          holder: null,
          heldByCaller: false,
        },
      ],
      more: false,
    };
  }
  return {
    asOf,
    heldByCaller: false,
    items: [
      {
        queue: "profiles_advertiser",
        entryId: "00000000-0000-4000-8000-000000000643",
        createdAt: at(22, 0, 53),
        slaDueAt: at(23, 0, 53),
        overdue: true,
        holder: CAMILLE_OWNER,
        heldByCaller: false,
      },
      {
        queue: "campaigns",
        entryId: "00000000-0000-4000-8000-000000000644",
        createdAt: at(23, 16, 20),
        slaDueAt: at(24, 16, 20),
        overdue: false,
        holder: null,
        heldByCaller: false,
      },
    ],
    more: false,
  };
}

function badge(
  id: string,
  level: "account_verified" | "audience_verified" | "brand_verified",
  networkCode: string | null,
  grantedAt: string,
  grantedBy: { accountId: string; displayName: string },
  expiresAt: string | null,
): AccountBadgesResponse["badges"][number] {
  return {
    id,
    level,
    networkCode,
    state: "active",
    grantedAt,
    grantedBy,
    expiresAt,
    endedAt: null,
    revokedAt: null,
    revocationReasonCode: null,
    pendingRevocation: null,
    dispute: null,
  };
}

function badgesOf(state: RecordState): AccountBadgesResponse {
  return {
    asOf: at(24, 9, 0),
    reasons: [],
    badges:
      state === "createur"
        ? [
            badge(
              "00000000-0000-4000-8000-000000000651",
              "account_verified",
              "instagram",
              at(13, 11, 0),
              CAMILLE_OWNER,
              null,
            ),
            badge(
              "00000000-0000-4000-8000-000000000652",
              "audience_verified",
              "instagram",
              at(22, 14, 30),
              CAMILLE_OWNER,
              on(2, 20, 2027),
            ),
            badge(
              "00000000-0000-4000-8000-000000000653",
              "account_verified",
              "youtube",
              at(13, 11, 10),
              CAMILLE_OWNER,
              null,
            ),
          ]
        : [
            badge(
              "00000000-0000-4000-8000-000000000654",
              "brand_verified",
              null,
              at(16, 11, 0),
              JULIEN_OWNER,
              on(2, 14, 2027),
            ),
          ],
  };
}

function openingsOf(state: RecordState): AccountOpeningsResponse {
  return {
    asOf: at(24, 9, 0),
    openings:
      state === "createur"
        ? ["instagram", "youtube", "tiktok"].map((networkCode, rank) => ({
            socialAccountId: `00000000-0000-4000-8000-00000000062${String(rank + 1)}`,
            networkCode,
            level: "account_verified" as const,
            request: null,
            brand: null,
          }))
        : [
            {
              socialAccountId: null,
              networkCode: null,
              level: "brand_verified" as const,
              request: null,
              brand: { hasWebsiteDomain: true, hasInternalDetails: true },
            },
          ],
  };
}

function campaignRow(
  id: string,
  title: string,
  status: "draft" | "pending_review" | "published",
  updatedAt: string,
): AccountCampaignsResponse["items"][number] {
  return {
    id,
    title,
    status,
    createdAt: updatedAt,
    updatedAt,
    submittedAt: status === "draft" ? null : updatedAt,
    firstPublishedAt: status === "published" ? updatedAt : null,
    applicationsCloseOn: null,
    startsOn: null,
    endsOn: null,
  };
}

const CAMPAIGNS: AccountCampaignsResponse = {
  items: [
    campaignRow(
      "00000000-0000-4000-8000-000000000661",
      "Collection printemps 2027",
      "pending_review",
      at(23, 16, 20),
    ),
    campaignRow(
      "00000000-0000-4000-8000-000000000662",
      "Lancement infusion glacée",
      "published",
      at(20, 9, 30),
    ),
    campaignRow(
      "00000000-0000-4000-8000-000000000663",
      "Coffret de fin d'année",
      "draft",
      at(19, 17, 2),
    ),
  ],
  nextCursor: null,
};

/** The address of the record of the state. */
export function recordPathOf(state: RecordState): string {
  return `/inscrits/${state === "createur" ? CREATOR_RECORD_ID : BRAND_RECORD_ID}`;
}

/**
 * Every read of the record answered with the mockup's content, then the page read again; for `corriger`, the fold
 * « Corriger statut, pays ou langue » opened as the agent does (the mockup opens its `details`).
 */
export async function showMockupRecord(
  page: Page,
  state: RecordState,
): Promise<void> {
  const creator = state === "createur";
  const id = creator ? CREATOR_RECORD_ID : BRAND_RECORD_ID;
  const base = `**/api/v1/bo/accounts/${id}`;
  await page.route(base, (route) =>
    route.fulfill({ json: creator ? creatorRecord() : brandRecord(state) }),
  );
  await page.route(`${base}?*`, (route) =>
    route.fulfill({ json: creator ? creatorRecord() : brandRecord(state) }),
  );
  await page.route(`${base}/entries`, (route) =>
    route.fulfill({ json: entriesOf(state) }),
  );
  await page.route(`${base}/badges`, (route) =>
    route.fulfill({ json: badgesOf(state) }),
  );
  await page.route(`${base}/verification-requests`, (route) =>
    route.fulfill({ json: openingsOf(state) }),
  );
  await page.route(`${base}/campaigns/search`, (route) =>
    route.fulfill({ json: CAMPAIGNS }),
  );
  await page.route(`${base}/brand-logo`, (route) =>
    route.fulfill({ json: { logo: null } }),
  );
  await page.reload();
  await page.locator('[data-record-section="badges"] table').waitFor();
  if (state === "corriger") {
    const fold = page.locator('[data-record-group="rare"] details').first();
    await fold.locator("summary").click();
    await fold.scrollIntoViewIfNeeded();
  }
  // the pointer leaves the page, so that no control is drawn hovered
  await page.mouse.move(0, 0);
  await page.clock.runFor(SETTLE_DELAY_MS);
  await page.evaluate(() => document.fonts.ready);
}
