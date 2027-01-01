"use client";

// The event alerts (docs/mvp/15 RG64, RG69, RG70; 12 RG87; jalons/l4h/modele.md §4, §8; L4H-10): AL9 (a contact detected in
// a message), AL11 (a report), AL75 (a block laid in a thread) and AL36 (a break of the audit chain), the ones the
// session receives, the newest first. An alert names its subject by an identifier, never by a content of a message
// (RG70). AL75 and AL36 are closed here with a typed reason (`traitée`, `sans suite`, `faux positif`, `doublon`,
// `autre`, the comment required for `autre`), by a person, journaled; AL9 and AL11 close by the classification of the
// detections or the decision of the report, and lead to those screens. Nothing here goes to Brevo nor Apollo. It only
// draws: apps/api says which alerts the session receives, the database refuses the rest.
import type {
  AlertClosureReasonCode,
  EventAlertRow,
} from "@influx/contracts/backoffice-safety";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { messages } from "@/messages/fr";
import { closeEventAlert, readEventAlerts } from "./backoffice-api";
import {
  ALERT_COMMENT_MAX,
  CLOSURE_OPTIONS,
  alertByDecisionWords,
  alertDecisionLink,
  alertRecordLink,
  alertSubjectOf,
  alertTitle,
  closureCheck,
  closureFailureWords,
  closureReasonWords,
  type ClosureProblem,
} from "./contact-detections-view";
import { ErrorNotice } from "./ErrorNotice";
import { ReasonPickerForm } from "./ReasonPickerForm";
import { Button } from "./ui/Button";
import { DenseTable } from "./ui/DenseTable";
import { EmptyState } from "./ui/EmptyState";
import { InboxIcon } from "./ui/icons";
import { InnerPanel } from "./ui/InnerPanel";
import { Notice } from "./ui/Notice";
import { PageHeader } from "./ui/PageHeader";
import { formatDateTime } from "./view-model";

const t = messages.eventAlertsScreen;

const COLUMNS = [
  { id: "alert", label: t.columns.alert },
  { id: "subject", label: t.columns.subject },
  { id: "openedAt", label: t.columns.openedAt },
  { id: "closing", label: t.columns.closing },
];

type Load =
  | { phase: "loading" }
  | { phase: "failed" }
  | { phase: "ready"; items: readonly EventAlertRow[] };

/** The panel that closes one alert: the reason in radio buttons, the comment, the confirmation. */
function ClosePanel({
  alert,
  onClosed,
  onCancel,
}: {
  alert: EventAlertRow;
  onClosed: (reason: AlertClosureReasonCode) => void;
  onCancel: () => void;
}) {
  const router = useRouter();
  const [reason, setReason] = useState<AlertClosureReasonCode | null>(null);
  const [comment, setComment] = useState("");
  const [problem, setProblem] = useState<ClosureProblem | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    const checked = closureCheck(reason, comment);
    if (!checked.ok) {
      setProblem(checked.problem);
      return;
    }
    setProblem(null);
    setFailure(null);
    setBusy(true);
    const result = await closeEventAlert(alert.id, checked.body);
    setBusy(false);
    if (result.kind === "unauthenticated") {
      router.replace("/");
    } else if (result.kind === "ok") {
      onClosed(result.data.reasonCode);
    } else {
      setFailure(closureFailureWords(result));
    }
  }

  return (
    <InnerPanel>
      <ReasonPickerForm
        words={{
          form: t.closeOf(alert.alertCode),
          legend: t.panel.legend,
          invite: null,
          messageTo: "",
          confirm: t.panel.confirm,
          cancel: t.panel.cancel,
          busy: t.panel.busy,
        }}
        title={t.closeOf(alert.alertCode)}
        options={CLOSURE_OPTIONS}
        value={reason}
        onPick={(code) =>
          setReason(
            (CLOSURE_OPTIONS.find((option) => option.code === code)?.code as
              AlertClosureReasonCode | undefined) ?? null,
          )
        }
        preview={null}
        own={{
          label: t.panel.commentLabel(ALERT_COMMENT_MAX),
          help: t.panel.commentHelp,
          value: comment,
          max: ALERT_COMMENT_MAX,
          count: null,
          onChange: setComment,
        }}
        problem={
          failure !== null
            ? { field: null, text: failure }
            : problem === null
              ? null
              : {
                  field:
                    problem.field === "comment" ? "memberMessage" : "reason",
                  text: problem.text,
                }
        }
        busy={busy}
        onConfirm={() => void confirm()}
        onCancel={onCancel}
      />
    </InnerPanel>
  );
}

export function EventAlertsScreen() {
  const router = useRouter();
  const [load, setLoad] = useState<Load>({ phase: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [opened, setOpened] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void readEventAlerts().then((result) => {
      if (!live) {
        return;
      }
      if (result.kind === "unauthenticated") {
        router.replace("/");
      } else {
        setLoad(
          result.kind === "ok"
            ? { phase: "ready", items: result.data.items }
            : { phase: "failed" },
        );
      }
    });
    return () => {
      live = false;
    };
  }, [attempt, router]);

  const reload = useCallback(() => {
    setLoad({ phase: "loading" });
    setAttempt((count) => count + 1);
  }, []);

  function closed(alert: EventAlertRow, reason: AlertClosureReasonCode) {
    setOpened(null);
    setDone(t.closedNotice(alert.alertCode, closureReasonWords(reason)));
    setLoad((current) =>
      current.phase === "ready"
        ? {
            phase: "ready",
            items: current.items.filter((row) => row.id !== alert.id),
          }
        : current,
    );
  }

  return (
    <>
      <PageHeader title={messages.nav.eventAlerts} lead={t.lead} />
      {done === null ? null : (
        <Notice tone="success" className="mb-3">
          {done}
        </Notice>
      )}
      {load.phase === "loading" ? (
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
      ) : load.phase === "failed" ? (
        <div className="flex flex-col gap-3">
          <ErrorNotice>{t.failed}</ErrorNotice>
          <div>
            <Button variant="secondary" onClick={reload}>
              {messages.common.retry}
            </Button>
          </div>
        </div>
      ) : load.items.length === 0 ? (
        <EmptyState kind="empty" icon={InboxIcon} title={t.empty} />
      ) : (
        <DenseTable
          caption={t.tableLabel}
          state="ready"
          columns={COLUMNS}
          rows={load.items.map((alert) => {
            const link = alertDecisionLink(alert);
            const subject = alertSubjectOf(alert);
            const record = alertRecordLink(alert);
            const heading = `${alert.alertCode} · ${alertTitle(alert.alertCode)}`;
            return {
              id: alert.id,
              attributes: { "data-event-alert": alert.alertCode },
              cells: [
                <span key="alert" className="flex flex-col gap-1">
                  <span className="font-semibold text-text-primary">
                    {heading}
                  </span>
                  {alert.acknowledgedAt === null ? null : (
                    <span className="text-xs text-text-secondary">
                      {t.acknowledged(formatDateTime(alert.acknowledgedAt))}
                    </span>
                  )}
                </span>,
                subject.href === null ? (
                  <span key="subject" data-alert-subject="">
                    {subject.text}
                    {record === null ? null : (
                      <Link
                        href={record.href}
                        className="block text-sm font-semibold text-text-primary underline"
                      >
                        {record.label}
                      </Link>
                    )}
                  </span>
                ) : (
                  <Link
                    key="subject"
                    href={subject.href}
                    data-alert-subject=""
                    aria-label={t.openSubject(subject.text)}
                    className="text-sm font-semibold text-text-primary underline"
                  >
                    {subject.text}
                  </Link>
                ),
                <span key="at" className="tabular-nums">
                  {formatDateTime(alert.openedAt)}
                </span>,
                alert.closedByDecisionOnly ? (
                  <span key="by" className="flex flex-col gap-1">
                    <span className="text-xs text-text-secondary">
                      {alertByDecisionWords(alert.alertCode)}
                    </span>
                    {link === null ? null : (
                      <Link
                        href={link.href}
                        className="text-sm font-semibold text-text-primary underline"
                      >
                        {link.label}
                      </Link>
                    )}
                  </span>
                ) : (
                  <Button
                    key="close"
                    variant="secondary"
                    size="sm"
                    aria-expanded={opened === alert.id}
                    onClick={() =>
                      setOpened(opened === alert.id ? null : alert.id)
                    }
                  >
                    {t.close}
                    <span className="sr-only"> {alert.alertCode}</span>
                  </Button>
                ),
              ],
              note:
                opened === alert.id ? (
                  <ClosePanel
                    alert={alert}
                    onClosed={(reason) => closed(alert, reason)}
                    onCancel={() => setOpened(null)}
                  />
                ) : undefined,
            };
          })}
        />
      )}
    </>
  );
}
