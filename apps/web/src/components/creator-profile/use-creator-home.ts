"use client";

// The reads of a creator's home beyond the profile the shell already holds (docs/mvp/22-refonte-ux-ui/ecrans/E01b §1;
// jalons/rue/modele-archi.md §3): the latest open campaigns, three at most and a logo call per brand that has one
// (hors `suspended`), and, once the profile is published, the verification of the networks and their lines for
// « À faire ». A first visit makes at most four calls beside the shell's two, an active home six; each zone has its
// own state, so that one that fails never hides the others (E01.2-CA14). Nothing is computed here: the order, the
// count and what is visible are the API's (D11).
import type { CreatorNetworkLine } from "@influx/contracts/creator-profile";
import type { OpenCampaignCard } from "@influx/contracts/open-campaigns";
import type { CreatorVerificationLine } from "@influx/contracts/verification";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  readOpenCampaignBrandLogo,
  readOpenCampaigns,
} from "@/components/campaign/open-campaigns-api";
import {
  feedFailureOf,
  type FeedFailure,
} from "@/components/campaign/open-campaigns-view";
import { useMember } from "@/components/member/member-context";
import { readCreatorVerification } from "@/components/verification/verification-api";
import { readCreatorNetworks } from "./creator-profile-api";
import {
  feedRowsOf,
  HOME_FEED_SHOWN,
  type CreatorFeedRow,
  type CreatorHomeMode,
} from "./creator-home-view";

/** The feed: being read, read, or not readable (and why: a suspended profile, a read too soon, a failure). */
export type FeedZone =
  | { kind: "loading" }
  | { kind: "ready"; cards: readonly OpenCampaignCard[] }
  | { kind: "failed"; failure: FeedFailure };

/** « À faire »: what its lines are made from. */
export type TodoSource = {
  networks: readonly CreatorNetworkLine[];
  verification: readonly CreatorVerificationLine[];
};

export type TodoZone =
  | { kind: "loading" }
  | { kind: "ready"; source: TodoSource }
  | { kind: "unavailable" };

export type CreatorHomeData = {
  feed: FeedZone;
  /** The lines shown, as many as the view holds (two on a first visit, three once published). */
  rows: readonly CreatorFeedRow[];
  /** The logo of each brand that has one, as a `data:` source; absent: the plate shows the initials, silently. */
  logos: Readonly<Record<string, string>>;
  todo: TodoZone;
  reloadFeed: () => void;
  reloadTodo: () => void;
};

const LOADING = { kind: "loading" } as const;

export function useCreatorHome(mode: CreatorHomeMode | null): CreatorHomeData {
  const { signedOut } = useMember();
  const [feed, setFeed] = useState<FeedZone>(LOADING);
  const [todo, setTodo] = useState<TodoZone>(LOADING);
  const [logos, setLogos] = useState<Readonly<Record<string, string>>>({});
  const [feedKey, setFeedKey] = useState(0);
  const [todoKey, setTodoKey] = useState(0);
  const readsFeed = mode === "first" || mode === "active";
  const readsTodo = mode === "active";
  const shown =
    mode === "active" ? HOME_FEED_SHOWN.active : HOME_FEED_SHOWN.first;

  useEffect(() => {
    if (!readsFeed) {
      return;
    }
    let wanted = true;
    // The read starts at the mount and at a retry; its answer is the state of the zone.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFeed(LOADING);
    void readOpenCampaigns("recent", 1).then((result) => {
      if (!wanted) {
        return;
      }
      if (result.kind === "ok") {
        setFeed({ kind: "ready", cards: result.data.items });
      } else if (result.kind === "unauthenticated") {
        signedOut(null);
      } else {
        setFeed({ kind: "failed", failure: feedFailureOf(result) });
      }
    });
    return () => {
      wanted = false;
    };
  }, [readsFeed, feedKey, signedOut]);

  const rows = useMemo(
    () => (feed.kind === "ready" ? feedRowsOf(feed.cards, shown) : []),
    [feed, shown],
  );

  // One call per brand with a logo, at most `shown` of them, in parallel; a refusal or a brand without one stays silent.
  useEffect(() => {
    const wanted = rows.filter((row) => row.hasLogo);
    if (wanted.length === 0) {
      return;
    }
    let current = true;
    for (const row of wanted) {
      void readOpenCampaignBrandLogo(row.id).then((result) => {
        if (current && result.kind === "ok" && result.data.logo !== null) {
          const { logo } = result.data;
          setLogos((known) => ({
            ...known,
            [row.id]: `data:${logo.contentType};base64,${logo.data}`,
          }));
        }
      });
    }
    return () => {
      current = false;
    };
  }, [rows]);

  useEffect(() => {
    if (!readsTodo) {
      return;
    }
    let wanted = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTodo(LOADING);
    void Promise.all([readCreatorNetworks(), readCreatorVerification()]).then(
      ([networks, verification]) => {
        if (!wanted) {
          return;
        }
        if (
          networks.kind === "unauthenticated" ||
          verification.kind === "unauthenticated"
        ) {
          signedOut(null);
        } else if (networks.kind === "ok" && verification.kind === "ok") {
          setTodo({
            kind: "ready",
            source: {
              networks: networks.data.lines,
              verification: verification.data.lines,
            },
          });
        } else {
          setTodo({ kind: "unavailable" });
        }
      },
    );
    return () => {
      wanted = false;
    };
  }, [readsTodo, todoKey, signedOut]);

  const reloadFeed = useCallback(() => setFeedKey((key) => key + 1), []);
  const reloadTodo = useCallback(() => setTodoKey((key) => key + 1), []);
  return { feed, rows, logos, todo, reloadFeed, reloadTodo };
}
