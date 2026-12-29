"use client";

// Queue 8, « mises en relation » (docs/mvp/11 RG88; 13 RG27 to RG37, RG50, RG107; 15 RG28, RG33, RG34; 17b §2.2, §2.3;
// archives/jalons/l4c/modele.md §1, §4, §5; L4C-04): the columns of the queue on the template of the lists. A line says the
// trading name of the brand, the origin, the alias of the creator, the campaign, the deadline in words (the entries
// past it first, in red and written, as the server orders them) and the lock; never a registered name, a pseudonym,
// an amount, a checkbox nor an action of mass (RG50). An entry opens the screen of decision, which takes it in charge:
// the link is plain, the claim is the opening's. The counters ride on the page; the alerts A1 to A3 stand over the
// filters and the dashboard of the queue under the table and its foot. The queue has no responsible commercial nor alert to filter by:
// the search of the base offers none (modele §1).
import type { RelayResult } from "@influx/web-platform/relay-client";
import { useCallback, useState } from "react";
import { useWindowSize } from "@/lib/small-window";
import { messages } from "@/messages/fr";
import {
  readIntroductionCounters,
  searchIntroductionEntries,
} from "./backoffice-api";
import {
  alertLinesOf,
  brandWords,
  campaignWords,
  creatorWords,
  figuresOf,
  INTRODUCTION_LIST,
  listRowOf,
  ORIGIN_FILTER,
  originWords,
  referenceWords,
  searchOf,
  type IntroductionListRow,
} from "./introduction-queue-view";
import { IntroductionMeasures } from "./IntroductionMeasures";
import { IntroductionPhoneList } from "./IntroductionPhoneList";
import { DueText, LockText, NameCell, QueueNote } from "./QueueCells";
import {
  QueueTemplate,
  type QueueColumn,
  type QueuePage,
} from "./QueueTemplate";

const t = messages.introductionQueue;

const COLUMNS: readonly QueueColumn<IntroductionListRow>[] = [
  {
    key: "brand",
    header: t.columns.brand,
    cell: (row) => (
      <NameCell name={brandWords(row)} sub={referenceWords(row)} notes={[]} />
    ),
  },
  {
    key: "due",
    header: t.columns.due,
    sorted: true,
    cell: (row, asOf) =>
      row.hasDeadline ? <DueText row={row} asOf={asOf} /> : t.noDeadline,
  },
  {
    key: "origin",
    header: t.columns.origin,
    cell: (row) => originWords(row.origin),
  },
  { key: "creator", header: t.columns.creator, cell: creatorWords },
  { key: "campaign", header: t.columns.campaign, cell: campaignWords },
  {
    key: "holder",
    header: t.columns.holder,
    cell: (row) => <LockText row={row} />,
  },
];

/** Under the thresholds (D58) the queue is a list of rows, not a table: the same entries, one list, no filter. */
export function IntroductionQueueScreen() {
  return useWindowSize() === "small" ? (
    <IntroductionPhoneList />
  ) : (
    <IntroductionWorkstationQueue />
  );
}

function IntroductionWorkstationQueue() {
  const [alerts, setAlerts] = useState<readonly string[]>([]);

  /** One page and the counters, read together; a counters failure leaves the table, never the page, in error. */
  const loadEntries = useCallback(
    async (
      body: Record<string, unknown>,
    ): Promise<RelayResult<QueuePage<IntroductionListRow>>> => {
      const [page, counters] = await Promise.all([
        searchIntroductionEntries(searchOf(body)),
        readIntroductionCounters(),
      ]);
      if (counters.kind === "ok") {
        setAlerts(alertLinesOf(counters.data.alerts));
      }
      return page.kind === "ok"
        ? {
            kind: "ok" as const,
            data: {
              ...page.data,
              items: page.data.items.map(listRowOf),
              counters:
                counters.kind === "ok" ? figuresOf(counters.data) : null,
            },
          }
        : page;
    },
    [],
  );

  return (
    <QueueTemplate<IntroductionListRow, Record<string, unknown>>
      title={messages.queue.introductions}
      lead={t.lead}
      tableLabel={t.tableLabel}
      ownFilters={[ORIGIN_FILTER]}
      columns={COLUMNS}
      withAlertFilter={false}
      withOwnerFilter={false}
      sortWords={() => t.sortWords}
      entryOf={(row) => ({
        href: `${INTRODUCTION_LIST}/${row.id}`,
        label: t.openEntryOf(brandWords(row), row.reference),
      })}
      loadEntries={loadEntries}
      aside={
        alerts.length === 0 ? null : (
          <ul aria-label={t.alertsLabel} className="flex flex-col gap-1">
            {alerts.map((words) => (
              <li key={words}>
                <QueueNote words={words} />
              </li>
            ))}
          </ul>
        )
      }
      below={<IntroductionMeasures />}
    />
  );
}
