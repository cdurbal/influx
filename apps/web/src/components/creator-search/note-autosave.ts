// The private note of a creator, saved as it is typed (docs/mvp/22-refonte-ux-ui E09 §5, jalons/ruh A §6, B §4; D60, RG51):
// the transitions as pure functions, so that a note is never lost and never sent twice for one pause. One send at a time
// per creator; the text stays what the member typed, whatever the API answers; a failure waits for « Réessayer » (nothing
// is retried alone, 429 included). The decisions on a note (its length, who may read it) are the base's.
import {
  noteOf,
  noteProblemOf,
  type SelectionFailure,
} from "./shortlists-view";

/** The pause after the last key before the note leaves (E09 §5). */
export const NOTE_AUTOSAVE_DELAY_MS = 600;

export type NoteAutosaveState = {
  /** What the member typed. */
  text: string;
  /** The note the base holds, as it was last confirmed (null: none). */
  saved: string | null;
  /** A send runs. */
  sending: boolean;
  /** The last send was refused: nothing leaves again before « Réessayer » or a new key. */
  failure: SelectionFailure | null;
  /** The moment of the last confirmation, said as « Enregistrée à {heure} »; null until a send went through. */
  savedAt: Date | null;
};

export type NoteAutosaveAction =
  | { type: "typed"; text: string }
  | { type: "started" }
  | { type: "done"; note: string | null; at: Date }
  | { type: "failed"; failure: SelectionFailure }
  | { type: "retry" };

export function initialNoteState(note: string | null): NoteAutosaveState {
  return {
    text: note ?? "",
    saved: note,
    sending: false,
    failure: null,
    savedAt: null,
  };
}

/** The text differs from the note the base holds (a blank text is « none », a trailing space is nothing). */
export function isDirty(state: NoteAutosaveState): boolean {
  return noteOf(state.text) !== state.saved;
}

/** A pause of typing may send: something to send, nothing in flight, nothing refused, a length the base accepts. */
export function mayAutosave(state: NoteAutosaveState): boolean {
  return (
    isDirty(state) &&
    !state.sending &&
    state.failure === null &&
    noteProblemOf(state.text) === null
  );
}

/** What the line under the field says (C25): nothing before a first gesture, then sending, saved or not saved. */
export type NoteStatus = "idle" | "saving" | "saved" | "failed";

export function noteStatusOf(state: NoteAutosaveState): NoteStatus {
  if (state.failure !== null) {
    return "failed";
  }
  if (state.sending || isDirty(state)) {
    return "saving";
  }
  return state.savedAt === null ? "idle" : "saved";
}

export function noteAutosaveReducer(
  state: NoteAutosaveState,
  action: NoteAutosaveAction,
): NoteAutosaveState {
  switch (action.type) {
    case "typed":
      // a new key is a new gesture: the refusal of before no longer stands for this text
      return { ...state, text: action.text, failure: null };
    case "started":
      return { ...state, sending: true, failure: null };
    case "done":
      return {
        ...state,
        sending: false,
        saved: action.note,
        failure: null,
        savedAt: action.at,
      };
    case "failed":
      return { ...state, sending: false, failure: action.failure };
    case "retry":
      return { ...state, failure: null };
  }
}
