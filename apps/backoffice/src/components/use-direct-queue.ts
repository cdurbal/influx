"use client";

// Queue 16 read for the screen (docs/mvp/12 RG147 to RG152; jalons/l4j/modele.md §2, §8; L4J-09), outside the
// components (CLAUDE.md §5): one read of the served queue, read again after a take or a stale refusal. Nothing is
// recomputed here: apps/api serves the rows, their order and their figures.
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { readDirectQueue } from "./backoffice-api";
import { viewOf, type DirectQueueView } from "./direct-queue-view";

export type DirectQueue =
  | { phase: "loading" }
  | { phase: "failed"; limited: boolean }
  | { phase: "ready"; view: DirectQueueView };

export function useDirectQueue(): { queue: DirectQueue; reload: () => void } {
  const router = useRouter();
  const [queue, setQueue] = useState<DirectQueue>({ phase: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    void (async () => {
      const result = await readDirectQueue();
      if (!live) {
        return;
      }
      if (result.kind === "unauthenticated") {
        router.replace("/");
        return;
      }
      if (result.kind === "failed") {
        setQueue({ phase: "failed", limited: result.code === "rate_limited" });
        return;
      }
      setQueue({ phase: "ready", view: viewOf(result.data) });
    })();
    return () => {
      live = false;
    };
  }, [attempt, router]);

  const reload = useCallback(() => {
    setQueue({ phase: "loading" });
    setAttempt((count) => count + 1);
  }, []);

  return { queue, reload };
}
