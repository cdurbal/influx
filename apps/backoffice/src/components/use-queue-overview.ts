"use client";

// The one read of GET /v1/bo/queues/overview (jalons/ruj/modele-archi.md §1; 15 RG17): the shell alone reads
// it, the rail and the screens take it from the context. Read once the session is there, at each change of
// path (a query alone reads nothing again) and when asked by `refresh` (a decision, « Actualiser »). No
// timer, no read on focus. An answer overtaken by a later read is dropped; a failed one keeps the last
// answer and says so.
import type { QueueOverviewResponse } from "@influx/contracts/backoffice-queues";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { readQueueOverview } from "./backoffice-api";

export type QueueOverviewState = {
  /** The last answer served; null before the first. */
  overview: QueueOverviewResponse | null;
  /** The last read failed: `overview` is older, its instant says of when. */
  failed: boolean;
  refresh: () => void;
};

export const QueueOverviewContext = createContext<QueueOverviewState>({
  overview: null,
  failed: false,
  refresh: () => undefined,
});

/** The counters as the shell holds them. */
export function useQueueOverview(): QueueOverviewState {
  return useContext(QueueOverviewContext);
}

/** The reading itself, for the shell alone; nothing is read while `enabled` is false. */
export function useQueueOverviewRead(
  enabled: boolean,
  pathname: string,
): QueueOverviewState {
  const [answer, setAnswer] = useState<{
    overview: QueueOverviewResponse | null;
    failed: boolean;
  }>({ overview: null, failed: false });
  const [asked, setAsked] = useState(0);
  const refresh = useCallback(() => setAsked((count) => count + 1), []);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    let current = true;
    void readQueueOverview().then((result) => {
      // The read of the session sends an ended session back to sign-in.
      if (!current || result.kind === "unauthenticated") {
        return;
      }
      setAnswer((last) =>
        result.kind === "ok"
          ? { overview: result.data, failed: false }
          : { overview: last.overview, failed: true },
      );
    });
    return () => {
      current = false;
    };
  }, [enabled, pathname, asked]);

  return { ...answer, refresh };
}
