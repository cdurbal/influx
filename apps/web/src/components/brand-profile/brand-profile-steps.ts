// The three steps of the wizard of a brand's profile (docs/mvp/17 §4.2; 06 RG5, RG15, RG27, RG35; RU-32; jalons/ruf,
// commits 08 and 09, modele-archi.md §1, §2, §3, modele-ux.md §1): which step holds which field of the body the API reads,
// which step holds which missing field, which screen an address opens for each state, and what each segment of C41
// says. Pure functions, unit-tested (tests/profile-steps.test.ts, RUF-T2): the screen only draws. What is missing is the
// API's `missingRequired`, never recomputed here (RU-33). No amount, rate, net or price (D48, D78).
import type {
  BrandContactBody,
  BrandProfileResponse,
  UpdateBrandProfileBody,
} from "@influx/contracts/brand-profile";
import type { ProfileColumnSteps, ProfileStepState } from "@/lib/member-nav";
import type { WizardStepQuery } from "@/lib/member-paths";
import type { DraftKey, FieldErrors, RequiredCode } from "./brand-profile-view";

/** A step of the wizard, in the order of the form. */
export type BrandStep = 1 | 2 | 3;

export const BRAND_STEPS: readonly BrandStep[] = [1, 2, 3];

/** The minutes each step takes, as the introductions say them (E10.1-S06): 8 in all, then 5, then 1. */
const STEP_MINUTES: Readonly<Record<BrandStep, number>> = { 1: 3, 2: 4, 3: 1 };

// --- The fields of the body, step by step (RUF-T2) ---------------------------------------------------------------

/** A key of the body of `PATCH /v1/me/brand-profile`, the contact flattened (`contact.email`). */
export type BrandProfileBodyKey =
  | Exclude<keyof UpdateBrandProfileBody, "contact">
  | `contact.${keyof BrandContactBody}`;

/** The step of each key of the body: exhaustive, a new key of the contract fails to compile (no key is excluded). */
export const STEP_OF_BRAND_BODY_KEY: Readonly<
  Record<BrandProfileBodyKey, BrandStep>
> = {
  companyName: 1,
  primarySector: 1,
  secondarySectors: 1,
  companySize: 1,
  website: 1,
  presentation: 1,
  topics: 2,
  networks: 2,
  formats: 2,
  audienceCountries: 2,
  targetMarkets: 2,
  workingLanguages: 2,
  usageRights: 2,
  exclusivityBand: 2,
  collaborationRhythm: 2,
  offersNonMonetary: 2,
  contactRole: 3,
  "contact.firstName": 3,
  "contact.email": 3,
  "contact.phone": 3,
  "contact.url": 3,
};

/** The logo is a call of its own (`PUT`, `DELETE …/logo`): step 1's, outside the autosave. */
export const STEP_OF_BRAND_LOGO: BrandStep = 1;

const BODY_KEY_OF_DRAFT_KEY: Readonly<Record<DraftKey, BrandProfileBodyKey>> = {
  companyName: "companyName",
  primarySector: "primarySector",
  secondarySectors: "secondarySectors",
  companySize: "companySize",
  targetMarkets: "targetMarkets",
  workingLanguages: "workingLanguages",
  website: "website",
  presentation: "presentation",
  topics: "topics",
  networks: "networks",
  formats: "formats",
  usageRights: "usageRights",
  exclusivityBand: "exclusivityBand",
  offersNonMonetary: "offersNonMonetary",
  audienceCountries: "audienceCountries",
  collaborationRhythm: "collaborationRhythm",
  contactRole: "contactRole",
  contactFirstName: "contact.firstName",
  contactEmail: "contact.email",
  contactPhone: "contact.phone",
  contactUrl: "contact.url",
};

/** The step a field of the form is on. */
export function stepOfDraftKey(key: DraftKey): BrandStep {
  return STEP_OF_BRAND_BODY_KEY[BODY_KEY_OF_DRAFT_KEY[key]];
}

// --- What is missing, step by step ------------------------------------------------------------------------------

/** The step of each missing field the API names (E10.1-CA03; markets and languages on step 2, E10-Q5). */
const STEP_OF_REQUIRED: Readonly<Record<RequiredCode, BrandStep>> = {
  legalName: 1,
  primarySector: 1,
  companySize: 1,
  // read from the account, shown by step 1 with its link to « Mes informations » (E10-Q4)
  country: 1,
  presentation: 1,
  topics: 2,
  networks: 2,
  formats: 2,
  audienceCountries: 2,
  targetMarkets: 2,
  workingLanguages: 2,
  contactRole: 3,
};

export function stepOfRequired(code: RequiredCode): BrandStep {
  return STEP_OF_REQUIRED[code];
}

/** The missing fields of a step, in the order the API gives them. */
export function missingOfStep(
  step: BrandStep,
  missing: readonly RequiredCode[],
): RequiredCode[] {
  return missing.filter((code) => STEP_OF_REQUIRED[code] === step);
}

/** The first step with a missing field, or null when every step is complete. */
export function firstIncompleteStepOf(
  missing: readonly RequiredCode[],
): BrandStep | null {
  return (
    BRAND_STEPS.find((step) => missingOfStep(step, missing).length > 0) ?? null
  );
}

// --- The folds (F0 Q4; modele-ux.md §4) ---------------------------------------------------------------------------

/** What the fold of each step holds, one each in its count (E10.1-S22, E10.2-S08, E10.3-S05). */
export const BRAND_FOLD_KEYS = {
  1: ["secondarySectors", "website"],
  2: [
    "usageRights",
    "exclusivityBand",
    "collaborationRhythm",
    "offersNonMonetary",
  ],
  3: ["contactEmail", "contactPhone", "contactUrl"],
} as const satisfies Readonly<Record<BrandStep, readonly DraftKey[]>>;

/** A fold opens on an error of one of its fields: none of them is required, so no missing field opens it. */
export function isBrandFoldForced(
  step: BrandStep,
  errors: FieldErrors,
): boolean {
  return BRAND_FOLD_KEYS[step].some((key) => errors[key] !== undefined);
}

// --- The screen an address opens (ruf/modele-archi.md §1, §3) ---------------------------------------------------

/**
 * What the address shows: a step (`edit` for a profile already sent, E10.7), the review before sending (E10.4), the
 * page of the profile (E10.6, which the screen draws as E10.5 once, right after a submission).
 */
export type BrandScreen =
  | { kind: "step"; step: BrandStep; edit: boolean }
  | { kind: "review" }
  | { kind: "profile" };

/**
 * The screen of an address for a state (ruf/modele-archi.md §1): a draft has the wizard and its review; a refused
 * profile its page, each step to correct and the review it is sent again from; a profile awaiting its decision or
 * published its page and each step changed alone; a suspended profile has its page, read only, whatever the address.
 */
export function brandScreenOf(
  status: BrandProfileResponse["status"],
  missing: readonly RequiredCode[],
  asked: WizardStepQuery | null,
): BrandScreen {
  if (status === "suspended") {
    return { kind: "profile" };
  }
  if (typeof asked === "number") {
    return { kind: "step", step: asked as BrandStep, edit: status !== "draft" };
  }
  if (status === "draft") {
    if (asked === "review") {
      return { kind: "review" };
    }
    const first = firstIncompleteStepOf(missing);
    return first === null
      ? { kind: "review" }
      : { kind: "step", step: first, edit: false };
  }
  if (status === "rejected" && asked === "review") {
    return { kind: "review" };
  }
  return { kind: "profile" };
}

/** What the address should say of a screen: the step, the review, or nothing for the page of the profile. */
export function queryOfScreen(screen: BrandScreen): WizardStepQuery | null {
  switch (screen.kind) {
    case "step":
      return screen.step;
    case "review":
      return "review";
    case "profile":
      return null;
  }
}

// --- The segments and the time (modele-ux.md §1, E10.1-S05, S06) ------------------------------------------------

/** The state a segment shows: no memory of a visit, a step is done when nothing of it is missing (RUF-A §8). */
export type StepState = ProfileStepState;

/** The current step; done without anything missing; a gap before the current one (on the review, all), to come after. */
export function stepStatesOf(
  current: BrandStep | "review",
  missing: readonly RequiredCode[],
): Record<BrandStep, StepState> {
  const states = {} as Record<BrandStep, StepState>;
  for (const step of BRAND_STEPS) {
    if (step === current) {
      states[step] = "current";
    } else if (missingOfStep(step, missing).length === 0) {
      states[step] = "done";
    } else {
      states[step] = current === "review" || step < current ? "gap" : "todo";
    }
  }
  return states;
}

/**
 * The steps the column lists under « Mon profil de marque » (D97 (2), (5)): at moment 1 (a step of the wizard, or its
 * review, E10.1 to E10.4) the three steps and the entry of the review, current on the review; at moment 3 (a step
 * changed alone, E10.7) the three steps alone; on the page of the profile (E10.5, E10.6) nothing. The states are the
 * segments' (`stepStatesOf`).
 */
export function columnStepsOf(
  screen: BrandScreen,
  missing: readonly RequiredCode[],
): ProfileColumnSteps<BrandStep> | null {
  if (screen.kind === "profile") {
    return null;
  }
  const current = screen.kind === "step" ? screen.step : "review";
  const states = stepStatesOf(current, missing);
  const steps = BRAND_STEPS.map((step) => ({ step, state: states[step] }));
  if (screen.kind === "step" && screen.edit) {
    return { steps, review: null };
  }
  return { steps, review: { current: screen.kind === "review" } };
}

/** How many steps are to complete, as the meta says it (F0 Q6): the gaps. */
export function stepsToCompleteOf(
  states: Readonly<Record<BrandStep, StepState>>,
): number {
  return BRAND_STEPS.filter((step) => states[step] === "gap").length;
}

/** The minutes of the current step and of those after it: 8 on the first step (« in all »), then 5, then 1. */
export function minutesLeftOf(current: BrandStep): number {
  return BRAND_STEPS.filter((step) => step >= current).reduce(
    (sum, step) => sum + STEP_MINUTES[step],
    0,
  );
}
