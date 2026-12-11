"use client";

// The queue of the deposit of the screenshots of an audience (docs/mvp/08 RG34, RG35, RG85, RG95; jalons/l2e, commit
// 19; moved out of use-audience-journey.ts by jalons/ruh, line 12, so that the page of a network on step 3 deposits the
// same way): the files go one after the other, each with its own state, and a file that fails never costs the others
// already deposited nor the request (RG95, CA67): the pieces shown are the API's, read again after each answer. Only a
// file the service did not take for lack of an answer stays in memory, to be sent again without choosing it again: its
// bytes alone, a `Blob` without a name (C64 slices each file it is given), dropped once sent. Nothing is decided here
// (the type is read in the bytes, the quotas and the cap are the database's) and nothing goes to the browser's storage
// (D37).
import { useCallback, useEffect, useRef, useState } from "react";
import { uploadVerificationEvidence } from "./verification-api";
import {
  evidenceFailureOf,
  evidenceFileProblem,
  type EvidenceFailure,
} from "./verification-view";

/** One file of the queue of the deposit, as the screen lists it until the API holds the piece. */
export type DepositAttempt = {
  key: number;
  /** The size the member chose, for the line of the list; never the name. */
  size: number;
  state: "waiting" | "sending" | "failed";
  failure: EvidenceFailure | null;
  /** The request the file goes to: a page that deposits on several lines lists each under its own. */
  requestId: string;
};

export type DepositQueue = {
  attempts: readonly DepositAttempt[];
  /** A file is being sent, or waits to be. */
  uploading: boolean;
  /** Whether the queue runs now (read by a gesture that must not start meanwhile). */
  isRunning: () => boolean;
  /** The files chosen by the member, as bytes without a name, sent one by one to the request. */
  choose: (requestId: string, files: readonly Blob[]) => void;
  /** Sends again a file the service did not take, to the request named. */
  retry: (requestId: string, key: number) => void;
  /** Takes a file off the list. */
  dismiss: (key: number) => void;
  /** Forgets every file of a request (withdrawn), or of every request. */
  clear: (requestId?: string) => void;
};

export function useDepositQueue(options: {
  /** Reads the lines again, the screen untouched meanwhile. */
  reload: () => Promise<boolean>;
  onSignedOut: () => void;
}): DepositQueue {
  const { reload, onSignedOut } = options;
  const [attempts, setAttempts] = useState<readonly DepositAttempt[]>([]);
  const [uploading, setUploading] = useState(false);

  // The queue lives in refs (a loop of awaits must read what the gestures wrote meanwhile); the state
  // above only mirrors it for the screen.
  const queue = useRef<DepositAttempt[]>([]);
  const files = useRef(new Map<number, Blob>());
  const pumping = useRef(false);
  const nextKey = useRef(1);
  const callbacks = useRef({ reload, onSignedOut });
  useEffect(() => {
    callbacks.current = { reload, onSignedOut };
  }, [reload, onSignedOut]);

  const publish = useCallback(() => {
    setAttempts([...queue.current]);
  }, []);

  const change = useCallback(
    (key: number, patch: Partial<DepositAttempt>) => {
      queue.current = queue.current.map((attempt) =>
        attempt.key === key ? { ...attempt, ...patch } : attempt,
      );
      publish();
    },
    [publish],
  );

  const drop = useCallback(
    (key: number) => {
      queue.current = queue.current.filter((attempt) => attempt.key !== key);
      files.current.delete(key);
      publish();
    },
    [publish],
  );

  const pump = useCallback(async (): Promise<void> => {
    if (pumping.current) {
      return;
    }
    pumping.current = true;
    setUploading(true);
    try {
      for (;;) {
        const next = queue.current.find(
          (attempt) => attempt.state === "waiting",
        );
        if (next === undefined) {
          break;
        }
        const file = files.current.get(next.key);
        if (file === undefined) {
          drop(next.key);
          continue;
        }
        change(next.key, { state: "sending", failure: null });
        const result = await uploadVerificationEvidence(next.requestId, file);
        if (result.kind === "ok") {
          // The piece is the API's now: the list shows it, not the attempt.
          await callbacks.current.reload();
          drop(next.key);
        } else if (result.kind === "unauthenticated") {
          queue.current = [];
          files.current.clear();
          publish();
          callbacks.current.onSignedOut();
          break;
        } else {
          const failure = evidenceFailureOf(result);
          if (!failure.retryable) {
            files.current.delete(next.key);
          }
          change(next.key, { state: "failed", failure });
          if (failure.reload) {
            await callbacks.current.reload();
          }
          if (failure.stopsQueue) {
            // None of the files waiting can succeed: they say the same thing and leave the queue.
            for (const waiting of queue.current.filter(
              (attempt) =>
                attempt.state === "waiting" &&
                attempt.requestId === next.requestId,
            )) {
              files.current.delete(waiting.key);
              change(waiting.key, { state: "failed", failure });
            }
          }
        }
      }
    } finally {
      pumping.current = false;
      setUploading(false);
    }
  }, [change, drop, publish]);

  const choose = useCallback(
    (requestId: string, chosen: readonly Blob[]) => {
      for (const file of chosen) {
        const key = nextKey.current;
        nextKey.current += 1;
        const problem = evidenceFileProblem(file.size);
        queue.current = [
          ...queue.current,
          {
            key,
            size: file.size,
            state: problem === null ? "waiting" : "failed",
            failure: problem,
            requestId,
          },
        ];
        if (problem === null) {
          files.current.set(key, file);
        }
      }
      publish();
      void pump();
    },
    [pump, publish],
  );

  const retry = useCallback(
    (requestId: string, key: number) => {
      if (pumping.current || !files.current.has(key)) {
        return;
      }
      change(key, { state: "waiting", failure: null, requestId });
      void pump();
    },
    [change, pump],
  );

  const clear = useCallback(
    (requestId?: string) => {
      for (const attempt of [...queue.current]) {
        if (requestId === undefined || attempt.requestId === requestId) {
          drop(attempt.key);
        }
      }
    },
    [drop],
  );

  const isRunning = useCallback(() => pumping.current, []);

  return {
    attempts,
    uploading,
    isRunning,
    choose,
    retry,
    dismiss: drop,
    clear,
  };
}
