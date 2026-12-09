"use client";

// The state and the flow of the photos of a campaign (docs/mvp/09 RG45; D99; jalons/rug, fix-11), outside the
// components (CLAUDE.md §5): the photos as the API lists them (three at most, in the order of deposit), each one read
// once as JSON and shown from a `data:` source (never an address), the deposit, the removal, and the file kept in
// memory after an unavailable service so that it is sent again without choosing it again. A preview shows only what
// the API stored after its re-encoding: nothing is drawn from the file before. The name of the file is never read,
// shown or sent; nothing is kept in the browser's storage (D37). Held above the steps of the wizard, so that a change
// of step loses nothing and the review reads the same list.
import type {
  CampaignPhoto,
  CampaignPhotoImageResponse,
  CampaignResponse,
} from "@influx/contracts/campaign";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  readCampaign,
  readCampaignPhotoImage,
  removeCampaignPhoto,
  uploadCampaignPhoto,
} from "./campaign-api";
import {
  campaignPhotoFailureOf,
  campaignPhotoFileProblem,
  photosInOrderOf,
  photosKeyOf,
  type CampaignPhotoFailure,
} from "./campaign-photos-view";

/** What the last gesture left: nothing, a gesture running, a deposit or a removal done, or a failure. */
export type CampaignPhotosActivity =
  | { kind: "idle" }
  | { kind: "busy" }
  | { kind: "uploaded" }
  | { kind: "removed" }
  | { kind: "failed"; failure: CampaignPhotoFailure };

export type CampaignPhotosState = {
  /** The photos in their places, 1 first. */
  photos: readonly CampaignPhoto[];
  /** The bytes of the photos read so far, by identifier; a photo not in it is still being read. */
  images: Readonly<Record<string, CampaignPhotoImageResponse>>;
  activity: CampaignPhotosActivity;
  /** A file waits in memory to be sent again: the service did not answer. */
  canRetry: boolean;
  busy: boolean;
  /** The file chosen by the brand. */
  choose: (file: Blob) => void;
  retry: () => void;
  remove: (photoId: string) => void;
};

export function useCampaignPhotos(
  campaignId: string,
  /** The photos the campaign says it has: read again as the campaign is, never for what this hook wrote itself. */
  stored: readonly CampaignPhoto[],
  options: {
    /** The session ended: the shell shows "signed out". */
    onSignedOut: () => void;
    /** The campaign read again after a refusal that says its state moved (sent meanwhile): the screen takes it. */
    onCampaignRead: (campaign: CampaignResponse) => void;
    /**
     * The screen draws the photos from this state (step 1): their bytes are read. The review and the record read their
     * own once (fix-14), so that no photo is read twice for one display.
     */
    readImages: boolean;
  },
): CampaignPhotosState {
  const [photos, setPhotos] = useState<readonly CampaignPhoto[]>(() =>
    photosInOrderOf(stored),
  );
  // The campaign read again says another list than the one it said before: that list is the new one.
  const [storedKey, setStoredKey] = useState(() => photosKeyOf(stored));
  if (photosKeyOf(stored) !== storedKey) {
    setStoredKey(photosKeyOf(stored));
    setPhotos(photosInOrderOf(stored));
  }
  const [images, setImages] = useState<
    Readonly<Record<string, CampaignPhotoImageResponse>>
  >({});
  const [activity, setActivity] = useState<CampaignPhotosActivity>({
    kind: "idle",
  });
  const [canRetry, setCanRetry] = useState(false);

  const busyRef = useRef(false);
  const pending = useRef<Blob | null>(null);
  const asked = useRef<Set<string>>(new Set());
  const callbacks = useRef(options);
  useEffect(() => {
    callbacks.current = options;
  }, [options]);

  const forget = useCallback(() => {
    pending.current = null;
    setCanRetry(false);
  }, []);

  /** Reads the campaign again after a refusal that says the list moved; a failure leaves the list as it was. */
  const refresh = useCallback(async (): Promise<void> => {
    const result = await readCampaign(campaignId);
    if (result.kind === "ok") {
      setPhotos(photosInOrderOf(result.data.photos));
      callbacks.current.onCampaignRead(result.data);
    } else if (result.kind === "unauthenticated") {
      callbacks.current.onSignedOut();
    }
  }, [campaignId]);

  const send = useCallback(
    async (file: Blob): Promise<void> => {
      if (busyRef.current) {
        return;
      }
      busyRef.current = true;
      setActivity({ kind: "busy" });
      const result = await uploadCampaignPhoto(campaignId, file);
      busyRef.current = false;
      if (result.kind === "ok") {
        forget();
        setPhotos(photosInOrderOf(result.data.photos));
        setActivity({ kind: "uploaded" });
        return;
      }
      if (result.kind === "unauthenticated") {
        callbacks.current.onSignedOut();
        return;
      }
      const failure = campaignPhotoFailureOf(result);
      setActivity({ kind: "failed", failure });
      // Only an unavailable service leaves the same file worth sending again; the others need another file, another
      // day, or nothing.
      if (failure === "unavailable") {
        pending.current = file;
        setCanRetry(true);
      } else {
        forget();
        if (
          failure === "campaign_photos_full" ||
          failure === "campaign_not_editable" ||
          failure === "conflict"
        ) {
          await refresh();
        }
      }
    },
    [campaignId, forget, refresh],
  );

  const choose = useCallback(
    (file: Blob) => {
      if (busyRef.current) {
        return;
      }
      const problem = campaignPhotoFileProblem(file.size);
      if (problem !== null) {
        forget();
        setActivity({ kind: "failed", failure: problem });
        return;
      }
      void send(file);
    },
    [forget, send],
  );

  const retry = useCallback(() => {
    const kept = pending.current;
    if (kept !== null) {
      void send(kept);
    }
  }, [send]);

  const remove = useCallback(
    (photoId: string) => {
      if (busyRef.current) {
        return;
      }
      busyRef.current = true;
      setActivity({ kind: "busy" });
      void removeCampaignPhoto(campaignId, photoId).then(async (result) => {
        if (result.kind === "ok") {
          busyRef.current = false;
          setPhotos(photosInOrderOf(result.data.photos));
          setActivity({ kind: "removed" });
          return;
        }
        if (result.kind === "unauthenticated") {
          busyRef.current = false;
          callbacks.current.onSignedOut();
          return;
        }
        // Whatever the answer, the list is read again, so that the screen never lies.
        setActivity({
          kind: "failed",
          failure: campaignPhotoFailureOf(result),
        });
        await refresh();
        busyRef.current = false;
      });
    },
    [campaignId, refresh],
  );

  // The bytes of each photo are read once, as they come into the list: the list is light, the images are not.
  const { readImages } = options;
  useEffect(() => {
    if (!readImages) {
      return;
    }
    for (const photo of photos) {
      if (asked.current.has(photo.id)) {
        continue;
      }
      asked.current.add(photo.id);
      void readCampaignPhotoImage(campaignId, photo.id).then((result) => {
        if (result.kind === "ok") {
          setImages((previous) => ({ ...previous, [photo.id]: result.data }));
        } else if (result.kind === "unauthenticated") {
          callbacks.current.onSignedOut();
        } else {
          // Asked again at the next reading of the list, never in a loop.
          asked.current.delete(photo.id);
        }
      });
    }
  }, [campaignId, photos, readImages]);

  return {
    photos,
    images,
    activity,
    canRetry,
    busy: activity.kind === "busy",
    choose,
    retry,
    remove,
  };
}
