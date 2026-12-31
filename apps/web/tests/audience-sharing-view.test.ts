// SAE-T4: the states of the panel of the demographic consents, decided outside the component (archives/jalons/sae/modele.md §3;
// docs/social-apis/04 RG-CONF04 to RG-CONF10, CL-C1, CL-C2; D116): the four switches, the state of each in words, the one
// that the network does not offer, the notice of the data imported in private mode, the effect of the country on the
// search, the body of a gesture. Pure functions, no browser.
import {
  AUDIENCE_SHARING_DIMENSIONS,
  CURRENT_AUDIENCE_SHARING_LABEL_VERSION,
  audienceSharingConsentsBodySchema,
  type AudienceSharingConsent,
  type AudienceSharingDimension,
  type SocialProviderPublic,
} from "@influx/contracts/social";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isF6NoticeShown,
  isPrivateImportNoticeShown,
  sharingBodyOf,
  sharingRowsOf,
  sharingStateOf,
} from "@/components/social/audience-sharing-view";
import {
  readAudienceSharing,
  writeAudienceSharing,
} from "@/components/social/audience-sharing-api";

const AT = "2026-12-30T09:00:00.000Z";

function consent(
  dimension: AudienceSharingDimension,
  overrides: Partial<AudienceSharingConsent> = {},
): AudienceSharingConsent {
  return {
    dimension,
    isSharedWithBrands: false,
    includesOfficialApi: false,
    apiAvailability: null,
    updatedAt: null,
    ...overrides,
  };
}

/** The four consents of a line, each from its own overrides; the others are private and read nothing. */
function consents(
  overrides: Partial<
    Record<AudienceSharingDimension, Partial<AudienceSharingConsent>>
  > = {},
): AudienceSharingConsent[] {
  return AUDIENCE_SHARING_DIMENSIONS.map((dimension) =>
    consent(dimension, overrides[dimension]),
  );
}

function provider(
  demographics: SocialProviderPublic["capabilities"]["demographics"],
): SocialProviderPublic {
  return {
    networkCode: "youtube",
    isEnabled: true,
    apiVersion: "v3",
    capabilities: {
      ownershipVerification: true,
      accountMetrics: true,
      contentMetrics: true,
      contentFormatSplit: true,
      demographics,
      supportsPartialScopeGrant: true,
      supportsTokenRefresh: true,
      supportsRemoteRevocation: true,
      maxRetentionDaysWithoutRefresh: null,
      revocationPurgeSlaHours: 24,
    },
    syncIntervalHours: 24,
    demographicsIntervalHours: 168,
    retentionMaxDays: null,
  };
}

const FULL = provider({ country: true, age: true, gender: true });
const rowsOf = (
  list: readonly AudienceSharingConsent[],
  providers: readonly SocialProviderPublic[] = [FULL],
  networkCode = "youtube",
) => sharingRowsOf(list, providers, networkCode);
const rowOf = (
  dimension: AudienceSharingDimension,
  list: readonly AudienceSharingConsent[],
  providers: readonly SocialProviderPublic[] = [FULL],
) => {
  const row = rowsOf(list, providers).find(
    (found) => found.dimension === dimension,
  );
  if (row === undefined) {
    throw new Error(`no row for ${dimension}`);
  }
  return row;
};

describe("sharingStateOf: the state in words of one consent (modele §3, CL-C1)", () => {
  it("writes a private dimension as « off », whatever the network read", () => {
    expect(
      sharingStateOf(
        consent("audience_age", {
          apiAvailability: "available",
          includesOfficialApi: false,
        }),
      ),
    ).toBe("off");
  });

  it("writes a shared hand-typed dimension as « on »", () => {
    expect(
      sharingStateOf(consent("audience_country", { isSharedWithBrands: true })),
    ).toBe("on");
  });

  it("writes a shared dimension read from the API and available as « on »", () => {
    expect(
      sharingStateOf(
        consent("audience_country", {
          isSharedWithBrands: true,
          includesOfficialApi: true,
          apiAvailability: "available",
        }),
      ),
    ).toBe("on");
  });

  it.each(["restricted_by_threshold", "unavailable_by_api", null] as const)(
    "waits for the data of the network when the dimension is shared from the API and %s (CL-C1)",
    (apiAvailability) => {
      expect(
        sharingStateOf(
          consent("audience_age", {
            isSharedWithBrands: true,
            includesOfficialApi: true,
            apiAvailability,
          }),
        ),
      ).toBe("pending");
    },
  );
});

describe("sharingRowsOf: the four switches of a line (RG-CONF04, RG-CONF24)", () => {
  it("lists the four dimensions in the order of the contract, each with its word", () => {
    expect(rowsOf(consents()).map((row) => [row.dimension, row.word])).toEqual([
      ["audience_country", "country"],
      ["audience_age", "age"],
      ["audience_gender", "gender"],
      ["audience_other", "other"],
    ]);
  });

  it("offers the country, the age and the gender of a provider that serves them, and not the others", () => {
    const rows = rowsOf(consents());
    expect(rows.map((row) => row.disabled)).toEqual([
      false,
      false,
      false,
      true,
    ]);
    expect(rows[3]?.reason).toBe("notOffered");
  });

  it("disables a dimension that the provider does not serve, with a neutral reason", () => {
    const row = rowOf("audience_age", consents(), [
      provider({ country: true, age: false, gender: true }),
    ]);
    expect(row).toMatchObject({
      disabled: true,
      reason: "notOffered",
      state: "off",
    });
  });

  it("never blocks a dimension that is shared: the creator can always withdraw (RG-CONF08)", () => {
    const row = rowOf(
      "audience_other",
      consents({ audience_other: { isSharedWithBrands: true } }),
    );
    expect(row).toMatchObject({
      disabled: false,
      shared: true,
      state: "on",
      reason: null,
    });
  });

  it("offers every switch of a hand-typed audience of a network with no provider (D116)", () => {
    const rows = rowsOf(consents(), [], "instagram");
    expect(rows.slice(0, 3).every((row) => !row.disabled)).toBe(true);
  });

  it("keeps the others unavailable on every network, YouTube included", () => {
    expect(rowOf("audience_other", consents(), []).disabled).toBe(true);
    expect(rowOf("audience_other", consents()).disabled).toBe(true);
  });

  it("adds the permission reason to a waiting state when the permission was refused", () => {
    const row = rowOf(
      "audience_gender",
      consents({
        audience_gender: {
          isSharedWithBrands: true,
          includesOfficialApi: true,
          apiAvailability: "permission_denied",
        },
      }),
    );
    expect(row).toMatchObject({ state: "pending", reason: "permission" });
  });

  it("gives no reason to a waiting state caused by a threshold", () => {
    const row = rowOf(
      "audience_age",
      consents({
        audience_age: {
          isSharedWithBrands: true,
          includesOfficialApi: true,
          apiAvailability: "restricted_by_threshold",
        },
      }),
    );
    expect(row).toMatchObject({
      state: "pending",
      reason: null,
      disabled: false,
    });
  });
});

describe("isPrivateImportNoticeShown: the data imported in private mode (CL-C2, RG-CONF05)", () => {
  it("tells it while a reading exists and nothing of it is shared", () => {
    expect(
      isPrivateImportNoticeShown(
        consents({ audience_country: { apiAvailability: "available" } }),
      ),
    ).toBe(true);
  });

  it("does not tell it for a hand-typed audience that nothing read", () => {
    expect(isPrivateImportNoticeShown(consents())).toBe(false);
  });

  it("stops telling it once a dimension is shared from the API", () => {
    expect(
      isPrivateImportNoticeShown(
        consents({
          audience_country: { apiAvailability: "available" },
          audience_age: {
            isSharedWithBrands: true,
            includesOfficialApi: true,
            apiAvailability: "available",
          },
        }),
      ),
    ).toBe(false);
  });

  it("ignores the others, which no network serves", () => {
    expect(
      isPrivateImportNoticeShown(
        consents({ audience_other: { apiAvailability: "available" } }),
      ),
    ).toBe(false);
  });
});

describe("isF6NoticeShown: the effect of a private country on the search (RG-CONF09)", () => {
  it("is told on the main line while the country is private", () => {
    expect(isF6NoticeShown(true, rowsOf(consents()))).toBe(true);
  });

  it("is not told on a line that is not the main one", () => {
    expect(isF6NoticeShown(false, rowsOf(consents()))).toBe(false);
  });

  it("is not told once the country is shared", () => {
    const rows = rowsOf(
      consents({ audience_country: { isSharedWithBrands: true } }),
    );
    expect(isF6NoticeShown(true, rows)).toBe(false);
  });
});

describe("sharingBodyOf: the body of a gesture (SADT-3, SADS-5)", () => {
  it.each([
    ["audience_country", "audienceCountry"],
    ["audience_age", "audienceAge"],
    ["audience_gender", "audienceGender"],
    ["audience_other", "audienceOther"],
  ] as const)(
    "carries the one dimension %s acted on, and the current label version",
    (dimension, field) => {
      const body = sharingBodyOf(dimension, true);
      expect(Object.keys(body).sort()).toEqual([field, "labelVersion"].sort());
      expect(body[field]).toBe(true);
      expect(body.labelVersion).toBe(CURRENT_AUDIENCE_SHARING_LABEL_VERSION);
      expect(audienceSharingConsentsBodySchema.safeParse(body).success).toBe(
        true,
      );
    },
  );

  it("carries a withdrawal as false, not as an absent field", () => {
    expect(sharingBodyOf("audience_age", false)).toEqual({
      audienceAge: false,
      labelVersion: CURRENT_AUDIENCE_SHARING_LABEL_VERSION,
    });
  });
});

describe("the consent of a hand-typed audience keeps its date out of the view", () => {
  it("does not read the date of the last change", () => {
    const row = rowOf(
      "audience_country",
      consents({ audience_country: { updatedAt: AT } }),
    );
    expect(Object.keys(row)).not.toContain("updatedAt");
  });
});

// SAE-T7 (line 09): the states a read or a gesture of the panel can end in (loading, error, offline, refusal, session
// lost), at the one place the hook reads them from: the two calls through the relay, with a stubbed `fetch` and the real
// client. The hook maps `ok` to the rows, `unauthenticated` to the sign-out and anything else to « Réessayer » (read) or
// `audience.sharing.error` and a new read (gesture); the unit environment has no DOM (the browser cases are SAE-E2).
describe("the states of the reads and gestures of the panel (SAE-T7)", () => {
  const LINE = "5c1f0a3e-8a47-4c0b-9b53-0e2b9a1d7f10";
  const PATH = `/api/v1/me/social/accounts/${LINE}/sharing-consents`;
  type Sent = { url: string; method: string; body: unknown };

  function stubFetch(
    status: number,
    payload: unknown,
    headers: Record<string, string> = {},
  ): Sent[] {
    const sent: Sent[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string, init: RequestInit) => {
        sent.push({
          url,
          method: String(init.method),
          body: typeof init.body === "string" ? JSON.parse(init.body) : null,
        });
        return Promise.resolve(
          new Response(JSON.stringify(payload), {
            status,
            headers: { "content-type": "application/json", ...headers },
          }),
        );
      }),
    );
    return sent;
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("stays unsettled while the read runs, then gives the four rows of the server's consents (loading, then ready)", async () => {
    let answer: (response: Response) => void = () => undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            answer = resolve;
          }),
      ),
    );
    let settled = false;
    const reading = readAudienceSharing(LINE).then((result) => {
      settled = true;
      return result;
    });
    await Promise.resolve();
    expect(settled).toBe(false);
    answer(
      new Response(
        JSON.stringify({
          consents: consents({
            audience_country: { isSharedWithBrands: true },
          }),
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const result = await reading;
    expect(result.kind).toBe("ok");
    if (result.kind === "ok") {
      expect(
        rowsOf(result.data.consents).map((row) => [row.dimension, row.state]),
      ).toEqual([
        ["audience_country", "on"],
        ["audience_age", "off"],
        ["audience_gender", "off"],
        ["audience_other", "off"],
      ]);
    }
  });

  it("reads a server error, a network failure, a short list and a failed gesture as a failure with nothing to draw", async () => {
    stubFetch(500, { error: { code: "internal_error" } });
    expect(await readAudienceSharing(LINE)).toEqual({
      kind: "failed",
      code: "internal_error",
      issues: [],
    });
    // offline: `fetch` itself rejects
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))),
    );
    expect(await readAudienceSharing(LINE)).toEqual({ kind: "failed" });
    expect(
      await writeAudienceSharing(LINE, sharingBodyOf("audience_age", true)),
    ).toEqual({ kind: "failed" });
    // three consents instead of four: the schema refuses the list, no row is drawn from it
    stubFetch(200, { consents: consents().slice(0, 3) });
    expect(await readAudienceSharing(LINE)).toEqual({ kind: "failed" });
  });

  it("carries the refusal of a gesture with its code, and sends the one dimension acted on to the line's own route", async () => {
    const body = sharingBodyOf("audience_country", true);
    stubFetch(422, {
      error: {
        code: "validation_failed",
        details: [{ issue: "label_version" }],
      },
    });
    expect(await writeAudienceSharing(LINE, body)).toEqual({
      kind: "failed",
      code: "validation_failed",
      issues: ["label_version"],
    });
    stubFetch(403, { error: { code: "forbidden" } });
    expect(await writeAudienceSharing(LINE, body)).toMatchObject({
      kind: "failed",
      code: "forbidden",
    });

    const sent = stubFetch(200, {
      consents: consents({ audience_country: { isSharedWithBrands: true } }),
    });
    const done = await writeAudienceSharing(LINE, body);
    expect(done.kind).toBe("ok");
    expect(sent).toEqual([{ url: PATH, method: "PATCH", body }]);
    expect(Object.keys(body).sort()).toEqual([
      "audienceCountry",
      "labelVersion",
    ]);
  });

  it("tells a lost session on the read and on the gesture, which the hook turns into a sign-out and no message", async () => {
    stubFetch(401, { error: { code: "unauthenticated" } });
    expect(await readAudienceSharing(LINE)).toEqual({
      kind: "unauthenticated",
    });
    expect(
      await writeAudienceSharing(LINE, sharingBodyOf("audience_other", true)),
    ).toEqual({ kind: "unauthenticated" });
  });
});
