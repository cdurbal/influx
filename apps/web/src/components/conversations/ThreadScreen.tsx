"use client";

// A thread in its two spaces (docs/mvp/12 RG5 to RG7, RG14, RG28, RG31, RG32, RG41, RG53, RG54, RG123, RG129, RG141;
// 17 §4.7; 20 §7; D45 to D48, D78, D112; jalons/l4f line 06): the permanent header, the line of supervision, the
// selector « À trois » / « INFLUXX · en privé », the bubbles, the encarts. The page is the address of one space, the
// selector moves between them without leaving the screen. The frame and the messages are the API's (use-thread.ts,
// thread-view.ts); nothing is decided or counted here. The writing zone is line 07's, the information screen line 08's.
import type { ConversationFrame } from "@influx/contracts/conversations";
import { useLocale, useTranslations } from "next-intl";
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { BACK_ICON_CLASSES } from "@/components/account/account-classes";
import { REQUESTS_BACK_LINK_CLASSES } from "@/components/introductions/introductions-classes";
import type { Translate } from "@/components/introductions/applications-view";
import { revealedViewOf } from "@/components/introductions/acceptance-view";
import { useApplicationWords } from "@/components/introductions/use-application-words";
import { useMember } from "@/components/member/member-context";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { Notice } from "@/components/member/ui/Notice";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import {
  CheckIcon,
  ChevronLeftIcon,
  InfoIcon,
  LockIcon,
  PenLineIcon,
  ShieldCheckIcon,
} from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { memberPageHref, memberPagePath } from "@/lib/member-paths";
import { threadPageOf, type ConversationSpace } from "./conversations-view";
import {
  THREAD_BANNER_CLASSES,
  THREAD_BODY_CLASSES,
  THREAD_BUBBLE_FOOT_CLASSES,
  THREAD_BUBBLE_HEAD_CLASSES,
  THREAD_DAY_CLASSES,
  THREAD_DRAFT_MARK_CLASSES,
  THREAD_DETAIL_CLASSES,
  THREAD_EMPTY_CLASSES,
  THREAD_FACTS_CLASSES,
  THREAD_ICON_CLASSES,
  THREAD_LIST_CLASSES,
  THREAD_PRIVATE_BANNER_CLASSES,
  THREAD_PRIVATE_BANNER_ROW_CLASSES,
  THREAD_ROLE_MARK_CLASSES,
  THREAD_SHEET_CLASSES,
  THREAD_SHEET_LINES_CLASSES,
  THREAD_SYSTEM_CLASSES,
  THREAD_TAB_COUNT_CLASSES,
  THREAD_TABLIST_CLASSES,
  threadBubbleClasses,
  threadMessagesClasses,
  threadTabClasses,
} from "./thread-classes";
import { Composer } from "./Composer";
import { audienceOf, draftFlagsOf } from "./composer-view";
import { useComposer, type Composer as ComposerMemory } from "./use-composer";
import {
  agentsLineOf,
  channelOf,
  clockOf,
  closedAtOf,
  encartOf,
  entriesOf,
  hasPersonMessage,
  otherPartyOf,
  spaceAnnouncementOf,
  tabAfterKey,
  tabsOf,
  threadToneOf,
  unreadOf,
  type Say,
  type ThreadEntry,
  type Viewer,
} from "./thread-view";
import { useChannelMessages, useThreadFrame } from "./use-thread";
import { usePartySheet } from "./use-party-sheet";

const PANEL_ID = "thread-panel";
const SUPERVISION_ID = "thread-supervision";
const WHO_ID = "thread-who";
const SHEET_ID = "thread-sheet";

function tabIdOf(space: ConversationSpace): string {
  return `thread-tab-${space}`;
}

/** The translator of the thread as the pure functions take it. */
function useSay(): Say {
  const t = useTranslations("conversations.thread");
  return useCallback(
    (key, values) => t(key as Parameters<typeof t>[0], values),
    [t],
  );
}

export function ThreadScreen({
  space,
  id,
}: {
  space: ConversationSpace;
  id: string;
}) {
  const t = useTranslations("conversations.thread");
  const locale = useLocale() as AppLocale;
  const poll = useThreadFrame(id);
  const back = (
    <Link
      href={memberPageHref("introductionConversations", locale)}
      className={REQUESTS_BACK_LINK_CLASSES}
    >
      <span className="sr-only">{t("backPrefix")} </span>
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {t("back")}
    </Link>
  );
  const { load } = poll;
  if (load.phase === "ready" && load.value.status === "found") {
    return (
      <Thread
        frame={load.value.frame}
        initialSpace={space}
        id={id}
        back={back}
        online={poll.online}
        refresh={poll.refresh}
      />
    );
  }
  const title = t(space === "private" ? "titlePrivate" : "title");
  let body;
  if (load.phase === "loading") {
    body = <Skeleton shape="row" count={3} label={t("loading")} />;
  } else if (load.phase === "failed") {
    body = (
      <EmptyState
        kind="error"
        title={t("failed")}
        action={
          <Button variant="secondary" onClick={poll.reload}>
            {t("retry")}
          </Button>
        }
      />
    );
  } else {
    // A thread that is not the member's, that does not exist or whose identifier is none: the same page (RG34).
    body = (
      <EmptyState
        kind="empty"
        title={t("missing.title")}
        body={t("missing.body")}
        action={
          <ActionLink
            variant="go"
            href={memberPagePath("introductionConversations", locale)}
          >
            {t("missing.action")}
          </ActionLink>
        }
      />
    );
  }
  return (
    <PageFrame
      variant="narrow"
      data-conversation-thread={space}
      data-thread-missing={load.phase === "ready" ? "" : undefined}
    >
      <PageHeader title={title} above={back} />
      {body}
    </PageFrame>
  );
}

function Thread({
  frame,
  initialSpace,
  id,
  back,
  online,
  refresh,
}: {
  frame: ConversationFrame;
  initialSpace: ConversationSpace;
  id: string;
  back: React.ReactNode;
  online: boolean;
  refresh: () => void;
}) {
  const t = useTranslations("conversations.thread");
  const tList = useTranslations("conversations.list");
  const locale = useLocale() as AppLocale;
  const { me } = useMember();
  const say = useSay();
  const words = useApplicationWords();
  const announce = useAnnouncer();
  const viewer: Viewer = me.role === "advertiser" ? "advertiser" : "creator";
  const [space, setSpace] = useState<ConversationSpace>(initialSpace);
  const [supervisionOpen, setSupervisionOpen] = useState(false);
  const [whoOpen, setWhoOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const other = otherPartyOf(frame, viewer, say);
  const agents = agentsLineOf(frame, say, words.list);
  const composer = useComposer(id, refresh);
  const tabs = tabsOf(frame, draftFlagsOf(composer.drafts), say);

  const select = (next: ConversationSpace, focus: boolean) => {
    if (next !== space) {
      setSpace(next);
      // The address follows the space (RG135) without a navigation: the thread stays where it is.
      window.history.replaceState(
        null,
        "",
        memberPagePath(threadPageOf(next), locale, id),
      );
      announce(spaceAnnouncementOf(next, frame, viewer, say, words.list));
    }
    if (focus) {
      document.getElementById(tabIdOf(next))?.focus();
    }
  };
  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const next = tabAfterKey(space, event.key);
    if (next !== null) {
      event.preventDefault();
      select(next, true);
    }
  };

  const facts = (
    <div className={THREAD_FACTS_CLASSES} data-thread-facts="">
      <p data-thread-parties="">{t("header.withOther", { other })}</p>
      <p data-thread-agent="">{t("header.followedBy", { agents })}</p>
      <p data-thread-revealed="">
        {t("header.opened", { moment: words.moment(frame.revealedAt) })}
      </p>
    </div>
  );

  return (
    <PageFrame variant="narrow" data-conversation-thread={space}>
      <PageHeader
        title={frame.reference ?? t("title")}
        above={back}
        lead={frame.campaignTitle ?? t("header.untitled")}
        badges={
          <StatusBadge
            tone={threadToneOf(frame.state)}
            data-thread-state={frame.state}
          >
            {tList(`state.${frame.state}`)}
          </StatusBadge>
        }
        actions={
          <Button
            variant="secondary"
            aria-expanded={sheetOpen}
            aria-controls={SHEET_ID}
            onClick={() => setSheetOpen((open) => !open)}
            data-thread-sheet-toggle=""
          >
            {t(sheetOpen ? "sheet.close" : "sheet.open")}
          </Button>
        }
        meta={facts}
      />
      <PartySheet
        id={SHEET_ID}
        introductionId={frame.introductionId}
        otherName={frame.otherPartyName}
        open={sheetOpen}
      />
      {online ? null : (
        <Notice tone="warning" data-thread-offline="">
          {t("offline")}
        </Notice>
      )}
      <div className={THREAD_BANNER_CLASSES}>
        <Notice
          tone="info"
          size="strip"
          announce={false}
          data-thread-supervision=""
          action={
            <ActionLink
              aria-expanded={supervisionOpen}
              aria-controls={SUPERVISION_ID}
              aria-label={t("supervision.openLabel")}
              onClick={() => setSupervisionOpen((open) => !open)}
              data-thread-supervision-toggle=""
            >
              {t(supervisionOpen ? "supervision.close" : "supervision.open")}
            </ActionLink>
          }
        >
          {t("supervision.text")}
        </Notice>
        {supervisionOpen ? (
          <div
            id={SUPERVISION_ID}
            className={THREAD_DETAIL_CLASSES}
            data-thread-supervision-detail=""
          >
            <p className="font-semibold text-text-primary">
              {t("supervision.title")}
            </p>
            <ol className="list-decimal pl-5">
              {(["one", "two", "three", "four", "five"] as const).map((n) => (
                <li key={n}>{t(`supervision.points.${n}`)}</li>
              ))}
            </ol>
          </div>
        ) : null}
      </div>
      <div
        role="tablist"
        aria-label={t("tabs.label")}
        className={THREAD_TABLIST_CLASSES}
      >
        {tabs.map((tab) => {
          const selected = tab.space === space;
          return (
            <button
              key={tab.space}
              type="button"
              role="tab"
              id={tabIdOf(tab.space)}
              aria-selected={selected}
              aria-controls={PANEL_ID}
              aria-label={tab.name}
              tabIndex={selected ? 0 : -1}
              className={threadTabClasses(selected)}
              data-thread-tab={tab.space}
              onClick={() => select(tab.space, false)}
              onKeyDown={onTabKey}
            >
              {tab.space === "private" ? (
                <LockIcon aria-hidden="true" className={THREAD_ICON_CLASSES} />
              ) : null}
              <span aria-hidden="true">{tab.label}</span>
              {tab.draft ? (
                <span
                  aria-hidden="true"
                  className={THREAD_DRAFT_MARK_CLASSES}
                  data-thread-draft={tab.space}
                >
                  <PenLineIcon className={THREAD_ICON_CLASSES} />
                  {t("tabs.draft")}
                </span>
              ) : null}
              {tab.unread > 0 ? (
                <span
                  aria-hidden="true"
                  className={THREAD_TAB_COUNT_CLASSES}
                  data-thread-unread={tab.space}
                >
                  {tab.unread}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={PANEL_ID}
        aria-labelledby={tabIdOf(space)}
        className={THREAD_BANNER_CLASSES}
        data-thread-space={space}
      >
        {space === "private" ? (
          <div
            className={THREAD_PRIVATE_BANNER_CLASSES}
            data-thread-private-banner=""
          >
            <div className={THREAD_PRIVATE_BANNER_ROW_CLASSES}>
              <LockIcon aria-hidden="true" className={THREAD_ICON_CLASSES} />
              <p>{t("privateBanner.text", { other })}</p>
            </div>
            <p className="text-text-secondary" data-thread-private-agents="">
              {t("privateBanner.followedBy", { agents })}
            </p>
            <div>
              <ActionLink
                aria-expanded={whoOpen}
                aria-controls={WHO_ID}
                onClick={() => setWhoOpen((open) => !open)}
                data-thread-who-toggle=""
              >
                {t(whoOpen ? "privateBanner.close" : "privateBanner.open")}
              </ActionLink>
            </div>
            {whoOpen ? (
              <div
                id={WHO_ID}
                className={THREAD_DETAIL_CLASSES}
                data-thread-who=""
              >
                <ul className="list-disc pl-5">
                  {(["one", "two", "three", "four"] as const).map((n) => (
                    <li key={n}>{t(`privateBanner.points.${n}`, { other })}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
        <ChannelPane
          key={channelOf(space, viewer)}
          frame={frame}
          space={space}
          viewer={viewer}
          id={id}
          agents={agents}
          composer={composer}
          online={online}
          onRead={refresh}
          toPrivate={() => select("private", false)}
        />
      </div>
    </PageFrame>
  );
}

/** The sheet of the other party: what the reveal showed of them, read when it is first opened. */
function PartySheet({
  id,
  introductionId,
  otherName,
  open,
}: {
  id: string;
  introductionId: string;
  otherName: string | null;
  open: boolean;
}) {
  const t = useTranslations("conversations.thread");
  const tAcceptance = useTranslations("introductions.acceptance");
  const words = useApplicationWords();
  const load = usePartySheet(introductionId, open);
  const translate = useCallback<Translate>(
    (key, values) =>
      tAcceptance(key as Parameters<typeof tAcceptance>[0], values),
    [tAcceptance],
  );
  let body = null;
  if (load.phase === "loading") {
    body = <p>{t("sheet.loading")}</p>;
  } else if (load.phase === "failed") {
    body = <p>{t("sheet.failed")}</p>;
  } else {
    const view = revealedViewOf(
      load.value.revealed,
      { brandName: otherName, creatorAlias: otherName },
      translate,
      words,
    );
    body = (
      <>
        <p className="font-semibold text-text-primary">{view.partyLabel}</p>
        <p data-thread-sheet-name="">{view.name}</p>
        {view.interlocutor === null ? null : <p>{view.interlocutor}</p>}
        {view.lines.length === 0 ? null : (
          <ul
            className={THREAD_SHEET_LINES_CLASSES}
            aria-label={t("sheet.networks")}
          >
            {view.lines.map((line) => (
              <li key={line.network}>
                {line.network}
                {line.followers === null ? null : ` · ${line.followers}`}
              </li>
            ))}
          </ul>
        )}
        <p className={THREAD_SHEET_LINES_CLASSES}>{t("sheet.noContact")}</p>
      </>
    );
  }
  return (
    <div
      id={id}
      hidden={!open}
      className={THREAD_SHEET_CLASSES}
      data-thread-sheet=""
    >
      {body}
    </div>
  );
}

/** Keeps a scrolling box at its end while the reader is at its end; an older page added above moves nothing. */
function useStickToEnd(lastKey: string | null) {
  const box = useRef<HTMLDivElement | null>(null);
  const atEnd = useRef(true);
  const setBox = useCallback((element: HTMLDivElement | null) => {
    box.current = element;
  }, []);
  const onScroll = useCallback(() => {
    const element = box.current;
    if (element !== null) {
      atEnd.current =
        element.scrollHeight - element.scrollTop - element.clientHeight < 48;
    }
  }, []);
  useLayoutEffect(() => {
    const element = box.current;
    if (element !== null && atEnd.current) {
      element.scrollTop = element.scrollHeight;
    }
  }, [lastKey]);
  return { setBox, onScroll };
}

/** One space: its messages, its encart. A new instance per channel, so that no message of one is ever shown in the other. */
function ChannelPane({
  frame,
  space,
  viewer,
  id,
  agents,
  composer,
  online,
  onRead,
  toPrivate,
}: {
  frame: ConversationFrame;
  space: ConversationSpace;
  viewer: Viewer;
  id: string;
  agents: string;
  composer: ComposerMemory;
  online: boolean;
  onRead: () => void;
  toPrivate: () => void;
}) {
  const t = useTranslations("conversations.thread");
  const locale = useLocale();
  const say = useSay();
  const clock = useMemo(() => clockOf(locale), [locale]);
  const channel = channelOf(space, viewer);
  const messages = useChannelMessages(
    id,
    channel,
    unreadOf(frame, space),
    onRead,
  );
  const { held } = messages;
  const entries = useMemo(
    () => entriesOf(space, held.messages, frame, viewer, clock, say),
    [space, held.messages, frame, viewer, clock, say],
  );
  const encart = encartOf(frame, space, closedAtOf(held.messages), clock);
  const words = useApplicationWords();
  const send = async () => {
    // the channel of the send is the channel of the space on screen, taken here, at the gesture (RG121)
    if (await composer.send(space, channel)) {
      messages.refresh();
      onRead();
    }
  };
  const lastKey = held.messages[held.messages.length - 1]?.messageId ?? null;
  const { setBox, onScroll } = useStickToEnd(lastKey);

  let body;
  if (messages.phase === "loading") {
    body = <Skeleton shape="row" count={3} label={t("messages.loading")} />;
  } else if (messages.phase === "failed") {
    body = (
      <EmptyState
        kind="error"
        title={t("messages.failed")}
        action={
          <Button variant="secondary" onClick={messages.reload}>
            {t("retry")}
          </Button>
        }
      />
    );
  } else {
    const invite =
      encart === null && !hasPersonMessage(held.messages)
        ? space === "private"
          ? t(
              viewer === "advertiser"
                ? "empty.privateAdvertiser"
                : "empty.privateCreator",
            )
          : t("empty.invite", { agents })
        : null;
    body = (
      <>
        {held.mayHaveEarlier ? (
          <div>
            <ActionLink onClick={messages.loadEarlier} data-thread-earlier="">
              {t(
                messages.earlierBusy
                  ? "messages.earlierBusy"
                  : "messages.earlier",
              )}
            </ActionLink>
          </div>
        ) : null}
        <ol className={THREAD_LIST_CLASSES} data-thread-list="">
          {entries.map((entry) => (
            <EntryLine key={entry.key} entry={entry} />
          ))}
        </ol>
        {invite === null ? null : (
          <p className={THREAD_EMPTY_CLASSES} data-thread-invite="">
            {invite}
          </p>
        )}
      </>
    );
  }

  return (
    <>
      <div
        ref={setBox}
        onScroll={onScroll}
        role="log"
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region is reached by keyboard (WCAG 2.1.1)
        tabIndex={0}
        aria-label={t(
          space === "private" ? "messages.private" : "messages.common",
        )}
        className={threadMessagesClasses(space)}
        data-thread-messages={space}
      >
        {body}
      </div>
      {encart === null ? null : (
        <Notice
          tone={encart.kind === "paused" ? "warning" : "info"}
          announce={false}
          data-thread-encart={encart.kind}
          action={
            encart.toPrivate ? (
              <ActionLink
                variant="go"
                onClick={toPrivate}
                data-thread-encart-private=""
              >
                {t("encart.toPrivate")}
              </ActionLink>
            ) : undefined
          }
        >
          {say(`encart.${encart.key}`, encart.values)}
        </Notice>
      )}
      {encart === null ? (
        <Composer
          space={space}
          audience={audienceOf(space, frame, viewer, say, words.list)}
          draft={composer.drafts[space]}
          online={online}
          say={say}
          onEdit={(text) => composer.edit(space, text)}
          onSend={() => void send()}
        />
      ) : null}
    </>
  );
}

/** One line of the thread: a day, a message of the system (no bubble), or a bubble. */
function EntryLine({ entry }: { entry: ThreadEntry }) {
  const t = useTranslations("conversations.thread");
  if (entry.kind === "day") {
    return (
      <li className={THREAD_DAY_CLASSES} data-thread-day="">
        {entry.label}
      </li>
    );
  }
  if (entry.kind === "system") {
    return (
      <li className={THREAD_SYSTEM_CLASSES} data-thread-system="">
        <InfoIcon aria-hidden="true" className={THREAD_ICON_CLASSES} />
        <span>{entry.text}</span>
        <span>{entry.time}</span>
      </li>
    );
  }
  return (
    <li
      className={threadBubbleClasses(entry.side)}
      data-thread-bubble={entry.side}
    >
      <div className={THREAD_BUBBLE_HEAD_CLASSES}>
        <span>{entry.author}</span>
        {entry.role === null ? null : (
          <span className={THREAD_ROLE_MARK_CLASSES} data-thread-role="">
            {entry.side === "agent" ? (
              <ShieldCheckIcon
                aria-hidden="true"
                className={THREAD_ICON_CLASSES}
              />
            ) : null}
            {entry.role}
          </span>
        )}
      </div>
      <p className={THREAD_BODY_CLASSES}>{entry.body}</p>
      <div className={THREAD_BUBBLE_FOOT_CLASSES}>
        <span>{entry.time}</span>
        {entry.read ? (
          <span data-thread-read="">
            <CheckIcon aria-hidden="true" className={THREAD_ICON_CLASSES} />
            {t("bubble.read")}
          </span>
        ) : null}
      </div>
    </li>
  );
}
