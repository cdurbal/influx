// `--fill-missing-images` of scripts/seed-staging-fake-profiles.ts: gives a replacement image to the
// approved portfolio visuals and active brand logos whose object is ABSENT from R2, on accounts
// that are NOT seeded (the founder's own test accounts, which lost their images in the move from
// Supabase Storage to R2). The seeded accounts are the job of `--reupload-images`; the two sets are
// disjoint by construction (a seeded account = the marker AND an address of the seed domain).
//
// Only a missing object is written, at the object key the row already holds, with
// `If-None-Match: "*"` (a 412 means the object appeared meanwhile: skipped, row untouched). The row
// is then aligned on the written object (size, dimensions, checksum). Changing the checksum of an
// approved visual fires T9.10 (portfolio_items_rereview_changed), which sends it back to `pending`
// and empties its comment, claim and retention date: the approved decision (state, decider,
// instant) is restored in the same transaction, the rest is an accepted loss. A transaction that
// would queue an outbox event, or that cannot restore the decision, is rolled back: nothing is ever
// sent to Brevo or Apollo. A withdrawn visual is not shown anywhere and is left alone.
//
// The images are the seed's own: visuals cropped from the CC0 photo pool (topic of the creator's
// public profile, `travel` without one), logos drawn from a geometric mark. Both are drawn from a
// seed derived from the account address, so a re-run draws the same image for the same account.
import { createHash } from "node:crypto";
// eslint-disable-next-line no-restricted-imports -- an operator script, as script-guards.ts
import type postgres from "postgres";
import type { ObjectStore } from "../../src/platform/storage.ts";
import {
  choosePhotos,
  renderLogo,
  renderPortfolioImage,
  type PhotoPool,
  type RenderedImage,
} from "./images.ts";
import { createRng } from "./random.ts";

const MARKER = "seed-fake-profiles";
const SEED_EMAIL_PATTERN = "%@cadaero.ovh";
const NO_ROW = "no row to update during --fill-missing-images (rolled back)";

type Tx = postgres.TransactionSql;

export type MissingVisualRow = {
  accountId: string;
  email: string;
  itemId: string;
  objectKey: string;
  displayOrder: number | null;
  primaryTopic: string | null;
};

export type MissingLogoRow = {
  accountId: string;
  email: string;
  logoId: string;
  objectKey: string;
};

export type FillMissingDatabase = {
  listApprovedVisualsOutsideSeed(): Promise<MissingVisualRow[]>;
  listActiveLogosOutsideSeed(): Promise<MissingLogoRow[]>;
  updateVisualMetadata(
    itemId: string,
    image: Pick<RenderedImage, "byteSize" | "width" | "height" | "checksum">,
  ): Promise<void>;
  updateLogoMetadata(
    logoId: string,
    image: Pick<RenderedImage, "byteSize" | "width" | "height">,
  ): Promise<void>;
};

export type FillMissingOptions = {
  pool: PhotoPool;
  store: ObjectStore;
  db: FillMissingDatabase;
  dryRun?: boolean;
};

export type FillMissingResult = {
  /** Images written (in a dry run: images that would be written). */
  written: number;
  /** Objects already in R2 (not missing), or that appeared during the run (412). */
  present: number;
  failed: number;
};

function seedForEmail(email: string): number {
  return createHash("sha256").update(email).digest().readUInt32BE(0) || 1;
}

function groupByAccount<T extends { accountId: string }>(
  rows: readonly T[],
): T[][] {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    groups.set(row.accountId, [...(groups.get(row.accountId) ?? []), row]);
  }
  return [...groups.values()];
}

function report(kind: string, status: number | string | undefined): void {
  process.stderr.write(
    `fill-missing failed (${kind}): ${status ?? "unknown"}\n`,
  );
}

export async function fillMissingImages(
  options: FillMissingOptions,
): Promise<FillMissingResult> {
  const dryRun = options.dryRun === true;
  const tally: FillMissingResult = { written: 0, present: 0, failed: 0 };

  const visuals = await options.db.listApprovedVisualsOutsideSeed();
  for (const group of groupByAccount(visuals)) {
    const missing: MissingVisualRow[] = [];
    for (const row of group) {
      const found = await options.store.read("portfolio", row.objectKey);
      if (!found.ok) {
        tally.failed += 1;
        report("portfolio read", found.status ?? found.reason);
      } else if (found.value === null) {
        missing.push(row);
      } else {
        tally.present += 1;
      }
    }
    if (missing.length === 0) {
      continue;
    }
    const email = missing[0]?.email ?? "";
    const topic = missing[0]?.primaryTopic ?? "travel";
    const rng = createRng(seedForEmail(email));
    const files = choosePhotos(
      options.pool,
      missing.map(() => topic),
      rng,
    );
    for (const [index, row] of missing.entries()) {
      const file = files[index];
      if (file === undefined) {
        throw new Error("choosePhotos returned fewer photos than visuals");
      }
      const image = await renderPortfolioImage(file, rng);
      if (dryRun) {
        tally.written += 1;
        continue;
      }
      const outcome = await options.store.write(
        "portfolio",
        row.objectKey,
        image.buffer,
        "image/webp",
      );
      if (outcome.ok) {
        await options.db.updateVisualMetadata(row.itemId, image);
        tally.written += 1;
      } else if (outcome.reason === "rejected" && outcome.status === 412) {
        tally.present += 1;
      } else {
        tally.failed += 1;
        report("portfolio write", outcome.status ?? outcome.reason);
      }
    }
  }

  for (const row of await options.db.listActiveLogosOutsideSeed()) {
    const found = await options.store.read("brand-logo", row.objectKey);
    if (!found.ok) {
      tally.failed += 1;
      report("brand-logo read", found.status ?? found.reason);
      continue;
    }
    if (found.value !== null) {
      tally.present += 1;
      continue;
    }
    const seed = seedForEmail(row.email);
    const logo = await renderLogo(seed, createRng(seed));
    if (dryRun) {
      tally.written += 1;
      continue;
    }
    const outcome = await options.store.write(
      "brand-logo",
      row.objectKey,
      logo.buffer,
      "image/webp",
    );
    if (outcome.ok) {
      await options.db.updateLogoMetadata(row.logoId, logo);
      tally.written += 1;
    } else if (outcome.reason === "rejected" && outcome.status === 412) {
      tally.present += 1;
    } else {
      tally.failed += 1;
      report("brand-logo write", outcome.status ?? outcome.reason);
    }
  }
  return tally;
}

async function outboxCount(tx: Tx): Promise<number> {
  const [row] = await tx<
    { n: number }[]
  >`select count(*)::int as n from leads.outbox_events`;
  return row?.n ?? 0;
}

export function createPostgresFillMissingDatabase(
  sql: postgres.Sql,
): FillMissingDatabase {
  return {
    async listApprovedVisualsOutsideSeed() {
      const rows = await sql<
        {
          account_id: string;
          email: string;
          item_id: string;
          object_key: string;
          display_order: number | null;
          primary_topic: string | null;
        }[]
      >`
        select a.id::text as account_id,
               a.email,
               p.id::text as item_id,
               p.object_key,
               p.display_order,
               cp.primary_topic_code as primary_topic
          from identity.accounts a
          join profiles.portfolio_items p on p.account_id = a.id
          left join profiles.creator_public_profiles cp on cp.account_id = a.id
         where p.state = 'approved'
           and p.purged_at is null
           and not (a.signup_utm_source is not distinct from ${MARKER}
                    and a.email like ${SEED_EMAIL_PATTERN})
         order by a.created_at asc, a.email asc, p.display_order asc nulls last, p.id asc`;
      return rows.map((row) => ({
        accountId: row.account_id,
        email: row.email,
        itemId: row.item_id,
        objectKey: row.object_key,
        displayOrder: row.display_order,
        primaryTopic: row.primary_topic,
      }));
    },

    async listActiveLogosOutsideSeed() {
      const rows = await sql<
        {
          account_id: string;
          email: string;
          logo_id: string;
          object_key: string;
        }[]
      >`
        select a.id::text as account_id,
               a.email,
               l.id::text as logo_id,
               l.object_key
          from identity.accounts a
          join profiles.brand_logo_objects l on l.account_id = a.id
         where l.state = 'active'
           and not (a.signup_utm_source is not distinct from ${MARKER}
                    and a.email like ${SEED_EMAIL_PATTERN})
         order by a.created_at asc, a.email asc, l.id asc`;
      return rows.map((row) => ({
        accountId: row.account_id,
        email: row.email,
        logoId: row.logo_id,
        objectKey: row.object_key,
      }));
    },

    async updateVisualMetadata(itemId, image) {
      await sql.begin(async (tx) => {
        const outboxBefore = await outboxCount(tx);
        const [previous] = await tx<
          {
            state: string;
            decided_by_account_id: string | null;
            decided_at: Date | null;
          }[]
        >`
          select state::text, decided_by_account_id::text, decided_at
            from profiles.portfolio_items
           where id = ${itemId} and state = 'approved'
             for update`;
        if (previous === undefined) {
          throw new Error(NO_ROW);
        }
        await tx`
          update profiles.portfolio_items
             set byte_size = ${image.byteSize},
                 width = ${image.width},
                 height = ${image.height},
                 checksum = ${image.checksum}
           where id = ${itemId}`;
        // T9.10 sent it back to pending: restore the decision, not the checksum
        await tx`
          update profiles.portfolio_items
             set state = 'approved',
                 decided_by_account_id = ${previous.decided_by_account_id},
                 decided_at = ${previous.decided_at}
           where id = ${itemId} and state = 'pending'`;
        const [after] = await tx<
          { state: string }[]
        >`select state::text from profiles.portfolio_items where id = ${itemId}`;
        if (after?.state !== "approved") {
          throw new Error(
            "the approved decision could not be restored (rolled back)",
          );
        }
        if ((await outboxCount(tx)) !== outboxBefore) {
          throw new Error(
            "the outbox grew: nothing may be queued during --fill-missing-images (rolled back)",
          );
        }
      });
    },

    async updateLogoMetadata(logoId, image) {
      await sql.begin(async (tx) => {
        const outboxBefore = await outboxCount(tx);
        const updated = await tx`
          update profiles.brand_logo_objects
             set byte_size = ${image.byteSize},
                 width = ${image.width},
                 height = ${image.height}
           where id = ${logoId} and state = 'active'
          returning id`;
        if (updated.length === 0) {
          throw new Error(NO_ROW);
        }
        if ((await outboxCount(tx)) !== outboxBefore) {
          throw new Error(
            "the outbox grew: nothing may be queued during --fill-missing-images (rolled back)",
          );
        }
      });
    },
  };
}
