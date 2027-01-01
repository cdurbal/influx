// SAE-E1 (SAE-08; docs/social-apis 08 SAE): the social API double and one sync turn, in a browser journey. A creator's
// session starts the YouTube connection through the web relay: apps/api, `live` towards the double, answers an
// authorization URL OF THE DOUBLE (never Google); the double authorizes (302 with a code), the connection completes, and one
// turn of the sync worker, called by the test (no worker process, playwright.config.ts), writes the first snapshot.
// SAH-E1 (SAH-09): a second turn, the score worker's, then computes Trust and Performance from what the sync wrote.
// Loopback only, 16 RG148.
import { creatorScoreViewSchema } from "@influx/contracts/scoring";
import { seedMember } from "./support/account";
import { expect, test } from "./support/journey";
import {
  connectYoutubeLine,
  disableYoutubeProvider,
  enableYoutubeProvider,
  prepareSocialSyncTurn,
  publishYoutubeLine,
  resetDouble,
  runSocialScoreTurn,
  runSocialSyncTurn,
  scoredChannelSeed,
  seedChannel,
  seedYoutubeLine,
} from "./support/social";
import { SOCIAL_DOUBLE_ORIGIN, WEB_ORIGIN } from "./support/servers";
import { withSql } from "./support/verification";

/** What a page's own script sends, which a request of the test runner does not (03 §6.4 A4). */
const SAME_ORIGIN = { origin: WEB_ORIGIN, "sec-fetch-site": "same-origin" };

// SAH-E1: the jobs every earlier spec of the suite queued are drained here, outside the case, so that its 2 s
// budget measures the journey and not the backlog of the shared database.
test.beforeAll(async () => {
  await runSocialScoreTurn();
});

test.afterAll(async () => {
  await disableYoutubeProvider();
});

/** A day of the double's analytics, `back` days before today (UTC). */
function day(back: number): string {
  return new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);
}

test("SAE-E1, RG148: oauth/start answers an authorization URL of the double, the authorization and the callback connect the channel, one sync turn writes a snapshot", async ({
  page,
}) => {
  await prepareSocialSyncTurn();
  await enableYoutubeProvider();
  await resetDouble();
  const channelId = `UC_E2E_${Date.now().toString(36)}`;
  await seedChannel({
    channelId,
    title: "E2E channel",
    subscriberCount: 12_400,
    viewCount: 310_000,
    videoCount: 1,
    videos: [
      {
        id: `${channelId}_v1`,
        duration: "PT8M",
        viewCount: 9_000,
        likeCount: 400,
        commentCount: 30,
      },
    ],
    analytics: {
      daily: [1, 2].map((back) => ({
        day: day(back),
        views: 1_000,
        likes: 50,
        comments: 5,
        shares: 2,
        averageViewDuration: 200,
        averageViewPercentage: 50,
      })),
      country: [{ country: "FR", views: 800 }],
      ageGender: [
        { ageGroup: "age25-34", gender: "female", viewerPercentage: 40 },
      ],
    },
  });
  const { accountId } = await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });

  const started = Date.now();
  const start = await page.request.post(
    "/api/v1/me/social/connections/youtube/oauth/start",
    { data: { returnContext: "networks_hub" }, headers: SAME_ORIGIN },
  );
  expect(start.status(), await start.text()).toBe(200);
  const { authorizationUrl } = (await start.json()) as {
    authorizationUrl: string;
  };
  expect(authorizationUrl.startsWith(`${SOCIAL_DOUBLE_ORIGIN}/`)).toBe(true);

  // The double authorizes at once: a 302 to the callback address, with the code and the state.
  const authorized = await page.request.get(authorizationUrl, {
    maxRedirects: 0,
  });
  expect(authorized.status()).toBe(302);
  const callback = new URL(authorized.headers()["location"] ?? "");
  const code = callback.searchParams.get("code") ?? "";
  const state = callback.searchParams.get("state") ?? "";
  expect(code).not.toBe("");
  expect(state).not.toBe("");

  const complete = await page.request.post(
    "/api/v1/me/social/oauth/youtube/complete",
    { data: { code, state }, headers: SAME_ORIGIN },
  );
  expect(complete.status(), await complete.text()).toBe(200);
  const completed = (await complete.json()) as {
    outcome: string;
    connection: { externalAccountId: string } | null;
  };
  expect(completed.outcome).toBe("connected");
  expect(completed.connection?.externalAccountId).toBe(channelId);

  expect(await runSocialSyncTurn()).toBeGreaterThanOrEqual(1);
  expect(Date.now() - started).toBeLessThan(2_000);

  const snapshots = await withSql(
    (sql) => sql<{ followers_count: number | null }[]>`
      select s.followers_count::int as followers_count
        from social.account_snapshots s
        join social.connections c on c.id = s.connection_id
       where c.account_id = ${accountId}`,
  );
  expect(snapshots).toEqual([{ followers_count: 12_400 }]);
});

test("SAH-E1: one sync turn then one score turn write Trust and Performance, read by GET /v1/me/social/scores with a score per format", async ({
  page,
}) => {
  await prepareSocialSyncTurn();
  await enableYoutubeProvider();
  await resetDouble();
  const channelId = `UC_E2E_S_${Date.now().toString(36)}`;
  await seedChannel(scoredChannelSeed(channelId));
  const { accountId } = await seedMember(page, {
    role: "creator",
    language: "fr",
    acceptTerms: true,
    sessions: ["chrome.windows"],
  });
  // A score belongs to a line of the profile: the connection is made on one (the scores need its identifier).
  const lineId = await seedYoutubeLine(accountId);

  const started = Date.now();
  expect(await connectYoutubeLine(page, lineId)).toBe("connected");

  expect(await runSocialSyncTurn()).toBeGreaterThanOrEqual(1);
  // after the sync (which leaves the band empty), before the score turn that reads it
  await publishYoutubeLine(accountId, lineId, "nano");
  expect(await runSocialScoreTurn()).toBeGreaterThanOrEqual(1);
  expect(Date.now() - started).toBeLessThan(2_000);

  const scores = await page.request.get("/api/v1/me/social/scores");
  expect(scores.status(), await scores.text()).toBe(200);
  const view = creatorScoreViewSchema.parse(await scores.json());
  const youtube = view.networks.find((entry) => entry.network === "youtube");
  expect(youtube).toBeDefined();
  // Trust: the double's snapshots alone (no badge, no statement) leave it `partial`, with a value.
  expect(youtube?.trust.value).not.toBeNull();
  expect(youtube?.trust.status).toBe("partial");
  expect(youtube?.performance.status).toBe("computed");
  expect(youtube?.performance.value).not.toBeNull();
  // Both formats are read. Only Shorts reach a value: the SAF priors of the long videos compare `likes+comments+shares`
  // and the provider reads no per-video shares (EC-SAH-09-1), so the long videos stay `insufficient_data`, with no value.
  const formats = new Map(
    youtube?.formats.map((entry) => [entry.format, entry]),
  );
  expect([...formats.keys()].sort()).toEqual(["long_video", "short_video"]);
  expect(formats.get("short_video")?.status).toBe("computed");
  expect(formats.get("short_video")?.value).not.toBeNull();
  expect(formats.get("long_video")?.status).toBe("insufficient_data");
  expect(formats.get("long_video")?.value).toBeNull();
});
