// SAA-06 (docs/mvp/jalons/saa/06.md, 06-etude-technique-youtube.md §1–4):
// loopback OAuth 2.0 + YouTube Data v3 + YouTube Analytics v2 test double checks.
import { createHash } from "node:crypto";
import { createConnection } from "node:net";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
  SOCIAL_API_DOUBLE_HOST,
  SOCIAL_API_DOUBLE_MAX_BODY_BYTES,
  startSocialApiDouble,
  YOUTUBE_SCOPE_ANALYTICS_READONLY,
  YOUTUBE_SCOPE_READONLY,
  type SocialApiDouble,
} from "../src/social-api-double.ts";

let apiDouble: SocialApiDouble;

function pkceChallengeOf(verifier: string): string {
  return createHash("sha256").update(verifier, "ascii").digest("base64url");
}

function formBody(params: Record<string, string>): URLSearchParams {
  return new URLSearchParams(params);
}

beforeEach(async () => {
  apiDouble = await startSocialApiDouble();
});

afterEach(async () => {
  await apiDouble.close();
});

describe("SAA-06: startSocialApiDouble loopback & OAuth", () => {
  it("binds exclusively on 127.0.0.1 root origin and excludes /_double/* from requests()", async () => {
    expect(SOCIAL_API_DOUBLE_HOST).toBe("127.0.0.1");
    expect(apiDouble.port).toBeGreaterThan(0);
    expect(apiDouble.baseUrl).toBe(`http://127.0.0.1:${apiDouble.port}`);

    const stateRes = await fetch(`${apiDouble.baseUrl}/_double/state`);
    expect(stateRes.status).toBe(200);
    expect(await stateRes.json()).toMatchObject({
      ok: true,
      baseUrl: apiDouble.baseUrl,
      port: apiDouble.port,
      channelCount: 0,
      requestCount: 0,
    });
    expect(apiDouble.requests()).toHaveLength(0);
  });

  it("completes OAuth authorization_code + PKCE S256 flow and blocks replay or bad verifier", async () => {
    const seeded = apiDouble.seedChannel({ channelId: "UC_pkce_01" });
    const verifier = "pkce_verifier_abcdefghijklmnopqrstuvwxyz_0123456789_ABCD";
    const challenge = pkceChallengeOf(verifier);
    const redirectUri =
      "https://web.influx.test/api/social/oauth/youtube/callback";

    const authUrl = new URL(`${apiDouble.baseUrl}/oauth2/auth`);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("client_id", SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("code_challenge", challenge);
    authUrl.searchParams.set("code_challenge_method", "S256");
    authUrl.searchParams.set("state", "opaque-state-1");
    authUrl.searchParams.set(
      "scope",
      `${YOUTUBE_SCOPE_READONLY} ${YOUTUBE_SCOPE_ANALYTICS_READONLY}`,
    );

    const authRes = await fetch(authUrl, { redirect: "manual" });
    expect(authRes.status).toBe(302);
    const location = authRes.headers.get("location");
    expect(location).not.toBeNull();
    const callbackUrl = new URL(location ?? "");
    const code = callbackUrl.searchParams.get("code") ?? "";
    expect(code).not.toBe("");
    expect(callbackUrl.searchParams.get("state")).toBe("opaque-state-1");

    const badVerifierRes = await fetch(`${apiDouble.baseUrl}/oauth2/token`, {
      method: "POST",
      body: formBody({
        grant_type: "authorization_code",
        code,
        code_verifier:
          "wrong_verifier_abcdefghijklmnopqrstuvwxyz_0123456789_ABCD",
        redirect_uri: redirectUri,
        client_id: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
        client_secret: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
      }),
    });
    expect(badVerifierRes.status).toBe(400);
    expect(await badVerifierRes.json()).toMatchObject({
      error: "invalid_grant",
    });

    const tokenRes = await fetch(`${apiDouble.baseUrl}/oauth2/token`, {
      method: "POST",
      body: formBody({
        grant_type: "authorization_code",
        code,
        code_verifier: verifier,
        redirect_uri: redirectUri,
        client_id: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
        client_secret: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
      }),
    });
    expect(tokenRes.status).toBe(200);
    const tokenJson = (await tokenRes.json()) as {
      access_token: string;
      refresh_token: string;
      expires_in: number;
      scope: string;
      token_type: string;
    };
    expect(tokenJson.token_type).toBe("Bearer");
    expect(tokenJson.expires_in).toBe(3600);
    expect(tokenJson.access_token).toBeTruthy();
    expect(tokenJson.refresh_token).toBeTruthy();
    expect(tokenJson.scope).toContain(YOUTUBE_SCOPE_READONLY);

    const replayRes = await fetch(`${apiDouble.baseUrl}/oauth2/token`, {
      method: "POST",
      body: formBody({
        grant_type: "authorization_code",
        code,
        code_verifier: verifier,
        redirect_uri: redirectUri,
        client_id: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
        client_secret: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
      }),
    });
    expect(replayRes.status).toBe(400);
    expect(await replayRes.json()).toMatchObject({ error: "invalid_grant" });

    const channelRes = await fetch(
      `${apiDouble.baseUrl}/youtube/v3/channels?mine=true&part=id`,
      { headers: { authorization: `Bearer ${tokenJson.access_token}` } },
    );
    expect(channelRes.status).toBe(200);
    expect(await channelRes.json()).toMatchObject({
      items: [{ id: seeded.channelId }],
    });
  });

  it("enforces configured client credentials and rejects unsupported grant types", async () => {
    const strictDouble = await startSocialApiDouble({
      clientId: "expected-client",
      clientSecret: "expected-secret",
    });
    try {
      const badClientRes = await fetch(`${strictDouble.baseUrl}/oauth2/token`, {
        method: "POST",
        body: formBody({
          grant_type: "refresh_token",
          refresh_token: "1//anything",
          client_id: "expected-client",
          client_secret: "wrong-secret",
        }),
      });
      expect(badClientRes.status).toBe(401);
      expect(await badClientRes.json()).toMatchObject({
        error: "invalid_client",
      });

      const unsupportedRes = await fetch(
        `${strictDouble.baseUrl}/oauth2/token`,
        {
          method: "POST",
          body: formBody({
            grant_type: "client_credentials",
            client_id: "expected-client",
            client_secret: "expected-secret",
          }),
        },
      );
      expect(unsupportedRes.status).toBe(400);
      expect(await unsupportedRes.json()).toMatchObject({
        error: "unsupported_grant_type",
      });
    } finally {
      await strictDouble.close();
    }
  });

  it("refreshes access tokens and supports optional refresh_token rotation", async () => {
    const seeded = apiDouble.seedChannel({ channelId: "UC_refresh_01" });

    const refreshRes = await fetch(`${apiDouble.baseUrl}/oauth2/token`, {
      method: "POST",
      body: formBody({
        grant_type: "refresh_token",
        refresh_token: seeded.refreshToken,
        client_id: "c",
        client_secret: "s",
      }),
    });
    expect(refreshRes.status).toBe(200);
    const refreshed = (await refreshRes.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
    };
    expect(refreshed.access_token).not.toBe(seeded.accessToken);
    expect(refreshed.refresh_token).toBeUndefined();
    expect(refreshed.expires_in).toBe(3600);

    const rotatingDouble = await startSocialApiDouble({
      rotateRefreshToken: true,
    });
    try {
      const rotatingSeed = rotatingDouble.seedChannel({ channelId: "UC_rot" });
      const rotRes = await fetch(`${rotatingDouble.baseUrl}/oauth2/token`, {
        method: "POST",
        body: formBody({
          grant_type: "refresh_token",
          refresh_token: rotatingSeed.refreshToken,
          client_id: "c",
          client_secret: "s",
        }),
      });
      expect(rotRes.status).toBe(200);
      const rotBody = (await rotRes.json()) as {
        access_token: string;
        refresh_token: string;
      };
      expect(rotBody.refresh_token).toBeTruthy();
      expect(rotBody.refresh_token).not.toBe(rotatingSeed.refreshToken);

      const oldReuseRes = await fetch(
        `${rotatingDouble.baseUrl}/oauth2/token`,
        {
          method: "POST",
          body: formBody({
            grant_type: "refresh_token",
            refresh_token: rotatingSeed.refreshToken,
            client_id: "c",
            client_secret: "s",
          }),
        },
      );
      expect(oldReuseRes.status).toBe(400);
      expect(await oldReuseRes.json()).toMatchObject({
        error: "invalid_grant",
      });

      const newAccessCheck = await fetch(
        `${rotatingDouble.baseUrl}/youtube/v3/channels?mine=true&part=id`,
        { headers: { authorization: `Bearer ${rotBody.access_token}` } },
      );
      expect(newAccessCheck.status).toBe(200);
    } finally {
      await rotatingDouble.close();
    }
  });

  it("revokes the entire token family on POST /oauth2/revoke", async () => {
    const seeded = apiDouble.seedChannel({ channelId: "UC_revoke_01" });

    const revokeRes = await fetch(`${apiDouble.baseUrl}/oauth2/revoke`, {
      method: "POST",
      body: formBody({ token: seeded.refreshToken }),
    });
    expect(revokeRes.status).toBe(200);
    expect(await revokeRes.json()).toEqual({});

    const apiAfterRevoke = await fetch(
      `${apiDouble.baseUrl}/youtube/v3/channels?mine=true&part=id`,
      { headers: { authorization: `Bearer ${seeded.accessToken}` } },
    );
    expect(apiAfterRevoke.status).toBe(401);

    const refreshAfterRevoke = await fetch(
      `${apiDouble.baseUrl}/oauth2/token`,
      {
        method: "POST",
        body: formBody({
          grant_type: "refresh_token",
          refresh_token: seeded.refreshToken,
          client_id: "c",
          client_secret: "s",
        }),
      },
    );
    expect(refreshAfterRevoke.status).toBe(400);
    expect(await refreshAfterRevoke.json()).toMatchObject({
      error: "invalid_grant",
    });

    const repeatRevoke = await fetch(`${apiDouble.baseUrl}/oauth2/revoke`, {
      method: "POST",
      body: formBody({ token: seeded.refreshToken }),
    });
    expect(repeatRevoke.status).toBe(400);
    expect(await repeatRevoke.json()).toMatchObject({ error: "invalid_token" });
  });

  it("enforces partial_scopes by denying Analytics v2 when yt-analytics.readonly was not granted", async () => {
    const verifier = "partial_scopes_verifier_abcdefghijklmnopqrstuvwxyz_1234";
    apiDouble.seedChannel({
      channelId: "UC_partial_01",
      grantedScopes: [YOUTUBE_SCOPE_READONLY],
    });
    const { code } = apiDouble.issueAuthCode({
      codeChallenge: pkceChallengeOf(verifier),
      scopes: [YOUTUBE_SCOPE_READONLY, YOUTUBE_SCOPE_ANALYTICS_READONLY],
    });

    const tokenRes = await fetch(`${apiDouble.baseUrl}/oauth2/token`, {
      method: "POST",
      body: formBody({
        grant_type: "authorization_code",
        code,
        code_verifier: verifier,
        client_id: "c",
        client_secret: "s",
      }),
    });
    const tokenJson = (await tokenRes.json()) as {
      access_token: string;
      scope: string;
    };
    expect(tokenJson.scope).toBe(YOUTUBE_SCOPE_READONLY);

    const dataRes = await fetch(
      `${apiDouble.baseUrl}/youtube/v3/channels?mine=true&part=id,statistics`,
      { headers: { authorization: `Bearer ${tokenJson.access_token}` } },
    );
    expect(dataRes.status).toBe(200);

    const analyticsRes = await fetch(
      `${apiDouble.baseUrl}/youtube/v2/reports?ids=channel==MINE&startDate=2026-10-01&endDate=2026-12-01&metrics=views`,
      { headers: { authorization: `Bearer ${tokenJson.access_token}` } },
    );
    expect(analyticsRes.status).toBe(403);
    expect(await analyticsRes.json()).toMatchObject({
      error: {
        code: 403,
        errors: [{ reason: "insufficientPermissions" }],
      },
    });
  });
});

describe("SAA-06: YouTube Data API v3", () => {
  it("handles Brand Account, hiddenSubscriberCount, empty items[], and studio_delegated channels", async () => {
    const brand = apiDouble.seedChannel({
      channelId: "UC_brand_hidden",
      accountType: "brand_account",
      title: "Studio Brand",
      customUrl: "@studiobrand",
      hiddenSubscriberCount: true,
      subscriberCount: 80_000,
      viewCount: 920_000,
      videoCount: 42,
    });
    const brandRes = await fetch(
      `${apiDouble.baseUrl}/youtube/v3/channels?mine=true&part=id,snippet,contentDetails,statistics,status`,
      { headers: { authorization: `Bearer ${brand.accessToken}` } },
    );
    expect(brandRes.status).toBe(200);
    const brandBody = (await brandRes.json()) as {
      items: {
        id: string;
        contentDetails: { relatedPlaylists: { uploads: string } };
        statistics: Record<string, unknown>;
        status: { isLinked: boolean };
      }[];
    };
    expect(brandBody.items).toHaveLength(1);
    expect(brandBody.items[0]?.id).toBe("UC_brand_hidden");
    expect(brandBody.items[0]?.contentDetails.relatedPlaylists.uploads).toBe(
      "UU_brand_hidden",
    );
    expect(brandBody.items[0]?.statistics.hiddenSubscriberCount).toBe(true);
    expect("subscriberCount" in (brandBody.items[0]?.statistics ?? {})).toBe(
      false,
    );
    expect(brandBody.items[0]?.status.isLinked).toBe(true);

    const noChannel = apiDouble.seedChannel({ hasChannel: false });
    const emptyRes = await fetch(
      `${apiDouble.baseUrl}/youtube/v3/channels?mine=true&part=id`,
      { headers: { authorization: `Bearer ${noChannel.accessToken}` } },
    );
    expect(emptyRes.status).toBe(200);
    expect(await emptyRes.json()).toMatchObject({ items: [] });

    const delegated = apiDouble.seedChannel({
      accountType: "studio_delegated",
    });
    const delegatedRes = await fetch(
      `${apiDouble.baseUrl}/youtube/v3/channels?mine=true&part=id`,
      { headers: { authorization: `Bearer ${delegated.accessToken}` } },
    );
    expect(delegatedRes.status).toBe(403);
    expect(await delegatedRes.json()).toMatchObject({
      error: { code: 403, errors: [{ reason: "forbidden" }] },
    });
  });

  it("paginates playlistItems newest-first across >50 uploads and validates inputs", async () => {
    const videos = Array.from({ length: 55 }, (_, i) => ({
      id: `vid_${String(i).padStart(2, "0")}`,
      publishedAt: new Date(
        Date.UTC(2026, 9, 1) + i * 86_400_000,
      ).toISOString(),
      privacyStatus: (i === 54 ? "private" : "public") as "private" | "public",
    }));
    const seeded = apiDouble.seedChannel({
      channelId: "UC_many_videos",
      videos,
    });

    const page1Res = await fetch(
      `${apiDouble.baseUrl}/youtube/v3/playlistItems?playlistId=${seeded.uploadsPlaylistId}&part=contentDetails&maxResults=50`,
      { headers: { authorization: `Bearer ${seeded.accessToken}` } },
    );
    expect(page1Res.status).toBe(200);
    const page1 = (await page1Res.json()) as {
      nextPageToken?: string;
      pageInfo: { totalResults: number };
      items: { contentDetails: { videoId: string } }[];
    };
    expect(page1.pageInfo.totalResults).toBe(55);
    expect(page1.items).toHaveLength(50);
    expect(page1.items[0]?.contentDetails.videoId).toBe("vid_54");
    expect(page1.nextPageToken).toBeTruthy();

    const page2Res = await fetch(
      `${apiDouble.baseUrl}/youtube/v3/playlistItems?playlistId=${seeded.uploadsPlaylistId}&part=contentDetails&maxResults=50&pageToken=${page1.nextPageToken}`,
      { headers: { authorization: `Bearer ${seeded.accessToken}` } },
    );
    expect(page2Res.status).toBe(200);
    const page2 = (await page2Res.json()) as {
      nextPageToken?: string;
      items: { contentDetails: { videoId: string } }[];
    };
    expect(page2.items).toHaveLength(5);
    expect(page2.items[4]?.contentDetails.videoId).toBe("vid_00");
    expect(page2.nextPageToken).toBeUndefined();

    const badMaxRes = await fetch(
      `${apiDouble.baseUrl}/youtube/v3/playlistItems?playlistId=${seeded.uploadsPlaylistId}&maxResults=51`,
      { headers: { authorization: `Bearer ${seeded.accessToken}` } },
    );
    expect(badMaxRes.status).toBe(400);

    const missingPlRes = await fetch(
      `${apiDouble.baseUrl}/youtube/v3/playlistItems?playlistId=UU_missing`,
      { headers: { authorization: `Bearer ${seeded.accessToken}` } },
    );
    expect(missingPlRes.status).toBe(404);
  });

  it("returns VOD, Shorts, live, private status, and omits disabled comments/likes on videos.list", async () => {
    const seeded = apiDouble.seedChannel({
      channelId: "UC_videos_01",
      videos: [
        {
          id: "v_vod",
          duration: "PT12M30S",
          privacyStatus: "public",
          viewCount: 14_000,
          likeCount: 620,
          commentCount: 44,
        },
        {
          id: "v_short",
          duration: "PT45S",
          privacyStatus: "public",
          viewCount: 82_000,
          likeCount: 4_100,
          commentsDisabled: true,
          commentCount: 99,
        },
        {
          id: "v_private_live",
          duration: "PT1H02M00S",
          privacyStatus: "private",
          viewCount: 120,
          likesHidden: true,
          liveStreamingDetails: { actualStartTime: "2026-12-01T18:00:00Z" },
        },
      ],
    });

    const res = await fetch(
      `${apiDouble.baseUrl}/youtube/v3/videos?id=v_vod,v_short,v_private_live&part=snippet,contentDetails,statistics,status,liveStreamingDetails`,
      { headers: { authorization: `Bearer ${seeded.accessToken}` } },
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      items: {
        id: string;
        contentDetails: { duration: string };
        status: { privacyStatus: string };
        statistics: Record<string, string>;
        liveStreamingDetails?: { actualStartTime?: string };
      }[];
    };
    expect(body.items).toHaveLength(3);
    expect(body.items[0]?.liveStreamingDetails).toBeUndefined();
    expect(body.items[1]?.contentDetails.duration).toBe("PT45S");
    expect("commentCount" in (body.items[1]?.statistics ?? {})).toBe(false);
    expect(body.items[2]?.status.privacyStatus).toBe("private");
    expect("likeCount" in (body.items[2]?.statistics ?? {})).toBe(false);
    expect(body.items[2]?.liveStreamingDetails?.actualStartTime).toBe(
      "2026-12-01T18:00:00Z",
    );

    const tooManyIds = Array.from({ length: 51 }, (_, i) => `v_${i}`).join(",");
    const tooManyRes = await fetch(
      `${apiDouble.baseUrl}/youtube/v3/videos?id=${tooManyIds}&part=id`,
      { headers: { authorization: `Bearer ${seeded.accessToken}` } },
    );
    expect(tooManyRes.status).toBe(400);
  });
});

describe("SAA-06: YouTube Analytics API v2", () => {
  it("computes creatorContentType, per-video shares and enforces invalid query rejections", async () => {
    const seeded = apiDouble.seedChannel({
      channelId: "UC_analytics_01",
      videos: [
        {
          id: "vod_1",
          duration: "PT14M00S",
          viewCount: 10_000,
          shares: 140,
          estimatedMinutesWatched: 65_000,
          averageViewDurationSec: 390,
          averageViewPercentage: 46.4,
        },
        {
          id: "short_1",
          duration: "PT38S",
          viewCount: 55_000,
          shares: 620,
          estimatedMinutesWatched: 24_000,
          averageViewDurationSec: 26,
          averageViewPercentage: 68.4,
        },
      ],
    });

    const contentTypeRes = await fetch(
      `${apiDouble.baseUrl}/youtube/v2/reports?ids=channel==MINE&startDate=2026-09-16&endDate=2026-12-16&dimensions=creatorContentType&metrics=views,shares,averageViewDuration,averageViewPercentage`,
      { headers: { authorization: `Bearer ${seeded.accessToken}` } },
    );
    expect(contentTypeRes.status).toBe(200);
    expect(await contentTypeRes.json()).toMatchObject({
      kind: "youtubeAnalytics#resultTable",
      rows: [
        ["VIDEO_ON_DEMAND", 10_000, 140, 390, 46.4],
        ["SHORTS", 55_000, 620, 26, 68.4],
      ],
    });

    const videoSharesRes = await fetch(
      `${apiDouble.baseUrl}/youtube/v2/reports?ids=channel==MINE&startDate=2026-09-16&endDate=2026-12-16&dimensions=creatorContentType,video&filters=video==short_1&metrics=views,shares`,
      { headers: { authorization: `Bearer ${seeded.accessToken}` } },
    );
    expect(videoSharesRes.status).toBe(200);
    expect(await videoSharesRes.json()).toMatchObject({
      rows: [["SHORTS", "short_1", 55_000, 620]],
    });

    const genderViewsRes = await fetch(
      `${apiDouble.baseUrl}/youtube/v2/reports?ids=channel==MINE&startDate=2026-09-16&endDate=2026-12-16&dimensions=ageGroup,gender&metrics=views`,
      { headers: { authorization: `Bearer ${seeded.accessToken}` } },
    );
    expect(genderViewsRes.status).toBe(400);

    const mixedDimsRes = await fetch(
      `${apiDouble.baseUrl}/youtube/v2/reports?ids=channel==MINE&startDate=2026-09-16&endDate=2026-12-16&dimensions=creatorContentType,country&metrics=views`,
      { headers: { authorization: `Bearer ${seeded.accessToken}` } },
    );
    expect(mixedDimsRes.status).toBe(400);
  });

  it("returns country and ageGroup,gender (including age13-17) and empty rows on thresholding", async () => {
    const seeded = apiDouble.seedChannel({
      channelId: "UC_demo_01",
      analytics: {
        country: [
          { country: "FR", views: 42_000 },
          { country: "BE", views: 8_000 },
        ],
        ageGender: [
          { ageGroup: "age13-17", gender: "female", viewerPercentage: 6.5 },
          { ageGroup: "age18-24", gender: "female", viewerPercentage: 31.2 },
          { ageGroup: "age25-34", gender: "male", viewerPercentage: 40.0 },
        ],
      },
    });

    const countryRes = await fetch(
      `${apiDouble.baseUrl}/youtube/v2/reports?ids=channel==MINE&startDate=2026-09-16&endDate=2026-12-16&dimensions=country&metrics=views`,
      { headers: { authorization: `Bearer ${seeded.accessToken}` } },
    );
    expect(countryRes.status).toBe(200);
    expect(await countryRes.json()).toMatchObject({
      rows: [
        ["FR", 42_000],
        ["BE", 8_000],
      ],
    });

    const ageGenderRes = await fetch(
      `${apiDouble.baseUrl}/youtube/v2/reports?ids=channel==MINE&startDate=2026-09-16&endDate=2026-12-16&dimensions=ageGroup,gender&metrics=viewerPercentage`,
      { headers: { authorization: `Bearer ${seeded.accessToken}` } },
    );
    expect(ageGenderRes.status).toBe(200);
    expect(await ageGenderRes.json()).toMatchObject({
      rows: [
        ["age13-17", "female", 6.5],
        ["age18-24", "female", 31.2],
        ["age25-34", "male", 40.0],
      ],
    });

    const thresholded = apiDouble.seedChannel({
      channelId: "UC_demo_threshold",
      analytics: {
        countryThresholded: true,
        ageGenderThresholded: true,
        country: [{ country: "FR", views: 100 }],
        ageGender: [
          { ageGroup: "age25-34", gender: "male", viewerPercentage: 100 },
        ],
      },
    });

    const thCountryRes = await fetch(
      `${apiDouble.baseUrl}/youtube/v2/reports?ids=channel==MINE&startDate=2026-09-16&endDate=2026-12-16&dimensions=country&metrics=views`,
      { headers: { authorization: `Bearer ${thresholded.accessToken}` } },
    );
    expect(thCountryRes.status).toBe(200);
    expect(await thCountryRes.json()).toMatchObject({ rows: [] });

    const thAgeRes = await fetch(
      `${apiDouble.baseUrl}/youtube/v2/reports?ids=channel==MINE&startDate=2026-09-16&endDate=2026-12-16&dimensions=ageGroup,gender&metrics=viewerPercentage`,
      { headers: { authorization: `Bearer ${thresholded.accessToken}` } },
    );
    expect(thAgeRes.status).toBe(200);
    expect(await thAgeRes.json()).toMatchObject({ rows: [] });
  });
});

describe("SAA-06: Fault injection, /_double/* routes, and transport guards", () => {
  it("injects 429, quotaExceeded, invalid_grant, 500, and access_denied in FIFO order", async () => {
    const seeded = apiDouble.seedChannel({ channelId: "UC_faults_01" });
    apiDouble.queueFault(
      "429",
      "quotaExceeded",
      "invalid_grant",
      "500",
      "access_denied",
    );

    const res429 = await fetch(
      `${apiDouble.baseUrl}/youtube/v3/channels?mine=true&part=id`,
      { headers: { authorization: `Bearer ${seeded.accessToken}` } },
    );
    expect(res429.status).toBe(429);
    expect(res429.headers.get("retry-after")).toBe("60");

    const resQuota = await fetch(
      `${apiDouble.baseUrl}/youtube/v3/channels?mine=true&part=id`,
      { headers: { authorization: `Bearer ${seeded.accessToken}` } },
    );
    expect(resQuota.status).toBe(403);
    expect(await resQuota.json()).toMatchObject({
      error: { errors: [{ domain: "youtube.quota", reason: "quotaExceeded" }] },
    });

    const resGrant = await fetch(`${apiDouble.baseUrl}/oauth2/token`, {
      method: "POST",
      body: formBody({
        grant_type: "refresh_token",
        refresh_token: seeded.refreshToken,
        client_id: "c",
        client_secret: "s",
      }),
    });
    expect(resGrant.status).toBe(400);
    expect(await resGrant.json()).toMatchObject({ error: "invalid_grant" });

    const res500 = await fetch(
      `${apiDouble.baseUrl}/youtube/v3/channels?mine=true&part=id`,
      { headers: { authorization: `Bearer ${seeded.accessToken}` } },
    );
    expect(res500.status).toBe(500);

    const resDenied = await fetch(
      `${apiDouble.baseUrl}/oauth2/auth?response_type=code&client_id=c&redirect_uri=${encodeURIComponent("https://web.influx.test/cb")}&code_challenge=abc&code_challenge_method=S256&state=s1`,
      { redirect: "manual" },
    );
    expect(resDenied.status).toBe(302);
    expect(resDenied.headers.get("location")).toBe(
      "https://web.influx.test/cb?error=access_denied&state=s1",
    );

    const recoveryRes = await fetch(
      `${apiDouble.baseUrl}/youtube/v3/channels?mine=true&part=id`,
      { headers: { authorization: `Bearer ${seeded.accessToken}` } },
    );
    expect(recoveryRes.status).toBe(200);
  });

  it("injects timeout faults and path-scoped faults without leaking timers", async () => {
    const seeded = apiDouble.seedChannel({ channelId: "UC_timeout_01" });
    apiDouble.queueFault("timeout", {
      kind: "500",
      match: { pathPrefix: "/youtube/v2/reports" },
    });

    await expect(
      fetch(`${apiDouble.baseUrl}/youtube/v3/channels?mine=true&part=id`, {
        headers: { authorization: `Bearer ${seeded.accessToken}` },
        signal: AbortSignal.timeout(40),
      }),
    ).rejects.toThrow();

    // Scoped Analytics fault does not intercept Data v3 call:
    const dataOk = await fetch(
      `${apiDouble.baseUrl}/youtube/v3/channels?mine=true&part=id`,
      { headers: { authorization: `Bearer ${seeded.accessToken}` } },
    );
    expect(dataOk.status).toBe(200);

    const analyticsFail = await fetch(
      `${apiDouble.baseUrl}/youtube/v2/reports?ids=channel==MINE&startDate=2026-10-01&endDate=2026-12-01&metrics=views`,
      { headers: { authorization: `Bearer ${seeded.accessToken}` } },
    );
    expect(analyticsFail.status).toBe(500);
  });

  it("supports Playwright HTTP control routes /_double/{seed,fault,state,reset}", async () => {
    const seedRes = await fetch(`${apiDouble.baseUrl}/_double/seed`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        channelId: "UC_playwright_01",
        title: "Playwright Channel",
      }),
    });
    expect(seedRes.status).toBe(200);
    const seeded = (await seedRes.json()) as {
      ok: boolean;
      channelId: string;
      accessToken: string;
    };
    expect(seeded.ok).toBe(true);
    expect(seeded.channelId).toBe("UC_playwright_01");

    const faultRes = await fetch(`${apiDouble.baseUrl}/_double/fault`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "429", retryAfterSeconds: 15 }),
    });
    expect(faultRes.status).toBe(200);
    expect(await faultRes.json()).toEqual({ ok: true, queuedFaultCount: 1 });

    const hitRes = await fetch(
      `${apiDouble.baseUrl}/youtube/v3/channels?mine=true&part=id`,
      { headers: { authorization: `Bearer ${seeded.accessToken}` } },
    );
    expect(hitRes.status).toBe(429);
    expect(hitRes.headers.get("retry-after")).toBe("15");

    const stateRes = await fetch(`${apiDouble.baseUrl}/_double/state`);
    expect(stateRes.status).toBe(200);
    expect(await stateRes.json()).toMatchObject({
      ok: true,
      channelCount: 1,
      channelIds: ["UC_playwright_01"],
      activeChannelId: "UC_playwright_01",
      requestCount: 1,
      queuedFaultCount: 0,
    });

    const resetRes = await fetch(`${apiDouble.baseUrl}/_double/reset`, {
      method: "POST",
    });
    expect(resetRes.status).toBe(200);

    const afterResetState = await fetch(`${apiDouble.baseUrl}/_double/state`);
    expect(await afterResetState.json()).toMatchObject({
      ok: true,
      channelCount: 0,
      channelIds: [],
      activeChannelId: null,
      requestCount: 0,
      queuedFaultCount: 0,
      quotaUnitsUsed: 0,
    });
    expect(apiDouble.requests()).toHaveLength(0);
  });

  it("rejects payloads above 1 MiB with 413 and survives aborted socket streams", async () => {
    const oversizeRes = await fetch(`${apiDouble.baseUrl}/oauth2/token`, {
      method: "POST",
      body: "a=".padEnd(SOCIAL_API_DOUBLE_MAX_BODY_BYTES + 16, "x"),
    });
    expect(oversizeRes.status).toBe(413);

    await new Promise<void>((resolve, reject) => {
      const socket = createConnection(
        apiDouble.port,
        SOCIAL_API_DOUBLE_HOST,
        () => {
          socket.write(
            `POST /oauth2/token HTTP/1.1\r\nHost: 127.0.0.1:${apiDouble.port}\r\nContent-Length: 512\r\n\r\npartial`,
          );
          setTimeout(() => {
            socket.resetAndDestroy();
            resolve();
          }, 15);
        },
      );
      socket.on("error", reject);
    });

    const stateRes = await fetch(`${apiDouble.baseUrl}/_double/state`);
    expect(stateRes.status).toBe(200);
    expect(await stateRes.json()).toMatchObject({ ok: true });
  });
});
