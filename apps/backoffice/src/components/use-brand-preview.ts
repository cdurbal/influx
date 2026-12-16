"use client";

// The two ends of the channel of the submitted version of a brand page (E05b.2; RUJ-05b;
// docs/mvp/jalons/ruj/modele-archi.md §5), kept out of the components: the decision screen answers for the entry it
// shows, its tab asks and waits once. No call to apps/api on either side.
import type { OpenEntryResponse } from "@influx/contracts/backoffice-queues";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  requestBrandPreview,
  serveBrandPreview,
  type BrandPreviewAnswer,
} from "@/lib/brand-preview-channel";
import { previewAnswerOf } from "./brand-submitted-view";

/** How long the tab waits for the decision screen before it says that the preview is not available. */
export const PREVIEW_WAIT_MS = 2000;

/** The decision screen: open while it is mounted, silent until its entry is read. */
export function useBrandPreviewSource(
  entryId: string,
  view: OpenEntryResponse | null,
  logo: Blob | null,
): void {
  const source = useRef<BrandPreviewAnswer | null>(null);
  useEffect(() => {
    source.current = view === null ? null : previewAnswerOf(view, logo);
  }, [view, logo]);
  useEffect(() => serveBrandPreview(entryId, () => source.current), [entryId]);
}

export type BrandPreviewState =
  | { kind: "waiting" }
  | { kind: "ready"; answer: BrandPreviewAnswer; logoUrl: string | undefined }
  | { kind: "unavailable" };

/** The tab: asks at once and at « Réessayer »; the `blob:` address of the logo leaves with the page. */
export function useBrandPreview(entryId: string): {
  state: BrandPreviewState;
  retry: () => void;
} {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<BrandPreviewState>({ kind: "waiting" });

  useEffect(() => {
    let url: string | undefined;
    const timer = window.setTimeout(
      () => setState({ kind: "unavailable" }),
      PREVIEW_WAIT_MS,
    );
    const close = requestBrandPreview(entryId, (answer) => {
      window.clearTimeout(timer);
      url = answer.logo === null ? undefined : URL.createObjectURL(answer.logo);
      setState({ kind: "ready", answer, logoUrl: url });
    });
    return () => {
      window.clearTimeout(timer);
      close();
      if (url !== undefined) {
        URL.revokeObjectURL(url);
      }
    };
  }, [entryId, attempt]);

  const retry = useCallback(() => {
    setState({ kind: "waiting" });
    setAttempt((current) => current + 1);
  }, []);

  return { state, retry };
}
