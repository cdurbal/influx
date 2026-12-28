"use client";

// A document in the thread and in the panel of context (docs/mvp/12 RG66, RG72 to RG75; 17 §4.8; 20 §7.8): a card with
// its label, who deposited it and when, and its state in words (« en cours de contrôle », « non transmis » with a typed
// reason seen by the depositor alone, available); the image in large with « Télécharger ». The name of the original file
// is never drawn nor used: a download is `<label>-<date>.webp`. The state is the API's; nothing is decided here.
import type { DocumentImageResponse } from "@influx/contracts/message-document";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import type { Load } from "@/components/introductions/introductions-view";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { Button } from "@/components/member/ui/Button";
import { Dialog } from "@/components/member/ui/Dialog";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import {
  CircleAlertIcon,
  ClockIcon,
  ImagesIcon,
  LockIcon,
} from "@/components/ui/icons";
import { readDocumentImage } from "./conversations-api";
import {
  bytesOfBase64,
  downloadNameOf,
  type DocumentEntry,
} from "./document-card-view";
import {
  THREAD_DOCUMENT_CARD_CLASSES,
  THREAD_DOCUMENT_DIALOG_CLASSES,
  THREAD_DOCUMENT_LARGE_CLASSES,
  THREAD_DOCUMENT_LIST_CLASSES,
  THREAD_DOCUMENT_REFUSED_CLASSES,
  THREAD_DOCUMENT_STATUS_CLASSES,
  THREAD_ICON_CLASSES,
} from "./thread-classes";

/** One document as a card: the line of the thread, or of the panel (`inPanel`). */
export function DocumentCard({
  entry,
  onOpen,
  inPanel = false,
}: {
  entry: DocumentEntry;
  onOpen: (entry: DocumentEntry) => void;
  inPanel?: boolean;
}) {
  const t = useTranslations("conversations.thread");
  const refused = entry.state === "rejected";
  return (
    <li
      className={THREAD_DOCUMENT_CARD_CLASSES}
      data-thread-document={entry.state}
      data-thread-document-channel={
        entry.channel === "common" ? "common" : "private"
      }
    >
      <p className="flex items-start gap-2 font-semibold">
        <ImagesIcon aria-hidden="true" className={THREAD_ICON_CLASSES} />
        <span className="min-w-0" data-thread-document-title="">
          {entry.title}
        </span>
      </p>
      <p className="text-text-secondary" data-thread-document-by="">
        {entry.by}
        {inPanel && entry.channel !== "common" ? (
          <span className="ml-2 inline-flex items-center gap-1">
            <LockIcon aria-hidden="true" className={THREAD_ICON_CLASSES} />
            {t("documents.panel.private")}
          </span>
        ) : null}
      </p>
      {entry.status === null ? null : (
        <p
          className={
            refused
              ? THREAD_DOCUMENT_REFUSED_CLASSES
              : THREAD_DOCUMENT_STATUS_CLASSES
          }
          data-thread-document-status=""
        >
          {refused ? (
            <CircleAlertIcon
              aria-hidden="true"
              className={THREAD_ICON_CLASSES}
            />
          ) : entry.state === "pending" ? (
            <ClockIcon aria-hidden="true" className={THREAD_ICON_CLASSES} />
          ) : null}
          <span>{entry.status}</span>
        </p>
      )}
      {entry.openable ? (
        <div>
          <ActionLink
            aria-haspopup="dialog"
            aria-label={t("documents.openNamed", { title: entry.title })}
            onClick={() => onOpen(entry)}
            data-thread-document-open=""
          >
            {t("documents.open")}
          </ActionLink>
        </div>
      ) : null}
    </li>
  );
}

/** The documents of the panel of context (RG66): those the API serves for the channels the reader sees; none, a sentence. */
export function DocumentsSection({
  entries,
  phase,
  onOpen,
}: {
  entries: readonly DocumentEntry[];
  phase: "loading" | "failed" | "ready";
  onOpen: (entry: DocumentEntry) => void;
}) {
  const t = useTranslations("conversations.thread");
  return (
    <section aria-labelledby="thread-documents-title" data-thread-documents="">
      <h3
        id="thread-documents-title"
        className="font-semibold text-text-primary"
      >
        {t("documents.panel.title")}
      </h3>
      {phase === "loading" ? (
        <p>{t("documents.panel.loading")}</p>
      ) : phase === "failed" ? (
        <p>{t("documents.panel.failed")}</p>
      ) : entries.length === 0 ? (
        <p data-thread-documents-empty="">{t("documents.panel.empty")}</p>
      ) : (
        <ul className={THREAD_DOCUMENT_LIST_CLASSES}>
          {entries.map((entry) => (
            <DocumentCard
              key={entry.key}
              entry={entry}
              onOpen={onOpen}
              inPanel
            />
          ))}
        </ul>
      )}
    </section>
  );
}

/** The image in large, read when it is opened (the API logs each reading, RG75), with its download. */
export function DocumentViewer({
  entry,
  onClose,
}: {
  entry: DocumentEntry | null;
  onClose: () => void;
}) {
  const t = useTranslations("conversations.thread");
  const documentId = entry?.documentId ?? null;
  // what was read, for the document it was read for: another document, or none yet, is « loading »
  const [read, setRead] = useState<{
    id: string;
    load: Load<DocumentImageResponse>;
  } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const load = useMemo<Load<DocumentImageResponse>>(
    () =>
      read !== null && read.id === documentId
        ? read.load
        : { phase: "loading" },
    [read, documentId],
  );
  useEffect(() => {
    if (documentId === null) {
      return;
    }
    let live = true;
    void readDocumentImage(documentId).then((result) => {
      if (live) {
        setRead({
          id: documentId,
          load:
            result.kind === "ok"
              ? { phase: "ready", value: result.data }
              : { phase: "failed" },
        });
      }
    });
    return () => {
      live = false;
    };
  }, [documentId, attempt]);
  const download = useCallback(() => {
    if (entry === null || load.phase !== "ready") {
      return;
    }
    const blob = new Blob([bytesOfBase64(load.value.data)], {
      type: load.value.contentType,
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = downloadNameOf(entry.label, entry.at);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }, [entry, load]);
  return (
    <Dialog
      open={entry !== null}
      onClose={onClose}
      title={entry?.title ?? t("documents.panel.title")}
      size="wide"
      actions={
        <>
          <Button
            variant="secondary"
            onClick={onClose}
            data-thread-document-close=""
          >
            {t("documents.viewer.close")}
          </Button>
          {load.phase === "ready" ? (
            <Button
              variant="primary"
              onClick={download}
              data-thread-document-download=""
            >
              {t("documents.viewer.download")}
            </Button>
          ) : null}
        </>
      }
      data-thread-document-viewer=""
    >
      <div className={THREAD_DOCUMENT_DIALOG_CLASSES}>
        {entry === null ? null : load.phase === "loading" ? (
          <p>{t("documents.viewer.loading")}</p>
        ) : load.phase === "failed" ? (
          <>
            <ErrorNotice>{t("documents.viewer.failed")}</ErrorNotice>
            <div>
              <ActionLink
                onClick={() => {
                  setRead(null);
                  setAttempt((n) => n + 1);
                }}
              >
                {t("documents.viewer.retry")}
              </ActionLink>
            </div>
          </>
        ) : (
          // the bytes read from the API, as a data URL (the CSP allows `data:`)
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`data:${load.value.contentType};base64,${load.value.data}`}
            alt={t("documents.viewer.alt", { title: entry.title })}
            className={THREAD_DOCUMENT_LARGE_CLASSES}
            data-thread-document-image=""
          />
        )}
      </div>
    </Dialog>
  );
}
