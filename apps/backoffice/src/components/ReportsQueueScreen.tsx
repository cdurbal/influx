"use client";

// Queue 10, « signalements » (docs/mvp/12 RG79 to RG85, RG140; 15 file 10, RG26 to RG28, RG33, RG34, C5; 17b §2.7, §2.8;
// jalons/l4h/modele.md §5, §8; L4H-09): the columns of the queue on the template of the lists. The list shows the
// reference of the thread, the deadline in clear, the reason, the SIDE of the reporter, the date, what is reported
// and the lock: never the comment of the reporter (the screen of the report serves it to the holder), never an
// account, an e-mail nor a phone (D46), never the author of a message of an agent (03 C(27)). The door serves at
// most 200 reports, the oldest deadline first, and no cursor: the filters of the address are applied here to what it
// served, and the counters ride on the same answer. The queue has no commercial responsible and no alert to
// filter by. An entry opens the screen of the report, which takes it in charge; the link here is a plain link.
import { messages } from "@/messages/fr";
import { readReports } from "./backoffice-api";
import { DueText, LockText, NameCell } from "./QueueCells";
import {
  QueueTemplate,
  type QueueColumn,
  type QueuePage,
} from "./QueueTemplate";
import { rowNotes } from "./queue-view-model";
import {
  entryLabelOf,
  figuresOf,
  filterReports,
  listRowOf,
  REASON_OPTIONS,
  reasonWords,
  referenceWords,
  REPORTS_LIST,
  SIDE_OPTIONS,
  sideWords,
  targetWords,
  type ReportListRow,
  type ReportsListBody,
} from "./reports-view";
import { formatDate } from "./view-model";

const t = messages.reportsQueue;

const COLUMNS: readonly QueueColumn<ReportListRow>[] = [
  {
    key: "reference",
    header: t.columns.reference,
    cell: (row, asOf) => (
      <NameCell name={referenceWords(row)} notes={rowNotes(row, asOf, [])} />
    ),
  },
  {
    key: "due",
    header: t.columns.due,
    sorted: true,
    cell: (row, asOf) => <DueText row={row} asOf={asOf} />,
  },
  {
    key: "reason",
    header: t.columns.reason,
    cell: (row) => reasonWords(row.reasonCode),
  },
  {
    key: "side",
    header: t.columns.side,
    cell: (row) => sideWords(row.reporterSide),
  },
  {
    key: "createdAt",
    header: t.columns.createdAt,
    cell: (row) => formatDate(row.createdAt),
  },
  {
    key: "target",
    header: t.columns.target,
    cell: (row) => targetWords(row),
  },
  {
    key: "holder",
    header: t.columns.holder,
    cell: (row) => <LockText row={row} />,
  },
];

const OWN_FILTERS = [
  { key: "reason", label: t.filters.reason, options: REASON_OPTIONS },
  { key: "side", label: t.filters.side, options: SIDE_OPTIONS },
] as const;

/** One page: everything the door served, the filters of the address applied, no cursor. */
async function loadPage(body: ReportsListBody) {
  const result = await readReports();
  if (result.kind !== "ok") {
    return result;
  }
  const page: QueuePage<ReportListRow> = {
    asOf: result.data.asOf,
    items: filterReports(result.data.items, body).map(listRowOf),
    nextCursor: null,
    counters: figuresOf(result.data.counters),
  };
  return { kind: "ok" as const, data: page };
}

export function ReportsQueueScreen() {
  return (
    <QueueTemplate<ReportListRow, ReportsListBody>
      title={messages.nav.reportsQueue}
      lead={t.lead}
      tableLabel={t.tableLabel}
      ownFilters={OWN_FILTERS}
      columns={COLUMNS}
      withAlertFilter={false}
      withOwnerFilter={false}
      sortWords={() => t.sortWords}
      entryOf={(row) => ({
        href: `${REPORTS_LIST}/${row.id}`,
        label: entryLabelOf(row),
      })}
      loadEntries={loadPage}
    />
  );
}
