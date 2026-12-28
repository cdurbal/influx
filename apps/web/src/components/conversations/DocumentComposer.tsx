"use client";

// Joining a document to a space (docs/mvp/12 RG65, RG66, RG68, RG70; 17 §4.8; 20 §7.8): the button « Ajouter un
// document », its menu (the image, then its label, then the sentence of the channel), the document chosen shown above
// the field as a removable preview, and its deposit with a written percentage and a cancel. A type, a size, a cap or a
// quota is named and nothing chosen is lost. The name of the file is never drawn: the preview says the label, the
// thumbnail is the image itself. What the deposit is worth is the API's (use-document-draft.ts); nothing is decided here.
import { DOCUMENT_COMMENT_MAX_LENGTH } from "@influx/contracts/message-document";
import type { DocumentLabel } from "@influx/contracts/message-document";
import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { useTranslations } from "next-intl";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { Button } from "@/components/member/ui/Button";
import { Dialog } from "@/components/member/ui/Dialog";
import { SingleChoiceField } from "@/components/member/ui/SingleChoiceField";
import { TextAreaField } from "@/components/member/ui/TextAreaField";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { ImagePlusIcon } from "@/components/ui/icons";
import type { ConversationSpace } from "./conversations-view";
import {
  DOCUMENT_ACCEPT,
  DOCUMENT_LABEL_ORDER,
  documentFailureTextOf,
  documentFileProblemOf,
  documentMenuMissingOf,
  documentPhraseKeyOf,
  draftTitleOf,
  isDocumentRetryable,
  type DocumentFailure,
} from "./document-card-view";
import {
  THREAD_DOCUMENT_ACTIONS_CLASSES,
  THREAD_DOCUMENT_DIALOG_CLASSES,
  THREAD_DOCUMENT_DRAFT_CLASSES,
  THREAD_DOCUMENT_ROW_CLASSES,
  THREAD_DOCUMENT_THUMB_CLASSES,
  THREAD_DOCUMENT_TRACK_CLASSES,
  THREAD_ICON_CLASSES,
} from "./thread-classes";
import type { Say } from "./thread-view";
import type { DocumentDraft } from "./use-document-draft";

/** The image chosen as a data URL for its thumbnail, read once it is chosen (nothing leaves the page). */
function useThumbnail(file: File): string | null {
  const [read, setRead] = useState<{ file: File; url: string } | null>(null);
  useEffect(() => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setRead({ file, url: reader.result });
      }
    };
    reader.readAsDataURL(file);
    return () => {
      reader.onload = null;
      reader.abort();
    };
  }, [file]);
  return read !== null && read.file === file ? read.url : null;
}

type Chosen = { file: File; label: DocumentLabel; comment: string };

/** « Ajouter un document » and the menu it opens: the image, the label, the comment of `autre`, the sentence of RG65. */
export function DocumentAdd({
  space,
  say,
  disabled,
  onAttach,
}: {
  space: ConversationSpace;
  say: Say;
  /** True while a document is already joined to this space: it is removed or deposited first. */
  disabled: boolean;
  /** The menu's answer; the failure when the file cannot even leave, null once it is held. */
  onAttach: (choice: Chosen) => DocumentFailure | null;
}) {
  const t = useTranslations("conversations.thread");
  const ids = useId();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [label, setLabel] = useState<DocumentLabel | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const input = useRef<HTMLInputElement | null>(null);
  const missing = documentMenuMissingOf(label, comment);

  const reset = () => {
    setFile(null);
    setLabel(null);
    setComment("");
    setError(null);
    setChecked(false);
  };
  const close = () => {
    setOpen(false);
    reset();
  };
  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0] ?? null;
    // the same file can be chosen again after a refusal
    event.target.value = "";
    if (chosen === null) {
      return;
    }
    const problem = documentFileProblemOf(chosen);
    if (problem !== null) {
      // the label and the comment already given are kept, and so is the image chosen before
      setError(documentFailureTextOf(problem, say));
      return;
    }
    setError(null);
    setFile(chosen);
  };
  const confirm = () => {
    setChecked(true);
    setError(null);
    if (file === null || label === null || missing !== null) {
      return;
    }
    const failure = onAttach({ file, label, comment });
    if (failure !== null) {
      setError(documentFailureTextOf(failure, say));
      return;
    }
    close();
  };
  const problem = !checked
    ? null
    : file === null
      ? t("documents.menu.missingImage")
      : missing === "label"
        ? t("documents.menu.missingLabel")
        : missing === "comment"
          ? t("documents.menu.missingComment")
          : null;

  return (
    <>
      <Button
        variant="secondary"
        icon={
          <ImagePlusIcon aria-hidden="true" className={THREAD_ICON_CLASSES} />
        }
        aria-haspopup="dialog"
        disabledReason={disabled ? `${ids}-busy` : undefined}
        onClick={() => setOpen(true)}
        data-thread-document-add={space}
      >
        {t("documents.add")}
      </Button>
      {disabled ? (
        <span id={`${ids}-busy`} className="sr-only">
          {t("documents.draft.title")}
        </span>
      ) : null}
      <Dialog
        open={open}
        onClose={close}
        title={t("documents.menu.title")}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={close}
              data-thread-document-menu-cancel=""
            >
              {t("documents.menu.cancel")}
            </Button>
            <Button
              variant="primary"
              onClick={confirm}
              data-thread-document-menu-confirm=""
            >
              {t("documents.menu.confirm")}
            </Button>
          </>
        }
        data-thread-document-menu={space}
      >
        <div className={THREAD_DOCUMENT_DIALOG_CLASSES}>
          <p data-thread-document-phrase={space}>
            {t(documentPhraseKeyOf(space) as Parameters<typeof t>[0])}
          </p>
          <div className={THREAD_DOCUMENT_ROW_CLASSES}>
            <input
              ref={input}
              type="file"
              accept={DOCUMENT_ACCEPT}
              tabIndex={-1}
              aria-hidden="true"
              className="sr-only"
              onChange={onFile}
              data-thread-document-input=""
            />
            <Button
              variant="secondary"
              onClick={() => input.current?.click()}
              data-thread-document-choose=""
            >
              {t(
                file === null
                  ? "documents.menu.choose"
                  : "documents.menu.change",
              )}
            </Button>
            <p id={`${ids}-state`}>
              {t(
                file === null ? "documents.menu.none" : "documents.menu.chosen",
              )}
            </p>
          </div>
          <p>{t("documents.menu.help")}</p>
          <SingleChoiceField
            name={`document-label-${space}`}
            label={t("documents.menu.label")}
            requiredLabel={t("documents.menu.required")}
            placeholder={t("documents.menu.labelPlaceholder")}
            options={DOCUMENT_LABEL_ORDER.map((code) => ({
              code,
              label: say(`documents.label.${code}`),
            }))}
            value={label}
            onChange={(code) => setLabel(code as DocumentLabel)}
          />
          {label === "autre" ? (
            <TextAreaField
              name={`document-comment-${space}`}
              label={t("documents.menu.comment")}
              requiredLabel={t("documents.menu.required")}
              value={comment}
              onChange={setComment}
              maxLength={DOCUMENT_COMMENT_MAX_LENGTH}
              counterText={(count, max) =>
                t("documents.menu.commentCounter", { count, max })
              }
              rows={3}
            />
          ) : null}
          {error === null && problem === null ? null : (
            <ErrorNotice>{error ?? problem}</ErrorNotice>
          )}
        </div>
      </Dialog>
    </>
  );
}

/** The document joined, above the field: its thumbnail, its label, « Retirer », « Déposer », the percentage and « Annuler ». */
export function DocumentDraftPreview({
  space,
  draft,
  say,
  online,
  onDeposit,
  onRemove,
  onCancel,
}: {
  space: ConversationSpace;
  draft: Exclude<DocumentDraft, { phase: "none" }>;
  say: Say;
  online: boolean;
  onDeposit: () => void;
  onRemove: () => void;
  onCancel: () => void;
}) {
  const t = useTranslations("conversations.thread");
  const ids = useId();
  const url = useThumbnail(draft.file);
  const uploading = draft.phase === "uploading";
  const failure = draft.failure;
  const reasonId = `${ids}-offline`;
  return (
    <div
      className={THREAD_DOCUMENT_DRAFT_CLASSES}
      data-thread-document-draft={space}
      data-thread-document-phase={draft.phase}
    >
      <div className={THREAD_DOCUMENT_ROW_CLASSES}>
        {url === null ? null : (
          // the image chosen, as a thumbnail (read locally: nothing leaves the page)
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt={t("documents.draft.thumb")}
            className={THREAD_DOCUMENT_THUMB_CLASSES}
          />
        )}
        <p className="min-w-0 font-semibold" data-thread-document-title="">
          {draftTitleOf(draft.label, draft.comment, say)}
        </p>
      </div>
      {uploading ? (
        <>
          <progress
            max={100}
            value={draft.percent}
            aria-label={t("documents.draft.progress")}
            className={THREAD_DOCUMENT_TRACK_CLASSES}
            data-thread-document-progress=""
          />
          <p data-thread-document-percent="">
            {t("documents.draft.uploading", { percent: draft.percent })}
          </p>
        </>
      ) : null}
      {failure === null ? null : (
        <ErrorNotice>{documentFailureTextOf(failure, say)}</ErrorNotice>
      )}
      <div className={THREAD_DOCUMENT_ACTIONS_CLASSES}>
        {uploading ? (
          <Button
            variant="secondary"
            onClick={onCancel}
            data-thread-document-cancel=""
          >
            {t("documents.draft.cancel")}
          </Button>
        ) : (
          <>
            <Button
              variant="primary"
              disabledReason={online ? undefined : reasonId}
              onClick={onDeposit}
              data-thread-document-deposit=""
            >
              {t(
                failure !== null && isDocumentRetryable(failure)
                  ? "documents.draft.retry"
                  : "documents.draft.deposit",
              )}
            </Button>
            <ActionLink onClick={onRemove} data-thread-document-remove="">
              {t("documents.draft.remove")}
            </ActionLink>
            {online ? null : (
              <span id={reasonId} className="text-text-secondary">
                {t("documents.draft.offline")}
              </span>
            )}
          </>
        )}
      </div>
    </div>
  );
}
