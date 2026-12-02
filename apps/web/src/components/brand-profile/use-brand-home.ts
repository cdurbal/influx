"use client";

// The reads of a brand's home beyond the profile the shell already holds (docs/mvp/22-refonte-ux-ui/ecrans/E01a §1;
// jalons/rue/modele-archi.md §3): its campaigns (hors `suspended`), and, once the profile is published, its lists and
// its badge. A first visit makes three calls in all, an active home five; each zone has its own state, so that one
// that fails never hides the others (E01.1-CA14). Nothing is computed here: the lists are the API's.
import type { CampaignSummary } from "@influx/contracts/campaign";
import type { ShortlistSummary } from "@influx/contracts/shortlists";
import type { OwnBadge } from "@influx/contracts/verification";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  createCampaignDraft,
  readCampaignList,
} from "@/components/campaign/campaign-api";
import { readShortlists } from "@/components/creator-search/shortlists-api";
import { useMember } from "@/components/member/member-context";
import type { BrandHomeMode } from "@/components/member/member-home-view";
import { readBrandVerification } from "@/components/verification/verification-api";

/** One zone of the home: being read, read, or not readable (with a way to try again). */
export type Zone<Data> =
  { kind: "loading" } | { kind: "ready"; data: Data } | { kind: "unavailable" };

const LOADING = { kind: "loading" } as const;

export type CreateState = "idle" | "busy" | "failed";

export type BrandHomeData = {
  campaigns: Zone<readonly CampaignSummary[]>;
  /** Empty when the interrupter is closed (D38) or the profile is not published: the block is absent then. */
  shortlists: Zone<readonly ShortlistSummary[]>;
  /** A badge that cannot be read is not shown: the line does not carry an error (E01-Q20). */
  badge: OwnBadge | null;
  reloadCampaigns: () => void;
  reloadShortlists: () => void;
  /** The gesture of D86: an empty draft, whatever the state of the profile but suspended, then its form. */
  create: () => Promise<string | null>;
  creating: CreateState;
};

/**
 * `mode`: null while the profile is being read, then what the profile decides (suspended: nothing is read; first
 * visit: the campaigns; active: the campaigns, the lists and the badge).
 */
export function useBrandHome(mode: BrandHomeMode | null): BrandHomeData {
  const { signedOut } = useMember();
  const [campaigns, setCampaigns] =
    useState<Zone<readonly CampaignSummary[]>>(LOADING);
  const [shortlists, setShortlists] =
    useState<Zone<readonly ShortlistSummary[]>>(LOADING);
  const [badge, setBadge] = useState<OwnBadge | null>(null);
  const [creating, setCreating] = useState<CreateState>("idle");
  const busy = useRef(false);
  const readsCampaigns = mode === "first" || mode === "active";
  const readsActive = mode === "active";

  /** Keeps the answer of a read that is still wanted: a session that ended is the shell's to say. */
  const adopt = useCallback(
    <Data, Answer>(
      result: RelayResult<Answer>,
      keep: (answer: Answer) => Data,
      set: (zone: Zone<Data>) => void,
    ) => {
      if (result.kind === "ok") {
        set({ kind: "ready", data: keep(result.data) });
      } else if (result.kind === "unauthenticated") {
        signedOut(null);
      } else {
        set({ kind: "unavailable" });
      }
    },
    [signedOut],
  );

  const [campaignsKey, setCampaignsKey] = useState(0);
  const [shortlistsKey, setShortlistsKey] = useState(0);

  useEffect(() => {
    if (!readsCampaigns) {
      return;
    }
    let wanted = true;
    // The read starts at the mount and at a retry; its answer is the state of the zone.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCampaigns(LOADING);
    void readCampaignList().then((result) => {
      if (wanted) {
        adopt(result, (answer) => answer.campaigns, setCampaigns);
      }
    });
    return () => {
      wanted = false;
    };
  }, [readsCampaigns, campaignsKey, adopt]);

  useEffect(() => {
    if (!readsActive) {
      return;
    }
    let wanted = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShortlists(LOADING);
    void readShortlists().then((result) => {
      if (wanted) {
        adopt(
          result,
          (answer) => (answer.state === "shortlists" ? answer.shortlists : []),
          setShortlists,
        );
      }
    });
    return () => {
      wanted = false;
    };
  }, [readsActive, shortlistsKey, adopt]);

  useEffect(() => {
    if (!readsActive) {
      return;
    }
    let wanted = true;
    void readBrandVerification().then((result) => {
      if (!wanted) {
        return;
      }
      if (result.kind === "ok") {
        setBadge(result.data.badge);
      } else if (result.kind === "unauthenticated") {
        signedOut(null);
      }
    });
    return () => {
      wanted = false;
    };
  }, [readsActive, signedOut]);

  const create = useCallback(async (): Promise<string | null> => {
    if (busy.current) {
      return null;
    }
    busy.current = true;
    setCreating("busy");
    const result = await createCampaignDraft();
    if (result.kind === "ok") {
      // The page changes: the gesture stays closed (a second click does nothing) until the form replaces the home.
      return result.data.id;
    }
    busy.current = false;
    if (result.kind === "unauthenticated") {
      signedOut(null);
    }
    setCreating("failed");
    return null;
  }, [signedOut]);

  return {
    campaigns,
    shortlists,
    badge,
    reloadCampaigns: () => setCampaignsKey((key) => key + 1),
    reloadShortlists: () => setShortlistsKey((key) => key + 1),
    create,
    creating,
  };
}
