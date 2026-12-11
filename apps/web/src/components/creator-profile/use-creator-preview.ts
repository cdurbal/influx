"use client";

// The state of "ce que voit une marque" (docs/mvp/07 RG104; 17 §5.2; jalons/l2g, commit 14), outside the
// component (CLAUDE.md §5): the answer of `GET /v1/me/creator-profile/preview` as it comes, and the bytes of
// the visuals the page shows, every approved one served (eight at most, as the brand's page, jalons/ruh line 09), each
// one read once through the portfolio's route with the identifiers of the projection (a `data:` source built by the
// API, never an address); a visual whose read failed leaves the gallery until the page is read again. Nothing is
// decided here.
import type { CreatorPreviewResponse } from "@influx/contracts/creator-projection";
import {
  PORTFOLIO_MAX_ITEMS,
  type PortfolioImageResponse,
} from "@influx/contracts/creator-portfolio";
import { useCallback, useEffect, useRef, useState } from "react";
import { readCreatorPreview } from "./creator-preview-api";
import { readPortfolioImage } from "./creator-portfolio-api";

export type PreviewPhase = "loading" | "ready" | "unavailable" | "gone";

export type CreatorPreviewState = {
  phase: PreviewPhase;
  preview: CreatorPreviewResponse | null;
  images: Readonly<Record<string, PortfolioImageResponse>>;
  /** The visuals whose read failed: gone from the gallery, never asked again in a loop. */
  failed: ReadonlySet<string>;
  reload: () => void;
};

export function useCreatorPreview(options: {
  /** The session ended: the shell shows "signed out". */
  onSignedOut: () => void;
}): CreatorPreviewState {
  const [phase, setPhase] = useState<PreviewPhase>("loading");
  const [preview, setPreview] = useState<CreatorPreviewResponse | null>(null);
  const [images, setImages] = useState<
    Readonly<Record<string, PortfolioImageResponse>>
  >({});
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  const asked = useRef<Set<string>>(new Set());
  const failedIds = useRef<Set<string>>(new Set());
  const callbacks = useRef(options);
  useEffect(() => {
    callbacks.current = options;
  }, [options]);

  const load = useCallback(async (): Promise<void> => {
    setPhase("loading");
    // a new reading of the answer asks again for the visuals that failed
    for (const id of failedIds.current) {
      asked.current.delete(id);
    }
    failedIds.current.clear();
    setFailed(new Set());
    const result = await readCreatorPreview();
    if (result.kind === "ok") {
      setPreview(result.data);
      setPhase("ready");
    } else if (result.kind === "unauthenticated") {
      callbacks.current.onSignedOut();
    } else {
      // A creator role without a storefront has nothing a brand could see: the page does not exist.
      setPhase(result.code === "not_found" ? "gone" : "unavailable");
    }
  }, []);

  useEffect(() => {
    // The read starts once, at the mount; its answer is the state of the page.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  // The bytes of the visuals of the page, once each, as they come into the answer.
  useEffect(() => {
    const shown = preview?.before.visuals.slice(0, PORTFOLIO_MAX_ITEMS) ?? [];
    for (const visual of shown) {
      if (asked.current.has(visual.id)) {
        continue;
      }
      asked.current.add(visual.id);
      void readPortfolioImage(visual.id).then((result) => {
        if (result.kind === "ok") {
          setImages((previous) => ({ ...previous, [visual.id]: result.data }));
        } else if (result.kind === "unauthenticated") {
          callbacks.current.onSignedOut();
        } else {
          // Gone from the gallery; asked again at the next reading of the answer, never in a loop.
          failedIds.current.add(visual.id);
          setFailed(new Set(failedIds.current));
        }
      });
    }
  }, [preview]);

  return { phase, preview, images, failed, reload: () => void load() };
}
