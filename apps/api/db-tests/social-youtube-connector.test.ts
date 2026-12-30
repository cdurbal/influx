// End-to-end integration tests of the REAL YouTube connector (createYouTubeProvider) against real
// Postgres + buildServer + TokenCipher + loopback social-api-double (SAC-08, SAC-T7;
// docs/mvp/jalons/sac/annexe.md § Tests, sac/modele.md, D61, D115, AL66, AL68, T1 C-2).
// Zero external network call (16 RG148): every Google call hits 127.0.0.1 through the provider's own
// bounded fetch, restricted to the double origin by `apiBaseUrl`.
// Unlike social-oauth-and-sync.test.ts (SAB-08, hand-written loopback provider), nothing about the
// provider is re-implemented here: OAuth, Data API, Analytics API and demographics are the shipped code.
import type {
  OAuthCompleteResponse,
  OAuthStartResponse,
} from "@influx/contracts/social";
import {
  inRolledBackTransaction,
  localRoleUrl,
  type LoginRole,
} from "@influx/test-kit/db";
import { valuesFoundIn } from "@influx/test-kit/logs";
import {
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
  SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
  startSocialApiDouble,
  YOUTUBE_SCOPE_ANALYTICS_READONLY,
  YOUTUBE_SCOPE_READONLY,
  type SeedSocialChannelInput,
  type SeedSocialChannelResult,
  type SeedSocialVideoInput,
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
import type { SocialProvider } from "../src/domains/social/contracts.ts";
import type { ClaimedLine } from "../src/domains/leads/repository.ts";
import { readVerifiedBadgeOf } from "../src/domains/leads/queue.ts";
import { createYouTubeProvider } from "../src/domains/social/providers/youtube/index.ts";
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
  type TokenCipher,
} from "../src/platform/token-cipher.ts";
import { buildServer, type ApiServer } from "../src/server.ts";
import { captureLogs, testApiConfig, WEB_SECRET } from "../tests/helpers.ts";
import {
  actAsMember,
  localSuperuser,
  migrationRole,
  testDataSet,
} from "./support.ts";

const TEST_KEY_V1 = Buffer.alloc(32, 0x5b).toString("base64");
const WORKER_ID = "sac08-db-worker";
const DAY_MS = 86_400_000;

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

function isoDaysAgo(days: number, baseMs: number = Date.now()): string {
  return new Date(baseMs - days * DAY_MS).toISOString();
}

/** The REAL connector, pointed at the double (live mode, the double's own client credentials). */
function createRealProvider(nowMs: () => number): SocialProvider {
  return createYouTubeProvider(
    {
      mode: "live",
      oauthClientId: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_ID,
      oauthClientSecret: SOCIAL_API_DOUBLE_DEFAULT_CLIENT_SECRET,
      apiBaseUrl: apiDouble.baseUrl,
    },
    { now: nowMs },
  );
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
  const email = `sac08-${role}-${accountId}@example.test`;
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
  const registry = createSocialProviderRegistry({
    modes: { youtube: "live" },
    providers: [createRealProvider(nowMs)],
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

type WorkerHarness = {
  readonly syncWorker: SocialSyncWorker;
  readonly retentionWorker: SocialRetentionWorker;
  /** Everything the worker logged, as one string (AL66 assertions, secret scans). */
  readonly logText: () => string;
};

function buildWorkerHarness(
  nowMs: () => number = () => Date.now(),
): WorkerHarness {
  const logs = captureLogs();
  logCaptures.push(() => logs.text());
  const logger = createLogger(
    { service: "worker", environment: "development", version: "test" },
    logs.destination,
  );
  const registry = createSocialProviderRegistry({
    modes: { youtube: "live" },
    providers: [createRealProvider(nowMs)],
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
  return { syncWorker, retentionWorker, logText: () => logs.text() };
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

async function apiCall(
  server: ApiServer,
  method: "GET" | "POST" | "DELETE",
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

/** Start then complete the OAuth flow; returns the response and the URL handed to the browser. */
async function connectCreatorViaOAuth(
  server: ApiServer,
  creator: TestMember,
): Promise<{
  readonly completed: OAuthCompleteResponse;
  readonly authorizationUrl: string;
}> {
  const startRes = await apiCall(
    server,
    "POST",
    "/v1/me/social/connections/youtube/oauth/start",
    { session: creator.session, body: { returnContext: "networks_hub" } },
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
    { session: creator.session, oauthCookie, body: { code, state } },
  );
  expect(completeRes.statusCode, completeRes.body).toBe(200);
  return {
    completed: completeRes.json() as OAuthCompleteResponse,
    authorizationUrl: startBody.authorizationUrl,
  };
}

/** Two recent public uploads (one long, one short): the minimum an Analytics report needs. */
function standardVideos(prefix: string): SeedSocialVideoInput[] {
  return [
    {
      id: `${prefix}_vod`,
      duration: "PT12M30S",
      publishedAt: isoDaysAgo(20),
      viewCount: 31_000,
      likeCount: 1_900,
      commentCount: 84,
      creatorContentType: "VIDEO_ON_DEMAND",
    },
    {
      id: `${prefix}_short`,
      duration: "PT45S",
      publishedAt: isoDaysAgo(10),
      viewCount: 14_000,
      likeCount: 720,
      commentCount: 21,
      creatorContentType: "SHORTS",
    },
  ];
}

function channelWith(
  channelId: string,
  overrides: SeedSocialChannelInput = {},
): SeedSocialChannelInput {
  return {
    channelId,
    customUrl: `@${channelId.toLowerCase()}`,
    title: `Channel ${channelId}`,
    subscriberCount: 48_500,
    viewCount: 920_000,
    videoCount: 2,
    videos: standardVideos(channelId.toLowerCase()),
    ...overrides,
  };
}

type Onboarded = {
  readonly server: ApiServer;
  readonly harness: WorkerHarness;
  readonly creator: TestMember;
  readonly seeded: SeedSocialChannelResult;
  readonly connId: string;
  readonly socialAccountId: string;
  readonly authorizationUrl: string;
};

/** Seed a channel, connect a fresh creator through the real OAuth routes; sync only on request. */
async function onboard(
  channel: SeedSocialChannelInput,
  options: { sync?: boolean; creator?: TestMember } = {},
): Promise<Onboarded> {
  const server = buildTestApp();
  const harness = buildWorkerHarness();
  const creator = options.creator ?? (await createTestMember("creator"));
  const seeded = apiDouble.seedChannel(channel);
  trackSecret(seeded.accessToken);
  trackSecret(seeded.refreshToken);
  trackSecret(channel.customUrl);
  const { completed, authorizationUrl } = await connectCreatorViaOAuth(
    server,
    creator,
  );
  const connId = completed.connection?.id ?? "";
  const socialAccountId = completed.connection?.socialAccountId ?? "";
  expect(connId).not.toBe("");
  touchedBucketKeys.add(quotaBucketKeyFor("youtube", Date.now()));
  if (options.sync !== false) {
    const claimed = await harness.syncWorker.turn(new AbortController().signal);
    expect(claimed).toBe(1);
  }
  return {
    server,
    harness,
    creator,
    seeded,
    connId,
    socialAccountId,
    authorizationUrl,
  };
}

type BadgeRow = {
  id: string;
  level: string;
  evidence_source: string;
  state: string;
  request_id: string | null;
  granted_by_account_id: string | null;
  observed_followers: number | null;
  observed_posts_last_30_days: number | null;
  observed_avg_comments: number | null;
  observed_period_days: number | null;
  observed_platform_account_ref: string | null;
  observed_handle_at_decision: string | null;
  expires_at: string | null;
  findings_erased: boolean;
  expires_matches_snapshot: boolean | null;
};

async function badgesOf(accountId: string): Promise<BadgeRow[]> {
  return migration<BadgeRow[]>`
    select b.id::text as id, b.level::text as level, b.evidence_source, b.state::text as state,
           b.request_id::text as request_id, b.granted_by_account_id::text as granted_by_account_id,
           b.observed_followers::int as observed_followers,
           b.observed_posts_last_30_days,
           b.observed_avg_comments::int as observed_avg_comments,
           (b.observed_period_end - b.observed_period_start)::int as observed_period_days,
           b.observed_platform_account_ref, b.observed_handle_at_decision,
           b.expires_at::text as expires_at,
           (b.findings_erased_at is not null) as findings_erased,
           (b.expires_at = (select s.retention_expires_at from social.account_snapshots s
                             where s.social_account_id = b.social_account_id
                             order by s.collected_at desc, s.id desc limit 1))
             as expires_matches_snapshot
      from verification.badges b
     where b.account_id = ${accountId}::uuid
     order by b.level::text, b.granted_at`;
}

async function auditEventsOf(
  eventType: string,
  subjectId: string,
): Promise<{ payload: Record<string, unknown> }[]> {
  return migration<{ payload: Record<string, unknown> }[]>`
    select payload from audit.audit_events
     where event_type = ${eventType} and subject_id = ${subjectId}::uuid
     order by seq`;
}

/** The audience country of SAC-T7-21: every search of the case filters F6 on it (the case sets the others aside). */
const SEARCH_COUNTRY = "IS";

type SearchTx = postgres.TransactionSql;

/** A creator account in the search country, storefront published and searchable, its line listed (as creator-search-door does). */
async function publishCreatorStorefront(
  tx: SearchTx,
  accountId: string,
  lineId: string,
): Promise<string> {
  await tx`
    update profiles.creator_social_accounts
       set followers_count = 47312, posts_last_30_days = 12, avg_comments_per_post = 30,
           figures_measured_at = now()
     where id = ${lineId}::uuid`;
  await tx`
    update profiles.creator_public_networks set listed_at = now()
     where social_account_id = ${lineId}::uuid`;
  await tx`
    insert into profiles.creator_publication_languages (account_id, slot, language_code)
    values (${accountId}::uuid, 1, 'fr')`;
  await tx`
    insert into profiles.creator_formats (account_id, format_code)
    values (${accountId}::uuid, 'instagram_reel')`;
  const [row] = await tx<{ alias: string }[]>`
    update profiles.creator_public_profiles
       set status = 'published', published_at = now() - interval '40 days',
           is_searchable = true, primary_topic_code = 'pets',
           main_audience_country = ${SEARCH_COUNTRY}, main_audience_share_band = 'ge_80'
     where account_id = ${accountId}::uuid
     returning alias`;
  if (row === undefined) throw new Error("no storefront");
  return row.alias;
}

/** A plain Instagram creator, filler so that the search reaches its k-anonymity threshold (5). */
async function fillerCreator(tx: SearchTx): Promise<void> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`sac21-filler-${id}@example.test`}, now(), 'FR', 'fr',
            'SAC21 Filler', true, now(), 'individual')`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, 'creator')`;
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${id}, profiles.new_creator_alias(), 'FR')`;
  const [line] = await tx<{ id: string }[]>`
    insert into profiles.creator_social_accounts
      (account_id, network_code, is_primary, handle, followers_count, posts_last_30_days,
       avg_comments_per_post, figures_measured_at)
    values (${id}, 'instagram', true, ${`sac21_${id.slice(0, 8)}`}, 47312, 12, 30, now())
    returning id::text`;
  await publishCreatorStorefront(tx, id, line?.id ?? "");
}

/** A brand whose profile is published (10 RG1), as creator-search-door builds it. */
async function publishedBrand(tx: SearchTx): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language, display_name,
       is_adult_attested, adult_attested_at, declared_status)
    values (${id}, ${randomUUID()}, ${`sac21-brand-${id}@example.test`}, now(), 'FR', 'fr',
            'SAC21 Brand', true, now(), 'business')`;
  await tx`insert into identity.account_roles (account_id, role) values (${id}, 'advertiser')`;
  await tx`
    insert into profiles.advertiser_profiles
      (account_id, legal_name, primary_sector_code, company_size_band, website_domain, presentation,
       exclusivity_band, collaboration_rhythm, offers_non_monetary, contact_role)
    values (${id}, 'SAC21 Brand', 'sports_leisure', '11_50',
            ${`sac21-${id.slice(0, 8)}.example`},
            'A brand of the SAC21 tests, which writes its own words.', 'le_3m', 'recurring', true,
            'partnerships_influence')`;
  await tx`
    update profiles.advertiser_profiles set status = 'published'::profiles.advertiser_profile_status
     where account_id = ${id}::uuid`;
  return id;
}

/** `lead.updated` lines of the outbox naming this account, whatever their status. */
async function leadUpdatedCountOf(accountId: string): Promise<number> {
  const [row] = await migration<{ n: number }[]>`
    select count(*)::int as n from leads.outbox_events
     where event_type = 'lead.updated'
       and (subject_key = ${`account:${accountId}`} or payload ->> 'account_id' = ${accountId})`;
  return row?.n ?? -1;
}

async function jobOf(
  connId: string,
  kind: string,
): Promise<
  | {
      status: string;
      attempts: number;
      error_code: string | null;
      quota_units_spent: number;
    }
  | undefined
> {
  const [row] = await migration<
    {
      status: string;
      attempts: number;
      error_code: string | null;
      quota_units_spent: number;
    }[]
  >`
    select status, attempts, error_code, quota_units_spent
      from social.sync_jobs
     where connection_id = ${connId}::uuid and job_kind = ${kind}
     order by created_at desc limit 1`;
  return row;
}

async function connectionStatusOf(connId: string): Promise<string | undefined> {
  const [row] = await migration<{ status: string }[]>`
    select status from social.connections where id = ${connId}::uuid`;
  return row?.status;
}

function countRequests(
  match: (r: { method: string; pathname: string; rawBody: string }) => boolean,
): number {
  return apiDouble.requests().filter(match).length;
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
    { worker: localConnection("influx_worker_login") },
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
  await migration`
    update social.providers set is_enabled = true where network_code = 'youtube'`;
});

afterAll(async () => {
  await apiDouble.close();
  await closeDatabase(database);
  await closeDatabase(workerDatabase);
});

describe("SAC-08: real YouTube connector, OAuth to purge, against Postgres and the social-api-double", () => {
  it("SAC-T7-01: builds the Google authorization URL with the closed parameters, then runs a complete initial_sync (provenance, rounding flag, reach/impressions/saves NULL, quota units, no search call)", async () => {
    const provider = createRealProvider(() => Date.now());
    expect(provider.capabilities.maxRetentionDaysWithoutRefresh).toBe(30);
    expect(provider.capabilities.revocationPurgeSlaHours).toBe(24);

    const server = buildTestApp();
    const harness = buildWorkerHarness();
    const creator = await createTestMember("creator");
    const seeded = apiDouble.seedChannel(channelWith("UC_SAC08_FULL"));
    trackSecret(seeded.accessToken);
    trackSecret(seeded.refreshToken);
    const { completed, authorizationUrl } = await connectCreatorViaOAuth(
      server,
      creator,
    );
    const connId = completed.connection?.id ?? "";
    expect(completed.outcome).toBe("connected");
    expect(completed.connection?.externalAccountId).toBe("UC_SAC08_FULL");

    const url = new URL(authorizationUrl);
    expect(url.origin).toBe(apiDouble.baseUrl);
    expect(url.pathname).toBe("/o/oauth2/v2/auth");
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.searchParams.get("prompt")).toBe("consent select_account");
    expect(url.searchParams.get("include_granted_scopes")).toBe("false");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect((url.searchParams.get("scope") ?? "").split(" ").sort()).toEqual(
      [YOUTUBE_SCOPE_ANALYTICS_READONLY, YOUTUBE_SCOPE_READONLY].sort(),
    );

    touchedBucketKeys.add(quotaBucketKeyFor("youtube", Date.now()));
    const unitsBefore = apiDouble.state().quotaUnitsUsed;
    const requestsBefore = apiDouble.requests().length;
    expect(await harness.syncWorker.turn(new AbortController().signal)).toBe(1);
    const unitsDelta = apiDouble.state().quotaUnitsUsed - unitsBefore;

    const job = await jobOf(connId, "initial_sync");
    expect(job?.status).toBe("succeeded");
    expect(unitsDelta).toBeGreaterThan(0);
    expect(job?.quota_units_spent).toBe(unitsDelta);

    // Quota 1/unit: the sync never calls the 100-unit `search` endpoint (06 §3).
    const syncRequests = apiDouble.requests().slice(requestsBefore);
    expect(
      syncRequests.filter((r) => r.pathname.startsWith("/youtube/v3/search")),
    ).toHaveLength(0);

    const [snapshot] = await migration<
      {
        provenance: string;
        followers_count: number | null;
        followers_availability: string;
        followers_is_rounded: boolean;
        period_reach: number | null;
        period_impressions: number | null;
        period_saves: number | null;
        metric_availability: Record<string, string>;
        retention_days: number;
      }[]
    >`
      select provenance, followers_count::int as followers_count, followers_availability,
             followers_is_rounded, period_reach::int as period_reach,
             period_impressions::int as period_impressions, period_saves::int as period_saves,
             metric_availability,
             round(extract(epoch from (retention_expires_at - collected_at)) / 86400)::int as retention_days
        from social.account_snapshots
       where connection_id = ${connId}::uuid`;
    expect(snapshot).toMatchObject({
      provenance: "official_api_analytics",
      followers_count: 48_500,
      followers_availability: "available",
      followers_is_rounded: true,
      period_reach: null,
      period_impressions: null,
      period_saves: null,
      retention_days: 30,
    });
    expect(snapshot?.metric_availability).toMatchObject({
      followers_count: "available",
      reach: "unavailable_by_api",
      impressions: "unavailable_by_api",
      saves: "unavailable_by_api",
    });

    // Per-content counters: reach, impressions and saves are never invented as 0.
    const contentMetrics = await migration<
      {
        reach: number | null;
        impressions: number | null;
        saves: number | null;
      }[]
    >`
      select m.reach::int as reach, m.impressions::int as impressions, m.saves::int as saves
        from social.content_metric_snapshots m
        join social.content_items i on i.id = m.content_item_id
       where i.connection_id = ${connId}::uuid`;
    expect(contentMetrics.length).toBeGreaterThanOrEqual(2);
    for (const row of contentMetrics) {
      expect(row).toEqual({ reach: null, impressions: null, saves: null });
    }
  });

  it("SAC-T7-02: classifies VOD, Shorts and Live natively, and keeps private and unlisted videos out of scoring", async () => {
    const on = await onboard(
      channelWith("UC_SAC08_FORMATS", {
        videoCount: 5,
        videos: [
          {
            id: "fmt_vod",
            duration: "PT14M00S",
            publishedAt: isoDaysAgo(9),
            creatorContentType: "VIDEO_ON_DEMAND",
          },
          {
            id: "fmt_short",
            duration: "PT50S",
            publishedAt: isoDaysAgo(8),
            creatorContentType: "SHORTS",
          },
          {
            id: "fmt_live",
            duration: "PT1H05M00S",
            publishedAt: isoDaysAgo(7),
            creatorContentType: "LIVE_STREAM",
            liveStreamingDetails: {
              actualStartTime: isoDaysAgo(7.1),
              actualEndTime: isoDaysAgo(7),
            },
          },
          {
            id: "fmt_private",
            duration: "PT10M00S",
            publishedAt: isoDaysAgo(6),
            privacyStatus: "private",
          },
          {
            id: "fmt_unlisted",
            duration: "PT10M00S",
            publishedAt: isoDaysAgo(5),
            privacyStatus: "unlisted",
          },
        ],
      }),
    );

    const rows = await migration<
      {
        external_content_id: string;
        content_format: string;
        format_detection_method: string;
        is_live_origin: boolean;
        is_public: boolean;
        is_excluded_from_scoring: boolean;
      }[]
    >`
      select external_content_id, content_format, format_detection_method, is_live_origin,
             is_public, is_excluded_from_scoring
        from social.content_items
       where connection_id = ${on.connId}::uuid`;
    const byId = new Map(rows.map((r) => [r.external_content_id, r]));

    expect(byId.get("fmt_vod")).toMatchObject({
      content_format: "long_video",
      format_detection_method: "api_native",
      is_live_origin: false,
      is_public: true,
      is_excluded_from_scoring: false,
    });
    expect(byId.get("fmt_short")).toMatchObject({
      content_format: "short_video",
      format_detection_method: "api_native",
      is_public: true,
      is_excluded_from_scoring: false,
    });
    expect(byId.get("fmt_live")).toMatchObject({
      content_format: "live",
      format_detection_method: "api_native",
      is_live_origin: true,
      is_public: true,
      is_excluded_from_scoring: false,
    });
    for (const hidden of ["fmt_private", "fmt_unlisted"]) {
      expect(byId.get(hidden), hidden).toMatchObject({
        is_public: false,
        is_excluded_from_scoring: true,
      });
    }
  });

  it("SAC-T7-03: a grant without the Analytics scope gives partial_scopes, duration heuristic and permission_denied Analytics families", async () => {
    const on = await onboard(
      channelWith("UC_SAC08_PARTIAL", {
        grantedScopes: [YOUTUBE_SCOPE_READONLY],
      }),
    );

    expect(await connectionStatusOf(on.connId)).toBe("partial_scopes");
    const job = await jobOf(on.connId, "initial_sync");
    expect(["succeeded", "partial"]).toContain(job?.status);

    const [snapshot] = await migration<
      {
        provenance: string;
        is_instantaneous: boolean;
        followers_count: number | null;
        metric_availability: Record<string, string>;
      }[]
    >`
      select provenance, is_instantaneous, followers_count::int as followers_count,
             metric_availability
        from social.account_snapshots
       where connection_id = ${on.connId}::uuid`;
    expect(snapshot).toMatchObject({
      provenance: "official_api_data",
      is_instantaneous: true,
      followers_count: 48_500,
    });
    expect(snapshot?.metric_availability.views_period).toBe(
      "permission_denied",
    );
    expect(snapshot?.metric_availability.format_split).toBe(
      "permission_denied",
    );

    const methods = await migration<{ format_detection_method: string }[]>`
      select distinct format_detection_method from social.content_items
       where connection_id = ${on.connId}::uuid`;
    expect(methods.map((m) => m.format_detection_method)).toEqual([
      "duration_heuristic",
    ]);

    // partial_scopes keeps the account recognised: the official account badge is still granted.
    const badges = await badgesOf(on.creator.accountId);
    expect(
      badges.some(
        (b) =>
          b.level === "account_verified" &&
          b.evidence_source === "oauth_official" &&
          b.state === "active",
      ),
    ).toBe(true);
  });

  it("SAC-T7-04: hidden subscribers stay NULL (never 0), comments disabled stay NULL (never 0), and no audience badge is granted without a follower count", async () => {
    const on = await onboard(
      channelWith("UC_SAC08_HIDDEN", {
        hiddenSubscriberCount: true,
        videoCount: 2,
        videos: [
          {
            id: "hid_open",
            duration: "PT9M00S",
            publishedAt: isoDaysAgo(4),
            viewCount: 5_000,
            likeCount: 300,
            commentCount: 42,
          },
          {
            id: "hid_nocomments",
            duration: "PT9M00S",
            publishedAt: isoDaysAgo(3),
            viewCount: 4_000,
            likeCount: 200,
            commentsDisabled: true,
          },
        ],
      }),
    );

    const [snapshot] = await migration<
      {
        followers_count: number | null;
        followers_availability: string;
        followers_is_rounded: boolean;
        metric_availability: Record<string, string>;
      }[]
    >`
      select followers_count, followers_availability, followers_is_rounded, metric_availability
        from social.account_snapshots
       where connection_id = ${on.connId}::uuid`;
    expect(snapshot).toMatchObject({
      followers_count: null,
      followers_availability: "hidden_by_owner",
      followers_is_rounded: false,
    });
    expect(snapshot?.metric_availability.followers_count).toBe(
      "hidden_by_owner",
    );

    const comments = await migration<
      {
        external_content_id: string;
        comments: number | null;
        availability: string | null;
      }[]
    >`
      select i.external_content_id, m.comments::int as comments,
             m.metric_availability ->> 'comments' as availability
        from social.content_metric_snapshots m
        join social.content_items i on i.id = m.content_item_id
       where i.connection_id = ${on.connId}::uuid`;
    const byId = new Map(comments.map((c) => [c.external_content_id, c]));
    expect(byId.get("hid_open")?.comments).toBe(42);
    expect(byId.get("hid_nocomments")).toEqual({
      external_content_id: "hid_nocomments",
      comments: null,
      availability: "hidden_by_owner",
    });

    const badges = await badgesOf(on.creator.accountId);
    expect(badges.filter((b) => b.level === "audience_verified")).toEqual([]);
  });

  it("SAC-T7-05: stores adult demographics only (age13-17 absent from the database, 45 and over aggregated)", async () => {
    const on = await onboard(
      channelWith("UC_SAC08_DEMO", {
        analytics: {
          country: [
            { country: "FR", views: 36_000 },
            { country: "BE", views: 9_000 },
          ],
          ageGender: [
            { ageGroup: "age13-17", gender: "female", viewerPercentage: 8.5 },
            { ageGroup: "age18-24", gender: "female", viewerPercentage: 12 },
            { ageGroup: "age25-34", gender: "male", viewerPercentage: 40 },
            { ageGroup: "age45-54", gender: "female", viewerPercentage: 10 },
            { ageGroup: "age55-64", gender: "male", viewerPercentage: 5 },
            { ageGroup: "age65-", gender: "male", viewerPercentage: 2 },
          ],
        },
      }),
    );

    const rows = await migration<
      {
        dimension: string;
        availability: string;
        distribution: { code: string }[];
      }[]
    >`
      select dimension, availability, distribution
        from social.audience_demographics_snapshots
       where connection_id = ${on.connId}::uuid`;
    const byDimension = new Map(rows.map((r) => [r.dimension, r]));

    const country = byDimension.get("country");
    expect(country?.availability).toBe("available");
    expect((country?.distribution ?? []).map((d) => d.code).sort()).toEqual([
      "BE",
      "FR",
    ]);

    const age = byDimension.get("age");
    expect(age?.availability).toBe("available");
    const ageCodes = (age?.distribution ?? []).map((d) => d.code);
    expect(ageCodes).toEqual(
      expect.arrayContaining(["18_24", "25_34", "45_plus"]),
    );
    expect(ageCodes.filter((c) => c === "45_plus")).toHaveLength(1);
    expect(ageCodes.some((c) => /13/.test(c))).toBe(false);

    // The minor band is nowhere in the raw rows of the connection (D15).
    const [minors] = await migration<{ n: number }[]>`
      select count(*)::int as n from social.audience_demographics_snapshots
       where connection_id = ${on.connId}::uuid
         and distribution::text ~ '(13_17|13-17)'`;
    expect(minors?.n).toBe(0);
  });

  it("SAC-T7-06: thresholded demographics are stored restricted_by_threshold with an empty distribution", async () => {
    const on = await onboard(
      channelWith("UC_SAC08_THRESHOLD", {
        analytics: {
          country: [{ country: "FR", views: 120 }],
          countryThresholded: true,
          ageGender: [
            { ageGroup: "age25-34", gender: "female", viewerPercentage: 100 },
          ],
          ageGenderThresholded: true,
        },
      }),
    );

    const rows = await migration<
      { dimension: string; availability: string; distribution: unknown[] }[]
    >`
      select dimension, availability, distribution
        from social.audience_demographics_snapshots
       where connection_id = ${on.connId}::uuid`;
    const byDimension = new Map(rows.map((r) => [r.dimension, r]));
    for (const dimension of ["country", "age"]) {
      expect(byDimension.get(dimension), dimension).toEqual({
        dimension,
        availability: "restricted_by_threshold",
        distribution: [],
      });
    }
  });

  it("SAC-T7-07: D115 grants the official account badge (oauth_official, no request, no agent, no expiry) and gives the advertiser role no access to the social tables", async () => {
    const on = await onboard(channelWith("UC_SAC08_BADGE"));

    const badges = await badgesOf(on.creator.accountId);
    const account = badges.filter((b) => b.level === "account_verified");
    expect(account).toHaveLength(1);
    expect(account[0]).toMatchObject({
      evidence_source: "oauth_official",
      state: "active",
      request_id: null,
      granted_by_account_id: null,
      expires_at: null,
      observed_platform_account_ref: "UC_SAC08_BADGE",
    });

    const granted = await auditEventsOf(
      "verification.official_granted",
      account[0]?.id ?? randomUUID(),
    );
    expect(granted).toHaveLength(1);
    expect(granted[0]?.payload).toEqual({
      level: "account_verified",
      network_code: "youtube",
    });

    const [privileges] = await migration<
      { snapshots: boolean; tokens: boolean; content: boolean }[]
    >`
      select has_table_privilege('influx_advertiser', 'social.account_snapshots', 'select') as snapshots,
             has_table_privilege('influx_advertiser', 'social.oauth_tokens', 'select') as tokens,
             has_table_privilege('influx_advertiser', 'social.content_items', 'select') as content`;
    expect(privileges).toEqual({
      snapshots: false,
      tokens: false,
      content: false,
    });
  });

  it("SAC-T7-08: D61 projects the sync on the official audience badge (observed figures from the snapshot, expiry = snapshot retention, period J-30..J)", async () => {
    const on = await onboard(
      channelWith("UC_SAC08_D61", {
        videoCount: 6,
        videos: [
          // public, inside 30 days
          {
            id: "d61_a",
            duration: "PT10M00S",
            publishedAt: isoDaysAgo(5),
            commentCount: 40,
          },
          {
            id: "d61_b",
            duration: "PT10M00S",
            publishedAt: isoDaysAgo(12),
            commentCount: 20,
          },
          {
            id: "d61_c",
            duration: "PT10M00S",
            publishedAt: isoDaysAgo(25),
            commentCount: 60,
          },
          // public, inside 30 days, comments disabled: counted as a post, left out of the mean
          {
            id: "d61_f",
            duration: "PT10M00S",
            publishedAt: isoDaysAgo(8),
            commentsDisabled: true,
          },
          // public, older than 30 days: in the mean of the last 12, not in the posts
          {
            id: "d61_d",
            duration: "PT10M00S",
            publishedAt: isoDaysAgo(45),
            commentCount: 100,
          },
          // private, recent: never counted
          {
            id: "d61_e",
            duration: "PT10M00S",
            publishedAt: isoDaysAgo(3),
            privacyStatus: "private",
            commentCount: 999,
          },
        ],
      }),
    );

    const [snapshot] = await migration<
      {
        posts_last_30_days: number | null;
        avg_comments_last_12: number | null;
      }[]
    >`
      select posts_last_30_days, avg_comments_last_12
        from social.account_snapshots
       where connection_id = ${on.connId}::uuid`;
    expect(snapshot).toEqual({
      posts_last_30_days: 4,
      avg_comments_last_12: 55,
    });

    const badges = await badgesOf(on.creator.accountId);
    const audience = badges.filter((b) => b.level === "audience_verified");
    expect(audience).toHaveLength(1);
    expect(audience[0]).toMatchObject({
      evidence_source: "official_api",
      state: "active",
      request_id: null,
      granted_by_account_id: null,
      observed_followers: 48_500,
      observed_posts_last_30_days: 4,
      observed_avg_comments: 55,
      observed_period_days: 30,
      observed_platform_account_ref: "UC_SAC08_D61",
      expires_matches_snapshot: true,
    });
    expect(
      (
        await auditEventsOf(
          "verification.official_granted",
          audience[0]?.id ?? randomUUID(),
        )
      ).map((e) => e.payload),
    ).toEqual([{ level: "audience_verified", network_code: "youtube" }]);
  });

  it("SAC-T7-21: the official badges stay invisible to the brand search and Brevo, only their provenance reaches the card and the public network row (declared after the disconnection), and raise no lead.updated at grant or at expiry", async () => {
    const creator = await createTestMember("creator");
    const leadsBefore = await leadUpdatedCountOf(creator.accountId);
    const on = await onboard(channelWith("UC_SAC21_HIDDEN"), { creator });

    // the projection of SAC-T7-08: the official account and audience badges both hold
    const granted = await badgesOf(creator.accountId);
    expect(
      granted
        .map((b) => [b.level, b.evidence_source, b.state])
        .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    ).toEqual([
      ["account_verified", "oauth_official", "active"],
      ["audience_verified", "official_api", "active"],
    ]);
    expect(await leadUpdatedCountOf(creator.accountId)).toBe(leadsBefore);

    // the brand's search and the public network row, in a transaction that is always rolled back
    const seen = await inRolledBackTransaction(localSuperuser(), async (tx) => {
      await tx`
        update profiles.creator_public_profiles set is_searchable = false
         where main_audience_country = ${SEARCH_COUNTRY} and is_searchable`;
      await tx`
        update search.search_settings set value = 'true'::jsonb
         where key = 'is_open_to_advertisers'`;
      for (let index = 0; index < 5; index += 1) {
        await fillerCreator(tx);
      }
      const alias = await publishCreatorStorefront(
        tx,
        creator.accountId,
        on.socialAccountId,
      );
      const brand = await publishedBrand(tx);
      const answer = await actAsMember(
        tx,
        "influx_advertiser",
        { accountId: brand, role: "advertiser", aal: "aal1" },
        async () => {
          const rows = await tx.unsafe<{ answer: unknown }[]>(
            "select search.search_creators($1::text::jsonb, $2::text, $3::integer, $4::uuid) as answer",
            [
              JSON.stringify({ F6: { country: SEARCH_COUNTRY } }),
              "default",
              1,
              null,
            ] as postgres.ParameterOrJSON<never>[],
          );
          return rows[0]?.answer as {
            state: string;
            cards?: {
              creator: {
                alias: string;
                lines: {
                  badges?: unknown[];
                  figuresSource?: string;
                  figuresMeasuredAt?: string | null;
                }[];
              };
            }[];
          };
        },
      );
      await tx`select profiles.refresh_creator_public_network(${on.socialAccountId}::uuid)`;
      const [network] = await tx<{ figures_source: string }[]>`
        select figures_source from profiles.creator_public_networks
         where social_account_id = ${on.socialAccountId}::uuid`;
      return { alias, answer, network };
    });
    expect(seen.answer.state).toBe("results");
    const card = seen.answer.cards?.find(
      (found) => found.creator.alias === seen.alias,
    );
    expect(card).toBeDefined();
    expect(card?.creator.lines).toHaveLength(1);
    expect(
      (card?.creator.lines ?? []).map((line) => line.badges ?? null),
    ).toEqual([[]]);
    // SAD 03 (sad/modele.md §5, EC-SAD-01-3): the provenance of the figures reaches Layer A, dated;
    // the badge itself, the channel and anything else official do not
    expect(
      (card?.creator.lines ?? []).map((line) => [
        line.figuresSource,
        typeof line.figuresMeasuredAt,
      ]),
    ).toEqual([["official_api", "string"]]);
    const serialized = JSON.stringify(card, (key, value: unknown) =>
      key === "figuresSource" ? undefined : value,
    ).toLowerCase();
    expect(serialized).not.toContain("official");
    expect(serialized).not.toContain("uc_sac21");
    expect(seen.network).toEqual({ figures_source: "official_api" });

    // Brevo's read of the badge level: the official badges are not seen (no manual one is held)
    const event = randomUUID();
    const [line] = await migration<{ id: string }[]>`
      insert into leads.outbox_events
        (event_id, event_type, destination, subject_key, priority, payload, idempotency_key)
      values (${event}, 'lead.updated', 'brevo_contact', ${`account:${creator.accountId}`}, 100,
              ${JSON.stringify({ event_id: event, account_id: creator.accountId })}::text::jsonb,
              ${`lead.updated:${event}`})
      returning id::text as id`;
    const lineId = line?.id ?? "";
    try {
      await migration`
        update leads.outbox_events
           set status = 'processing', locked_by = 'sac21-verif-reader', locked_at = now()
         where id = ${lineId}`;
      const claimed: ClaimedLine = {
        id: lineId,
        eventId: randomUUID(),
        eventType: "lead.updated",
        destination: "brevo_contact",
        subjectKey: `account:${creator.accountId}`,
        priority: 100,
        payload: {},
        idempotencyKey: "unused",
      };
      expect(
        await readVerifiedBadgeOf(
          workerDatabase,
          randomUUID(),
          claimed,
          "sac21-verif-reader",
        ),
      ).toEqual({ level: "none", at: null });
    } finally {
      await migration`delete from leads.outbox_events where id = ${lineId}`;
    }

    // the expiry of the official badges (disconnection) raises no lead.updated either
    const res = await apiCall(
      on.server,
      "DELETE",
      `/v1/me/social/connections/${on.connId}`,
      { session: creator.session },
    );
    expect(res.statusCode, res.body).toBe(204);
    await on.harness.syncWorker.turn(new AbortController().signal);
    expect((await badgesOf(creator.accountId)).map((b) => b.state)).toEqual([
      "expired",
      "expired",
    ]);
    // the official badge expired: the public network row falls back to the declared figures
    const after = await migration<{ figures_source: string }[]>`
      select figures_source from profiles.creator_public_networks
       where social_account_id = ${on.socialAccountId}::uuid`;
    expect(after.map((row) => row.figures_source)).toEqual(["declared"]);
    expect(await leadUpdatedCountOf(creator.accountId)).toBe(leadsBefore);
  });

  it("SAC-T7-09: AL68 journals a declared-versus-observed gap above 30 percent once, on entry, with neither value nor handle", async () => {
    const on = await onboard(channelWith("UC_SAC08_AL68"), { sync: false });
    // 100 000 declared against 48 500 observed: |d - o| * 100 > 30 * o.
    await migration`
      update profiles.creator_social_accounts
         set followers_count = 100000
       where id = ${on.socialAccountId}::uuid`;

    expect(await on.harness.syncWorker.turn(new AbortController().signal)).toBe(
      1,
    );
    const first = await auditEventsOf(
      "social.declared_gap_detected",
      on.connId,
    );
    expect(first).toHaveLength(1);
    expect(first[0]?.payload).toEqual({
      network_code: "youtube",
      metrics: ["followers_count"],
      threshold_percent: 30,
    });
    const serialized = JSON.stringify(first[0]?.payload);
    expect(serialized).not.toContain("100000");
    expect(serialized).not.toContain("48500");
    expect(serialized.toLowerCase()).not.toContain("sac08");

    // The gap is still there at the next periodic sync: not journaled twice.
    await migration`
      update social.connections set next_sync_at = now() - interval '1 hour'
       where id = ${on.connId}::uuid`;
    await on.harness.syncWorker.scheduleDue();
    expect(await on.harness.syncWorker.turn(new AbortController().signal)).toBe(
      1,
    );
    expect(await jobOf(on.connId, "periodic_sync")).toMatchObject({
      status: "succeeded",
    });
    expect(
      await auditEventsOf("social.declared_gap_detected", on.connId),
    ).toHaveLength(1);
  });

  it("SAC-T7-10: AL68 stays silent below the 30 percent threshold while the official audience is still granted", async () => {
    const on = await onboard(channelWith("UC_SAC08_AL68_LOW"), { sync: false });
    // 45 000 declared against 48 500 observed: 7.2 percent, under the threshold.
    await migration`
      update profiles.creator_social_accounts
         set followers_count = 45000
       where id = ${on.socialAccountId}::uuid`;

    expect(await on.harness.syncWorker.turn(new AbortController().signal)).toBe(
      1,
    );
    const audience = (await badgesOf(on.creator.accountId)).filter(
      (b) => b.level === "audience_verified",
    );
    expect(audience).toHaveLength(1);
    expect(audience[0]).toMatchObject({
      evidence_source: "official_api",
      observed_followers: 48_500,
    });
    expect(
      await auditEventsOf("social.declared_gap_detected", on.connId),
    ).toEqual([]);
  });

  it("SAC-T7-20: AL68 is strict, silent at exactly 30 percent above the official audience and journaled once one follower above", async () => {
    // 48 500 observed: 63 050 declared is exactly + 30 percent (the rule is a strict >).
    const edge = await onboard(channelWith("UC_SAC20_EDGE"), { sync: false });
    await migration`
      update profiles.creator_social_accounts
         set followers_count = 63050
       where id = ${edge.socialAccountId}::uuid`;
    expect(
      await edge.harness.syncWorker.turn(new AbortController().signal),
    ).toBe(1);
    expect(
      (await badgesOf(edge.creator.accountId)).filter(
        (b) => b.level === "audience_verified",
      ),
    ).toHaveLength(1);
    expect(
      await auditEventsOf("social.declared_gap_detected", edge.connId),
    ).toEqual([]);

    const above = await onboard(channelWith("UC_SAC20_ABOVE"), {
      sync: false,
    });
    await migration`
      update profiles.creator_social_accounts
         set followers_count = 63051
       where id = ${above.socialAccountId}::uuid`;
    expect(
      await above.harness.syncWorker.turn(new AbortController().signal),
    ).toBe(1);
    const gaps = await auditEventsOf(
      "social.declared_gap_detected",
      above.connId,
    );
    expect(gaps).toHaveLength(1);
    expect(gaps[0]?.payload).toEqual({
      network_code: "youtube",
      metrics: ["followers_count"],
      threshold_percent: 30,
    });
    const serialized = JSON.stringify(gaps[0]?.payload);
    expect(serialized).not.toContain("63051");
    expect(serialized).not.toContain("48500");
  });

  it("SAC-T7-11: disconnecting expires the official badges, erases their findings and journals the cause", async () => {
    const on = await onboard(channelWith("UC_SAC08_WITHDRAW"));
    const before = await badgesOf(on.creator.accountId);
    expect(before.some((b) => b.state === "active")).toBe(true);

    const res = await apiCall(
      on.server,
      "DELETE",
      `/v1/me/social/connections/${on.connId}`,
      { session: on.creator.session },
    );
    expect(res.statusCode, res.body).toBe(204);
    await on.harness.syncWorker.turn(new AbortController().signal);

    const after = await badgesOf(on.creator.accountId);
    expect(after.length).toBe(before.length);
    for (const badge of after) {
      expect(badge).toMatchObject({
        state: "expired",
        findings_erased: true,
        observed_followers: null,
        observed_posts_last_30_days: null,
        observed_avg_comments: null,
        observed_platform_account_ref: null,
        observed_handle_at_decision: "[deleted]",
      });
      const expired = await auditEventsOf(
        "verification.badge_expired",
        badge.id,
      );
      expect(expired).toHaveLength(1);
      expect(expired[0]?.payload).toEqual({
        level: badge.level,
        cause: "official_disconnected",
      });
    }
  });

  it("SAC-T7-12: at 80 percent of the daily quota periodic_sync is deferred, initial_sync and revocation_cleanup still run, and AL66 is logged", async () => {
    const harness = buildWorkerHarness();
    const bucketKey = quotaBucketKeyFor("youtube", Date.now());
    touchedBucketKeys.add(bucketKey);

    const periodic = await onboard(channelWith("UC_SAC08_Q80_PERIODIC"));
    await migration`
      update social.connections set next_sync_at = now() - interval '1 hour'
       where id = ${periodic.connId}::uuid`;
    await periodic.harness.syncWorker.scheduleDue();

    const cleanup = await onboard(channelWith("UC_SAC08_Q80_CLEANUP"), {
      sync: false,
    });
    const delRes = await apiCall(
      cleanup.server,
      "DELETE",
      `/v1/me/social/connections/${cleanup.connId}`,
      { session: cleanup.creator.session },
    );
    expect(delRes.statusCode, delRes.body).toBe(204);

    const initial = await onboard(channelWith("UC_SAC08_Q80_INITIAL"), {
      sync: false,
    });

    await migration`
      insert into social.quota_usage_buckets (network_code, bucket_key, units_used, units_budget)
      values ('youtube', ${bucketKey}, 8000, 10000)
      on conflict (network_code, bucket_key) do update
        set units_used = 8000, units_budget = 10000, paused_until = null`;

    await harness.syncWorker.turn(new AbortController().signal);

    expect((await jobOf(periodic.connId, "periodic_sync"))?.status).toBe(
      "pending",
    );
    expect((await jobOf(initial.connId, "initial_sync"))?.status).toBe(
      "succeeded",
    );
    expect((await jobOf(cleanup.connId, "revocation_cleanup"))?.status).toBe(
      "succeeded",
    );

    const logs = harness.logText();
    expect(logs).toContain("AL66");
    expect(logs).toContain("social.quota.reserve_or_paused");
  });

  it("SAC-T7-13: quotaExceeded (403) pauses the bucket without consuming an attempt and the paused job makes no further Google call", async () => {
    const on = await onboard(channelWith("UC_SAC08_QEXCEEDED"), {
      sync: false,
    });
    apiDouble.queueFault({
      kind: "quotaExceeded",
      match: { method: "GET", pathPrefix: "/youtube/v3/channels" },
    });

    await on.harness.syncWorker.turn(new AbortController().signal);

    expect(await jobOf(on.connId, "initial_sync")).toMatchObject({
      status: "pending",
      attempts: 0,
      error_code: "quota_exceeded",
    });
    const [bucket] = await migration<{ paused_until: string | null }[]>`
      select paused_until::text from social.quota_usage_buckets
       where network_code = 'youtube'
         and bucket_key = ${quotaBucketKeyFor("youtube", Date.now())}`;
    expect(bucket?.paused_until).not.toBeNull();
    expect(await connectionStatusOf(on.connId)).toBe("connected");

    const isChannelsList = (r: {
      method: string;
      pathname: string;
      rawBody: string;
    }) => r.method === "GET" && r.pathname === "/youtube/v3/channels";
    const callsAfterFirstTurn = countRequests(isChannelsList);
    await on.harness.syncWorker.turn(new AbortController().signal);
    expect(countRequests(isChannelsList)).toBe(callsAfterFirstTurn);
  });

  it("SAC-T7-14: 429 honours Retry-After, pauses the bucket and leaves the attempt counter at zero", async () => {
    const on = await onboard(channelWith("UC_SAC08_429"), { sync: false });
    apiDouble.queueFault({
      kind: "429",
      retryAfterSeconds: 120,
      match: { method: "GET", pathPrefix: "/youtube/v3/channels" },
    });

    await on.harness.syncWorker.turn(new AbortController().signal);

    expect(await jobOf(on.connId, "initial_sync")).toMatchObject({
      status: "pending",
      attempts: 0,
      error_code: "rate_limited",
    });
    const [bucket] = await migration<{ paused_until: string | null }[]>`
      select paused_until::text from social.quota_usage_buckets
       where network_code = 'youtube'
         and bucket_key = ${quotaBucketKeyFor("youtube", Date.now())}`;
    expect(bucket?.paused_until).not.toBeNull();
  });

  it("SAC-T7-15: invalid_grant on the token refresh gives reauth_required with no retry (SABT-1) and keeps the official account badge", async () => {
    // EC-SAC-06-2: the official « Compte vérifié » is granted by the first sync (worker session),
    // never at the OAuth callback; the badge to keep exists once initial_sync has run.
    const on = await onboard(channelWith("UC_SAC08_REAUTH"));
    const granted = (await badgesOf(on.creator.accountId)).filter(
      (b) => b.level === "account_verified",
    );
    expect(granted).toHaveLength(1);
    expect(granted[0]).toMatchObject({
      evidence_source: "oauth_official",
      state: "active",
    });
    // The next periodic sync must refresh its token (RG-SA14: expiry within 5 minutes).
    await migration`
      update social.oauth_tokens
         set access_token_expires_at = now() + interval '2 minutes'
       where connection_id = ${on.connId}::uuid`;
    await migration`
      update social.connections set next_sync_at = now() - interval '1 hour'
       where id = ${on.connId}::uuid`;
    await on.harness.syncWorker.scheduleDue();
    apiDouble.queueFault({
      kind: "invalid_grant",
      match: { method: "POST", pathPrefix: "/oauth2/token" },
    });
    const isRefresh = (r: {
      method: string;
      pathname: string;
      rawBody: string;
    }) =>
      r.method === "POST" &&
      r.pathname === "/oauth2/token" &&
      r.rawBody.includes("grant_type=refresh_token");
    const refreshBefore = countRequests(isRefresh);

    await on.harness.syncWorker.turn(new AbortController().signal);

    expect(await jobOf(on.connId, "periodic_sync")).toMatchObject({
      status: "failed",
      attempts: 1,
      error_code: "oauth_invalid_grant",
    });
    expect(await connectionStatusOf(on.connId)).toBe("reauth_required");

    // No retry: the failed job is not claimed again and Google is not asked a second time.
    expect(await on.harness.syncWorker.turn(new AbortController().signal)).toBe(
      0,
    );
    expect(countRequests(isRefresh) - refreshBefore).toBe(1);

    const account = (await badgesOf(on.creator.accountId)).filter(
      (b) => b.level === "account_verified",
    );
    expect(account).toHaveLength(1);
    expect(account[0]?.state).toBe("active");
  });

  it("SAC-T7-16: a voluntary disconnection revokes at Google, wipes the tokens at once and purges every snapshot within the 24 h window", async () => {
    const on = await onboard(channelWith("UC_SAC08_PURGE24"));
    const revokeBefore = countRequests(
      (r) => r.method === "POST" && r.pathname === "/oauth2/revoke",
    );

    const res = await apiCall(
      on.server,
      "DELETE",
      `/v1/me/social/connections/${on.connId}`,
      { session: on.creator.session },
    );
    expect(res.statusCode, res.body).toBe(204);

    const [tokens] = await migration<{ n: number }[]>`
      select count(*)::int as n from social.oauth_tokens
       where connection_id = ${on.connId}::uuid`;
    expect(tokens?.n).toBe(0);
    expect(await connectionStatusOf(on.connId)).toBe("disconnected");

    const [cleanup] = await migration<
      { status: string; within_24h: boolean }[]
    >`
      select status, (now() - created_at) < interval '24 hours' as within_24h
        from social.sync_jobs
       where connection_id = ${on.connId}::uuid and job_kind = 'revocation_cleanup'`;
    expect(cleanup).toEqual({ status: "pending", within_24h: true });

    await on.harness.syncWorker.turn(new AbortController().signal);

    expect((await jobOf(on.connId, "revocation_cleanup"))?.status).toBe(
      "succeeded",
    );
    expect(
      countRequests(
        (r) => r.method === "POST" && r.pathname === "/oauth2/revoke",
      ) - revokeBefore,
    ).toBeGreaterThanOrEqual(1);
    const [left] = await migration<{ n: number }[]>`
      select (
        (select count(*) from social.account_snapshots where connection_id = ${on.connId}::uuid) +
        (select count(*) from social.content_items where connection_id = ${on.connId}::uuid) +
        (select count(*) from social.content_metric_snapshots m
           join social.content_items i on i.id = m.content_item_id
          where i.connection_id = ${on.connId}::uuid) +
        (select count(*) from social.audience_demographics_snapshots where connection_id = ${on.connId}::uuid)
      )::int as n`;
    expect(left?.n).toBe(0);
    const [history] = await migration<
      { event_kind: string; reason_code: string | null }[]
    >`
      select event_kind, reason_code from social.connection_history
       where connection_id = ${on.connId}::uuid and event_kind = 'data_purged'`;
    expect(history).toEqual({
      event_kind: "data_purged",
      reason_code: "revocation_cleanup",
    });
  });

  it("SAC-T7-17: raw snapshots expire after 30 days (retention_expires_at = collected_at + 30 d) and E-9 purges the stale ones only", async () => {
    const server = buildTestApp();
    const oldMs = Date.now() - 45 * DAY_MS;
    const old = buildWorkerHarness(() => oldMs);
    const fresh = buildWorkerHarness(() => Date.now());

    const creatorOld = await createTestMember("creator");
    apiDouble.seedChannel(
      channelWith("UC_SAC08_RET_OLD", {
        videos: [
          {
            id: "ret_old_vod",
            duration: "PT6M00S",
            publishedAt: isoDaysAgo(10, oldMs),
            commentCount: 12,
          },
        ],
        analytics: { country: [{ country: "FR", views: 500 }] },
      }),
    );
    const oldConn = await connectCreatorViaOAuth(server, creatorOld);
    const oldConnId = oldConn.completed.connection?.id ?? "";
    touchedBucketKeys.add(quotaBucketKeyFor("youtube", oldMs));
    await old.syncWorker.turn(new AbortController().signal);

    const [oldRetention] = await migration<{ days: number }[]>`
      select round(extract(epoch from (retention_expires_at - collected_at)) / 86400)::int as days
        from social.account_snapshots
       where connection_id = ${oldConnId}::uuid`;
    expect(oldRetention?.days).toBe(30);

    const creatorFresh = await createTestMember("creator");
    apiDouble.seedChannel(
      channelWith("UC_SAC08_RET_FRESH", {
        videos: [
          {
            id: "ret_fresh_vod",
            duration: "PT7M00S",
            publishedAt: isoDaysAgo(10),
            commentCount: 9,
          },
        ],
        analytics: { country: [{ country: "FR", views: 900 }] },
      }),
    );
    const freshConn = await connectCreatorViaOAuth(server, creatorFresh);
    const freshConnId = freshConn.completed.connection?.id ?? "";
    touchedBucketKeys.add(quotaBucketKeyFor("youtube", Date.now()));
    await fresh.syncWorker.turn(new AbortController().signal);

    const totals = await fresh.retentionWorker.purgeExpiredSnapshots();
    expect(totals.accountSnapshotsDeleted).toBeGreaterThanOrEqual(1);
    expect(totals.contentItemsDeleted).toBeGreaterThanOrEqual(1);
    expect(totals.demographicsDeleted).toBeGreaterThanOrEqual(1);

    const [oldLeft] = await migration<{ n: number }[]>`
      select (
        (select count(*) from social.account_snapshots where connection_id = ${oldConnId}::uuid) +
        (select count(*) from social.content_items where connection_id = ${oldConnId}::uuid) +
        (select count(*) from social.audience_demographics_snapshots where connection_id = ${oldConnId}::uuid)
      )::int as n`;
    expect(oldLeft?.n).toBe(0);

    const [freshLeft] = await migration<{ snapshots: number; items: number }[]>`
      select (select count(*) from social.account_snapshots where connection_id = ${freshConnId}::uuid)::int as snapshots,
             (select count(*) from social.content_items where connection_id = ${freshConnId}::uuid)::int as items`;
    expect(freshLeft).toEqual({ snapshots: 1, items: 1 });

    const [history] = await migration<
      { event_kind: string; reason_code: string | null }[]
    >`
      select event_kind, reason_code from social.connection_history
       where connection_id = ${oldConnId}::uuid and event_kind = 'data_purged'`;
    expect(history).toEqual({
      event_kind: "data_purged",
      reason_code: "retention_expired",
    });
  });

  it("SAC-T7-18: a Google account without a channel gives 404 and a delegated Studio account 422, with no connection and no token stored", async () => {
    const server = buildTestApp();

    const noChannel = await createTestMember("creator");
    apiDouble.seedChannel({
      channelId: "UC_SAC08_NOCHANNEL",
      customUrl: "@sac08_nochannel",
      hasChannel: false,
    });
    const startA = await apiCall(
      server,
      "POST",
      "/v1/me/social/connections/youtube/oauth/start",
      { session: noChannel.session, body: {} },
    );
    expect(startA.statusCode, startA.body).toBe(200);
    const codeA = await authorizeAgainstDouble(
      (startA.json() as OAuthStartResponse).authorizationUrl,
    );
    const completeA = await apiCall(
      server,
      "POST",
      "/v1/me/social/oauth/youtube/complete",
      {
        session: noChannel.session,
        oauthCookie: extractCookieValue(startA, AUTH_COOKIES.socialOauth),
        body: codeA,
      },
    );
    expect(completeA.statusCode, completeA.body).toBe(404);
    expect((completeA.json() as { error: { code: string } }).error.code).toBe(
      "not_found",
    );

    apiDouble.reset();
    const delegated = await createTestMember("creator");
    apiDouble.seedChannel({
      channelId: "UC_SAC08_STUDIO",
      customUrl: "@sac08_studio",
      accountType: "studio_delegated",
    });
    const startB = await apiCall(
      server,
      "POST",
      "/v1/me/social/connections/youtube/oauth/start",
      { session: delegated.session, body: {} },
    );
    expect(startB.statusCode, startB.body).toBe(200);
    const codeB = await authorizeAgainstDouble(
      (startB.json() as OAuthStartResponse).authorizationUrl,
    );
    const completeB = await apiCall(
      server,
      "POST",
      "/v1/me/social/oauth/youtube/complete",
      {
        session: delegated.session,
        oauthCookie: extractCookieValue(startB, AUTH_COOKIES.socialOauth),
        body: codeB,
      },
    );
    expect(completeB.statusCode, completeB.body).toBe(422);

    const [stored] = await migration<{ connections: number; tokens: number }[]>`
      select (select count(*) from social.connections
               where account_id = any(${[noChannel.accountId, delegated.accountId]}::uuid[]))::int as connections,
             (select count(*) from social.oauth_tokens t
                join social.connections c on c.id = t.connection_id
               where c.account_id = any(${[noChannel.accountId, delegated.accountId]}::uuid[]))::int as tokens`;
    expect(stored).toEqual({ connections: 0, tokens: 0 });
  });

  it("SAC-T7-19: T1 C-2, no token, code, session, handle or URL in any pino log or social audit payload of the whole connector run", async () => {
    const on = await onboard(
      channelWith("UC_SAC08_SECRETS", { customUrl: "@sac08_secret_handle" }),
    );
    trackSecret("https://www.youtube.com/@sac08_secret_handle");
    trackSecret(TEST_KEY_V1);

    // Exercise the other secret-bearing paths of the connector: refresh, revocation, cleanup.
    await migration`
      update social.oauth_tokens
         set access_token_expires_at = now() + interval '2 minutes'
       where connection_id = ${on.connId}::uuid`;
    await migration`
      update social.connections set next_sync_at = now() - interval '1 hour'
       where id = ${on.connId}::uuid`;
    await on.harness.syncWorker.scheduleDue();
    await on.harness.syncWorker.turn(new AbortController().signal);
    const res = await apiCall(
      on.server,
      "DELETE",
      `/v1/me/social/connections/${on.connId}`,
      { session: on.creator.session },
    );
    expect(res.statusCode, res.body).toBe(204);
    await on.harness.syncWorker.turn(new AbortController().signal);

    const allLogs = logCaptures.map((read) => read()).join("\n");
    const secrets = [...watchedSecrets];
    expect(secrets.length).toBeGreaterThanOrEqual(8);
    expect(valuesFoundIn(allLogs, secrets)).toEqual([]);

    const auditRows = await migration<
      { event_type: string; payload: Record<string, unknown> }[]
    >`
      select event_type, payload
        from audit.audit_events
       where chain_key = 'global'
         and seq > ${baselineAuditSeq}::bigint
         and (event_type like 'social.%' or event_type like 'elevated.social.%'
              or event_type like 'verification.%')`;
    expect(auditRows.length).toBeGreaterThan(0);
    expect(valuesFoundIn(JSON.stringify(auditRows), secrets)).toEqual([]);
  });
});
