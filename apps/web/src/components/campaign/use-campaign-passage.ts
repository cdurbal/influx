"use client";

// The passages of a brand's own campaign (docs/mvp/09 RG8, RG9; 17 §4.9; jalons/l3c, commit 10; jalons/rug, commit 07,
// modele-ux.md §5): pause it, resume it (a pause it made itself; no new review), close it for good. A passage is one
// call to the API, once at a time; the answer is the new state of the screen, and a refusal (the state changed
// elsewhere, a pause of INFLUXX that is not the brand's to lift) is told in words and the screen reads the campaign
// again, so that the state shown is the real one. The base decides and journals; nothing is decided here. The
// calls and their answers are those of the screen before RUG (RUG-T3): this hook only holds the state of the gesture.
import type { CampaignResponse } from "@influx/contracts/campaign";
import { useState } from "react";
import { useMember } from "@/components/member/member-context";
import { passCampaign } from "./campaign-api";
import { passageFailureKeyOf, type LifecycleAction } from "./campaign-view";

/** What the last passage said: nothing yet, done (its words), or refused (the key of its words). */
export type PassageOutcome =
  | { kind: "none" }
  | { kind: "done"; action: LifecycleAction }
  | { kind: "failed"; key: ReturnType<typeof passageFailureKeyOf> };

export type CampaignPassage = {
  /** The passage that runs, null while none does: a second click is not a second call. */
  busy: LifecycleAction | null;
  outcome: PassageOutcome;
  pass: (action: LifecycleAction) => Promise<void>;
};

export function useCampaignPassage({
  campaign,
  onChanged,
  onStale,
}: {
  campaign: CampaignResponse;
  /** The campaign a passage answered: the new state of the screen. */
  onChanged: (campaign: CampaignResponse) => void;
  /** A passage the state no longer allows: the screen reads the campaign again. */
  onStale: () => Promise<void>;
}): CampaignPassage {
  const { signedOut } = useMember();
  const [busy, setBusy] = useState<LifecycleAction | null>(null);
  const [outcome, setOutcome] = useState<PassageOutcome>({ kind: "none" });

  async function pass(action: LifecycleAction) {
    if (busy !== null) {
      return;
    }
    setBusy(action);
    setOutcome({ kind: "none" });
    const result = await passCampaign(campaign.id, action);
    if (result.kind === "ok") {
      onChanged(result.data);
      setOutcome({ kind: "done", action });
    } else if (result.kind === "unauthenticated") {
      signedOut(null);
    } else {
      const key = passageFailureKeyOf(result);
      setOutcome({ kind: "failed", key });
      if (key !== "unavailable") {
        await onStale();
      }
    }
    setBusy(null);
  }

  return { busy, outcome, pass };
}
