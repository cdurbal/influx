"use client";

// The reason and the internal comment of an act of an agent on a campaign (docs/mvp/09 RG93, RG94; l3c/modele.md
// §6; L3C-09): the closed list as radio buttons (the agent SEES the four reasons, never a drop-down), then the
// comment, compulsory for « Autre », which stays internal (never the brand, never the e-mail). One piece for the
// correction, the pause, the resumption and the closing: the same four reasons, the same comment, the same checks.
// The radios, the text area and their errors are the twins of the catalogue (C21, C18, C19); a refused field takes
// the focus, so that its message is read.
import {
  INTERVENTION_REASON_CODES,
  type InterventionReasonCode,
} from "@influx/contracts/campaign-review";
import { useEffect, useId, useRef } from "react";
import { messages } from "@/messages/fr";
import type { Problem } from "./campaign-record-view";
import { ChoiceGroup } from "./ui/ChoiceGroup";
import { Field } from "./ui/Field";
import { memberTextAreaClasses } from "./ui/field-classes";
import { describedByOf, useFieldIds } from "./ui/field-ids";

const t = messages.campaignRecord.actions;

export function CampaignActReason({
  reasonCode,
  comment,
  problem,
  onReason,
  onComment,
}: {
  reasonCode: InterventionReasonCode | null;
  comment: string;
  problem: Problem | null;
  onReason: (code: InterventionReasonCode) => void;
  onComment: (text: string) => void;
}) {
  const name = useId();
  const commentIds = useFieldIds();
  const root = useRef<HTMLDivElement>(null);
  const reasonProblem = problem?.field === "reason" ? problem : null;
  const commentProblem = problem?.field === "comment" ? problem : null;

  // A refused field takes the focus: its message, tied to it, is then read (U25).
  useEffect(() => {
    const target =
      problem?.field === "reason"
        ? "input[type=radio]"
        : problem?.field === "comment"
          ? "textarea"
          : null;
    if (target !== null) {
      (
        root.current?.querySelector<HTMLElement>(`${target}:checked`) ??
        root.current?.querySelector<HTMLElement>(target)
      )?.focus();
    }
  }, [problem]);

  return (
    <div ref={root} className="flex flex-col gap-3">
      <ChoiceGroup
        type="radio"
        name={name}
        label={t.reasonLegend}
        value={reasonCode}
        error={reasonProblem?.text ?? null}
        options={INTERVENTION_REASON_CODES.map((code) => ({
          code,
          label: t.reasons[code],
        }))}
        onChange={(picked) => {
          const code = INTERVENTION_REASON_CODES.find(
            (candidate) => candidate === picked,
          );
          if (code !== undefined) {
            onReason(code);
          }
        }}
      />
      <Field
        ids={commentIds}
        kind="single"
        label={t.comment}
        help={t.commentHelp}
        error={commentProblem?.text ?? null}
      >
        <textarea
          id={commentIds.control}
          rows={3}
          value={comment}
          aria-invalid={commentProblem !== null || undefined}
          aria-describedby={describedByOf(
            commentIds.help,
            commentProblem !== null && commentIds.error,
          )}
          onChange={(event) => onComment(event.target.value)}
          className={memberTextAreaClasses(commentProblem !== null)}
        />
      </Field>
    </div>
  );
}
