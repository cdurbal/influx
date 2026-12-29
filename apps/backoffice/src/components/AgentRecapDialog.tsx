"use client";

// The dialog « Proposer un récapitulatif » (docs/mvp/12 RG156, RG157, RG166; 17b; 20 §7; l4j/modele.md §7; L4J-10): the
// four texts prefilled from the published campaign, deliverables and calendar required, 500 characters at most each, an
// amount refused with the field named and the reason said, the typed text kept whatever happens. It asks; the memory
// (use-agent-recap-draft.ts) acts, and the API and the base judge again. No amount is asked for, read or kept (D48, D78).
import type { RecapField } from "@influx/contracts/backoffice-conversations";
import { useEffect, useId, useRef } from "react";
import { messages } from "@/messages/fr";
import { countCharacters, limitCharacters } from "./agent-composer-view";
import {
  RECAP_FIELDS,
  RECAP_FIELD_MAX_LENGTH,
  REQUIRED_RECAP_FIELDS,
  flaggedFieldsOf,
  problemTextOf,
  recapProblemsOf,
  recapRefusalTextOf,
} from "./agent-recap-view";
import {
  RECAP_FIELD_CLASSES,
  RECAP_FORM_CLASSES,
  RECAP_HINT_CLASSES,
  RECAP_LABEL_CLASSES,
  recapCounterClasses,
} from "./agent-recap-classes";
import { ErrorNotice } from "./ErrorNotice";
import { Button } from "./ui/Button";
import { Dialog } from "./ui/Dialog";
import { memberTextAreaClasses } from "./ui/field-classes";
import { FieldMessage } from "./ui/FieldMessage";
import type { RecapProposalMemory } from "./use-agent-recap-draft";

const t = messages.agentRecap;

export function AgentRecapDialog({
  open,
  memory,
  onClose,
  onProposed,
}: {
  open: boolean;
  memory: RecapProposalMemory;
  onClose: () => void;
  /** Runs once the proposal is accepted: the card is read again. */
  onProposed: () => void;
}) {
  const ids = useId();
  const fields = useRef<
    Partial<Record<RecapField, HTMLTextAreaElement | null>>
  >({});
  const { form, prefill, touched, busy, refusal, loadPrefill } = memory;
  const problems = recapProblemsOf(form);
  const flagged = flaggedFieldsOf(refusal);
  useEffect(() => {
    if (open) {
      loadPrefill();
    }
  }, [open, loadPrefill]);

  // The server refuses an amount (RG157, RG166): the focus goes to the first field it names, where the message is (J5).
  useEffect(() => {
    const first = RECAP_FIELDS.find((field) =>
      flaggedFieldsOf(refusal).includes(field),
    );
    if (first !== undefined) {
      fields.current[first]?.focus();
    }
  }, [refusal]);

  async function submit() {
    const outcome = await memory.submit();
    if (outcome === "sent") {
      onProposed();
      onClose();
    } else if (outcome === "invalid") {
      const first = RECAP_FIELDS.find((field) => problems[field] !== undefined);
      if (first !== undefined) {
        fields.current[first]?.focus();
      }
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t.dialog.title}
      size="wide"
      dismissible={!busy}
      data-agent-recap-dialog=""
      actions={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t.dialog.cancel}
          </Button>
          <Button
            variant="primary"
            busy={busy}
            busyLabel={t.dialog.submitting}
            onClick={() => void submit()}
            data-agent-recap-submit=""
          >
            {t.dialog.submit}
          </Button>
        </>
      }
    >
      <div className={RECAP_FORM_CLASSES}>
        <p className="text-text-primary">{t.dialog.lead}</p>
        <p className={RECAP_HINT_CLASSES}>{t.dialog.replaces}</p>
        <p className={RECAP_HINT_CLASSES} role="status">
          {prefill === "loading"
            ? t.dialog.loadingDraft
            : prefill === "ready"
              ? t.dialog.prefilled
              : prefill === "failed"
                ? t.dialog.draftFailed
                : prefill === "empty"
                  ? t.dialog.noDraft
                  : ""}
        </p>
        {refusal === null ? null : (
          <ErrorNotice>
            <span data-agent-recap-refusal={refusal.kind}>
              {recapRefusalTextOf(refusal)}
            </span>
          </ErrorNotice>
        )}
        {RECAP_FIELDS.map((field) => {
          const required = REQUIRED_RECAP_FIELDS.includes(field);
          const shownProblem = touched ? problems[field] : undefined;
          const amount = flagged.includes(field);
          const hasError = shownProblem !== undefined || amount;
          const fieldId = `${ids}-${field}`;
          const counterId = `${fieldId}-counter`;
          const messageId = `${fieldId}-message`;
          const count = countCharacters(form[field]);
          return (
            <div key={field} className={RECAP_FIELD_CLASSES}>
              <label htmlFor={fieldId} className={RECAP_LABEL_CLASSES}>
                {t.fields[field]}{" "}
                <span className={RECAP_HINT_CLASSES}>
                  {required ? t.dialog.required : t.dialog.optional}
                </span>
              </label>
              <textarea
                ref={(node) => {
                  fields.current[field] = node;
                }}
                id={fieldId}
                name={field}
                rows={3}
                value={form[field]}
                readOnly={busy}
                aria-required={required ? "true" : undefined}
                aria-invalid={hasError ? true : undefined}
                aria-describedby={`${counterId}${hasError ? ` ${messageId}` : ""}`}
                onChange={(event) =>
                  memory.edit(
                    field,
                    limitCharacters(
                      event.currentTarget.value,
                      RECAP_FIELD_MAX_LENGTH,
                    ),
                  )
                }
                className={memberTextAreaClasses(hasError)}
                data-agent-recap-field={field}
              />
              <p
                id={counterId}
                className={recapCounterClasses(count > RECAP_FIELD_MAX_LENGTH)}
              >
                {t.dialog.counter(count, RECAP_FIELD_MAX_LENGTH)}
              </p>
              {hasError ? (
                <FieldMessage kind="error" id={messageId}>
                  {amount
                    ? t.refused.amountField
                    : shownProblem === undefined
                      ? ""
                      : problemTextOf(shownProblem)}
                </FieldMessage>
              ) : null}
            </div>
          );
        })}
      </div>
    </Dialog>
  );
}
