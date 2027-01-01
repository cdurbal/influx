"use client";

// The read of the creator's own scores (docs/mvp/jalons/sah/modele.md §3): one `GET /v1/me/social/scores` at the first
// draw, again on « Réessayer ». A lost session leaves the page (the member context); a failed read says so and keeps
// what was already shown. Nothing is kept in the browser's storage (D37); no polling.
import type { CreatorScoreView } from "@influx/contracts/scoring";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMember } from "@/components/member/member-context";
import { readSocialScores } from "./social-scores-api";

export type SocialScoresState = {
  phase: "loading" | "ready" | "unavailable";
  /** The scores as served; null until the first read ends. */
  view: CreatorScoreView | null;
  retry: () => void;
};

export function useSocialScores(): SocialScoresState {
  const { signedOut } = useMember();
  const [phase, setPhase] = useState<SocialScoresState["phase"]>("loading");
  const [view, setView] = useState<CreatorScoreView | null>(null);
  const alive = useRef(true);
  const signedOutRef = useRef(signedOut);
  useEffect(() => {
    signedOutRef.current = signedOut;
  }, [signedOut]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const read = useCallback(async () => {
    const result = await readSocialScores();
    if (!alive.current) {
      return;
    }
    if (result.kind === "ok") {
      setView(result.data);
      setPhase("ready");
    } else if (result.kind === "unauthenticated") {
      signedOutRef.current(null);
    } else {
      setPhase((before) => (before === "ready" ? before : "unavailable"));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the read of the page, at its first draw
    void read();
  }, [read]);

  const retry = useCallback(() => {
    setPhase("loading");
    void read();
  }, [read]);

  return { phase, view, retry };
}
