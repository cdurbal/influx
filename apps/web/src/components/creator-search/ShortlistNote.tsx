"use client";

// The private note of one creator of a list (E09.2-S13 to S15, C55; docs/mvp/10 RG51; jalons/ruh A §6, B §4; D45, D60):
// read as a quoted line with « Modifier la note » (or « Ajouter une note privée »), written in a field of 500 characters
// that saves 600 ms after the last key (use-note-autosave.ts), its state under it (C25), « Terminer » folds it after
// sending what is left. Nobody but the brand reads it; it goes nowhere but the API of the list.
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { TEXT_LINK_CLASSES } from "@/components/auth/auth-classes";
import { Button } from "@/components/member/ui/Button";
import { SaveStatus } from "@/components/member/ui/SaveStatus";
import { TextAreaField } from "@/components/member/ui/TextAreaField";
import { PenLineIcon, PlusIcon } from "@/components/ui/icons";
import {
  SHORTLIST_NOTE_QUOTE_CLASSES,
  SHORTLIST_NOTE_QUOTE_ICON_CLASSES,
} from "./creator-search-classes";
import { noteOf, SHORTLIST_NOTE_MAX } from "./shortlists-view";
import { useNoteAutosave } from "./use-note-autosave";
import type { SelectionOutcome } from "./use-shortlists";

export function ShortlistNote({
  alias,
  note,
  save,
  discard,
}: {
  alias: string;
  note: string | null;
  save: (alias: string, note: string | null) => Promise<SelectionOutcome>;
  discard: boolean;
}) {
  const t = useTranslations("creatorSearch");
  const locale = useLocale();
  const autosave = useNoteAutosave({ alias, note, save, discard });
  const { state, status } = autosave;
  const [editing, setEditing] = useState(false);
  const fieldId = useId();
  const opener = useRef<HTMLButtonElement | null>(null);
  const backToOpener = useRef(false);
  const written = noteOf(state.text);

  // the field takes the focus when the note opens, « Modifier la note » when it folds
  useEffect(() => {
    if (editing) {
      document.getElementById(fieldId)?.focus();
    } else if (backToOpener.current) {
      backToOpener.current = false;
      opener.current?.focus();
    }
  }, [editing, fieldId]);

  const failedText =
    state.failure === "rate_limited" || state.failure === "invalid_note"
      ? t(`shortlist.refusal.${state.failure}`)
      : t("list.note.unsaved");
  const showStatus =
    status !== "idle" &&
    (editing || status === "failed" || status === "saving");
  const statusLine = showStatus ? (
    <SaveStatus
      state={status}
      savedAt={
        state.savedAt === null
          ? undefined
          : new Intl.DateTimeFormat(locale, { timeStyle: "short" }).format(
              state.savedAt,
            )
      }
      idleText=""
      savingText={t("list.note.saving")}
      savedText={(time) => t("list.note.savedAt", { time })}
      failedText={failedText}
      retryLabel={t("failed.retry")}
      onRetry={autosave.retry}
      data-note-status={alias}
    />
  ) : null;

  if (!editing) {
    return (
      <>
        {written === null ? null : (
          <p className={SHORTLIST_NOTE_QUOTE_CLASSES} data-note-text="">
            <PenLineIcon
              aria-hidden="true"
              className={SHORTLIST_NOTE_QUOTE_ICON_CLASSES}
            />
            <q>{written}</q>
          </p>
        )}
        <button
          ref={opener}
          type="button"
          data-note-edit={alias}
          className={TEXT_LINK_CLASSES}
          onClick={() => setEditing(true)}
        >
          {written === null ? (
            <>
              <PlusIcon
                aria-hidden="true"
                className="inline size-(--size-icon-sm) align-text-bottom"
              />{" "}
              {t("list.note.add")}
            </>
          ) : (
            t("list.note.edit")
          )}
        </button>
        {statusLine}
      </>
    );
  }
  return (
    <>
      <TextAreaField
        id={fieldId}
        name={`note-${alias}`}
        label={t("list.note.label")}
        help={t("list.note.help")}
        value={state.text}
        onChange={autosave.setText}
        maxLength={SHORTLIST_NOTE_MAX}
        counterText={(count, max) => t("list.note.counter", { count, max })}
        rows={3}
        data-save-note={alias}
      />
      {statusLine}
      <Button
        variant="text"
        data-note-done={alias}
        onClick={() => {
          autosave.flush();
          backToOpener.current = true;
          setEditing(false);
        }}
      >
        {t("list.note.done")}
      </Button>
    </>
  );
}
