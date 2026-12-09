// SQL of the photos of a campaign of the member's own account (D99, 09 RG45; 0340; jalons/rug/fix-7.md,
// fix-8.md). Every statement runs in the member's transaction, as influx_advertiser: the account is the
// one of the transaction context, never a parameter. The writes go through the five doors of 0340 only
// (owned by influx_campaign_definer); the reads are bound to the brand's own photos of a campaign it
// reads by the policy of 0340 §4 (a withdrawn campaign is unknown). The key of an object is generated
// by the base and read here only to reach Storage: it never leaves apps/api (T9.2, T9.9).
import { sql } from "drizzle-orm";
import type { Transaction } from "../../../db/index.ts";
import type { StoredCampaignPhoto } from "../repository.ts";

/** A photo being deposited: its row and the key of its object, both the base's (T9.9). */
export type CampaignPhotoUploadRef = { photoId: string; objectKey: string };

/** (b) the campaign locked, the place, the quotas of the bucket portfolio and the row (0340). */
export async function beginCampaignPhotoUpload(
  tx: Transaction,
  campaignId: string,
  receivedBytes: number,
): Promise<CampaignPhotoUploadRef> {
  const rows = await tx.execute<{ photo_id: string; object_key: string }>(
    sql`select photo_id::text as photo_id, object_key
          from campaigns.begin_campaign_photo_upload(${campaignId}::uuid, ${receivedBytes}::integer)`,
  );
  const row = rows[0];
  if (row === undefined) {
    throw new Error("begin_campaign_photo_upload returned no row");
  }
  return { photoId: row.photo_id, objectKey: row.object_key };
}

/** (c) the bytes refused: the uploading row forgotten (0340). */
export async function discardCampaignPhotoUpload(
  tx: Transaction,
  photoId: string,
): Promise<void> {
  await tx.execute(
    sql`select campaigns.discard_campaign_photo_upload(${photoId}::uuid)`,
  );
}

/** (d) the write failed, or the storage refused: the uploading row to purging (0340). */
export async function failCampaignPhotoUpload(
  tx: Transaction,
  photoId: string,
): Promise<void> {
  await tx.execute(
    sql`select campaigns.fail_campaign_photo_upload(${photoId}::uuid)`,
  );
}

/** (e) the object stored: the photo in the next place, its register line (0340 store_campaign_photo). */
export async function storeCampaignPhoto(
  tx: Transaction,
  photoId: string,
  output: {
    byteSize: number;
    width: number;
    height: number;
    checksumHex: string;
  },
): Promise<void> {
  await tx.execute(
    sql`select * from campaigns.store_campaign_photo(
          ${photoId}::uuid, ${output.byteSize}::integer, ${output.width}::integer,
          ${output.height}::integer, ${output.checksumHex}::text)`,
  );
}

/** A stored photo withdrawn by its brand, the places after it compacted (0340); false when not stored. */
export async function removeOwnCampaignPhoto(
  tx: Transaction,
  photoId: string,
): Promise<boolean> {
  const rows = await tx.execute<{ removed: boolean }>(
    sql`select campaigns.remove_own_campaign_photo(${photoId}::uuid) as removed`,
  );
  return rows[0]?.removed === true;
}

/** The stored photos of one of its campaigns, in their places; none for a campaign it does not read. */
export async function readOwnCampaignPhotos(
  tx: Transaction,
  campaignId: string,
): Promise<StoredCampaignPhoto[]> {
  const rows = await tx.execute<{ id: string; position: number }>(sql`
    select p.id::text as id, p.position
      from campaigns.campaign_photos p
     where p.campaign_id = ${campaignId}::uuid
       and p.state = 'stored'
     order by p.position`);
  return rows.map((row) => ({ id: row.id, position: row.position }));
}

/** True when the photo is one of this campaign's, in any state (the path names both). */
export async function isPhotoOfOwnCampaign(
  tx: Transaction,
  campaignId: string,
  photoId: string,
): Promise<boolean> {
  const rows = await tx.execute<{ found: number }>(sql`
    select 1 as found
      from campaigns.campaign_photos p
     where p.id = ${photoId}::uuid
       and p.campaign_id = ${campaignId}::uuid`);
  return rows.length > 0;
}

/** True when the campaign is one the session reads (its own, not withdrawn). */
export async function isOwnCampaign(
  tx: Transaction,
  campaignId: string,
): Promise<boolean> {
  const rows = await tx.execute<{ found: number }>(sql`
    select 1 as found
      from campaigns.campaigns c
     where c.id = ${campaignId}::uuid
       and c.advertiser_account_id = (select influx.current_account_id())`);
  return rows.length > 0;
}

/** What the read of a stored photo needs; null when unknown, another's, not stored or of another campaign. */
export async function readOwnCampaignPhotoObject(
  tx: Transaction,
  campaignId: string,
  photoId: string,
): Promise<{ objectKey: string; width: number; height: number } | null> {
  const rows = await tx.execute<{
    object_key: string;
    width: number;
    height: number;
  }>(sql`
    select p.object_key, p.width, p.height
      from campaigns.campaign_photos p
     where p.id = ${photoId}::uuid
       and p.campaign_id = ${campaignId}::uuid
       and p.state = 'stored'`);
  const row = rows[0];
  return row === undefined
    ? null
    : { objectKey: row.object_key, width: row.width, height: row.height };
}
