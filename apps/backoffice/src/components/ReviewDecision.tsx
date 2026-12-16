"use client";

// The column of the decision on a brand profile (RUJ-05; E05.1-S27 to S38; proto-bo-decision.html; docs/mvp/17b
// §2.5, §4.3, §4.8; 15 RG114 to RG116; 06 RG6, RG65, RG66): the words of queue 1, its recap and its closed list of
// reasons with the message the brand will read, in the one column (`DecisionColumn`). No rule here: the screen says
// what it sends, the server decides.
import type { OpenEntryResponse } from "@influx/contracts/backoffice-queues";
import { INTERNAL_COMMENT_MAX_LENGTH } from "@influx/contracts/backoffice-queues";
import { messages } from "@/messages/fr";
import { BoReasonPicker, type PickerProblem } from "./BoReasonPicker";
import { DecisionColumn, type DecisionPanel } from "./DecisionColumn";
import type { Draft } from "./queue-review-view";

const t = messages.queueReview.decision;

export type { DecisionPanel };

export function ReviewDecision({
  view,
  draft,
  problem,
  busy,
  panel,
  onPanel,
  onClose,
  onDraft,
  onPublish,
  onReject,
  onRelease,
}: {
  view: OpenEntryResponse;
  draft: Draft;
  problem: PickerProblem | null;
  /** The call in flight: the decision, or the release. */
  busy: "decision" | "release" | null;
  panel: DecisionPanel;
  /** Opens a pane, or comes back to rest, by a gesture: the sentence of a former try goes. */
  onPanel: (next: DecisionPanel) => void;
  /** Comes back to rest and keeps the sentence: a refused comment is told where it is typed. */
  onClose: () => void;
  onDraft: (next: Draft) => void;
  onPublish: () => void;
  onReject: () => void;
  onRelease: () => void;
}) {
  const language = (messages.languages as Readonly<Record<string, string>>)[
    view.account.preferredLanguage
  ];
  return (
    <DecisionColumn
      words={{
        lead: t.lead,
        comment: t.comment,
        commentHelp: t.commentHelp,
        positive: t.publish,
        negative: t.reject,
        recapTitle: t.publishTitle,
        confirm: t.publishConfirm,
        cancel: t.cancel,
        busy: t.busy,
      }}
      comment={draft.internalComment}
      commentMax={INTERNAL_COMMENT_MAX_LENGTH}
      problem={problem}
      busy={busy}
      panel={panel}
      recap={
        <>
          <p className="text-sm text-text-primary">
            {t.publishRecap(view.profile.brandName, language ?? "")}
          </p>
          {view.revisions.length === 0 ? null : (
            <p className="text-sm text-text-primary">
              {t.publishRevisions(view.revisions.length)}
            </p>
          )}
        </>
      }
      picker={
        <BoReasonPicker
          reasons={view.reasons}
          draft={draft}
          problem={problem?.field === "internalComment" ? null : problem}
          busy={busy === "decision"}
          onChange={onDraft}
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
