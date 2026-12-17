"use client";

// The covers of the cards of the identified search (E13.1-S17; RU-42; jalons/ruk/modele-archi.md §4 « Couverture au
// geste », modele-ux.md §4, RUK-T4): one `GET /v1/bo/creators/:id/visuals/:visualId?context=identified_search` per
// gesture and per cover, never at a search, a hover nor a page, and never twice for a cover in flight or drawn: each
// call is a `profiles.visual_read` line on the account. The bytes are drawn from a `blob:` address (the CSP of the
// backoffice allows `img-src 'self' blob:`), the 20 cards of a page at most, all revoked when the answer changes
// (another search, another page) and when the screen leaves. A failure is a state, and the gesture can be made again.
// RUDS-6: one relay per gesture, measured at F1. No JSX here.
import { useCallback, useEffect, useRef, useState } from "react";
import { readCreatorVisual } from "./backoffice-api";
import { bytesOf } from "./use-review-logo";

export type CoverState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "ready"; url: string }
  | { kind: "failed" };

export type IdentifiedCovers = {
  stateOf: (visualId: string) => CoverState;
  /** The gesture « Voir le visuel »: reads the cover unless it is in flight or drawn. */
  open: (accountId: string, visualId: string) => void;
};

/** The cards of one page (20, RG76): never more covers held at once. */
export const COVERS_MAX = 20;

const IDLE: CoverState = { kind: "idle" };

/** `answer` changes with each answer of the search: the covers of the former one are revoked and forgotten. */
export function useIdentifiedCovers(answer: unknown): IdentifiedCovers {
  const [states, setStates] = useState<Readonly<Record<string, CoverState>>>(
    {},
  );
  /** What is in flight or drawn, read synchronously so that a double click asks once. */
  const held = useRef(new Map<string, CoverState>());
  /** The answer the covers belong to: a read that settles after a change is dropped. */
  const round = useRef(0);

  const forget = useCallback(() => {
    for (const state of held.current.values()) {
      if (state.kind === "ready") {
        URL.revokeObjectURL(state.url);
      }
    }
    held.current.clear();
    round.current += 1;
  }, []);

  // Another answer: what the former one drew goes (its cards are gone).
  const [seen, setSeen] = useState(answer);
  if (seen !== answer) {
    setSeen(answer);
    setStates({});
  }
  useEffect(() => forget, [answer, forget]);

  const settle = useCallback((visualId: string, state: CoverState) => {
    held.current.set(visualId, state);
    setStates((current) => ({ ...current, [visualId]: state }));
  }, []);

  const open = useCallback(
    (accountId: string, visualId: string) => {
      const current = held.current.get(visualId);
      const drawn = [...held.current.values()].filter(
        (state) => state.kind === "ready" || state.kind === "loading",
      ).length;
      if (
        current?.kind === "loading" ||
        current?.kind === "ready" ||
        drawn >= COVERS_MAX
      ) {
        return;
      }
      const mine = round.current;
      settle(visualId, { kind: "loading" });
      void (async () => {
        let next: CoverState = { kind: "failed" };
        try {
          const result = await readCreatorVisual(
            accountId,
            visualId,
            "identified_search",
          );
          if (result.kind === "ok") {
            next = {
              kind: "ready",
              url: URL.createObjectURL(
                new Blob([bytesOf(result.data.data)], {
                  type: result.data.contentType,
                }),
              ),
            };
          }
        } catch {
          // an identifier outside the UUID shape, a base64 that does not decode: unreadable
        }
        if (round.current === mine) {
          settle(visualId, next);
        } else if (next.kind === "ready") {
          URL.revokeObjectURL(next.url);
        }
      })();
    },
    [settle],
  );

  const stateOf = useCallback(
    (visualId: string) => states[visualId] ?? IDLE,
    [states],
  );

  return { stateOf, open };
}
