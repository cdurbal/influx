"use client";

// The two reads "Mes vérifications" and the ownership journey share (docs/mvp/08 RG13; E14.1, E14.2;
// jalons/rui, line 02): the networks of the profile (their handle and link) and the verification of the
// creator (use-creator-verification.ts). GET only: a visit never creates a request (E14-Q2). The page is
// ready once both answered; a first read that fails says so, and "Réessayer" asks both again. Nothing is
// kept in the browser's storage (D37).
import type { CreatorNetworksResponse } from "@influx/contracts/creator-profile";
import { useCallback, useEffect, useRef, useState } from "react";
import { readCreatorNetworks } from "@/components/creator-profile/creator-profile-api";
import {
  useCreatorVerification,
  type CreatorVerificationState,
} from "./use-creator-verification";

export type VerificationHubState = Omit<CreatorVerificationState, "phase"> & {
  phase: CreatorVerificationState["phase"];
  /** The network lines of the profile, empty until read. */
  networkLines: CreatorNetworksResponse["lines"];
};

export function useVerificationHub(options: {
  /** The session ended while the page was open: the shell shows "signed out". */
  onSignedOut: () => void;
}): VerificationHubState {
  const verification = useCreatorVerification(options);
  const [networks, setNetworks] = useState<{
    phase: CreatorVerificationState["phase"];
    lines: CreatorNetworksResponse["lines"];
  }>({ phase: "loading", lines: [] });
  const signedOutRef = useRef(options.onSignedOut);
  useEffect(() => {
    signedOutRef.current = options.onSignedOut;
  }, [options.onSignedOut]);

  const readNetworks = useCallback(async (): Promise<boolean> => {
    const result = await readCreatorNetworks();
    if (result.kind === "ok") {
      setNetworks({ phase: "ready", lines: result.data.lines });
      return true;
    }
    if (result.kind === "unauthenticated") {
      signedOutRef.current();
    } else {
      setNetworks((last) => ({ ...last, phase: "unavailable" }));
    }
    return false;
  }, []);

  useEffect(() => {
    // The read starts once, at the mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void readNetworks();
  }, [readNetworks]);

  const retryVerification = verification.retry;
  const retry = useCallback(async (): Promise<boolean> => {
    setNetworks({ phase: "loading", lines: [] });
    const [read, again] = await Promise.all([
      readNetworks(),
      retryVerification(),
    ]);
    return read && again;
  }, [readNetworks, retryVerification]);

  const phases = [networks.phase, verification.phase];
  return {
    ...verification,
    phase: phases.includes("unavailable")
      ? "unavailable"
      : phases.includes("loading")
        ? "loading"
        : "ready",
    networkLines: networks.lines,
    retry,
  };
}
