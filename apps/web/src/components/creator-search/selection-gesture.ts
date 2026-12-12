// What one press on an add button of a profile decides (E02b.1-S05, S38, S42, S44; docs/mvp/10 RG51, RG55; jalons/ruh
// line fix-4, RUHT-4), outside the hook (CLAUDE.md §5) so that it is tested alone: whether a press goes through, which
// call it makes, and what the region says once the API has answered. Nothing is decided about the lists here: the base
// does; these only keep the three buttons honest.
import type { SelectionFailure } from "./shortlists-view";

/** The state of the lists a press reads (the phase of the memory, the active list and the creators it holds once read). */
export type GestureContext = {
  phase: string;
  activeId: string | null;
  aliases: readonly string[] | null;
};

/** The lists or the creators of the active list are not read yet: a gesture would be blind. */
export function isWaiting(context: GestureContext): boolean {
  return (
    context.phase !== "ready" ||
    (context.activeId !== null && context.aliases === null)
  );
}

/** A press while one is in flight, or while the lists are not read, calls nothing. */
export function mayPress(inFlight: boolean, waiting: boolean): boolean {
  return !inFlight && !waiting;
}

/** The call a press makes: a creator in the list is taken out, any other is added. */
export function callOf(held: boolean): "add" | "drop" {
  return held ? "drop" : "add";
}

/** What the API answered, as far as the gesture reads it. */
export type GestureOutcome =
  | { kind: "ok"; count?: number }
  | { kind: "refused"; failure: SelectionFailure };

/** What the region says, as a key of `creatorSearch` and its values; the refusal also stays under the control pressed. */
export type GestureAnswer = {
  refusal: SelectionFailure | null;
  announce:
    | {
        key: "announce.added" | "announce.removed";
        values: { alias: string; name: string; count: number };
      }
    | { key: `shortlist.refusal.${SelectionFailure}` };
};

export function answerOf(
  held: boolean,
  outcome: GestureOutcome,
  alias: string,
  name: string,
): GestureAnswer {
  if (outcome.kind === "refused") {
    return {
      refusal: outcome.failure,
      announce: { key: `shortlist.refusal.${outcome.failure}` },
    };
  }
  return {
    refusal: null,
    announce: {
      key: held ? "announce.removed" : "announce.added",
      values: { alias, name, count: outcome.count ?? 0 },
    },
  };
}
