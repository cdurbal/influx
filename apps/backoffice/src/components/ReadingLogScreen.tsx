"use client";

// The journal of the reads of the conversations and the weekly X4 review (docs/mvp/12 RG58 to RG61, RG134; 15 RG23;
// 17b §3.4.d; archives/jalons/l4g/modele.md §5, §7; L4G-09). Two views of one screen, « Journal » and « Classement sur 7 jours »;
// each opens with « Cette consultation est enregistrée. » because the API journals it (the answer says so). An agent
// reads his own lines and has no ranking: the scope is the API's. Filters, pages, order and figures are served by the
// API; this screen words them. Never a message, an extract nor an amount (D48, D78).
import type {
  ReadLogResponse,
  ReadRankingResponse,
} from "@influx/contracts/backoffice-conversations";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { messages } from "@/messages/fr";
import {
  readConversationReadRanking,
  readConversationReads,
  readInternalAccounts,
} from "./backoffice-api";
import { SMALL_SECONDARY_CLASSES } from "./bo-classes";
import { ErrorNotice } from "./ErrorNotice";
import { INLINE_LINK_CLASSES } from "./home-classes";
import { CARD_TITLE } from "./ui/heading-classes";
import {
  addressOf,
  agentFilterOf,
  leadOf,
  logRowOf,
  rankingViewOf,
  viewOf,
  type LogView,
} from "./reading-log-view";
import { ListPill } from "./QueueFilterBar";
import { DenseTable } from "./ui/DenseTable";
import { EmptyState } from "./ui/EmptyState";
import { filterBarClasses } from "./ui/filter-bar-classes";
import { cn } from "./ui/class-names";
import { Notice } from "./ui/Notice";
import { PageHeader } from "./ui/PageHeader";
import { Pager } from "./ui/Pager";
import { SegmentedControl } from "./ui/SegmentedControl";

const t = messages.readingLog;

type Load<Value> =
  | { kind: "loading" }
  | { kind: "ok"; value: Value }
  | { kind: "forbidden" }
  | { kind: "error"; message: string };

const LOG_COLUMNS = [
  { id: "agent", label: t.columns.agent },
  { id: "role", label: t.columns.role },
  { id: "date", label: t.columns.date },
  { id: "conversation", label: t.columns.conversation },
  { id: "channel", label: t.columns.channel },
  { id: "reason", label: t.columns.reason },
  { id: "participant", label: t.columns.participant },
  { id: "surface", label: t.columns.surface },
  { id: "messages", label: t.columns.messages, align: "end" as const },
];

const RANKING_COLUMNS = [
  { id: "agent", label: t.ranking.columns.agent },
  {
    id: "conversations",
    label: t.ranking.columns.conversations,
    align: "end" as const,
  },
  { id: "sessions", label: t.ranking.columns.sessions, align: "end" as const },
  { id: "pages", label: t.ranking.columns.pages, align: "end" as const },
  { id: "outside", label: t.ranking.columns.outside, align: "end" as const },
  { id: "last", label: t.ranking.columns.last },
];

const APART_COLUMNS = [
  { id: "agent", label: t.ranking.apartsColumns.agent },
  {
    id: "conversations",
    label: t.ranking.apartsColumns.conversations,
    align: "end" as const,
  },
  { id: "reads", label: t.ranking.apartsColumns.reads, align: "end" as const },
  { id: "reasons", label: t.ranking.apartsColumns.reasons },
];

/** What a failed read says: the base's limit in its own words, else the screen's sentence. */
function failureOf(
  result: { code?: string },
  fallback: string,
): { kind: "forbidden" } | { kind: "error"; message: string } {
  if (result.code === "not_found") {
    return { kind: "forbidden" };
  }
  return {
    kind: "error",
    message:
      result.code === "rate_limited" ? messages.failure.rateLimited : fallback,
  };
}

export function ReadingLogScreen() {
  const router = useRouter();
  const search = useSearchParams();
  const view = viewOf((name) => search.get(name));
  const agent = agentFilterOf((name) => search.get(name));
  const scope = `${view}#${agent ?? ""}`;
  const [reload, setReload] = useState(0);

  // The cursor of each page of the log in memory: the page is the API's, « Page précédente » goes back to a seen one.
  const [pages, setPages] = useState<{
    scope: string;
    cursors: readonly (string | null)[];
    index: number;
  }>({ scope, cursors: [null], index: 0 });
  const current =
    pages.scope === scope ? pages : { scope, cursors: [null], index: 0 };
  const cursor = current.cursors[current.index] ?? null;

  const loadKey = `${scope}#${cursor ?? ""}#${reload}`;
  const [answer, setAnswer] = useState<{
    key: string;
    log?: Load<ReadLogResponse>;
    ranking?: Load<ReadRankingResponse>;
  } | null>(null);
  // The scope the API served last: it says whether the reader is an administrator (tabs, filter), never a role of ours.
  const [served, setServed] = useState<"all" | "own" | null>(null);
  const [agents, setAgents] = useState<
    readonly { value: string; label: string }[]
  >([]);

  useEffect(() => {
    let active = true;
    if (view === "ranking") {
      void readConversationReadRanking().then((result) => {
        if (!active) return;
        if (result.kind === "unauthenticated") {
          router.replace("/");
          return;
        }
        setAnswer({
          key: loadKey,
          ranking:
            result.kind === "ok"
              ? { kind: "ok", value: result.data }
              : failureOf(result, t.rankingFailed),
        });
        if (result.kind === "ok") setServed("all");
      });
    } else {
      void readConversationReads({
        ...(agent === null ? {} : { agentAccountId: agent }),
        ...(cursor === null ? {} : { before: cursor }),
      }).then((result) => {
        if (!active) return;
        if (result.kind === "unauthenticated") {
          router.replace("/");
          return;
        }
        if (result.kind === "ok") setServed(result.data.scope);
        setAnswer({
          key: loadKey,
          log:
            result.kind === "ok"
              ? { kind: "ok", value: result.data }
              : failureOf(result, t.failed),
        });
      });
    }
    return () => {
      active = false;
    };
  }, [view, agent, cursor, loadKey, router]);

  // The agents an administrator may filter on: read once the API has said the reader is one.
  useEffect(() => {
    if (served !== "all") return;
    let active = true;
    void readInternalAccounts().then((result) => {
      if (!active || result.kind !== "ok") return;
      setAgents(
        result.data.accounts.map((account) => ({
          value: account.id,
          label: account.firstName ?? t.noFirstName,
        })),
      );
    });
    return () => {
      active = false;
    };
  }, [served]);

  const settled = answer?.key === loadKey ? answer : null;
  const log = view === "log" ? (settled?.log ?? { kind: "loading" }) : null;
  const ranking =
    view === "ranking" ? (settled?.ranking ?? { kind: "loading" }) : null;
  const rows = log?.kind === "ok" ? log.value.entries.map(logRowOf) : [];
  const rankingView =
    ranking?.kind === "ok" ? rankingViewOf(ranking.value) : null;

  function go(next: LogView, nextAgent: string | null) {
    router.replace(addressOf(next, nextAgent));
  }
  function nextPage(next: string) {
    setPages({
      scope,
      cursors: [...current.cursors.slice(0, current.index + 1), next],
      index: current.index + 1,
    });
  }
  function previousPage() {
    setPages({ ...current, index: Math.max(0, current.index - 1) });
  }

  function failure(
    load: { kind: "forbidden" } | { kind: "error"; message: string },
  ) {
    return load.kind === "forbidden" ? (
      <EmptyState kind="closed" title={t.rankingForbidden} />
    ) : (
      <div className="flex flex-col gap-3">
        <ErrorNotice>{load.message}</ErrorNotice>
        <div>
          <button
            type="button"
            onClick={() => setReload(reload + 1)}
            className={SMALL_SECONDARY_CLASSES}
          >
            {t.retry}
          </button>
        </div>
      </div>
    );
  }

  function logBody() {
    if (log === null || log.kind === "loading") {
      return (
        <>
          <p role="status" className="sr-only">
            {t.loading}
          </p>
          <DenseTable
            caption={t.loading}
            state="loading"
            columns={LOG_COLUMNS}
            rows={[]}
          />
        </>
      );
    }
    if (log.kind !== "ok") return failure(log);
    if (rows.length === 0) {
      return agent === null ? (
        <EmptyState kind="empty" title={t.empty} />
      ) : (
        <EmptyState kind="filtered" title={t.emptyFiltered} live />
      );
    }
    const nextBefore = log.value.nextBefore;
    return (
      <>
        <DenseTable
          caption={t.table}
          state="ready"
          columns={LOG_COLUMNS}
          rows={rows.map((row) => ({
            id: row.id,
            cells: [
              row.agent,
              row.role,
              row.date,
              <Link
                key="conversation"
                href={row.conversationHref}
                aria-label={row.conversationLabel}
                className={INLINE_LINK_CLASSES}
              >
                {row.conversation}
              </Link>,
              row.channel,
              <span key="reason">
                {row.reason}
                {row.comment === null ? null : (
                  <>
                    {" "}
                    <span className="text-text-secondary">
                      {t.comment(row.comment)}
                    </span>
                  </>
                )}
              </span>,
              row.participantWords,
              row.surface,
              row.messages,
            ],
          }))}
          LinkComponent={Link}
        />
        <Pager
          kind="cursor"
          page={current.index + 1}
          hasPrevious={current.index > 0}
          hasNext={nextBefore !== null}
          onPrevious={previousPage}
          onNext={() => nextBefore !== null && nextPage(nextBefore)}
          summary={t.pager.summary(current.index + 1)}
          label={t.pager.label}
          previousLabel={t.pager.previous}
          nextLabel={t.pager.next}
        />
      </>
    );
  }

  function rankingBody() {
    if (ranking === null || ranking.kind === "loading") {
      return (
        <>
          <p role="status" className="sr-only">
            {t.loadingRanking}
          </p>
          <DenseTable
            caption={t.loadingRanking}
            state="loading"
            columns={RANKING_COLUMNS}
            rows={[]}
          />
        </>
      );
    }
    if (ranking.kind !== "ok") return failure(ranking);
    const { ranking: agentsRanked, aparts } = rankingView ?? {
      ranking: [],
      aparts: [],
    };
    return (
      <>
        <p className="text-sm text-text-secondary">
          {t.ranking.lead(ranking.value.windowDays)}
        </p>
        {agentsRanked.length === 0 ? (
          <EmptyState kind="empty" title={t.ranking.empty} />
        ) : (
          <DenseTable
            caption={t.ranking.table}
            state="ready"
            columns={RANKING_COLUMNS}
            rows={agentsRanked.map((row) => ({
              id: row.agentAccountId,
              cells: [
                <Link
                  key="agent"
                  href={row.readsHref}
                  aria-label={t.ranking.seeReads(row.agent)}
                  className={INLINE_LINK_CLASSES}
                >
                  {row.agent}
                </Link>,
                row.distinctConversations,
                row.readSessions,
                row.pageReads,
                row.nonParticipantConversations,
                row.lastRead,
              ],
            }))}
            LinkComponent={Link}
          />
        )}
        <section
          aria-labelledby="reading-aparts-title"
          data-reading-aparts=""
          className="flex min-w-0 flex-col gap-3"
        >
          <h2 id="reading-aparts-title" className={CARD_TITLE}>
            {t.ranking.apartsTitle}
          </h2>
          <p className="text-sm text-text-secondary">{t.ranking.apartsLead}</p>
          {aparts.length === 0 ? (
            <EmptyState kind="empty" title={t.ranking.apartsEmpty} />
          ) : (
            <DenseTable
              caption={t.ranking.apartsTable}
              state="ready"
              columns={APART_COLUMNS}
              rows={aparts.map((row) => ({
                id: row.agentAccountId,
                cells: [
                  <Link
                    key="agent"
                    href={row.readsHref}
                    aria-label={t.ranking.seeReads(row.agent)}
                    className={INLINE_LINK_CLASSES}
                  >
                    {row.agent}
                  </Link>,
                  row.conversations,
                  row.reads,
                  row.reasons,
                ],
              }))}
              LinkComponent={Link}
            />
          )}
        </section>
      </>
    );
  }

  return (
    <>
      <PageHeader title={t.title} lead={leadOf(served)} />
      <Notice tone="info" title={t.recorded}>
        {t.recordedDetail}
      </Notice>
      {served === "all" ? (
        <div
          role="group"
          aria-label={t.toolbar}
          data-filter-bar="bo"
          className={cn(filterBarClasses("bo"), "items-center text-sm")}
        >
          <SegmentedControl
            kind="radio"
            label={t.views}
            value={view}
            options={[
              { value: "log", label: t.logView },
              { value: "ranking", label: t.rankingView },
            ]}
            onChange={(value) =>
              go(value === "ranking" ? "ranking" : "log", null)
            }
          />
          {view === "log" ? (
            <ListPill
              id="agent"
              label={t.agentFilter}
              options={agents}
              value={agent ?? undefined}
              emptyLabel={t.allAgents}
              onChange={(_key, value) => go("log", value)}
            />
          ) : null}
        </div>
      ) : null}
      {view === "ranking" ? rankingBody() : logBody()}
    </>
  );
}
