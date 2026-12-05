// "Mes vérifications" decided outside the components (docs/mvp/17 §5.3; E14.1-T02, CA02, CA03, CA05,
// CA06; 08 RG12, RG13, RG77): one section per network, the one gesture of each row, a button only where
// a request is opened (E14-Q2), and a banner of the actions that are due, never a start nor a request
// to read. Pure functions, no browser.
import type {
  ContestableDecision,
  CreatorVerificationLine,
  OwnBadge,
  OwnDisputesResponse,
  OwnRequest,
} from "@influx/contracts/verification";
import { describe, expect, it } from "vitest";
import { targetOfDecision } from "@/components/verification/dispute-view";
import {
  hubOf,
  isIdentified,
  type HubNetworkLine,
} from "@/components/verification/verification-hub-view";

const REQUEST_ID = "5c1f0a3e-8a47-4c0b-9b53-0e2b9a1d7f10";
const OTHER_ID = "0b9d4c61-2f7e-4a55-8d1c-7a3e5f2b9c04";
const AT = "2026-03-01T09:00:00Z";
const CLOSES_AT = "2026-04-01T09:00:00Z";
const LIVE_CODE = {
  code: "INFLUX-K7M2QX9A",
  expiresAt: "2026-03-08T09:00:00Z",
};

function network(extra: Partial<HubNetworkLine> = {}): HubNetworkLine {
  return {
    id: "a",
    networkCode: "instagram",
    isPrimary: true,
    handle: "camille_cuisine",
    profileUrl: "https://www.instagram.com/camille_cuisine",
    ...extra,
  };
}

function badge(
  level: OwnBadge["level"],
  state: OwnBadge["state"],
  extra: Partial<OwnBadge> = {},
): OwnBadge {
  return {
    level,
    networkCode: "instagram",
    state,
    grantedAt: AT,
    periodStart: null,
    periodEnd: null,
    evidenceSource: "public_profile",
    expiresAt: null,
    graceEndsAt: null,
    renewable: false,
    ...extra,
  };
}

function request(
  status: OwnRequest["status"],
  extra: Partial<OwnRequest> = {},
): OwnRequest {
  return {
    id: REQUEST_ID,
    level: "account_verified",
    status,
    networkCode: "instagram",
    createdAt: AT,
    submittedAt: null,
    code: null,
    evidence: [],
    refusal: null,
    ...extra,
  };
}

const rejected = request("rejected", {
  submittedAt: AT,
  refusal: {
    reasonCode: "ownership_not_proven",
    message: "",
    decidedAt: AT,
  },
});

function verification(
  badges: OwnBadge[] = [],
  requests: OwnRequest[] = [],
): CreatorVerificationLine {
  return { networkCode: "instagram", badges, requests };
}

function disputes(
  contestable: ContestableDecision[] = [],
): OwnDisputesResponse {
  return { asOf: AT, windowDays: 30, contestable, disputes: [] };
}

const refusalDecision = (requestId: string): ContestableDecision => ({
  kind: "refusal",
  requestId,
  level: "account_verified",
  networkCode: "instagram",
  reasonCode: "ownership_not_proven",
  decidedAt: AT,
  closesAt: CLOSES_AT,
});

const revocationDecision: ContestableDecision = {
  kind: "revocation",
  badgeId: OTHER_ID,
  level: "account_verified",
  networkCode: "instagram",
  reasonCode: "account_closed",
  memberMessage: null,
  decidedAt: AT,
  closesAt: CLOSES_AT,
};

/** The rows of the one network of a page. */
function rowsOf(
  line: CreatorVerificationLine,
  read: OwnDisputesResponse | null = disputes(),
  of: HubNetworkLine = network(),
) {
  return hubOf([of], [line], read).sections[0]!.rows;
}

const dueOf = (
  line: CreatorVerificationLine,
  read: OwnDisputesResponse | null = disputes(),
) =>
  hubOf([network()], [line], read).due.map(({ level, key, date }) => [
    level,
    key,
    date,
  ]);

describe("E14.1-T02, E14.1-CA03: one section per network, no global badge", () => {
  it("lets the main line speak for a network held twice, and answers a network nothing was asked on", () => {
    const hub = hubOf(
      [
        network({ id: "a", isPrimary: false, handle: "second" }),
        network({ id: "b" }),
        network({ id: "c", networkCode: "tiktok", handle: " " }),
      ],
      [verification([badge("account_verified", "active")])],
      disputes(),
    );
    expect(
      hub.sections.map(({ networkCode, handle }) => [networkCode, handle]),
    ).toEqual([
      ["instagram", "camille_cuisine"],
      ["tiktok", null],
    ]);
    expect(hub.sections[1]!.line).toEqual({
      networkCode: "tiktok",
      badges: [],
      requests: [],
    });
    // the badge of one network is never the other's
    expect(hub.sections[1]!.rows.every((row) => row.badge === null)).toBe(true);
  });

  it("has no section and nothing due for a creator without a network", () => {
    expect(hubOf([], [], null)).toEqual({ sections: [], due: [] });
  });
});

describe("E14.1-T02, E14.1-CA05: the gesture of each row, and the condition written before", () => {
  const account = (
    badges: OwnBadge[],
    requests: OwnRequest[],
    of?: HubNetworkLine,
  ) => rowsOf(verification(badges, requests), disputes(), of)[0]!;

  it("opens a request at a button for a start, a new request and a reconfirmation only", () => {
    expect(account([], []).action).toEqual({ kind: "open", label: "start" });
    expect(account([], [rejected]).action).toEqual({
      kind: "open",
      label: "restart",
    });
    expect(
      account([badge("account_verified", "to_reconfirm")], []).action,
    ).toEqual({ kind: "open", label: "reconfirm" });
  });

  it("links to the journey, nothing written, to resume, to renew and to read a request", () => {
    expect(account([], [request("draft", { code: LIVE_CODE })])).toMatchObject({
      action: { kind: "ownership", label: "resume" },
      request: { kind: "started", since: AT },
    });
    for (const status of ["draft", "expired"] as const) {
      expect(account([], [request(status)])).toMatchObject({
        action: { kind: "ownership", label: "renew" },
        request: { kind: "codeExpired" },
      });
    }
    expect(
      account([], [request("pending", { submittedAt: AT, code: LIVE_CODE })]),
    ).toMatchObject({
      action: { kind: "ownership", label: "see" },
      request: { kind: "requested", since: AT },
    });
  });

  it("asks for the handle and the link first, and keeps quiet about the audience until then (S08)", () => {
    const rows = rowsOf(
      verification(),
      disputes(),
      network({ profileUrl: null }),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      action: { kind: "identify" },
      absent: null,
    });
    // the journey reads the same rule, from the line that speaks for the network
    expect(isIdentified([network({ profileUrl: null })], "instagram")).toBe(
      false,
    );
    expect(isIdentified([network()], "instagram")).toBe(true);
    expect(isIdentified([], "instagram")).toBe(true);
    // a badge already says where to look: it is reconfirmed as usual
    expect(
      account(
        [badge("account_verified", "to_reconfirm")],
        [],
        network({ handle: null }),
      ).action,
    ).toEqual({ kind: "open", label: "reconfirm" });
  });

  it("writes the condition of the audience, then opens its request at a button once the account is established (RUI-03)", () => {
    expect(rowsOf(verification())[1]).toMatchObject({
      absent: "audienceNeedsAccount",
      action: null,
    });
    expect(
      rowsOf(verification([badge("account_verified", "active")]))[1],
    ).toMatchObject({
      absent: "audience",
      action: { kind: "openAudience", label: "start" },
    });
  });

  it("opens an audience request at a button to ask again and to refresh, and links to a draft to resume it (E14-Q2, RUI-03)", () => {
    const owned = badge("account_verified", "active");
    const audienceOf = (badges: OwnBadge[], requests: OwnRequest[]) =>
      rowsOf(verification([owned, ...badges], requests))[1]!.action;
    expect(
      audienceOf(
        [],
        [request("draft", { level: "audience_verified", code: null })],
      ),
    ).toEqual({ kind: "audience", label: "resume" });
    expect(audienceOf([badge("audience_verified", "to_refresh")], [])).toEqual({
      kind: "openAudience",
      label: "refresh",
    });
    expect(
      audienceOf([], [request("expired", { level: "audience_verified" })]),
    ).toEqual({ kind: "openAudience", label: "restart" });
    // a request waiting for an agent offers nothing to do
    expect(
      audienceOf(
        [],
        [request("pending", { level: "audience_verified", submittedAt: AT })],
      ),
    ).toBeNull();
  });
});

describe("E14.1-T02, E14.1-CA02, E14.1-CA06: the banner holds the actions that are due, and they alone", () => {
  it("names neither a start, nor a request waiting for an agent, nor a current badge", () => {
    expect(dueOf(verification())).toEqual([]);
    expect(
      dueOf(
        verification(
          [badge("account_verified", "active")],
          [request("pending", { level: "audience_verified", submittedAt: AT })],
        ),
      ),
    ).toEqual([]);
    expect(
      dueOf(
        verification(
          [],
          [request("pending", { submittedAt: AT, code: LIVE_CODE })],
        ),
      ),
    ).toEqual([]);
  });

  it("names what waits for the creator: resume, renew, reconfirm, refresh with its date, ask again", () => {
    expect(
      dueOf(verification([], [request("draft", { code: LIVE_CODE })])),
    ).toEqual([["account", "resume", null]]);
    expect(dueOf(verification([], [request("expired")]))).toEqual([
      ["account", "renew", null],
    ]);
    expect(
      dueOf(verification([badge("account_verified", "to_reconfirm")])),
    ).toEqual([["account", "reconfirm", null]]);
    expect(
      dueOf(
        verification([
          badge("account_verified", "active"),
          badge("audience_verified", "to_refresh", { graceEndsAt: CLOSES_AT }),
        ]),
      ),
    ).toEqual([["audience", "refresh", CLOSES_AT]]);
    expect(
      dueOf(
        verification([
          badge("account_verified", "active"),
          badge("audience_verified", "active", {
            renewable: true,
            expiresAt: CLOSES_AT,
          }),
        ]),
      ),
    ).toEqual([["audience", "refresh", CLOSES_AT]]);
    expect(dueOf(verification([], [rejected]))).toEqual([
      ["account", "restart", null],
    ]);
  });

  it("says until when a refusal and a removal may be contested, the refusal of the row written only", () => {
    const line = verification([], [rejected]);
    expect(dueOf(line, disputes([refusalDecision(REQUEST_ID)]))).toEqual([
      ["account", "refused", CLOSES_AT],
    ]);
    expect(
      rowsOf(line, disputes([refusalDecision(OTHER_ID)]))[0],
    ).toMatchObject({ refusalContest: null });
    expect(dueOf(verification(), disputes([revocationDecision]))).toEqual([
      ["account", "revoked", CLOSES_AT],
    ]);
    expect(
      rowsOf(verification(), disputes([revocationDecision]))[0],
    ).toMatchObject({ absent: null, revocation: revocationDecision });
  });

  it("keeps the one green action of the page for the first badge to refresh or to reconfirm", () => {
    const hub = hubOf(
      [network(), network({ id: "b", networkCode: "tiktok" })],
      [
        verification([
          badge("account_verified", "active"),
          badge("audience_verified", "to_refresh", { graceEndsAt: CLOSES_AT }),
        ]),
        {
          networkCode: "tiktok",
          badges: [badge("account_verified", "to_reconfirm")],
          requests: [],
        },
      ],
      disputes(),
    );
    expect(
      hub.sections.flatMap(({ rows }) => rows.map((row) => row.primary)),
    ).toEqual([false, true, false, false]);
  });

  it("offers no contest while the decisions are unread", () => {
    expect(dueOf(verification([], [rejected]), null)).toEqual([
      ["account", "restart", null],
    ]);
    expect(rowsOf(verification([], [rejected]), null)[0]).toMatchObject({
      refusalContest: null,
      revocation: null,
      dispute: null,
    });
  });
});

describe("RUI-fix-3, E14.1-CA06: one link per decision that may be contested", () => {
  const linksOf = (
    line: CreatorVerificationLine,
    contestable: ContestableDecision[],
  ) => rowsOf(line, disputes(contestable))[0]!.contestLinks;

  it("writes a removal alone among the actions of its row", () => {
    expect(linksOf(verification(), [revocationDecision])).toEqual({
      underRevocation: null,
      withActions: revocationDecision,
    });
  });

  it("writes a refusal alone among the actions of its row", () => {
    const refusal = refusalDecision(REQUEST_ID);
    expect(linksOf(verification([], [rejected]), [refusal])).toEqual({
      underRevocation: null,
      withActions: refusal,
    });
  });

  it("writes both, each with its own target: the removal under its block, the refusal among the actions", () => {
    const refusal = refusalDecision(REQUEST_ID);
    const links = linksOf(verification([], [rejected]), [
      refusal,
      revocationDecision,
    ]);
    expect(links).toEqual({
      underRevocation: revocationDecision,
      withActions: refusal,
    });
    expect(
      [links.underRevocation!, links.withActions!].map(targetOfDecision),
    ).toEqual([
      { kind: "revocation", badgeId: OTHER_ID },
      { kind: "refusal", requestId: REQUEST_ID },
    ]);
  });
});
