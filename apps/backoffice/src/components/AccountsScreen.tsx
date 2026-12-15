"use client";

// The registered members and their synchronisation (docs/mvp/05 RG97 to RG100, RG106, CA58 to CA61; 15 RG33, RG34, RG121;
// 17b §2.2, §3.11; E16.2 and jalons/ruj/modele-po.md E16-Q08; modele-secu.md §4): the header, the line of the failures, the
// bar of the filters with the search, the rule of the search, the count and the dense table of eight columns, its foot.
// The address bar carries the filters, the period (two days) and the page, codes only, never personal data. The search term
// stays in the screen's memory and travels in the body of POST /v1/bo/accounts/search (J8S-7): never in the address bar,
// the history, an announcement nor the line of the count (E16-Q15). No address is drawn, not even masked (D93): the
// name is the one the answer serves, and an answer searched by address serves none (S-2). « À traiter » and « Cas
// normaux » are two views, never a sum (RG100). No export exists, for any role (RG106). ‹j›/‹k› move between rows. The
// replay of the failures is the provisional view's, in `accounts-failures.tsx`: none in the ordinary list (RG103).
import {
  ACCOUNTS_PAGE_SIZE_DEFAULT,
  type AccountRow,
  type AccountsResponse,
  type AccountsSearchBody,
} from "@influx/contracts/backoffice-accounts";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { messages } from "@/messages/fr";
import { useSyncFailures } from "./accounts-failures";
import {
  FAILURES_LINE_CLASSES,
  MEMBER_CELL_CLASSES,
  MENTION_CLASSES,
  SYNC_CLASSES,
} from "./accounts-classes";
import { AccountsFilterBar } from "./AccountsFilterBar";
import {
  accountFilterLists,
  accountFiltersOf,
  causeWords,
  consentOf,
  countLineOf,
  isFailuresView,
  memberOf,
  roleOf,
  signupDay,
  syncOf,
  withDestinationRule,
} from "./accounts-view";
import { HELP_CLASSES } from "./auth-classes";
import { searchAccounts } from "./backoffice-api";
import { LINK_CLASSES, SMALL_SECONDARY_CLASSES } from "./bo-classes";
import { ErrorNotice } from "./ErrorNotice";
import { OwnerText } from "./QueueCells";
import {
  addressOf,
  FIRST_PAGE,
  pagingOf,
  searchBodyOf,
  type QueueFilters,
  type QueuePaging,
} from "./queue-view-model";
import { NAME_CLASSES, QUIET_CLASSES, FOOT_CLASSES } from "./queue-classes";
import { SHORTCUT_KEY_CLASSES } from "./shell-classes";
import { useQueueOverview } from "./use-queue-overview";
import { useListKeys } from "./use-list-keys";
import {
  accountSearchOf,
  countryName,
  periodOf,
  type AccountSearch,
} from "./view-model";
import { Button } from "./ui/Button";
import { DenseTable } from "./ui/DenseTable";
import { EmptyState } from "./ui/EmptyState";
import {
  ChevronRightIcon,
  CircleAlertIcon,
  HourglassIcon,
  InboxIcon,
  SearchIcon,
} from "./ui/icons";
import { PageHeader } from "./ui/PageHeader";
import { ICON_CLASSES } from "./home-classes";

const t = messages.accounts;
const q = messages.queueList;

type Load =
  | { kind: "loading" }
  | { kind: "ok"; data: AccountsResponse }
  | { kind: "error"; message: string };

/** One of the two synchronisations of a row: the state in words (E16.2-S10), its icon, and in the view of the failures its cause. */
function SyncCell({
  row,
  destination,
  withCause,
}: {
  row: AccountRow;
  destination: "brevo" | "apollo";
  withCause: boolean;
}) {
  const status = row.sync[destination];
  const { tone, text } = syncOf(status);
  return (
    <>
      <span className={SYNC_CLASSES[tone]}>
        {tone === "failed" ? (
          <CircleAlertIcon aria-hidden="true" className={ICON_CLASSES} />
        ) : tone === "wait" ? (
          <HourglassIcon aria-hidden="true" className={ICON_CLASSES} />
        ) : null}
        {text}
      </span>
      {withCause ? (
        <span className="block text-text-secondary">{causeWords(status)}</span>
      ) : null}
    </>
  );
}

export function AccountsScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const countId = useId();
  const lists = useMemo(() => accountFilterLists(), []);
  const filters = useMemo(
    () => accountFiltersOf((name) => search.get(name), lists),
    [search, lists],
  );
  const paging = useMemo(() => pagingOf((name) => search.get(name)), [search]);
  // The search submitted, in memory only (J8S-7): never in the address bar.
  const [searched, setSearched] = useState<AccountSearch | null>(null);
  const [term, setTerm] = useState("");
  const [termError, setTermError] = useState(false);
  // Each answer is kept with the load it belongs to: a new address, a new search or a reload shows
  // "loading" and an empty selection without a state reset inside the effect.
  const [reload, setReload] = useState(0);
  const loadKey = `${JSON.stringify(filters)}#${paging.cursor ?? ""}#${JSON.stringify(searched)}#${reload}`;
  const [answer, setAnswer] = useState<{ key: string; load: Load } | null>(
    null,
  );
  // 05 RG97: a period that ends before it starts is said, never sent.
  const period = useMemo(
    () => periodOf(filters.from, filters.to),
    [filters.from, filters.to],
  );
  const load: Load =
    period === "invalid"
      ? { kind: "error", message: t.periodInvalid }
      : answer?.key === loadKey
        ? answer.load
        : { kind: "loading" };
  const rows = load.kind === "ok" ? load.data.items : [];
  const failures = isFailuresView(filters);
  const view = useSyncFailures({
    active: failures,
    rows,
    loadKey,
    reload: () => setReload(reload + 1),
  });
  const overview = useQueueOverview().overview;
  const tableRef = useRef<HTMLDivElement>(null);
  useListKeys(tableRef);

  useEffect(() => {
    if (period === "invalid") {
      return undefined;
    }
    let active = true;
    // codes of the address bar, checked again by apps/api's schema (a wrong one is a 400); the days of the period
    // replaced by their instants
    const body = {
      ...searchBodyOf<AccountsSearchBody>(
        filters,
        period,
        paging,
        ACCOUNTS_PAGE_SIZE_DEFAULT,
      ),
      ...searched,
    };
    void searchAccounts(body).then((result) => {
      if (!active) {
        return;
      }
      if (result.kind === "ok") {
        setAnswer({ key: loadKey, load: { kind: "ok", data: result.data } });
      } else if (result.kind === "unauthenticated") {
        router.replace("/");
      } else {
        setAnswer({
          key: loadKey,
          load: {
            kind: "error",
            message:
              result.code === "rate_limited"
                ? messages.failure.rateLimited
                : t.error,
          },
        });
      }
    });
    return () => {
      active = false;
    };
  }, [filters, period, paging, searched, loadKey, router]);

  /** A new address: the filters changed, so the page restarts at the first one. */
  function go(next: QueueFilters) {
    router.replace(addressOf(pathname, withDestinationRule(next)));
  }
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
  /** Another page of the same list: a step in the history, so that the browser's back returns too. */
  function goToPage(next: QueuePaging) {
    router.push(addressOf(pathname, filters, next));
  }
  function submitSearch() {
    const parsed = accountSearchOf(term);
    if (parsed === "invalid") {
      setTermError(true);
      return;
    }
    setTermError(false);
    setSearched(parsed);
    go(filters);
  }
  function resetAll() {
    setTerm("");
    setTermError(false);
    setSearched(null);
    go({});
  }

  const filtered = Object.keys(filters).length > 0 || searched !== null;
  const title = failures ? t.failuresTitle : t.title;
  const failureCount =
    overview === null
      ? 0
      : overview.syncFailures.brevo + overview.syncFailures.apollo;

  const columns = [
    { id: "member", label: t.columns.member },
    { id: "role", label: t.columns.role },
    { id: "place", label: t.columns.place },
    { id: "consent", label: t.columns.consent },
    { id: "brevo", label: t.columns.brevo },
    { id: "apollo", label: t.columns.apollo },
    { id: "owner", label: t.columns.owner },
    { id: "createdAt", label: t.columns.createdAt, align: "end" as const },
  ];

  function table(data: AccountsResponse) {
    // an answer searched by address names nobody (S-2)
    const byAddress = data.search !== "none";
    return (
      <DenseTable
        caption={t.title}
        state="ready"
        columns={columns}
        {...(view.table ?? {})}
        rows={data.items.map((row) => {
          const member = memberOf(row, byAddress);
          const { role, declared } = roleOf(row);
          const consent = consentOf(row);
          return {
            id: row.id,
            href: `/inscrits/${row.id}`,
            linkLabel: member.label,
            selectLabel: view.selectLabelOf(row),
            cells: [
              <span key="member" className={MEMBER_CELL_CLASSES}>
                <span className={NAME_CLASSES}>{member.name}</span>
                {member.mention === null ? null : (
                  <span className={MENTION_CLASSES}>{member.mention}</span>
                )}
              </span>,
              <span key="role">
                {role}{" "}
                <span className={QUIET_CLASSES}>{t.aside(declared)}</span>
              </span>,
              <span key="place">
                {countryName(row.countryCode)}{" "}
                <span className={QUIET_CLASSES}>
                  {t.aside(messages.languages[row.preferredLanguage])}
                </span>
              </span>,
              consent.quiet ? (
                <span key="consent" className={QUIET_CLASSES}>
                  {consent.text}
                </span>
              ) : (
                consent.text
              ),
              <SyncCell
                key="brevo"
                row={row}
                destination="brevo"
                withCause={failures}
              />,
              <SyncCell
                key="apollo"
                row={row}
                destination="apollo"
                withCause={failures}
              />,
              <OwnerText key="owner" owner={row.owner} />,
              <span key="createdAt" className="tabular-nums">
                {signupDay(row)}
              </span>,
            ],
          };
        })}
        LinkComponent={Link}
      />
    );
  }

  /** The foot (E16.2-S12): « Page n » on the left, the keys and the way to the page after on the right; never a total. */
  function pageFoot(nextCursor: string | null) {
    return (
      <div className={FOOT_CLASSES}>
        <p className="tabular-nums">{q.page(paging.page)}</p>
        <div className="flex flex-wrap items-center gap-3">
          <p>
            <kbd className={SHORTCUT_KEY_CLASSES}>{q.footKeys.next}</kbd>{" "}
            <kbd className={SHORTCUT_KEY_CLASSES}>{q.footKeys.previous}</kbd>{" "}
            {t.footMove} {q.footKeys.and}{" "}
            <kbd className={SHORTCUT_KEY_CLASSES}>{q.footKeys.open}</kbd>{" "}
            {t.footOpen}
          </p>
          {paging.page < 2 ? null : (
            <Button variant="secondary" onClick={() => goToPage(FIRST_PAGE)}>
              {q.pageFirst}
            </Button>
          )}
          {nextCursor === null ? null : (
            <Button
              variant="secondary"
              onClick={() =>
                goToPage({ page: paging.page + 1, cursor: nextCursor })
              }
              iconEnd={
                <ChevronRightIcon aria-hidden="true" className={ICON_CLASSES} />
              }
            >
              {q.pageNext}
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <PageHeader title={title} lead={t.lead} className="-my-4" />
      {view.hint}
      {failureCount > 0 && !failures ? (
        <p className={FAILURES_LINE_CLASSES}>
          <CircleAlertIcon
            aria-hidden="true"
            className={`${ICON_CLASSES} text-feedback-error-icon`}
          />
          <span>{t.failuresLine(failureCount)}</span>
          <Link href="/inscrits?syncState=failed" className={LINK_CLASSES}>
            {t.failuresOpen}
          </Link>
        </p>
      ) : null}
      <AccountsFilterBar
        lists={lists}
        filters={filters}
        term={term}
        termError={termError}
        active={filtered}
        onTerm={setTerm}
        onSearch={submitSearch}
        onChange={(key, value) => changeMany({ [key]: value })}
        onChangeMany={changeMany}
        onReset={resetAll}
      />

      {load.kind === "loading" ? (
        <>
          <p role="status" className="sr-only">
            {t.loading}
          </p>
          <DenseTable
            caption={t.loading}
            state="loading"
            columns={columns}
            rows={[]}
          />
        </>
      ) : load.kind === "error" ? (
        <div className="flex flex-col gap-3">
          <ErrorNotice>{load.message}</ErrorNotice>
          {period === "invalid" ? null : (
            <div>
              <button
                type="button"
                onClick={() => setReload(reload + 1)}
                className={SMALL_SECONDARY_CLASSES}
              >
                {messages.common.retry}
              </button>
            </div>
          )}
        </div>
      ) : load.data.items.length === 0 ? (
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
                  {q.pageFirst}
                </Button>
              }
            />
          </div>
        ) : filtered ? (
          <div role="status">
            <EmptyState
              kind="filtered"
              icon={SearchIcon}
              title={t.empty}
              action={
                <Button variant="secondary" onClick={resetAll}>
                  {t.reset}
                </Button>
              }
            />
          </div>
        ) : (
          <div role="status">
            <EmptyState kind="empty" icon={InboxIcon} title={t.emptyNone} />
          </div>
        )
      ) : (
        <section
          aria-labelledby={countId}
          className="flex min-w-0 flex-col gap-3"
        >
          <p
            id={countId}
            role="status"
            data-accounts-count=""
            className={`${HELP_CLASSES} tabular-nums`}
          >
            {countLineOf({
              count: load.data.items.length,
              whole: paging.page === 1 && load.data.nextCursor === null,
              filtered: Object.keys(filters).length > 0,
              search: load.data.search,
            })}
          </p>
          {view.tools}
          <div ref={tableRef} className="flex flex-col gap-4">
            {table(load.data)}
          </div>
          {pageFoot(load.data.nextCursor)}
        </section>
      )}
    </>
  );
}
