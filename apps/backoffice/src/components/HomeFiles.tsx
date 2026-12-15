"use client";

// « Files » (E04.1-S30 to S36): one line per file served to the role, its name the one link, stretched
// over the line; then, for the queues whose entries passed the threshold of age (06 RG7), the sentence
// and its link. The threshold lies beyond the deadline: the entries are counted from the first page of
// the overdue ones of each queue that has some ("at least" when capped).
import {
  BRAND_REVIEW_QUEUE,
  IDENTITY_CHANGE_QUEUE,
  QUEUE_PAGE_SIZE_MAX,
  VERIFICATION_BRANDS_QUEUE,
  VERIFICATION_CREATORS_QUEUE,
  VERIFICATION_DISPUTES_QUEUE,
  type QueueCode,
  type QueueOverviewResponse,
} from "@influx/contracts/backoffice-queues";
import Link from "next/link";
import { useEffect, useState } from "react";
import { messages } from "@/messages/fr";
import {
  readBrandReviewEntries,
  readDisputeEntries,
  readIdentifierChangeEntries,
  readVerificationEntries,
} from "./backoffice-api";
import { ErrorNotice } from "./ErrorNotice";
import {
  ALERT_ICON_CLASSES,
  FLASH_CLASSES,
  ICON_CLASSES,
  INLINE_LINK_CLASSES,
  LATE_CLASSES,
  SECONDARY_CLASSES,
  TERTIARY_CLASSES,
} from "./home-classes";
import { delayLineOf, fileRowsOf, type FileRow } from "./home-view";
import { escalatedCount, QUEUE_ADDRESS } from "./queue-view-model";
import { cn } from "./ui/class-names";
import { DenseTable, type DenseColumn, type DenseRow } from "./ui/DenseTable";
import { CheckIcon, FlagIcon, TriangleAlertIcon } from "./ui/icons";
import { Section } from "./ui/Section";
import type { Flashed } from "./use-queue-overview";

const t = messages.home.files;

const COLUMNS: readonly DenseColumn[] = [
  { id: "queue", label: t.columns.queue },
  { id: "pending", label: t.columns.pending, align: "end" },
  { id: "oldest", label: t.columns.oldest, align: "end" },
  { id: "overdue", label: t.columns.overdue, align: "end" },
  { id: "unclaimed", label: t.columns.unclaimed, align: "end" },
];

/**
 * A number of the table, lit when « Actualiser » changed it. A nil or unserved one is quiet: tertiary,
 * and secondary while lit (RU-11). Past the deadline: red, with its flag.
 */
function Figure({
  value,
  name,
  flashed,
  late = false,
  quiet = value === null,
}: {
  value: number | null;
  name: string;
  flashed: Flashed;
  late?: boolean;
  quiet?: boolean;
}) {
  const changed = flashed.keys.has(name);
  const flagged = late && value !== null && value > 0;
  return (
    <span
      key={flashed.run}
      data-figure={name}
      className={cn(
        flagged && LATE_CLASSES,
        !flagged &&
          quiet &&
          (changed ? "text-text-secondary" : TERTIARY_CLASSES),
        changed && FLASH_CLASSES,
      )}
    >
      {flagged ? (
        <FlagIcon aria-hidden="true" className={ICON_CLASSES} />
      ) : null}
      {value ?? t.none}
    </span>
  );
}

function rowOf(row: FileRow, flashed: Flashed): DenseRow {
  const { section, overdue } = row;
  const name = <span className="font-display font-bold">{row.name}</span>;
  const base = { id: section, href: row.href };
  if (row.pending === 0) {
    return {
      ...base,
      cells: [name],
      merged: (
        <span
          className={cn("inline-flex items-center gap-1", TERTIARY_CLASSES)}
          data-figure={`${section}.pending`}
        >
          <CheckIcon aria-hidden="true" className={ICON_CLASSES} />
          {t.empty}
        </span>
      ),
    };
  }
  return {
    ...base,
    cells: [
      name,
      <Figure
        key="pending"
        value={row.pending}
        name={`${section}.pending`}
        flashed={flashed}
      />,
      row.oldest ?? t.none,
      <Figure
        key="overdue"
        value={overdue}
        name={`${section}.overdue`}
        flashed={flashed}
        late
        quiet={overdue === null || overdue === 0}
      />,
      <Figure
        key="unclaimed"
        value={row.unclaimed}
        name={`${section}.unclaimed`}
        flashed={flashed}
      />,
    ],
  };
}

type Overdue = { queue: QueueCode; page: Parameters<typeof escalatedCount>[0] };

/** The queues whose threshold of age the dashboard says (06 RG7; L2E-21). */
const ESCALATED_QUEUES: readonly string[] = [
  BRAND_REVIEW_QUEUE,
  VERIFICATION_CREATORS_QUEUE,
  VERIFICATION_BRANDS_QUEUE,
  VERIFICATION_DISPUTES_QUEUE,
  IDENTITY_CHANGE_QUEUE,
];

/** The first page of the overdue entries of a queue, or nothing when its answer fails. */
async function overdueOf(queue: QueueCode): Promise<Overdue | null> {
  const query = { overdue: "true", limit: String(QUEUE_PAGE_SIZE_MAX) };
  const result =
    queue === BRAND_REVIEW_QUEUE
      ? await readBrandReviewEntries(query)
      : queue === VERIFICATION_DISPUTES_QUEUE
        ? await readDisputeEntries(query)
        : queue === IDENTITY_CHANGE_QUEUE
          ? await readIdentifierChangeEntries(query)
          : await readVerificationEntries(
              queue === VERIFICATION_CREATORS_QUEUE ? "creators" : "brands",
              query,
            );
  return result.kind === "ok" ? { queue, page: result.data } : null;
}

function useOverdue(overview: QueueOverviewResponse | null): Overdue[] {
  const [overdue, setOverdue] = useState<Overdue[]>([]);
  useEffect(() => {
    if (overview === null) {
      return undefined;
    }
    let active = true;
    const waiting = overview.queues.filter(
      (queue) => queue.overdue > 0 && ESCALATED_QUEUES.includes(queue.queue),
    );
    void Promise.all(
      waiting.map((queue) => overdueOf(queue.queue as QueueCode)),
    ).then((pages) => {
      if (active) {
        setOverdue(pages.filter((page): page is Overdue => page !== null));
      }
    });
    return () => {
      active = false;
    };
  }, [overview]);
  return overdue;
}

function Escalation({ queue, page }: Overdue) {
  const words = messages.queueSummary;
  const escalated = escalatedCount(page);
  if (escalated.count === 0) {
    return null;
  }
  const name = messages.queue[queue];
  return (
    <p className="flex items-start gap-2 text-sm">
      <TriangleAlertIcon aria-hidden="true" className={ALERT_ICON_CLASSES} />
      <span>
        {words.escalatedOf(
          name,
          words.escalated(escalated.count, escalated.atLeast),
        )}{" "}
        <Link
          href={`${QUEUE_ADDRESS[queue]}?overdue=true`}
          aria-label={words.seeEscalatedOf(name)}
          className={INLINE_LINK_CLASSES}
        >
          {words.seeEscalated}
        </Link>
      </span>
    </p>
  );
}

export function HomeFiles({
  overview,
  failed,
  flashed,
}: {
  overview: QueueOverviewResponse | null;
  failed: boolean;
  flashed: Flashed;
}) {
  const overdue = useOverdue(overview);
  const delay = overview === null ? null : delayLineOf(overview.queues);
  return (
    <Section
      variant="bo"
      title={t.title}
      actions={
        delay === null ? undefined : (
          <span className={SECONDARY_CLASSES}>{delay}</span>
        )
      }
    >
      <DenseTable
        caption={t.tableLabel}
        columns={COLUMNS}
        rows={
          overview === null
            ? []
            : fileRowsOf(overview).map((row) => rowOf(row, flashed))
        }
        state={overview !== null ? "ready" : failed ? "error" : "loading"}
        message={<ErrorNotice>{messages.queueSummary.error}</ErrorNotice>}
        LinkComponent={Link}
      />
      {overdue.map((entry) => (
        <Escalation key={entry.queue} {...entry} />
      ))}
    </Section>
  );
}
