"use client";

// The closed list of reasons of a second issue (docs/mvp/17b §4.3; 15 RG7, RG8, RG114, RG116; 07 RG96, RG97;
// RUJ-05, E05.1-S34; RUJ-06): radio buttons, never a drop-down (the agent must SEE the reasons), one message under
// the list, the one the member will receive for the reason picked, and the agent's own text for the reason that has
// one. A panel, not a modal: ‹Échap› closes it and the draft stays with the screen. It only draws: each queue gives
// its reasons, its words and its sentences, served by apps/api from the files of the e-mail itself.
import { useEffect, useRef, type ReactNode } from "react";
import { ErrorNotice } from "./ErrorNotice";
import { Button } from "./ui/Button";
import { ChoiceGroup } from "./ui/ChoiceGroup";
import { Field } from "./ui/Field";
import { memberTextAreaClasses } from "./ui/field-classes";
import { describedByOf, useFieldIds } from "./ui/field-ids";

export type ReasonProblem = { field: string | null; text: string };

export type ReasonPreview = {
  paragraphs: readonly string[];
  /** What the member can do next, its words before it; absent where the queue serves none. */
  next: string | null;
};

export type ReasonPickerWords = {
  /** The name of the form. */
  form: string;
  legend: string;
  /** Said under the list before a reason is picked; absent where the queue words none. */
  invite: string | null;
  messageTo: string;
  confirm: string;
  cancel: string;
  busy: string;
};

export type OwnMessage = {
  label: string;
  help: string;
  value: string;
  /** The longest text the contract takes. */
  max: number;
  /** The count as written under the field; null where the queue counts nothing. */
  count: string | null;
  onChange: (next: string) => void;
};

export function ReasonPickerForm({
  words,
  title,
  lead,
  options,
  value,
  onPick,
  preview,
  own,
  extra,
  problem,
  busy,
  large = false,
  onConfirm,
  onCancel,
}: {
  words: ReasonPickerWords;
  title?: string;
  lead?: string;
  options: readonly { code: string; label: string }[];
  value: string | null;
  onPick: (code: string) => void;
  preview: ReasonPreview | null;
  /** The agent's own text, for the reason that asks for it. */
  own: OwnMessage | null;
  /**
   * What a queue says more of the reason picked, under its message (RUJ-08: queue 4, what the reason does beside
   * the refusal and the stop the agent confirms); its own errors are its own to draw.
   */
  extra?: ReactNode;
  problem: ReasonProblem | null;
  busy: boolean;
  /** On a phone (D58): the buttons stack at 44 px or more. */
  large?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const messageIds = useFieldIds();
  const panel = useRef<HTMLFormElement>(null);

  // The panel opens on its first reason (or the one already picked): the keyboard goes on from there.
  useEffect(() => {
    const picked = panel.current?.querySelector<HTMLInputElement>(
      "input[type=radio]:checked",
    );
    (
      picked ??
      panel.current?.querySelector<HTMLInputElement>("input[type=radio]")
    )?.focus();
  }, []);

  const messageProblem = problem?.field === "memberMessage" ? problem : null;
  const reasonProblem = problem?.field === "reason" ? problem : null;
  const otherProblem = problem?.field === null ? problem : null;

  // A refused field takes the focus: its message, tied to it, is then read (U25).
  useEffect(() => {
    if (problem?.field === "reason") {
      // A refusal left on a closed picker is read again at its opening: the choice made since keeps it.
      (
        panel.current?.querySelector<HTMLInputElement>(
          "input[type=radio]:checked",
        ) ?? panel.current?.querySelector<HTMLInputElement>("input[type=radio]")
      )?.focus();
    } else if (problem?.field === "memberMessage") {
      panel.current?.querySelector("textarea")?.focus();
    }
  }, [problem]);

  return (
    <form
      ref={panel}
      noValidate
      aria-label={words.form}
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) {
          onConfirm();
        }
      }}
      className="flex flex-col gap-3"
    >
      {title === undefined ? null : (
        <h3 className="font-display text-md font-bold text-text-primary">
          {title}
        </h3>
      )}
      {lead === undefined ? null : (
        <p className="text-sm text-text-secondary">{lead}</p>
      )}
      <ChoiceGroup
        type="radio"
        name="rejection-reason"
        label={words.legend}
        value={value}
        error={reasonProblem?.text ?? null}
        dense
        options={options.map((option) => ({
          code: option.code,
          label: option.label,
        }))}
        onChange={onPick}
      />

      {/* RUJ-05 (E05.1-S34): one message, under the list, the one the API serves with the reason picked */}
      <div
        aria-live="polite"
        data-member-sentence={preview === null ? undefined : ""}
        className="flex flex-col gap-1 text-sm text-text-secondary"
      >
        {preview === null ? (
          words.invite === null ? null : (
            <p>{words.invite}</p>
          )
        ) : (
          <>
            <p className="font-semibold text-text-primary">{words.messageTo}</p>
            {preview.paragraphs.map((paragraph) => (
              <p key={paragraph} className="whitespace-pre-wrap">
                {paragraph}
              </p>
            ))}
            {preview.next === null ? null : <p>{preview.next}</p>}
          </>
        )}
      </div>

      {extra}

      {own === null ? null : (
        <Field
          ids={messageIds}
          kind="single"
          label={own.label}
          help={own.help}
          counter={
            own.count === null
              ? undefined
              : {
                  value: own.value.trim().length,
                  max: own.max,
                  text: own.count,
                }
          }
          error={messageProblem?.text ?? null}
        >
          <textarea
            id={messageIds.control}
            rows={4}
            value={own.value}
            maxLength={own.max + 200}
            aria-invalid={messageProblem !== null || undefined}
            aria-describedby={describedByOf(
              messageIds.help,
              messageIds.counter,
              messageProblem !== null && messageIds.error,
            )}
            onChange={(event) => own.onChange(event.target.value)}
            className={memberTextAreaClasses(messageProblem !== null)}
          />
        </Field>
      )}

      {otherProblem === null ? null : (
        <ErrorNotice>{otherProblem.text}</ErrorNotice>
      )}
      <div
        className={
          large
            ? "flex flex-col gap-2 *:w-full"
            : "flex flex-wrap items-center gap-3"
        }
      >
        <Button
          type="submit"
          size={large ? "lg" : "md"}
          busy={busy}
          busyLabel={words.busy}
        >
          {words.confirm}
        </Button>
        <Button
          variant={large ? "secondary" : "text"}
          size={large ? "lg" : "md"}
          onClick={onCancel}
        >
          {words.cancel}
        </Button>
      </div>
    </form>
  );
}

/** « Ce que la marque pourra faire : … », one text node (E05.1-S34). */
export function nextStepLine(label: string, nextStep: string): string {
  return `${label} ${nextStep}`;
}
