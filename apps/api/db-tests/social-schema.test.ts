// Social APIs core schema, token vault, job queue, snapshot constraints and RLS (0353 & 0354;
// Lot 6.1 / SAA-01 & SAA-02, DG-5, DG-6, DG-10, D15).
import {
  accountIdOf,
  CREATOR_SOCIAL_ACCOUNT_IDS,
  inRolledBackTransaction,
  probe,
  SOCIAL_CONNECTION_IDS,
  SOCIAL_CONTENT_ITEM_IDS,
  type DataSet,
  type ProbeResult,
} from "@influx/test-kit/db";
import { randomUUID } from "node:crypto";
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

describe("0353 + 0354: social core schema, vault, queue, snapshots and RLS", () => {
  it("SA-DB-01 (0353 RG-SA08): prevents active external_account_id hijacking across creators while allowing historical disconnected rows and reconnection", async () => {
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

  it("SA-DB-02 (0353): social.connections enforces URL, disconnected_at, status and account_type CHECK constraints", async () => {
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

  it("SA-DB-03 (0353): social.connection_history is append-only (UPDATE, DELETE, TRUNCATE raise 42501)", async () => {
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

  it("SA-DB-04 (0353): social.oauth_tokens refuses direct table access to all execution roles while creator uses upsert_tokens and wipe_tokens on own connection only", async () => {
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

  it("SA-DB-05 (0353): social.upsert_tokens validates AEAD parameters (22023) and oauth_tokens enforces CHECK constraints (23514)", async () => {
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

  it("SA-DB-06 (0353 + 0354): social.read_for_sync serves active tokens and AAD context to influx_worker, skips disconnected rows, and refuses non-worker roles", async () => {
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

  it("SA-DB-07 (0353 + 0354 DG-5): influx_advertiser holds zero privilege on schema social, tables, sequences and vault functions", async () => {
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

  it("SA-DB-08 (0354): social.sync_jobs active idempotency_key uniqueness blocks duplicate active jobs (23505) and allows re-enqueue after terminal completion", async () => {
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

  it("SA-DB-09 (0354): social.sync_jobs state machine CHECK constraints reject invalid lock, error, finished_at, key shape and attempt bounds", async () => {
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

  it("SA-DB-10 (0354): social.sync_jobs claims non-blocking across two connections via FOR UPDATE SKIP LOCKED in (priority, available_at, id) order", async () => {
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
        const [conn] = await tx<{ id: string }[]>`
          insert into social.connections
            (account_id, social_account_id, network_code, external_account_id, status)
          values (${creatorA}, ${lineId}, 'youtube', ${`UC_SKIP_${runTag}`}, 'connected')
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

  it("SA-DB-11 (0354): social.quota_usage_buckets enforces bucket_key shape, non-negative usage and positive budget", async () => {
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

  it("SA-DB-12 (0354 DG-10): social.account_snapshots enforces basis points (0..10000), availability consistency, period bounds and retention >= collected_at", async () => {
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

  it("SA-DB-13 (0354): social.content_items & content_metric_snapshots enforce uniqueness, closed format/provenance, counters and bp bounds", async () => {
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

  it("SA-DB-14 (0354 D15): social.audience_demographics_snapshots enforces closed dimensions, empty unavailable arrays, window bounds and excludes minor bands", async () => {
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

  it("SA-DB-15 (0354 E-7 / E-9): elevated social.sync_accounts and social.purge_retention log to audit.audit_events for influx_worker_login only", async () => {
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

      // Unseeded E-8 operation fails with 22023; non-worker login roles fail with 42501.
      expect(
        await actAs(tx, "worker", () =>
          probe(
            tx,
            "select audit.append_elevated('social.compute_scores', $1::uuid)",
            [subjectA],
          ),
        ),
      ).toEqual({ outcome: "error", code: INVALID_PARAMETER });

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

  it("SA-DB-16 (0354): RLS allows creator SELECT on own snapshots only, denies sync_jobs/quota/content tables, and limits agent/admin reads to aal2", async () => {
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

      // Agent in aal1 sees 0 rows across all internal-readable 0354 tables.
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

  it("SA-DB-17 (0353 + 0354): influx_worker holds schema USAGE and token vault EXECUTE only, with zero table or sequence privilege in schema social", async () => {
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
});
