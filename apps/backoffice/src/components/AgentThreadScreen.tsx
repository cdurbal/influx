"use client";

// The thread of an agent in three spaces, the page next to the list (docs/mvp/12 RG53 to RG57, RG123, RG153 to RG155;
// 17b §3.4.b; 20 §7.4, §7.5; D112, D132; archives/jalons/l4g/modele.md §2, §7; L4G-07). Three polls and one read: the frame (free,
// 15 s), the activity (free, 5 s) and ONE channel, read through the logged door on opening and again only when the
// activity says its last message moved. The thread opens on the space that has news. A participant reads without a
// reason screen: the notice « Lecture enregistrée » tells it. A thread the agent does not take part in shows the door of
// the reason first and calls NO channel and no activity before the choice (L4G-08); the reason then rides on every read.
// Writing is in the space on screen only, one draft per space kept above the spaces; the gestures sit under the head.
// Documents: the cards of the space and the deposit of an agent who takes part (L4I-06). The internal note and the alerts are other lines. No amount, no rate (D48, D78).
import Link from "next/link";
import { useCallback, useId, useState, type ReactNode } from "react";
import { useWindowSize } from "@/lib/small-window";
import { messages } from "@/messages/fr";
import type { AgentConversationFrame } from "@influx/contracts/backoffice-conversations";
import { AgentComposer } from "./AgentComposer";
import { AgentDocumentAdd, AgentDocumentDraft } from "./AgentDocumentAdd";
import { AgentRecapDialog } from "./AgentRecapDialog";
import { AgentThreadChannel } from "./AgentThreadChannel";
import {
  COMPOSER_CLASSES,
  COMPOSER_FAILED_CLASSES,
  COMPOSER_HINT_CLASSES,
  AGENTS_LIST_CLASSES,
  BACK_LINK_CLASSES,
  PHONE_ABSENT_CLASSES,
  PHONE_TABS_CLASSES,
  CONTEXT_CLASSES,
  CONTEXT_COLUMN_CLASSES,
  CONTEXT_FOLD_BODY_CLASSES,
  CONTEXT_FOLD_CLASSES,
  CONTEXT_SUMMARY_CLASSES,
  CONTEXT_TITLE_CLASSES,
  THREAD_CLASSES,
  THREAD_COLUMN_CLASSES,
  THREAD_GRID_CLASSES,
  THREAD_HEAD_CLASSES,
  THREAD_PARTIES_CLASSES,
  THREAD_TITLE_ROW_CLASSES,
  THREAD_TITLE_CLASSES,
} from "./agent-conversations-classes";
import { AGENT_CONVERSATIONS_LIST, POLL_MS } from "./agent-conversations-view";
import {
  composerAvailabilityOf,
  draftFlagsOf,
  spaceAnnouncementOf,
} from "./agent-composer-view";
import {
  agentNamesOf,
  contextOf,
  headerOf,
  isSpace,
  lastMessageAtOf,
  openingSpaceOf,
  spacesOf,
  stateToneOf,
  tabsOf,
  type MessageChannel,
} from "./agent-thread-view";
import { canProposeRecapOf } from "./agent-recap-view";
import { phoneThreadOf, type PhoneThread } from "./phone-thread-view";
import { parseMessageAnchor, type MessageAnchor } from "./message-anchor-view";
import {
  readAgentConversationActivity,
  readAgentConversationFrame,
} from "./backoffice-api";
import { ReadingReasonGate } from "./ReadingReasonGate";
import { type ReadAccess } from "./reading-gate-view";
import { useMe } from "./Shell";
import { ThreadGestures } from "./ThreadGestures";
import { Button } from "./ui/Button";
import { EmptyState } from "./ui/EmptyState";
import { ChevronLeftIcon, HandshakeIcon, LockIcon } from "./ui/icons";
import { useAnnouncer } from "./ui/Announcer";
import { PropertyList } from "./ui/PropertyList";
import { SegmentedControl } from "./ui/SegmentedControl";
import { Skeleton } from "./ui/Skeleton";
import { StatusBadge } from "./ui/StatusBadge";
import { useAgentComposer } from "./use-agent-composer";
import { useAgentDocumentDrafts } from "./use-agent-document-drafts";
import { useAgentPoll } from "./use-agent-poll";
import { useAgentRecapDraft } from "./use-agent-recap-draft";

const t = messages.agentThread;

function BackLink() {
  return (
    <Link href={AGENT_CONVERSATIONS_LIST} className={BACK_LINK_CLASSES}>
      <ChevronLeftIcon aria-hidden="true" className="size-(--size-icon-sm)" />
      {t.back}
    </Link>
  );
}

export function AgentThreadScreen({
  id,
  space,
}: {
  id: string;
  /** The space the address names (`/marque`, `/createur`), or null: the thread opens where the news is. */
  space: MessageChannel | null;
}) {
  const readFrame = useCallback(() => readAgentConversationFrame(id), [id]);
  const { load, reload, refresh } = useAgentPoll(
    readFrame,
    POLL_MS.conversation,
  );

  if (load.phase === "ready") {
    return (
      <AgentThreadBody
        key={id}
        frame={load.value.conversation}
        initialSpace={space}
        onChanged={refresh}
      />
    );
  }
  let body: ReactNode;
  if (load.phase === "loading") {
    body = <Skeleton shape="row" count={3} label={t.loading} />;
  } else if (load.phase === "missing") {
    body = <EmptyState kind="error" title={t.notFound} live />;
  } else {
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
  }
  return (
    <div className={THREAD_CLASSES}>
      <BackLink />
      {body}
    </div>
  );
}

/**
 * The properties of the thread. From `bo-wide` it is a column beside the thread (an `aside`); below, the same
 * properties are folded under the head (`folded`), so that the thread keeps the width (L4G-fix-1 J1).
 */
function ThreadContext({
  frame,
  folded,
}: {
  frame: AgentConversationFrame;
  folded: boolean;
}) {
  const names = agentNamesOf(frame);
  const list = (
    <PropertyList
      size="sm"
      labelWidth="compact"
      items={[
        ...contextOf(frame),
        {
          label: t.context.agents,
          value:
            names.length === 0 ? (
              t.context.noAgent
            ) : (
              <ul className={AGENTS_LIST_CLASSES}>
                {names.map((name, index) => (
                  <li key={name}>
                    {index === 0 && frame.ownerAgentFirstName !== null
                      ? `${name} (${t.context.owner.toLowerCase()})`
                      : name}
                  </li>
                ))}
              </ul>
            ),
        },
      ]}
    />
  );
  if (folded) {
    return (
      <details className={CONTEXT_FOLD_CLASSES} data-thread-context-fold="">
        <summary className={CONTEXT_SUMMARY_CLASSES}>{t.context.title}</summary>
        <div className={CONTEXT_FOLD_BODY_CLASSES}>{list}</div>
      </details>
    );
  }
  return (
    <div className={CONTEXT_COLUMN_CLASSES}>
      <aside aria-label={t.context.label} className={CONTEXT_CLASSES}>
        <h2 className={CONTEXT_TITLE_CLASSES}>{t.context.title}</h2>
        {list}
      </aside>
    </div>
  );
}

/** The head, the body of the thread and the context (beside it from `bo-wide`, folded under the head below). */
function ThreadFrame({
  frame,
  gestures,
  children,
}: {
  frame: AgentConversationFrame;
  gestures: ReactNode;
  children: ReactNode;
}) {
  const head = headerOf(frame);
  return (
    <div className={THREAD_GRID_CLASSES}>
      <div className={THREAD_COLUMN_CLASSES}>
        <BackLink />
        <div className={THREAD_HEAD_CLASSES}>
          <div className={THREAD_TITLE_ROW_CLASSES}>
            <h2 className={THREAD_TITLE_CLASSES}>{head.title}</h2>
            <StatusBadge tone={stateToneOf(frame.state)}>
              {messages.agentConversations.row.states[frame.state]}
            </StatusBadge>
          </div>
          <p className={THREAD_PARTIES_CLASSES}>
            <span>{head.parties}</span>
            {head.followedBy === null ? null : <span>{head.followedBy}</span>}
          </p>
        </div>
        <ThreadContext frame={frame} folded />
        {gestures}
        {children}
      </div>
      <ThreadContext frame={frame} folded={false} />
    </div>
  );
}

function AgentThreadBody({
  frame,
  initialSpace,
  onChanged,
}: {
  frame: AgentConversationFrame;
  initialSpace: MessageChannel | null;
  onChanged: () => void;
}) {
  // The read session is the one of the opening: the reads of this thread all carry it.
  const [readSessionId] = useState(frame.readSessionId);
  // The reason of a reader who does not take part: asked before any read, kept in memory for this screen only.
  const [access, setAccess] = useState<ReadAccess | null>(null);
  const [refused, setRefused] = useState(false);
  const phone = phoneThreadOf(useWindowSize(), frame);
  // A phone has no gesture on a thread: it says so under the context (D58, vues-telephone §3).
  const gestures = phone.gestures ? (
    <ThreadGestures frame={frame} onChanged={onChanged} />
  ) : (
    <p className={PHONE_ABSENT_CLASSES} data-phone-thread-absent="">
      {messages.phone.thread.absent}
    </p>
  );
  if (phone.reading === "workstation") {
    // A thread the agent does not take part in is not read on a phone: no door of the reason, no channel, no activity.
    return (
      <ThreadFrame frame={frame} gestures={null}>
        <EmptyState
          kind="empty"
          title={messages.phone.thread.workstationTitle}
          body={messages.phone.thread.workstationBody}
        />
      </ThreadFrame>
    );
  }
  if (!frame.isParticipant && access === null) {
    return (
      <ThreadFrame frame={frame} gestures={gestures}>
        <ReadingReasonGate
          frame={frame}
          refused={refused}
          onOpen={(chosen) => {
            setRefused(false);
            setAccess(chosen);
          }}
        />
      </ThreadFrame>
    );
  }
  return (
    <ThreadFrame frame={frame} gestures={gestures}>
      <ThreadSpaces
        frame={frame}
        readSessionId={readSessionId}
        initialSpace={initialSpace}
        phone={phone}
        access={frame.isParticipant ? null : access}
        onRefused={() => {
          setAccess(null);
          setRefused(true);
        }}
        onChanged={onChanged}
      />
    </ThreadFrame>
  );
}

function ThreadSpaces({
  frame,
  readSessionId,
  initialSpace,
  phone,
  access,
  onRefused,
  onChanged,
}: {
  frame: AgentConversationFrame;
  readSessionId: string;
  initialSpace: MessageChannel | null;
  phone: PhoneThread;
  access: ReadAccess | null;
  onRefused: () => void;
  onChanged: () => void;
}) {
  const me = useMe();
  const announce = useAnnouncer();
  const panelId = useId();
  // The message the address names (`#message-<id>`): the space it opens on is the one of the address, or « À trois ». The
  // hash survives the door of the reason (it is still in the address when this body mounts, after the frame is read).
  const [anchor] = useState<MessageAnchor | null>(() =>
    typeof window === "undefined"
      ? null
      : parseMessageAnchor(window.location.hash),
  );
  const [anchorSpace] = useState<MessageChannel | null>(() =>
    anchor === null ? null : (initialSpace ?? "common"),
  );
  const [opened, setOpened] = useState<MessageChannel | null>(
    initialSpace ?? anchorSpace,
  );
  const readActivity = useCallback(
    () => readAgentConversationActivity(frame.conversationId),
    [frame.conversationId],
  );
  const { load, online, reload, refresh } = useAgentPoll(
    readActivity,
    POLL_MS.channel,
  );
  // The drafts live above the spaces: a text stays where it was written when the agent changes space.
  const memory = useAgentComposer(frame.conversationId, refresh, onChanged);
  // The deposit of a document by the agent (L4I-06): every accepted one reads the documents of the spaces again.
  const [documentsRevision, setDocumentsRevision] = useState(0);
  const bumpDocuments = useCallback(() => {
    setDocumentsRevision((count) => count + 1);
    refresh();
  }, [refresh]);
  const documents = useAgentDocumentDrafts(
    frame.conversationId,
    bumpDocuments,
    onChanged,
  );
  // The recap an agent proposes in the common space (L4J-10): the four texts are kept above the spaces, the dialog is
  // opened from the common space only, and a proposal accepted reads the recap card and the activity again.
  const recap = useAgentRecapDraft(frame.conversationId, onChanged);
  const [recapOpen, setRecapOpen] = useState(false);
  const [recapsRevision, setRecapsRevision] = useState(0);

  if (load.phase !== "ready") {
    return load.phase === "loading" ? (
      <Skeleton shape="row" count={3} label={t.loading} />
    ) : (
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
  }
  const activity = load.value;
  // The thread opens on the space that has news, once; after that the agent's own choice stands.
  // A direct exchange has one space, its member's aparté: the address or the news never names another (RG150).
  const spaces = spacesOf(frame);
  const wanted = opened ?? openingSpaceOf(activity);
  const space =
    frame.kind === "direct" && !spaces.includes(wanted)
      ? (spaces[0] ?? wanted)
      : wanted;
  if (opened === null) {
    setOpened(space);
  }
  const availability = composerAvailabilityOf(frame);
  return (
    <>
      <SegmentedControl
        kind="tabs"
        label={t.tabsLabel}
        className={PHONE_TABS_CLASSES}
        value={space}
        options={tabsOf(activity, draftFlagsOf(memory.drafts), spaces).map(
          (tab) => ({
            ...tab,
            controls: panelId,
            icon: tab.isPrivate ? (
              <LockIcon
                aria-hidden="true"
                className="size-(--size-icon-sm) shrink-0"
              />
            ) : undefined,
          }),
        )}
        onChange={(value) => {
          if (isSpace(value)) {
            if (value !== space) {
              // 20 §7.8: the change of space is said, with who reads what is written there.
              announce(spaceAnnouncementOf(value, frame, availability.open));
            }
            setOpened(value);
          }
        }}
      />
      <AgentThreadChannel
        key={space}
        frame={frame}
        channel={space}
        readSessionId={readSessionId}
        lastMessageAt={lastMessageAtOf(activity, space)}
        viewerName={me.displayName}
        panelId={panelId}
        access={access}
        anchor={space === anchorSpace ? anchor : null}
        documentsRevision={documentsRevision}
        documentCards={phone.documents}
        recapsRevision={recapsRevision}
        onRefused={onRefused}
        composer={
          availability.open ? (
            <div className={COMPOSER_CLASSES}>
              {!phone.attach ||
              documents.drafts[space].phase === "none" ? null : (
                <AgentDocumentDraft
                  space={space}
                  draft={documents.drafts[space]}
                  online={online}
                  onDeposit={() => void documents.deposit(space)}
                  onRemove={() => documents.remove(space)}
                  onCancel={() => documents.cancel(space)}
                />
              )}
              <AgentComposer
                space={space}
                frame={frame}
                draft={memory.drafts[space]}
                online={online}
                buttonSize={phone.button}
                onEdit={(text) => memory.edit(space, text)}
                onSend={() => void memory.send(space)}
                onSendAnyway={() => void memory.sendAnyway(space)}
                onModify={() => memory.modify(space)}
              />
              {phone.attach ? (
                <div className={COMPOSER_FAILED_CLASSES}>
                  <AgentDocumentAdd
                    space={space}
                    frame={frame}
                    disabled={documents.drafts[space].phase !== "none"}
                    onAttach={(choice) => documents.attach(space, choice)}
                  />
                  {canProposeRecapOf(frame, space) ? (
                    <Button
                      variant="secondary"
                      icon={
                        <HandshakeIcon
                          aria-hidden="true"
                          className="size-(--size-icon-sm)"
                        />
                      }
                      onClick={() => setRecapOpen(true)}
                      data-agent-recap-open=""
                    >
                      {messages.agentRecap.open}
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : (
            <p className={COMPOSER_HINT_CLASSES} data-composer-closed="">
              {availability.words}
            </p>
          )
        }
      />
      <AgentRecapDialog
        open={phone.attach && recapOpen && canProposeRecapOf(frame, "common")}
        memory={recap}
        onClose={() => setRecapOpen(false)}
        onProposed={() => {
          setRecapsRevision((count) => count + 1);
          refresh();
        }}
      />
    </>
  );
}
