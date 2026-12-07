import type { WizardColumnSteps, WizardStepState } from "@/lib/member-nav";

/**
 * The state of the steps of a member wizard, shared by the wizards of the creator profile, of the brand profile and
 * (from RUG-02) of the campaign (RUFT-12). Generic over the step: a number, in the order of the form. No wizard
 * brings its own copy of this logic, so that a segment of C41 and the column never say two states for one step.
 */

/**
 * The state of each step: the current one; done without anything missing; a step with something missing is a gap
 * before the current one (on the review, all of them), still to come after it. `started` (the campaign, RUG-P E07-Q8):
 * a step with something missing and a field already written is a gap wherever it stands; absent, the output is the
 * profiles' own.
 */
export function wizardStepStatesOf<Step extends number>(
  steps: readonly Step[],
  current: Step | "review",
  hasMissing: (step: Step) => boolean,
  started?: (step: Step) => boolean,
): Record<Step, WizardStepState> {
  const states = {} as Record<Step, WizardStepState>;
  for (const step of steps) {
    if (step === current) {
      states[step] = "current";
    } else if (!hasMissing(step)) {
      states[step] = "done";
    } else {
      states[step] =
        current === "review" || step < current || started?.(step) === true
          ? "gap"
          : "todo";
    }
  }
  return states;
}

/** How many steps are to complete, as the meta says it (F0 Q6): the gaps. */
export function stepsToCompleteOf<Step extends number>(
  steps: readonly Step[],
  states: Readonly<Record<Step, WizardStepState>>,
): number {
  return steps.filter((step) => states[step] === "gap").length;
}

/** The minutes of the current step and of those after it: all of them on the first step, then what is left. */
export function minutesLeftOf<Step extends number>(
  steps: readonly Step[],
  minutes: Readonly<Record<Step, number>>,
  current: Step,
): number {
  return steps
    .filter((step) => step >= current)
    .reduce((sum, step) => sum + minutes[step], 0);
}

/**
 * The steps a wizard's column lists (D97 (2)): at moment 1 (a step, or the review) the steps and the entry of the
 * review, current on the review; at moment 3 (a step changed alone) the steps alone; elsewhere nothing. The states are
 * the segments' (`wizardStepStatesOf`).
 */
export function wizardColumnOf<Step extends number>(
  steps: readonly Step[],
  screen:
    | { kind: "step"; step: Step; edit: boolean }
    | { kind: "review" }
    | { kind: "profile" },
  hasMissing: (step: Step) => boolean,
  started?: (step: Step) => boolean,
): WizardColumnSteps<Step> | null {
  if (screen.kind === "profile") {
    return null;
  }
  const current = screen.kind === "step" ? screen.step : "review";
  const states = wizardStepStatesOf(steps, current, hasMissing, started);
  const listed = steps.map((step) => ({ step, state: states[step] }));
  if (screen.kind === "step" && screen.edit) {
    return { steps: listed, review: null };
  }
  return { steps: listed, review: { current: screen.kind === "review" } };
}
