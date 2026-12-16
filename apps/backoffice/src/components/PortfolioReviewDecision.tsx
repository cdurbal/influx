"use client";

// The column of the decision screen of queue 3 (RUJ-06; E05.4-S06; docs/mvp/07 RG78, RG95 to RG97; 15 RG114 to
// RG116; 17b §2.5, §4.3; jalons/l2g/modele.md §3 « 0244 »; L2G-16): the words of the queue, the recap that comes
// before an approval (a key never approves alone, RG115), the closed grid of reasons that comes before a refusal,
// each under its number, and the sentence the creator will receive written under it, from the very files of the
// e-mail. No message of the agent to the creator (RG97). The column is `DecisionColumn`'s. No rule here.
import { INTERNAL_COMMENT_MAX_LENGTH } from "@influx/contracts/backoffice-queues";
import type { PortfolioReviewReason } from "@influx/contracts/creator-queues";
import { messages } from "@/messages/fr";
import { DecisionColumn, type DecisionPanel } from "./DecisionColumn";
import {
  approveNotShownLine,
  reasonChoices,
  type PortfolioReviewView,
} from "./portfolio-review-view";
import { ReasonPickerForm } from "./ReasonPickerForm";
import type { Draft, Problem } from "./verification-decision-view";

const t = messages.portfolioReview.decision;
const shared = messages.claimedReview;

export function PortfolioReviewDecision({
  view,
  shown,
  panel,
  draft,
  reasonCode,
  problem,
  busy,
  onPanel,
  onClose,
  onDraft,
  onReason,
  onApprove,
  onReject,
  onRelease,
}: {
  view: PortfolioReviewView;
  /** The visual was displayed on this screen: the recap of the approval says so when it was not (L2GU-21). */
  shown: boolean;
  panel: DecisionPanel;
  draft: Draft;
  reasonCode: PortfolioReviewReason["code"] | null;
  problem: Problem | null;
  /** The call in flight: the decision, or the release. */
  busy: "decision" | "release" | null;
  onPanel: (next: DecisionPanel) => void;
  onClose: () => void;
  onDraft: (next: Draft) => void;
  onReason: (next: PortfolioReviewReason["code"] | null) => void;
  onApprove: () => void;
  onReject: () => void;
  onRelease: () => void;
}) {
  const notShown = approveNotShownLine(shown);
  const language = (messages.languages as Readonly<Record<string, string>>)[
    view.account.preferredLanguage
  ];
  const choices = reasonChoices(view.reasons);
  const picked = choices.find((choice) => choice.code === reasonCode) ?? null;
  return (
    <DecisionColumn
      words={{
        lead: t.lead,
        comment: shared.comment,
        commentHelp: shared.commentHelp,
        positive: t.approve,
        negative: t.reject,
        recapTitle: t.approveTitle,
        confirm: t.approveConfirm,
        cancel: shared.cancel,
        busy: t.busy,
      }}
      comment={draft.internalComment}
      commentMax={INTERNAL_COMMENT_MAX_LENGTH}
      problem={problem}
      busy={busy}
      panel={panel}
      recap={
        <>
          <p className="text-sm text-text-secondary">{t.approveLead}</p>
          <p className="text-sm text-text-primary">
            {t.approveRecap(view.account.alias, language ?? "")}
          </p>
          {view.item.replaces === null ? null : (
            <p className="text-sm text-text-primary">{t.approveReplacement}</p>
          )}
          {notShown === null ? null : (
            <p className="text-sm text-text-secondary">{notShown}</p>
          )}
        </>
      }
      picker={
        <ReasonPickerForm
          words={{
            form: t.rejectTitle,
            legend: t.reasonLegend,
            invite: null,
            messageTo: t.messageToCreator,
            confirm: t.reasonConfirm,
            cancel: shared.cancel,
            busy: t.busy,
          }}
          title={t.rejectTitle}
          lead={t.rejectLead}
          options={choices}
          value={reasonCode}
          onPick={(code) =>
            onReason(
              choices.find((choice) => choice.code === code)?.code ?? null,
            )
          }
          preview={
            picked === null
              ? null
              : { paragraphs: [picked.message], next: null }
          }
          own={null}
          problem={problem?.field === "internalComment" ? null : problem}
          busy={busy === "decision"}
          onConfirm={onReject}
          onCancel={() => onPanel(null)}
        />
      }
      onPanel={onPanel}
      onClose={onClose}
      onComment={(internalComment) => onDraft({ ...draft, internalComment })}
      onConfirm={onApprove}
      onRelease={onRelease}
    />
  );
}
