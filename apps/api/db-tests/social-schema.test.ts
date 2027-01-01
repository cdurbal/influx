// Social APIs core schema, token vault, job queue, snapshot constraints and RLS (0413 & 0414;
// Lot 6.1 / SAA-01 & SAA-02, DG-5, DG-6, DG-10, D15).
import {
  accountIdOf,
  CREATOR_SOCIAL_ACCOUNT_IDS,
  inRolledBackTransaction,
  probe,
  SOCIAL_CONNECTION_IDS,
  SOCIAL_CONTENT_ITEM_IDS,
  shareLineAudience,
  type DataSet,
  type ProbeResult,
} from "@influx/test-kit/db";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import {
  actAs,
  actAsInternal,
  actAsMember,
  localSuperuser,
  migrationRole,
  testDataSet,
} from "./support.ts";

const INSUFFICIENT_PRIVILEGE = "42501";
const UNIQUE_VIOLATION = "23505";
const CHECK_VIOLATION = "23514";
const INVALID_PARAMETER = "22023";
const NO_DATA_FOUND = "P0002";
const NOT_IN_PREREQUISITE_STATE = "55000";

function sha256Bytes(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

const VALID_IV_HEX = "000000000000000000000001";
const VALID_TAG_HEX = "00000000000000000000000000000001";
const VALID_CIPHERTEXT_HEX = "010203040506";
const SHORT_IV_HEX = "0000000000000000000001";
const SHORT_TAG_HEX = "000000000000000000000000000001";

let dataSet: DataSet;
let migration: postgres.Sql;

beforeAll(async () => {
  migration = migrationRole();
  dataSet = await testDataSet();
});

function memberContext(role: "advertiser" | "creator", side: "a" | "b") {
  return {
    accountId: accountIdOf(role, side),
    role,
    aal: "aal1" as const,
  };
}

function internalContext(
  role: "agent" | "admin",
  side: "a" | "b",
  aal: "aal1" | "aal2",
) {
  return {
    accountId: accountIdOf(role, side),
    role,
    aal,
  };
}

async function createTempSocialLine(
  tx: postgres.TransactionSql,
  accountId: string,
  networkCode: string,
  handle: string,
): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    insert into profiles.creator_social_accounts (account_id, network_code, is_primary, handle)
    values (${accountId}, ${networkCode}, false, ${handle})
    returning id::text as id`;
  if (row === undefined) {
    throw new Error("failed to create temporary creator_social_accounts row");
  }
  return row.id;
}

async function createTempConnection(
  tx: postgres.TransactionSql,
  input: {
    accountId: string;
    socialAccountId: string;
    networkCode: string;
    externalAccountId: string;
    status: string;
    disconnectedAt?: string | null;
  },
): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    insert into social.connections
      (account_id, social_account_id, network_code, external_account_id, external_account_type,
       status, disconnected_at)
    values (${input.accountId}, ${input.socialAccountId}, ${input.networkCode},
            ${input.externalAccountId}, 'standard', ${input.status},
            ${input.disconnectedAt ?? null})
    returning id::text as id`;
  if (row === undefined) {
    throw new Error("failed to create temporary social.connections row");
  }
  return row.id;
}

function sqlErrorCode(result: ProbeResult): string | undefined {
  return result.outcome === "error" ? result.code : undefined;
}

function requireRow<T>(row: T | undefined, label: string): T {
  if (row === undefined) {
    throw new Error(`missing expected row: ${label}`);
  }
  return row;
}

describe("0413 + 0414: social core schema, vault, queue, snapshots and RLS", () => {
  it("SA-DB-01 (0413 RG-SA08): prevents active external_account_id hijacking across creators while allowing historical disconnected rows and reconnection", async () => {
    const creatorA = dataSet.accounts.creator.a.id;
    const creatorB = dataSet.accounts.creator.b.id;

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const lineA = await createTempSocialLine(
        tx,
        creatorA,
        "youtube",
        "yt_sa08_probe_a",
      );
      const lineB = await createTempSocialLine(
        tx,
        creatorB,
        "youtube",
        "yt_sa08_probe_b",
      );

      const connA = await createTempConnection(tx, {
        accountId: creatorA,
        socialAccountId: lineA,
        networkCode: "youtube",
        externalAccountId: "UC_PROBE_SA08_1",
        status: "connected",
      });

      const conflictPartial = await probe(
        tx,
        `insert into social.connections
           (account_id, social_account_id, network_code, external_account_id, status)
         values ($1::uuid, $2::uuid, 'youtube', 'UC_PROBE_SA08_1', 'partial_scopes')`,
        [creatorB, lineB],
      );
      expect(sqlErrorCode(conflictPartial)).toBe(UNIQUE_VIOLATION);

      const conflictReauth = await probe(
        tx,
        `insert into social.connections
           (account_id, social_account_id, network_code, external_account_id, status)
         values ($1::uuid, $2::uuid, 'youtube', 'UC_PROBE_SA08_1', 'reauth_required')`,
        [creatorB, lineB],
      );
      expect(sqlErrorCode(conflictReauth)).toBe(UNIQUE_VIOLATION);

      const connB = await createTempConnection(tx, {
        accountId: creatorB,
        socialAccountId: lineB,
        networkCode: "youtube",
        externalAccountId: "UC_PROBE_SA08_1",
        status: "disconnected",
        disconnectedAt: "2026-12-01T00:00:00Z",
      });

      await tx`
        update social.connections
           set status = 'disconnected', disconnected_at = now()
         where id = ${connA}`;
      await tx`
        update social.connections
           set status = 'connected', disconnected_at = null
         where id = ${connB}`;
    });
  });

  it("SA-DB-02 (0413): social.connections enforces URL, disconnected_at, status and account_type CHECK constraints", async () => {
    const creatorA = dataSet.accounts.creator.a.id;

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const lineA = await createTempSocialLine(
        tx,
        creatorA,
        "youtube",
        "yt_conn_checks_a",
      );

      const cases = [
        {
          label: "non-https url",
          sql: `insert into social.connections
                  (account_id, social_account_id, network_code, external_account_id,
                   external_profile_url, status)
                values ($1::uuid, $2::uuid, 'youtube', 'UC_CHK_1', 'http://youtube.com/@x', 'connected')`,
        },
        {
          label: "disconnected without disconnected_at",
          sql: `insert into social.connections
                  (account_id, social_account_id, network_code, external_account_id, status)
                values ($1::uuid, $2::uuid, 'youtube', 'UC_CHK_2', 'disconnected')`,
        },
        {
          label: "unknown status",
          sql: `insert into social.connections
                  (account_id, social_account_id, network_code, external_account_id, status)
                values ($1::uuid, $2::uuid, 'youtube', 'UC_CHK_3', 'pending_sync')`,
        },
        {
          label: "unknown external_account_type",
          sql: `insert into social.connections
                  (account_id, social_account_id, network_code, external_account_id,
                   external_account_type, status)
                values ($1::uuid, $2::uuid, 'youtube', 'UC_CHK_4', 'personal_v2', 'connected')`,
        },
      ] as const;

      for (const testCase of cases) {
        const res = await probe(tx, testCase.sql, [creatorA, lineA]);
        expect(res, testCase.label).toEqual({
          outcome: "error",
          code: CHECK_VIOLATION,
        });
      }
    });
  });

  it("SA-DB-03 (0413): social.connection_history is append-only (UPDATE, DELETE, TRUNCATE raise 42501)", async () => {
    await inRolledBackTransaction(migration, async (tx) => {
      const upd = await probe(
        tx,
        "update social.connection_history set reason_code = 'mutated' where connection_id = $1::uuid",
        [SOCIAL_CONNECTION_IDS.a],
      );
      expect(upd).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });

      const del = await probe(
        tx,
        "delete from social.connection_history where connection_id = $1::uuid",
        [SOCIAL_CONNECTION_IDS.a],
      );
      expect(del).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });

      const trunc = await probe(tx, "truncate table social.connection_history");
      expect(trunc).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });
    });
  });

  it("SA-DB-04 (0413): social.oauth_tokens refuses direct table access to all execution roles while creator uses upsert_tokens and wipe_tokens on own connection only", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const creatorA = memberContext("creator", "a");
      const creatorB = memberContext("creator", "b");
      const agentA2 = internalContext("agent", "a", "aal2");
      const adminA2 = internalContext("admin", "a", "aal2");

      const directReaders: readonly (() => Promise<ProbeResult>)[] = [
        () =>
          actAsMember(tx, "influx_creator", creatorA, () =>
            probe(tx, "select 1 from social.oauth_tokens"),
          ),
        () =>
          actAsInternal(tx, "influx_agent", agentA2, () =>
            probe(tx, "select 1 from social.oauth_tokens"),
          ),
        () =>
          actAsInternal(tx, "influx_admin", adminA2, () =>
            probe(tx, "select 1 from social.oauth_tokens"),
          ),
        () =>
          actAs(tx, "worker", () =>
            probe(tx, "select 1 from social.oauth_tokens"),
          ),
        () =>
          actAs(tx, "auth", () =>
            probe(tx, "select 1 from social.oauth_tokens"),
          ),
        () =>
          actAs(tx, "privacy", () =>
            probe(tx, "select 1 from social.oauth_tokens"),
          ),
        () =>
          actAs(tx, "ops", () =>
            probe(tx, "select 1 from social.oauth_tokens"),
          ),
      ];
      for (const readDirect of directReaders) {
        expect(await readDirect()).toEqual({
          outcome: "error",
          code: INSUFFICIENT_PRIVILEGE,
        });
      }

      const upsertSql = `select social.upsert_tokens(
        $1::uuid, 1::smallint,
        pg_catalog.decode($2, 'hex'),
        pg_catalog.decode($3, 'hex'),
        pg_catalog.decode($4, 'hex'),
        '2027-01-01T00:00:00Z'::timestamptz,
        null, null, null, null, array['youtube.readonly']::text[]
      )`;

      const ownUpsert = await actAsMember(tx, "influx_creator", creatorA, () =>
        probe(tx, upsertSql, [
          SOCIAL_CONNECTION_IDS.a,
          VALID_IV_HEX,
          VALID_CIPHERTEXT_HEX,
          VALID_TAG_HEX,
        ]),
      );
      expect(ownUpsert).toEqual({ outcome: "rows", count: 1 });

      const otherUpsert = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          probe(tx, upsertSql, [
            SOCIAL_CONNECTION_IDS.b,
            VALID_IV_HEX,
            VALID_CIPHERTEXT_HEX,
            VALID_TAG_HEX,
          ]),
      );
      expect(otherUpsert).toEqual({
        outcome: "error",
        code: INSUFFICIENT_PRIVILEGE,
      });

      const otherWipe = await actAsMember(tx, "influx_creator", creatorB, () =>
        probe(tx, "select social.wipe_tokens($1::uuid)", [
          SOCIAL_CONNECTION_IDS.a,
        ]),
      );
      expect(otherWipe).toEqual({
        outcome: "error",
        code: INSUFFICIENT_PRIVILEGE,
      });

      const wipedFirst = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        async () => {
          const [row] = await tx<{ wiped: boolean }[]>`
            select social.wipe_tokens(${SOCIAL_CONNECTION_IDS.a}::uuid) as wiped`;
          return row?.wiped;
        },
      );
      expect(wipedFirst).toBe(true);

      const wipedSecond = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        async () => {
          const [row] = await tx<{ wiped: boolean }[]>`
            select social.wipe_tokens(${SOCIAL_CONNECTION_IDS.a}::uuid) as wiped`;
          return row?.wiped;
        },
      );
      expect(wipedSecond).toBe(false);
    });
  });

  it("SA-DB-05 (0413): social.upsert_tokens validates AEAD parameters (22023) and oauth_tokens enforces CHECK constraints (23514)", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const creatorA = memberContext("creator", "a");
      const fnSql = `select social.upsert_tokens(
        $1::uuid, $2::smallint,
        pg_catalog.decode($3, 'hex'),
        pg_catalog.decode($4, 'hex'),
        pg_catalog.decode($5, 'hex'),
        '2027-01-01T00:00:00Z'::timestamptz,
        pg_catalog.decode($6, 'hex'), null, null, null, array[]::text[]
      )`;

      expect(
        await actAsMember(tx, "influx_creator", creatorA, () =>
          probe(tx, fnSql, [
            SOCIAL_CONNECTION_IDS.a,
            0,
            VALID_IV_HEX,
            VALID_CIPHERTEXT_HEX,
            VALID_TAG_HEX,
            null,
          ]),
        ),
      ).toEqual({ outcome: "error", code: INVALID_PARAMETER });

      expect(
        await actAsMember(tx, "influx_creator", creatorA, () =>
          probe(tx, fnSql, [
            SOCIAL_CONNECTION_IDS.a,
            1,
            SHORT_IV_HEX,
            VALID_CIPHERTEXT_HEX,
            VALID_TAG_HEX,
            null,
          ]),
        ),
      ).toEqual({ outcome: "error", code: INVALID_PARAMETER });

      expect(
        await actAsMember(tx, "influx_creator", creatorA, () =>
          probe(tx, fnSql, [
            SOCIAL_CONNECTION_IDS.a,
            1,
            VALID_IV_HEX,
            VALID_CIPHERTEXT_HEX,
            SHORT_TAG_HEX,
            null,
          ]),
        ),
      ).toEqual({ outcome: "error", code: INVALID_PARAMETER });

      expect(
        await actAsMember(tx, "influx_creator", creatorA, () =>
          probe(tx, fnSql, [
            SOCIAL_CONNECTION_IDS.a,
            1,
            VALID_IV_HEX,
            VALID_CIPHERTEXT_HEX,
            VALID_TAG_HEX,
            VALID_IV_HEX,
          ]),
        ),
      ).toEqual({ outcome: "error", code: INVALID_PARAMETER });

      const tableBadIv = await probe(
        tx,
        `insert into social.oauth_tokens
           (connection_id, key_version, access_token_iv, access_token_ciphertext,
            access_token_tag, access_token_expires_at)
         values ($1::uuid, 1, decode($2, 'hex'), decode($3, 'hex'), decode($4, 'hex'), now())`,
        [
          SOCIAL_CONNECTION_IDS.a,
          SHORT_IV_HEX,
          VALID_CIPHERTEXT_HEX,
          VALID_TAG_HEX,
        ],
      );
      expect(tableBadIv).toEqual({ outcome: "error", code: CHECK_VIOLATION });
    });
  });

  it("SA-DB-06 (0413 + 0414): social.read_for_sync serves active tokens and AAD context to influx_worker, skips disconnected rows, and refuses non-worker roles", async () => {
    const creatorA = dataSet.accounts.creator.a.id;

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      // Disconnected dataset row on B holds tokens in the vault but must never be returned by read_for_sync.
      const disconnectedRows = await actAs(
        tx,
        "worker",
        () =>
          tx`select * from social.read_for_sync(${SOCIAL_CONNECTION_IDS.b}::uuid)`,
      );
      expect(disconnectedRows).toHaveLength(0);

      const lineA = await createTempSocialLine(
        tx,
        creatorA,
        "youtube",
        "yt_read_sync_a",
      );
      const activeConnId = await createTempConnection(tx, {
        accountId: creatorA,
        socialAccountId: lineA,
        networkCode: "youtube",
        externalAccountId: "UC_READ_SYNC_1",
        status: "connected",
      });

      // Worker writes encrypted tokens on an active connection, and gets P0002 on unknown connection.
      await actAs(tx, "worker", async () => {
        await tx`
          select social.upsert_tokens(
            ${activeConnId}::uuid, 2::smallint,
            pg_catalog.decode(${VALID_IV_HEX}, 'hex'),
            pg_catalog.decode(${VALID_CIPHERTEXT_HEX}, 'hex'),
            pg_catalog.decode(${VALID_TAG_HEX}, 'hex'),
            '2027-01-01T00:00:00Z'::timestamptz,
            null, null, null, null, array['https://www.googleapis.com/auth/youtube.readonly']::text[]
          )`;
      });
      const unknownUpsert = await actAs(tx, "worker", () =>
        probe(
          tx,
          `select social.upsert_tokens(
             $1::uuid, 1::smallint,
             pg_catalog.decode($2, 'hex'),
             pg_catalog.decode($3, 'hex'),
             pg_catalog.decode($4, 'hex'),
             '2027-01-01T00:00:00Z'::timestamptz
           )`,
          [randomUUID(), VALID_IV_HEX, VALID_CIPHERTEXT_HEX, VALID_TAG_HEX],
        ),
      );
      expect(unknownUpsert).toEqual({ outcome: "error", code: NO_DATA_FOUND });

      const activeRows = await actAs(
        tx,
        "worker",
        () =>
          tx<
            {
              connection_id: string;
              account_id: string;
              social_account_id: string;
              network_code: string;
              external_account_id: string;
              connection_status: string;
              key_version: number;
              token_scopes: string[];
            }[]
          >`
          select connection_id::text, account_id::text, social_account_id::text,
                 network_code, external_account_id, connection_status, key_version, token_scopes
            from social.read_for_sync(${activeConnId}::uuid)`,
      );
      expect(activeRows).toEqual([
        {
          connection_id: activeConnId,
          account_id: creatorA,
          social_account_id: lineA,
          network_code: "youtube",
          external_account_id: "UC_READ_SYNC_1",
          connection_status: "connected",
          key_version: 2,
          token_scopes: ["https://www.googleapis.com/auth/youtube.readonly"],
        },
      ]);

      await tx`update social.connections set status = 'reauth_required' where id = ${activeConnId}`;
      const reauthRows = await actAs(
        tx,
        "worker",
        () =>
          tx`select connection_id from social.read_for_sync(${activeConnId}::uuid)`,
      );
      expect(reauthRows).toHaveLength(1);

      const refusedCallers: readonly (() => Promise<ProbeResult>)[] = [
        () =>
          actAsMember(tx, "influx_creator", memberContext("creator", "a"), () =>
            probe(tx, "select * from social.read_for_sync($1::uuid)", [
              activeConnId,
            ]),
          ),
        () =>
          actAsInternal(
            tx,
            "influx_agent",
            internalContext("agent", "a", "aal2"),
            () =>
              probe(tx, "select * from social.read_for_sync($1::uuid)", [
                activeConnId,
              ]),
          ),
        () =>
          actAsInternal(
            tx,
            "influx_admin",
            internalContext("admin", "a", "aal2"),
            () =>
              probe(tx, "select * from social.read_for_sync($1::uuid)", [
                activeConnId,
              ]),
          ),
        () =>
          actAs(tx, "auth", () =>
            probe(tx, "select * from social.read_for_sync($1::uuid)", [
              activeConnId,
            ]),
          ),
        () =>
          actAs(tx, "privacy", () =>
            probe(tx, "select * from social.read_for_sync($1::uuid)", [
              activeConnId,
            ]),
          ),
        () =>
          actAs(tx, "ops", () =>
            probe(tx, "select * from social.read_for_sync($1::uuid)", [
              activeConnId,
            ]),
          ),
      ];
      for (const callRefused of refusedCallers) {
        expect(await callRefused()).toEqual({
          outcome: "error",
          code: INSUFFICIENT_PRIVILEGE,
        });
      }
    });
  });

  it("SA-DB-07 (0413 + 0414 DG-5): influx_advertiser holds zero privilege on schema social, tables, sequences and vault functions", async () => {
    const advA = memberContext("advertiser", "a");

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const [schemaRight] = await tx<{ allowed: boolean }[]>`
        select pg_catalog.has_schema_privilege('influx_advertiser', 'social', 'USAGE, CREATE') as allowed`;
      expect(schemaRight?.allowed).toBe(false);

      const badObjects = await tx<{ name: string }[]>`
        select c.relname as name
          from pg_catalog.pg_class c
         where c.relnamespace = 'social'::regnamespace
           and (
             (c.relkind in ('r', 'p', 'v', 'm')
              and (pg_catalog.has_table_privilege('influx_advertiser', c.oid,
                                                   'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
                   or pg_catalog.has_any_column_privilege('influx_advertiser', c.oid,
                                                          'SELECT, INSERT, UPDATE, REFERENCES')))
             or (c.relkind = 'S'
                 and pg_catalog.has_sequence_privilege('influx_advertiser', c.oid, 'USAGE, SELECT, UPDATE'))
           )`;
      expect(badObjects).toEqual([]);

      const badFunctions = await tx<{ sig: string }[]>`
        select p.oid::regprocedure::text as sig
          from pg_catalog.pg_proc p
         where p.pronamespace = 'social'::regnamespace
           and pg_catalog.has_function_privilege('influx_advertiser', p.oid, 'EXECUTE')`;
      expect(badFunctions).toEqual([]);

      for (const stmt of [
        "select 1 from social.providers",
        "select 1 from social.connections",
        "select 1 from social.account_snapshots",
        "select 1 from social.audience_demographics_snapshots",
        "select 1 from social.sync_jobs",
        "select 1 from social.quota_usage_buckets",
        "select 1 from social.content_items",
        "select 1 from social.content_metric_snapshots",
      ]) {
        expect(
          await actAsMember(tx, "influx_advertiser", advA, () =>
            probe(tx, stmt),
          ),
        ).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });
      }
    });
  });

  it("SA-DB-08 (0414): social.sync_jobs active idempotency_key uniqueness blocks duplicate active jobs (23505) and allows re-enqueue after terminal completion", async () => {
    const creatorA = dataSet.accounts.creator.a.id;

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const key = `periodic:sa08:${randomUUID()}`;
      const [jobRow] = await tx<{ id: string }[]>`
        insert into social.sync_jobs
          (connection_id, account_id, network_code, job_kind, idempotency_key)
        values (${SOCIAL_CONNECTION_IDS.a}, ${creatorA}, 'instagram', 'periodic_sync', ${key})
        returning id::text`;
      const job = requireRow(jobRow, "inserted sync_job");

      const dupPending = await probe(
        tx,
        `insert into social.sync_jobs
           (connection_id, account_id, network_code, job_kind, idempotency_key)
         values ($1::uuid, $2::uuid, 'instagram', 'periodic_sync', $3)`,
        [SOCIAL_CONNECTION_IDS.a, creatorA, key],
      );
      expect(dupPending).toEqual({ outcome: "error", code: UNIQUE_VIOLATION });

      await tx`
        update social.sync_jobs
           set status = 'processing', locked_by = 'worker-a', locked_at = now(),
               started_at = now()
         where id = ${job.id}`;

      const dupProcessing = await probe(
        tx,
        `insert into social.sync_jobs
           (connection_id, account_id, network_code, job_kind, idempotency_key)
         values ($1::uuid, $2::uuid, 'instagram', 'periodic_sync', $3)`,
        [SOCIAL_CONNECTION_IDS.a, creatorA, key],
      );
      expect(dupProcessing).toEqual({
        outcome: "error",
        code: UNIQUE_VIOLATION,
      });

      await tx`
        update social.sync_jobs
           set status = 'succeeded', locked_by = null, locked_at = null,
               finished_at = now()
         where id = ${job.id}`;

      const reEnqueued = await probe(
        tx,
        `insert into social.sync_jobs
           (connection_id, account_id, network_code, job_kind, idempotency_key)
         values ($1::uuid, $2::uuid, 'instagram', 'periodic_sync', $3)`,
        [SOCIAL_CONNECTION_IDS.a, creatorA, key],
      );
      expect(reEnqueued).toEqual({ outcome: "rows", count: 1 });
    });
  });

  it("SA-DB-09 (0414): social.sync_jobs state machine CHECK constraints reject invalid lock, error, finished_at, key shape and attempt bounds", async () => {
    const creatorA = dataSet.accounts.creator.a.id;

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const invalidCases = [
        {
          label: "processing without lock",
          sql: `insert into social.sync_jobs
                  (connection_id, account_id, network_code, job_kind, status, idempotency_key)
                values ($1::uuid, $2::uuid, 'instagram', 'periodic_sync', 'processing', 'k:1')`,
        },
        {
          label: "half lock (locked_by without locked_at)",
          sql: `insert into social.sync_jobs
                  (connection_id, account_id, network_code, job_kind, locked_by, idempotency_key)
                values ($1::uuid, $2::uuid, 'instagram', 'periodic_sync', 'w1', 'k:2')`,
        },
        {
          label: "failed without error_code",
          sql: `insert into social.sync_jobs
                  (connection_id, account_id, network_code, job_kind, status, finished_at, idempotency_key)
                values ($1::uuid, $2::uuid, 'instagram', 'periodic_sync', 'failed', now(), 'k:3')`,
        },
        {
          label: "succeeded without finished_at",
          sql: `insert into social.sync_jobs
                  (connection_id, account_id, network_code, job_kind, status, idempotency_key)
                values ($1::uuid, $2::uuid, 'instagram', 'periodic_sync', 'succeeded', 'k:4')`,
        },
        {
          label: "pending with finished_at",
          sql: `insert into social.sync_jobs
                  (connection_id, account_id, network_code, job_kind, status, finished_at, idempotency_key)
                values ($1::uuid, $2::uuid, 'instagram', 'periodic_sync', 'pending', now(), 'k:5')`,
        },
        {
          label: "attempts exceeds max_attempts",
          sql: `insert into social.sync_jobs
                  (connection_id, account_id, network_code, job_kind, attempts, max_attempts, idempotency_key)
                values ($1::uuid, $2::uuid, 'instagram', 'periodic_sync', 6, 5, 'k:6')`,
        },
        {
          label: "invalid idempotency_key with spaces",
          sql: `insert into social.sync_jobs
                  (connection_id, account_id, network_code, job_kind, idempotency_key)
                values ($1::uuid, $2::uuid, 'instagram', 'periodic_sync', 'bad key')`,
        },
      ] as const;

      for (const item of invalidCases) {
        expect(
          await probe(tx, item.sql, [SOCIAL_CONNECTION_IDS.a, creatorA]),
          item.label,
        ).toEqual({ outcome: "error", code: CHECK_VIOLATION });
      }
    });
  });

  it("SA-DB-10 (0414): social.sync_jobs claims non-blocking across two connections via FOR UPDATE SKIP LOCKED in (priority, available_at, id) order", async () => {
    const creatorA = dataSet.accounts.creator.a.id;
    const runTag = randomUUID();
    let tempLineId: string | undefined;

    try {
      const setup = await migration.begin(async (tx) => {
        const [line] = await tx<{ id: string }[]>`
          insert into profiles.creator_social_accounts
            (account_id, network_code, is_primary, handle)
          values (${creatorA}, 'youtube', false, ${`yt_skip_${runTag.slice(0, 8)}`})
          returning id::text as id`;
        const lineId = requireRow(line, "temp youtube line").id;
        // Committed setup: reauth_required, never connected. Since 0423 a connected status grants
        // an official « Compte vérifié » (trigger connections_official_status) that the deletion of
        // the line below does not remove, and that would leak into the other files of the shard.
        // The claim order under test reads sync_jobs only, whatever the connection status.
        const [conn] = await tx<{ id: string }[]>`
          insert into social.connections
            (account_id, social_account_id, network_code, external_account_id, status)
          values (${creatorA}, ${lineId}, 'youtube', ${`UC_SKIP_${runTag}`}, 'reauth_required')
          returning id::text as id`;
        const connectionId = requireRow(conn, "temp connection").id;

        const [job1] = await tx<{ id: string }[]>`
          insert into social.sync_jobs
            (connection_id, account_id, network_code, job_kind, priority, available_at, idempotency_key)
          values (${connectionId}, ${creatorA}, 'youtube', 'initial_sync', 10,
                  now() - interval '2 minutes', ${`skip:${runTag}:1`})
          returning id::text`;
        const [job2] = await tx<{ id: string }[]>`
          insert into social.sync_jobs
            (connection_id, account_id, network_code, job_kind, priority, available_at, idempotency_key)
          values (${connectionId}, ${creatorA}, 'youtube', 'periodic_sync', 20,
                  now() - interval '1 minute', ${`skip:${runTag}:2`})
          returning id::text`;
        // Higher priority (1) but scheduled in the future: must be excluded by available_at <= now().
        await tx`
          insert into social.sync_jobs
            (connection_id, account_id, network_code, job_kind, priority, available_at, idempotency_key)
          values (${connectionId}, ${creatorA}, 'youtube', 'on_demand_sync', 1,
                  now() + interval '1 hour', ${`skip:${runTag}:future`})`;

        return {
          lineId,
          connectionId,
          job1Id: requireRow(job1, "job1").id,
          job2Id: requireRow(job2, "job2").id,
        };
      });
      tempLineId = setup.lineId;

      let signalTx1Claimed!: () => void;
      const tx1Claimed = new Promise<void>((resolve) => {
        signalTx1Claimed = resolve;
      });
      let signalTx2Done!: () => void;
      const tx2Done = new Promise<void>((resolve) => {
        signalTx2Done = resolve;
      });

      const worker1 = inRolledBackTransaction(migration, async (tx1) => {
        try {
          const [row] = await tx1<{ id: string }[]>`
            select id::text
              from social.sync_jobs
             where connection_id = ${setup.connectionId}
               and status = 'pending'
               and available_at <= now()
             order by priority, available_at, id
             for update skip locked
             limit 1`;
          signalTx1Claimed();
          await tx2Done;
          return row?.id;
        } finally {
          signalTx1Claimed();
        }
      });

      const worker2 = inRolledBackTransaction(localSuperuser(), async (tx2) => {
        try {
          await tx1Claimed;
          const [row] = await tx2<{ id: string }[]>`
            select id::text
              from social.sync_jobs
             where connection_id = ${setup.connectionId}
               and status = 'pending'
               and available_at <= now()
             order by priority, available_at, id
             for update skip locked
             limit 1`;
          return row?.id;
        } finally {
          signalTx2Done();
        }
      });

      const [claimed1, claimed2] = await Promise.all([worker1, worker2]);
      expect(claimed1).toBe(setup.job1Id);
      expect(claimed2).toBe(setup.job2Id);
    } finally {
      if (tempLineId !== undefined) {
        await migration`
          delete from profiles.creator_social_accounts where id = ${tempLineId}`;
      }
    }
  });

  it("SA-DB-11 (0414): social.quota_usage_buckets enforces bucket_key shape, non-negative usage and positive budget", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const upsert = await probe(
        tx,
        `insert into social.quota_usage_buckets
           (network_code, bucket_key, units_used, units_budget)
         values ('youtube', '2026-12-16-PT', 125, 10000)
         on conflict (network_code, bucket_key) do update
           set units_used = social.quota_usage_buckets.units_used + excluded.units_used`,
      );
      expect(upsert).toEqual({ outcome: "rows", count: 1 });

      expect(
        await probe(
          tx,
          `insert into social.quota_usage_buckets
             (network_code, bucket_key, units_used, units_budget)
           values ('youtube', 'bad key', 0, 10000)`,
        ),
      ).toEqual({ outcome: "error", code: CHECK_VIOLATION });

      expect(
        await probe(
          tx,
          `insert into social.quota_usage_buckets
             (network_code, bucket_key, units_used, units_budget)
           values ('youtube', '2026-12-17-PT', -1, 10000)`,
        ),
      ).toEqual({ outcome: "error", code: CHECK_VIOLATION });

      expect(
        await probe(
          tx,
          `insert into social.quota_usage_buckets
             (network_code, bucket_key, units_used, units_budget)
           values ('youtube', '2026-12-17-PT', 0, 0)`,
        ),
      ).toEqual({ outcome: "error", code: CHECK_VIOLATION });
    });
  });

  it("SA-DB-12 (0414 DG-10): social.account_snapshots enforces basis points (0..10000), availability consistency, period bounds and retention >= collected_at", async () => {
    const creatorA = dataSet.accounts.creator.a.id;

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      // Valid unavailable followers snapshot (NULL followers_count paired with unavailable_by_api).
      const validUnavailable = await probe(
        tx,
        `insert into social.account_snapshots
           (connection_id, account_id, social_account_id, network_code, collected_at,
            is_instantaneous, followers_count, followers_availability, avg_view_percentage_bp,
            retention_expires_at)
         values ($1::uuid, $2::uuid, $3::uuid, 'instagram', '2026-12-16T00:00:00Z',
                 true, null, 'unavailable_by_api', 10000, '2027-01-15T00:00:00Z')`,
        [SOCIAL_CONNECTION_IDS.a, creatorA, CREATOR_SOCIAL_ACCOUNT_IDS.a],
      );
      expect(validUnavailable).toEqual({ outcome: "rows", count: 1 });

      const invalidCases = [
        {
          label: "bp > 10000",
          sql: `insert into social.account_snapshots
                  (connection_id, account_id, social_account_id, network_code, collected_at,
                   is_instantaneous, followers_count, followers_availability, avg_view_percentage_bp)
                values ($1::uuid, $2::uuid, $3::uuid, 'instagram', now(), true, 100, 'available', 10001)`,
        },
        {
          label: "available with null followers_count",
          sql: `insert into social.account_snapshots
                  (connection_id, account_id, social_account_id, network_code, collected_at,
                   is_instantaneous, followers_count, followers_availability)
                values ($1::uuid, $2::uuid, $3::uuid, 'instagram', now(), true, null, 'available')`,
        },
        {
          label: "unavailable with non-null followers_count",
          sql: `insert into social.account_snapshots
                  (connection_id, account_id, social_account_id, network_code, collected_at,
                   is_instantaneous, followers_count, followers_availability)
                values ($1::uuid, $2::uuid, $3::uuid, 'instagram', now(), true, 42, 'unavailable_by_api')`,
        },
        {
          label: "instantaneous with period_start_date",
          sql: `insert into social.account_snapshots
                  (connection_id, account_id, social_account_id, network_code, collected_at,
                   is_instantaneous, period_start_date, followers_count, followers_availability)
                values ($1::uuid, $2::uuid, $3::uuid, 'instagram', now(), true, '2026-12-01', 100, 'available')`,
        },
        {
          label: "window with end before start",
          sql: `insert into social.account_snapshots
                  (connection_id, account_id, social_account_id, network_code, collected_at,
                   is_instantaneous, period_start_date, period_end_date, followers_count,
                   followers_availability)
                values ($1::uuid, $2::uuid, $3::uuid, 'instagram', now(), false,
                        '2026-12-10', '2026-12-01', 100, 'available')`,
        },
        {
          label: "retention before collected_at",
          sql: `insert into social.account_snapshots
                  (connection_id, account_id, social_account_id, network_code, collected_at,
                   is_instantaneous, followers_count, followers_availability, retention_expires_at)
                values ($1::uuid, $2::uuid, $3::uuid, 'instagram', '2026-12-16T00:00:00Z', true,
                        100, 'available', '2026-12-15T00:00:00Z')`,
        },
        {
          label: "metric_availability is not json object",
          sql: `insert into social.account_snapshots
                  (connection_id, account_id, social_account_id, network_code, collected_at,
                   is_instantaneous, followers_count, followers_availability, metric_availability)
                values ($1::uuid, $2::uuid, $3::uuid, 'instagram', now(), true,
                        100, 'available', '[]'::jsonb)`,
        },
      ] as const;

      for (const item of invalidCases) {
        expect(
          await probe(tx, item.sql, [
            SOCIAL_CONNECTION_IDS.a,
            creatorA,
            CREATOR_SOCIAL_ACCOUNT_IDS.a,
          ]),
          item.label,
        ).toEqual({ outcome: "error", code: CHECK_VIOLATION });
      }
    });
  });

  it("SA-DB-13 (0414): social.content_items & content_metric_snapshots enforce uniqueness, closed format/provenance, counters and bp bounds", async () => {
    const creatorA = dataSet.accounts.creator.a.id;

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const [itemRow] = await tx<{ id: string }[]>`
        insert into social.content_items
          (connection_id, account_id, network_code, external_content_id, content_format,
           format_detection_method, published_at, duration_seconds)
        values (${SOCIAL_CONNECTION_IDS.a}, ${creatorA}, 'instagram', 'ig_post_probe_1',
                'short_video', 'duration_heuristic', '2026-12-10T00:00:00Z', 42)
        returning id::text`;
      const item = requireRow(itemRow, "inserted content_item");

      expect(
        await probe(
          tx,
          `insert into social.content_items
             (connection_id, account_id, network_code, external_content_id, content_format,
              published_at)
           values ($1::uuid, $2::uuid, 'instagram', 'ig_post_probe_1', 'short_video', now())`,
          [SOCIAL_CONNECTION_IDS.a, creatorA],
        ),
      ).toEqual({ outcome: "error", code: UNIQUE_VIOLATION });

      expect(
        await probe(
          tx,
          `insert into social.content_items
             (connection_id, account_id, network_code, external_content_id, content_format,
              published_at)
           values ($1::uuid, $2::uuid, 'instagram', 'ig_post_probe_2', 'podcast', now())`,
          [SOCIAL_CONNECTION_IDS.a, creatorA],
        ),
      ).toEqual({ outcome: "error", code: CHECK_VIOLATION });

      expect(
        await probe(
          tx,
          `insert into social.content_metric_snapshots
             (content_item_id, collected_at, views, avg_view_percentage_bp)
           values ($1::uuid, now(), 500, 4850)`,
          [item.id],
        ),
      ).toEqual({ outcome: "rows", count: 1 });

      expect(
        await probe(
          tx,
          `insert into social.content_metric_snapshots
             (content_item_id, collected_at, views)
           values ($1::uuid, now(), -1)`,
          [item.id],
        ),
      ).toEqual({ outcome: "error", code: CHECK_VIOLATION });

      expect(
        await probe(
          tx,
          `insert into social.content_metric_snapshots
             (content_item_id, collected_at, avg_view_percentage_bp)
           values ($1::uuid, now(), 10001)`,
          [item.id],
        ),
      ).toEqual({ outcome: "error", code: CHECK_VIOLATION });
    });
  });

  it("SA-DB-14 (0414 D15): social.audience_demographics_snapshots enforces closed dimensions, empty unavailable arrays, window bounds and excludes minor bands", async () => {
    const creatorA = dataSet.accounts.creator.a.id;

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const validAge = await probe(
        tx,
        `insert into social.audience_demographics_snapshots
           (connection_id, account_id, social_account_id, network_code, collected_at,
            window_start_date, window_end_date, dimension, availability, distribution)
         values ($1::uuid, $2::uuid, $3::uuid, 'instagram', now(),
                 '2026-11-16', '2026-12-16', 'age', 'available',
                 '[{"code":"18_24","shareBp":4500},{"code":"25_34","shareBp":3500}]'::jsonb)`,
        [SOCIAL_CONNECTION_IDS.a, creatorA, CREATOR_SOCIAL_ACCOUNT_IDS.a],
      );
      expect(validAge).toEqual({ outcome: "rows", count: 1 });

      const validRestricted = await probe(
        tx,
        `insert into social.audience_demographics_snapshots
           (connection_id, account_id, social_account_id, network_code, collected_at,
            window_start_date, window_end_date, dimension, availability, distribution)
         values ($1::uuid, $2::uuid, $3::uuid, 'instagram', now(),
                 '2026-11-16', '2026-12-16', 'gender', 'restricted_by_threshold', '[]'::jsonb)`,
        [SOCIAL_CONNECTION_IDS.a, creatorA, CREATOR_SOCIAL_ACCOUNT_IDS.a],
      );
      expect(validRestricted).toEqual({ outcome: "rows", count: 1 });

      const invalidCases = [
        {
          label: "D15 minor band 13_17",
          sql: `insert into social.audience_demographics_snapshots
                  (connection_id, account_id, social_account_id, network_code, collected_at,
                   window_start_date, window_end_date, dimension, availability, distribution)
                values ($1::uuid, $2::uuid, $3::uuid, 'instagram', now(),
                        '2026-11-16', '2026-12-16', 'age', 'available',
                        '[{"code":"13_17","shareBp":500},{"code":"18_24","shareBp":9500}]'::jsonb)`,
        },
        {
          label: "D15 minor band age13-17",
          sql: `insert into social.audience_demographics_snapshots
                  (connection_id, account_id, social_account_id, network_code, collected_at,
                   window_start_date, window_end_date, dimension, availability, distribution)
                values ($1::uuid, $2::uuid, $3::uuid, 'instagram', now(),
                        '2026-11-16', '2026-12-16', 'age', 'available',
                        '[{"code":"age13-17","shareBp":500}]'::jsonb)`,
        },
        {
          label: "unavailable with non-empty distribution",
          sql: `insert into social.audience_demographics_snapshots
                  (connection_id, account_id, social_account_id, network_code, collected_at,
                   window_start_date, window_end_date, dimension, availability, distribution)
                values ($1::uuid, $2::uuid, $3::uuid, 'instagram', now(),
                        '2026-11-16', '2026-12-16', 'country', 'unavailable_by_api',
                        '[{"code":"FR","shareBp":5000}]'::jsonb)`,
        },
        {
          label: "unknown dimension",
          sql: `insert into social.audience_demographics_snapshots
                  (connection_id, account_id, social_account_id, network_code, collected_at,
                   window_start_date, window_end_date, dimension, availability, distribution)
                values ($1::uuid, $2::uuid, $3::uuid, 'instagram', now(),
                        '2026-11-16', '2026-12-16', 'city', 'available', '[]'::jsonb)`,
        },
        {
          label: "window_end_date before window_start_date",
          sql: `insert into social.audience_demographics_snapshots
                  (connection_id, account_id, social_account_id, network_code, collected_at,
                   window_start_date, window_end_date, dimension, availability, distribution)
                values ($1::uuid, $2::uuid, $3::uuid, 'instagram', now(),
                        '2026-12-16', '2026-12-01', 'country', 'available', '[]'::jsonb)`,
        },
      ] as const;

      for (const item of invalidCases) {
        expect(
          await probe(tx, item.sql, [
            SOCIAL_CONNECTION_IDS.a,
            creatorA,
            CREATOR_SOCIAL_ACCOUNT_IDS.a,
          ]),
          item.label,
        ).toEqual({ outcome: "error", code: CHECK_VIOLATION });
      }
    });
  });

  it("SA-DB-15 (0414 E-7 / E-9): elevated social.sync_accounts and social.purge_retention log to audit.audit_events for influx_worker_login only", async () => {
    const subjectA = SOCIAL_CONNECTION_IDS.a;
    const subjectB = SOCIAL_CONNECTION_IDS.b;

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const types = await tx<
        {
          code: string;
          domain: string;
          subject_type: string;
          export_class: string;
        }[]
      >`
        select code, domain, subject_type, export_class::text
          from audit.event_types
         where code in ('elevated.social.sync_accounts', 'elevated.social.purge_retention')
         order by code`;
      expect(types).toEqual([
        {
          code: "elevated.social.purge_retention",
          domain: "social",
          subject_type: "social_connection",
          export_class: "exported",
        },
        {
          code: "elevated.social.sync_accounts",
          domain: "social",
          subject_type: "social_connection",
          export_class: "exported",
        },
      ]);

      const [syncSeq, purgeSeq] = await actAs(tx, "worker", async () => {
        const [r1] = await tx<{ seq: string }[]>`
          select audit.append_elevated('social.sync_accounts', ${subjectA}::uuid)::text as seq`;
        const [r2] = await tx<{ seq: string }[]>`
          select audit.append_elevated('social.purge_retention', ${subjectB}::uuid)::text as seq`;
        return [
          requireRow(r1, "sync audit seq").seq,
          requireRow(r2, "purge audit seq").seq,
        ];
      });

      const logged = await tx<
        {
          event_type: string;
          subject_type: string;
          subject_id: string;
          actor_type: string;
          payload: Record<string, unknown>;
        }[]
      >`
        select event_type, subject_type, subject_id::text, actor_type::text, payload
          from audit.audit_events
         where chain_key = 'global' and seq in (${syncSeq}, ${purgeSeq})
         order by seq`;
      expect(logged).toEqual([
        {
          event_type: "elevated.social.sync_accounts",
          subject_type: "social_connection",
          subject_id: subjectA,
          actor_type: "system",
          payload: { operation: "social.sync_accounts" },
        },
        {
          event_type: "elevated.social.purge_retention",
          subject_type: "social_connection",
          subject_id: subjectB,
          actor_type: "system",
          payload: { operation: "social.purge_retention" },
        },
      ]);

      // E-8 is seeded by 0460 (SAG-03): the worker journals it; non-worker login roles fail with 42501.
      expect(
        await actAs(tx, "worker", () =>
          probe(
            tx,
            "select audit.append_elevated('social.compute_scores', $1::uuid)",
            [subjectA],
          ),
        ),
      ).toEqual({ outcome: "rows", count: 1 });

      expect(
        await actAs(tx, "auth", () =>
          probe(
            tx,
            "select audit.append_elevated('social.sync_accounts', $1::uuid)",
            [subjectA],
          ),
        ),
      ).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });

      expect(
        await actAs(tx, "privacy", () =>
          probe(
            tx,
            "select audit.append_elevated('social.purge_retention', $1::uuid)",
            [subjectB],
          ),
        ),
      ).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });
    });
  });

  it("SA-DB-16 (0414): RLS allows creator SELECT on own snapshots only, denies sync_jobs/quota/content tables, and limits agent/admin reads to aal2", async () => {
    const creatorA = memberContext("creator", "a");
    const agentA1 = internalContext("agent", "a", "aal1");
    const agentA2 = internalContext("agent", "a", "aal2");
    const adminA2 = internalContext("admin", "a", "aal2");

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const ownAccountSnaps = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<{ account_id: string }[]>`
            select account_id::text from social.account_snapshots`,
      );
      expect(ownAccountSnaps.length).toBeGreaterThanOrEqual(1);
      expect(
        ownAccountSnaps.every((row) => row.account_id === creatorA.accountId),
      ).toBe(true);

      const ownDemoSnaps = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<{ account_id: string }[]>`
            select account_id::text from social.audience_demographics_snapshots`,
      );
      expect(ownDemoSnaps.length).toBeGreaterThanOrEqual(1);
      expect(
        ownDemoSnaps.every((row) => row.account_id === creatorA.accountId),
      ).toBe(true);

      for (const stmt of [
        "select 1 from social.sync_jobs",
        "select 1 from social.quota_usage_buckets",
        "select 1 from social.content_items",
        "select 1 from social.content_metric_snapshots",
        `delete from social.account_snapshots where account_id = '${creatorA.accountId}'`,
      ]) {
        expect(
          await actAsMember(tx, "influx_creator", creatorA, () =>
            probe(tx, stmt),
          ),
        ).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });
      }

      // Agent in aal1 sees 0 rows across all internal-readable 0414 tables.
      await actAsInternal(tx, "influx_agent", agentA1, async () => {
        expect(await tx`select 1 from social.sync_jobs`).toHaveLength(0);
        expect(await tx`select 1 from social.quota_usage_buckets`).toHaveLength(
          0,
        );
        expect(await tx`select 1 from social.account_snapshots`).toHaveLength(
          0,
        );
        expect(
          await tx`select 1 from social.audience_demographics_snapshots`,
        ).toHaveLength(0);
      });

      // Agent & admin in aal2 read those 4 tables, while content_items and content_metric_snapshots stay locked.
      await actAsInternal(tx, "influx_agent", agentA2, async () => {
        expect(
          (await tx`select 1 from social.sync_jobs`).length,
        ).toBeGreaterThanOrEqual(2);
        expect(
          (await tx`select 1 from social.quota_usage_buckets`).length,
        ).toBeGreaterThanOrEqual(1);
        expect(
          (await tx`select 1 from social.account_snapshots`).length,
        ).toBeGreaterThanOrEqual(2);
        expect(
          (await tx`select 1 from social.audience_demographics_snapshots`)
            .length,
        ).toBeGreaterThanOrEqual(2);
      });

      for (const internal of [
        { role: "influx_agent" as const, ctx: agentA2 },
        { role: "influx_admin" as const, ctx: adminA2 },
      ]) {
        expect(
          await actAsInternal(tx, internal.role, internal.ctx, () =>
            probe(tx, "select 1 from social.content_items"),
          ),
        ).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });
        expect(
          await actAsInternal(tx, internal.role, internal.ctx, () =>
            probe(tx, "select 1 from social.content_metric_snapshots"),
          ),
        ).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });
      }
    });
  });

  it("SA-DB-17 (0413 + 0414): influx_worker holds schema USAGE and token vault EXECUTE only, with zero table or sequence privilege in schema social", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const [schemaUsage] = await tx<{ allowed: boolean }[]>`
        select pg_catalog.has_schema_privilege('influx_worker', 'social', 'USAGE') as allowed`;
      expect(schemaUsage?.allowed).toBe(true);

      const workerRelations = await tx<{ name: string }[]>`
        select c.relname as name
          from pg_catalog.pg_class c
         where c.relnamespace = 'social'::regnamespace
           and (
             (c.relkind in ('r', 'p', 'v', 'm')
              and (pg_catalog.has_table_privilege('influx_worker', c.oid,
                                                   'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
                   or pg_catalog.has_any_column_privilege('influx_worker', c.oid,
                                                          'SELECT, INSERT, UPDATE, REFERENCES')))
             or (c.relkind = 'S'
                 and pg_catalog.has_sequence_privilege('influx_worker', c.oid, 'USAGE, SELECT, UPDATE'))
           )`;
      expect(workerRelations).toEqual([]);

      for (const stmt of [
        "select 1 from social.providers",
        "select 1 from social.connections",
        "select 1 from social.sync_jobs",
        "select 1 from social.account_snapshots",
        `select 1 from social.content_items where id = '${SOCIAL_CONTENT_ITEM_IDS.a}'`,
      ]) {
        expect(await actAs(tx, "worker", () => probe(tx, stmt))).toEqual({
          outcome: "error",
          code: INSUFFICIENT_PRIVILEGE,
        });
      }
    });
  });

  it("SA-DB-18 (0415): registers the 7 audit.event_types, 13 SECURITY DEFINER doors (influx_social_definer, empty search_path, zero dynamic SQL), and refuses cross-role execution", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const eventTypes = await tx<
        {
          code: string;
          domain: string;
          subject_type: string;
          export_class: string;
        }[]
      >`
        select code, domain, subject_type, export_class::text
          from audit.event_types
         where code in (
           'social.duplicate_claim_blocked',
           'social.connection_created',
           'social.connection_reconnected',
           'social.connection_disconnected',
           'social.on_demand_sync_requested',
           'social.external_unavailable',
           'social.retention_purged'
         )
         order by code`;
      expect(eventTypes).toEqual([
        {
          code: "social.connection_created",
          domain: "social",
          subject_type: "social_connection",
          export_class: "exported",
        },
        {
          code: "social.connection_disconnected",
          domain: "social",
          subject_type: "social_connection",
          export_class: "exported",
        },
        {
          code: "social.connection_reconnected",
          domain: "social",
          subject_type: "social_connection",
          export_class: "exported",
        },
        {
          code: "social.duplicate_claim_blocked",
          domain: "social",
          subject_type: "social_connection",
          export_class: "excluded_security",
        },
        {
          code: "social.external_unavailable",
          domain: "social",
          subject_type: "social_connection",
          export_class: "exported",
        },
        {
          code: "social.on_demand_sync_requested",
          domain: "social",
          subject_type: "social_connection",
          export_class: "exported",
        },
        {
          code: "social.retention_purged",
          domain: "social",
          subject_type: "social_connection",
          export_class: "exported",
        },
      ]);

      const creatorA = memberContext("creator", "a");
      const advA = memberContext("advertiser", "a");
      const refusedCalls: readonly (() => Promise<ProbeResult>)[] = [
        () =>
          actAsMember(tx, "influx_advertiser", advA, () =>
            probe(
              tx,
              "select * from social.consume_oauth_state($1::bytea, $2::bytea, 'youtube')",
              [sha256Bytes("s"), sha256Bytes("n")],
            ),
          ),
        () =>
          actAsMember(tx, "influx_creator", creatorA, () =>
            probe(
              tx,
              "select * from social.claim_sync_jobs('w1', 5, '{}'::jsonb)",
            ),
          ),
        () =>
          actAs(tx, "worker", () =>
            probe(
              tx,
              "select * from social.disconnect_own_connection($1::uuid, 'user_disconnect')",
              [SOCIAL_CONNECTION_IDS.a],
            ),
          ),
        () =>
          actAs(tx, "auth", () =>
            probe(tx, "select * from social.recover_stale_sync_jobs(600)"),
          ),
        () =>
          actAs(tx, "privacy", () =>
            probe(tx, "select social.purge_expired_oauth_states(3600, 100)"),
          ),
      ];
      for (const callRefused of refusedCalls) {
        expect(await callRefused()).toEqual({
          outcome: "error",
          code: INSUFFICIENT_PRIVILEGE,
        });
      }
    });
  });

  it("SA-DB-19 (0415): social.create_oauth_state & consume_oauth_state enforce ownership, kill-switch, suspended profile, single-use consumption, and nonce/creator binding", async () => {
    const creatorA = memberContext("creator", "a");
    const creatorB = memberContext("creator", "b");

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const stateHash = sha256Bytes(`state:${randomUUID()}`);
      const nonceHash = sha256Bytes(`nonce:${randomUUID()}`);
      const lineYtA = await createTempSocialLine(
        tx,
        creatorA.accountId,
        "youtube",
        "yt_sa19_a",
      );

      // Other creator's social_account_id fails with P0002 (404, T14).
      const foreignLine = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          probe(
            tx,
            `select * from social.create_oauth_state(
             $1::bytea, $2::bytea, 'youtube', $3::uuid,
             array['https://www.googleapis.com/auth/youtube.readonly']::text[],
             'networks_hub', 1::smallint,
             pg_catalog.decode($4, 'hex'), pg_catalog.decode($5, 'hex'), pg_catalog.decode($6, 'hex'),
             600
           )`,
            [
              stateHash,
              nonceHash,
              CREATOR_SOCIAL_ACCOUNT_IDS.b,
              VALID_IV_HEX,
              VALID_CIPHERTEXT_HEX,
              VALID_TAG_HEX,
            ],
          ),
      );
      expect(foreignLine).toEqual({ outcome: "error", code: NO_DATA_FOUND });

      // Disabled provider fails with 55000.
      const disabledProvider = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          probe(
            tx,
            `select * from social.create_oauth_state(
               $1::bytea, $2::bytea, 'instagram', null,
               array['instagram_basic']::text[], 'networks_hub'
             )`,
            [stateHash, nonceHash],
          ),
      );
      expect(disabledProvider).toEqual({
        outcome: "error",
        code: NOT_IN_PREREQUISITE_STATE,
      });

      const created = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<{ expires_at: Date }[]>`
          select expires_at
            from social.create_oauth_state(
              ${stateHash}::bytea,
              ${nonceHash}::bytea,
              'youtube',
              ${lineYtA}::uuid,
              array['https://www.googleapis.com/auth/youtube.readonly']::text[],
              'profile_step3_network',
              1::smallint,
              pg_catalog.decode(${VALID_IV_HEX}, 'hex'),
              pg_catalog.decode(${VALID_CIPHERTEXT_HEX}, 'hex'),
              pg_catalog.decode(${VALID_TAG_HEX}, 'hex'),
              600
            )`,
      );
      expect(created).toHaveLength(1);

      // Wrong creator or wrong nonce returns 0 rows without consuming state.
      const crossCreator = await actAsMember(
        tx,
        "influx_creator",
        creatorB,
        () =>
          tx`
          select * from social.consume_oauth_state(${stateHash}::bytea, ${nonceHash}::bytea, 'youtube')`,
      );
      expect(crossCreator).toHaveLength(0);

      const badNonce = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx`
          select * from social.consume_oauth_state(${stateHash}::bytea, ${sha256Bytes("wrong")}::bytea, 'youtube')`,
      );
      expect(badNonce).toHaveLength(0);

      // Valid consumption returns the state once, then replay returns 0 rows.
      const consumed = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<
            {
              account_id: string;
              social_account_id: string;
              network_code: string;
              return_context: string;
              pkce_key_version: number;
            }[]
          >`
          select account_id::text, social_account_id::text, network_code, return_context, pkce_key_version
            from social.consume_oauth_state(${stateHash}::bytea, ${nonceHash}::bytea, 'youtube')`,
      );
      expect(consumed).toEqual([
        {
          account_id: creatorA.accountId,
          social_account_id: lineYtA,
          network_code: "youtube",
          return_context: "profile_step3_network",
          pkce_key_version: 1,
        },
      ]);

      const replay = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx`
          select * from social.consume_oauth_state(${stateHash}::bytea, ${nonceHash}::bytea, 'youtube')`,
      );
      expect(replay).toHaveLength(0);

      // Suspended creator profile cannot create state (55000).
      await tx`
        update profiles.creator_public_profiles
           set status = 'suspended'
         where account_id = ${creatorA.accountId}`;
      const suspendedStart = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          probe(
            tx,
            `select * from social.create_oauth_state(
               $1::bytea, $2::bytea, 'youtube', null,
               array['https://www.googleapis.com/auth/youtube.readonly']::text[],
               'networks_hub'
             )`,
            [sha256Bytes(`s2:${randomUUID()}`), nonceHash],
          ),
      );
      expect(suspendedStart).toEqual({
        outcome: "error",
        code: NOT_IN_PREREQUISITE_STATE,
      });
    });
  });

  it("SA-DB-20 (0415 RG-SA09/SA20): complete_oauth_connection creates line + connection + initial_sync P10 + audit, syncs canonical handle/URL cleanly with 0217/0243 triggers, and blocks external_account_mismatch", async () => {
    const creatorA = memberContext("creator", "a");

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const created = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<
            {
              outcome: string;
              connection_id: string;
              social_account_id: string;
              status: string;
            }[]
          >`
          select outcome, connection_id::text, social_account_id::text, status
            from social.complete_oauth_connection(
              'youtube', null, 'UC_SA20_NEW_1', '@sa20new', 'SA20 Channel',
              'https://www.youtube.com/@sa20new', 'standard', 'connected',
              array['https://www.googleapis.com/auth/youtube.readonly']::text[]
            )`,
      );
      const first = requireRow(created[0], "created connection");
      expect(first.outcome).toBe("created");
      expect(first.status).toBe("connected");

      const [initialJob] = await tx<
        { job_kind: string; priority: number; status: string }[]
      >`
        select job_kind, priority, status
          from social.sync_jobs
         where connection_id = ${first.connection_id}`;
      expect(initialJob).toEqual({
        job_kind: "initial_sync",
        priority: 10,
        status: "pending",
      });

      const [auditCreated] = await tx<
        { event_type: string; payload: Record<string, unknown> }[]
      >`
        select event_type, payload
          from audit.audit_events
         where subject_type = 'social_connection'
           and subject_id = ${first.connection_id}
         order by seq desc
         limit 1`;
      expect(auditCreated?.event_type).toBe("social.connection_created");
      expect(JSON.stringify(auditCreated?.payload)).not.toContain("@sa20new");

      // Linking an existing line updates canonical handle/URL (RG-SA09) across 0217/0243 triggers.
      const existingLine = await createTempSocialLine(
        tx,
        creatorA.accountId,
        "youtube",
        "@declared_old",
      );
      const linked = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<
            {
              outcome: string;
              connection_id: string;
              social_account_id: string;
            }[]
          >`
          select outcome, connection_id::text, social_account_id::text
            from social.complete_oauth_connection(
              'youtube', ${existingLine}::uuid, 'UC_SA20_EXISTING_2', '@canonical_new',
              'Canonical Two', 'https://www.youtube.com/@canonical_new', 'brand_account',
              'partial_scopes', array['https://www.googleapis.com/auth/youtube.readonly']::text[]
            )`,
      );
      const linkedRow = requireRow(linked[0], "linked existing line");
      expect(linkedRow.outcome).toBe("created");
      expect(linkedRow.social_account_id).toBe(existingLine);

      const [updatedLine] = await tx<{ handle: string; profile_url: string }[]>`
        select handle, profile_url
          from profiles.creator_social_accounts
         where id = ${existingLine}`;
      expect(updatedLine).toEqual({
        handle: "@canonical_new",
        profile_url: "https://www.youtube.com/@canonical_new",
      });

      // Mismatch when reconnecting that line with a different external_account_id.
      const mismatch = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<{ outcome: string; connection_id: string | null }[]>`
          select outcome, connection_id::text
            from social.complete_oauth_connection(
              'youtube', ${existingLine}::uuid, 'UC_DIFFERENT_CHANNEL', '@other',
              'Other', 'https://www.youtube.com/@other', 'standard', 'connected',
              array['https://www.googleapis.com/auth/youtube.readonly']::text[]
            )`,
      );
      expect(mismatch[0]).toEqual({
        outcome: "external_account_mismatch",
        connection_id: null,
      });
    });
  });

  it("SA-DB-21 (0415 RG-SA08/SA10): blocks cross-creator duplicate claim with AL71 audit (0 handle/URL C-2) and enforces 10 active connections cap", async () => {
    const creatorA = memberContext("creator", "a");
    const creatorB = memberContext("creator", "b");

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const [connA] = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<{ outcome: string; connection_id: string }[]>`
          select outcome, connection_id::text
            from social.complete_oauth_connection(
              'youtube', null, 'UC_SA21_CLAIMED', '@secret_handle_a', 'Channel A',
              'https://www.youtube.com/@secret_handle_a', 'standard', 'connected',
              array['https://www.googleapis.com/auth/youtube.readonly']::text[]
            )`,
      );
      const claimA = requireRow(connA, "creator A connection");
      expect(claimA.outcome).toBe("created");

      const blockedB = await actAsMember(
        tx,
        "influx_creator",
        creatorB,
        () =>
          tx<{ outcome: string; connection_id: string | null }[]>`
          select outcome, connection_id::text
            from social.complete_oauth_connection(
              'youtube', null, 'UC_SA21_CLAIMED', '@attacker_handle_b', 'Attacker',
              'https://www.youtube.com/@attacker_handle_b', 'standard', 'connected',
              array['https://www.googleapis.com/auth/youtube.readonly']::text[]
            )`,
      );
      expect(blockedB[0]).toEqual({
        outcome: "duplicate_claim_blocked",
        connection_id: null,
      });

      const [auditDup] = await tx<
        {
          event_type: string;
          actor_account_id: string;
          payload: Record<string, unknown>;
        }[]
      >`
        select event_type, actor_account_id::text, payload
          from audit.audit_events
         where event_type = 'social.duplicate_claim_blocked'
           and subject_id = ${claimA.connection_id}
         order by seq desc
         limit 1`;
      expect(auditDup?.actor_account_id).toBe(creatorB.accountId);
      expect(auditDup?.payload).toEqual({
        alertCode: "AL71",
        networkCode: "youtube",
      });

      // Fill creator A up to 10 active connections (1 already created above -> add 9 more).
      for (let idx = 2; idx <= 10; idx += 1) {
        const [res] = await actAsMember(
          tx,
          "influx_creator",
          creatorA,
          () =>
            tx<{ outcome: string }[]>`
            select outcome
              from social.complete_oauth_connection(
                'youtube', null, ${`UC_SA21_CAP_${idx}`}, ${`@sa21_cap_${idx}`},
                ${`Cap ${idx}`}, ${`https://www.youtube.com/@sa21_cap_${idx}`},
                'standard', 'connected',
                array['https://www.googleapis.com/auth/youtube.readonly']::text[]
              )`,
        );
        expect(res?.outcome).toBe("created");
      }

      // 11th active account hits connection_limit_reached.
      const [eleventh] = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<{ outcome: string }[]>`
          select outcome
            from social.complete_oauth_connection(
              'youtube', null, 'UC_SA21_CAP_11', '@sa21_cap_11', 'Cap 11',
              'https://www.youtube.com/@sa21_cap_11', 'standard', 'connected',
              array['https://www.googleapis.com/auth/youtube.readonly']::text[]
            )`,
      );
      expect(eleventh?.outcome).toBe("connection_limit_reached");

      // Reconnecting an existing active slot still succeeds at 10/10.
      const [reconnectAtCap] = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<{ outcome: string }[]>`
            select outcome
              from social.complete_oauth_connection(
                'youtube', null, 'UC_SA21_CLAIMED', '@secret_handle_a', 'Channel A',
                'https://www.youtube.com/@secret_handle_a', 'standard', 'connected',
                array['https://www.googleapis.com/auth/youtube.readonly']::text[]
              )`,
      );
      expect(reconnectAtCap?.outcome).toBe("reconnected");
    });
  });

  it("SA-DB-22 (0415 RG-SA15/SA20): disconnect_own_connection wipes tokens, keeps creator_social_accounts, queues P0 revocation_cleanup; enqueue_own_on_demand_sync enforces 6h cooldown and T14", async () => {
    const creatorA = memberContext("creator", "a");
    const creatorB = memberContext("creator", "b");

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const [connRow] = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<{ connection_id: string; social_account_id: string }[]>`
          select connection_id::text, social_account_id::text
            from social.complete_oauth_connection(
              'youtube', null, 'UC_SA22_CONN', '@sa22conn', 'SA22',
              'https://www.youtube.com/@sa22conn', 'standard', 'connected',
              array['https://www.googleapis.com/auth/youtube.readonly']::text[]
            )`,
      );
      const conn = requireRow(connRow, "SA22 connection");

      await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx`
          select social.upsert_tokens(
            ${conn.connection_id}::uuid, 1::smallint,
            pg_catalog.decode(${VALID_IV_HEX}, 'hex'),
            pg_catalog.decode(${VALID_CIPHERTEXT_HEX}, 'hex'),
            pg_catalog.decode(${VALID_TAG_HEX}, 'hex'),
            '2027-01-01T00:00:00Z'::timestamptz,
            null, null, null, null,
            array['https://www.googleapis.com/auth/youtube.readonly']::text[]
          )`,
      );

      // Creator B cannot enqueue on-demand sync or disconnect Creator A's connection (P0002 -> 404).
      expect(
        await actAsMember(tx, "influx_creator", creatorB, () =>
          probe(
            tx,
            "select * from social.enqueue_own_on_demand_sync($1::uuid, 21600)",
            [conn.connection_id],
          ),
        ),
      ).toEqual({ outcome: "error", code: NO_DATA_FOUND });

      expect(
        await actAsMember(tx, "influx_creator", creatorB, () =>
          probe(
            tx,
            "select * from social.disconnect_own_connection($1::uuid, 'user_disconnect')",
            [conn.connection_id],
          ),
        ),
      ).toEqual({ outcome: "error", code: NO_DATA_FOUND });

      // First on-demand sync succeeds (P20); immediate repeat hits 6h cooldown.
      const [firstSync] = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<
            { enqueued: boolean; status: string; retry_after_seconds: number }[]
          >`
          select enqueued, status, retry_after_seconds
            from social.enqueue_own_on_demand_sync(${conn.connection_id}::uuid, 21600)`,
      );
      expect(firstSync).toEqual({
        enqueued: true,
        status: "pending",
        retry_after_seconds: 0,
      });

      const [cooldown] = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<
            { enqueued: boolean; status: string; retry_after_seconds: number }[]
          >`
          select enqueued, status, retry_after_seconds
            from social.enqueue_own_on_demand_sync(${conn.connection_id}::uuid, 21600)`,
      );
      expect(cooldown?.enqueued).toBe(false);
      expect(cooldown?.status).toBe("rate_limited");
      expect(cooldown?.retry_after_seconds).toBeGreaterThan(21500);

      // Disconnect wipes tokens, cancels pending jobs, creates P0 revocation_cleanup, keeps social line.
      const [disc] = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<{ tokens_wiped: boolean; cleanup_job_id: string }[]>`
          select tokens_wiped, cleanup_job_id::text
            from social.disconnect_own_connection(${conn.connection_id}::uuid, 'user_disconnect')`,
      );
      expect(disc?.tokens_wiped).toBe(true);
      expect(disc?.cleanup_job_id).toBeTruthy();

      const [tokCount] = await tx<{ count: number }[]>`
        select count(*)::int as count
          from social.oauth_tokens
         where connection_id = ${conn.connection_id}`;
      expect(tokCount?.count).toBe(0);

      const [keptLine] = await tx<{ count: number }[]>`
        select count(*)::int as count
          from profiles.creator_social_accounts
         where id = ${conn.social_account_id}`;
      expect(keptLine?.count).toBe(1);

      const jobsAfterDisc = await tx<
        { job_kind: string; priority: number; status: string }[]
      >`
        select job_kind, priority, status
          from social.sync_jobs
         where connection_id = ${conn.connection_id}
         order by id`;
      expect(jobsAfterDisc).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            job_kind: "initial_sync",
            status: "cancelled",
          }),
          expect.objectContaining({
            job_kind: "on_demand_sync",
            status: "cancelled",
          }),
          expect.objectContaining({
            job_kind: "revocation_cleanup",
            priority: 0,
            status: "pending",
          }),
        ]),
      );

      // On-demand sync on disconnected connection fails with 55000.
      expect(
        await actAsMember(tx, "influx_creator", creatorA, () =>
          probe(
            tx,
            "select * from social.enqueue_own_on_demand_sync($1::uuid, 21600)",
            [conn.connection_id],
          ),
        ),
      ).toEqual({ outcome: "error", code: NOT_IN_PREREQUISITE_STATE });
    });
  });

  it("SA-DB-23 (0415): worker schedule_due_periodic_syncs, recover_stale_sync_jobs, and claim_sync_jobs enforce 80 pct quota reserve, paused_until and kill-switch", async () => {
    const creatorA = memberContext("creator", "a");

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const [c1] = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<{ connection_id: string }[]>`
          select connection_id::text
            from social.complete_oauth_connection(
              'youtube', null, 'UC_SA23_1', '@sa23_1', 'SA23 One',
              'https://www.youtube.com/@sa23_1', 'standard', 'connected',
              array['https://www.googleapis.com/auth/youtube.readonly']::text[]
            )`,
      );
      const [c2] = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<{ connection_id: string }[]>`
          select connection_id::text
            from social.complete_oauth_connection(
              'youtube', null, 'UC_SA23_2', '@sa23_2', 'SA23 Two',
              'https://www.youtube.com/@sa23_2', 'standard', 'connected',
              array['https://www.googleapis.com/auth/youtube.readonly']::text[]
            )`,
      );
      const conn1 = requireRow(c1, "conn1").connection_id;
      const conn2 = requireRow(c2, "conn2").connection_id;

      // Mark conn1 initial_sync succeeded so conn1 can schedule a due periodic_sync.
      await tx`
        update social.sync_jobs
           set status = 'succeeded', finished_at = now()
         where connection_id = ${conn1}`;
      await tx`
        update social.connections
           set next_sync_at = now() - interval '5 minutes'
         where id = ${conn1}`;

      const scheduled = await actAs(
        tx,
        "worker",
        () =>
          tx<{ connection_id: string }[]>`
          select connection_id::text from social.schedule_due_periodic_syncs(50)`,
      );
      expect(scheduled.some((row) => row.connection_id === conn1)).toBe(true);

      // Bucket at 80 pct (8000 / 10000): claim initial_sync (conn2), defer periodic_sync (conn1).
      const bucketKey = "2026-12-17-PT";
      await actAs(
        tx,
        "worker",
        () =>
          tx`
          select * from social.record_quota_usage('youtube', ${bucketKey}, 8000, 10000, null)`,
      );

      const claimed80 = await actAs(
        tx,
        "worker",
        () =>
          tx<{ connection_id: string; job_kind: string }[]>`
          select connection_id::text, job_kind
            from social.claim_sync_jobs('worker-a', 10, ${tx.json({ youtube: bucketKey })})`,
      );
      expect(
        claimed80.some(
          (j) => j.connection_id === conn2 && j.job_kind === "initial_sync",
        ),
      ).toBe(true);
      expect(
        claimed80.some(
          (j) => j.connection_id === conn1 && j.job_kind === "periodic_sync",
        ),
      ).toBe(false);

      // Stale job (> 10 min) on conn2 is recovered back to pending.
      await tx`
        update social.sync_jobs
           set locked_at = now() - interval '15 minutes'
         where connection_id = ${conn2} and status = 'processing'`;
      const recovered = await actAs(
        tx,
        "worker",
        () =>
          tx<{ connection_id: string; written_status: string }[]>`
          select connection_id::text, written_status
            from social.recover_stale_sync_jobs(600)`,
      );
      expect(recovered).toContainEqual({
        connection_id: conn2,
        written_status: "pending",
      });

      // Paused bucket blocks initial_sync while allowing revocation_cleanup.
      await actAs(
        tx,
        "worker",
        () =>
          tx`
          select * from social.record_quota_usage(
            'youtube', ${bucketKey}, 0, 10000, (now() + interval '1 hour')::timestamptz
          )`,
      );
      await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx`select * from social.disconnect_own_connection(${conn1}::uuid, 'user_disconnect')`,
      );
      const claimedPaused = await actAs(
        tx,
        "worker",
        () =>
          tx<{ connection_id: string; job_kind: string }[]>`
          select connection_id::text, job_kind
            from social.claim_sync_jobs('worker-a', 10, ${tx.json({ youtube: bucketKey })})`,
      );
      expect(
        claimedPaused.some(
          (j) => j.connection_id === conn2 && j.job_kind === "initial_sync",
        ),
      ).toBe(false);
      expect(
        claimedPaused.some(
          (j) =>
            j.connection_id === conn1 && j.job_kind === "revocation_cleanup",
        ),
      ).toBe(true);

      // Kill-switch pauses non-cleanup jobs.
      await tx`update social.providers set is_enabled = false where network_code = 'youtube'`;
      await tx`
        update social.quota_usage_buckets
           set paused_until = null, units_used = 0
         where network_code = 'youtube' and bucket_key = ${bucketKey}`;
      const claimedDisabled = await actAs(
        tx,
        "worker",
        () =>
          tx<{ connection_id: string }[]>`
          select connection_id::text
            from social.claim_sync_jobs('worker-a', 10, ${tx.json({ youtube: bucketKey })})`,
      );
      expect(claimedDisabled.some((j) => j.connection_id === conn2)).toBe(
        false,
      );
    });
  });

  it("SA-DB-24 (0415): worker record_quota_usage & complete_sync_job enforce worker lock fencing, 0-retry-cost 429, max_attempts promotion, and external_unavailable AL70 audit", async () => {
    const creatorA = memberContext("creator", "a");

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const [c] = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<{ connection_id: string }[]>`
          select connection_id::text
            from social.complete_oauth_connection(
              'youtube', null, 'UC_SA24_1', '@sa24_1', 'SA24',
              'https://www.youtube.com/@sa24_1', 'standard', 'connected',
              array['https://www.googleapis.com/auth/youtube.readonly']::text[]
            )`,
      );
      const connId = requireRow(c, "conn").connection_id;

      const [quota] = await actAs(
        tx,
        "worker",
        () =>
          tx<{ units_used: number; is_reserved: boolean }[]>`
          select units_used, is_reserved
            from social.record_quota_usage('youtube', '2026-12-17-PT', 8000, 10000, null)`,
      );
      expect(quota).toEqual({ units_used: 8000, is_reserved: true });

      const claimed = await actAs(
        tx,
        "worker",
        () =>
          tx<{ job_id: string; connection_id: string; attempts: number }[]>`
          select job_id::text, connection_id::text, attempts
            from social.claim_sync_jobs('worker-sa24', 10, '{"youtube":"2026-12-17-PT"}'::jsonb)`,
      );
      const job = requireRow(
        claimed.find((r) => r.connection_id === connId),
        "claimed initial_sync",
      );
      expect(job.attempts).toBe(1);

      // Wrong worker fails fencing with 55000.
      expect(
        await actAs(tx, "worker", () =>
          probe(
            tx,
            "select * from social.complete_sync_job($1::bigint, 'other-worker', 'succeeded')",
            [job.job_id],
          ),
        ),
      ).toEqual({ outcome: "error", code: NOT_IN_PREREQUISITE_STATE });

      // 429 retry with p_consume_attempt = false restores attempts to 0.
      const [quotaRetry] = await actAs(
        tx,
        "worker",
        () =>
          tx<{ written_status: string }[]>`
          select written_status
            from social.complete_sync_job(
              ${job.job_id}::bigint, 'worker-sa24', 'retry', 1, 'rate_limited', 0, false
            )`,
      );
      expect(quotaRetry?.written_status).toBe("pending");

      const [attemptsAfter429] = await tx<{ attempts: number }[]>`
        select attempts from social.sync_jobs where id = ${job.job_id}::bigint`;
      expect(attemptsAfter429?.attempts).toBe(0);

      // Re-claim and mark definitive external_unavailable -> audits AL70.
      await actAs(
        tx,
        "worker",
        () =>
          tx`
          select * from social.claim_sync_jobs('worker-sa24', 10, '{"youtube":"2026-12-17-PT"}'::jsonb)`,
      );
      const [unavail] = await actAs(
        tx,
        "worker",
        () =>
          tx<{ written_status: string; connection_status: string }[]>`
          select written_status, connection_status
            from social.complete_sync_job(
              ${job.job_id}::bigint, 'worker-sa24', 'failed', 2, 'account_not_found',
              null, true, '{}'::jsonb, 'external_unavailable'
            )`,
      );
      expect(unavail).toEqual({
        written_status: "failed",
        connection_status: "external_unavailable",
      });

      const [auditUnavail] = await tx<
        { event_type: string; payload: Record<string, unknown> }[]
      >`
        select event_type, payload
          from audit.audit_events
         where event_type = 'social.external_unavailable'
           and subject_id = ${connId}::uuid
         order by seq desc
         limit 1`;
      expect(auditUnavail?.payload).toEqual({
        networkCode: "youtube",
        reasonCode: "account_not_found",
        alertCode: "AL70",
      });
    });
  });

  it("SA-DB-25 (0415 DG-10): worker persist_sync_snapshots, purge_expired_retention (24h/30d) and purge_expired_oauth_states enforce CL-9 and retention SLA", async () => {
    const creatorA = memberContext("creator", "a");

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const [cExpired] = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<{ connection_id: string }[]>`
          select connection_id::text
            from social.complete_oauth_connection(
              'youtube', null, 'UC_SA25_EXP', '@sa25_exp', 'SA25 Expired',
              'https://www.youtube.com/@sa25_exp', 'standard', 'connected',
              array['https://www.googleapis.com/auth/youtube.readonly']::text[]
            )`,
      );
      const [cFresh] = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<{ connection_id: string }[]>`
          select connection_id::text
            from social.complete_oauth_connection(
              'youtube', null, 'UC_SA25_FRESH', '@sa25_fresh', 'SA25 Fresh',
              'https://www.youtube.com/@sa25_fresh', 'standard', 'connected',
              array['https://www.googleapis.com/auth/youtube.readonly']::text[]
            )`,
      );
      const expConn = requireRow(cExpired, "expired conn").connection_id;
      const freshConn = requireRow(cFresh, "fresh conn").connection_id;

      // Backdated snapshot (> 30d old) expires immediately; fresh snapshot stays valid +30d.
      const [persistedOld] = await actAs(
        tx,
        "worker",
        () =>
          tx<
            {
              persisted: boolean;
              content_items_upserted: number;
              content_metrics_inserted: number;
              demographics_inserted: number;
            }[]
          >`
          select persisted, content_items_upserted, content_metrics_inserted, demographics_inserted
            from social.persist_sync_snapshots(
              ${expConn}::uuid,
              (now() - interval '45 days')::timestamptz,
              ${tx.json({
                provenance: "official_api_data",
                isInstantaneous: true,
                followersCount: 12000,
                followersAvailability: "available",
                metricAvailability: {
                  followers_count: "available",
                  reach: "unavailable_by_api",
                },
              })},
              ${tx.json([
                {
                  externalContentId: "vid_exp_1",
                  contentFormat: "short_video",
                  formatDetectionMethod: "duration_heuristic",
                  publishedAt: "2026-10-01T00:00:00Z",
                  durationSeconds: 35,
                  metrics: { views: 500, likes: 40, comments: 5 },
                },
              ])},
              ${tx.json([
                {
                  windowStartDate: "2026-10-01",
                  windowEndDate: "2026-10-31",
                  dimension: "country",
                  availability: "available",
                  distribution: [{ code: "FR", shareBp: 8000 }],
                },
              ])}
            )`,
      );
      expect(persistedOld).toEqual({
        persisted: true,
        content_items_upserted: 1,
        content_metrics_inserted: 1,
        demographics_inserted: 1,
      });

      const [persistedFresh] = await actAs(
        tx,
        "worker",
        () =>
          tx<{ persisted: boolean }[]>`
          select persisted
            from social.persist_sync_snapshots(
              ${freshConn}::uuid,
              now()::timestamptz,
              ${tx.json({
                provenance: "official_api_data",
                isInstantaneous: true,
                followersCount: 25000,
                followersAvailability: "available",
                metricAvailability: { followers_count: "available" },
              })},
              '[]'::jsonb,
              '[]'::jsonb
            )`,
      );
      expect(persistedFresh?.persisted).toBe(true);

      // Global 30d purge deletes expired snapshot rows of expConn, leaves freshConn intact.
      const purged30d = await actAs(
        tx,
        "worker",
        () =>
          tx<
            {
              connection_id: string;
              account_snapshots_deleted: number;
              content_items_deleted: number;
              content_metrics_deleted: number;
              demographics_deleted: number;
            }[]
          >`
          select connection_id::text, account_snapshots_deleted, content_items_deleted,
                 content_metrics_deleted, demographics_deleted
            from social.purge_expired_retention(null, 1000)`,
      );
      expect(purged30d).toContainEqual({
        connection_id: expConn,
        account_snapshots_deleted: 1,
        content_items_deleted: 1,
        content_metrics_deleted: 1,
        demographics_deleted: 1,
      });
      expect(purged30d.some((r) => r.connection_id === freshConn)).toBe(false);

      // Targeted revocation purge refuses active connection (55000).
      expect(
        await actAs(tx, "worker", () =>
          probe(
            tx,
            "select * from social.purge_expired_retention($1::uuid, 1000)",
            [freshConn],
          ),
        ),
      ).toEqual({ outcome: "error", code: NOT_IN_PREREQUISITE_STATE });

      // Disconnect freshConn -> persist_sync_snapshots skips (CL-9), revocation purge wipes it.
      await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx`select * from social.disconnect_own_connection(${freshConn}::uuid, 'user_disconnect')`,
      );
      const [skippedDisconnected] = await actAs(
        tx,
        "worker",
        () =>
          tx<{ persisted: boolean }[]>`
          select persisted
            from social.persist_sync_snapshots(
              ${freshConn}::uuid,
              now()::timestamptz,
              ${tx.json({
                isInstantaneous: true,
                followersCount: 25000,
                followersAvailability: "available",
              })},
              '[]'::jsonb,
              '[]'::jsonb
            )`,
      );
      expect(skippedDisconnected?.persisted).toBe(false);

      const [purgedRevocation] = await actAs(
        tx,
        "worker",
        () =>
          tx<{ connection_id: string; account_snapshots_deleted: number }[]>`
          select connection_id::text, account_snapshots_deleted
            from social.purge_expired_retention(${freshConn}::uuid, 1000)`,
      );
      expect(purgedRevocation).toEqual({
        connection_id: freshConn,
        account_snapshots_deleted: 1,
      });

      const [deletedStates] = await actAs(
        tx,
        "worker",
        () =>
          tx<{ deleted: number }[]>`
          select social.purge_expired_oauth_states(3600, 1000) as deleted`,
      );
      expect(deletedStates?.deleted).toBeGreaterThanOrEqual(1);
    });
  });
});

// ---------------------------------------------------------------------------------------------------
// 0423 (SAC 06, SAC-T5): official provenance of the verification badges (sac/modele.md §5)
// ---------------------------------------------------------------------------------------------------

const OFFICIAL_DOORS = [
  "verification.apply_official_account(uuid,text,text,text)",
  "verification.apply_official_audience(uuid,timestamptz,bigint,integer,bigint,timestamptz)",
  "social.apply_official_projection(uuid,bigint)",
] as const;

/** A manual holding « Compte vérifié » of a line, through an approved request decided by agent A. */
async function giveManualAccountBadge(
  tx: postgres.TransactionSql,
  accountId: string,
  lineId: string,
  networkCode: string,
  handle: string,
): Promise<{ requestId: string; badgeId: string }> {
  const agentA = accountIdOf("agent", "a");
  const [request] = await tx<{ id: string }[]>`
    insert into verification.verification_requests
      (account_id, social_account_id, network_code, level, status)
    values (${accountId}, ${lineId}, ${networkCode}, 'account_verified', 'pending')
    returning id::text`;
  const requestId = requireRow(request, "manual request").id;
  await tx`
    update verification.verification_requests
       set status = 'approved', decided_by_account_id = ${agentA}, decided_at = now(),
           closed_at = now()
     where id = ${requestId}`;
  const [badge] = await tx<{ id: string }[]>`
    insert into verification.badges
      (account_id, social_account_id, network_code, request_id, level, granted_by_account_id,
       granted_at, evidence_source, observed_handle_at_decision)
    values (${accountId}, ${lineId}, ${networkCode}, ${requestId}, 'account_verified', ${agentA},
            now() - interval '1 day', 'public_profile', ${handle})
    returning id::text`;
  return { requestId, badgeId: requireRow(badge, "manual badge").id };
}

/** Worker: persists an instantaneous account snapshot, then projects it on the official badges. */
async function persistAndProject(
  tx: postgres.TransactionSql,
  connectionId: string,
  figures: { followers: number; posts: number; comments: number },
): Promise<string> {
  const [persisted] = await actAs(
    tx,
    "worker",
    () =>
      tx<{ persisted: boolean; account_snapshot_id: string | null }[]>`
      select persisted, account_snapshot_id::text
        from social.persist_sync_snapshots(
          ${connectionId}::uuid,
          now()::timestamptz,
          ${tx.json({
            provenance: "official_api_data",
            isInstantaneous: true,
            followersCount: figures.followers,
            followersAvailability: "available",
            postsLast30Days: figures.posts,
            avgCommentsLast12: figures.comments,
          })},
          '[]'::jsonb,
          '[]'::jsonb
        )`,
  );
  expect(persisted?.persisted).toBe(true);
  const snapshotId = requireRow(
    persisted?.account_snapshot_id ?? undefined,
    "account snapshot id",
  );
  await actAs(
    tx,
    "worker",
    () =>
      tx`select social.apply_official_projection(${connectionId}::uuid, ${snapshotId}::bigint)`,
  );
  return snapshotId;
}

type BadgeRow = {
  id: string;
  level: string;
  evidence_source: string;
  state: string;
  request_id: string | null;
  granted_by_account_id: string | null;
  observed_platform_account_ref: string | null;
  observed_handle_at_decision: string | null;
  erased: boolean;
};

async function badgesOfLine(
  tx: postgres.TransactionSql,
  lineId: string,
): Promise<BadgeRow[]> {
  return tx<BadgeRow[]>`
    select id::text, level::text, evidence_source::text, state::text, request_id::text,
           granted_by_account_id::text, observed_platform_account_ref,
           observed_handle_at_decision, (findings_erased_at is not null) as erased
      from verification.badges
     where social_account_id = ${lineId}
     order by level::text, evidence_source::text, granted_at`;
}

describe("0423 (SAC-T5): official provenance of the verification badges", () => {
  it("SA-DB-26 (0423 SAC-T5): the official doors are SECURITY DEFINER with an empty search_path, reachable by the worker only, and their events and trigger exist", async () => {
    const owners = await migration<
      { sig: string; owner: string; secdef: boolean; config: string[] | null }[]
    >`
      select p.oid::regprocedure::text as sig, pg_get_userbyid(p.proowner) as owner,
             p.prosecdef as secdef, p.proconfig as config
        from pg_proc p
       where p.oid in (to_regprocedure('verification.apply_official_account(uuid,text,text,text)'),
                       to_regprocedure('verification.apply_official_audience(uuid,timestamptz,bigint,integer,bigint,timestamptz)'),
                       to_regprocedure('social.apply_official_projection(uuid,bigint)'),
                       to_regprocedure('social.on_connection_status_change()'))
       order by 1`;
    expect(owners.map((o) => [o.sig, o.owner])).toEqual([
      [
        "social.apply_official_projection(uuid,bigint)",
        "influx_social_definer",
      ],
      ["social.on_connection_status_change()", "influx_social_definer"],
      [
        "verification.apply_official_account(uuid,text,text,text)",
        "influx_verification_definer",
      ],
      [
        "verification.apply_official_audience(uuid,timestamp with time zone,bigint,integer,bigint,timestamp with time zone)",
        "influx_verification_definer",
      ],
    ]);
    for (const fn of owners) {
      expect(fn.secdef).toBe(true);
      expect(fn.config).toEqual(['search_path=""']);
    }

    const reach = await migration<
      { role: string; door: string; allowed: boolean }[]
    >`
      select r.role, d.door, has_function_privilege(r.role, d.door, 'EXECUTE') as allowed
        from unnest(${[
          "influx_advertiser",
          "influx_creator",
          "influx_agent",
          "influx_admin",
          "influx_worker",
          "influx_social_definer",
        ]}::text[]) as r(role)
       cross join unnest(${[...OFFICIAL_DOORS]}::text[]) as d(door)`;
    const allowed = reach
      .filter((r) => r.allowed)
      .map((r) => `${r.role}|${r.door}`)
      .sort();
    expect(allowed).toEqual(
      [
        "influx_social_definer|verification.apply_official_account(uuid,text,text,text)",
        "influx_social_definer|verification.apply_official_audience(uuid,timestamptz,bigint,integer,bigint,timestamptz)",
        "influx_social_definer|social.apply_official_projection(uuid,bigint)",
        "influx_worker|social.apply_official_projection(uuid,bigint)",
      ].sort(),
    );

    const events = await migration<
      {
        code: string;
        subject_type: string;
        severity: string;
        export_class: string;
      }[]
    >`
      select code, subject_type, severity::text, export_class::text
        from audit.event_types
       where code in ('verification.official_granted', 'social.declared_gap_detected')
       order by code`;
    expect(events).toEqual([
      {
        code: "social.declared_gap_detected",
        subject_type: "social_connection",
        severity: "sensitive",
        export_class: "excluded_security",
      },
      {
        code: "verification.official_granted",
        subject_type: "verification_badge",
        severity: "info",
        export_class: "exported",
      },
    ]);

    const [trigger] = await migration<{ name: string; definition: string }[]>`
      select t.tgname as name, pg_get_triggerdef(t.oid) as definition
        from pg_trigger t
       where t.tgrelid = 'social.connections'::regclass
         and t.tgname = 'connections_official_status' and not t.tgisinternal`;
    expect(trigger?.definition).toContain("AFTER INSERT OR UPDATE OF status");
    expect(trigger?.definition).toContain(
      "social.on_connection_status_change()",
    );
  });

  it("SA-DB-27 (0423 SAC-T5): badge constraints separate manual and official provenance, and one official badge may sit beside a manual one", async () => {
    const creatorA = dataSet.accounts.creator.a.id;
    const agentA = accountIdOf("agent", "a");

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const line = await createTempSocialLine(
        tx,
        creatorA,
        "youtube",
        "sac06_constraints",
      );

      // a manual source without its request
      expect(
        sqlErrorCode(
          await probe(
            tx,
            `insert into verification.badges
               (account_id, social_account_id, network_code, level, granted_by_account_id,
                granted_at, evidence_source, observed_handle_at_decision)
             values ($1::uuid, $2::uuid, 'youtube', 'account_verified', $3::uuid, now(),
                     'public_profile', 'sac06_constraints')`,
            [creatorA, line, agentA],
          ),
        ),
      ).toBe(CHECK_VIOLATION);

      // an official « Compte vérifié » without the platform reference
      expect(
        sqlErrorCode(
          await probe(
            tx,
            `insert into verification.badges
               (account_id, social_account_id, network_code, level, granted_at, evidence_source)
             values ($1::uuid, $2::uuid, 'youtube', 'account_verified', now(), 'oauth_official')`,
            [creatorA, line],
          ),
        ),
      ).toBe(CHECK_VIOLATION);

      // an official « Audience vérifiée » without its posts
      expect(
        sqlErrorCode(
          await probe(
            tx,
            `insert into verification.badges
               (account_id, social_account_id, network_code, level, granted_at, evidence_source,
                observed_followers, observed_period_start, observed_period_end,
                observed_platform_account_ref, expires_at)
             values ($1::uuid, $2::uuid, 'youtube', 'audience_verified', now(), 'official_api',
                     1000, current_date - 30, current_date, 'UC_SAC06_C', now() + interval '30 days')`,
            [creatorA, line],
          ),
        ),
      ).toBe(CHECK_VIOLATION);

      // an official source on the wrong level
      expect(
        sqlErrorCode(
          await probe(
            tx,
            `insert into verification.badges
               (account_id, social_account_id, network_code, level, granted_at, evidence_source,
                observed_platform_account_ref)
             values ($1::uuid, $2::uuid, 'youtube', 'account_verified', now(), 'official_api',
                     'UC_SAC06_C')`,
            [creatorA, line],
          ),
        ),
      ).toBe(CHECK_VIOLATION);

      const manual = await giveManualAccountBadge(
        tx,
        creatorA,
        line,
        "youtube",
        "sac06_constraints",
      );
      const [official] = await tx<{ id: string }[]>`
        insert into verification.badges
          (account_id, social_account_id, network_code, level, granted_at, evidence_source,
           observed_platform_account_ref)
        values (${creatorA}, ${line}, 'youtube', 'account_verified', now(), 'oauth_official',
                'UC_SAC06_C')
        returning id::text`;
      expect(official?.id).toBeDefined();

      const holding = await badgesOfLine(tx, line);
      expect(
        holding
          .filter((b) => b.state === "active")
          .map((b) => [b.id, b.evidence_source])
          .sort(),
      ).toEqual(
        [
          [manual.badgeId, "public_profile"],
          [official?.id ?? "", "oauth_official"],
        ].sort(),
      );

      // a second official « Compte vérifié » holding the same line
      expect(
        sqlErrorCode(
          await probe(
            tx,
            `insert into verification.badges
               (account_id, social_account_id, network_code, level, granted_at, evidence_source,
                observed_platform_account_ref)
             values ($1::uuid, $2::uuid, 'youtube', 'account_verified', now(), 'oauth_official',
                     'UC_SAC06_C2')`,
            [creatorA, line],
          ),
        ),
      ).toBe(UNIQUE_VIOLATION);
    });
  });

  it("SA-DB-28 (0423 SAC-T5): a connection by the creator grants nothing in his session; the worker sync grants the official account and audience badges, journaled", async () => {
    const creatorA = memberContext("creator", "a");

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const created = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<{ connection_id: string; social_account_id: string }[]>`
          select connection_id::text, social_account_id::text
            from social.complete_oauth_connection(
              'youtube', null, 'UC_SAC06_FLOW', '@sac06flow', 'SAC06 Flow',
              'https://www.youtube.com/@sac06flow', 'standard', 'connected',
              array['https://www.googleapis.com/auth/youtube.readonly']::text[]
            )`,
      );
      const conn = requireRow(created[0], "connection");

      // EC-SAC-06-2: the creator's own session never grants his own badge
      expect(await badgesOfLine(tx, conn.social_account_id)).toEqual([]);

      const snapshotId = await persistAndProject(tx, conn.connection_id, {
        followers: 25000,
        posts: 6,
        comments: 40,
      });

      const badges = await badgesOfLine(tx, conn.social_account_id);
      expect(
        badges.map((b) => ({
          level: b.level,
          evidence_source: b.evidence_source,
          state: b.state,
          request_id: b.request_id,
          granted_by_account_id: b.granted_by_account_id,
          observed_platform_account_ref: b.observed_platform_account_ref,
          observed_handle_at_decision: b.observed_handle_at_decision,
        })),
      ).toEqual([
        {
          level: "account_verified",
          evidence_source: "oauth_official",
          state: "active",
          request_id: null,
          granted_by_account_id: null,
          observed_platform_account_ref: "UC_SAC06_FLOW",
          observed_handle_at_decision: "@sac06flow",
        },
        {
          level: "audience_verified",
          evidence_source: "official_api",
          state: "active",
          request_id: null,
          granted_by_account_id: null,
          observed_platform_account_ref: "UC_SAC06_FLOW",
          observed_handle_at_decision: "@sac06flow",
        },
      ]);

      const [audience] = await tx<
        {
          followers: string;
          posts: number;
          comments: string;
          engagement: number | null;
          expiry_is_retention: boolean;
          period_days: number;
        }[]
      >`
        select b.observed_followers::text as followers, b.observed_posts_last_30_days as posts,
               b.observed_avg_comments::text as comments, b.observed_engagement_bp as engagement,
               (b.expires_at = s.retention_expires_at) as expiry_is_retention,
               (b.observed_period_end - b.observed_period_start) as period_days
          from verification.badges b
          join social.account_snapshots s on s.id = ${snapshotId}::bigint
         where b.social_account_id = ${conn.social_account_id}
           and b.level = 'audience_verified'`;
      expect(audience).toEqual({
        followers: "25000",
        posts: 6,
        comments: "40",
        engagement: null,
        expiry_is_retention: true,
        period_days: 30,
      });

      const audits = await tx<
        { subject_id: string; payload: Record<string, unknown> }[]
      >`
        select subject_id::text, payload
          from audit.audit_events
         where event_type = 'verification.official_granted'
           and subject_id = any (${badges.map((b) => b.id)}::uuid[])
         order by seq`;
      expect(audits.map((a) => a.payload["level"])).toEqual([
        "account_verified",
        "audience_verified",
      ]);
      expect(JSON.stringify(audits)).not.toContain("sac06flow");

      // a second sync renews the audience in place, never a second badge
      await persistAndProject(tx, conn.connection_id, {
        followers: 26000,
        posts: 7,
        comments: 41,
      });
      const renewed = await badgesOfLine(tx, conn.social_account_id);
      expect(renewed.map((b) => b.id)).toEqual(badges.map((b) => b.id));
    });
  });

  it("SA-DB-29 (0423 SAC-T5, AL68): a declared figure far from the official one is journaled once on its entry, without any value", async () => {
    const creatorA = dataSet.accounts.creator.a.id;

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const [line] = await tx<{ id: string }[]>`
        insert into profiles.creator_social_accounts
          (account_id, network_code, is_primary, handle, followers_count)
        values (${creatorA}, 'youtube', false, 'sac06_gap', 98765)
        returning id::text as id`;
      const lineId = requireRow(line, "gap line").id;
      const conn = await createTempConnection(tx, {
        accountId: creatorA,
        socialAccountId: lineId,
        networkCode: "youtube",
        externalAccountId: "UC_SAC06_GAP",
        status: "connected",
      });

      await persistAndProject(tx, conn, {
        followers: 12345,
        posts: 4,
        comments: 10,
      });
      await persistAndProject(tx, conn, {
        followers: 12346,
        posts: 4,
        comments: 10,
      });

      const gaps = await tx<{ payload: Record<string, unknown> }[]>`
        select payload
          from audit.audit_events
         where event_type = 'social.declared_gap_detected'
           and subject_type = 'social_connection' and subject_id = ${conn}`;
      expect(gaps).toHaveLength(1);
      const payload = requireRow(gaps[0], "gap event").payload;
      expect(Object.keys(payload).sort()).toEqual([
        "metrics",
        "network_code",
        "threshold_percent",
      ]);
      expect(payload["metrics"]).toEqual(["followers_count"]);
      expect(payload["network_code"]).toBe("youtube");
      const serialized = JSON.stringify(payload);
      expect(serialized).not.toContain("98765");
      expect(serialized).not.toContain("12345");
      expect(serialized).not.toContain("sac06_gap");

      const [audience] = await tx<
        { declared: string | null; observed: string | null }[]
      >`
        select declared_followers_at_decision::text as declared,
               observed_followers::text as observed
          from verification.badges
         where social_account_id = ${lineId} and level = 'audience_verified'
           and evidence_source = 'official_api'`;
      expect(audience).toEqual({ declared: "98765", observed: "12346" });
    });
  });

  it("SA-DB-30 (0423 SAC-T5): a reauthorisation puts the official audience to refresh, a disconnection expires and erases the official badges, the manual badge untouched", async () => {
    const creatorA = dataSet.accounts.creator.a.id;

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const line = await createTempSocialLine(
        tx,
        creatorA,
        "youtube",
        "sac06_cycle",
      );
      const manual = await giveManualAccountBadge(
        tx,
        creatorA,
        line,
        "youtube",
        "sac06_cycle",
      );
      const conn = await createTempConnection(tx, {
        accountId: creatorA,
        socialAccountId: line,
        networkCode: "youtube",
        externalAccountId: "UC_SAC06_CYCLE",
        status: "connected",
      });
      await persistAndProject(tx, conn, {
        followers: 5000,
        posts: 3,
        comments: 12,
      });

      const stateOf = async () =>
        (await badgesOfLine(tx, line)).map(
          (b) =>
            `${b.level}|${b.evidence_source}|${b.state}|${b.erased ? "erased" : "kept"}`,
        );
      expect(await stateOf()).toEqual([
        "account_verified|oauth_official|active|kept",
        "account_verified|public_profile|active|kept",
        "audience_verified|official_api|active|kept",
      ]);

      await tx`update social.connections set status = 'reauth_required' where id = ${conn}`;
      expect(await stateOf()).toEqual([
        "account_verified|oauth_official|active|kept",
        "account_verified|public_profile|active|kept",
        "audience_verified|official_api|to_refresh|kept",
      ]);

      await tx`
        update social.connections
           set status = 'disconnected', disconnected_at = now(), disconnect_reason = 'user_disconnect'
         where id = ${conn}`;
      expect(await stateOf()).toEqual([
        "account_verified|oauth_official|expired|erased",
        "account_verified|public_profile|active|kept",
        "audience_verified|official_api|expired|erased",
      ]);
      const erased = (await badgesOfLine(tx, line)).filter(
        (b) => b.evidence_source !== "public_profile",
      );
      for (const b of erased) {
        expect(b.observed_platform_account_ref).toBeNull();
        expect(b.observed_handle_at_decision).toBe("[deleted]");
      }
      const [kept] = (await badgesOfLine(tx, line)).filter(
        (b) => b.id === manual.badgeId,
      );
      expect(kept?.observed_handle_at_decision).toBe("sac06_cycle");

      const [expiredAudits] = await tx<{ n: number }[]>`
        select count(*)::int as n
          from audit.audit_events
         where event_type = 'verification.badge_expired'
           and subject_id = any (${erased.map((b) => b.id)}::uuid[])
           and payload ->> 'cause' = 'official_disconnected'`;
      expect(expiredAudits?.n).toBe(2);
    });
  });

  it("SA-DB-31 (0423 SAC-T5): the doors refuse every other role, never grant back a revoked line, and escalate a conflicting manual holder instead of granting", async () => {
    const creatorA = dataSet.accounts.creator.a.id;
    const creatorB = dataSet.accounts.creator.b.id;

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const anyConn = SOCIAL_CONNECTION_IDS.a;
      expect(
        await actAsMember(
          tx,
          "influx_advertiser",
          memberContext("advertiser", "a"),
          () =>
            probe(tx, "select social.apply_official_projection($1::uuid, 1)", [
              anyConn,
            ]),
        ),
      ).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });
      expect(
        await actAsMember(
          tx,
          "influx_creator",
          memberContext("creator", "a"),
          () =>
            probe(tx, "select social.apply_official_projection($1::uuid, 1)", [
              anyConn,
            ]),
        ),
      ).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });
      expect(
        await actAsInternal(
          tx,
          "influx_agent",
          internalContext("agent", "a", "aal2"),
          () =>
            probe(tx, "select social.apply_official_projection($1::uuid, 1)", [
              anyConn,
            ]),
        ),
      ).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });
      expect(
        await actAs(tx, "worker", () =>
          probe(
            tx,
            "select verification.apply_official_account($1::uuid, 'connected', 'UC_X', null)",
            [CREATOR_SOCIAL_ACCOUNT_IDS.a],
          ),
        ),
      ).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });

      // the latest « Compte vérifié » of the line is revoked: a connection never grants it back
      const [revokedLine] = await tx<{ line: string; latest: string }[]>`
        select c.social_account_id::text as line,
               (select b.state::text from verification.badges b
                 where b.social_account_id = c.social_account_id and b.level = 'account_verified'
                 order by b.granted_at desc, b.id desc limit 1) as latest
          from social.connections c where c.id = ${SOCIAL_CONNECTION_IDS.a}`;
      expect(revokedLine?.latest).toBe("revoked");
      await tx`
        update social.connections
           set status = 'connected', disconnected_at = null
         where id = ${SOCIAL_CONNECTION_IDS.a}`;
      const afterReconnect = await badgesOfLine(tx, revokedLine?.line ?? "");
      expect(
        afterReconnect.some((b) => b.evidence_source === "oauth_official"),
      ).toBe(false);

      // another creator holds the handle: his request escalated, nothing granted
      const lineB = await createTempSocialLine(
        tx,
        creatorB,
        "youtube",
        "sac06_conflict",
      );
      const holder = await giveManualAccountBadge(
        tx,
        creatorB,
        lineB,
        "youtube",
        "sac06_conflict",
      );
      const lineA = await createTempSocialLine(
        tx,
        creatorA,
        "youtube",
        "sac06_claimer",
      );
      const [connA] = await tx<{ id: string }[]>`
        insert into social.connections
          (account_id, social_account_id, network_code, external_account_id, external_handle,
           status)
        values (${creatorA}, ${lineA}, 'youtube', 'UC_SAC06_CLAIMER', '@SAC06_Conflict',
                'connected')
        returning id::text`;
      expect(connA?.id).toBeDefined();

      expect(await badgesOfLine(tx, lineA)).toEqual([]);
      const [request] = await tx<{ escalated: boolean }[]>`
        select (escalated_at is not null) as escalated
          from verification.verification_requests where id = ${holder.requestId}`;
      expect(request?.escalated).toBe(true);
      const [escalation] = await tx<{ payload: Record<string, unknown> }[]>`
        select payload
          from audit.audit_events
         where event_type = 'verification.escalated'
           and subject_type = 'verification_request' and subject_id = ${holder.requestId}`;
      // a system actor here (superuser session): db_session_user rides along
      expect(escalation?.payload).toMatchObject({
        level: "account_verified",
        cause: "oauth_conflict",
      });
    });
  });

  it("SA-DB-32 (0423 SAC fix-3, SACS-2): a handle change on a line holding a manual and an official « Compte vérifié » opens the entry of queue 6 on the manual badge", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const { manual, official, line } = await renamedBesideOfficial(
        tx,
        "sac_fix3_track",
      );
      const entries = await identifierEntriesOf(tx, line);
      expect(entries).toEqual([
        { badge_id: manual, state: "open", withdrawn_cause: null },
      ]);
      expect(entries.some((e) => e.badge_id === official)).toBe(false);
    });
  });

  it("SA-DB-33 (0423 SAC fix-3, SACS-2): the disconnection then expires the official badge, the entry of queue 6 stays open on the manual one", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const { manual, official, line, conn } = await renamedBesideOfficial(
        tx,
        "sac_fix3_disc",
      );
      await tx`
        update social.connections
           set status = 'disconnected', disconnected_at = now(), disconnect_reason = 'user_disconnect'
         where id = ${conn}`;
      const badges = await badgesOfLine(tx, line);
      expect(badges.find((b) => b.id === official)?.state).toBe("expired");
      expect(badges.find((b) => b.id === manual)?.state).toBe("active");
      expect(await identifierEntriesOf(tx, line)).toEqual([
        { badge_id: manual, state: "open", withdrawn_cause: null },
      ]);
    });
  });

  it("SA-DB-34 (0423 SAC fix-3, invariant 9): an official « Compte vérifié » inserted never gives back a manual audience to_reconfirm", async () => {
    const creatorA = dataSet.accounts.creator.a.id;
    const agentA = accountIdOf("agent", "a");

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const line = await createTempSocialLine(
        tx,
        creatorA,
        "youtube",
        "sac_fix3_restore",
      );
      await giveManualAccountBadge(
        tx,
        creatorA,
        line,
        "youtube",
        "sac_fix3_restore",
      );
      const [request] = await tx<{ id: string }[]>`
        insert into verification.verification_requests
          (account_id, social_account_id, network_code, level, status)
        values (${creatorA}, ${line}, 'youtube', 'audience_verified', 'pending')
        returning id::text`;
      await tx`
        update verification.verification_requests
           set status = 'approved', decided_by_account_id = ${agentA}, decided_at = now(),
               closed_at = now()
         where id = ${requireRow(request, "audience request").id}`;
      const [audience] = await tx<{ id: string }[]>`
        insert into verification.badges
          (account_id, social_account_id, network_code, request_id, level, granted_by_account_id,
           granted_at, expires_at, evidence_source, observed_followers,
           observed_posts_last_30_days, observed_avg_comments, observed_engagement_bp,
           observed_period_start, observed_period_end, declared_posts_at_decision,
           declared_comments_at_decision, observed_handle_at_decision)
        values (${creatorA}, ${line}, 'youtube', ${request?.id ?? null}, 'audience_verified',
                ${agentA}, now() - interval '1 day', now() + interval '90 days',
                'native_dashboard', 47312, 12, 30, 420, current_date - 30, current_date - 1,
                12, 30, 'sac_fix3_restore')
        returning id::text`;
      const audienceId = requireRow(audience, "manual audience").id;
      await tx`update verification.badges set state = 'to_reconfirm' where id = ${audienceId}`;

      const conn = await createTempConnection(tx, {
        accountId: creatorA,
        socialAccountId: line,
        networkCode: "youtube",
        externalAccountId: "UC_SAC_FIX3_RESTORE",
        status: "connected",
      });
      await persistAndProject(tx, conn, {
        followers: 5000,
        posts: 3,
        comments: 12,
      });

      const badges = await badgesOfLine(tx, line);
      expect(
        badges.find(
          (b) =>
            b.level === "account_verified" &&
            b.evidence_source === "oauth_official",
        )?.state,
      ).toBe("active");
      expect(badges.find((b) => b.id === audienceId)?.state).toBe(
        "to_reconfirm",
      );
      const [reconfirmed] = await tx<{ n: number }[]>`
        select count(*)::int as n
          from audit.audit_events
         where event_type = 'verification.badge_reconfirmed'
           and payload -> 'audience_badge_ids' ? ${audienceId}`;
      expect(reconfirmed?.n).toBe(0);
    });
  });

  it("SA-DB-35 (0423 SAC fix-4, SACT-2, AL68): the gap is strict at exactly 30 percent of the official followers, one unit above is journaled without any value", async () => {
    const creatorA = dataSet.accounts.creator.a.id;

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      // observed 10 000: declared 13 000 is exactly + 30 percent (300 000 > 300 000 is false)
      const gapEventsOf = (conn: string) => tx<
        { payload: Record<string, unknown> }[]
      >`
        select payload
          from audit.audit_events
         where event_type = 'social.declared_gap_detected'
           and subject_type = 'social_connection' and subject_id = ${conn}`;
      const lineAt = async (
        handle: string,
        channel: string,
        declared: number,
      ) => {
        const [row] = await tx<{ id: string }[]>`
          insert into profiles.creator_social_accounts
            (account_id, network_code, is_primary, handle, followers_count)
          values (${creatorA}, 'youtube', false, ${handle}, ${declared})
          returning id::text as id`;
        const lineId = requireRow(row, "threshold line").id;
        const conn = await createTempConnection(tx, {
          accountId: creatorA,
          socialAccountId: lineId,
          networkCode: "youtube",
          externalAccountId: channel,
          status: "connected",
        });
        await persistAndProject(tx, conn, {
          followers: 10000,
          posts: 4,
          comments: 10,
        });
        return conn;
      };

      const atThreshold = await lineAt(
        "sac_fix4_edge",
        "UC_SAC_FIX4_EDGE",
        13000,
      );
      expect(await gapEventsOf(atThreshold)).toEqual([]);

      const aboveThreshold = await lineAt(
        "sac_fix4_above",
        "UC_SAC_FIX4_ABOVE",
        13001,
      );
      const gaps = await gapEventsOf(aboveThreshold);
      expect(gaps).toHaveLength(1);
      const payload = requireRow(gaps[0], "gap event").payload;
      expect(payload).toEqual({
        network_code: "youtube",
        metrics: ["followers_count"],
        threshold_percent: 30,
      });
      const serialized = JSON.stringify(payload);
      expect(serialized).not.toContain("13001");
      expect(serialized).not.toContain("10000");
      expect(serialized).not.toContain("sac_fix4");
    });
  });

  it("SA-DB-36 (0423 SAC fix-4, SACT-2, AL68): on the comments alone the gap is journaled on entry, silent once back under the threshold, journaled again on a new exit", async () => {
    const creatorA = dataSet.accounts.creator.a.id;

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const [row] = await tx<{ id: string }[]>`
        insert into profiles.creator_social_accounts
          (account_id, network_code, is_primary, handle, avg_comments_per_post)
        values (${creatorA}, 'youtube', false, 'sac_fix4_comments', 20)
        returning id::text as id`;
      const lineId = requireRow(row, "comments line").id;
      const conn = await createTempConnection(tx, {
        accountId: creatorA,
        socialAccountId: lineId,
        networkCode: "youtube",
        externalAccountId: "UC_SAC_FIX4_COMMENTS",
        status: "connected",
      });
      const gapEvents = () => tx<{ payload: Record<string, unknown> }[]>`
        select payload
          from audit.audit_events
         where event_type = 'social.declared_gap_detected'
           and subject_type = 'social_connection' and subject_id = ${conn}
         order by seq`;

      // |20 - 10| * 100 = 1 000 > 30 * 10 = 300: the entry
      await persistAndProject(tx, conn, {
        followers: 5000,
        posts: 4,
        comments: 10,
      });
      const entered = await gapEvents();
      expect(entered).toHaveLength(1);
      expect(entered[0]?.payload).toEqual({
        network_code: "youtube",
        metrics: ["avg_comments_per_post"],
        threshold_percent: 30,
      });

      // |20 - 18| * 100 = 200 <= 30 * 18 = 540: back under the threshold, nothing new
      await persistAndProject(tx, conn, {
        followers: 5000,
        posts: 4,
        comments: 18,
      });
      expect(await gapEvents()).toHaveLength(1);

      // |20 - 5| * 100 = 1 500 > 30 * 5 = 150: a new exit, a second event
      await persistAndProject(tx, conn, {
        followers: 5000,
        posts: 4,
        comments: 5,
      });
      const events = await gapEvents();
      expect(events).toHaveLength(2);
      expect(events[1]?.payload).toEqual({
        network_code: "youtube",
        metrics: ["avg_comments_per_post"],
        threshold_percent: 30,
      });
    });
  });
});

/**
 * SAC fix-3: a line of creator A holding a manual « Compte vérifié » (`handle`) and, after a
 * connection and its first sync, an official one; then the creator renames the line in his own
 * session (the path of apps/api).
 */
async function renamedBesideOfficial(
  tx: postgres.TransactionSql,
  handle: string,
): Promise<{ line: string; manual: string; official: string; conn: string }> {
  const creatorA = dataSet.accounts.creator.a.id;
  const line = await createTempSocialLine(tx, creatorA, "youtube", handle);
  const manual = await giveManualAccountBadge(
    tx,
    creatorA,
    line,
    "youtube",
    handle,
  );
  const conn = await createTempConnection(tx, {
    accountId: creatorA,
    socialAccountId: line,
    networkCode: "youtube",
    externalAccountId: `UC_${handle.toUpperCase()}`,
    status: "connected",
  });
  await persistAndProject(tx, conn, {
    followers: 5000,
    posts: 3,
    comments: 12,
  });
  const official = requireRow(
    (await badgesOfLine(tx, line)).find(
      (b) =>
        b.level === "account_verified" &&
        b.evidence_source === "oauth_official" &&
        b.state === "active",
    ),
    "official account badge",
  ).id;
  await actAsMember(
    tx,
    "influx_creator",
    memberContext("creator", "a"),
    () =>
      tx`update profiles.creator_social_accounts set handle = ${`${handle}_new`} where id = ${line}`,
  );
  return { line, manual: manual.badgeId, official, conn };
}

async function identifierEntriesOf(
  tx: postgres.TransactionSql,
  line: string,
): Promise<
  { badge_id: string; state: string; withdrawn_cause: string | null }[]
> {
  return tx<
    { badge_id: string; state: string; withdrawn_cause: string | null }[]
  >`
    select badge_id::text, state::text, withdrawn_cause::text
      from verification.identifier_change_reviews
     where social_account_id = ${line}
     order by created_at, id`;
}

describe("0422 (SAC fix-7, SACT-9): the voluntary disconnection hands back the erased ciphertext once", () => {
  it("SA-DB-37 (0422 RG-SA15): disconnect_own_connection returns the wiped encrypted tokens and their line once, then null on a second call", async () => {
    const creatorA = memberContext("creator", "a");
    const refreshIvHex = "000000000000000000000002";
    const refreshCiphertextHex = "0a0b0c0d0e0f";
    const refreshTagHex = "00000000000000000000000000000002";

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const [connRow] = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<{ connection_id: string; social_account_id: string }[]>`
          select connection_id::text, social_account_id::text
            from social.complete_oauth_connection(
              'youtube', null, 'UC_SA37_CONN', '@sa37conn', 'SA37',
              'https://www.youtube.com/@sa37conn', 'standard', 'connected',
              array['https://www.googleapis.com/auth/youtube.readonly']::text[]
            )`,
      );
      const conn = requireRow(connRow, "SA37 connection");

      await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx`
          select social.upsert_tokens(
            ${conn.connection_id}::uuid, 1::smallint,
            pg_catalog.decode(${VALID_IV_HEX}, 'hex'),
            pg_catalog.decode(${VALID_CIPHERTEXT_HEX}, 'hex'),
            pg_catalog.decode(${VALID_TAG_HEX}, 'hex'),
            '2027-01-01T00:00:00Z'::timestamptz,
            pg_catalog.decode(${refreshIvHex}, 'hex'),
            pg_catalog.decode(${refreshCiphertextHex}, 'hex'),
            pg_catalog.decode(${refreshTagHex}, 'hex'),
            null,
            array['https://www.googleapis.com/auth/youtube.readonly']::text[]
          )`,
      );

      const disconnect = () =>
        actAsMember(
          tx,
          "influx_creator",
          creatorA,
          () =>
            tx<
              {
                tokens_wiped: boolean;
                social_account_id: string | null;
                key_version: number | null;
                access_iv: string | null;
                access_ct: string | null;
                access_tag: string | null;
                refresh_iv: string | null;
                refresh_ct: string | null;
                refresh_tag: string | null;
              }[]
            >`
            select tokens_wiped,
                   social_account_id::text as social_account_id,
                   key_version::int as key_version,
                   pg_catalog.encode(access_token_iv, 'hex') as access_iv,
                   pg_catalog.encode(access_token_ciphertext, 'hex') as access_ct,
                   pg_catalog.encode(access_token_tag, 'hex') as access_tag,
                   pg_catalog.encode(refresh_token_iv, 'hex') as refresh_iv,
                   pg_catalog.encode(refresh_token_ciphertext, 'hex') as refresh_ct,
                   pg_catalog.encode(refresh_token_tag, 'hex') as refresh_tag
              from social.disconnect_own_connection(${conn.connection_id}::uuid, 'user_disconnect')`,
        );

      const [first] = await disconnect();
      expect(first).toEqual({
        tokens_wiped: true,
        social_account_id: conn.social_account_id,
        key_version: 1,
        access_iv: VALID_IV_HEX,
        access_ct: VALID_CIPHERTEXT_HEX,
        access_tag: VALID_TAG_HEX,
        refresh_iv: refreshIvHex,
        refresh_ct: refreshCiphertextHex,
        refresh_tag: refreshTagHex,
      });

      const [tokCount] = await tx<{ count: number }[]>`
        select count(*)::int as count
          from social.oauth_tokens
         where connection_id = ${conn.connection_id}`;
      expect(tokCount?.count).toBe(0);

      const [second] = await disconnect();
      expect(second).toEqual({
        tokens_wiped: false,
        social_account_id: null,
        key_version: null,
        access_iv: null,
        access_ct: null,
        access_tag: null,
        refresh_iv: null,
        refresh_ct: null,
        refresh_tag: null,
      });
    });
  });
});

// ---------------------------------------------------------------------------------------------
// 0456 (SAD-02, SAD-T1): demographic display consents, append-only log, doors and reprise D116
// ---------------------------------------------------------------------------------------------

/** The reprise D116 of 0456 §7, replayed as written (between its two markers). */
const SHARING_CONSENT_REPRISE_SQL = (() => {
  const source = readFileSync(
    fileURLToPath(
      new URL(
        "../../../supabase/migrations/0456_social_audience_sharing_consents.sql",
        import.meta.url,
      ),
    ),
    "utf8",
  );
  const start = source.indexOf("-- <reprise>");
  const end = source.indexOf("-- </reprise>");
  if (start < 0 || end < start) {
    throw new Error("the reprise markers of 0456 are missing");
  }
  return source.slice(start, end);
})();

type SharingConsentState = {
  dimension: string;
  is_shared_with_brands: boolean;
  includes_official_api: boolean;
  api_availability: string | null;
  updated_at: Date | null;
};

const SET_CONSENTS_SQL =
  "select dimension, is_shared_with_brands, includes_official_api, api_availability, updated_at " +
  "from social.set_own_audience_sharing_consents($1::uuid, $2::boolean, $3::boolean, $4::boolean, " +
  "$5::boolean, $6::text, $7::uuid)";

async function setConsents(
  tx: postgres.TransactionSql,
  line: string,
  values: {
    country?: boolean | null;
    age?: boolean | null;
    gender?: boolean | null;
    other?: boolean | null;
  },
  labelVersion = "sad-2026-12",
  requestId: string | null = randomUUID(),
): Promise<SharingConsentState[]> {
  return actAsMember(tx, "influx_creator", memberContext("creator", "a"), () =>
    tx.unsafe<SharingConsentState[]>(SET_CONSENTS_SQL, [
      line,
      values.country ?? null,
      values.age ?? null,
      values.gender ?? null,
      values.other ?? null,
      labelVersion,
      requestId,
    ]),
  );
}

function sharedOf(
  states: SharingConsentState[],
): Record<string, [boolean, boolean]> {
  return Object.fromEntries(
    states.map((state) => [
      state.dimension,
      [state.is_shared_with_brands, state.includes_official_api],
    ]),
  );
}

describe("0456 (SAD-T1): demographic display consents, opt-in, append-only log and doors", () => {
  it("SAD-T1-01 (RG-CONF05): a new line and its new connection share nothing; the reading names the four dimensions, false, without date", async () => {
    const creatorA = dataSet.accounts.creator.a.id;
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const line = await createTempSocialLine(
        tx,
        creatorA,
        "youtube",
        "@sadt1one",
      );
      const connection = await createTempConnection(tx, {
        accountId: creatorA,
        socialAccountId: line,
        networkCode: "youtube",
        externalAccountId: "UC_SADT1_ONE",
        status: "connected",
      });
      await tx`
        insert into social.audience_demographics_snapshots
          (connection_id, account_id, social_account_id, network_code, collected_at,
           window_start_date, window_end_date, dimension, availability, distribution)
        values (${connection}, ${creatorA}, ${line}, 'youtube', now(), current_date - 28,
                current_date, 'age', 'restricted_by_threshold', '[]'::jsonb)`;

      const [count] = await tx<{ count: number }[]>`
        select count(*)::int as count from social.audience_sharing_consents
         where social_account_id = ${line}`;
      expect(count?.count).toBe(0);

      const states = await actAsMember(
        tx,
        "influx_creator",
        memberContext("creator", "a"),
        () =>
          tx<SharingConsentState[]>`
            select dimension, is_shared_with_brands, includes_official_api, api_availability,
                   updated_at
              from social.read_own_audience_sharing_consents(${line}::uuid)`,
      );
      expect(states).toEqual([
        {
          dimension: "audience_country",
          is_shared_with_brands: false,
          includes_official_api: false,
          api_availability: null,
          updated_at: null,
        },
        {
          dimension: "audience_age",
          is_shared_with_brands: false,
          includes_official_api: false,
          api_availability: "restricted_by_threshold",
          updated_at: null,
        },
        {
          dimension: "audience_gender",
          is_shared_with_brands: false,
          includes_official_api: false,
          api_availability: null,
          updated_at: null,
        },
        {
          dimension: "audience_other",
          is_shared_with_brands: false,
          includes_official_api: false,
          api_availability: null,
          updated_at: null,
        },
      ]);
    });
  });

  it("SAD-T1-02 (RG-CONF08, RG-CONF20): one event per change, one audit line without value; null leaves a dimension unchanged, a repeat writes nothing", async () => {
    const creatorA = dataSet.accounts.creator.a.id;
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const line = await createTempSocialLine(
        tx,
        creatorA,
        "youtube",
        "@sadt1two",
      );
      await createTempConnection(tx, {
        accountId: creatorA,
        socialAccountId: line,
        networkCode: "youtube",
        externalAccountId: "UC_SADT1_TWO",
        status: "connected",
      });
      const requestId = randomUUID();

      const first = await setConsents(
        tx,
        line,
        { country: true, age: true, other: false },
        "sad-2026-12",
        requestId,
      );
      expect(sharedOf(first)).toEqual({
        audience_country: [true, true],
        audience_age: [true, true],
        audience_gender: [false, false],
        audience_other: [false, false],
      });

      const events = await tx<
        {
          dimension: string;
          is_shared_with_brands: boolean;
          includes_official_api: boolean;
          source: string;
          label_version: string;
          request_id: string;
        }[]
      >`
        select dimension, is_shared_with_brands, includes_official_api, source, label_version,
               request_id::text as request_id
          from social.audience_sharing_consent_events
         where social_account_id = ${line}
         order by id`;
      expect(events).toEqual([
        {
          dimension: "audience_country",
          is_shared_with_brands: true,
          includes_official_api: true,
          source: "creator_ui",
          label_version: "sad-2026-12",
          request_id: requestId,
        },
        {
          dimension: "audience_age",
          is_shared_with_brands: true,
          includes_official_api: true,
          source: "creator_ui",
          label_version: "sad-2026-12",
          request_id: requestId,
        },
      ]);

      const audits = await tx<
        {
          subject_type: string;
          actor_type: string;
          payload: Record<string, unknown>;
        }[]
      >`
        select subject_type, actor_type::text as actor_type, payload
          from audit.audit_events
         where event_type = 'social.audience_consent_changed' and subject_id = ${line}
         order by seq`;
      expect(audits).toEqual([
        {
          subject_type: "creator_social_account",
          actor_type: "member",
          payload: {
            networkCode: "youtube",
            dimensions: ["audience_country", "audience_age"],
            labelVersion: "sad-2026-12",
          },
        },
      ]);

      // the same values again, and a null: nothing written
      await setConsents(tx, line, { country: true, age: null });
      // a withdrawal: one more event, one more audit line, the other dimensions untouched
      const withdrawn = await setConsents(tx, line, { country: false });
      expect(sharedOf(withdrawn)).toEqual({
        audience_country: [false, false],
        audience_age: [true, true],
        audience_gender: [false, false],
        audience_other: [false, false],
      });
      const [counts] = await tx<{ events: number; audits: number }[]>`
        select (select count(*)::int from social.audience_sharing_consent_events
                 where social_account_id = ${line}) as events,
               (select count(*)::int from audit.audit_events
                 where event_type = 'social.audience_consent_changed'
                   and subject_id = ${line}) as audits`;
      expect(counts).toEqual({ events: 3, audits: 2 });
      const [current] = await tx<{ last_event_matches: boolean }[]>`
        select c.last_event_id = (select max(e.id) from social.audience_sharing_consent_events e
                                   where e.social_account_id = ${line}
                                     and e.dimension = 'audience_country') as last_event_matches
          from social.audience_sharing_consents c
         where c.social_account_id = ${line} and c.dimension = 'audience_country'`;
      expect(current?.last_event_matches).toBe(true);
    });
  });

  it("SAD-T1-03 (modele §1, EC-SAD-02-2): without a live connection the API is never included; a disconnected one counts as none", async () => {
    const creatorA = dataSet.accounts.creator.a.id;
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const manual = await createTempSocialLine(
        tx,
        creatorA,
        "youtube",
        "@sadt1manual",
      );
      expect(
        sharedOf(await setConsents(tx, manual, { gender: true }))
          .audience_gender,
      ).toEqual([true, false]);

      const line = await createTempSocialLine(
        tx,
        creatorA,
        "youtube",
        "@sadt1gone",
      );
      await createTempConnection(tx, {
        accountId: creatorA,
        socialAccountId: line,
        networkCode: "youtube",
        externalAccountId: "UC_SADT1_GONE",
        status: "disconnected",
        disconnectedAt: "2026-01-01T00:00:00Z",
      });
      expect(
        sharedOf(await setConsents(tx, line, { age: true })).audience_age,
      ).toEqual([true, false]);

      // a CHECK holds the API to the sharing, on the state and on the log
      const included = await probe(
        tx,
        `update social.audience_sharing_consents set includes_official_api = true,
                is_shared_with_brands = false
          where social_account_id = $1`,
        [manual],
      );
      expect(sqlErrorCode(included)).toBe(CHECK_VIOLATION);
    });
  });

  it("SAD-T1-04 (RG-CONF20): the log is append-only for every role, the owner included, and outlives its line", async () => {
    const creatorA = dataSet.accounts.creator.a.id;
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const line = await createTempSocialLine(
        tx,
        creatorA,
        "youtube",
        "@sadt1log",
      );
      await setConsents(tx, line, { country: true });

      const updated = await probe(
        tx,
        "update social.audience_sharing_consent_events set is_shared_with_brands = false where social_account_id = $1",
        [line],
      );
      const deleted = await probe(
        tx,
        "delete from social.audience_sharing_consent_events where social_account_id = $1",
        [line],
      );
      const truncated = await probe(
        tx,
        "truncate social.audience_sharing_consent_events cascade",
      );
      expect([updated, deleted, truncated].map(sqlErrorCode)).toEqual([
        INSUFFICIENT_PRIVILEGE,
        INSUFFICIENT_PRIVILEGE,
        INSUFFICIENT_PRIVILEGE,
      ]);

      await tx`delete from profiles.creator_social_accounts where id = ${line}`;
      const [left] = await tx<{ consents: number; events: number }[]>`
        select (select count(*)::int from social.audience_sharing_consents
                 where social_account_id = ${line}) as consents,
               (select count(*)::int from social.audience_sharing_consent_events
                 where social_account_id = ${line}) as events`;
      expect(left).toEqual({ consents: 0, events: 1 });
    });
  });

  it("SAD-T1-05 (invariant 6, T14): another creator's line is P0002, bad parameters 22023; the brand reaches neither the doors nor the tables; agent and admin read in aal2 only", async () => {
    const creatorB = dataSet.accounts.creator.b.id;
    const lineB = CREATOR_SOCIAL_ACCOUNT_IDS.b;
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const lineA = await createTempSocialLine(
        tx,
        dataSet.accounts.creator.a.id,
        "youtube",
        "@sadt1rights",
      );
      const asCreator = (statement: string, parameters: (string | null)[]) =>
        actAsMember(tx, "influx_creator", memberContext("creator", "a"), () =>
          probe(tx, statement, parameters),
        );
      const doorCall = (
        line: string,
        label: string | null,
        country: string | null,
      ) =>
        asCreator(
          "select * from social.set_own_audience_sharing_consents($1::uuid, $3::boolean, null, null, null, $2::text, null)",
          [line, label, country],
        );
      expect(sqlErrorCode(await doorCall(lineB, "sad-2026-12", "true"))).toBe(
        NO_DATA_FOUND,
      );
      expect(
        sqlErrorCode(
          await asCreator(
            "select * from social.read_own_audience_sharing_consents($1::uuid)",
            [lineB],
          ),
        ),
      ).toBe(NO_DATA_FOUND);
      expect(sqlErrorCode(await doorCall(lineA, "sad-2026-12", null))).toBe(
        INVALID_PARAMETER,
      );
      expect(sqlErrorCode(await doorCall(lineA, "Bad Label", "true"))).toBe(
        INVALID_PARAMETER,
      );
      expect(sqlErrorCode(await doorCall(lineA, null, "true"))).toBe(
        INVALID_PARAMETER,
      );

      const asBrand = (statement: string, parameters: string[] = []) =>
        actAsMember(
          tx,
          "influx_advertiser",
          memberContext("advertiser", "a"),
          () => probe(tx, statement, parameters),
        );
      const brand = [
        await asBrand(
          "select * from social.read_own_audience_sharing_consents($1::uuid)",
          [lineB],
        ),
        await asBrand(
          "select * from social.set_own_audience_sharing_consents($1::uuid, false, null, null, null, 'sad-2026-12', null)",
          [lineB],
        ),
        await asBrand("select dimension from social.audience_sharing_consents"),
        await asBrand(
          "select dimension from social.audience_sharing_consent_events",
        ),
      ];
      expect(brand.map(sqlErrorCode)).toEqual([
        INSUFFICIENT_PRIVILEGE,
        INSUFFICIENT_PRIVILEGE,
        INSUFFICIENT_PRIVILEGE,
        INSUFFICIENT_PRIVILEGE,
      ]);

      const internalCount = (aal: "aal1" | "aal2") =>
        actAsInternal(
          tx,
          "influx_agent",
          internalContext("agent", "a", aal),
          () =>
            tx<{ consents: number; events: number }[]>`
            select (select count(*)::int from social.audience_sharing_consents
                     where account_id = ${creatorB}) as consents,
                   (select count(*)::int from social.audience_sharing_consent_events
                     where account_id = ${creatorB}) as events`,
        );
      expect((await internalCount("aal1"))[0]).toEqual({
        consents: 0,
        events: 0,
      });
      const [aal2] = await internalCount("aal2");
      expect(aal2?.consents).toBeGreaterThan(0);
      expect(aal2?.events).toBeGreaterThan(0);
    });
  });

  it("SAD-T1-06 (D116, modele §2): the reprise shares every dimension entered by hand, never audience_other nor the API, once; a withdrawal survives a replay", async () => {
    const creatorA = dataSet.accounts.creator.a.id;
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const line = await createTempSocialLine(
        tx,
        creatorA,
        "youtube",
        "@sadt1manualaud",
      );
      await tx`
        insert into profiles.creator_audience_countries
          (social_account_id, account_id, slot, country_code, share_percent)
        values (${line}, ${creatorA}, 0, 'FR', 70)`;
      await tx`
        insert into profiles.creator_audience_genders
          (social_account_id, account_id, gender_code, share_percent)
        values (${line}, ${creatorA}, 'female', 60)`;
      const blank = await createTempSocialLine(
        tx,
        creatorA,
        "youtube",
        "@sadt1blank",
      );

      await tx.unsafe(SHARING_CONSENT_REPRISE_SQL);
      const taken = await tx<
        {
          dimension: string;
          shared: boolean;
          includes: boolean;
          source: string;
        }[]
      >`
        select c.dimension, c.is_shared_with_brands as shared,
               c.includes_official_api as includes, e.source
          from social.audience_sharing_consents c
          join social.audience_sharing_consent_events e on e.id = c.last_event_id
         where c.social_account_id in (${line}, ${blank})
         order by c.dimension`;
      expect(taken).toEqual([
        {
          dimension: "audience_country",
          shared: true,
          includes: false,
          source: "migration_d116",
        },
        {
          dimension: "audience_gender",
          shared: true,
          includes: false,
          source: "migration_d116",
        },
      ]);

      await tx`
        with event as (
          insert into social.audience_sharing_consent_events
            (account_id, social_account_id, network_code, dimension, is_shared_with_brands,
             includes_official_api, source, label_version)
          values (${creatorA}, ${line}, 'youtube', 'audience_country', false, false, 'creator_ui',
                  'sad-2026-12')
          returning id)
        update social.audience_sharing_consents c
           set is_shared_with_brands = false, last_event_id = (select id from event)
         where c.social_account_id = ${line} and c.dimension = 'audience_country'`;
      await tx.unsafe(SHARING_CONSENT_REPRISE_SQL);

      const [after] = await tx<{ events: number; country: boolean }[]>`
        select (select count(*)::int from social.audience_sharing_consent_events
                 where social_account_id = ${line}) as events,
               (select is_shared_with_brands from social.audience_sharing_consents
                 where social_account_id = ${line} and dimension = 'audience_country') as country`;
      expect(after).toEqual({ events: 3, country: false });
    });
  });
});

// 0457 (SAD-03, SAD-T2): the public audience follows the sharing consents
// ---------------------------------------------------------------------------------------------

type PublicLineAudience = {
  country: string | null;
  share: string | null;
  gender: string | null;
  bands: { dimension: string; code: string; shareBand: string }[];
  figures_source: string;
};

async function publicAudienceOf(
  tx: postgres.TransactionSql,
  line: string,
): Promise<PublicLineAudience> {
  const [row] = await tx<PublicLineAudience[]>`
    select main_audience_country as country, main_audience_share_band as share,
           audience_gender_band as gender, audience_bands as bands, figures_source
      from profiles.creator_public_networks
     where social_account_id = ${line}`;
  return requireRow(row, "creator_public_networks row");
}

async function insertAudienceSnapshot(
  tx: postgres.TransactionSql,
  input: {
    connectionId: string;
    accountId: string;
    line: string;
    dimension: "country" | "age" | "gender";
    availability: string;
    distribution: { code: string; shareBp: number }[];
    collectedAgo: string;
  },
): Promise<string> {
  const [row] = await tx<{ id: string }[]>`
    insert into social.audience_demographics_snapshots
      (connection_id, account_id, social_account_id, network_code, provenance, collected_at,
       window_start_date, window_end_date, dimension, availability, distribution,
       retention_expires_at)
    values (${input.connectionId}, ${input.accountId}, ${input.line}, 'youtube',
            'official_api_analytics', now() - ${input.collectedAgo}::interval, current_date - 28,
            current_date, ${input.dimension}, ${input.availability},
            ${tx.json(input.distribution)}, now() + interval '30 days')
    returning id::text`;
  return requireRow(row, "audience snapshot").id;
}

describe("0457 (SAD-T2): the public audience follows the sharing consents", () => {
  it("SAD-T2-01 (CL-C1, RG-CONF09): a refused dimension leaves creator_public_networks, creator_public_audience and the storefront; all refused, no band and never 0", async () => {
    const creatorA = dataSet.accounts.creator.a.id;
    const line = CREATOR_SOCIAL_ACCOUNT_IDS.a;
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const before = await publicAudienceOf(tx, line);
      expect(before).toMatchObject({ country: "FR", share: "50_80" });
      expect(before.gender).not.toBeNull();
      expect(before.bands.length).toBeGreaterThan(0);

      const storefront = async () => {
        const [profile] = await tx<
          {
            country: string | null;
            share: string | null;
            gender: string | null;
          }[]
        >`
          select main_audience_country as country, main_audience_share_band as share,
                 audience_gender_band as gender
            from profiles.creator_public_profiles
           where account_id = ${creatorA}`;
        const audience = await tx<{ dimension: string; bucket: string }[]>`
          select dimension, bucket from profiles.creator_public_audience
           where account_id = ${creatorA}
           order by dimension, bucket`;
        return { profile: requireRow(profile, "storefront"), audience };
      };

      await setConsents(tx, line, { country: false });
      const countryRefused = await publicAudienceOf(tx, line);
      expect(countryRefused).toMatchObject({
        country: null,
        share: null,
        gender: before.gender,
      });
      expect(countryRefused.bands).toEqual(
        before.bands.filter((band) => band.dimension !== "country"),
      );
      const afterCountry = await storefront();
      expect(afterCountry.profile).toEqual({
        country: null,
        share: null,
        gender: before.gender,
      });
      expect(
        afterCountry.audience.filter((a) => a.dimension === "country"),
      ).toEqual([]);

      await setConsents(tx, line, { age: false, gender: false });
      const allRefused = await publicAudienceOf(tx, line);
      expect(allRefused).toMatchObject({
        country: null,
        share: null,
        gender: null,
        bands: [],
      });
      expect(await storefront()).toEqual({
        profile: { country: null, share: null, gender: null },
        audience: [],
      });

      // shared again: the declared audience comes back unchanged
      await setConsents(tx, line, { country: true, age: true, gender: true });
      expect(await publicAudienceOf(tx, line)).toEqual(before);
    });
  });

  it("SAD-T2-02 (RG-CONF10, RG-CONF11): a shared API dimension wins over the declared one, known countries only; the disconnection ends it, one event, one audit line, back to the declared", async () => {
    const creatorA = dataSet.accounts.creator.a.id;
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const line = await createTempSocialLine(
        tx,
        creatorA,
        "youtube",
        "@sadt2api",
      );
      const connection = await createTempConnection(tx, {
        accountId: creatorA,
        socialAccountId: line,
        networkCode: "youtube",
        externalAccountId: "UC_SADT2_API",
        status: "connected",
      });
      await tx`
        insert into profiles.creator_audience_countries
          (social_account_id, account_id, slot, country_code, share_percent)
        values (${line}, ${creatorA}, 0, 'FR', 60)`;
      await insertAudienceSnapshot(tx, {
        connectionId: connection,
        accountId: creatorA,
        line,
        dimension: "country",
        availability: "available",
        distribution: [
          { code: "DE", shareBp: 8000 },
          { code: "BE", shareBp: 950 },
          { code: "ZZ", shareBp: 1050 },
        ],
        collectedAgo: "1 day",
      });

      // nothing shared yet: nothing projected, neither the API nor the declared
      expect(await publicAudienceOf(tx, line)).toMatchObject({
        country: null,
        share: null,
        bands: [],
      });

      const states = await setConsents(tx, line, { country: true });
      expect(sharedOf(states)["audience_country"]).toEqual([true, true]);
      const shareable = await tx<
        {
          dimension: string;
          slot: number;
          code: string;
          share_bp: number;
          source: string;
        }[]
      >`
        select dimension, slot, code, share_bp, source
          from social.shareable_line_audience(${line}::uuid)`;
      expect(shareable).toEqual([
        {
          dimension: "country",
          slot: 0,
          code: "DE",
          share_bp: 8000,
          source: "official_api",
        },
        {
          dimension: "country",
          slot: 1,
          code: "BE",
          share_bp: 950,
          source: "official_api",
        },
      ]);
      expect(await publicAudienceOf(tx, line)).toMatchObject({
        country: "DE",
        share: "ge_80",
        gender: null,
        bands: [],
      });

      // the official figures take precedence over the declared ones on the same row
      await persistAndProject(tx, connection, {
        followers: 25000,
        posts: 6,
        comments: 40,
      });
      expect((await publicAudienceOf(tx, line)).figures_source).toBe(
        "official_api",
      );

      await tx`
        update social.connections
           set status = 'disconnected', disconnected_at = now()
         where id = ${connection}`;
      const [consent] = await tx<{ shared: boolean; includes: boolean }[]>`
        select is_shared_with_brands as shared, includes_official_api as includes
          from social.audience_sharing_consents
         where social_account_id = ${line} and dimension = 'audience_country'`;
      expect(consent).toEqual({ shared: true, includes: false });
      const events = await tx<
        { dimension: string; shared: boolean; includes: boolean }[]
      >`
        select dimension, is_shared_with_brands as shared, includes_official_api as includes
          from social.audience_sharing_consent_events
         where social_account_id = ${line} and source = 'oauth_disconnect'`;
      expect(events).toEqual([
        { dimension: "audience_country", shared: true, includes: false },
      ]);
      const audits = await tx<{ payload: Record<string, unknown> }[]>`
        select payload from audit.audit_events
         where event_type = 'social.audience_consent_changed'
           and subject_id = ${line}::uuid
           and payload ->> 'source' = 'oauth_disconnect'`;
      expect(audits).toHaveLength(1);
      expect(JSON.stringify(audits)).not.toContain("DE");
      expect(await publicAudienceOf(tx, line)).toMatchObject({
        country: "FR",
        share: "50_80",
      });
    });
  });

  it("SAD-T2-03 (RG-CONF10): a latest snapshot restricted_by_threshold or without a valid row projects nothing; the snapshot triggers follow an insert and a delete", async () => {
    const creatorA = dataSet.accounts.creator.a.id;
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const line = await createTempSocialLine(
        tx,
        creatorA,
        "youtube",
        "@sadt2restricted",
      );
      const connection = await createTempConnection(tx, {
        accountId: creatorA,
        socialAccountId: line,
        networkCode: "youtube",
        externalAccountId: "UC_SADT2_RESTRICTED",
        status: "connected",
      });
      const states = await setConsents(tx, line, {
        country: true,
        gender: true,
      });
      expect(sharedOf(states)["audience_gender"]).toEqual([true, true]);
      const snapshot = {
        connectionId: connection,
        accountId: creatorA,
        line,
      };

      await insertAudienceSnapshot(tx, {
        ...snapshot,
        dimension: "gender",
        availability: "available",
        distribution: [
          { code: "female", shareBp: 7000 },
          { code: "male", shareBp: 3000 },
        ],
        collectedAgo: "3 days",
      });
      expect((await publicAudienceOf(tx, line)).gender).toBe("female_majority");

      await insertAudienceSnapshot(tx, {
        ...snapshot,
        dimension: "gender",
        availability: "restricted_by_threshold",
        distribution: [],
        collectedAgo: "2 days",
      });
      await insertAudienceSnapshot(tx, {
        ...snapshot,
        dimension: "country",
        availability: "available",
        distribution: [{ code: "ZZ", shareBp: 9000 }],
        collectedAgo: "2 days",
      });
      expect(await publicAudienceOf(tx, line)).toMatchObject({
        country: null,
        share: null,
        gender: null,
        bands: [],
      });

      const newer = await insertAudienceSnapshot(tx, {
        ...snapshot,
        dimension: "gender",
        availability: "available",
        distribution: [{ code: "female", shareBp: 7000 }],
        collectedAgo: "1 day",
      });
      expect((await publicAudienceOf(tx, line)).gender).toBe("female_majority");

      await tx`
        delete from social.audience_demographics_snapshots where id = ${newer}::bigint`;
      expect((await publicAudienceOf(tx, line)).gender).toBeNull();
    });
  });

  it("SAD-T2-04 (D110, RG58): a manual line without connection, once shared, projects its declared audience in the same bands as D110", async () => {
    const creatorA = dataSet.accounts.creator.a.id;
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const line = await createTempSocialLine(
        tx,
        creatorA,
        "youtube",
        "@sadt2manual",
      );
      await tx`
        insert into profiles.creator_audience_countries
          (social_account_id, account_id, slot, country_code, share_percent)
        values (${line}, ${creatorA}, 0, 'DE', 80), (${line}, ${creatorA}, 1, 'CH', 10)`;
      await tx`
        insert into profiles.creator_audience_ages
          (social_account_id, account_id, age_band_code, share_percent)
        values (${line}, ${creatorA}, '18_24', 25), (${line}, ${creatorA}, '25_34', 50),
               (${line}, ${creatorA}, '35_44', 9)`;
      await tx`
        insert into profiles.creator_audience_genders
          (social_account_id, account_id, gender_code, share_percent)
        values (${line}, ${creatorA}, 'female', 59), (${line}, ${creatorA}, 'male', 41)`;

      // RG-CONF05: an audience typed after D116 is not shown before the creator shares it
      expect(await publicAudienceOf(tx, line)).toMatchObject({
        country: null,
        gender: null,
        bands: [],
      });

      const states = await setConsents(tx, line, {
        country: true,
        age: true,
        gender: true,
      });
      expect(sharedOf(states)).toMatchObject({
        audience_country: [true, false],
        audience_age: [true, false],
        audience_gender: [true, false],
      });
      expect(await publicAudienceOf(tx, line)).toEqual({
        country: "DE",
        share: "ge_80",
        gender: "mixed",
        bands: [
          { dimension: "age", code: "18_24", shareBand: "25_50" },
          { dimension: "age", code: "25_34", shareBand: "25_50" },
          { dimension: "country", code: "CH", shareBand: "10_25" },
        ],
        figures_source: "declared",
      });
    });
  });
});

describe("0458 (SAD-T3): the erasure's rights on social, gated on a deleted account", () => {
  it("SAD-T3-05 (modele §6, §7): influx_privacy_definer holds exactly the column rights of the export and the erasure on social, nothing on the tokens, the OAuth states, the content metrics, the providers nor the quotas, never the request id of a consent; influx_intro_owner holds USAGE on social and no table; the brand reaches nothing of social", async () => {
    const found = await inRolledBackTransaction(
      localSuperuser(),
      async (tx) => ({
        columns: await tx<
          { table: string; privilege: string; columns: string }[]
        >`
        select table_name::text as table, privilege_type::text as privilege,
               string_agg(column_name::text, ',' order by column_name) as columns
          from information_schema.column_privileges
         where grantee = 'influx_privacy_definer' and table_schema = 'social'
         group by 1, 2
         order by 1, 2`,
        snapshotColumns: await tx<{ columns: string }[]>`
        select string_agg(column_name::text, ',' order by column_name) as columns
          from information_schema.columns
         where table_schema = 'social' and table_name = 'account_snapshots'
           and column_name not in ('connection_id', 'created_at', 'retention_expires_at',
                                   'social_account_id', 'updated_at')`,
        tables: await tx<{ table: string; privilege: string }[]>`
        select table_name::text as table, privilege_type::text as privilege
          from information_schema.role_table_grants
         where grantee = 'influx_privacy_definer' and table_schema = 'social'
         order by 1, 2`,
        untouched: await tx<{ relation: string }[]>`
        select t.relation
          from (values ('social.oauth_tokens'), ('social.oauth_states'),
                       ('social.content_metric_snapshots'), ('social.providers'),
                       ('social.quota_usage_buckets')) t (relation)
         where has_any_column_privilege('influx_privacy_definer', t.relation,
                                        'SELECT, INSERT, UPDATE, REFERENCES')
            or has_table_privilege('influx_privacy_definer', t.relation,
                                   'DELETE, TRUNCATE, TRIGGER')`,
        requestId: await tx<{ granted: boolean }[]>`
        select has_column_privilege('influx_privacy_definer',
                                    'social.audience_sharing_consent_events', 'request_id',
                                    'SELECT') as granted`,
        introOwner: await tx<{ usage: boolean; tables: string[] }[]>`
        select has_schema_privilege('influx_intro_owner', 'social', 'USAGE') as usage,
               (select coalesce(array_agg(c.relname::text order by c.relname), '{}')
                  from pg_class c
                 where c.relnamespace = 'social'::regnamespace
                   and c.relkind in ('r', 'p', 'v', 'm')
                   and (has_any_column_privilege('influx_intro_owner', c.oid,
                                                 'SELECT, INSERT, UPDATE, REFERENCES')
                        or has_table_privilege('influx_intro_owner', c.oid,
                                               'DELETE, TRUNCATE, TRIGGER'))) as tables`,
        brand: await tx<{ usage: boolean }[]>`
        select has_schema_privilege('influx_advertiser', 'social', 'USAGE') as usage`,
      }),
    );
    expect(found.columns).toEqual([
      {
        table: "account_snapshots",
        privilege: "SELECT",
        columns: found.snapshotColumns[0]?.columns,
      },
      {
        table: "audience_demographics_snapshots",
        privilege: "SELECT",
        columns:
          "account_id,availability,collected_at,dimension,distribution,id,network_code," +
          "provenance,window_end_date,window_start_date",
      },
      {
        table: "audience_sharing_consent_events",
        privilege: "INSERT",
        columns:
          "account_id,dimension,includes_official_api,is_shared_with_brands,network_code," +
          "social_account_id,source",
      },
      {
        table: "audience_sharing_consent_events",
        privilege: "SELECT",
        columns:
          "account_id,dimension,id,includes_official_api,is_shared_with_brands,label_version," +
          "network_code,occurred_at,social_account_id,source",
      },
      {
        table: "audience_sharing_consents",
        privilege: "SELECT",
        columns:
          "account_id,dimension,includes_official_api,is_shared_with_brands,label_version," +
          "social_account_id,updated_at",
      },
      {
        table: "audience_sharing_consents",
        privilege: "UPDATE",
        columns: "includes_official_api,is_shared_with_brands,last_event_id",
      },
      {
        table: "connection_history",
        privilege: "INSERT",
        columns:
          "account_id,actor_type,connection_id,event_kind,metadata,network_code,reason_code",
      },
      {
        table: "connection_history",
        privilege: "SELECT",
        columns:
          "account_id,actor_type,event_kind,id,network_code,occurred_at,reason_code",
      },
      {
        table: "connections",
        privilege: "SELECT",
        columns:
          "account_id,connected_at,disconnect_reason,disconnected_at,external_account_id," +
          "external_account_type,external_display_name,external_handle,external_profile_url," +
          "granted_scopes,id,last_synced_at,last_verified_at,network_code,status",
      },
      {
        table: "connections",
        privilege: "UPDATE",
        columns:
          "disconnect_reason,disconnected_at,external_account_id,external_display_name," +
          "external_handle,external_profile_url,next_sync_at,status",
      },
      { table: "content_items", privilege: "SELECT", columns: "account_id" },
      // 0462 (SAG-07): the export reads the person's scores, never the signals nor the queue
      {
        table: "score_snapshots",
        privilege: "SELECT",
        columns:
          "account_id,advice_codes,as_of,computed_at,confidence,explanation_codes," +
          "formula_version,id,is_current,network_code,period_end,period_start,score_type," +
          "status,value",
      },
      {
        table: "sync_jobs",
        privilege: "INSERT",
        columns:
          "account_id,connection_id,idempotency_key,job_kind,network_code,priority,status",
      },
      {
        table: "sync_jobs",
        privilege: "SELECT",
        columns: "account_id,connection_id,id,idempotency_key,job_kind,status",
      },
      {
        table: "sync_jobs",
        privilege: "UPDATE",
        columns: "finished_at,status",
      },
    ]);
    // the three deletes of the erasure, nothing else at table level
    expect(found.tables).toEqual([
      { table: "account_snapshots", privilege: "DELETE" },
      { table: "audience_demographics_snapshots", privilege: "DELETE" },
      { table: "content_items", privilege: "DELETE" },
    ]);
    expect(found.untouched).toEqual([]);
    expect(found.requestId).toEqual([{ granted: false }]);
    expect(found.introOwner).toEqual([{ usage: true, tables: [] }]);
    expect(found.brand).toEqual([{ usage: false }]);
  });

  it("SAD-T3-06 (modele §6): every write policy of influx_privacy_definer on social requires a deleted account; on one, the erasure's shapes pass and any other is refused (a free reason, a consent still shared, a creator_ui event, another job); the tokens and the OAuth states stay out of reach", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const policies = await tx<
        { table: string; name: string; cmd: string; text: string }[]
      >`
        select tablename::text as table, policyname::text as name, cmd,
               coalesce(qual, '') || ' ' || coalesce(with_check, '') as text
          from pg_policies
         where schemaname = 'social' and 'influx_privacy_definer' = any (roles)
         order by 1, 2`;
      const writes = policies.filter((policy) => policy.cmd !== "SELECT");
      expect(writes.map(({ table, name, cmd }) => [table, name, cmd])).toEqual([
        [
          "account_snapshots",
          "account_snapshots_privacy_definer_delete",
          "DELETE",
        ],
        [
          "audience_demographics_snapshots",
          "audience_demographics_snapshots_privacy_definer_delete",
          "DELETE",
        ],
        [
          "audience_sharing_consent_events",
          "audience_sharing_consent_events_privacy_definer_insert",
          "INSERT",
        ],
        [
          "audience_sharing_consents",
          "audience_sharing_consents_privacy_definer_erase",
          "UPDATE",
        ],
        [
          "connection_history",
          "connection_history_privacy_definer_insert",
          "INSERT",
        ],
        ["connections", "connections_privacy_definer_erase", "UPDATE"],
        ["content_items", "content_items_privacy_definer_delete", "DELETE"],
        ["sync_jobs", "sync_jobs_privacy_definer_erase", "UPDATE"],
        ["sync_jobs", "sync_jobs_privacy_definer_insert", "INSERT"],
      ]);
      for (const policy of writes) {
        expect(policy.text).toMatch(
          /a\.status = 'deleted'::identity\.account_status/,
        );
      }

      // a creator of its own, its line connected and shared, then deleted outside the guards
      const account = randomUUID();
      const tag = account.replaceAll("-", "").slice(0, 10);
      await tx`
        insert into identity.accounts
          (id, auth_user_id, email, email_verified_at, country_code, preferred_language,
           display_name, is_adult_attested, adult_attested_at, declared_status)
        values (${account}, ${randomUUID()}, ${`sad-t3-06-${account}@example.test`}, now(), 'FR',
                'fr', 'SAD T3 06', true, now(), 'individual')`;
      await tx`insert into identity.account_roles (account_id, role) values (${account}, 'creator')`;
      await tx`
        insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
        values (${account}, profiles.new_creator_alias(), 'FR')`;
      const line = await createTempSocialLine(
        tx,
        account,
        "youtube",
        `sad_t3_06_${tag}`,
      );
      const connection = await createTempConnection(tx, {
        accountId: account,
        socialAccountId: line,
        networkCode: "youtube",
        externalAccountId: `sad-t3-06-${tag}`,
        status: "connected",
      });
      await shareLineAudience(tx, line);
      await tx.unsafe("set local session_replication_role = replica");
      await tx`update identity.accounts set status = 'deleted', deleted_at = now()
                where id = ${account}`;
      await tx.unsafe("set local session_replication_role = origin");

      await tx.unsafe("set local role influx_privacy_definer");
      const disconnect = (reason: string) =>
        probe(
          tx,
          "update social.connections set status = 'disconnected', disconnected_at = now(), " +
            "disconnect_reason = $2, external_account_id = 'deleted:' || id, " +
            "next_sync_at = null where id = $1::uuid",
          [connection, reason],
        );
      const outcome = {
        freeReason: await disconnect("user_disconnect"),
        erased: await disconnect("account_erased"),
        stillShared: await probe(
          tx,
          "update social.audience_sharing_consents set includes_official_api = false " +
            "where social_account_id = $1::uuid",
          [line],
        ),
        withdrawn: await probe(
          tx,
          "update social.audience_sharing_consents set is_shared_with_brands = false, " +
            "includes_official_api = false where social_account_id = $1::uuid",
          [line],
        ),
        creatorEvent: await probe(
          tx,
          "insert into social.audience_sharing_consent_events (account_id, social_account_id, " +
            "network_code, dimension, is_shared_with_brands, includes_official_api, source) " +
            "values ($1::uuid, $2::uuid, 'youtube', 'audience_age', false, false, 'creator_ui')",
          [account, line],
        ),
        erasureEvent: await probe(
          tx,
          "insert into social.audience_sharing_consent_events (account_id, social_account_id, " +
            "network_code, dimension, is_shared_with_brands, includes_official_api, source) " +
            "values ($1::uuid, $2::uuid, 'youtube', 'audience_age', false, false, 'erasure')",
          [account, line],
        ),
        otherJob: await probe(
          tx,
          "insert into social.sync_jobs (connection_id, account_id, network_code, job_kind, " +
            "priority, status, idempotency_key) values ($1::uuid, $2::uuid, 'youtube', " +
            "'periodic_sync', 0, 'pending', 'sad-t3-06:' || $1::text)",
          [connection, account],
        ),
        cleanup: await probe(
          tx,
          "insert into social.sync_jobs (connection_id, account_id, network_code, job_kind, " +
            "priority, status, idempotency_key) values ($1::uuid, $2::uuid, 'youtube', " +
            "'revocation_cleanup', 0, 'pending', 'revocation_cleanup:' || $1::text)",
          [connection, account],
        ),
        tokens: await probe(tx, "select 1 from social.oauth_tokens limit 1"),
        states: await probe(tx, "select 1 from social.oauth_states limit 1"),
      };
      await tx.unsafe("reset role");
      expect(outcome).toEqual({
        freeReason: { outcome: "error", code: INSUFFICIENT_PRIVILEGE },
        erased: { outcome: "rows", count: 1 },
        stillShared: { outcome: "error", code: INSUFFICIENT_PRIVILEGE },
        withdrawn: { outcome: "rows", count: 3 },
        creatorEvent: { outcome: "error", code: INSUFFICIENT_PRIVILEGE },
        erasureEvent: { outcome: "rows", count: 1 },
        otherJob: { outcome: "error", code: INSUFFICIENT_PRIVILEGE },
        cleanup: { outcome: "rows", count: 1 },
        tokens: { outcome: "error", code: INSUFFICIENT_PRIVILEGE },
        states: { outcome: "error", code: INSUFFICIENT_PRIVILEGE },
      });
    });
  });
});

describe("0460 (SAG-03, SAG-T1): scores, signals, priors, cohorts and the score queue", () => {
  const SCORE_TABLES = [
    "social.score_snapshots",
    "social.anomaly_signals",
    "social.benchmark_priors",
    "social.benchmark_cohort_samples",
    "social.score_jobs",
  ] as const;
  const WORKER_DOORS = [
    "social.claim_score_jobs(text,integer,integer)",
    "social.read_scoring_inputs(uuid,integer,integer)",
    "social.read_benchmarks(text,integer)",
    "social.persist_scores(uuid,bigint,jsonb)",
    "social.fail_score_job(uuid,text,integer)",
    "social.replace_cohort_samples(uuid,jsonb)",
    "social.enqueue_all_score_jobs(text)",
  ] as const;
  const INTERNAL_FUNCTIONS = [
    "social.enqueue_score_job(uuid,text)",
    "social.enqueue_scores_after_sync()",
    "social.enqueue_scores_after_badge()",
    "social.enqueue_scores_after_connection()",
    "social.enqueue_scores_after_review()",
    "social.enqueue_scores_after_publication()",
  ] as const;

  type ScoreJob = {
    reasons: string[];
    generation: string;
    locked_by: string | null;
  };

  async function scoreJobOf(
    tx: postgres.TransactionSql,
    line: string,
  ): Promise<ScoreJob | undefined> {
    const [row] = await tx<ScoreJob[]>`
      select reasons, generation::text as generation, locked_by
        from social.score_jobs where social_account_id = ${line}`;
    return row;
  }

  async function tempConnectedLine(
    tx: postgres.TransactionSql,
    tag: string,
  ): Promise<{ line: string; connection: string }> {
    const creatorA = dataSet.accounts.creator.a.id;
    const line = await createTempSocialLine(
      tx,
      creatorA,
      "youtube",
      `sag_${tag}`,
    );
    const connection = await createTempConnection(tx, {
      accountId: creatorA,
      socialAccountId: line,
      networkCode: "youtube",
      externalAccountId: `sag-${tag}-${randomUUID()}`,
      status: "connected",
    });
    return { line, connection };
  }

  it("SAG-DB-01 (D118): the five tables force RLS and hold no right for influx_advertiser nor the worker", async () => {
    const tables = await migration<
      {
        name: string;
        rls: boolean;
        forced: boolean;
        advertiser: boolean;
        worker: boolean;
      }[]
    >`
      select n.nspname || '.' || c.relname as name, c.relrowsecurity as rls,
             c.relforcerowsecurity as forced,
             has_table_privilege('influx_advertiser', c.oid,
                                 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
               or has_any_column_privilege('influx_advertiser', c.oid,
                                           'SELECT, INSERT, UPDATE, REFERENCES') as advertiser,
             has_table_privilege('influx_worker', c.oid, 'SELECT, INSERT, UPDATE, DELETE')
               or has_any_column_privilege('influx_worker', c.oid, 'SELECT, INSERT, UPDATE')
               as worker
        from pg_catalog.pg_class c
        join pg_catalog.pg_namespace n on n.oid = c.relnamespace
       where n.nspname || '.' || c.relname in ${migration(SCORE_TABLES)}
       order by 1`;
    expect(tables).toEqual(
      [...SCORE_TABLES].sort().map((name) => ({
        name,
        rls: true,
        forced: true,
        advertiser: false,
        worker: false,
      })),
    );

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const advertiser = memberContext("advertiser", "a");
      for (const table of SCORE_TABLES) {
        expect(
          await actAsMember(tx, "influx_advertiser", advertiser, () =>
            probe(tx, `select 1 from ${table} limit 1`),
          ),
          table,
        ).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });
        expect(
          await actAs(tx, "worker", () =>
            probe(tx, `select 1 from ${table} limit 1`),
          ),
          table,
        ).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });
      }
    });
  });

  it("SAG-DB-02 (modele §5, RG-SC02): seeds yt-v1-05s4 (3 cells x 4 metrics, one active version per cell) and refuses unordered or non-finite anchors", async () => {
    const seed = await migration<{ cell: string; metrics: string[] }[]>`
      select network_code || '/' || content_format || '/' || audience_tier as cell,
             array_agg(metric || ':' || signature order by metric) as metrics
        from social.benchmark_priors
       where prior_version = 'yt-v1-05s4' and is_active
       group by 1 order by 1`;
    expect(seed).toEqual([
      {
        cell: "youtube/long_video/macro",
        metrics: [
          "activation:exposure",
          "comment_ratio:comments",
          "engagement:likes+comments+shares",
          "views:exposure",
        ],
      },
      {
        cell: "youtube/long_video/micro",
        metrics: [
          "activation:exposure",
          "comment_ratio:comments",
          "engagement:likes+comments+shares",
          "views:exposure",
        ],
      },
      {
        cell: "youtube/short_video/nano",
        metrics: [
          "activation:exposure",
          "comment_ratio:comments",
          "engagement:likes+comments",
          "views:exposure",
        ],
      },
    ]);
    const [micro] = await migration<{ anchors: string[] }[]>`
      select array[p10, p25, p50, p75, p90, p95]::text[] as anchors
        from social.benchmark_priors
       where content_format = 'long_video' and audience_tier = 'micro' and metric = 'views'
         and is_active`;
    expect(micro?.anchors).toEqual([
      "5000",
      "7000",
      "9000",
      "11800",
      "14200",
      "16000",
    ]);

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const insert = (version: string, anchors: string, active: boolean) =>
        probe(
          tx,
          "insert into social.benchmark_priors (network_code, content_format, audience_tier, " +
            "metric, signature, prior_version, p10, p25, p50, p75, p90, p95, source, is_active) " +
            "select 'youtube', 'long_video', 'micro', 'views', 'exposure', $1, a[1], a[2], a[3], " +
            "a[4], a[5], a[6], 'SAG-DB-02', $3 from (select $2::numeric[] as a) x",
          [version, anchors, active],
        );
      expect({
        secondActive: await insert("yt-v2-test", "{1,2,3,4,5,6}", true),
        inactive: await insert("yt-v2-test", "{1,2,3,4,5,6}", false),
        unordered: await insert("yt-v3-test", "{1,2,4,3,5,6}", false),
        zero: await insert("yt-v4-test", "{0,2,3,4,5,6}", false),
        notANumber: await insert("yt-v5-test", "{1,2,3,4,5,NaN}", false),
      }).toEqual({
        secondActive: { outcome: "error", code: UNIQUE_VIOLATION },
        inactive: { outcome: "rows", count: 1 },
        unordered: { outcome: "error", code: CHECK_VIOLATION },
        zero: { outcome: "error", code: CHECK_VIOLATION },
        notANumber: { outcome: "error", code: CHECK_VIOLATION },
      });
    });
  });

  it("SAG-DB-03 (02 l. 218-253, SAG-T2): score_snapshots refuses an incoherent row, keeps one current row per line and type, and is immutable but for is_current", async () => {
    const creatorA = dataSet.accounts.creator.a.id;
    const lineA = CREATOR_SOCIAL_ACCOUNT_IDS.a;
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const insert = (
        line: string | null,
        type: string,
        formula: string,
        status: string,
        value: number | null,
        extra: {
          subScores?: string;
          advice?: string;
          disparity?: boolean | null;
        } = {},
      ) =>
        probe(
          tx,
          "insert into social.score_snapshots (account_id, social_account_id, network_code, " +
            "score_type, formula_version, status, value, confidence, period_start, period_end, " +
            "as_of, sub_scores, advice_codes, disparity) values ($1::uuid, $2::uuid, " +
            "(select network_code from profiles.creator_social_accounts where id = $2::uuid), " +
            "$3, $4, $5, $6::smallint, 'low', '2026-11-01', '2026-11-30', '2026-12-01', " +
            "$7::text::jsonb, $8::text::text[], $9::boolean)",
          [
            creatorA,
            line,
            type,
            formula,
            status,
            value,
            extra.subScores ?? "{}",
            extra.advice ?? "{}",
            extra.disparity ?? null,
          ],
        );
      expect({
        valueWithoutStatus: await insert(
          lineA,
          "performance",
          "perf-v1.0",
          "computed",
          null,
        ),
        statusWithoutValue: await insert(
          lineA,
          "performance",
          "perf-v1.0",
          "unverified",
          40,
        ),
        trustInsufficient: await insert(
          lineA,
          "trust",
          "trust-v1.0",
          "insufficient_data",
          null,
        ),
        wrongFormula: await insert(lineA, "trust", "perf-v1.0", "computed", 40),
        compositeOnLine: await insert(
          lineA,
          "performance_global",
          "perf-v1.0",
          "computed",
          40,
          {
            disparity: false,
          },
        ),
        signalsInSubScores: await insert(
          lineA,
          "performance",
          "perf-v1.0",
          "computed",
          40,
          {
            subScores: '{"signals":[]}',
          },
        ),
        adviceOnTrust: await insert(
          lineA,
          "trust",
          "trust-v1.0",
          "computed",
          40,
          {
            advice: "{advice.connect_official_api}",
          },
        ),
        outOfRange: await insert(
          lineA,
          "performance",
          "perf-v1.0",
          "computed",
          101,
        ),
        secondCurrentTrust: await insert(
          lineA,
          "trust",
          "trust-v1.0",
          "computed",
          40,
        ),
        composite: await insert(
          null,
          "performance_global",
          "perf-v1.0",
          "computed",
          40,
          {
            disparity: true,
          },
        ),
      }).toEqual({
        valueWithoutStatus: { outcome: "error", code: CHECK_VIOLATION },
        statusWithoutValue: { outcome: "error", code: CHECK_VIOLATION },
        trustInsufficient: { outcome: "error", code: CHECK_VIOLATION },
        wrongFormula: { outcome: "error", code: CHECK_VIOLATION },
        compositeOnLine: { outcome: "error", code: CHECK_VIOLATION },
        signalsInSubScores: { outcome: "error", code: CHECK_VIOLATION },
        adviceOnTrust: { outcome: "error", code: CHECK_VIOLATION },
        outOfRange: { outcome: "error", code: CHECK_VIOLATION },
        secondCurrentTrust: { outcome: "error", code: UNIQUE_VIOLATION },
        composite: { outcome: "rows", count: 1 },
      });
      const update = (set: string) =>
        probe(
          tx,
          `update social.score_snapshots set ${set} ` +
            "where social_account_id = $1::uuid and score_type = 'trust'",
          [lineA],
        );
      expect({
        value: await update("value = 10"),
        retired: await update("is_current = false"),
        revived: await update("is_current = true"),
      }).toEqual({
        value: { outcome: "error", code: NOT_IN_PREREQUISITE_STATE },
        retired: { outcome: "rows", count: 1 },
        revived: { outcome: "error", code: NOT_IN_PREREQUISITE_STATE },
      });
    });
  });

  it("SAG-DB-04 (modele §1, 15 RG36): the creator reads only its own scores and no signal; agent and admin read scores and signals in aal2 only, never write", async () => {
    const creatorA = memberContext("creator", "a");
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const own = await actAsMember(
        tx,
        "influx_creator",
        creatorA,
        () =>
          tx<{ own: number; other: number }[]>`
          select count(*) filter (where account_id = ${creatorA.accountId})::int as own,
                 count(*) filter (where account_id <> ${creatorA.accountId})::int as other
            from social.score_snapshots`,
      );
      expect(own[0]?.own).toBeGreaterThanOrEqual(1);
      expect(own[0]?.other).toBe(0);
      expect(
        await actAsMember(tx, "influx_creator", creatorA, () =>
          probe(tx, "select 1 from social.anomaly_signals limit 1"),
        ),
      ).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });
      expect(
        await actAsMember(tx, "influx_creator", creatorA, () =>
          probe(
            tx,
            "update social.score_snapshots set is_current = false where account_id = $1::uuid",
            [creatorA.accountId],
          ),
        ),
      ).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });

      for (const role of ["influx_agent", "influx_admin"] as const) {
        const kind = role === "influx_agent" ? "agent" : "admin";
        const aal2 = internalContext(kind, "a", "aal2");
        const aal1 = internalContext(kind, "a", "aal1");
        const read = (context: ReturnType<typeof internalContext>) =>
          actAsInternal(
            tx,
            role,
            context,
            () =>
              tx<{ scores: number; signals: number }[]>`
              select (select count(*) from social.score_snapshots
                       where account_id in (${dataSet.accounts.creator.a.id},
                                            ${dataSet.accounts.creator.b.id}))::int as scores,
                     (select count(*) from social.anomaly_signals
                       where account_id in (${dataSet.accounts.creator.a.id},
                                            ${dataSet.accounts.creator.b.id}))::int as signals`,
          );
        const [granted] = await read(aal2);
        expect(granted?.scores, role).toBeGreaterThanOrEqual(2);
        expect(granted?.signals, role).toBeGreaterThanOrEqual(2);
        expect(await read(aal1), role).toEqual([{ scores: 0, signals: 0 }]);
        expect(
          await actAsInternal(tx, role, aal2, () =>
            probe(
              tx,
              "update social.anomaly_signals set status = 'reviewed_benign', reviewed_at = now()",
            ),
          ),
          role,
        ).toEqual({ outcome: "error", code: INSUFFICIENT_PRIVILEGE });
      }
    });
  });

  it("SAG-DB-05 (E-8): the doors are SECURITY DEFINER of influx_social_definer, empty search_path, no dynamic SQL, executable by influx_worker only; the internal functions by no one", async () => {
    const functions = await migration<
      {
        sig: string;
        owner: string;
        definer: boolean;
        config: string[] | null;
        dynamic: boolean;
        callers: string[] | null;
      }[]
    >`
      select p.oid::regprocedure::text as sig, pg_get_userbyid(p.proowner) as owner,
             p.prosecdef as definer, p.proconfig as config,
             p.prosrc ~* '\mexecute\M|query_to_xml|dblink' as dynamic,
             (select array_agg(r.rolname order by r.rolname) from pg_roles r
               where r.rolname like 'influx\_%' and r.rolname <> 'influx_social_definer'
                 and has_function_privilege(r.oid, p.oid, 'EXECUTE')) as callers
        from pg_proc p
       where p.oid::regprocedure::text in ${migration([
         ...WORKER_DOORS,
         ...INTERNAL_FUNCTIONS,
       ])}
       order by 1`;
    expect(functions).toHaveLength(
      WORKER_DOORS.length + INTERNAL_FUNCTIONS.length,
    );
    for (const fn of functions) {
      expect(
        {
          owner: fn.owner,
          definer: fn.definer,
          config: fn.config,
          dynamic: fn.dynamic,
        },
        fn.sig,
      ).toEqual({
        owner: "influx_social_definer",
        definer: true,
        config: ['search_path=""'],
        dynamic: false,
      });
      expect(fn.callers, fn.sig).toEqual(
        (WORKER_DOORS as readonly string[]).includes(fn.sig)
          ? ["influx_worker"]
          : null,
      );
    }

    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      expect({
        auth: await actAs(tx, "auth", () =>
          probe(tx, "select * from social.claim_score_jobs('w1', 1, 300)"),
        ),
        badLimit: await actAs(tx, "worker", () =>
          probe(tx, "select * from social.claim_score_jobs('w1', 0, 300)"),
        ),
        badReason: await actAs(tx, "worker", () =>
          probe(tx, "select social.enqueue_all_score_jobs('sync_completed')"),
        ),
        unknownLine: await actAs(tx, "worker", () =>
          probe(
            tx,
            "select 1 where social.read_scoring_inputs(gen_random_uuid(), 90, 90) is null",
          ),
        ),
      }).toEqual({
        auth: { outcome: "error", code: INSUFFICIENT_PRIVILEGE },
        badLimit: { outcome: "error", code: INVALID_PARAMETER },
        badReason: { outcome: "error", code: INVALID_PARAMETER },
        unknownLine: { outcome: "rows", count: 1 },
      });
    });
  });

  it("SAG-DB-06 (RG-SC03): a connection, a finished sync, a badge and a review enqueue the line idempotently, one row, the generation bumped", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const { line, connection } = await tempConnectedLine(tx, "db06");
      // the line, its derived public network and badge and its connection: one row, one reason each
      const created = requireRow(await scoreJobOf(tx, line), "created job");
      expect(created.reasons).toContain("connection_changed");
      expect(new Set(created.reasons).size).toBe(created.reasons.length);
      expect(created.locked_by).toBeNull();
      const start = BigInt(created.generation);
      expect(start).toBeGreaterThanOrEqual(BigInt(created.reasons.length));
      await tx`update social.connections set status = 'partial_scopes' where id = ${connection}`;
      await tx`update social.connections set status = 'partial_scopes' where id = ${connection}`;
      expect(await scoreJobOf(tx, line)).toEqual({
        reasons: created.reasons,
        generation: String(start + 1n),
        locked_by: null,
      });
      const [job] = await tx<{ id: string }[]>`
        insert into social.sync_jobs
          (connection_id, account_id, network_code, job_kind, priority, status, idempotency_key)
        values (${connection}, ${dataSet.accounts.creator.a.id}, 'youtube', 'periodic_sync', 0,
                'pending', ${`sag-db-06:${connection}`})
        returning id::text as id`;
      const jobId = requireRow(job, "sync job").id;
      await tx`update social.sync_jobs set status = 'cancelled', finished_at = now()
                where id = ${jobId}`;
      expect((await scoreJobOf(tx, line))?.generation).toBe(String(start + 1n));
      await tx`update social.sync_jobs set status = 'succeeded' where id = ${jobId}`;
      expect(await scoreJobOf(tx, line)).toEqual({
        reasons: [...created.reasons, "sync_completed"],
        generation: String(start + 2n),
        locked_by: null,
      });

      const lineA = CREATOR_SOCIAL_ACCOUNT_IDS.a;
      const before = requireRow(await scoreJobOf(tx, lineA), "dataset job");
      await tx`update verification.badges set state = state where social_account_id = ${lineA}`;
      const afterBadge = requireRow(await scoreJobOf(tx, lineA), "badge job");
      expect(afterBadge.reasons).toContain("badge_changed");
      expect(new Set(afterBadge.reasons).size).toBe(afterBadge.reasons.length);
      expect(BigInt(afterBadge.generation)).toBeGreaterThan(
        BigInt(before.generation),
      );

      await tx`update social.anomaly_signals set status = 'reviewed_benign', reviewed_at = now()
                where social_account_id = ${lineA}`;
      const afterReview = requireRow(await scoreJobOf(tx, lineA), "review job");
      expect(afterReview.reasons).toContain("signal_reviewed");
      expect(BigInt(afterReview.generation)).toBeGreaterThan(
        BigInt(afterBadge.generation),
      );
    });
  });

  it("SAG-DB-07 (D123): a disconnection erases the cohort values of the line; read_benchmarks serves groups of n >= N_min without any identifier", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const { line, connection } = await tempConnectedLine(tx, "db07");
      await tx`
        insert into social.benchmark_cohort_samples
          (social_account_id, account_id, network_code, content_format, audience_tier, metric,
           signature, value)
        values (${line}, ${dataSet.accounts.creator.a.id}, 'youtube', 'long_video', 'micro',
                'views', 'exposure', 8000),
               (${line}, ${dataSet.accounts.creator.a.id}, 'youtube', 'long_video', 'micro',
                'activation', 'exposure', 0.3)`;
      const benchmarks = await actAs(
        tx,
        "worker",
        () =>
          tx<
            { doc: { priors: unknown[]; samples: Record<string, unknown>[] } }[]
          >`
          select social.read_benchmarks('youtube', 1) as doc`,
      );
      const doc = requireRow(benchmarks[0], "benchmarks").doc;
      expect(doc.priors).toHaveLength(12);
      expect(doc.samples.length).toBeGreaterThanOrEqual(2);
      for (const sample of doc.samples) {
        expect(Object.keys(sample).sort()).toEqual([
          "format",
          "metric",
          "network",
          "signature",
          "tier",
          "topic",
          "values",
        ]);
      }
      expect(JSON.stringify(doc)).not.toContain(line);
      const strict = await actAs(
        tx,
        "worker",
        () =>
          tx<{ doc: { samples: unknown[] } }[]>`
          select social.read_benchmarks('youtube', 100000) as doc`,
      );
      expect(strict[0]?.doc.samples).toEqual([]);

      await tx`update social.connections set status = 'disconnected', disconnected_at = now()
                where id = ${connection}`;
      const [left] = await tx<{ n: number }[]>`
        select count(*)::int as n from social.benchmark_cohort_samples
         where social_account_id = ${line}`;
      expect(left?.n).toBe(0);
      expect(
        await actAs(
          tx,
          "worker",
          () =>
            tx<{ n: number }[]>`
            select social.replace_cohort_samples(${line}::uuid,
              '[{"format":"long_video","metric":"views","signature":"exposure","value":1}]'::jsonb)
              as n`,
        ),
      ).toEqual([{ n: 0 }]);
    });
  });

  it("SAG-DB-08 (modele §3, §6): persist_scores keeps the history, settles the job of its generation only, raises AL69 once and keeps a reviewed status", async () => {
    await inRolledBackTransaction(localSuperuser(), async (tx) => {
      const { line, connection } = await tempConnectedLine(tx, "db08");
      // the other due jobs of the base (left by other files) wait, so that the claim reaches ours
      await tx`update social.score_jobs set available_at = now() + interval '1 day'
                where social_account_id <> ${line}`;
      const claimed = await actAs(
        tx,
        "worker",
        () =>
          tx<
            {
              social_account_id: string;
              generation: string;
              reasons: string[];
            }[]
          >`
          select social_account_id::text, generation::text, reasons
            from social.claim_score_jobs('sag-db-08', 100, 300)`,
      );
      const mine = requireRow(
        claimed.find((row) => row.social_account_id === line),
        "claimed job",
      );
      expect(mine.reasons).toContain("connection_changed");
      const generation = Number(mine.generation);
      const inputs = await actAs(
        tx,
        "worker",
        () =>
          tx<
            {
              doc: {
                line: Record<string, unknown>;
                connection: Record<string, unknown>;
              };
            }[]
          >`
          select social.read_scoring_inputs(${line}::uuid, 90, 90) as doc`,
      );
      expect(inputs[0]?.doc.line).toMatchObject({
        socialAccountId: line,
        networkCode: "youtube",
      });
      expect(inputs[0]?.doc.connection).toMatchObject({ status: "connected" });

      const payload = {
        snapshots: [
          {
            scoreType: "trust",
            formulaVersion: "trust-v1.0",
            status: "partial",
            value: 55,
            confidence: "low",
            periodStart: "2026-10-01",
            periodEnd: "2026-12-30",
            asOf: "2026-12-31",
            subScores: { ownership: 30 },
            explanationCodes: ["trust.ownership.official"],
          },
        ],
        composite: {
          formulaVersion: "perf-v1.0",
          status: "computed",
          value: 61,
          confidence: "medium",
          periodStart: "2026-10-01",
          periodEnd: "2026-12-30",
          asOf: "2026-12-31",
          subScores: { contributions: [] },
          disparity: false,
        },
        signals: [
          {
            code: "ANOM_SUB_SPIKE",
            key: "ANOM_SUB_SPIKE:2026-12-20",
            windowStart: "2026-12-18",
            windowEnd: "2026-12-20",
            deduction: 4,
            requiresReview: true,
          },
        ],
      };
      const persist = (generation: number, body: typeof payload = payload) =>
        actAs(
          tx,
          "worker",
          () =>
            tx<{ out: Record<string, unknown> }[]>`
            select social.persist_scores(${line}::uuid, ${generation}::bigint,
                                         ${tx.json(body)}::jsonb) as out`,
        );
      const al69 = async () => {
        const [row] = await tx<{ n: number }[]>`
          select count(*)::int as n from audit.audit_events
           where event_type = 'social.integrity_review_requested' and subject_id = ${line}`;
        return row?.n;
      };
      expect((await persist(generation))[0]?.out).toEqual({
        persisted: true,
        settled: true,
        newSignals: 1,
      });
      expect(await scoreJobOf(tx, line)).toBeUndefined();
      expect(await al69()).toBe(1);

      await tx`update social.anomaly_signals set status = 'reviewed_benign', reviewed_at = now()
                where social_account_id = ${line}`;
      await tx`update social.connections set status = 'partial_scopes' where id = ${connection}`;
      // a new row after the settlement: the review then the connection, generation 2; a worker
      // still holding generation 1 persists without settling it
      const pending = requireRow(await scoreJobOf(tx, line), "re-enqueued job");
      expect(pending).toMatchObject({
        reasons: ["signal_reviewed", "connection_changed"],
        generation: "2",
      });
      // a changed trust (0464, SAGT-1: an identical score keeps its row), the composite identical
      const changed = {
        ...payload,
        snapshots: payload.snapshots.map((score) => ({ ...score, value: 56 })),
      };
      expect((await persist(1, changed))[0]?.out).toEqual({
        persisted: true,
        settled: false,
        newSignals: 0,
      });
      expect(await scoreJobOf(tx, line)).toMatchObject({
        generation: "2",
        locked_by: null,
      });
      expect(await al69()).toBe(1);

      const history = await tx<{ type: string; current: boolean }[]>`
        select score_type as type, is_current as current from social.score_snapshots
         where social_account_id = ${line} order by id`;
      expect(history).toEqual([
        { type: "trust", current: false },
        { type: "trust", current: true },
      ]);
      const [composite] = await tx<{ n: number }[]>`
        select count(*)::int as n from social.score_snapshots
         where account_id = ${dataSet.accounts.creator.a.id} and social_account_id is null
           and is_current`;
      expect(composite?.n).toBe(1);
      const [signal] = await tx<{ status: string }[]>`
        select status from social.anomaly_signals where social_account_id = ${line}`;
      expect(signal?.status).toBe("reviewed_benign");
      const [recomputed] = await tx<{ n: number }[]>`
        select count(*)::int as n from audit.audit_events
         where event_type = 'social.scores_recomputed' and subject_id = ${line}`;
      expect(recomputed?.n).toBe(2);
    });
  });
});
