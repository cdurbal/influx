// RUG-X1 (RUFT-12): the step states, the count and the minutes shared by the member wizards, on a step type of their
// own, so that the profile wizards and the campaign wizard say the same thing for the same entries.
import { describe, expect, it } from "vitest";
import {
  minutesLeftOf,
  stepsToCompleteOf,
  wizardColumnOf,
  wizardStepStatesOf,
} from "@/components/member/wizard-steps";

type Step = 1 | 2 | 3 | 4;
const STEPS: readonly Step[] = [1, 2, 3, 4];
const MINUTES: Readonly<Record<Step, number>> = { 1: 3, 2: 1, 3: 4, 4: 2 };
const missingOn =
  (...missing: Step[]) =>
  (step: Step) =>
    missing.includes(step);

describe("wizardStepStatesOf", () => {
  it("marks the current step, the done ones, the gaps before and the steps still to come", () => {
    expect(wizardStepStatesOf(STEPS, 3, missingOn(1, 4))).toEqual({
      1: "gap",
      2: "done",
      3: "current",
      4: "todo",
    });
  });

  it("makes a gap of every step with something missing on the review", () => {
    expect(wizardStepStatesOf(STEPS, "review", missingOn(2, 4))).toEqual({
      1: "done",
      2: "gap",
      3: "done",
      4: "gap",
    });
  });

  it("says done for a step with nothing missing, wherever the current one is", () => {
    expect(wizardStepStatesOf(STEPS, 2, missingOn())).toEqual({
      1: "done",
      2: "current",
      3: "done",
      4: "done",
    });
  });

  it("keeps the current step current even when something of it is missing", () => {
    expect(wizardStepStatesOf(STEPS, 1, missingOn(1))[1]).toBe("current");
  });

  it("makes a gap of a later step already started, a step to come of one not started (P E07-Q8)", () => {
    expect(
      wizardStepStatesOf(STEPS, 1, missingOn(3, 4), (step) => step === 3),
    ).toEqual({ 1: "current", 2: "done", 3: "gap", 4: "todo" });
  });
});

describe("stepsToCompleteOf", () => {
  it("counts the gaps alone", () => {
    const states = wizardStepStatesOf(STEPS, 3, missingOn(1, 4));
    expect(stepsToCompleteOf(STEPS, states)).toBe(1);
    expect(
      stepsToCompleteOf(
        STEPS,
        wizardStepStatesOf(STEPS, "review", missingOn(1, 4)),
      ),
    ).toBe(2);
    expect(
      stepsToCompleteOf(STEPS, wizardStepStatesOf(STEPS, 1, missingOn())),
    ).toBe(0);
  });
});

describe("minutesLeftOf", () => {
  it("adds the minutes of the current step and of those after it", () => {
    expect(STEPS.map((step) => minutesLeftOf(STEPS, MINUTES, step))).toEqual([
      10, 7, 6, 2,
    ]);
  });
});

describe("wizardColumnOf", () => {
  it("lists the steps and the review entry at moment 1, current on the review", () => {
    expect(
      wizardColumnOf(
        STEPS,
        { kind: "step", step: 2, edit: false },
        missingOn(3),
      ),
    ).toEqual({
      steps: [
        { step: 1, state: "done" },
        { step: 2, state: "current" },
        { step: 3, state: "todo" },
        { step: 4, state: "done" },
      ],
      review: { current: false },
    });
    expect(
      wizardColumnOf(STEPS, { kind: "review" }, missingOn(3))?.review,
    ).toEqual({ current: true });
  });

  it("lists the steps alone at moment 3, and nothing on the profile", () => {
    expect(
      wizardColumnOf(STEPS, { kind: "step", step: 4, edit: true }, missingOn())
        ?.review,
    ).toBeNull();
    expect(wizardColumnOf(STEPS, { kind: "profile" }, missingOn())).toBeNull();
  });
});
