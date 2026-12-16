"use client";

// The column of the decision screen of queue 2 (RUJ-06; E05.2-S07; docs/mvp/07 RG5, RG10, RG96 to RG98; 15 RG114 to
// RG116; 17b §2.5, §4.3; jalons/l2g/modele.md §3 « 0244 »; L2G-15): the words of the queue, the recap that comes
// before a publication (a key never publishes alone, RG115), the closed list of reasons that comes before a refusal,
// the message the creator will receive written under it, from the very files of the e-mail. The column is
// `DecisionColumn`'s. No rule here: the screen says what it sends, the server decides.
import { INTERNAL_COMMENT_MAX_LENGTH } from "@influx/contracts/backoffice-queues";
import {
  CREATOR_MEMBER_MESSAGE_MAX_LENGTH,
  CREATOR_MEMBER_MESSAGE_MIN_LENGTH,
  type CreatorRejectionReasonCode,
} from "@influx/contracts/creator-profile";
import type { OpenCreatorEntryResponse } from "@influx/contracts/creator-queues";
import { messages } from "@/messages/fr";
import { reasonPreview } from "./creator-review-view";
import { DecisionColumn, type DecisionPanel } from "./DecisionColumn";
import { nextStepLine, ReasonPickerForm } from "./ReasonPickerForm";
import type { Draft, Problem } from "./verification-decision-view";

const t = messages.creatorReview.decision;
const shared = messages.claimedReview;

export function CreatorReviewDecision({
  view,
  panel,
  draft,
  reasonCode,
  problem,
  busy,
  onPanel,
  onClose,
  onDraft,
  onReason,
  onPublish,
  onReject,
  onRelease,
}: {
  view: OpenCreatorEntryResponse;
  panel: DecisionPanel;
  draft: Draft;
  reasonCode: CreatorRejectionReasonCode | null;
  problem: Problem | null;
  /** The call in flight: the decision, or the release. */
  busy: "decision" | "release" | null;
  onPanel: (next: DecisionPanel) => void;
  onClose: () => void;
  onDraft: (next: Draft) => void;
  onReason: (next: CreatorRejectionReasonCode | null) => void;
  onPublish: () => void;
  onReject: () => void;
  onRelease: () => void;
}) {
  const language = (messages.languages as Readonly<Record<string, string>>)[
    view.account.preferredLanguage
  ];
  const picked =
    view.reasons.find((reason) => reason.code === reasonCode) ?? null;
  const preview = picked === null ? null : reasonPreview(picked, draft);
  return (
    <DecisionColumn
      words={{
        lead: t.lead,
        comment: shared.comment,
        commentHelp: shared.commentHelp,
        positive: t.publish,
        negative: t.reject,
        recapTitle: t.publishTitle,
        confirm: t.publishConfirm,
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
          <p className="text-sm text-text-secondary">{t.publishLead}</p>
          <p className="text-sm text-text-primary">
            {t.publishRecap(view.profile.alias, language ?? "")}
          </p>
          {view.profile.firstPublishedAt === null ? (
            <p className="text-sm text-text-primary">{t.publishFirst}</p>
          ) : null}
          {view.revisions.length === 0 ? null : (
            <p className="text-sm text-text-primary">
              {t.publishRevisions(view.revisions.length)}
            </p>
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
          options={view.reasons.map((reason) => ({
            code: reason.code,
            label: t.reasonLabels[reason.code] ?? reason.code,
          }))}
          value={reasonCode}
          onPick={(code) =>
            onReason(
              view.reasons.find((reason) => reason.code === code)?.code ?? null,
            )
          }
          preview={
            preview === null
              ? null
              : {
                  paragraphs: preview.paragraphs,
                  next: nextStepLine(t.nextStep, preview.nextStep),
                }
          }
          own={
            picked?.requiresMemberMessage === true
              ? {
                  label: t.otherMessage,
                  help: t.otherMessageHelp,
                  value: draft.memberMessage,
                  max: CREATOR_MEMBER_MESSAGE_MAX_LENGTH,
                  count: t.otherCount(
                    draft.memberMessage.trim().length,
                    CREATOR_MEMBER_MESSAGE_MAX_LENGTH,
                    CREATOR_MEMBER_MESSAGE_MIN_LENGTH,
                  ),
                  onChange: (memberMessage) =>
                    onDraft({ ...draft, memberMessage }),
                }
              : null
          }
          problem={problem?.field === "internalComment" ? null : problem}
          busy={busy === "decision"}
          onConfirm={onReject}
          onCancel={() => onPanel(null)}
        />
      }
      onPanel={onPanel}
      onClose={onClose}
      onComment={(internalComment) => onDraft({ ...draft, internalComment })}
      onConfirm={onPublish}
      onRelease={onRelease}
    />
  );
}
