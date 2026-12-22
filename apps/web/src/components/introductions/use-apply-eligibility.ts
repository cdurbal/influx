"use client";

// The five conditions of RG46 as the record of a campaign reads them (docs/mvp/11 RG46, RG63; jalons/l4b line 06),
// outside the components (CLAUDE.md §5): read once when the record is open to an application, again on « Réessayer ».
// A record served outside the open door (paused or closed, to its sole applicant) reads nothing: no button is drawn.
import type { ApplicationEligibilityResponse } from "@influx/contracts/introductions";
import { useCallback, useEffect, useRef, useState } from "react";
import { readApplicationEligibility } from "./application-api";
import type { Load } from "./introductions-view";

export function useApplyEligibility(
  campaignId: string,
  options: { enabled: boolean; onSignedOut: () => void },
): { eligibility: Load<ApplicationEligibilityResponse>; reload: () => void } {
  const { enabled } = options;
  const [eligibility, setEligibility] = useState<
    Load<ApplicationEligibilityResponse>
  >({ phase: "loading" });
  const signedOut = useRef(options.onSignedOut);
  useEffect(() => {
    signedOut.current = options.onSignedOut;
  }, [options.onSignedOut]);

  const load = useCallback(async () => {
    setEligibility({ phase: "loading" });
    const result = await readApplicationEligibility(campaignId);
    if (result.kind === "unauthenticated") {
      signedOut.current();
      return;
    }
    setEligibility(
      result.kind === "ok"
        ? { phase: "ready", value: result.data }
        : { phase: "failed" },
    );
  }, [campaignId]);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    // The read starts once the record is open to an application; its answer is the state of the block.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [enabled, load]);

  return { eligibility, reload: () => void load() };
}
