"use client";

// Queue 11, « documents à contrôler » (docs/mvp/12 RG65 to RG75; 15 file 11, RG26 to RG28, RG36, C5; 17b §2.7, §2.8;
// jalons/l4i/modele.md §5, §8; L4I-06): the columns of the queue on the template of the lists. The list shows the
// vignette, the label of the document, the reference of the thread (MER-…), the SIDE of the depositor, the deadline
// in clear, the date, « Fil clos » when the thread is closed, and the lock: never the original name of the file nor
// its comment (the screen of the document serves them to the holder), never an account, an e-mail nor a phone (D46).
// The vignette is a mark: the image is read by the holder of the review alone, one logged read at a time (RG75), and
// the list never reads it. The door serves at most 200 documents, the oldest deadline first, and no cursor: the
// filters of the address are applied here to what it served, and the counters ride on the same answer. An entry
// opens the screen of the document, which takes it in charge; the link here is a plain link.
import { messages } from "@/messages/fr";
import { DOCUMENT_ICON_CLASSES } from "./agent-conversations-classes";
import { readDocumentsQueue } from "./backoffice-api";
import {
  DEPOSITOR_OPTIONS,
  depositorWords,
  documentWords,
  DOCUMENTS_LIST,
  entryLabelOf,
  figuresOf,
  filterDocuments,
  listRowOf,
  referenceWords,
  threadStateWords,
  type DocumentListRow,
  type DocumentsListBody,
} from "./documents-view";
import { DueText, LockText, NameCell } from "./QueueCells";
import {
  QueueTemplate,
  type QueueColumn,
  type QueuePage,
} from "./QueueTemplate";
import { rowNotes } from "./queue-view-model";
import { ImagesIcon } from "./ui/icons";
import { formatDate } from "./view-model";

const t = messages.documentsQueue;

const COLUMNS: readonly QueueColumn<DocumentListRow>[] = [
  {
    key: "document",
    header: t.columns.document,
    cell: (row, asOf) => (
      <span className="flex items-center gap-3">
        <span
          role="img"
          aria-label={t.vignette}
          data-document-vignette=""
          className="inline-flex size-(--size-thumb) shrink-0 items-center justify-center rounded-md border-(length:--border-width-thin) border-border-default bg-surface-raised text-text-secondary"
        >
          <ImagesIcon aria-hidden="true" className={DOCUMENT_ICON_CLASSES} />
        </span>
        <NameCell name={documentWords(row)} notes={rowNotes(row, asOf, [])} />
      </span>
    ),
  },
  {
    key: "thread",
    header: t.columns.thread,
    cell: (row) => referenceWords(row),
  },
  {
    key: "depositor",
    header: t.columns.depositor,
    cell: (row) => depositorWords(row.uploaderRole),
  },
  {
    key: "due",
    header: t.columns.due,
    sorted: true,
    cell: (row, asOf) => <DueText row={row} asOf={asOf} />,
  },
  {
    key: "depositedAt",
    header: t.columns.depositedAt,
    cell: (row) => formatDate(row.depositedAt),
  },
  {
    key: "threadState",
    header: t.columns.thread_state,
    cell: (row) => (
      <span data-document-thread-state={row.threadClosed ? "closed" : "open"}>
        {threadStateWords(row)}
      </span>
    ),
  },
  {
    key: "holder",
    header: t.columns.holder,
    cell: (row) => <LockText row={row} />,
  },
];

const OWN_FILTERS = [
  { key: "depositor", label: t.filters.depositor, options: DEPOSITOR_OPTIONS },
] as const;

/** One page: everything the door served, the filters of the address applied, no cursor. */
async function loadPage(body: DocumentsListBody) {
  const result = await readDocumentsQueue();
  if (result.kind !== "ok") {
    return result;
  }
  const page: QueuePage<DocumentListRow> = {
    asOf: result.data.asOf,
    items: filterDocuments(result.data.items, body).map(listRowOf),
    nextCursor: null,
    counters: figuresOf(result.data.counters),
  };
  return { kind: "ok" as const, data: page };
}

export function DocumentsQueueScreen() {
  return (
    <QueueTemplate<DocumentListRow, DocumentsListBody>
      title={messages.nav.documentsQueue}
      lead={t.lead}
      tableLabel={t.tableLabel}
      ownFilters={OWN_FILTERS}
      columns={COLUMNS}
      withAlertFilter={false}
      withOwnerFilter={false}
      sortWords={() => t.sortWords}
      entryOf={(row) => ({
        href: `${DOCUMENTS_LIST}/${row.id}`,
        label: entryLabelOf(row),
      })}
      loadEntries={loadPage}
    />
  );
}
