"use client";

// Queue 2, « Profils créateur à valider » (docs/mvp/07 RG4 to RG10, RG93; 15 RG26 to RG28, RG33; 17b §2.7 line
// 2; jalons/l2g/modele.md §6; L2G-15; E16.1, jalons/ruj/modele-po.md §2): the columns of the queue on the template of
// the lists. The list shows an alias with its alerts beside it, the deadline, the origin with the fields a
// revision changes, the country, the networks declared, the score and the badges in force: no handle, no link, no
// figure, no text (the decision screen holds them). An entry opens the decision screen, which takes it in charge;
// the link here is a plain link, the claim is the opening's, journaled by apps/api. The counters ride on the
// answer of the list (EC-L2G-11-1): the template reads them there.
import type {
  CreatorEntriesSearchBody,
  CreatorEntryRow,
} from "@influx/contracts/creator-queues";
import { messages } from "@/messages/fr";
import { searchCreatorEntries } from "./backoffice-api";
import {
  alertWords,
  badgesWords,
  CREATOR_REVIEW_LIST,
  creatorCountry,
  creatorOwnFilters,
  modifiedFieldWords,
  networksWords,
} from "./creator-queue-view";
import {
  DueText,
  LockText,
  NameCell,
  OriginText,
  OwnerText,
  WrapText,
} from "./QueueCells";
import { QueueTemplate, type QueueColumn } from "./QueueTemplate";
import { linkLabel, rowNotes } from "./queue-view-model";

const t = messages.creatorQueue;

const FILTERS = creatorOwnFilters();

const COLUMNS: readonly QueueColumn<CreatorEntryRow>[] = [
  {
    key: "alias",
    header: t.columns.alias,
    cell: (row, asOf) => (
      <NameCell name={row.alias} notes={rowNotes(row, asOf, alertWords(row))} />
    ),
  },
  {
    key: "due",
    header: t.columns.due,
    sorted: true,
    cell: (row, asOf) => <DueText row={row} asOf={asOf} />,
  },
  {
    key: "kind",
    header: t.columns.kind,
    cell: (row) => (
      <OriginText
        revision={messages.queueList.kinds.revision}
        submission={messages.queueList.kinds.submission}
        fields={modifiedFieldWords(row)}
      />
    ),
  },
  { key: "country", header: t.columns.country, cell: creatorCountry },
  {
    key: "networks",
    header: t.columns.networks,
    cell: (row) => <WrapText>{networksWords(row)}</WrapText>,
  },
  {
    key: "completeness",
    header: t.columns.completeness,
    numeric: true,
    cell: (row) => (
      <span className="tabular-nums">
        {messages.queueList.completeness(row.completenessPercent)}
      </span>
    ),
  },
  {
    key: "badges",
    header: t.columns.badges,
    cell: (row) => <WrapText>{badgesWords(row)}</WrapText>,
  },
  {
    key: "owner",
    header: t.columns.owner,
    cell: (row) => <OwnerText owner={row.owner} />,
  },
  {
    key: "holder",
    header: t.columns.holder,
    cell: (row) => <LockText row={row} />,
  },
];

export function CreatorQueueScreen() {
  return (
    <QueueTemplate<CreatorEntryRow, CreatorEntriesSearchBody>
      title={messages.queue.profiles_creator}
      lead={t.lead}
      tableLabel={t.tableLabel}
      ownFilters={FILTERS}
      columns={COLUMNS}
      footNotes={(rows) =>
        rows.some((row) => row.kind === "submission")
          ? [messages.queueList.footWholeProfile]
          : []
      }
      entryOf={(row) => ({
        href: `${CREATOR_REVIEW_LIST}/${row.id}`,
        label: linkLabel(t.openEntryOf(row.alias), alertWords(row)),
      })}
      loadEntries={searchCreatorEntries}
    />
  );
}
