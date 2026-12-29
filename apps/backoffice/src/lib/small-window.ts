// The one reader of the window's size in the backoffice (RU-20, D88; docs/mvp/02 §21.5 point 8; 17b §1.7;
// archives/jalons/ruc/modele-archi.md §6): the written exception to "no width detected in JavaScript", held by G-10
// (tests/guards.test.ts). It holds no length: the query is the text of `--query-bo-small`
// (tokens-backoffice.css), the same as the `bo-small:` variant, which does all the hiding.
// A mounted page takes claims and journals privileged reads: it is not mounted for a window too small to
// show it, and it is not taken away under the hands of an agent who holds a claim or has typed.
// A screen rule, not a security measure: the authorisation stays in apps/api.
import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
} from "react";

/** `unknown` until the window is read: on the server, and while the token cannot be read. */
export type WindowSize = "unknown" | "large" | "small";

/** `wait` renders nothing of the page; `keep-hidden` leaves it as it is, hidden by `bo-small:`. */
export type MountDecision = "wait" | "mount" | "unmount" | "keep-hidden";

/**
 * Whether the page is rendered: `held` by a claim or a typing, `mounted` already on this path, `permitted` when the
 * path is one of the views of a phone (D58: queue 8, which shows itself in a small window).
 */
export function mountDecision(
  size: WindowSize,
  held: boolean,
  mounted: boolean,
  permitted = false,
): MountDecision {
  if (size === "unknown") {
    return "wait";
  }
  if (size === "large" || permitted) {
    return "mount";
  }
  if (!mounted) {
    return "wait";
  }
  return held ? "keep-hidden" : "unmount";
}

const QUERY_TOKEN = "--query-bo-small";

function smallWindowList(): MediaQueryList | null {
  const query = getComputedStyle(document.documentElement)
    .getPropertyValue(QUERY_TOKEN)
    .trim();
  return query === "" ? null : window.matchMedia(query);
}

function subscribe(onChange: () => void): () => void {
  const list = smallWindowList();
  list?.addEventListener("change", onChange);
  return () => list?.removeEventListener("change", onChange);
}

function readSize(): WindowSize {
  const list = smallWindowList();
  if (list === null) {
    return "unknown";
  }
  return list.matches ? "small" : "large";
}

const serverSize = (): WindowSize => "unknown";

export function useWindowSize(): WindowSize {
  return useSyncExternalStore(subscribe, readSize, serverSize);
}

/** Takes a hold on the page and returns what releases it. */
export type TakeHold = () => () => void;

const MountHoldContext = createContext<TakeHold | null>(null);

export const MountHoldProvider = MountHoldContext.Provider;

/**
 * Keeps the page mounted, hidden, when the window gets too small while `held` is true: a claim, or
 * something typed and not saved. Outside the guard of the shell, it does nothing.
 */
export function useMountHold(held: boolean): void {
  const takeHold = useContext(MountHoldContext);
  useEffect(
    () => (held && takeHold !== null ? takeHold() : undefined),
    [held, takeHold],
  );
}
