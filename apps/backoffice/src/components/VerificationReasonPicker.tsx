"use client";

// The typed reason picker of a creator's refusal (docs/mvp/08 RG56 to RG59; 17b §4.3 `BoReasonPicker`;
// jalons/l2e/modele.md §5; L2E-22): the closed list as radio buttons (never a drop-down, the agent must SEE
// the reasons), the message the creator will receive written under the reason picked, what the creator can
// do next, the agent's own text for the two reasons that ask for it, and the stop that `minor` is: the
// agent confirms it. A panel, not a modal: ‹Échap› closes it and the draft stays with the screen (RG116).
// The sentences come from apps/api, from the very files of the e-mail: what is read here is what is sent.
// The radios, the text area, their errors and the buttons are the twins of the catalogue (C21, C18, C19,
// C10); a refused field takes the focus, so that its message is read.
import {
  VERIFICATION_MEMBER_MESSAGE_MAX_LENGTH,
  VERIFICATION_MEMBER_MESSAGE_MIN_LENGTH,
  type VerificationReasonRow,
} from "@influx/contracts/verification";
import { useEffect, useId, useRef } from "react";
import { messages } from "@/messages/fr";
import { BLOCK_TITLE, SECTION_CLASSES } from "./bo-classes";
import { ErrorNotice } from "./ErrorNotice";
import { Button } from "./ui/Button";
import { ChoiceGroup } from "./ui/ChoiceGroup";
import { Field } from "./ui/Field";
import {
  memberChoiceInputClasses,
  memberChoiceRowClasses,
  memberTextAreaClasses,
} from "./ui/field-classes";
import { describedByOf, useFieldIds } from "./ui/field-ids";
import { FieldMessage } from "./ui/FieldMessage";
import {
  messagePreview,
  reasonLabel,
  stopsEverything,
  type Draft,
  type Problem,
  type Who,
} from "./verification-decision-view";

const t = messages.verificationReview.decision;
const b = messages.verificationReview.brand.decision;

export function VerificationReasonPicker({
  reasons,
  who = "creator",
  draft,
  problem,
  busy,
  onChange,
  onConfirm,
  onCancel,
}: {
  reasons: readonly VerificationReasonRow[];
  /** The member the refusal speaks to: the creator's words, or the brand's (06 RG66, L2E-23). */
  who?: Who;
  draft: Draft;
  problem: Problem | null;
  busy: boolean;
  onChange: (next: Draft) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const titleId = useId();
  const stopErrorId = useId();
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
  const reasonProblem = problem?.field === "reason" ? problem : null;
  const messageProblem = problem?.field === "memberMessage" ? problem : null;
  const stopProblem = problem?.field === "stop" ? problem : null;
  const otherProblem =
    problem !== null &&
    problem.field !== "reason" &&
    problem.field !== "memberMessage" &&
    problem.field !== "stop" &&
    problem.field !== "internalComment"
      ? problem
      : null;

  // A refused field takes the focus: its message, tied to it, is then read (U25).
  useEffect(() => {
    const target =
      problem?.field === "reason"
        ? "input[type=radio]"
        : problem?.field === "stop"
          ? "input[type=checkbox]"
          : problem?.field === "memberMessage"
            ? "textarea"
            : null;
    if (target !== null) {
      // A refusal left on a closed picker is read again at its opening: the choice made since keeps it.
      (
        panel.current?.querySelector<HTMLElement>(`${target}:checked`) ??
        panel.current?.querySelector<HTMLElement>(target)
      )?.focus();
    }
  }, [problem]);

  return (
    <form
      ref={panel}
      noValidate
      aria-labelledby={titleId}
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) {
          onConfirm();
        }
      }}
      className={SECTION_CLASSES}
    >
      <h3 id={titleId} className={BLOCK_TITLE}>
        {t.reasonTitle}
      </h3>
      <ChoiceGroup
        type="radio"
        name="verification-rejection-reason"
        label={t.reasonLegend}
        value={draft.reasonCode}
        error={reasonProblem?.text ?? null}
        options={reasons.map((reason) => ({
          code: reason.code,
          label: reasonLabel(reason.code),
          // Every row has a note, empty but for the reason picked: a row that gained one would be
          // drawn anew, and the radio holding the keyboard with it.
          help:
            reason === picked && preview !== null
              ? [
                  who === "brand" ? b.messageToBrand : t.messageToCreator,
                  ...preview.paragraphs,
                  `${who === "brand" ? b.nextStep : t.nextStep} ${preview.nextStep}`,
                  ...(reason.escalatesToAdmin ? [t.escalates] : []),
                  ...(reason.purgesEvidence ? [t.purges] : []),
                ].join("\n")
              : "",
        }))}
        onChange={(code) =>
          onChange({
            ...draft,
            reasonCode:
              reasons.find((reason) => reason.code === code)?.code ?? null,
            stopConfirmed: false,
          })
        }
      />

      {picked !== null && stopsEverything(picked) ? (
        <div className="flex flex-col gap-2 rounded-md border-(length:--border-width-thick) border-feedback-warning-border p-3">
          <p className="text-sm font-semibold text-text-primary">{t.stop}</p>
          <label className={memberChoiceRowClasses()}>
            <input
              type="checkbox"
              checked={draft.stopConfirmed}
              aria-invalid={stopProblem !== null || undefined}
              aria-describedby={stopProblem === null ? undefined : stopErrorId}
              onChange={(event) =>
                onChange({ ...draft, stopConfirmed: event.target.checked })
              }
              className={memberChoiceInputClasses()}
            />
            {t.stopConfirm}
          </label>
          {stopProblem === null ? null : (
            <FieldMessage kind="error" id={stopErrorId}>
              {stopProblem.text}
            </FieldMessage>
          )}
        </div>
      ) : null}

      {picked?.requiresMemberMessage === true ? (
        <Field
          ids={messageIds}
          kind="single"
          label={who === "brand" ? b.ownMessage : t.ownMessage}
          help={who === "brand" ? b.ownMessageHelp : t.ownMessageHelp}
          counter={{
            value: draft.memberMessage.trim().length,
            max: VERIFICATION_MEMBER_MESSAGE_MAX_LENGTH,
            text: t.ownCount(
              draft.memberMessage.trim().length,
              VERIFICATION_MEMBER_MESSAGE_MAX_LENGTH,
              VERIFICATION_MEMBER_MESSAGE_MIN_LENGTH,
            ),
          }}
          error={messageProblem?.text ?? null}
        >
          <textarea
            id={messageIds.control}
            rows={4}
            value={draft.memberMessage}
            maxLength={VERIFICATION_MEMBER_MESSAGE_MAX_LENGTH + 200}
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
      <div className="flex flex-wrap gap-3">
        <Button type="submit" busy={busy} busyLabel={t.busy}>
          {t.reasonConfirm}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          {t.cancel}
        </Button>
      </div>
    </form>
  );
}
