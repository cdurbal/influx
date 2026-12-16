"use client";

// The column of the decision screen of a contest, queue 5 (RUJ-09; E05.7-S05; docs/mvp/08 RG77, CA52, CA53; 15
// RG27 C6, RG114 to RG116; 17b §2.7; jalons/l2f/modele.md §1 points 9 and 10): two issues in `DecisionColumn`.
// «v», the overturn, is a recap where the agent TYPES what he reads, by what was contested (nothing is pre-filled,
// CA25), with the sentence the creator receives; «r», the confirmation of the decision, is the closed list of
// motives of an upheld contest, the sentence of the motive picked, and the team's own text for the motive that has
// one. A key never decides alone. No rule here: the database says who may judge and what is refused.
import {
  VERIFICATION_INTERNAL_COMMENT_MAX_LENGTH,
  VERIFICATION_MEMBER_MESSAGE_MAX_LENGTH,
  type DisputeOpenResponse,
} from "@influx/contracts/verification";
import { messages } from "@/messages/fr";
import { DecisionColumn, type DecisionPanel } from "./DecisionColumn";
import {
  overturnedMessageOf,
  overturnLead,
  overturnTargetOf,
  upholdReasonsOf,
  type DisputePanel,
  type OverturnTarget,
} from "./dispute-decision-view";
import { ErrorNotice } from "./ErrorNotice";
import { ReasonPickerForm } from "./ReasonPickerForm";
import type { Draft, Problem } from "./verification-decision-view";
import { PeriodFields, TypedField } from "./VerificationRecordBlock";

const d = messages.disputeReview.decision;
const shared = messages.claimedReview;

/** The pane of the column that each panel of the queue is: the overturn is the recap, ‹v›. */
const COLUMN_PANE = { overturn: "publish", uphold: "reject" } as const;

/** The fields an overturn types, by what was contested: nothing is offered pre-filled. */
function OverturnFields({
  target,
  draft,
  problem,
  onDraft,
}: {
  target: OverturnTarget;
  draft: Draft;
  problem: Problem | null;
  onDraft: (next: Draft) => void;
}) {
  const set = (patch: Partial<Draft>) => onDraft({ ...draft, ...patch });
  return (
    <>
      <TypedField
        field="handle"
        label={d.handle}
        value={draft.handle}
        problem={problem}
        mono
        onChange={(handle) => set({ handle })}
      />
      {target === "refusal_account" ? (
        <TypedField
          field="code"
          label={d.code}
          help={d.codeHelp}
          value={draft.code}
          problem={problem}
          mono
          onChange={(code) => set({ code })}
        />
      ) : null}
      {target === "refusal_audience" ? (
        <>
          <TypedField
            field="followers"
            label={d.followers}
            value={draft.followers}
            problem={problem}
            inputMode="numeric"
            onChange={(followers) => set({ followers })}
          />
          <TypedField
            field="posts"
            label={d.posts}
            value={draft.posts}
            problem={problem}
            inputMode="numeric"
            onChange={(posts) => set({ posts })}
          />
          <TypedField
            field="comments"
            label={d.comments}
            value={draft.comments}
            problem={problem}
            inputMode="numeric"
            onChange={(comments) => set({ comments })}
          />
          <PeriodFields
            column
            draft={draft}
            problem={problem?.field === "period" ? problem : null}
            onDraft={onDraft}
          />
          <TypedField
            field="engagement"
            label={d.engagement}
            help={d.engagementHelp}
            value={draft.engagement}
            problem={problem}
            inputMode="decimal"
            onChange={(engagement) => set({ engagement })}
          />
        </>
      ) : null}
    </>
  );
}

export function DisputeColumn({
  view,
  panel,
  draft,
  outcomeCode,
  problem,
  busy,
  onPanel,
  onClose,
  onDraft,
  onOutcome,
  onUphold,
  onOverturn,
  onRelease,
}: {
  view: DisputeOpenResponse;
  panel: DisputePanel | "release" | null;
  draft: Draft;
  outcomeCode: string | null;
  problem: Problem | null;
  /** The call in flight: a decision, or the release. */
  busy: "decision" | "release" | null;
  onPanel: (next: DisputePanel | null) => void;
  onClose: () => void;
  onDraft: (next: Draft) => void;
  onOutcome: (code: string) => void;
  onUphold: () => void;
  onOverturn: () => void;
  onRelease: () => void;
}) {
  const columnPanel: DecisionPanel =
    panel === null || panel === "release" ? panel : COLUMN_PANE[panel];
  const target = overturnTargetOf(view);
  const reasons = upholdReasonsOf(view);
  const picked = reasons.find((reason) => reason.code === outcomeCode) ?? null;
  const sentence = overturnedMessageOf(view);
  return (
    <DecisionColumn
      words={{
        lead: d.lead,
        comment: shared.comment,
        commentHelp: shared.commentHelp,
        positive: d.overturn,
        negative: d.uphold,
        recapTitle: d.overturnTitle,
        confirm: d.overturnConfirm,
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
        target === null ? null : (
          <>
            <p className="text-sm text-text-secondary">
              {overturnLead(target)}
            </p>
            <OverturnFields
              target={target}
              draft={draft}
              problem={problem}
              onDraft={onDraft}
            />
            {sentence === null ? null : (
              <div className="flex flex-col gap-1 text-sm">
                <p className="font-semibold text-text-primary">
                  {d.messageToCreator}
                </p>
                <p className="whitespace-pre-wrap text-text-secondary">
                  {sentence}
                </p>
              </div>
            )}
          </>
        )
      }
      picker={
        <ReasonPickerForm
          words={{
            form: d.upholdTitle,
            legend: d.upholdLegend,
            invite: null,
            messageTo: d.messageToCreator,
            confirm: d.upholdConfirm,
            cancel: shared.cancel,
            busy: shared.busy,
          }}
          title={d.upholdTitle}
          options={reasons.map((reason) => ({
            code: reason.code,
            label: d.outcomeLabels[reason.code] ?? reason.code,
          }))}
          value={outcomeCode}
          onPick={onOutcome}
          preview={
            picked === null
              ? null
              : { paragraphs: [picked.message], next: null }
          }
          extra={
            reasons.length === 0 ? (
              <ErrorNotice>{d.noOutcomeReason}</ErrorNotice>
            ) : null
          }
          own={
            picked?.requiresMemberMessage === true
              ? {
                  label: d.ownMessage,
                  help: d.ownMessageHelp,
                  value: draft.memberMessage,
                  max: VERIFICATION_MEMBER_MESSAGE_MAX_LENGTH,
                  count: null,
                  onChange: (memberMessage) =>
                    onDraft({ ...draft, memberMessage }),
                }
              : null
          }
          problem={problem?.field === "internalComment" ? null : problem}
          busy={busy === "decision"}
          onConfirm={onUphold}
          onCancel={() => onPanel(null)}
        />
      }
      onPanel={(next) =>
        onPanel(
          next === "publish" ? "overturn" : next === "reject" ? "uphold" : null,
        )
      }
      onClose={onClose}
      onComment={(internalComment) => onDraft({ ...draft, internalComment })}
      onConfirm={onOverturn}
      onRelease={onRelease}
    />
  );
}
