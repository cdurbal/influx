"use client";

// Queue 5, « Contestations de badge », as a list (docs/mvp/08 RG77, CA52, CA53; 15 RG27 C1 to C8, RG29; 17b
// §2.7; jalons/l2f, commit 19; E16.1, jalons/ruj/modele-po.md §2): the alias of the creator, the deadline, what is
// contested (a refusal or a withdrawal), the level, the network, the country, the reason of the member, the date
// and the age. The list carries no handle, no text of the creator and no figure; the decision screen holds them,
// and the opening that serves them takes the contest in charge and is journaled by apps/api. The link here is a
// plain link; the entries past their deadline stand first, in red and in words, in the one table.
import type {
  DisputeEntriesSearchBody,
  DisputeEntryRow,
} from "@influx/contracts/verification";
import { messages } from "@/messages/fr";
import { readQueueCounters, searchDisputeEntries } from "./backoffice-api";
import {
  ageWords,
  disputeName,
  disputeOwnFilters,
  disputeReasonWords,
  disputeSortOf,
  disputeSortWords,
  sortedColumnOf,
} from "./claimed-queue-view";
import { DueText, LockText, NameCell, OwnerText, WrapText } from "./QueueCells";
import { QueueTemplate, type QueueColumn } from "./QueueTemplate";
import { rowNotes, type QueueFilters } from "./queue-view-model";
import { levelWords, networkWords } from "./verification-queue-view";
import { countryName, formatDateTime } from "./view-model";

const t = messages.disputeQueue;

type Row = DisputeEntryRow;

/** The address of the screen of one contest. */
const ENTRY_ADDRESS = "/files/contestations";

function columnsOf(filters: QueueFilters): readonly QueueColumn<Row>[] {
  const sorted = sortedColumnOf(disputeSortOf(filters), "submitted");
  const column = (
    key: string,
    header: string,
    cell: QueueColumn<Row>["cell"],
  ): QueueColumn<Row> => ({
    key,
    header,
    cell,
    ...(sorted === key ? { sorted: true } : {}),
  });
  return [
    column("creator", t.columns.creator, (row, asOf) => (
      <NameCell name={disputeName(row)} notes={rowNotes(row, asOf, [])} />
    )),
    column("due", t.columns.due, (row, asOf) => (
      <DueText row={row} asOf={asOf} />
    )),
    column("kind", t.columns.kind, (row) => t.kinds[row.kind]),
    column("level", t.columns.level, (row) => levelWords(row.level)),
    column("network", t.columns.network, (row) =>
      networkWords(row.networkCode),
    ),
    column("country", t.columns.country, (row) => countryName(row.countryCode)),
    column("reason", t.columns.reason, (row) => (
      <WrapText>{disputeReasonWords(row.reasonCode)}</WrapText>
    )),
    column("submitted", t.columns.submitted, (row) => (
      <span className="tabular-nums">{formatDateTime(row.submittedAt)}</span>
    )),
    column("age", t.columns.age, (row, asOf) => (
      <span className="tabular-nums">{ageWords(row.submittedAt, asOf)}</span>
    )),
    column("owner", t.columns.owner, (row) => <OwnerText owner={row.owner} />),
    column("holder", t.columns.holder, (row) => <LockText row={row} />),
  ];
}

const FILTERS = disputeOwnFilters();

export function DisputeQueueScreen() {
  return (
    <QueueTemplate<Row, DisputeEntriesSearchBody>
      title={messages.queue.verification_disputes}
      lead={t.lead}
      queueCode="verification_disputes"
      tableLabel={t.tableLabel}
      ownFilters={FILTERS}
      columns={columnsOf}
      entryOf={(row) => ({
        href: `${ENTRY_ADDRESS}/${row.id}`,
        label: t.openEntryOf(disputeName(row)),
      })}
      loadEntries={searchDisputeEntries}
      loadCounters={readQueueCounters}
      sortWords={disputeSortWords}
      withAlertFilter={false}
    />
  );
}
