"use client";

// ONE space of a thread, on screen (docs/mvp/12 RG53 to RG57, RG153; 17b §3.4.b; 20 §7.5; D112, D132; L4G-07): who reads
// it, the notice « Lecture enregistrée », the messages in plain text with their author and their role written on each, the
// older ones on request. The component is keyed by its channel: a space the agent has not opened is never read. The
// reader's own messages are on the right. Every text is a text node (never markup), its line breaks kept by the style.
import { useEffect, useRef, type ReactNode } from "react";
import { messages } from "@/messages/fr";
import type { AgentConversationFrame } from "@influx/contracts/backoffice-conversations";
import {
  AUDIENCE_CLASSES,
  BUBBLE_AUTHOR_CLASSES,
  BUBBLE_BODY_CLASSES,
  BUBBLE_HEAD_CLASSES,
  BUBBLE_ROLE_CLASSES,
  BUBBLE_TIME_CLASSES,
  DAY_CLASSES,
  MESSAGES_CLASSES,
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
  stateBandOf,
  type MessageChannel,
} from "./agent-thread-view";
import { reasonShortOf, type ReadAccess } from "./reading-gate-view";
import { Button } from "./ui/Button";
import { EmptyState } from "./ui/EmptyState";
import { Notice } from "./ui/Notice";
import { Skeleton } from "./ui/Skeleton";
import { useAgentChannel } from "./use-agent-channel";

const t = messages.agentThread;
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
  const scroller = useRef<HTMLDivElement | null>(null);
  const count = state.phase === "ready" ? state.held.messages.length : 0;
  useEffect(() => {
    const element = scroller.current;
    if (element !== null) {
      element.scrollTop = element.scrollHeight;
    }
  }, [count]);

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
    const entries = entriesOf(state.held.messages, frame, viewerName);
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
          <p className={AUDIENCE_CLASSES}>
            {emptyChannelWords(channel, frame)}
          </p>
        ) : (
          <div
            ref={scroller}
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
              if (entry.kind === "system") {
                return (
                  <p key={entry.key} className={SYSTEM_CLASSES}>
                    <span className="sr-only">{systemLabel}</span>
                    {systemText(entry.text, entry.time)}
                  </p>
                );
              }
              return (
                <div key={entry.key} className={bubbleClasses(entry.side)}>
                  <p className={BUBBLE_HEAD_CLASSES}>
                    <span className={BUBBLE_AUTHOR_CLASSES}>
                      {entry.author}
                    </span>
                    <span className={BUBBLE_ROLE_CLASSES}>{entry.role}</span>
                    <span className={BUBBLE_TIME_CLASSES}>{entry.time}</span>
                  </p>
                  <p className={BUBBLE_BODY_CLASSES}>{entry.body}</p>
                </div>
              );
            })}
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
      <p className={AUDIENCE_CLASSES}>{audienceOf(channel, frame)}</p>
      {body}
      {composer}
    </div>
  );
}
