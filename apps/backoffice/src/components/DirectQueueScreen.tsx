"use client";

// Queue 16, « Messages sans commercial » (docs/mvp/12 RG147 to RG152; 15 file 16; 17b §2; jalons/l4j/modele.md §2, §8;
// L4J-09): the direct exchanges of the members that no commercial owns, the oldest wait first, with the take. A row
// says the ROLE of the member and links to his record, never an e-mail, a phone nor the text of a message (D46); the
// subject is the member's own, in plain text. The take is permanent at the MVP: there is no release gesture here
// (EC-L4J-06-1). It only draws: apps/api says who wins a concurrent take, the database refuses the loser.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { messages } from "@/messages/fr";
import { takeDirectExchange } from "./backoffice-api";
import {
  staleTake,
  takeRefusalOf,
  type DirectQueueLine,
  type DirectQueueSummary,
} from "./direct-queue-view";
import { ErrorNotice } from "./ErrorNotice";
import { SUMMARY_CLASSES, SUMMARY_FIGURE_CLASSES } from "./queue-classes";
import { Button } from "./ui/Button";
import { DenseTable } from "./ui/DenseTable";
import { EmptyState } from "./ui/EmptyState";
import { InboxIcon } from "./ui/icons";
import { PageHeader } from "./ui/PageHeader";
import { useAction } from "./use-action";
import { useDirectQueue } from "./use-direct-queue";

const t = messages.directQueue;

const COLUMNS = [
  { id: "member", label: t.columns.member },
  { id: "subject", label: t.columns.subject },
  { id: "wait", label: t.columns.wait },
  { id: "claim", label: t.columns.claim },
  { id: "state", label: t.columns.state },
  { id: "take", label: t.columns.take, labelHidden: true },
];

function SummaryLine({ summary }: { summary: DirectQueueSummary }) {
  const parts: string[] = [t.summary.pending(summary.pending)];
  if (summary.oldest !== null) {
    parts.push(t.summary.oldest(summary.oldest));
  }
  if (summary.awaitingReply > 0) {
    parts.push(t.summary.awaiting(summary.awaitingReply));
  }
  if (summary.neverClaimed !== null && summary.neverClaimed > 0) {
    parts.push(t.summary.neverClaimed(summary.neverClaimed));
  }
  if (summary.dormant !== null && summary.dormant > 0) {
    parts.push(t.summary.dormant(summary.dormant));
  }
  if (summary.policy !== null) {
    parts.push(summary.policy);
  }
  return (
    <p className={SUMMARY_CLASSES} data-direct-queue-summary="">
      {parts.map((part, index) => (
        <span
          key={part}
          className={index === 0 ? SUMMARY_FIGURE_CLASSES : undefined}
        >
          {part}
        </span>
      ))}
    </p>
  );
}

export function DirectQueueScreen() {
  const router = useRouter();
  const { queue, reload } = useDirectQueue();
  const action = useAction();

  function take(line: DirectQueueLine) {
    void action.run(
      () => takeDirectExchange(line.id),
      () => router.push(line.threadHref),
      (code, issues) => {
        if (staleTake(code, issues)) {
          reload();
        }
        return takeRefusalOf(code, issues);
      },
    );
  }

  return (
    <>
      <PageHeader
        title={messages.nav.directQueue}
        lead={t.lead}
        meta={
          queue.phase === "ready" ? (
            <SummaryLine summary={queue.view.summary} />
          ) : undefined
        }
      />
      {action.error === null ? null : (
        <ErrorNotice className="mb-3">{action.error}</ErrorNotice>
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
          <ErrorNotice>{queue.limited ? t.rateLimited : t.failed}</ErrorNotice>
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
          {queue.view.lines.length === 0 ? (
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
              rows={queue.view.lines.map((line) => ({
                id: line.id,
                tone: line.late ? "overdue" : undefined,
                attributes: { "data-direct-queue-row": line.id },
                cells: [
                  <Link
                    key="member"
                    href={line.accountHref}
                    aria-label={t.memberLink(line.memberWords)}
                    className="text-sm font-semibold text-text-primary underline"
                  >
                    {line.memberWords}
                  </Link>,
                  <span key="subject" data-direct-queue-subject="">
                    {line.subject}
                  </span>,
                  <span key="wait" className="tabular-nums">
                    {line.waitWords}
                  </span>,
                  <span key="claim" className="tabular-nums">
                    {line.claimWords}
                  </span>,
                  <ul key="state" className="flex flex-col gap-1 text-sm">
                    {line.stateWords.map((words) => (
                      <li key={words}>{words}</li>
                    ))}
                  </ul>,
                  <Button
                    key="take"
                    variant="primary"
                    busy={action.busy}
                    aria-label={t.take.buttonOf(line.subject)}
                    data-direct-take=""
                    onClick={() => take(line)}
                  >
                    {t.take.button}
                  </Button>,
                ],
              }))}
            />
          )}
        </section>
      )}
    </>
  );
}
