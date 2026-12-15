// Queue 4, "vérifications", in words (docs/mvp/08 RG62 to RG64, RG66, CA42 to CA44; 17b §3.7; L2E-21): pure
// functions of src/components/verification-queue-view.ts and queue-view-model.ts, without a browser. The
// server says what is overdue and who holds what; these only word and gather. The list carries no
// handle, no figure and no code: a line has none to word.
import { describe, expect, it } from "vitest";
import type { VerificationQueueEntryRow } from "@influx/contracts/verification";
import {
  QUEUE_ADDRESS,
  filtersOf,
  searchBodyOf,
  linkLabel,
  lockShort,
  rowNotes,
  FIRST_PAGE,
} from "../src/components/queue-view-model";
import {
  ageWords,
  networkWords,
  sortedColumnOf,
  sortOf,
  sortWords,
  VERIFICATION_VIEW_ADDRESS,
  verificationName,
  verificationNotes,
  verificationOwnFilters,
} from "../src/components/verification-queue-view";
import { messages } from "../src/messages/fr";

const t = messages.verificationQueue;
const AS_OF = "2026-11-08T10:00:00.000Z";
const PERSON = "7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22";

function reader(address: string): (name: string) => string | null {
  const search = new URLSearchParams(address);
  return (name) => search.get(name);
}

function claimOf(
  changes: Partial<VerificationQueueEntryRow["claim"]> = {},
): VerificationQueueEntryRow["claim"] {
  return {
    holder: null,
    claimedAt: null,
    claimExpiresAt: null,
    heldByCaller: false,
    ...changes,
  };
}

describe("L2E-21: the two views of queue 4 and their filters (RG61, RG62, CA43)", () => {
  it("gives each view its own address and the dashboard the three queues, never a mixed screen", () => {
    expect(VERIFICATION_VIEW_ADDRESS).toEqual({
      creators: "/files/verifications-createurs",
      brands: "/files/verifications-marques",
    });
    expect(QUEUE_ADDRESS).toEqual({
      profiles_advertiser: "/files/profils-marque",
      verification_creators: VERIFICATION_VIEW_ADDRESS.creators,
      verification_brands: VERIFICATION_VIEW_ADDRESS.brands,
      verification_disputes: "/files/contestations",
      identity_change_review: "/files/identifiants-modifies",
    });
    expect(t.creators.tableLabel).not.toBe(t.brands.tableLabel);
    expect(t.creators.lead).not.toBe(t.brands.lead);
  });

  it("offers a creator the sort, the level, the network and the re-examination; a brand the sort and the re-examination only", () => {
    const keys = (view: "creators" | "brands") =>
      verificationOwnFilters(view).map((filter) => filter.key);
    expect(keys("creators")).toEqual(["sort", "level", "network", "reexamine"]);
    expect(keys("brands")).toEqual(["sort", "reexamine"]);
    const creators = verificationOwnFilters("creators");
    // the level of a creator is one of two, never the brand's; the sorts of RG62 follow the default
    expect(
      creators
        .find((filter) => filter.key === "level")
        ?.options.map((o) => o.value),
    ).toEqual(["account_verified", "audience_verified"]);
    expect(
      creators
        .find((filter) => filter.key === "sort")
        ?.options.map((o) => o.value),
    ).toEqual(["sla", "level", "network"]);
    expect(creators[0]?.emptyLabel).toBe(t.sorts.age);
    expect(
      verificationOwnFilters("brands")[0]?.options.map((o) => o.value),
    ).toEqual(["sla"]);
  });

  it("keeps in the address the filters a view offers and drops the others, carried to the server in the body", () => {
    const own = verificationOwnFilters("creators");
    const found = filtersOf(
      reader(
        "sort=sla&level=audience_verified&network=tiktok&reexamine=true&holder=me&kind=revision",
      ),
      own,
    );
    expect(found).toEqual({
      holder: "me",
      sort: "sla",
      level: "audience_verified",
      network: "tiktok",
      reexamine: "true",
    });
    // a brand level is dropped, and a creator's sort is no brand's: never sent
    expect(filtersOf(reader("level=brand_verified"), own)).toEqual({});
    expect(
      filtersOf(
        reader("sort=network&level=audience_verified"),
        verificationOwnFilters("brands"),
      ),
    ).toEqual({});
    expect(searchBodyOf(found, {}, FIRST_PAGE, 50)).toEqual({
      ...found,
      limit: 50,
    });
  });

  it("reads the sort in force, the oldest first by default, and marks the column it follows", () => {
    expect(sortOf({}, "creators")).toBe("age");
    expect(sortOf({ sort: "network" }, "creators")).toBe("network");
    // a brand has no network sort: the default
    expect(sortOf({ sort: "network" }, "brands")).toBe("age");
    expect(sortedColumnOf("age")).toBe("submitted");
    expect(sortedColumnOf("sla")).toBe("due");
    expect(sortedColumnOf("level")).toBe("level");
    expect(sortedColumnOf("network")).toBe("network");
    // the line over the table says the sort after the count, in plural like the entries it counts
    expect(sortWords({}, "creators")).toBe(
      "triées par ancienneté, la plus ancienne d’abord",
    );
    expect(sortWords({ sort: "sla" }, "brands")).toBe(
      "triées par échéance, la plus proche d’abord",
    );
  });
});

describe("L2E-21: a line in words (RG63, RG64)", () => {
  it("words a network, a brand having none, an unknown code as it is", () => {
    expect(networkWords("instagram")).toBe("Instagram");
    expect(networkWords(null)).toBe(t.noNetwork);
    expect(networkWords("bluesky")).toBe("bluesky");
  });

  it("words the age from the instant of the database, never the browser's clock", () => {
    expect(ageWords({ submittedAt: "2026-11-08T07:48:00.000Z" }, AS_OF)).toBe(
      "2 h 12",
    );
    expect(ageWords({ submittedAt: "2026-11-05T10:00:00.000Z" }, AS_OF)).toBe(
      "3 j",
    );
  });

  it("says the lock in the form of the mockup, « Marie · 09 h 28 », never a technical error (RG64)", () => {
    expect(lockShort({ claim: claimOf() })).toBeNull();
    expect(
      lockShort({
        claim: claimOf({
          holder: { accountId: PERSON, displayName: "Marie" },
          claimedAt: "2026-11-08T08:28:00.000Z",
        }),
      }),
    ).toMatch(/^Marie · \d{2} h \d{2}$/);
    expect(
      lockShort({
        claim: claimOf({
          holder: { accountId: PERSON, displayName: "Marie" },
          heldByCaller: true,
        }),
      }),
    ).toBe("Vous");
    expect(
      lockShort({
        claim: claimOf({ holder: { accountId: PERSON, displayName: null } }),
      }),
    ).toBe("Un collègue");
  });

  it("writes the alerts and the re-examination beside the name, in clear, each a mention, and nothing when there is none (RG63, RG50)", () => {
    expect(verificationNotes({ alerts: [], reexamine: null })).toEqual([]);
    const notes = verificationNotes({
      alerts: ["prior_rejections", "same_handle_elsewhere"],
      reexamine: {
        reasonCode: "network_unreachable",
        reexaminedAt: "2026-11-08T08:00:00.000Z",
      },
    });
    expect(notes).toHaveLength(3);
    expect(notes[0]).toBe("refus antérieurs sur ce réseau et ce niveau");
    expect(notes[1]).toBe("un autre compte déclare le même identifiant");
    expect(notes[2]).toMatch(/^à réexaminer : réseau injoignable, depuis /);
    // the gap between declared and observed exists after the agent typed: no word of it in a list
    expect(notes.join(" ")).not.toMatch(/écart|déclaré|observé/i);
  });

  it("names a line by the alias or the trading name, with a word when it has none", () => {
    expect(verificationName({ displayName: "Marlin" }, "creators")).toBe(
      "Marlin",
    );
    expect(verificationName({ displayName: null }, "creators")).toBe(
      t.creators.unnamed,
    );
    expect(verificationName({ displayName: null }, "brands")).toBe(
      t.brands.unnamed,
    );
  });
});

describe("RUJ-03: the mentions beside the name, the name of the link and the words of the deadline (RG66, CA42, E05c-Q10)", () => {
  const facts = (escalateAt: string | null) => ({
    overdue: false,
    slaDueAt: "2026-11-08T12:00:00.000Z",
    escalateAt,
    claim: claimOf(),
  });

  it("adds the age beyond the threshold after the alerts, and nothing to a row that has neither", () => {
    expect(rowNotes(facts(null), AS_OF, [])).toEqual([]);
    expect(rowNotes(facts("2026-11-08T11:00:00.000Z"), AS_OF, [])).toEqual([]);
    expect(rowNotes(facts("2026-11-08T09:00:00.000Z"), AS_OF, [])).toEqual([
      messages.queueList.escalatedShort,
    ]);
    expect(
      rowNotes(facts("2026-11-08T09:00:00.000Z"), AS_OF, [
        "coordonnée possible",
      ]),
    ).toEqual(["coordonnée possible", messages.queueList.escalatedShort]);
  });

  it("names the link of a row by what it opens, then its alerts, so that a reader who skips the cells hears them", () => {
    expect(linkLabel("Ouvrir la demande de Noa", [])).toBe(
      "Ouvrir la demande de Noa",
    );
    expect(linkLabel("Ouvrir la demande de Noa", ["a", "b"])).toBe(
      "Ouvrir la demande de Noa — a, b",
    );
  });

  it("says « Échéance » in the three lists of the verifications, never « SLA » (E05c-Q10)", () => {
    const words = JSON.stringify([
      messages.verificationQueue,
      messages.disputeQueue,
      messages.identifierQueue,
    ]);
    expect(words).not.toMatch(/SLA/);
    expect(t.columns.due).toBe("Échéance");
    expect(messages.disputeQueue.columns.due).toBe("Échéance");
    expect(messages.identifierQueue.columns.due).toBe("Échéance");
  });
});
