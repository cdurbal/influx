// What the queue of the synchronisation failures shows (E21.1; jalons/ruk/modele-archi.md §1; docs/mvp/05 RG99 to
// RG103, RG160 point 4): pure functions of src/components/sync-failures-view.ts, without a browser.
import type { AccountRow } from "@influx/contracts/backoffice-accounts";
import { describe, expect, it } from "vitest";
import {
  attemptWords,
  causeWords,
  failureFiltersOf,
  normalLinesOf,
  selectLabelsOf,
  viewOf,
} from "../src/components/sync-failures-view";

function reader(address: string): (name: string) => string | null {
  const params = new URLSearchParams(address);
  return (name) => params.get(name);
}

describe("E21.1-T02: the address of the queue", () => {
  it("opens « À traiter » unless it names the normal cases", () => {
    expect(viewOf(reader(""))).toBe("failures");
    expect(viewOf(reader("vue=autre"))).toBe("failures");
    expect(viewOf(reader("vue=cas-normaux"))).toBe("normal");
  });

  it("keeps a destination and a cause of the contract, and drops anything else, a normal cause included", () => {
    expect(
      failureFiltersOf(reader("destination=apollo&cause=quota_exceeded")),
    ).toEqual({ destination: "apollo", cause: "quota_exceeded" });
    expect(
      failureFiltersOf(reader("destination=autre&cause=no_consent&q=a")),
    ).toEqual({});
  });
});

describe("E21.1-T01, E21.1-CA04: the words of a line", () => {
  it("gives the cause in clear and the setting at fault, never a code (05 RG99, RG160 point 4)", () => {
    expect(causeWords({ cause: "service_unavailable", setting: null })).toBe(
      "Service indisponible",
    );
    expect(
      causeWords({
        cause: "configuration_missing",
        setting: "brevo_list_creators",
      }),
    ).toBe("Incident : réglage manquant — liste Brevo des créateurs");
  });

  it("writes the hour of an attempt of the day, its day too otherwise, and « — » when none is kept", () => {
    const asOf = new Date(2026, 10, 24, 10, 0).toISOString();
    expect(
      attemptWords(new Date(2026, 10, 24, 8, 12).toISOString(), asOf),
    ).toBe("08 h 12");
    expect(
      attemptWords(new Date(2026, 10, 23, 8, 12).toISOString(), asOf),
    ).toBe("23/11 08 h 12");
    expect(attemptWords(null, asOf)).toBe("—");
  });

  it("names each box by its account, and by its destination too when an account has two lines", () => {
    const labels = selectLabelsOf([
      { accountId: "a", destination: "brevo", publicName: "Maison Azur" },
      { accountId: "a", destination: "apollo", publicName: "Maison Azur" },
      { accountId: "b", destination: "brevo", publicName: null },
    ]);
    expect([...labels.values()]).toEqual([
      "Sélectionner Maison Azur, Brevo",
      "Sélectionner Maison Azur, Apollo",
      "Sélectionner Sans profil",
    ]);
  });
});

describe("E21.1-CA03: the normal cases (05 RG100, RG103)", () => {
  it("has one line by destination that is meant not to be sent, never an incident nor a failure", () => {
    const status = (state: string, nature: string, cause: string) => ({
      state,
      nature,
      cause,
      setting: null,
      retryAt: null,
      lastAttemptAt: null,
    });
    const row = (id: string, brevo: object, apollo: object) =>
      ({
        id,
        publicName: null,
        sync: { brevo, apollo },
      }) as unknown as AccountRow;
    expect(
      normalLinesOf([
        row(
          "a",
          status("failed", "failure", "other_failure"),
          status("skipped", "normal_case", "country_excluded"),
        ),
        row(
          "b",
          status("skipped", "incident", "configuration_missing"),
          status("synced", "success", "synced"),
        ),
      ]),
    ).toEqual([
      {
        accountId: "a",
        destination: "apollo",
        publicName: null,
        reason: "Pays exclu de la prospection Apollo",
      },
    ]);
  });
});
