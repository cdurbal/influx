"use client";

// The dialog of the two acts on an INFLUXX proposal that ask a reason (docs/mvp/13 RG63, RG64; jalons/l4e/modele.md §1,
// §2; L4E-07): the consequence is written before the gesture, the reason is compulsory (10 to 1 000 characters, counted
// as the base counts them, the server having the last word), a refusal is a sentence under the field and the typed
// reason stays. The dialog is the page's piece: it asks, the page acts (`onConfirm`), and the focus goes back to the
// button that opened it when it closes (the `Dialog` primitive). Closed by success, the typed reason is forgotten.
import { useId, useRef, useState } from "react";
import { messages } from "@/messages/fr";
import {
  PANEL_ERROR_TEXT_CLASSES,
  PANEL_LABEL_CLASSES,
  PANEL_MUTED_CLASSES,
} from "./proposal-classes";
import { reasonCounterWords, reasonProblemOf } from "./proposal-view";
import { Button } from "./ui/Button";
import { Dialog } from "./ui/Dialog";
import { memberTextAreaClasses } from "./ui/field-classes";

const t = messages.proposalAct;

/** What the page answers: done (the dialog closes), or the sentence of the refusal (it stays, the reason kept). */
export type ActAnswer = { ok: true } | { ok: false; text: string };

export function ProposalActDialog({
  open,
  title,
  lead,
  label,
  confirm,
  busyLabel,
  danger = false,
  dataAttribute,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  /** The consequence, written before the gesture. */
  lead: string;
  label: string;
  confirm: string;
  busyLabel: string;
  /** The withdrawal cannot be undone: the confirm button is the danger one. */
  danger?: boolean;
  /** The mark the tests and the page read the dialog by. */
  dataAttribute: `data-${string}`;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<ActAnswer>;
}) {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const reasonId = useId();
  const counterId = useId();
  const leadId = useId();
  const errorId = useId();
  const problem = reasonProblemOf(reason);
  const shown = problem === "long" || (touched && problem !== null);

  async function submit() {
    if (busy) {
      return;
    }
    if (problem !== null) {
      setTouched(true);
      field.current?.focus();
      return;
    }
    setBusy(true);
    setRefusal(null);
    try {
      const answer = await onConfirm(reason.trim());
      if (answer.ok) {
        setReason("");
        setTouched(false);
      } else {
        setRefusal(answer.text);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      size="wide"
      dismissible={!busy}
      initialFocus={field}
      {...{ [dataAttribute]: "" }}
      actions={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t.cancel}
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            busy={busy}
            busyLabel={busyLabel}
            onClick={() => void submit()}
          >
            {confirm}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3 text-sm">
        <p id={leadId} className="text-text-primary">
          {lead}
        </p>
        <label htmlFor={reasonId} className={PANEL_LABEL_CLASSES}>
          {label}{" "}
          <span className={PANEL_MUTED_CLASSES}>{t.reasonRequired}</span>
        </label>
        <textarea
          ref={field}
          id={reasonId}
          rows={4}
          value={reason}
          readOnly={busy}
          aria-required="true"
          aria-invalid={shown ? true : undefined}
          aria-describedby={`${leadId} ${counterId}${refusal === null ? "" : ` ${errorId}`}`}
          onChange={(event) => setReason(event.currentTarget.value)}
          className={memberTextAreaClasses(shown)}
        />
        <p
          id={counterId}
          className={
            problem === "long" ? PANEL_ERROR_TEXT_CLASSES : PANEL_MUTED_CLASSES
          }
        >
          {reasonCounterWords(reason)}
        </p>
        {refusal === null ? null : (
          <p
            id={errorId}
            role="alert"
            data-act-refusal=""
            className={PANEL_ERROR_TEXT_CLASSES}
          >
            {refusal}
          </p>
        )}
      </div>
    </Dialog>
  );
}
