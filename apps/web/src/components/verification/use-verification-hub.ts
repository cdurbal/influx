"use client";

// The reads « Mes réseaux » and the ownership journey share (docs/mvp/08 RG13; E14.1, E14.2; jalons/rui,
// line 02; D107): the networks of the profile (their handle, link, figures and audience) and the verification of the
// creator (use-creator-verification.ts); « Mes réseaux » reads the profile too (`withProfile`: its status and its
// changes in review, `GET /v1/me/creator-profile`, an existing route). GET only: a visit never creates a request
// (E14-Q2). The page is ready once every read answered; a first read that fails says so, and "Réessayer" asks them all
// again. Nothing is kept in the browser's storage (D37).
import type {
  CreatorNetworksResponse,
  CreatorProfileResponse,
} from "@influx/contracts/creator-profile";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  readCreatorNetworks,
  readCreatorProfile,
} from "@/components/creator-profile/creator-profile-api";
import {
  useCreatorVerification,
  type CreatorVerificationState,
} from "./use-creator-verification";
import type { NetworksProfile } from "./verification-hub-view";

type Phase = CreatorVerificationState["phase"];

export type VerificationHubState = Omit<CreatorVerificationState, "phase"> & {
  phase: Phase;
  /** The network lines of the profile, empty until read. */
  networkLines: CreatorNetworksResponse["lines"];
  /** The status of the profile and its changes in review; null until read, and on a screen that does not ask. */
  profile: NetworksProfile | null;
};

const profileOf = ({
  status,
  pendingRevisions,
}: CreatorProfileResponse): NetworksProfile => ({ status, pendingRevisions });

export function useVerificationHub(options: {
  /** The session ended while the page was open: the shell shows "signed out". */
  onSignedOut: () => void;
  /** « Mes réseaux »: the profile is read with the two others, and the page waits for it. */
  withProfile?: boolean;
}): VerificationHubState {
  const withProfile = options.withProfile ?? false;
  const verification = useCreatorVerification(options);
  const [networks, setNetworks] = useState<{
    phase: Phase;
    lines: CreatorNetworksResponse["lines"];
  }>({ phase: "loading", lines: [] });
  const [profile, setProfile] = useState<{
    phase: Phase;
    data: NetworksProfile | null;
  }>({ phase: withProfile ? "loading" : "ready", data: null });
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

  const readProfile = useCallback(async (): Promise<boolean> => {
    if (!withProfile) {
      return true;
    }
    const result = await readCreatorProfile();
    if (result.kind === "ok") {
      setProfile({ phase: "ready", data: profileOf(result.data) });
      return true;
    }
    if (result.kind === "unauthenticated") {
      signedOutRef.current();
    } else {
      setProfile((last) => ({ ...last, phase: "unavailable" }));
    }
    return false;
  }, [withProfile]);

  useEffect(() => {
    // The reads start once, at the mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void Promise.all([readNetworks(), readProfile()]);
  }, [readNetworks, readProfile]);

  const retryVerification = verification.retry;
  const retry = useCallback(async (): Promise<boolean> => {
    setNetworks({ phase: "loading", lines: [] });
    if (withProfile) {
      setProfile({ phase: "loading", data: null });
    }
    const [read, again, profileRead] = await Promise.all([
      readNetworks(),
      retryVerification(),
      readProfile(),
    ]);
    return read && again && profileRead;
  }, [readNetworks, retryVerification, readProfile, withProfile]);

  const phases = [networks.phase, verification.phase, profile.phase];
  return {
    ...verification,
    phase: phases.includes("unavailable")
      ? "unavailable"
      : phases.includes("loading")
        ? "loading"
        : "ready",
    networkLines: networks.lines,
    profile: profile.data,
    retry,
  };
}
