// L4C-04 (docs/mvp/11 RG88; 13 RG27, RG35, RG50, RG107; 17b §2.2, §2.3; archives/jalons/l4c/modele.md §1, §4, §5): the pure parts
// of queue 8, without a browser. The list is worded with the labels of S-7 alone and keeps the order the server served
// (the entries past their deadline first, written in words), the search keeps from the address only what the base
// accepts, the empty states are the template's two (nothing waiting, nothing matches), the alerts and the measures
// are written from the answer, a figure never made up, no rate and no amount anywhere (D48, D78).
import type {
  IntroductionQueueCountersResponse,
  IntroductionQueueMeasuresResponse,
  IntroductionQueueRow,
} from "@influx/contracts/backoffice-introductions";
import { describe, expect, it } from "vitest";
import {
  activePlaceOf,
  navItemsOf,
  railCountersOf,
} from "../src/components/bo-nav";
import {
  alertLinesOf,
  brandWords,
  campaignWords,
  creatorWords,
  figuresOf,
  listRowOf,
  measureTablesOf,
  ORIGIN_FILTER,
  originWords,
  reasonWords,
  searchOf,
  secondsWords,
  weekWords,
} from "../src/components/introduction-queue-view";
import {
  dueShort,
  emptyWords,
  filtersOf,
  lockShort,
  rowStateOf,
} from "../src/components/queue-view-model";

const ASOF = "2026-12-23T10:00:00.000Z";
const AGENT = {
  accountId: "6f6a1f0e-0c5e-4a33-9d3e-1d6f3a5b7c01",
  displayName: "Marie D.",
};

function row(over: Partial<IntroductionQueueRow> = {}): IntroductionQueueRow {
  return {
    id: "0b7f3a0e-5a3b-4a52-8a6c-2d4e5f6a7b01",
    reference: "MER-2026-000118",
    origin: "brand_contact_request",
    tradingName: "Maison Lune",
    creatorAlias: "luna.studio",
    campaign: { title: "Été 2027", reference: "CAM-2026-000042" },
    createdAt: "2026-12-22T08:00:00.000Z",
    slaDueAt: "2026-12-23T12:05:00.000Z",
    overdue: false,
    claim: { holder: null, claimExpiresAt: null, heldByCaller: false },
    ...over,
  };
}

describe("the list of queue 8 (L4C-04)", () => {
  it("words a line with the labels of S-7 only, as plain text", () => {
    const line = row({
      tradingName: "Maison\u202ELune",
      creatorAlias: "lu\u0000na",
    });
    expect(brandWords(line)).toBe("MaisonLune");
    expect(creatorWords(line)).toBe("luna");
    expect(campaignWords(line)).toBe("Été 2027 · CAM-2026-000042");
    expect(originWords("creator_application")).toBe("Candidature");
    expect(originWords("brand_contact_request")).toBe("Demande de contact");
  });

  it("says what is missing instead of a blank, never an identifier", () => {
    const bare = row({ tradingName: null, creatorAlias: " ", campaign: null });
    expect(brandWords(bare)).toBe("Marque sans nom");
    expect(creatorWords(bare)).toBe("Créateur sans alias");
    expect(campaignWords(bare)).toBe("Sans campagne");
    expect(
      campaignWords(row({ campaign: { title: null, reference: null } })),
    ).toBe("Campagne sans titre");
  });

  it("writes the deadline in clear, in FR: in a duration, or past it in words", () => {
    const soon = listRowOf(row());
    expect(dueShort(soon, ASOF)).toEqual({ late: false, text: "dans 2 h 05" });
    const late = listRowOf(
      row({ overdue: true, slaDueAt: "2026-12-23T06:48:00.000Z" }),
    );
    expect(dueShort(late, ASOF)).toEqual({
      late: true,
      text: "hors délai · 3 h 12",
    });
    expect(rowStateOf(late)).toBe("overdue");
  });

  it("keeps the order the server served, the entries past their deadline first", () => {
    const served = [
      row({ id: "a", overdue: true, slaDueAt: "2026-12-22T09:00:00.000Z" }),
      row({ id: "b", overdue: true, slaDueAt: "2026-12-23T08:00:00.000Z" }),
      row({ id: "c" }),
    ];
    const rows = served.map(listRowOf);
    expect(rows.map((one) => one.id)).toEqual(["a", "b", "c"]);
    expect(rows.map((one) => one.overdue)).toEqual([true, true, false]);
  });

  it("names the holder without inventing the hour of the claim, and reads a free entry as free", () => {
    const held = listRowOf(
      row({
        claim: { holder: AGENT, claimExpiresAt: ASOF, heldByCaller: false },
      }),
    );
    expect(lockShort(held)).toBe("Marie D.");
    expect(rowStateOf(held)).toBe("held");
    expect(lockShort(listRowOf(row()))).toBeNull();
    expect(
      lockShort(
        listRowOf(
          row({
            claim: { holder: null, claimExpiresAt: ASOF, heldByCaller: true },
          }),
        ),
      ),
    ).toBe("Vous");
  });

  it("holds a proposal without deadline on its creation instant and says it has none", () => {
    const proposal = listRowOf(
      row({ origin: "influx_proposal", slaDueAt: null }),
    );
    expect(proposal.hasDeadline).toBe(false);
    expect(proposal.slaDueAt).toBe(proposal.createdAt);
    expect(listRowOf(row()).hasDeadline).toBe(true);
  });

  it("carries no field of identity, amount nor rate beyond the labels", () => {
    const keys = Object.keys(listRowOf(row())).sort();
    expect(keys).toEqual(
      [
        "campaign",
        "claim",
        "createdAt",
        "creatorAlias",
        "escalateAt",
        "hasDeadline",
        "id",
        "origin",
        "overdue",
        "reference",
        "slaDueAt",
        "tradingName",
      ].sort(),
    );
  });
});

describe("the filters of queue 8", () => {
  it("offers the three origins of the base, in words", () => {
    expect(ORIGIN_FILTER.options.map((option) => option.value)).toEqual([
      "brand_contact_request",
      "creator_application",
      "influx_proposal",
    ]);
    const found = filtersOf(
      (name) =>
        ({ origin: "creator_application", overdue: "true", holder: "me" })[
          name
        ] ?? null,
      [ORIGIN_FILTER],
    );
    expect(found).toEqual({
      overdue: "true",
      holder: "me",
      origin: "creator_application",
    });
    expect(
      filtersOf(
        (name) => (name === "origin" ? "other" : null),
        [ORIGIN_FILTER],
      ),
    ).toEqual({});
  });

  it("sends the search only what its closed schema accepts: no page size, no responsible, no colleague", () => {
    const body = {
      origin: "creator_application",
      overdue: "true",
      holder: "6f6a1f0e-0c5e-4a33-9d3e-1d6f3a5b7c01",
      owner: "none",
      alert: "true",
      limit: 50,
      from: "2026-12-01T00:00:00.000Z",
      cursor: "abc_DEF-1",
    };
    expect(searchOf(body)).toEqual({
      origin: "creator_application",
      overdue: "true",
      from: "2026-12-01T00:00:00.000Z",
      cursor: "abc_DEF-1",
    });
    expect(searchOf({ holder: "free", origin: "x" })).toEqual({
      holder: "free",
    });
    expect(searchOf({})).toEqual({});
  });
});

function counters(
  over: Partial<IntroductionQueueCountersResponse> = {},
): IntroductionQueueCountersResponse {
  return {
    asOf: ASOF,
    queue: "introductions",
    pending: 7,
    oldestCreatedAt: "2026-12-23T09:38:00.000Z",
    overdue: 0,
    unclaimed: 1,
    lastDecidedAt: "2026-12-23T09:48:00.000Z",
    policy: {
      decisionMinutes: 1440,
      claimTargetMinutes: 240,
      escalateAfterMinutes: 1440,
      businessHours: true,
    },
    alerts: {
      neverClaimed: null,
      escalated: null,
      orphanedMine: null,
      orphaned: null,
      orphanAfterMinutes: 30,
    },
    ...over,
  };
}

describe("the empty states and the counters of queue 8", () => {
  it("reads the counters as the template does, the policy in clear from the answer", () => {
    const figures = figuresOf(counters());
    expect(figures.pending).toBe(7);
    expect(figures.policy.decisionMinutes).toBe(1440);
    expect(Object.keys(figures)).not.toContain("alerts");
  });

  it("empty (normal): says how long ago the last one was handled; never handled: the plain sentence", () => {
    expect(emptyWords(figuresOf(counters({ pending: 0 })), ASOF)).toContain(
      "12 min",
    );
    expect(
      emptyWords(figuresOf(counters({ lastDecidedAt: null })), ASOF),
    ).not.toContain("min");
    expect(emptyWords(null, ASOF)).toBe(
      emptyWords(figuresOf(counters({ lastDecidedAt: null })), ASOF),
    );
  });

  it("words the alerts A1 to A3 that the caller is served, none when quiet", () => {
    expect(alertLinesOf(counters().alerts)).toEqual([]);
    const lines = alertLinesOf({
      neverClaimed: { count: 2, since: "2026-12-23T08:00:00.000Z" },
      escalated: { count: 1, since: null },
      orphanedMine: { count: 1, since: null },
      orphaned: { count: 3, since: null },
      orphanAfterMinutes: 30,
    });
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain("2 mises en relation jamais prises en charge");
    expect(lines[1]).toBe(
      "1 mise en relation hors délai depuis le seuil d’escalade.",
    );
    expect(lines[2]).toContain("est échue depuis plus de 30 min");
    expect(lines[3]).toContain("3 prises en charge d’équipe échues");
    expect(
      alertLinesOf({
        ...counters().alerts,
        escalated: { count: 0, since: null },
      }),
    ).toEqual([]);
  });

  it("has a screen in the rail with its figure, for every role", () => {
    for (const role of ["agent", "admin"] as const) {
      const sections = navItemsOf(role).flatMap((item) => item.sections);
      expect(sections.map((section) => section.key)).toContain(
        "introductionQueue",
      );
    }
    expect(activePlaceOf("/files/mises-en-relation/abc")).toEqual({
      entry: "queues",
      section: "introductionQueue",
    });
    const rail = railCountersOf({
      asOf: ASOF,
      queues: [
        { ...figuresOf(counters({ overdue: 2 })), queue: "introductions" },
      ],
      syncFailures: { brevo: 0, apollo: 0, oldestAt: null },
      dualControl: null,
      totals: { pending: 7, overdue: 2, unclaimed: 1 },
    } as never);
    expect(rail.sections.introductionQueue).toEqual({ count: 7, late: 2 });
  });
});

function measures(
  team: IntroductionQueueMeasuresResponse["team"],
): IntroductionQueueMeasuresResponse {
  return {
    asOf: ASOF,
    timeZone: "Europe/Paris",
    weekStart: "2026-12-21T00:00:00.000Z",
    monthStart: "2026-12-01T00:00:00.000Z",
    self: {
      decidedThisWeek: 4,
      proposalsThisWeek: 0,
      proposalsAcceptedThisWeek: 0,
      decided30d: 31,
      medianDecisionSeconds30d: 5400,
    },
    team,
  };
}

const TEAM: NonNullable<IntroductionQueueMeasuresResponse["team"]> = {
  claimed30d: 40,
  medianClaimSeconds30d: 45,
  p90ClaimSeconds30d: 7200,
  decided30d: 38,
  medianDecisionSeconds30d: null,
  p90DecisionSeconds30d: 190_000,
  decidedWithDeadline30d: 36,
  breached30d: 3,
  openEscalations: 1,
  approvedUnaccepted3d: 2,
  proposals30d: 0,
  proposalsAccepted30d: 0,
  decidedPerAgentWeek: [{ agent: AGENT, week: "2026-W51", decided: 9 }],
  refusalsByReasonMonth: [
    { reasonCode: "off_brief", count: 5 },
    { reasonCode: "brand_new_code", count: 1 },
  ],
  otherShareByOriginMonth: [
    { origin: "creator_application", other: 1, refusals: 6 },
  ],
  campaignsAtCap: 2,
};

describe("the dashboard of queue 8 (RG107)", () => {
  it("writes the figures the API served, durations in words and rates as two counts", () => {
    const tables = measureTablesOf(measures(TEAM));
    expect(tables.asOf).toContain("Europe/Paris");
    expect(tables.self.map((line) => line.value)).toEqual([
      "4",
      "0 sur 0",
      "31",
      "1 h 30",
    ]);
    const team = Object.fromEntries(
      (tables.team ?? []).map((line) => [line.key, line.value]),
    );
    expect(team.medianClaim).toBe("45 s");
    expect(team.p90Claim).toBe("2 h");
    expect(team.medianDecision).toBe("—");
    expect(team.p90Decision).toBe("2 j 4 h");
    expect(team.breached).toBe("3 sur 36");
    expect(team.approvedUnaccepted3d).toBe("2");
    expect(tables.perAgent).toEqual([
      {
        key: `${AGENT.accountId}-2026-W51`,
        agent: "Marie D.",
        week: "S51 2026",
        decided: "9",
      },
    ]);
    expect(tables.refusals.map((entry) => entry.reason)).toEqual([
      "Hors brief",
      "brand_new_code",
    ]);
    expect(tables.other).toEqual([
      { key: "creator_application", origin: "Candidature", share: "1 sur 6" },
    ]);
  });

  it("serves an agent his own block alone: the team's is absent, never a zero", () => {
    const tables = measureTablesOf(measures(null));
    expect(tables.team).toBeNull();
    expect(tables.perAgent).toEqual([]);
    expect(tables.self).toHaveLength(4);
  });

  it("writes no percentage, no amount nor currency anywhere", () => {
    const tables = measureTablesOf(measures(TEAM));
    const text = JSON.stringify(tables);
    expect(text).not.toMatch(/%|€|EUR|USD|taux de commission/);
  });

  it("words a duration, a week and a reason", () => {
    expect(secondsWords(null)).toBe("—");
    expect(secondsWords(59)).toBe("59 s");
    expect(secondsWords(60)).toBe("1 min");
    expect(weekWords("2026-W07")).toBe("S07 2026");
    expect(reasonWords("other")).toBe("Autre");
    expect(reasonWords("unknown_code")).toBe("unknown_code");
  });

  it("words every active refusal reason, each differently", () => {
    const codes = [
      "off_brief",
      "motive_insufficient",
      "contact_details_in_text",
      "campaign_closed",
      "creator_unavailable",
      "duplicate",
      "account_unavailable",
      "suspected_circumvention",
      "other",
      "not_retained",
      "application_off_brief",
      "application_contact_details",
      "application_motive_insufficient",
      "application_formats_mismatch",
      "application_profile_outdated",
      "application_audience_mismatch",
      "application_already_in_progress",
      "application_unlawful_content",
      "application_other",
      "application_not_retained",
    ];
    expect(codes).toHaveLength(20);
    const words = codes.map((c) => reasonWords(c));
    for (const [i, c] of codes.entries()) {
      expect(words[i]).not.toBe(c);
      expect(words[i]?.trim()).not.toBe("");
    }
    expect(new Set(words).size).toBe(20);
  });
});
