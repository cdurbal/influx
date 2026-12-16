"use client";

// The column of the decision screen of an identifier change, queue 6 (RUJ-09; E05.8-S04; docs/mvp/08 RG78, CA54;
// 15 RG114 to RG116; jalons/l2f/modele.md §1 points 12 and 13): two issues in `DecisionColumn`. «v», « même
// compte », is a recap where the agent TYPES the handle he reads (nothing is pre-filled, CA25); «r», the demand of
// a new proof, is a pane that says what it does before it is confirmed. A key never decides alone. No rule here.
import { VERIFICATION_INTERNAL_COMMENT_MAX_LENGTH } from "@influx/contracts/verification";
import { useEffect, useRef } from "react";
import { messages } from "@/messages/fr";
import { DecisionColumn, type DecisionPanel } from "./DecisionColumn";
import { ErrorNotice } from "./ErrorNotice";
import type { IdentifierPanel } from "./identifier-decision-view";
import { Button } from "./ui/Button";
import type { Draft, Problem } from "./verification-decision-view";
import { TypedField } from "./VerificationRecordBlock";

const d = messages.identifierReview.decision;
const shared = messages.claimedReview;

/** The pane of the column that each panel of the queue is: « même compte » is the recap, ‹v›. */
const COLUMN_PANE = { confirm: "publish", proof: "reject" } as const;

/** « Exiger une nouvelle preuve »: what it does, then the gesture, which takes the focus. */
function ProofPane({
  problem,
  busy,
  onConfirm,
  onCancel,
}: {
  problem: Problem | null;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const confirm = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    confirm.current?.focus();
  }, []);
  return (
    <form
      noValidate
      aria-label={d.proofTitle}
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) {
          onConfirm();
        }
      }}
      className="flex flex-col gap-3"
    >
      <h3 className="font-display text-md font-bold text-text-primary">
        {d.proofTitle}
      </h3>
      <p className="text-sm text-text-secondary">{d.proofLead}</p>
      {problem === null ? null : <ErrorNotice>{problem.text}</ErrorNotice>}
      <div className="flex flex-wrap items-center gap-3">
        <Button ref={confirm} type="submit" busy={busy} busyLabel={shared.busy}>
          {d.proofConfirm}
        </Button>
        <Button variant="text" onClick={onCancel}>
          {shared.cancel}
        </Button>
      </div>
    </form>
  );
}

export function IdentifierChangeColumn({
  panel,
  draft,
  problem,
  busy,
  onPanel,
  onClose,
  onDraft,
  onConfirm,
  onRequireProof,
  onRelease,
}: {
  panel: IdentifierPanel | "release" | null;
  draft: Draft;
  problem: Problem | null;
  /** The call in flight: a decision, or the release. */
  busy: "decision" | "release" | null;
  onPanel: (next: IdentifierPanel | null) => void;
  onClose: () => void;
  onDraft: (next: Draft) => void;
  onConfirm: () => void;
  onRequireProof: () => void;
  onRelease: () => void;
}) {
  const columnPanel: DecisionPanel =
    panel === null || panel === "release" ? panel : COLUMN_PANE[panel];
  return (
    <DecisionColumn
      words={{
        lead: d.lead,
        comment: shared.comment,
        commentHelp: shared.commentHelp,
        positive: d.confirm,
        negative: d.requireProof,
        recapTitle: d.confirmTitle,
        confirm: d.confirmConfirm,
        cancel: shared.cancel,
        busy: shared.busy,
      }}
      comment={draft.internalComment}
      commentMax={VERIFICATION_INTERNAL_COMMENT_MAX_LENGTH}
      problem={problem}
      busy={busy}
      panel={columnPanel}
      typed
      recap={
        <>
          <p className="text-sm text-text-secondary">{d.confirmLead}</p>
          <TypedField
            field="handle"
            label={d.handle}
            value={draft.handle}
            problem={problem}
            mono
            onChange={(handle) => onDraft({ ...draft, handle })}
          />
        </>
      }
      picker={
        <ProofPane
          problem={problem?.field === "internalComment" ? null : problem}
          busy={busy === "decision"}
          onConfirm={onRequireProof}
          onCancel={() => onPanel(null)}
        />
      }
      onPanel={(next) =>
        onPanel(
          next === "publish" ? "confirm" : next === "reject" ? "proof" : null,
        )
      }
      onClose={onClose}
      onComment={(internalComment) => onDraft({ ...draft, internalComment })}
      onConfirm={onConfirm}
      onRelease={onRelease}
    />
  );
}
