"use client";

// Queue 3, « Visuels de portfolio à modérer » (docs/mvp/07 RG77 to RG85, RG93; 15 RG26 to RG28, RG33; 17b §2.7
// line 3; jalons/l2g/modele.md §2, §6; L2G-16; E16.1, jalons/ruj/modele-po.md §2): the columns of the queue on the
// template of the lists. The entry IS one visual. The list shows an alias with its alerts beside it, the deadline,
// the kind, the date of the deposit and the number of visuals of the profile: NO thumbnail (D82 (7); the decision
// screen reads the visual, on demand, journaled), no caption, no handle. « Ses visuels » beside the count leads to
// the visuals of that one profile (filter « Profil »). No mass action (Lot 6bis).
// The counters ride on the answer of the list (EC-L2G-11-1): the template reads them there.
import type {
  PortfolioEntriesSearchBody,
  PortfolioEntryRow,
} from "@influx/contracts/creator-queues";
import Link from "next/link";
import { messages } from "@/messages/fr";
import { searchPortfolioEntries } from "./backoffice-api";
import { LINK_CLASSES } from "./bo-classes";
import { alertWords } from "./creator-queue-view";
import {
  depositedWords,
  kindWords,
  PORTFOLIO_REVIEW_LIST,
  portfolioOwnFilters,
  profileFilterHref,
  visualCountWords,
} from "./portfolio-queue-view";
import { DueText, LockText, NameCell, OwnerText } from "./QueueCells";
import { QueueTemplate, type QueueColumn } from "./QueueTemplate";
import { linkLabel, rowNotes } from "./queue-view-model";
import { DENSE_RAISED_CLASSES } from "./ui/dense-table-classes";

const t = messages.portfolioQueue;

const FILTERS = portfolioOwnFilters();

const COLUMNS: readonly QueueColumn<PortfolioEntryRow>[] = [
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
    cell: (row) => kindWords(row.kind),
  },
  {
    key: "deposited",
    header: t.columns.deposited,
    cell: (row) => <span className="tabular-nums">{depositedWords(row)}</span>,
  },
  {
    key: "visualCount",
    header: t.columns.visualCount,
    cell: (row) => (
      <span className="inline-flex items-center gap-3">
        <span className="tabular-nums">{visualCountWords(row)}</span>
        <Link
          href={profileFilterHref(row.accountId)}
          aria-label={t.onlyProfile(row.alias)}
          className={`${DENSE_RAISED_CLASSES} ${LINK_CLASSES}`}
        >
          {t.ownVisuals}
        </Link>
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

export function PortfolioQueueScreen() {
  return (
    <QueueTemplate<PortfolioEntryRow, PortfolioEntriesSearchBody>
      title={messages.queue.portfolio_moderation}
      lead={t.lead}
      tableLabel={t.tableLabel}
      ownFilters={FILTERS}
      columns={COLUMNS}
      entryOf={(row) => ({
        href: `${PORTFOLIO_REVIEW_LIST}/${row.id}`,
        label: linkLabel(t.openEntryOf(row.alias), alertWords(row)),
      })}
      loadEntries={searchPortfolioEntries}
    />
  );
}
