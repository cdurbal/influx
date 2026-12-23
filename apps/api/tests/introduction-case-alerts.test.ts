// L4C-fix-5 (L4CT-2; archives/jalons/l4c/modele.md §2): the alerts of an introduction's case file, edge by edge. They
// inform, never refuse; the order is fixed; the stale limit is read from the contract, never written as 90.
import { INTRODUCTION_STALE_FIGURES_DAYS } from "@influx/contracts/backoffice-introductions";
import type { IntroductionSubmission } from "@influx/contracts/backoffice-introductions";
import { describe, expect, it } from "vitest";
import { caseAlertsOf } from "../src/domains/backoffice/introduction-queue/case-file.ts";

const NOW = "2026-12-23T12:00:00.000Z";
const DAY = 86_400_000;
const NETWORK_ID = "11111111-1111-4111-8111-111111111111";

function submission(
  side: "advertiser" | "creator",
  pitch = "A calm pitch",
  id = "22222222-2222-4222-8222-222222222222",
): IntroductionSubmission {
  return {
    id,
    side,
    kind:
      side === "advertiser" ? "brand_contact_request" : "creator_application",
    attemptNo: null,
    pitch,
    concept: null,
    acceptsGift: null,
    availableOnPeriod: null,
    createdAt: NOW,
    formats: [],
  };
}

function alertsOf(
  over: Partial<Parameters<typeof caseAlertsOf>[0]> = {},
): ReturnType<typeof caseAlertsOf> {
  return caseAlertsOf({
    submissions: [],
    advertiserActive: true,
    creatorActive: true,
    networks: [],
    campaignStatus: null,
    now: NOW,
    ...over,
  });
}

const measuredAgo = (ms: number) =>
  new Date(Date.parse(NOW) - ms).toISOString();

describe("L4C-fix-5 the alerts of a case file, edge by edge (modele §2)", () => {
  it("raises no alert for a quiet case", () => {
    expect(alertsOf()).toEqual([]);
  });

  it("does not flag figures measured exactly the limit ago", () => {
    const measuredAt = measuredAgo(INTRODUCTION_STALE_FIGURES_DAYS * DAY);
    expect(alertsOf({ networks: [{ id: NETWORK_ID, measuredAt }] })).toEqual(
      [],
    );
  });

  it("flags figures one second past the limit, with the network and the instant", () => {
    const measuredAt = measuredAgo(
      INTRODUCTION_STALE_FIGURES_DAYS * DAY + 1000,
    );
    expect(alertsOf({ networks: [{ id: NETWORK_ID, measuredAt }] })).toEqual([
      { code: "stale_figures", networkId: NETWORK_ID, measuredAt },
    ]);
  });

  it("raises nothing for a network never measured", () => {
    expect(
      alertsOf({ networks: [{ id: NETWORK_ID, measuredAt: null }] }),
    ).toEqual([]);
  });

  it("flags one suspended side, then both, the advertiser first", () => {
    expect(alertsOf({ advertiserActive: false })).toEqual([
      { code: "party_suspended", side: "advertiser" },
    ]);
    expect(alertsOf({ creatorActive: false })).toEqual([
      { code: "party_suspended", side: "creator" },
    ]);
    expect(alertsOf({ advertiserActive: false, creatorActive: false })).toEqual(
      [
        { code: "party_suspended", side: "advertiser" },
        { code: "party_suspended", side: "creator" },
      ],
    );
  });

  it("raises one both_sought for two submissions of opposite sides, none for the same side", () => {
    expect(
      alertsOf({
        submissions: [submission("advertiser"), submission("creator")],
      }),
    ).toEqual([{ code: "both_sought" }]);
    expect(
      alertsOf({
        submissions: [submission("creator"), submission("creator")],
      }),
    ).toEqual([]);
  });

  it("flags a closed campaign with its status, not a published one nor an unknown one", () => {
    expect(alertsOf({ campaignStatus: "published" })).toEqual([]);
    expect(alertsOf({ campaignStatus: "closed" })).toEqual([
      { code: "campaign_closed", status: "closed" },
    ]);
    expect(alertsOf({ campaignStatus: null })).toEqual([]);
  });

  it("lists every alert in the fixed order", () => {
    const measuredAt = measuredAgo(
      INTRODUCTION_STALE_FIGURES_DAYS * DAY + 1000,
    );
    const contact = submission(
      "advertiser",
      "Write me at someone@example.com",
      "33333333-3333-4333-8333-333333333333",
    );
    const alerts = alertsOf({
      submissions: [contact, submission("creator")],
      advertiserActive: false,
      creatorActive: false,
      networks: [{ id: NETWORK_ID, measuredAt }],
      campaignStatus: "closed",
    });
    expect(alerts.map((alert) => alert.code)).toEqual([
      "direct_contact",
      "both_sought",
      "party_suspended",
      "party_suspended",
      "stale_figures",
      "campaign_closed",
    ]);
    expect(alerts).toEqual([
      {
        code: "direct_contact",
        submissionId: contact.id,
        field: "pitch",
        findings: [expect.objectContaining({ signal: expect.any(String) })],
      },
      { code: "both_sought" },
      { code: "party_suspended", side: "advertiser" },
      { code: "party_suspended", side: "creator" },
      { code: "stale_figures", networkId: NETWORK_ID, measuredAt },
      { code: "campaign_closed", status: "closed" },
    ]);
  });
});
