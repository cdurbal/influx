// The photos of a campaign of the member's own account: deposit, removal, read (D99, founder 2026-12-08:
// « Photos : jusqu'à 3, facultatives, même stockage (R2) et même contrôle que les visuels des
// créateurs »; 09 RG45; 0340; jalons/rug/fix-8.md). The model of a visual of the portfolio
// (profiles/creator/portfolio.ts), the row written BEFORE the object:
//   (a) an advertiser of the session, terms accepted; anything else the answer of a route that does
//       not exist (T14), as another brand's, an unknown or a withdrawn campaign (42501);
//   (b) one transaction: a slot of re-encoding taken (503 when both are, shared with the logo, the
//       pieces and the visuals), the campaign locked, a place checked (409 campaign_photos_full), the
//       quotas of the bucket portfolio consumed (429 upload_quota_exceeded, Retry-After until UTC
//       midnight, shared with the visuals) and the row uploading; a campaign neither draft nor refused
//       is frozen (409 campaign_not_editable, the freeze of 0303);
//   (c) the bytes checked and re-encoded in memory by the chain of a visual (platform/images.ts
//       reencodePortfolio(): the same pixels, no metadata); refused = row deleted, 422 image_rejected
//       with its typed reason;
//   (d) the WebP written to the bucket portfolio under the key the base generated, campaign/<id>.webp
//       (D99 (d), T9.9); failed = row purging, 503;
//   (e) one transaction: the photo stored in the next place, its register line written by the base; a
//       row taken by the purge meanwhile (over 15 minutes): 503; a campaign frozen or withdrawn
//       meanwhile: 409 or 404, the row purging, the object removed at best.
// A removed photo is never purged at once: withdrawn, its object kept as a visual's by the base. The
// read relays the object as JSON, its bytes in base64: no URL, no address of Storage, no key (T9.2);
// the owner's read is not journalised. One log line per gesture: outcome, sizes, duration; never an
// account, a campaign, a key nor a name of file (D60; no name of file and no declared type is read at
// all, T9.9: the body is the raw bytes).
import {
  campaignPhotoRemovalResponseSchema,
  campaignPhotoUploadResponseSchema,
  type CampaignPhotoConflictIssue,
  type CampaignPhotoImageResponse,
  type CampaignPhotoRemovalResponse,
  type CampaignPhotoUploadResponse,
} from "@influx/contracts/campaign";
import { createHash } from "node:crypto";
import type { Transaction } from "../../db/index.ts";
import { sqlDetailOf, sqlStateOf } from "../../db/sql-state.ts";
import {
  ApiError,
  RequestValidationError,
  RetryLaterError,
} from "../../platform/errors.ts";
import { reencodePortfolio, type ImageSlots } from "../../platform/images.ts";
import type { ObjectStore } from "../../platform/storage.ts";
import {
  IMAGE_BUSY_RETRY_AFTER_SECONDS,
  secondsUntilNextUtcMidnight,
  type InMemberTransaction,
} from "../profiles/brand-logo.ts";
import {
  PORTFOLIO_BUCKET,
  portfolioImageOf,
} from "../profiles/creator/portfolio.ts";
import {
  beginCampaignPhotoUpload,
  discardCampaignPhotoUpload,
  failCampaignPhotoUpload,
  isOwnCampaign,
  isPhotoOfOwnCampaign,
  readOwnCampaignPhotoObject,
  readOwnCampaignPhotos,
  removeOwnCampaignPhoto,
  storeCampaignPhoto,
  type CampaignPhotoUploadRef,
} from "./photos/repository.ts";

/** D99 (d): the photos of a campaign live in the bucket of the visuals, under campaign/<id>.webp. */
export const CAMPAIGN_PHOTOS_BUCKET = PORTFOLIO_BUCKET;

const INSUFFICIENT_PRIVILEGE = "42501";
const PROGRAM_LIMIT_EXCEEDED = "54000";
const NOT_IN_PREREQUISITE_STATE = "55000";
const INVALID_PARAMETER_VALUE = "22023";
const CHECK_VIOLATION = "23514";

/** The DETAIL of a 55000 of the doors of 0340, as the contract names it (CAMPAIGN_PHOTO_CONFLICT_ISSUES). */
const CONFLICT_ISSUE_OF_DETAIL: Readonly<
  Record<
    string,
    { path: "status" | "photos"; issue: CampaignPhotoConflictIssue }
  >
> = {
  campaign_not_editable: { path: "status", issue: "campaign_not_editable" },
  campaign_photos_full: { path: "photos", issue: "campaign_photos_full" },
};

/** The DETAIL of the door of the storage when the uploading row is gone (stored meanwhile, or purged). */
const PHOTO_NOT_UPLOADING = "photo_not_uploading";

export type CampaignPhotoLogger = {
  info(object: object, message: string): void;
  warn(object: object, message: string): void;
  error(object: object, message: string): void;
};

export type CampaignPhotoDependencies = {
  /** The brand's transactions of THIS request (session, role and terms checked each time). */
  inTransaction: InMemberTransaction;
  store: ObjectStore;
  slots: ImageSlots;
  log: CampaignPhotoLogger;
  now: () => Date;
};

/**
 * A refusal of the doors of 0340 as the routes answer it: another brand's, an unknown or a withdrawn
 * campaign or photo as an unknown route (42501, T14); the quotas (54000); a state (55000, the DETAIL as
 * the issue); a value (22023, 23514). Anything else is not a refusal and goes on.
 */
export function campaignPhotoRefusalOf(error: unknown, now: Date): unknown {
  const detail = sqlDetailOf(error);
  switch (sqlStateOf(error)) {
    case INSUFFICIENT_PRIVILEGE:
      return new ApiError("not_found");
    case PROGRAM_LIMIT_EXCEEDED:
      return new RetryLaterError(
        "upload_quota_exceeded",
        secondsUntilNextUtcMidnight(now),
      );
    case NOT_IN_PREREQUISITE_STATE: {
      const conflict =
        detail === null ? undefined : CONFLICT_ISSUE_OF_DETAIL[detail];
      return conflict === undefined
        ? new ApiError("conflict")
        : new ApiError("conflict", [conflict]);
    }
    case INVALID_PARAMETER_VALUE:
    case CHECK_VIOLATION:
      return new RequestValidationError([{ path: "", issue: "invalid" }]);
    default:
      return error;
  }
}

/** An object removed at once, at best (the hourly task storage_purge otherwise). */
async function removeAtBest(
  dependencies: CampaignPhotoDependencies,
  upload: CampaignPhotoUploadRef,
): Promise<void> {
  const removed = await dependencies.store.remove(
    CAMPAIGN_PHOTOS_BUCKET,
    upload.objectKey,
  );
  if (!removed.ok) {
    dependencies.log.warn(
      {
        gesture: "abandoned",
        reason: removed.reason,
        status: removed.status,
        errorCode: removed.errorCode,
      },
      "campaigns.photos.removal_deferred",
    );
  }
}

/**
 * PUT /v1/me/campaigns/:id/photos with an empty body: the campaign checked first (another brand's, an
 * unknown or a withdrawn one answers as an unknown route, T14), then the refusal named; nothing counted.
 */
export async function refuseEmptyCampaignPhoto(
  dependencies: CampaignPhotoDependencies,
  campaignId: string,
): Promise<never> {
  const known = await dependencies.inTransaction((tx) =>
    isOwnCampaign(tx, campaignId),
  );
  if (!known) {
    throw new ApiError("not_found");
  }
  throw new ApiError("image_rejected", [{ path: "photos", issue: "empty" }]);
}

/** PUT /v1/me/campaigns/:id/photos: the bytes received, re-encoded, stored in the next place. */
export async function uploadCampaignPhoto(
  dependencies: CampaignPhotoDependencies,
  campaignId: string,
  received: Uint8Array,
): Promise<CampaignPhotoUploadResponse> {
  const { inTransaction, store, slots, log, now } = dependencies;
  const started = performance.now();
  const outcomeLine = (outcome: string, extra: object = {}) => {
    log.info(
      {
        outcome,
        receivedBytes: received.length,
        durationMs: Math.round(performance.now() - started),
        ...extra,
      },
      "campaigns.photos.upload",
    );
  };

  let release: (() => void) | null = null;
  try {
    // (a) and (b), in one transaction: nothing counted when it fails.
    let upload: CampaignPhotoUploadRef;
    try {
      upload = await inTransaction(async (tx) => {
        release = slots.tryAcquire();
        if (release === null) {
          throw new RetryLaterError(
            "service_unavailable",
            IMAGE_BUSY_RETRY_AFTER_SECONDS,
          );
        }
        return beginCampaignPhotoUpload(tx, campaignId, received.length);
      });
    } catch (error) {
      if (error instanceof ApiError) {
        if (
          error instanceof RetryLaterError &&
          error.code === "service_unavailable"
        ) {
          outcomeLine("busy");
        }
        throw error;
      }
      const refusal = campaignPhotoRefusalOf(error, now());
      if (refusal instanceof ApiError) {
        outcomeLine("refused", {
          issue: refusal.details?.[0]?.issue ?? refusal.code,
        });
      }
      throw refusal;
    }

    // (c) in memory, outside any transaction: the chain of a visual (D99: the same control).
    const reencoded = await reencodePortfolio(received);
    if (!reencoded.ok) {
      await inTransaction((tx) =>
        discardCampaignPhotoUpload(tx, upload.photoId),
      );
      outcomeLine("rejected", { reason: reencoded.reason });
      throw new ApiError("image_rejected", [
        { path: "photos", issue: reencoded.reason },
      ]);
    }
    const output = reencoded.value;

    // (d) the object, under the key of the base.
    const written = await store.write(
      CAMPAIGN_PHOTOS_BUCKET,
      upload.objectKey,
      output.bytes,
      "image/webp",
    );
    if (!written.ok) {
      await inTransaction((tx) => failCampaignPhotoUpload(tx, upload.photoId));
      outcomeLine("storage_failed", {
        reason: written.reason,
        status: written.status,
        errorCode: written.errorCode,
      });
      throw new ApiError("service_unavailable");
    }

    // (e) the photo in its place, its register line written by the base.
    let answer: CampaignPhotoUploadResponse;
    try {
      answer = await inTransaction(async (tx) => {
        await storeCampaignPhoto(tx, upload.photoId, {
          byteSize: output.bytes.length,
          width: output.width,
          height: output.height,
          checksumHex: createHash("sha256").update(output.bytes).digest("hex"),
        });
        const photos = await readOwnCampaignPhotos(tx, campaignId);
        const deposited = photos.find((stored) => stored.id === upload.photoId);
        if (deposited === undefined) {
          throw new Error("the stored photo is not read back");
        }
        return campaignPhotoUploadResponseSchema.parse({ deposited, photos });
      });
    } catch (error) {
      if (
        sqlStateOf(error) === NOT_IN_PREREQUISITE_STATE &&
        sqlDetailOf(error) === PHOTO_NOT_UPLOADING
      ) {
        // The uploading row was taken by the purge meanwhile (over 15 minutes): its object goes too.
        await removeAtBest(dependencies, upload);
        outcomeLine("expired");
        throw new ApiError("service_unavailable");
      }
      const refusal = campaignPhotoRefusalOf(error, now());
      if (!(refusal instanceof ApiError)) {
        throw refusal;
      }
      // The campaign was submitted or withdrawn meanwhile: the deposit fails, its object goes (a
      // withdrawn campaign sent the row to purging already: the door then changes nothing).
      await inTransaction((tx) => failCampaignPhotoUpload(tx, upload.photoId));
      await removeAtBest(dependencies, upload);
      outcomeLine("refused", {
        issue: refusal.details?.[0]?.issue ?? refusal.code,
      });
      throw refusal;
    }

    outcomeLine("stored", { storedBytes: output.bytes.length });
    return answer;
  } finally {
    // The slot is held from (b) to the end, the write to Storage included.
    (release as (() => void) | null)?.();
  }
}

/**
 * DELETE /v1/me/campaigns/:id/photos/:photoId: the stored photo withdrawn, its object kept as a visual's by
 * the base, the places after it compacted. Already withdrawn: nothing is written, the answer is the same. A
 * photo of another campaign, another brand's or unknown: as an unknown route (T14); a frozen campaign: 409.
 */
export async function removeCampaignPhoto(
  dependencies: CampaignPhotoDependencies,
  campaignId: string,
  photoId: string,
): Promise<CampaignPhotoRemovalResponse> {
  const { inTransaction, log, now } = dependencies;
  const { removed, answer } = await inTransaction(async (tx) => {
    if (!(await isPhotoOfOwnCampaign(tx, campaignId, photoId))) {
      throw new ApiError("not_found");
    }
    let removed: boolean;
    try {
      removed = await removeOwnCampaignPhoto(tx, photoId);
    } catch (error) {
      throw campaignPhotoRefusalOf(error, now());
    }
    return {
      removed,
      answer: campaignPhotoRemovalResponseSchema.parse({
        photos: await readOwnCampaignPhotos(tx, campaignId),
      }),
    };
  });
  log.info({ removed }, "campaigns.photos.remove");
  return answer;
}

/**
 * GET /v1/me/campaigns/:id/photos/:photoId/image: one of its stored photos relayed from Storage as JSON;
 * another brand's, unknown, withdrawn, of another campaign or whose object is gone: as an unknown route.
 */
export async function readCampaignPhotoImage(
  dependencies: CampaignPhotoDependencies,
  campaignId: string,
  photoId: string,
): Promise<CampaignPhotoImageResponse> {
  const { inTransaction, store, log } = dependencies;
  const object = await inTransaction((tx: Transaction) =>
    readOwnCampaignPhotoObject(tx, campaignId, photoId),
  );
  if (object === null) {
    throw new ApiError("not_found");
  }
  const read = await store.read(CAMPAIGN_PHOTOS_BUCKET, object.objectKey);
  if (!read.ok) {
    log.error(
      { reason: read.reason, status: read.status, errorCode: read.errorCode },
      "campaigns.photos.read_failed",
    );
    throw new ApiError("service_unavailable");
  }
  if (read.value === null) {
    // A row without its object: never shown as a broken image.
    log.warn({}, "campaigns.photos.object_missing");
    throw new ApiError("not_found");
  }
  return portfolioImageOf(read.value, object);
}
