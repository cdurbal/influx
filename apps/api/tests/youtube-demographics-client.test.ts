// SAC-T4 (docs/mvp/jalons/sac, invariants 4, 5, 7, 8; 06 §2 and §4, 03 RG-SA30/RG-SA34, D15, D124):
// YouTube Analytics demographics client against the loopback social API double. The double answers
// real `age13-17` rows: the connector must discard them before anything is returned. Zero external
// network call (16 RG148).
import {
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
  startSocialApiDouble,
  type SeedSocialAgeGenderRow,
  type SocialApiDouble,
} from "@influx/test-kit/social-api-double";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { ProviderResult } from "../src/domains/social/contracts.ts";
import { ProviderError } from "../src/domains/social/errors.ts";
import { filterAdultDemographics } from "../src/domains/social/sync-worker.ts";
import {
  createYouTubeDemographicsClient,
  type YouTubeDemographicsClient,
} from "../src/domains/social/providers/youtube/demographics-client.ts";
import { YOUTUBE_SCOPE_READONLY } from "../src/domains/social/providers/youtube/endpoints.ts";

const FIXED_NOW_MS = Date.UTC(2026, 11, 22, 9, 0, 0);
const WINDOW = {
  windowStartUtc: "2026-09-23",
  windowEndUtc: "2026-12-22",
};

let double: SocialApiDouble;
let client: YouTubeDemographicsClient;

function expectError<T>(result: ProviderResult<T>): ProviderError {
  expect(result.ok).toBe(false);
  if (result.ok) {
    throw new Error("expected a failed provider result");
  }
  expect(result.error).toBeInstanceOf(ProviderError);
  return result.error;
}

function expectValue<T>(result: ProviderResult<T>): T {
  if (!result.ok) {
    throw new Error(`unexpected provider error ${result.error.code}`);
  }
  return result.value;
}

function reportRequests() {
  return double
    .requests()
    .filter((request) => request.pathname === "/youtube/v2/reports");
}

/** A full adult grid plus a real minor band, as Google answers it. */
const AGE_GENDER_ROWS: readonly SeedSocialAgeGenderRow[] = [
  { ageGroup: "age13-17", gender: "female", viewerPercentage: 4.5 },
  { ageGroup: "age13-17", gender: "male", viewerPercentage: 3.5 },
  { ageGroup: "age18-24", gender: "female", viewerPercentage: 12.25 },
  { ageGroup: "age18-24", gender: "male", viewerPercentage: 10 },
  { ageGroup: "age25-34", gender: "female", viewerPercentage: 20 },
  { ageGroup: "age25-34", gender: "male", viewerPercentage: 15.5 },
  { ageGroup: "age35-44", gender: "female", viewerPercentage: 8 },
  { ageGroup: "age35-44", gender: "male", viewerPercentage: 6 },
  { ageGroup: "age45-54", gender: "female", viewerPercentage: 4 },
  { ageGroup: "age45-54", gender: "male", viewerPercentage: 3 },
  { ageGroup: "age55-64", gender: "male", viewerPercentage: 2 },
  { ageGroup: "age65-", gender: "male", viewerPercentage: 1.25 },
  { ageGroup: "age25-34", gender: "genderOther", viewerPercentage: 0.5 },
];

function seedDemographicChannel(channelId: string) {
  return double.seedChannel({
    channelId,
    analytics: {
      country: [
        { country: "FR", views: 6000 },
        { country: "US", views: 3000 },
        { country: "BE", views: 750 },
        { country: "ZZ", views: 250 },
      ],
      ageGender: AGE_GENDER_ROWS,
    },
  });
}

beforeAll(async () => {
  double = await startSocialApiDouble({
    clientId: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
    clientSecret: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
  });
});

afterAll(async () => {
  await double.close();
});

beforeEach(() => {
  double.reset();
  client = createYouTubeDemographicsClient({
    config: { apiBaseUrl: double.baseUrl },
    now: () => FIXED_NOW_MS,
  });
});

describe("fetchAudienceDemographics (06 §2 and §4, RG-SA34, D15)", () => {
  it("asks two separate reports: country with views, then ageGroup,gender with viewerPercentage only", async () => {
    const seeded = seedDemographicChannel("UC_demo_requests");
    const result = await client.fetchAudienceDemographics({
      accessToken: seeded.accessToken,
      externalAccountId: seeded.channelId,
      grantedScopes: seeded.grantedScopes,
      ...WINDOW,
    });
    expectValue(result);
    expect(result.quotaUnitsSpent).toBe(0);
    expect(double.state().quotaUnitsUsed).toBe(0);
    const requests = reportRequests();
    expect(requests).toHaveLength(2);
    expect(requests[0]?.query).toMatchObject({
      ids: "channel==MINE",
      startDate: WINDOW.windowStartUtc,
      endDate: WINDOW.windowEndUtc,
      dimensions: "country",
      metrics: "views",
    });
    expect(requests[1]?.query).toMatchObject({
      dimensions: "ageGroup,gender",
      metrics: "viewerPercentage",
    });
    // Invariant 5: gender is never combined with views, country never with ageGroup or gender.
    for (const request of requests) {
      const dimensions = request.query.dimensions ?? "";
      const requestedMetrics = request.query.metrics ?? "";
      if (dimensions.includes("gender")) {
        expect(requestedMetrics).toBe("viewerPercentage");
        expect(dimensions).not.toContain("country");
      }
    }
  });

  it("converts country views to basis points of the total, dropping the unknown ZZ bucket", async () => {
    const seeded = seedDemographicChannel("UC_demo_country");
    const snapshot = expectValue(
      await client.fetchAudienceDemographics({
        accessToken: seeded.accessToken,
        externalAccountId: seeded.channelId,
        grantedScopes: seeded.grantedScopes,
        ...WINDOW,
      }),
    );
    const country = snapshot.slices.find(
      (slice) => slice.dimension === "country",
    );
    expect(country).toMatchObject({
      provenance: "official_api_analytics",
      availability: "available",
      windowStartDate: WINDOW.windowStartUtc,
      windowEndDate: WINDOW.windowEndUtc,
    });
    // Total 10 000 views including the 250 `ZZ` ones that are never published.
    expect(country?.distribution).toEqual([
      { code: "FR", shareBp: 6000 },
      { code: "US", shareBp: 3000 },
      { code: "BE", shareBp: 750 },
    ]);
    expect(snapshot.collectedAt).toBe(new Date(FIXED_NOW_MS).toISOString());
    expect(snapshot.windowStartDate).toBe(WINDOW.windowStartUtc);
    expect(snapshot.windowEndDate).toBe(WINDOW.windowEndUtc);
  });

  it("discards age13-17 inside the connector and aggregates 45-54, 55-64 and 65+ into 45_plus", async () => {
    const seeded = seedDemographicChannel("UC_demo_age");
    const snapshot = expectValue(
      await client.fetchAudienceDemographics({
        accessToken: seeded.accessToken,
        externalAccountId: seeded.channelId,
        grantedScopes: seeded.grantedScopes,
        ...WINDOW,
      }),
    );
    // The double really answers the minor band on the wire: dropping it is the connector's job.
    const raw = await fetch(
      `${double.baseUrl}/youtube/v2/reports?ids=channel==MINE&startDate=${WINDOW.windowStartUtc}&endDate=${WINDOW.windowEndUtc}&dimensions=ageGroup,gender&metrics=viewerPercentage`,
      { headers: { authorization: `Bearer ${seeded.accessToken}` } },
    );
    expect(await raw.text()).toContain("age13-17");
    const age = snapshot.slices.find((slice) => slice.dimension === "age");
    expect(age?.availability).toBe("available");
    // 12.25+10, 20+15.5+0.5, 8+6, 4+3+2+1.25 percent, no renormalization to 100 %.
    expect(age?.distribution).toEqual([
      { code: "18_24", shareBp: 2225 },
      { code: "25_34", shareBp: 3600 },
      { code: "35_44", shareBp: 1400 },
      { code: "45_plus", shareBp: 1025 },
    ]);
    const total = age?.distribution.reduce(
      (sum, bucket) => sum + bucket.shareBp,
      0,
    );
    expect(total).toBe(8250);
    expect(JSON.stringify(snapshot)).not.toMatch(/13[-_]17|age13|minor/i);
    for (const slice of snapshot.slices) {
      for (const bucket of slice.distribution) {
        expect(bucket.code).not.toMatch(/^(?:age)?1[0-7]|13/);
      }
    }
  });

  it("sums genders over adult rows only and maps genderOther to user_specified", async () => {
    const seeded = seedDemographicChannel("UC_demo_gender");
    const snapshot = expectValue(
      await client.fetchAudienceDemographics({
        accessToken: seeded.accessToken,
        externalAccountId: seeded.channelId,
        grantedScopes: seeded.grantedScopes,
        ...WINDOW,
      }),
    );
    const gender = snapshot.slices.find(
      (slice) => slice.dimension === "gender",
    );
    // female 12.25+20+8+4, male 10+15.5+6+3+2+1.25, other 0.5; the minor 4.5 and 3.5 are not counted.
    expect(gender?.distribution).toEqual([
      { code: "female", shareBp: 4425 },
      { code: "male", shareBp: 3775 },
      { code: "user_specified", shareBp: 50 },
    ]);
  });

  it("accepts the Google spelling user_specified and drops any unknown age or gender code", async () => {
    const seeded = double.seedChannel({
      channelId: "UC_demo_unknown",
      analytics: {
        country: [{ country: "FR", views: 10 }],
        ageGender: [
          {
            ageGroup: "age25-34",
            gender: "user_specified" as never,
            viewerPercentage: 5,
          },
          { ageGroup: "age0-12", gender: "female", viewerPercentage: 7 },
          {
            ageGroup: "age25-34",
            gender: "robot" as never,
            viewerPercentage: 2,
          },
        ],
      },
    });
    const snapshot = expectValue(
      await client.fetchAudienceDemographics({
        accessToken: seeded.accessToken,
        externalAccountId: seeded.channelId,
        grantedScopes: seeded.grantedScopes,
        ...WINDOW,
      }),
    );
    expect(
      snapshot.slices.find((s) => s.dimension === "age")?.distribution,
    ).toEqual([{ code: "25_34", shareBp: 700 }]);
    expect(
      snapshot.slices.find((s) => s.dimension === "gender")?.distribution,
    ).toEqual([{ code: "user_specified", shareBp: 500 }]);
  });

  it("keeps the worker defense in depth in place: the connector output passes through unchanged", async () => {
    const seeded = seedDemographicChannel("UC_demo_defense");
    const snapshot = expectValue(
      await client.fetchAudienceDemographics({
        accessToken: seeded.accessToken,
        externalAccountId: seeded.channelId,
        grantedScopes: seeded.grantedScopes,
        ...WINDOW,
      }),
    );
    expect(filterAdultDemographics(snapshot.slices)).toEqual(snapshot.slices);
  });
});

describe("confidentiality thresholds (RG-SA30, invariant 4)", () => {
  it("marks empty reports restricted_by_threshold with no bucket, never a zero share", async () => {
    const seeded = double.seedChannel({
      channelId: "UC_demo_thresholded",
      analytics: {
        country: [{ country: "FR", views: 100 }],
        countryThresholded: true,
        ageGender: AGE_GENDER_ROWS,
        ageGenderThresholded: true,
      },
    });
    const snapshot = expectValue(
      await client.fetchAudienceDemographics({
        accessToken: seeded.accessToken,
        externalAccountId: seeded.channelId,
        grantedScopes: seeded.grantedScopes,
        ...WINDOW,
      }),
    );
    expect(snapshot.slices.map((slice) => slice.dimension)).toEqual([
      "country",
      "age",
      "gender",
    ]);
    for (const slice of snapshot.slices) {
      expect(slice.availability).toBe("restricted_by_threshold");
      expect(slice.distribution).toEqual([]);
    }
  });

  it("treats a report made only of minors as restricted_by_threshold for age and gender", async () => {
    const seeded = double.seedChannel({
      channelId: "UC_demo_only_minors",
      analytics: {
        country: [{ country: "FR", views: 100 }],
        ageGender: [
          { ageGroup: "age13-17", gender: "female", viewerPercentage: 60 },
          { ageGroup: "age13-17", gender: "male", viewerPercentage: 40 },
        ],
      },
    });
    const snapshot = expectValue(
      await client.fetchAudienceDemographics({
        accessToken: seeded.accessToken,
        externalAccountId: seeded.channelId,
        grantedScopes: seeded.grantedScopes,
        ...WINDOW,
      }),
    );
    const age = snapshot.slices.find((slice) => slice.dimension === "age");
    const gender = snapshot.slices.find(
      (slice) => slice.dimension === "gender",
    );
    expect(age).toMatchObject({
      availability: "restricted_by_threshold",
      distribution: [],
    });
    expect(gender).toMatchObject({
      availability: "restricted_by_threshold",
      distribution: [],
    });
    expect(
      snapshot.slices.find((s) => s.dimension === "country")?.availability,
    ).toBe("available");
  });
});

describe("errors and guards (invariants 7 and 8)", () => {
  it("returns insufficient_scope without any call when yt-analytics.readonly is absent", async () => {
    const seeded = seedDemographicChannel("UC_demo_noscope");
    const result = await client.fetchAudienceDemographics({
      accessToken: seeded.accessToken,
      externalAccountId: seeded.channelId,
      grantedScopes: [YOUTUBE_SCOPE_READONLY],
      ...WINDOW,
    });
    expect(expectError(result).code).toBe("insufficient_scope");
    expect(reportRequests()).toHaveLength(0);
  });

  it("maps quota, rate limit and outage to the closed taxonomy without a leak", async () => {
    const seeded = seedDemographicChannel("UC_demo_faults");
    const input = {
      accessToken: seeded.accessToken,
      externalAccountId: seeded.channelId,
      grantedScopes: seeded.grantedScopes,
      ...WINDOW,
    };
    const reportsFault = { match: { pathPrefix: "/youtube/v2/reports" } };

    double.queueFault({ kind: "quotaExceeded", ...reportsFault });
    expect(
      expectError(await client.fetchAudienceDemographics(input)).code,
    ).toBe("quota_exceeded");

    double.queueFault({ kind: "429", ...reportsFault });
    const limited = expectError(await client.fetchAudienceDemographics(input));
    expect(limited.code).toBe("rate_limited");
    expect(limited.retryAfterSeconds).not.toBeNull();

    double.queueFault({ kind: "500", ...reportsFault });
    expect(
      expectError(await client.fetchAudienceDemographics(input)).code,
    ).toBe("provider_unavailable");

    const serialized = JSON.stringify({
      message: limited.message,
      code: limited.code,
      reason: limited.reasonCode,
    });
    expect(serialized).not.toContain(seeded.accessToken);
    expect(serialized).not.toContain(seeded.channelId);
  });

  it("rejects a malformed token or window before any call", async () => {
    const seeded = seedDemographicChannel("UC_demo_guard");
    const badToken = await client.fetchAudienceDemographics({
      accessToken: "bad token",
      externalAccountId: seeded.channelId,
      grantedScopes: seeded.grantedScopes,
      ...WINDOW,
    });
    expect(expectError(badToken).code).toBe("invalid_payload");
    const badWindow = await client.fetchAudienceDemographics({
      accessToken: seeded.accessToken,
      externalAccountId: seeded.channelId,
      grantedScopes: seeded.grantedScopes,
      windowStartUtc: "2026-12-22",
      windowEndUtc: "2026-09-23",
    });
    expect(expectError(badWindow).code).toBe("invalid_payload");
    expect(reportRequests()).toHaveLength(0);
  });

  it("only reaches the single override origin of the double", () => {
    expect(client.endpoints.allowedOrigins).toEqual([
      new URL(double.baseUrl).origin,
    ]);
  });
});
