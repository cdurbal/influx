"use client";

// The deletion of a brand's campaign from "Mes campagnes" (D99; jalons/rug, fix-6, F1 return 2): the campaign asked,
// the call that runs, what a refusal says. One call to the API, once at a time; a campaign already unknown (404) leaves
// the list as a deleted one does; any other refusal is told in the dialog and removes nothing. The base decides and
// journals (0339); nothing is decided here: this hook only holds the state of the gesture.
import type { CampaignSummary } from "@influx/contracts/campaign";
import { useState } from "react";
import { useMember } from "@/components/member/member-context";
import { withdrawCampaign } from "./campaign-api";
import { campaignWithdrawalFailureOf } from "./campaign-list-view";

export type CampaignWithdrawal = {
  /** The campaign whose deletion is asked, null while no confirmation is open. */
  target: CampaignSummary | null;
  busy: boolean;
  failure: "notAllowed" | "unavailable" | null;
  ask: (campaign: CampaignSummary) => void;
  cancel: () => void;
  confirm: () => Promise<void>;
};

export function useCampaignWithdrawal({
  onWithdrawn,
}: {
  /** The campaign that left: the screen takes its row away and says so. */
  onWithdrawn: (campaign: CampaignSummary) => void;
}): CampaignWithdrawal {
  const { signedOut } = useMember();
  const [target, setTarget] = useState<CampaignSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<CampaignWithdrawal["failure"]>(null);

  function ask(campaign: CampaignSummary) {
    if (busy) {
      return;
    }
    setFailure(null);
    setTarget(campaign);
  }

  function cancel() {
    if (busy) {
      return;
    }
    setTarget(null);
    setFailure(null);
  }

  async function confirm() {
    if (busy || target === null) {
      return;
    }
    setBusy(true);
    setFailure(null);
    const result = await withdrawCampaign(target.id);
    setBusy(false);
    if (result.kind === "unauthenticated") {
      signedOut(null);
      return;
    }
    const outcome =
      result.kind === "ok" ? "gone" : campaignWithdrawalFailureOf(result);
    if (outcome === "gone") {
      setTarget(null);
      onWithdrawn(target);
    } else {
      setFailure(outcome);
    }
  }

  return { target, busy, failure, ask, cancel, confirm };
}
