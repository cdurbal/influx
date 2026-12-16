"use client";

// The typed reason picker of queue 1 (docs/mvp/17b §4.3 `BoReasonPicker`; 15 RG7, RG8, RG114, RG116; 06 RG66;
// jalons/l2c/file.md A6; L2C-17): the closed list of its eight reasons, the message the brand will receive and what
// it can do next written under the reason picked, the agent's own text for the reason that has one (the internal
// comment stays in the decision block: one field for both issues). The sentences come from apps/api, from the very
// files of the e-mail: what is read here is what is sent (RG66, C6). The drawing is `ReasonPickerForm`'s.
import type { ReviewReason } from "@influx/contracts/backoffice-queues";
import {
  MEMBER_MESSAGE_MAX_LENGTH,
  MEMBER_MESSAGE_MIN_LENGTH,
} from "@influx/contracts/backoffice-queues";
import { messages } from "@/messages/fr";
import { nextStepLine, ReasonPickerForm } from "./ReasonPickerForm";
import {
  messagePreview,
  type Draft,
  type FieldProblem,
} from "./queue-review-view";

const t = messages.queueReview.decision;

export type PickerProblem = { field: FieldProblem | null; text: string };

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
  const picked =
    reasons.find((reason) => reason.code === draft.reasonCode) ?? null;
  const preview = picked === null ? null : messagePreview(picked, draft);

  return (
    <ReasonPickerForm
      words={{
        form: t.reasonTitle,
        legend: t.reasonLegend,
        invite: t.messageInvite,
        messageTo: t.messageToBrand,
        confirm: t.reasonConfirm,
        cancel: t.cancel,
        busy: t.busy,
      }}
      options={reasons.map((reason) => ({
        code: reason.code,
        label: t.reasonLabels[reason.code],
      }))}
      value={draft.reasonCode}
      onPick={(code) =>
        onChange({
          ...draft,
          reasonCode:
            reasons.find((reason) => reason.code === code)?.code ?? null,
        })
      }
      preview={
        preview === null
          ? null
          : {
              paragraphs: preview.paragraphs,
              next: nextStepLine(t.nextStep, preview.nextStep),
            }
      }
      own={
        picked?.requiresMemberMessage === true
          ? {
              label: t.otherMessage,
              help: t.otherMessageHelp,
              value: draft.memberMessage,
              max: MEMBER_MESSAGE_MAX_LENGTH,
              count: t.otherCount(
                draft.memberMessage.trim().length,
                MEMBER_MESSAGE_MAX_LENGTH,
                MEMBER_MESSAGE_MIN_LENGTH,
              ),
              onChange: (memberMessage) =>
                onChange({ ...draft, memberMessage }),
            }
          : null
      }
      problem={problem}
      busy={busy}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
