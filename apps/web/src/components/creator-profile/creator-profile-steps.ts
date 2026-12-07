// The five steps of the wizard of a creator's profile (docs/mvp/17 §5.2; 07 RG4, RG9, RG10; RU-32; jalons/ruf,
// modele-archi.md §1, §2, §3, modele-ux.md §1): which step holds which field of the bodies the API reads, which step
// holds which missing field, which screen an address opens for each state, and what each segment of C41 says. Pure
// functions, unit-tested (tests/profile-steps.test.ts, RUF-T2): the screen only draws. What is missing is the API's
// `missingRequired`, never recomputed here (RU-33); `accountVerified` belongs to no step (E03-Q7). No amount, rate,
// net or price (D48, D78).
import type {
  CreatorIdentityBody,
  CreatorProfileResponse,
  UpdateCreatorProfileBody,
} from "@influx/contracts/creator-profile";
import type { ProfileColumnSteps, ProfileStepState } from "@/lib/member-nav";
import type { WizardStepQuery } from "@/lib/member-paths";
import type {
  FieldErrors,
  RequiredCode,
  SectionId,
} from "./creator-profile-view";

/** A step of the wizard, in the order of the form. */
export type CreatorStep = 1 | 2 | 3 | 4 | 5;

export const CREATOR_STEPS: readonly CreatorStep[] = [1, 2, 3, 4, 5];

/** The minutes each step takes, as the introductions say them (E03.1-CA03): 12 in all. */
const STEP_MINUTES: Readonly<Record<CreatorStep, number>> = {
  1: 3,
  2: 1,
  3: 3,
  4: 2,
  5: 3,
};

// --- The fields of the bodies, step by step (RUF-T2) -------------------------------------------------------------

/** A key of the body of `PATCH /v1/me/creator-profile`, the identity flattened (`identity.city`). */
export type CreatorProfileBodyKey =
  | Exclude<keyof UpdateCreatorProfileBody, "identity">
  | `identity.${keyof CreatorIdentityBody}`;

/**
 * The keys no step holds, by name (ruf/modele-archi.md §2): the region and the postal address are not in the form of
 * today (`E03a` l. 24-46). The wizard never sends them, so it never empties them either (RUF-S §5).
 */
export const CREATOR_EXCLUDED_BODY_KEYS = [
  "residenceRegion",
  "identity.addressLine",
  "identity.postalCode",
  "identity.addressCountry",
] as const satisfies readonly CreatorProfileBodyKey[];

/** Where a field lives: its step, or the page « Mon profil » (the switch of the search, E03.7). */
export type CreatorFieldPlace = CreatorStep | "profile";

/** The step of each key of the body of the profile: exhaustive, a new key of the contract fails to compile. */
export const STEP_OF_PROFILE_BODY_KEY: Readonly<
  Record<
    Exclude<CreatorProfileBodyKey, (typeof CREATOR_EXCLUDED_BODY_KEYS)[number]>,
    CreatorFieldPlace
  >
> = {
  headline: 1,
  bio: 1,
  collaborationExperience: 1,
  "identity.legalFirstName": 1,
  "identity.legalLastName": 1,
  "identity.contactPhone": 1,
  "identity.contactEmail": 1,
  "identity.city": 1,
  primaryTopic: 2,
  secondaryTopics: 2,
  tones: 2,
  publicationLanguages: 2,
  travelScope: 2,
  formats: 5,
  usageRights: 5,
  deliveryLead: 5,
  maxExclusivity: 5,
  acceptsNonMonetary: 5,
  availability: 5,
  refusedSectors: 5,
};

/** The step of the bodies of the other calls of the profile: a network line and its figures, its audience, the portfolio, the switch. */
export const STEP_OF_CALL_BODY_KEY: Readonly<
  Record<string, Readonly<Record<string, CreatorFieldPlace>>>
> = {
  // POST and PATCH …/networks, POST …/networks/{id}/figures
  network: {
    networkCode: 3,
    isPrimary: 3,
    handle: 3,
    pseudonym: 3,
    profileUrl: 3,
    followersCount: 3,
    postsLast30Days: 3,
    avgCommentsPerPost: 3,
    avgReachPerPost: 3,
    engagementRateBp: 3,
  },
  // PUT …/networks/{id}/audience
  audience: { mainCountry: 4, otherCountries: 4, ages: 4, genders: 4 },
  // PATCH …/portfolio/{id}, PUT …/portfolio/order
  portfolio: { caption: 5, brandDeclared: 5, itemIds: 5 },
  // PUT …/visibility
  visibility: { isSearchable: "profile" },
};

// --- What is missing, step by step ------------------------------------------------------------------------------

/** The step of each missing field the API names; `accountVerified` is in none (E03-Q7: a link to « Mes vérifications »). */
const STEP_OF_REQUIRED: Readonly<Record<RequiredCode, CreatorStep | null>> = {
  headline: 1,
  bio: 1,
  primaryTopic: 2,
  publicationLanguages: 2,
  // taken from the account, shown by step 2
  residenceCountry: 2,
  networkLines: 3,
  primaryAccount: 3,
  handle: 3,
  profileUrl: 3,
  followers: 3,
  figuresDate: 3,
  mainAudienceCountry: 4,
  mainAudienceShare: 4,
  formats: 5,
  availability: 5,
  portfolio: 5,
  accountVerified: null,
};

export function stepOfRequired(code: RequiredCode): CreatorStep | null {
  return STEP_OF_REQUIRED[code];
}

/** The missing fields of a step, in the order the API gives them. */
export function missingOfStep(
  step: CreatorStep,
  missing: readonly RequiredCode[],
): RequiredCode[] {
  return missing.filter((code) => STEP_OF_REQUIRED[code] === step);
}

/** The first step with a missing field, or null when every step is complete (`accountVerified` aside). */
export function firstIncompleteStepOf(
  missing: readonly RequiredCode[],
): CreatorStep | null {
  return (
    CREATOR_STEPS.find((step) => missingOfStep(step, missing).length > 0) ??
    null
  );
}

/** The step of a section of the summary of the home (`missingBySectionOf`); the trust block is « Mes vérifications ». */
const STEP_OF_SECTION: Readonly<Record<SectionId, CreatorStep | null>> = {
  presentation: 1,
  editorial: 2,
  networks: 3,
  audience: 4,
  offer: 5,
  portfolio: 5,
  trust: null,
};

export function stepOfSection(section: SectionId): CreatorStep | null {
  return STEP_OF_SECTION[section];
}

// --- The fold of step 2 (F0 Q4; modele-ux.md §4) ----------------------------------------------------------------

/** The fields the fold of step 2 holds, the ones it counts: the values of the account are read, not counted. */
export const EDITORIAL_FOLD_KEYS = [
  "secondaryTopics",
  "tones",
  "travelScope",
] as const;

/** The fold opens on an error of one of its fields, or on the missing country of residence it shows. */
export function isEditorialFoldForced(
  errors: FieldErrors,
  missing: readonly RequiredCode[],
): boolean {
  return (
    missing.includes("residenceCountry") ||
    EDITORIAL_FOLD_KEYS.some((key) => errors[key] !== undefined)
  );
}

// --- The fold of step 5 (F0 Q4; modele-ux.md §4) ----------------------------------------------------------------

/** The fields the fold of step 5 holds, one each in its count: the three rights are one group. */
export const OFFER_FOLD_KEYS = [
  "usageIncluded",
  "deliveryLead",
  "refusedSectors",
  "maxExclusivity",
  "acceptsNonMonetary",
] as const;

/** The fold of step 5 opens on an error of one of its fields (none of them is required). */
export function isOfferFoldForced(errors: FieldErrors): boolean {
  return (
    errors.usageOptional !== undefined ||
    OFFER_FOLD_KEYS.some((key) => errors[key] !== undefined)
  );
}

// --- The screen an address opens: three moments (D97 (1); ruf/modele-archi.md §1, §3) ---------------------------

/**
 * What the address shows: a step of the wizard (moment 1) or a step changed alone (`edit`, moment 3, E03.8); the
 * preview « Mon profil » with what is missing, reached from the wizard (`review`, moment 1, « Vérifier et publier »);
 * « Mon profil », the preview with its « Modifier » (moment 2, in place of E03.6 and E03.7).
 */
export type CreatorScreen =
  | { kind: "step"; step: CreatorStep; edit: boolean }
  | { kind: "review" }
  | { kind: "profile" };

/** A profile no one may change while it waits for its decision or is suspended: « Mon profil » alone (E03-Q13). */
export function isFrozenStatus(
  status: CreatorProfileResponse["status"],
): boolean {
  return status === "pending_review" || status === "suspended";
}

/** Moment 1 (D97 (1)): a draft one step of which lacks something (`accountVerified` belongs to no step). */
export function isWizardMoment(
  status: CreatorProfileResponse["status"],
  missing: readonly RequiredCode[],
): boolean {
  return status === "draft" && firstIncompleteStepOf(missing) !== null;
}

/**
 * The screen of an address for the state of the instant (D97 (1); E03-Q13): awaiting or suspended, « Mon profil »
 * whatever the address; a draft with a step to complete, the wizard (the step asked, else the first one with something
 * missing) or its review asked; any other (a complete draft, refused, published), « Mon profil », and the step asked
 * alone. `fromEdit`: the gesture leaves a step changed alone, so that the address of « Mon profil » leads to the
 * preview with what is missing, never back into the wizard (« Revenir à mon profil »).
 */
export function creatorScreenOf(
  status: CreatorProfileResponse["status"],
  missing: readonly RequiredCode[],
  asked: WizardStepQuery | null,
  fromEdit = false,
): CreatorScreen {
  if (isFrozenStatus(status)) {
    return { kind: "profile" };
  }
  const first = firstIncompleteStepOf(missing);
  if (status === "draft" && first !== null) {
    if (typeof asked === "number") {
      return { kind: "step", step: asked as CreatorStep, edit: false };
    }
    return asked === "review" || fromEdit
      ? { kind: "review" }
      : { kind: "step", step: first, edit: false };
  }
  return typeof asked === "number"
    ? { kind: "step", step: asked as CreatorStep, edit: true }
    : { kind: "profile" };
}

/** The screen held by the page, and the address (`?step=` as written) of the gesture it was resolved at. */
export type HeldScreen = { address: string | null; screen: CreatorScreen };

/**
 * The moment holds from one gesture of navigation to the next (D97 (1)): it is resolved again only when the address
 * changes (the arrival, `popstate`, a link, a button once its saves are answered), on the state of that instant, so that
 * an answer of `PATCH` never moves it (a step changed alone that loses a required field stays a step changed alone; a
 * draft completed in the wizard stays in it). A profile that becomes frozen leaves any step at once. Nothing is kept
 * outside the page.
 */
export function heldScreenOf(
  held: HeldScreen | null,
  address: string | null,
  asked: WizardStepQuery | null,
  status: CreatorProfileResponse["status"],
  missing: readonly RequiredCode[],
): HeldScreen {
  if (held !== null && held.address === address) {
    return isFrozenStatus(status) && held.screen.kind !== "profile"
      ? { address, screen: { kind: "profile" } }
      : held;
  }
  const fromEdit = held?.screen.kind === "step" && held.screen.edit;
  return {
    address,
    screen: creatorScreenOf(status, missing, asked, fromEdit),
  };
}

/** The step of each section of the preview, the target of its « Modifier » (D97 (4), maquette § 4). */
export const STEP_OF_PREVIEW_SECTION = {
  presentation: 1,
  editorial: 2,
  networks: 3,
  audience: 4,
  offer: 5,
} as const satisfies Readonly<Record<string, CreatorStep>>;

export type PreviewSection = keyof typeof STEP_OF_PREVIEW_SECTION;

/** What the address should say of a screen: the step, the review, or nothing for « Mon profil » (`replaceState`). */
export function queryOfScreen(screen: CreatorScreen): WizardStepQuery | null {
  switch (screen.kind) {
    case "step":
      return screen.step;
    case "review":
      return "review";
    case "profile":
      return null;
  }
}

// --- The segments and the time (modele-ux.md §1, E03.1-CA02, CA03) ----------------------------------------------

/** The state a segment shows: no memory of a visit, a step is done when nothing of it is missing (RUF-A §8). */
export type StepState = ProfileStepState;

/**
 * The state of each step: the current one; done without anything missing; a step with something missing is a gap
 * before the current one (on the review, all of them), still to come after it.
 */
export function stepStatesOf(
  current: CreatorStep | "review",
  missing: readonly RequiredCode[],
): Record<CreatorStep, StepState> {
  const states = {} as Record<CreatorStep, StepState>;
  for (const step of CREATOR_STEPS) {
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
 * The steps the column lists under « Mon profil » (D97 (2)): at moment 1 (a step of the wizard, or its review) the five
 * steps and the entry of the review, current on the review; at moment 3 (a step changed alone, E03.8) the five steps
 * alone; on « Mon profil » (E03.7) nothing. The states are the segments' (`stepStatesOf`), so that the column and C41
 * never say two states for one step.
 */
export function columnStepsOf(
  screen: CreatorScreen,
  missing: readonly RequiredCode[],
): ProfileColumnSteps<CreatorStep> | null {
  if (screen.kind === "profile") {
    return null;
  }
  const current = screen.kind === "step" ? screen.step : "review";
  const states = stepStatesOf(current, missing);
  const steps = CREATOR_STEPS.map((step) => ({ step, state: states[step] }));
  if (screen.kind === "step" && screen.edit) {
    return { steps, review: null };
  }
  return { steps, review: { current: screen.kind === "review" } };
}

/** How many steps are to complete, as the meta says it (F0 Q6): the gaps. */
export function stepsToCompleteOf(
  states: Readonly<Record<CreatorStep, StepState>>,
): number {
  return CREATOR_STEPS.filter((step) => states[step] === "gap").length;
}

/** The minutes of the current step and of those after it: 12 on the first step (« in all »), then what is left. */
export function minutesLeftOf(current: CreatorStep): number {
  return CREATOR_STEPS.filter((step) => step >= current).reduce(
    (sum, step) => sum + STEP_MINUTES[step],
    0,
  );
}
