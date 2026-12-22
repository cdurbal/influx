// Unit & orchestration tests for E-7 `social.sync_accounts` & E-9 `social.purge_retention`
// worker loops (sab/07.md; docs/social-apis/02 §4.1–4.4, 03 RG-SA14, RG-SA20..24, RG-SA34,
// CL-7..CL-9, DG-6, DG-10, D60, T13).
// Runs against a transactional in-memory WorkerDatabase simulator implementing the 8 worker doors
// of 0415/0417 and 3 vault doors of 0413, plus real TokenCipher, SocialProviderRegistry and pino
// redaction/capture. Proves 0 HTTP calls inside SQL transactions and 0 secret/handle leakage.
import { valuesFoundIn } from "@influx/test-kit/logs";
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { ConnectionPool, type WorkerDatabase } from "../src/db/index.ts";
import type {
  NormalizedAccountMetricsSnapshot,
  NormalizedContentBatch,
  NormalizedDemographicsSnapshot,
  OAuthTokenSet,
  ProviderResult,
  SocialProvider,
} from "../src/domains/social/contracts.ts";
import { ProviderError } from "../src/domains/social/errors.ts";
import { createSocialProviderRegistry } from "../src/domains/social/registry.ts";
import { createSocialRetentionWorker } from "../src/domains/social/retention-worker.ts";
import {
  computeRetryDelaySeconds,
  createSocialSyncWorker,
  filterAdultDemographics,
  quotaBucketKeyFor,
  SOCIAL_RETRY_BACKOFF_SECONDS,
} from "../src/domains/social/sync-worker.ts";
import { createLogger } from "../src/platform/logger.ts";
import {
  createTokenCipher,
  parseTokenEncryptionKeys,
} from "../src/platform/token-cipher.ts";
import { captureLogs, TEST_DATABASE_URLS } from "./helpers.ts";

const KEY_V1 = Buffer.alloc(32, 0x41).toString("base64");
const ACCOUNT_ID = "11111111-1111-4111-8111-111111111111";
const SOCIAL_ACCOUNT_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CONN_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const CONN_B_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const SOCIAL_ACCOUNT_B_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const SECRET_ACCESS = "ya29.secret-worker-access-token-001";
const SECRET_ACCESS_2 = "ya29.secret-worker-refreshed-access-002";
const SECRET_REFRESH = "1//0g-secret-worker-refresh-token-001";
const SECRET_REFRESH_2 = "1//0g-secret-worker-refresh-token-002";
const SECRET_HANDLE = "@secret_creator_handle";
const SECRET_URL = "https://www.youtube.com/@secret_creator_handle";
const WORKER_ID = "worker-test-1";
const ISO_UTC_FORMAT = 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"';

function isStringChunk(chunk: unknown): chunk is { value: string[] } {
  return (
    typeof chunk === "object" &&
    chunk !== null &&
    "value" in chunk &&
    Array.isArray((chunk as { value: unknown }).value)
  );
}

function inspectDrizzleSql(statement: unknown): {
  sqlText: string;
  params: unknown[];
} {
  if (typeof statement === "string") {
    return { sqlText: statement, params: [] };
  }
  const params: unknown[] = [];
  let sqlText = "";
  const visit = (node: unknown): void => {
    if (typeof node !== "object" || node === null || !("queryChunks" in node)) {
      return;
    }
    const chunks = (node as { queryChunks: unknown }).queryChunks;
    if (!Array.isArray(chunks)) {
      return;
    }
    for (const chunk of chunks) {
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
    return [];
  }
  const inner = literal.slice(1, -1);
  if (inner === "") {
    return [];
  }
  return [...inner.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((match) =>
    (match[1] ?? "").replace(/\\(.)/g, "$1"),
  );
}

function pgSqlError(code: string, message: string, detail?: string): Error {
  return Object.assign(new Error(message), {
    name: "PostgresError",
    code,
    ...(detail === undefined ? {} : { detail }),
  });
}

type StoredConnection = {
  id: string;
  accountId: string;
  socialAccountId: string;
  networkCode: "youtube" | "instagram" | "tiktok" | "facebook";
  externalAccountId: string;
  status:
    | "connected"
    | "partial_scopes"
    | "reauth_required"
    | "revoked"
    | "disconnected"
    | "external_unavailable"
    | "suspended_by_admin";
  grantedScopes: string[];
  accountActive: boolean;
  providerEnabled: boolean;
  nextSyncAtMs: number | null;
  lastSyncedAtMs: number | null;
  lastVerifiedAtMs: number | null;
  consecutiveFailures: number;
  lastErrorCode: string | null;
};

type StoredTokenRow = {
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

type StoredSyncJob = {
  id: string;
  connectionId: string;
  accountId: string;
  networkCode: "youtube" | "instagram" | "tiktok" | "facebook";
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
  attempts: number;
  maxAttempts: number;
  availableAtMs: number;
  lockedBy: string | null;
  lockedAtMs: number | null;
  startedAtMs: number | null;
  finishedAtMs: number | null;
  quotaUnitsSpent: number;
  errorCode: string | null;
  counts: Record<string, number>;
};

type StoredQuotaBucket = {
  networkCode: string;
  bucketKey: string;
  unitsUsed: number;
  unitsBudget: number;
  pausedUntilMs: number | null;
};

type StoredSnapshot = {
  id: string;
  connectionId: string;
  collectedAtMs: number;
  retentionExpiresAtMs: number | null;
  payload: Record<string, unknown>;
};

type StoredContentItem = {
  connectionId: string;
  externalContentId: string;
  retentionExpiresAtMs: number | null;
  metricsCount: number;
};

type StoredDemoSnapshot = {
  connectionId: string;
  retentionExpiresAtMs: number | null;
  slices: unknown[];
};

type StoredOAuthState = {
  id: string;
  expiresAtMs: number;
};

type AuditRecord = {
  operation: string;
  subjectId: string;
};

type OfficialProjectionCall = {
  connectionId: string;
  accountSnapshotId: string;
  connectionStatus: StoredConnection["status"];
};

type FakeDbState = {
  connections: Map<string, StoredConnection>;
  tokens: Map<string, StoredTokenRow>;
  jobs: StoredSyncJob[];
  quotaBuckets: Map<string, StoredQuotaBucket>;
  accountSnapshots: StoredSnapshot[];
  contentItems: StoredContentItem[];
  demographics: StoredDemoSnapshot[];
  oauthStates: StoredOAuthState[];
  audits: AuditRecord[];
  officialProjections: OfficialProjectionCall[];
  nextJobSeq: number;
  nextSnapSeq: number;
};

function cloneState(src: FakeDbState): FakeDbState {
  return {
    connections: new Map(
      [...src.connections.entries()].map(([k, v]) => [
        k,
        { ...v, grantedScopes: [...v.grantedScopes] },
      ]),
    ),
    tokens: new Map(
      [...src.tokens.entries()].map(([k, v]) => [
        k,
        {
          ...v,
          accessTokenIv: Buffer.from(v.accessTokenIv),
          accessTokenCiphertext: Buffer.from(v.accessTokenCiphertext),
          accessTokenTag: Buffer.from(v.accessTokenTag),
          refreshTokenIv:
            v.refreshTokenIv === null ? null : Buffer.from(v.refreshTokenIv),
          refreshTokenCiphertext:
            v.refreshTokenCiphertext === null
              ? null
              : Buffer.from(v.refreshTokenCiphertext),
          refreshTokenTag:
            v.refreshTokenTag === null ? null : Buffer.from(v.refreshTokenTag),
          tokenScopes: [...v.tokenScopes],
        },
      ]),
    ),
    jobs: src.jobs.map((j) => ({ ...j, counts: { ...j.counts } })),
    quotaBuckets: new Map(
      [...src.quotaBuckets.entries()].map(([k, v]) => [k, { ...v }]),
    ),
    accountSnapshots: src.accountSnapshots.map((s) => ({
      ...s,
      payload: { ...s.payload },
    })),
    contentItems: src.contentItems.map((c) => ({ ...c })),
    demographics: src.demographics.map((d) => ({
      ...d,
      slices: [...d.slices],
    })),
    oauthStates: src.oauthStates.map((s) => ({ ...s })),
    audits: src.audits.map((a) => ({ ...a })),
    officialProjections: src.officialProjections.map((p) => ({ ...p })),
    nextJobSeq: src.nextJobSeq,
    nextSnapSeq: src.nextSnapSeq,
  };
}

class FakeWorkerSocialDb {
  state: FakeDbState = {
    connections: new Map(),
    tokens: new Map(),
    jobs: [],
    quotaBuckets: new Map(),
    accountSnapshots: [],
    contentItems: [],
    demographics: [],
    oauthStates: [],
    audits: [],
    officialProjections: [],
    nextJobSeq: 1,
    nextSnapSeq: 1,
  };
  openTransactions = 0;
  nowMs: number;
  failNextPurge = false;
  sqlCalls: string[] = [];

  constructor(initialNowMs: number) {
    this.nowMs = initialNowMs;
  }

  seedConnection(
    cipher: ReturnType<typeof createTokenCipher>,
    opts: {
      id?: string;
      accountId?: string;
      socialAccountId?: string;
      networkCode?: "youtube" | "instagram";
      status?: StoredConnection["status"];
      accessTokenExpiresAtMs?: number | null;
      refreshToken?: string | null;
      nextSyncAtMs?: number | null;
      providerEnabled?: boolean;
      accountActive?: boolean;
      grantedScopes?: string[];
    } = {},
  ): StoredConnection {
    const id = opts.id ?? CONN_ID;
    const accountId = opts.accountId ?? ACCOUNT_ID;
    const socialAccountId = opts.socialAccountId ?? SOCIAL_ACCOUNT_ID;
    const networkCode = opts.networkCode ?? "youtube";
    const grantedScopes = opts.grantedScopes ?? [
      "https://www.googleapis.com/auth/youtube.readonly",
      "https://www.googleapis.com/auth/yt-analytics.readonly",
    ];
    const conn: StoredConnection = {
      id,
      accountId,
      socialAccountId,
      networkCode,
      externalAccountId: `UC_ext_${id.slice(0, 6)}`,
      status: opts.status ?? "connected",
      grantedScopes,
      accountActive: opts.accountActive ?? true,
      providerEnabled: opts.providerEnabled ?? true,
      nextSyncAtMs: opts.nextSyncAtMs ?? null,
      lastSyncedAtMs: null,
      lastVerifiedAtMs: this.nowMs,
      consecutiveFailures: 0,
      lastErrorCode: null,
    };
    this.state.connections.set(id, conn);

    if (conn.status !== "disconnected") {
      const accEnc = cipher.encrypt(SECRET_ACCESS, {
        accountId,
        socialAccountId,
        networkCode,
        tokenKind: "access_token",
      });
      const refreshPlain =
        opts.refreshToken === undefined ? SECRET_REFRESH : opts.refreshToken;
      const refEnc =
        refreshPlain === null
          ? null
          : cipher.encrypt(refreshPlain, {
              accountId,
              socialAccountId,
              networkCode,
              tokenKind: "refresh_token",
            });
      const expMs =
        opts.accessTokenExpiresAtMs === undefined
          ? this.nowMs + 3_600_000
          : opts.accessTokenExpiresAtMs;
      this.state.tokens.set(id, {
        connectionId: id,
        keyVersion: accEnc.keyVersion,
        accessTokenIv: accEnc.iv,
        accessTokenCiphertext: accEnc.ciphertext,
        accessTokenTag: accEnc.authTag,
        accessTokenExpiresAt:
          expMs === null ? null : new Date(expMs).toISOString(),
        refreshTokenIv: refEnc?.iv ?? null,
        refreshTokenCiphertext: refEnc?.ciphertext ?? null,
        refreshTokenTag: refEnc?.authTag ?? null,
        refreshTokenExpiresAt: null,
        tokenScopes: grantedScopes,
      });
    }
    return conn;
  }

  seedJob(
    opts: Partial<StoredSyncJob> & { connectionId: string },
  ): StoredSyncJob {
    const conn = this.state.connections.get(opts.connectionId);
    if (conn === undefined) {
      throw new Error(`Unknown connection ${opts.connectionId}`);
    }
    const id = String(this.state.nextJobSeq++);
    const job: StoredSyncJob = {
      id,
      connectionId: opts.connectionId,
      accountId: opts.accountId ?? conn.accountId,
      networkCode: opts.networkCode ?? conn.networkCode,
      jobKind: opts.jobKind ?? "initial_sync",
      priority:
        opts.priority ?? (opts.jobKind === "revocation_cleanup" ? 0 : 10),
      status: opts.status ?? "pending",
      idempotencyKey:
        opts.idempotencyKey ?? `${opts.jobKind ?? "initial_sync"}:${id}`,
      attempts: opts.attempts ?? 0,
      maxAttempts: opts.maxAttempts ?? 5,
      availableAtMs: opts.availableAtMs ?? this.nowMs,
      lockedBy: opts.lockedBy ?? null,
      lockedAtMs: opts.lockedAtMs ?? null,
      startedAtMs: opts.startedAtMs ?? null,
      finishedAtMs: opts.finishedAtMs ?? null,
      quotaUnitsSpent: opts.quotaUnitsSpent ?? 0,
      errorCode: opts.errorCode ?? null,
      counts: opts.counts ?? {},
    };
    this.state.jobs.push(job);
    return job;
  }

  job(id: string): StoredSyncJob {
    const found = this.state.jobs.find((j) => j.id === id);
    if (found === undefined) {
      throw new Error(`Unknown job ${id}`);
    }
    return found;
  }

  connection(id: string): StoredConnection {
    const found = this.state.connections.get(id);
    if (found === undefined) {
      throw new Error(`Unknown connection ${id}`);
    }
    return found;
  }

  createDatabase(logger: ReturnType<typeof createLogger>): WorkerDatabase {
    const pool = new ConnectionPool(
      {
        url: TEST_DATABASE_URLS.WORKER_DATABASE_URL,
        role: "influx_worker_login",
        tls: false,
      },
      { max: 1, applicationName: "test" },
      logger,
    );
    const fakeDb = {
      transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
        const snapshot = cloneState(this.state);
        this.openTransactions += 1;
        let roleSet = false;
        const tx = {
          execute: async (stmt: unknown): Promise<unknown[]> => {
            const { sqlText, params } = inspectDrizzleSql(stmt);
            const normalized = sqlText.replace(/\s+/g, " ").trim();
            this.sqlCalls.push(normalized);

            if (normalized.startsWith("select current_user::text")) {
              return [
                {
                  current_user: "influx_worker_login",
                  session_user: "influx_worker_login",
                },
              ];
            }
            if (normalized === "set local role influx_worker") {
              roleSet = true;
              return [];
            }
            if (normalized.startsWith("select pg_catalog.set_config(")) {
              return [];
            }
            if (!roleSet) {
              throw pgSqlError("42501", "role not set");
            }
            if (normalized.startsWith("select audit.append_elevated(")) {
              const operation = String(params[0]);
              const subjectId = String(params[1]);
              this.state.audits.push({ operation, subjectId });
              return [{ append_elevated: this.state.audits.length }];
            }
            return this.#dispatchDoor(normalized, params);
          },
        };
        try {
          const result = await fn(tx);
          return result;
        } catch (error) {
          this.state = snapshot;
          throw error;
        } finally {
          this.openTransactions -= 1;
        }
      },
    };
    pool.acquire = (() =>
      Promise.resolve(fakeDb)) as unknown as ConnectionPool["acquire"];
    return { elevated: { worker: pool }, logger };
  }

  #dispatchDoor(sqlText: string, rawParams: unknown[]): unknown[] {
    const params = rawParams.filter((p) => p !== ISO_UTC_FORMAT);
    if (sqlText.includes("social.recover_stale_sync_jobs(")) {
      const staleSeconds = Number(params[0]);
      const cutoff = this.nowMs - staleSeconds * 1_000;
      const out: unknown[] = [];
      for (const job of this.state.jobs) {
        if (
          job.status === "processing" &&
          job.lockedAtMs !== null &&
          job.lockedAtMs < cutoff
        ) {
          job.status = job.attempts >= job.maxAttempts ? "failed" : "pending";
          job.lockedBy = null;
          job.lockedAtMs = null;
          job.errorCode = "worker_interrupted";
          if (job.status === "failed") {
            job.finishedAtMs = this.nowMs;
          }
          out.push({
            job_id: job.id,
            connection_id: job.connectionId,
            written_status: job.status,
          });
        }
      }
      return out;
    }

    if (sqlText.includes("social.schedule_due_periodic_syncs(")) {
      const limit = Number(params[0]);
      const dayKey = new Date(this.nowMs).toISOString().slice(0, 10);
      const out: unknown[] = [];
      const due = [...this.state.connections.values()]
        .filter(
          (c) =>
            (c.status === "connected" || c.status === "partial_scopes") &&
            c.nextSyncAtMs !== null &&
            c.nextSyncAtMs <= this.nowMs &&
            c.providerEnabled &&
            c.accountActive,
        )
        .slice(0, limit);
      for (const conn of due) {
        conn.nextSyncAtMs = this.nowMs + 24 * 3_600_000;
        const idem = `periodic:${conn.id}:${dayKey}`;
        const exists = this.state.jobs.some(
          (j) =>
            j.idempotencyKey === idem &&
            (j.status === "pending" || j.status === "processing"),
        );
        if (!exists) {
          const job = this.seedJob({
            connectionId: conn.id,
            jobKind: "periodic_sync",
            priority: 50,
            idempotencyKey: idem,
          });
          out.push({
            job_id: job.id,
            connection_id: conn.id,
            network_code: conn.networkCode,
          });
        }
      }
      return out;
    }

    if (sqlText.includes("social.claim_sync_jobs(")) {
      const worker = String(params[0]);
      const limit = Number(params[1]);
      const bucketKeys = JSON.parse(String(params[2])) as Record<
        string,
        string
      >;
      const candidates = this.state.jobs
        .filter((j) => {
          if (j.status !== "pending" || j.availableAtMs > this.nowMs) {
            return false;
          }
          if (j.attempts >= j.maxAttempts) {
            return false;
          }
          const conn = this.state.connections.get(j.connectionId);
          if (conn === undefined) {
            return false;
          }
          const hasProcessing = this.state.jobs.some(
            (other) =>
              other.connectionId === j.connectionId &&
              other.status === "processing",
          );
          if (hasProcessing) {
            return false;
          }
          if (j.jobKind === "revocation_cleanup") {
            return true;
          }
          if (
            !conn.providerEnabled ||
            !conn.accountActive ||
            (conn.status !== "connected" && conn.status !== "partial_scopes")
          ) {
            return false;
          }
          const bKey = bucketKeys[j.networkCode];
          const bucket =
            bKey === undefined
              ? undefined
              : this.state.quotaBuckets.get(`${j.networkCode}:${bKey}`);
          if (
            bucket?.pausedUntilMs !== undefined &&
            bucket.pausedUntilMs !== null &&
            bucket.pausedUntilMs > this.nowMs
          ) {
            return false;
          }
          if (
            j.jobKind !== "initial_sync" &&
            bucket !== undefined &&
            bucket.unitsUsed * 5 >= bucket.unitsBudget * 4
          ) {
            return false;
          }
          return true;
        })
        .sort(
          (a, b) =>
            a.priority - b.priority ||
            a.availableAtMs - b.availableAtMs ||
            Number(a.id) - Number(b.id),
        );

      const claimed: unknown[] = [];
      const claimedConns = new Set<string>();
      for (const job of candidates) {
        if (claimed.length >= limit) {
          break;
        }
        if (claimedConns.has(job.connectionId)) {
          continue;
        }
        claimedConns.add(job.connectionId);
        job.status = "processing";
        job.attempts += 1;
        job.lockedBy = worker;
        job.lockedAtMs = this.nowMs;
        job.startedAtMs ??= this.nowMs;
        claimed.push({
          job_id: job.id,
          connection_id: job.connectionId,
          account_id: job.accountId,
          network_code: job.networkCode,
          job_kind: job.jobKind,
          priority: job.priority,
          attempts: job.attempts,
          max_attempts: job.maxAttempts,
          idempotency_key: job.idempotencyKey,
        });
      }
      return claimed;
    }

    if (sqlText.includes("social.record_quota_usage(")) {
      const networkCode = String(params[0]);
      const bucketKey = String(params[1]);
      const unitsDelta = Number(params[2]);
      const unitsBudget = Number(params[3]);
      const pausedUntilRaw = params[4] as string | null;
      const pausedMs =
        pausedUntilRaw === null ? null : Date.parse(pausedUntilRaw);
      const mapKey = `${networkCode}:${bucketKey}`;
      const existing = this.state.quotaBuckets.get(mapKey);
      const nextUsed = (existing?.unitsUsed ?? 0) + unitsDelta;
      const nextPaused =
        pausedMs === null
          ? (existing?.pausedUntilMs ?? null)
          : existing?.pausedUntilMs == null
            ? pausedMs
            : Math.max(existing.pausedUntilMs, pausedMs);
      const updated: StoredQuotaBucket = {
        networkCode,
        bucketKey,
        unitsUsed: nextUsed,
        unitsBudget,
        pausedUntilMs: nextPaused,
      };
      this.state.quotaBuckets.set(mapKey, updated);
      return [
        {
          network_code: networkCode,
          bucket_key: bucketKey,
          units_used: updated.unitsUsed,
          units_budget: updated.unitsBudget,
          paused_until:
            updated.pausedUntilMs === null
              ? null
              : new Date(updated.pausedUntilMs).toISOString(),
          is_reserved: updated.unitsUsed * 5 >= updated.unitsBudget * 4,
        },
      ];
    }

    if (sqlText.includes("social.complete_sync_job(")) {
      const jobId = String(params[0]);
      const worker = String(params[1]);
      const outcome = String(params[2]) as StoredSyncJob["status"] | "retry";
      const quotaUnitsSpent = Number(params[3]);
      const errorCode = params[4] as string | null;
      const retryInSeconds = params[5] as number | null;
      const consumeAttempt = Boolean(params[6]);
      const counts = JSON.parse(String(params[7])) as Record<string, number>;
      const newConnStatus = params[8] as StoredConnection["status"] | null;

      if (
        outcome === "retry" &&
        (retryInSeconds === null ||
          retryInSeconds < 0 ||
          retryInSeconds > 86_400)
      ) {
        throw pgSqlError("22023", "invalid retryInSeconds");
      }

      const job = this.state.jobs.find((j) => j.id === jobId);
      if (job === undefined) {
        throw pgSqlError("P0002", "sync job not found");
      }
      if (job.status !== "processing" || job.lockedBy !== worker) {
        throw pgSqlError("55000", "stale_lock", "stale_lock");
      }
      const conn = this.state.connections.get(job.connectionId);
      if (conn === undefined) {
        throw pgSqlError("P0002", "connection not found");
      }

      let nextAttempts = job.attempts;
      let writtenStatus: StoredSyncJob["status"];
      if (outcome === "retry") {
        if (!consumeAttempt) {
          nextAttempts = Math.max(0, job.attempts - 1);
          writtenStatus = "pending";
        } else if (job.attempts >= job.maxAttempts) {
          writtenStatus = "failed";
        } else {
          writtenStatus = "pending";
        }
      } else {
        writtenStatus = outcome;
      }

      const effectiveError =
        writtenStatus === "failed" ? (errorCode ?? "sync_failed") : errorCode;
      job.status = writtenStatus;
      job.attempts = nextAttempts;
      if (writtenStatus === "pending") {
        job.availableAtMs = this.nowMs + (retryInSeconds ?? 0) * 1_000;
        job.finishedAtMs = null;
      } else {
        job.finishedAtMs = this.nowMs;
      }
      job.lockedBy = null;
      job.lockedAtMs = null;
      job.quotaUnitsSpent += quotaUnitsSpent;
      job.errorCode = effectiveError;
      job.counts = counts;

      if (writtenStatus === "succeeded" || writtenStatus === "partial") {
        if (
          (newConnStatus === "connected" ||
            newConnStatus === "partial_scopes") &&
          (conn.status === "connected" ||
            conn.status === "partial_scopes" ||
            conn.status === "reauth_required")
        ) {
          conn.status = newConnStatus;
        }
        if (
          (job.jobKind === "initial_sync" ||
            job.jobKind === "periodic_sync" ||
            job.jobKind === "on_demand_sync") &&
          (conn.status === "connected" || conn.status === "partial_scopes")
        ) {
          conn.lastSyncedAtMs = this.nowMs;
          conn.nextSyncAtMs = this.nowMs + 24 * 3_600_000;
          conn.consecutiveFailures = 0;
          conn.lastErrorCode = errorCode;
        } else if (
          job.jobKind === "token_refresh" &&
          (conn.status === "connected" || conn.status === "partial_scopes")
        ) {
          conn.lastVerifiedAtMs = this.nowMs;
          conn.consecutiveFailures = 0;
          conn.lastErrorCode = null;
        }
      } else if (writtenStatus === "pending" && consumeAttempt) {
        if (conn.status === "connected" || conn.status === "partial_scopes") {
          conn.consecutiveFailures += 1;
          conn.lastErrorCode = errorCode;
        }
      } else if (writtenStatus === "failed") {
        if (
          (newConnStatus === "reauth_required" ||
            newConnStatus === "revoked" ||
            newConnStatus === "external_unavailable") &&
          conn.status !== "disconnected" &&
          conn.status !== "suspended_by_admin"
        ) {
          conn.status = newConnStatus;
          conn.nextSyncAtMs = null;
          conn.consecutiveFailures += 1;
          conn.lastErrorCode = effectiveError;
        } else if (
          conn.status === "connected" ||
          conn.status === "partial_scopes"
        ) {
          conn.consecutiveFailures += 1;
          conn.lastErrorCode = effectiveError;
        }
      }

      return [
        {
          job_id: job.id,
          connection_id: job.connectionId,
          written_status: writtenStatus,
          connection_status: conn.status,
        },
      ];
    }

    if (sqlText.includes("social.persist_sync_snapshots(")) {
      const connectionId = String(params[0]);
      const collectedAtMs = Date.parse(String(params[1]));
      const accountSnapshot =
        params[2] === null
          ? null
          : (JSON.parse(String(params[2])) as Record<string, unknown>);
      const contentItems = JSON.parse(String(params[3])) as Array<{
        externalContentId: string;
        metrics: unknown | null;
      }>;
      const demographics = JSON.parse(String(params[4])) as Array<{
        dimension: string;
        distribution: Array<{ code: string }>;
      }>;

      for (const slice of demographics) {
        if (
          slice.dimension === "age" &&
          slice.distribution.some(
            (b) => b.code === "13_17" || b.code === "age13-17",
          )
        ) {
          throw pgSqlError(
            "23514",
            "audience_demographics_snapshots_no_minors",
          );
        }
      }

      const conn = this.state.connections.get(connectionId);
      if (conn === undefined) {
        throw pgSqlError("P0002", "connection not found");
      }
      if (
        !conn.accountActive ||
        (conn.status !== "connected" &&
          conn.status !== "partial_scopes" &&
          conn.status !== "reauth_required")
      ) {
        return [
          {
            persisted: false,
            account_snapshot_id: null,
            content_items_upserted: 0,
            content_metrics_inserted: 0,
            demographics_inserted: 0,
          },
        ];
      }

      const retentionAtMs =
        conn.networkCode === "youtube" ? collectedAtMs + 30 * 86_400_000 : null;
      let snapId: string | null = null;
      if (accountSnapshot !== null) {
        snapId = String(this.state.nextSnapSeq++);
        this.state.accountSnapshots.push({
          id: snapId,
          connectionId,
          collectedAtMs,
          retentionExpiresAtMs: retentionAtMs,
          payload: accountSnapshot,
        });
      }
      let metricsCount = 0;
      for (const item of contentItems) {
        const existing = this.state.contentItems.find(
          (c) =>
            c.connectionId === connectionId &&
            c.externalContentId === item.externalContentId,
        );
        if (existing !== undefined) {
          existing.retentionExpiresAtMs = retentionAtMs;
          if (item.metrics !== null) {
            existing.metricsCount += 1;
            metricsCount += 1;
          }
        } else {
          this.state.contentItems.push({
            connectionId,
            externalContentId: item.externalContentId,
            retentionExpiresAtMs: retentionAtMs,
            metricsCount: item.metrics === null ? 0 : 1,
          });
          if (item.metrics !== null) {
            metricsCount += 1;
          }
        }
      }
      if (demographics.length > 0) {
        this.state.demographics.push({
          connectionId,
          retentionExpiresAtMs: retentionAtMs,
          slices: demographics,
        });
      }
      return [
        {
          persisted: true,
          account_snapshot_id: snapId,
          content_items_upserted: contentItems.length,
          content_metrics_inserted: metricsCount,
          demographics_inserted: demographics.length,
        },
      ];
    }

    if (sqlText.includes("social.apply_official_projection(")) {
      // 0421: reads the connection status at call time; records the call for the assertions.
      const connectionId = String(params[0]);
      const accountSnapshotId = String(params[1]);
      const conn = this.state.connections.get(connectionId);
      const snap = this.state.accountSnapshots.find(
        (candidate) =>
          candidate.id === accountSnapshotId &&
          candidate.connectionId === connectionId,
      );
      if (conn !== undefined && snap !== undefined) {
        this.state.officialProjections.push({
          connectionId,
          accountSnapshotId,
          connectionStatus: conn.status,
        });
      }
      return [{ apply_official_projection: null }];
    }

    if (sqlText.includes("social.purge_expired_retention(")) {
      if (this.failNextPurge) {
        this.failNextPurge = false;
        throw pgSqlError("40001", "transient purge failure");
      }
      const connectionId = params[0] as string | null;
      const limit = Number(params[1]);
      if (connectionId !== null) {
        const conn = this.state.connections.get(connectionId);
        if (conn === undefined) {
          throw pgSqlError("P0002", "connection not found");
        }
        if (conn.status !== "disconnected" && conn.status !== "revoked") {
          throw pgSqlError(
            "55000",
            "cannot run revocation purge on active social connection",
          );
        }
        this.state.tokens.delete(connectionId);
        const acctDel = this.state.accountSnapshots.filter(
          (s) => s.connectionId === connectionId,
        ).length;
        const itemDel = this.state.contentItems.filter(
          (c) => c.connectionId === connectionId,
        ).length;
        const metricDel = this.state.contentItems
          .filter((c) => c.connectionId === connectionId)
          .reduce((acc, c) => acc + c.metricsCount, 0);
        const demoDel = this.state.demographics
          .filter((d) => d.connectionId === connectionId)
          .reduce((acc, d) => acc + d.slices.length, 0);

        this.state.accountSnapshots = this.state.accountSnapshots.filter(
          (s) => s.connectionId !== connectionId,
        );
        this.state.contentItems = this.state.contentItems.filter(
          (c) => c.connectionId !== connectionId,
        );
        this.state.demographics = this.state.demographics.filter(
          (d) => d.connectionId !== connectionId,
        );
        return [
          {
            connection_id: connectionId,
            account_snapshots_deleted: acctDel,
            content_items_deleted: itemDel,
            content_metrics_deleted: metricDel,
            demographics_deleted: demoDel,
          },
        ];
      }

      const summary = new Map<
        string,
        { acct: number; items: number; metrics: number; demo: number }
      >();
      const bump = (
        cId: string,
        key: "acct" | "items" | "metrics" | "demo",
        delta: number,
      ) => {
        const cur = summary.get(cId) ?? {
          acct: 0,
          items: 0,
          metrics: 0,
          demo: 0,
        };
        cur[key] += delta;
        summary.set(cId, cur);
      };

      const keptSnaps: StoredSnapshot[] = [];
      let delSnaps = 0;
      for (const s of this.state.accountSnapshots) {
        if (
          s.retentionExpiresAtMs !== null &&
          s.retentionExpiresAtMs < this.nowMs &&
          delSnaps < limit
        ) {
          delSnaps += 1;
          bump(s.connectionId, "acct", 1);
        } else {
          keptSnaps.push(s);
        }
      }
      this.state.accountSnapshots = keptSnaps;

      const keptItems: StoredContentItem[] = [];
      let delItems = 0;
      for (const c of this.state.contentItems) {
        if (
          c.retentionExpiresAtMs !== null &&
          c.retentionExpiresAtMs < this.nowMs &&
          delItems < limit
        ) {
          delItems += 1;
          bump(c.connectionId, "items", 1);
          bump(c.connectionId, "metrics", c.metricsCount);
        } else {
          keptItems.push(c);
        }
      }
      this.state.contentItems = keptItems;

      const keptDemos: StoredDemoSnapshot[] = [];
      let delDemos = 0;
      for (const d of this.state.demographics) {
        if (
          d.retentionExpiresAtMs !== null &&
          d.retentionExpiresAtMs < this.nowMs &&
          delDemos < limit
        ) {
          delDemos += 1;
          bump(d.connectionId, "demo", d.slices.length);
        } else {
          keptDemos.push(d);
        }
      }
      this.state.demographics = keptDemos;

      return [...summary.entries()].map(([cId, counts]) => ({
        connection_id: cId,
        account_snapshots_deleted: counts.acct,
        content_items_deleted: counts.items,
        content_metrics_deleted: counts.metrics,
        demographics_deleted: counts.demo,
      }));
    }

    if (sqlText.includes("social.purge_expired_oauth_states(")) {
      const graceSeconds = Number(params[0]);
      const limit = Number(params[1]);
      const cutoff = this.nowMs - graceSeconds * 1_000;
      let deleted = 0;
      const kept: StoredOAuthState[] = [];
      for (const st of this.state.oauthStates) {
        if (st.expiresAtMs < cutoff && deleted < limit) {
          deleted += 1;
        } else {
          kept.push(st);
        }
      }
      this.state.oauthStates = kept;
      return [{ deleted }];
    }

    if (sqlText.includes("social.read_for_sync(")) {
      const connectionId = String(params[0]);
      const conn = this.state.connections.get(connectionId);
      const tok = this.state.tokens.get(connectionId);
      if (
        conn === undefined ||
        tok === undefined ||
        !conn.accountActive ||
        (conn.status !== "connected" &&
          conn.status !== "partial_scopes" &&
          conn.status !== "reauth_required")
      ) {
        return [];
      }
      return [
        {
          connection_id: conn.id,
          account_id: conn.accountId,
          social_account_id: conn.socialAccountId,
          network_code: conn.networkCode,
          external_account_id: conn.externalAccountId,
          connection_status: conn.status,
          granted_scopes: conn.grantedScopes,
          key_version: tok.keyVersion,
          access_token_iv: tok.accessTokenIv,
          access_token_ciphertext: tok.accessTokenCiphertext,
          access_token_tag: tok.accessTokenTag,
          access_token_expires_at: tok.accessTokenExpiresAt,
          refresh_token_iv: tok.refreshTokenIv,
          refresh_token_ciphertext: tok.refreshTokenCiphertext,
          refresh_token_tag: tok.refreshTokenTag,
          refresh_token_expires_at: tok.refreshTokenExpiresAt,
          token_scopes: tok.tokenScopes,
        },
      ];
    }

    if (sqlText.includes("social.upsert_tokens(")) {
      const connectionId = String(params[0]);
      const conn = this.state.connections.get(connectionId);
      if (conn === undefined || !conn.accountActive) {
        throw pgSqlError("P0002", "social connection not active");
      }
      this.state.tokens.set(connectionId, {
        connectionId,
        keyVersion: Number(params[1]),
        accessTokenIv: Buffer.from(params[2] as Uint8Array),
        accessTokenCiphertext: Buffer.from(params[3] as Uint8Array),
        accessTokenTag: Buffer.from(params[4] as Uint8Array),
        accessTokenExpiresAt: params[5] as string | null,
        refreshTokenIv:
          params[6] === null ? null : Buffer.from(params[6] as Uint8Array),
        refreshTokenCiphertext:
          params[7] === null ? null : Buffer.from(params[7] as Uint8Array),
        refreshTokenTag:
          params[8] === null ? null : Buffer.from(params[8] as Uint8Array),
        refreshTokenExpiresAt: params[9] as string | null,
        tokenScopes: parsePgTextArrayLiteral(String(params[10])),
      });
      return [{ upsert_tokens: null }];
    }

    if (sqlText.includes("social.wipe_tokens(")) {
      const connectionId = String(params[0]);
      const wiped = this.state.tokens.delete(connectionId);
      return [{ wiped }];
    }

    throw new Error(`Unexpected SQL in FakeWorkerSocialDb: ${sqlText}`);
  }
}

function buildTestLogger() {
  const captured = captureLogs();
  const logger = createLogger(
    { service: "worker", environment: "development", version: "test" },
    captured.destination,
  );
  return { logger, captured };
}

function makeAccountSnapshot(
  collectedAt: string,
): NormalizedAccountMetricsSnapshot {
  return {
    provenance: "official_api_data",
    collectedAt,
    periodStartDate: "2026-09-18",
    periodEndDate: "2026-12-17",
    isInstantaneous: false,
    followersCount: 42_000,
    followersAvailability: "available",
    followersIsRounded: true,
    totalViews: 1_250_000,
    totalContentCount: 95,
    postsLast30Days: 6,
    avgCommentsLast12: 38,
    periodViews: 180_000,
    periodReach: null,
    periodImpressions: null,
    periodLikes: 9_500,
    periodComments: 420,
    periodShares: 110,
    periodSaves: null,
    avgViewDurationSec: 215,
    avgViewPercentageBp: 5420,
    metricAvailability: {
      followers_count: "available",
      reach: "unavailable_by_api",
      impressions: "unavailable_by_api",
    },
    platformExtras: { hiddenSubscriberCount: false },
  };
}

function makeContentBatch(collectedAt: string): NormalizedContentBatch {
  return {
    collectedAt,
    truncated: false,
    nextPageToken: null,
    items: [
      {
        externalContentId: "vid_001",
        contentFormat: "long_video",
        formatDetectionMethod: "api_native",
        publishedAt: "2026-12-10T10:00:00.000Z",
        durationSeconds: 720,
        isLiveOrigin: false,
        isPublic: true,
        isExcludedFromScoring: false,
        metrics: {
          provenance: "official_api_data",
          collectedAt,
          views: 24_000,
          reach: null,
          impressions: null,
          likes: 1_400,
          comments: 65,
          shares: 18,
          saves: null,
          avgViewDurationSec: 340,
          avgViewPercentageBp: 4800,
          metricAvailability: { reach: "unavailable_by_api" },
          platformExtras: {},
        },
      },
    ],
  };
}

function makeDemographicsSnapshot(
  collectedAt: string,
  includeMinors = false,
): NormalizedDemographicsSnapshot {
  return {
    collectedAt,
    windowStartDate: "2026-09-18",
    windowEndDate: "2026-12-17",
    slices: [
      {
        provenance: "official_api_analytics",
        dimension: "country",
        availability: "available",
        windowStartDate: "2026-09-18",
        windowEndDate: "2026-12-17",
        distribution: [
          { code: "FR", shareBp: 6200 },
          { code: "CA", shareBp: 1800 },
        ],
      },
      {
        provenance: "official_api_analytics",
        dimension: "age",
        availability: "available",
        windowStartDate: "2026-09-18",
        windowEndDate: "2026-12-17",
        distribution: [
          ...(includeMinors ? [{ code: "age13-17", shareBp: 450 }] : []),
          { code: "18_24", shareBp: 3100 },
          { code: "25_34", shareBp: 4500 },
        ],
      },
    ],
  };
}

type ProviderStubs = {
  refreshAccessToken?: (input: {
    refreshToken: string;
  }) => Promise<ProviderResult<OAuthTokenSet>>;
  fetchAccountMetrics?: (input: {
    accessToken: string;
    externalAccountId: string;
  }) => Promise<ProviderResult<NormalizedAccountMetricsSnapshot>>;
  fetchRecentContents?: (input: {
    accessToken: string;
  }) => Promise<ProviderResult<NormalizedContentBatch>>;
  fetchAudienceDemographics?: (input: {
    accessToken: string;
  }) => Promise<ProviderResult<NormalizedDemographicsSnapshot>>;
};

function makeStubProvider(
  db: FakeWorkerSocialDb,
  stubs: ProviderStubs = {},
  options: { supportsDemographics?: boolean; supportsRefresh?: boolean } = {},
): SocialProvider {
  const supportsDemo = options.supportsDemographics ?? true;
  const supportsRefresh = options.supportsRefresh ?? true;
  const assertNoTx = () => {
    expect(db.openTransactions).toBe(0);
  };
  return {
    networkCode: "youtube",
    apiVersion: "data-v3/analytics-v2",
    isConfigured: true,
    capabilities: {
      ownershipVerification: true,
      accountMetrics: true,
      contentMetrics: true,
      contentFormatSplit: true,
      demographics: {
        country: supportsDemo,
        age: supportsDemo,
        gender: supportsDemo,
      },
      supportsPartialScopeGrant: true,
      supportsTokenRefresh: supportsRefresh,
      supportsRemoteRevocation: true,
      maxRetentionDaysWithoutRefresh: 30,
      revocationPurgeSlaHours: 24,
    },
    buildAuthorizationUrl: () =>
      new URL("https://accounts.google.com/o/oauth2/v2/auth"),
    exchangeAuthorizationCode: async () => {
      assertNoTx();
      return {
        ok: false,
        error: new ProviderError("invalid_payload", { networkCode: "youtube" }),
      };
    },
    fetchConnectedIdentity: async () => {
      assertNoTx();
      return {
        ok: false,
        error: new ProviderError("invalid_payload", { networkCode: "youtube" }),
      };
    },
    revokeToken: async () => {
      assertNoTx();
      return { ok: true, value: null };
    },
    ...(supportsRefresh
      ? {
          refreshAccessToken: async (input) => {
            assertNoTx();
            if (stubs.refreshAccessToken !== undefined) {
              return stubs.refreshAccessToken(input);
            }
            return {
              ok: true,
              value: {
                accessToken: SECRET_ACCESS_2,
                refreshToken: SECRET_REFRESH_2,
                accessTokenExpiresAt: new Date(db.nowMs + 3_600_000),
                refreshTokenExpiresAt: null,
                grantedScopes: [
                  "https://www.googleapis.com/auth/youtube.readonly",
                  "https://www.googleapis.com/auth/yt-analytics.readonly",
                ],
                tokenType: "Bearer",
              },
              quotaUnitsSpent: 0,
            };
          },
        }
      : {}),
    accountMetrics: {
      fetchAccountMetrics: async (input) => {
        assertNoTx();
        if (stubs.fetchAccountMetrics !== undefined) {
          return stubs.fetchAccountMetrics(input);
        }
        return {
          ok: true,
          value: makeAccountSnapshot(new Date(db.nowMs).toISOString()),
          quotaUnitsSpent: 3,
        };
      },
    },
    contentMetrics: {
      fetchRecentContents: async (input) => {
        assertNoTx();
        if (stubs.fetchRecentContents !== undefined) {
          return stubs.fetchRecentContents(input);
        }
        return {
          ok: true,
          value: makeContentBatch(new Date(db.nowMs).toISOString()),
          quotaUnitsSpent: 2,
        };
      },
    },
    ...(supportsDemo
      ? {
          demographics: {
            fetchAudienceDemographics: async (input) => {
              assertNoTx();
              if (stubs.fetchAudienceDemographics !== undefined) {
                return stubs.fetchAudienceDemographics(input);
              }
              return {
                ok: true,
                value: makeDemographicsSnapshot(
                  new Date(db.nowMs).toISOString(),
                ),
                quotaUnitsSpent: 0,
              };
            },
          },
        }
      : {}),
  };
}

function setupWorkerHarness(
  stubs: ProviderStubs = {},
  opts: {
    mode?: "live" | "disabled";
    nowMs?: number;
    random?: () => number;
    supportsDemographics?: boolean;
    supportsRefresh?: boolean;
    failureThreshold?: number;
    batchLimit?: number;
  } = {},
) {
  const nowMs = opts.nowMs ?? Date.parse("2026-12-17T12:00:00.000Z");
  const { logger, captured } = buildTestLogger();
  const cipher = createTokenCipher(parseTokenEncryptionKeys(`v1:${KEY_V1}`));
  const db = new FakeWorkerSocialDb(nowMs);
  const database = db.createDatabase(logger);
  const registry = createSocialProviderRegistry({
    modes: { youtube: opts.mode ?? "live" },
    providers: [
      makeStubProvider(db, stubs, {
        supportsDemographics: opts.supportsDemographics,
        supportsRefresh: opts.supportsRefresh,
      }),
    ],
    now: () => db.nowMs,
    failureThreshold: opts.failureThreshold ?? 5,
    logger,
  });
  const retention = createSocialRetentionWorker({
    database,
    logger,
    batchLimit: opts.batchLimit ?? 1000,
    maxBatches: 10,
  });
  const syncWorker = createSocialSyncWorker({
    database,
    registry,
    cipher,
    retention,
    worker: WORKER_ID,
    logger,
    now: () => db.nowMs,
    sleep: async () => undefined,
    random: opts.random ?? (() => 0.5),
  });
  return { db, database, cipher, registry, retention, syncWorker, captured };
}

describe("SAB-07 social sync & retention worker", () => {
  it("computes Pacific Time quota bucket keys for YouTube and UTC for other providers", () => {
    // 2026-12-17T07:59:59Z is 2026-12-16 23:59:59 PST (-08:00)
    expect(
      quotaBucketKeyFor("youtube", Date.parse("2026-12-17T07:59:59.000Z")),
    ).toBe("2026-12-16-PT");
    // 2026-12-17T08:00:00Z is 2026-12-17 00:00:00 PST (-08:00)
    expect(
      quotaBucketKeyFor("youtube", Date.parse("2026-12-17T08:00:00.000Z")),
    ).toBe("2026-12-17-PT");
    expect(
      quotaBucketKeyFor("instagram", Date.parse("2026-12-17T07:59:59.000Z")),
    ).toBe("2026-12-17-UTC");
  });

  it("computes 1m/5m/15m/1h/6h exponential backoff with +/-20% jitter", () => {
    expect(SOCIAL_RETRY_BACKOFF_SECONDS).toEqual([60, 300, 900, 3_600, 21_600]);
    expect(computeRetryDelaySeconds(1, 0.5)).toBe(60);
    expect(computeRetryDelaySeconds(2, 0.5)).toBe(300);
    expect(computeRetryDelaySeconds(3, 0.5)).toBe(900);
    expect(computeRetryDelaySeconds(4, 0.5)).toBe(3_600);
    expect(computeRetryDelaySeconds(5, 0.5)).toBe(21_600);
    expect(computeRetryDelaySeconds(1, 0)).toBe(48);
    expect(computeRetryDelaySeconds(1, 1)).toBe(72);
    expect(computeRetryDelaySeconds(99, 1)).toBe(25_920);
  });

  it("recovers stale processing jobs > 10 min without writing elevated audits (EC-52)", async () => {
    const { db, cipher, syncWorker } = setupWorkerHarness();
    db.seedConnection(cipher);
    const j1 = db.seedJob({
      connectionId: CONN_ID,
      status: "processing",
      attempts: 2,
      maxAttempts: 5,
      lockedBy: "dead-worker",
      lockedAtMs: db.nowMs - 650_000,
    });
    db.seedConnection(cipher, {
      id: CONN_B_ID,
      socialAccountId: SOCIAL_ACCOUNT_B_ID,
    });
    const j2 = db.seedJob({
      connectionId: CONN_B_ID,
      status: "processing",
      attempts: 5,
      maxAttempts: 5,
      lockedBy: "dead-worker",
      lockedAtMs: db.nowMs - 650_000,
    });

    const recovered = await syncWorker.recoverStale();
    expect(recovered).toEqual([
      { jobId: j1.id, connectionId: CONN_ID, writtenStatus: "pending" },
      { jobId: j2.id, connectionId: CONN_B_ID, writtenStatus: "failed" },
    ]);
    expect(j1.status).toBe("pending");
    expect(j1.lockedBy).toBeNull();
    expect(j2.status).toBe("failed");
    expect(db.state.audits).toEqual([]);
  });

  it("schedules due periodic_sync jobs idempotently and advances next_sync_at", async () => {
    const { db, cipher, syncWorker } = setupWorkerHarness();
    const conn = db.seedConnection(cipher, {
      nextSyncAtMs: db.nowMs - 1_000,
    });
    const first = await syncWorker.scheduleDue();
    expect(first).toHaveLength(1);
    expect(first[0]?.connectionId).toBe(CONN_ID);
    expect(conn.nextSyncAtMs).toBeGreaterThan(db.nowMs);

    const second = await syncWorker.scheduleDue();
    expect(second).toEqual([]);
  });

  it("runs a full initial_sync with 0 HTTP in SQL tx, persists snapshots, records quota and writes E-7 audit", async () => {
    let seenAccessToken = "";
    const { db, cipher, syncWorker } = setupWorkerHarness({
      fetchAccountMetrics: async (input) => {
        seenAccessToken = input.accessToken;
        return {
          ok: true,
          value: makeAccountSnapshot(new Date(db.nowMs).toISOString()),
          quotaUnitsSpent: 3,
        };
      },
    });
    db.seedConnection(cipher);
    const job = db.seedJob({ connectionId: CONN_ID, jobKind: "initial_sync" });

    const claimed = await syncWorker.turn(new AbortController().signal);
    expect(claimed).toBe(1);
    expect(seenAccessToken).toBe(SECRET_ACCESS);
    expect(job.status).toBe("succeeded");
    expect(job.quotaUnitsSpent).toBe(5);
    expect(db.state.accountSnapshots).toHaveLength(1);
    expect(db.state.accountSnapshots[0]?.payload.periodReach).toBeNull();
    expect(db.state.contentItems).toHaveLength(1);
    expect(db.state.demographics).toHaveLength(1);
    const bucket = db.state.quotaBuckets.get("youtube:2026-12-17-PT");
    expect(bucket?.unitsUsed).toBe(5);
    expect(
      db.state.audits.some((a) => a.operation === "social.sync_accounts"),
    ).toBe(true);
    const readForSyncSql = db.sqlCalls.find((q) =>
      q.includes("social.read_for_sync("),
    );
    expect(readForSyncSql).toContain(
      "pg_catalog.to_jsonb(granted_scopes) as granted_scopes",
    );
    expect(readForSyncSql).toContain(
      "pg_catalog.to_jsonb(token_scopes) as token_scopes",
    );
  });

  it("enforces 80% quota reserve (defers periodic_sync, keeps initial_sync, logs AL66)", async () => {
    const { db, cipher, syncWorker, captured } = setupWorkerHarness();
    db.seedConnection(cipher, {
      id: CONN_ID,
      socialAccountId: SOCIAL_ACCOUNT_ID,
    });
    db.seedConnection(cipher, {
      id: CONN_B_ID,
      socialAccountId: SOCIAL_ACCOUNT_B_ID,
    });

    // Pre-fill quota to 7996/10000; initial_sync spends 5 -> crosses 8000 (80%) and triggers AL66.
    db.state.quotaBuckets.set("youtube:2026-12-17-PT", {
      networkCode: "youtube",
      bucketKey: "2026-12-17-PT",
      unitsUsed: 7_996,
      unitsBudget: 10_000,
      pausedUntilMs: null,
    });
    const periodicJob = db.seedJob({
      connectionId: CONN_ID,
      jobKind: "periodic_sync",
      priority: 50,
    });
    const initialJob = db.seedJob({
      connectionId: CONN_B_ID,
      jobKind: "initial_sync",
      priority: 10,
    });

    await syncWorker.turn(new AbortController().signal);
    expect(initialJob.status).toBe("succeeded");
    expect(periodicJob.status).toBe("succeeded");

    // Now at 8006/10000 (>= 80%): a new periodic_sync is NOT claimed, while a new initial_sync IS claimed.
    const deferredPeriodic = db.seedJob({
      connectionId: CONN_ID,
      jobKind: "periodic_sync",
      priority: 50,
    });
    const priorityInitial = db.seedJob({
      connectionId: CONN_B_ID,
      jobKind: "initial_sync",
      priority: 10,
    });
    const claimedAt80 = await syncWorker.turn(new AbortController().signal);
    expect(claimedAt80).toBe(1);
    expect(priorityInitial.status).toBe("succeeded");
    expect(deferredPeriodic.status).toBe("pending");
    expect(captured.text()).toContain('"alertCode":"AL66"');
  });

  it("handles 429 rate_limited / quotaExceeded with paused_until and zero fatal attempt consumed", async () => {
    const { db, cipher, syncWorker, captured } = setupWorkerHarness({
      fetchAccountMetrics: async () => ({
        ok: false,
        error: new ProviderError("rate_limited", {
          networkCode: "youtube",
          httpStatus: 429,
          retryAfterSeconds: 1_200,
        }),
        quotaUnitsSpent: 1,
      }),
    });
    db.seedConnection(cipher);
    const job = db.seedJob({
      connectionId: CONN_ID,
      jobKind: "periodic_sync",
      attempts: 2,
      maxAttempts: 5,
    });

    await syncWorker.turn(new AbortController().signal);
    expect(job.status).toBe("pending");
    expect(job.attempts).toBe(2); // claim incremented 2->3, consumeAttempt=false restored 3->2
    expect(job.availableAtMs).toBe(db.nowMs + 1_200_000);
    const bucket = db.state.quotaBuckets.get("youtube:2026-12-17-PT");
    expect(bucket?.pausedUntilMs).toBe(db.nowMs + 1_200_000);
    expect(captured.text()).toContain('"alertCode":"AL66"');

    // While paused, periodic_sync is not claimed.
    const nextClaim = await syncWorker.turn(new AbortController().signal);
    expect(nextClaim).toBe(0);
  });

  it("proactively refreshes expiring tokens (<= 5 min) with a new 96-bit IV + canonical AAD outside SQL tx", async () => {
    let fetchTokenUsed = "";
    const { db, cipher, syncWorker } = setupWorkerHarness({
      fetchAccountMetrics: async (input) => {
        fetchTokenUsed = input.accessToken;
        return {
          ok: true,
          value: makeAccountSnapshot(new Date(db.nowMs).toISOString()),
          quotaUnitsSpent: 3,
        };
      },
    });
    db.seedConnection(cipher, {
      accessTokenExpiresAtMs: db.nowMs + 180_000, // 3 min <= 5 min
    });
    const oldTokenRow = db.state.tokens.get(CONN_ID);
    if (oldTokenRow === undefined || oldTokenRow.refreshTokenIv === null) {
      throw new Error("expected seeded token row");
    }
    const oldAccessIv = Buffer.from(oldTokenRow.accessTokenIv);
    const oldRefreshIv = Buffer.from(oldTokenRow.refreshTokenIv);

    const job = db.seedJob({ connectionId: CONN_ID, jobKind: "periodic_sync" });
    await syncWorker.turn(new AbortController().signal);

    expect(job.status).toBe("succeeded");
    expect(fetchTokenUsed).toBe(SECRET_ACCESS_2);
    const updatedRow = db.state.tokens.get(CONN_ID);
    if (
      updatedRow === undefined ||
      updatedRow.refreshTokenIv === null ||
      updatedRow.refreshTokenCiphertext === null ||
      updatedRow.refreshTokenTag === null
    ) {
      throw new Error("expected updated token row");
    }
    expect(updatedRow.accessTokenIv.equals(oldAccessIv)).toBe(false);
    expect(updatedRow.refreshTokenIv.equals(oldRefreshIv)).toBe(false);

    const decryptedAccess = cipher.decrypt(
      {
        keyVersion: updatedRow.keyVersion,
        iv: updatedRow.accessTokenIv,
        ciphertext: updatedRow.accessTokenCiphertext,
        authTag: updatedRow.accessTokenTag,
      },
      {
        accountId: ACCOUNT_ID,
        socialAccountId: SOCIAL_ACCOUNT_ID,
        networkCode: "youtube",
        tokenKind: "access_token",
      },
    );
    const decryptedRefresh = cipher.decrypt(
      {
        keyVersion: updatedRow.keyVersion,
        iv: updatedRow.refreshTokenIv,
        ciphertext: updatedRow.refreshTokenCiphertext,
        authTag: updatedRow.refreshTokenTag,
      },
      {
        accountId: ACCOUNT_ID,
        socialAccountId: SOCIAL_ACCOUNT_ID,
        networkCode: "youtube",
        tokenKind: "refresh_token",
      },
    );
    expect(decryptedAccess).toBe(SECRET_ACCESS_2);
    expect(decryptedRefresh).toBe(SECRET_REFRESH_2);
  });

  it("marks reauth_required when stored token decryption fails", async () => {
    const { db, cipher, syncWorker } = setupWorkerHarness();
    const conn = db.seedConnection(cipher);
    const tok = db.state.tokens.get(CONN_ID);
    if (tok === undefined) {
      throw new Error("expected seeded token row");
    }
    tok.accessTokenTag = Buffer.alloc(16, 0xff); // tamper tag
    const job = db.seedJob({ connectionId: CONN_ID, jobKind: "periodic_sync" });

    await syncWorker.turn(new AbortController().signal);
    expect(job.status).toBe("failed");
    expect(job.errorCode).toBe("token_decryption_failed");
    expect(conn.status).toBe("reauth_required");
  });

  it("persists partial account snapshots when demographics fails with insufficient_scope (RG-SA24)", async () => {
    const { db, cipher, syncWorker } = setupWorkerHarness({
      fetchAudienceDemographics: async () => ({
        ok: false,
        error: new ProviderError("insufficient_scope", {
          networkCode: "youtube",
          httpStatus: 403,
        }),
      }),
    });
    const conn = db.seedConnection(cipher);
    const job = db.seedJob({ connectionId: CONN_ID, jobKind: "initial_sync" });

    await syncWorker.turn(new AbortController().signal);
    expect(job.status).toBe("partial");
    expect(job.errorCode).toBe("insufficient_scope");
    expect(conn.status).toBe("partial_scopes");
    expect(db.state.accountSnapshots).toHaveLength(1);
    expect(
      (
        db.state.accountSnapshots[0]?.payload.metricAvailability as Record<
          string,
          string
        >
      ).demographics,
    ).toBe("permission_denied");
    expect(db.state.contentItems).toHaveLength(1);
    expect(db.state.demographics).toHaveLength(0);
  });

  it("strips minor <18 age bands without renormalizing adult shares before DB persistence (RG-SA34, D15)", async () => {
    const { db, cipher, syncWorker } = setupWorkerHarness({
      fetchAudienceDemographics: async () => ({
        ok: true,
        value: makeDemographicsSnapshot(new Date(db.nowMs).toISOString(), true),
      }),
    });
    db.seedConnection(cipher);
    const job = db.seedJob({ connectionId: CONN_ID, jobKind: "initial_sync" });

    await syncWorker.turn(new AbortController().signal);
    expect(job.status).toBe("succeeded");
    const persistedSlices = db.state.demographics[0]?.slices as Array<{
      dimension: string;
      distribution: Array<{ code: string; shareBp: number }>;
    }>;
    const ageSlice = persistedSlices.find((s) => s.dimension === "age");
    expect(ageSlice?.distribution).toEqual([
      { code: "18_24", shareBp: 3100 },
      { code: "25_34", shareBp: 4500 },
    ]);

    const filtered = filterAdultDemographics([
      {
        provenance: "official_api_analytics",
        dimension: "age",
        availability: "available",
        windowStartDate: "2026-09-18",
        windowEndDate: "2026-12-17",
        distribution: [
          { code: "13_17", shareBp: 500 },
          { code: "0_17", shareBp: 100 },
          { code: "18_24", shareBp: 3000 },
        ],
      },
    ]);
    expect(filtered[0]?.distribution).toEqual([
      { code: "18_24", shareBp: 3000 },
    ]);
  });

  it("applies transient exponential backoff (max 5) and trips circuit breaker after 5 failures", async () => {
    const { db, cipher, registry, syncWorker } = setupWorkerHarness(
      {
        fetchAccountMetrics: async () => ({
          ok: false,
          error: new ProviderError("timeout", { networkCode: "youtube" }),
        }),
      },
      { random: () => 0.5, failureThreshold: 5 },
    );
    db.seedConnection(cipher, {
      accessTokenExpiresAtMs: db.nowMs + 86_400_000,
    });
    const job = db.seedJob({
      connectionId: CONN_ID,
      jobKind: "periodic_sync",
      maxAttempts: 5,
    });

    const expectedDelays = [60, 300, 900, 3_600];
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      await syncWorker.turn(new AbortController().signal);
      expect(job.status).toBe("pending");
      expect(job.attempts).toBe(attempt);
      expect(job.availableAtMs).toBe(
        db.nowMs + (expectedDelays[attempt - 1] ?? 0) * 1_000,
      );
      db.nowMs = job.availableAtMs;
    }

    // 5th attempt fails permanently and trips the provider circuit breaker.
    await syncWorker.turn(new AbortController().signal);
    expect(job.status).toBe("failed");
    expect(job.attempts).toBe(5);
    expect(registry.inspectCircuit("youtube").state).toBe("open");
  });

  it("transitions immediately to reauth_required on oauth_invalid_grant / token_revoked with 0 retries", async () => {
    const { db, cipher, syncWorker } = setupWorkerHarness({
      refreshAccessToken: async () => ({
        ok: false,
        error: new ProviderError("oauth_invalid_grant", {
          networkCode: "youtube",
          httpStatus: 400,
        }),
      }),
    });
    const conn = db.seedConnection(cipher, {
      accessTokenExpiresAtMs: db.nowMs + 60_000,
    });
    const job = db.seedJob({ connectionId: CONN_ID, jobKind: "periodic_sync" });

    await syncWorker.turn(new AbortController().signal);
    expect(job.status).toBe("failed");
    expect(job.attempts).toBe(1);
    expect(job.errorCode).toBe("oauth_invalid_grant");
    expect(conn.status).toBe("reauth_required");
  });

  it("transitions immediately to external_unavailable and emits AL70 on account_not_found / account_suspended", async () => {
    const { db, cipher, syncWorker, captured } = setupWorkerHarness({
      fetchAccountMetrics: async () => ({
        ok: false,
        error: new ProviderError("account_suspended", {
          networkCode: "youtube",
          httpStatus: 403,
        }),
      }),
    });
    const conn = db.seedConnection(cipher);
    const job = db.seedJob({ connectionId: CONN_ID, jobKind: "periodic_sync" });

    await syncWorker.turn(new AbortController().signal);
    expect(job.status).toBe("failed");
    expect(job.errorCode).toBe("account_suspended");
    expect(conn.status).toBe("external_unavailable");
    expect(captured.text()).toContain('"alertCode":"AL70"');
  });

  it("cancels persistence cleanly when connection disconnects mid-flight during HTTP collection (CL-9)", async () => {
    const { db, cipher, syncWorker } = setupWorkerHarness({
      fetchAccountMetrics: async () => {
        // Disconnect happens while outbound HTTP is in flight.
        const conn = db.state.connections.get(CONN_ID);
        if (conn !== undefined) {
          conn.status = "disconnected";
        }
        return {
          ok: true,
          value: makeAccountSnapshot(new Date(db.nowMs).toISOString()),
          quotaUnitsSpent: 3,
        };
      },
    });
    db.seedConnection(cipher);
    const job = db.seedJob({ connectionId: CONN_ID, jobKind: "periodic_sync" });

    await syncWorker.turn(new AbortController().signal);
    expect(job.status).toBe("cancelled");
    expect(job.errorCode).toBe("connection_inactive");
    expect(db.state.accountSnapshots).toHaveLength(0);
    expect(db.state.contentItems).toHaveLength(0);
  });

  it("releases sync jobs without consuming an attempt when env kill-switch is disabled, while still running revocation_cleanup", async () => {
    const { db, cipher, syncWorker } = setupWorkerHarness(
      {},
      { mode: "disabled" },
    );
    db.seedConnection(cipher, {
      id: CONN_ID,
      socialAccountId: SOCIAL_ACCOUNT_ID,
    });
    const syncJob = db.seedJob({
      connectionId: CONN_ID,
      jobKind: "periodic_sync",
      attempts: 1,
    });
    db.seedConnection(cipher, {
      id: CONN_B_ID,
      socialAccountId: SOCIAL_ACCOUNT_B_ID,
      status: "disconnected",
    });
    db.state.accountSnapshots.push({
      id: "snap-1",
      connectionId: CONN_B_ID,
      collectedAtMs: db.nowMs - 1_000,
      retentionExpiresAtMs: db.nowMs + 86_400_000,
      payload: {},
    });
    const cleanupJob = db.seedJob({
      connectionId: CONN_B_ID,
      jobKind: "revocation_cleanup",
      priority: 0,
    });

    await syncWorker.turn(new AbortController().signal);
    expect(syncJob.status).toBe("pending");
    expect(syncJob.attempts).toBe(1); // no attempt consumed
    expect(syncJob.errorCode).toBe("provider_disabled");
    expect(cleanupJob.status).toBe("succeeded");
    expect(db.state.accountSnapshots).toHaveLength(0);
  });

  it("executes revocation_cleanup via E-9 and cancels cleanly if the creator reconnected meanwhile", async () => {
    const { db, cipher, syncWorker } = setupWorkerHarness();
    db.seedConnection(cipher, {
      id: CONN_ID,
      socialAccountId: SOCIAL_ACCOUNT_ID,
      status: "disconnected",
    });
    db.state.accountSnapshots.push({
      id: "snap-a",
      connectionId: CONN_ID,
      collectedAtMs: db.nowMs - 1_000,
      retentionExpiresAtMs: db.nowMs + 100_000,
      payload: {},
    });
    db.state.contentItems.push({
      connectionId: CONN_ID,
      externalContentId: "v1",
      retentionExpiresAtMs: db.nowMs + 100_000,
      metricsCount: 2,
    });
    db.state.demographics.push({
      connectionId: CONN_ID,
      retentionExpiresAtMs: db.nowMs + 100_000,
      slices: [{ dimension: "country" }],
    });
    const cleanupA = db.seedJob({
      connectionId: CONN_ID,
      jobKind: "revocation_cleanup",
      priority: 0,
    });

    // Reconnected connection B must NOT be purged by a stale revocation_cleanup job.
    db.seedConnection(cipher, {
      id: CONN_B_ID,
      socialAccountId: SOCIAL_ACCOUNT_B_ID,
      status: "connected",
    });
    db.state.accountSnapshots.push({
      id: "snap-b",
      connectionId: CONN_B_ID,
      collectedAtMs: db.nowMs - 1_000,
      retentionExpiresAtMs: db.nowMs + 100_000,
      payload: {},
    });
    const cleanupB = db.seedJob({
      connectionId: CONN_B_ID,
      jobKind: "revocation_cleanup",
      priority: 0,
    });

    await syncWorker.turn(new AbortController().signal);
    expect(db.connection(CONN_ID).status).toBe("disconnected");
    expect(db.job(cleanupA.id).status).toBe("succeeded");
    expect(db.job(cleanupA.id).counts).toEqual({
      accountSnapshotsDeleted: 1,
      contentItemsDeleted: 1,
      contentMetricsDeleted: 2,
      demographicsDeleted: 1,
    });
    expect(
      db.state.audits.some((a) => a.operation === "social.purge_retention"),
    ).toBe(true);

    expect(db.job(cleanupB.id).status).toBe("cancelled");
    expect(db.job(cleanupB.id).errorCode).toBe("connection_reconnected");
    expect(db.state.accountSnapshots.map((s) => s.id)).toEqual(["snap-b"]);
  });

  it("sweeps 30-day expired snapshots in bounded batches and purges expired oauth_states hourly (E-9)", async () => {
    const { db, cipher, retention } = setupWorkerHarness({}, { batchLimit: 2 });
    db.seedConnection(cipher);

    // 3 expired snapshots (retentionExpiresAt < nowMs) + 1 fresh snapshot
    for (let i = 0; i < 3; i += 1) {
      db.state.accountSnapshots.push({
        id: `exp-${i}`,
        connectionId: CONN_ID,
        collectedAtMs: db.nowMs - 40 * 86_400_000,
        retentionExpiresAtMs: db.nowMs - 1_000,
        payload: {},
      });
    }
    db.state.accountSnapshots.push({
      id: "fresh-1",
      connectionId: CONN_ID,
      collectedAtMs: db.nowMs - 1_000,
      retentionExpiresAtMs: db.nowMs + 29 * 86_400_000,
      payload: {},
    });
    // 2 expired oauth_states beyond 1h grace + 1 unexpired
    db.state.oauthStates.push(
      { id: "st-1", expiresAtMs: db.nowMs - 4_000_000 },
      { id: "st-2", expiresAtMs: db.nowMs - 5_000_000 },
      { id: "st-fresh", expiresAtMs: db.nowMs - 60_000 },
    );

    await retention.tick(new AbortController().signal);
    expect(db.state.accountSnapshots.map((s) => s.id)).toEqual(["fresh-1"]);
    expect(db.state.oauthStates.map((s) => s.id)).toEqual(["st-fresh"]);

    // Fault tolerance: tick() catches transient DB failure without throwing
    db.failNextPurge = true;
    await expect(
      retention.tick(new AbortController().signal),
    ).resolves.toBeUndefined();
  });

  it("shuts down cleanly on SIGTERM/AbortSignal, releasing unstarted claimed jobs without consuming an attempt", async () => {
    const controller = new AbortController();
    const { db, cipher, retention, registry, logger } = (() => {
      const h = setupWorkerHarness({
        fetchAccountMetrics: async () => {
          controller.abort();
          return {
            ok: true,
            value: makeAccountSnapshot(new Date(h.db.nowMs).toISOString()),
            quotaUnitsSpent: 3,
          };
        },
      });
      return {
        db: h.db,
        cipher: h.cipher,
        retention: h.retention,
        registry: h.registry,
        logger: buildTestLogger().logger,
      };
    })();
    let sleepCount = 0;
    const syncWorker = createSocialSyncWorker({
      database: db.createDatabase(logger),
      registry,
      cipher,
      retention,
      worker: WORKER_ID,
      logger,
      now: () => db.nowMs,
      sleep: async () => {
        sleepCount += 1;
        if (sleepCount > 5) {
          controller.abort();
          throw new Error("run() loop exceeded safety sleep limit");
        }
      },
      random: () => 0.5,
    });
    db.seedConnection(cipher, {
      id: CONN_ID,
      socialAccountId: SOCIAL_ACCOUNT_ID,
    });
    db.seedConnection(cipher, {
      id: CONN_B_ID,
      socialAccountId: SOCIAL_ACCOUNT_B_ID,
    });
    const job1 = db.seedJob({
      connectionId: CONN_ID,
      jobKind: "initial_sync",
      priority: 10,
    });
    const job2 = db.seedJob({
      connectionId: CONN_B_ID,
      jobKind: "periodic_sync",
      priority: 50,
    });

    await syncWorker.run(controller.signal);
    expect(job1.status).toBe("succeeded");
    expect(job2.status).toBe("pending");
    expect(job2.attempts).toBe(0);
    expect(job2.errorCode).toBe("worker_stopping");
  });

  it("calls the 0421 projection door once, after persist and job completion, in the same transaction (SAC-07)", async () => {
    const { db, cipher, syncWorker } = setupWorkerHarness();
    db.seedConnection(cipher);
    const job = db.seedJob({ connectionId: CONN_ID, jobKind: "initial_sync" });

    await syncWorker.turn(new AbortController().signal);

    expect(job.status).toBe("succeeded");
    const snapshotId = db.state.accountSnapshots[0]?.id;
    expect(snapshotId).toBeDefined();
    expect(db.state.officialProjections).toEqual([
      {
        connectionId: CONN_ID,
        accountSnapshotId: snapshotId,
        connectionStatus: "connected",
      },
    ]);
    const indexOf = (door: string) =>
      db.sqlCalls.findIndex((q) => q.includes(door));
    const persistAt = indexOf("social.persist_sync_snapshots(");
    const completeAt = indexOf("social.complete_sync_job(");
    const projectionAt = indexOf("social.apply_official_projection(");
    expect(persistAt).toBeGreaterThan(-1);
    expect(completeAt).toBeGreaterThan(persistAt);
    expect(projectionAt).toBeGreaterThan(completeAt);
    // Same transaction: no commit boundary between the persist and the projection.
    const between = db.sqlCalls.slice(persistAt, projectionAt + 1);
    expect(between.some((q) => q.includes("social.read_for_sync("))).toBe(
      false,
    );
    expect(db.openTransactions).toBe(0);
  });

  it("projects the final connection status written by the job, partial_scopes included (SAC-07)", async () => {
    const { db, cipher, syncWorker } = setupWorkerHarness({
      fetchAudienceDemographics: async () => ({
        ok: false,
        error: new ProviderError("insufficient_scope", {
          networkCode: "youtube",
          httpStatus: 403,
        }),
      }),
    });
    const conn = db.seedConnection(cipher);
    db.seedJob({ connectionId: CONN_ID, jobKind: "initial_sync" });

    await syncWorker.turn(new AbortController().signal);

    expect(conn.status).toBe("partial_scopes");
    expect(db.state.officialProjections).toHaveLength(1);
    expect(db.state.officialProjections[0]?.connectionStatus).toBe(
      "partial_scopes",
    );
  });

  it("never calls the projection door when nothing was persisted (CL-9, SAC-07)", async () => {
    const { db, cipher, syncWorker } = setupWorkerHarness({
      fetchAccountMetrics: async () => {
        const conn = db.state.connections.get(CONN_ID);
        if (conn !== undefined) {
          conn.status = "disconnected";
        }
        return {
          ok: true,
          value: makeAccountSnapshot(new Date(db.nowMs).toISOString()),
          quotaUnitsSpent: 3,
        };
      },
    });
    db.seedConnection(cipher);
    const job = db.seedJob({ connectionId: CONN_ID, jobKind: "periodic_sync" });

    await syncWorker.turn(new AbortController().signal);

    expect(job.status).toBe("cancelled");
    expect(db.state.officialProjections).toEqual([]);
    expect(
      db.sqlCalls.some((q) => q.includes("social.apply_official_projection(")),
    ).toBe(false);
  });

  it("renews retention_expires_at to collected_at + 30 days on every successful sync (D123, SAC-07)", async () => {
    const { db, cipher, syncWorker } = setupWorkerHarness();
    db.seedConnection(cipher);
    db.seedJob({ connectionId: CONN_ID, jobKind: "initial_sync" });
    const dayMs = 86_400_000;

    await syncWorker.turn(new AbortController().signal);
    const first = db.state.accountSnapshots[0];
    if (first === undefined) {
      throw new Error("first snapshot missing");
    }
    expect(first.retentionExpiresAtMs).toBe(first.collectedAtMs + 30 * dayMs);

    db.nowMs += 2 * dayMs;
    db.seedJob({ connectionId: CONN_ID, jobKind: "periodic_sync" });
    await syncWorker.turn(new AbortController().signal);

    const second = db.state.accountSnapshots[1];
    if (second === undefined) {
      throw new Error("second snapshot missing");
    }
    expect(second.collectedAtMs).toBe(first.collectedAtMs + 2 * dayMs);
    expect(second.retentionExpiresAtMs).toBe(second.collectedAtMs + 30 * dayMs);
    expect(db.state.contentItems[0]?.retentionExpiresAtMs).toBe(
      second.collectedAtMs + 30 * dayMs,
    );
    expect(db.state.officialProjections).toHaveLength(2);
  });

  describe("D61 figures derived by the foundation (RG-SA35, SAC-fix-1)", () => {
    const nullFigures = (collectedAt: string) => ({
      ...makeAccountSnapshot(collectedAt),
      postsLast30Days: null,
      avgCommentsLast12: null,
    });
    const contentAt = (
      collectedAt: string,
      daysAgo: number,
      comments: number | null,
      id: string,
    ): NormalizedContentBatch["items"][number] => {
      const base = makeContentBatch(collectedAt).items[0];
      if (base?.metrics === null || base?.metrics === undefined) {
        throw new Error("content fixture missing");
      }
      return {
        ...base,
        externalContentId: id,
        publishedAt: new Date(
          Date.parse(collectedAt) - daysAgo * 86_400_000,
        ).toISOString(),
        metrics: { ...base.metrics, comments },
      };
    };

    it("computes the null figures on the contents of the sync, at the snapshot instant", async () => {
      const { db, cipher, syncWorker } = setupWorkerHarness({
        fetchAccountMetrics: async () => ({
          ok: true,
          value: nullFigures(new Date(db.nowMs).toISOString()),
          quotaUnitsSpent: 3,
        }),
        fetchRecentContents: async () => {
          const collectedAt = new Date(db.nowMs).toISOString();
          return {
            ok: true,
            value: {
              ...makeContentBatch(collectedAt),
              items: [
                contentAt(collectedAt, 5, 40, "v_a"),
                contentAt(collectedAt, 12, 20, "v_b"),
                // comments disabled: a post, left out of the mean
                contentAt(collectedAt, 8, null, "v_c"),
                // older than 30 days: in the mean, not in the posts
                contentAt(collectedAt, 45, 90, "v_d"),
                // private: never counted
                {
                  ...contentAt(collectedAt, 3, 999, "v_e"),
                  isPublic: false,
                  isExcludedFromScoring: true,
                },
              ],
            },
            quotaUnitsSpent: 2,
          };
        },
      });
      db.seedConnection(cipher);
      db.seedJob({ connectionId: CONN_ID, jobKind: "initial_sync" });

      await syncWorker.turn(new AbortController().signal);

      const payload = db.state.accountSnapshots[0]?.payload;
      expect(payload?.postsLast30Days).toBe(3);
      expect(payload?.avgCommentsLast12).toBe(50);
    });

    it("keeps a figure the provider already supplied", async () => {
      const { db, cipher, syncWorker } = setupWorkerHarness({
        fetchAccountMetrics: async () => ({
          ok: true,
          value: {
            ...nullFigures(new Date(db.nowMs).toISOString()),
            postsLast30Days: 9,
          },
          quotaUnitsSpent: 3,
        }),
      });
      db.seedConnection(cipher);
      db.seedJob({ connectionId: CONN_ID, jobKind: "initial_sync" });

      await syncWorker.turn(new AbortController().signal);

      const payload = db.state.accountSnapshots[0]?.payload;
      // Provider value kept; the other field, left null by the provider, is derived (one item, 65).
      expect(payload?.postsLast30Days).toBe(9);
      expect(payload?.avgCommentsLast12).toBe(65);
    });

    const truncatedHarness = (
      buildItems: (
        collectedAt: string,
      ) => NormalizedContentBatch["items"][number][],
    ) => {
      const harness = setupWorkerHarness({
        fetchAccountMetrics: async () => ({
          ok: true,
          value: nullFigures(new Date(harness.db.nowMs).toISOString()),
          quotaUnitsSpent: 3,
        }),
        fetchRecentContents: async () => {
          const collectedAt = new Date(harness.db.nowMs).toISOString();
          return {
            ok: true,
            value: {
              ...makeContentBatch(collectedAt),
              items: buildItems(collectedAt),
              truncated: true,
              nextPageToken: "next",
            },
            quotaUnitsSpent: 2,
          };
        },
      });
      harness.db.seedConnection(harness.cipher);
      harness.db.seedJob({ connectionId: CONN_ID, jobKind: "initial_sync" });
      return harness;
    };

    it("leaves posts null on a truncated batch entirely inside the 30 days, comments still derived (SAC-fix-2)", async () => {
      const { db, syncWorker } = truncatedHarness((collectedAt) =>
        Array.from({ length: 12 }, (_, i) =>
          contentAt(collectedAt, i + 1, 10, `v_in_${i}`),
        ),
      );

      await syncWorker.turn(new AbortController().signal);

      const payload = db.state.accountSnapshots[0]?.payload;
      expect(payload?.postsLast30Days).toBeNull();
      expect(payload?.avgCommentsLast12).toBe(10);
    });

    it("derives exact posts on a truncated batch whose oldest item predates the window (SAC-fix-2)", async () => {
      const { db, syncWorker } = truncatedHarness((collectedAt) => [
        ...Array.from({ length: 12 }, (_, i) =>
          contentAt(collectedAt, i + 1, 10, `v_in_${i}`),
        ),
        // oldest retained item, outside the window: the window is fully covered
        contentAt(collectedAt, 40, 10, "v_old"),
      ]);

      await syncWorker.turn(new AbortController().signal);

      const payload = db.state.accountSnapshots[0]?.payload;
      expect(payload?.postsLast30Days).toBe(12);
      expect(payload?.avgCommentsLast12).toBe(10);
    });

    it("leaves comments null on a truncated batch with fewer than 12 public items (SAC-fix-2)", async () => {
      const { db, syncWorker } = truncatedHarness((collectedAt) => [
        ...Array.from({ length: 11 }, (_, i) =>
          contentAt(collectedAt, i + 1, 10, `v_pub_${i}`),
        ),
        // private oldest item: proves the window (any visibility) but is not a public scored item
        {
          ...contentAt(collectedAt, 40, 500, "v_private_old"),
          isPublic: false,
          isExcludedFromScoring: true,
        },
      ]);

      await syncWorker.turn(new AbortController().signal);

      const payload = db.state.accountSnapshots[0]?.payload;
      expect(payload?.postsLast30Days).toBe(11);
      expect(payload?.avgCommentsLast12).toBeNull();
    });

    it("leaves both figures null, never 0, when the contents failed (partial sync)", async () => {
      const { db, cipher, syncWorker } = setupWorkerHarness({
        fetchAccountMetrics: async () => ({
          ok: true,
          value: nullFigures(new Date(db.nowMs).toISOString()),
          quotaUnitsSpent: 3,
        }),
        fetchRecentContents: async () => ({
          ok: false,
          error: new ProviderError("insufficient_scope", {
            networkCode: "youtube",
            httpStatus: 403,
          }),
        }),
      });
      db.seedConnection(cipher);
      const job = db.seedJob({
        connectionId: CONN_ID,
        jobKind: "initial_sync",
      });

      await syncWorker.turn(new AbortController().signal);

      expect(job.status).toBe("partial");
      const payload = db.state.accountSnapshots[0]?.payload;
      expect(payload?.postsLast30Days).toBeNull();
      expect(payload?.avgCommentsLast12).toBeNull();
    });
  });

  it("never leaks tokens, handles, external URLs or external account IDs in worker logs (D60, T13)", async () => {
    const { db, cipher, syncWorker, captured } = setupWorkerHarness({
      fetchAccountMetrics: async () => ({
        ok: true,
        value: makeAccountSnapshot(new Date(db.nowMs).toISOString()),
        quotaUnitsSpent: 3,
      }),
    });
    const conn = db.seedConnection(cipher, {
      accessTokenExpiresAtMs: db.nowMs + 60_000,
    });
    db.seedJob({ connectionId: CONN_ID, jobKind: "initial_sync" });
    await syncWorker.turn(new AbortController().signal);

    // Also log a random UUID / unexpected error path
    const rawLogs = captured.text();
    expect(rawLogs.length).toBeGreaterThan(0);
    const leaked = valuesFoundIn(
      rawLogs,
      [
        SECRET_ACCESS,
        SECRET_ACCESS_2,
        SECRET_REFRESH,
        SECRET_REFRESH_2,
        SECRET_HANDLE,
        SECRET_URL,
        conn.externalAccountId,
        randomUUID().slice(0, 0),
      ].filter((s) => s.length > 0),
    );
    expect(leaked).toEqual([]);
  });
});
