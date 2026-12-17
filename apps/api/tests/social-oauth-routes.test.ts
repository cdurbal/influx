// HTTP routes & 3-step OAuth orchestration tests for /v1/me/social/* (SAB-04,
// docs/social-apis/02 §4.2, 03 RG-SA01..RG-SA12, CL-1..CL-6, T13, T14, D60).
// Exercises buildServer() end-to-end via fastify.inject() with a transactional in-memory
// ApiDatabase simulator (rollback/commit + active transaction counter) and real TokenCipher /
// AuthTokenCodec / SocialProviderRegistry. Zero network calls, zero Postgres port required.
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

const KEY_V1 = Buffer.alloc(32, 0x33).toString("base64");
const CREATOR_A_ID = "11111111-1111-4111-8111-111111111111";
const CREATOR_B_ID = "22222222-2222-4222-8222-222222222222";
const ADVERTISER_ID = "33333333-3333-4333-8333-333333333333";
const LINE_A_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const LINE_B_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const RESOLVED_LINE_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const CONN_A_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const CONN_B_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";

const SESSION_CREATOR_A = randomBytes(32).toString("base64url");
const SESSION_CREATOR_B = randomBytes(32).toString("base64url");
const SESSION_ADVERTISER = randomBytes(32).toString("base64url");

const SECRET_CODE = "4/0A-secret-oauth-auth-code-999";
const SECRET_ACCESS_TOKEN = "ya29.secret-access-token-sample-123";
const SECRET_REFRESH_TOKEN = "1//0g-secret-refresh-token-sample-456";
const RAW_HANDLE = "@secret_creator_handle";
const RAW_DISPLAY_NAME = "Secret Creator Display";
const RAW_PROFILE_URL = "https://www.youtube.com/@secret_creator_handle";
const RAW_EXTERNAL_ID = "UC_secret_channel_001";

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

function parsePgTextArrayLiteral(literal: string): string[] {
  if (!literal.startsWith("{") || !literal.endsWith("}")) {
    throw new Error(`Invalid pg text[] literal: ${literal}`);
  }
  const inner = literal.slice(1, -1);
  if (inner === "") {
    return [];
  }
  return [...inner.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((match) =>
    (match[1] ?? "").replace(/\\(.)/g, "$1"),
  );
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

type FakeSession = {
  sessionId: string;
  accountId: string;
  role: "creator" | "advertiser";
  preferredLanguage: "fr" | "en";
  termsPending: boolean;
  suspended: boolean;
};

type StoredState = {
  stateHashHex: string;
  nonceHashHex: string;
  accountId: string;
  socialAccountId: string | null;
  networkCode: string;
  requestedScopes: string[];
  returnContext: string;
  pkceKeyVersion: number;
  pkceIv: Buffer;
  pkceVerifierCiphertext: Buffer;
  pkceTag: Buffer;
  expiresAtMs: number;
  consumedAtMs: number | null;
};

type StoredLine = {
  id: string;
  accountId: string;
  networkCode: string;
  handle: string | null;
  profileUrl: string | null;
};

type StoredConnection = {
  id: string;
  accountId: string;
  socialAccountId: string;
  networkCode: string;
  externalAccountId: string;
  externalHandle: string | null;
  externalDisplayName: string | null;
  externalProfileUrl: string | null;
  externalAccountType: string;
  status: string;
  grantedScopes: string[];
  connectedAt: string;
};

type StoredTokens = {
  connectionId: string;
  keyVersion: number;
  accessTokenIv: Buffer;
  accessTokenCiphertext: Buffer;
  accessTokenTag: Buffer;
  accessTokenExpiresAt: string | null;
  refreshTokenIv: Buffer | null;
  refreshTokenCiphertext: Buffer | null;
  refreshTokenTag: Buffer | null;
  refreshTokenExpiresAt: string | null;
  tokenScopes: string[];
};

type StoredAudit = {
  eventType: string;
  subjectType: string;
  subjectId: string;
  payload: Record<string, unknown>;
};

function hashToken(token: string): string {
  return createHash("sha256")
    .update(Buffer.from(token, "base64url"))
    .digest("hex");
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

  const providers: Record<string, { isEnabled: boolean }> = {
    youtube: { isEnabled: true },
    instagram: { isEnabled: true },
    tiktok: { isEnabled: false },
    facebook: { isEnabled: false },
  };
  let oauthStates = new Map<string, StoredState>();
  let lines = new Map<string, StoredLine>([
    [
      LINE_A_ID,
      {
        id: LINE_A_ID,
        accountId: CREATOR_A_ID,
        networkCode: "youtube",
        handle: "@old_handle",
        profileUrl: null,
      },
    ],
    [
      LINE_B_ID,
      {
        id: LINE_B_ID,
        accountId: CREATOR_B_ID,
        networkCode: "youtube",
        handle: "@other_creator",
        profileUrl: null,
      },
    ],
  ]);
  let connections = new Map<string, StoredConnection>();
  let tokens = new Map<string, StoredTokens>();
  let audits: StoredAudit[] = [];
  let activeTransactions = 0;
  let simulatedCapReachedForAccount: string | null = null;
  let nextResolvedLineId = RESOLVED_LINE_ID;
  let nextConnectionId = CONN_A_ID;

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
      { max: 1, applicationName: "test-social-oauth" },
      logger,
    );
    pool.acquire = () => {
      throw new Error(`Unexpected use of ${role} pool`);
    };
    return pool;
  }

  const appPool = new ConnectionPool(
    { url: TEST_DATABASE_URLS.DATABASE_URL, role: "influx_app", tls: false },
    { max: 1, applicationName: "test-social-oauth-app" },
    logger,
  );

  appPool.acquire = (async () => ({
    async transaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      activeTransactions += 1;
      const snapStates = new Map(
        [...oauthStates.entries()].map(([k, v]) => [k, { ...v }]),
      );
      const snapLines = new Map(
        [...lines.entries()].map(([k, v]) => [k, { ...v }]),
      );
      const snapConnections = new Map(
        [...connections.entries()].map(([k, v]) => [k, { ...v }]),
      );
      const snapTokens = new Map(
        [...tokens.entries()].map(([k, v]) => [k, { ...v }]),
      );
      const snapAudits = audits.map((a) => ({ ...a }));

      let currentSession: FakeSession | null = null;
      let roleTaken: string | null = null;

      const tx = {
        async execute(statement: unknown): Promise<unknown[]> {
          const { sqlText, params } = inspectDrizzleSql(statement);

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

          if (sqlText.includes("from identity.accounts")) {
            if (currentSession === null) {
              return [];
            }
            return [{ preferred_language: currentSession.preferredLanguage }];
          }

          if (sqlText.includes("from social.providers")) {
            const networkCode = params[0] as string;
            const prov = providers[networkCode];
            return prov === undefined
              ? []
              : [{ network_code: networkCode, is_enabled: prov.isEnabled }];
          }

          if (sqlText.includes("social.create_oauth_state")) {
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
            const [
              ,
              stateHash,
              nonceHash,
              networkCode,
              socialAccountId,
              requestedScopesLiteral,
              returnContext,
              pkceKeyVersion,
              pkceIv,
              pkceVerifierCiphertext,
              pkceTag,
              ttlSeconds,
            ] = params;
            const prov = providers[networkCode as string];
            if (prov === undefined || !prov.isEnabled) {
              throw pgSqlError(
                "55000",
                "social_provider_disabled",
                "social_provider_disabled",
              );
            }
            if (socialAccountId !== null) {
              const line = lines.get(socialAccountId as string);
              if (
                line === undefined ||
                line.accountId !== currentSession.accountId
              ) {
                throw pgSqlError("P0002", "social account not found");
              }
              if (line.networkCode !== networkCode) {
                throw pgSqlError(
                  "22023",
                  "social account network mismatch",
                  "network_code",
                );
              }
            }
            const expiresAtMs = nowMs() + Number(ttlSeconds) * 1000;
            const row: StoredState = {
              stateHashHex: Buffer.from(stateHash as Uint8Array).toString(
                "hex",
              ),
              nonceHashHex: Buffer.from(nonceHash as Uint8Array).toString(
                "hex",
              ),
              accountId: currentSession.accountId,
              socialAccountId: socialAccountId as string | null,
              networkCode: networkCode as string,
              requestedScopes: parsePgTextArrayLiteral(
                requestedScopesLiteral as string,
              ),
              returnContext: returnContext as string,
              pkceKeyVersion: pkceKeyVersion as number,
              pkceIv: Buffer.from(pkceIv as Uint8Array),
              pkceVerifierCiphertext: Buffer.from(
                pkceVerifierCiphertext as Uint8Array,
              ),
              pkceTag: Buffer.from(pkceTag as Uint8Array),
              expiresAtMs,
              consumedAtMs: null,
            };
            oauthStates.set(row.stateHashHex, row);
            return [{ expires_at: new Date(expiresAtMs).toISOString() }];
          }

          if (sqlText.includes("social.consume_oauth_state")) {
            if (
              currentSession === null ||
              roleTaken !== "influx_creator" ||
              currentSession.role !== "creator"
            ) {
              throw pgSqlError("42501", "forbidden");
            }
            const [stateHash, nonceHash, networkCode] = params;
            const stateKey = Buffer.from(stateHash as Uint8Array).toString(
              "hex",
            );
            const nonceHex = Buffer.from(nonceHash as Uint8Array).toString(
              "hex",
            );
            const row = oauthStates.get(stateKey);
            if (
              row === undefined ||
              row.accountId !== currentSession.accountId ||
              row.nonceHashHex !== nonceHex ||
              row.networkCode !== networkCode ||
              row.consumedAtMs !== null ||
              row.expiresAtMs <= nowMs()
            ) {
              return [];
            }
            row.consumedAtMs = nowMs();
            return [
              {
                account_id: row.accountId,
                social_account_id: row.socialAccountId,
                network_code: row.networkCode,
                pkce_key_version: row.pkceKeyVersion,
                pkce_iv: row.pkceIv,
                pkce_verifier_ciphertext: row.pkceVerifierCiphertext,
                pkce_tag: row.pkceTag,
                requested_scopes: [...row.requestedScopes],
                return_context: row.returnContext,
              },
            ];
          }

          if (sqlText.includes("social.complete_oauth_connection")) {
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
            const [
              ,
              ,
              ,
              ,
              networkCode,
              socialAccountId,
              externalAccountId,
              externalHandle,
              externalDisplayName,
              externalProfileUrl,
              externalAccountType,
              status,
              grantedScopesLiteral,
            ] = params;

            const prov = providers[networkCode as string];
            if (prov === undefined || !prov.isEnabled) {
              throw pgSqlError(
                "55000",
                "social_provider_disabled",
                "social_provider_disabled",
              );
            }

            let targetConn: StoredConnection | undefined;
            if (socialAccountId !== null) {
              const line = lines.get(socialAccountId as string);
              if (
                line === undefined ||
                line.accountId !== currentSession.accountId
              ) {
                throw pgSqlError("P0002", "social account not found");
              }
              targetConn = [...connections.values()].find(
                (c) => c.socialAccountId === socialAccountId,
              );
              if (targetConn !== undefined) {
                if (targetConn.status === "suspended_by_admin") {
                  throw pgSqlError(
                    "55000",
                    "connection_suspended",
                    "suspended",
                  );
                }
                if (targetConn.externalAccountId !== externalAccountId) {
                  return [
                    {
                      outcome: "external_account_mismatch",
                      connection_id: null,
                      social_account_id: socialAccountId,
                      status: null,
                      connected_at: null,
                      last_verified_at: null,
                      last_synced_at: null,
                      next_sync_at: null,
                      consecutive_failures: null,
                      last_error_code: null,
                    },
                  ];
                }
              }
            }

            const conflict = [...connections.values()].find(
              (c) =>
                c.networkCode === networkCode &&
                c.externalAccountId === externalAccountId &&
                ["connected", "partial_scopes", "reauth_required"].includes(
                  c.status,
                ),
            );
            if (conflict !== undefined) {
              if (conflict.accountId !== currentSession.accountId) {
                audits.push({
                  eventType: "social.duplicate_claim_blocked",
                  subjectType: "social_connection",
                  subjectId: conflict.id,
                  payload: { networkCode, alertCode: "AL71" },
                });
                return [
                  {
                    outcome: "duplicate_claim_blocked",
                    connection_id: null,
                    social_account_id: null,
                    status: null,
                    connected_at: null,
                    last_verified_at: null,
                    last_synced_at: null,
                    next_sync_at: null,
                    consecutive_failures: null,
                    last_error_code: null,
                  },
                ];
              }
              if (
                socialAccountId !== null &&
                (targetConn === undefined || conflict.id !== targetConn.id)
              ) {
                return [
                  {
                    outcome: "duplicate_claim_blocked",
                    connection_id: null,
                    social_account_id: null,
                    status: null,
                    connected_at: null,
                    last_verified_at: null,
                    last_synced_at: null,
                    next_sync_at: null,
                    consecutive_failures: null,
                    last_error_code: null,
                  },
                ];
              }
              if (socialAccountId === null) {
                targetConn = conflict;
              }
            }

            if (simulatedCapReachedForAccount === currentSession.accountId) {
              return [
                {
                  outcome: "connection_limit_reached",
                  connection_id: null,
                  social_account_id: null,
                  status: null,
                  connected_at: null,
                  last_verified_at: null,
                  last_synced_at: null,
                  next_sync_at: null,
                  consecutive_failures: null,
                  last_error_code: null,
                },
              ];
            }

            let resolvedLineId =
              targetConn?.socialAccountId ?? (socialAccountId as string | null);
            if (resolvedLineId === null) {
              resolvedLineId = nextResolvedLineId;
              lines.set(resolvedLineId, {
                id: resolvedLineId,
                accountId: currentSession.accountId,
                networkCode: networkCode as string,
                handle: externalHandle as string | null,
                profileUrl: externalProfileUrl as string | null,
              });
            }

            const nowIso = new Date(nowMs()).toISOString();
            const nextSyncIso = new Date(nowMs() + 24 * 3600_000).toISOString();
            const grantedScopes = parsePgTextArrayLiteral(
              grantedScopesLiteral as string,
            );
            const outcome =
              targetConn === undefined ? "created" : "reconnected";
            const connId = targetConn?.id ?? nextConnectionId;

            connections.set(connId, {
              id: connId,
              accountId: currentSession.accountId,
              socialAccountId: resolvedLineId,
              networkCode: networkCode as string,
              externalAccountId: externalAccountId as string,
              externalHandle: externalHandle as string | null,
              externalDisplayName: externalDisplayName as string | null,
              externalProfileUrl: externalProfileUrl as string | null,
              externalAccountType: externalAccountType as string,
              status: status as string,
              grantedScopes,
              connectedAt: targetConn?.connectedAt ?? nowIso,
            });
            audits.push({
              eventType:
                outcome === "created"
                  ? "social.connection_created"
                  : "social.connection_reconnected",
              subjectType: "social_connection",
              subjectId: connId,
              payload: { networkCode, socialAccountId: resolvedLineId, status },
            });

            return [
              {
                outcome,
                connection_id: connId,
                social_account_id: resolvedLineId,
                status,
                connected_at: targetConn?.connectedAt ?? nowIso,
                last_verified_at: nowIso,
                last_synced_at: null,
                next_sync_at: nextSyncIso,
                consecutive_failures: 0,
                last_error_code: null,
              },
            ];
          }

          if (sqlText.includes("social.upsert_tokens")) {
            if (
              currentSession === null ||
              roleTaken !== "influx_creator" ||
              currentSession.role !== "creator"
            ) {
              throw pgSqlError("42501", "forbidden");
            }
            const [
              connectionId,
              keyVersion,
              accessTokenIv,
              accessTokenCiphertext,
              accessTokenTag,
              accessTokenExpiresAt,
              refreshTokenIv,
              refreshTokenCiphertext,
              refreshTokenTag,
              refreshTokenExpiresAt,
              tokenScopesLiteral,
            ] = params;
            const conn = connections.get(connectionId as string);
            if (
              conn === undefined ||
              conn.accountId !== currentSession.accountId
            ) {
              throw pgSqlError("42501", "forbidden");
            }
            tokens.set(connectionId as string, {
              connectionId: connectionId as string,
              keyVersion: Number(keyVersion),
              accessTokenIv: Buffer.from(accessTokenIv as Uint8Array),
              accessTokenCiphertext: Buffer.from(
                accessTokenCiphertext as Uint8Array,
              ),
              accessTokenTag: Buffer.from(accessTokenTag as Uint8Array),
              accessTokenExpiresAt: accessTokenExpiresAt as string | null,
              refreshTokenIv:
                refreshTokenIv === null
                  ? null
                  : Buffer.from(refreshTokenIv as Uint8Array),
              refreshTokenCiphertext:
                refreshTokenCiphertext === null
                  ? null
                  : Buffer.from(refreshTokenCiphertext as Uint8Array),
              refreshTokenTag:
                refreshTokenTag === null
                  ? null
                  : Buffer.from(refreshTokenTag as Uint8Array),
              refreshTokenExpiresAt: refreshTokenExpiresAt as string | null,
              tokenScopes: parsePgTextArrayLiteral(
                tokenScopesLiteral as string,
              ),
            });
            return [];
          }

          throw new Error(`Unexpected SQL in fake database: ${sqlText}`);
        },
      };

      try {
        return await fn(tx);
      } catch (error) {
        oauthStates = snapStates;
        lines = snapLines;
        connections = snapConnections;
        tokens = snapTokens;
        audits = snapAudits;
        throw error;
      } finally {
        activeTransactions -= 1;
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
    sessions,
    providers,
    oauthStates,
    connections,
    tokens,
    audits,
    getActiveTransactions: () => activeTransactions,
    setProviderEnabled(network: string, enabled: boolean) {
      providers[network] = { isEnabled: enabled };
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
    seedActiveConnection(conn: StoredConnection) {
      connections.set(conn.id, conn);
    },
    setCapReachedFor(accountId: string | null) {
      simulatedCapReachedForAccount = accountId;
    },
    setNextIds(lineId: string, connId: string) {
      nextResolvedLineId = lineId;
      nextConnectionId = connId;
    },
    resetCollections() {
      oauthStates.clear();
      connections.clear();
      tokens.clear();
      audits.length = 0;
    },
  };
}

function cookieValueFromSetCookie(
  headers: Record<string, unknown>,
  name: string,
): { value: string; raw: string } | null {
  const header = headers["set-cookie"];
  const list = Array.isArray(header) ? header : header ? [header] : [];
  for (const raw of list) {
    if (typeof raw === "string" && raw.startsWith(`${name}=`)) {
      const eq = raw.indexOf("=");
      const semi = raw.indexOf(";");
      const value = raw.slice(eq + 1, semi === -1 ? raw.length : semi);
      return { value: decodeURIComponent(value), raw };
    }
  }
  return null;
}

let activeApp: ApiServer | undefined;

afterEach(async () => {
  await activeApp?.close();
  activeApp = undefined;
});

function createYoutubeTestProvider(
  db: ReturnType<typeof createFakeApiDatabase>,
  overrides: {
    exchange?: SocialProvider["exchangeAuthorizationCode"];
    identity?: SocialProvider["fetchConnectedIdentity"];
    revoke?: NonNullable<SocialProvider["revokeToken"]>;
  } = {},
) {
  const calls = {
    exchange: 0,
    identity: 0,
    revoke: [] as { token: string; tokenTypeHint: string }[],
  };

  const provider: SocialProvider = {
    networkCode: "youtube",
    apiVersion: "v3",
    isConfigured: true,
    defaultScopes: [
      "https://www.googleapis.com/auth/youtube.readonly",
      "https://www.googleapis.com/auth/yt-analytics.readonly",
    ],
    requiredScopes: ["https://www.googleapis.com/auth/youtube.readonly"],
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
    buildAuthorizationUrl(input) {
      const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      url.searchParams.set("state", input.state);
      url.searchParams.set("code_challenge", input.codeChallenge);
      url.searchParams.set("code_challenge_method", "S256");
      url.searchParams.set("redirect_uri", input.redirectUri);
      url.searchParams.set("hl", input.locale);
      url.searchParams.set("scope", input.requestedScopes.join(" "));
      return url;
    },
    async exchangeAuthorizationCode(input) {
      expect(db.getActiveTransactions()).toBe(0);
      calls.exchange += 1;
      if (overrides.exchange) {
        return overrides.exchange(input);
      }
      return {
        ok: true,
        value: {
          accessToken: SECRET_ACCESS_TOKEN,
          refreshToken: SECRET_REFRESH_TOKEN,
          accessTokenExpiresAt: new Date("2026-12-17T11:00:00.000Z"),
          refreshTokenExpiresAt: null,
          grantedScopes: [
            "https://www.googleapis.com/auth/youtube.readonly",
            "https://www.googleapis.com/auth/yt-analytics.readonly",
          ],
          tokenType: "Bearer",
        },
      };
    },
    async refreshAccessToken() {
      return {
        ok: false,
        error: new ProviderError("provider_unavailable", {
          networkCode: "youtube",
          reasonCode: "not_used_in_oauth_routes",
        }),
      };
    },
    async fetchConnectedIdentity(input) {
      expect(db.getActiveTransactions()).toBe(0);
      calls.identity += 1;
      if (overrides.identity) {
        return overrides.identity(input);
      }
      return {
        ok: true,
        value: {
          externalAccountId: RAW_EXTERNAL_ID,
          externalHandle: RAW_HANDLE,
          externalDisplayName: RAW_DISPLAY_NAME,
          externalProfileUrl: RAW_PROFILE_URL,
          externalAccountType: "standard",
        },
      };
    },
    async revokeToken(input) {
      expect(db.getActiveTransactions()).toBe(0);
      calls.revoke.push(input);
      if (overrides.revoke) {
        return overrides.revoke(input);
      }
      return { ok: true, value: null };
    },
  };

  return { provider, calls };
}

function buildTestServer(options: {
  db: ReturnType<typeof createFakeApiDatabase>;
  providers?: SocialProvider[];
  modes?: { youtube?: "disabled" | "live"; instagram?: "disabled" | "live" };
  now?: () => Date;
}) {
  const logs = captureLogs();
  const registryLogger = createLogger(
    { service: "api", environment: "development", version: "test" },
    logs.destination,
  );
  const cipher = createTokenCipher(parseTokenEncryptionKeys(`v1:${KEY_V1}`));
  const tokens = createAuthTokenCodec(TOKEN_SIGNING_SECRET);
  const now = options.now ?? (() => new Date("2026-12-17T10:00:00.000Z"));
  const registry = createSocialProviderRegistry({
    modes: options.modes ?? { youtube: "live", instagram: "live" },
    providers: options.providers ?? [],
    now: () => now().getTime(),
    logger: registryLogger,
  });

  activeApp = buildServer(testApiConfig(), {
    logDestination: logs.destination,
    database: options.db.database,
    identity: { now, tokens },
    social: {
      registry,
      cipher,
      tokens,
      publicWebOrigin: WEB_ORIGIN,
      now,
    },
  });
  return { api: activeApp, logs, cipher, tokens, registry };
}

describe("social OAuth start and complete endpoints (SAB-04)", () => {
  it("rejects unauthenticated callers (401), advertisers (404 T14) and pending terms (403) without setting OAuth cookies", async () => {
    const db = createFakeApiDatabase();
    const { provider } = createYoutubeTestProvider(db);
    const { api } = buildTestServer({ db, providers: [provider] });

    const unauthStart = await api.inject({
      method: "POST",
      url: "/v1/me/social/connections/youtube/oauth/start",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
      },
      payload: {},
    });
    expect(unauthStart.statusCode).toBe(401);
    expect(unauthStart.headers["set-cookie"]).toBeUndefined();

    const advStart = await api.inject({
      method: "POST",
      url: "/v1/me/social/connections/youtube/oauth/start",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_ADVERTISER}`,
      },
      payload: {},
    });
    expect(advStart.statusCode).toBe(404);
    expect(advStart.json().error.code).toBe("not_found");
    expect(advStart.headers["set-cookie"]).toBeUndefined();

    const advComplete = await api.inject({
      method: "POST",
      url: "/v1/me/social/oauth/youtube/complete",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_ADVERTISER}; ${AUTH_COOKIES.socialOauth}=dummy`,
      },
      payload: { code: "c", state: "s" },
    });
    expect(advComplete.statusCode).toBe(404);
    expect(advComplete.headers["set-cookie"]).toBeUndefined();

    db.setTermsPending(SESSION_CREATOR_A, true);
    const termsStart = await api.inject({
      method: "POST",
      url: "/v1/me/social/connections/youtube/oauth/start",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
      payload: {},
    });
    expect(termsStart.statusCode).toBe(403);
    expect(termsStart.json().error.code).toBe("terms_acceptance_required");
  });

  it("enforces DB providers.is_enabled and env registry.isLive kill-switches with 503 social_provider_disabled", async () => {
    const db = createFakeApiDatabase();
    const { provider } = createYoutubeTestProvider(db);
    db.setProviderEnabled("youtube", false);
    const { api: apiDbDisabled } = buildTestServer({
      db,
      providers: [provider],
      modes: { youtube: "live" },
    });

    const resDbOff = await apiDbDisabled.inject({
      method: "POST",
      url: "/v1/me/social/connections/youtube/oauth/start",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
      payload: {},
    });
    expect(resDbOff.statusCode).toBe(503);
    expect(resDbOff.json().error.code).toBe("social_provider_disabled");
    expect(db.oauthStates.size).toBe(0);
    await apiDbDisabled.close();
    activeApp = undefined;

    db.setProviderEnabled("youtube", true);
    const { api: apiEnvDisabled } = buildTestServer({
      db,
      providers: [provider],
      modes: { youtube: "disabled" },
    });
    const resEnvOff = await apiEnvDisabled.inject({
      method: "POST",
      url: "/v1/me/social/connections/youtube/oauth/start",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
      payload: {},
    });
    expect(resEnvOff.statusCode).toBe(503);
    expect(resEnvOff.json().error.code).toBe("social_provider_disabled");
  });

  it("rejects foreign socialAccountId with 404 (T14) and mismatched network with 400 validation_failed on start", async () => {
    const db = createFakeApiDatabase();
    const { provider } = createYoutubeTestProvider(db);
    const instagramProvider: SocialProvider = {
      ...provider,
      networkCode: "instagram",
    };
    const { api } = buildTestServer({
      db,
      providers: [provider, instagramProvider],
      modes: { youtube: "live", instagram: "live" },
    });

    const foreignLine = await api.inject({
      method: "POST",
      url: "/v1/me/social/connections/youtube/oauth/start",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
      payload: { socialAccountId: LINE_B_ID },
    });
    expect(foreignLine.statusCode).toBe(404);

    const wrongNet = await api.inject({
      method: "POST",
      url: "/v1/me/social/connections/instagram/oauth/start",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
      payload: { socialAccountId: LINE_A_ID },
    });
    expect(wrongNet.statusCode).toBe(400);
    expect(wrongNet.json().error.code).toBe("validation_failed");
    expect(wrongNet.json().error.details).toEqual([
      { path: "socialAccountId", issue: "network_mismatch" },
    ]);
  });

  it("starts OAuth with PKCE S256, server-owned redirect_uri, creator locale, no-store, and __Host-influx-social-oauth cookie (SameSite=Lax, Max-Age=600)", async () => {
    const db = createFakeApiDatabase();
    const { provider } = createYoutubeTestProvider(db);
    const { api } = buildTestServer({ db, providers: [provider] });

    const startRes = await api.inject({
      method: "POST",
      url: "/v1/me/social/connections/youtube/oauth/start",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
      payload: { returnContext: "profile_step3_network" },
    });
    expect(startRes.statusCode).toBe(200);
    expect(startRes.headers["cache-control"]).toBe("no-store");

    const body = startRes.json();
    expect(body.networkCode).toBe("youtube");
    expect(body.returnContext).toBe("profile_step3_network");
    expect(body.requestedScopes).toEqual([
      "https://www.googleapis.com/auth/youtube.readonly",
      "https://www.googleapis.com/auth/yt-analytics.readonly",
    ]);
    expect("state" in body).toBe(false);
    expect("nonce" in body).toBe(false);
    expect("codeVerifier" in body).toBe(false);

    const authUrl = new URL(body.authorizationUrl as string);
    expect(authUrl.searchParams.get("redirect_uri")).toBe(
      `${WEB_ORIGIN}/api/social/oauth/youtube/callback`,
    );
    expect(authUrl.searchParams.get("hl")).toBe("fr");
    expect(authUrl.searchParams.get("code_challenge_method")).toBe("S256");
    expect(authUrl.searchParams.get("state")).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const cookie = cookieValueFromSetCookie(
      startRes.headers,
      AUTH_COOKIES.socialOauth,
    );
    expect(cookie).not.toBeNull();
    expect(cookie?.raw).toContain("HttpOnly");
    expect(cookie?.raw).toContain("Secure");
    expect(cookie?.raw).toContain("SameSite=Lax");
    expect(cookie?.raw).toContain("Max-Age=600");
    expect(cookie?.raw).toContain("Path=/");
    expect(cookie?.raw).not.toContain("Domain=");
  });

  it("completes OAuth in 3 steps (0 HTTP in tx), resolves socialAccountId, binds AAD + distinct IVs, and clears the OAuth cookie", async () => {
    const db = createFakeApiDatabase();
    const { provider, calls } = createYoutubeTestProvider(db);
    const { api, cipher } = buildTestServer({ db, providers: [provider] });

    const startRes = await api.inject({
      method: "POST",
      url: "/v1/me/social/connections/youtube/oauth/start",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
      payload: { returnContext: "networks_hub" },
    });
    const startCookie = cookieValueFromSetCookie(
      startRes.headers,
      AUTH_COOKIES.socialOauth,
    );
    const state = new URL(startRes.json().authorizationUrl).searchParams.get(
      "state",
    );

    const completeRes = await api.inject({
      method: "POST",
      url: "/v1/me/social/oauth/youtube/complete",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}; ${AUTH_COOKIES.socialOauth}=${startCookie?.value}`,
      },
      payload: { code: SECRET_CODE, state },
    });
    expect(completeRes.statusCode).toBe(200);
    expect(completeRes.headers["cache-control"]).toBe("no-store");
    expect(calls.exchange).toBe(1);
    expect(calls.identity).toBe(1);
    expect(db.getActiveTransactions()).toBe(0);

    const cleared = cookieValueFromSetCookie(
      completeRes.headers,
      AUTH_COOKIES.socialOauth,
    );
    expect(cleared?.raw).toContain("Max-Age=0");

    const completed = completeRes.json();
    expect(completed.outcome).toBe("connected");
    expect(completed.returnContext).toBe("networks_hub");
    expect(completed.connection.socialAccountId).toBe(RESOLVED_LINE_ID);
    expect(completed.connection.missingScopes).toEqual([]);
    expect(completed.connection.status).toBe("connected");

    const storedTokens = db.tokens.get(completed.connection.id);
    expect(storedTokens).toBeDefined();
    expect(
      storedTokens?.accessTokenIv.equals(
        storedTokens?.refreshTokenIv ?? Buffer.alloc(0),
      ),
    ).toBe(false);
    expect(
      cipher.decrypt(
        {
          keyVersion: storedTokens?.keyVersion ?? 0,
          iv: storedTokens?.accessTokenIv ?? Buffer.alloc(0),
          ciphertext: storedTokens?.accessTokenCiphertext ?? Buffer.alloc(0),
          authTag: storedTokens?.accessTokenTag ?? Buffer.alloc(0),
        },
        {
          accountId: CREATOR_A_ID,
          socialAccountId: RESOLVED_LINE_ID,
          networkCode: "youtube",
          tokenKind: "access_token",
        },
      ),
    ).toBe(SECRET_ACCESS_TOKEN);
    expect(
      cipher.decrypt(
        {
          keyVersion: storedTokens?.keyVersion ?? 0,
          iv: storedTokens?.refreshTokenIv ?? Buffer.alloc(0),
          ciphertext: storedTokens?.refreshTokenCiphertext ?? Buffer.alloc(0),
          authTag: storedTokens?.refreshTokenTag ?? Buffer.alloc(0),
        },
        {
          accountId: CREATOR_A_ID,
          socialAccountId: RESOLVED_LINE_ID,
          networkCode: "youtube",
          tokenKind: "refresh_token",
        },
      ),
    ).toBe(SECRET_REFRESH_TOKEN);
  });

  it("accepts partial_scopes when required identity scope is granted and lists missing optional scopes (RG-SA11)", async () => {
    const db = createFakeApiDatabase();
    const { provider } = createYoutubeTestProvider(db, {
      async exchange() {
        return {
          ok: true,
          value: {
            accessToken: SECRET_ACCESS_TOKEN,
            refreshToken: null,
            accessTokenExpiresAt: new Date("2026-12-17T11:00:00.000Z"),
            refreshTokenExpiresAt: null,
            grantedScopes: ["https://www.googleapis.com/auth/youtube.readonly"],
            tokenType: "Bearer",
          },
        };
      },
    });
    const { api } = buildTestServer({ db, providers: [provider] });

    const startRes = await api.inject({
      method: "POST",
      url: "/v1/me/social/connections/youtube/oauth/start",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
      payload: { socialAccountId: LINE_A_ID },
    });
    const startCookie = cookieValueFromSetCookie(
      startRes.headers,
      AUTH_COOKIES.socialOauth,
    );
    const state = new URL(startRes.json().authorizationUrl).searchParams.get(
      "state",
    );

    const completeRes = await api.inject({
      method: "POST",
      url: "/v1/me/social/oauth/youtube/complete",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}; ${AUTH_COOKIES.socialOauth}=${startCookie?.value}`,
      },
      payload: { code: SECRET_CODE, state },
    });
    expect(completeRes.statusCode).toBe(200);
    const body = completeRes.json();
    expect(body.outcome).toBe("partial_scopes");
    expect(body.connection.status).toBe("partial_scopes");
    expect(body.connection.socialAccountId).toBe(LINE_A_ID);
    expect(body.connection.missingScopes).toEqual([
      "https://www.googleapis.com/auth/yt-analytics.readonly",
    ]);
  });

  it("handles access_denied by consuming state, clearing cookie, making 0 HTTP calls, and returning 200 cancelled", async () => {
    const db = createFakeApiDatabase();
    const { provider, calls } = createYoutubeTestProvider(db);
    const { api } = buildTestServer({ db, providers: [provider] });

    const startRes = await api.inject({
      method: "POST",
      url: "/v1/me/social/connections/youtube/oauth/start",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
      payload: { returnContext: "profile_step3_network" },
    });
    const startCookie = cookieValueFromSetCookie(
      startRes.headers,
      AUTH_COOKIES.socialOauth,
    );
    const state = new URL(startRes.json().authorizationUrl).searchParams.get(
      "state",
    );

    const cancelRes = await api.inject({
      method: "POST",
      url: "/v1/me/social/oauth/youtube/complete",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}; ${AUTH_COOKIES.socialOauth}=${startCookie?.value}`,
      },
      payload: { error: "access_denied", state },
    });
    expect(cancelRes.statusCode).toBe(200);
    expect(cancelRes.json()).toEqual({
      outcome: "cancelled",
      returnContext: "profile_step3_network",
      connection: null,
    });
    expect(calls.exchange).toBe(0);
    expect(calls.identity).toBe(0);
    expect(
      cookieValueFromSetCookie(cancelRes.headers, AUTH_COOKIES.socialOauth)
        ?.raw,
    ).toContain("Max-Age=0");

    // Replaying the same cancelled callback is rejected cleanly (CL-2).
    const replayRes = await api.inject({
      method: "POST",
      url: "/v1/me/social/oauth/youtube/complete",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}; ${AUTH_COOKIES.socialOauth}=${startCookie?.value}`,
      },
      payload: { error: "access_denied", state },
    });
    expect(replayRes.statusCode).toBe(400);
    expect(replayRes.json().error.code).toBe("oauth_state_mismatch");
  });

  it("rejects missing/tampered/cross-network/cross-account cookie or state replay with 400 oauth_state_mismatch and clears cookie (CL-1, CL-2)", async () => {
    const db = createFakeApiDatabase();
    const { provider, calls } = createYoutubeTestProvider(db);
    const instagramProvider: SocialProvider = {
      ...provider,
      networkCode: "instagram",
    };
    const { api } = buildTestServer({
      db,
      providers: [provider, instagramProvider],
      modes: { youtube: "live", instagram: "live" },
    });

    const startRes = await api.inject({
      method: "POST",
      url: "/v1/me/social/connections/youtube/oauth/start",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
      payload: {},
    });
    const startCookie = cookieValueFromSetCookie(
      startRes.headers,
      AUTH_COOKIES.socialOauth,
    );
    const state = new URL(startRes.json().authorizationUrl).searchParams.get(
      "state",
    );

    // 1. Missing cookie
    const noCookie = await api.inject({
      method: "POST",
      url: "/v1/me/social/oauth/youtube/complete",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
      payload: { code: SECRET_CODE, state },
    });
    expect(noCookie.statusCode).toBe(400);
    expect(noCookie.json().error.code).toBe("oauth_state_mismatch");
    expect(
      cookieValueFromSetCookie(noCookie.headers, AUTH_COOKIES.socialOauth)?.raw,
    ).toContain("Max-Age=0");

    // 2. Tampered cookie
    const tamperedCookie = await api.inject({
      method: "POST",
      url: "/v1/me/social/oauth/youtube/complete",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}; ${AUTH_COOKIES.socialOauth}=${startCookie?.value}tamper`,
      },
      payload: { code: SECRET_CODE, state },
    });
    expect(tamperedCookie.statusCode).toBe(400);
    expect(tamperedCookie.json().error.code).toBe("oauth_state_mismatch");

    // 3. Wrong network route vs cookie network
    const wrongNet = await api.inject({
      method: "POST",
      url: "/v1/me/social/oauth/instagram/complete",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}; ${AUTH_COOKIES.socialOauth}=${startCookie?.value}`,
      },
      payload: { code: SECRET_CODE, state },
    });
    expect(wrongNet.statusCode).toBe(400);
    expect(wrongNet.json().error.code).toBe("oauth_state_mismatch");

    // 4. Different creator account session (CSRF / session fixation)
    const wrongAccount = await api.inject({
      method: "POST",
      url: "/v1/me/social/oauth/youtube/complete",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_B}; ${AUTH_COOKIES.socialOauth}=${startCookie?.value}`,
      },
      payload: { code: SECRET_CODE, state },
    });
    expect(wrongAccount.statusCode).toBe(400);
    expect(wrongAccount.json().error.code).toBe("oauth_state_mismatch");

    // Original creator can still complete once, then replay fails.
    const okRes = await api.inject({
      method: "POST",
      url: "/v1/me/social/oauth/youtube/complete",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}; ${AUTH_COOKIES.socialOauth}=${startCookie?.value}`,
      },
      payload: { code: SECRET_CODE, state },
    });
    expect(okRes.statusCode).toBe(200);

    const replayRes = await api.inject({
      method: "POST",
      url: "/v1/me/social/oauth/youtube/complete",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}; ${AUTH_COOKIES.socialOauth}=${startCookie?.value}`,
      },
      payload: { code: SECRET_CODE, state },
    });
    expect(replayRes.statusCode).toBe(400);
    expect(replayRes.json().error.code).toBe("oauth_state_mismatch");
    expect(calls.exchange).toBe(1);
  });

  it("revokes newly issued token and answers 422 when mandatory identity scope is missing", async () => {
    const db = createFakeApiDatabase();
    const { provider, calls } = createYoutubeTestProvider(db, {
      async exchange() {
        return {
          ok: true,
          value: {
            accessToken: SECRET_ACCESS_TOKEN,
            refreshToken: SECRET_REFRESH_TOKEN,
            accessTokenExpiresAt: new Date("2026-12-17T11:00:00.000Z"),
            refreshTokenExpiresAt: null,
            grantedScopes: [
              "https://www.googleapis.com/auth/yt-analytics.readonly",
            ],
            tokenType: "Bearer",
          },
        };
      },
    });
    const { api } = buildTestServer({ db, providers: [provider] });

    const startRes = await api.inject({
      method: "POST",
      url: "/v1/me/social/connections/youtube/oauth/start",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
      payload: {},
    });
    const startCookie = cookieValueFromSetCookie(
      startRes.headers,
      AUTH_COOKIES.socialOauth,
    );
    const state = new URL(startRes.json().authorizationUrl).searchParams.get(
      "state",
    );

    const completeRes = await api.inject({
      method: "POST",
      url: "/v1/me/social/oauth/youtube/complete",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}; ${AUTH_COOKIES.socialOauth}=${startCookie?.value}`,
      },
      payload: { code: SECRET_CODE, state },
    });
    expect(completeRes.statusCode).toBe(422);
    expect(completeRes.json().error.code).toBe("account_type_ineligible");
    expect(calls.identity).toBe(0);
    expect(calls.revoke).toEqual([
      { token: SECRET_REFRESH_TOKEN, tokenTypeHint: "refresh_token" },
    ]);
    expect(db.tokens.size).toBe(0);
  });

  it("maps fetchConnectedIdentity account_not_found -> 404 (CL-3), account_type_ineligible -> 422 (CL-6) and transient -> 503 with token revocation", async () => {
    const scenarios = [
      {
        error: new ProviderError("account_not_found", {
          networkCode: "youtube",
          reasonCode: "no_channel_on_google_account",
        }),
        expectedStatus: 404,
        expectedCode: "not_found",
      },
      {
        error: new ProviderError("account_type_ineligible", {
          networkCode: "youtube",
          reasonCode: "delegated_studio_role",
        }),
        expectedStatus: 422,
        expectedCode: "account_type_ineligible",
      },
      {
        error: new ProviderError("timeout", {
          networkCode: "youtube",
          reasonCode: "request_timeout",
        }),
        expectedStatus: 503,
        expectedCode: "service_unavailable",
      },
    ];

    for (const scenario of scenarios) {
      const db = createFakeApiDatabase();
      const { provider, calls } = createYoutubeTestProvider(db, {
        async identity() {
          return { ok: false, error: scenario.error };
        },
      });
      const { api } = buildTestServer({ db, providers: [provider] });

      const startRes = await api.inject({
        method: "POST",
        url: "/v1/me/social/connections/youtube/oauth/start",
        headers: {
          "x-influx-internal": WEB_SECRET,
          "sec-fetch-site": "same-origin",
          cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
        },
        payload: {},
      });
      const startCookie = cookieValueFromSetCookie(
        startRes.headers,
        AUTH_COOKIES.socialOauth,
      );
      const state = new URL(startRes.json().authorizationUrl).searchParams.get(
        "state",
      );

      const completeRes = await api.inject({
        method: "POST",
        url: "/v1/me/social/oauth/youtube/complete",
        headers: {
          "x-influx-internal": WEB_SECRET,
          "sec-fetch-site": "same-origin",
          cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}; ${AUTH_COOKIES.socialOauth}=${startCookie?.value}`,
        },
        payload: { code: SECRET_CODE, state },
      });
      expect(completeRes.statusCode).toBe(scenario.expectedStatus);
      expect(completeRes.json().error.code).toBe(scenario.expectedCode);
      expect(calls.revoke).toEqual([
        { token: SECRET_REFRESH_TOKEN, tokenTypeHint: "refresh_token" },
      ]);
      expect(db.tokens.size).toBe(0);
      expect(db.connections.size).toBe(0);
      await api.close();
      activeApp = undefined;
    }
  });

  it("blocks duplicate external account claim (RG-SA08, CL-5): commits AL71 audit, stores 0 tokens, revokes token outside tx, logs AL71 without handle/URL/token, returns 409", async () => {
    const db = createFakeApiDatabase();
    db.seedActiveConnection({
      id: CONN_B_ID,
      accountId: CREATOR_B_ID,
      socialAccountId: LINE_B_ID,
      networkCode: "youtube",
      externalAccountId: RAW_EXTERNAL_ID,
      externalHandle: RAW_HANDLE,
      externalDisplayName: RAW_DISPLAY_NAME,
      externalProfileUrl: RAW_PROFILE_URL,
      externalAccountType: "standard",
      status: "connected",
      grantedScopes: ["https://www.googleapis.com/auth/youtube.readonly"],
      connectedAt: "2026-12-16T09:00:00.000Z",
    });

    const { provider, calls } = createYoutubeTestProvider(db, {
      async revoke() {
        return {
          ok: false,
          error: new ProviderError("provider_unavailable", {
            networkCode: "youtube",
            httpStatus: 503,
            reasonCode: "revoke_temp_down",
          }),
        };
      },
    });
    const { api, logs } = buildTestServer({ db, providers: [provider] });

    const startRes = await api.inject({
      method: "POST",
      url: "/v1/me/social/connections/youtube/oauth/start",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
      payload: { socialAccountId: LINE_A_ID },
    });
    const startCookie = cookieValueFromSetCookie(
      startRes.headers,
      AUTH_COOKIES.socialOauth,
    );
    const state = new URL(startRes.json().authorizationUrl).searchParams.get(
      "state",
    );

    const completeRes = await api.inject({
      method: "POST",
      url: "/v1/me/social/oauth/youtube/complete",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}; ${AUTH_COOKIES.socialOauth}=${startCookie?.value}`,
      },
      payload: { code: SECRET_CODE, state },
    });
    expect(completeRes.statusCode).toBe(409);
    expect(completeRes.json().error.code).toBe(
      "external_account_already_linked",
    );
    expect(db.tokens.size).toBe(0);
    expect(calls.revoke).toEqual([
      { token: SECRET_REFRESH_TOKEN, tokenTypeHint: "refresh_token" },
    ]);
    expect(db.audits).toEqual([
      {
        eventType: "social.duplicate_claim_blocked",
        subjectType: "social_connection",
        subjectId: CONN_B_ID,
        payload: { networkCode: "youtube", alertCode: "AL71" },
      },
    ]);
    const logText = logs.text();
    expect(logText).toContain('"alertCode":"AL71"');
    expect(logText).toContain("social.duplicate_claim_blocked");
    expect(
      valuesFoundIn(logText, [
        SECRET_CODE,
        SECRET_ACCESS_TOKEN,
        SECRET_REFRESH_TOKEN,
        RAW_HANDLE,
        RAW_DISPLAY_NAME,
        RAW_PROFILE_URL,
        RAW_EXTERNAL_ID,
        KEY_V1,
      ]),
    ).toEqual([]);
  });

  it("rejects external_account_mismatch (RG-SA09) and connection_limit_reached (RG-SA10) with 409 and outside-tx token revocation", async () => {
    const db = createFakeApiDatabase();
    db.seedActiveConnection({
      id: CONN_A_ID,
      accountId: CREATOR_A_ID,
      socialAccountId: LINE_A_ID,
      networkCode: "youtube",
      externalAccountId: "UC_different_channel",
      externalHandle: "@old_handle",
      externalDisplayName: "Old Channel",
      externalProfileUrl: "https://www.youtube.com/@old_handle",
      externalAccountType: "standard",
      status: "connected",
      grantedScopes: ["https://www.googleapis.com/auth/youtube.readonly"],
      connectedAt: "2026-12-16T09:00:00.000Z",
    });

    const { provider, calls } = createYoutubeTestProvider(db);
    const { api } = buildTestServer({ db, providers: [provider] });

    const start1 = await api.inject({
      method: "POST",
      url: "/v1/me/social/connections/youtube/oauth/start",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
      payload: { socialAccountId: LINE_A_ID },
    });
    const cookie1 = cookieValueFromSetCookie(
      start1.headers,
      AUTH_COOKIES.socialOauth,
    );
    const state1 = new URL(start1.json().authorizationUrl).searchParams.get(
      "state",
    );
    const res1 = await api.inject({
      method: "POST",
      url: "/v1/me/social/oauth/youtube/complete",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}; ${AUTH_COOKIES.socialOauth}=${cookie1?.value}`,
      },
      payload: { code: SECRET_CODE, state: state1 },
    });
    expect(res1.statusCode).toBe(409);
    expect(res1.json().error.code).toBe("external_account_mismatch");
    expect(db.tokens.size).toBe(0);
    expect(calls.revoke).toHaveLength(1);

    db.setCapReachedFor(CREATOR_A_ID);
    const start2 = await api.inject({
      method: "POST",
      url: "/v1/me/social/connections/youtube/oauth/start",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
      payload: {},
    });
    const cookie2 = cookieValueFromSetCookie(
      start2.headers,
      AUTH_COOKIES.socialOauth,
    );
    const state2 = new URL(start2.json().authorizationUrl).searchParams.get(
      "state",
    );
    const res2 = await api.inject({
      method: "POST",
      url: "/v1/me/social/oauth/youtube/complete",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}; ${AUTH_COOKIES.socialOauth}=${cookie2?.value}`,
      },
      payload: { code: SECRET_CODE, state: state2 },
    });
    expect(res2.statusCode).toBe(409);
    expect(res2.json().error.code).toBe("conflict");
    expect(res2.json().error.details).toEqual([
      { path: "connection", issue: "connection_limit_reached" },
    ]);
    expect(db.tokens.size).toBe(0);
    expect(calls.revoke).toHaveLength(2);
  });

  it("never leaks tokens, auth codes, state, PKCE secrets or raw handles in pino logs or error responses (T1/T11/T13/D60)", async () => {
    const db = createFakeApiDatabase();
    const { provider } = createYoutubeTestProvider(db);
    const { api, logs } = buildTestServer({ db, providers: [provider] });

    const startRes = await api.inject({
      method: "POST",
      url: "/v1/me/social/connections/youtube/oauth/start",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
      payload: { socialAccountId: LINE_A_ID },
    });
    const cookie = cookieValueFromSetCookie(
      startRes.headers,
      AUTH_COOKIES.socialOauth,
    );
    const state = new URL(startRes.json().authorizationUrl).searchParams.get(
      "state",
    );

    const completeRes = await api.inject({
      method: "POST",
      url: "/v1/me/social/oauth/youtube/complete",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}; ${AUTH_COOKIES.socialOauth}=${cookie?.value}`,
      },
      payload: { code: SECRET_CODE, state },
    });
    expect(completeRes.statusCode).toBe(200);

    const logText = logs.text();
    expect(
      valuesFoundIn(logText, [
        SECRET_CODE,
        SECRET_ACCESS_TOKEN,
        SECRET_REFRESH_TOKEN,
        RAW_HANDLE,
        RAW_DISPLAY_NAME,
        RAW_PROFILE_URL,
        RAW_EXTERNAL_ID,
        KEY_V1,
        state ?? "",
        cookie?.value ?? "",
      ]),
    ).toEqual([]);
  });

  it("opens the provider circuit after 5 transient failures and answers 503 with Retry-After without calling provider (CL-8)", async () => {
    const db = createFakeApiDatabase();
    const { provider, calls } = createYoutubeTestProvider(db, {
      async exchange() {
        return {
          ok: false,
          error: new ProviderError("timeout", {
            networkCode: "youtube",
            reasonCode: "request_timeout",
          }),
        };
      },
    });
    const { api } = buildTestServer({ db, providers: [provider] });

    for (let index = 0; index < 5; index += 1) {
      const startRes = await api.inject({
        method: "POST",
        url: "/v1/me/social/connections/youtube/oauth/start",
        headers: {
          "x-influx-internal": WEB_SECRET,
          "sec-fetch-site": "same-origin",
          cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
        },
        payload: {},
      });
      const cookie = cookieValueFromSetCookie(
        startRes.headers,
        AUTH_COOKIES.socialOauth,
      );
      const state = new URL(startRes.json().authorizationUrl).searchParams.get(
        "state",
      );
      const res = await api.inject({
        method: "POST",
        url: "/v1/me/social/oauth/youtube/complete",
        headers: {
          "x-influx-internal": WEB_SECRET,
          "sec-fetch-site": "same-origin",
          cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}; ${AUTH_COOKIES.socialOauth}=${cookie?.value}`,
        },
        payload: { code: SECRET_CODE, state },
      });
      expect(res.statusCode).toBe(503);
    }
    expect(calls.exchange).toBe(5);

    const startOpen = await api.inject({
      method: "POST",
      url: "/v1/me/social/connections/youtube/oauth/start",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}`,
      },
      payload: {},
    });
    const cookieOpen = cookieValueFromSetCookie(
      startOpen.headers,
      AUTH_COOKIES.socialOauth,
    );
    const stateOpen = new URL(
      startOpen.json().authorizationUrl,
    ).searchParams.get("state");
    const openRes = await api.inject({
      method: "POST",
      url: "/v1/me/social/oauth/youtube/complete",
      headers: {
        "x-influx-internal": WEB_SECRET,
        "sec-fetch-site": "same-origin",
        cookie: `${AUTH_COOKIES.webSession}=${SESSION_CREATOR_A}; ${AUTH_COOKIES.socialOauth}=${cookieOpen?.value}`,
      },
      payload: { code: SECRET_CODE, state: stateOpen },
    });
    expect(openRes.statusCode).toBe(503);
    expect(openRes.headers["retry-after"]).toBe("60");
    expect(calls.exchange).toBe(5);
  });
});
