"use client";

// The writing zone of a space (docs/mvp/12 RG35, RG37, RG39, RG40, RG121; 17 §4.7; 20 §7.2, §7.8; D37; archives/jalons/l4f
// line 07): it names its readers above the field and the exception on its button, writes in the space on screen and
// nowhere else, keeps the text when a send fails and says why. The text and the attempt belong to the thread's memory
// (use-composer.ts); nothing is decided here. A document is joined from the button of its foot (L4I, DocumentComposer.tsx). Emojis are typed with the
// system keyboard and counted in characters, as the base counts them.
import type {
  DocumentLabel,
  MemberDocument,
} from "@influx/contracts/message-document";
import { useEffect, useId, useRef, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/components/ui/class-names";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { LockIcon, TriangleAlertIcon } from "@/components/ui/icons";
import {
  countCharacters,
  limitCharacters,
} from "@/components/member/ui/text-limits";
import {
  MESSAGE_MAX_CHARACTERS,
  isCounterDue,
  isRetryable,
  isSendable,
  refusalTextOf,
  sendKeyOf,
  warningOnScreenOf,
  type SpaceDraft,
} from "./composer-view";
import {
  segmentsOf,
  warningAnnouncementOf,
  warningUrlNoteOf,
  warningIntroOf,
} from "./contact-warning-view";
import type { ConversationSpace } from "./conversations-view";
import { DocumentAdd, DocumentDraftPreview } from "./DocumentComposer";
import { documentOutcomeOf, type DocumentFailure } from "./document-card-view";
import { useDocumentNotice } from "./use-document-notice";
import type { DocumentDraft } from "./use-document-draft";
import {
  THREAD_AUDIENCE_CLASSES,
  THREAD_COMPOSER_CLASSES,
  THREAD_COMPOSER_FOOT_CLASSES,
  THREAD_COUNTER_CLASSES,
  THREAD_FAILED_CLASSES,
  THREAD_HIGHLIGHT_FIELD_CLASSES,
  THREAD_ICON_CLASSES,
  THREAD_PASSAGE_CLASSES,
  THREAD_WARNING_ACTIONS_CLASSES,
  THREAD_WARNING_CLASSES,
  THREAD_WARNING_TITLE_CLASSES,
  threadCounterClasses,
  threadFieldClasses,
} from "./thread-classes";
import type { Say } from "./thread-view";

export function Composer({
  space,
  direct = false,
  audience,
  draft,
  online,
  say,
  list,
  onEdit,
  onSend,
  onAmend,
  onSendAnyway,
  documentDraft,
  documentList,
  onAttachDocument,
  onDepositDocument,
  onRemoveDocument,
  onCancelDocument,
}: {
  space: ConversationSpace;
  /** The exchange is a direct one with INFLUXX (L4J): its own words, no lock, no frame of aparté. */
  direct?: boolean;
  /** « Lu par … », already written for this space (composer-view.ts `audienceOf`). */
  audience: string;
  draft: SpaceDraft;
  online: boolean;
  say: Say;
  /** Joins the kinds of passages found into a sentence, in the language of the reader. */
  list: (items: readonly string[]) => string;
  onEdit: (text: string) => void;
  onSend: () => void;
  /** « Modifier mon message »: the warning is dropped, the text is kept. */
  onAmend: () => void;
  /** « Envoyer quand même »: the same text, with the proof of the warning. */
  onSendAnyway: () => void;
  /** The document joined to this space (RG66): none, chosen, being deposited or failed. */
  documentDraft: DocumentDraft;
  /** The documents the API served, or null while they are not known: a change of state is announced. */
  documentList: readonly MemberDocument[] | null;
  onAttachDocument: (choice: {
    file: File;
    label: DocumentLabel;
    comment: string;
  }) => DocumentFailure | null;
  onDepositDocument: () => void;
  onRemoveDocument: () => void;
  onCancelDocument: () => void;
}) {
  const t = useTranslations("conversations.thread");
  const ids = useId();
  const audienceId = `${ids}-audience`;
  const counterId = `${ids}-counter`;
  const reasonId = `${ids}-reason`;
  const sending = draft.attempt.phase === "sending";
  const sendable = isSendable(draft.text);
  const count = countCharacters(draft.text);
  const failed = draft.attempt.phase === "failed" ? draft.attempt : null;
  const warning = warningOnScreenOf(draft.attempt);
  const warned = warning !== null;
  const warningId = `${ids}-warning`;
  const warningTitleId = `${warningId}-title`;
  const warningIntroId = `${warningId}-intro`;
  const warningRuleId = `${warningId}-rule`;
  const panelRef = useRef<HTMLDivElement | null>(null);
  const fieldRef = useRef<HTMLTextAreaElement | null>(null);
  const wasWarned = useRef(false);
  const announce = useAnnouncer();
  // What the page's live region says when the warning appears: two sentences, never the draft (it is read on demand,
  // in its own group).
  const announcement =
    warning === null ? null : warningAnnouncementOf(warning, say, list);
  useEffect(() => {
    if (announcement !== null) {
      announce(announcement);
    }
  }, [announcement, announce]);
  // The focus follows the warning (17 §4.7): onto its safest action when it appears, back to the field when it goes.
  useEffect(() => {
    if (warned && !wasWarned.current) {
      panelRef.current
        ?.querySelector<HTMLElement>("[data-thread-warning-amend]")
        ?.focus();
    } else if (!warned && wasWarned.current) {
      fieldRef.current?.focus();
    }
    wasWarned.current = warned;
  }, [warned]);
  // A document deposited or removed takes its preview, and the focus with it (L4IU-J2): the field gets it back, and the
  // status line says what happened.
  const documentPhase = documentDraft.phase;
  const wasDocumentPhase = useRef(documentPhase);
  useEffect(() => {
    if (documentOutcomeOf(wasDocumentPhase.current, documentPhase) !== null) {
      fieldRef.current?.focus();
    }
    wasDocumentPhase.current = documentPhase;
  }, [documentPhase]);
  const documentNotice = useDocumentNotice(space, documentPhase, documentList);
  // said by the live region of the page (C29), the one every screen shares: a status line of its own is not allowed (G8)
  const documentAnnouncement =
    documentNotice === null
      ? null
      : t(`documents.notice.${documentNotice.key}`, {
          count: documentNotice.count,
        });
  useEffect(() => {
    if (documentAnnouncement !== null) {
      announce(documentAnnouncement);
    }
    // a new notice (an object) is said again even when its text is the same as the last one
  }, [documentNotice, documentAnnouncement, announce]);
  // Why the button cannot be used right now, in words (17 §1.3 rule 4): offline first, then nothing to send.
  const reason = !online
    ? t("composer.offline")
    : sendable
      ? undefined
      : t("composer.hintEmpty");
  const submit = () => {
    if (online && sendable && !sending) {
      onSend();
    }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter writes a new line (a phone has no other way to); Ctrl or Cmd with Enter sends, in this field's space.
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <div className={THREAD_COMPOSER_CLASSES} data-thread-composer={space}>
      <p
        id={audienceId}
        className={THREAD_AUDIENCE_CLASSES}
        data-thread-audience={space}
      >
        {space === "private" && !direct ? (
          <LockIcon aria-hidden="true" className={THREAD_ICON_CLASSES} />
        ) : null}
        <span>{audience}</span>
      </p>
      {documentDraft.phase === "none" ? null : (
        <DocumentDraftPreview
          space={space}
          draft={documentDraft}
          say={say}
          online={online}
          onDeposit={onDepositDocument}
          onRemove={onRemoveDocument}
          onCancel={onCancelDocument}
        />
      )}
      {warning === null ? (
        <textarea
          ref={fieldRef}
          name={`message-${space}`}
          aria-label={t(`composer.label.${direct ? "direct" : space}`)}
          aria-describedby={`${audienceId} ${counterId}`}
          placeholder={t(`composer.placeholder.${direct ? "direct" : space}`)}
          value={draft.text}
          rows={2}
          className={threadFieldClasses(direct ? "common" : space)}
          onChange={(event) =>
            onEdit(limitCharacters(event.target.value, MESSAGE_MAX_CHARACTERS))
          }
          onKeyDown={onKeyDown}
          data-thread-field={space}
        />
      ) : (
        <div
          ref={panelRef}
          role="group"
          className={THREAD_WARNING_CLASSES}
          aria-labelledby={warningTitleId}
          data-thread-warning=""
        >
          <p id={warningTitleId} className={THREAD_WARNING_TITLE_CLASSES}>
            <TriangleAlertIcon
              aria-hidden="true"
              className={THREAD_ICON_CLASSES}
            />
            {t("warning.title")}
          </p>
          <p id={warningIntroId} data-thread-warning-intro="">
            {warningIntroOf(warning, say, list)}
          </p>
          <div
            role="group"
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling box is reached by keyboard (WCAG 2.1.1)
            tabIndex={0}
            aria-label={t("warning.draftLabel")}
            className={THREAD_HIGHLIGHT_FIELD_CLASSES}
            data-thread-highlight=""
          >
            {segmentsOf(draft.text, warning.passages).map((segment, at) =>
              segment.marked ? (
                <mark
                  key={at}
                  className={THREAD_PASSAGE_CLASSES}
                  data-thread-passage=""
                >
                  {segment.text}
                  <span className="sr-only"> {t("warning.passageMark")} </span>
                </mark>
              ) : (
                <span key={at}>{segment.text}</span>
              ),
            )}
          </div>
          {warningUrlNoteOf(warning, say) === null ? null : (
            <p data-thread-warning-url-note="">
              {warningUrlNoteOf(warning, say)}
            </p>
          )}
          <p id={warningRuleId} data-thread-warning-rule="">
            {t("warning.rule")}
          </p>
          <div className={THREAD_WARNING_ACTIONS_CLASSES}>
            <Button
              variant="secondary"
              onClick={() => {
                if (!sending) {
                  onAmend();
                }
              }}
              data-thread-warning-amend=""
            >
              {t("warning.amend")}
            </Button>
            <Button
              variant="primary"
              busy={sending}
              busyLabel={t("composer.sending")}
              onClick={onSendAnyway}
              disabledReason={online ? undefined : reasonId}
              data-thread-warning-send=""
            >
              {t("warning.sendAnyway")}
            </Button>
          </div>
        </div>
      )}
      {failed === null ? null : (
        <div className={THREAD_FAILED_CLASSES} data-thread-failed="">
          <ErrorNotice>
            <strong className="font-semibold">{t("composer.notSent")} </strong>
            {refusalTextOf(failed.refusal, say)}
          </ErrorNotice>
          {isRetryable(failed.refusal) ? (
            <ActionLink
              onClick={submit}
              aria-disabled={!online || sending ? true : undefined}
              data-thread-retry=""
            >
              {t("retry")}
            </ActionLink>
          ) : null}
        </div>
      )}
      {warned ? null : (
        <div className={THREAD_COMPOSER_FOOT_CLASSES}>
          <div className="mr-auto">
            <DocumentAdd
              space={space}
              say={say}
              disabled={documentDraft.phase !== "none"}
              onAttach={onAttachDocument}
            />
          </div>
          <p
            id={counterId}
            className={threadCounterClasses(isCounterDue(count))}
            data-thread-counter=""
          >
            {t("composer.counter", { count, max: MESSAGE_MAX_CHARACTERS })}
          </p>
          <Button
            variant="primary"
            busy={sending}
            busyLabel={t("composer.sending")}
            disabledReason={
              sending ? undefined : reason === undefined ? undefined : reasonId
            }
            onClick={submit}
            data-thread-send={space}
          >
            {say(direct ? "composer.send.direct" : sendKeyOf(space))}
          </Button>
        </div>
      )}
      {reason === undefined || sending ? null : (
        <p
          id={reasonId}
          // « write a message to send it » is plain beside an empty field: below lg it is read, not drawn (the offline
          // reason stays drawn); the button keeps it as its description
          className={cn(THREAD_COUNTER_CLASSES, online && "max-lg:sr-only")}
          data-thread-reason=""
        >
          {reason}
        </p>
      )}
    </div>
  );
}
