"use client";

// The gestures of the step « Réseaux » that prepare the verifications sent with the profile (D101; F0 Q12; jalons/ruh,
// line 12; modele-po.md §3 G2, modele-archi.md §7, modele-secu.md S-8), outside the components (CLAUDE.md §5), held by
// the screen so that a screenshot not taken is still told on the list once its page is left: « Obtenir mon code » opens
// the ownership of a network and takes its code (never a visit, an added line nor a focus, D95, E14-Q2), « Générer un
// nouveau code » renews a code that ran out (RG22, RG23), the screenshots go to the audience draft of the line, opened
// by the first of them (RG12 amended at the deposit), one file per call by the queue of use-deposit-queue.ts. Nothing is
// SENT here: the one button of « Publier » sends the drafts with the profile. One gesture at a time; the lines are read
// again after each answer, the code is the screen's to show and never to keep (D37).
import { useCallback, useState } from "react";
import {
  useDepositQueue,
  type DepositAttempt,
} from "@/components/verification/use-deposit-queue";
import { useGestureRunner } from "@/components/verification/use-gesture-runner";
import {
  openVerificationRequest,
  removeVerificationEvidence,
  renewVerificationCode,
} from "@/components/verification/verification-api";
import type { Failure } from "@/components/verification/verification-view";

export type CheckGesture = "getCode" | "renew" | "open" | "remove";

/** A file of the deposit, with the network of the page it was chosen on. */
export type NetworkDepositAttempt = DepositAttempt & { networkCode: string };

export type NetworkChecksState = {
  /** The network a gesture runs on (a file being sent included), null at rest: every page refuses a second one. */
  busy: { networkCode: string; gesture: CheckGesture | "upload" } | null;
  /** The last refused gesture, on the network it was made on; null once another gesture starts. */
  failure: { networkCode: string; failure: Failure } | null;
  attempts: readonly NetworkDepositAttempt[];
  /** The networks that hold a screenshot the service did not take: « Capture en échec ». */
  failedNetworks: ReadonlySet<string>;
  getCode: (networkCode: string) => void;
  renew: (networkCode: string, requestId: string) => void;
  /** The files chosen on the page of a network: to its audience draft, opened first when there is none. */
  choose: (
    networkCode: string,
    audienceRequestId: string | null,
    files: readonly Blob[],
  ) => void;
  retry: (key: number) => void;
  dismiss: (key: number) => void;
  removePiece: (
    networkCode: string,
    requestId: string,
    evidenceId: string,
  ) => void;
};

export function useNetworkChecks(options: {
  /** Reads the lines of the verification again (the one read of the screen). */
  reload: () => Promise<boolean>;
  onSignedOut: () => void;
}): NetworkChecksState {
  const { reload, onSignedOut } = options;
  const runner = useGestureRunner<CheckGesture>({ reload, onSignedOut });
  const deposit = useDepositQueue({ reload, onSignedOut });
  // The network of the gesture running or last refused, and the network of each request a file went to.
  const [on, setOn] = useState<string | null>(null);
  const [networkOf, setNetworkOf] = useState<Readonly<Record<string, string>>>(
    {},
  );

  const gesture = useCallback(
    (
      networkCode: string,
      name: CheckGesture,
      call: Parameters<typeof runner.run>[1],
    ): Promise<boolean> => {
      if (deposit.isRunning() || runner.busy !== null) {
        return Promise.resolve(false);
      }
      setOn(networkCode);
      return runner.run(name, call);
    },
    [deposit, runner],
  );

  const choose = useCallback(
    (
      networkCode: string,
      audienceRequestId: string | null,
      files: readonly Blob[],
    ) => {
      if (deposit.isRunning() || runner.busy !== null || files.length === 0) {
        return;
      }
      runner.clearFailure();
      const send = (requestId: string) => {
        setNetworkOf((known) => ({ ...known, [requestId]: networkCode }));
        deposit.choose(requestId, files);
      };
      if (audienceRequestId !== null) {
        send(audienceRequestId);
        return;
      }
      // The first screenshot of a line opens its audience draft (the delay of RG60 is said here if it holds).
      let opened: string | null = null;
      void gesture(networkCode, "open", async () => {
        const result = await openVerificationRequest(
          networkCode,
          "audience_verified",
        );
        if (result.kind === "ok") {
          opened = result.data.request.id;
        }
        return result;
      }).then((accepted) => {
        if (accepted && opened !== null) {
          send(opened);
        }
      });
    },
    [deposit, runner, gesture],
  );

  const attempts = deposit.attempts.map((attempt) => ({
    ...attempt,
    networkCode: networkOf[attempt.requestId] ?? "",
  }));
  const failedNetworks = new Set(
    attempts
      .filter((attempt) => attempt.state === "failed")
      .map((attempt) => attempt.networkCode),
  );
  const uploadingOn = attempts.find(
    (attempt) => attempt.state !== "failed",
  )?.networkCode;

  return {
    busy:
      runner.busy !== null && on !== null
        ? { networkCode: on, gesture: runner.busy }
        : deposit.uploading && uploadingOn !== undefined
          ? { networkCode: uploadingOn, gesture: "upload" }
          : null,
    failure:
      runner.failure !== null && on !== null
        ? { networkCode: on, failure: runner.failure }
        : null,
    attempts,
    failedNetworks,
    getCode: (networkCode) =>
      void gesture(networkCode, "getCode", () =>
        openVerificationRequest(networkCode, "account_verified"),
      ),
    renew: (networkCode, requestId) =>
      void gesture(networkCode, "renew", () =>
        renewVerificationCode(requestId),
      ),
    choose,
    retry: (key) => {
      const attempt = deposit.attempts.find((one) => one.key === key);
      if (attempt !== undefined && runner.busy === null) {
        deposit.retry(attempt.requestId, key);
      }
    },
    dismiss: deposit.dismiss,
    removePiece: (networkCode, requestId, evidenceId) =>
      void gesture(networkCode, "remove", () =>
        removeVerificationEvidence(requestId, evidenceId),
      ),
  };
}
