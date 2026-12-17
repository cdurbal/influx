"use client";

// The two ends of the channel of the creator view of a campaign (E17-Q03; jalons/ruk/modele-archi.md §3,
// modele-secu.md S4), kept out of the components: the record answers for its campaign while it is mounted, once a
// version a creator reads is served; the tab asks at once and at « Réessayer », waits 2 s, and revokes the
// `blob:` addresses of the pictures when it leaves. No call to apps/api on either side: the pictures are those the
// record already holds.
import type { CampaignRecordResponse } from "@influx/contracts/campaign-review";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  requestCampaignView,
  serveCampaignView,
  type CampaignViewAnswer,
} from "@/lib/preview-channel";
import { campaignViewAnswerFrom } from "./campaign-creator-page-view";
import { PREVIEW_WAIT_MS } from "./use-brand-preview";

/** The record of a campaign: answers with the view it was served and the pictures it holds at that moment. */
export function useCampaignViewSource(
  campaignId: string,
  view: CampaignRecordResponse["creatorView"],
  logo: Blob | null,
  photoOf: (photoId: string) => Blob | null,
): void {
  const source = useRef<() => CampaignViewAnswer | null>(() => null);
  useEffect(() => {
    source.current = () =>
      campaignViewAnswerFrom(campaignId, view, logo, photoOf);
  }, [campaignId, view, logo, photoOf]);
  useEffect(
    () => serveCampaignView(campaignId, () => source.current()),
    [campaignId],
  );
}

export type CampaignViewState =
  | { kind: "waiting" }
  | {
      kind: "ready";
      answer: CampaignViewAnswer;
      logoUrl: string | undefined;
      /** The `blob:` address of each photo held, by its id. */
      pictures: ReadonlyMap<string, string>;
    }
  | { kind: "unavailable" };

/** The tab of the creator view: asks at once and at « Réessayer »; the `blob:` addresses leave with the page. */
export function useCampaignView(campaignId: string): {
  state: CampaignViewState;
  retry: () => void;
} {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<CampaignViewState>({ kind: "waiting" });

  useEffect(() => {
    const urls: string[] = [];
    const address = (image: Blob) => {
      const url = URL.createObjectURL(image);
      urls.push(url);
      return url;
    };
    const timer = window.setTimeout(
      () => setState({ kind: "unavailable" }),
      PREVIEW_WAIT_MS,
    );
    const close = requestCampaignView(campaignId, (answer) => {
      window.clearTimeout(timer);
      setState({
        kind: "ready",
        answer,
        logoUrl: answer.logo === null ? undefined : address(answer.logo),
        pictures: new Map(
          answer.photos.map((photo) => [photo.id, address(photo.image)]),
        ),
      });
    });
    return () => {
      window.clearTimeout(timer);
      close();
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
    };
  }, [campaignId, attempt]);

  const retry = useCallback(() => {
    setState({ kind: "waiting" });
    setAttempt((current) => current + 1);
  }, []);

  return { state, retry };
}
