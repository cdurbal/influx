"use client";

// The column of the decision screen of a creator's verification request (RUJ-08; E05.5-S06; E05c §2, Q02, Q07, Q08;
// docs/mvp/08 RG9, RG47, RG49, RG50, RG54, RG56 to RG59, RG98; 15 RG114 to RG116; 17b §3.7, §4.3; jalons/l2e/
// modele.md §1, §4, §5; L2E-22): the words of the queue, the internal comment, the grant (its recap first, which
// checks what was typed in the dossier: a key never grants alone; the expiry of the badge and what it does not state
// said at that moment), the refusal with a reason of the closed list (the message the creator will read, what the
// reason does beside it, the stop that `minor` is, confirmed), and « À réexaminer » with an internal reason, a
// facultative issue that leaves the request in the queue. What the agent types for the constat stays in the dossier
// (E05c-Q02). The column is `DecisionColumn`'s; the draft belongs to the cycle: closing a pane loses nothing (RG116).
// No rule here: the screen says what it sends, the server decides.
import {
  VERIFICATION_INTERNAL_COMMENT_MAX_LENGTH,
  VERIFICATION_MEMBER_MESSAGE_MAX_LENGTH,
  VERIFICATION_MEMBER_MESSAGE_MIN_LENGTH,
  type VerificationOpenResponse,
} from "@influx/contracts/verification";
import { useEffect, useId, useRef } from "react";
import { messages } from "@/messages/fr";
import { DecisionColumn, type DecisionPanel } from "./DecisionColumn";
import { ErrorNotice } from "./ErrorNotice";
import { nextStepLine, ReasonPickerForm } from "./ReasonPickerForm";
import { Button } from "./ui/Button";
import { ChoiceGroup } from "./ui/ChoiceGroup";
import {
  memberChoiceInputClasses,
  memberChoiceRowClasses,
} from "./ui/field-classes";
import { FieldMessage } from "./ui/FieldMessage";
import {
  figuresRecap,
  isAudience,
  isRecordField,
  messagePreview,
  reasonLabel,
  reexamineReasonsOf,
  rejectionReasonsOf,
  stopsEverything,
  type Draft,
  type Problem,
} from "./verification-decision-view";
import { networkWords } from "./verification-queue-view";

const t = messages.verificationReview.decision;

/** What the reason picked does beside the refusal, and the stop of `minor` the agent confirms (RG54, RG59). */
function ReasonEffects({
  view,
  draft,
  problem,
  onDraft,
}: {
  view: VerificationOpenResponse;
  draft: Draft;
  problem: Problem | null;
  onDraft: (next: Draft) => void;
}) {
  const errorId = useId();
  const box = useRef<HTMLInputElement>(null);
  const stopProblem = problem?.field === "stop" ? problem : null;
  // a refused stop takes the focus, so that its message, tied to it, is read
  useEffect(() => {
    if (stopProblem !== null) {
      box.current?.focus();
    }
  }, [stopProblem]);
  const picked =
    rejectionReasonsOf(view).find(
      (reason) => reason.code === draft.reasonCode,
    ) ?? null;
  if (picked === null) {
    return null;
  }
  const notes = [
    ...(picked.escalatesToAdmin ? [t.escalates] : []),
    ...(picked.purgesEvidence ? [t.purges] : []),
  ];
  return (
    <>
      {notes.map((note) => (
        <p key={note} className="text-sm text-text-primary">
          {note}
        </p>
      ))}
      {stopsEverything(picked) ? (
        <div className="flex flex-col gap-2 rounded-md border-(length:--border-width-thick) border-feedback-warning-border p-3">
          <p className="text-sm font-semibold text-text-primary">{t.stop}</p>
          <label className={memberChoiceRowClasses()}>
            <input
              ref={box}
              type="checkbox"
              checked={draft.stopConfirmed}
              aria-invalid={stopProblem !== null || undefined}
              aria-describedby={stopProblem === null ? undefined : errorId}
              onChange={(event) =>
                onDraft({ ...draft, stopConfirmed: event.target.checked })
              }
              className={memberChoiceInputClasses()}
            />
            {t.stopConfirm}
          </label>
          {stopProblem === null ? null : (
            <FieldMessage kind="error" id={errorId}>
              {stopProblem.text}
            </FieldMessage>
          )}
        </div>
      ) : null}
    </>
  );
}

/** « À réexaminer » (RG50): an internal reason of the closed list, then the request stays in the queue. */
function ReexamineForm({
  view,
  draft,
  problem,
  busy,
  onDraft,
  onConfirm,
  onCancel,
}: {
  view: VerificationOpenResponse;
  draft: Draft;
  problem: Problem | null;
  busy: boolean;
  onDraft: (next: Draft) => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const form = useRef<HTMLFormElement>(null);
  const mine = problem?.field === "reexamine" ? problem : null;
  const other = problem !== null && problem.field === null ? problem : null;
  // the pane opens on its first reason (or the one picked), and a refusal takes the focus back there
  useEffect(() => {
    (
      form.current?.querySelector<HTMLInputElement>(
        "input[type=radio]:checked",
      ) ?? form.current?.querySelector<HTMLInputElement>("input[type=radio]")
    )?.focus();
  }, [mine]);
  return (
    <form
      ref={form}
      noValidate
      aria-label={t.reexamineTitle}
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) {
          onConfirm();
        }
      }}
      className="flex flex-col gap-3"
    >
      <h3 className="font-display text-md font-bold text-text-primary">
        {t.reexamineTitle}
      </h3>
      <p className="text-sm text-text-secondary">{t.reexamineLead}</p>
      <ChoiceGroup
        type="radio"
        name="verification-reexamine-reason"
        label={t.reexamineLegend}
        value={draft.reexamineCode}
        error={mine?.text ?? null}
        dense
        options={reexamineReasonsOf(view).map((code) => ({
          code,
          label: t.reexamineReasons[code],
        }))}
        onChange={(code) =>
          onDraft({
            ...draft,
            reexamineCode:
              reexamineReasonsOf(view).find((reason) => reason === code) ??
              null,
          })
        }
      />
      {other === null ? null : <ErrorNotice>{other.text}</ErrorNotice>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" busy={busy} busyLabel={t.busy}>
          {t.reexamineConfirm}
        </Button>
        <Button variant="text" onClick={onCancel}>
          {t.cancel}
        </Button>
      </div>
    </form>
  );
}

export function VerificationColumn({
  view,
  panel,
  draft,
  problem,
  busy,
  onPanel,
  onOpenReexamine,
  onClose,
  onDraft,
  onGrant,
  onReject,
  onReexamine,
  onRelease,
}: {
  view: VerificationOpenResponse;
  /** `publish`: the recap of the grant; `secondary`: « À réexaminer ». */
  panel: DecisionPanel | "secondary";
  draft: Draft;
  problem: Problem | null;
  /** The call in flight: a decision (the mark included), or the release. */
  busy: "decision" | "release" | null;
  /** `publish` asks for the recap of the grant, which checks what was typed first; the screen opens it. */
  onPanel: (next: DecisionPanel) => void;
  onOpenReexamine: () => void;
  onClose: () => void;
  onDraft: (next: Draft) => void;
  onGrant: () => void;
  onReject: () => void;
  onReexamine: () => void;
  onRelease: () => void;
}) {
  const audience = isAudience(view);
  const language =
    (messages.languages as Readonly<Record<string, string>>)[
      view.account.preferredLanguage
    ] ?? "";
  const network = networkWords(view.entry.networkCode);
  const handle = draft.handle.trim();
  const reasons = rejectionReasonsOf(view);
  const picked =
    reasons.find((reason) => reason.code === draft.reasonCode) ?? null;
  const preview = picked === null ? null : messagePreview(picked, draft);
  return (
    <DecisionColumn
      words={{
        lead: t.lead,
        comment: t.comment,
        commentHelp: t.commentHelp,
        positive: audience ? t.grantAudience : t.grantAccount,
        negative: t.reject,
        recapTitle: t.grantTitle,
        confirm: t.grantConfirm,
        cancel: t.cancel,
        busy: t.busy,
      }}
      comment={draft.internalComment}
      commentMax={VERIFICATION_INTERNAL_COMMENT_MAX_LENGTH}
      // what is typed for the constat says its refusal under its field, in the dossier (E05c-Q02)
      problem={
        problem !== null && isRecordField(problem.field) ? null : problem
      }
      busy={busy}
      panel={panel}
      secondary={{
        label: t.reexamine,
        onOpen: onOpenReexamine,
        pane: (
          <ReexamineForm
            view={view}
            draft={draft}
            problem={problem}
            busy={busy === "decision"}
            onDraft={onDraft}
            onConfirm={onReexamine}
            onCancel={() => onPanel(null)}
          />
        ),
      }}
      recap={
        <>
          <p className="text-sm text-text-primary">
            {audience
              ? t.grantRecapAudience(
                  network,
                  handle,
                  figuresRecap(draft),
                  language,
                )
              : t.grantRecapAccount(network, handle, language)}
          </p>
          <p className="text-sm text-text-secondary">
            {audience ? t.expiryAudience : t.expiryAccount}
          </p>
          <p className="text-sm text-text-secondary">{t.notAffirm}</p>
        </>
      }
      picker={
        <ReasonPickerForm
          words={{
            form: t.reasonTitle,
            legend: t.reasonLegend,
            invite: null,
            messageTo: t.messageToCreator,
            confirm: t.reasonConfirm,
            cancel: t.cancel,
            busy: t.busy,
          }}
          title={t.reasonTitle}
          options={reasons.map((reason) => ({
            code: reason.code,
            label: reasonLabel(reason.code),
          }))}
          value={draft.reasonCode}
          onPick={(code) =>
            onDraft({
              ...draft,
              reasonCode:
                reasons.find((reason) => reason.code === code)?.code ?? null,
              stopConfirmed: false,
            })
          }
          preview={
            preview === null
              ? null
              : {
                  paragraphs: preview.paragraphs,
                  next: nextStepLine(t.nextStep, preview.nextStep),
                }
          }
          extra={
            <ReasonEffects
              view={view}
              draft={draft}
              problem={problem}
              onDraft={onDraft}
            />
          }
          own={
            picked?.requiresMemberMessage === true
              ? {
                  label: t.ownMessage,
                  help: t.ownMessageHelp,
                  value: draft.memberMessage,
                  max: VERIFICATION_MEMBER_MESSAGE_MAX_LENGTH,
                  count: t.ownCount(
                    draft.memberMessage.trim().length,
                    VERIFICATION_MEMBER_MESSAGE_MAX_LENGTH,
                    VERIFICATION_MEMBER_MESSAGE_MIN_LENGTH,
                  ),
                  onChange: (memberMessage) =>
                    onDraft({ ...draft, memberMessage }),
                }
              : null
          }
          problem={
            problem === null ||
            problem.field === "internalComment" ||
            isRecordField(problem.field)
              ? null
              : problem
          }
          busy={busy === "decision"}
          onConfirm={onReject}
          onCancel={() => onPanel(null)}
        />
      }
      onPanel={onPanel}
      onClose={onClose}
      onComment={(internalComment) => onDraft({ ...draft, internalComment })}
      onConfirm={onGrant}
      onRelease={onRelease}
    />
  );
}
