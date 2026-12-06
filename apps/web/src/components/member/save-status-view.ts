// The state of the automatic save of a profile as C25 shows it (17 §4.2, §5.2; 07 RG111; ruf/modele-archi.md §1):
// the four states of the hooks (`idle`, `saving`, `saved`, `retrying`) become the four of the component, a new attempt
// being a failure that says it tries again; « Réessayer » is the `flush()` of the screen. Pure functions, unit-tested
// (tests/profile-steps.test.ts); the hooks keep the timing (600 ms, then 5 s), the screen the texts. Then the order of
// the answers of a profile's calls (RUF-fix-9).
import type { SaveState } from "@/components/brand-profile/use-brand-profile";
import type { SaveState as SaveStatusState } from "./ui/save-status-classes";

export type SaveStatusView = {
  state: SaveStatusState;
  /** When the last save was accepted, for « Saved at 14:07 »; null otherwise. */
  at: Date | null;
};

export function saveStatusViewOf(save: SaveState): SaveStatusView {
  switch (save.kind) {
    case "saving":
      return { state: "saving", at: null };
    case "saved":
      return { state: "saved", at: save.at };
    case "retrying":
      return { state: "failed", at: null };
    default:
      return { state: "idle", at: null };
  }
}

/**
 * Follows the saves for the one success that is announced (« Changes saved. »): the first save accepted after a failure,
 * whatever came between (the new attempt goes through `saving`). `failed` is what the screen keeps from one state to the next.
 */
export function recoveryOf(
  failed: boolean,
  next: SaveState,
): { failed: boolean; recovered: boolean } {
  if (next.kind === "retrying") {
    return { failed: true, recovered: false };
  }
  if (next.kind === "saved") {
    return { failed: false, recovered: failed };
  }
  return { failed, recovered: false };
}

/**
 * What « Save and finish later » does with the save it started (E03.1-CA04, CA05): it waits while the save runs, tells
 * « saved » at the first `saved` or `idle` (nothing to send: at once), and gives up at `retrying` (C25 says the failure).
 */
export function leaveOutcomeOf(save: SaveState): "wait" | "done" | "dropped" {
  switch (save.kind) {
    case "saving":
      return "wait";
    case "retrying":
      return "dropped";
    default:
      return "done";
  }
}

/** What a profile's answer carries of its progress: the score and the missing fields, both the API's (RU-33). */
type WithProgress = { completeness: unknown; missingRequired: unknown };

/**
 * The profile an answer gives, and when the call its progress comes from left (RUF-fix-9). Several calls run at once (a
 * save of the profile, a line of the networks, a read after a visual or a logo): the last answer to arrive is not always
 * the last the API computed. The fields are the answer's; its progress only if its call left no earlier than the call
 * of the progress held (`performance.now()` at the start of each call); otherwise the progress held stays.
 */
export function profileOfAnswer<Profile extends WithProgress>(
  held: { profile: Profile; at: number } | null,
  next: Profile,
  startedAt: number,
): { profile: Profile; at: number } {
  if (held === null || startedAt >= held.at) {
    return { profile: next, at: startedAt };
  }
  return {
    profile: {
      ...next,
      completeness: held.profile.completeness,
      missingRequired: held.profile.missingRequired,
    },
    at: held.at,
  };
}
