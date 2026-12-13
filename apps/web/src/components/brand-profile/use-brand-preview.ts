"use client";

// The state of the preview of a brand's page (docs/mvp/06 RG73; jalons/ruf, commit 09, modele-archi.md §7,
// modele-secu.md §4; jalons/ruh R4e, R7b), outside the component (CLAUDE.md §5): the answer of
// `GET /v1/me/brand-profile/creator-view` and the list of the brand's own campaigns (`GET /v1/me/campaigns`, an existing
// route: the founder's order lifts RG104 for this list alone, R4d) read together, once each, at the mount; then its
// logo through its own route. The failure of a read is the one state of failure, and « Réessayer » reads again.
// Since jalons/ruh R7b (recette 7, founder 2026-12-13), the brand sees its own page before the validation:
// - the creator view is null (nothing is served to a creator yet): its own profile (`GET /v1/me/brand-profile`) is
//   read once and handed at once to `ownBrandViewOf`, which keeps its public fields alone, and only while it waits for
//   the review; the website, the contact person and the rest never reach the state. Its logo is its own deposit;
// - published: the page is the creator view, its logo the one in force; a new logo waiting for the review is kept
//   apart (`pendingLogo`), for the brand alone, marked by the screen.
// Since R7c (founder 2026-12-13), its own profile is read at the mount with the other two, whatever its state, and
// handed whole to `ownBrandPageOf`: published, each text waiting for the review takes its place in the page, named
// for the screen to mark it, and a removal waiting draws the field absent; nothing else of the profile reaches the state.
// Nothing is cached, nothing is kept in the browser's storage.
import type { BrandLogo } from "@influx/contracts/brand-profile";
import type { CampaignSummary } from "@influx/contracts/campaign";
import type { CampaignBrandView } from "@influx/contracts/campaign-creator-view";
import { useCallback, useEffect, useRef, useState } from "react";
import { readCampaignList } from "@/components/campaign/campaign-api";
import {
  readBrandCreatorView,
  readBrandLogo,
  readBrandProfile,
} from "./brand-profile-api";
import {
  ownBrandPageOf,
  type BrandPagePendingField,
} from "./brand-review-view";

export type BrandPreviewPhase = "loading" | "ready" | "failed" | "gone";

export type BrandPreviewState = {
  phase: BrandPreviewPhase;
  /**
   * The page drawn; null while loading, and null once ready when no creator is served it and it waits for no review
   * (a draft, a refused or suspended profile: RG73).
   */
  brand: CampaignBrandView | null;
  /** True: the page is the brand's own, sent and waiting for the review; no creator reads it yet (R7b). */
  inReview: boolean;
  /** The brand's own campaigns, every state (the view keeps the published ones); empty until ready. */
  campaigns: readonly CampaignSummary[];
  /** The logo of the page, once read: the one in force, or its own deposit while the profile waits (R7b). */
  logo: BrandLogo | null;
  /** A new logo of a published profile waiting for the review, once read: the brand's alone (R7b). */
  pendingLogo: BrandLogo | null;
  /** Published: the fields drawn with the value proposed, waiting for the review, in the order of the page (R7c). */
  proposed: readonly BrandPagePendingField[];
  /** Published: the fields whose removal waits, drawn absent (R7c). */
  removed: readonly BrandPagePendingField[];
  /** Published: the removal of the logo waits, the initials drawn (R7c). */
  logoRemoved: boolean;
  reload: () => void;
};

export function useBrandPreview(options: {
  /** The session ended: the shell shows "signed out". */
  onSignedOut: () => void;
}): BrandPreviewState {
  const [phase, setPhase] = useState<BrandPreviewPhase>("loading");
  const [brand, setBrand] = useState<CampaignBrandView | null>(null);
  const [inReview, setInReview] = useState(false);
  const [campaigns, setCampaigns] = useState<readonly CampaignSummary[]>([]);
  const [logo, setLogo] = useState<BrandLogo | null>(null);
  const [pendingLogo, setPendingLogo] = useState<BrandLogo | null>(null);
  const [proposed, setProposed] = useState<readonly BrandPagePendingField[]>(
    [],
  );
  const [removed, setRemoved] = useState<readonly BrandPagePendingField[]>([]);
  const [logoRemoved, setLogoRemoved] = useState(false);
  const callbacks = useRef(options);
  useEffect(() => {
    callbacks.current = options;
  }, [options]);

  const load = useCallback(async (): Promise<void> => {
    setPhase("loading");
    setLogo(null);
    setPendingLogo(null);
    const [view, list, own] = await Promise.all([
      readBrandCreatorView(),
      readCampaignList(),
      readBrandProfile(),
    ]);
    if (
      view.kind === "unauthenticated" ||
      list.kind === "unauthenticated" ||
      own.kind === "unauthenticated"
    ) {
      callbacks.current.onSignedOut();
      return;
    }
    if (view.kind !== "ok" && view.code === "not_found") {
      setPhase("gone");
      return;
    }
    if (view.kind !== "ok" || list.kind !== "ok" || own.kind !== "ok") {
      setBrand(null);
      setCampaigns([]);
      setPhase("failed");
      return;
    }
    const mine = ownBrandPageOf(view.data.brand, own.data);
    const page = mine === null ? null : mine.brand;
    const waiting = mine !== null && mine.inReview;
    setBrand(page);
    setInReview(waiting);
    setProposed(mine === null ? [] : mine.proposed);
    setRemoved(mine === null ? [] : mine.removed);
    setLogoRemoved(mine !== null && mine.logoRemoved);
    setCampaigns(list.data.campaigns);
    setPhase("ready");
    if (mine === null) {
      return;
    }
    const served = mine.brand.hasLogo;
    const alone = waiting || mine.logoRemoved;
    void readBrandLogo().then((read) => {
      if (read.kind === "ok") {
        setLogo(waiting || served ? read.data.logo : null);
        setPendingLogo(alone ? null : (read.data.pendingLogo ?? null));
      } else if (read.kind === "unauthenticated") {
        callbacks.current.onSignedOut();
      }
    });
  }, []);

  useEffect(() => {
    // The reads start once, at the mount; their answers are the state of the page.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  return {
    phase,
    brand,
    inReview,
    campaigns,
    logo,
    pendingLogo,
    proposed,
    removed,
    logoRemoved,
    reload: () => void load(),
  };
}
