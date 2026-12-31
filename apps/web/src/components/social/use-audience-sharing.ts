"use client";

// The reads and the gestures of the demographic display consents of one line (archives/jalons/sae, line 05; docs/social-apis/04
// RG-CONF08): one read of the four consents, one read of the providers (for what each network offers), then one gesture
// at a time, each a `PATCH` that carries the one dimension acted on. The state shown is the one the server answers; a
// failed gesture is told and the state is read again. Nothing is kept in the browser's storage (D37); no polling.
import type {
  AudienceSharingConsent,
  AudienceSharingDimension,
  SocialProviderPublic,
} from "@influx/contracts/social";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMember } from "@/components/member/member-context";
import {
  readAudienceSharing,
  writeAudienceSharing,
} from "./audience-sharing-api";
import { sharingBodyOf } from "./audience-sharing-view";
import { readSocialConnections } from "./social-connections-api";

export type AudienceSharingState = {
  phase: "loading" | "ready" | "unavailable";
  consents: readonly AudienceSharingConsent[];
  providers: readonly SocialProviderPublic[];
  /** The dimension whose gesture runs; one at a time. */
  busy: AudienceSharingDimension | null;
  /** The last gesture failed (`audience.sharing.error`); cleared by the next one. */
  failed: boolean;
  retry: () => void;
  /** The consent as the server now holds it, or null when the gesture did not end. */
  toggle: (
    dimension: AudienceSharingDimension,
    shared: boolean,
  ) => Promise<AudienceSharingConsent | null>;
};

export function useAudienceSharing(lineId: string): AudienceSharingState {
  const { signedOut } = useMember();
  const [phase, setPhase] = useState<AudienceSharingState["phase"]>("loading");
  const [consents, setConsents] = useState<readonly AudienceSharingConsent[]>(
    [],
  );
  const [providers, setProviders] = useState<readonly SocialProviderPublic[]>(
    [],
  );
  const [busy, setBusy] = useState<AudienceSharingDimension | null>(null);
  const [failed, setFailed] = useState(false);
  const running = useRef(false);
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
    const result = await readAudienceSharing(lineId);
    if (!alive.current) {
      return;
    }
    if (result.kind === "ok") {
      setConsents(result.data.consents);
      setPhase("ready");
    } else if (result.kind === "unauthenticated") {
      signedOutRef.current(null);
    } else {
      setPhase((before) => (before === "ready" ? before : "unavailable"));
    }
  }, [lineId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the reads of the page, at its first draw
    void read();
    // what each network offers: a failed read leaves the switches of a hand-typed audience, never blocks the panel
    void readSocialConnections().then((result) => {
      if (alive.current && result.kind === "ok") {
        setProviders(result.data.providers);
      }
    });
  }, [read]);

  const toggle = useCallback(
    async (
      dimension: AudienceSharingDimension,
      shared: boolean,
    ): Promise<AudienceSharingConsent | null> => {
      if (running.current) {
        return null;
      }
      running.current = true;
      setBusy(dimension);
      setFailed(false);
      try {
        const result = await writeAudienceSharing(
          lineId,
          sharingBodyOf(dimension, shared),
        );
        if (!alive.current) {
          return null;
        }
        if (result.kind === "ok") {
          setConsents(result.data.consents);
          return (
            result.data.consents.find(
              (consent) => consent.dimension === dimension,
            ) ?? null
          );
        }
        if (result.kind === "unauthenticated") {
          signedOutRef.current(null);
          return null;
        }
        setFailed(true);
        // the state shown is the server's: read again what it holds
        await read();
        return null;
      } finally {
        running.current = false;
        if (alive.current) {
          setBusy(null);
        }
      }
    },
    [lineId, read],
  );

  const retry = useCallback(() => {
    setPhase("loading");
    void read();
  }, [read]);

  return { phase, consents, providers, busy, failed, retry, toggle };
}
