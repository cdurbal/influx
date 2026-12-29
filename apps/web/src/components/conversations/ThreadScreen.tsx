"use client";

// A thread in its two spaces (docs/mvp/12 RG5 to RG7, RG14, RG28, RG31, RG32, RG41, RG53, RG54, RG123, RG129, RG141;
// 17 §4.7; 20 §7; D45 to D48, D78, D112; archives/jalons/l4f line 06 and 08): the permanent header, the line of supervision, the
// selector « À trois » / « INFLUXX · en privé », the bubbles, the encarts. The page is the address of one space, the
// selector moves between them without leaving the screen. The frame and the messages are the API's (use-thread.ts,
// thread-view.ts); nothing is decided or counted here. The writing zone is line 07's, the information screen and « Qui peut lire ? » line 08's.
import type { ConversationFrame } from "@influx/contracts/conversations";
import { useLocale, useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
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
  THREAD_BUBBLE_ACTIONS_CLASSES,
  THREAD_BUBBLE_FOOT_CLASSES,
  THREAD_BUBBLE_HEAD_CLASSES,
  THREAD_DAY_CLASSES,
  THREAD_DRAFT_MARK_CLASSES,
  THREAD_EMPTY_CLASSES,
  THREAD_ENCART_CLASSES,
  THREAD_ENCART_DRAFT_CLASSES,
  THREAD_ENCART_DRAFT_FIELD_CLASSES,
  THREAD_FACTS_CLASSES,
  THREAD_FRAME_CLASSES,
  THREAD_ICON_CLASSES,
  THREAD_LIST_CLASSES,
  THREAD_PANEL_CLASSES,
  THREAD_PRIVATE_BANNER_CLASSES,
  THREAD_PRIVATE_BANNER_FOOT_CLASSES,
  THREAD_PRIVATE_BANNER_ROW_CLASSES,
  THREAD_ROLE_MARK_CLASSES,
  THREAD_SHEET_CLASSES,
  THREAD_SHEET_LINES_CLASSES,
  THREAD_SUPERVISION_CLASSES,
  THREAD_SYSTEM_CLASSES,
  THREAD_TAB_COUNT_CLASSES,
  THREAD_TABLIST_CLASSES,
  threadBubbleClasses,
  threadMessagesClasses,
  threadRoomClasses,
  threadTabClasses,
} from "./thread-classes";
import { Composer } from "./Composer";
import { DocumentCard, DocumentViewer, DocumentsSection } from "./DocumentCard";
import { documentEntryOf, type DocumentEntry } from "./document-card-view";
import {
  useDocumentDrafts,
  type DocumentDraftMemory,
} from "./use-document-draft";
import { useDocuments } from "./use-documents";
import type { MemberDocument } from "@influx/contracts/message-document";
import { ThreadHeader } from "./ThreadHeader";
import { SafetyDialog, type SafetyTarget } from "./SafetyDialog";
import { SAFETY_HEADING_ID, SafetySection } from "./SafetySection";
import type { SafetyMode } from "./safety-view";
import { useSafety, type Safety } from "./use-safety";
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
import { useSupervisionNotice } from "./use-supervision-notice";
import { SupervisionNotice } from "./SupervisionNotice";
import { WhoCanRead } from "./WhoCanRead";
import { RecapSection } from "./RecapSection";
import { usePartySheet } from "./use-party-sheet";

const PANEL_ID = "thread-panel";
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
  // a direct exchange with INFLUXX has one space, the member's own (L4J, 12 RG150): whatever address was opened
  const direct = frame.kind === "direct";
  const [space, setSpace] = useState<ConversationSpace>(
    direct ? "private" : initialSpace,
  );
  // « Qui peut lire ? »: the dialog of the space it was asked from, none while closed
  const [whoOpen, setWhoOpen] = useState<ConversationSpace | null>(null);
  const notice = useSupervisionNotice();
  const { reload: reloadNotice } = notice;
  const [sheetOpen, setSheetOpen] = useState(false);
  // the « Un souci ? » link of the header: opens the sheet, then the focus goes to the title of the safety section
  const [safetyFocus, setSafetyFocus] = useState(0);
  useEffect(() => {
    if (safetyFocus > 0) document.getElementById(SAFETY_HEADING_ID)?.focus();
  }, [safetyFocus]);

  const other = otherPartyOf(frame, viewer, say);
  const agents = agentsLineOf(frame, say, words.list);
  const onRefused = useCallback(() => {
    // a refusal says the state changed (RG39): the frame is read again, and whether the notice is due with it
    refresh();
    reloadNotice();
  }, [refresh, reloadNotice]);
  const composer = useComposer(id, onRefused);
  const documents = useDocuments(id);
  const { refresh: refreshDocuments } = documents;
  const documentDrafts = useDocumentDrafts(id, refreshDocuments, onRefused);
  const [viewed, setViewed] = useState<DocumentEntry | null>(null);
  const documentList: readonly MemberDocument[] | null =
    documents.load.phase === "ready" ? documents.load.value : null;
  const panelEntries = useMemo(
    () =>
      (documentList ?? [])
        .flatMap((document) => {
          const entry = documentEntryOf(document, {
            say,
            other,
            day: clockOf(locale).day,
          });
          return entry === null ? [] : [entry];
        })
        .sort((a, b) => a.at.localeCompare(b.at)),
    [documentList, say, other, locale],
  );
  const safety = useSafety(id, frame.commonWriteRefusal, refresh);
  const [target, setTarget] = useState<SafetyTarget>({
    opening: 0,
    mode: "report",
  });
  const [safetyOpen, setSafetyOpen] = useState(false);
  const askSafety = (mode: SafetyMode, messageId?: string) => {
    safety.loadReasons();
    setTarget((current) => ({
      opening: current.opening + 1,
      mode,
      ...(messageId === undefined ? {} : { messageId }),
    }));
    setSafetyOpen(true);
  };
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

  // « INFLUXX vous répond ici » (12 RG149): no agent is named in the header of a direct exchange, no other party exists
  const facts = direct ? (
    <div className={THREAD_FACTS_CLASSES} data-thread-facts="">
      <p data-thread-direct-answer="">{t("direct.answersHere")}</p>
    </div>
  ) : (
    <div className={THREAD_FACTS_CLASSES} data-thread-facts="">
      <p data-thread-parties="">{t("header.withOther", { other })}</p>
      <p data-thread-agent="">{t("header.followedBy", { agents })}</p>
      <p data-thread-revealed="">
        {frame.revealedAt === null
          ? null
          : t("header.opened", { moment: words.moment(frame.revealedAt) })}
      </p>
    </div>
  );

  return (
    <PageFrame
      variant="narrow"
      className={THREAD_FRAME_CLASSES}
      data-conversation-thread={space}
    >
      <ThreadHeader
        title={
          direct
            ? (frame.subject ?? t("direct.untitled"))
            : (frame.reference ?? t("title"))
        }
        above={back}
        lead={
          direct
            ? t("direct.outsideCampaign")
            : (frame.campaignTitle ?? t("header.untitled"))
        }
        badges={
          <StatusBadge
            tone={threadToneOf(frame.state)}
            data-thread-state={frame.state}
          >
            {tList(`state.${frame.state}`)}
          </StatusBadge>
        }
        actions={
          <>
            <ActionLink
              aria-controls={SHEET_ID}
              onClick={() => {
                setSheetOpen(true);
                setSafetyFocus((n) => n + 1);
              }}
              data-thread-safety-link=""
            >
              {t("safety.headerLink")}
            </ActionLink>
            <Button
              variant="secondary"
              aria-expanded={sheetOpen}
              aria-controls={SHEET_ID}
              onClick={() => setSheetOpen((open) => !open)}
              data-thread-sheet-toggle=""
            >
              {t(
                sheetOpen
                  ? direct
                    ? "direct.sheet.close"
                    : "sheet.close"
                  : direct
                    ? "direct.sheet.open"
                    : "sheet.open",
              )}
            </Button>
          </>
        }
        meta={facts}
      />
      <PartySheet
        id={SHEET_ID}
        introductionId={frame.introductionId ?? ""}
        otherName={frame.otherPartyName}
        direct={direct}
        open={sheetOpen}
        documents={
          <DocumentsSection
            entries={panelEntries}
            phase={documents.load.phase}
            onOpen={setViewed}
          />
        }
        safety={
          <SafetySection
            conversationId={id}
            safety={safety}
            canBlock={!direct}
            onAsk={(mode) => askSafety(mode)}
          />
        }
      />
      {online ? null : (
        <Notice tone="warning" data-thread-offline="">
          {t("offline")}
        </Notice>
      )}
      {direct ? null : (
        <div className={THREAD_BANNER_CLASSES}>
          <Notice
            tone="info"
            size="strip"
            announce={false}
            className={THREAD_SUPERVISION_CLASSES}
            data-thread-supervision=""
            action={
              <ActionLink
                aria-haspopup="dialog"
                aria-label={t("supervision.open")}
                onClick={() => setWhoOpen("common")}
                data-thread-supervision-toggle=""
              >
                <span className="max-lg:hidden">{t("supervision.open")}</span>
                <span className="lg:hidden">{t("supervision.openShort")}</span>
              </ActionLink>
            }
          >
            {/* below lg the line is one: the sentence that says who follows, the five points one touch away (RG31) */}
            <span className="max-lg:hidden">{t("supervision.text")}</span>
            <span className="lg:hidden">{t("supervision.short")}</span>
          </Notice>
        </div>
      )}
      {direct ? null : (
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
                  <LockIcon
                    aria-hidden="true"
                    className={THREAD_ICON_CLASSES}
                  />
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
      )}
      <div
        role={direct ? "region" : "tabpanel"}
        id={PANEL_ID}
        aria-labelledby={direct ? undefined : tabIdOf(space)}
        aria-label={direct ? t("direct.panel") : undefined}
        className={THREAD_PANEL_CLASSES}
        data-thread-space={space}
      >
        <ChannelPane
          key={channelOf(space, viewer)}
          frame={frame}
          space={space}
          viewer={viewer}
          id={id}
          agents={agents}
          direct={direct}
          composer={composer}
          documentList={documentList}
          documentDrafts={documentDrafts}
          onOpenDocument={setViewed}
          safety={safety}
          online={online}
          onRead={refresh}
          onAsk={askSafety}
          toPrivate={() => select("private", false)}
          banner={
            space === "private" && !direct ? (
              <div
                className={THREAD_PRIVATE_BANNER_CLASSES}
                data-thread-private-banner=""
              >
                <div className={THREAD_PRIVATE_BANNER_ROW_CLASSES}>
                  <LockIcon
                    aria-hidden="true"
                    className={THREAD_ICON_CLASSES}
                  />
                  <p>{t("privateBanner.text", { other })}</p>
                </div>
                <div className={THREAD_PRIVATE_BANNER_FOOT_CLASSES}>
                  <p
                    className="text-text-secondary"
                    data-thread-private-agents=""
                  >
                    {t("privateBanner.followedBy", { agents })}
                  </p>
                  <ActionLink
                    aria-haspopup="dialog"
                    aria-label={t("privateBanner.open")}
                    onClick={() => setWhoOpen("private")}
                    data-thread-who-toggle=""
                  >
                    <span className="max-lg:hidden">
                      {t("privateBanner.open")}
                    </span>
                    <span className="lg:hidden">
                      {t("privateBanner.openShort")}
                    </span>
                  </ActionLink>
                </div>
              </div>
            ) : null
          }
        />
      </div>
      <DocumentViewer entry={viewed} onClose={() => setViewed(null)} />
      <WhoCanRead
        space={whoOpen ?? space}
        other={other}
        open={whoOpen !== null}
        onClose={() => setWhoOpen(null)}
      />
      <SafetyDialog
        target={target}
        open={safetyOpen}
        onClose={() => setSafetyOpen(false)}
        safety={safety}
      />
      <SupervisionNotice
        version={notice.due}
        busy={notice.busy}
        failed={notice.failed}
        onAcknowledge={notice.acknowledge}
      />
    </PageFrame>
  );
}

/** The sheet of the other party: what the reveal showed of them, read when it is first opened. */
function PartySheet({
  id,
  introductionId,
  otherName,
  direct,
  open,
  documents,
  safety,
}: {
  id: string;
  introductionId: string;
  otherName: string | null;
  /** A direct exchange has no other party: the sheet holds the documents and the way to report, nothing more. */
  direct: boolean;
  open: boolean;
  /** The documents of the exchange (RG66): under the sheet, before what the party may do. */
  documents: ReactNode;
  /** What the party may do about this exchange (report, block): under the sheet once it is read. */
  safety: ReactNode;
}) {
  const t = useTranslations("conversations.thread");
  const tAcceptance = useTranslations("introductions.acceptance");
  const words = useApplicationWords();
  const load = usePartySheet(introductionId, open && !direct);
  const translate = useCallback<Translate>(
    (key, values) =>
      tAcceptance(key as Parameters<typeof tAcceptance>[0], values),
    [tAcceptance],
  );
  let body = null;
  if (direct) {
    body = null;
  } else if (load.phase === "loading") {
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
      {documents}
      {safety}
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
  direct,
  composer,
  documentList,
  documentDrafts,
  onOpenDocument,
  safety,
  online,
  onRead,
  onAsk,
  toPrivate,
  banner,
}: {
  frame: ConversationFrame;
  space: ConversationSpace;
  viewer: Viewer;
  id: string;
  agents: string;
  /** The exchange is a direct one with INFLUXX (L4J): one space, no banner of aparté, no other party named. */
  direct: boolean;
  composer: ComposerMemory;
  /** The documents the API served, or null while they are not known (the system lines stay until then). */
  documentList: readonly MemberDocument[] | null;
  documentDrafts: DocumentDraftMemory;
  onOpenDocument: (entry: DocumentEntry) => void;
  safety: Safety;
  online: boolean;
  onRead: () => void;
  /** Opens the dialog of a report (of a message when its id is given), of a block or of a lifting. */
  onAsk: (mode: SafetyMode, messageId?: string) => void;
  toPrivate: () => void;
  /** The banner of the aparté, inside the frame of its room (20 §7.5); none in the common space. */
  banner: ReactNode;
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
    () =>
      entriesOf(space, held.messages, frame, viewer, clock, say, documentList),
    [space, held.messages, frame, viewer, clock, say, documentList],
  );
  const encart = encartOf(frame, space, closedAtOf(held.messages), clock);
  const words = useApplicationWords();
  const send = async (anyway: boolean) => {
    // the channel of the send is the channel of the space on screen, taken here, at the gesture (RG121)
    const accepted = anyway
      ? await composer.sendAnyway(space, channel)
      : await composer.send(space, channel);
    if (accepted) {
      messages.refresh();
      onRead();
    }
  };
  const depositDocument = async () => {
    // the channel of the deposit is the channel of the space on screen, taken here, at the gesture (RG120)
    const accepted = await documentDrafts.deposit(space, channel);
    if (accepted) {
      messages.refresh();
      onRead();
    }
  };
  const lastEntry = entries[entries.length - 1];
  const lastKey = lastEntry === undefined ? null : lastEntry.key;
  const { setBox, onScroll } = useStickToEnd(lastKey);
  const draftId = useId();
  const draft = composer.drafts[space].text;
  // a state that closes the writing zone while the reader is in it is announced and takes the focus (L4FU-J1); one that
  // is already there when the space opens leaves the focus where it was
  const encartBox = useRef<HTMLDivElement | null>(null);
  const encartKind = encart === null ? null : encart.kind;
  const seenKind = useRef(encartKind);
  useEffect(() => {
    const before = seenKind.current;
    seenKind.current = encartKind;
    if (before === null && encartKind !== null) {
      encartBox.current?.focus();
    }
  }, [encartKind]);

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
        ? direct
          ? t("empty.direct")
          : space === "private"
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
        {/* the log is the list once loaded: only the messages that arrive after it are announced (L4FU-J4) */}
        <div role="log">
          <ol className={THREAD_LIST_CLASSES} data-thread-list="">
            {entries.map((entry) => (
              <EntryLine
                key={entry.key}
                entry={entry}
                onOpenDocument={onOpenDocument}
                onReport={(messageId) => onAsk("report", messageId)}
              />
            ))}
          </ol>
        </div>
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
      <div className={threadRoomClasses(direct ? "common" : space)}>
        {banner}
        {space === "common" && !direct ? (
          <RecapSection
            conversationId={id}
            frame={frame}
            viewer={viewer}
            other={otherPartyOf(frame, viewer, say)}
            say={say}
            online={online}
            onAgreed={() => {
              messages.refresh();
              onRead();
            }}
          />
        ) : null}
        <div
          ref={setBox}
          onScroll={onScroll}
          role="region"
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region is reached by keyboard (WCAG 2.1.1)
          tabIndex={0}
          aria-busy={messages.phase === "loading" ? true : undefined}
          aria-label={t(
            direct
              ? "messages.direct"
              : space === "private"
                ? "messages.private"
                : "messages.common",
          )}
          className={threadMessagesClasses(direct ? "common" : space)}
          data-thread-messages={space}
        >
          {body}
        </div>
      </div>
      {encart === null ? null : (
        <div
          ref={encartBox}
          tabIndex={-1}
          className={THREAD_ENCART_CLASSES}
          data-thread-encart-box=""
        >
          <Notice
            tone={encart.kind === "paused" ? "warning" : "info"}
            size="strip"
            data-thread-encart={encart.kind}
            action={
              encart.toPrivate ||
              (encart.kind === "blocked" && safety.block?.liftAllowed) ? (
                <span className="flex flex-wrap items-center gap-3">
                  {encart.kind === "blocked" && safety.block?.liftAllowed ? (
                    <ActionLink
                      aria-haspopup="dialog"
                      onClick={() => onAsk("lift")}
                      data-thread-encart-lift=""
                    >
                      {t("safety.lift.open")}
                    </ActionLink>
                  ) : null}
                  {encart.toPrivate ? (
                    <ActionLink
                      variant="go"
                      onClick={toPrivate}
                      data-thread-encart-private=""
                    >
                      {t("encart.toPrivate")}
                    </ActionLink>
                  ) : null}
                </span>
              ) : undefined
            }
          >
            {say(`encart.${encart.key}`, encart.values)}
          </Notice>
          {draft === "" ? null : (
            <div className={THREAD_ENCART_DRAFT_CLASSES}>
              <label htmlFor={draftId} className="font-semibold">
                {t("encart.draftKept")}
              </label>
              <textarea
                id={draftId}
                readOnly
                rows={2}
                value={draft}
                className={THREAD_ENCART_DRAFT_FIELD_CLASSES}
                data-thread-encart-draft=""
              />
            </div>
          )}
        </div>
      )}
      {encart === null ? (
        <Composer
          space={space}
          direct={direct}
          audience={
            direct
              ? say("composer.audience.direct")
              : audienceOf(space, frame, viewer, say, words.list)
          }
          draft={composer.drafts[space]}
          online={online}
          say={say}
          list={words.list}
          onEdit={(text) => composer.edit(space, text)}
          onSend={() => void send(false)}
          onAmend={() => composer.amend(space)}
          onSendAnyway={() => void send(true)}
          documentDraft={documentDrafts.drafts[space]}
          documentList={documentList}
          onAttachDocument={(choice) => documentDrafts.attach(space, choice)}
          onDepositDocument={() => void depositDocument()}
          onRemoveDocument={() => documentDrafts.remove(space)}
          onCancelDocument={() => documentDrafts.cancel(space)}
        />
      ) : null}
    </>
  );
}

/** One line of the thread: a day, a message of the system (no bubble), or a bubble. */
function EntryLine({
  entry,
  onOpenDocument,
  onReport,
}: {
  entry: ThreadEntry;
  onOpenDocument: (entry: DocumentEntry) => void;
  /** « Signaler » on a message of the other party or of an agent (RG79); the reader's own has none. */
  onReport: (messageId: string) => void;
}) {
  const t = useTranslations("conversations.thread");
  if (entry.kind === "day") {
    return (
      <li className={THREAD_DAY_CLASSES} data-thread-day="">
        {entry.label}
      </li>
    );
  }
  if (entry.kind === "document") {
    return <DocumentCard entry={entry} onOpen={onOpenDocument} />;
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
        {entry.side === "self" ? null : (
          <span className={THREAD_BUBBLE_ACTIONS_CLASSES}>
            <ActionLink
              aria-haspopup="dialog"
              aria-label={t("safety.report.openMessageLabel", {
                author: entry.author,
              })}
              onClick={() => onReport(entry.key)}
              data-thread-report-message=""
            >
              {t("safety.report.openMessage")}
            </ActionLink>
          </span>
        )}
      </div>
    </li>
  );
}
