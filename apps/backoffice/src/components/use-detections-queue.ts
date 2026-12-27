"use client";

// The detections to classify, read for the screen of the list (docs/mvp/12 RG47, RG50; 15 RG64, AL9; jalons/l4h/modele.md
// §3, §4, §8; L4H-10), outside the components (CLAUDE.md §5). The door has no list of detections of its own: the
// open AL9 alerts the session receives name the messages (an identifier, never a content, RG70), and the detections
// of each message are read through the logged door, a few at a time. A message that cannot be read is counted, never
// hidden: the list says it is incomplete. Nothing here masks or changes a message (D30).
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { DetectionRow } from "@influx/contracts/backoffice-safety";
import { readEventAlerts, readMessageDetections } from "./backoffice-api";
import {
  detectionMessagesOf,
  listRowsOf,
  messagePlacesOf,
  type DetectionListRow,
} from "./contact-detections-view";
import { DETECTION_READ_PARALLEL } from "./use-message-detections";

export type DetectionsQueue =
  | { phase: "loading" }
  | { phase: "failed"; limited: boolean }
  | {
      phase: "ready";
      rows: readonly DetectionListRow[];
      /** The messages whose detections could not be read: the list is then incomplete. */
      unreadable: number;
      /** More AL9 alerts than the screen reads at once. */
      capped: boolean;
    };

export function useDetectionsQueue(): {
  queue: DetectionsQueue;
  reload: () => void;
  /** A detection classified: its line leaves the list without another read. */
  classified: (detectionId: string) => void;
} {
  const router = useRouter();
  const [queue, setQueue] = useState<DetectionsQueue>({ phase: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    void (async () => {
      const alerts = await readEventAlerts();
      if (!live) {
        return;
      }
      if (alerts.kind === "unauthenticated") {
        router.replace("/");
        return;
      }
      if (alerts.kind === "failed") {
        setQueue({
          phase: "failed",
          limited: alerts.code === "rate_limited",
        });
        return;
      }
      const { ids, capped } = detectionMessagesOf(alerts.data.items);
      const places = messagePlacesOf(alerts.data.items);
      const reads: {
        messageId: string;
        detections: readonly DetectionRow[];
      }[] = [];
      let unreadable = 0;
      let signedOut = false;
      let next = 0;
      async function worker() {
        while (next < ids.length && live && !signedOut) {
          const messageId = ids[next];
          next += 1;
          if (messageId === undefined) {
            break;
          }
          const result = await readMessageDetections(messageId);
          if (result.kind === "unauthenticated") {
            signedOut = true;
          } else if (result.kind === "ok") {
            reads.push({ messageId, detections: result.data.detections });
          } else if (result.code !== "not_found") {
            unreadable += 1;
          }
        }
      }
      await Promise.all(
        Array.from({ length: DETECTION_READ_PARALLEL }, () => worker()),
      );
      if (!live) {
        return;
      }
      if (signedOut) {
        router.replace("/");
        return;
      }
      setQueue({
        phase: "ready",
        rows: listRowsOf(reads, places),
        unreadable,
        capped,
      });
    })();
    return () => {
      live = false;
    };
  }, [attempt, router]);

  const reload = useCallback(() => {
    setQueue({ phase: "loading" });
    setAttempt((count) => count + 1);
  }, []);

  const classified = useCallback(
    (detectionId: string) =>
      setQueue((current) =>
        current.phase === "ready"
          ? {
              ...current,
              rows: current.rows.filter((row) => row.id !== detectionId),
            }
          : current,
      ),
    [],
  );

  return { queue, reload, classified };
}
