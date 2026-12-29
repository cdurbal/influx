"use client";

// « Conversations » of an agent, the list on the left of the three columns (docs/mvp/12 RG153 to RG155; 17b §3.4.e;
// 20 §7.4; D132; archives/jalons/l4g/modele.md §2, §7; L4G-07). A row says the parties, the campaign, the state when it is not
// active, who wrote last, in which space and when, and the unread messages by space; never an excerpt (RG155). The
// search says it does not read the messages (RG154). The list is polled every 30 s (D132); the thread is the page next
// to it. No rule here: apps/api decides, the agent reads. No amount, no rate (D48, D78).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useState, type FormEvent, type ReactNode } from "react";
import type { AgentConversationListResponse } from "@influx/contracts/backoffice-conversations";
import type { RelayResult } from "@influx/web-platform/relay-client";
import { useWindowSize } from "@/lib/small-window";
import { messages } from "@/messages/fr";
import {
  AWAITING_CLASSES,
  CENTRE_PLACEHOLDER_CLASSES,
  CHECK_INPUT_CLASSES,
  CHECK_ROW_CLASSES,
  CHOICES_CLASSES,
  conversationsGridClasses,
  GROUP_CLASSES,
  GROUP_TITLE_CLASSES,
  HINT_CLASSES,
  NOTE_CLASSES,
  ROW_HEAD_CLASSES,
  ROW_LINE_CLASSES,
  ROW_TITLE_CLASSES,
  ROWS_CLASSES,
  SEARCH_FORM_CLASSES,
  SEARCH_INPUT_CLASSES,
  TOOLS_CLASSES,
  UNREAD_LIST_CLASSES,
  centreColumnClasses,
  listColumnClasses,
  rowClasses,
  unreadClasses,
} from "./agent-conversations-classes";
import {
  groupsOf,
  moreWords,
  pageOf,
  POLL_MS,
  searchTermOf,
  threadOfPath,
  type AgentConversationRow,
  type Grouping,
} from "./agent-conversations-view";
import { SEARCH_ICON_CLASSES, SEARCH_PILL_CLASSES } from "./accounts-classes";
import { searchAgentConversations } from "./backoffice-api";
import { useAgentPoll } from "./use-agent-poll";
import { Button } from "./ui/Button";
import { EmptyState } from "./ui/EmptyState";
import { ClockIcon, SearchIcon } from "./ui/icons";
import { PageHeader } from "./ui/PageHeader";
import { SegmentedControl } from "./ui/SegmentedControl";
import { Skeleton } from "./ui/Skeleton";
import { StatusBadge } from "./ui/StatusBadge";
import { cn } from "./ui/class-names";

const t = messages.agentConversations;

/** What no read of the list is for: a term the relay cannot carry. */
const NO_LIST: RelayResult<AgentConversationListResponse> = {
  kind: "ok",
  data: { conversations: [], nextBefore: null },
};

/** The frame of the screen: the title, the list, and the page of the thread next to it. */
export function AgentConversationsFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const open = threadOfPath(pathname);
  return (
    <>
      {/* With a thread open the head gives its height to the thread from lg (J2): still the one h1, read, not drawn. */}
      <PageHeader
        title={t.title}
        lead={t.lead}
        className={open === null ? undefined : "lg:sr-only bo-small:sr-only"}
      />
      <div className={conversationsGridClasses(open !== null)}>
        <AgentConversationsList currentId={open?.id ?? null} />
        <div className={centreColumnClasses(open !== null)}>{children}</div>
      </div>
    </>
  );
}

function stateTone(state: AgentConversationRow["state"]) {
  switch (state) {
    case "open":
      return "info";
    case "active":
      return "success";
    case "paused":
      return "warning";
    case "closed":
    case "archived":
      return "neutral";
  }
}

function ConversationRowLink({
  row,
  current,
}: {
  row: AgentConversationRow;
  current: boolean;
}) {
  const partiesWords = `${row.brand} · ${row.creator}`;
  return (
    <Link
      href={row.href}
      aria-current={current ? "true" : undefined}
      data-conversation-kind={row.isDirect ? "direct" : "introduction"}
      className={rowClasses(current)}
    >
      <span className={ROW_HEAD_CLASSES}>
        <span className={ROW_TITLE_CLASSES}>{row.title}</span>
        {row.isDirect ? (
          <StatusBadge tone="neutral">{t.row.direct.badge}</StatusBadge>
        ) : null}
        {row.showState ? (
          <StatusBadge tone={stateTone(row.state)}>
            {row.stateWords}
          </StatusBadge>
        ) : null}
      </span>
      {row.isDirect ? null : (
        <span className={ROW_LINE_CLASSES}>{partiesWords}</span>
      )}
      {row.campaign === null ? null : (
        <span className={ROW_LINE_CLASSES}>{row.campaign}</span>
      )}
      {row.subject === null ? null : (
        <span className={ROW_LINE_CLASSES} data-conversation-subject="">
          {row.subject}
        </span>
      )}
      {row.dormantWords === null ? null : (
        <span className={ROW_LINE_CLASSES}>{row.dormantWords}</span>
      )}
      <span className={ROW_LINE_CLASSES}>{row.lastMessage}</span>
      {row.awaitingReply ? (
        <span className={AWAITING_CLASSES}>
          <ClockIcon aria-hidden="true" className={SEARCH_ICON_CLASSES} />
          {t.awaiting.badge}
          {row.awaitingWords === null ? null : ` ${row.awaitingWords}`}
        </span>
      ) : null}
      <span
        className={UNREAD_LIST_CLASSES}
        role="group"
        aria-label={t.row.unreadLabel}
      >
        {row.unread.map((space) => (
          <span key={space.space} className={unreadClasses(space.count)}>
            {space.words}
          </span>
        ))}
      </span>
    </Link>
  );
}

function AgentConversationsList({ currentId }: { currentId: string | null }) {
  const [typed, setTyped] = useState("");
  const [applied, setApplied] = useState("");
  const [awaiting, setAwaiting] = useState(false);
  const [grouping, setGrouping] = useState<Grouping>("date");
  // On a phone the list is one list of rows, not grouped (D58, vues-telephone §3).
  const phone = useWindowSize() === "small";

  const search = searchTermOf(applied);
  const term = search.kind === "term" ? search.term : "";
  const refused = search.kind === "refused";
  const read = useCallback(
    () =>
      refused
        ? Promise.resolve(NO_LIST)
        : searchAgentConversations({
            q: term,
            awaitingReply: awaiting,
          }),
    [refused, term, awaiting],
  );
  const { load, reload } = useAgentPoll(read, POLL_MS.list);

  function submit(event: FormEvent) {
    event.preventDefault();
    setApplied(typed);
  }
  function clear() {
    setTyped("");
    setApplied("");
  }

  const filtered = applied.trim() !== "" || awaiting;
  let body: ReactNode;
  if (refused) {
    body = (
      <p role="status" className={NOTE_CLASSES}>
        {t.search.plainOnly}
      </p>
    );
  } else if (load.phase === "loading") {
    body = <Skeleton shape="row" count={4} label={t.loading} />;
  } else if (load.phase !== "ready") {
    body = (
      <EmptyState
        kind="error"
        title={t.failed}
        live
        action={
          <Button variant="secondary" onClick={reload}>
            {t.retry}
          </Button>
        }
      />
    );
  } else {
    const page = pageOf(load.value);
    if (page.rows.length === 0) {
      body = filtered ? (
        <EmptyState
          kind="filtered"
          title={t.noResult.title(applied.trim())}
          live
          action={
            <Button variant="secondary" onClick={clear}>
              {t.noResult.clear}
            </Button>
          }
        />
      ) : (
        <EmptyState kind="empty" title={t.empty.title} body={t.empty.body} />
      );
    } else {
      body = (
        <>
          {groupsOf(page.rows, phone ? "date" : grouping).map((group) => (
            <div key={group.key} className={GROUP_CLASSES}>
              {group.title === null ? null : (
                <p className={GROUP_TITLE_CLASSES}>{group.title}</p>
              )}
              <div className={ROWS_CLASSES}>
                {group.rows.map((row) => (
                  <ConversationRowLink
                    key={row.id}
                    row={row}
                    current={row.id === currentId}
                  />
                ))}
              </div>
            </div>
          ))}
          {page.more ? <p className={NOTE_CLASSES}>{moreWords()}</p> : null}
        </>
      );
    }
  }

  return (
    <section
      aria-label={t.listLabel}
      className={listColumnClasses(currentId !== null)}
    >
      <div className={TOOLS_CLASSES}>
        <form
          role="search"
          noValidate
          autoComplete="off"
          onSubmit={submit}
          className={SEARCH_FORM_CLASSES}
        >
          <label
            className={cn(
              SEARCH_PILL_CLASSES,
              "w-full bo-small:min-h-(--size-touch-target)",
            )}
          >
            <SearchIcon aria-hidden="true" className={SEARCH_ICON_CLASSES} />
            <span className="sr-only">{t.search.label}</span>
            <input
              type="search"
              spellCheck={false}
              autoComplete="off"
              placeholder={t.search.placeholder}
              value={typed}
              aria-describedby="agent-conversations-search-hint"
              onChange={(event) => setTyped(event.currentTarget.value)}
              className={SEARCH_INPUT_CLASSES}
            />
          </label>
          <p id="agent-conversations-search-hint" className={HINT_CLASSES}>
            {t.search.hint}
          </p>
        </form>
        <div className={CHOICES_CLASSES}>
          <label className={CHECK_ROW_CLASSES}>
            <input
              type="checkbox"
              checked={awaiting}
              onChange={(event) => setAwaiting(event.currentTarget.checked)}
              className={CHECK_INPUT_CLASSES}
            />
            {t.awaiting.filter}
          </label>
          {phone ? null : (
            <SegmentedControl
              kind="radio"
              label={t.group.label}
              value={grouping}
              options={[
                { value: "date", label: t.group.byDate },
                { value: "campaign", label: t.group.byCampaign },
              ]}
              onChange={(value) =>
                setGrouping(value === "campaign" ? "campaign" : "date")
              }
            />
          )}
        </div>
      </div>
      {body}
    </section>
  );
}

/** What the centre column says while no thread is open. */
export function AgentConversationsPlaceholder() {
  return (
    <div className={CENTRE_PLACEHOLDER_CLASSES}>
      <EmptyState
        kind="empty"
        title={t.placeholder.title}
        body={t.placeholder.body}
      />
    </div>
  );
}
