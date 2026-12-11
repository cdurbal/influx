"use client";

// The gestures of the audience journey of a creator (docs/mvp/08 RG12, RG34, RG35, RG85, RG95; jalons/l2e,
// commit 19), outside the components (CLAUDE.md §5): open the request of the audience, deposit its
// pieces one file per call, withdraw a piece, send the request, withdraw the request. The deposit is the
// queue of use-deposit-queue.ts (jalons/ruh, line 12), shared with the page of a network on step 3: a file
// that fails never costs the others nor the request (RG95, CA67). Nothing is decided here (the type is read
// in the bytes, the quotas and the cap are the database's) and nothing goes to the browser's storage (D37).
import { useCallback } from "react";
import { useDepositQueue, type DepositAttempt } from "./use-deposit-queue";
import { useGestureRunner } from "./use-gesture-runner";
import {
  cancelVerificationRequest,
  openVerificationRequest,
  removeVerificationEvidence,
  submitVerificationRequest,
} from "./verification-api";
import type { Failure } from "./verification-view";

export type { DepositAttempt } from "./use-deposit-queue";

export type AudienceGesture = "start" | "submit" | "cancel" | "remove";

export type AudienceJourneyGestures = {
  /** The gesture running, `upload` while the queue sends; null at rest: the buttons say it and refuse a second one. */
  busy: AudienceGesture | "upload" | null;
  /** What the last refused call means, null once another gesture starts. */
  failure: Failure | null;
  attempts: readonly DepositAttempt[];
  start: () => void;
  submit: (requestId: string) => void;
  cancel: (requestId: string) => void;
  removePiece: (requestId: string, evidenceId: string) => void;
  /** The files chosen by the member, as bytes without a name, sent one by one to the request. */
  choose: (requestId: string, files: readonly Blob[]) => void;
  /** Sends again a file the service did not take. */
  retry: (requestId: string, key: number) => void;
  /** Takes a failed file off the list. */
  dismiss: (key: number) => void;
};

export function useAudienceJourney(options: {
  networkCode: string;
  /** Reads the lines again, the screen untouched meanwhile. */
  reload: () => Promise<boolean>;
  onSignedOut: () => void;
}): AudienceJourneyGestures {
  const { networkCode, reload, onSignedOut } = options;
  const runner = useGestureRunner<AudienceGesture>({ reload, onSignedOut });
  const deposit = useDepositQueue({ reload, onSignedOut });

  const choose = useCallback(
    (requestId: string, chosen: readonly Blob[]) => {
      if (deposit.isRunning() || runner.busy !== null) {
        return;
      }
      runner.clearFailure();
      deposit.choose(requestId, chosen);
    },
    [deposit, runner],
  );

  const retry = useCallback(
    (requestId: string, key: number) => {
      if (runner.busy !== null) {
        return;
      }
      deposit.retry(requestId, key);
    },
    [deposit, runner.busy],
  );

  const gesture = useCallback(
    (name: AudienceGesture, call: Parameters<typeof runner.run>[1]) => {
      if (deposit.isRunning()) {
        return;
      }
      void runner.run(name, call);
    },
    [deposit, runner],
  );

  return {
    busy: runner.busy ?? (deposit.uploading ? "upload" : null),
    failure: runner.failure,
    attempts: deposit.attempts,
    start: () =>
      gesture("start", () =>
        openVerificationRequest(networkCode, "audience_verified"),
      ),
    submit: (requestId) =>
      gesture("submit", () => submitVerificationRequest(requestId)),
    cancel: (requestId) =>
      gesture("cancel", async () => {
        const result = await cancelVerificationRequest(requestId);
        if (result.kind === "ok") {
          // The request is gone: what was still waiting to be sent has nowhere to go.
          deposit.clear();
        }
        return result;
      }),
    removePiece: (requestId, evidenceId) =>
      gesture("remove", () =>
        removeVerificationEvidence(requestId, evidenceId),
      ),
    choose,
    retry,
    dismiss: deposit.dismiss,
  };
}
