"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "@/components/ui/class-names";
import { PenLineIcon } from "@/components/ui/icons";
import { Button } from "./Button";
import { FieldMessage } from "./FieldMessage";
import { memberControlClasses } from "./field-classes";
import {
  INLINE_EDIT_CONTROL_CLASSES,
  INLINE_EDIT_FLASH_CLASSES,
  INLINE_EDIT_FORM_CLASSES,
  INLINE_EDIT_MESSAGE_CLASSES,
  INLINE_EDIT_PENCIL_CLASSES,
  INLINE_EDIT_PENCIL_ICON_CLASSES,
  INLINE_EDIT_READING_CLASSES,
} from "./inline-edit-classes";
import { passThroughOf, type PassThroughProps } from "./pass-through";

/** What the editor holds: a line of text, or one choice among a few. */
export type InlineEditField =
  | { kind: "text"; maxLength: number }
  | { kind: "select"; options: readonly { value: string; label: string }[] };

/** What a save came to: it went through, or it is told in words (the text stays in the field). */
export type InlineEditResult =
  { ok: true } | { ok: false; error: string | null };

export type InlineEditProps = {
  field: InlineEditField;
  /** The value as saved. */
  value: string;
  /** The name of the field, read and never seen (« Nom de la sélection »). */
  label: string;
  /** The name of the pencil (« Renommer la sélection »). */
  editLabel: string;
  saveLabel: string;
  cancelLabel: string;
  /** What is read, given the pencil to place; the pencil alone when absent. */
  reading?: (pencil: ReactNode) => ReactNode;
  /** What is wrong with a value before it leaves, in words; null when nothing. Nothing is sent while it answers. */
  validate?: (value: string) => string | null;
  /** The save: the screen sends, announces and answers. */
  onSave: (value: string) => Promise<InlineEditResult>;
  className?: string;
};

/**
 * The edit in place (C55): the reading with its pencil; the pencil opens one field, `Entrée` saves, `Échap` cancels,
 * « Annuler » gives the focus back to the pencil. An empty or refused value marks the field invalid and says why, and
 * nothing is sent; during the send the save is `aria-disabled`; a failure keeps the text; a success folds the editor,
 * flashes the reading once and puts the focus on the pencil. It decides nothing about the value.
 */
export function InlineEdit({
  field,
  value,
  label,
  editLabel,
  saveLabel,
  cancelLabel,
  reading,
  validate,
  onSave,
  className,
  ...rest
}: InlineEditProps & PassThroughProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [flashing, setFlashing] = useState(false);
  const control = useRef<HTMLInputElement | HTMLSelectElement | null>(null);
  const pencil = useRef<HTMLButtonElement | null>(null);
  const backToPencil = useRef(false);
  const sending = useRef(false);
  const fieldId = useId();
  const messageId = useId();

  // the field takes the focus when the editor opens, the pencil when it folds
  useEffect(() => {
    if (editing) {
      control.current?.focus();
    } else if (backToPencil.current) {
      backToPencil.current = false;
      pencil.current?.focus();
    }
  }, [editing]);

  function open() {
    setDraft(value);
    setError(null);
    setEditing(true);
  }

  function cancel() {
    backToPencil.current = true;
    setEditing(false);
  }

  async function save(event?: FormEvent) {
    event?.preventDefault();
    if (sending.current) {
      return;
    }
    const found = validate?.(draft) ?? null;
    if (found !== null) {
      setError(found);
      control.current?.focus();
      return;
    }
    sending.current = true;
    setBusy(true);
    setError(null);
    const result = await onSave(draft);
    sending.current = false;
    setBusy(false);
    if (result.ok) {
      backToPencil.current = true;
      setFlashing(true);
      setEditing(false);
    } else {
      setError(result.error);
    }
  }

  const pencilButton = (
    <button
      ref={pencil}
      type="button"
      aria-label={editLabel}
      data-inline-edit-open=""
      className={INLINE_EDIT_PENCIL_CLASSES}
      onClick={open}
    >
      <PenLineIcon
        aria-hidden="true"
        className={INLINE_EDIT_PENCIL_ICON_CLASSES}
      />
    </button>
  );

  return (
    <div {...passThroughOf(rest)} data-inline-edit="" className={className}>
      {editing ? (
        <form
          onSubmit={(event) => void save(event)}
          className={INLINE_EDIT_FORM_CLASSES}
          data-inline-edit-form=""
        >
          <label htmlFor={fieldId} className="sr-only">
            {label}
          </label>
          {field.kind === "text" ? (
            <input
              ref={(element) => {
                control.current = element;
              }}
              id={fieldId}
              type="text"
              autoComplete="off"
              maxLength={field.maxLength}
              value={draft}
              aria-invalid={error === null ? undefined : true}
              aria-describedby={error === null ? undefined : messageId}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event: KeyboardEvent) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  cancel();
                }
              }}
              className={cn(
                memberControlClasses(error !== null),
                INLINE_EDIT_CONTROL_CLASSES,
              )}
            />
          ) : (
            <select
              ref={(element) => {
                control.current = element;
              }}
              id={fieldId}
              value={draft}
              aria-invalid={error === null ? undefined : true}
              aria-describedby={error === null ? undefined : messageId}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event: KeyboardEvent) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  cancel();
                }
              }}
              className={cn(
                memberControlClasses(error !== null),
                INLINE_EDIT_CONTROL_CLASSES,
              )}
            >
              {field.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          )}
          <Button type="submit" aria-disabled={busy} data-inline-edit-save="">
            {saveLabel}
          </Button>
          <Button variant="text" data-inline-edit-cancel="" onClick={cancel}>
            {cancelLabel}
          </Button>
          {error === null ? null : (
            <div className={INLINE_EDIT_MESSAGE_CLASSES}>
              <FieldMessage kind="error" id={messageId}>
                {error}
              </FieldMessage>
            </div>
          )}
        </form>
      ) : (
        <span
          data-inline-edit-reading=""
          className={cn(
            INLINE_EDIT_READING_CLASSES,
            flashing && INLINE_EDIT_FLASH_CLASSES,
          )}
          onAnimationEnd={() => setFlashing(false)}
        >
          {reading === undefined ? pencilButton : reading(pencilButton)}
        </span>
      )}
    </div>
  );
}
