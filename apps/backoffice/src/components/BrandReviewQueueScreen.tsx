"use client";

// Queue 1, "Profils marque à valider" (docs/mvp/06 RG63, RG64; 17b §2.2, §2.4 l. 516; jalons/l2c/
// file.md A10; L2C-16; E16.1, proto-bo-listes `file`): the columns of the queue on the template of the lists,
// as the mockup draws them — the brand with its alerts beside it, the deadline in a duration, the origin with the
// fields changed, the country, the completeness, the responsible and the lock. The registered name of the internal
// block (EC-L2C-3, L2E-23) stands beside the brand when it is served, and the foot says when it is not asked; the list
// carries no coordinate and no contact person (D45, D46). An entry opens the decision screen (L2C-17), which takes it
// in charge; the link here is a plain link, the claim is the opening's, journaled by apps/api.
import {
  REVIEW_ENTRY_KINDS,
  type QueueEntryRow,
} from "@influx/contracts/backoffice-queues";
import { messages } from "@/messages/fr";
import { readQueueCounters, searchBrandReviewEntries } from "./backoffice-api";
import {
  DueText,
  LockText,
  NameCell,
  OriginText,
  OwnerText,
} from "./QueueCells";
import { QueueTemplate, type QueueColumn } from "./QueueTemplate";
import { linkLabel, rowNotes, type OwnFilter } from "./queue-view-model";
import { countryName, countryOptions } from "./view-model";

const t = messages.queueList;

/** Filters of the queue, after the common ones (17b §1.7 l. 516: country, first submission or change). */
const OWN_FILTERS: readonly OwnFilter[] = [
  {
    key: "kind",
    label: t.kind,
    emptyLabel: t.allFeminine,
    options: REVIEW_ENTRY_KINDS.map((value) => ({
      value,
      label: t.kinds[value],
    })),
  },
  {
    key: "country",
    label: t.country,
    options: countryOptions().map((country) => ({
      value: country.code,
      label: country.name,
    })),
  },
];

const COLUMNS: readonly QueueColumn<QueueEntryRow>[] = [
  {
    key: "brand",
    header: t.columns.brand,
    cell: (row, asOf) => (
      <NameCell
        name={row.brandName}
        sub={row.legalName}
        notes={rowNotes(
          row,
          asOf,
          row.alerts.map((code) => t.alertsShort[code]),
        )}
      />
    ),
  },
  {
    key: "due",
    header: t.columns.due,
    sorted: true,
    cell: (row, asOf) => <DueText row={row} asOf={asOf} />,
  },
  {
    key: "origin",
    header: t.columns.kind,
    cell: (row) => (
      <OriginText
        revision={t.kinds.revision}
        submission={t.kinds.submission}
        fields={
          row.kind === "revision"
            ? row.modifiedFields.map((field) => t.fields[field])
            : null
        }
      />
    ),
  },
  {
    key: "country",
    header: t.columns.country,
    cell: (row) => countryName(row.countryCode),
  },
  {
    key: "completeness",
    header: t.columns.completeness,
    numeric: true,
    cell: (row) => (
      <span className="tabular-nums">
        {t.completeness(row.completenessPercent)}
      </span>
    ),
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

export function BrandReviewQueueScreen() {
  return (
    <QueueTemplate
      title={messages.queue.profiles_advertiser}
      lead={t.lead}
      queueCode="profiles_advertiser"
      tableLabel={t.tableLabel}
      ownFilters={OWN_FILTERS}
      columns={COLUMNS}
      newcomers="submissions"
      footNotes={(rows) => [
        ...(rows.some((row) => row.legalName !== null)
          ? []
          : [t.footLegalNameUnset]),
        ...(rows.some((row) => row.kind === "submission")
          ? [t.footWholeProfile]
          : []),
      ]}
      entryOf={(row) => ({
        href: `/files/profils-marque/${row.id}`,
        label: linkLabel(
          t.openEntryOf(row.brandName),
          row.alerts.map((code) => t.alertsShort[code]),
        ),
      })}
      loadEntries={searchBrandReviewEntries}
      loadCounters={readQueueCounters}
    />
  );
}
