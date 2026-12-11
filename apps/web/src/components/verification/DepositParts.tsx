"use client";

// The parts of the deposit of the screenshots of an audience that two screens share (docs/mvp/08 RG34, RG35, RG85, RG95;
// E14.3; jalons/rui, line 03; moved out of AudienceScreen.tsx by jalons/ruh, line 12, for the page of a network on step
// 3): the lines of C64 (the pieces the API holds, then the files it does not hold yet), the message of a refused file,
// and what is told of a change. Never the name of a file: a piece is « Capture n » with its numbers (E14-Q5, D95).
import {
  VERIFICATION_EVIDENCE_MIN_SIDE,
  type OwnEvidence,
} from "@influx/contracts/verification";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import type { FileUploadFile } from "@/components/member/ui/FileUploadList";
import type { DepositAttempt } from "./use-deposit-queue";
import {
  EVIDENCE_MAX_MEBIBYTES,
  formatByteSize,
  formatDelay,
  pieceChangesOf,
  type EvidenceFailure,
} from "./verification-view";

/** What the picker offers; the API reads the real type in the bytes and decides (08 RG34). */
export const ACCEPTED_FORMATS = "image/png,image/jpeg,image/webp";

type Translate = ReturnType<typeof useTranslations<"verification">>;

/** « Capture 2 : 600 × 300 px, 34 ko »: the numbers of the stored piece, never its name (it has none). */
function pieceName(
  t: Translate,
  locale: string,
  piece: OwnEvidence,
  number: number,
): string {
  if (
    piece.width === null ||
    piece.height === null ||
    piece.byteSize === null
  ) {
    return t("audience.deposit.pieces.itemUnsized", { number });
  }
  return t("audience.deposit.pieces.item", {
    number,
    width: piece.width,
    height: piece.height,
    size: formatByteSize(piece.byteSize, locale),
  });
}

/** The message of a refused deposit, from its key; the delay of the quota is the API's `Retry-After`, said in words. */
function evidenceMessage(
  t: Translate,
  locale: string,
  failure: EvidenceFailure,
): string {
  switch (failure.key) {
    case "quota":
      return failure.retryAfterSeconds === null
        ? t("audience.errors.quota")
        : t("audience.errors.quotaDelay", {
            delay: formatDelay(failure.retryAfterSeconds, locale),
          });
    case "too_small":
      return t("audience.errors.too_small", {
        min: VERIFICATION_EVIDENCE_MIN_SIDE,
      });
    case "tooLarge":
      return t("audience.errors.tooLarge", { size: EVIDENCE_MAX_MEBIBYTES });
    default:
      return t(`audience.errors.${failure.key}`);
  }
}

export const pieceLineId = (piece: OwnEvidence) => `audience-piece-${piece.id}`;
export const attemptLineId = (attempt: DepositAttempt) =>
  `audience-attempt-${attempt.key}`;

/** The lines of C64: the pieces the API holds, then the files it does not hold yet; never the name of a file. */
export function depositLines(
  t: Translate,
  locale: string,
  pieces: readonly OwnEvidence[],
  attempts: readonly DepositAttempt[],
  editable: boolean,
): FileUploadFile[] {
  const stored = pieces.map((piece, index): FileUploadFile => ({
    id: pieceLineId(piece),
    "data-piece": "",
    name: pieceName(t, locale, piece, index + 1),
    state: "done",
    detail: t("audience.deposit.pieces.deposited"),
    remove: editable
      ? {
          label: t("audience.deposit.pieces.remove"),
          accessibleName: t("audience.deposit.pieces.removeLabel", {
            number: index + 1,
          }),
        }
      : undefined,
  }));
  const waiting = attempts.map((attempt): FileUploadFile => {
    const { failure } = attempt;
    return {
      id: attemptLineId(attempt),
      "data-attempt": attempt.state,
      "data-failure-key": failure?.key,
      name: t("audience.deposit.attempt.name", {
        size: formatByteSize(attempt.size, locale),
      }),
      state: attempt.state === "failed" ? "failed" : "sending",
      detail: t(`audience.deposit.attempt.${attempt.state}`),
      error:
        failure === null ? undefined : (
          <span data-evidence-failure={failure.key}>
            {evidenceMessage(t, locale, failure)}
          </span>
        ),
      retry:
        attempt.state === "failed" && failure?.retryable === true
          ? { label: t("audience.deposit.attempt.retry") }
          : undefined,
      remove:
        attempt.state === "failed"
          ? { label: t("audience.deposit.attempt.dismiss") }
          : undefined,
    };
  });
  return [...stored, ...waiting];
}

/**
 * Says what changed in the files, once (C29): a piece the API now holds, a piece withdrawn, a file not taken. Not at
 * the first draw: the list read back is not news.
 */
export function useDepositAnnouncements(
  pieces: readonly OwnEvidence[],
  attempts: readonly DepositAttempt[],
) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const announce = useAnnouncer();
  const ids = pieces.map((piece) => piece.id).join(" ");
  const lastIds = useRef(ids);
  useEffect(() => {
    const before = lastIds.current;
    lastIds.current = ids;
    if (before === ids) {
      return;
    }
    const changes = pieceChangesOf(
      before === "" ? [] : before.split(" "),
      ids === "" ? [] : ids.split(" "),
    );
    for (const number of changes.added) {
      announce(t("audience.deposit.pieces.announce.added", { number }));
    }
    for (const number of changes.removed) {
      announce(t("audience.deposit.pieces.announce.removed", { number }));
    }
  }, [ids, announce, t]);

  const told = useRef(new Set<number>());
  useEffect(() => {
    for (const attempt of attempts) {
      if (
        attempt.state === "failed" &&
        attempt.failure !== null &&
        !told.current.has(attempt.key)
      ) {
        told.current.add(attempt.key);
        announce(
          t("audience.deposit.pieces.announce.failed", {
            size: formatByteSize(attempt.size, locale),
            reason: evidenceMessage(t, locale, attempt.failure),
          }),
        );
      }
    }
  }, [attempts, announce, t, locale]);
}
