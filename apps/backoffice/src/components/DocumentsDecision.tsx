"use client";

// The column of a document of queue 11 (docs/mvp/12 RG65 to RG75; 15 C6, RG114 to RG116; 17b §2.4 to §2.6;
// jalons/l4i/modele.md §5, §8; L4I-06): two issues only, never a drop-down. « Transmettre » asks one confirmation (the
// document becomes readable by the other party), « Refuser » asks a reason of the closed list, shown as radio buttons
// (the agent SEES them), which the depositor reads alone. ‹v› opens the transmission and ‹r› the refusal, neither of
// them ever decides; ‹Échap› closes the panel and what was picked stays with the screen (RG116). It only draws: the
// checks are `documents-view.ts`, the rules the database's.
import { useEffect, useRef } from "react";
import { messages } from "@/messages/fr";
import { REFUSAL_REASON_ORDER, reasonWords } from "./agent-document-view";
import { KeyHint, ReleasePane } from "./DecisionColumn";
import { ErrorNotice } from "./ErrorNotice";
import { ReasonPickerForm } from "./ReasonPickerForm";
import { Button } from "./ui/Button";
import { InnerPanel } from "./ui/InnerPanel";
import type { Problem } from "./verification-decision-view";

const t = messages.documentsReview.decision;

export type DocumentPanel = "approve" | "refuse";

const OPTIONS = REFUSAL_REASON_ORDER.map((code) => ({
  code,
  label: reasonWords(code),
}));

export function DocumentsDecision({
  panel,
  reason,
  problem,
  busy,
  onPanel,
  onReason,
  onConfirm,
  onRelease,
}: {
  panel: DocumentPanel | "release" | null;
  reason: string | null;
  problem: Problem | null;
  /** The call in flight: the decision (one of the two), or the release. */
  busy: "approve" | "refuse" | "release" | null;
  onPanel: (next: DocumentPanel | null) => void;
  onReason: (code: string | null) => void;
  /** The one confirmation of the open panel. */
  onConfirm: (panel: DocumentPanel) => void;
  onRelease: () => void;
}) {
  const open = useRef<HTMLButtonElement>(null);
  const before = useRef(panel);
  // back at rest, the focus returns to the issue (RG116: nothing picked is lost)
  useEffect(() => {
    if (panel === null && before.current !== null) {
      open.current?.focus();
    }
    before.current = panel;
  }, [panel]);

  if (panel === "release") {
    return (
      <ReleasePane
        busy={busy === "release"}
        busyLabel={t.busy}
        onRelease={onRelease}
        onKeep={() => onPanel(null)}
      />
    );
  }

  if (panel === "approve") {
    return (
      <InnerPanel>
        <form
          noValidate
          aria-label={t.approvePanelTitle}
          data-document-approve-panel=""
          onSubmit={(event) => {
            event.preventDefault();
            if (busy === null) {
              onConfirm("approve");
            }
          }}
          className="flex flex-col gap-3"
        >
          <h3 className="font-display text-md font-bold text-text-primary">
            {t.approvePanelTitle}
          </h3>
          <p className="text-sm text-text-secondary">{t.approvePanelLead}</p>
          {problem === null ? null : <ErrorNotice>{problem.text}</ErrorNotice>}
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              variant="primary"
              busy={busy === "approve"}
              busyLabel={t.busy}
              data-document-approve-confirm=""
            >
              {t.approveConfirm}
            </Button>
            <Button variant="text" onClick={() => onPanel(null)}>
              {t.cancel}
            </Button>
          </div>
        </form>
      </InnerPanel>
    );
  }

  if (panel === "refuse") {
    return (
      <InnerPanel>
        <ReasonPickerForm
          words={{
            form: t.panelTitle,
            legend: t.legend,
            invite: null,
            messageTo: "",
            confirm: t.confirm,
            cancel: t.cancel,
            busy: t.busy,
          }}
          title={t.panelTitle}
          lead={t.panelLead}
          options={OPTIONS}
          value={reason}
          onPick={onReason}
          preview={null}
          own={null}
          problem={problem}
          busy={busy === "refuse"}
          onConfirm={() => onConfirm("refuse")}
          onCancel={() => onPanel(null)}
        />
      </InnerPanel>
    );
  }

  return (
    <div className="flex flex-col items-start gap-3">
      {problem === null ? null : <ErrorNotice>{problem.text}</ErrorNotice>}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          ref={open}
          variant="primary"
          aria-keyshortcuts="v"
          aria-expanded={false}
          data-document-approve=""
          onClick={() => onPanel("approve")}
        >
          {t.approve}
          <KeyHint letter="v" />
        </Button>
        <Button
          variant="secondary"
          aria-keyshortcuts="r"
          aria-expanded={false}
          data-document-refuse=""
          onClick={() => onPanel("refuse")}
        >
          {t.refuse}
          <KeyHint letter="r" />
        </Button>
      </div>
    </div>
  );
}
