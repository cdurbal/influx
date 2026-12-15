// The answers of the list of queue 1 as proto-bo-listes.html draws them (RUJ-02, RUJ-T4): the entries and the counters of
// the page, with the names and the figures of the mockup, so that its three states are compared on the same content
// whatever the shared local database holds. Instants are given from « Arrêté à 09 h 41 » on the 22/11/2026, in the zone
// of the browser, as the mockup writes them.
import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { SETTLE_DELAY_MS } from "./neutralize";

const AS_OF = new Date(2026, 10, 22, 9, 41);

function at(minutes: number): string {
  return new Date(AS_OF.getTime() + minutes * 60_000).toISOString();
}

type Entry = {
  name: string;
  /** Minutes from the instant of the page to the deadline: negative when past. */
  due: number;
  kind: "submission" | "revision";
  fields: readonly string[];
  country: string;
  completeness: number;
  owner: string | null;
  holder: [name: string, hour: number, minute: number] | null;
  alerts: readonly string[];
};

const ENTRIES: readonly Entry[] = [
  {
    name: "Terre & Thé",
    due: -49,
    kind: "submission",
    fields: [],
    country: "BE",
    completeness: 80,
    owner: "Julien M.",
    holder: null,
    alerts: [],
  },
  {
    name: "Vélo Urbain Bruxelles",
    due: 176,
    kind: "submission",
    fields: [],
    country: "BE",
    completeness: 80,
    owner: "Julien M.",
    holder: ["Sofia R.", 9, 28],
    alerts: [],
  },
  {
    name: "Kintsugi Studio",
    due: 416,
    kind: "revision",
    fields: ["advertiser.presentation"],
    country: "FR",
    completeness: 80,
    owner: "Julien M.",
    holder: null,
    alerts: [],
  },
  {
    name: "Maison Azur",
    due: 1938,
    kind: "revision",
    fields: ["advertiser.presentation"],
    country: "FR",
    completeness: 82,
    owner: null,
    holder: null,
    alerts: [],
  },
  {
    name: "Atelier Lumen",
    due: 1938,
    kind: "revision",
    fields: ["advertiser.presentation"],
    country: "FR",
    completeness: 82,
    owner: null,
    holder: null,
    alerts: [],
  },
  {
    name: "Maison Céleste",
    due: 1938,
    kind: "submission",
    fields: [],
    country: "FR",
    completeness: 67,
    owner: null,
    holder: null,
    alerts: ["duplicate_brand"],
  },
];

/** A fixed identifier by rank, so that the address of each row is the same at every window and every run. */
function idOf(rank: number): string {
  return `00000000-0000-4000-8000-${String(rank + 1).padStart(12, "0")}`;
}

function rowOf(entry: Entry, rank: number) {
  return {
    id: idOf(rank),
    accountId: randomUUID(),
    kind: entry.kind,
    createdAt: at(-600),
    slaDueAt: at(entry.due),
    escalateAt: null,
    overdue: entry.due < 0,
    brandName: entry.name,
    legalName: null,
    countryCode: entry.country,
    completenessPercent: entry.completeness,
    modifiedFields: entry.fields,
    owner:
      entry.owner === null
        ? null
        : { accountId: randomUUID(), displayName: entry.owner },
    claim:
      entry.holder === null
        ? {
            holder: null,
            claimedAt: null,
            claimExpiresAt: null,
            heldByCaller: false,
          }
        : {
            holder: { accountId: randomUUID(), displayName: entry.holder[0] },
            claimedAt: new Date(
              2026,
              10,
              22,
              entry.holder[1],
              entry.holder[2],
            ).toISOString(),
            claimExpiresAt: at(30),
            heldByCaller: false,
          },
    alerts: entry.alerts,
  };
}

function counters(empty: boolean) {
  return {
    asOf: AS_OF.toISOString(),
    queues: [
      {
        queue: "profiles_advertiser",
        pending: empty ? 0 : 6,
        oldestCreatedAt: empty ? null : at(-595),
        overdue: empty ? 0 : 1,
        unclaimed: empty ? 0 : 5,
        lastDecidedAt: empty ? at(-29) : null,
        policy: {
          decisionMinutes: 480,
          claimTargetMinutes: 240,
          escalateAfterMinutes: null,
          businessHours: true,
        },
      },
    ],
  };
}

/**
 * The list of queue 1 answered with the mockup's six entries (or none), then the page read again; « Hors délai seuls » is
 * answered by the one overdue entry whatever the page asks, as the mockup's state `file-retard` shows it.
 */
export async function showMockupQueue(
  page: Page,
  state: "file" | "file-retard" | "file-vide",
): Promise<void> {
  const rows = ENTRIES.map((entry, rank) => rowOf(entry, rank));
  await page.route("**/api/v1/bo/queues/counters", (route) =>
    route.fulfill({ json: counters(state === "file-vide") }),
  );
  await page.route(
    "**/api/v1/bo/queues/profiles-advertiser/entries/search",
    (route) => {
      const body = route.request().postDataJSON() as { overdue?: string };
      const items =
        state === "file-vide"
          ? []
          : body.overdue === "true"
            ? rows.slice(0, 1)
            : rows;
      return route.fulfill({
        json: { asOf: AS_OF.toISOString(), items, nextCursor: null },
      });
    },
  );
  await page.reload();
  if (state === "file-vide") {
    await page.getByText("Aucune entrée à traiter.").waitFor();
  } else {
    await page.locator("main table tbody tr").first().waitFor();
    if (state === "file-retard") {
      await page.getByRole("button", { name: "Hors délai seuls" }).click();
      await page.getByText(/^1 entrée, filtres actifs/).waitFor();
    }
  }
  await page.clock.runFor(SETTLE_DELAY_MS);
  await page.evaluate(() => document.fonts.ready);
}
