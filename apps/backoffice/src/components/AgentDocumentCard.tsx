"use client";

// A document in the thread of an agent (docs/mvp/12 RG65 to RG75; 15 file 11; 17 §4.8; 17b §2.8; jalons/l4i/modele.md §5,
// §8; L4I-06): a card with its label, who deposited it and when, the ORIGINAL name of the file (the agent's alone,
// RG69) and its state in words. A pending document of the common channel says « À contrôler » and offers the two gestures
// of the review: « Transmettre à ⟨partie⟩ » and « Refuser » with a typed reason (radio buttons, never a drop-down). The
// decision is the base's: a colleague who decided first is announced (12, edge case 4), and the list is read again. The
// image in large is read when it is opened, through the same logged door (RG75), with the reason of the reading for an
// agent who does not take part. It only draws: the state, the reasons and the refusals are the API's.
import type { DocumentDecision } from "@influx/contracts/backoffice-documents";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { messages } from "@/messages/fr";
import {
  bytesOfBase64,
  decisionRefusalOf,
  downloadNameOf,
  REFUSAL_REASON_ORDER,
  reasonWords,
  transmitGateOf,
  type AgentDocumentEntry,
  type RefusalReason,
} from "./agent-document-view";
import {
  DOCUMENT_ACTIONS_CLASSES,
  DOCUMENT_CARD_CLASSES,
  DOCUMENT_DIALOG_CLASSES,
  DOCUMENT_FILE_CLASSES,
  DOCUMENT_HEAD_CLASSES,
  DOCUMENT_ICON_CLASSES,
  DOCUMENT_LARGE_CLASSES,
  DOCUMENT_LINE_CLASSES,
  DOCUMENT_STATUS_CLASSES,
  DOCUMENT_TITLE_CLASSES,
} from "./agent-conversations-classes";
import { decideDocument, readAgentDocumentImage } from "./backoffice-api";
import { ErrorNotice } from "./ErrorNotice";
import { ActionLink } from "./ui/ActionLink";
import { Button } from "./ui/Button";
import { ChoiceGroup } from "./ui/ChoiceGroup";
import { Dialog } from "./ui/Dialog";
import { ImagesIcon } from "./ui/icons";
import { StatusBadge } from "./ui/StatusBadge";

const t = messages.agentDocuments;

/** The state of a card as a badge: written, the tone only reinforces it. */
function badgeOf(entry: AgentDocumentEntry): {
  tone: "warning" | "success" | "error";
  text: string;
} {
  if (entry.state === "pending") {
    return { tone: "warning", text: t.card.toCheck };
  }
  if (entry.state === "rejected") {
    return { tone: "error", text: t.card.rejected };
  }
  return { tone: "success", text: t.card.available };
}

/** One document as a card of the thread; on a phone its title only, without the image nor a decision (D58). */
export function AgentDocumentCard({
  titleOnly = false,
  ...card
}: Parameters<typeof AgentDocumentFullCard>[0] & { titleOnly?: boolean }) {
  return titleOnly ? (
    <AgentDocumentTitleCard entry={card.entry} />
  ) : (
    <AgentDocumentFullCard {...card} />
  );
}

function AgentDocumentTitleCard({ entry }: { entry: AgentDocumentEntry }) {
  const badge = badgeOf(entry);
  return (
    <div
      className={DOCUMENT_CARD_CLASSES}
      data-agent-document={entry.state}
      data-agent-document-id={entry.documentId}
      data-agent-document-titles-only=""
    >
      <div className={DOCUMENT_HEAD_CLASSES}>
        <p className={DOCUMENT_TITLE_CLASSES}>
          <ImagesIcon aria-hidden="true" className={DOCUMENT_ICON_CLASSES} />
          <span className="min-w-0" data-agent-document-title="">
            {entry.title}
          </span>
        </p>
        <StatusBadge tone={badge.tone}>{badge.text}</StatusBadge>
      </div>
      <p className={DOCUMENT_LINE_CLASSES} data-agent-document-by="">
        {entry.by}
      </p>
      <p className={DOCUMENT_LINE_CLASSES}>
        {messages.phone.thread.documentTitleOnly}
      </p>
    </div>
  );
}

function AgentDocumentFullCard({
  entry,
  opened,
  onOpen,
  onDecided,
}: {
  entry: AgentDocumentEntry;
  /** The documents whose image was read in this session: « Transmettre » waits for it (J1). */
  opened: ReadonlySet<string>;
  onOpen: (entry: AgentDocumentEntry) => void;
  /** The documents are read again: after a decision, or after a conflict that says what the base holds. */
  onDecided: () => void;
}) {
  const router = useRouter();
  const ids = useId();
  const reasonId = `${ids}-reason`;
  const openFirstId = `${ids}-open-first`;
  const [busy, setBusy] = useState<DocumentDecision | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [refusing, setRefusing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState<RefusalReason | null>(null);
  const badge = badgeOf(entry);
  const party = entry.transmitTo ?? t.roles.advertiser ?? "";
  const gate = transmitGateOf(entry, opened);

  const decide = useCallback(
    async (decision: DocumentDecision, reasonCode?: RefusalReason) => {
      setBusy(decision);
      setProblem(null);
      setNotice(null);
      const result = await decideDocument(entry.documentId, {
        decision,
        ...(reasonCode === undefined ? {} : { reasonCode }),
      });
      setBusy(null);
      if (result.kind === "ok") {
        setRefusing(false);
        setConfirming(false);
        setNotice(
          decision === "approved"
            ? t.card.transmitted_notice(party)
            : t.card.refused_notice,
        );
        onDecided();
        return;
      }
      if (result.kind === "unauthenticated") {
        router.replace("/");
        return;
      }
      const refusal = decisionRefusalOf(result);
      setRefusing(false);
      setConfirming(false);
      setProblem(refusal.text);
      if (refusal.reload) {
        onDecided();
      }
    },
    [entry.documentId, onDecided, party, router],
  );

  return (
    <div
      className={DOCUMENT_CARD_CLASSES}
      data-agent-document={entry.state}
      data-agent-document-id={entry.documentId}
    >
      <div className={DOCUMENT_HEAD_CLASSES}>
        <p className={DOCUMENT_TITLE_CLASSES}>
          <ImagesIcon aria-hidden="true" className={DOCUMENT_ICON_CLASSES} />
          <span className="min-w-0" data-agent-document-title="">
            {entry.title}
          </span>
        </p>
        <StatusBadge tone={badge.tone}>{badge.text}</StatusBadge>
      </div>
      <p className={DOCUMENT_LINE_CLASSES} data-agent-document-by="">
        {entry.by}
      </p>
      <p className={DOCUMENT_FILE_CLASSES} data-agent-document-file="">
        {entry.fileName}
      </p>
      {entry.status === null ? null : (
        <p className={DOCUMENT_STATUS_CLASSES} data-agent-document-status="">
          {entry.status}
        </p>
      )}
      {notice === null ? null : (
        <p role="status" className={DOCUMENT_STATUS_CLASSES}>
          {notice}
        </p>
      )}
      {problem === null ? null : (
        <ErrorNotice>
          <span data-agent-document-conflict="">{problem}</span>
        </ErrorNotice>
      )}
      <div className={DOCUMENT_ACTIONS_CLASSES}>
        <ActionLink
          aria-haspopup="dialog"
          aria-label={t.card.openNamed(entry.title)}
          onClick={() => onOpen(entry)}
          data-agent-document-open=""
        >
          {t.card.open}
        </ActionLink>
        {entry.toCheck ? (
          <>
            <Button
              variant="primary"
              busy={busy === "approved"}
              busyLabel={t.card.busy}
              aria-label={t.card.transmitNamed(party, entry.title)}
              aria-haspopup="dialog"
              disabledReason={gate === "ready" ? undefined : openFirstId}
              onClick={() => {
                setProblem(null);
                setConfirming(true);
              }}
              data-agent-document-transmit=""
            >
              {t.card.transmit(party)}
            </Button>
            <Button
              variant="secondary"
              aria-haspopup="dialog"
              aria-label={t.card.refuseNamed(entry.title)}
              onClick={() => {
                setProblem(null);
                setRefusing(true);
              }}
              data-agent-document-refuse=""
            >
              {t.card.refuse}
            </Button>
          </>
        ) : null}
      </div>
      {gate === "open_first" ? (
        <p
          id={openFirstId}
          className={DOCUMENT_LINE_CLASSES}
          data-agent-document-open-first=""
        >
          {t.card.openFirst}
        </p>
      ) : null}
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        dismissible={busy === null}
        title={t.approve.title}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => setConfirming(false)}
              data-agent-document-transmit-cancel=""
            >
              {t.approve.cancel}
            </Button>
            <Button
              variant="primary"
              busy={busy === "approved"}
              busyLabel={t.card.busy}
              onClick={() => void decide("approved")}
              data-agent-document-transmit-confirm=""
            >
              {t.approve.confirm}
            </Button>
          </>
        }
        data-agent-document-transmit-dialog=""
      >
        <div className={DOCUMENT_DIALOG_CLASSES}>
          <p>{t.approve.lead(party)}</p>
        </div>
      </Dialog>
      <Dialog
        open={refusing}
        onClose={() => setRefusing(false)}
        dismissible={busy === null}
        title={t.refuse.title}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => setRefusing(false)}
              data-agent-document-refuse-cancel=""
            >
              {t.refuse.cancel}
            </Button>
            <Button
              variant="primary"
              busy={busy === "rejected"}
              busyLabel={t.card.busy}
              disabledReason={reason === null ? reasonId : undefined}
              onClick={() => {
                if (reason !== null) {
                  void decide("rejected", reason);
                }
              }}
              data-agent-document-refuse-confirm=""
            >
              {t.refuse.confirm}
            </Button>
          </>
        }
        data-agent-document-refuse-dialog=""
      >
        <div className={DOCUMENT_DIALOG_CLASSES}>
          <p>{t.refuse.lead}</p>
          <ChoiceGroup
            type="radio"
            name={`document-refusal-${entry.documentId}`}
            label={t.refuse.legend}
            value={reason}
            dense
            options={REFUSAL_REASON_ORDER.map((code) => ({
              code,
              label: reasonWords(code),
            }))}
            onChange={(code) =>
              setReason(
                REFUSAL_REASON_ORDER.find((each) => each === code) ?? null,
              )
            }
          />
          {reason === null ? (
            <p id={reasonId} className={DOCUMENT_LINE_CLASSES}>
              {t.refuse.reasonRequired}
            </p>
          ) : null}
        </div>
      </Dialog>
    </div>
  );
}

/** The image in large, read when it is opened (the API logs each reading, RG75), with its download. */
export function AgentDocumentViewer({
  entry,
  readSessionId,
  onRead,
  onClose,
}: {
  entry: AgentDocumentEntry | null;
  /** The read session of an agent who does not take part; null for a participant. */
  readSessionId: string | null;
  /** The image of this document has been read and is drawn: the card may now offer « Transmettre ». */
  onRead: (documentId: string) => void;
  onClose: () => void;
}) {
  const documentId = entry?.documentId ?? null;
  type Read =
    | { phase: "loading" }
    | { phase: "failed" }
    | { phase: "ready"; contentType: string; data: string; src: string };
  const [read, setRead] = useState<{ id: string; load: Read } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const load = useMemo<Read>(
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
    let url: string | null = null;
    void readAgentDocumentImage(documentId, readSessionId).then((result) => {
      if (!live) {
        return;
      }
      if (result.kind === "ok") {
        // a blob address: the CSP of the backoffice allows `blob:`, never `data:`
        url = URL.createObjectURL(
          new Blob([bytesOfBase64(result.data.data)], {
            type: result.data.contentType,
          }),
        );
      }
      setRead({
        id: documentId,
        load:
          result.kind === "ok" && url !== null
            ? {
                phase: "ready",
                contentType: result.data.contentType,
                data: result.data.data,
                src: url,
              }
            : { phase: "failed" },
      });
    });
    return () => {
      live = false;
      if (url !== null) {
        URL.revokeObjectURL(url);
      }
    };
  }, [documentId, readSessionId, attempt]);
  const readId = load.phase === "ready" ? documentId : null;
  useEffect(() => {
    if (readId !== null) {
      onRead(readId);
    }
  }, [readId, onRead]);
  const download = useCallback(() => {
    if (entry === null || load.phase !== "ready") {
      return;
    }
    const blob = new Blob([bytesOfBase64(load.data)], {
      type: load.contentType,
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    // never the original name of the file (RG69): the label and the day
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
      title={entry?.title ?? t.card.open}
      size="wide"
      actions={
        <>
          <Button
            variant="secondary"
            onClick={onClose}
            data-agent-document-close=""
          >
            {t.viewer.close}
          </Button>
          {load.phase === "ready" ? (
            <Button
              variant="primary"
              onClick={download}
              data-agent-document-download=""
            >
              {t.viewer.download}
            </Button>
          ) : null}
        </>
      }
      data-agent-document-viewer=""
    >
      <div className={DOCUMENT_DIALOG_CLASSES}>
        {entry === null ? null : load.phase === "loading" ? (
          <p>{t.viewer.loading}</p>
        ) : load.phase === "failed" ? (
          <>
            <ErrorNotice>{t.viewer.failed}</ErrorNotice>
            <div>
              <ActionLink
                onClick={() => {
                  setRead(null);
                  setAttempt((count) => count + 1);
                }}
              >
                {t.viewer.retry}
              </ActionLink>
            </div>
          </>
        ) : (
          <>
            {/* the bytes read from the API, as a blob address (the CSP allows `blob:`) */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={load.src}
              alt={t.viewer.alt(entry.title)}
              className={DOCUMENT_LARGE_CLASSES}
              data-agent-document-image=""
            />
            <p className={DOCUMENT_LINE_CLASSES}>{t.viewer.readNotice}</p>
          </>
        )}
      </div>
    </Dialog>
  );
}
