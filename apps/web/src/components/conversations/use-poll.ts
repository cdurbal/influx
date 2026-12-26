"use client";

// One read repeated by the cadence of the conversations (archives/jalons/l4f/modele.md §1, D132), outside the components
// (CLAUDE.md §5): the first read gives the screen its state, the next ones replace the value without going back to
// loading, a failure after the first answer keeps what is shown and doubles the delay (conversations-cadence.ts).
// A hidden tab and an offline browser stop the clock; the return of either reads again at once. Nothing is decided
// here: the value is the API's, as the relay validated it.
import { useCallback, useEffect, useRef, useState } from "react";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { useOnline } from "@/components/auth/use-online";
import { useMember } from "@/components/member/member-context";
import type { Load } from "@/components/introductions/introductions-view";
import { pollDelayOf } from "./conversations-cadence";

export type Poll<Value> = {
  load: Load<Value>;
  /** Whether the browser says it is online: the clock is stopped while it is not. */
  online: boolean;
  /** Reads again at once and goes back to loading (the retry of a failed first read). */
  reload: () => void;
  /** Reads again at once without changing what is shown (after a send). */
  refresh: () => void;
};

/**
 * `read` must keep its identity between renders (a `useCallback` of its inputs): a new one starts a new run.
 * `baseMs` is the cadence of what the screen shows.
 */
export function usePoll<Value>(
  read: () => Promise<RelayResult<Value>>,
  baseMs: number,
): Poll<Value> {
  const { signedOut } = useMember();
  const online = useOnline();
  const [load, setLoad] = useState<Load<Value>>({ phase: "loading" });
  const [run, setRun] = useState(0);
  const tickRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let live = true;
    let failures = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let reading = false;

    const stop = () => {
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
    };
    const schedule = () => {
      stop();
      if (!live || !online || document.visibilityState === "hidden") {
        return;
      }
      timer = setTimeout(() => void tick(), pollDelayOf(baseMs, failures));
    };
    const tick = async () => {
      if (reading) {
        return;
      }
      reading = true;
      stop();
      const result = await read();
      reading = false;
      if (!live) {
        return;
      }
      if (result.kind === "unauthenticated") {
        signedOut(null);
        return;
      }
      if (result.kind === "ok") {
        failures = 0;
        setLoad({ phase: "ready", value: result.data });
      } else {
        failures += 1;
        // After a first answer the screen keeps what it shows; before it, it says it failed.
        setLoad((current) =>
          current.phase === "ready" ? current : { phase: "failed" },
        );
      }
      schedule();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        stop();
      } else {
        void tick();
      }
    };

    tickRef.current = () => void tick();
    document.addEventListener("visibilitychange", onVisibility);
    if (online) {
      void tick();
    }
    return () => {
      live = false;
      stop();
      tickRef.current = null;
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [read, baseMs, online, run, signedOut]);

  const reload = useCallback(() => {
    setLoad({ phase: "loading" });
    setRun((count) => count + 1);
  }, []);
  const refresh = useCallback(() => {
    tickRef.current?.();
  }, []);

  return { load, online, reload, refresh };
}
