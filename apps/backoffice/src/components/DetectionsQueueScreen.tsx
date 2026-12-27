"use client";

// The list of the detections to classify (docs/mvp/12 RG47, RG50; 15 RG64, AL9; 17b §3.4.b; jalons/l4h/modele.md §3, §8;
// L4H-10): the coordinates the server found when a message was sent, the ones sent despite the warning first, each
// with its type, its position and the warning its author had; never a copy of the text they cover (C(26)), never the
// person who wrote it nor who reads it. The three issues of RG50 are on the line; the last one of a message closes
// its AL9. The message itself is read in the thread, under which the same lines stand. It only draws: apps/api says
// which messages the session reads, the database refuses the rest.
import Link from "next/link";
import { useState } from "react";
import { messages } from "@/messages/fr";
import { ReviewButtons } from "./ContactDetections";
import {
  DETECTION_MESSAGES_MAX,
  alertClosedWords,
  despiteCountOf,
  detectionLine,
  outcomeWords,
  positionWords,
  typeWords,
  warningWords,
} from "./contact-detections-view";
import { ErrorNotice } from "./ErrorNotice";
import { SUMMARY_CLASSES, SUMMARY_FIGURE_CLASSES } from "./queue-classes";
import { Button } from "./ui/Button";
import { DenseTable } from "./ui/DenseTable";
import { EmptyState } from "./ui/EmptyState";
import { InboxIcon } from "./ui/icons";
import { Notice } from "./ui/Notice";
import { PageHeader } from "./ui/PageHeader";
import { useDetectionsQueue } from "./use-detections-queue";
import { formatDateTime } from "./view-model";

const t = messages.detectionsQueue;

const COLUMNS = [
  { id: "thread", label: t.columns.thread },
  { id: "type", label: t.columns.type },
  { id: "position", label: t.columns.position },
  { id: "warning", label: t.columns.warning },
  { id: "detectedAt", label: t.columns.detectedAt },
  { id: "classify", label: t.columns.classify },
];

export function DetectionsQueueScreen() {
  const { queue, reload, classified } = useDetectionsQueue();
  const [done, setDone] = useState<string | null>(null);

  return (
    <>
      <PageHeader
        title={messages.nav.detectionsQueue}
        lead={t.lead}
        meta={
          queue.phase === "ready" ? (
            <p className={SUMMARY_CLASSES}>
              <b className={SUMMARY_FIGURE_CLASSES}>
                {t.summary(queue.rows.length, despiteCountOf(queue.rows))}
              </b>
            </p>
          ) : undefined
        }
      />
      {done === null ? null : (
        <Notice tone="success" className="mb-3">
          {done}
        </Notice>
      )}
      {queue.phase === "loading" ? (
        <>
          <p role="status" className="sr-only">
            {t.loading}
          </p>
          <DenseTable
            caption={t.loading}
            state="loading"
            columns={COLUMNS}
            rows={[]}
          />
        </>
      ) : queue.phase === "failed" ? (
        <div className="flex flex-col gap-3">
          <ErrorNotice>
            {queue.limited ? messages.contactDetections.rateLimited : t.failed}
          </ErrorNotice>
          <div>
            <Button variant="secondary" onClick={reload}>
              {messages.common.retry}
            </Button>
          </div>
        </div>
      ) : (
        <section
          aria-label={t.tableLabel}
          className="flex min-w-0 flex-col gap-3"
        >
          {queue.unreadable === 0 ? null : (
            <Notice tone="warning">{t.partial(queue.unreadable)}</Notice>
          )}
          {queue.rows.length === 0 ? (
            <EmptyState
              kind="empty"
              icon={InboxIcon}
              title={t.empty}
              body={t.emptyHint}
            />
          ) : (
            <DenseTable
              caption={t.tableLabel}
              landmark={false}
              state="ready"
              columns={COLUMNS}
              rows={queue.rows.map((row) => ({
                id: row.id,
                tone: row.sentDespiteWarning ? "warning" : undefined,
                attributes: { "data-detection-row": row.type },
                cells: [
                  row.thread === null ? (
                    <span key="thread" className="text-text-secondary">
                      {t.noThread}
                    </span>
                  ) : (
                    <Link
                      key="thread"
                      href={row.thread.href}
                      data-detection-thread=""
                      aria-label={
                        row.thread.reference === null
                          ? undefined
                          : t.openThreadOf(row.thread.reference)
                      }
                      className="text-sm font-semibold text-text-primary underline"
                    >
                      {row.thread.reference ?? t.openThread}
                    </Link>
                  ),
                  typeWords(row.type),
                  positionWords(row),
                  warningWords(row),
                  <span key="at" className="tabular-nums">
                    {formatDateTime(row.detectedAt)}
                  </span>,
                  <ReviewButtons
                    key="classify"
                    detection={row}
                    onDone={(outcome, response) => {
                      classified(row.id);
                      setDone(
                        [
                          `${detectionLine(row)} : ${t.classified(outcomeWords(outcome))}`,
                          alertClosedWords(response.alertClosedReason),
                        ]
                          .filter((part) => part !== null)
                          .join(" "),
                      );
                    }}
                  />,
                ],
              }))}
            />
          )}
          {queue.capped ? (
            <p className="text-xs text-text-secondary">
              {t.capped(DETECTION_MESSAGES_MAX)}
            </p>
          ) : null}
        </section>
      )}
    </>
  );
}
