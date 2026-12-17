"use client";

// The two ends of the channel of the anonymous profile of a creator (E06-Q05, EC-RUK-03-1; jalons/ruk/modele-archi.md
// §3, modele-secu.md S4), kept out of the components: the record answers for its account while it is mounted, once its
// anonymous view is served; the tab asks at once and at « Réessayer », waits 2 s, and revokes the `blob:` addresses of
// the pictures when it leaves. No call to apps/api on either side: the pictures are those the record already drew.
import type { CreatorProjectionBefore } from "@influx/contracts/creator-projection";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  requestAnonymousProfile,
  serveAnonymousProfile,
  type AnonymousProfileAnswer,
} from "@/lib/preview-channel";
import { anonymousAnswerOf } from "./account-anonymous-view";
import { PREVIEW_WAIT_MS } from "./use-brand-preview";

/** The record of a creator: answers for its account while it is mounted, with the pictures it holds at that moment. */
export function useAnonymousProfileSource(
  accountId: string,
  view: CreatorProjectionBefore | null,
  imageOf: (visualId: string) => Blob | null,
): void {
  const source = useRef<() => AnonymousProfileAnswer | null>(() => null);
  useEffect(() => {
    source.current = () => anonymousAnswerOf(accountId, view, imageOf);
  }, [accountId, view, imageOf]);
  useEffect(
    () => serveAnonymousProfile(accountId, () => source.current()),
    [accountId],
  );
}

export type AnonymousProfileState =
  | { kind: "waiting" }
  | {
      kind: "ready";
      answer: AnonymousProfileAnswer;
      /** The `blob:` address of each picture held, by the id of its visual. */
      pictures: ReadonlyMap<string, string>;
    }
  | { kind: "unavailable" };

/** The tab of the anonymous profile: asks at once and at « Réessayer »; the `blob:` addresses leave with the page. */
export function useAnonymousProfile(accountId: string): {
  state: AnonymousProfileState;
  retry: () => void;
} {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<AnonymousProfileState>({
    kind: "waiting",
  });

  useEffect(() => {
    const urls: string[] = [];
    const timer = window.setTimeout(
      () => setState({ kind: "unavailable" }),
      PREVIEW_WAIT_MS,
    );
    const close = requestAnonymousProfile(accountId, (answer) => {
      window.clearTimeout(timer);
      const pictures = new Map<string, string>();
      for (const visual of answer.visuals) {
        const url = URL.createObjectURL(visual.image);
        urls.push(url);
        pictures.set(visual.id, url);
      }
      setState({ kind: "ready", answer, pictures });
    });
    return () => {
      window.clearTimeout(timer);
      close();
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
    };
  }, [accountId, attempt]);

  const retry = useCallback(() => {
    setState({ kind: "waiting" });
    setAttempt((current) => current + 1);
  }, []);

  return { state, retry };
}
