"use client";

// The visuals of the portfolio on the record of a creator (E06.2-S09; RU-42; jalons/ruk/modele-archi.md §2 point 03,
// modele-secu.md S3, RUK-T4): one `GET /v1/bo/creators/:id/visuals/:visualId?context=account_record` per gesture and
// per visual, never at the opening, a hover nor a fold, and never twice for a visual in flight or already drawn: each
// call is a `profiles.visual_read` line on the account. The bytes are drawn from a `blob:` address (the CSP of the
// backoffice allows `img-src 'self' blob:`), eight at most (the portfolio holds eight, 07 RG4), revoked when the record
// leaves. A failure is a state, and the gesture can be made again. No JSX here.
// RUK-03b (modele-secu.md S4): the picture of a drawn visual is also held as it was read, so that the record can hand
// it to the tab of its anonymous profile; nothing is read for that tab.
import { PORTFOLIO_MAX_ITEMS } from "@influx/contracts/creator-portfolio";
import { useCallback, useEffect, useRef, useState } from "react";
import { readCreatorVisual } from "./backoffice-api";
import { bytesOf } from "./use-review-logo";

export type CreatorVisualState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "ready"; url: string; image: Blob }
  | { kind: "failed" };

export type CreatorVisuals = {
  stateOf: (visualId: string) => CreatorVisualState;
  /** The gesture « Voir le visuel »: reads the visual unless it is in flight or drawn. */
  open: (visualId: string) => void;
  /** The picture of a visual already drawn, or null: never a read. */
  imageOf: (visualId: string) => Blob | null;
};

const IDLE: CreatorVisualState = { kind: "idle" };

export function useCreatorVisuals(accountId: string): CreatorVisuals {
  const [states, setStates] = useState<
    Readonly<Record<string, CreatorVisualState>>
  >({});
  /** What is in flight or drawn, read synchronously so that a double click asks once. */
  const held = useRef(new Map<string, CreatorVisualState>());
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    const owned = held.current;
    return () => {
      alive.current = false;
      for (const state of owned.values()) {
        if (state.kind === "ready") {
          URL.revokeObjectURL(state.url);
        }
      }
      owned.clear();
    };
  }, []);

  const settle = useCallback((visualId: string, state: CreatorVisualState) => {
    held.current.set(visualId, state);
    setStates((current) => ({ ...current, [visualId]: state }));
  }, []);

  const open = useCallback(
    (visualId: string) => {
      const current = held.current.get(visualId);
      const drawn = [...held.current.values()].filter(
        (state) => state.kind === "ready" || state.kind === "loading",
      ).length;
      if (
        current?.kind === "loading" ||
        current?.kind === "ready" ||
        drawn >= PORTFOLIO_MAX_ITEMS
      ) {
        return;
      }
      settle(visualId, { kind: "loading" });
      void (async () => {
        let next: CreatorVisualState = { kind: "failed" };
        try {
          const result = await readCreatorVisual(
            accountId,
            visualId,
            "account_record",
          );
          if (result.kind === "ok") {
            const image = new Blob([bytesOf(result.data.data)], {
              type: result.data.contentType,
            });
            next = { kind: "ready", url: URL.createObjectURL(image), image };
          }
        } catch {
          // an identifier outside the UUID shape, a base64 that does not decode: unreadable
        }
        if (alive.current) {
          settle(visualId, next);
        } else if (next.kind === "ready") {
          URL.revokeObjectURL(next.url);
        }
      })();
    },
    [accountId, settle],
  );

  const stateOf = useCallback(
    (visualId: string) => states[visualId] ?? IDLE,
    [states],
  );

  const imageOf = useCallback((visualId: string) => {
    const state = held.current.get(visualId);
    return state?.kind === "ready" ? state.image : null;
  }, []);

  return { stateOf, open, imageOf };
}
