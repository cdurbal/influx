// The rules of the photos of a campaign that are not apps/api's (docs/mvp/09 RG45; D99; jalons/rug, fix-11), pure:
// which message a failed deposit or removal calls for, what the browser stops before sending, and the places the
// brand reads (the order of deposit, no reordering). Whether a photo is stored, whether the campaign is still
// written or whether three places are taken is the API's and the base's: nothing of it is decided here. Unit-tested
// (tests/campaign-photos-view.test.ts). Nothing here carries a name of file, an amount, a rate or a price (D48, D78).
import {
  CAMPAIGN_PHOTO_CONFLICT_ISSUES,
  CAMPAIGN_PHOTO_MAX_UPLOAD_BYTES,
  CAMPAIGN_PHOTO_UPLOAD_REJECTIONS,
  type CampaignPhoto,
  type CampaignPhotoConflictIssue,
  type CampaignPhotoUploadRejection,
} from "@influx/contracts/campaign";

/**
 * Why a deposit or a removal did not give what was asked, as the key of its message (`campaign.photos.errors.<key>`):
 * the six typed reasons of the API for a file, a file the browser saw empty or too big before sending, the daily quota
 * shared with the visuals, the conflicts of a 409 (the closed list of `CAMPAIGN_PHOTO_CONFLICT_ISSUES`), or the service
 * that did not answer.
 */
export type CampaignPhotoFailure =
  | CampaignPhotoUploadRejection
  | "tooLarge"
  | "quota"
  | CampaignPhotoConflictIssue
  | "conflict"
  | "unavailable";

/** Only a file the relay would refuse is stopped here (nothing to read, over 8 MiB); the rest is the API's. */
export function campaignPhotoFileProblem(
  sizeInBytes: number,
): "empty" | "tooLarge" | null {
  if (sizeInBytes === 0) {
    return "empty";
  }
  return sizeInBytes > CAMPAIGN_PHOTO_MAX_UPLOAD_BYTES ? "tooLarge" : null;
}

function isUploadRejection(
  issue: string | undefined,
): issue is CampaignPhotoUploadRejection {
  return (CAMPAIGN_PHOTO_UPLOAD_REJECTIONS as readonly string[]).includes(
    issue ?? "",
  );
}

function isConflictIssue(
  issue: string | undefined,
): issue is CampaignPhotoConflictIssue {
  return (CAMPAIGN_PHOTO_CONFLICT_ISSUES as readonly string[]).includes(
    issue ?? "",
  );
}

/**
 * The failure an answer of the relay stands for. `image_rejected` names its reason (path `photos`), a 409 its issue, the
 * quota and the size their own code; anything else is the service not answering, which is the only case that leaves
 * the same file worth sending again.
 */
export function campaignPhotoFailureOf(failure: {
  code?: string;
  issues?: readonly string[];
}): CampaignPhotoFailure {
  const first = failure.issues?.[0];
  switch (failure.code) {
    case "image_rejected":
      return isUploadRejection(first) ? first : "undecodable";
    case "payload_too_large":
      return "tooLarge";
    case "upload_quota_exceeded":
      return "quota";
    case "conflict":
      return isConflictIssue(first) ? first : "conflict";
    default:
      return "unavailable";
  }
}

/** The photos in their places, 1 first (the order of deposit, D99: no reordering). */
export function photosInOrderOf(
  photos: readonly CampaignPhoto[],
): CampaignPhoto[] {
  return [...photos].sort((first, second) => first.position - second.position);
}

/** The key of a list of photos, to tell when the campaign says another list than the one held. */
export function photosKeyOf(photos: readonly CampaignPhoto[]): string {
  return photosInOrderOf(photos)
    .map((photo) => `${photo.position}:${photo.id}`)
    .join(" ");
}

/** The id of the thumbnail to focus once a photo is removed: the one now at its place, else the one before, else none. */
export function focusAfterRemovalOf(
  before: readonly string[],
  after: readonly string[],
  removed: string,
): string | null {
  const index = before.indexOf(removed);
  return after[Math.min(index, after.length - 1)] ?? null;
}
