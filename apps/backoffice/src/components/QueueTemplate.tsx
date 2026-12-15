"use client";

// The list template of the queues (docs/mvp/15 RG26 to RG28, RG32 to RG34, RG119, RG121, RG114;
// 17b §2.2, §2.3, §2.8, §4.1; skill backoffice-ops; L2C-16; E16.1 and jalons/ruj/modele-ux.md §3), the same for
// queues 2 to 15: the title, the summary line and the delay in clear, the pills of the filters, the count and the
// sort, a dense table sorted by deadline, its foot, its states (loading, empty, no match, error, refused), the keyboard,
// whose keys the shell lists (`?`). A queue that still draws its state column, a line of note under its rows, its own
// empty sentence or its list of overdue entries apart keeps them until its commit (RUJ-03). The address bar
// carries the filters, the period (two days), the number of the page and its cursor (codes only,
// 15 RG121). Nothing here decides: apps/api says what is overdue, who holds what and which entries
// the caller may see; the queue gives its columns and its calls.
// Pages of at most 50 entries (RG34, never an infinite scroll), next and previous: the filters,
// the period and the cursor travel in the body of a POST that writes nothing (L2C 18c,
// EC-L2C-16-1), not in a query the relay refuses. The server keeps no cursor: the address does.
import {
  QUEUE_PAGE_SIZE_MAX,
  type EntriesSearchBody,
  type QueueCountersResponse,
  type QueueEntryRow,
} from "@influx/contracts/backoffice-queues";
import type { RelayResult } from "@influx/web-platform/relay-client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { messages } from "@/messages/fr";
import { HELP_CLASSES } from "./auth-classes";
import {
  OVERDUE_LIST_CLASSES,
  SECTION_TITLE,
  SMALL_SECONDARY_CLASSES,
  SUCCESS_CLASSES,
} from "./bo-classes";
import { useScreenKeys } from "./BoShortcuts";
import { ErrorNotice } from "./ErrorNotice";
import { ICON_CLASSES, LATE_CLASSES } from "./home-classes";
import {
  FOOT_CLASSES,
  SUMMARY_CLASSES,
  SUMMARY_FIGURE_CLASSES,
} from "./queue-classes";
import { SHORTCUT_KEY_CLASSES } from "./shell-classes";
import { Button } from "./ui/Button";
import type { DenseSurface } from "./ui/dense-table-classes";
import { DenseTable } from "./ui/DenseTable";
import { EmptyState } from "./ui/EmptyState";
import {
  ChevronRightIcon,
  CircleCheckIcon,
  FlagIcon,
  InboxIcon,
  SearchIcon,
} from "./ui/icons";
import { PageHeader } from "./ui/PageHeader";
import { Pager } from "./ui/Pager";
import { QueueFilterBar } from "./QueueFilterBar";
import {
  addressOf,
  countLine,
  durationWords,
  filtersOf,
  FIRST_PAGE,
  minutesBetween,
  pagingOf,
  rowStateOf,
  searchBodyOf,
  shortcutOf,
  splitByDeadline,
  steppedIndex,
  summaryOf,
  type OwnFilter,
  type QueueFigures,
  type QueueFilters,
  type QueuePaging,
} from "./queue-view-model";
import { periodOf } from "./view-model";

const t = messages.queueList;

/** The keys of every list, as the shell's dialog writes them (E16.1-S22). */
const QUEUE_KEYS = {
  rows: [
    [["j", "k"], t.keyRows.move],
    [["Entrée"], t.keyRows.open],
    [["?"], t.keyRows.help],
  ],
} as const;

/** What the template reads of a row, whatever the queue: the rest is the queue's own columns. */
export type QueueRowFacts = Pick<
  QueueEntryRow,
  "id" | "overdue" | "claim" | "slaDueAt" | "escalateAt"
>;

/**
 * A page of a list, whatever the queue. The two creator queues carry their counters on it (L2G-15,
 * EC-L2G-11-1): the others have their own call.
 */
export type QueuePage<Row> = {
  asOf: string;
  items: Row[];
  nextCursor: string | null;
  counters?: QueueFigures | null;
};

export type QueueColumn<Row> = {
  key: string;
  header: string;
  /** The column the list is sorted by (the server's order, 15 C5): its head says so. */
  sorted?: boolean;
  /** A number: to the right, in tabular figures. */
  numeric?: boolean;
  cell: (row: Row, asOf: string) => ReactNode;
};

/**
 * Queue 4 (08 RG66, CA42): the entries past their deadline in a list of their own, above the others,
 * visibly distinct (a heading with its flag, a thick border, a sentence), never drowned in the general
 * list. The split is the page's: the server's order puts the oldest, hence the overdue, first.
 */
export type OverdueSplit = {
  overdueTitle: string;
  overdueNote: string;
  overdueTableLabel: string;
  otherTitle: string;
};

export type QueueTemplateProps<
  Row extends QueueRowFacts,
  Body extends object = EntriesSearchBody,
> = {
  title: string;
  lead: string;
  /** The code of the queue in the counters answer; none for a queue whose list carries its own counters. */
  queueCode?: QueueCountersResponse["queues"][number]["queue"];
  tableLabel: string;
  ownFilters: readonly OwnFilter[];
  /** The columns, or a function of the filters in force (queue 4 marks the column its sort follows). */
  columns:
    | readonly QueueColumn<Row>[]
    | ((filters: QueueFilters) => readonly QueueColumn<Row>[]);
  /**
   * The line under a row, in clear (the alerts of the row): null when it has none. A queue in the gabarit of the
   * mockup puts them in its first cell instead and gives none (E16.1-S13).
   */
  rowNote?: (row: Row) => ReactNode;
  /** The entry of a row: its address and the name that labels its link. */
  entryOf: (row: Row) => { href: string; label: string };
  loadEntries: (body: Body) => Promise<RelayResult<QueuePage<Row>>>;
  /** Absent: the counters are those the list answers with (`counters`). */
  loadCounters?: () => Promise<RelayResult<QueueCountersResponse>>;
  /** The sentence over the table: the count and the sort in force (default: by deadline). */
  resultsLine?: (count: number, filters: QueueFilters) => string;
  /**
   * The empty sentence of a queue that still has its own (15 RG32; queue 4 says "demande"); absent: the empty state
   * of the mockup (E16.1-S21).
   */
  emptyLine?: (counters: QueueFigures | null, asOf: string) => string;
  /** What lands in an empty queue: « soumissions » (queue 1) or « entrées » (E16-Q05). */
  newcomers?: "submissions" | "entries";
  /** The notes that follow « Page n » in the foot, from the rows of the page (E16.1-S19). */
  footNotes?: (rows: readonly Row[]) => readonly string[];
  splitOverdue?: OverdueSplit;
  /** Queues 5 and 6 carry no alert: the filter is neither offered nor sent (default: offered). */
  withAlertFilter?: boolean;
  /** Queue 9 has no commercial responsible to filter by (its search body has no `owner`): not offered, not sent. */
  withOwnerFilter?: boolean;
};

type Load<Value> =
  | { kind: "loading" }
  | { kind: "ok"; data: Value }
  | { kind: "failed"; forbidden: boolean };

/** What an answer of the relay becomes on screen; null: the session ended, the caller leaves. */
function loadOf<Value>(result: RelayResult<Value>): Load<Value> | null {
  if (result.kind === "ok") {
    return { kind: "ok", data: result.data };
  }
  if (result.kind === "unauthenticated") {
    return null;
  }
  return { kind: "failed", forbidden: result.code === "forbidden" };
}

export function QueueTemplate<
  Row extends QueueRowFacts,
  Body extends object = EntriesSearchBody,
>(props: QueueTemplateProps<Row, Body>) {
  const {
    title,
    lead,
    queueCode,
    tableLabel,
    ownFilters,
    rowNote,
    entryOf,
    loadEntries,
    loadCounters,
    resultsLine,
    emptyLine,
    newcomers = "entries",
    footNotes,
    splitOverdue,
    withAlertFilter = true,
    withOwnerFilter = true,
  } = props;
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const filters = useMemo(() => {
    const found = filtersOf((name) => search.get(name), ownFilters);
    return Object.fromEntries(
      Object.entries(found).filter(
        ([key]) =>
          !(key === "alert" && !withAlertFilter) &&
          !(key === "owner" && !withOwnerFilter),
      ),
    );
  }, [search, ownFilters, withAlertFilter, withOwnerFilter]);
  const paging = useMemo(() => pagingOf((name) => search.get(name)), [search]);
  // 05 RG97: a period that ends before it starts is said, never sent.
  const period = useMemo(
    () => periodOf(filters.from, filters.to),
    [filters.from, filters.to],
  );
  const [reload, setReload] = useState(0);
  const countId = useId();
  const loadKey = `${JSON.stringify(filters)}#${paging.cursor ?? ""}#${reload}`;
  // The cursor of each page seen, in memory only: it is what "Page précédente" goes back to.
  // A reload keeps the page (the address holds its cursor) but not the pages before it.
  const [seen, setSeen] = useState<{
    scope: string;
    cursors: Readonly<Record<number, string | null>>;
  }>({ scope: "", cursors: {} });
  const [entries, setEntries] = useState<{
    key: string;
    load: Load<QueuePage<Row>>;
  } | null>(null);
  const [counters, setCounters] = useState<{
    key: string;
    load: Load<QueueCountersResponse>;
  } | null>(null);

  // The caller leaves when the session has ended; the lists stay as they are until the answer.
  useEffect(() => {
    if (period === "invalid") {
      return undefined;
    }
    let active = true;
    const body = searchBodyOf<Body>(
      filters,
      period,
      paging,
      QUEUE_PAGE_SIZE_MAX,
    );
    void loadEntries(body).then((result) => {
      if (!active) {
        return;
      }
      const load = loadOf(result);
      if (load === null) {
        router.replace("/");
        return;
      }
      if (load.kind === "ok") {
        const scope = JSON.stringify(filters);
        const { nextCursor } = load.data;
        setSeen((current) => ({
          scope,
          cursors: {
            ...(current.scope === scope ? current.cursors : {}),
            [paging.page]: paging.cursor,
            ...(nextCursor === null ? {} : { [paging.page + 1]: nextCursor }),
          },
        }));
      }
      setEntries({ key: loadKey, load });
    });
    return () => {
      active = false;
    };
  }, [filters, period, paging, loadKey, loadEntries, router]);

  useEffect(() => {
    if (loadCounters === undefined) {
      return undefined;
    }
    let active = true;
    void loadCounters().then((result) => {
      if (!active) {
        return;
      }
      const load = loadOf(result);
      if (load === null) {
        router.replace("/");
        return;
      }
      setCounters({ key: loadKey, load });
    });
    return () => {
      active = false;
    };
  }, [loadKey, loadCounters, router]);

  // A period that ends before it starts is said, and nothing is asked.
  const entriesLoad: Load<QueuePage<Row>> | { kind: "invalid" } =
    period === "invalid"
      ? { kind: "invalid" }
      : entries?.key === loadKey
        ? entries.load
        : { kind: "loading" };
  const countersLoad: Load<QueueCountersResponse> =
    counters?.key === loadKey ? counters.load : { kind: "loading" };

  /** A new address: a filter changed. The page is the first one; the screen reads the new address. */
  const go = useCallback(
    (next: QueueFilters) => {
      router.replace(addressOf(pathname, next));
    },
    [pathname, router],
  );
  /** Another page of the same list: a step in the history, so that the browser's back returns too. */
  function goToPage(next: QueuePaging) {
    router.push(addressOf(pathname, filters, next));
  }
  // The page before is offered when this session has seen it; the first page always is.
  const before = paging.page - 1;
  const previous: QueuePaging | null =
    paging.page === 1
      ? null
      : before === 1
        ? FIRST_PAGE
        : seen.scope === JSON.stringify(filters) && before in seen.cursors
          ? { page: before, cursor: seen.cursors[before] ?? null }
          : null;
  function changeMany(changes: Readonly<Record<string, string | null>>) {
    const next: Record<string, string> = { ...filters };
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) {
        delete next[key];
      } else {
        next[key] = value;
      }
    }
    go(next);
  }
  function change(key: string, value: string | null) {
    changeMany({ [key]: value });
  }

  // The keyboard of the list (17b §2.2): ‹j› and ‹k›, never taken from a field nor from behind a dialog; ‹?› and
  // the list of the keys are the shell's, which holds the lines declared here.
  const tableRef = useRef<HTMLDivElement>(null);
  useScreenKeys(QUEUE_KEYS);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target instanceof HTMLElement ? event.target : null;
      const shortcut = shortcutOf({
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
        target:
          target === null
            ? null
            : {
                tagName: target.tagName,
                isContentEditable: target.isContentEditable,
              },
      });
      if (
        shortcut === null ||
        document.querySelector("dialog[open]") !== null
      ) {
        return;
      }
      event.preventDefault();
      const anchors = [
        ...(tableRef.current?.querySelectorAll<HTMLAnchorElement>(
          "a[data-entry-link]",
        ) ?? []),
      ];
      const at = anchors.findIndex(
        (anchor) => anchor === document.activeElement,
      );
      anchors[steppedIndex(shortcut, at, anchors.length)]?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const split =
    entriesLoad.kind === "ok" ? splitByDeadline(entriesLoad.data.items) : null;
  const columns =
    typeof props.columns === "function"
      ? props.columns(filters)
      : props.columns;
  const asOf = entriesLoad.kind === "ok" ? entriesLoad.data.asOf : "";
  // the counters of the queue: from their own call, or carried by the list
  const embedded = loadCounters === undefined;
  const queueCounters: QueueFigures | null = embedded
    ? entriesLoad.kind === "ok"
      ? (entriesLoad.data.counters ?? null)
      : null
    : countersLoad.kind === "ok"
      ? (countersLoad.data.queues.find((queue) => queue.queue === queueCode) ??
        null)
      : null;
  const countersAsOf =
    embedded || countersLoad.kind !== "ok" ? asOf : countersLoad.data.asOf;
  const countersState = embedded
    ? entriesLoad.kind === "ok"
      ? "ok"
      : "loading"
    : countersLoad.kind;
  const filtered = Object.keys(filters).length > 0;

  const denseColumns = columns.map((column) => ({
    id: column.key,
    label: column.header,
    ...(column.numeric === true ? { align: "end" as const } : {}),
    ...(column.sorted === true
      ? { sort: { direction: "ascending" as const, mark: t.sortMark } }
      : {}),
  }));

  /** One dense table of `rows`: the columns of the queue, the first one the link that opens the entry. */
  function entriesTable(
    rows: readonly Row[],
    label: string,
    surface: DenseSurface = "page",
  ) {
    return (
      <DenseTable
        caption={label}
        state="ready"
        surface={surface}
        framed={surface === "card"}
        columns={denseColumns}
        rows={rows.map((row) => {
          const entry = entryOf(row);
          return {
            id: row.id,
            href: entry.href,
            linkLabel: entry.label,
            cells: columns.map((column) => column.cell(row, asOf)),
            ...(row.overdue ? { tone: "overdue" as const } : {}),
            locked: rowStateOf(row) === "held",
            note: rowNote?.(row) ?? null,
          };
        })}
        LinkComponent={Link}
      />
    );
  }

  /**
   * The foot of the list (C32; E16.1-S19, S20): « Page n » and the notes on the left, the keys and the buttons of the
   * pages on the right. Never « n/m » (the list serves a cursor, no number of pages), never a "load more".
   * « Première page » stands before the group from the third page on.
   */
  function pageFoot(rows: readonly Row[], nextCursor: string | null) {
    const notes = footNotes?.(rows) ?? [];
    return (
      <div className={FOOT_CLASSES}>
        <p className="tabular-nums">
          {[t.page(paging.page), ...notes].join(" · ")}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <p>
            <kbd className={SHORTCUT_KEY_CLASSES}>{t.footKeys.next}</kbd>{" "}
            <kbd className={SHORTCUT_KEY_CLASSES}>{t.footKeys.previous}</kbd>{" "}
            {t.footMove} {t.footKeys.and}{" "}
            <kbd className={SHORTCUT_KEY_CLASSES}>{t.footKeys.open}</kbd>{" "}
            {t.footOpen}
          </p>
          {paging.page < 3 ? null : (
            <Button variant="secondary" onClick={() => goToPage(FIRST_PAGE)}>
              {t.pageFirst}
            </Button>
          )}
          <Pager
            kind="cursor"
            hasPrevious={previous !== null}
            hasNext={nextCursor !== null}
            onPrevious={() => {
              if (previous !== null) {
                goToPage(previous);
              }
            }}
            onNext={() =>
              goToPage({ page: paging.page + 1, cursor: nextCursor })
            }
            label={t.pagination}
            previousLabel={t.pagePrevious}
            nextLabel={t.pageNext}
          />
        </div>
      </div>
    );
  }

  const emptyUnfiltered =
    entriesLoad.kind === "ok" &&
    entriesLoad.data.items.length === 0 &&
    paging.page === 1 &&
    !filtered;
  const summary =
    queueCounters === null ? null : summaryOf(queueCounters, countersAsOf);

  return (
    <>
      <PageHeader
        title={title}
        lead={lead}
        className="-my-4"
        meta={
          // The summary comes last: never a "0" that the answer has not given (17b §2.8); an empty queue has none.
          entriesLoad.kind === "loading" ||
          countersState === "loading" ||
          emptyUnfiltered ? null : countersState === "failed" ? (
            <ErrorNotice>{messages.queueSummary.error}</ErrorNotice>
          ) : summary === null ? null : (
            <section aria-label={t.countersTitle} className={SUMMARY_CLASSES}>
              <span>
                <b className={SUMMARY_FIGURE_CLASSES}>{summary.pending}</b>{" "}
                {t.summaryPending}
              </span>{" "}
              {summary.oldest === null ? null : (
                <span>
                  {t.summaryOldest}{" "}
                  <b className={SUMMARY_FIGURE_CLASSES}>{summary.oldest}</b>
                </span>
              )}{" "}
              {summary.overdue > 0 ? (
                <span className={LATE_CLASSES}>
                  <FlagIcon aria-hidden="true" className={ICON_CLASSES} />
                  {summary.overdue} {t.summaryOverdue}
                </span>
              ) : (
                <span>
                  <b className={SUMMARY_FIGURE_CLASSES}>{summary.overdue}</b>{" "}
                  {t.summaryOverdue}
                </span>
              )}{" "}
              <span>
                <b className={SUMMARY_FIGURE_CLASSES}>{summary.unclaimed}</b>{" "}
                {t.summaryUnclaimed}
              </span>{" "}
              <span>{summary.policy}</span>
            </section>
          )
        }
      />

      {emptyUnfiltered ? null : (
        <QueueFilterBar
          filters={filters}
          own={ownFilters}
          withAlert={withAlertFilter}
          withOwner={withOwnerFilter}
          onChange={change}
          onChangeMany={changeMany}
          onReset={() => go({})}
        />
      )}

      {entriesLoad.kind === "loading" ? (
        <>
          <p role="status" className="sr-only">
            {t.loading}
          </p>
          <DenseTable
            caption={t.loading}
            state="loading"
            columns={denseColumns}
            rows={[]}
          />
        </>
      ) : entriesLoad.kind === "invalid" ? (
        <ErrorNotice>{t.periodInvalid}</ErrorNotice>
      ) : entriesLoad.kind === "failed" ? (
        <div className="flex flex-col gap-3">
          <ErrorNotice>
            {entriesLoad.forbidden ? t.forbidden : t.error}
          </ErrorNotice>
          <div className="flex flex-wrap items-center gap-3">
            {entriesLoad.forbidden ? null : (
              <button
                type="button"
                onClick={() => setReload(reload + 1)}
                className={SMALL_SECONDARY_CLASSES}
              >
                {messages.common.retry}
              </button>
            )}
            {paging.page === 1 ? null : (
              <button
                type="button"
                onClick={() => goToPage(FIRST_PAGE)}
                className={SMALL_SECONDARY_CLASSES}
              >
                {t.pageFirst}
              </button>
            )}
          </div>
        </div>
      ) : entriesLoad.data.items.length === 0 ? (
        paging.page > 1 ? (
          <div role="status">
            <EmptyState
              kind="empty"
              icon={InboxIcon}
              title={t.pageEmpty}
              action={
                <Button
                  variant="secondary"
                  onClick={() => goToPage(FIRST_PAGE)}
                >
                  {t.pageFirst}
                </Button>
              }
            />
          </div>
        ) : filtered ? (
          <div role="status">
            <EmptyState
              kind="filtered"
              icon={SearchIcon}
              title={t.noMatch}
              action={
                <Button variant="secondary" onClick={() => go({})}>
                  {t.reset}
                </Button>
              }
            />
          </div>
        ) : emptyLine === undefined ? (
          <div role="status">
            <EmptyState
              kind="empty"
              icon={CircleCheckIcon}
              title={t.emptyTitle}
              body={
                <>
                  {queueCounters?.lastDecidedAt == null
                    ? null
                    : `${t.emptyLast(
                        durationWords(
                          minutesBetween(
                            queueCounters.lastDecidedAt,
                            entriesLoad.data.asOf,
                          ),
                        ),
                      )} `}
                  {newcomers === "submissions"
                    ? t.emptyNewSubmissions
                    : t.emptyNewEntries}
                </>
              }
              action={
                <Link
                  href="/accueil"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-text-primary underline"
                >
                  {t.backToDashboard}
                  <ChevronRightIcon
                    aria-hidden="true"
                    className={ICON_CLASSES}
                  />
                </Link>
              }
            />
          </div>
        ) : (
          <p
            role="status"
            className={`${SUCCESS_CLASSES} flex items-center gap-2`}
          >
            <CircleCheckIcon
              aria-hidden="true"
              className="size-(--size-icon-md) shrink-0"
            />
            {emptyLine(queueCounters, entriesLoad.data.asOf)}
          </p>
        )
      ) : (
        <section
          aria-labelledby={countId}
          className="flex min-w-0 flex-col gap-3"
        >
          <p
            id={countId}
            role="status"
            className={`${HELP_CLASSES} tabular-nums`}
          >
            {resultsLine === undefined
              ? countLine(entriesLoad.data.items.length, {
                  filtered,
                  partial:
                    paging.page > 1 || entriesLoad.data.nextCursor !== null,
                })
              : resultsLine(entriesLoad.data.items.length, filters)}
          </p>
          <div ref={tableRef} className="flex flex-col gap-4">
            {splitOverdue === undefined ? (
              entriesTable(entriesLoad.data.items, tableLabel)
            ) : (
              <>
                {split !== null && split.overdue.length > 0 ? (
                  <section
                    aria-labelledby="queue-overdue-title"
                    className={OVERDUE_LIST_CLASSES}
                  >
                    <h2
                      id="queue-overdue-title"
                      className={`${SECTION_TITLE} flex items-center gap-2`}
                    >
                      <FlagIcon
                        aria-hidden="true"
                        className="size-(--size-icon-md) shrink-0 text-bo-sla-overdue-text"
                      />
                      {splitOverdue.overdueTitle}
                    </h2>
                    <p className={HELP_CLASSES}>{splitOverdue.overdueNote}</p>
                    {entriesTable(
                      split.overdue,
                      splitOverdue.overdueTableLabel,
                      "card",
                    )}
                  </section>
                ) : null}
                {split !== null && split.inTime.length > 0 ? (
                  <section
                    aria-labelledby="queue-in-time-title"
                    className="flex flex-col gap-3"
                  >
                    <h2 id="queue-in-time-title" className={SECTION_TITLE}>
                      {splitOverdue.otherTitle}
                    </h2>
                    {entriesTable(split.inTime, tableLabel)}
                  </section>
                ) : null}
              </>
            )}
          </div>
          {pageFoot(entriesLoad.data.items, entriesLoad.data.nextCursor)}
        </section>
      )}
    </>
  );
}
