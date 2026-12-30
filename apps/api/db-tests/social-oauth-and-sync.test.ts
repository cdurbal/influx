// Integration & security tests for social OAuth PKCE S256, /v1/me/social/* routes, and E-7/E-9
// worker loops against real Postgres + buildServer + TokenCipher + loopback social-api-double
// (SAB-08, SAB-T7; docs/social-apis/03 CA-SA01..CA-SA05, CL-1..CL-9, T13, T14, C-1, C-2, D60).
// Zero external network calls (16 RG148): every third-party call hits 127.0.0.1 via boundedFetch.
import type {
  AudienceSharingConsentsResponse,
  OAuthCompleteResponse,
  OAuthStartResponse,
  OnDemandSyncResponse,
  SocialConnectionListResponse,
} from "@influx/contracts/social";
import { localRoleUrl, type LoginRole } from "@influx/test-kit/db";
import { valuesFoundIn } from "@influx/test-kit/logs";
import {
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
  startSocialApiDouble,
  YOUTUBE_SCOPE_ANALYTICS_READONLY,
  YOUTUBE_SCOPE_READONLY,
  type SocialApiDouble,
} from "@influx/test-kit/social-api-double";
import type { LightMyRequestResponse } from "fastify";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  ensureInForce,
  LOCAL_SEED_DRAFTS,
} from "../scripts/terms-publication.ts";
import {
  closeDatabase,
  createApiDatabase,
  createWorkerDatabase,
  type ApiDatabase,
  type WorkerDatabase,
} from "../src/db/index.ts";
import type {
  DemographicDimension,
  NormalizedAccountMetricsSnapshot,
  NormalizedContentItem,
  NormalizedDemographicSlice,
  ProviderResult,
  SocialProvider,
} from "../src/domains/social/contracts.ts";
import { ProviderError } from "../src/domains/social/errors.ts";
import {
  boundedFetch,
  parseRetryAfterSeconds,
} from "../src/domains/social/http.ts";
import { createSocialProviderRegistry } from "../src/domains/social/registry.ts";
import {
  createSocialRetentionWorker,
  type SocialRetentionWorker,
} from "../src/domains/social/retention-worker.ts";
import {
  createSocialSyncWorker,
  quotaBucketKeyFor,
  type SocialSyncWorker,
} from "../src/domains/social/sync-worker.ts";
import { AUTH_COOKIES } from "../src/platform/auth-cookies.ts";
import { createLogger } from "../src/platform/logger.ts";
import {
  createTokenCipher,
  parseTokenEncryptionKeys,
  TokenDecryptionError,
  type TokenCipher,
} from "../src/platform/token-cipher.ts";
import { buildServer, type ApiServer } from "../src/server.ts";
import { captureLogs, testApiConfig, WEB_SECRET } from "../tests/helpers.ts";
import { migrationRole, testDataSet } from "./support.ts";

const TEST_KEY_V1 = Buffer.alloc(32, 0x5a).toString("base64");
const WORKER_ID = "sab08-db-worker";

let migration: postgres.Sql;
let database: ApiDatabase;
let workerDatabase: WorkerDatabase;
let apiDouble: SocialApiDouble;
let cipher: TokenCipher;
let termsInForceFr: string;
let baselineAuditSeq = "0";

const createdAccountIds: string[] = [];
const touchedBucketKeys = new Set<string>();
const openServers: ApiServer[] = [];
const logCaptures: (() => string)[] = [];
const watchedSecrets = new Set<string>();

function localConnection(role: LoginRole) {
  return { url: localRoleUrl(role), role, tls: false };
}

function trackSecret(value: string | null | undefined): void {
  if (typeof value === "string" && value.length >= 6) {
    watchedSecrets.add(value);
  }
}

function parseDurationSeconds(isoDuration: string | undefined): number | null {
  if (typeof isoDuration !== "string") {
    return null;
  }
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(isoDuration);
  if (match === null) {
    return null;
  }
  const hours = Number.parseInt(match[1] ?? "0", 10);
  const minutes = Number.parseInt(match[2] ?? "0", 10);
  const seconds = Number.parseInt(match[3] ?? "0", 10);
  return hours * 3600 + minutes * 60 + seconds;
}

function mapDoubleHttpFailure(
  status: number,
  headers: Headers,
  body: unknown,
): ProviderError {
  if (status === 429) {
    return new ProviderError("rate_limited", {
      networkCode: "youtube",
      httpStatus: 429,
      retryAfterSeconds: parseRetryAfterSeconds(headers) ?? 60,
      reasonCode: "rate_limited",
    });
  }
  const errObj =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>)
      : {};
  const oauthError = typeof errObj.error === "string" ? errObj.error : null;
  const googleError =
    typeof errObj.error === "object" && errObj.error !== null
      ? (errObj.error as {
          errors?: { reason?: string }[];
          status?: string;
        })
      : null;
  const googleReason = googleError?.errors?.[0]?.reason ?? null;

  if (oauthError === "access_denied") {
    return new ProviderError("oauth_access_denied", {
      networkCode: "youtube",
      httpStatus: status,
      reasonCode: "access_denied",
    });
  }
  if (oauthError === "invalid_grant") {
    return new ProviderError("oauth_invalid_grant", {
      networkCode: "youtube",
      httpStatus: status,
      reasonCode: "invalid_grant",
    });
  }
  if (status === 401) {
    return new ProviderError("token_revoked", {
      networkCode: "youtube",
      httpStatus: 401,
      reasonCode: "unauthorized",
    });
  }
  if (status === 403) {
    if (
      googleReason === "quotaExceeded" ||
      googleReason === "dailyLimitExceeded"
    ) {
      return new ProviderError("quota_exceeded", {
        networkCode: "youtube",
        httpStatus: 403,
        retryAfterSeconds: parseRetryAfterSeconds(headers) ?? 900,
        reasonCode: "quota_exceeded",
      });
    }
    if (googleReason === "insufficientPermissions") {
      return new ProviderError("insufficient_scope", {
        networkCode: "youtube",
        httpStatus: 403,
        reasonCode: "insufficient_scope",
      });
    }
    return new ProviderError("account_type_ineligible", {
      networkCode: "youtube",
      httpStatus: 403,
      reasonCode: "forbidden",
    });
  }
  if (status >= 500) {
    return new ProviderError("provider_unavailable", {
      networkCode: "youtube",
      httpStatus: status,
      reasonCode: "upstream_5xx",
    });
  }
  return new ProviderError("invalid_payload", {
    networkCode: "youtube",
    httpStatus: status,
    reasonCode: "unexpected_status",
  });
}

/** Loopback-only SocialProvider backed by `social-api-double` via `boundedFetch` (16 RG148). */
function createLoopbackYoutubeProvider(
  doubleServer: SocialApiDouble,
  nowMs: () => number,
): SocialProvider {
  const allowedOrigins = [doubleServer.baseUrl];

  async function callDoubleJson(
    pathAndQuery: string,
    options: {
      method?: "GET" | "POST";
      headers?: Record<string, string>;
      body?: string;
    } = {},
  ): Promise<ProviderResult<Record<string, unknown>>> {
    const res = await boundedFetch(`${doubleServer.baseUrl}${pathAndQuery}`, {
      method: options.method ?? "GET",
      headers: options.headers,
      body: options.body,
      allowedOrigins,
      networkCode: "youtube",
      timeoutMs: 3_000,
    });
    if (!res.ok) {
      return res;
    }
    const parsed = res.value.parseJson();
    if (!res.value.ok) {
      const body = parsed.ok ? parsed.value : null;
      return {
        ok: false,
        error: mapDoubleHttpFailure(res.value.status, res.value.headers, body),
      };
    }
    if (!parsed.ok) {
      return parsed;
    }
    if (typeof parsed.value !== "object" || parsed.value === null) {
      return {
        ok: false,
        error: new ProviderError("invalid_payload", {
          networkCode: "youtube",
          reasonCode: "non_object_json",
        }),
      };
    }
    return { ok: true, value: parsed.value as Record<string, unknown> };
  }

  return {
    networkCode: "youtube",
    apiVersion: "data-v3/analytics-v2",
    isConfigured: true,
    defaultScopes: [YOUTUBE_SCOPE_READONLY, YOUTUBE_SCOPE_ANALYTICS_READONLY],
    requiredScopes: [YOUTUBE_SCOPE_READONLY],
    capabilities: {
      ownershipVerification: true,
      accountMetrics: true,
      contentMetrics: true,
      contentFormatSplit: true,
      demographics: { country: true, age: true, gender: true },
      supportsPartialScopeGrant: true,
      supportsTokenRefresh: true,
      supportsRemoteRevocation: true,
      maxRetentionDaysWithoutRefresh: 30,
      revocationPurgeSlaHours: 24,
    },

    buildAuthorizationUrl({
      state,
      codeChallenge,
      redirectUri,
      locale,
      requestedScopes,
    }) {
      const url = new URL(`${doubleServer.baseUrl}/oauth2/auth`);
      url.searchParams.set("response_type", "code");
      url.searchParams.set("client_id", SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID);
      url.searchParams.set("redirect_uri", redirectUri);
      url.searchParams.set("code_challenge", codeChallenge);
      url.searchParams.set("code_challenge_method", "S256");
      url.searchParams.set("state", state);
      url.searchParams.set("scope", requestedScopes.join(" "));
      url.searchParams.set("hl", locale);
      return url;
    },

    async exchangeAuthorizationCode({ code, codeVerifier, redirectUri }) {
      const body = new URLSearchParams({
        grant_type: "authorization_code",
        code,
        code_verifier: codeVerifier,
        redirect_uri: redirectUri,
        client_id: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
        client_secret: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
      }).toString();
      const res = await callDoubleJson("/oauth2/token", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body,
      });
      if (!res.ok) {
        return res;
      }
      const accessToken = String(res.value.access_token ?? "");
      const refreshToken =
        typeof res.value.refresh_token === "string"
          ? res.value.refresh_token
          : null;
      const expiresIn =
        typeof res.value.expires_in === "number" ? res.value.expires_in : 3600;
      const scopeRaw = String(res.value.scope ?? "");
      trackSecret(accessToken);
      trackSecret(refreshToken);
      return {
        ok: true,
        value: {
          accessToken,
          refreshToken,
          accessTokenExpiresAt: new Date(nowMs() + expiresIn * 1000),
          refreshTokenExpiresAt: null,
          grantedScopes: scopeRaw
            .split(/\s+/)
            .map((s) => s.trim())
            .filter((s) => s.length > 0),
          tokenType: String(res.value.token_type ?? "Bearer"),
        },
      };
    },

    async refreshAccessToken({ refreshToken }) {
      const body = new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
        client_secret: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
      }).toString();
      const res = await callDoubleJson("/oauth2/token", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body,
      });
      if (!res.ok) {
        return res;
      }
      const accessToken = String(res.value.access_token ?? "");
      const nextRefresh =
        typeof res.value.refresh_token === "string"
          ? res.value.refresh_token
          : null;
      const expiresIn =
        typeof res.value.expires_in === "number" ? res.value.expires_in : 3600;
      const scopeRaw = String(res.value.scope ?? "");
      trackSecret(accessToken);
      trackSecret(nextRefresh);
      return {
        ok: true,
        value: {
          accessToken,
          refreshToken: nextRefresh,
          accessTokenExpiresAt: new Date(nowMs() + expiresIn * 1000),
          refreshTokenExpiresAt: null,
          grantedScopes: scopeRaw
            .split(/\s+/)
            .map((s) => s.trim())
            .filter((s) => s.length > 0),
          tokenType: String(res.value.token_type ?? "Bearer"),
        },
        quotaUnitsSpent: 0,
      };
    },

    async revokeToken({ token, tokenTypeHint }) {
      const body = new URLSearchParams({
        token,
        token_type_hint: tokenTypeHint,
      }).toString();
      const res = await callDoubleJson("/oauth2/revoke", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body,
      });
      if (!res.ok) {
        return res;
      }
      return { ok: true, value: null };
    },

    async fetchConnectedIdentity({ accessToken }) {
      const res = await callDoubleJson(
        "/youtube/v3/channels?part=id,snippet,contentDetails,statistics,status&mine=true",
        {
          headers: { authorization: `Bearer ${accessToken}` },
        },
      );
      if (!res.ok) {
        return res;
      }
      const items = Array.isArray(res.value.items) ? res.value.items : [];
      const first = items[0] as
        | {
            id?: string;
            snippet?: { title?: string; customUrl?: string };
          }
        | undefined;
      if (first === undefined || typeof first.id !== "string") {
        return {
          ok: false,
          error: new ProviderError("account_not_found", {
            networkCode: "youtube",
            reasonCode: "no_channel_on_google_account",
          }),
        };
      }
      const customUrl = first.snippet?.customUrl ?? null;
      const profileUrl =
        customUrl !== null && customUrl.startsWith("@")
          ? `https://www.youtube.com/${customUrl}`
          : `https://www.youtube.com/channel/${first.id}`;
      trackSecret(customUrl);
      trackSecret(profileUrl);
      return {
        ok: true,
        value: {
          externalAccountId: first.id,
          externalHandle: customUrl,
          externalDisplayName: first.snippet?.title ?? null,
          externalProfileUrl: profileUrl,
          externalAccountType: "standard",
        },
      };
    },

    accountMetrics: {
      async fetchAccountMetrics({
        accessToken,
        grantedScopes,
        windowStartUtc,
        windowEndUtc,
      }): Promise<ProviderResult<NormalizedAccountMetricsSnapshot>> {
        const chRes = await callDoubleJson(
          "/youtube/v3/channels?part=id,snippet,statistics&mine=true",
          { headers: { authorization: `Bearer ${accessToken}` } },
        );
        if (!chRes.ok) {
          return chRes;
        }
        const unitsSpent = 1;
        const items = Array.isArray(chRes.value.items) ? chRes.value.items : [];
        const first = items[0] as
          | {
              statistics?: {
                subscriberCount?: string;
                hiddenSubscriberCount?: boolean;
                viewCount?: string;
                videoCount?: string;
              };
            }
          | undefined;
        if (first === undefined) {
          return {
            ok: false,
            error: new ProviderError("account_not_found", {
              networkCode: "youtube",
            }),
            quotaUnitsSpent: unitsSpent,
          };
        }
        const stats = first.statistics ?? {};
        const hiddenSubs = stats.hiddenSubscriberCount === true;
        const followersCount =
          hiddenSubs || stats.subscriberCount === undefined
            ? null
            : Number.parseInt(stats.subscriberCount, 10);

        let periodViews: number | null = null;
        let periodLikes: number | null = null;
        let periodComments: number | null = null;
        let periodShares: number | null = null;
        let avgViewDurationSec: number | null = null;
        let avgViewPercentageBp: number | null = null;

        if (grantedScopes.includes(YOUTUBE_SCOPE_ANALYTICS_READONLY)) {
          const repRes = await callDoubleJson(
            `/youtube/v2/reports?ids=channel%3D%3DMINE&startDate=${windowStartUtc}&endDate=${windowEndUtc}&metrics=views,likes,comments,shares,averageViewDuration,averageViewPercentage`,
            { headers: { authorization: `Bearer ${accessToken}` } },
          );
          if (!repRes.ok) {
            return {
              ok: false,
              error: repRes.error,
              quotaUnitsSpent: unitsSpent,
            };
          }
          const rows = Array.isArray(repRes.value.rows)
            ? repRes.value.rows
            : [];
          const row = rows[0] as number[] | undefined;
          if (row !== undefined) {
            periodViews =
              typeof row[0] === "number" ? Math.round(row[0]) : null;
            periodLikes =
              typeof row[1] === "number" ? Math.round(row[1]) : null;
            periodComments =
              typeof row[2] === "number" ? Math.round(row[2]) : null;
            periodShares =
              typeof row[3] === "number" ? Math.round(row[3]) : null;
            avgViewDurationSec =
              typeof row[4] === "number" ? Math.round(row[4]) : null;
            avgViewPercentageBp =
              typeof row[5] === "number"
                ? Math.min(10_000, Math.max(0, Math.round(row[5] * 100)))
                : null;
          }
        }

        const collectedAt = new Date(nowMs()).toISOString();
        return {
          ok: true,
          quotaUnitsSpent: unitsSpent,
          value: {
            provenance: "official_api_data",
            collectedAt,
            periodStartDate: windowStartUtc,
            periodEndDate: windowEndUtc,
            isInstantaneous: false,
            followersCount,
            followersAvailability: hiddenSubs ? "hidden_by_owner" : "available",
            followersIsRounded: !hiddenSubs,
            totalViews:
              stats.viewCount !== undefined
                ? Number.parseInt(stats.viewCount, 10)
                : null,
            totalContentCount:
              stats.videoCount !== undefined
                ? Number.parseInt(stats.videoCount, 10)
                : null,
            postsLast30Days: null,
            avgCommentsLast12: null,
            periodViews,
            periodReach: null,
            periodImpressions: null,
            periodLikes,
            periodComments,
            periodShares,
            periodSaves: null,
            avgViewDurationSec,
            avgViewPercentageBp,
            metricAvailability: {
              followers_count: hiddenSubs ? "hidden_by_owner" : "available",
              reach: "unavailable_by_api",
              impressions: "unavailable_by_api",
              saves: "unavailable_by_api",
            },
            platformExtras: { hiddenSubscriberCount: hiddenSubs },
          },
        };
      },
    },

    contentMetrics: {
      async fetchRecentContents({ accessToken, maxItems }) {
        const chRes = await callDoubleJson(
          "/youtube/v3/channels?part=id,contentDetails&mine=true",
          { headers: { authorization: `Bearer ${accessToken}` } },
        );
        if (!chRes.ok) {
          return chRes;
        }
        let unitsSpent = 1;
        const chItems = Array.isArray(chRes.value.items)
          ? chRes.value.items
          : [];
        const firstCh = chItems[0] as
          | {
              contentDetails?: { relatedPlaylists?: { uploads?: string } };
            }
          | undefined;
        const uploadsId = firstCh?.contentDetails?.relatedPlaylists?.uploads;
        const collectedAt = new Date(nowMs()).toISOString();
        if (typeof uploadsId !== "string" || uploadsId.length === 0) {
          return {
            ok: true,
            quotaUnitsSpent: unitsSpent,
            value: {
              collectedAt,
              items: [],
              truncated: false,
              nextPageToken: null,
            },
          };
        }

        const pageLimit = Math.min(50, Math.max(1, maxItems));
        const plRes = await callDoubleJson(
          `/youtube/v3/playlistItems?part=snippet,contentDetails&playlistId=${encodeURIComponent(uploadsId)}&maxResults=${pageLimit}`,
          { headers: { authorization: `Bearer ${accessToken}` } },
        );
        unitsSpent += 1;
        if (!plRes.ok) {
          return { ok: false, error: plRes.error, quotaUnitsSpent: unitsSpent };
        }
        const plItems = Array.isArray(plRes.value.items)
          ? plRes.value.items
          : [];
        const videoIds = plItems
          .map(
            (item) =>
              (item as { contentDetails?: { videoId?: string } }).contentDetails
                ?.videoId,
          )
          .filter(
            (id): id is string => typeof id === "string" && id.length > 0,
          );
        if (videoIds.length === 0) {
          return {
            ok: true,
            quotaUnitsSpent: unitsSpent,
            value: {
              collectedAt,
              items: [],
              truncated: false,
              nextPageToken: null,
            },
          };
        }

        const vidRes = await callDoubleJson(
          `/youtube/v3/videos?part=snippet,contentDetails,statistics,status&id=${encodeURIComponent(videoIds.join(","))}`,
          { headers: { authorization: `Bearer ${accessToken}` } },
        );
        unitsSpent += 1;
        if (!vidRes.ok) {
          return {
            ok: false,
            error: vidRes.error,
            quotaUnitsSpent: unitsSpent,
          };
        }
        const vidItems = Array.isArray(vidRes.value.items)
          ? vidRes.value.items
          : [];
        const items: NormalizedContentItem[] = vidItems.map((raw) => {
          const video = raw as {
            id: string;
            snippet?: { publishedAt?: string };
            contentDetails?: { duration?: string };
            statistics?: {
              viewCount?: string;
              likeCount?: string;
              commentCount?: string;
            };
            status?: { privacyStatus?: string };
          };
          const durationSec = parseDurationSeconds(
            video.contentDetails?.duration,
          );
          const isShort = durationSec !== null && durationSec <= 180;
          return {
            externalContentId: video.id,
            contentFormat: isShort ? "short_video" : "long_video",
            formatDetectionMethod: "duration_heuristic",
            publishedAt: video.snippet?.publishedAt ?? collectedAt,
            durationSeconds: durationSec,
            isLiveOrigin: false,
            isPublic: (video.status?.privacyStatus ?? "public") === "public",
            isExcludedFromScoring: false,
            metrics: {
              provenance: "official_api_data",
              collectedAt,
              views:
                video.statistics?.viewCount !== undefined
                  ? Number.parseInt(video.statistics.viewCount, 10)
                  : null,
              reach: null,
              impressions: null,
              likes:
                video.statistics?.likeCount !== undefined
                  ? Number.parseInt(video.statistics.likeCount, 10)
                  : null,
              comments:
                video.statistics?.commentCount !== undefined
                  ? Number.parseInt(video.statistics.commentCount, 10)
                  : null,
              shares: null,
              saves: null,
              avgViewDurationSec: null,
              avgViewPercentageBp: null,
              metricAvailability: {
                reach: "unavailable_by_api",
                impressions: "unavailable_by_api",
              },
              platformExtras: {},
            },
          };
        });
        return {
          ok: true,
          quotaUnitsSpent: unitsSpent,
          value: {
            collectedAt,
            items,
            truncated: false,
            nextPageToken: null,
          },
        };
      },
    },

    demographics: {
      async fetchAudienceDemographics({
        accessToken,
        grantedScopes,
        windowStartUtc,
        windowEndUtc,
      }) {
        const collectedAt = new Date(nowMs()).toISOString();
        if (!grantedScopes.includes(YOUTUBE_SCOPE_ANALYTICS_READONLY)) {
          return {
            ok: false,
            error: new ProviderError("insufficient_scope", {
              networkCode: "youtube",
              reasonCode: "missing_analytics_scope",
            }),
          };
        }
        const countryRes = await callDoubleJson(
          `/youtube/v2/reports?ids=channel%3D%3DMINE&startDate=${windowStartUtc}&endDate=${windowEndUtc}&dimensions=country&metrics=views`,
          { headers: { authorization: `Bearer ${accessToken}` } },
        );
        if (!countryRes.ok) {
          return countryRes;
        }
        const ageRes = await callDoubleJson(
          `/youtube/v2/reports?ids=channel%3D%3DMINE&startDate=${windowStartUtc}&endDate=${windowEndUtc}&dimensions=ageGroup&metrics=viewerPercentage`,
          { headers: { authorization: `Bearer ${accessToken}` } },
        );
        if (!ageRes.ok) {
          return ageRes;
        }

        const slices: NormalizedDemographicSlice[] = [];
        const countryRows = Array.isArray(countryRes.value.rows)
          ? (countryRes.value.rows as [string, number][])
          : [];
        const totalCountryViews = countryRows.reduce(
          (sum, r) => sum + (typeof r[1] === "number" ? r[1] : 0),
          0,
        );
        if (countryRows.length > 0 && totalCountryViews > 0) {
          slices.push({
            provenance: "official_api_analytics",
            dimension: "country" satisfies DemographicDimension,
            availability: "available",
            windowStartDate: windowStartUtc,
            windowEndDate: windowEndUtc,
            distribution: countryRows.map(([code, views]) => ({
              code,
              shareBp: Math.min(
                10_000,
                Math.round((views / totalCountryViews) * 10_000),
              ),
            })),
          });
        }

        const ageRows = Array.isArray(ageRes.value.rows)
          ? (ageRes.value.rows as [string, number][])
          : [];
        if (ageRows.length > 0) {
          slices.push({
            provenance: "official_api_analytics",
            dimension: "age" satisfies DemographicDimension,
            availability: "available",
            windowStartDate: windowStartUtc,
            windowEndDate: windowEndUtc,
            distribution: ageRows.map((ageRow) => ({
              code: ageRow[0],
              shareBp: Math.min(10_000, Math.round(ageRow[1] * 100)),
            })),
          });
        }

        return {
          ok: true,
          quotaUnitsSpent: 0,
          value: {
            collectedAt,
            windowStartDate: windowStartUtc,
            windowEndDate: windowEndUtc,
            slices,
          },
        };
      },
    },
  };
}

type TestMember = {
  readonly accountId: string;
  readonly session: string;
};

async function createTestMember(
  role: "creator" | "advertiser",
  locale: "fr" | "en" = "fr",
): Promise<TestMember> {
  const accountId = randomUUID();
  const email = `sab08-${role}-${accountId}@example.test`;
  await migration.begin(async (tx) => {
    await tx`
      insert into identity.accounts
        (id, auth_user_id, email, email_verified_at, country_code, preferred_language,
         is_adult_attested, adult_attested_at, declared_status)
      values (${accountId}, ${randomUUID()}, ${email}, now(), 'FR', ${locale},
              true, now(), ${role === "advertiser" ? "business" : "individual"}::identity.declared_status)`;
    await tx`
      insert into identity.account_roles (account_id, role)
      values (${accountId}, ${role}::identity.account_role)`;
    if (role === "advertiser") {
      await tx`
        insert into profiles.advertiser_profiles (account_id, legal_name)
        values (${accountId}, ${`Brand ${accountId.slice(0, 8)}`})`;
    } else {
      await tx`
        insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
        values (${accountId}, profiles.new_creator_alias(), 'FR')`;
    }
    await tx`
      insert into identity.terms_acceptances (account_id, terms_version_id, nature, channel, locale)
      values (${accountId}, ${termsInForceFr}, 'acceptance', 'signup', 'fr')`;
  });
  const token = randomBytes(32);
  await migration`
    insert into identity.sessions (token_hash, account_id, surface, mfa_method, user_agent_summary)
    values (${createHash("sha256").update(token).digest()}, ${accountId}, 'member', null,
            'firefox.windows')`;
  const session = token.toString("base64url");
  createdAccountIds.push(accountId);
  trackSecret(session);
  trackSecret(email);
  return { accountId, session };
}

function buildTestApp(nowMs: () => number = () => Date.now()): ApiServer {
  const logs = captureLogs();
  logCaptures.push(() => logs.text());
  const registryLogger = createLogger(
    { service: "api", environment: "development", version: "test" },
    logs.destination,
  );
  const provider = createLoopbackYoutubeProvider(apiDouble, nowMs);
  const registry = createSocialProviderRegistry({
    modes: { youtube: "live" },
    providers: [provider],
    now: nowMs,
    logger: registryLogger,
  });
  const server = buildServer(testApiConfig(), {
    logDestination: logs.destination,
    database,
    identity: { now: () => new Date(nowMs()) },
    social: {
      registry,
      cipher,
      now: () => new Date(nowMs()),
    },
  });
  openServers.push(server);
  return server;
}

function buildWorkerHarness(
  nowMs: () => number = () => Date.now(),
  opts: { mode?: "live" | "disabled" } = {},
): {
  syncWorker: SocialSyncWorker;
  retentionWorker: SocialRetentionWorker;
} {
  const logs = captureLogs();
  logCaptures.push(() => logs.text());
  const logger = createLogger(
    { service: "worker", environment: "development", version: "test" },
    logs.destination,
  );
  const provider = createLoopbackYoutubeProvider(apiDouble, nowMs);
  const registry = createSocialProviderRegistry({
    modes: { youtube: opts.mode ?? "live" },
    providers: [provider],
    now: nowMs,
    logger,
  });
  const retentionWorker = createSocialRetentionWorker({
    database: workerDatabase,
    logger,
    batchLimit: 1000,
    maxBatches: 10,
  });
  const syncWorker = createSocialSyncWorker({
    database: workerDatabase,
    registry,
    cipher,
    retention: retentionWorker,
    worker: WORKER_ID,
    logger,
    now: nowMs,
    sleep: async () => undefined,
    random: () => 0.5,
  });
  return { syncWorker, retentionWorker };
}

function cookieHeader(
  session: string | null,
  oauthCookie?: string | null,
): Record<string, string> {
  const parts: string[] = [];
  if (session !== null) {
    parts.push(`${AUTH_COOKIES.webSession}=${session}`);
  }
  if (oauthCookie !== undefined && oauthCookie !== null) {
    parts.push(`${AUTH_COOKIES.socialOauth}=${oauthCookie}`);
  }
  return parts.length === 0 ? {} : { cookie: parts.join("; ") };
}

function extractCookieValue(
  response: LightMyRequestResponse,
  cookieName: string,
): string | null {
  const rawSetCookie = response.headers["set-cookie"];
  const list = Array.isArray(rawSetCookie)
    ? rawSetCookie
    : rawSetCookie === undefined
      ? []
      : [rawSetCookie];
  const prefix = `${cookieName}=`;
  for (const header of list) {
    if (header.startsWith(prefix)) {
      const semi = header.indexOf(";");
      return semi === -1
        ? header.slice(prefix.length)
        : header.slice(prefix.length, semi);
    }
  }
  return null;
}

function findSetCookieHeader(
  response: LightMyRequestResponse,
  cookieName: string,
): string | null {
  const rawSetCookie = response.headers["set-cookie"];
  const list = Array.isArray(rawSetCookie)
    ? rawSetCookie
    : rawSetCookie === undefined
      ? []
      : [rawSetCookie];
  return list.find((h) => h.startsWith(`${cookieName}=`)) ?? null;
}

async function apiCall(
  server: ApiServer,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  url: string,
  options: {
    session?: string | null;
    oauthCookie?: string | null;
    body?: unknown;
  } = {},
): Promise<LightMyRequestResponse> {
  return server.inject({
    method,
    url,
    headers: {
      "x-influx-internal": WEB_SECRET,
      "x-request-id": randomUUID(),
      "sec-fetch-site": "same-origin",
      ...(options.body === undefined
        ? {}
        : { "content-type": "application/json" }),
      ...cookieHeader(options.session ?? null, options.oauthCookie),
    },
    ...(options.body === undefined
      ? {}
      : { payload: JSON.stringify(options.body) }),
  });
}

async function authorizeAgainstDouble(authorizationUrl: string): Promise<{
  code: string;
  state: string;
}> {
  const res = await fetch(authorizationUrl, { redirect: "manual" });
  expect(res.status).toBe(302);
  const location = res.headers.get("location");
  expect(location).not.toBeNull();
  const callback = new URL(location ?? "");
  const code = callback.searchParams.get("code") ?? "";
  const state = callback.searchParams.get("state") ?? "";
  expect(code).not.toBe("");
  expect(state).not.toBe("");
  trackSecret(code);
  return { code, state };
}

async function connectCreatorViaOAuth(
  server: ApiServer,
  creator: TestMember,
  options: {
    socialAccountId?: string;
    returnContext?: "networks_hub" | "profile_step3_network";
  } = {},
): Promise<OAuthCompleteResponse> {
  const startRes = await apiCall(
    server,
    "POST",
    "/v1/me/social/connections/youtube/oauth/start",
    {
      session: creator.session,
      body: {
        ...(options.socialAccountId === undefined
          ? {}
          : { socialAccountId: options.socialAccountId }),
        returnContext: options.returnContext ?? "networks_hub",
      },
    },
  );
  expect(startRes.statusCode, startRes.body).toBe(200);
  const startBody = startRes.json() as OAuthStartResponse;
  const oauthCookie = extractCookieValue(startRes, AUTH_COOKIES.socialOauth);
  expect(oauthCookie).not.toBeNull();

  const { code, state } = await authorizeAgainstDouble(
    startBody.authorizationUrl,
  );
  const completeRes = await apiCall(
    server,
    "POST",
    "/v1/me/social/oauth/youtube/complete",
    {
      session: creator.session,
      oauthCookie,
      body: { code, state },
    },
  );
  expect(completeRes.statusCode, completeRes.body).toBe(200);
  return completeRes.json() as OAuthCompleteResponse;
}

beforeAll(async () => {
  migration = migrationRole();
  await testDataSet();
  for (const draft of LOCAL_SEED_DRAFTS) {
    await ensureInForce(migration, draft);
  }
  const [termsRow] = await migration<{ id: string }[]>`
    select id::text from identity.terms_versions
     where document_kind = 'terms_of_service' and locale = 'fr'
       and effective_to is null and effective_from <= now() and content is not null`;
  if (termsRow === undefined) {
    throw new Error("missing French terms_of_service in force");
  }
  termsInForceFr = termsRow.id;

  const [seqRow] = await migration<{ seq: string }[]>`
    select coalesce(max(seq), 0)::text as seq
      from audit.audit_events
     where chain_key = 'global'`;
  baselineAuditSeq = seqRow?.seq ?? "0";

  await migration`
    update social.providers set is_enabled = true where network_code = 'youtube'`;

  cipher = createTokenCipher(parseTokenEncryptionKeys(`v1:${TEST_KEY_V1}`));
  apiDouble = await startSocialApiDouble();

  database = createApiDatabase(
    {
      app: localConnection("influx_app"),
      auth: localConnection("influx_auth_login"),
      ops: localConnection("influx_ops_login"),
    },
    { info: () => undefined, warn: () => undefined, error: () => undefined },
  );
  workerDatabase = createWorkerDatabase(
    {
      worker: localConnection("influx_worker_login"),
    },
    { info: () => undefined, warn: () => undefined, error: () => undefined },
  );
});

afterEach(async () => {
  apiDouble.reset();
  const servers = openServers.splice(0);
  await Promise.all(servers.map((server) => server.close()));

  const accounts = [...createdAccountIds];
  if (accounts.length > 0) {
    await migration.begin(async (tx) => {
      await tx`delete from social.sync_jobs where account_id = any(${accounts}::uuid[])`;
      await tx`delete from social.oauth_states where account_id = any(${accounts}::uuid[])`;
      await tx`delete from social.connections where account_id = any(${accounts}::uuid[])`;
      await tx`delete from profiles.creator_social_accounts where account_id = any(${accounts}::uuid[])`;
    });
  }
  const buckets = [...touchedBucketKeys];
  touchedBucketKeys.clear();
  if (buckets.length > 0) {
    await migration`
      delete from social.quota_usage_buckets
       where network_code = 'youtube' and bucket_key = any(${buckets}::text[])`;
  }
  await migration`
    update social.providers set is_enabled = true where network_code = 'youtube'`;
});

afterAll(async () => {
  await apiDouble.close();
  await closeDatabase(database);
  await closeDatabase(workerDatabase);
});

describe("SAB-08: Social OAuth PKCE S256, routes, and E-7/E-9 worker integration", () => {
  it("CA-SA01: completes OAuth PKCE S256 flow, encrypts tokens with AES-256-GCM+AAD, runs E-7 initial_sync to persist +30d snapshots, and audits elevated.social.sync_accounts", async () => {
    const server = buildTestApp();
    const { syncWorker } = buildWorkerHarness();
    const creator = await createTestMember("creator", "fr");
    const seeded = apiDouble.seedChannel({
      channelId: "UC_CA_SA01_001",
      customUrl: "@ca_sa01_creator",
      title: "CA-SA01 Channel",
      subscriberCount: 48_500,
      viewCount: 920_000,
      videoCount: 2,
      videos: [
        {
          id: "vid_sa01_long",
          duration: "PT12M30S",
          viewCount: 31_000,
          likeCount: 1_900,
          commentCount: 84,
        },
        {
          id: "vid_sa01_short",
          duration: "PT45S",
          viewCount: 14_000,
          likeCount: 720,
          commentCount: 21,
        },
      ],
      analytics: {
        daily: [
          {
            day: "2026-12-10",
            views: 45_000,
            likes: 2_620,
            comments: 105,
            shares: 44,
            averageViewDuration: 210,
            averageViewPercentage: 54.5,
          },
        ],
        country: [
          { country: "FR", views: 36_000 },
          { country: "BE", views: 9_000 },
        ],
        ageGender: [
          { ageGroup: "age13-17", gender: "female", viewerPercentage: 8.5 },
          { ageGroup: "age25-34", gender: "female", viewerPercentage: 52.0 },
        ],
      },
    });
    trackSecret(seeded.accessToken);
    trackSecret(seeded.refreshToken);

    const startRes = await apiCall(
      server,
      "POST",
      "/v1/me/social/connections/youtube/oauth/start",
      { session: creator.session, body: { returnContext: "networks_hub" } },
    );
    expect(startRes.statusCode, startRes.body).toBe(200);
    expect(startRes.headers["cache-control"]).toBe("no-store");

    const setCookieHeader = findSetCookieHeader(
      startRes,
      AUTH_COOKIES.socialOauth,
    );
    expect(setCookieHeader).not.toBeNull();
    expect(setCookieHeader).toContain("SameSite=Lax");
    expect(setCookieHeader).toContain("HttpOnly");
    expect(setCookieHeader).toContain("Max-Age=600");

    const startBody = startRes.json() as OAuthStartResponse;
    const authUrl = new URL(startBody.authorizationUrl);
    expect(authUrl.searchParams.get("code_challenge_method")).toBe("S256");
    expect(authUrl.searchParams.get("redirect_uri")).toBe(
      "https://influxx-app.com/api/social/oauth/youtube/callback",
    );

    const oauthCookie = extractCookieValue(startRes, AUTH_COOKIES.socialOauth);
    expect(oauthCookie).not.toBeNull();
    const { code, state } = await authorizeAgainstDouble(
      startBody.authorizationUrl,
    );

    const completeRes = await apiCall(
      server,
      "POST",
      "/v1/me/social/oauth/youtube/complete",
      {
        session: creator.session,
        oauthCookie,
        body: { code, state },
      },
    );
    expect(completeRes.statusCode, completeRes.body).toBe(200);
    expect(completeRes.headers["cache-control"]).toBe("no-store");
    expect(
      findSetCookieHeader(completeRes, AUTH_COOKIES.socialOauth),
    ).toContain("Max-Age=0");

    const completed = completeRes.json() as OAuthCompleteResponse;
    expect(completed.outcome).toBe("connected");
    expect(completed.connection?.externalAccountId).toBe("UC_CA_SA01_001");
    expect(completed.connection?.status).toBe("connected");

    const connId = completed.connection?.id ?? "";
    const socialAccountId = completed.connection?.socialAccountId ?? "";

    const [stateRow] = await migration<{ consumed_at: string | null }[]>`
      select consumed_at::text from social.oauth_states
       where account_id = ${creator.accountId}`;
    expect(stateRow?.consumed_at).not.toBeNull();

    const [tokenRow] = await migration<
      {
        key_version: number;
        access_token_iv: Buffer;
        access_token_ciphertext: Buffer;
        access_token_tag: Buffer;
        refresh_token_iv: Buffer | null;
        refresh_token_ciphertext: Buffer | null;
        refresh_token_tag: Buffer | null;
      }[]
    >`
      select key_version, access_token_iv, access_token_ciphertext, access_token_tag,
             refresh_token_iv, refresh_token_ciphertext, refresh_token_tag
        from social.oauth_tokens
       where connection_id = ${connId}::uuid`;
    expect(tokenRow).toBeDefined();
    if (tokenRow === undefined) {
      throw new Error("missing oauth_tokens row");
    }

    const decryptedAccess = cipher.decrypt(
      {
        keyVersion: tokenRow.key_version,
        iv: tokenRow.access_token_iv,
        ciphertext: tokenRow.access_token_ciphertext,
        authTag: tokenRow.access_token_tag,
      },
      {
        accountId: creator.accountId,
        socialAccountId,
        networkCode: "youtube",
        tokenKind: "access_token",
      },
    );
    expect(decryptedAccess.length).toBeGreaterThan(10);
    trackSecret(decryptedAccess);

    expect(() =>
      cipher.decrypt(
        {
          keyVersion: tokenRow.key_version,
          iv: tokenRow.access_token_iv,
          ciphertext: tokenRow.access_token_ciphertext,
          authTag: tokenRow.access_token_tag,
        },
        {
          accountId: creator.accountId,
          socialAccountId: randomUUID(),
          networkCode: "youtube",
          tokenKind: "access_token",
        },
      ),
    ).toThrow(TokenDecryptionError);

    touchedBucketKeys.add(quotaBucketKeyFor("youtube", Date.now()));
    const claimed = await syncWorker.turn(new AbortController().signal);
    expect(claimed).toBe(1);

    const [jobRow] = await migration<{ status: string; job_kind: string }[]>`
      select status, job_kind from social.sync_jobs
       where connection_id = ${connId}::uuid`;
    expect(jobRow).toEqual({ status: "succeeded", job_kind: "initial_sync" });

    const [snapshot] = await migration<
      {
        provenance: string;
        followers_count: number | null;
        followers_availability: string;
        retention_days: number | null;
      }[]
    >`
      select provenance,
             followers_count::int as followers_count,
             followers_availability,
             round(extract(epoch from (retention_expires_at - collected_at)) / 86400)::int as retention_days
        from social.account_snapshots
       where connection_id = ${connId}::uuid`;
    expect(snapshot).toEqual({
      provenance: "official_api_data",
      followers_count: 48_500,
      followers_availability: "available",
      retention_days: 30,
    });

    const items = await migration<{ external_content_id: string }[]>`
      select external_content_id from social.content_items
       where connection_id = ${connId}::uuid
       order by external_content_id`;
    expect(items.map((r) => r.external_content_id)).toEqual([
      "vid_sa01_long",
      "vid_sa01_short",
    ]);

    const [ageDemo] = await migration<{ distribution: { code: string }[] }[]>`
      select distribution from social.audience_demographics_snapshots
       where connection_id = ${connId}::uuid and dimension = 'age'`;
    expect(ageDemo?.distribution.some((d) => d.code === "age13-17")).toBe(
      false,
    );
    expect(ageDemo?.distribution.some((d) => d.code === "age25-34")).toBe(true);

    const elevatedAudits = await migration<{ event_type: string }[]>`
      select event_type from audit.audit_events
       where subject_id = ${connId}::uuid
         and event_type = 'elevated.social.sync_accounts'`;
    expect(elevatedAudits.length).toBeGreaterThanOrEqual(1);

    const listRes = await apiCall(server, "GET", "/v1/me/social/connections", {
      session: creator.session,
    });
    expect(listRes.statusCode).toBe(200);
    const listBody = listRes.json() as SocialConnectionListResponse;
    expect(listBody.connections).toHaveLength(1);
    expect(listBody.connections[0]?.grantedScopes).toEqual([
      YOUTUBE_SCOPE_READONLY,
      YOUTUBE_SCOPE_ANALYTICS_READONLY,
    ]);
    expect(listBody.connections[0]?.missingScopes).toEqual([]);
    expect(listBody.providers.some((p) => p.networkCode === "youtube")).toBe(
      true,
    );
    expect(listRes.body).not.toContain("dailyQuotaBudget");
    expect(listRes.body).not.toContain(decryptedAccess);
  });

  it("CA-SA02: blocks duplicate external_account_id across creators with 409, stores zero tokens for B, revokes remotely, and audits AL71 without handle or URL (C-2)", async () => {
    const server = buildTestApp();
    const creatorA = await createTestMember("creator");
    const creatorB = await createTestMember("creator");
    const seeded = apiDouble.seedChannel({
      channelId: "UC_CA_SA02_SHARED",
      customUrl: "@sa02_hijack_target",
    });
    trackSecret(seeded.accessToken);
    trackSecret(seeded.refreshToken);

    const completedA = await connectCreatorViaOAuth(server, creatorA);
    const connAId = completedA.connection?.id ?? "";
    const beforeReqCount = apiDouble.requests().length;

    const startB = await apiCall(
      server,
      "POST",
      "/v1/me/social/connections/youtube/oauth/start",
      { session: creatorB.session, body: {} },
    );
    expect(startB.statusCode).toBe(200);
    const startBBody = startB.json() as OAuthStartResponse;
    const oauthCookieB = extractCookieValue(startB, AUTH_COOKIES.socialOauth);
    const { code, state } = await authorizeAgainstDouble(
      startBBody.authorizationUrl,
    );

    const completeB = await apiCall(
      server,
      "POST",
      "/v1/me/social/oauth/youtube/complete",
      {
        session: creatorB.session,
        oauthCookie: oauthCookieB,
        body: { code, state },
      },
    );
    expect(completeB.statusCode, completeB.body).toBe(409);
    expect((completeB.json() as { error: { code: string } }).error.code).toBe(
      "external_account_already_linked",
    );

    const bRows = await migration<{ n: number }[]>`
      select count(*)::int as n from social.connections
       where account_id = ${creatorB.accountId}`;
    expect(bRows[0]?.n).toBe(0);

    const bTokens = await migration<{ n: number }[]>`
      select count(*)::int as n from social.oauth_tokens t
        join social.connections c on c.id = t.connection_id
       where c.account_id = ${creatorB.accountId}`;
    expect(bTokens[0]?.n).toBe(0);

    const revokeCalls = apiDouble
      .requests()
      .slice(beforeReqCount)
      .filter((r) => r.method === "POST" && r.pathname === "/oauth2/revoke");
    expect(revokeCalls.length).toBeGreaterThanOrEqual(1);

    const [auditRow] = await migration<
      { event_type: string; payload: Record<string, unknown> }[]
    >`
      select event_type, payload
        from audit.audit_events
       where event_type = 'social.duplicate_claim_blocked'
         and subject_id = ${connAId}::uuid
       order by seq desc
       limit 1`;
    expect(auditRow?.payload).toEqual({
      networkCode: "youtube",
      alertCode: "AL71",
    });
    const payloadText = JSON.stringify(auditRow?.payload ?? {});
    expect(payloadText).not.toContain("@sa02_hijack_target");
    expect(payloadText).not.toContain("youtube.com");
  });

  it("CA-SA03: persists NULL period_reach and followers_count with explicit metric_availability when hidden or unavailable by API (never 0)", async () => {
    const server = buildTestApp();
    const { syncWorker } = buildWorkerHarness();
    const creator = await createTestMember("creator");
    apiDouble.seedChannel({
      channelId: "UC_CA_SA03_HIDDEN",
      customUrl: "@ca_sa03_hidden",
      hiddenSubscriberCount: true,
    });

    const completed = await connectCreatorViaOAuth(server, creator);
    const connId = completed.connection?.id ?? "";
    touchedBucketKeys.add(quotaBucketKeyFor("youtube", Date.now()));

    await syncWorker.turn(new AbortController().signal);

    const [snapshot] = await migration<
      {
        followers_count: number | null;
        followers_availability: string;
        period_reach: number | null;
        metric_availability: Record<string, string>;
      }[]
    >`
      select followers_count, followers_availability, period_reach, metric_availability
        from social.account_snapshots
       where connection_id = ${connId}::uuid`;
    expect(snapshot).toEqual({
      followers_count: null,
      followers_availability: "hidden_by_owner",
      period_reach: null,
      metric_availability: {
        followers_count: "hidden_by_owner",
        reach: "unavailable_by_api",
        impressions: "unavailable_by_api",
        saves: "unavailable_by_api",
      },
    });
  });

  it("CA-SA03b: tolerates partial collection failure on demographics and records metric_availability without discarding account/content snapshots", async () => {
    const server = buildTestApp();
    const { syncWorker } = buildWorkerHarness();
    const creator = await createTestMember("creator");
    apiDouble.seedChannel({
      channelId: "UC_CA_SA03B_PARTIAL",
      customUrl: "@ca_sa03b_partial",
      videos: [{ id: "vid_sa03b_1", duration: "PT5M00S", viewCount: 1_200 }],
      analytics: {
        daily: [{ day: "2026-12-10", views: 1_200 }],
      },
    });

    const completed = await connectCreatorViaOAuth(server, creator);
    const connId = completed.connection?.id ?? "";
    touchedBucketKeys.add(quotaBucketKeyFor("youtube", Date.now()));

    // First /youtube/v2/reports call succeeds for accountMetrics, second fails 500 on demographics.
    apiDouble.queueFault({
      kind: "custom",
      status: 200,
      match: { method: "GET", pathPrefix: "/youtube/v2/reports" },
      body: {
        kind: "youtubeAnalytics#resultTable",
        columnHeaders: [],
        rows: [[1200, 10, 2, 1, 90, 45]],
      },
    });
    apiDouble.queueFault({
      kind: "500",
      match: { method: "GET", pathPrefix: "/youtube/v2/reports" },
    });

    await syncWorker.turn(new AbortController().signal);

    const [job] = await migration<
      { status: string; error_code: string | null }[]
    >`
      select status, error_code from social.sync_jobs
       where connection_id = ${connId}::uuid`;
    expect(job).toEqual({
      status: "partial",
      error_code: "provider_unavailable",
    });

    const [snapshot] = await migration<
      {
        followers_count: number | null;
        metric_availability: Record<string, string>;
      }[]
    >`
      select followers_count::int as followers_count, metric_availability
        from social.account_snapshots
       where connection_id = ${connId}::uuid`;
    expect(snapshot?.followers_count).toBe(15_400);
    expect(snapshot?.metric_availability.demographics).toBe(
      "unavailable_by_api",
    );
  });

  it("CA-SA04: voluntary DELETE disconnects connection, wipes oauth_tokens synchronously, keeps creator_social_accounts intact, and E-9 purges raw data with data_purged + elevated.social.purge_retention", async () => {
    const server = buildTestApp();
    const { syncWorker } = buildWorkerHarness();
    const creator = await createTestMember("creator");
    apiDouble.seedChannel({
      channelId: "UC_CA_SA04_DEL",
      customUrl: "@ca_sa04_del",
      videos: [{ id: "vid_sa04_1", duration: "PT3M00S", viewCount: 2_500 }],
      analytics: {
        country: [{ country: "FR", views: 2_500 }],
      },
    });

    const completed = await connectCreatorViaOAuth(server, creator);
    const connId = completed.connection?.id ?? "";
    const socialAccountId = completed.connection?.socialAccountId ?? "";
    touchedBucketKeys.add(quotaBucketKeyFor("youtube", Date.now()));

    await syncWorker.turn(new AbortController().signal);

    const delRes = await apiCall(
      server,
      "DELETE",
      `/v1/me/social/connections/${connId}`,
      { session: creator.session },
    );
    expect(delRes.statusCode, delRes.body).toBe(204);
    expect(delRes.body).toBe("");

    const [tokensAfterDel] = await migration<{ n: number }[]>`
      select count(*)::int as n from social.oauth_tokens
       where connection_id = ${connId}::uuid`;
    expect(tokensAfterDel?.n).toBe(0);

    const [connRow] = await migration<
      { status: string; disconnected_at: string | null }[]
    >`
      select status, disconnected_at::text from social.connections
       where id = ${connId}::uuid`;
    expect(connRow?.status).toBe("disconnected");
    expect(connRow?.disconnected_at).not.toBeNull();

    const [profileLine] = await migration<{ id: string }[]>`
      select id::text from profiles.creator_social_accounts
       where id = ${socialAccountId}::uuid`;
    expect(profileLine?.id).toBe(socialAccountId);

    const [cleanupJob] = await migration<
      { job_kind: string; status: string; priority: number }[]
    >`
      select job_kind, status, priority from social.sync_jobs
       where connection_id = ${connId}::uuid and job_kind = 'revocation_cleanup'`;
    expect(cleanupJob).toEqual({
      job_kind: "revocation_cleanup",
      status: "pending",
      priority: 0,
    });

    await syncWorker.turn(new AbortController().signal);

    const [snapCount] = await migration<{ n: number }[]>`
      select (
        (select count(*) from social.account_snapshots where connection_id = ${connId}::uuid) +
        (select count(*) from social.content_items where connection_id = ${connId}::uuid) +
        (select count(*) from social.audience_demographics_snapshots where connection_id = ${connId}::uuid)
      )::int as n`;
    expect(snapCount?.n).toBe(0);

    const [historyPurged] = await migration<
      { event_kind: string; reason_code: string | null }[]
    >`
      select event_kind, reason_code from social.connection_history
       where connection_id = ${connId}::uuid and event_kind = 'data_purged'`;
    expect(historyPurged).toEqual({
      event_kind: "data_purged",
      reason_code: "revocation_cleanup",
    });

    const elevatedPurge = await migration<{ event_type: string }[]>`
      select event_type from audit.audit_events
       where subject_id = ${connId}::uuid
         and event_type in ('social.retention_purged', 'elevated.social.purge_retention')
       order by event_type`;
    expect(elevatedPurge.map((r) => r.event_type)).toEqual([
      "elevated.social.purge_retention",
      "social.retention_purged",
    ]);
  });

  it("CA-SA05: 80% quota reserve defers periodic_sync while allowing initial_sync and revocation_cleanup", async () => {
    const server = buildTestApp();
    const { syncWorker } = buildWorkerHarness();
    const creatorPeriodic = await createTestMember("creator");
    const creatorInitial = await createTestMember("creator");
    const creatorCleanup = await createTestMember("creator");

    apiDouble.seedChannel({
      channelId: "UC_SA05_PERIODIC",
      customUrl: "@sa05_periodic",
    });
    const periodicConn = await connectCreatorViaOAuth(server, creatorPeriodic);
    const periodicId = periodicConn.connection?.id ?? "";
    // Complete initial_sync first, then schedule due periodic_sync.
    const bucketKey = quotaBucketKeyFor("youtube", Date.now());
    touchedBucketKeys.add(bucketKey);
    await syncWorker.turn(new AbortController().signal);
    await migration`
      update social.connections
         set next_sync_at = now() - interval '1 hour'
       where id = ${periodicId}::uuid`;
    await syncWorker.scheduleDue();

    apiDouble.seedChannel({
      channelId: "UC_SA05_CLEANUP",
      customUrl: "@sa05_cleanup",
    });
    const cleanupConn = await connectCreatorViaOAuth(server, creatorCleanup);
    const cleanupId = cleanupConn.connection?.id ?? "";
    await apiCall(server, "DELETE", `/v1/me/social/connections/${cleanupId}`, {
      session: creatorCleanup.session,
    });

    apiDouble.seedChannel({
      channelId: "UC_SA05_INITIAL",
      customUrl: "@sa05_initial",
    });
    const initialConn = await connectCreatorViaOAuth(server, creatorInitial);
    const initialId = initialConn.connection?.id ?? "";

    // Push bucket to exact 80% (8000 / 10000).
    await migration`
      insert into social.quota_usage_buckets (network_code, bucket_key, units_used, units_budget)
      values ('youtube', ${bucketKey}, 8000, 10000)
      on conflict (network_code, bucket_key) do update
        set units_used = 8000, units_budget = 10000, paused_until = null`;

    await syncWorker.turn(new AbortController().signal);

    const [periodicJob] = await migration<{ status: string }[]>`
      select status from social.sync_jobs
       where connection_id = ${periodicId}::uuid and job_kind = 'periodic_sync'`;
    const [initialJob] = await migration<{ status: string }[]>`
      select status from social.sync_jobs
       where connection_id = ${initialId}::uuid and job_kind = 'initial_sync'`;
    const [cleanupJob] = await migration<{ status: string }[]>`
      select status from social.sync_jobs
       where connection_id = ${cleanupId}::uuid and job_kind = 'revocation_cleanup'`;

    expect(periodicJob?.status).toBe("pending");
    expect(initialJob?.status).toBe("succeeded");
    expect(cleanupJob?.status).toBe("succeeded");
  });

  it("CA-SA05b: 429 rate_limited pauses the quota bucket without consuming job attempts and leaves revocation_cleanup runnable", async () => {
    const server = buildTestApp();
    const { syncWorker } = buildWorkerHarness();
    const creatorA = await createTestMember("creator");
    const creatorCleanup = await createTestMember("creator");

    apiDouble.seedChannel({
      channelId: "UC_SA05B_429",
      customUrl: "@sa05b_429",
    });
    const connA = await connectCreatorViaOAuth(server, creatorA);
    const connAId = connA.connection?.id ?? "";

    const bucketKey = quotaBucketKeyFor("youtube", Date.now());
    touchedBucketKeys.add(bucketKey);

    apiDouble.queueFault({
      kind: "429",
      retryAfterSeconds: 120,
      match: { method: "GET", pathPrefix: "/youtube/v3/channels" },
    });

    await syncWorker.turn(new AbortController().signal);

    const [jobAfter429] = await migration<
      { status: string; attempts: number; error_code: string | null }[]
    >`
      select status, attempts, error_code from social.sync_jobs
       where connection_id = ${connAId}::uuid`;
    expect(jobAfter429).toEqual({
      status: "pending",
      attempts: 0,
      error_code: "rate_limited",
    });

    const [bucketRow] = await migration<{ paused_until: string | null }[]>`
      select paused_until::text from social.quota_usage_buckets
       where network_code = 'youtube' and bucket_key = ${bucketKey}`;
    expect(bucketRow?.paused_until).not.toBeNull();

    // Even with bucket paused, revocation_cleanup runs while initial_sync stays paused.
    apiDouble.seedChannel({
      channelId: "UC_SA05B_CLEAN",
      customUrl: "@sa05b_clean",
    });
    const connClean = await connectCreatorViaOAuth(server, creatorCleanup);
    const connCleanId = connClean.connection?.id ?? "";
    await apiCall(
      server,
      "DELETE",
      `/v1/me/social/connections/${connCleanId}`,
      { session: creatorCleanup.session },
    );

    const claimedWhilePaused = await syncWorker.turn(
      new AbortController().signal,
    );
    expect(claimedWhilePaused).toBe(1);

    const [cleanJob] = await migration<{ status: string }[]>`
      select status from social.sync_jobs
       where connection_id = ${connCleanId}::uuid and job_kind = 'revocation_cleanup'`;
    expect(cleanJob?.status).toBe("succeeded");
  });

  it("rejects missing, forged, or mismatched __Host-influx-social-oauth CSRF cookies with 400 oauth_state_mismatch", async () => {
    const server = buildTestApp();
    const creator = await createTestMember("creator");
    apiDouble.seedChannel({
      channelId: "UC_CSRF_01",
      customUrl: "@csrf_01",
    });

    const startRes = await apiCall(
      server,
      "POST",
      "/v1/me/social/connections/youtube/oauth/start",
      { session: creator.session, body: {} },
    );
    expect(startRes.statusCode).toBe(200);
    const { authorizationUrl } = startRes.json() as OAuthStartResponse;
    const { code, state } = await authorizeAgainstDouble(authorizationUrl);

    const missingCookieRes = await apiCall(
      server,
      "POST",
      "/v1/me/social/oauth/youtube/complete",
      { session: creator.session, body: { code, state } },
    );
    expect(missingCookieRes.statusCode).toBe(400);
    expect(
      (missingCookieRes.json() as { error: { code: string } }).error.code,
    ).toBe("oauth_state_mismatch");

    const forgedCookieRes = await apiCall(
      server,
      "POST",
      "/v1/me/social/oauth/youtube/complete",
      {
        session: creator.session,
        oauthCookie: "tampered.cookie.value",
        body: { code, state },
      },
    );
    expect(forgedCookieRes.statusCode).toBe(400);
    expect(
      (forgedCookieRes.json() as { error: { code: string } }).error.code,
    ).toBe("oauth_state_mismatch");
  });

  it("rejects cross-creator OAuth state completion with 400 oauth_state_mismatch without consuming creator A's state", async () => {
    const server = buildTestApp();
    const creatorA = await createTestMember("creator");
    const creatorB = await createTestMember("creator");
    apiDouble.seedChannel({
      channelId: "UC_CROSS_01",
      customUrl: "@cross_01",
    });

    const startA = await apiCall(
      server,
      "POST",
      "/v1/me/social/connections/youtube/oauth/start",
      { session: creatorA.session, body: {} },
    );
    const oauthCookieA = extractCookieValue(startA, AUTH_COOKIES.socialOauth);
    const { authorizationUrl } = startA.json() as OAuthStartResponse;
    const { code, state } = await authorizeAgainstDouble(authorizationUrl);

    const hijackComplete = await apiCall(
      server,
      "POST",
      "/v1/me/social/oauth/youtube/complete",
      {
        session: creatorB.session,
        oauthCookie: oauthCookieA,
        body: { code, state },
      },
    );
    expect(hijackComplete.statusCode).toBe(400);
    expect(
      (hijackComplete.json() as { error: { code: string } }).error.code,
    ).toBe("oauth_state_mismatch");

    const [stateRow] = await migration<{ consumed_at: string | null }[]>`
      select consumed_at::text from social.oauth_states
       where account_id = ${creatorA.accountId}`;
    expect(stateRow?.consumed_at).toBeNull();
  });

  it("rejects F5 OAuth callback replay after single-use consumption with 400 oauth_state_mismatch", async () => {
    const server = buildTestApp();
    const creator = await createTestMember("creator");
    apiDouble.seedChannel({
      channelId: "UC_REPLAY_01",
      customUrl: "@replay_01",
    });

    const startRes = await apiCall(
      server,
      "POST",
      "/v1/me/social/connections/youtube/oauth/start",
      { session: creator.session, body: {} },
    );
    const oauthCookie = extractCookieValue(startRes, AUTH_COOKIES.socialOauth);
    const { authorizationUrl } = startRes.json() as OAuthStartResponse;
    const { code, state } = await authorizeAgainstDouble(authorizationUrl);

    const first = await apiCall(
      server,
      "POST",
      "/v1/me/social/oauth/youtube/complete",
      { session: creator.session, oauthCookie, body: { code, state } },
    );
    expect(first.statusCode).toBe(200);

    const replay = await apiCall(
      server,
      "POST",
      "/v1/me/social/oauth/youtube/complete",
      { session: creator.session, oauthCookie, body: { code, state } },
    );
    expect(replay.statusCode).toBe(400);
    expect((replay.json() as { error: { code: string } }).error.code).toBe(
      "oauth_state_mismatch",
    );
  });

  it("rejects expired OAuth state past the 10-minute window with 400 oauth_state_mismatch", async () => {
    const server = buildTestApp();
    const creator = await createTestMember("creator");
    apiDouble.seedChannel({
      channelId: "UC_EXPIRED_01",
      customUrl: "@expired_01",
    });

    const startRes = await apiCall(
      server,
      "POST",
      "/v1/me/social/connections/youtube/oauth/start",
      { session: creator.session, body: {} },
    );
    const oauthCookie = extractCookieValue(startRes, AUTH_COOKIES.socialOauth);
    const { authorizationUrl } = startRes.json() as OAuthStartResponse;
    const { code, state } = await authorizeAgainstDouble(authorizationUrl);

    await migration`
      update social.oauth_states
         set created_at = now() - interval '15 minutes',
             expires_at = now() - interval '5 minutes'
       where account_id = ${creator.accountId}`;

    const completeRes = await apiCall(
      server,
      "POST",
      "/v1/me/social/oauth/youtube/complete",
      { session: creator.session, oauthCookie, body: { code, state } },
    );
    expect(completeRes.statusCode).toBe(400);
    expect((completeRes.json() as { error: { code: string } }).error.code).toBe(
      "oauth_state_mismatch",
    );
  });

  it("handles provider access_denied cancellation cleanly with outcome=cancelled, cleared cookie, and zero stored tokens", async () => {
    const server = buildTestApp();
    const creator = await createTestMember("creator");

    const startRes = await apiCall(
      server,
      "POST",
      "/v1/me/social/connections/youtube/oauth/start",
      {
        session: creator.session,
        body: { returnContext: "profile_step3_network" },
      },
    );
    const oauthCookie = extractCookieValue(startRes, AUTH_COOKIES.socialOauth);
    const startBody = startRes.json() as OAuthStartResponse;
    const state =
      new URL(startBody.authorizationUrl).searchParams.get("state") ?? "";

    const completeRes = await apiCall(
      server,
      "POST",
      "/v1/me/social/oauth/youtube/complete",
      {
        session: creator.session,
        oauthCookie,
        body: { state, error: "access_denied" },
      },
    );
    expect(completeRes.statusCode, completeRes.body).toBe(200);
    expect(completeRes.json()).toEqual({
      outcome: "cancelled",
      returnContext: "profile_step3_network",
      connection: null,
    });
    expect(
      findSetCookieHeader(completeRes, AUTH_COOKIES.socialOauth),
    ).toContain("Max-Age=0");

    const [conns] = await migration<{ n: number }[]>`
      select count(*)::int as n from social.connections
       where account_id = ${creator.accountId}`;
    expect(conns?.n).toBe(0);
  });

  it("rejects external_account_mismatch with 409 when re-authenticating an existing socialAccountId with a different channel, and revokes the new token", async () => {
    const server = buildTestApp();
    const creator = await createTestMember("creator");

    apiDouble.seedChannel({
      channelId: "UC_MISMATCH_ORIG",
      customUrl: "@mismatch_orig",
    });
    const first = await connectCreatorViaOAuth(server, creator);
    const socialAccountId = first.connection?.socialAccountId ?? "";

    apiDouble.seedChannel({
      channelId: "UC_MISMATCH_OTHER",
      customUrl: "@mismatch_other",
    });
    const beforeReqs = apiDouble.requests().length;

    const startRes = await apiCall(
      server,
      "POST",
      "/v1/me/social/connections/youtube/oauth/start",
      {
        session: creator.session,
        body: {
          socialAccountId,
          returnContext: "profile_step3_network",
        },
      },
    );
    const oauthCookie = extractCookieValue(startRes, AUTH_COOKIES.socialOauth);
    const { code, state } = await authorizeAgainstDouble(
      (startRes.json() as OAuthStartResponse).authorizationUrl,
    );

    const completeRes = await apiCall(
      server,
      "POST",
      "/v1/me/social/oauth/youtube/complete",
      { session: creator.session, oauthCookie, body: { code, state } },
    );
    expect(completeRes.statusCode, completeRes.body).toBe(409);
    expect((completeRes.json() as { error: { code: string } }).error.code).toBe(
      "external_account_mismatch",
    );

    const revokeCalls = apiDouble
      .requests()
      .slice(beforeReqs)
      .filter((r) => r.method === "POST" && r.pathname === "/oauth2/revoke");
    expect(revokeCalls.length).toBeGreaterThanOrEqual(1);

    const [connRow] = await migration<{ external_account_id: string }[]>`
      select external_account_id from social.connections
       where social_account_id = ${socialAccountId}::uuid`;
    expect(connRow?.external_account_id).toBe("UC_MISMATCH_ORIG");
  });

  it("enforces the RG-SA10 cap of 10 active connections per creator on the 11th connection attempt and revokes the excess token", async () => {
    const server = buildTestApp();
    const creator = await createTestMember("creator");

    await migration.begin(async (tx) => {
      for (let idx = 1; idx <= 10; idx += 1) {
        const lineId = randomUUID();
        const handle = `@cap_line_${idx}_${creator.accountId.slice(0, 6)}`;
        await tx`
          insert into profiles.creator_social_accounts
            (id, account_id, network_code, is_primary, handle, profile_url)
          values (${lineId}, ${creator.accountId}, 'youtube', ${idx === 1},
                  ${handle}, ${`https://www.youtube.com/${handle}`})`;
        await tx`
          insert into social.connections
            (account_id, social_account_id, network_code, external_account_id, status)
          values (${creator.accountId}, ${lineId}, 'youtube',
                  ${`UC_CAP_${idx}_${creator.accountId.slice(0, 6)}`}, 'connected')`;
      }
    });

    apiDouble.seedChannel({
      channelId: "UC_CAP_11_OVER",
      customUrl: "@cap_11_over",
    });
    const beforeReqs = apiDouble.requests().length;

    const startRes = await apiCall(
      server,
      "POST",
      "/v1/me/social/connections/youtube/oauth/start",
      { session: creator.session, body: {} },
    );
    const oauthCookie = extractCookieValue(startRes, AUTH_COOKIES.socialOauth);
    const { code, state } = await authorizeAgainstDouble(
      (startRes.json() as OAuthStartResponse).authorizationUrl,
    );

    const completeRes = await apiCall(
      server,
      "POST",
      "/v1/me/social/oauth/youtube/complete",
      { session: creator.session, oauthCookie, body: { code, state } },
    );
    expect(completeRes.statusCode, completeRes.body).toBe(409);
    const err = completeRes.json() as {
      error: { code: string; details?: { issue: string }[] };
    };
    expect(err.error.code).toBe("conflict");
    expect(err.error.details?.[0]?.issue).toBe("connection_limit_reached");

    const revokeCalls = apiDouble
      .requests()
      .slice(beforeReqs)
      .filter((r) => r.method === "POST" && r.pathname === "/oauth2/revoke");
    expect(revokeCalls.length).toBeGreaterThanOrEqual(1);

    const [countRow] = await migration<{ n: number }[]>`
      select count(*)::int as n from social.connections
       where account_id = ${creator.accountId}`;
    expect(countRow?.n).toBe(10);
  });

  it("enforces the 6-hour on-demand sync cooldown with 202 on first request and 429 Retry-After on immediate repeat", async () => {
    const server = buildTestApp();
    const creator = await createTestMember("creator");
    apiDouble.seedChannel({
      channelId: "UC_ONDEMAND_01",
      customUrl: "@ondemand_01",
    });

    const completed = await connectCreatorViaOAuth(server, creator);
    const connId = completed.connection?.id ?? "";

    const first = await apiCall(
      server,
      "POST",
      `/v1/me/social/connections/${connId}/sync`,
      { session: creator.session },
    );
    expect(first.statusCode, first.body).toBe(202);
    const firstBody = first.json() as OnDemandSyncResponse;
    expect(firstBody.jobKind).toBe("on_demand_sync");
    expect(firstBody.status).toBe("pending");

    const second = await apiCall(
      server,
      "POST",
      `/v1/me/social/connections/${connId}/sync`,
      { session: creator.session },
    );
    expect(second.statusCode, second.body).toBe(429);
    expect((second.json() as { error: { code: string } }).error.code).toBe(
      "rate_limited",
    );
    const retryAfter = Number.parseInt(
      String(second.headers["retry-after"] ?? "0"),
      10,
    );
    expect(retryAfter).toBeGreaterThan(21_000);
    expect(retryAfter).toBeLessThanOrEqual(21_600);
  });

  it("refreshes access tokens proactively within 5 minutes of expiry using a fresh 96-bit IV and resolved socialAccountId AAD", async () => {
    const server = buildTestApp();
    const { syncWorker } = buildWorkerHarness();
    const creator = await createTestMember("creator");
    const seeded = apiDouble.seedChannel({
      channelId: "UC_REFRESH_01",
      customUrl: "@refresh_01",
    });
    trackSecret(seeded.accessToken);
    trackSecret(seeded.refreshToken);

    const completed = await connectCreatorViaOAuth(server, creator);
    const connId = completed.connection?.id ?? "";
    const socialAccountId = completed.connection?.socialAccountId ?? "";

    const [beforeTokens] = await migration<
      { access_token_iv: Buffer; access_token_ciphertext: Buffer }[]
    >`
      select access_token_iv, access_token_ciphertext
        from social.oauth_tokens
       where connection_id = ${connId}::uuid`;
    expect(beforeTokens).toBeDefined();

    // Force access token expiry within < 5 min lead time.
    await migration`
      update social.oauth_tokens
         set access_token_expires_at = now() + interval '2 minutes'
       where connection_id = ${connId}::uuid`;

    touchedBucketKeys.add(quotaBucketKeyFor("youtube", Date.now()));
    const beforeReqs = apiDouble.requests().length;
    await syncWorker.turn(new AbortController().signal);

    const refreshCalls = apiDouble
      .requests()
      .slice(beforeReqs)
      .filter(
        (r) =>
          r.method === "POST" &&
          r.pathname === "/oauth2/token" &&
          String(r.rawBody).includes("grant_type=refresh_token"),
      );
    expect(refreshCalls).toHaveLength(1);

    const [afterTokens] = await migration<
      {
        key_version: number;
        access_token_iv: Buffer;
        access_token_ciphertext: Buffer;
        access_token_tag: Buffer;
      }[]
    >`
      select key_version, access_token_iv, access_token_ciphertext, access_token_tag
        from social.oauth_tokens
       where connection_id = ${connId}::uuid`;
    expect(afterTokens).toBeDefined();
    if (beforeTokens === undefined || afterTokens === undefined) {
      throw new Error("missing tokens before or after refresh");
    }
    expect(afterTokens.access_token_iv.length).toBe(12);
    expect(
      afterTokens.access_token_iv.equals(beforeTokens.access_token_iv),
    ).toBe(false);

    const decryptedRefreshed = cipher.decrypt(
      {
        keyVersion: afterTokens.key_version,
        iv: afterTokens.access_token_iv,
        ciphertext: afterTokens.access_token_ciphertext,
        authTag: afterTokens.access_token_tag,
      },
      {
        accountId: creator.accountId,
        socialAccountId,
        networkCode: "youtube",
        tokenKind: "access_token",
      },
    );
    expect(decryptedRefreshed.length).toBeGreaterThan(10);
    trackSecret(decryptedRefreshed);
  });

  it("recovers stale processing sync jobs past 10 minutes via E-7 recoverStale and completes them on the next turn", async () => {
    const server = buildTestApp();
    const { syncWorker } = buildWorkerHarness();
    const creator = await createTestMember("creator");
    apiDouble.seedChannel({
      channelId: "UC_STALE_01",
      customUrl: "@stale_01",
    });

    const completed = await connectCreatorViaOAuth(server, creator);
    const connId = completed.connection?.id ?? "";

    // Simulate a crashed worker holding the job in `processing` for 15 minutes.
    await migration`
      update social.sync_jobs
         set status = 'processing',
             attempts = 1,
             locked_by = 'crashed-worker',
             created_at = now() - interval '16 minutes',
             started_at = now() - interval '15 minutes',
             locked_at = now() - interval '15 minutes'
       where connection_id = ${connId}::uuid and job_kind = 'initial_sync'`;

    const recovered = await syncWorker.recoverStale();
    expect(
      recovered.some(
        (r) => r.connectionId === connId && r.writtenStatus === "pending",
      ),
    ).toBe(true);

    touchedBucketKeys.add(quotaBucketKeyFor("youtube", Date.now()));
    await syncWorker.turn(new AbortController().signal);

    const [jobRow] = await migration<{ status: string }[]>`
      select status from social.sync_jobs
       where connection_id = ${connId}::uuid and job_kind = 'initial_sync'`;
    expect(jobRow?.status).toBe("succeeded");
  });

  it("purges expired raw snapshots past 30-day retention via E-9 while keeping fresh snapshots intact", async () => {
    const server = buildTestApp();
    const oldMs = Date.now() - 45 * 86_400_000;
    const { syncWorker: oldWorker } = buildWorkerHarness(() => oldMs);
    const { syncWorker: freshWorker, retentionWorker } = buildWorkerHarness(
      () => Date.now(),
    );

    const creatorOld = await createTestMember("creator");
    apiDouble.seedChannel({
      channelId: "UC_RET_OLD",
      customUrl: "@ret_old",
      videos: [{ id: "vid_ret_old", duration: "PT2M00S", viewCount: 500 }],
      analytics: { country: [{ country: "FR", views: 500 }] },
    });
    const oldConn = await connectCreatorViaOAuth(server, creatorOld);
    const oldConnId = oldConn.connection?.id ?? "";
    touchedBucketKeys.add(quotaBucketKeyFor("youtube", oldMs));
    await oldWorker.turn(new AbortController().signal);

    const creatorFresh = await createTestMember("creator");
    apiDouble.seedChannel({
      channelId: "UC_RET_FRESH",
      customUrl: "@ret_fresh",
      videos: [{ id: "vid_ret_fresh", duration: "PT4M00S", viewCount: 900 }],
      analytics: { country: [{ country: "FR", views: 900 }] },
    });
    const freshConn = await connectCreatorViaOAuth(server, creatorFresh);
    const freshConnId = freshConn.connection?.id ?? "";
    touchedBucketKeys.add(quotaBucketKeyFor("youtube", Date.now()));
    await freshWorker.turn(new AbortController().signal);

    const totals = await retentionWorker.purgeExpiredSnapshots();
    expect(totals.accountSnapshotsDeleted).toBeGreaterThanOrEqual(1);
    expect(totals.contentItemsDeleted).toBeGreaterThanOrEqual(1);
    expect(totals.demographicsDeleted).toBeGreaterThanOrEqual(1);

    const [oldRemaining] = await migration<{ n: number }[]>`
      select (
        (select count(*) from social.account_snapshots where connection_id = ${oldConnId}::uuid) +
        (select count(*) from social.content_items where connection_id = ${oldConnId}::uuid) +
        (select count(*) from social.audience_demographics_snapshots where connection_id = ${oldConnId}::uuid)
      )::int as n`;
    expect(oldRemaining?.n).toBe(0);

    const [freshRemaining] = await migration<{ n: number }[]>`
      select count(*)::int as n from social.account_snapshots
       where connection_id = ${freshConnId}::uuid`;
    expect(freshRemaining?.n).toBe(1);

    const [history] = await migration<
      { event_kind: string; reason_code: string | null }[]
    >`
      select event_kind, reason_code from social.connection_history
       where connection_id = ${oldConnId}::uuid and event_kind = 'data_purged'`;
    expect(history).toEqual({
      event_kind: "data_purged",
      reason_code: "retention_expired",
    });

    const auditEvents = await migration<{ event_type: string }[]>`
      select event_type from audit.audit_events
       where subject_id = ${oldConnId}::uuid
         and event_type in ('social.retention_purged', 'elevated.social.purge_retention')`;
    expect(auditEvents.length).toBeGreaterThanOrEqual(1);
  });

  it("enforces T14 (401 unauthenticated, 404 for influx_advertiser and cross-creator) and C-1/C-2 (0 secret, handle or URL in pino logs and audit payloads)", async () => {
    const server = buildTestApp();
    const creatorA = await createTestMember("creator");
    const creatorB = await createTestMember("creator");
    const advertiser = await createTestMember("advertiser");

    apiDouble.seedChannel({
      channelId: "UC_T14_TARGET",
      customUrl: "@t14_target_handle",
    });
    const completedA = await connectCreatorViaOAuth(server, creatorA);
    const connAId = completedA.connection?.id ?? "";

    const routes: readonly {
      method: "GET" | "POST" | "DELETE";
      url: string;
      body?: unknown;
    }[] = [
      { method: "GET", url: "/v1/me/social/connections" },
      {
        method: "POST",
        url: "/v1/me/social/connections/youtube/oauth/start",
        body: {},
      },
      {
        method: "POST",
        url: "/v1/me/social/oauth/youtube/complete",
        body: { code: "c", state: "s" },
      },
      { method: "DELETE", url: `/v1/me/social/connections/${connAId}` },
      { method: "POST", url: `/v1/me/social/connections/${connAId}/sync` },
    ];

    for (const route of routes) {
      const unauth = await apiCall(server, route.method, route.url, {
        body: route.body,
      });
      expect(unauth.statusCode, route.url).toBe(401);

      const asAdvertiser = await apiCall(server, route.method, route.url, {
        session: advertiser.session,
        body: route.body,
      });
      expect(asAdvertiser.statusCode, route.url).toBe(404);
      expect(
        (asAdvertiser.json() as { error: { code: string } }).error.code,
      ).toBe("not_found");
    }

    const crossDelete = await apiCall(
      server,
      "DELETE",
      `/v1/me/social/connections/${connAId}`,
      { session: creatorB.session },
    );
    expect(crossDelete.statusCode).toBe(404);

    const crossSync = await apiCall(
      server,
      "POST",
      `/v1/me/social/connections/${connAId}/sync`,
      { session: creatorB.session },
    );
    expect(crossSync.statusCode).toBe(404);

    trackSecret(TEST_KEY_V1);
    const allLogs = logCaptures.map((read) => read()).join("\n");
    const secretsList = [...watchedSecrets];
    expect(secretsList.length).toBeGreaterThanOrEqual(5);
    expect(valuesFoundIn(allLogs, secretsList)).toEqual([]);

    const auditRows = await migration<
      { event_type: string; payload: Record<string, unknown> }[]
    >`
      select event_type, payload
        from audit.audit_events
       where chain_key = 'global'
         and seq > ${baselineAuditSeq}::bigint
         and (event_type like 'social.%' or event_type like 'elevated.social.%')`;
    expect(auditRows.length).toBeGreaterThan(0);
    expect(valuesFoundIn(JSON.stringify(auditRows), secretsList)).toEqual([]);
  });

  it("serves and changes the sharing consents of a connected line through the 0456 doors, 404 for another creator", async () => {
    const server = buildTestApp();
    const creator = await createTestMember("creator");
    const other = await createTestMember("creator");
    apiDouble.seedChannel({
      channelId: "UC_SAD05_CONSENTS",
      customUrl: "@sad05_consents",
    });
    const completed = await connectCreatorViaOAuth(server, creator);
    const url = `/v1/me/social/accounts/${completed.connection?.socialAccountId ?? ""}/sharing-consents`;

    const initial = await apiCall(server, "GET", url, {
      session: creator.session,
    });
    expect(initial.statusCode, initial.body).toBe(200);
    expect(
      (initial.json() as AudienceSharingConsentsResponse).consents.map((c) => [
        c.dimension,
        c.isSharedWithBrands,
        c.updatedAt,
      ]),
    ).toEqual([
      ["audience_country", false, null],
      ["audience_age", false, null],
      ["audience_gender", false, null],
      ["audience_other", false, null],
    ]);

    const changed = await apiCall(server, "PATCH", url, {
      session: creator.session,
      body: { audienceCountry: true, labelVersion: "sae-2026-12" },
    });
    expect(changed.statusCode, changed.body).toBe(200);
    const country = (changed.json() as AudienceSharingConsentsResponse)
      .consents[0];
    expect(country?.isSharedWithBrands).toBe(true);
    expect(country?.includesOfficialApi).toBe(true);
    expect(country?.updatedAt).not.toBeNull();

    for (const method of ["GET", "PATCH"] as const) {
      const foreign = await apiCall(server, method, url, {
        session: other.session,
        ...(method === "PATCH"
          ? { body: { audienceCountry: false, labelVersion: "sae-2026-12" } }
          : {}),
      });
      expect(foreign.statusCode, foreign.body).toBe(404);
    }
  });
});
