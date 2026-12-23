// Native YouTube Analytics demographics client: audience country, adult age bands and gender
// (docs/social-apis/06-etude-technique-youtube.md §2 and §4, 03 RG-SA30, RG-SA34, D15, D124).
// - Two distinct `reports.query` requests (06 §2): `country` with `views`, then `ageGroup,gender` with
//   `viewerPercentage`. `gender` is never combined with `views`, `country` never with `ageGroup,gender`.
// - Minors excluded at the source (D15, RG-SA34): the `age13-17` band is dropped here, before any
//   aggregation or return, and every age code outside the closed adult allow-list is dropped too
//   (fail closed). `age45-54`, `age55-64` and `age65-` are summed into `45_plus`.
// - Shares are integer basis points and are NOT renormalized to 100 % (the remainder stays implicit).
// - Never an invented zero (RG-SA30): an empty report is `restricted_by_threshold` with no bucket.
// - Analytics counts 0 Data API unit (06 §3.1); a missing `yt-analytics.readonly` is `insufficient_scope`.
import type { SocialYoutubeConfig } from "../../../../config/schema.ts";
import type {
  NormalizedDemographicBucket,
  NormalizedDemographicSlice,
  NormalizedDemographicsSnapshot,
  ProviderResult,
  SocialDemographicsProvider,
} from "../../contracts.ts";
import { ProviderError, type ProviderErrorCode } from "../../errors.ts";
import {
  queryYouTubeReport,
  YOUTUBE_ANALYTICS_QUOTA_UNITS,
  type ReportRow,
} from "./analytics-client.ts";
import {
  resolveYouTubeEndpoints,
  YOUTUBE_SCOPE_ANALYTICS_READONLY,
  type YouTubeEndpoints,
} from "./endpoints.ts";

const NETWORK_CODE = "youtube";
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const COUNTRY_CODE_PATTERN = /^[A-Z]{2}$/;
const UNKNOWN_COUNTRY_CODE = "ZZ";
const MAX_ACCESS_TOKEN_LENGTH = 4096;
const MAX_PERCENT = 100;
const BASIS_POINTS_PER_PERCENT = 100;
const MAX_COUNTRY_ROWS = 250;

/** Normalized adult age codes, in output order (03 RG-SA34). */
export const YOUTUBE_ADULT_AGE_CODES = [
  "18_24",
  "25_34",
  "35_44",
  "45_plus",
] as const;
type AdultAgeCode = (typeof YOUTUBE_ADULT_AGE_CODES)[number];

/** Closed map from the Google `ageGroup` values to the adult codes; anything else is dropped (D15). */
const AGE_GROUP_TO_CODE: Readonly<Record<string, AdultAgeCode>> = Object.freeze(
  {
    "age18-24": "18_24",
    "age25-34": "25_34",
    "age35-44": "35_44",
    "age45-54": "45_plus",
    "age55-64": "45_plus",
    "age65-": "45_plus",
  },
);

/** Normalized genders, in output order. */
export const YOUTUBE_GENDER_CODES = [
  "female",
  "male",
  "user_specified",
] as const;
type GenderCode = (typeof YOUTUBE_GENDER_CODES)[number];

/** Google answers `user_specified`; the local double seeds its legacy `genderOther` spelling. */
const GENDER_TO_CODE: Readonly<Record<string, GenderCode>> = Object.freeze({
  female: "female",
  male: "male",
  user_specified: "user_specified",
  genderOther: "user_specified",
});

export type YouTubeDemographicsClientOptions = {
  readonly config: Pick<SocialYoutubeConfig, "apiBaseUrl">;
  readonly fetch?: typeof fetch;
  readonly now?: () => number;
};

/** Demographics capability of the YouTube provider plus the endpoints it is bound to. */
export type YouTubeDemographicsClient = SocialDemographicsProvider & {
  readonly endpoints: YouTubeEndpoints;
};

function hasControlOrSpace(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function providerError(
  code: ProviderErrorCode,
  reasonCode: string,
  httpStatus: number | null = null,
): ProviderError {
  return new ProviderError(code, {
    networkCode: NETWORK_CODE,
    reasonCode,
    httpStatus,
    retryAfterSeconds: null,
  });
}

function invalidValues(): ProviderError {
  return providerError("invalid_payload", "invalid_report_values", 200);
}

function toBasisPoints(viewerShare: number): number {
  return Math.round(viewerShare * BASIS_POINTS_PER_PERCENT);
}

type CountryOutcome =
  | { readonly ok: true; readonly distribution: NormalizedDemographicBucket[] }
  | { readonly ok: false; readonly error: ProviderError };

/** Views per country converted to a share of the total views of the report (06 §4). */
function normalizeCountry(rows: readonly ReportRow[]): CountryOutcome {
  if (rows.length > MAX_COUNTRY_ROWS) {
    return { ok: false, error: invalidValues() };
  }
  const viewsByCountry = new Map<string, number>();
  let total = 0;
  for (const row of rows) {
    const views = row.views;
    const country = row.country;
    if (
      typeof country !== "string" ||
      typeof views !== "number" ||
      !Number.isFinite(views) ||
      views < 0
    ) {
      return { ok: false, error: invalidValues() };
    }
    // Unknown or malformed codes count in the total but are not published as a country.
    total += views;
    if (
      COUNTRY_CODE_PATTERN.test(country) &&
      country !== UNKNOWN_COUNTRY_CODE
    ) {
      viewsByCountry.set(country, (viewsByCountry.get(country) ?? 0) + views);
    }
  }
  if (total <= 0) {
    return { ok: true, distribution: [] };
  }
  const distribution = [...viewsByCountry.entries()]
    .filter(([, views]) => views > 0)
    .sort((left, right) => right[1] - left[1] || (left[0] < right[0] ? -1 : 1))
    .map(([code, views]) => ({
      code,
      shareBp: Math.round(
        (views / total) * MAX_PERCENT * BASIS_POINTS_PER_PERCENT,
      ),
    }));
  return { ok: true, distribution };
}

type AgeGenderOutcome =
  | {
      readonly ok: true;
      readonly age: NormalizedDemographicBucket[];
      readonly gender: NormalizedDemographicBucket[];
    }
  | { readonly ok: false; readonly error: ProviderError };

/**
 * D15: every row whose age band is not an allow-listed adult band (notably `age13-17`) is discarded
 * first; age and gender are then summed over adult rows only, without renormalization (RG-SA34).
 */
function normalizeAgeGender(rows: readonly ReportRow[]): AgeGenderOutcome {
  const agePercent = new Map<AdultAgeCode, number>();
  const genderPercent = new Map<GenderCode, number>();
  for (const row of rows) {
    const ageGroup = row.ageGroup;
    const gender = row.gender;
    const percentage = row.viewerPercentage;
    if (
      typeof ageGroup !== "string" ||
      typeof gender !== "string" ||
      typeof percentage !== "number" ||
      !Number.isFinite(percentage) ||
      percentage < 0 ||
      percentage > MAX_PERCENT
    ) {
      return { ok: false, error: invalidValues() };
    }
    const ageCode = AGE_GROUP_TO_CODE[ageGroup];
    if (ageCode === undefined) {
      continue;
    }
    agePercent.set(ageCode, (agePercent.get(ageCode) ?? 0) + percentage);
    const genderCode = GENDER_TO_CODE[gender];
    if (genderCode !== undefined) {
      genderPercent.set(
        genderCode,
        (genderPercent.get(genderCode) ?? 0) + percentage,
      );
    }
  }
  const age = YOUTUBE_ADULT_AGE_CODES.flatMap((code) => {
    const percent = agePercent.get(code);
    return percent === undefined
      ? []
      : [{ code, shareBp: toBasisPoints(percent) }];
  });
  const gender = YOUTUBE_GENDER_CODES.flatMap((code) => {
    const percent = genderPercent.get(code);
    return percent === undefined
      ? []
      : [{ code, shareBp: toBasisPoints(percent) }];
  });
  return { ok: true, age, gender };
}

/** Builds the YouTube Analytics demographics client on the closed Google endpoint map (D124). */
export function createYouTubeDemographicsClient(
  options: YouTubeDemographicsClientOptions,
): YouTubeDemographicsClient {
  const endpoints = resolveYouTubeEndpoints(options.config.apiBaseUrl);
  const now = options.now ?? (() => Date.now());

  function failure<T>(error: ProviderError): ProviderResult<T> {
    return { ok: false, error, quotaUnitsSpent: YOUTUBE_ANALYTICS_QUOTA_UNITS };
  }

  return {
    endpoints,

    async fetchAudienceDemographics(input) {
      if (!input.grantedScopes.includes(YOUTUBE_SCOPE_ANALYTICS_READONLY)) {
        return failure(
          providerError("insufficient_scope", "missing_analytics_scope"),
        );
      }
      if (
        input.accessToken.length === 0 ||
        input.accessToken.length > MAX_ACCESS_TOKEN_LENGTH ||
        hasControlOrSpace(input.accessToken)
      ) {
        return failure(
          providerError("invalid_payload", "invalid_access_token"),
        );
      }
      if (
        !ISO_DATE_PATTERN.test(input.windowStartUtc) ||
        !ISO_DATE_PATTERN.test(input.windowEndUtc) ||
        input.windowStartUtc > input.windowEndUtc
      ) {
        return failure(providerError("invalid_payload", "invalid_window"));
      }
      const window = {
        startDate: input.windowStartUtc,
        endDate: input.windowEndUtc,
      };

      // Request 1: country, with `views` only (06 §2).
      const countryReport = await queryYouTubeReport({
        endpoints,
        fetch: options.fetch,
        nowMs: now(),
        accessToken: input.accessToken,
        params: { ...window, metrics: "views", dimensions: "country" },
      });
      if (!countryReport.ok) {
        return failure(countryReport.error);
      }
      const country = normalizeCountry(countryReport.rows);
      if (!country.ok) {
        return failure(country.error);
      }

      // Request 2: ageGroup and gender together, with `viewerPercentage` only, never with `views`.
      const ageGenderReport = await queryYouTubeReport({
        endpoints,
        fetch: options.fetch,
        nowMs: now(),
        accessToken: input.accessToken,
        params: {
          ...window,
          metrics: "viewerPercentage",
          dimensions: "ageGroup,gender",
        },
      });
      if (!ageGenderReport.ok) {
        return failure(ageGenderReport.error);
      }
      const ageGender = normalizeAgeGender(ageGenderReport.rows);
      if (!ageGender.ok) {
        return failure(ageGender.error);
      }

      const slice = (
        dimension: NormalizedDemographicSlice["dimension"],
        distribution: readonly NormalizedDemographicBucket[],
      ): NormalizedDemographicSlice => ({
        provenance: "official_api_analytics",
        dimension,
        // An empty answer is a privacy threshold, never a zero share (RG-SA30).
        availability:
          distribution.length === 0 ? "restricted_by_threshold" : "available",
        windowStartDate: input.windowStartUtc,
        windowEndDate: input.windowEndUtc,
        distribution,
      });

      const value: NormalizedDemographicsSnapshot = {
        collectedAt: new Date(now()).toISOString(),
        windowStartDate: input.windowStartUtc,
        windowEndDate: input.windowEndUtc,
        slices: [
          slice("country", country.distribution),
          slice("age", ageGender.age),
          slice("gender", ageGender.gender),
        ],
      };
      return {
        ok: true,
        value,
        quotaUnitsSpent: YOUTUBE_ANALYTICS_QUOTA_UNITS,
      };
    },
  };
}
