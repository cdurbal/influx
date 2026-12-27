"use client";

// The column of a report of queue 10 (docs/mvp/12 RG84; 15 C6, RG116; 17b §2.4 to §2.6; jalons/l4h/modele.md §5; L4H-09):
// one issue only, the typed decision of RG84, shown as radio buttons (the agent SEES them, never a drop-down). For
// `blocage_impose` alone it asks the reason of the block (the reasons of INFLUXX's side) and a comment, required for
// « Autre ». Each decision says what it does and what it does not do (`suspension_de_compte`, `avertissement` and
// `cloture_du_fil` are traced and have no automatic effect). ‹r› opens the panel and never decides; ‹Échap› closes
// it and what was typed stays with the screen (RG116). It only draws: the checks are `reports-view.ts`, the rules
// the database's.
import type { ReportOutcomeCode } from "@influx/contracts/backoffice-safety";
import { useEffect, useRef } from "react";
import { messages } from "@/messages/fr";
import { HELP_CLASSES } from "./auth-classes";
import { KeyHint, ReleasePane } from "./DecisionColumn";
import { ErrorNotice } from "./ErrorNotice";
import { ReasonPickerForm } from "./ReasonPickerForm";
import {
  BLOCK_COMMENT_MAX,
  INFLUX_BLOCK_REASONS,
  OUTCOME_CODES,
  blockReasonWords,
  outcomeWords,
  type InfluxBlockReason,
} from "./reports-view";
import { Button } from "./ui/Button";
import { ChoiceGroup } from "./ui/ChoiceGroup";
import { InnerPanel } from "./ui/InnerPanel";
import type { Problem } from "./verification-decision-view";

const t = messages.reportsReview.decision;

export type ReportPanel = "decide";

export function ReportsDecision({
  panel,
  outcome,
  blockReason,
  comment,
  problem,
  busy,
  onPanel,
  onOutcome,
  onBlockReason,
  onComment,
  onConfirm,
  onRelease,
}: {
  panel: ReportPanel | "release" | null;
  outcome: ReportOutcomeCode | null;
  blockReason: InfluxBlockReason | null;
  comment: string;
  problem: Problem | null;
  /** The call in flight: the decision, or the release. */
  busy: "decision" | "release" | null;
  onPanel: (next: ReportPanel | null) => void;
  onOutcome: (code: ReportOutcomeCode | null) => void;
  onBlockReason: (code: InfluxBlockReason | null) => void;
  onComment: (text: string) => void;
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

  if (panel === "decide") {
    const blocking = outcome === "blocage_impose";
    return (
      <InnerPanel>
        <ReasonPickerForm
          words={{
            form: t.panelTitle,
            legend: t.outcomeLegend,
            invite: null,
            messageTo: "",
            confirm: t.confirm,
            cancel: messages.claimedReview.cancel,
            busy: t.busy,
          }}
          title={t.panelTitle}
          lead={t.panelLead}
          options={OUTCOME_CODES.map((code) => ({
            code,
            label: outcomeWords(code),
          }))}
          value={outcome}
          onPick={(code) =>
            onOutcome(OUTCOME_CODES.find((each) => each === code) ?? null)
          }
          preview={null}
          extra={
            outcome === null ? null : (
              <div className="flex flex-col gap-3">
                <p data-report-outcome-help="" className={HELP_CLASSES}>
                  {(t.outcomeHelps as Readonly<Record<string, string>>)[
                    outcome
                  ] ?? ""}
                </p>
                {blocking ? (
                  <ChoiceGroup
                    type="radio"
                    name="block-reason"
                    label={t.blockReasonLegend}
                    value={blockReason}
                    error={
                      problem?.field === "blockReason" ? problem.text : null
                    }
                    dense
                    options={INFLUX_BLOCK_REASONS.map((code) => ({
                      code,
                      label: blockReasonWords(code),
                    }))}
                    onChange={(code) =>
                      onBlockReason(
                        INFLUX_BLOCK_REASONS.find((each) => each === code) ??
                          null,
                      )
                    }
                  />
                ) : null}
              </div>
            )
          }
          own={
            blocking
              ? {
                  label: t.commentLabel(BLOCK_COMMENT_MAX),
                  help: t.commentHelp,
                  value: comment,
                  max: BLOCK_COMMENT_MAX,
                  count: null,
                  onChange: onComment,
                }
              : null
          }
          // the picker names the text of the agent one way for every queue
          problem={
            problem?.field === "note"
              ? { field: "memberMessage", text: problem.text }
              : problem?.field === "blockReason"
                ? null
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
      {problem === null ? null : <ErrorNotice>{problem.text}</ErrorNotice>}
      <Button
        ref={open}
        variant="primary"
        aria-keyshortcuts="r"
        aria-expanded={false}
        onClick={() => onPanel("decide")}
      >
        {t.open}
        <KeyHint letter="r" />
      </Button>
    </div>
  );
}
