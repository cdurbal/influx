"use client";

// ONE space of a thread, on screen (docs/mvp/12 RG53 to RG57, RG153; 17b §3.4.b; 20 §7.5; D112, D132; L4G-07): who reads
// it, the notice « Lecture enregistrée », the messages in plain text with their author and their role written on each, the
// older ones on request. The component is keyed by its channel: a space the agent has not opened is never read. The
// reader's own messages are on the right. Every text is a text node (never markup), its line breaks kept by the style.
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { messages } from "@/messages/fr";
import type { AgentConversationFrame } from "@influx/contracts/backoffice-conversations";
import {
  documentEntriesOf,
  threadLinesOf,
  type AgentDocumentEntry,
} from "./agent-document-view";
import {
  AUDIENCE_CLASSES,
  AUDIENCE_PRIVATE_CLASSES,
  BUBBLE_AUTHOR_CLASSES,
  BUBBLE_BODY_CLASSES,
  BUBBLE_HEAD_CLASSES,
  BUBBLE_ROLE_CLASSES,
  BUBBLE_TIME_CLASSES,
  COMPOSER_ICON_CLASSES,
  DAY_CLASSES,
  EMPTY_SPACE_CLASSES,
  MESSAGES_CLASSES,
  MESSAGES_FRAME_CLASSES,
  NEWS_BUTTON_CLASSES,
  PINNED_CLASSES,
  SYSTEM_CLASSES,
  bubbleClasses,
  panelClasses,
} from "./agent-conversations-classes";
import {
  audienceOf,
  closedAtOf,
  emptyChannelWords,
  entriesOf,
  loggedWords,
  newsWords,
  stateBandOf,
  type MessageChannel,
} from "./agent-thread-view";
import { AgentDocumentCard, AgentDocumentViewer } from "./AgentDocumentCard";
import { AgentRecapSection } from "./AgentRecapSection";
import { MessageDetections } from "./ContactDetections";
import {
  anchorLabelOf,
  messageDomId,
  type MessageAnchor,
} from "./message-anchor-view";
import { detectableIds } from "./contact-detections-view";
import { reasonShortOf, type ReadAccess } from "./reading-gate-view";
import { useMe } from "./Shell";
import { Button } from "./ui/Button";
import { EmptyState } from "./ui/EmptyState";
import { LockIcon } from "./ui/icons";
import { Notice } from "./ui/Notice";
import { Skeleton } from "./ui/Skeleton";
import { StatusBadge } from "./ui/StatusBadge";
import { TriangleAlertIcon } from "./ui/icons";
import { useAgentChannel } from "./use-agent-channel";
import { useAgentDocuments } from "./use-agent-documents";
import { useMessageAnchor } from "./use-message-anchor";
import { useMessageDetections } from "./use-message-detections";
import { useThreadScroll } from "./use-thread-scroll";

const t = messages.agentThread;
const NO_HELD: readonly {
  messageId: string;
  kind: "member" | "system";
  author: "self" | "advertiser" | "creator" | "agent" | null;
}[] = [];
const systemLabel = `${t.system.label} : `;

function systemText(text: string, time: string): string {
  return `${text} · ${time}`;
}

export function AgentThreadChannel({
  frame,
  channel,
  readSessionId,
  lastMessageAt,
  viewerName,
  panelId,
  access,
  anchor,
  documentsRevision,
  documentCards = "full",
  recapsRevision,
  onRefused,
  composer,
}: {
  frame: AgentConversationFrame;
  channel: MessageChannel;
  readSessionId: string;
  lastMessageAt: string | null;
  viewerName: string | null;
  panelId: string;
  /** The reason of a reader who does not take part; null for a participant. */
  access: ReadAccess | null;
  /** The message the address names in THIS space, or null: the thread then opens on its foot (fix-2). */
  anchor: MessageAnchor | null;
  /** Counts the deposits of the agent in this thread: each one reads the documents of the space again. */
  documentsRevision: number;
  /** `titles` on a phone: the cards of the documents are read, never opened nor decided there (D58). */
  documentCards?: "full" | "titles";
  /** Counts the recaps this agent proposed: each one reads the recap card again (common space of an introduction). */
  recapsRevision: number;
  /** The base did not accept that reason: nothing was read, the screen shows the door again. */
  onRefused: () => void;
  /** The writing zone of this space, or the sentence that says writing is closed; drawn after the messages. */
  composer: ReactNode;
}) {
  const { state, loadEarlier, earlierBusy, retry } = useAgentChannel({
    conversationId: frame.conversationId,
    channel,
    readSessionId,
    lastMessageAt,
    access,
    onRefused,
  });
  const { scroller, news, onScroll, toBottom } = useThreadScroll(
    state.phase === "ready" ? state.held.messages : NO_HELD,
  );
  // the message an address names: older pages are read, by the reading that exists, until it is held (fix-2)
  const heldMessages = state.phase === "ready" ? state.held.messages : NO_HELD;
  const heldIds = useMemo(
    () => heldMessages.map((message) => message.messageId),
    [heldMessages],
  );
  const anchorStatus = useMessageAnchor({
    anchor,
    ready: state.phase === "ready",
    heldIds,
    mayHaveEarlier: state.phase === "ready" && state.held.mayHaveEarlier,
    earlierBusy,
    loadEarlier,
  });
  const anchorLabel = anchorLabelOf(anchor);
  // the documents of the space (RG65 to RG75): read once the space is read, as a reader who does not take part
  // names the reason of that logged read
  const documents = useAgentDocuments({
    conversationId: frame.conversationId,
    channel,
    readSessionId: access === null ? null : readSessionId,
    enabled: state.phase === "ready",
    revision: documentsRevision,
    lastMessageAt,
  });
  const [viewing, setViewing] = useState<AgentDocumentEntry | null>(null);
  // the documents whose image was read in this session: « Transmettre » waits for it (L4IU-J1)
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const markOpened = useCallback((documentId: string) => {
    setOpened((current) =>
      current.has(documentId) ? current : new Set(current).add(documentId),
    );
  }, []);
  // « Coordonnées détectées » under the messages (L4H-10): asked for the member messages the reader may read the
  // detections of, once each; an agent's message only for an administrator (12 RG49)
  const me = useMe();
  const detections = useMessageDetections(
    detectableIds(
      state.phase === "ready" ? state.held.messages : NO_HELD,
      me.role,
    ),
  );

  let body;
  if (state.phase === "loading") {
    body = <Skeleton shape="row" count={3} label={t.channelLoading} />;
  } else if (state.phase === "failed") {
    body = (
      <EmptyState
        kind="error"
        title={t.channelFailed}
        live
        action={
          <Button variant="secondary" onClick={retry}>
            {t.retry}
          </Button>
        }
      />
    );
  } else {
    const cards =
      documents.state.phase === "ready"
        ? documentEntriesOf(documents.state.documents, channel, frame)
        : [];
    const entries = threadLinesOf(
      entriesOf(state.held.messages, frame, viewerName),
      state.held.messages,
      cards,
    );
    const band = stateBandOf(frame, closedAtOf(state.held.messages));
    body = (
      <>
        <Notice tone="info">
          {loggedWords(
            viewerName,
            state.readAt,
            access === null ? undefined : reasonShortOf(access),
          )}
        </Notice>
        {band === null ? null : <Notice tone={band.tone}>{band.text}</Notice>}
        {channel === "common" && frame.kind === "introduction" ? (
          <AgentRecapSection
            frame={frame}
            readSessionId={access === null ? null : readSessionId}
            revision={recapsRevision}
          />
        ) : null}
        {anchorStatus === "missing" ? (
          <Notice tone="warning">{t.anchorMissing}</Notice>
        ) : null}
        {anchorStatus === "searching" ? (
          <p role="status" className={EMPTY_SPACE_CLASSES}>
            {t.anchorSearching}
          </p>
        ) : null}
        {documents.state.phase === "failed" ? (
          <Notice tone="warning">
            {messages.agentDocuments.list.failed}{" "}
            <Button variant="secondary" onClick={documents.reload}>
              {messages.agentDocuments.list.retry}
            </Button>
          </Notice>
        ) : null}
        {state.held.mayHaveEarlier ? (
          <Button
            variant="secondary"
            onClick={loadEarlier}
            busy={earlierBusy}
            busyLabel={t.earlierBusy}
          >
            {t.earlier}
          </Button>
        ) : null}
        {entries.length === 0 ? (
          <p className={EMPTY_SPACE_CLASSES}>
            {emptyChannelWords(channel, frame)}
          </p>
        ) : (
          <div className={MESSAGES_FRAME_CLASSES}>
            <div
              ref={scroller}
              onScroll={onScroll}
              // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scrollable region must be keyboard-focusable (18 §12)
              tabIndex={0}
              role="region"
              aria-label={t.messagesLabel(
                messages.agentConversations.spaces[channel],
              )}
              className={MESSAGES_CLASSES}
            >
              {entries.map((entry) => {
                if (entry.kind === "day") {
                  return (
                    <p key={entry.key} className={DAY_CLASSES}>
                      {entry.label}
                    </p>
                  );
                }
                if (entry.kind === "document") {
                  return (
                    <AgentDocumentCard
                      key={entry.key}
                      entry={entry}
                      opened={opened}
                      onOpen={setViewing}
                      onDecided={documents.reload}
                      titleOnly={documentCards === "titles"}
                    />
                  );
                }
                if (entry.kind === "system") {
                  return (
                    <p key={entry.key} className={SYSTEM_CLASSES}>
                      <span className="sr-only">{systemLabel}</span>
                      {systemText(entry.text, entry.time)}
                    </p>
                  );
                }
                const targeted =
                  anchor !== null && anchor.messageId === entry.key;
                return (
                  <div
                    key={entry.key}
                    id={messageDomId(entry.key)}
                    tabIndex={targeted ? -1 : undefined}
                    data-message-targeted={targeted ? anchor.origin : undefined}
                    className={bubbleClasses(entry.side, targeted)}
                  >
                    <p className={BUBBLE_HEAD_CLASSES}>
                      <span className={BUBBLE_AUTHOR_CLASSES}>
                        {entry.author}
                      </span>
                      <span className={BUBBLE_ROLE_CLASSES}>{entry.role}</span>
                      <span className={BUBBLE_TIME_CLASSES}>{entry.time}</span>
                      {targeted && anchorLabel !== null ? (
                        <StatusBadge tone="warning" icon={TriangleAlertIcon}>
                          {anchorLabel}
                        </StatusBadge>
                      ) : null}
                    </p>
                    <p className={BUBBLE_BODY_CLASSES}>{entry.body}</p>
                    <MessageDetections
                      messageId={entry.key}
                      state={detections.byMessage[entry.key]}
                      onRetry={detections.retry}
                      onReviewed={detections.reviewed}
                    />
                  </div>
                );
              })}
            </div>
            {news === 0 ? null : (
              <button
                type="button"
                className={NEWS_BUTTON_CLASSES}
                onClick={toBottom}
                data-thread-news=""
              >
                {newsWords(news)}
              </button>
            )}
          </div>
        )}
      </>
    );
  }

  return (
    <div
      role="tabpanel"
      id={panelId}
      aria-label={messages.agentConversations.spaces[channel]}
      className={panelClasses(channel)}
    >
      {channel === "common" ? (
        <p className={AUDIENCE_CLASSES}>{audienceOf(channel, frame)}</p>
      ) : (
        <p className={AUDIENCE_PRIVATE_CLASSES}>
          <LockIcon aria-hidden="true" className={COMPOSER_ICON_CLASSES} />
          <span>{audienceOf(channel, frame)}</span>
        </p>
      )}
      {body}
      <AgentDocumentViewer
        entry={viewing}
        readSessionId={access === null ? null : readSessionId}
        onRead={markOpened}
        onClose={() => setViewing(null)}
      />
      <div className={PINNED_CLASSES}>{composer}</div>
    </div>
  );
}
