"use client";

// The one read of GET /v1/bo/queues/overview (jalons/ruj/modele-archi.md §1; 15 RG17): the shell alone reads
// it, the rail and the screens take it from the context. Read once the session is there, at each change of
// path (a query alone reads nothing again) and when asked by `refresh` (a decision, « Actualiser »). No
// timer, no read on focus. An answer overtaken by a later read is dropped; a failed one keeps the last
// answer and says so. It also holds which figures « Actualiser » found changed, so that the rail and the
// dashboard light them together (E04-Q15); they go with the page.
import type { QueueOverviewResponse } from "@influx/contracts/backoffice-queues";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { readQueueOverview } from "./backoffice-api";

export type QueueOverviewState = {
  /** The last answer served; null before the first. */
  overview: QueueOverviewResponse | null;
  /** The last read failed: `overview` is older, its instant says of when. */
  failed: boolean;
  /** Reads again; the answer, or null when the read failed or a later one overtook it. */
  refresh: () => Promise<QueueOverviewResponse | null>;
  flashed: Flashed;
  /** Lights these figures, until the next refresh or the next page. */
  flash: (keys: ReadonlySet<string>) => void;
};

/** The figures to light, by name; `run` counts the refreshes, so that the light plays again. */
export type Flashed = { run: number; keys: ReadonlySet<string> };

export const NOTHING_FLASHED: Flashed = { run: 0, keys: new Set<string>() };

export const QueueOverviewContext = createContext<QueueOverviewState>({
  overview: null,
  failed: false,
  refresh: () => Promise.resolve(null),
  flashed: NOTHING_FLASHED,
  flash: () => undefined,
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
  const [flashed, setFlashed] = useState<Flashed>(NOTHING_FLASHED);
  const [flashedPath, setFlashedPath] = useState(pathname);
  if (flashedPath !== pathname) {
    setFlashedPath(pathname);
    setFlashed((last) => ({ run: last.run, keys: NOTHING_FLASHED.keys }));
  }
  // The number of the last read asked for: the answer of an earlier one is dropped.
  const turn = useRef(0);

  const refresh = useCallback(async () => {
    turn.current += 1;
    const own = turn.current;
    const result = await readQueueOverview();
    // The read of the session sends an ended session back to sign-in.
    if (own !== turn.current || result.kind === "unauthenticated") {
      return null;
    }
    setAnswer((last) =>
      result.kind === "ok"
        ? { overview: result.data, failed: false }
        : { overview: last.overview, failed: true },
    );
    return result.kind === "ok" ? result.data : null;
  }, []);

  const flash = useCallback((keys: ReadonlySet<string>) => {
    setFlashed((last) => ({ run: last.run + 1, keys }));
  }, []);

  useEffect(() => {
    if (enabled) {
      void refresh();
    }
  }, [enabled, pathname, refresh]);

  return { ...answer, refresh, flashed, flash };
}
