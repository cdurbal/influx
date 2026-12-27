"use client";

// The writing memory of a thread (docs/mvp/12 RG35, RG37, RG121; 20 §7.2; D37; archives/jalons/l4f/modele.md §8), outside the
// components (CLAUDE.md §5): one draft per space, in memory only (a shared device keeps nothing once the page is left),
// and the attempt to send it. The memory lives above the panes of the spaces, so that a draft stays where it was
// written when the reader changes space, and an attempt in flight is still told when the reader comes back. A send is
// given its space and its channel together by the caller at the moment of the gesture, from the space on screen; the
// attempt keeps them, so that a retry goes where the first try went and nowhere else.
import type { MessageChannel } from "@influx/contracts/conversations";
import { useCallback, useRef, useState } from "react";
import { useMember } from "@/components/member/member-context";
import {
  EMPTY_DRAFTS,
  attemptKeyOf,
  isSendable,
  refusalOf,
  type Drafts,
  type SpaceDraft,
} from "./composer-view";
import { warningOf } from "./contact-warning-view";
import { sendChannelMessage } from "./conversations-api";
import type { ConversationSpace } from "./conversations-view";

export type Composer = {
  drafts: Drafts;
  /** Types in a space: the text of that space only. */
  edit: (space: ConversationSpace, text: string) => void;
  /** Sends the text of `space` in `channel` (the channel of that space, given at the gesture); true once it is accepted. */
  send: (space: ConversationSpace, channel: MessageChannel) => Promise<boolean>;
  /** « Envoyer quand même »: the same text with the token of the warning it was given (RG43); true once accepted. */
  sendAnyway: (
    space: ConversationSpace,
    channel: MessageChannel,
  ) => Promise<boolean>;
  /** « Modifier mon message »: the warning is dropped, the text stays, nothing was sent. */
  amend: (space: ConversationSpace) => void;
};

export function useComposer(
  conversationId: string,
  /** Runs after an answer of the base that says the state of the thread changed (RG39): the frame is read again. */
  onRefused: () => void,
): Composer {
  const { signedOut } = useMember();
  const [drafts, setDrafts] = useState<Drafts>(EMPTY_DRAFTS);
  const draftsRef = useRef<Drafts>(EMPTY_DRAFTS);
  const flying = useRef<Set<ConversationSpace>>(new Set());

  const change = useCallback(
    (space: ConversationSpace, update: (current: SpaceDraft) => SpaceDraft) => {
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
    (space: ConversationSpace, text: string) =>
      change(space, (current) => ({
        text,
        // a warning belongs to the exact text it was given for: another text has none
        attempt:
          current.attempt.phase === "warned" && current.attempt.text !== text
            ? { phase: "idle" }
            : current.attempt,
      })),
    [change],
  );

  const amend = useCallback(
    (space: ConversationSpace) =>
      change(space, (current) =>
        current.attempt.phase === "warned"
          ? { ...current, attempt: { phase: "idle" } }
          : current,
      ),
    [change],
  );

  const attempt = useCallback(
    async (
      space: ConversationSpace,
      channel: MessageChannel,
      anyway: boolean,
    ): Promise<boolean> => {
      const current = draftsRef.current[space];
      // one attempt at a time per space; nothing to send is not sent
      if (flying.current.has(space) || !isSendable(current.text)) {
        return false;
      }
      // « send anyway » is only the answer to a warning given for this very text
      const given =
        anyway &&
        current.attempt.phase === "warned" &&
        current.attempt.text === current.text
          ? current.attempt.warning
          : undefined;
      if (anyway && given === undefined) {
        return false;
      }
      flying.current.add(space);
      const text = current.text;
      const key = attemptKeyOf(current.attempt, text, () =>
        globalThis.crypto.randomUUID(),
      );
      change(space, (draft) => ({
        ...draft,
        attempt:
          given === undefined
            ? { phase: "sending", key, text }
            : { phase: "sending", key, text, warning: given },
      }));
      const result = await sendChannelMessage(
        conversationId,
        channel,
        text,
        key,
        given?.token,
      );
      flying.current.delete(space);
      if (result.kind === "ok") {
        // what was typed meanwhile is kept: only the text that was sent is cleared
        change(space, (draft) => ({
          text: draft.text === text ? "" : draft.text,
          attempt: { phase: "idle" },
        }));
        return true;
      }
      if (result.kind === "unauthenticated") {
        change(space, (draft) => ({ ...draft, attempt: { phase: "idle" } }));
        signedOut(null);
        return false;
      }
      const warning = warningOf(result);
      if (warning !== null) {
        // nothing was written: the passages are shown, and the writer chooses (RG43)
        change(space, (draft) => ({
          ...draft,
          attempt: { phase: "warned", key, text, warning },
        }));
        return false;
      }
      const refusal = refusalOf(result);
      change(space, (draft) => ({
        ...draft,
        attempt: { phase: "failed", key, text, refusal },
      }));
      if (refusal.kind === "conflict" || refusal.kind === "missing") {
        onRefused();
      }
      return false;
    },
    [change, conversationId, onRefused, signedOut],
  );

  const send = useCallback(
    (space: ConversationSpace, channel: MessageChannel) =>
      attempt(space, channel, false),
    [attempt],
  );
  const sendAnyway = useCallback(
    (space: ConversationSpace, channel: MessageChannel) =>
      attempt(space, channel, true),
    [attempt],
  );

  return { drafts, edit, send, sendAnyway, amend };
}
