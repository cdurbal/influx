// `db:staging-fake-profiles --fill-missing-images` against the REAL triggers (T9.10,
// portfolio_items_rereview_changed) as the migration role runs it on staging: it gives a
// replacement image to the approved visuals and active logos whose object is absent from R2, on
// accounts that are NOT seeded (a seeded account = the marker AND an address of the seed domain).
// The fixtures are new accounts in a ROLLED-BACK transaction of the migration role, where the
// script's `begin` becomes a savepoint: nothing is left in the shared stack, no message is sent.
// The object store is a map in memory with the `If-None-Match: *` rule of R2.
import { accountIdOf, inRolledBackTransaction } from "@influx/test-kit/db";
import { createHash, randomInt, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type postgres from "postgres";
// eslint-disable-next-line no-restricted-imports -- a photo of the pool, as scripts/fake-profiles/images.ts
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createPostgresFillMissingDatabase,
  fillMissingImages,
  type FillMissingDatabase,
} from "../scripts/fake-profiles/fill-missing-images.ts";
import type { PhotoPool } from "../scripts/fake-profiles/images.ts";
import type { ObjectStore, StorageBucket } from "../src/platform/storage.ts";
import { sharedMigrationRole, testDataSet } from "./support.ts";

type Tx = postgres.TransactionSql;

const MARKER = "seed-fake-profiles";
const agentA = accountIdOf("agent", "a");
const sha = (seed: string) => createHash("sha256").update(seed).digest("hex");

const ALIAS_ALPHABET = "23456789BCDFGHJKLMNPQRSTVWXZ";
const newAlias = () =>
  Array.from(
    { length: 6 },
    () => ALIAS_ALPHABET[randomInt(ALIAS_ALPHABET.length)],
  ).join("");

type Owner = { marker: string | null; domain: string };
const SEEDED: Owner = { marker: MARKER, domain: "cadaero.ovh" };
const UNMARKED_INSIDE: Owner = { marker: null, domain: "cadaero.ovh" };
const MARKED_OUTSIDE: Owner = { marker: MARKER, domain: "example.test" };

let poolDir = "";
let pool: PhotoPool = new Map();

beforeAll(async () => {
  await testDataSet();
  poolDir = mkdtempSync(join(tmpdir(), "fill-missing-pool-"));
  const photo = join(poolDir, "photo.jpg");
  await sharp({
    create: {
      width: 1200,
      height: 1200,
      channels: 3,
      background: { r: 40, g: 120, b: 90 },
    },
  })
    .jpeg()
    .toFile(photo);
  pool = new Map([["travel", [photo]]]);
});

afterAll(() => {
  rmSync(poolDir, { recursive: true, force: true });
});

/** The script's database over `tx`: its own transactions become savepoints of it. */
function dbOn(tx: Tx, accountIds: readonly string[]): FillMissingDatabase {
  const nested = new Proxy(tx, {
    get: (target, property, receiver) =>
      property === "begin"
        ? (work: (inner: Tx) => Promise<unknown>) => target.savepoint(work)
        : (Reflect.get(target, property, receiver) as unknown),
  });
  const real = createPostgresFillMissingDatabase(
    nested as unknown as postgres.Sql,
  );
  // the shared stack holds other accounts: only the fixtures of this test are looked at
  return {
    ...real,
    listApprovedVisualsOutsideSeed: async () =>
      (await real.listApprovedVisualsOutsideSeed()).filter((row) =>
        accountIds.includes(row.accountId),
      ),
    listActiveLogosOutsideSeed: async () =>
      (await real.listActiveLogosOutsideSeed()).filter((row) =>
        accountIds.includes(row.accountId),
      ),
  };
}

function memoryStore() {
  const objects = new Map<string, Uint8Array>();
  const store: ObjectStore = {
    write: (bucket: StorageBucket, key: string, bytes) => {
      const id = `${bucket}/${key}`;
      if (objects.has(id)) {
        return Promise.resolve({
          ok: false as const,
          reason: "rejected" as const,
          status: 412,
          errorCode: "PreconditionFailed",
        });
      }
      objects.set(id, bytes);
      return Promise.resolve({ ok: true as const, value: null });
    },
    read: (bucket: StorageBucket, key: string) =>
      Promise.resolve({
        ok: true as const,
        value: objects.get(`${bucket}/${key}`) ?? null,
      }),
    remove: () => Promise.resolve({ ok: true as const, value: null }),
  };
  return { store, objects };
}

function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(sharedMigrationRole(), fn);
}

async function account(
  tx: Tx,
  owner: Owner,
  role: "creator" | "advertiser",
): Promise<string> {
  const id = randomUUID();
  await tx`
    insert into identity.accounts
      (id, auth_user_id, email, email_verified_at, country_code, preferred_language,
       is_adult_attested, adult_attested_at, declared_status, signup_utm_source)
    values (${id}, ${randomUUID()}, ${`fill-missing-${id}@${owner.domain}`}, now(), 'FR', 'fr', true,
            now(), ${role === "creator" ? "individual" : "business"}::identity.declared_status,
            ${owner.marker})`;
  await tx`
    insert into identity.account_roles (account_id, role)
    values (${id}, ${role}::identity.account_role)`;
  return id;
}

/** An approved visual, by the real life of the table (stored two days ago, approved one day ago). */
async function approvedVisual(
  tx: Tx,
  owner: Owner,
): Promise<{ accountId: string; itemId: string; objectKey: string }> {
  const accountId = await account(tx, owner, "creator");
  await tx`
    insert into profiles.creator_public_profiles (account_id, alias, residence_country_code)
    values (${accountId}, ${newAlias()}, 'FR')`;
  const itemId = randomUUID();
  await tx`
    insert into profiles.portfolio_items (id, account_id, state, received_bytes)
    values (${itemId}, ${accountId}, 'uploading', 40000)`;
  await tx`
    update profiles.portfolio_items
       set state = 'pending', byte_size = 20000, width = 1080, height = 1350,
           checksum = ${sha(`before ${itemId}`)}, exif_stripped = true,
           stored_at = now() - interval '2 days', display_order = 1
     where id = ${itemId}`;
  await tx`
    update profiles.portfolio_items
       set state = 'approved', decided_by_account_id = ${agentA},
           decided_at = now() - interval '1 day'
     where id = ${itemId}`;
  const [row] = await tx<{ object_key: string }[]>`
    select object_key from profiles.portfolio_items where id = ${itemId}`;
  return { accountId, itemId, objectKey: row?.object_key ?? "" };
}

async function activeLogo(
  tx: Tx,
  owner: Owner,
): Promise<{ accountId: string; logoId: string; objectKey: string }> {
  const accountId = await account(tx, owner, "advertiser");
  await tx`
    insert into profiles.advertiser_profiles (account_id, legal_name)
    values (${accountId}, 'Fill missing fixture brand')`;
  const logoId = randomUUID();
  await tx`
    insert into profiles.brand_logo_objects
      (id, account_id, state, received_bytes, byte_size, width, height, activated_at)
    values (${logoId}, ${accountId}, 'active', 40000, 20000, 512, 512, now())`;
  const [row] = await tx<{ object_key: string }[]>`
    select object_key from profiles.brand_logo_objects where id = ${logoId}`;
  return { accountId, logoId, objectKey: row?.object_key ?? "" };
}

async function visualOf(tx: Tx, itemId: string) {
  const [row] = await tx`
    select state::text as state, decided_by_account_id::text as decided_by, decided_at,
           byte_size, width, height, checksum
      from profiles.portfolio_items where id = ${itemId}`;
  return { ...row };
}

async function logoOf(tx: Tx, logoId: string) {
  const [row] = await tx`
    select state::text as state, byte_size, width, height
      from profiles.brand_logo_objects where id = ${logoId}`;
  return { ...row };
}

async function outboxSize(tx: Tx): Promise<number> {
  const [row] = await tx<{ n: number }[]>`
    select count(*)::int as n from leads.outbox_events`;
  return row?.n ?? -1;
}

describe("--fill-missing-images reaches the accounts that are not seeded, and only a missing object", () => {
  it("lists the visuals and logos of an unmarked account and of a marked one outside the domain, never of a seeded account", async () => {
    const result = await scenario(async (tx) => {
      const seeded = await approvedVisual(tx, SEEDED);
      const unmarked = await approvedVisual(tx, UNMARKED_INSIDE);
      const outside = await approvedVisual(tx, MARKED_OUTSIDE);
      const seededLogo = await activeLogo(tx, SEEDED);
      const unmarkedLogo = await activeLogo(tx, UNMARKED_INSIDE);
      const ids = [
        seeded.accountId,
        unmarked.accountId,
        outside.accountId,
        seededLogo.accountId,
        unmarkedLogo.accountId,
      ];
      const db = dbOn(tx, ids);
      return {
        visuals: (await db.listApprovedVisualsOutsideSeed()).map(
          (row) => row.accountId,
        ),
        logos: (await db.listActiveLogosOutsideSeed()).map(
          (row) => row.accountId,
        ),
        seeded,
        unmarked,
        outside,
        seededLogo,
        unmarkedLogo,
      };
    });
    expect(result.visuals).toHaveLength(2);
    expect(result.visuals).toContain(result.unmarked.accountId);
    expect(result.visuals).toContain(result.outside.accountId);
    expect(result.visuals).not.toContain(result.seeded.accountId);
    expect(result.logos).toEqual([result.unmarkedLogo.accountId]);
  });

  it("writes the missing visual and logo, keeps the visual approved with its decider and instant, queues nothing", async () => {
    const result = await scenario(async (tx) => {
      const visual = await approvedVisual(tx, UNMARKED_INSIDE);
      const logo = await activeLogo(tx, UNMARKED_INSIDE);
      const before = await visualOf(tx, visual.itemId);
      const outboxBefore = await outboxSize(tx);
      const { store, objects } = memoryStore();
      const tally = await fillMissingImages({
        pool,
        store,
        db: dbOn(tx, [visual.accountId, logo.accountId]),
      });
      return {
        tally,
        before,
        after: await visualOf(tx, visual.itemId),
        logoAfter: await logoOf(tx, logo.logoId),
        stored: [...objects.keys()].sort(),
        expected: [
          `brand-logo/${logo.objectKey}`,
          `portfolio/${visual.objectKey}`,
        ].sort(),
        outboxBefore,
        outboxAfter: await outboxSize(tx),
      };
    });
    expect(result.tally).toEqual({ written: 2, present: 0, failed: 0 });
    expect(result.stored).toEqual(result.expected);
    expect(result.after).toMatchObject({
      state: "approved",
      decided_by: agentA,
      decided_at: result.before.decided_at,
    });
    expect(result.after.checksum).not.toBe(result.before.checksum);
    expect(result.after.byte_size).not.toBe(20000);
    expect(result.logoAfter).toMatchObject({ state: "active", width: 512 });
    expect(result.logoAfter.byte_size).not.toBe(20000);
    expect(result.outboxAfter).toBe(result.outboxBefore);
  });

  it("leaves a present object and its row untouched, and a second run writes nothing", async () => {
    const result = await scenario(async (tx) => {
      const present = await approvedVisual(tx, UNMARKED_INSIDE);
      const missing = await approvedVisual(tx, UNMARKED_INSIDE);
      const ids = [present.accountId, missing.accountId];
      const before = await visualOf(tx, present.itemId);
      const { store, objects } = memoryStore();
      objects.set(`portfolio/${present.objectKey}`, new Uint8Array([1]));
      const first = await fillMissingImages({ pool, store, db: dbOn(tx, ids) });
      const second = await fillMissingImages({
        pool,
        store,
        db: dbOn(tx, ids),
      });
      return {
        first,
        second,
        before,
        after: await visualOf(tx, present.itemId),
      };
    });
    expect(result.first).toEqual({ written: 1, present: 1, failed: 0 });
    expect(result.second).toEqual({ written: 0, present: 2, failed: 0 });
    expect(result.after).toEqual(result.before);
  });

  it("writes nothing and changes no row in a dry run", async () => {
    const result = await scenario(async (tx) => {
      const visual = await approvedVisual(tx, UNMARKED_INSIDE);
      const before = await visualOf(tx, visual.itemId);
      const { store, objects } = memoryStore();
      const tally = await fillMissingImages({
        pool,
        store,
        db: dbOn(tx, [visual.accountId]),
        dryRun: true,
      });
      return {
        tally,
        before,
        after: await visualOf(tx, visual.itemId),
        written: objects.size,
      };
    });
    expect(result.tally).toEqual({ written: 1, present: 0, failed: 0 });
    expect(result.written).toBe(0);
    expect(result.after).toEqual(result.before);
  });
});
