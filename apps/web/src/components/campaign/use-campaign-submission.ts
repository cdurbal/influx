"use client";

// The sending of a campaign from « Vérifier et envoyer » (E07.6; docs/mvp/09 RG4, RG5, RG85, CA56; jalons/rug, commit
// 05, modele-secu.md §1, §5), outside the component (CLAUDE.md §5): the box of RG85 NEVER pre-ticked, held in the state
// of the screen alone (never in the address nor in a storage) and unticked at each arrival on the review, since the
// screen that holds this hook is drawn anew each time; its text is the exact one the base keeps, in the language of the
// page, else the first it holds (what is shown is what is kept, hashed); its language is sent only when it is ticked.
// One sending at a time: `use-campaign.ts` refuses a second while the first runs, and a click while it runs is nothing.
import type { CampaignResponse } from "@influx/contracts/campaign";
import { useLocale } from "next-intl";
import { useState } from "react";
import type { CampaignState, SubmitOutcome } from "./use-campaign";

/** The id of the box of RG85: the focus goes to it when a sending asks for it. */
export const DECLARATION_CONTROL_ID = "campaign-declaration";

export type Submission = {
  declared: boolean;
  setDeclared: (declared: boolean) => void;
  /** The exact text of the box of RG85 in the language of the page, else the first the base holds. */
  declaration:
    | CampaignResponse["references"]["authorizationDeclarations"][number]
    | undefined;
  busy: boolean;
  /** Saves what the screen holds, then sends; the outcome says what stopped it. */
  submit: () => Promise<SubmitOutcome>;
};

export function useCampaignSubmission(
  state: CampaignState,
  campaign: CampaignResponse,
): Submission {
  const locale = useLocale();
  const [declared, setDeclared] = useState(false);
  const declaration =
    campaign.references.authorizationDeclarations.find(
      (entry) => entry.locale === locale,
    ) ?? campaign.references.authorizationDeclarations[0];
  const busy = state.submitState === "submitting";

  async function submit(): Promise<SubmitOutcome> {
    if (busy) {
      return { kind: "stopped" };
    }
    const outcome = await state.submit(
      declared && declaration !== undefined ? declaration.locale : null,
    );
    if (outcome.kind === "declaration") {
      document.getElementById(DECLARATION_CONTROL_ID)?.focus();
    }
    return outcome;
  }
  return { declared, setDeclared, declaration, busy, submit };
}
