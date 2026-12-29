// The five steps of the wizard of a campaign (docs/mvp/17 §4.3; 09 RG4; RU-32; jalons/rug, commit 02,
// modele-archi.md §1 to §3, modele-po.md E07-Q8): which step holds which field of the body the API reads, which step
// holds which missing field, which screen an address opens for each state, and what each segment of C41 and each line
// of the column say. Pure functions, unit-tested (tests/campaign-steps.test.ts, RUG-T2): the screen only draws. What is
// missing is the API's `missingRequired`, never recomputed here (RU-33): its order is kept within each step. The table
// lives in apps/web, the domain keeping its own blocks (RUG-A §2 (b)). No amount, rate, net or price (D48, D78).
import type { CampaignStatus } from "@influx/contracts/campaign";
import {
  minutesLeftOf as wizardMinutesLeftOf,
  stepsToCompleteOf as wizardStepsToCompleteOf,
  wizardColumnOf,
  wizardStepStatesOf,
} from "@/components/member/wizard-steps";
import type { WizardColumnSteps, WizardStepState } from "@/lib/member-nav";
import type { WizardStepQuery } from "@/lib/member-paths";
import {
  CAMPAIGN_STEPS,
  type CampaignRequiredField,
  type CampaignStep,
} from "./campaign-domain";
import type { CampaignDraft, DraftKey } from "./campaign-view";

/** The steps of the wizard, in the order of the form. */
export const CAMPAIGN_WIZARD_STEPS: readonly CampaignStep[] = CAMPAIGN_STEPS;

/** The minutes each step takes, as the sentences of the steps say them (E07a S16): 15 in all, then what is left. */
export const CAMPAIGN_STEP_MINUTES: Readonly<Record<CampaignStep, number>> = {
  1: 5,
  2: 3,
  3: 2,
  4: 2,
  5: 3,
};

// --- The fields of the body, step by step (RUG-T2) ----------------------------------------------------------------

/**
 * The step of each field of the form, in the order of the screen (RUG-A §2): the fields of the `PATCH` of a campaign
 * but the total budget, never typed (EC-L3B-10-1). Exhaustive over the draft: a field added fails to compile. The
 * product sent and its value move to step 4, beside the budget; the currency is asked there alone.
 */
export const STEP_OF_KEY: Readonly<Record<DraftKey, CampaignStep>> = {
  title: 1,
  campaignType: 1,
  publicSummary: 1,
  brief: 1,
  productDescription: 1,
  productSector: 1,
  keyMessages: 1,
  restrictions: 1,
  internalReference: 1,
  deliverables: 2,
  usageRights: 2,
  usageRightsDuration: 2,
  usageRightsTerritoryScope: 2,
  usageRightsTerritories: 2,
  exclusivity: 2,
  contentReviewDelay: 2,
  audienceCountries: 3,
  audienceLanguages: 3,
  audienceTopics: 3,
  audienceBands: 3,
  audienceAgeBands: 3,
  audienceGender: 3,
  productIsSent: 4,
  creatorKeepsProduct: 4,
  shippingCostsBorneBy: 4,
  remunerationKind: 4,
  creatorsWanted: 4,
  currency: 4,
  productValueBand: 4,
  budgetBand: 4,
  applicationsCloseOn: 5,
  contentDueOn: 5,
  startsOn: 5,
  endsOn: 5,
  requestedItems: 5,
  maxApplications: 5,
};

/** The step of each missing field the API names: the step of its field (the territory, of its scope and countries). */
export const STEP_OF_REQUIRED: Readonly<
  Record<CampaignRequiredField, CampaignStep>
> = {
  title: 1,
  campaignType: 1,
  publicSummary: 1,
  brief: 1,
  productDescription: 1,
  productSector: 1,
  keyMessages: 1,
  productIsSent: 4,
  productValueBand: 4,
  creatorKeepsProduct: 4,
  shippingCostsBorneBy: 4,
  deliverables: 2,
  usageRights: 2,
  usageRightsDuration: 2,
  usageRightsTerritory: 2,
  exclusivity: 2,
  contentReviewDelay: 2,
  audienceCountries: 3,
  audienceLanguages: 3,
  audienceTopics: 3,
  currency: 4,
  remunerationKind: 4,
  budgetBand: 4,
  creatorsWanted: 4,
  applicationsCloseOn: 5,
  startsOn: 5,
  endsOn: 5,
};

// --- What is missing, step by step ----------------------------------------------------------------------------------

/** The required fields still missing in one step, as the API counted them and in its order (CA3, RG4). */
export function missingOfStep(
  missing: readonly CampaignRequiredField[],
  step: CampaignStep,
): CampaignRequiredField[] {
  return missing.filter((code) => STEP_OF_REQUIRED[code] === step);
}

/** The first step with a missing field, or null when nothing is missing: where a draft is taken up (P E07-Q8). */
export function firstIncompleteStepOf(
  missing: readonly CampaignRequiredField[],
): CampaignStep | null {
  return (
    CAMPAIGN_WIZARD_STEPS.find(
      (step) => missingOfStep(missing, step).length > 0,
    ) ?? null
  );
}

/** Where « Corriger » leads (RUG-A §1): the first step with a missing field, else the review. */
export function campaignResumeOf(
  missing: readonly CampaignRequiredField[],
): CampaignStep | "review" {
  return firstIncompleteStepOf(missing) ?? "review";
}

/** A value of the form the brand has written: a text not blank, a list not empty, an answer given. */
function isWritten(value: unknown): boolean {
  if (value === null) {
    return false;
  }
  if (typeof value === "string") {
    return value.trim() !== "";
  }
  if (Array.isArray(value)) {
    return value.some((item) => typeof item !== "string" || item.trim() !== "");
  }
  return true;
}

/** Whether the brand has written a field of a step (P E07-Q8): what makes a step with a gap « to complete ». */
export function isStepStarted(
  step: CampaignStep,
  draft: CampaignDraft,
): boolean {
  return (Object.keys(STEP_OF_KEY) as DraftKey[]).some(
    (key) => STEP_OF_KEY[key] === step && isWritten(draft[key]),
  );
}

// --- The screen an address opens (RUG-A §1) -------------------------------------------------------------------------

/**
 * What the address of a campaign shows: a step of the wizard, the review before sending (E07.6), the page told once
 * right after the sending (E07.7), or the record of a campaign the brand no longer writes (E18.1).
 */
export type CampaignScreen =
  | { kind: "step"; step: CampaignStep }
  | { kind: "review" }
  | { kind: "sent" }
  | { kind: "record" };

/**
 * The screen of an address for a state (RUG-A §1): a draft has the wizard (the step asked, the review asked, else the
 * first step with a gap, else the review); a refused campaign has it only when a step or the review is asked (« Corriger »
 * leads there), its record otherwise; so has a campaign published or paused (L4K, 09 RG7: « Modifier la campagne » leads
 * there), whose record stays the bare address; a campaign the brand has just sent from this page, a revision of a live one
 * included, reads as « Campagne envoyée » (`justSent`, a flag of memory: reloaded or left, the record, E07-Q21);
 * every other state has its record, whatever the address. An unreadable step counts as absent (`stepOfQuery`).
 */
export function campaignScreenOf(
  status: CampaignStatus,
  missing: readonly CampaignRequiredField[],
  asked: WizardStepQuery | null,
  justSent = false,
): CampaignScreen {
  const live = status === "published" || status === "paused";
  if ((status === "pending_review" || live) && justSent) {
    return { kind: "sent" };
  }
  if (status !== "draft" && status !== "rejected" && !live) {
    return { kind: "record" };
  }
  if (typeof asked === "number") {
    return { kind: "step", step: asked as CampaignStep };
  }
  if (asked === "review") {
    return { kind: "review" };
  }
  if (status === "rejected" || live) {
    return { kind: "record" };
  }
  const first = firstIncompleteStepOf(missing);
  return first === null ? { kind: "review" } : { kind: "step", step: first };
}

/**
 * What the address should say of a screen: the step, the review, or nothing for the page sent and the record (`?step`
 * cleared, the bare address of the campaign).
 */
export function queryOfScreen(screen: CampaignScreen): WizardStepQuery | null {
  switch (screen.kind) {
    case "step":
      return screen.step;
    case "review":
      return "review";
    case "sent":
    case "record":
      return null;
  }
}

// --- The segments, the column and the time (RUG-A §3; modele-ux.md §1) ----------------------------------------------

/**
 * The state of each segment (P E07-Q8): the current step; done when nothing of it is missing; to complete when
 * something is missing and a field of it is written, or when it comes before the current one; to come otherwise.
 */
export function campaignStepStatesOf(
  current: CampaignStep | "review",
  missing: readonly CampaignRequiredField[],
  draft: CampaignDraft,
): Record<CampaignStep, WizardStepState> {
  return wizardStepStatesOf(
    CAMPAIGN_WIZARD_STEPS,
    current,
    (step) => missingOfStep(missing, step).length > 0,
    (step) => isStepStarted(step, draft),
  );
}

/**
 * The steps the column lists under « Campagnes » (F0 Q4 a, D97): the five steps and « Vérifier et envoyer » on a step
 * or on the review, current on the review; nothing on the page sent nor on the record. The states are the segments'.
 */
export function campaignColumnOf(
  screen: CampaignScreen,
  missing: readonly CampaignRequiredField[],
  draft: CampaignDraft,
): WizardColumnSteps<CampaignStep> | null {
  return wizardColumnOf(
    CAMPAIGN_WIZARD_STEPS,
    screen.kind === "step"
      ? { kind: "step", step: screen.step, edit: false }
      : screen.kind === "review"
        ? { kind: "review" }
        : { kind: "profile" },
    (step) => missingOfStep(missing, step).length > 0,
    (step) => isStepStarted(step, draft),
  );
}

/** How many steps are to complete, as the meta says it: the gaps. */
export function campaignStepsToCompleteOf(
  states: Readonly<Record<CampaignStep, WizardStepState>>,
): number {
  return wizardStepsToCompleteOf(CAMPAIGN_WIZARD_STEPS, states);
}

/** The minutes of the current step and of those after it: 15 on the first step (« in all »), then 10, 7, 5, 3. */
export function campaignMinutesLeftOf(current: CampaignStep): number {
  return wizardMinutesLeftOf(
    CAMPAIGN_WIZARD_STEPS,
    CAMPAIGN_STEP_MINUTES,
    current,
  );
}
