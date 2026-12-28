"use client";

// Joining a document to a space of a thread, by an agent (docs/mvp/12 RG65, RG66, RG68, RG70; 17 §4.8; jalons/l4i/modele.md
// §5, §8; L4I-06): the button « Ajouter un document », its menu (the image, then its nature, and the comment of
// `autre`), the document chosen shown above the field as a removable preview, and its deposit with a written percentage
// and a cancel. A type, a size, a cap or a quota is named and nothing chosen is lost. The agent is a participant: the
// document is readable at once, and the sentence of the menu says by whom. What the deposit is worth is the API's
// (use-agent-document-drafts.ts); nothing is decided here.
import type { AgentConversationFrame } from "@influx/contracts/backoffice-conversations";
import type { MessageChannel } from "@influx/contracts/conversations";
import {
  DOCUMENT_COMMENT_MAX_LENGTH,
  type DocumentLabel,
} from "@influx/contracts/message-document";
import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { messages } from "@/messages/fr";
import {
  DOCUMENT_ACCEPT,
  DOCUMENT_LABEL_ORDER,
  depositAudienceOf,
  documentFailureTextOf,
  documentFileProblemOf,
  documentMenuMissingOf,
  draftTitleOf,
  isDocumentRetryable,
  labelWords,
  type DocumentFailure,
} from "./agent-document-view";
import { partiesOf } from "./agent-thread-view";
import {
  DOCUMENT_ACTIONS_CLASSES,
  DOCUMENT_DIALOG_CLASSES,
  DOCUMENT_DRAFT_CLASSES,
  DOCUMENT_ICON_CLASSES,
  DOCUMENT_ROW_CLASSES,
  DOCUMENT_THUMB_CLASSES,
  DOCUMENT_TRACK_CLASSES,
} from "./agent-conversations-classes";
import { ErrorNotice } from "./ErrorNotice";
import { ActionLink } from "./ui/ActionLink";
import { Button } from "./ui/Button";
import { ChoiceGroup } from "./ui/ChoiceGroup";
import { Dialog } from "./ui/Dialog";
import { memberTextAreaClasses } from "./ui/field-classes";
import { ImagePlusIcon } from "./ui/icons";
import type { DocumentDraft } from "./use-agent-document-drafts";

const t = messages.agentDocuments;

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

/** « Ajouter un document » and the menu it opens: the image, the nature, the comment of `autre`. */
export function AgentDocumentAdd({
  space,
  frame,
  disabled,
  onAttach,
}: {
  space: MessageChannel;
  frame: Pick<AgentConversationFrame, "brandName" | "creatorAlias">;
  /** True while a document is already joined to this space: it is removed or deposited first. */
  disabled: boolean;
  /** The menu's answer; the failure when the file cannot even leave, null once it is held. */
  onAttach: (choice: Chosen) => DocumentFailure | null;
}) {
  const ids = useId();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [label, setLabel] = useState<DocumentLabel | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const input = useRef<HTMLInputElement | null>(null);
  const missing = documentMenuMissingOf(label, comment);
  const audience = depositAudienceOf(space, partiesOf(frame));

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
      setError(documentFailureTextOf(problem));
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
      setError(documentFailureTextOf(failure));
      return;
    }
    close();
  };
  const problem = !checked
    ? null
    : file === null
      ? t.add.missingImage
      : missing === "label"
        ? t.add.missingLabel
        : missing === "comment"
          ? t.add.missingComment
          : null;

  return (
    <>
      <Button
        variant="secondary"
        icon={
          <ImagePlusIcon aria-hidden="true" className={DOCUMENT_ICON_CLASSES} />
        }
        aria-haspopup="dialog"
        disabledReason={disabled ? `${ids}-busy` : undefined}
        onClick={() => setOpen(true)}
        data-agent-document-add={space}
      >
        {t.add.button}
      </Button>
      {disabled ? (
        <span id={`${ids}-busy`} className="sr-only">
          {t.add.busy}
        </span>
      ) : null}
      <Dialog
        open={open}
        onClose={close}
        title={t.add.title}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={close}
              data-agent-document-menu-cancel=""
            >
              {t.add.cancel}
            </Button>
            <Button
              variant="primary"
              onClick={confirm}
              data-agent-document-menu-confirm=""
            >
              {t.add.confirm}
            </Button>
          </>
        }
        data-agent-document-menu={space}
      >
        <div className={DOCUMENT_DIALOG_CLASSES}>
          <p data-agent-document-phrase={space}>{t.add.phrase(audience)}</p>
          <div className={DOCUMENT_ROW_CLASSES}>
            <input
              ref={input}
              type="file"
              accept={DOCUMENT_ACCEPT}
              tabIndex={-1}
              aria-hidden="true"
              className="sr-only"
              onChange={onFile}
              data-agent-document-input=""
            />
            <Button
              variant="secondary"
              onClick={() => input.current?.click()}
              data-agent-document-choose=""
            >
              {file === null ? t.add.choose : t.add.change}
            </Button>
            <p>{file === null ? t.add.none : t.add.chosen}</p>
          </div>
          <p>{t.add.help}</p>
          <ChoiceGroup
            type="radio"
            name={`agent-document-label-${space}`}
            label={t.add.label}
            requiredLabel={t.add.required}
            value={label}
            dense
            options={DOCUMENT_LABEL_ORDER.map((code) => ({
              code,
              label: labelWords(code),
            }))}
            onChange={(code) =>
              setLabel(
                DOCUMENT_LABEL_ORDER.find((each) => each === code) ?? null,
              )
            }
          />
          {label === "autre" ? (
            <label className="flex flex-col gap-1">
              <span>{t.add.commentRequired}</span>
              <textarea
                name={`agent-document-comment-${space}`}
                rows={3}
                value={comment}
                maxLength={DOCUMENT_COMMENT_MAX_LENGTH}
                className={memberTextAreaClasses(false)}
                onChange={(event) => setComment(event.target.value)}
                data-agent-document-comment=""
              />
              <span>
                {t.add.commentCounter(
                  Array.from(comment).length,
                  DOCUMENT_COMMENT_MAX_LENGTH,
                )}
              </span>
            </label>
          ) : null}
          {error === null && problem === null ? null : (
            <ErrorNotice>{error ?? problem}</ErrorNotice>
          )}
        </div>
      </Dialog>
    </>
  );
}

/** The document joined, above the field: its thumbnail, its nature, « Retirer », « Déposer », the percentage and « Annuler ». */
export function AgentDocumentDraft({
  space,
  draft,
  online,
  onDeposit,
  onRemove,
  onCancel,
}: {
  space: MessageChannel;
  draft: Exclude<DocumentDraft, { phase: "none" }>;
  online: boolean;
  onDeposit: () => void;
  onRemove: () => void;
  onCancel: () => void;
}) {
  const ids = useId();
  const url = useThumbnail(draft.file);
  const uploading = draft.phase === "uploading";
  const failure = draft.failure;
  const reasonId = `${ids}-offline`;
  return (
    <div
      role="group"
      aria-label={t.draft.region}
      className={DOCUMENT_DRAFT_CLASSES}
      data-agent-document-draft={space}
      data-agent-document-phase={draft.phase}
    >
      <div className={DOCUMENT_ROW_CLASSES}>
        {url === null ? null : (
          // the image chosen, as a thumbnail (read locally: nothing leaves the page)
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt={t.draft.thumb}
            className={DOCUMENT_THUMB_CLASSES}
          />
        )}
        <p className="min-w-0 font-semibold" data-agent-document-draft-title="">
          {draftTitleOf(draft.label, draft.comment)}
        </p>
      </div>
      {uploading ? (
        <>
          <progress
            max={100}
            value={draft.percent}
            aria-label={t.draft.progress}
            className={DOCUMENT_TRACK_CLASSES}
            data-agent-document-progress=""
          />
          <p data-agent-document-percent="">
            {t.draft.uploading(draft.percent)}
          </p>
        </>
      ) : null}
      {failure === null ? null : (
        <ErrorNotice>{documentFailureTextOf(failure)}</ErrorNotice>
      )}
      <div className={DOCUMENT_ACTIONS_CLASSES}>
        {uploading ? (
          <Button
            variant="secondary"
            onClick={onCancel}
            data-agent-document-cancel=""
          >
            {t.draft.cancel}
          </Button>
        ) : (
          <>
            <Button
              variant="primary"
              disabledReason={online ? undefined : reasonId}
              onClick={onDeposit}
              data-agent-document-deposit=""
            >
              {failure !== null && isDocumentRetryable(failure)
                ? t.draft.retry
                : t.draft.deposit}
            </Button>
            <ActionLink onClick={onRemove} data-agent-document-remove="">
              {t.draft.remove}
            </ActionLink>
            {online ? null : (
              <span id={reasonId} className="text-text-secondary">
                {t.draft.offline}
              </span>
            )}
          </>
        )}
      </div>
    </div>
  );
}
