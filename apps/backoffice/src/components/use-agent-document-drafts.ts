"use client";

// The document an agent is joining to a space of a thread, per space (docs/mvp/12 RG65, RG66, RG68; jalons/l4i/modele.md
// §5, §8; L4I-06), outside the components (CLAUDE.md §5): the image chosen with its label (and the comment of `autre`),
// kept in memory only, the deposit with its written percentage and its cancel, and the failure it came to, the choice
// kept in every case so that nothing has to be chosen again. The attempt keeps its key, so that the same file sent
// again replays the same deposit and a stopped or an unavailable one is not written twice. The agent is a
// participant: the document is readable at once (RG65); the API's answer is the state, nothing is decided here.
import type { MessageChannel } from "@influx/contracts/conversations";
import type { DocumentLabel } from "@influx/contracts/message-document";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  documentCommentOf,
  documentFailureOf,
  documentFileProblemOf,
  filenameHeaderOf,
  headerValueOf,
  needsNewKey,
  percentOf,
  type DocumentFailure,
} from "./agent-document-view";
import { depositAgentDocument } from "./backoffice-api";

/** What the agent holds in a space: nothing, a document chosen, its deposit running, or the failure it came to. */
export type DocumentDraft =
  | { phase: "none" }
  | {
      phase: "chosen" | "uploading" | "failed";
      file: File;
      label: DocumentLabel;
      comment: string;
      /** The idempotency key of this document: the same until it is removed, new when written off. */
      key: string;
      /** The whole percentage sent, while it runs. */
      percent: number;
      failure: DocumentFailure | null;
    };

export type DocumentDrafts = Readonly<Record<MessageChannel, DocumentDraft>>;

const NONE: DocumentDraft = { phase: "none" };
const NO_DRAFTS: DocumentDrafts = {
  common: NONE,
  advertiser_private: NONE,
  creator_private: NONE,
};

export type DocumentDraftMemory = {
  drafts: DocumentDrafts;
  /** The menu's answer; the failure when the file cannot even leave, null once it is held. */
  attach: (
    space: MessageChannel,
    choice: { file: File; label: DocumentLabel; comment: string },
  ) => DocumentFailure | null;
  /** The document taken off the field, before or after a failure; nothing is left on the server by this. */
  remove: (space: MessageChannel) => void;
  /** The deposit in the channel of `space`; true once accepted. */
  deposit: (space: MessageChannel) => Promise<boolean>;
  /** « Annuler l’envoi »: the upload stops, the choice stays. */
  cancel: (space: MessageChannel) => void;
};

export function useAgentDocumentDrafts(
  conversationId: string,
  /** Runs after a deposit is accepted, or when the base says the cap is reached: the documents are read again. */
  onDeposited: () => void,
  /** Runs after an answer that says the state of the thread changed: the frame is read again. */
  onRefused: () => void,
): DocumentDraftMemory {
  const router = useRouter();
  const [drafts, setDrafts] = useState<DocumentDrafts>(NO_DRAFTS);
  const draftsRef = useRef<DocumentDrafts>(NO_DRAFTS);
  const stoppers = useRef<Map<MessageChannel, AbortController>>(new Map());

  const change = useCallback(
    (
      space: MessageChannel,
      update: (current: DocumentDraft) => DocumentDraft,
    ) => {
      const next = {
        ...draftsRef.current,
        [space]: update(draftsRef.current[space]),
      };
      draftsRef.current = next;
      setDrafts(next);
    },
    [],
  );

  // leaving the thread stops what runs: nothing is sent from a page that is gone
  useEffect(() => {
    const running = stoppers.current;
    return () => {
      for (const controller of running.values()) {
        controller.abort();
      }
    };
  }, []);

  const attach = useCallback<DocumentDraftMemory["attach"]>(
    (space, choice) => {
      const problem = documentFileProblemOf(choice.file);
      if (problem !== null) {
        return problem;
      }
      change(space, () => ({
        phase: "chosen",
        file: choice.file,
        label: choice.label,
        comment: choice.comment,
        key: globalThis.crypto.randomUUID(),
        percent: 0,
        failure: null,
      }));
      return null;
    },
    [change],
  );

  const remove = useCallback(
    (space: MessageChannel) => {
      stoppers.current.get(space)?.abort();
      change(space, () => NONE);
    },
    [change],
  );

  const cancel = useCallback((space: MessageChannel) => {
    stoppers.current.get(space)?.abort();
  }, []);

  const deposit = useCallback<DocumentDraftMemory["deposit"]>(
    async (space) => {
      const current = draftsRef.current[space];
      if (current.phase === "none" || current.phase === "uploading") {
        return false;
      }
      const controller = new AbortController();
      stoppers.current.set(space, controller);
      change(space, (draft) =>
        draft.phase === "none"
          ? draft
          : { ...draft, phase: "uploading", percent: 0, failure: null },
      );
      const comment = documentCommentOf(current.label, current.comment);
      const result = await depositAgentDocument(
        conversationId,
        {
          channel: space,
          label: current.label,
          key: current.key,
          file: current.file,
          comment: comment === null ? null : headerValueOf(comment),
          filename: filenameHeaderOf(current.file.name),
        },
        {
          signal: controller.signal,
          onProgress: (sent, total) =>
            change(space, (draft) =>
              draft.phase === "uploading"
                ? { ...draft, percent: percentOf(sent, total) }
                : draft,
            ),
        },
      );
      stoppers.current.delete(space);
      if (result.kind === "ok") {
        change(space, () => NONE);
        onDeposited();
        return true;
      }
      if (result.kind === "unauthenticated") {
        change(space, (draft) =>
          draft.phase === "none" ? draft : { ...draft, phase: "chosen" },
        );
        router.replace("/");
        return false;
      }
      const failure = documentFailureOf(result);
      change(space, (draft) =>
        draft.phase === "none"
          ? draft
          : {
              ...draft,
              phase: "failed",
              key: needsNewKey(failure)
                ? globalThis.crypto.randomUUID()
                : draft.key,
              failure,
            },
      );
      if (failure.kind === "closed" || failure.kind === "missing") {
        onRefused();
      }
      if (failure.kind === "cap") {
        // the list read again tells what the base holds
        onDeposited();
      }
      return false;
    },
    [change, conversationId, onDeposited, onRefused, router],
  );

  return { drafts, attach, remove, deposit, cancel };
}
