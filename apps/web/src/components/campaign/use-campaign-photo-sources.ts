"use client";

// The pictures of the photos of a campaign as a reader draws them (docs/mvp/09 RG45, RG102; D99; jalons/rug, fix-12),
// outside the components (CLAUDE.md §5): the photos as the API lists them (an identifier and a place, never an address),
// each one read ONCE as JSON through the route its reader has (the creator's, the brand's) and given back as a `data:`
// source, in their places. A photo that does not come is dropped, never shown as loading for good (RG84: a campaign
// without an image is a campaign); the pictures are given back together, once every read has an answer, so that the
// gallery is drawn once with its final count. Nothing is decided here: which photos exist is the API's.
import type {
  CampaignPhoto,
  CampaignPhotoImageResponse,
} from "@influx/contracts/campaign";
import { useEffect, useMemo, useRef, useState } from "react";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { photosInOrderOf } from "./campaign-photos-view";

/** The route of a reader for one photo: its identifier in, the picture (or a refusal) out. */
export type ReadPhoto = (
  photoId: string,
) => Promise<RelayResult<CampaignPhotoImageResponse>>;

export function useCampaignPhotoSources(
  /** The photos the campaign lists; undefined while it is not read, or for a card that asks none. */
  listed: readonly CampaignPhoto[] | undefined,
  read: ReadPhoto,
  /** The session ended: the shell shows "signed out". */
  onSignedOut: () => void,
): readonly string[] {
  const photos = useMemo(() => listed ?? [], [listed]);
  const [sources, setSources] = useState<Readonly<Record<string, string>>>({});
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  const asked = useRef<Set<string>>(new Set());
  const callbacks = useRef({ read, onSignedOut });
  useEffect(() => {
    callbacks.current = { read, onSignedOut };
  }, [read, onSignedOut]);

  useEffect(() => {
    for (const photo of photos) {
      if (asked.current.has(photo.id)) {
        continue;
      }
      asked.current.add(photo.id);
      void callbacks.current.read(photo.id).then((result) => {
        if (result.kind === "ok") {
          const { contentType, data } = result.data;
          setSources((previous) => ({
            ...previous,
            [photo.id]: `data:${contentType};base64,${data}`,
          }));
        } else if (result.kind === "unauthenticated") {
          callbacks.current.onSignedOut();
        } else {
          setFailed((previous) => new Set(previous).add(photo.id));
        }
      });
    }
  }, [photos]);

  return useMemo(() => {
    const inOrder = photosInOrderOf(photos);
    const settled = inOrder.every(
      ({ id }) => sources[id] !== undefined || failed.has(id),
    );
    if (!settled) {
      return [];
    }
    return inOrder.flatMap(({ id }) => sources[id] ?? []);
  }, [photos, sources, failed]);
}
