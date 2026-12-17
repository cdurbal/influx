"use client";

// The queue of the synchronisation failures (E21.1; proto-bo-admin states `synchro` and `synchro-normaux`;
// jalons/ruk/modele-archi.md §1; docs/mvp/05 RG97 to RG103, RG106, RG160): the head and its summary, the two views
// and the filters of the failures, then either the failures (the bar of the selection, one line by account and
// destination, the replay under the bar) or the normal cases (a sentence, no box and no replay). The address carries
// the view, the filters and the page, codes only. The failures are read once by state of the address, the answer of
// an earlier one dropped; the figures of the head and of the views are the summary it serves, the failures and the
// normal cases never one figure (RG100). The selection is kept from page to page, emptied when the view or a filter
// changes and when the report of a replay is closed; the replay itself (preview, cap, reason, confirmation, report)
// is ReplayPanel's. No export, for any role (RG106). Words and rules of the lines: sync-failures-view.ts.
import { ACCOUNTS_PAGE_SIZE_DEFAULT } from "@influx/contracts/backoffice-accounts";
import type {
  SyncFailureRow,
  SyncFailuresResponse,
  SyncFailuresSearch,
} from "@influx/contracts/backoffice-actions";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { messages } from "@/messages/fr";
import { MEMBER_CELL_CLASSES } from "./accounts-classes";
import { searchAccounts, searchSyncFailures } from "./backoffice-api";
import { SMALL_SECONDARY_CLASSES } from "./bo-classes";
import { pairCountOf } from "./bo-nav";
import { ErrorNotice } from "./ErrorNotice";
import { ICON_CLASSES } from "./home-classes";
import {
  NAME_CLASSES,
  SUMMARY_CLASSES,
  SUMMARY_FIGURE_CLASSES,
} from "./queue-classes";
import {
  addressOf,
  durationWords,
  FIRST_PAGE,
  minutesBetween,
  pagingOf,
  type QueueFilters,
  type QueuePaging,
} from "./queue-view-model";
import { ListPill } from "./QueueFilterBar";
import { ReplayPanel } from "./ReplayPanel";
import { ServicesHint } from "./ServicesLink";
import {
  attemptWords,
  causeOptions,
  causeWords,
  destinationOptions,
  failureFiltersOf,
  lineNameOf,
  NORMAL_CASES,
  normalLinesOf,
  pairKeyOf,
  selectLabelsOf,
  toggledSelection,
  VIEW_KEY,
  viewOf,
  type NormalLine,
  type Selection,
} from "./sync-failures-view";
import { BatchBar } from "./ui/BatchBar";
import { Button } from "./ui/Button";
import { cn } from "./ui/class-names";
import { DenseTable } from "./ui/DenseTable";
import { EmptyState } from "./ui/EmptyState";
import {
  FILTER_BAR_SEPARATOR_CLASSES,
  filterBarClasses,
} from "./ui/filter-bar-classes";
import { InboxIcon, RefreshCwIcon, SearchIcon } from "./ui/icons";
import { PageHeader } from "./ui/PageHeader";
import { Pager } from "./ui/Pager";
import { SegmentedControl } from "./ui/SegmentedControl";
import { useListKeys } from "./use-list-keys";
import { useQueueOverview } from "./use-queue-overview";
import { REPLAY_CAP } from "./view-model";

const t = messages.syncFailures;
const q = messages.queueList;

const NOTHING: Selection = new Map();

type Load =
  | { kind: "loading" }
  | {
      kind: "ok";
      asOf: string;
      failures: readonly SyncFailureRow[];
      normal: readonly NormalLine[];
      nextCursor: string | null;
    }
  | { kind: "error"; message: string };

/** The figures of the head and of the views: the last ones served, so that a new page does not blank them. */
type Summary = SyncFailuresResponse["summary"] & { asOf: string };

const COLUMNS = [
  { id: "account", label: t.columns.account },
  { id: "destination", label: t.columns.destination },
  { id: "cause", label: t.columns.cause },
  { id: "attempts", label: t.columns.attempts, align: "end" as const },
  { id: "last", label: t.columns.last, align: "end" as const },
];

const NORMAL_COLUMNS = [
  { id: "account", label: t.columns.account },
  { id: "destination", label: t.columns.destination },
  { id: "reason", label: t.columns.reason },
];

function AccountCell({ publicName }: { publicName: string | null }) {
  return (
    <span className={MEMBER_CELL_CLASSES}>
      <span className={NAME_CLASSES}>{lineNameOf(publicName)}</span>
    </span>
  );
}

export function SyncFailuresScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const view = viewOf((name) => search.get(name));
  const filters: QueueFilters = useMemo(
    () =>
      view === "failures" ? failureFiltersOf((name) => search.get(name)) : {},
    [view, search],
  );
  const paging = useMemo(() => pagingOf((name) => search.get(name)), [search]);
  const scope = `${view}#${JSON.stringify(filters)}`;
  const [reload, setReload] = useState(0);
  const loadKey = `${scope}#${paging.cursor ?? ""}#${reload}`;
  const [answer, setAnswer] = useState<{ key: string; load: Load } | null>(
    null,
  );
  const [summary, setSummary] = useState<Summary | null>(null);
  const load: Load =
    answer?.key === loadKey ? answer.load : { kind: "loading" };
  // The cursor of each page seen, in memory only: it is what « Page précédente » goes back to.
  const [seen, setSeen] = useState<{
    scope: string;
    cursors: Readonly<Record<number, string | null>>;
  }>({ scope: "", cursors: {} });
  const [selection, setSelection] = useState({ scope, pairs: NOTHING });
  const [replaying, setReplaying] = useState(false);
  // Another view or other filters: the selection is emptied, and does not come back with them.
  if (selection.scope !== scope) {
    setSelection({ scope, pairs: NOTHING });
    setReplaying(false);
  }
  const selected = selection.scope === scope ? selection.pairs : NOTHING;
  const { refresh } = useQueueOverview();
  const tableRef = useRef<HTMLDivElement>(null);
  useListKeys(tableRef);

  useEffect(() => {
    let active = true;
    const cursor = paging.cursor === null ? {} : { cursor: paging.cursor };
    // The normal cases are the accounts not sent (no journal line); their figure is the summary of the failures'.
    const reads = Promise.all([
      searchSyncFailures(
        view === "failures"
          ? { ...(filters as Partial<SyncFailuresSearch>), ...cursor }
          : { limit: 1 },
      ),
      view === "failures"
        ? null
        : searchAccounts({
            syncState: "skipped",
            limit: ACCOUNTS_PAGE_SIZE_DEFAULT,
            ...cursor,
          }),
    ]);
    void reads.then(([failures, accounts]) => {
      if (!active) {
        return;
      }
      if (
        failures.kind === "unauthenticated" ||
        accounts?.kind === "unauthenticated"
      ) {
        router.replace("/");
        return;
      }
      if (failures.kind === "ok") {
        setSummary({ ...failures.data.summary, asOf: failures.data.asOf });
      }
      if (failures.kind !== "ok" || accounts?.kind === "failed") {
        const limited = [failures, accounts].some(
          (result) =>
            result?.kind === "failed" && result.code === "rate_limited",
        );
        setAnswer({
          key: loadKey,
          load: {
            kind: "error",
            message: limited ? messages.failure.rateLimited : t.error,
          },
        });
        return;
      }
      const nextCursor =
        accounts?.kind === "ok"
          ? accounts.data.nextCursor
          : failures.data.nextCursor;
      setSeen((current) => ({
        scope,
        cursors: {
          ...(current.scope === scope ? current.cursors : {}),
          [paging.page]: paging.cursor,
          ...(nextCursor === null ? {} : { [paging.page + 1]: nextCursor }),
        },
      }));
      setAnswer({
        key: loadKey,
        load: {
          kind: "ok",
          asOf: failures.data.asOf,
          failures: accounts === null ? failures.data.items : [],
          normal:
            accounts?.kind === "ok" ? normalLinesOf(accounts.data.items) : [],
          nextCursor,
        },
      });
    });
    return () => {
      active = false;
    };
  }, [view, filters, paging, scope, loadKey, router]);

  /** A new address: a filter changed, so the list restarts at its first page. */
  function go(next: QueueFilters) {
    router.replace(addressOf(pathname, next));
  }
  function change(key: string, value: string | null) {
    const next: Record<string, string> = { ...filters };
    if (value === null) {
      delete next[key];
    } else {
      next[key] = value;
    }
    go(next);
  }
  function goToPage(next: QueuePaging) {
    router.push(
      addressOf(
        pathname,
        view === "normal" ? { [VIEW_KEY]: NORMAL_CASES } : filters,
        next,
      ),
    );
  }
  /** The views are links (C22): a plain click stays in the application, any other opens them as a link does. */
  function goToView(event: MouseEvent<HTMLDivElement>) {
    const link = (event.target as Element).closest("a");
    const href = link?.getAttribute("href");
    if (
      href === null ||
      href === undefined ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    router.push(href);
  }
  function closeReport() {
    setSelection({ scope, pairs: NOTHING });
    setReplaying(false);
    setReload(reload + 1);
    void refresh();
  }

  const before = paging.page - 1;
  const previous: QueuePaging | null =
    paging.page === 1
      ? null
      : before === 1
        ? FIRST_PAGE
        : seen.scope === scope && before in seen.cursors
          ? { page: before, cursor: seen.cursors[before] ?? null }
          : null;
  const firstPage = (
    <Button variant="secondary" onClick={() => goToPage(FIRST_PAGE)}>
      {q.pageFirst}
    </Button>
  );

  function pages(nextCursor: string | null) {
    return (
      <div className="flex flex-wrap items-center justify-end gap-3">
        {paging.page < 3 ? null : firstPage}
        <Pager
          kind="cursor"
          hasPrevious={previous !== null}
          hasNext={nextCursor !== null}
          onPrevious={() => {
            if (previous !== null) {
              goToPage(previous);
            }
          }}
          onNext={() => goToPage({ page: paging.page + 1, cursor: nextCursor })}
          label={q.pagination}
          previousLabel={q.pagePrevious}
          nextLabel={q.pageNext}
        />
      </div>
    );
  }

  /** What a list with no line says: a page that has emptied, filters that match nothing, or nothing at all. */
  function nothing(none: string): ReactNode {
    const filtered = Object.keys(filters).length > 0;
    return (
      <div role="status">
        {paging.page > 1 ? (
          <EmptyState
            kind="empty"
            icon={InboxIcon}
            title={q.pageEmpty}
            action={firstPage}
          />
        ) : filtered ? (
          <EmptyState
            kind="filtered"
            icon={SearchIcon}
            title={t.emptyFiltered}
            action={
              <Button variant="secondary" onClick={() => go({})}>
                {t.reset}
              </Button>
            }
          />
        ) : (
          <EmptyState kind="empty" icon={InboxIcon} title={none} />
        )}
      </div>
    );
  }

  function failuresSection(
    lines: readonly SyncFailureRow[],
    asOf: string,
    nextCursor: string | null,
  ) {
    const labels = selectLabelsOf(lines);
    const pairs = [...selected.values()];
    return (
      <section
        aria-label={t.failuresRegion}
        className="flex min-w-0 flex-col gap-3"
      >
        {lines.length === 0 && pairs.length === 0 ? null : (
          <BatchBar
            label={t.selectionGroup}
            count={pairs.length}
            max={REPLAY_CAP}
            countLabel={messages.replay.selection(pairs.length, REPLAY_CAP)}
            capLabel={messages.replay.overCap(REPLAY_CAP)}
            action={{
              label: messages.replay.open(pairs.length),
              busyLabel: messages.replay.busy,
              icon: (
                <RefreshCwIcon aria-hidden="true" className={ICON_CLASSES} />
              ),
              onRun: () => setReplaying(true),
            }}
            className="justify-between text-sm"
          />
        )}
        {replaying && pairs.length > 0 ? (
          <ReplayPanel
            pairs={pairs}
            onCancel={() => setReplaying(false)}
            onDone={closeReport}
          />
        ) : null}
        {lines.length === 0 ? (
          nothing(t.empty)
        ) : (
          <div ref={tableRef}>
            <DenseTable
              caption={t.failuresTable}
              state="ready"
              columns={COLUMNS}
              selectable
              selected={[...selected.keys()]}
              selectColumnLabel={t.selectColumn}
              onSelect={(id, checked) => {
                const line = lines.find((each) => pairKeyOf(each) === id);
                if (line !== undefined) {
                  setSelection({
                    scope,
                    pairs: toggledSelection(selected, line, checked),
                  });
                }
              }}
              rows={lines.map((line) => ({
                id: pairKeyOf(line),
                href: `/inscrits/${line.accountId}`,
                linkLabel: lineNameOf(line.publicName),
                selectLabel: labels.get(pairKeyOf(line)) ?? "",
                cells: [
                  <AccountCell key="account" publicName={line.publicName} />,
                  messages.destinations[line.destination],
                  causeWords(line),
                  <span key="attempts" className="tabular-nums">
                    {line.attempts ?? messages.common.none}
                  </span>,
                  <span key="last" className="tabular-nums">
                    {attemptWords(line.lastAttemptAt, asOf)}
                  </span>,
                ],
              }))}
              LinkComponent={Link}
            />
          </div>
        )}
        {pages(nextCursor)}
        <ServicesHint text={t.servicesHint} />
      </section>
    );
  }

  function normalSection(
    lines: readonly NormalLine[],
    nextCursor: string | null,
  ) {
    return (
      <section
        aria-label={t.normalView}
        className="flex min-w-0 flex-col gap-3"
      >
        <p className="text-sm text-text-secondary">{t.normalLead}</p>
        {lines.length === 0 && nextCursor === null ? (
          nothing(t.emptyNormal)
        ) : (
          <div ref={tableRef}>
            <DenseTable
              caption={t.normalTable}
              state="ready"
              columns={NORMAL_COLUMNS}
              rows={lines.map((line) => ({
                id: pairKeyOf(line),
                href: `/inscrits/${line.accountId}`,
                linkLabel: lineNameOf(line.publicName),
                cells: [
                  <AccountCell key="account" publicName={line.publicName} />,
                  messages.destinations[line.destination],
                  line.reason,
                ],
              }))}
              LinkComponent={Link}
            />
          </div>
        )}
        {pages(nextCursor)}
        <p className="text-xs text-text-secondary">{t.normalNoReplay}</p>
      </section>
    );
  }

  return (
    <>
      <PageHeader
        title={t.title}
        className="-my-4"
        meta={
          summary === null ? null : (
            <p className={SUMMARY_CLASSES}>
              <span>
                <b className={SUMMARY_FIGURE_CLASSES}>
                  {pairCountOf(summary.failed)}
                </b>{" "}
                {t.toHandle}
              </span>{" "}
              {summary.oldestAt === null ? null : (
                <span>
                  {t.oldest}{" "}
                  <b className={SUMMARY_FIGURE_CLASSES}>
                    {durationWords(
                      minutesBetween(summary.oldestAt, summary.asOf),
                    )}
                  </b>
                </span>
              )}{" "}
              <span>{t.noClaim}</span>
            </p>
          )
        }
      />
      <div
        role="group"
        aria-label={t.toolbar}
        data-filter-bar="bo"
        className={cn(filterBarClasses("bo"), "items-center text-sm")}
      >
        <div onClickCapture={goToView}>
          <SegmentedControl
            kind="views"
            label={t.views}
            value={view}
            options={[
              {
                value: "failures",
                label: t.failuresView,
                href: pathname,
                ...(summary === null
                  ? {}
                  : { count: pairCountOf(summary.failed) }),
              },
              {
                value: "normal",
                label: t.normalView,
                href: `${pathname}?${VIEW_KEY}=${NORMAL_CASES}`,
                ...(summary === null
                  ? {}
                  : { count: pairCountOf(summary.normalCases) }),
              },
            ]}
          />
        </div>
        {view === "normal" ? null : (
          <>
            <span
              role="separator"
              aria-orientation="vertical"
              className={FILTER_BAR_SEPARATOR_CLASSES}
            />
            <ListPill
              id="destination"
              label={t.destination}
              options={destinationOptions()}
              value={filters.destination}
              emptyLabel={t.all}
              onChange={change}
            />
            <ListPill
              id="cause"
              label={t.cause}
              options={causeOptions()}
              value={filters.cause}
              emptyLabel={t.all}
              onChange={change}
            />
          </>
        )}
      </div>

      {load.kind === "loading" ? (
        <>
          <p role="status" className="sr-only">
            {t.loading}
          </p>
          <DenseTable
            caption={t.loading}
            state="loading"
            columns={view === "normal" ? NORMAL_COLUMNS : COLUMNS}
            rows={[]}
          />
        </>
      ) : load.kind === "error" ? (
        <div className="flex flex-col gap-3">
          <ErrorNotice>{load.message}</ErrorNotice>
          <div>
            <button
              type="button"
              onClick={() => setReload(reload + 1)}
              className={SMALL_SECONDARY_CLASSES}
            >
              {messages.common.retry}
            </button>
          </div>
        </div>
      ) : view === "normal" ? (
        normalSection(load.normal, load.nextCursor)
      ) : (
        failuresSection(load.failures, load.asOf, load.nextCursor)
      )}
    </>
  );
}
