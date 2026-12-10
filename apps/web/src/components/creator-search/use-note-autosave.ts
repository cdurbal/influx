"use client";

// The private note of one creator, saved as it is typed (docs/mvp/22-refonte-ux-ui E09 §5, jalons/ruh A §6; D60), outside
// the component (CLAUDE.md §5): the transitions are `noteAutosaveReducer` (note-autosave.ts, tested alone). The note leaves
// 600 ms after the last key, one send at a time; leaving the card, « Terminer » and the unmount send what is left at
// once. A failure is told and waits for « Réessayer »: nothing is retried alone. The text is never replaced by the answer.
import { useCallback, useEffect, useReducer, useRef } from "react";
import {
  initialNoteState,
  mayAutosave,
  NOTE_AUTOSAVE_DELAY_MS,
  noteAutosaveReducer,
  noteStatusOf,
  type NoteAutosaveState,
  type NoteStatus,
} from "./note-autosave";
import { noteOf, noteProblemOf } from "./shortlists-view";
import type { SelectionOutcome } from "./use-shortlists";

export type NoteAutosave = {
  state: NoteAutosaveState;
  status: NoteStatus;
  setText: (text: string) => void;
  /** « Réessayer »: sends the text as it stands. */
  retry: () => void;
  /** Sends what is not sent yet, without waiting for the pause (« Terminer », a card that leaves). */
  flush: () => void;
};

export function useNoteAutosave(options: {
  alias: string;
  /** The note the list holds for this creator when the card is drawn. */
  note: string | null;
  save: (alias: string, note: string | null) => Promise<SelectionOutcome>;
  /** The creator leaves the list: its note goes with it, nothing more is sent (a send would meet an item that is gone). */
  discard?: boolean;
}): NoteAutosave {
  const { alias } = options;
  const [state, dispatch] = useReducer(
    noteAutosaveReducer,
    options.note,
    initialNoteState,
  );
  const latest = useRef(state);
  const confirmed = useRef(options.note);
  const sending = useRef(false);
  const flushing = useRef(false);
  const save = useRef(options.save);
  const discarded = useRef(options.discard === true);
  useEffect(() => {
    latest.current = state;
    save.current = options.save;
    discarded.current = options.discard === true;
  });

  const send = useCallback(async () => {
    if (sending.current) {
      return;
    }
    for (;;) {
      const text = latest.current.text;
      const note = noteOf(text);
      if (
        discarded.current ||
        note === confirmed.current ||
        noteProblemOf(text) !== null
      ) {
        flushing.current = false;
        return;
      }
      sending.current = true;
      dispatch({ type: "started" });
      const outcome = await save.current(alias, note);
      sending.current = false;
      if (outcome.kind === "refused") {
        flushing.current = false;
        dispatch({ type: "failed", failure: outcome.failure });
        return;
      }
      confirmed.current = note;
      dispatch({ type: "done", note, at: new Date() });
      // the member went on typing while it was in flight and asked for the end: the last text leaves now
      if (!flushing.current) {
        return;
      }
    }
  }, [alias]);

  // a pause of 600 ms after the last key sends the note (a new key, a send done or a failure start it again)
  useEffect(() => {
    if (!mayAutosave(state)) {
      return;
    }
    const timer = setTimeout(() => void send(), NOTE_AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [state, send]);

  // the card leaves the page: what is typed is sent, never dropped
  useEffect(() => {
    return () => {
      flushing.current = true;
      void send();
    };
  }, [send]);

  const flush = useCallback(() => {
    flushing.current = true;
    void send();
  }, [send]);

  return {
    state,
    status: noteStatusOf(state),
    setText: (text) => dispatch({ type: "typed", text }),
    retry: () => {
      dispatch({ type: "retry" });
      void send();
    },
    flush,
  };
}
