"use client";

// The column of the decision screen of queue 7 (RUJ-07; E05.3-S08; docs/mvp/09 RG5, RG6, RG85, RG89 to RG92; 15
// RG114 to RG116; 17b §3.8, §4.3; jalons/l3c/modele.md §3, §4; L3C-08, L3C-X5): the words of the queue, the
// responsible (compulsory to publish, read at rest and in the recap), the main issue always « Publier » (D84: one
// person decides, a sensitive sector included), the facultative « Demander un second avis » (a sensitive sector,
// no opinion asked yet; it blocks nothing) with its note, the recap that comes before the publication (a key never
// decides alone, RG115), the closed list of reasons before a refusal and the sentence the brand will read. The
// column is `DecisionColumn`'s; the draft belongs to the screen: closing a pane loses nothing (RG116). No rule
// here: the screen says what it sends, the server decides.
import { INTERNAL_COMMENT_MAX_LENGTH } from "@influx/contracts/backoffice-queues";
import {
  CAMPAIGN_MEMBER_MESSAGE_MAX_LENGTH,
  CAMPAIGN_MEMBER_MESSAGE_MIN_LENGTH,
  CAMPAIGN_OPINION_MAX_LENGTH,
  CAMPAIGN_OPINION_MIN_LENGTH,
  type CampaignRejectionReasonCode,
  type OpenCampaignEntryResponse,
} from "@influx/contracts/campaign-review";
import { useEffect, useRef } from "react";
import { messages } from "@/messages/fr";
import { ownerOptions, reasonPreview } from "./campaign-review-view";
import { DecisionColumn, type DecisionPanel } from "./DecisionColumn";
import { ErrorNotice } from "./ErrorNotice";
import { nextStepLine, ReasonPickerForm } from "./ReasonPickerForm";
import { Button } from "./ui/Button";
import { Field } from "./ui/Field";
import {
  memberControlClasses,
  memberTextAreaClasses,
} from "./ui/field-classes";
import { describedByOf, useFieldIds } from "./ui/field-ids";
import type { Draft, Problem } from "./verification-decision-view";

const t = messages.campaignReview.decision;
const shared = messages.claimedReview;

/** The three panes of the queue: the publication, the request of a second opinion (facultative) and the refusal. */
export type CampaignPanel = "publish" | "opinion" | "reject";

/** The commercial the campaign is given to (09 RG6): compulsory to publish, « moi » by default. */
function OwnerField({
  view,
  value,
  error,
  onOwner,
}: {
  view: OpenCampaignEntryResponse;
  value: string | null;
  error: string | null;
  onOwner: (next: string | null) => void;
}) {
  const ids = useFieldIds();
  return (
    <Field
      ids={ids}
      kind="single"
      label={t.ownerLabel}
      help={t.ownerHelp}
      error={error}
    >
      <select
        id={ids.control}
        value={value ?? ""}
        required
        aria-required="true"
        aria-invalid={error !== null || undefined}
        aria-describedby={describedByOf(ids.help, error !== null && ids.error)}
        onChange={(event) =>
          onOwner(event.target.value === "" ? null : event.target.value)
        }
        className={memberControlClasses(error !== null)}
      >
        <option value="">{t.ownerPlaceholder}</option>
        {ownerOptions(view).map((owner) => (
          <option key={owner.value} value={owner.value}>
            {owner.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

/** The request of a second opinion: a note, then the entry goes back to the queue. It decides nothing (D84). */
function OpinionForm({
  value,
  problem,
  busy,
  onOpinion,
  onConfirm,
  onCancel,
}: {
  value: string;
  problem: Problem | null;
  busy: boolean;
  onOpinion: (next: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ids = useFieldIds();
  const note = useRef<HTMLTextAreaElement>(null);
  const mine = problem?.field === "opinion" ? problem : null;
  const other = problem !== null && problem.field === null ? problem : null;
  // the pane opens on its field, and a refused note takes the focus back
  useEffect(() => {
    note.current?.focus();
  }, [mine]);
  return (
    <form
      noValidate
      aria-label={t.askOpinionTitle}
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) {
          onConfirm();
        }
      }}
      className="flex flex-col gap-3"
    >
      <h3 className="font-display text-md font-bold text-text-primary">
        {t.askOpinionTitle}
      </h3>
      <p className="text-sm text-text-secondary">{t.askOpinionLead}</p>
      <Field
        ids={ids}
        kind="single"
        label={t.opinionLabel}
        help={t.opinionHelp}
        counter={{
          value: value.trim().length,
          max: CAMPAIGN_OPINION_MAX_LENGTH,
          text: t.opinionCount(
            value.trim().length,
            CAMPAIGN_OPINION_MAX_LENGTH,
            CAMPAIGN_OPINION_MIN_LENGTH,
          ),
        }}
        error={mine?.text ?? null}
      >
        <textarea
          ref={note}
          id={ids.control}
          rows={5}
          value={value}
          maxLength={CAMPAIGN_OPINION_MAX_LENGTH + 200}
          aria-invalid={mine !== null || undefined}
          aria-describedby={describedByOf(
            ids.help,
            ids.counter,
            mine !== null && ids.error,
          )}
          onChange={(event) => onOpinion(event.target.value)}
          className={memberTextAreaClasses(mine !== null)}
        />
      </Field>
      {other === null ? null : <ErrorNotice>{other.text}</ErrorNotice>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" busy={busy} busyLabel={t.busy}>
          {t.askOpinionConfirm}
        </Button>
        <Button variant="text" onClick={onCancel}>
          {shared.cancel}
        </Button>
      </div>
    </form>
  );
}

export function CampaignReviewDecision({
  view,
  panel,
  draft,
  reasonCode,
  ownerAgentId,
  opinion,
  problem,
  busy,
  brandBlocked,
  onPanel,
  onOpenOpinion,
  onClose,
  onDraft,
  onReason,
  onOwner,
  onOpinion,
  onPublish,
  onAskOpinion,
  onReject,
  onRelease,
}: {
  view: OpenCampaignEntryResponse;
  /** `secondary`: the request of a second opinion. */
  panel: DecisionPanel | "secondary";
  draft: Draft;
  reasonCode: CampaignRejectionReasonCode | null;
  ownerAgentId: string | null;
  opinion: string;
  problem: Problem | null;
  /** The call in flight: the decision (the request of an opinion included), or the release. */
  busy: "decision" | "release" | null;
  /** The API said the brand is suspended: the campaign can no longer be published, only refused. */
  brandBlocked: boolean;
  onPanel: (next: DecisionPanel) => void;
  onOpenOpinion: () => void;
  onClose: () => void;
  onDraft: (next: Draft) => void;
  onReason: (next: CampaignRejectionReasonCode | null) => void;
  onOwner: (next: string | null) => void;
  onOpinion: (next: string) => void;
  onPublish: () => void;
  onAskOpinion: () => void;
  onReject: () => void;
  onRelease: () => void;
}) {
  const { review } = view.entry;
  // facultative and asked once (first_review_given): a sensitive sector whose opinion is not asked yet
  const canAskOpinion =
    review.enhancedReview && review.phase === "single" && !brandBlocked;
  const language = (messages.languages as Readonly<Record<string, string>>)[
    view.brand.preferredLanguage
  ];
  const ownerName =
    ownerOptions(view).find((owner) => owner.value === ownerAgentId)?.label ??
    "";
  const picked =
    view.reasons.find((reason) => reason.code === reasonCode) ?? null;
  const preview = picked === null ? null : reasonPreview(picked, draft);
  return (
    <DecisionColumn
      words={{
        lead:
          review.phase === "second_opinion"
            ? t.leadSecondOpinion
            : review.enhancedReview
              ? t.leadEnhanced
              : t.leadSingle,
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
      // the responsible says its error under its field; the suspension of a brand is said once, in the dossier
      problem={
        problem?.field === "owner" ||
        problem?.text === shared.refusals.brandNotPublishable
          ? null
          : problem
      }
      busy={busy}
      panel={panel}
      blocked={brandBlocked}
      field={
        <OwnerField
          view={view}
          value={ownerAgentId}
          error={problem?.field === "owner" ? problem.text : null}
          onOwner={onOwner}
        />
      }
      secondary={
        canAskOpinion
          ? {
              label: t.askOpinion,
              onOpen: onOpenOpinion,
              pane: (
                <OpinionForm
                  value={opinion}
                  problem={problem}
                  busy={busy === "decision"}
                  onOpinion={onOpinion}
                  onConfirm={onAskOpinion}
                  onCancel={() => onPanel(null)}
                />
              ),
            }
          : null
      }
      recap={
        <>
          <p className="text-sm text-text-secondary">{t.publishLead}</p>
          <p className="text-sm text-text-primary">
            {t.publishRecap(
              view.campaign.title,
              view.brand.name,
              language ?? "",
              ownerName === "" ? messages.campaignReview.unset : ownerName,
            )}
          </p>
        </>
      }
      picker={
        <ReasonPickerForm
          words={{
            form: t.rejectTitle,
            legend: t.reasonLegend,
            invite: null,
            messageTo: t.messageToBrand,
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
                  max: CAMPAIGN_MEMBER_MESSAGE_MAX_LENGTH,
                  count: t.otherCount(
                    draft.memberMessage.trim().length,
                    CAMPAIGN_MEMBER_MESSAGE_MAX_LENGTH,
                    CAMPAIGN_MEMBER_MESSAGE_MIN_LENGTH,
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
