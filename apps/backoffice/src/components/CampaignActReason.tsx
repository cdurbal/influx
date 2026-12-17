"use client";

// The reason and the internal comment of an act of an agent on a campaign (docs/mvp/09 RG93, RG94; l3c/modele.md
// §6; jalons/ruk/modele-po.md E17-Q09): the closed list in a select (C18), empty until the agent picks, then the
// comment, compulsory for « Autre », which stays internal (never the brand, never the e-mail). One piece for the
// correction, the pause, the resumption and the closing: the same four reasons, the same comment, the same checks.
// A refused field takes the focus, so that its message is read.
import {
  INTERVENTION_REASON_CODES,
  type InterventionReasonCode,
} from "@influx/contracts/campaign-review";
import { useEffect, useRef } from "react";
import { messages } from "@/messages/fr";
import type { Problem } from "./campaign-record-view";
import { Field } from "./ui/Field";
import {
  memberControlClasses,
  memberTextAreaClasses,
} from "./ui/field-classes";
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
  onReason: (code: InterventionReasonCode | null) => void;
  onComment: (text: string) => void;
}) {
  const reasonIds = useFieldIds();
  const commentIds = useFieldIds();
  const select = useRef<HTMLSelectElement>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  const reasonProblem = problem?.field === "reason" ? problem : null;
  const commentProblem = problem?.field === "comment" ? problem : null;

  // A refused field takes the focus: its message, tied to it, is then read (U25).
  useEffect(() => {
    if (problem?.field === "reason") {
      select.current?.focus();
    } else if (problem?.field === "comment") {
      text.current?.focus();
    }
  }, [problem]);

  return (
    <div className="flex flex-col gap-3">
      <Field
        ids={reasonIds}
        kind="single"
        size="bo"
        label={t.reasonLegend}
        error={reasonProblem?.text ?? null}
      >
        <select
          ref={select}
          id={reasonIds.control}
          value={reasonCode ?? ""}
          aria-invalid={reasonProblem !== null || undefined}
          aria-describedby={describedByOf(
            reasonProblem !== null && reasonIds.error,
          )}
          onChange={(event) =>
            onReason(
              INTERVENTION_REASON_CODES.find(
                (code) => code === event.target.value,
              ) ?? null,
            )
          }
          className={memberControlClasses(reasonProblem !== null)}
        >
          <option value="">{t.reasonPlaceholder}</option>
          {INTERVENTION_REASON_CODES.map((code) => (
            <option key={code} value={code}>
              {t.reasons[code]}
            </option>
          ))}
        </select>
      </Field>
      <Field
        ids={commentIds}
        kind="single"
        size="bo"
        label={t.comment}
        help={t.commentHelp}
        error={commentProblem?.text ?? null}
      >
        <textarea
          ref={text}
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
