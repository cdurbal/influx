"use client";

// The reads and the gestures of the official connection (archives/jalons/sae, line 04; docs/social-apis/03 §3.A to §3.E): one
// read of `GET /v1/me/social/connections` shared by the lines of a page, then the four gestures — connect (the address of
// the consent screen, followed once its scopes are read), refresh, disconnect — each one call and nothing else, and the
// notice of the return of the consent screen, read once from the address and taken out of it without a reload. Nothing is
// kept in the browser's storage (D37); no polling (a refresh is asked, then the page waits for the next read).
import type {
  OAuthReturnContext,
  SocialConnectionSummary,
  SocialProviderPublic,
} from "@influx/contracts/social";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMember } from "@/components/member/member-context";
import {
  areScopesRead,
  isRefreshWaiting,
  oauthNoticeOf,
  OAUTH_STATUS_PARAMETER,
  waitAfterRateLimit,
  waitAfterSync,
  withoutOAuthStatus,
  type OAuthNotice,
  type RefreshWait,
} from "./social-connection-view";
import {
  disconnectSocialConnection,
  readSocialConnections,
  requestSocialSync,
  startSocialOAuth,
} from "./social-connections-api";

export type SocialGesture = "connect" | "refresh" | "disconnect";

export type SocialConnectionsState = {
  phase: "loading" | "ready" | "unavailable";
  connections: readonly SocialConnectionSummary[];
  providers: readonly SocialProviderPublic[];
  /** The gesture that runs, with the line or the connection it concerns; one at a time. */
  busy: { gesture: SocialGesture; id: string } | null;
  /** The last gesture failed (`social.failed`); cleared by the next one. */
  failed: boolean;
  /** The notice of the return of the consent screen; null when there was none, or once it is taken. */
  notice: OAuthNotice | null;
  /** The connections whose refresh was asked on this page, with what is known of the wait before the next one. */
  refreshes: Readonly<Record<string, RefreshWait>>;
  isWaiting: (connectionId: string) => boolean;
  retry: () => void;
  connect: (
    lineId: string,
    networkCode: string,
    returnContext: OAuthReturnContext,
  ) => Promise<void>;
  refresh: (connectionId: string) => Promise<void>;
  /** True once the connection is ended and the list read again. */
  disconnect: (connectionId: string) => Promise<boolean>;
};

export function useSocialConnections(options: {
  /** False on a page that holds no YouTube line: nothing is read. */
  enabled: boolean;
}): SocialConnectionsState {
  const { enabled } = options;
  const { signedOut } = useMember();
  const [phase, setPhase] =
    useState<SocialConnectionsState["phase"]>("loading");
  const [connections, setConnections] = useState<
    readonly SocialConnectionSummary[]
  >([]);
  const [providers, setProviders] = useState<readonly SocialProviderPublic[]>(
    [],
  );
  const [busy, setBusy] = useState<SocialConnectionsState["busy"]>(null);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState<OAuthNotice | null>(null);
  const [refreshes, setRefreshes] = useState<Record<string, RefreshWait>>({});
  // the instant the waits are judged at: set when a gesture ends, never ticking (no polling)
  const [now, setNow] = useState(() => new Date());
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

  const read = useCallback(async (): Promise<boolean> => {
    const result = await readSocialConnections();
    if (!alive.current) {
      return false;
    }
    if (result.kind === "ok") {
      setConnections(result.data.connections);
      setProviders(result.data.providers);
      setPhase("ready");
      return true;
    }
    if (result.kind === "unauthenticated") {
      signedOutRef.current(null);
      return false;
    }
    setPhase((before) => (before === "ready" ? before : "unavailable"));
    return false;
  }, []);

  useEffect(() => {
    if (enabled) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the one read of the page, at its first draw
      void read();
    }
  }, [enabled, read]);

  // The return of the consent screen: the status is read once, then the address is rewritten without it, no reload
  useEffect(() => {
    if (!enabled) {
      return;
    }
    const search = window.location.search;
    const status = new URLSearchParams(search).get(OAUTH_STATUS_PARAMETER);
    if (status === null) {
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address is read once, after the first draw (no mismatch)
    setNotice(oauthNoticeOf(status));
    const rest = withoutOAuthStatus(search);
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${rest}${window.location.hash}`,
    );
  }, [enabled]);

  /** One gesture at a time: its call, its failure written, its end. */
  const run = useCallback(
    async <Value>(
      gesture: SocialGesture,
      id: string,
      call: () => Promise<Value | null>,
    ): Promise<Value | null> => {
      if (running.current) {
        return null;
      }
      running.current = true;
      setBusy({ gesture, id });
      setFailed(false);
      try {
        return await call();
      } finally {
        running.current = false;
        if (alive.current) {
          setBusy(null);
          setNow(new Date());
        }
      }
    },
    [],
  );

  const connect = useCallback(
    async (
      lineId: string,
      networkCode: string,
      returnContext: OAuthReturnContext,
    ) => {
      await run("connect", lineId, async () => {
        const result = await startSocialOAuth(
          networkCode,
          lineId,
          returnContext,
        );
        if (result.kind === "unauthenticated") {
          signedOutRef.current(null);
          return null;
        }
        // the consent screen never asks more than the page has said: a scope that was not read stops the departure
        if (
          result.kind !== "ok" ||
          !areScopesRead(result.data.requestedScopes)
        ) {
          setFailed(true);
          return null;
        }
        window.location.assign(result.data.authorizationUrl);
        return true;
      });
    },
    [run],
  );

  const refresh = useCallback(
    async (connectionId: string) => {
      await run("refresh", connectionId, async () => {
        const result = await requestSocialSync(connectionId);
        const at = new Date();
        if (result.kind === "unauthenticated") {
          signedOutRef.current(null);
        } else if (result.kind === "ok") {
          setRefreshes((before) => ({
            ...before,
            [connectionId]: waitAfterSync(result.data.nextAvailableAt),
          }));
        } else if (result.code === "rate_limited") {
          setRefreshes((before) => ({
            ...before,
            [connectionId]: waitAfterRateLimit(result.retryAfterSeconds, at),
          }));
        } else {
          setFailed(true);
        }
        return null;
      });
    },
    [run],
  );

  const disconnect = useCallback(
    async (connectionId: string): Promise<boolean> => {
      const done = await run("disconnect", connectionId, async () => {
        const result = await disconnectSocialConnection(connectionId);
        if (result.kind === "unauthenticated") {
          signedOutRef.current(null);
          return null;
        }
        if (result.kind !== "ok") {
          setFailed(true);
          return null;
        }
        await read();
        return true;
      });
      return done === true;
    },
    [run, read],
  );

  const isWaiting = useCallback(
    (connectionId: string) =>
      isRefreshWaiting(refreshes[connectionId] ?? null, now),
    [refreshes, now],
  );

  const retry = useCallback(() => {
    setPhase("loading");
    void read();
  }, [read]);

  return {
    phase,
    connections,
    providers,
    busy,
    failed,
    notice,
    refreshes,
    isWaiting,
    retry,
    connect,
    refresh,
    disconnect,
  };
}
