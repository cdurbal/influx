"use client";

// The column of a request of queue 9 (RUJ-07; E05.9-S05; docs/mvp/10 RG61; 15 RG27 C6, RG116; 17b I13;
// jalons/l3g/modele.md §5; l3g-fiche invariant 11; L3G-13): one issue only, the closure by a reason of the closed
// list, shown as radio buttons (the agent SEES them, never a drop-down), with a comment that counts for « Autre »
// alone, 10 to 500 characters. No « Proposer » before the introductions of Lot 4: the screen says so. ‹r› opens the
// closure and never closes; ‹Échap› closes the pane and what was typed stays with the screen (RG116). It only draws:
// the checks are `team-selection-view.ts`, the rules the database's.
import {
  TEAM_SELECTION_CLOSE_REASONS,
  TEAM_SELECTION_NOTE_MAX_LENGTH,
  TEAM_SELECTION_NOTE_MIN_LENGTH,
  type TeamSelectionCloseReason,
} from "@influx/contracts/backoffice-queues";
import { useEffect, useRef } from "react";
import { messages } from "@/messages/fr";
import { HELP_CLASSES } from "./auth-classes";
import { KeyHint, ReleasePane } from "./DecisionColumn";
import { ErrorNotice } from "./ErrorNotice";
import { ReasonPickerForm } from "./ReasonPickerForm";
import { Button } from "./ui/Button";
import { InnerPanel } from "./ui/InnerPanel";
import type { Problem } from "./verification-decision-view";

const t = messages.teamSelectionReview.decision;

export type TeamSelectionPanel = "close";

export function TeamSelectionDecision({
  panel,
  reasonCode,
  note,
  problem,
  busy,
  onPanel,
  onReason,
  onNote,
  onConfirm,
  onRelease,
}: {
  panel: TeamSelectionPanel | "release" | null;
  reasonCode: TeamSelectionCloseReason | null;
  note: string;
  problem: Problem | null;
  /** The call in flight: the closure, or the release. */
  busy: "decision" | "release" | null;
  onPanel: (next: TeamSelectionPanel | null) => void;
  onReason: (code: TeamSelectionCloseReason | null) => void;
  onNote: (text: string) => void;
  onConfirm: () => void;
  onRelease: () => void;
}) {
  const open = useRef<HTMLButtonElement>(null);
  const before = useRef(panel);
  // back at rest, the focus returns to the issue (RG116: nothing typed is lost)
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

  if (panel === "close") {
    return (
      <InnerPanel>
        <ReasonPickerForm
          words={{
            form: t.panelTitle,
            legend: t.reasonLegend,
            invite: null,
            messageTo: "",
            confirm: t.confirm,
            cancel: messages.claimedReview.cancel,
            busy: t.busy,
          }}
          title={t.panelTitle}
          lead={t.panelLead}
          options={TEAM_SELECTION_CLOSE_REASONS.map((code) => ({
            code,
            label: t.reasons[code] ?? code,
          }))}
          value={reasonCode}
          onPick={(code) =>
            onReason(
              TEAM_SELECTION_CLOSE_REASONS.find((each) => each === code) ??
                null,
            )
          }
          preview={null}
          own={{
            label: t.noteLabel(
              TEAM_SELECTION_NOTE_MIN_LENGTH,
              TEAM_SELECTION_NOTE_MAX_LENGTH,
            ),
            help: t.noteHelp,
            value: note,
            max: TEAM_SELECTION_NOTE_MAX_LENGTH,
            count: null,
            onChange: onNote,
          }}
          // the picker names the text of the agent one way for every queue
          problem={
            problem?.field === "note"
              ? { field: "memberMessage", text: problem.text }
              : problem
          }
          busy={busy === "decision"}
          onConfirm={onConfirm}
          onCancel={() => onPanel(null)}
        />
      </InnerPanel>
    );
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <p className={HELP_CLASSES}>{t.noProposal}</p>
      {problem === null ? null : <ErrorNotice>{problem.text}</ErrorNotice>}
      <Button
        ref={open}
        aria-keyshortcuts="r"
        aria-expanded={false}
        onClick={() => onPanel("close")}
      >
        {t.open}
        <KeyHint letter="r" />
      </Button>
    </div>
  );
}
