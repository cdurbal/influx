"use client";

// The state of the preview of a brand's page (docs/mvp/06 RG73; jalons/ruf, commit 09, modele-archi.md §7,
// modele-secu.md §4; jalons/ruh R4e), outside the component (CLAUDE.md §5): the answer of
// `GET /v1/me/brand-profile/creator-view` and the list of the brand's own campaigns (`GET /v1/me/campaigns`, an existing
// route: the founder's order lifts RG104 for this list alone, R4d) read together, once each, at the mount; the logo in
// force read through its own route once the answer says there is one. The failure of either read is the one state of
// failure, and « Réessayer » reads both again. The profile itself (`GET /v1/me/brand-profile`: the website, the contact
// person) is never read here, and the logo that waits for review is dropped at the door, never kept. Nothing is cached,
// nothing is kept in the browser's storage.
import type { BrandLogo } from "@influx/contracts/brand-profile";
import type { CampaignSummary } from "@influx/contracts/campaign";
import type { CampaignBrandView } from "@influx/contracts/campaign-creator-view";
import { useCallback, useEffect, useRef, useState } from "react";
import { readCampaignList } from "@/components/campaign/campaign-api";
import { readBrandCreatorView, readBrandLogo } from "./brand-profile-api";

export type BrandPreviewPhase = "loading" | "ready" | "failed" | "gone";

export type BrandPreviewState = {
  phase: BrandPreviewPhase;
  /** The public view; null while loading, and null once ready when the profile is not published (RG73). */
  brand: CampaignBrandView | null;
  /** The brand's own campaigns, every state (the view keeps the published ones); empty until ready. */
  campaigns: readonly CampaignSummary[];
  /** The logo in force, once read. */
  logo: BrandLogo | null;
  reload: () => void;
};

export function useBrandPreview(options: {
  /** The session ended: the shell shows "signed out". */
  onSignedOut: () => void;
}): BrandPreviewState {
  const [phase, setPhase] = useState<BrandPreviewPhase>("loading");
  const [brand, setBrand] = useState<CampaignBrandView | null>(null);
  const [campaigns, setCampaigns] = useState<readonly CampaignSummary[]>([]);
  const [logo, setLogo] = useState<BrandLogo | null>(null);
  const callbacks = useRef(options);
  useEffect(() => {
    callbacks.current = options;
  }, [options]);

  const load = useCallback(async (): Promise<void> => {
    setPhase("loading");
    const [view, list] = await Promise.all([
      readBrandCreatorView(),
      readCampaignList(),
    ]);
    if (view.kind === "unauthenticated" || list.kind === "unauthenticated") {
      callbacks.current.onSignedOut();
      return;
    }
    if (view.kind !== "ok" && view.code === "not_found") {
      setPhase("gone");
      return;
    }
    if (view.kind !== "ok" || list.kind !== "ok") {
      setBrand(null);
      setCampaigns([]);
      setPhase("failed");
      return;
    }
    setBrand(view.data.brand);
    setCampaigns(list.data.campaigns);
    setPhase("ready");
    if (view.data.brand?.hasLogo === true) {
      void readBrandLogo().then((read) => {
        if (read.kind === "ok") {
          setLogo(read.data.logo);
        } else if (read.kind === "unauthenticated") {
          callbacks.current.onSignedOut();
        }
      });
    }
  }, []);

  useEffect(() => {
    // The reads start once, at the mount; their answers are the state of the page.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  return { phase, brand, campaigns, logo, reload: () => void load() };
}
