// R2B fix-1 (R2B-T7; docs/mvp/archives/jalons/r2b/annexe.md § Revue, R2BS-1, R2BT-1): the database half of
// `db:staging-fake-profiles --reupload-images` against the REAL triggers (T9.10,
// portfolio_items_rereview_changed, 0242), as the migration role runs it on staging. Two bounds:
// an account is a seeded one only with the marker AND an address of the seed domain (the marker
// alone is posed by any sign-up through ?utm_source=). The fixtures are new accounts (the marker
// is written once) in a ROLLED-BACK transaction of the migration role, where `begin` of the
// script becomes a savepoint: nothing is left in the shared stack, no message is ever sent.
import { accountIdOf, inRolledBackTransaction } from "@influx/test-kit/db";
import { createHash, randomInt, randomUUID } from "node:crypto";
import type postgres from "postgres";
import { beforeAll, describe, expect, it } from "vitest";
import {
  createPostgresReuploadDatabase,
  type ReuploadDatabase,
} from "../scripts/seed-staging-fake-profiles.ts";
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

/** The script's database over `tx`: its own transactions become savepoints of it. */
function reuploadOn(tx: Tx): ReuploadDatabase {
  const nested = new Proxy(tx, {
    get: (target, property, receiver) =>
      property === "begin"
        ? (work: (inner: Tx) => Promise<unknown>) => target.savepoint(work)
        : (Reflect.get(target, property, receiver) as unknown),
  });
  return createPostgresReuploadDatabase(nested as unknown as postgres.Sql);
}

function scenario<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return inRolledBackTransaction(sharedMigrationRole(), fn);
}

type Owner = { marker: string | null; domain: string };

const SEEDED: Owner = { marker: MARKER, domain: "cadaero.ovh" };
/** A member who signed up with ?utm_source=seed-fake-profiles. */
const MARKED_OUTSIDE: Owner = { marker: MARKER, domain: "example.test" };
const UNMARKED_INSIDE: Owner = { marker: null, domain: "cadaero.ovh" };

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
    values (${id}, ${randomUUID()}, ${`r2b-t7-${id}@${owner.domain}`}, now(), 'FR', 'fr', true,
            now(), ${role === "creator" ? "individual" : "business"}::identity.declared_status,
            ${owner.marker})`;
  await tx`
    insert into identity.account_roles (account_id, role)
    values (${id}, ${role}::identity.account_role)`;
  return id;
}

/** A visual stored two days ago and approved one day ago, by the real life of the table. */
async function approvedVisual(
  tx: Tx,
  owner: Owner,
): Promise<{ accountId: string; itemId: string }> {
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
  return { accountId, itemId };
}

async function activeLogo(
  tx: Tx,
  owner: Owner,
): Promise<{ accountId: string; logoId: string }> {
  const accountId = await account(tx, owner, "advertiser");
  await tx`
    insert into profiles.advertiser_profiles (account_id, legal_name)
    values (${accountId}, 'R2B fixture brand')`;
  const logoId = randomUUID();
  await tx`
    insert into profiles.brand_logo_objects
      (id, account_id, state, received_bytes, byte_size, width, height, activated_at)
    values (${logoId}, ${accountId}, 'active', 40000, 20000, 512, 512, now())`;
  return { accountId, logoId };
}

async function visualOf(tx: Tx, itemId: string) {
  const [row] = await tx`
    select state::text as state, decided_by_account_id::text as decided_by, decided_at,
           display_order, byte_size, width, height, checksum, internal_comment,
           claimed_by_account_id::text as claimed_by, claimed_at, claim_expires_at,
           retention_due_at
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

const REBUILT = {
  byteSize: 30000,
  width: 900,
  height: 1200,
  checksum: sha("re-rendered"),
};
const REBUILT_LOGO = { byteSize: 12345, width: 500, height: 500 };

beforeAll(async () => {
  await testDataSet();
});

describe("R2B-T7: --reupload-images reaches the seeded accounts alone (R2BS-1)", () => {
  it("lists the visuals and logos of a marked account of the seed domain, never of a marked account outside it", async () => {
    const result = await scenario(async (tx) => {
      const seededVisual = await approvedVisual(tx, SEEDED);
      const outsideVisual = await approvedVisual(tx, MARKED_OUTSIDE);
      const unmarkedVisual = await approvedVisual(tx, UNMARKED_INSIDE);
      const seededLogo = await activeLogo(tx, SEEDED);
      const outsideLogo = await activeLogo(tx, MARKED_OUTSIDE);
      const db = reuploadOn(tx);
      const items = (await db.listApprovedPortfolioItems()).map(
        (r) => r.itemId,
      );
      const logos = (await db.listActiveBrandLogos()).map((r) => r.logoId);
      return {
        items,
        logos,
        seededVisual,
        outsideVisual,
        unmarkedVisual,
        seededLogo,
        outsideLogo,
      };
    });
    expect(result.items).toContain(result.seededVisual.itemId);
    expect(result.items).not.toContain(result.outsideVisual.itemId);
    expect(result.items).not.toContain(result.unmarkedVisual.itemId);
    expect(result.logos).toContain(result.seededLogo.logoId);
    expect(result.logos).not.toContain(result.outsideLogo.logoId);
  });

  it("modifies nothing of a marked account outside the domain, nor of an unmarked one: the write is rolled back", async () => {
    const result = await scenario(async (tx) => {
      const db = reuploadOn(tx);
      const attempts: {
        refusal: string;
        before: unknown;
        after: unknown;
      }[] = [];
      const refusalOf = (work: Promise<void>) =>
        work.then(
          () => "accepted",
          (error: unknown) =>
            error instanceof Error ? error.message : String(error),
        );
      for (const owner of [MARKED_OUTSIDE, UNMARKED_INSIDE]) {
        const { itemId } = await approvedVisual(tx, owner);
        const before = await visualOf(tx, itemId);
        const refusal = await refusalOf(
          db.updatePortfolioItemMetadata(itemId, REBUILT),
        );
        attempts.push({ refusal, before, after: await visualOf(tx, itemId) });
        const { logoId } = await activeLogo(tx, owner);
        const logoBefore = await logoOf(tx, logoId);
        const logoRefusal = await refusalOf(
          db.updateBrandLogoMetadata(logoId, REBUILT_LOGO),
        );
        attempts.push({
          refusal: logoRefusal,
          before: logoBefore,
          after: await logoOf(tx, logoId),
        });
      }
      return attempts;
    });
    expect(result).toHaveLength(4);
    for (const attempt of result) {
      expect(attempt.refusal).toBe(
        "no seeded row to update during --reupload-images (rolled back)",
      );
      expect(attempt.after).toEqual(attempt.before);
    }
  });

  it("updates the logo of a seeded brand", async () => {
    const logo = await scenario(async (tx) => {
      const { logoId } = await activeLogo(tx, SEEDED);
      await reuploadOn(tx).updateBrandLogoMetadata(logoId, REBUILT_LOGO);
      return logoOf(tx, logoId);
    });
    expect(logo).toEqual({
      state: "active",
      byte_size: 12345,
      width: 500,
      height: 500,
    });
  });
});

describe("R2B-T7: T9.10 against the real trigger, the approved decision restored (R2BT-1)", () => {
  it("keeps an approved visual approved with its decider and instant under its new checksum, queues nothing, and loses comment, claim and purge date", async () => {
    const result = await scenario(async (tx) => {
      const { itemId } = await approvedVisual(tx, SEEDED);
      await tx`
        update profiles.portfolio_items
           set internal_comment = 'R2B fixture comment', claimed_by_account_id = ${agentA},
               claimed_at = now(), claim_expires_at = now() + interval '1 hour',
               retention_due_at = now() + interval '30 days'
         where id = ${itemId}`;
      const before = await visualOf(tx, itemId);
      const outboxBefore = await outboxSize(tx);
      await reuploadOn(tx).updatePortfolioItemMetadata(itemId, REBUILT);
      return {
        before,
        after: await visualOf(tx, itemId),
        outboxBefore,
        outboxAfter: await outboxSize(tx),
      };
    });
    expect(result.before).toMatchObject({
      state: "approved",
      decided_by: agentA,
      internal_comment: "R2B fixture comment",
      claimed_by: agentA,
    });
    expect(result.before.claimed_at).not.toBeNull();
    expect(result.before.retention_due_at).not.toBeNull();
    expect(result.after).toMatchObject({
      state: "approved",
      decided_by: agentA,
      decided_at: result.before.decided_at,
      display_order: 1,
      byte_size: REBUILT.byteSize,
      width: REBUILT.width,
      height: REBUILT.height,
      checksum: REBUILT.checksum,
      // Accepted loss: rereview_changed_portfolio_item() empties these on a changed checksum and
      // the script restores the decision only (state, decider, instant). No staging data of the
      // seed carries them; they are not rebuilt.
      internal_comment: null,
      claimed_by: null,
      claimed_at: null,
      claim_expires_at: null,
      retention_due_at: null,
    });
    expect(result.outboxAfter).toBe(result.outboxBefore);
  });
});
