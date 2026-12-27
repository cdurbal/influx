"use client";

// The thread of an agent in three spaces, the page next to the list (docs/mvp/12 RG53 to RG57, RG123, RG153 to RG155;
// 17b §3.4.b; 20 §7.4, §7.5; D112, D132; jalons/l4g/modele.md §2, §7; L4G-07). Three polls and one read: the frame (free,
// 15 s), the activity (free, 5 s) and ONE channel, read through the logged door on opening and again only when the
// activity says its last message moved. The thread opens on the space that has news. A participant reads without a
// reason screen: the notice « Lecture enregistrée » tells it. A thread the agent does not take part in is not read here
// (the reason is asked by the door of L4G-08): the screen says so and calls no channel. Composing and the gestures
// are not here (L4G-08). No amount, no rate (D48, D78).
import Link from "next/link";
import { useCallback, useId, useState, type ReactNode } from "react";
import { messages } from "@/messages/fr";
import type { AgentConversationFrame } from "@influx/contracts/backoffice-conversations";
import { AgentThreadChannel } from "./AgentThreadChannel";
import {
  AGENTS_LIST_CLASSES,
  BACK_LINK_CLASSES,
  CONTEXT_CLASSES,
  CONTEXT_TITLE_CLASSES,
  THREAD_CLASSES,
  THREAD_GRID_CLASSES,
  THREAD_HEAD_CLASSES,
  THREAD_PARTIES_CLASSES,
  THREAD_TITLE_CLASSES,
} from "./agent-conversations-classes";
import { AGENT_CONVERSATIONS_LIST, POLL_MS } from "./agent-conversations-view";
import {
  agentNamesOf,
  contextOf,
  headerOf,
  isSpace,
  lastMessageAtOf,
  openingSpaceOf,
  stateToneOf,
  tabsOf,
  type MessageChannel,
} from "./agent-thread-view";
import {
  readAgentConversationActivity,
  readAgentConversationFrame,
} from "./backoffice-api";
import { useMe } from "./Shell";
import { Button } from "./ui/Button";
import { EmptyState } from "./ui/EmptyState";
import { ChevronLeftIcon } from "./ui/icons";
import { PropertyList } from "./ui/PropertyList";
import { SegmentedControl } from "./ui/SegmentedControl";
import { Skeleton } from "./ui/Skeleton";
import { StatusBadge } from "./ui/StatusBadge";
import { useAgentPoll } from "./use-agent-poll";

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
  const { load, reload } = useAgentPoll(readFrame, POLL_MS.conversation);

  if (load.phase === "ready") {
    return (
      <AgentThreadBody
        key={id}
        frame={load.value.conversation}
        initialSpace={space}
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

function ThreadContext({ frame }: { frame: AgentConversationFrame }) {
  const names = agentNamesOf(frame);
  return (
    <aside aria-label={t.context.label} className={CONTEXT_CLASSES}>
      <h2 className={CONTEXT_TITLE_CLASSES}>{t.context.title}</h2>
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
    </aside>
  );
}

/** The head, the body of the thread and the column of context. */
function ThreadFrame({
  frame,
  children,
}: {
  frame: AgentConversationFrame;
  children: ReactNode;
}) {
  const head = headerOf(frame);
  return (
    <div className={THREAD_GRID_CLASSES}>
      <div className={THREAD_CLASSES}>
        <BackLink />
        <div className={THREAD_HEAD_CLASSES}>
          <h2 className={THREAD_TITLE_CLASSES}>{head.title}</h2>
          <p className={THREAD_PARTIES_CLASSES}>{head.parties}</p>
          <div>
            <StatusBadge tone={stateToneOf(frame.state)}>
              {messages.agentConversations.row.states[frame.state]}
            </StatusBadge>
          </div>
        </div>
        {children}
      </div>
      <ThreadContext frame={frame} />
    </div>
  );
}

function AgentThreadBody({
  frame,
  initialSpace,
}: {
  frame: AgentConversationFrame;
  initialSpace: MessageChannel | null;
}) {
  // The read session is the one of the opening: the reads of this thread all carry it.
  const [readSessionId] = useState(frame.readSessionId);
  if (!frame.isParticipant) {
    return (
      <ThreadFrame frame={frame}>
        <EmptyState
          kind="closed"
          title={t.notParticipant.title}
          body={t.notParticipant.body}
        />
      </ThreadFrame>
    );
  }
  return (
    <ThreadFrame frame={frame}>
      <ParticipantSpaces
        frame={frame}
        readSessionId={readSessionId}
        initialSpace={initialSpace}
      />
    </ThreadFrame>
  );
}

function ParticipantSpaces({
  frame,
  readSessionId,
  initialSpace,
}: {
  frame: AgentConversationFrame;
  readSessionId: string;
  initialSpace: MessageChannel | null;
}) {
  const me = useMe();
  const panelId = useId();
  const [opened, setOpened] = useState<MessageChannel | null>(initialSpace);
  const readActivity = useCallback(
    () => readAgentConversationActivity(frame.conversationId),
    [frame.conversationId],
  );
  const { load, reload } = useAgentPoll(readActivity, POLL_MS.channel);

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
  const space = opened ?? openingSpaceOf(activity);
  if (opened === null) {
    setOpened(space);
  }
  return (
    <>
      <SegmentedControl
        kind="tabs"
        label={t.tabsLabel}
        value={space}
        options={tabsOf(activity).map((tab) => ({
          ...tab,
          controls: panelId,
        }))}
        onChange={(value) => {
          if (isSpace(value)) {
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
      />
    </>
  );
}
