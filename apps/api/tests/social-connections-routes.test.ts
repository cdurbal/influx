// HTTP route & service tests for creator social connection listing, voluntary disconnect, and
// on-demand sync (SAB-05, docs/social-apis/03 §3.A/C/D RG-SA01/02/15/20, CA-SA04, T14, T15, C-3, D60).
// Exercises buildServer() end-to-end via fastify.inject() with a transactional in-memory
// ApiDatabase simulator enforcing influx_creator RLS, column-level grants (no daily_quota_budget),
// and 0415 SECURITY DEFINER door semantics. Zero network calls, zero Postgres port required.
import { valuesFoundIn } from "@influx/test-kit/logs";
import { createHash, randomBytes } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { ConnectionPool, type ApiDatabase } from "../src/db/index.ts";
import type { SocialProvider } from "../src/domains/social/contracts.ts";
import { ProviderError } from "../src/domains/social/errors.ts";
import { createSocialProviderRegistry } from "../src/domains/social/registry.ts";
import { AUTH_COOKIES } from "../src/platform/auth-cookies.ts";
import { createAuthTokenCodec } from "../src/platform/auth-tokens.ts";
import { createLogger } from "../src/platform/logger.ts";
import {
  createTokenCipher,
  parseTokenEncryptionKeys,
  type TokenCipher,
} from "../src/platform/token-cipher.ts";
import { buildServer, type ApiServer } from "../src/server.ts";
import {
  captureLogs,
  TEST_DATABASE_URLS,
  testApiConfig,
  TOKEN_SIGNING_SECRET,
  WEB_ORIGIN,
  WEB_SECRET,
} from "./helpers.ts";

const CREATOR_A_ID = "11111111-1111-4111-8111-111111111111";
const CREATOR_B_ID = "22222222-2222-4222-8222-222222222222";
const ADVERTISER_ID = "33333333-3333-4333-8333-333333333333";
const LINE_A1_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const LINE_A2_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
const LINE_B_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const CONN_A1_ID = "dddddddd-dddd-4ddd-8ddd-ddddddddddd1";
const CONN_A2_ID = "dddddddd-dddd-4ddd-8ddd-ddddddddddd2";
const CONN_B_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const UNKNOWN_CONN_ID = "99999999-9999-4999-8999-999999999999";

const SESSION_CREATOR_A = randomBytes(32).toString("base64url");
const SESSION_CREATOR_B = randomBytes(32).toString("base64url");
const SESSION_ADVERTISER = randomBytes(32).toString("base64url");

const SECRET_ACCESS_TOKEN = "ya29.secret-access-token-connections-123";
const SECRET_REFRESH_TOKEN = "1//secret-refresh-token-connections-456";
const KEY_V1 = Buffer.alloc(32, 0x44).toString("base64");
const RAW_HANDLE_A = "@secret_yt_creator_a";
const RAW_DISPLAY_A = "Secret Channel A";
const RAW_URL_A = "https://www.youtube.com/@secret_yt_creator_a";
const RAW_EXT_ID_A = "UC_secret_channel_a_001";
const RAW_HANDLE_B = "@secret_yt_creator_b";
const RAW_EXT_ID_B = "UC_secret_channel_b_002";

type SqlInspection = {
  sqlText: string;
  params: unknown[];
};

function isStringChunk(chunk: unknown): chunk is { value: string[] } {
  return (
    typeof chunk === "object" &&
    chunk !== null &&
    "value" in chunk &&
    Array.isArray((chunk as { value: unknown }).value)
  );
}

function inspectDrizzleSql(statement: unknown): SqlInspection {
  if (typeof statement === "string") {
    return { sqlText: statement, params: [] };
  }
  const params: unknown[] = [];
  let sqlText = "";
  const visit = (node: unknown): void => {
    if (
      typeof node !== "object" ||
      node === null ||
      !("queryChunks" in node) ||
      !Array.isArray((node as { queryChunks: unknown }).queryChunks)
    ) {
      return;
    }
    for (const chunk of (node as { queryChunks: unknown[] }).queryChunks) {
      if (isStringChunk(chunk)) {
        sqlText += chunk.value.join("");
      } else if (
        typeof chunk === "object" &&
        chunk !== null &&
        "queryChunks" in chunk
      ) {
        visit(chunk);
      } else {
        params.push(chunk);
        sqlText += `$${params.length}`;
      }
    }
  };
  visit(statement);
  return { sqlText, params };
}

function pgSqlError(
  code: string,
  message: string,
  detail?: string,
): Error & { code: string; detail?: string } {
  return Object.assign(new Error(message), {
    name: "PostgresError",
    code,
    ...(detail === undefined ? {} : { detail }),
  });
}

function hashToken(token: string): string {
  return createHash("sha256")
    .update(Buffer.from(token, "base64url"))
    .digest("hex");
}

type FakeSession = {
  sessionId: string;
  accountId: string;
  role: "creator" | "advertiser";
  preferredLanguage: "fr" | "en";
  termsPending: boolean;
  suspended: boolean;
};

type StoredProvider = {
  networkCode: "youtube" | "instagram" | "tiktok" | "facebook";
  isEnabled: boolean;
  apiVersion: string;
  capabilities: Record<string, unknown>;
  dailyQuotaBudget: number | null;
  syncIntervalHours: number;
  demographicsIntervalHours: number;
  retentionMaxDays: number | null;
};

type StoredLine = {
  id: string;
  accountId: string;
  networkCode: string;
  handle: string | null;
  profileUrl: string | null;
};

type SealedToken = { iv: Buffer; ciphertext: Buffer; authTag: Buffer };

/** AES-256-GCM material the 0422 door hands back once on a voluntary disconnection. */
type StoredVault = {
  keyVersion: number;
  access: SealedToken;
  refresh: SealedToken | null;
};

/** Seals both tokens with the sync worker's canonical AAD (account, line, network, kind). */
function sealTokens(
  cipher: TokenCipher,
  aad: { accountId: string; socialAccountId: string; networkCode: string },
  withRefresh = true,
): StoredVault {
  const access = cipher.encrypt(SECRET_ACCESS_TOKEN, {
    ...aad,
    tokenKind: "access_token",
  });
  const refresh = withRefresh
    ? cipher.encrypt(SECRET_REFRESH_TOKEN, {
        ...aad,
        tokenKind: "refresh_token",
      })
    : null;
  return {
    keyVersion: access.keyVersion,
    access: {
      iv: access.iv,
      ciphertext: access.ciphertext,
      authTag: access.authTag,
    },
    refresh:
      refresh === null
        ? null
        : {
            iv: refresh.iv,
            ciphertext: refresh.ciphertext,
            authTag: refresh.authTag,
          },
  };
}

type StoredConnection = {
  id: string;
  accountId: string;
  socialAccountId: string;
  networkCode: "youtube" | "instagram" | "tiktok" | "facebook";
  externalAccountId: string;
  externalHandle: string | null;
  externalDisplayName: string | null;
  externalProfileUrl: string | null;
  externalAccountType:
    "standard" | "brand_account" | "business" | "creator" | "page";
  status:
    | "connected"
    | "partial_scopes"
    | "reauth_required"
    | "revoked"
    | "disconnected"
    | "external_unavailable"
    | "suspended_by_admin";
  grantedScopes: string[];
  connectedAt: string;
  lastVerifiedAt: string | null;
  lastSyncedAt: string | null;
  nextSyncAt: string | null;
  disconnectedAt: string | null;
  disconnectReason: string | null;
  consecutiveFailures: number;
  lastErrorCode: string | null;
};

type StoredJob = {
  id: number;
  connectionId: string;
  accountId: string;
  networkCode: string;
  jobKind:
    | "initial_sync"
    | "periodic_sync"
    | "on_demand_sync"
    | "token_refresh"
    | "revocation_cleanup";
  priority: number;
  status:
    "pending" | "processing" | "succeeded" | "partial" | "failed" | "cancelled";
  idempotencyKey: string;
  createdAtMs: number;
  finishedAtMs: number | null;
};

type StoredHistory = {
  connectionId: string;
  eventKind: string;
  actorType: string;
  reasonCode: string | null;
};

type StoredAudit = {
  eventType: string;
  subjectType: string;
  subjectId: string;
  payload: Record<string, unknown>;
};

function defaultProviders(): Map<string, StoredProvider> {
  return new Map([
    [
      "youtube",
      {
        networkCode: "youtube",
        isEnabled: true,
        apiVersion: "data-v3/analytics-v2",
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
        dailyQuotaBudget: 10_000,
        syncIntervalHours: 24,
        demographicsIntervalHours: 168,
        retentionMaxDays: 30,
      },
    ],
    [
      "instagram",
      {
        networkCode: "instagram",
        isEnabled: true,
        apiVersion: "graph-v21",
        capabilities: {
          ownershipVerification: true,
          accountMetrics: true,
          contentMetrics: true,
          contentFormatSplit: true,
          demographics: { country: true, age: true, gender: true },
          supportsPartialScopeGrant: false,
          supportsTokenRefresh: true,
          supportsRemoteRevocation: false,
          maxRetentionDaysWithoutRefresh: null,
          revocationPurgeSlaHours: 24,
        },
        dailyQuotaBudget: null,
        syncIntervalHours: 24,
        demographicsIntervalHours: 168,
        retentionMaxDays: null,
      },
    ],
    [
      "tiktok",
      {
        networkCode: "tiktok",
        isEnabled: false,
        apiVersion: "display-v2",
        capabilities: {
          ownershipVerification: true,
          accountMetrics: true,
          contentMetrics: true,
          contentFormatSplit: false,
          demographics: { country: false, age: false, gender: false },
          supportsPartialScopeGrant: true,
          supportsTokenRefresh: true,
          supportsRemoteRevocation: true,
          maxRetentionDaysWithoutRefresh: null,
          revocationPurgeSlaHours: 24,
        },
        dailyQuotaBudget: null,
        syncIntervalHours: 24,
        demographicsIntervalHours: 168,
        retentionMaxDays: null,
      },
    ],
    [
      "facebook",
      {
        networkCode: "facebook",
        isEnabled: false,
        apiVersion: "graph-v21",
        capabilities: {
          ownershipVerification: true,
          accountMetrics: true,
          contentMetrics: true,
          contentFormatSplit: true,
          demographics: { country: true, age: true, gender: true },
          supportsPartialScopeGrant: true,
          supportsTokenRefresh: false,
          supportsRemoteRevocation: true,
          maxRetentionDaysWithoutRefresh: null,
          revocationPurgeSlaHours: 24,
        },
        dailyQuotaBudget: null,
        syncIntervalHours: 24,
        demographicsIntervalHours: 168,
        retentionMaxDays: null,
      },
    ],
  ]);
}

function createFakeApiDatabase(options: { nowMs?: () => number } = {}) {
  const nowMs = options.nowMs ?? (() => Date.parse("2026-12-17T10:00:00.000Z"));
  const sessions = new Map<string, FakeSession>([
    [
      hashToken(SESSION_CREATOR_A),
      {
        sessionId: "10000000-0000-4000-8000-000000000001",
        accountId: CREATOR_A_ID,
        role: "creator",
        preferredLanguage: "fr",
        termsPending: false,
        suspended: false,
      },
    ],
    [
      hashToken(SESSION_CREATOR_B),
      {
        sessionId: "10000000-0000-4000-8000-000000000002",
        accountId: CREATOR_B_ID,
        role: "creator",
        preferredLanguage: "en",
        termsPending: false,
        suspended: false,
      },
    ],
    [
      hashToken(SESSION_ADVERTISER),
      {
        sessionId: "10000000-0000-4000-8000-000000000003",
        accountId: ADVERTISER_ID,
        role: "advertiser",
        preferredLanguage: "en",
        termsPending: false,
        suspended: false,
      },
    ],
  ]);

  const providers = defaultProviders();
  const lines = new Map<string, StoredLine>([
    [
      LINE_A1_ID,
      {
        id: LINE_A1_ID,
        accountId: CREATOR_A_ID,
        networkCode: "youtube",
        handle: RAW_HANDLE_A,
        profileUrl: RAW_URL_A,
      },
    ],
    [
      LINE_A2_ID,
      {
        id: LINE_A2_ID,
        accountId: CREATOR_A_ID,
        networkCode: "instagram",
        handle: "@ig_creator_a",
        profileUrl: "https://www.instagram.com/ig_creator_a",
      },
    ],
    [
      LINE_B_ID,
      {
        id: LINE_B_ID,
        accountId: CREATOR_B_ID,
        networkCode: "youtube",
        handle: RAW_HANDLE_B,
        profileUrl: "https://www.youtube.com/@secret_yt_creator_b",
      },
    ],
  ]);

  const connections = new Map<string, StoredConnection>();
  const tokens = new Map<
    string,
    { ciphertext: string; vault: StoredVault | null }
  >();
  const jobs: StoredJob[] = [];
  const history: StoredHistory[] = [];
  const audits: StoredAudit[] = [];
  const sqlCalls: string[] = [];
  let nextJobId = 1;
  let openTransactions = 0;

  const logger = {
    info: () => undefined,
    warn: () => undefined,
    error: () => undefined,
  };

  function untouchable(
    role: "influx_auth_login" | "influx_ops_login",
    url: string,
  ): ConnectionPool {
    const pool = new ConnectionPool(
      { url, role, tls: false },
      { max: 1, applicationName: "test-social-connections" },
      logger,
    );
    pool.acquire = () => {
      throw new Error(`Unexpected use of ${role} pool`);
    };
    return pool;
  }

  const appPool = new ConnectionPool(
    { url: TEST_DATABASE_URLS.DATABASE_URL, role: "influx_app", tls: false },
    { max: 1, applicationName: "test-social-connections-app" },
    logger,
  );

  appPool.acquire = (async () => ({
    async transaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      const snapConnections = new Map(
        [...connections.entries()].map(([k, v]) => [k, { ...v }]),
      );
      const snapTokens = new Map(
        [...tokens.entries()].map(([k, v]) => [k, { ...v }]),
      );
      const snapJobs = jobs.map((j) => ({ ...j }));
      const snapHistory = history.map((h) => ({ ...h }));
      const snapAudits = audits.map((a) => ({ ...a }));

      let currentSession: FakeSession | null = null;
      let roleTaken: string | null = null;

      const tx = {
        async execute(statement: unknown): Promise<unknown[]> {
          const { sqlText, params } = inspectDrizzleSql(statement);
          sqlCalls.push(sqlText);

          if (sqlText.includes("daily_quota_budget")) {
            throw pgSqlError(
              "42501",
              "permission denied for column daily_quota_budget",
            );
          }
          if (sqlText.includes("from social.oauth_tokens")) {
            throw pgSqlError(
              "42501",
              "permission denied for table oauth_tokens",
            );
          }

          if (
            sqlText.includes("current_user") &&
            sqlText.includes("session_user")
          ) {
            return [{ current_user: "influx_app", session_user: "influx_app" }];
          }

          if (sqlText.includes("identity.resolve_session")) {
            const hashHex = Buffer.from(params[0] as Uint8Array).toString(
              "hex",
            );
            const found = sessions.get(hashHex);
            if (found === undefined) {
              return [];
            }
            currentSession = found;
            return [
              {
                session_id: found.sessionId,
                account_id: found.accountId,
                account_role: found.role,
                session_aal: "aal1",
              },
            ];
          }

          if (sqlText.startsWith("set local role ")) {
            roleTaken = sqlText.slice("set local role ".length).trim();
            return [];
          }

          if (sqlText.includes("pg_catalog.set_config")) {
            return [];
          }

          if (sqlText.includes("identity.own_terms_to_accept")) {
            if (currentSession?.termsPending) {
              return [
                {
                  id: "44444444-4444-4444-8444-444444444444",
                  version_label: "v2",
                  locale: currentSession.preferredLanguage,
                  effective_from: "2026-12-01T00:00:00.000Z",
                },
              ];
            }
            return [];
          }

          if (sqlText.includes("identity.touch_session")) {
            return [{ touched: false }];
          }

          if (sqlText.includes("from social.connections")) {
            if (
              currentSession === null ||
              roleTaken !== "influx_creator" ||
              currentSession.role !== "creator"
            ) {
              throw pgSqlError("42501", "forbidden");
            }
            if (sqlText.includes("where c.id = $1")) {
              const connectionId = params[0] as string;
              const row = connections.get(connectionId);
              if (
                row === undefined ||
                row.accountId !== currentSession.accountId
              ) {
                return [];
              }
              return [
                {
                  id: row.id,
                  network_code: row.networkCode,
                  status: row.status,
                },
              ];
            }
            return [...connections.values()]
              .filter((row) => row.accountId === currentSession?.accountId)
              .sort((a, b) => {
                if (a.connectedAt !== b.connectedAt) {
                  return a.connectedAt < b.connectedAt ? 1 : -1;
                }
                return a.id.localeCompare(b.id);
              })
              .map((row) => ({
                id: row.id,
                social_account_id: row.socialAccountId,
                network_code: row.networkCode,
                external_account_id: row.externalAccountId,
                external_handle: row.externalHandle,
                external_display_name: row.externalDisplayName,
                external_profile_url: row.externalProfileUrl,
                external_account_type: row.externalAccountType,
                status: row.status,
                granted_scopes: [...row.grantedScopes],
                connected_at: row.connectedAt,
                last_verified_at: row.lastVerifiedAt,
                last_synced_at: row.lastSyncedAt,
                next_sync_at: row.nextSyncAt,
                disconnected_at: row.disconnectedAt,
                consecutive_failures: row.consecutiveFailures,
                last_error_code: row.lastErrorCode,
              }));
          }

          if (sqlText.includes("from social.providers")) {
            if (
              currentSession === null ||
              roleTaken !== "influx_creator" ||
              currentSession.role !== "creator"
            ) {
              throw pgSqlError("42501", "forbidden");
            }
            return [...providers.values()]
              .sort((a, b) => a.networkCode.localeCompare(b.networkCode))
              .map((prov) => ({
                network_code: prov.networkCode,
                is_enabled: prov.isEnabled,
                api_version: prov.apiVersion,
                capabilities: prov.capabilities,
                sync_interval_hours: prov.syncIntervalHours,
                demographics_interval_hours: prov.demographicsIntervalHours,
                retention_max_days: prov.retentionMaxDays,
              }));
          }

          if (sqlText.includes("social.disconnect_own_connection")) {
            if (
              currentSession === null ||
              roleTaken !== "influx_creator" ||
              currentSession.role !== "creator"
            ) {
              throw pgSqlError("42501", "forbidden");
            }
            const [, connectionIdRaw] = params;
            const connectionId = connectionIdRaw as string;
            const conn = connections.get(connectionId);
            if (
              conn === undefined ||
              conn.accountId !== currentSession.accountId
            ) {
              throw pgSqlError("P0002", "social connection not found");
            }
            const storedToken = tokens.get(connectionId);
            const tokensWiped = tokens.delete(connectionId);
            // 0422: the erased ciphertext comes back once, NULL without a token row.
            const vault = storedToken?.vault ?? null;
            const wipedColumns = {
              social_account_id: vault === null ? null : conn.socialAccountId,
              key_version: vault?.keyVersion ?? null,
              access_token_iv: vault?.access.iv ?? null,
              access_token_ciphertext: vault?.access.ciphertext ?? null,
              access_token_tag: vault?.access.authTag ?? null,
              refresh_token_iv: vault?.refresh?.iv ?? null,
              refresh_token_ciphertext: vault?.refresh?.ciphertext ?? null,
              refresh_token_tag: vault?.refresh?.authTag ?? null,
            };
            if (conn.status === "disconnected") {
              const existingCleanup = [...jobs]
                .reverse()
                .find(
                  (j) =>
                    j.connectionId === connectionId &&
                    j.jobKind === "revocation_cleanup" &&
                    (j.status === "pending" || j.status === "processing"),
                );
              return [
                {
                  connection_id: conn.id,
                  network_code: conn.networkCode,
                  previous_status: conn.status,
                  disconnected_at: conn.disconnectedAt,
                  tokens_wiped: tokensWiped,
                  cleanup_job_id: existingCleanup
                    ? String(existingCleanup.id)
                    : null,
                  ...wipedColumns,
                },
              ];
            }
            const previousStatus = conn.status;
            const disconnectedAtIso = new Date(nowMs()).toISOString();
            conn.status = "disconnected";
            conn.disconnectedAt = disconnectedAtIso;
            conn.disconnectReason = "user_disconnect";
            conn.nextSyncAt = null;

            for (const job of jobs) {
              if (
                job.connectionId === connectionId &&
                job.status === "pending" &&
                job.jobKind !== "revocation_cleanup"
              ) {
                job.status = "cancelled";
                job.finishedAtMs = nowMs();
              }
            }

            let cleanupJob = jobs.find(
              (j) =>
                j.idempotencyKey === `revocation_cleanup:${connectionId}` &&
                (j.status === "pending" || j.status === "processing"),
            );
            if (cleanupJob === undefined) {
              cleanupJob = {
                id: nextJobId++,
                connectionId,
                accountId: currentSession.accountId,
                networkCode: conn.networkCode,
                jobKind: "revocation_cleanup",
                priority: 0,
                status: "pending",
                idempotencyKey: `revocation_cleanup:${connectionId}`,
                createdAtMs: nowMs(),
                finishedAtMs: null,
              };
              jobs.push(cleanupJob);
            } else {
              cleanupJob.priority = 0;
            }

            history.push({
              connectionId,
              eventKind: "disconnected",
              actorType: "creator",
              reasonCode: "user_disconnect",
            });
            audits.push({
              eventType: "social.connection_disconnected",
              subjectType: "social_connection",
              subjectId: connectionId,
              payload: {
                networkCode: conn.networkCode,
                previousStatus,
              },
            });

            return [
              {
                connection_id: conn.id,
                network_code: conn.networkCode,
                previous_status: previousStatus,
                disconnected_at: disconnectedAtIso,
                tokens_wiped: tokensWiped,
                cleanup_job_id: String(cleanupJob.id),
                ...wipedColumns,
              },
            ];
          }

          if (sqlText.includes("social.enqueue_own_on_demand_sync")) {
            if (
              currentSession === null ||
              roleTaken !== "influx_creator" ||
              currentSession.role !== "creator"
            ) {
              throw pgSqlError("42501", "forbidden");
            }
            if (currentSession.suspended) {
              throw pgSqlError("55000", "profile_state", "suspended");
            }
            const [, , connectionId, cooldownSecondsRaw] = params;
            const cooldownSeconds = Number(cooldownSecondsRaw);
            const conn = connections.get(connectionId as string);
            if (
              conn === undefined ||
              conn.accountId !== currentSession.accountId
            ) {
              throw pgSqlError("P0002", "social connection not found");
            }
            const prov = providers.get(conn.networkCode);
            if (prov === undefined || !prov.isEnabled) {
              throw pgSqlError(
                "55000",
                "social_provider_disabled",
                "social_provider_disabled",
              );
            }
            if (
              conn.status !== "connected" &&
              conn.status !== "partial_scopes"
            ) {
              throw pgSqlError(
                "55000",
                "social_connection_inactive",
                conn.status,
              );
            }

            const lastReq = [...jobs]
              .reverse()
              .find(
                (j) =>
                  j.connectionId === connectionId &&
                  j.jobKind === "on_demand_sync" &&
                  j.status !== "cancelled",
              );
            const now = nowMs();
            if (lastReq !== undefined) {
              const nextAvailMs = lastReq.createdAtMs + cooldownSeconds * 1000;
              if (nextAvailMs > now) {
                const retrySecs = Math.max(
                  1,
                  Math.ceil((nextAvailMs - now) / 1000),
                );
                return [
                  {
                    enqueued: false,
                    job_id: null,
                    job_kind: "on_demand_sync",
                    status: "rate_limited",
                    queued_at: null,
                    next_available_at: new Date(nextAvailMs).toISOString(),
                    retry_after_seconds: retrySecs,
                  },
                ];
              }
            }

            const activeKey = jobs.find(
              (j) =>
                j.idempotencyKey === `on_demand:${connectionId}` &&
                (j.status === "pending" || j.status === "processing"),
            );
            if (activeKey !== undefined) {
              return [
                {
                  enqueued: false,
                  job_id: null,
                  job_kind: "on_demand_sync",
                  status: "rate_limited",
                  queued_at: null,
                  next_available_at: new Date(now + 60_000).toISOString(),
                  retry_after_seconds: 60,
                },
              ];
            }

            const createdJob: StoredJob = {
              id: nextJobId++,
              connectionId: connectionId as string,
              accountId: currentSession.accountId,
              networkCode: conn.networkCode,
              jobKind: "on_demand_sync",
              priority: 20,
              status: "pending",
              idempotencyKey: `on_demand:${connectionId}`,
              createdAtMs: now,
              finishedAtMs: null,
            };
            jobs.push(createdJob);
            audits.push({
              eventType: "social.on_demand_sync_requested",
              subjectType: "social_connection",
              subjectId: connectionId as string,
              payload: {
                networkCode: conn.networkCode,
                jobId: createdJob.id,
              },
            });

            return [
              {
                enqueued: true,
                job_id: String(createdJob.id),
                job_kind: "on_demand_sync",
                status: "pending",
                queued_at: new Date(now).toISOString(),
                next_available_at: new Date(
                  now + cooldownSeconds * 1000,
                ).toISOString(),
                retry_after_seconds: 0,
              },
            ];
          }

          throw new Error(`Unexpected SQL in fake database: ${sqlText}`);
        },
      };

      openTransactions += 1;
      try {
        return await fn(tx);
      } catch (error) {
        connections.clear();
        for (const [key, value] of snapConnections) {
          connections.set(key, value);
        }
        tokens.clear();
        for (const [key, value] of snapTokens) {
          tokens.set(key, value);
        }
        jobs.splice(0, jobs.length, ...snapJobs);
        history.splice(0, history.length, ...snapHistory);
        audits.splice(0, audits.length, ...snapAudits);
        throw error;
      } finally {
        openTransactions -= 1;
      }
    },
  })) as unknown as ConnectionPool["acquire"];

  const database: ApiDatabase = {
    app: appPool,
    elevated: {
      auth: untouchable(
        "influx_auth_login",
        TEST_DATABASE_URLS.AUTH_DATABASE_URL,
      ),
      ops: untouchable("influx_ops_login", TEST_DATABASE_URLS.OPS_DATABASE_URL),
    },
    logger,
  };

  return {
    database,
    providers,
    lines,
    connections,
    tokens,
    jobs,
    history,
    audits,
    sqlCalls,
    get openTransactions() {
      return openTransactions;
    },
    setProviderEnabled(network: string, enabled: boolean) {
      const prov = providers.get(network);
      if (prov !== undefined) {
        prov.isEnabled = enabled;
      }
    },
    setTermsPending(sessionToken: string, pending: boolean) {
      const s = sessions.get(hashToken(sessionToken));
      if (s !== undefined) {
        s.termsPending = pending;
      }
    },
    setSuspended(sessionToken: string, suspended: boolean) {
      const s = sessions.get(hashToken(sessionToken));
      if (s !== undefined) {
        s.suspended = suspended;
      }
    },
    seedConnection(
      conn: StoredConnection,
      withToken = true,
      vault: StoredVault | null = null,
    ) {
      connections.set(conn.id, conn);
      if (withToken) {
        tokens.set(conn.id, { ciphertext: SECRET_ACCESS_TOKEN, vault });
      }
    },
    seedJob(job: Omit<StoredJob, "id">) {
      const created: StoredJob = { ...job, id: nextJobId++ };
      jobs.push(created);
      return created;
    },
  };
}

function makeStubProvider(
  networkCode: "youtube" | "instagram" | "tiktok",
  overrides: {
    isConfigured?: boolean;
    requiredScopes?: readonly string[];
    defaultScopes?: readonly string[];
    revokeToken?: SocialProvider["revokeToken"];
  } = {},
): SocialProvider {
  return {
    networkCode,
    apiVersion: "v3",
    isConfigured: overrides.isConfigured ?? true,
    requiredScopes: overrides.requiredScopes ?? [
      `https://example.test/${networkCode}.readonly`,
    ],
    defaultScopes: overrides.defaultScopes ?? [
      `https://example.test/${networkCode}.readonly`,
    ],
    capabilities: {
      ownershipVerification: true,
      accountMetrics: false,
      contentMetrics: false,
      contentFormatSplit: false,
      demographics: { country: false, age: false, gender: false },
      supportsPartialScopeGrant: true,
      supportsTokenRefresh: true,
      supportsRemoteRevocation: true,
      maxRetentionDaysWithoutRefresh: 30,
      revocationPurgeSlaHours: 24,
    },
    buildAuthorizationUrl() {
      return new URL("https://accounts.example.test/oauth");
    },
    async exchangeAuthorizationCode() {
      return {
        ok: false,
        error: new ProviderError("provider_unavailable", { networkCode }),
      };
    },
    async fetchConnectedIdentity() {
      return {
        ok: false,
        error: new ProviderError("provider_unavailable", { networkCode }),
      };
    },
    async refreshAccessToken() {
      return {
        ok: false,
        error: new ProviderError("provider_unavailable", { networkCode }),
      };
    },
    revokeToken:
      overrides.revokeToken ??
      (async () => {
        return { ok: true, value: null };
      }),
  };
}

let activeApp: ApiServer | undefined;

afterEach(async () => {
  await activeApp?.close();
  activeApp = undefined;
});

function buildTestServer(options: {
  db: ReturnType<typeof createFakeApiDatabase>;
  providers?: SocialProvider[];
  modes?: Partial<
    Record<"youtube" | "instagram" | "tiktok" | "facebook", "disabled" | "live">
  >;
  now?: () => Date;
  cipher?: TokenCipher | null;
}) {
  const logs = captureLogs();
  const registryLogger = createLogger(
    { service: "api", environment: "development", version: "test" },
    logs.destination,
  );
  const tokens = createAuthTokenCodec(TOKEN_SIGNING_SECRET);
  const now = options.now ?? (() => new Date("2026-12-17T10:00:00.000Z"));
  const registry = createSocialProviderRegistry({
    modes: options.modes ?? { youtube: "live", tiktok: "live" },
    providers: options.providers ?? [
      makeStubProvider("youtube", {
        requiredScopes: ["https://www.googleapis.com/auth/youtube.readonly"],
        defaultScopes: [
          "https://www.googleapis.com/auth/youtube.readonly",
          "https://www.googleapis.com/auth/yt-analytics.readonly",
        ],
      }),
      makeStubProvider("instagram"),
      makeStubProvider("tiktok"),
    ],
    now: () => now().getTime(),
    logger: registryLogger,
  });

  activeApp = buildServer(testApiConfig(), {
    logDestination: logs.destination,
    database: options.db.database,
    identity: { now, tokens },
    social: {
      registry,
      cipher: options.cipher ?? null,
      tokens,
      publicWebOrigin: WEB_ORIGIN,
      now,
    },
  });

  return { api: activeApp, logs, registry };
}

type RevokeInput = Parameters<NonNullable<SocialProvider["revokeToken"]>>[0];

type RevokeObservation = {
  token: string;
  tokenTypeHint: string | undefined;
  openTransactions: number;
  tokenStillStored: boolean;
  status: string | undefined;
};

/** What the provider sees at revocation time: proves the call happens after the commit. */
function observeRevoke(
  db: ReturnType<typeof createFakeApiDatabase>,
  input: RevokeInput,
): RevokeObservation {
  return {
    token: input.token,
    tokenTypeHint: input.tokenTypeHint,
    openTransactions: db.openTransactions,
    tokenStillStored: db.tokens.has(CONN_A1_ID),
    status: db.connections.get(CONN_A1_ID)?.status,
  };
}

function providersRevokingWith(
  revokeToken: NonNullable<SocialProvider["revokeToken"]>,
): SocialProvider[] {
  return [
    makeStubProvider("youtube", {
      requiredScopes: ["https://www.googleapis.com/auth/youtube.readonly"],
      defaultScopes: [
        "https://www.googleapis.com/auth/youtube.readonly",
        "https://www.googleapis.com/auth/yt-analytics.readonly",
      ],
      revokeToken,
    }),
    makeStubProvider("instagram"),
    makeStubProvider("tiktok"),
  ];
}

function deleteConnection(api: ApiServer, connectionId: string) {
  return api.inject({
    method: "DELETE",
    url: `/v1/me/social/connections/${connectionId}`,
    headers: {
      "x-influx-internal": WEB_SECRET,
      "sec-fetch-site": "same-origin",
      cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
    },
  });
}

function sampleConnection(
  overrides: Partial<StoredConnection> = {},
): StoredConnection {
  return {
    id: CONN_A1_ID,
    accountId: CREATOR_A_ID,
    socialAccountId: LINE_A1_ID,
    networkCode: "youtube",
    externalAccountId: RAW_EXT_ID_A,
    externalHandle: RAW_HANDLE_A,
    externalDisplayName: RAW_DISPLAY_A,
    externalProfileUrl: RAW_URL_A,
    externalAccountType: "standard",
    status: "connected",
    grantedScopes: [
      "https://www.googleapis.com/auth/youtube.readonly",
      "https://www.googleapis.com/auth/yt-analytics.readonly",
    ],
    connectedAt: "2026-12-16T09:00:00.000Z",
    lastVerifiedAt: "2026-12-16T09:00:00.000Z",
    lastSyncedAt: "2026-12-16T10:00:00.000Z",
    nextSyncAt: "2026-12-17T10:00:00.000Z",
    disconnectedAt: null,
    disconnectReason: null,
    consecutiveFailures: 0,
    lastErrorCode: null,
    ...overrides,
  };
}

describe("social connections list, disconnect and on-demand sync endpoints (SAB-05)", () => {
  it("rejects unauthenticated callers (401), advertisers (404 T14) and pending terms (403) on all 3 routes with no-store", async () => {
    const db = createFakeApiDatabase();
    db.seedConnection(sampleConnection());
    const { api } = buildTestServer({ db });

    const routes: { method: "GET" | "DELETE" | "POST"; url: string }[] = [
      { method: "GET", url: "/v1/me/social/connections" },
      { method: "DELETE", url: `/v1/me/social/connections/${CONN_A1_ID}` },
      { method: "POST", url: `/v1/me/social/connections/${CONN_A1_ID}/sync` },
    ];

    for (const route of routes) {
      const unauth = await api.inject({
        method: route.method,
        url: route.url,
        headers: {
          "x-influx-internal": WEB_SECRET,
          ...(route.method === "GET"
            ? {}
            : { "sec-fetch-site": "same-origin" }),
        },
      });
      expect(unauth.statusCode).toBe(401);
      expect(unauth.headers["cache-control"]).toBe("no-store");

      const adv = await api.inject({
        method: route.method,
        url: route.url,
        headers: {
          "x-influx-internal": WEB_SECRET,
          ...(route.method === "GET"
            ? {}
            : { "sec-fetch-site": "same-origin" }),
          cookie: `${AUTH_COOKIES.webSession}=${SESSION_ADVERTISER}`,
        },
      });
      expect(adv.statusCode).toBe(404);
      expect(adv.json().error.code).toBe("not_found");
      expect(adv.headers["cache-control"]).toBe("no-store");
    }

    db.setTermsPending(SESSION_CREATOR_A, true);
    for (const route of routes) {
      const terms = await api.inject({
        method: route.method,
        url: route.url,
        headers: {
          "x-influx-internal": WEB_SECRET,
          ...(route.method === "GET"
            ? {}
            : { "sec-fetch-site": "same-origin" }),
          cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
        },
      });
      expect(terms.statusCode).toBe(403);
      expect(terms.json().error.code).toBe("terms_acceptance_required");
    }
    expect(db.tokens.size).toBe(1);
    expect(db.jobs).toHaveLength(0);
  });

  it("enforces bodiless DELETE (C-3), write origin (A4) and UUID path params before handlers", async () => {
    const db = createFakeApiDatabase();
    db.seedConnection(sampleConnection());
    const { api } = buildTestServer({ db });

    const withJsonBody = await api.inject({
      method: "DELETE",
      url: `/v1/me/social/connections/${CONN_A1_ID}`,
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        "content-type": "application/json",
      },
      payload: "{}",
    });
    expect(withJsonBody.statusCode).toBe(400);
    expect(withJsonBody.json().error.code).toBe("validation_failed");

    const withRawPayload = await api.inject({
      method: "DELETE",
      url: `/v1/me/social/connections/${CONN_A1_ID}`,
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
      },
      payload: "reason=bypass",
    });
    expect(withRawPayload.statusCode).toBe(400);

    const crossSiteDelete = await api.inject({
      method: "DELETE",
      url: `/v1/me/social/connections/${CONN_A1_ID}`,
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "cross-site",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
    });
    expect(crossSiteDelete.statusCode).toBe(403);

    const badParamDelete = await api.inject({
      method: "DELETE",
      url: "/v1/me/social/connections/not-a-uuid",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
    });
    expect(badParamDelete.statusCode).toBe(400);

    const badParamSync = await api.inject({
      method: "POST",
      url: "/v1/me/social/connections/not-a-uuid/sync",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
    });
    expect(badParamSync.statusCode).toBe(400);
    expect(db.tokens.size).toBe(1);
  });

  it("lists only own connections with missingScopes, combines DB + env kill-switches, and omits dailyQuotaBudget and tokens", async () => {
    const db = createFakeApiDatabase();
    db.seedConnection(
      sampleConnection({
        id: CONN_A1_ID,
        socialAccountId: LINE_A1_ID,
        networkCode: "youtube",
        status: "partial_scopes",
        grantedScopes: ["https://www.googleapis.com/auth/youtube.readonly"],
      }),
    );
    db.seedConnection(
      sampleConnection({
        id: CONN_A2_ID,
        socialAccountId: LINE_A2_ID,
        networkCode: "instagram",
        externalAccountId: "ig_001",
        externalHandle: "@ig_creator_a",
        externalDisplayName: "IG A",
        externalProfileUrl: "https://www.instagram.com/ig_creator_a",
        status: "connected",
        grantedScopes: ["https://example.test/instagram.readonly"],
        connectedAt: "2026-12-16T11:00:00.000Z",
      }),
    );
    db.seedConnection(
      sampleConnection({
        id: CONN_B_ID,
        accountId: CREATOR_B_ID,
        socialAccountId: LINE_B_ID,
        networkCode: "youtube",
        externalAccountId: RAW_EXT_ID_B,
        externalHandle: RAW_HANDLE_B,
      }),
    );

    const { api } = buildTestServer({
      db,
      modes: { youtube: "live", instagram: "disabled", tiktok: "live" },
    });

    const response = await api.inject({
      method: "GET",
      url: "/v1/me/social/connections",
      headers: {
        "x-influx-internal": WEB_SECRET,
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");

    const body = response.json();
    expect(body.connections).toHaveLength(2);
    expect(body.connections.map((c: { id: string }) => c.id)).toEqual([
      CONN_A2_ID,
      CONN_A1_ID,
    ]);
    expect(body.connections[0].missingScopes).toEqual([]);
    expect(body.connections[1].missingScopes).toEqual([
      "https://www.googleapis.com/auth/yt-analytics.readonly",
    ]);
    const listConnectionsSql = db.sqlCalls.find((q) =>
      q.includes("from social.connections"),
    );
    expect(listConnectionsSql).toContain(
      "pg_catalog.to_jsonb(c.granted_scopes) as granted_scopes",
    );
    expect(response.body).not.toContain(CONN_B_ID);
    expect(response.body).not.toContain(RAW_EXT_ID_B);
    expect(response.body).not.toContain(SECRET_ACCESS_TOKEN);
    expect(response.body).not.toContain("dailyQuotaBudget");
    expect(response.body).not.toContain("daily_quota_budget");

    const byNetwork = Object.fromEntries(
      body.providers.map((p: { networkCode: string }) => [p.networkCode, p]),
    );
    // youtube: db=true & registry.isLive=true -> true
    expect(byNetwork.youtube.isEnabled).toBe(true);
    // instagram: db=true & env=disabled -> false
    expect(byNetwork.instagram.isEnabled).toBe(false);
    // tiktok: db=false & env=live -> false
    expect(byNetwork.tiktok.isEnabled).toBe(false);
    // facebook: db=false & unregistered -> false
    expect(byNetwork.facebook.isEnabled).toBe(false);
  });

  it("returns empty connections list alongside configured providers for a creator without connections", async () => {
    const db = createFakeApiDatabase();
    const { api } = buildTestServer({ db });

    const response = await api.inject({
      method: "GET",
      url: "/v1/me/social/connections",
      headers: {
        "x-influx-internal": WEB_SECRET,
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    const body = response.json();
    expect(body.connections).toEqual([]);
    expect(body.providers).toHaveLength(4);
  });

  it("disconnects own connection with 204 bodiless response: wipes tokens, cancels pending jobs, queues revocation_cleanup P0, logs audit, keeps creator_social_accounts (CA-SA04, RG-SA15)", async () => {
    const db = createFakeApiDatabase();
    db.seedConnection(sampleConnection());
    db.seedJob({
      connectionId: CONN_A1_ID,
      accountId: CREATOR_A_ID,
      networkCode: "youtube",
      jobKind: "periodic_sync",
      priority: 50,
      status: "pending",
      idempotencyKey: `periodic:${CONN_A1_ID}:2026-12-17`,
      createdAtMs: Date.parse("2026-12-17T08:00:00.000Z"),
      finishedAtMs: null,
    });
    const { api } = buildTestServer({ db });

    const delRes = await api.inject({
      method: "DELETE",
      url: `/v1/me/social/connections/${CONN_A1_ID}`,
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
    });
    expect(delRes.statusCode).toBe(204);
    expect(delRes.body).toBe("");
    expect(delRes.headers["cache-control"]).toBe("no-store");

    expect(db.tokens.has(CONN_A1_ID)).toBe(false);
    expect(db.connections.get(CONN_A1_ID)?.status).toBe("disconnected");
    expect(db.connections.get(CONN_A1_ID)?.disconnectedAt).toBe(
      "2026-12-17T10:00:00.000Z",
    );
    expect(db.connections.get(CONN_A1_ID)?.nextSyncAt).toBeNull();
    expect(db.lines.has(LINE_A1_ID)).toBe(true);

    expect(db.jobs[0]?.status).toBe("cancelled");
    expect(db.jobs[1]).toMatchObject({
      connectionId: CONN_A1_ID,
      jobKind: "revocation_cleanup",
      priority: 0,
      status: "pending",
    });
    expect(db.history).toEqual([
      {
        connectionId: CONN_A1_ID,
        eventKind: "disconnected",
        actorType: "creator",
        reasonCode: "user_disconnect",
      },
    ]);
    expect(db.audits).toEqual([
      {
        eventType: "social.connection_disconnected",
        subjectType: "social_connection",
        subjectId: CONN_A1_ID,
        payload: { networkCode: "youtube", previousStatus: "connected" },
      },
    ]);

    const listRes = await api.inject({
      method: "GET",
      url: "/v1/me/social/connections",
      headers: {
        "x-influx-internal": WEB_SECRET,
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().connections[0]).toMatchObject({
      id: CONN_A1_ID,
      status: "disconnected",
      disconnectedAt: "2026-12-17T10:00:00.000Z",
    });
  });

  it("treats repeating DELETE on an already disconnected connection as idempotent 204", async () => {
    const db = createFakeApiDatabase();
    db.seedConnection(
      sampleConnection({
        status: "disconnected",
        disconnectedAt: "2026-12-17T09:00:00.000Z",
        nextSyncAt: null,
      }),
      false,
    );
    db.seedJob({
      connectionId: CONN_A1_ID,
      accountId: CREATOR_A_ID,
      networkCode: "youtube",
      jobKind: "revocation_cleanup",
      priority: 0,
      status: "pending",
      idempotencyKey: `revocation_cleanup:${CONN_A1_ID}`,
      createdAtMs: Date.parse("2026-12-17T09:00:00.000Z"),
      finishedAtMs: null,
    });
    const { api } = buildTestServer({ db });

    const delRes = await api.inject({
      method: "DELETE",
      url: `/v1/me/social/connections/${CONN_A1_ID}`,
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
    });
    expect(delRes.statusCode).toBe(204);
    expect(delRes.body).toBe("");
    expect(db.jobs).toHaveLength(1);
    expect(db.history).toHaveLength(0);
    expect(db.audits).toHaveLength(0);
  });

  it("answers 404 on DELETE for unknown or another creator's connection without side effects (T14)", async () => {
    const db = createFakeApiDatabase();
    db.seedConnection(
      sampleConnection({
        id: CONN_B_ID,
        accountId: CREATOR_B_ID,
        socialAccountId: LINE_B_ID,
      }),
    );
    const { api } = buildTestServer({ db });

    for (const targetId of [CONN_B_ID, UNKNOWN_CONN_ID]) {
      const res = await api.inject({
        method: "DELETE",
        url: `/v1/me/social/connections/${targetId}`,
        headers: {
          "x-influx-internal": WEB_SECRET,
          "sec-fetch-site": "same-origin",
          cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
        },
      });
      expect(res.statusCode).toBe(404);
      expect(res.json().error.code).toBe("not_found");
      expect(res.headers["cache-control"]).toBe("no-store");
    }

    expect(db.connections.get(CONN_B_ID)?.status).toBe("connected");
    expect(db.tokens.has(CONN_B_ID)).toBe(true);
    expect(db.audits).toHaveLength(0);
  });

  it("SACT-9: revokes the erased refresh token at the provider after the commit and before the 204, without any token or ciphertext in the logs (RG-SA15)", async () => {
    const cipher = createTokenCipher(parseTokenEncryptionKeys(`v1:${KEY_V1}`));
    const db = createFakeApiDatabase();
    const vault = sealTokens(cipher, {
      accountId: CREATOR_A_ID,
      socialAccountId: LINE_A1_ID,
      networkCode: "youtube",
    });
    db.seedConnection(sampleConnection(), true, vault);
    const calls: RevokeObservation[] = [];
    const { api, logs } = buildTestServer({
      db,
      cipher,
      providers: providersRevokingWith(async (input) => {
        calls.push(observeRevoke(db, input));
        return { ok: true, value: null };
      }),
    });

    const res = await deleteConnection(api, CONN_A1_ID);
    expect(res.statusCode).toBe(204);
    expect(res.body).toBe("");

    expect(calls).toEqual([
      {
        token: SECRET_REFRESH_TOKEN,
        tokenTypeHint: "refresh_token",
        openTransactions: 0,
        tokenStillStored: false,
        status: "disconnected",
      },
    ]);
    const sealed = [vault.access.ciphertext];
    if (vault.refresh !== null) {
      sealed.push(vault.refresh.ciphertext);
    }
    expect(
      valuesFoundIn(logs.text(), [
        SECRET_ACCESS_TOKEN,
        SECRET_REFRESH_TOKEN,
        ...sealed.flatMap((bytes) => [
          bytes.toString("base64"),
          bytes.toString("hex"),
        ]),
      ]),
    ).toEqual([]);
    expect(JSON.stringify(db.audits)).not.toContain("token_ciphertext");
  });

  it("SACT-9: answers 204 with one closed code in the log when the provider refuses, the ciphertext does not decrypt or no cipher is configured", async () => {
    const cipher = createTokenCipher(parseTokenEncryptionKeys(`v1:${KEY_V1}`));
    const aad = {
      accountId: CREATOR_A_ID,
      socialAccountId: LINE_A1_ID,
      networkCode: "youtube",
    };
    const scenarios: {
      vault: StoredVault;
      cipher: TokenCipher | null;
      expectedCalls: number;
      code: string;
    }[] = [
      {
        vault: sealTokens(cipher, aad),
        cipher,
        expectedCalls: 1,
        code: "social.oauth.revoke_failed",
      },
      {
        // Sealed for another line: the worker AAD rejects it.
        vault: sealTokens(cipher, { ...aad, socialAccountId: LINE_A2_ID }),
        cipher,
        expectedCalls: 0,
        code: "token_decryption_failed",
      },
      {
        vault: sealTokens(cipher, aad, false),
        cipher: null,
        expectedCalls: 0,
        code: "cipher_unavailable",
      },
    ];

    for (const scenario of scenarios) {
      const db = createFakeApiDatabase();
      db.seedConnection(sampleConnection(), true, scenario.vault);
      const calls: RevokeObservation[] = [];
      const { api, logs } = buildTestServer({
        db,
        cipher: scenario.cipher,
        providers: providersRevokingWith(async (input) => {
          calls.push(observeRevoke(db, input));
          return {
            ok: false,
            error: new ProviderError("provider_unavailable", {
              networkCode: "youtube",
            }),
          };
        }),
      });

      const res = await deleteConnection(api, CONN_A1_ID);
      expect(res.statusCode, scenario.code).toBe(204);
      expect(res.body).toBe("");
      expect(calls).toHaveLength(scenario.expectedCalls);
      expect(db.connections.get(CONN_A1_ID)?.status).toBe("disconnected");
      const logText = logs.text();
      expect(logText).toContain(scenario.code);
      expect(
        valuesFoundIn(logText, [SECRET_ACCESS_TOKEN, SECRET_REFRESH_TOKEN]),
      ).toEqual([]);
      await api.close();
      activeApp = undefined;
    }
  });

  it("SACT-9: a second DELETE finds no ciphertext left and calls the provider no more", async () => {
    const cipher = createTokenCipher(parseTokenEncryptionKeys(`v1:${KEY_V1}`));
    const db = createFakeApiDatabase();
    db.seedConnection(
      sampleConnection(),
      true,
      sealTokens(
        cipher,
        {
          accountId: CREATOR_A_ID,
          socialAccountId: LINE_A1_ID,
          networkCode: "youtube",
        },
        false,
      ),
    );
    const calls: RevokeObservation[] = [];
    const { api } = buildTestServer({
      db,
      cipher,
      providers: providersRevokingWith(async (input) => {
        calls.push(observeRevoke(db, input));
        return { ok: true, value: null };
      }),
    });

    expect((await deleteConnection(api, CONN_A1_ID)).statusCode).toBe(204);
    expect(calls).toEqual([
      expect.objectContaining({
        token: SECRET_ACCESS_TOKEN,
        tokenTypeHint: "access_token",
      }),
    ]);
    expect((await deleteConnection(api, CONN_A1_ID)).statusCode).toBe(204);
    expect(calls).toHaveLength(1);
    expect(db.tokens.has(CONN_A1_ID)).toBe(false);
  });

  it("queues on-demand sync with 202, priority 20 and 6h nextAvailableAt for connected and partial_scopes connections (RG-SA20)", async () => {
    const db = createFakeApiDatabase();
    db.seedConnection(sampleConnection({ status: "partial_scopes" }));
    const { api } = buildTestServer({ db });

    const res = await api.inject({
      method: "POST",
      url: `/v1/me/social/connections/${CONN_A1_ID}/sync`,
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
    });
    expect(res.statusCode).toBe(202);
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.json()).toEqual({
      connectionId: CONN_A1_ID,
      jobKind: "on_demand_sync",
      status: "pending",
      queuedAt: "2026-12-17T10:00:00.000Z",
      nextAvailableAt: "2026-12-17T16:00:00.000Z",
    });

    expect(db.jobs).toHaveLength(1);
    expect(db.jobs[0]).toMatchObject({
      connectionId: CONN_A1_ID,
      jobKind: "on_demand_sync",
      priority: 20,
      status: "pending",
    });
    expect(db.audits).toEqual([
      {
        eventType: "social.on_demand_sync_requested",
        subjectType: "social_connection",
        subjectId: CONN_A1_ID,
        payload: { networkCode: "youtube", jobId: 1 },
      },
    ]);
  });

  it("enforces the 6-hour per-connection cooldown with 429 rate_limited + Retry-After, then allows after 6h (RG-SA20, T15)", async () => {
    let nowMs = Date.parse("2026-12-17T10:00:00.000Z");
    const db = createFakeApiDatabase({ nowMs: () => nowMs });
    db.seedConnection(sampleConnection());
    const { api } = buildTestServer({ db, now: () => new Date(nowMs) });

    const first = await api.inject({
      method: "POST",
      url: `/v1/me/social/connections/${CONN_A1_ID}/sync`,
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
    });
    expect(first.statusCode).toBe(202);

    // 3 hours later -> still rate limited with ~10,800s Retry-After
    nowMs += 3 * 3600 * 1000;
    const blocked = await api.inject({
      method: "POST",
      url: `/v1/me/social/connections/${CONN_A1_ID}/sync`,
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
    });
    expect(blocked.statusCode).toBe(429);
    expect(blocked.headers["cache-control"]).toBe("no-store");
    expect(blocked.headers["retry-after"]).toBe("10800");
    expect(blocked.json()).toEqual({
      error: {
        code: "rate_limited",
        message: "Too many requests",
        requestId: expect.stringMatching(/^[0-9a-f-]{36}$/),
      },
    });
    expect(db.jobs).toHaveLength(1);

    // Simulate worker completion and advance past the 6h cooldown
    const firstJob = db.jobs[0];
    if (firstJob !== undefined) {
      firstJob.status = "succeeded";
      firstJob.finishedAtMs = nowMs;
    }
    nowMs += 3 * 3600 * 1000 + 1000;
    const second = await api.inject({
      method: "POST",
      url: `/v1/me/social/connections/${CONN_A1_ID}/sync`,
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
    });
    expect(second.statusCode).toBe(202);
    expect(db.jobs).toHaveLength(2);
  });

  it("enforces DB and env provider kill-switches on POST .../sync with 503 social_provider_disabled (RG-SA02)", async () => {
    const db = createFakeApiDatabase();
    db.seedConnection(sampleConnection());
    db.setProviderEnabled("youtube", false);
    const { api: apiDbOff } = buildTestServer({
      db,
      modes: { youtube: "live" },
    });

    const resDbOff = await apiDbOff.inject({
      method: "POST",
      url: `/v1/me/social/connections/${CONN_A1_ID}/sync`,
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
    });
    expect(resDbOff.statusCode).toBe(503);
    expect(resDbOff.json().error.code).toBe("social_provider_disabled");
    expect(db.jobs).toHaveLength(0);
    await apiDbOff.close();
    activeApp = undefined;

    db.setProviderEnabled("youtube", true);
    const { api: apiEnvOff } = buildTestServer({
      db,
      modes: { youtube: "disabled" },
    });
    const resEnvOff = await apiEnvOff.inject({
      method: "POST",
      url: `/v1/me/social/connections/${CONN_A1_ID}/sync`,
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
    });
    expect(resEnvOff.statusCode).toBe(503);
    expect(resEnvOff.json().error.code).toBe("social_provider_disabled");
    expect(db.jobs).toHaveLength(0);
  });

  it("answers 409 conflict when requesting on-demand sync on an inactive connection", async () => {
    const db = createFakeApiDatabase();
    const statuses: StoredConnection["status"][] = [
      "disconnected",
      "reauth_required",
      "revoked",
      "external_unavailable",
      "suspended_by_admin",
    ];
    const { api } = buildTestServer({ db });

    for (const status of statuses) {
      db.seedConnection(
        sampleConnection({
          status,
          disconnectedAt:
            status === "disconnected" ? "2026-12-17T08:00:00.000Z" : null,
        }),
      );
      const res = await api.inject({
        method: "POST",
        url: `/v1/me/social/connections/${CONN_A1_ID}/sync`,
        headers: {
          "x-influx-internal": WEB_SECRET,
          "sec-fetch-site": "same-origin",
          cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
        },
      });
      expect(res.statusCode).toBe(409);
      expect(res.json().error.code).toBe("conflict");
      expect(res.json().error.details).toEqual([
        { path: "connection", issue: status },
      ]);
    }
    expect(db.jobs).toHaveLength(0);
  });

  it("answers 404 on POST .../sync for unknown or foreign connection even when provider is disabled (T14)", async () => {
    const db = createFakeApiDatabase();
    db.seedConnection(
      sampleConnection({
        id: CONN_B_ID,
        accountId: CREATOR_B_ID,
        socialAccountId: LINE_B_ID,
      }),
    );
    db.setProviderEnabled("youtube", false);
    const { api } = buildTestServer({ db, modes: { youtube: "disabled" } });

    for (const targetId of [CONN_B_ID, UNKNOWN_CONN_ID]) {
      const res = await api.inject({
        method: "POST",
        url: `/v1/me/social/connections/${targetId}/sync`,
        headers: {
          "x-influx-internal": WEB_SECRET,
          "sec-fetch-site": "same-origin",
          cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
        },
      });
      expect(res.statusCode).toBe(404);
      expect(res.json().error.code).toBe("not_found");
      expect(res.headers["cache-control"]).toBe("no-store");
    }
    expect(db.jobs).toHaveLength(0);
  });

  it("never leaks tokens, external handles, display names, URLs, or channel IDs in pino logs (T1/T13/D60)", async () => {
    const db = createFakeApiDatabase();
    db.seedConnection(sampleConnection());
    const { api, logs } = buildTestServer({ db });

    expect(
      (
        await api.inject({
          method: "GET",
          url: "/v1/me/social/connections",
          headers: {
            "x-influx-internal": WEB_SECRET,
            cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
          },
        })
      ).statusCode,
    ).toBe(200);

    expect(
      (
        await api.inject({
          method: "POST",
          url: `/v1/me/social/connections/${CONN_A1_ID}/sync`,
          headers: {
            "x-influx-internal": WEB_SECRET,
            "sec-fetch-site": "same-origin",
            cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
          },
        })
      ).statusCode,
    ).toBe(202);

    expect(
      (
        await api.inject({
          method: "DELETE",
          url: `/v1/me/social/connections/${CONN_A1_ID}`,
          headers: {
            "x-influx-internal": WEB_SECRET,
            "sec-fetch-site": "same-origin",
            cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
          },
        })
      ).statusCode,
    ).toBe(204);

    const logText = logs.text();
    expect(
      valuesFoundIn(logText, [
        SECRET_ACCESS_TOKEN,
        RAW_HANDLE_A,
        RAW_DISPLAY_A,
        RAW_URL_A,
        RAW_EXT_ID_A,
        RAW_HANDLE_B,
        RAW_EXT_ID_B,
      ]),
    ).toEqual([]);
  });
});
