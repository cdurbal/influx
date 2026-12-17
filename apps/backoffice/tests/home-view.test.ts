// The pure side of the dashboard E04.1 (docs/mvp/jalons/ruj; RUJ-01b): the lines of « Files », the delay,
// the groups of alerts, the ages, what « Actualiser » changed. No browser, no network.
import type { Alert } from "@influx/contracts/backoffice-actions";
import type { QueueOverviewResponse } from "@influx/contracts/backoffice-queues";
import { describe, expect, it } from "vitest";
import { entryHrefOf } from "../src/components/bo-nav";
import {
  ageWords,
  alertCountsOf,
  alertGroupsOf,
  belowObjective,
  changesOf,
  changeWords,
  delayLineOf,
  fileRowsOf,
  oldestOf,
  sinceWords,
} from "../src/components/home-view";
import {
  formatDateTime,
  formatShortDateTime,
  formatTime,
} from "../src/components/view-model";

const AS_OF = "2026-11-22T09:41:00.000Z";

function queue(
  code: QueueOverviewResponse["queues"][number]["queue"],
  changes: Partial<QueueOverviewResponse["queues"][number]> = {},
): QueueOverviewResponse["queues"][number] {
  return {
    queue: code,
    pending: 6,
    oldestCreatedAt: "2026-11-21T23:46:00.000Z",
    overdue: 1,
    unclaimed: 5,
    lastDecidedAt: null,
    policy: {
      decisionMinutes: 480,
      claimTargetMinutes: null,
      escalateAfterMinutes: null,
      businessHours: true,
    },
    ...changes,
  };
}

function overview(
  changes: Partial<QueueOverviewResponse> = {},
): QueueOverviewResponse {
  return {
    asOf: AS_OF,
    queues: [
      queue("profiles_advertiser"),
      queue("identity_change_review", {
        pending: 0,
        oldestCreatedAt: null,
        overdue: 0,
        unclaimed: 0,
      }),
    ],
    syncFailures: { brevo: 2, apollo: 1, oldestAt: "2026-11-21T07:41:00.000Z" },
    dualControl: { pending: 2, oldestRequestedAt: "2026-11-22T08:22:00.000Z" },
    totals: { pending: 11, overdue: 1 },
    ...changes,
  };
}

function alert(changes: Partial<Alert> = {}): Alert {
  return {
    code: "AL21",
    cause: "rate_limited",
    destination: null,
    setting: null,
    count: 1,
    since: "2026-11-21T09:54:00.000Z",
    ...changes,
  };
}

describe("E04.1-T05, E04.1-CA16: the lines of « Files »", () => {
  it("keeps the order served, then the failures and the actions, with no figure made up", () => {
    const rows = fileRowsOf(overview());
    expect(rows.map((row) => [row.section, row.pending, row.oldest])).toEqual([
      ["brandReviewQueue", 6, "9 h 55"],
      ["identifierChanges", 0, null],
      ["syncFailures", 3, "1 j 2 h"],
      ["dualControl", 2, "1 h 19"],
    ]);
    // nothing serves their late entries nor their claims (invariant 7, E04.1-CA16)
    for (const row of rows.slice(2)) {
      expect([row.overdue, row.unclaimed]).toEqual([null, null]);
    }
    expect(rows[2]?.href).toBe("/files/echecs-synchronisation");
    expect(rows[3]?.href).toBe("/double-validation");
  });

  it("RUJ-T5: holds no line of actions when the answer says nothing of them (an agent, CA63)", () => {
    expect(
      fileRowsOf(overview({ dualControl: null })).map((row) => row.section),
    ).not.toContain("dualControl");
  });

  it("links an entry to the decision screen of its queue", () => {
    expect(entryHrefOf("profiles_creator", "abc")).toBe(
      "/files/profils-createur/abc",
    );
    expect(entryHrefOf("team_selection", "abc")).toBe(
      "/files/selections-equipe/abc",
    );
  });

  it("E04-Q14: writes the delay the queues share, then each exception by name", () => {
    const hours = {
      decisionMinutes: 480,
      claimTargetMinutes: null,
      escalateAfterMinutes: null,
      businessHours: true,
    };
    expect(delayLineOf(overview().queues)).toBe(
      "Délai de décision : 8 h ouvrées",
    );
    expect(
      delayLineOf([
        queue("profiles_advertiser"),
        queue("profiles_creator"),
        queue("verification_disputes", {
          policy: { ...hours, decisionMinutes: 2880, businessHours: false },
        }),
      ]),
    ).toBe(
      "Délai de décision : 8 h ouvrées, sauf Contestations de badge : 2 j en continu",
    );
    expect(delayLineOf([])).toBeNull();
  });
});

describe("E04.1-T06: the ages, the hour and the alerts", () => {
  it("writes an age in minutes, hours, then days, never negative", () => {
    const ages = [49, 1_439, 1_440, 1_560].map((minutes) =>
      ageWords(
        new Date(Date.parse(AS_OF) - minutes * 60_000).toISOString(),
        AS_OF,
      ),
    );
    expect(ages).toEqual(["49 min", "23 h 59", "1 j", "1 j 2 h"]);
    expect(ageWords("2026-11-22T10:00:00.000Z", AS_OF)).toBe("0 min");
  });

  it("E04-Q16: writes every hour « 09 h 41 », with its day and with or without its year", () => {
    const local = new Date(2026, 10, 22, 9, 41).toISOString();
    expect(formatTime(local)).toBe("09 h 41");
    expect(formatDateTime(local)).toBe("22/11/2026 à 09 h 41");
    expect(formatShortDateTime(local)).toBe("22/11 09 h 41");
  });

  it("E04-Q12: stops at the oldest instant served, and at none before a first answer", () => {
    expect(oldestOf([AS_OF, undefined, "2026-11-22T09:40:00.000Z"])).toBe(
      "2026-11-22T09:40:00.000Z",
    );
    expect(oldestOf([null, undefined])).toBeNull();
  });

  it("E04.1-CA17: makes one line of a code and sentence, AL21 first, and counts every alert", () => {
    const accounts = ["a", "b", "c"].map((id, index) =>
      alert({
        accountId: id,
        brandName: index === 2 ? null : `Marque ${id}`,
        since: `2026-11-21T1${index}:00:00.000Z`,
      }),
    );
    const data = {
      evaluatedAt: AS_OF,
      alerts: [
        alert({
          code: "AL26",
          cause: "queue_late",
          destination: "brevo" as const,
          count: 50,
        }),
        ...accounts,
      ],
      newBrowserSignIns: [
        {
          accountId: "d",
          firstName: "Camille",
          signedInAt: AS_OF,
          browser: "chrome.windows",
        },
      ],
      adminRoleGrants: [],
    };
    const [first, second] = alertGroupsOf(data.alerts);
    expect(first).toMatchObject({
      count: 3,
      since: "2026-11-21T10:00:00.000Z",
      accounts: [
        { id: "a", name: "Marque a" },
        { id: "b", name: "Marque b" },
        { id: "c", name: null },
      ],
    });
    expect(second?.alert.code).toBe("AL26");
    expect(alertCountsOf(data)).toEqual({ total: 5, groups: 3 });
  });

  it("says the largest measure of one account, never a sum of them", () => {
    const [group] = alertGroupsOf([
      alert({ cause: "distinct_profiles_served", count: 90 }),
      alert({ cause: "distinct_profiles_served", count: 120 }),
    ]);
    expect(group?.count).toBe(120);
  });

  it("says how long an alert has been open, then its day past a week", () => {
    expect(sinceWords("2026-11-21T09:54:00.000Z", AS_OF)).toBe(
      "depuis 23 h 47",
    );
    expect(sinceWords("2026-01-01T12:00:00.000Z", AS_OF)).toBe(
      "depuis le 01/01",
    );
  });

  it("05 RG79: a share under 99 % is under its objective, one without anyone is not", () => {
    expect(belowObjective({ synced: 98, eligible: 100 })).toBe(true);
    expect(belowObjective({ synced: 99, eligible: 100 })).toBe(false);
    expect(belowObjective({ synced: 0, eligible: 0 })).toBe(false);
  });
});

describe("E04.1-T06: what « Actualiser » changed", () => {
  it("says nothing changed, though the ages moved", () => {
    const changes = changesOf(
      overview(),
      overview({ asOf: "2026-11-22T09:43:00.000Z" }),
    );
    expect([...changes.keys]).toEqual([]);
    expect(changeWords(changes)).toBe("aucun changement.");
  });

  it("names the file of the one new entry and marks its numbers and the total", () => {
    const changes = changesOf(
      overview(),
      overview({
        queues: [
          queue("profiles_advertiser", { pending: 7, unclaimed: 6 }),
          ...overview().queues.slice(1),
        ],
        totals: { pending: 12, overdue: 1 },
      }),
    );
    expect([...changes.keys]).toEqual([
      "brandReviewQueue.pending",
      "brandReviewQueue.unclaimed",
      "total.pending",
    ]);
    expect(changeWords(changes)).toBe(
      "une nouvelle entrée dans Profils marque à valider.",
    );
  });

  it("counts the files that changed otherwise", () => {
    const one = changesOf(
      overview(),
      overview({ dualControl: { pending: 1, oldestRequestedAt: null } }),
    );
    expect(changeWords(one)).toBe("1 file a changé.");
    const two = changesOf(
      overview(),
      overview({
        dualControl: null,
        syncFailures: { brevo: 0, apollo: 0, oldestAt: null },
        queues: [
          queue("profiles_advertiser", { overdue: 2 }),
          ...overview().queues.slice(1),
        ],
      }),
    );
    expect(changeWords(two)).toBe("2 files ont changé.");
  });
});
