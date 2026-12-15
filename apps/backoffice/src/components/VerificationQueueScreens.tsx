"use client";

// Queue 4, "vérifications", as two screens, never a mixed one (docs/mvp/08 RG61 to RG66, RG98, CA42 to
// CA44; 17b §3.7; l2e-fiche invariant 10; L2E-21; E16.1, jalons/ruj/modele-po.md §2): the creators' view and the
// brands' view, each its own sub-entry of the rail, its own columns (RG63), its own filters and sorts (RG62), on the
// template of the lists, one table whose entries past their deadline come first, in red and in words. The list
// carries no handle, no figure, no code, no coordinate: the dossier is the opening's, which takes the request in
// charge and is journaled by apps/api. The link here is a plain link.
import type {
  VerificationQueueEntryRow,
  VerificationEntriesSearchBody,
  VerificationQueueView,
} from "@influx/contracts/verification";
import { messages } from "@/messages/fr";
import {
  readQueueCounters,
  searchVerificationBrands,
  searchVerificationCreators,
} from "./backoffice-api";
import { DueText, LockText, NameCell, OwnerText } from "./QueueCells";
import { QueueTemplate, type QueueColumn } from "./QueueTemplate";
import { linkLabel, rowNotes, type QueueFilters } from "./queue-view-model";
import { openedByWords } from "./verification-opening-view";
import {
  ageWords,
  levelWords,
  networkWords,
  sortedColumnOf,
  sortOf,
  sortWords,
  VERIFICATION_VIEW_ADDRESS,
  verificationName,
  verificationNotes,
  verificationOwnFilters,
} from "./verification-queue-view";
import { countryName, formatDateTime } from "./view-model";

const t = messages.verificationQueue;

type Row = VerificationQueueEntryRow;

/** The columns of 08 RG63 on the model of the mockup: the name first, the deadline second, then what is asked and by whom. */
function columnsOf(
  view: VerificationQueueView,
  filters: QueueFilters,
): readonly QueueColumn<Row>[] {
  const sorted = sortedColumnOf(sortOf(filters, view));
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
    view === "creators"
      ? column("creator", t.columns.creator, (row, asOf) => (
          <NameCell
            name={verificationName(row, view)}
            notes={rowNotes(row, asOf, verificationNotes(row))}
          />
        ))
      : column("brand", t.columns.brand, (row, asOf) => (
          <NameCell
            name={verificationName(row, view)}
            notes={rowNotes(row, asOf, verificationNotes(row))}
          />
        )),
    column("due", t.columns.due, (row, asOf) => (
      <DueText row={row} asOf={asOf} />
    )),
    ...(view === "creators"
      ? [
          column("level", t.columns.level, (row) => levelWords(row.level)),
          column("network", t.columns.network, (row) =>
            networkWords(row.networkCode),
          ),
        ]
      : []),
    column("country", t.columns.country, (row) => countryName(row.countryCode)),
    column("submitted", t.columns.submitted, (row) => (
      <span className="tabular-nums">{formatDateTime(row.submittedAt)}</span>
    )),
    column("opened", t.columns.opened, (row) => openedByWords(row)),
    column("age", t.columns.age, (row, asOf) => (
      <span className="tabular-nums">{ageWords(row, asOf)}</span>
    )),
    column("owner", t.columns.owner, (row) => <OwnerText owner={row.owner} />),
    column("holder", t.columns.holder, (row) => <LockText row={row} />),
  ];
}

const CREATORS_FILTERS = verificationOwnFilters("creators");
const BRANDS_FILTERS = verificationOwnFilters("brands");

function VerificationQueueScreen({ view }: { view: VerificationQueueView }) {
  const words = t[view];
  return (
    <QueueTemplate<Row, VerificationEntriesSearchBody>
      title={
        view === "creators"
          ? messages.queue.verification_creators
          : messages.queue.verification_brands
      }
      lead={words.lead}
      queueCode={
        view === "creators" ? "verification_creators" : "verification_brands"
      }
      tableLabel={words.tableLabel}
      ownFilters={view === "creators" ? CREATORS_FILTERS : BRANDS_FILTERS}
      columns={(filters) => columnsOf(view, filters)}
      entryOf={(row) => ({
        href: `${VERIFICATION_VIEW_ADDRESS[view]}/${row.id}`,
        label: linkLabel(
          words.openEntryOf(verificationName(row, view)),
          verificationNotes(row),
        ),
      })}
      loadEntries={
        view === "creators"
          ? searchVerificationCreators
          : searchVerificationBrands
      }
      loadCounters={readQueueCounters}
      sortWords={(filters) => sortWords(filters, view)}
    />
  );
}

export function VerificationCreatorsQueueScreen() {
  return <VerificationQueueScreen view="creators" />;
}

export function VerificationBrandsQueueScreen() {
  return <VerificationQueueScreen view="brands" />;
}
