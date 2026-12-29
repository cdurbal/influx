"use client";

// What awaits an answer, read once by the shell for the homes and the bell (docs/mvp/17 §6.5; jalons/l4k/
// vues-telephone.md §4). Read when the space opens, at each change of page and when the focus returns to the window
// (never polled: the route is bound per minute). The previous answer stays on screen while the next one is read, and
// an answer that could not be read keeps the last one rather than showing a false zero; with none, the state is
// « unavailable ». A session that ended is the shell's to see, not this hook's.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { readAttention } from "./attention-api";
import type { AttentionState } from "./attention-view";

export type AttentionRead = {
  state: AttentionState;
  /** « Réessayer » after an unreadable source. */
  reload: () => void;
};

export function useAttention(enabled: boolean, readKey: string): AttentionRead {
  const [held, setHeld] = useState<AttentionState>({ kind: "loading" });
  const current = useRef(true);

  useEffect(() => {
    current.current = true;
    return () => {
      current.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    const result = await readAttention();
    if (!current.current) {
      return;
    }
    setHeld((previous) =>
      result.kind === "ok"
        ? { kind: "ready", attention: result.data }
        : previous.kind === "ready"
          ? previous
          : { kind: "unavailable" },
    );
  }, []);

  useEffect(() => {
    if (enabled) {
      void load();
    }
  }, [enabled, readKey, load]);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void load();
      }
    };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled, load]);

  const reload = useCallback(() => {
    setHeld({ kind: "loading" });
    void load();
  }, [load]);

  return useMemo(() => ({ state: held, reload }), [held, reload]);
}
