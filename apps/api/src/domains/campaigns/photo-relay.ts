// The bytes of a photo of a campaign relayed to a reader who is not its brand (D99 (b), (c); 0341;
// jalons/rug/fix-9.md): a creator under a visible campaign, an agent of the review. The door of the base
// chose the photo and handed over its key; this reads the object from the bucket of the visuals by that
// key, after the COMMIT, and relays it as JSON like a visual (type, sides, base64 bounded): never the
// key, an address of Storage or a token (T9.2). A failure of Storage is a 503; a row without its object
// (purged meanwhile) is null, the route answers its 404, and a person looks (D60: one error line, never
// an account, a campaign nor a key).
import type { CampaignPhotoImageResponse } from "@influx/contracts/campaign";
import type { ObjectStore } from "../../platform/storage.ts";
import { ApiError } from "../../platform/errors.ts";
import { portfolioImageOf } from "../profiles/creator/portfolio.ts";
import { CAMPAIGN_PHOTOS_BUCKET } from "./photos.ts";

export type CampaignPhotoRelayLogger = {
  error(object: object, message: string): void;
};

/** The key and sides a door of 0341 handed over. */
export type CampaignPhotoKey = {
  objectKey: string;
  width: number;
  height: number;
};

/** The photo relayed, or null when its object is gone; `event` names the log lines (D60). */
export async function relayCampaignPhoto(
  store: ObjectStore,
  log: CampaignPhotoRelayLogger,
  photo: CampaignPhotoKey,
  event: string,
): Promise<CampaignPhotoImageResponse | null> {
  const read = await store.read(CAMPAIGN_PHOTOS_BUCKET, photo.objectKey);
  if (!read.ok) {
    log.error(
      { reason: read.reason, status: read.status, errorCode: read.errorCode },
      `${event}.read_failed`,
    );
    throw new ApiError("service_unavailable");
  }
  if (read.value === null) {
    log.error({}, `${event}.object_missing`);
    return null;
  }
  return portfolioImageOf(read.value, photo);
}
