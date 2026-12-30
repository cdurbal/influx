// SAD-07 (SAD-T6; docs/mvp/archives/jalons/sad/annexe.md § Tests, sad/modele.md §1 to §6): the demographic
// display consents from the creator's side to the brand's screen, end to end: the real YouTube
// connector over the loopback social-api-double (no external call, 16 RG148), the creator's consent
// routes, the brand's Layer A routes (profile and search), the revealed Layer I door, then the export
// and the erasure (D72). The demographics of the double: GL 70 %, FR 20 %, BE 10 %; adults only
// (age13-17 discarded, D15), female 70 %, male 20 %. Accounts are committed (random identifiers) and
// their social rows removed after each case; the privacy and introduction flows run in rolled-back
// transactions (append-only registers).
import type {
  AudienceSharingConsentsResponse,
  OAuthCompleteResponse,
  OAuthStartResponse,
} from "@influx/contracts/social";
import {
  connectAsLocalSuperuser,
  inRolledBackTransaction,
  localRoleUrl,
  shareLineAudience,
  type DataSet,
  type LoginRole,
} from "@influx/test-kit/db";
import {
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
  startSocialApiDouble,
  type SeedSocialChannelResult,
  type SeedSocialVideoInput,
  type SocialApiDouble,
} from "@influx/test-kit/social-api-double";
import type { LightMyRequestResponse } from "fastify";
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  closeDatabase,
  createApiDatabase,
  createWorkerDatabase,
  type ApiDatabase,
  type WorkerDatabase,
} from "../src/db/index.ts";
import { createYouTubeProvider } from "../src/domains/social/providers/youtube/index.ts";
import { createSocialProviderRegistry } from "../src/domains/social/registry.ts";
import { createSocialRetentionWorker } from "../src/domains/social/retention-worker.ts";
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
} from "../src/platform/token-cipher.ts";
import { buildServer, type ApiServer } from "../src/server.ts";
import { captureLogs, testApiConfig, WEB_SECRET } from "../tests/helpers.ts";
import {
  openCampaignRouteFixtures,
  type CampaignRouteFixtures,
  type Member,
} from "./campaign-routes-kit.ts";
import {
  closeSearch,
  getProfile,
  HERE,
  openSearch,
  postSearch,
  SEARCH_COUNTRY,
  searchableCreators,
} from "./creator-search-kit.ts";
import { publishedBrand } from "./open-campaigns-kit.ts";
import {
  actAs,
  actAsInternal,
  actAsMember,
  backendPid,
  bindRequestSession,
  localSuperuser,
  lockWaitersBehind,
  testDataSet,
} from "./support.ts";

const WORKER_ID = "sad07-db-worker";
const LABEL = "sad-2026-12";
const DAY_MS = 86_400_000;
const SUBSCRIBERS = 4_871_000;
const INSUFFICIENT_PRIVILEGE = "42501";

type Tx = postgres.TransactionSql;
type Row = Record<string, unknown>;

let fx: CampaignRouteFixtures;
let migration: postgres.Sql;
let dataSet: DataSet;
let database: ApiDatabase;
let workerDatabase: WorkerDatabase;
let apiDouble: SocialApiDouble;
let server: ApiServer;
let syncWorker: SocialSyncWorker;
let brand: Member;
let providerWasEnabled = false;

const creators: Member[] = [];
/** SAD fix-1 (SADS-3): a withdrawal and a sync, each committing on its own connection. */
const racers = [
  connectAsLocalSuperuser({ max: 1 }),
  connectAsLocalSuperuser({ max: 1 }),
] as const;
const touchedBucketKeys = new Set<string>();

function localConnection(role: LoginRole) {
  return { url: localRoleUrl(role), role, tls: false };
}

// the YouTube side ----------------------------------------------------------------------------------

function videos(prefix: string): SeedSocialVideoInput[] {
  const ago = (days: number) =>
    new Date(Date.now() - days * DAY_MS).toISOString();
  return [
    {
      id: `${prefix}_vod`,
      duration: "PT12M30S",
      publishedAt: ago(20),
      viewCount: 31_000,
      likeCount: 1_900,
      commentCount: 84,
      creatorContentType: "VIDEO_ON_DEMAND",
    },
    {
      id: `${prefix}_short`,
      duration: "PT45S",
      publishedAt: ago(10),
      viewCount: 14_000,
      likeCount: 720,
      commentCount: 21,
      creatorContentType: "SHORTS",
    },
  ];
}

type Channel = {
  id: string;
  handle: string;
  title: string;
  thresholded?: boolean;
};

function newChannel(): Channel {
  const tag = randomBytes(6).toString("hex");
  return {
    id: `UC_SAD_${tag}`,
    handle: `@uc_sad_${tag}`,
    title: `Sad channel ${tag}`,
  };
}

function seedChannel(channel: Channel): SeedSocialChannelResult {
  return apiDouble.seedChannel({
    channelId: channel.id,
    customUrl: channel.handle,
    title: channel.title,
    subscriberCount: SUBSCRIBERS,
    viewCount: 92_000_000,
    videoCount: 2,
    videos: videos(channel.id.toLowerCase()),
    analytics: {
      country: [
        { country: SEARCH_COUNTRY, views: 70_000 },
        { country: "FR", views: 20_000 },
        { country: "BE", views: 10_000 },
      ],
      ageGender: [
        { ageGroup: "age13-17", gender: "female", viewerPercentage: 10 },
        { ageGroup: "age18-24", gender: "female", viewerPercentage: 40 },
        { ageGroup: "age25-34", gender: "female", viewerPercentage: 30 },
        { ageGroup: "age35-44", gender: "male", viewerPercentage: 20 },
      ],
      countryThresholded: channel.thresholded === true,
      ageGenderThresholded: channel.thresholded === true,
    },
  });
}

// the member's calls --------------------------------------------------------------------------------

function memberCall(
  member: Member,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  url: string,
  body?: unknown,
  oauthCookie?: string,
): Promise<LightMyRequestResponse> {
  const cookie = [
    `${AUTH_COOKIES.webSession}=${member.session}`,
    ...(oauthCookie === undefined
      ? []
      : [`${AUTH_COOKIES.socialOauth}=${oauthCookie}`]),
  ].join("; ");
  return server.inject({
    method,
    url,
    headers: {
      "x-influx-internal": WEB_SECRET,
      "x-request-id": randomUUID(),
      "sec-fetch-site": "same-origin",
      cookie,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  });
}

async function newCreator(): Promise<Member> {
  const creator = await fx.newMember("creator");
  creators.push(creator);
  return creator;
}

async function syncOnce(): Promise<void> {
  touchedBucketKeys.add(quotaBucketKeyFor("youtube", Date.now()));
  await syncWorker.turn(new AbortController().signal);
}

type Connected = {
  creator: Member;
  channel: Channel;
  connectionId: string;
  lineId: string;
  tokens: string[];
};

/** The real OAuth routes then one sync; `lineId` attaches the connection to a line typed before. */
async function connect(
  options: { creator?: Member; lineId?: string; thresholded?: boolean } = {},
): Promise<Connected> {
  const creator = options.creator ?? (await newCreator());
  const channel = {
    ...newChannel(),
    ...(options.thresholded === true ? { thresholded: true } : {}),
  };
  const seeded = seedChannel(channel);
  fx.watch(seeded.accessToken, seeded.refreshToken, channel.title);
  const started = await memberCall(
    creator,
    "POST",
    "/v1/me/social/connections/youtube/oauth/start",
    {
      returnContext: "networks_hub",
      ...(options.lineId === undefined
        ? {}
        : { socialAccountId: options.lineId }),
    },
  );
  expect(started.statusCode, started.body).toBe(200);
  const oauthCookie = [started.headers["set-cookie"]]
    .flat()
    .map((header) => String(header))
    .find((header) => header.startsWith(`${AUTH_COOKIES.socialOauth}=`))
    ?.split(";")[0]
    ?.slice(AUTH_COOKIES.socialOauth.length + 1);
  const { authorizationUrl } = started.json() as OAuthStartResponse;
  const redirect = await fetch(authorizationUrl, { redirect: "manual" });
  const callback = new URL(redirect.headers.get("location") ?? "");
  const completed = await memberCall(
    creator,
    "POST",
    "/v1/me/social/oauth/youtube/complete",
    {
      code: callback.searchParams.get("code"),
      state: callback.searchParams.get("state"),
    },
    oauthCookie,
  );
  expect(completed.statusCode, completed.body).toBe(200);
  const { connection } = completed.json() as OAuthCompleteResponse;
  await syncOnce();
  return {
    creator,
    channel,
    connectionId: connection?.id ?? "",
    lineId: connection?.socialAccountId ?? "",
    tokens: [seeded.accessToken, seeded.refreshToken],
  };
}

function consentsUrl(lineId: string): string {
  return `/v1/me/social/accounts/${lineId}/sharing-consents`;
}

async function consentsOf(creator: Member, lineId: string) {
  const response = await memberCall(creator, "GET", consentsUrl(lineId));
  expect(response.statusCode, response.body).toBe(200);
  const { consents } = response.json() as AudienceSharingConsentsResponse;
  return Object.fromEntries(
    consents.map((consent) => [consent.dimension, consent]),
  );
}

type Dimensions = {
  audienceCountry?: boolean;
  audienceAge?: boolean;
  audienceGender?: boolean;
};

async function share(
  creator: Member,
  lineId: string,
  dimensions: Dimensions,
): Promise<void> {
  const response = await memberCall(creator, "PATCH", consentsUrl(lineId), {
    ...dimensions,
    labelVersion: LABEL,
  });
  expect(response.statusCode, response.body).toBe(200);
}

// the storefront and the brand's reading ------------------------------------------------------------

async function typedLine(
  creator: Member,
  network: "youtube" | "instagram",
  primary: boolean,
): Promise<{ lineId: string; handle: string }> {
  const handle = `sad07_${randomBytes(6).toString("hex")}`;
  const [line] = await migration<{ id: string }[]>`
    insert into profiles.creator_social_accounts
      (account_id, network_code, is_primary, handle, followers_count, posts_last_30_days,
       avg_comments_per_post, figures_measured_at)
    values (${creator.accountId}, ${network}, ${primary}, ${handle}, 47312, 12, 30, now())
    returning id::text`;
  return { lineId: line?.id ?? "", handle };
}

async function declareCountry(
  creator: Member,
  lineId: string,
  country: string,
  percent: number,
): Promise<void> {
  await migration`
    insert into profiles.creator_audience_countries
      (social_account_id, account_id, slot, country_code, share_percent)
    values (${lineId}, ${creator.accountId}, 0, ${country}, ${percent})`;
}

/** The storefront published and searchable, its lines listed; returns the alias. */
async function publish(creator: Member): Promise<string> {
  await migration`
    update profiles.creator_public_networks set listed_at = now()
     where account_id = ${creator.accountId}`;
  await migration`
    insert into profiles.creator_publication_languages (account_id, slot, language_code)
    values (${creator.accountId}, 1, 'fr') on conflict do nothing`;
  await migration`
    insert into profiles.creator_formats (account_id, format_code)
    values (${creator.accountId}, 'instagram_reel') on conflict do nothing`;
  const [row] = await migration<{ alias: string }[]>`
    update profiles.creator_public_profiles
       set status = 'published', published_at = now() - interval '40 days',
           is_searchable = true, primary_topic_code = 'pets'
     where account_id = ${creator.accountId}
     returning alias`;
  return row?.alias ?? "";
}

/** A creator whose primary YouTube line is connected and synced, his storefront published. */
async function publishedConnected(
  options: { thresholded?: boolean } = {},
): Promise<Connected & { alias: string }> {
  const creator = await newCreator();
  const { lineId } = await typedLine(creator, "youtube", true);
  const connected = await connect({ creator, lineId, ...options });
  return { ...connected, alias: await publish(creator) };
}

type NetworkEntry = {
  networkCode: string;
  audienceBand: string | null;
  figuresSource: string;
  figuresMeasuredAt: string | null;
  audience: {
    mainCountry: string | null;
    mainShareBand: string | null;
    genderBand: string | null;
    bands: { dimension: string; code: string; shareBand: string }[];
  } | null;
};

type BrandProfile = {
  mainAudienceCountry: string | null;
  audienceGenderBand: string | null;
  audienceBands: { dimension: string; code: string; shareBand: string }[];
  networks: NetworkEntry[];
};

async function seenByBrand(alias: string) {
  const response = await getProfile(server, brand, alias);
  expect(response.statusCode, response.body).toBe(200);
  const body = response.json() as { state: string; creator: BrandProfile };
  expect(body.state, response.body).toBe("profile");
  const network = (code: string): NetworkEntry => {
    const entry = body.creator.networks.find((n) => n.networkCode === code);
    expect(entry, code).toBeDefined();
    return entry as NetworkEntry;
  };
  return { response, creator: body.creator, network };
}

function dimensionsOf(bands: { dimension: string }[]): string[] {
  return [...new Set(bands.map((band) => band.dimension))].sort();
}

async function eventsOf(lineId: string) {
  return migration<
    {
      dimension: string;
      is_shared_with_brands: boolean;
      includes_official_api: boolean;
      source: string;
      label_version: string | null;
    }[]
  >`
    select dimension, is_shared_with_brands, includes_official_api, source, label_version
      from social.audience_sharing_consent_events
     where social_account_id = ${lineId}::uuid order by id`;
}

// transactions ----------------------------------------------------------------------------------------

function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(localSuperuser(), fn);
}

/** The SQLSTATE of a statement run in a savepoint, "ok" when it passes. */
async function codeIn(tx: Tx, statement: string): Promise<string> {
  try {
    await tx.savepoint((savepoint) => savepoint.unsafe(statement));
    return "ok";
  } catch (error) {
    return (error as { code?: string }).code ?? "unknown";
  }
}

async function asBrand<T>(tx: Tx, fn: () => Promise<T>): Promise<T> {
  return actAsMember(
    tx,
    "influx_advertiser",
    { accountId: brand.accountId, role: "advertiser", aal: "aal1" },
    fn,
  );
}

async function termsInForce(tx: Tx): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    select id::text from identity.terms_in_force('terms_of_service', 'fr')`;
  return row?.id ?? "";
}

/** A contact request the brand accepted; `reveal` adds the creator's acceptance by its door. */
async function introduction(
  tx: Tx,
  creator: Member,
  options: { reveal: boolean },
): Promise<string> {
  const terms = await termsInForce(tx);
  const reference = `MER-2095-${String(randomInt(0, 1_000_000)).padStart(6, "0")}`;
  const [row] = await tx<{ id: string }[]>`
    insert into matching.introductions
      (reference, origin, advertiser_account_id, creator_account_id, owner_agent_id,
       advertiser_country_at_intro, creator_country_at_intro, status, sla_due_at, decided_at,
       advertiser_accepted_at, advertiser_terms_version_id)
    values (${reference}, 'brand_contact_request', ${brand.accountId}, ${creator.accountId},
            ${dataSet.accounts.agent.a.id}, 'FR', 'FR', 'approved', '2099-01-01T00:00:00Z', now(),
            now(), ${terms})
    returning id::text`;
  const id = row?.id ?? "";
  if (options.reveal) {
    await acceptAsCreator(tx, creator, id);
  }
  return id;
}

/** The creator's acceptance by its door (0430): the reveal. */
async function acceptAsCreator(
  tx: Tx,
  creator: Member,
  intro: string,
): Promise<void> {
  const terms = await termsInForce(tx);
  await actAsMember(
    tx,
    "influx_creator",
    { accountId: creator.accountId, role: "creator", aal: "aal1" },
    () =>
      tx`select matching.accept_introduction(${intro}::uuid, true, ${terms}::uuid)`,
  );
}

type Revealed = {
  dimension: string;
  code: string;
  share_bp: number | null;
  source: string;
  measured_at: string | null;
};

async function revealedAudience(tx: Tx, intro: string): Promise<Row[]> {
  return asBrand(tx, async () => {
    const rows = await tx<{ row: Row }[]>`
      select to_jsonb(r) as row from matching.read_revealed_audience(${intro}::uuid) r`;
    return rows.map((found) => found.row);
  });
}

function exactShares(rows: Row[]): string[] {
  return (rows as unknown as Revealed[])
    .map((row) => `${row.dimension}:${row.code}:${row.share_bp}:${row.source}`)
    .sort();
}

const NOTICE_CATEGORIES = [
  "account",
  "advertiser_profile",
  "creator_profile",
  "consents",
  "terms_acceptances",
  "sessions",
  "transactional_emails",
  "email_changes",
  "email_delivery_incidents",
  "delivery_reports",
  "brevo_events",
  "activity_log",
  "error_reports",
  "data_requests",
  "recipients",
];

/** The request of the member, approved under dual control (B asks, A confirms), then executed. */
async function executeRequest(
  tx: Tx,
  creator: Member,
  type: "access" | "erasure",
): Promise<string> {
  const [request] = await tx<{ id: string }[]>`
    insert into backoffice.data_subject_requests (request_type, requester_account_id)
    values (${type}::backoffice.data_request_type, ${creator.accountId})
    returning id::text`;
  const id = request?.id ?? "";
  const adminA = dataSet.accounts.admin.a.id;
  const asAdmin = <T>(account: string, fn: () => Promise<T>) =>
    actAsInternal(
      tx,
      "influx_admin",
      { accountId: account, role: "admin", aal: "aal2" },
      fn,
    );
  const [dual] = await asAdmin(
    dataSet.accounts.admin.b.id,
    () =>
      tx<{ id: string }[]>`
        select backoffice.request_dual_control('privacy.approve_data_request',
          ${JSON.stringify({ request_id: id, request_type: type })}::text::jsonb,
          'request_instructed')::text as id`,
  );
  const [session] = await tx<{ id: string }[]>`
    insert into identity.sessions (token_hash, account_id, surface, mfa_method, user_agent_summary)
    values (sha256(gen_random_uuid()::text::bytea), ${adminA}, 'backoffice', 'totp', 'firefox.linux')
    returning id::text`;
  const sessionId = session?.id ?? "";
  const dualId = dual?.id ?? "";
  await asAdmin(adminA, async () => {
    await bindRequestSession(tx, sessionId);
    await tx`select backoffice.confirm_dual_control(${sessionId}::uuid, ${dualId}::uuid, null)`;
  });
  await asAdmin(adminA, async () => {
    await bindRequestSession(tx, sessionId);
    await tx`
      select backoffice.approve_data_request_execution(${sessionId}::uuid, ${dualId}::uuid,
        ${id}::uuid, ${type}::backoffice.data_request_type, 'request_instructed')`;
  });
  const notice =
    type === "erasure"
      ? null
      : JSON.stringify({
          language: "en",
          title: "Your data held by INFLUXX",
          categories: Object.fromEntries(
            NOTICE_CATEGORIES.map((key) => [key, `Purpose of ${key}`]),
          ),
        });
  await actAs(
    tx,
    "privacy",
    () =>
      tx`select request_type from privacy.execute_request(${id}::uuid, ${notice}::text::jsonb)`,
  );
  return id;
}

// the file --------------------------------------------------------------------------------------------

beforeAll(async () => {
  fx = await openCampaignRouteFixtures();
  migration = fx.migration;
  dataSet = await testDataSet();
  const [provider] = await migration<{ is_enabled: boolean }[]>`
    select is_enabled from social.providers where network_code = 'youtube'`;
  providerWasEnabled = provider?.is_enabled ?? false;
  await migration`
    update social.providers set is_enabled = true where network_code = 'youtube'`;

  apiDouble = await startSocialApiDouble();
  const cipher = createTokenCipher(
    parseTokenEncryptionKeys(`v1:${Buffer.alloc(32, 0x5d).toString("base64")}`),
  );
  const silent = {
    info: () => undefined,
    warn: () => undefined,
    error: () => undefined,
  };
  database = createApiDatabase(
    {
      app: localConnection("influx_app"),
      auth: localConnection("influx_auth_login"),
      ops: localConnection("influx_ops_login"),
    },
    silent,
  );
  workerDatabase = createWorkerDatabase(
    { worker: localConnection("influx_worker_login") },
    silent,
  );
  const logs = captureLogs();
  fx.logStreams.push(() => logs.text());
  const logger = createLogger(
    { service: "api", environment: "development", version: "test" },
    logs.destination,
  );
  const registry = createSocialProviderRegistry({
    modes: { youtube: "live" },
    providers: [
      createYouTubeProvider(
        {
          mode: "live",
          oauthClientId: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
          oauthClientSecret: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
          apiBaseUrl: apiDouble.baseUrl,
        },
        { now: () => Date.now() },
      ),
    ],
    now: () => Date.now(),
    logger,
  });
  server = buildServer(testApiConfig(), {
    logDestination: logs.destination,
    database,
    social: { registry, cipher, now: () => new Date() },
  });
  syncWorker = createSocialSyncWorker({
    database: workerDatabase,
    registry,
    cipher,
    retention: createSocialRetentionWorker({
      database: workerDatabase,
      logger,
      batchLimit: 1000,
      maxBatches: 10,
    }),
    worker: WORKER_ID,
    logger,
    now: () => Date.now(),
    sleep: async () => undefined,
    random: () => 0.5,
  });
  await openSearch(fx);
  brand = await publishedBrand(fx, server);
});

afterEach(async () => {
  apiDouble.reset();
  const accounts = creators.splice(0).map((creator) => creator.accountId);
  if (accounts.length > 0) {
    await migration.begin(async (tx) => {
      await tx`
        update profiles.creator_public_profiles set is_searchable = false
         where account_id = any(${accounts}::uuid[])`;
      await tx`delete from verification.badges where account_id = any(${accounts}::uuid[])`;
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
});

afterAll(async () => {
  await Promise.all(racers.map((sql) => sql.end({ timeout: 1 })));
  await closeSearch(fx);
  await migration`
    update social.providers set is_enabled = ${providerWasEnabled} where network_code = 'youtube'`;
  await server.close();
  await apiDouble.close();
  await closeDatabase(database);
  await closeDatabase(workerDatabase);
  await fx.close();
});

describe("SAD-T6 demographic display consents, instant revocation and GDPR (social-apis 04)", () => {
  it("SAD-T6-01 (CA-CONF01) synced demographics stay out of Layer A until the creator shares them; the follower band and the official provenance are served", async () => {
    const on = await publishedConnected();

    const [read] = await migration<{ n: number }[]>`
      select count(*)::int as n from social.audience_demographics_snapshots
       where social_account_id = ${on.lineId}::uuid and availability = 'available'`;
    expect(read?.n).toBe(3);

    const seen = await seenByBrand(on.alias);
    expect(seen.creator.mainAudienceCountry).toBeNull();
    expect(seen.creator.audienceGenderBand).toBeNull();
    expect(seen.creator.audienceBands).toEqual([]);
    const youtube = seen.network("youtube");
    expect(youtube.audience).toBeNull();
    expect(youtube.audienceBand).not.toBeNull();
    expect(youtube.figuresSource).toBe("official_api");
    expect(youtube.figuresMeasuredAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("SAD-T6-02 (CA-CONF01, RG-CONF05) after the OAuth connection the four consents read false while the API readings are available; nothing is pre-checked", async () => {
    const on = await connect();

    const consents = await consentsOf(on.creator, on.lineId);
    expect(Object.keys(consents).sort()).toEqual([
      "audience_age",
      "audience_country",
      "audience_gender",
      "audience_other",
    ]);
    for (const consent of Object.values(consents)) {
      expect(consent.isSharedWithBrands, consent.dimension).toBe(false);
      expect(consent.includesOfficialApi, consent.dimension).toBe(false);
    }
    for (const dimension of [
      "audience_country",
      "audience_age",
      "audience_gender",
    ]) {
      expect(consents[dimension]?.apiAvailability, dimension).toBe("available");
    }
    expect(await eventsOf(on.lineId)).toEqual([]);
  });

  it("SAD-T6-03 (CA-CONF02) sharing the country alone shows the country and neither age nor gender; one event, one audit line of codes", async () => {
    const on = await publishedConnected();
    await share(on.creator, on.lineId, { audienceCountry: true });

    const seen = await seenByBrand(on.alias);
    expect(seen.creator.mainAudienceCountry).toBe(SEARCH_COUNTRY);
    expect(seen.creator.audienceGenderBand).toBeNull();
    expect(dimensionsOf(seen.creator.audienceBands)).toEqual(["country"]);
    expect(seen.network("youtube").audience).toMatchObject({
      mainCountry: SEARCH_COUNTRY,
      mainShareBand: "50_80",
      genderBand: null,
    });

    expect(await eventsOf(on.lineId)).toEqual([
      {
        dimension: "audience_country",
        is_shared_with_brands: true,
        includes_official_api: true,
        source: "creator_ui",
        label_version: LABEL,
      },
    ]);
    const audit = await migration<{ payload: Row }[]>`
      select payload from audit.audit_events
       where event_type = 'social.audience_consent_changed' and subject_id = ${on.lineId}::uuid`;
    expect(audit).toHaveLength(1);
    expect(Object.keys(audit[0]?.payload ?? {}).sort()).toEqual([
      "dimensions",
      "labelVersion",
      "networkCode",
    ]);
    expect(JSON.stringify(audit[0]?.payload)).not.toMatch(
      /GL|7000|female|share/,
    );
  });

  it("SAD-T6-04 (CA-CONF03, RG-CONF10) a withdrawal of the age empties the public line and the storefront in its own transaction, before any commit; the brand's next request has no age", async () => {
    const on = await publishedConnected();
    await share(on.creator, on.lineId, {
      audienceCountry: true,
      audienceAge: true,
    });
    expect(
      dimensionsOf((await seenByBrand(on.alias)).creator.audienceBands),
    ).toEqual(["age", "country"]);

    const projected = async (sql: postgres.Sql | Tx): Promise<number> => {
      const [row] = await sql<{ n: number }[]>`
        select (select count(*) from profiles.creator_public_networks n
                 cross join lateral jsonb_array_elements(n.audience_bands) e
                 where n.social_account_id = ${on.lineId}::uuid and e ->> 'dimension' = 'age')
             + (select count(*) from profiles.creator_public_audience a
                 where a.account_id = ${on.creator.accountId}::uuid and a.dimension = 'age')
             as n`;
      return Number(row?.n);
    };
    const before = await projected(migration);
    expect(before).toBeGreaterThan(0);

    const during = await scenario(async (tx) => {
      await actAsMember(
        tx,
        "influx_creator",
        { accountId: on.creator.accountId, role: "creator", aal: "aal1" },
        () =>
          tx`select dimension from social.set_own_audience_sharing_consents(
               ${on.lineId}::uuid, null::boolean, false, null::boolean, null::boolean,
               ${LABEL}, ${randomUUID()}::uuid)`,
      );
      return {
        inside: await projected(tx),
        outside: await projected(migration),
      };
    });
    expect(during).toEqual({ inside: 0, outside: before });

    await share(on.creator, on.lineId, { audienceAge: false });
    const after = await seenByBrand(on.alias);
    expect(dimensionsOf(after.creator.audienceBands)).toEqual(["country"]);
    expect(
      dimensionsOf(after.network("youtube").audience?.bands ?? []),
    ).toEqual(["country"]);
  });

  it("SAD-T6-05 (CL-C3, RG-CONF20) a withdrawn gender leaves at once, the answer is never cached, the followers figures stay, and the consent log cannot be rewritten", async () => {
    const on = await publishedConnected();
    await share(on.creator, on.lineId, { audienceGender: true });
    const shared = await seenByBrand(on.alias);
    expect(shared.creator.audienceGenderBand).toBe("female_majority");
    expect(shared.response.headers["cache-control"]).toBe("no-store");

    await share(on.creator, on.lineId, { audienceGender: false });
    const after = await seenByBrand(on.alias);
    expect(after.creator.audienceGenderBand).toBeNull();
    expect(after.network("youtube").audience).toBeNull();
    expect(after.network("youtube").audienceBand).toBe(
      shared.network("youtube").audienceBand,
    );
    expect(after.network("youtube").figuresSource).toBe("official_api");

    expect(
      (await eventsOf(on.lineId)).map((e) => e.is_shared_with_brands),
    ).toEqual([true, false]);
    for (const statement of [
      "update social.audience_sharing_consent_events set is_shared_with_brands = false",
      "delete from social.audience_sharing_consent_events",
    ]) {
      const code = await scenario((tx) =>
        codeIn(tx, `${statement} where social_account_id = '${on.lineId}'`),
      );
      expect(code, statement).not.toBe("ok");
    }
  });

  it("SAD-T6-06 (CA-CONF04, zero leak) before the reveal, neither the profile nor the search card holds the channel name, handle, identifier, URL or the exact followers; official_api and its date are served", async () => {
    await searchableCreators(fx, 5);
    const on = await publishedConnected();
    await share(on.creator, on.lineId, {
      audienceCountry: true,
      audienceAge: true,
      audienceGender: true,
    });

    const profile = await seenByBrand(on.alias);
    const search = await postSearch(server, brand, { filters: HERE });
    expect(search.statusCode, search.body).toBe(200);
    const cards = (search.json() as { cards: { creator: { alias: string } }[] })
      .cards;
    const card = cards.find((found) => found.creator.alias === on.alias);
    expect(card).toBeDefined();

    for (const [name, text] of [
      ["profile", profile.response.body],
      ["card", JSON.stringify(card)],
    ] as const) {
      const served = text.toLowerCase();
      for (const secret of [
        on.channel.id,
        on.channel.handle.slice(1),
        on.channel.title,
        String(SUBSCRIBERS),
        "youtube.com",
        on.lineId,
        on.creator.accountId,
        "7000",
      ]) {
        expect(served, `${name}: ${secret}`).not.toContain(
          secret.toLowerCase(),
        );
      }
      expect(served, name).toContain('"official_api"');
      expect(served, name).toContain('"figuresmeasuredat":"');
    }
  });

  it("SAD-T6-07 (CL-C1) a dimension refused by the platform threshold serves nothing, consent or not: no country, no age, no zero", async () => {
    const on = await publishedConnected({ thresholded: true });
    await share(on.creator, on.lineId, {
      audienceCountry: true,
      audienceAge: true,
      audienceGender: true,
    });

    const consents = await consentsOf(on.creator, on.lineId);
    expect(consents.audience_country?.apiAvailability).toBe(
      "restricted_by_threshold",
    );
    const seen = await seenByBrand(on.alias);
    expect(seen.creator.mainAudienceCountry).toBeNull();
    expect(seen.creator.audienceGenderBand).toBeNull();
    expect(seen.creator.audienceBands).toEqual([]);
    expect(seen.network("youtube").audience).toBeNull();
  });

  it("SAD-T6-08 (CL-C2, RG-CONF09, RG-CONF11) declared data shared before the connection stays served, the API readings private until the creator activates them; then the API prevails", async () => {
    const creator = await newCreator();
    const { lineId } = await typedLine(creator, "youtube", true);
    await declareCountry(creator, lineId, "FR", 83);
    await shareLineAudience(migration, lineId);
    await connect({ creator, lineId });
    const alias = await publish(creator);

    const consents = await consentsOf(creator, lineId);
    expect(consents.audience_country).toMatchObject({
      isSharedWithBrands: true,
      includesOfficialApi: false,
      apiAvailability: "available",
    });
    const declared = await seenByBrand(alias);
    expect(declared.network("youtube").audience).toMatchObject({
      mainCountry: "FR",
      mainShareBand: "ge_80",
      genderBand: null,
    });
    expect(dimensionsOf(declared.creator.audienceBands)).toEqual([]);

    await share(creator, lineId, { audienceCountry: true });
    const official = await seenByBrand(alias);
    expect(official.creator.mainAudienceCountry).toBe(SEARCH_COUNTRY);
    expect(official.network("youtube").audience).toMatchObject({
      mainCountry: SEARCH_COUNTRY,
      mainShareBand: "50_80",
    });
  });

  it("SAD-T6-09 (RG-CONF07) the demographic consent is separate from the marketing consent and the OAuth connection; a disconnection ends the API sharing only", async () => {
    const on = await publishedConnected();
    const marketing = () =>
      migration<{ purpose: string; granted: boolean }[]>`
        select purpose::text as purpose, granted from identity.consent_events
         where account_id = ${on.creator.accountId} order by purpose`;
    const connectionStatus = async () => {
      const [row] = await migration<{ status: string }[]>`
        select status from social.connections where id = ${on.connectionId}::uuid`;
      return row?.status;
    };
    const before = [...(await marketing())];

    await share(on.creator, on.lineId, { audienceCountry: true });
    await share(on.creator, on.lineId, { audienceCountry: false });
    await share(on.creator, on.lineId, { audienceCountry: true });
    expect([...(await marketing())]).toEqual(before);
    expect(await connectionStatus()).toBe("connected");

    const disconnected = await memberCall(
      on.creator,
      "DELETE",
      `/v1/me/social/connections/${on.connectionId}`,
    );
    expect(disconnected.statusCode, disconnected.body).toBe(204);
    await syncOnce();

    const consents = await consentsOf(on.creator, on.lineId);
    expect(consents.audience_country).toMatchObject({
      isSharedWithBrands: true,
      includesOfficialApi: false,
    });
    expect((await eventsOf(on.lineId)).at(-1)?.source).toBe("oauth_disconnect");
    expect([...(await marketing())]).toEqual(before);
    const seen = await seenByBrand(on.alias);
    expect(seen.creator.mainAudienceCountry).toBeNull();
    expect(seen.network("youtube").figuresSource).not.toContain("official");
  });

  it("SAD-T6-10 (CL-C4) a brand holds no right on the social tables, the declared audience or the consent doors, and the consent routes do not exist for it", async () => {
    const on = await connect();

    const codes = await scenario((tx) =>
      asBrand(tx, async () => {
        const found: string[] = [];
        for (const statement of [
          "select 1 from social.audience_sharing_consents",
          "select 1 from social.audience_sharing_consent_events",
          "select 1 from social.audience_demographics_snapshots",
          "select 1 from social.connections",
          "select 1 from profiles.creator_audience_countries",
          "select 1 from profiles.creator_audience_ages",
          "select 1 from profiles.creator_audience_genders",
          `select * from social.read_own_audience_sharing_consents('${on.lineId}'::uuid)`,
        ]) {
          found.push(await codeIn(tx, statement));
        }
        return found;
      }),
    );
    expect(codes).toEqual(Array(8).fill(INSUFFICIENT_PRIVILEGE));

    const unknown = await memberCall(brand, "GET", "/v1/me/social/unknown");
    const read = await memberCall(brand, "GET", consentsUrl(on.lineId));
    const write = await memberCall(brand, "PATCH", consentsUrl(on.lineId), {
      audienceCountry: true,
      labelVersion: LABEL,
    });
    for (const response of [read, write]) {
      expect(response.statusCode).toBe(404);
      expect(fx.errorBody(response)).toEqual(fx.errorBody(unknown));
    }
    expect(await eventsOf(on.lineId)).toEqual([]);
  });

  it("SAD-T6-11 (D15) a shared age projects adult bands only, the minor share of the platform nowhere", async () => {
    const on = await publishedConnected();
    await share(on.creator, on.lineId, { audienceAge: true });

    const seen = await seenByBrand(on.alias);
    expect(
      seen.creator.audienceBands
        .map((band) => `${band.code}:${band.shareBand}`)
        .sort(),
    ).toEqual(["18_24:25_50", "25_34:25_50", "35_44:10_25"]);
    expect(seen.response.body).not.toContain("13_17");
  });

  it("SAD-T6-12 (F6) a shared country is found by the country filter; once withdrawn the creator leaves it at the next search", async () => {
    await searchableCreators(fx, 5);
    const on = await publishedConnected();
    const found = async (): Promise<boolean> => {
      const response = await postSearch(server, brand, { filters: HERE });
      expect(response.statusCode, response.body).toBe(200);
      const body = response.json() as {
        state: string;
        cards: { creator: { alias: string } }[];
      };
      expect(body.state).toBe("results");
      return body.cards.some((card) => card.creator.alias === on.alias);
    };

    expect(await found()).toBe(false);
    await share(on.creator, on.lineId, { audienceCountry: true });
    expect(await found()).toBe(true);
    await share(on.creator, on.lineId, { audienceCountry: false });
    expect(await found()).toBe(false);
  });

  it("SAD-T6-13 (D110) the audience of a typed line carried over is unchanged by the connection and the consents of another line", async () => {
    const creator = await newCreator();
    const { lineId } = await typedLine(creator, "instagram", true);
    await declareCountry(creator, lineId, "FR", 60);
    await shareLineAudience(migration, lineId);
    const alias = await publish(creator);
    const before = (await seenByBrand(alias)).network("instagram").audience;
    expect(before).toMatchObject({
      mainCountry: "FR",
      mainShareBand: "50_80",
    });

    const youtube = await connect({ creator });
    await migration`
      update profiles.creator_public_networks set listed_at = now()
       where social_account_id = ${youtube.lineId}::uuid`;
    await share(creator, youtube.lineId, {
      audienceCountry: true,
      audienceGender: true,
    });
    const shared = await seenByBrand(alias);
    expect(shared.network("instagram").audience).toEqual(before);
    expect(shared.network("youtube").audience?.mainCountry).toBe(
      SEARCH_COUNTRY,
    );
    expect(shared.creator.mainAudienceCountry).toBe("FR");

    await share(creator, youtube.lineId, {
      audienceCountry: false,
      audienceGender: false,
    });
    const after = await seenByBrand(alias);
    expect(after.network("instagram").audience).toEqual(before);
    expect(after.network("youtube").audience).toBeNull();
  });

  it("SAD-T6-14 (RG-CONF13, Layer I) after the reveal the brand reads the exact shares of the shared dimensions only; nothing before it, nothing once withdrawn", async () => {
    const on = await publishedConnected();
    await share(on.creator, on.lineId, {
      audienceCountry: true,
      audienceAge: true,
    });

    const seen = await scenario(async (tx) => {
      const intro = await introduction(tx, on.creator, { reveal: false });
      const hidden = await asBrand(tx, () =>
        codeIn(
          tx,
          `select * from matching.read_revealed_audience('${intro}'::uuid)`,
        ),
      );
      await acceptAsCreator(tx, on.creator, intro);
      const revealed = await revealedAudience(tx, intro);
      await actAsMember(
        tx,
        "influx_creator",
        { accountId: on.creator.accountId, role: "creator", aal: "aal1" },
        () =>
          tx`select dimension from social.set_own_audience_sharing_consents(
               ${on.lineId}::uuid, false, null::boolean, null::boolean, null::boolean,
               ${LABEL}, ${randomUUID()}::uuid)`,
      );
      return {
        hidden,
        revealed,
        after: await revealedAudience(tx, intro),
      };
    });

    expect(seen.hidden).toBe(INSUFFICIENT_PRIVILEGE);
    expect(exactShares(seen.revealed)).toEqual(
      [
        "age:18_24:4000:official_api",
        "age:25_34:3000:official_api",
        "age:35_44:2000:official_api",
        `country:${SEARCH_COUNTRY}:7000:official_api`,
        "country:FR:2000:official_api",
        "country:BE:1000:official_api",
      ].sort(),
    );
    expect(seen.revealed.every((row) => row.measured_at !== null)).toBe(true);
    expect(JSON.stringify(seen.revealed)).not.toContain(on.creator.email);
    expect(exactShares(seen.after).map((row) => row.split(":")[0])).toEqual([
      "age",
      "age",
      "age",
    ]);
  });

  it("SAD-T6-15 (D72, RG-CONF21) the export holds the connection, the consents and their history, the readings; no token, no ciphertext, no request identifier", async () => {
    const on = await connect();
    await share(on.creator, on.lineId, { audienceCountry: true });
    const [secrets] = await migration<{ access: string; refresh: string }[]>`
      select encode(access_token_ciphertext, 'hex') as access,
             encode(refresh_token_ciphertext, 'hex') as refresh
        from social.oauth_tokens where connection_id = ${on.connectionId}::uuid`;
    const requests = await migration<{ request_id: string }[]>`
      select request_id::text from social.audience_sharing_consent_events
       where social_account_id = ${on.lineId}::uuid`;
    expect(secrets?.access.length).toBeGreaterThan(0);
    expect(requests).toHaveLength(1);

    const content = await scenario(async (tx) => {
      const request = await executeRequest(tx, on.creator, "access");
      const [row] = await tx<{ content: string }[]>`
        select content from privacy.data_exports where request_id = ${request}::uuid`;
      return String(row?.content);
    });
    const social = (
      JSON.parse(content) as {
        data: { creator_profile: { social: Record<string, unknown[]> } };
      }
    ).data.creator_profile.social;
    expect(Object.keys(social).sort()).toEqual([
      "account_snapshots",
      "audience_sharing_consent_events",
      "audience_sharing_consents",
      "audience_snapshots",
      "connection_history",
      "connections",
    ]);
    expect(social.connections).toHaveLength(1);
    expect(social.audience_sharing_consent_events).toHaveLength(1);
    expect(social.audience_snapshots).toHaveLength(3);

    for (const absent of [
      secrets?.access,
      secrets?.refresh,
      requests[0]?.request_id,
      on.connectionId,
      ...on.tokens,
    ]) {
      expect(content).not.toContain(absent);
    }
    expect(content).not.toMatch(
      /"(access_token|refresh_token|request_id|[a-z_]*ciphertext)"/,
    );
  });

  it("SAD-T6-16 (D72, RG-CONF22) the erasure turns the consents false, deletes the readings, pseudonymises and releases the connection, and queues one revocation", async () => {
    const on = await connect();
    await share(on.creator, on.lineId, {
      audienceCountry: true,
      audienceAge: true,
    });

    const after = await scenario(async (tx) => {
      await executeRequest(tx, on.creator, "erasure");
      const [connection] = await tx<Row[]>`
        select status, disconnect_reason, external_account_id, external_handle,
               external_display_name, external_profile_url
          from social.connections where id = ${on.connectionId}::uuid`;
      const [counts] = await tx<Row[]>`
        select (select count(*)::int from social.audience_sharing_consents
                 where account_id = ${on.creator.accountId}::uuid and is_shared_with_brands) as shared,
               (select count(*)::int from social.audience_sharing_consent_events
                 where account_id = ${on.creator.accountId}::uuid and source = 'erasure') as erasures,
               (select count(*)::int from social.audience_demographics_snapshots
                 where connection_id = ${on.connectionId}::uuid) as demographics,
               (select count(*)::int from social.account_snapshots
                 where connection_id = ${on.connectionId}::uuid) as snapshots,
               (select count(*)::int from social.content_items
                 where connection_id = ${on.connectionId}::uuid) as contents,
               (select count(*)::int from social.connections
                 where external_account_id = ${on.channel.id}) as held`;
      const jobs = await tx<{ job_kind: string }[]>`
        select job_kind from social.sync_jobs
         where connection_id = ${on.connectionId}::uuid and status = 'pending'`;
      return { connection, counts, jobs: jobs.map((job) => job.job_kind) };
    });

    expect(after.connection).toEqual({
      status: "disconnected",
      disconnect_reason: "account_erased",
      external_account_id: `deleted:${on.connectionId}`,
      external_handle: null,
      external_display_name: null,
      external_profile_url: null,
    });
    expect(after.counts).toEqual({
      shared: 0,
      erasures: 2,
      demographics: 0,
      snapshots: 0,
      contents: 0,
      held: 0,
    });
    expect(after.jobs).toEqual(["revocation_cleanup"]);
  });

  it("SAD-T6-17 (D72) once erased, a revealed creator's audience is read by no brand and nothing of it stays projected", async () => {
    const on = await publishedConnected();
    await share(on.creator, on.lineId, {
      audienceCountry: true,
      audienceAge: true,
      audienceGender: true,
    });

    const seen = await scenario(async (tx) => {
      const intro = await introduction(tx, on.creator, { reveal: true });
      const before = await revealedAudience(tx, intro);
      await executeRequest(tx, on.creator, "erasure");
      // SADS-2 (0459): every row of the lines, not only those holding an audience
      const [projected] = await tx<{ n: number }[]>`
        select (select count(*) from profiles.creator_public_networks
                 where account_id = ${on.creator.accountId}::uuid)
             + (select count(*) from profiles.creator_public_audience
                 where account_id = ${on.creator.accountId}::uuid) as n`;
      return {
        before: before.length,
        after: await revealedAudience(tx, intro),
        projected: Number(projected?.n),
      };
    });

    expect(seen.before).toBeGreaterThan(0);
    expect(seen.after).toEqual([]);
    expect(seen.projected).toBe(0);
  });

  it("SAD-T6-18 (RG-CONF02) an official badge to refresh serves the figures as official_api_stale, still dated; the shared audience does not move", async () => {
    const on = await publishedConnected();
    await share(on.creator, on.lineId, { audienceCountry: true });

    await migration`
      update verification.badges set state = 'to_refresh'
       where account_id = ${on.creator.accountId}
         and level = 'audience_verified' and evidence_source = 'official_api'`;

    const seen = await seenByBrand(on.alias);
    expect(seen.network("youtube").figuresSource).toBe("official_api_stale");
    expect(seen.network("youtube").figuresMeasuredAt).toMatch(
      /^\d{4}-\d{2}-\d{2}$/,
    );
    expect(seen.creator.mainAudienceCountry).toBe(SEARCH_COUNTRY);
  });

  it("SAD-T6-19 (SADS-3, RG-CONF13; 0459) a sync committed beside a withdrawal waits for it behind the lock of the line, then reads the consent withdrawn: the country never comes back", async () => {
    const on = await publishedConnected();
    await share(on.creator, on.lineId, { audienceCountry: true });
    const [line] = await migration<{ country: string | null }[]>`
      select main_audience_country as country from profiles.creator_public_networks
       where social_account_id = ${on.lineId}::uuid`;
    expect(line?.country).toBe(SEARCH_COUNTRY);

    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let withdrawn!: (pid: number) => void;
    const posed = new Promise<number>((resolve) => {
      withdrawn = resolve;
    });
    // the withdrawal: written, its line refreshed, not committed until the sync waits
    const withdrawal = racers[0].begin(async (tx) => {
      await actAsMember(
        tx,
        "influx_creator",
        { accountId: on.creator.accountId, role: "creator", aal: "aal1" },
        () =>
          tx`
            select dimension from social.set_own_audience_sharing_consents(
              ${on.lineId}::uuid, false, null::boolean, null::boolean, null::boolean, ${LABEL},
              ${randomUUID()}::uuid)`,
      );
      withdrawn(await backendPid(tx));
      await gate;
    });
    const holderPid = await posed;
    // the sync: a new country reading of the line (0417 writes it so), its statement trigger refreshes
    const sync = racers[1].begin(
      (tx) => tx`
        insert into social.audience_demographics_snapshots
          (connection_id, account_id, social_account_id, network_code, provenance, collected_at,
           window_start_date, window_end_date, dimension, availability, distribution,
           retention_expires_at)
        values (${on.connectionId}::uuid, ${on.creator.accountId}::uuid, ${on.lineId}::uuid,
                'youtube', 'official_api_data', now(), current_date - 28, current_date - 1,
                'country', 'available',
                ${JSON.stringify([{ code: SEARCH_COUNTRY, shareBp: 9000 }])}::text::jsonb,
                now() + interval '30 days')`,
    );
    const waiting = await lockWaitersBehind(migration, holderPid, 1);
    release();
    await withdrawal;
    await sync;

    expect(waiting).toBe(1);
    const [after] = await migration<
      { country: string | null; band: string | null }[]
    >`
      select main_audience_country as country, main_audience_share_band as band
        from profiles.creator_public_networks
       where social_account_id = ${on.lineId}::uuid`;
    expect(after).toEqual({ country: null, band: null });
    const seen = await seenByBrand(on.alias);
    expect(seen.creator.mainAudienceCountry).toBeNull();
  });
});
