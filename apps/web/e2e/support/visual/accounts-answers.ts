// The answers of the list of the registered members as proto-bo-listes.html draws it (RUJ-04, RUJ-T4): the eight rows of
// its first page, with the names and the figures of the mockup, or the one row of its search by address, so that its two
// states are compared on the same content whatever the shared local database holds. The overview that serves the line
// of the failures answers with the mockup's three (two at Brevo, one at Apollo). Instants are given on the 24/11/2026
// in the zone of the browser, as the mockup writes its dates.
import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { OVERVIEW } from "./dashboard-answers";
import { SETTLE_DELAY_MS } from "./neutralize";

type Sync =
  "synced" | "pending" | "failed" | "not_attempted" | "country_excluded";

type Member = {
  name: string | null;
  role: "advertiser" | "creator";
  country: string;
  language: "fr" | "en";
  consent: boolean | null;
  brevo: Sync;
  apollo: Sync;
  owner: string | null;
  day: number;
};

const MEMBERS: readonly Member[] = [
  {
    name: "Maison Azur",
    role: "advertiser",
    country: "FR",
    language: "fr",
    consent: true,
    brevo: "pending",
    apollo: "pending",
    owner: null,
    day: 24,
  },
  {
    name: "Profil 93JMS4",
    role: "creator",
    country: "BE",
    language: "fr",
    consent: true,
    brevo: "failed",
    apollo: "synced",
    owner: "Julien M.",
    day: 23,
  },
  {
    name: "Vélo Urbain Bruxelles",
    role: "advertiser",
    country: "BE",
    language: "fr",
    consent: true,
    brevo: "synced",
    apollo: "failed",
    owner: "Julien M.",
    day: 23,
  },
  {
    name: "Profil 6C2RTM",
    role: "creator",
    country: "FR",
    language: "fr",
    consent: null,
    brevo: "failed",
    apollo: "not_attempted",
    owner: "Julien M.",
    day: 22,
  },
  {
    name: "Profil 7K3MQA",
    role: "creator",
    country: "FR",
    language: "fr",
    consent: true,
    brevo: "synced",
    apollo: "synced",
    owner: "Julien M.",
    day: 22,
  },
  {
    name: "Kintsugi Studio",
    role: "advertiser",
    country: "FR",
    language: "fr",
    consent: true,
    brevo: "synced",
    apollo: "country_excluded",
    owner: "Julien M.",
    day: 22,
  },
  {
    name: "Profil 4FD8LZ",
    role: "creator",
    country: "BE",
    // the mockup writes « néerlandais »: the application has two languages
    language: "en",
    consent: true,
    brevo: "synced",
    apollo: "synced",
    owner: null,
    day: 21,
  },
  {
    name: "Terre & Thé",
    role: "advertiser",
    country: "BE",
    language: "fr",
    consent: true,
    brevo: "synced",
    apollo: "synced",
    owner: "Julien M.",
    day: 21,
  },
];

function syncOf(state: Sync) {
  const base = {
    nature: "success",
    cause: "synced",
    setting: null,
    retryAt: null,
    lastAttemptAt: null,
  };
  switch (state) {
    case "synced":
      return { ...base, state: "synced" };
    case "pending":
      return {
        ...base,
        state: "pending",
        nature: "in_progress",
        cause: "waiting",
      };
    case "failed":
      return {
        ...base,
        state: "failed",
        nature: "failure",
        cause: "other_failure",
      };
    case "not_attempted":
      return {
        ...base,
        state: "not_attempted",
        nature: "in_progress",
        cause: "not_attempted",
      };
    case "country_excluded":
      return {
        ...base,
        state: "skipped",
        nature: "normal_case",
        cause: "country_excluded",
      };
  }
}

/** A fixed identifier by rank, so that the address of each row is the same at every window and every run. */
function idOf(rank: number): string {
  return `00000000-0000-4000-8000-${String(rank + 1).padStart(12, "0")}`;
}

function rowOf(member: Member, rank: number, named: boolean) {
  const created = new Date(2026, 10, member.day, 10, 0).toISOString();
  return {
    id: idOf(rank),
    createdAt: created,
    role: member.role,
    status: "active",
    countryCode: member.country,
    preferredLanguage: member.language,
    declaredStatus: member.role === "advertiser" ? "business" : "individual",
    source: {
      viaInvitation: false,
      utmSource: null,
      utmMedium: null,
      utmCampaign: null,
      referrerDomain: null,
      heardFrom: null,
    },
    consent:
      member.consent === null
        ? null
        : {
            granted: member.consent,
            occurredAt: created,
            source: "signup_form",
          },
    sync: { brevo: syncOf(member.brevo), apollo: syncOf(member.apollo) },
    owner:
      member.owner === null
        ? null
        : { accountId: randomUUID(), displayName: member.owner },
    lastSeenAt: null,
    // an answer searched by an address names nobody (S-2)
    publicName: named ? member.name : null,
  };
}

/**
 * The list answered with the mockup's eight rows and a page after (`inscrits`), or with its one row found by an address
 * (`inscrits-recherche`); the overview says the three failures; then the page read again.
 */
export async function showMockupAccounts(
  page: Page,
  state: "inscrits" | "inscrits-recherche",
): Promise<void> {
  const searched = state === "inscrits-recherche";
  await page.route("**/api/v1/bo/queues/overview", (route) =>
    route.fulfill({ json: OVERVIEW }),
  );
  await page.route("**/api/v1/bo/accounts/search", (route) => {
    const body = route.request().postDataJSON() as { email?: string };
    return route.fulfill({
      json:
        body.email === undefined
          ? {
              items: MEMBERS.map((member, rank) => rowOf(member, rank, true)),
              nextCursor: "next-page",
              search: "none",
            }
          : {
              items: MEMBERS.slice(0, 1).map((member, rank) =>
                rowOf(member, rank, false),
              ),
              nextCursor: null,
              search: "exact",
            },
    });
  });
  await page.reload();
  await page.locator("main table tbody tr").first().waitFor();
  if (searched) {
    // the term is typed and sent as an agent does; the answer is the mockup's one row
    const field = page.getByLabel("Rechercher par adresse", { exact: true });
    await field.fill("claire.morel@example.test");
    await field.press("Enter");
    await page.getByText(/^1 inscrit pour cette adresse/).waitFor();
  }
  await page.getByText("3 échecs de synchronisation à traiter.").waitFor();
  await page.clock.runFor(SETTLE_DELAY_MS);
  await page.evaluate(() => document.fonts.ready);
}
