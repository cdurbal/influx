"use client";

// The writing memory of an agent's thread (docs/mvp/12 RG35, RG37, RG121; 20 §7.2; L4G-08), outside the components
// (CLAUDE.md §5): one draft per space, in memory only (a shared workstation keeps nothing once the page is left), and the
// attempt to send it. The memory lives above the panes of the spaces, so that a draft stays where it was written when the
// agent changes space, and an attempt in flight is still told when he comes back. A send is given its space by the caller
// at the moment of the gesture, from the space on screen: the space IS the channel, and the attempt keeps the idempotency
// key of the text, so that a retry of the same text is the same message and goes where the first try went.
import type { MessageChannel } from "@influx/contracts/conversations";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import {
  EMPTY_DRAFTS,
  attemptKeyOf,
  isSendable,
  refusalOf,
  staleFrameRefusal,
  type Drafts,
  type SpaceDraft,
} from "./agent-composer-view";
import { sendAgentConversationMessage } from "./backoffice-api";

export type AgentComposerMemory = {
  drafts: Drafts;
  /** Types in a space: the text of that space only. */
  edit: (space: MessageChannel, text: string) => void;
  /** Sends the text of `space` in that same space; true once it is accepted. */
  send: (space: MessageChannel) => Promise<boolean>;
};

export function useAgentComposer(
  conversationId: string,
  /** Runs once a message is accepted: the activity is read again at once, so that the message shows without waiting. */
  onSent: () => void,
  /** Runs after an answer that says the state of the thread changed: the frame is read again. */
  onStale: () => void,
): AgentComposerMemory {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Drafts>(EMPTY_DRAFTS);
  const draftsRef = useRef<Drafts>(EMPTY_DRAFTS);
  const flying = useRef<Set<MessageChannel>>(new Set());

  const change = useCallback(
    (space: MessageChannel, update: (current: SpaceDraft) => SpaceDraft) => {
      const next = {
        ...draftsRef.current,
        [space]: update(draftsRef.current[space]),
      };
      draftsRef.current = next;
      setDrafts(next);
    },
    [],
  );

  const edit = useCallback(
    (space: MessageChannel, text: string) =>
      change(space, (current) => ({ ...current, text })),
    [change],
  );

  const send = useCallback(
    async (space: MessageChannel): Promise<boolean> => {
      const current = draftsRef.current[space];
      // one attempt at a time per space; nothing to send is not sent
      if (flying.current.has(space) || !isSendable(current.text)) {
        return false;
      }
      flying.current.add(space);
      const text = current.text;
      const key = attemptKeyOf(current.attempt, text, () =>
        globalThis.crypto.randomUUID(),
      );
      change(space, (draft) => ({
        ...draft,
        attempt: { phase: "sending", key, text },
      }));
      const result = await sendAgentConversationMessage(conversationId, {
        channel: space,
        body: text,
        idempotencyKey: key,
      });
      flying.current.delete(space);
      if (result.kind === "ok") {
        // what was typed meanwhile is kept: only the text that was sent is cleared
        change(space, (draft) => ({
          text: draft.text === text ? "" : draft.text,
          attempt: { phase: "idle" },
        }));
        onSent();
        return true;
      }
      if (result.kind === "unauthenticated") {
        change(space, (draft) => ({ ...draft, attempt: { phase: "idle" } }));
        router.replace("/");
        return false;
      }
      const refusal = refusalOf(result);
      change(space, (draft) => ({
        ...draft,
        attempt: { phase: "failed", key, text, refusal },
      }));
      if (staleFrameRefusal(refusal)) {
        onStale();
      }
      return false;
    },
    [change, conversationId, onSent, onStale, router],
  );

  return { drafts, edit, send };
}
