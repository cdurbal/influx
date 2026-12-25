"use client";

// The bar of the selection (17b §3.2; 13 RG52): a region named « Sélection », the count, the cap said in words, and the
// one button « Proposer à la campagne « titre » (N) » — off with its reason written beside it, never a grey button alone.
import { useId, type Ref } from "react";
import { messages } from "@/messages/fr";
import {
  PROPOSAL_BAR_CLASSES,
  PROPOSAL_BAR_COUNT_CLASSES,
  PROPOSAL_BAR_HINT_CLASSES,
  PROPOSAL_BAR_TEXT_CLASSES,
} from "./proposal-classes";
import type { BarView } from "./proposal-view";
import { Button } from "./ui/Button";

const t = messages.identifiedSearch.proposal;

export function ProposalBar({
  view,
  onLaunch,
  launchRef,
}: {
  view: BarView;
  onLaunch: () => void;
  launchRef: Ref<HTMLButtonElement>;
}) {
  const reasonId = useId();
  return (
    <div
      role="region"
      aria-label={t.bar.label}
      data-proposal-bar=""
      className={PROPOSAL_BAR_CLASSES}
    >
      <div className={PROPOSAL_BAR_TEXT_CLASSES}>
        <p data-selection-count="" className={PROPOSAL_BAR_COUNT_CLASSES}>
          {view.countWords}
        </p>
        {view.capWords === null ? null : (
          <p className={PROPOSAL_BAR_HINT_CLASSES}>{view.capWords}</p>
        )}
        {view.offReason === null ? null : (
          <p id={reasonId} className={PROPOSAL_BAR_HINT_CLASSES}>
            {view.offReason}
          </p>
        )}
      </div>
      <Button
        ref={launchRef}
        disabledReason={view.offReason === null ? undefined : reasonId}
        onClick={onLaunch}
      >
        {view.launchLabel}
      </Button>
    </div>
  );
}
