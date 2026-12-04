"use client";

// The state of the page of a brand (docs/mvp/22-refonte-ux-ui E05b.1; 06 §H, D93; jalons/rui/modele-archi.md §2,
// modele-secu.md §4), outside the component (CLAUDE.md §5): the record of the open campaign read by
// useOpenCampaignRecord, unchanged (once, its logo once), then the campaigns of its brand read ONCE, when the record
// has answered: a record refused reads no `brand-campaigns` (the bucket `brand_page`). A guard by identifier holds the
// double effect of the strict mode; nothing rereads on focus or visibility, nothing is cached. Either answer refused
// as unknown is the one 404 of the page (`gone`); a refusal of another kind is `failed`; the page is ready when both
// have answered. « Réessayer » is a new display: it rereads both. Nothing is decided here.
import type { BrandLogo } from "@influx/contracts/brand-profile";
import type {
  OpenCampaignBrandCampaignsResponse,
  OpenCampaignRecordResponse,
} from "@influx/contracts/open-campaigns";
import { useEffect, useRef, useState } from "react";
import { readOpenCampaignBrandCampaigns } from "./open-campaigns-api";
import { feedFailureOf, type FeedFailure } from "./open-campaigns-view";
import { useOpenCampaignRecord } from "./use-open-campaign-record";

export type BrandPagePhase = "loading" | "ready" | "gone" | "failed";

export type BrandPageState = {
  phase: BrandPagePhase;
  record: OpenCampaignRecordResponse | null;
  campaigns: OpenCampaignBrandCampaignsResponse | null;
  logo: BrandLogo | null;
  failure: FeedFailure | null;
  retryAfterSeconds: number | null;
  reload: () => void;
};

type ListState =
  | { phase: "waiting" }
  | { phase: "ready"; campaigns: OpenCampaignBrandCampaignsResponse }
  | { phase: "gone" }
  | {
      phase: "failed";
      failure: FeedFailure;
      retryAfterSeconds: number | null;
    };

export function useBrandPage(
  id: string,
  options: {
    /** The session ended: the shell shows "signed out". */
    onSignedOut: () => void;
  },
): BrandPageState {
  const record = useOpenCampaignRecord(id, options);
  const [list, setList] = useState<ListState>({ phase: "waiting" });
  // The identifier whose campaigns were asked: one read per display, whatever the effects run twice.
  const asked = useRef<string | null>(null);
  const callbacks = useRef(options);
  useEffect(() => {
    callbacks.current = options;
  }, [options]);

  const recordReady = record.phase === "ready";
  useEffect(() => {
    if (!recordReady || asked.current === id) {
      return;
    }
    asked.current = id;
    void readOpenCampaignBrandCampaigns(id).then((result) => {
      if (result.kind === "ok") {
        setList({ phase: "ready", campaigns: result.data });
      } else if (result.kind === "unauthenticated") {
        callbacks.current.onSignedOut();
      } else if (
        result.code === "not_found" ||
        result.code === "validation_failed"
      ) {
        setList({ phase: "gone" });
      } else {
        setList({
          phase: "failed",
          failure: feedFailureOf(result),
          retryAfterSeconds: result.retryAfterSeconds ?? null,
        });
      }
    });
  }, [recordReady, id]);

  let phase: BrandPagePhase;
  let failure: FeedFailure | null = null;
  let retryAfterSeconds: number | null = null;
  if (record.phase === "gone" || list.phase === "gone") {
    phase = "gone";
  } else if (record.phase === "failed") {
    phase = "failed";
    failure = record.failure;
    retryAfterSeconds = record.retryAfterSeconds;
  } else if (list.phase === "failed") {
    phase = "failed";
    failure = list.failure;
    retryAfterSeconds = list.retryAfterSeconds;
  } else if (record.phase === "ready" && list.phase === "ready") {
    phase = "ready";
  } else {
    phase = "loading";
  }

  return {
    phase,
    record: phase === "ready" ? record.record : null,
    campaigns:
      list.phase === "ready" && phase === "ready" ? list.campaigns : null,
    logo: record.logo,
    failure,
    retryAfterSeconds,
    reload: () => {
      asked.current = null;
      setList({ phase: "waiting" });
      record.reload();
    },
  };
}
