"use client";

// The typed reason picker (docs/mvp/17b §4.3 `BoReasonPicker`; 15 RG7, RG8, RG114, RG116; 06 RG66;
// jalons/l2c/file.md A6; L2C-17): the closed list as radio buttons (never a drop-down, the agent must
// SEE the eight reasons), the message the brand will receive and what it can do next written under the
// reason picked, the agent's own text for the reason that has one, (the internal comment stays
// in the decision block: one field for both issues). A panel, not a
// modal: ‹Échap› closes it and the draft stays with the screen (RG116). The sentences come from
// apps/api, from the very files of the e-mail: what is read here is what is sent (RG66, C6). The radios,
// the text area, their errors and the buttons are the twins of the catalogue (C21, C18, C19, C10); a
// refused field takes the focus, so that its message is read.
import type { ReviewReason } from "@influx/contracts/backoffice-queues";
import {
  MEMBER_MESSAGE_MAX_LENGTH,
  MEMBER_MESSAGE_MIN_LENGTH,
} from "@influx/contracts/backoffice-queues";
import { useEffect, useId, useRef } from "react";
import { messages } from "@/messages/fr";
import { ErrorNotice } from "./ErrorNotice";
import { Button } from "./ui/Button";
import { ChoiceGroup } from "./ui/ChoiceGroup";
import { Field } from "./ui/Field";
import { memberTextAreaClasses } from "./ui/field-classes";
import { describedByOf, useFieldIds } from "./ui/field-ids";
import {
  messagePreview,
  type Draft,
  type FieldProblem,
} from "./queue-review-view";

const t = messages.queueReview.decision;

export type PickerProblem = { field: FieldProblem | null; text: string };

/** « Ce que la marque pourra faire : … », one text node (E05.1-S34). */
function nextStepLine(nextStep: string): string {
  return `${t.nextStep} ${nextStep}`;
}

export function BoReasonPicker({
  reasons,
  draft,
  problem,
  busy,
  onChange,
  onConfirm,
  onCancel,
}: {
  reasons: readonly ReviewReason[];
  draft: Draft;
  problem: PickerProblem | null;
  busy: boolean;
  onChange: (next: Draft) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const messageId = useId();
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

  const picked =
    reasons.find((reason) => reason.code === draft.reasonCode) ?? null;
  const preview = picked === null ? null : messagePreview(picked, draft);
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
      aria-label={t.reasonTitle}
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) {
          onConfirm();
        }
      }}
      className="flex flex-col gap-3"
    >
      <ChoiceGroup
        type="radio"
        name="rejection-reason"
        label={t.reasonLegend}
        value={draft.reasonCode}
        error={reasonProblem?.text ?? null}
        dense
        options={reasons.map((reason) => ({
          code: reason.code,
          label: t.reasonLabels[reason.code],
        }))}
        onChange={(code) =>
          onChange({
            ...draft,
            reasonCode:
              reasons.find((reason) => reason.code === code)?.code ?? null,
          })
        }
      />

      {/* RUJ-05 (E05.1-S34): one message, under the list, the one the API serves with the reason picked */}
      <div
        id={messageId}
        aria-live="polite"
        className="flex flex-col gap-1 text-sm text-text-secondary"
      >
        {preview === null ? (
          <p>{t.messageInvite}</p>
        ) : (
          <>
            <p className="font-semibold text-text-primary">
              {t.messageToBrand}
            </p>
            {preview.paragraphs.map((paragraph) => (
              <p key={paragraph} className="whitespace-pre-wrap">
                {paragraph}
              </p>
            ))}
            <p>{nextStepLine(preview.nextStep)}</p>
          </>
        )}
      </div>

      {picked?.requiresMemberMessage === true ? (
        <Field
          ids={messageIds}
          kind="single"
          label={t.otherMessage}
          help={t.otherMessageHelp}
          counter={{
            value: draft.memberMessage.trim().length,
            max: MEMBER_MESSAGE_MAX_LENGTH,
            text: t.otherCount(
              draft.memberMessage.trim().length,
              MEMBER_MESSAGE_MAX_LENGTH,
              MEMBER_MESSAGE_MIN_LENGTH,
            ),
          }}
          error={messageProblem?.text ?? null}
        >
          <textarea
            id={messageIds.control}
            rows={4}
            value={draft.memberMessage}
            maxLength={MEMBER_MESSAGE_MAX_LENGTH + 200}
            aria-invalid={messageProblem !== null || undefined}
            aria-describedby={describedByOf(
              messageIds.help,
              messageIds.counter,
              messageProblem !== null && messageIds.error,
            )}
            onChange={(event) =>
              onChange({ ...draft, memberMessage: event.target.value })
            }
            className={memberTextAreaClasses(messageProblem !== null)}
          />
        </Field>
      ) : null}

      {otherProblem === null ? null : (
        <ErrorNotice>{otherProblem.text}</ErrorNotice>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" busy={busy} busyLabel={t.busy}>
          {t.reasonConfirm}
        </Button>
        <Button variant="text" onClick={onCancel}>
          {t.cancel}
        </Button>
      </div>
    </form>
  );
}
