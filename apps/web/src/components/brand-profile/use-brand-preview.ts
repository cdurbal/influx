"use client";

// The state of the preview of a brand's page (docs/mvp/06 RG73; jalons/ruf, commit 09, modele-archi.md §7,
// modele-secu.md §4), outside the component (CLAUDE.md §5): the answer of `GET /v1/me/brand-profile/creator-view`
// read once at the mount, and the logo in force read through its own route once the answer says there is one. The
// profile itself (`GET /v1/me/brand-profile`: the website, the contact person) is never read here, and the logo that
// waits for review is dropped at the door, never kept. Nothing is cached, nothing is kept in the browser's storage.
import type { BrandLogo } from "@influx/contracts/brand-profile";
import type { CampaignBrandView } from "@influx/contracts/campaign-creator-view";
import { useCallback, useEffect, useRef, useState } from "react";
import { readBrandCreatorView, readBrandLogo } from "./brand-profile-api";

export type BrandPreviewPhase = "loading" | "ready" | "failed" | "gone";

export type BrandPreviewState = {
  phase: BrandPreviewPhase;
  /** The public view; null while loading, and null once ready when the profile is not published (RG73). */
  brand: CampaignBrandView | null;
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
  const [logo, setLogo] = useState<BrandLogo | null>(null);
  const callbacks = useRef(options);
  useEffect(() => {
    callbacks.current = options;
  }, [options]);

  const load = useCallback(async (): Promise<void> => {
    setPhase("loading");
    const result = await readBrandCreatorView();
    if (result.kind === "ok") {
      setBrand(result.data.brand);
      setPhase("ready");
      if (result.data.brand?.hasLogo === true) {
        void readBrandLogo().then((read) => {
          if (read.kind === "ok") {
            setLogo(read.data.logo);
          } else if (read.kind === "unauthenticated") {
            callbacks.current.onSignedOut();
          }
        });
      }
    } else if (result.kind === "unauthenticated") {
      callbacks.current.onSignedOut();
    } else if (result.code === "not_found") {
      setPhase("gone");
    } else {
      setBrand(null);
      setPhase("failed");
    }
  }, []);

  useEffect(() => {
    // The read starts once, at the mount; its answer is the state of the page.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  return { phase, brand, logo, reload: () => void load() };
}
