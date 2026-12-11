// What the step « Réseaux » prepares and what the one button of « Publier » sends (D101; F0 Q12; jalons/ruh, line 12;
// modele-po.md §3 G1 to G7, modele-archi.md §7, modele-ux.md §7): the zone of the page of a network from what the API
// says of its line (a visit opens nothing, D95), the status of a network before the sending (never « vérifié » before a
// grant), the requests the click sends (live codes and audiences holding a screenshot, never one sent or decided), what
// goes with the profile, the refusals of an all-or-nothing answer with where each is corrected, and the confirmation.
// Pure functions, no browser.
import type {
  CreatorVerificationLine,
  OwnBadge,
  OwnEvidence,
  OwnRequest,
} from "@influx/contracts/verification";
import { describe, expect, it } from "vitest";
import {
  checkControlIdOf,
  checkControlSelectorOf,
  checkZoneOf,
  hasEstablishedOwnership,
  networkCheckOf,
  publishContentsOf,
  refusalLinesOf,
  sentViewOf,
  submissionRequestIdsOf,
} from "@/components/creator-profile/network-check-view";

const NOW = new Date("2026-12-11T10:00:00Z");
const LIVE = "2026-12-18T10:00:00Z";
const PAST = "2026-12-10T10:00:00Z";
const IDENTIFIED = {
  handle: "camille_cuisine",
  profileUrl: "https://www.instagram.com/camille_cuisine",
};

function piece(
  id: string,
  state: OwnEvidence["state"] = "active",
): OwnEvidence {
  return {
    id,
    state,
    createdAt: "2026-12-11T09:00:00Z",
    width: 600,
    height: 300,
    byteSize: 34_000,
  };
}

function request(
  id: string,
  level: OwnRequest["level"],
  status: OwnRequest["status"],
  extra: Partial<OwnRequest> = {},
): OwnRequest {
  return {
    id,
    level,
    status,
    networkCode: "instagram",
    createdAt: "2026-12-11T09:00:00Z",
    submittedAt: status === "pending" ? "2026-12-11T09:30:00Z" : null,
    code:
      level === "account_verified" && status === "draft"
        ? { code: "INFLUX-ABCDEFGH", expiresAt: LIVE }
        : null,
    evidence: [],
    refusal: null,
    ...extra,
  };
}

function badge(level: OwnBadge["level"]): OwnBadge {
  return {
    level,
    networkCode: "instagram",
    state: "active",
    grantedAt: "2026-12-01T10:00:00Z",
    periodStart: null,
    periodEnd: null,
    evidenceSource: "public_profile",
    expiresAt: null,
    graceEndsAt: null,
    renewable: false,
  };
}

function line(
  requests: OwnRequest[],
  badges: OwnBadge[] = [],
  networkCode = "instagram",
): CreatorVerificationLine {
  return { networkCode, badges, requests };
}

describe("the zone of the page of a network (B §7, D95)", () => {
  it("asks for the code after the affirmations when nothing was asked, and opens nothing by itself", () => {
    expect(checkZoneOf(null, IDENTIFIED, NOW)).toEqual({
      kind: "affirm",
      previous: null,
    });
    expect(checkZoneOf(line([]), IDENTIFIED, NOW)).toEqual({
      kind: "affirm",
      previous: null,
    });
  });

  it("sends a line without its handle or its link to the field first (G2)", () => {
    expect(
      checkZoneOf(
        null,
        { handle: " ", profileUrl: IDENTIFIED.profileUrl },
        NOW,
      ),
    ).toEqual({ kind: "identify", missing: "handle" });
    expect(
      checkZoneOf(null, { handle: IDENTIFIED.handle, profileUrl: null }, NOW),
    ).toEqual({ kind: "identify", missing: "profileUrl" });
  });

  it("reads a badge or an ownership sent as the forms of « Mes vérifications » (F4)", () => {
    expect(
      checkZoneOf(line([], [badge("account_verified")]), IDENTIFIED, NOW).kind,
    ).toBe("followUp");
    expect(
      checkZoneOf(
        line([request("own-1", "account_verified", "pending")]),
        IDENTIFIED,
        NOW,
      ).kind,
    ).toBe("followUp");
  });

  it("shows the live code with the screenshots of the audience draft, the active ones alone", () => {
    const audience = request("aud-1", "audience_verified", "draft", {
      evidence: [piece("p-1"), piece("p-2", "pending")],
    });
    const zone = checkZoneOf(
      line([request("own-1", "account_verified", "draft"), audience]),
      IDENTIFIED,
      NOW,
    );
    expect(zone.kind).toBe("code");
    if (zone.kind === "code") {
      expect(zone.code.code).toBe("INFLUX-ABCDEFGH");
      expect(zone.audience?.id).toBe("aud-1");
      expect(zone.pieces.map((one) => one.id)).toEqual(["p-1"]);
    }
  });

  it("says a code expired before the click, served null or past its instant (RG22)", () => {
    for (const code of [null, { code: "INFLUX-ABCDEFGH", expiresAt: PAST }]) {
      const zone = checkZoneOf(
        line([request("own-1", "account_verified", "draft", { code })]),
        IDENTIFIED,
        NOW,
      );
      expect(zone.kind).toBe("expired");
    }
  });

  it("leaves a refusal or a removed badge to the hub, keeps an expired request above a new code", () => {
    const refused = request("own-1", "account_verified", "rejected", {
      refusal: {
        reasonCode: "ownership_not_proven",
        message: "…",
        decidedAt: "2026-12-10T10:00:00Z",
      },
    });
    expect(checkZoneOf(line([refused]), IDENTIFIED, NOW).kind).toBe("followUp");
    expect(checkZoneOf(line([]), IDENTIFIED, NOW, true).kind).toBe("followUp");
    const expired = checkZoneOf(
      line([request("own-2", "account_verified", "expired")]),
      IDENTIFIED,
      NOW,
    );
    expect(expired.kind === "affirm" ? expired.previous?.kind : null).toBe(
      "expired",
    );
  });
});

describe("the status of a network before the sending (B §7, E14-Q9)", () => {
  it("names each zone in words, and nothing once the forms of F4 speak", () => {
    expect(networkCheckOf({ kind: "followUp" }, false)).toBeNull();
    expect(networkCheckOf({ kind: "affirm", previous: null }, false)).toEqual({
      kind: "toRequest",
    });
    expect(
      networkCheckOf({ kind: "identify", missing: "handle" }, false),
    ).toEqual({ kind: "toRequest" });
    const code = checkZoneOf(
      line([
        request("own-1", "account_verified", "draft"),
        request("aud-1", "audience_verified", "draft", {
          evidence: [piece("p-1"), piece("p-2")],
        }),
      ]),
      IDENTIFIED,
      NOW,
    );
    expect(networkCheckOf(code, false)).toEqual({ kind: "ready", captures: 2 });
    expect(networkCheckOf(code, true)).toEqual({ kind: "captureFailed" });
    const bare = checkZoneOf(
      line([request("own-1", "account_verified", "draft")]),
      IDENTIFIED,
      NOW,
    );
    expect(networkCheckOf(bare, false)).toEqual({ kind: "ready", captures: 0 });
    expect(
      networkCheckOf(
        checkZoneOf(
          line([request("own-1", "account_verified", "draft", { code: null })]),
          IDENTIFIED,
          NOW,
        ),
        false,
      ),
    ).toEqual({ kind: "codeExpired" });
  });
});

describe("the requests of the one click (G1, A §7)", () => {
  it("sends the live ownerships and the audiences holding a screenshot, each once, never one sent nor expired", () => {
    const lines = [
      line([
        request("own-1", "account_verified", "draft"),
        request("aud-1", "audience_verified", "draft", {
          evidence: [piece("p-1")],
        }),
      ]),
      line(
        [
          request("own-2", "account_verified", "draft", {
            code: { code: "INFLUX-ABCDEFGH", expiresAt: PAST },
          }),
          request("aud-2", "audience_verified", "draft"),
        ],
        [],
        "tiktok",
      ),
      line([request("own-3", "account_verified", "pending")], [], "youtube"),
    ];
    expect(submissionRequestIdsOf(lines, NOW)).toEqual(["own-1", "aud-1"]);
    expect(submissionRequestIdsOf([], NOW)).toEqual([]);
  });

  it("says a « Compte vérifié » only where one stands (RG16 at the issue)", () => {
    expect(
      hasEstablishedOwnership([
        line([request("own-1", "account_verified", "draft")]),
      ]),
    ).toBe(false);
    expect(
      hasEstablishedOwnership([line([], [badge("account_verified")])]),
    ).toBe(true);
  });
});

describe("what goes with the profile (C07, B §7)", () => {
  it("lists each network once on the line that speaks for it, a verified one left out", () => {
    const networkLines = [
      { id: "l-1", networkCode: "instagram", isPrimary: false, ...IDENTIFIED },
      { id: "l-2", networkCode: "instagram", isPrimary: true, ...IDENTIFIED },
      {
        id: "l-3",
        networkCode: "tiktok",
        isPrimary: false,
        handle: null,
        profileUrl: null,
      },
      { id: "l-4", networkCode: "youtube", isPrimary: false, ...IDENTIFIED },
    ];
    const contents = publishContentsOf(
      networkLines,
      [
        line([request("own-1", "account_verified", "draft")]),
        line([], [badge("account_verified")], "youtube"),
      ],
      new Set(["instagram"]),
      NOW,
    );
    expect(contents).toEqual([
      {
        networkCode: "instagram",
        lineId: "l-2",
        check: { kind: "captureFailed" },
      },
      { networkCode: "tiktok", lineId: "l-3", check: { kind: "toRequest" } },
    ]);
  });
});

describe("the refusals of an all-or-nothing answer (G6) and the confirmation", () => {
  it("names the network, the message of D95 and RG57 and the control of each refusal", () => {
    const lines = [
      line([
        request("own-1", "account_verified", "draft"),
        request("aud-1", "audience_verified", "draft"),
      ]),
    ];
    expect(
      refusalLinesOf(
        [
          { requestId: "own-1", code: "code_expired" },
          { requestId: "aud-1", code: "missing_evidence" },
          { requestId: "gone-1", code: "request_not_draft" },
          { requestId: "aud-1", code: "ownership_prerequisite" },
        ],
        lines,
      ),
    ).toEqual([
      {
        requestId: "own-1",
        networkCode: "instagram",
        messageKey: "verif.request.expired",
        control: "renew",
      },
      {
        requestId: "aud-1",
        networkCode: "instagram",
        messageKey: "failure.missingEvidence",
        control: "captures",
      },
      {
        requestId: "gone-1",
        networkCode: null,
        messageKey: "failure.notDraft",
        control: "zone",
      },
      {
        requestId: "aud-1",
        networkCode: "instagram",
        messageKey: "failure.ownershipPrerequisite",
        control: "getCode",
      },
    ]);
  });

  it("leads « Corriger » to a control of the page, the screenshots to their button", () => {
    expect(checkControlIdOf("l-1", "getCode")).toBe(
      "creator-network-l-1-check-getCode",
    );
    expect(checkControlSelectorOf("l-1", "renew")).toBe(
      "#creator-network-l-1-check-renew",
    );
    expect(checkControlSelectorOf("l-1", "captures")).toBe(
      '#creator-network-l-1-check-captures input[type="file"] + button',
    );
  });

  it("says whether the requests went with the profile and whether it waits for an ownership (G5)", () => {
    const draft = [line([request("own-1", "account_verified", "draft")])];
    expect(sentViewOf(["own-1"], draft)).toEqual({
      withRequests: true,
      awaitsOwnership: true,
    });
    expect(sentViewOf([], [line([], [badge("account_verified")])])).toEqual({
      withRequests: false,
      awaitsOwnership: false,
    });
  });
});
