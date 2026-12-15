"use client";

// The banners and the small panels around the decision of queue 1 (docs/mvp/17b §2.4, §2.6, §4.3; 15
// RG27 C3, C4, RG117; jalons/l2c/file.md A8, A9; L2C-17): the claim in a sentence, the reminder before
// it falls, the administrator's lifting of a claim with a typed reason. The chain to the next entry left
// with RUJ-05: nothing opens without the agent's gesture (ClaimedEntryFrame, `DonePanel`). A state is always written; the tone only underlines it (RG119).
import {
  CLAIM_RELEASE_REASON_CODES,
  type ClaimReleaseReasonCode,
} from "@influx/contracts/backoffice-queues";
import { useEffect, useRef } from "react";
import { messages } from "@/messages/fr";
import { HELP_CLASSES, INFO_CLASSES, WARNING_CLASSES } from "./auth-classes";
import {
  BLOCK_TITLE,
  SECTION_CLASSES,
  SMALL_PRIMARY_CLASSES,
  SMALL_SECONDARY_CLASSES,
} from "./bo-classes";
import { ErrorNotice } from "./ErrorNotice";
import type { Banner } from "./queue-review-view";

const t = messages.queueReview;

/** A banner of the head of the screen: information is not an error (17b §2.4). */
export function StatusBanner({ banner }: { banner: Banner }) {
  return (
    <div
      role="status"
      className={banner.tone === "alert" ? WARNING_CLASSES : INFO_CLASSES}
    >
      {banner.lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}

/** The reminder three minutes before the claim falls, then the claim that fell (15 C3, A9). */
export function ExpiryBanner({
  kind,
  minutes,
  busy,
  onExtend,
  onResume,
}: {
  kind: "soon" | "expired";
  minutes: number;
  busy: boolean;
  onExtend: () => void;
  onResume: () => void;
}) {
  return (
    <div
      role="status"
      className={`${kind === "soon" ? INFO_CLASSES : WARNING_CLASSES} flex flex-wrap items-center gap-3`}
    >
      <p>
        {kind === "soon" ? t.banner.expiresSoon(minutes) : t.banner.expired}
      </p>
      <button
        type="button"
        aria-disabled={busy || undefined}
        onClick={() => {
          if (!busy) {
            (kind === "soon" ? onExtend : onResume)();
          }
        }}
        className={SMALL_SECONDARY_CLASSES}
      >
        {kind === "soon" ? t.banner.extend : t.banner.resume}
      </button>
    </div>
  );
}

/** 15 C4: an administrator lifts a live claim with a typed reason; the holder is told, the lifting logged. */
export function ForceReleasePanel({
  reason,
  problem,
  busy,
  onReason,
  onConfirm,
  onCancel,
}: {
  reason: ClaimReleaseReasonCode | null;
  problem: string | null;
  busy: boolean;
  onReason: (next: ClaimReleaseReasonCode) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const panel = useRef<HTMLFormElement>(null);
  useEffect(() => {
    panel.current
      ?.querySelector<HTMLInputElement>("input[type=radio]")
      ?.focus();
  }, []);
  return (
    <form
      ref={panel}
      noValidate
      aria-labelledby="review-force-title"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) {
          onConfirm();
        }
      }}
      className={SECTION_CLASSES}
    >
      <h3 id="review-force-title" className={BLOCK_TITLE}>
        {t.force.title}
      </h3>
      <p className={HELP_CLASSES}>{t.force.lead}</p>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold text-text-primary">
          {t.force.legend}
        </legend>
        {CLAIM_RELEASE_REASON_CODES.map((code) => (
          <label
            key={code}
            className="flex min-h-(--size-bo-control) items-center gap-2 text-sm text-text-primary"
          >
            <input
              type="radio"
              name="claim-release-reason"
              value={code}
              checked={reason === code}
              onChange={() => onReason(code)}
              className="size-(--size-checkbox)"
            />
            {t.force.reasons[code]}
          </label>
        ))}
      </fieldset>
      {problem === null ? null : <ErrorNotice>{problem}</ErrorNotice>}
      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          aria-disabled={busy || undefined}
          className={SMALL_PRIMARY_CLASSES}
        >
          {busy ? messages.queueReview.decision.busy : t.force.confirm}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className={SMALL_SECONDARY_CLASSES}
        >
          {t.decision.cancel}
        </button>
      </div>
    </form>
  );
}
