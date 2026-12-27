"use client";

// One read repeated by the cadence of the conversations (archives/jalons/l4g/modele.md §2, D132), outside the components
// (CLAUDE.md §5): the first read gives the screen its state, the next ones replace the value without going back to
// loading, a failure after the first answer keeps what is shown and doubles the delay (agent-conversations-view.ts).
// A hidden tab and an offline browser stop the clock; the return of either reads again at once. A read that CHANGES
// (another search) starts from loading, never from the answer to the previous question. Nothing is decided here: the
// value is the API's, as the relay validated it.
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { pollDelayOf } from "./agent-conversations-view";

export type AgentLoad<Value> =
  | { phase: "loading" }
  | { phase: "ready"; value: Value }
  | { phase: "missing" }
  | { phase: "failed" };

export type AgentPoll<Value> = {
  load: AgentLoad<Value>;
  /** Whether the browser says it is online: the clock is stopped while it is not. */
  online: boolean;
  /** Reads again at once and goes back to loading (the retry of a failed first read). */
  reload: () => void;
  /** Reads again at once and keeps what is shown meanwhile (after a gesture or a send). */
  refresh: () => void;
};

/** Whether the browser says it is online. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  return online;
}

type Settled<Value> = {
  answerTo: () => Promise<RelayResult<Value>>;
  load: Exclude<AgentLoad<Value>, { phase: "loading" }>;
};

/**
 * `read` must keep its identity between renders (a `useCallback` of its inputs): a new one starts a new run from
 * loading. `baseMs` is the cadence of what the screen shows.
 */
export function useAgentPoll<Value>(
  read: () => Promise<RelayResult<Value>>,
  baseMs: number,
): AgentPoll<Value> {
  const router = useRouter();
  const online = useOnline();
  const [settled, setSettled] = useState<Settled<Value> | null>(null);
  const [run, setRun] = useState(0);

  useEffect(() => {
    let live = true;
    let failures = 0;
    let reading = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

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
        router.replace("/");
        return;
      }
      if (result.kind === "ok") {
        failures = 0;
        setSettled({
          answerTo: read,
          load: { phase: "ready", value: result.data },
        });
      } else {
        failures += 1;
        const missing = result.code === "not_found";
        // After a first answer the screen keeps what it shows; a thread that is gone says so.
        setSettled((current) =>
          !missing &&
          current !== null &&
          current.answerTo === read &&
          current.load.phase === "ready"
            ? current
            : {
                answerTo: read,
                load: { phase: missing ? "missing" : "failed" },
              },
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

    document.addEventListener("visibilitychange", onVisibility);
    if (online) {
      void tick();
    }
    return () => {
      live = false;
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [read, baseMs, online, run, router]);

  const reload = useCallback(() => {
    setSettled(null);
    setRun((count) => count + 1);
  }, []);

  const refresh = useCallback(() => {
    setRun((count) => count + 1);
  }, []);

  return {
    refresh,
    load:
      settled === null || settled.answerTo !== read
        ? { phase: "loading" }
        : settled.load,
    online,
    reload,
  };
}
