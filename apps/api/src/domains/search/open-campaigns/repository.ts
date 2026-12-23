// SQL of the creator's read of the open campaigns (0314; jalons/l3d/modele.md §1, §7). Every statement
// runs in the member's transaction, as influx_creator, which holds NOTHING on `campaigns` nor on
// `profiles.advertiser_*` (TM5.6): it calls the three doors of the schema `search` and reads what
// they return, never a table. The doors check the caller (42501 `forbidden`), the visibility, the
// bucket of the account and write the journal line of every outcome (RG22, CA18): the answer is the
// door's, committed with its line, and apps/api refuses AFTER the COMMIT (modele §7).
import { sql } from "drizzle-orm";
import type { Transaction } from "../../../db/index.ts";

const ISO_UTC = 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"';

/**
 * search.read_open_campaigns(sort, page, filters) (0425, D129 (3)): the JSON answer of the door, as it is.
 * `filters` holds the criteria present alone (doorFiltersOf); the door refuses an unknown code 22023 with
 * the criterion as DETAIL, before anything is journaled.
 */
export async function callOpenCampaignsDoor(
  tx: Transaction,
  sort: string,
  page: number,
  filters: Readonly<Record<string, unknown>>,
): Promise<unknown> {
  const rows = await tx.execute<{ answer: unknown }>(
    sql`select search.read_open_campaigns(${sort}::text, ${page}::integer, ${JSON.stringify(filters)}::jsonb) as answer`,
  );
  return rows[0]?.answer ?? null;
}

/** search.read_open_campaign(id): the JSON answer of the door, as it is. */
export async function callOpenCampaignDoor(
  tx: Transaction,
  campaignId: string,
): Promise<unknown> {
  const rows = await tx.execute<{ answer: unknown }>(
    sql`select search.read_open_campaign(${campaignId}::uuid) as answer`,
  );
  return rows[0]?.answer ?? null;
}

/**
 * search.read_open_campaigns_of_brand(id) (0337, RUD-07, S-3): the JSON answer of the door of the brand
 * page, as it is; every outcome is returned with its line, committed with the answer.
 */
export async function callOpenCampaignsOfBrandDoor(
  tx: Transaction,
  campaignId: string,
): Promise<unknown> {
  const rows = await tx.execute<{ answer: unknown }>(
    sql`select search.read_open_campaigns_of_brand(${campaignId}::uuid) as answer`,
  );
  return rows[0]?.answer ?? null;
}

/**
 * The topics still active of `reference.topics` (0201: readable by the creator), the guard of the
 * compared facts (modele-matching.md §2 rule 2): a retired code states no fact.
 */
export async function readActiveTopicCodes(
  tx: Transaction,
): Promise<ReadonlySet<string>> {
  const rows = await tx.execute<{ code: string }>(
    sql`select code::text as code from reference.topics where retired_at is null`,
  );
  return new Set(rows.map((row) => row.code));
}

/** The row of search.read_open_campaign_brand_logo(id): the key never leaves this process. */
export type OpenCampaignLogoRow = {
  visible: boolean;
  objectKey: string | null;
  width: number | null;
  height: number | null;
  activatedAt: string | null;
};

export async function callOpenCampaignLogoDoor(
  tx: Transaction,
  campaignId: string,
): Promise<OpenCampaignLogoRow> {
  const rows = await tx.execute<{
    visible: boolean;
    object_key: string | null;
    width: number | null;
    height: number | null;
    activated_at: string | null;
  }>(
    sql`select l.visible, l.object_key, l.width, l.height,
               to_char(l.activated_at at time zone 'UTC', ${ISO_UTC}) as activated_at
          from search.read_open_campaign_brand_logo(${campaignId}::uuid) l`,
  );
  const row = rows[0];
  if (row === undefined) {
    // the door returns one row in every case: none is a fault of the base, not an invisible campaign
    throw new Error("search.read_open_campaign_brand_logo returned no row");
  }
  return {
    visible: row.visible === true,
    objectKey: row.object_key,
    width: row.width === null ? null : Number(row.width),
    height: row.height === null ? null : Number(row.height),
    activatedAt: row.activated_at,
  };
}

/** The row of search.read_open_campaign_photo(id, photo) (0341): the key never leaves this process. */
export type OpenCampaignPhotoRow =
  | { visible: false }
  | { visible: true; objectKey: string; width: number; height: number };

export async function callOpenCampaignPhotoDoor(
  tx: Transaction,
  campaignId: string,
  photoId: string,
): Promise<OpenCampaignPhotoRow> {
  const rows = await tx.execute<{
    visible: boolean;
    object_key: string | null;
    width: number | null;
    height: number | null;
  }>(
    sql`select p.visible, p.object_key, p.width, p.height
          from search.read_open_campaign_photo(${campaignId}::uuid, ${photoId}::uuid) p`,
  );
  const row = rows[0];
  if (row === undefined) {
    // the door returns one row in every case: none is a fault of the base, not an invisible photo
    throw new Error("search.read_open_campaign_photo returned no row");
  }
  if (
    row.visible !== true ||
    row.object_key === null ||
    row.width === null ||
    row.height === null
  ) {
    return { visible: false };
  }
  return {
    visible: true,
    objectKey: row.object_key,
    width: Number(row.width),
    height: Number(row.height),
  };
}
