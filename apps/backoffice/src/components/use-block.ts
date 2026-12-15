"use client";

// One block of a screen and its read: its last answer, whether the last read failed, and `reload`. Each
// block loads, fails and reads again on its own (E04.1-CA21). A failed read keeps the last answer; an
// answer overtaken by a later read is dropped.
import type { RelayResult } from "@influx/web-platform/relay-client";
import { useCallback, useEffect, useRef, useState } from "react";

export type Block<T> = {
  data: T | null;
  failed: boolean;
  /** Reads again; the answer, or null when the read failed or a later one overtook it. */
  reload: () => Promise<T | null>;
};

/** `read` keeps its identity from one draw to the next; nothing is read while `enabled` is false. */
export function useBlock<T>(
  read: () => Promise<RelayResult<T>>,
  enabled = true,
): Block<T> {
  const [block, setBlock] = useState<{ data: T | null; failed: boolean }>({
    data: null,
    failed: false,
  });
  const turn = useRef(0);

  const reload = useCallback(async () => {
    turn.current += 1;
    const own = turn.current;
    const result = await read();
    // The read of the session sends an ended session back to sign-in.
    if (own !== turn.current || result.kind === "unauthenticated") {
      return null;
    }
    setBlock((last) =>
      result.kind === "ok"
        ? { data: result.data, failed: false }
        : { data: last.data, failed: true },
    );
    return result.kind === "ok" ? result.data : null;
  }, [read]);

  useEffect(() => {
    if (enabled) {
      void reload();
    }
  }, [enabled, reload]);

  return { ...block, reload };
}
