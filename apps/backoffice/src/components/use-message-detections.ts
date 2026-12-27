"use client";

// The detections of the member messages of a thread, read one message at a time through the logged door
// (docs/mvp/12 RG45, RG49, RG50; 03 C(26); jalons/l4h/modele.md §3, §8; L4H-10), outside the components (CLAUDE.md §5).
// The messages are asked for once each, a few at a time, never on a clock: a message already asked for is not asked
// again, and a message that arrives later is. The door answers an address that does not exist for a message the
// session may not read the detections of (an agent's message for an agent, a thread he does not follow): nothing is
// shown then, as if there were none. A detection is never told to the author nor to the reader of the message: this
// hook serves the agent's screen only.
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  DetectionReviewOutcome,
  DetectionRow,
} from "@influx/contracts/backoffice-safety";
import { readMessageDetections } from "./backoffice-api";
import { reviewedRow } from "./contact-detections-view";

export type MessageDetectionsState =
  | { phase: "loading" }
  | { phase: "failed" }
  | { phase: "ready"; detections: readonly DetectionRow[] };

/** How many messages are read at once (each read is a line of the journal of reads). */
export const DETECTION_READ_PARALLEL = 3;

export type MessageDetections = {
  byMessage: Readonly<Record<string, MessageDetectionsState>>;
  /** Asks again for a message whose read failed. */
  retry: (messageId: string) => void;
  /** Records a classification the door confirmed, so that the line shows it without another read. */
  reviewed: (
    messageId: string,
    detectionId: string,
    outcome: DetectionReviewOutcome,
    reviewedAt: string,
  ) => void;
};

export function useMessageDetections(
  messageIds: readonly string[],
): MessageDetections {
  const router = useRouter();
  const [byMessage, setByMessage] = useState<
    Readonly<Record<string, MessageDetectionsState>>
  >({});
  const asked = useRef<Set<string>>(new Set());
  const queue = useRef<string[]>([]);
  const running = useRef(0);
  const live = useRef(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  // The pump calls itself when a read ends; it reaches itself through a ref set before the reads start.
  const pumpRef = useRef<() => void>(() => {});
  const pump = useCallback(() => {
    while (
      running.current < DETECTION_READ_PARALLEL &&
      queue.current.length > 0
    ) {
      const messageId = queue.current.shift();
      if (messageId === undefined) {
        break;
      }
      running.current += 1;
      void readMessageDetections(messageId).then((result) => {
        running.current -= 1;
        if (live.current) {
          if (result.kind === "unauthenticated") {
            router.replace("/");
          } else {
            setByMessage((current) => ({
              ...current,
              [messageId]:
                result.kind === "ok"
                  ? { phase: "ready", detections: result.data.detections }
                  : result.code === "not_found"
                    ? { phase: "ready", detections: [] }
                    : { phase: "failed" },
            }));
          }
        }
        pumpRef.current();
      });
    }
  }, [router]);
  useEffect(() => {
    pumpRef.current = pump;
  }, [pump]);

  const key = messageIds.join(",");
  useEffect(() => {
    const fresh = messageIds.filter((id) => !asked.current.has(id));
    if (fresh.length === 0) {
      return;
    }
    for (const id of fresh) {
      asked.current.add(id);
    }
    queue.current.push(...fresh);
    pump();
    // `key` stands for the list of ids; `attempt` for a retry
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt, pump]);

  const retry = useCallback((messageId: string) => {
    asked.current.delete(messageId);
    setByMessage((current) => ({
      ...current,
      [messageId]: { phase: "loading" },
    }));
    setAttempt((count) => count + 1);
  }, []);

  const reviewed = useCallback(
    (
      messageId: string,
      detectionId: string,
      outcome: DetectionReviewOutcome,
      reviewedAt: string,
    ) =>
      setByMessage((current) => {
        const state = current[messageId];
        if (state?.phase !== "ready") {
          return current;
        }
        return {
          ...current,
          [messageId]: {
            phase: "ready",
            detections: state.detections.map((row) =>
              row.id === detectionId
                ? reviewedRow(row, outcome, reviewedAt)
                : row,
            ),
          },
        };
      }),
    [],
  );

  return { byMessage, retry, reviewed };
}
