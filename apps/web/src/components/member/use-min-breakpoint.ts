"use client";

// Whether the window is at least as wide as a breakpoint of the tokens (`--breakpoint-md`, `--breakpoint-lg`), for the few
// screens whose DOM differs by width instead of hiding by CSS (a view that exists from 768 px and never below, E09 §5). The
// width is read from the token, never written here; before the browser answers, the answer is « narrow » (the cards).
import { useSyncExternalStore } from "react";

type Breakpoint = "md" | "lg" | "xl";

function listOf(breakpoint: Breakpoint): MediaQueryList | null {
  const width = getComputedStyle(document.documentElement)
    .getPropertyValue(`--breakpoint-${breakpoint}`)
    .trim();
  return width === "" ? null : window.matchMedia(`(min-width: ${width})`);
}

export function useMinBreakpoint(breakpoint: Breakpoint): boolean {
  return useSyncExternalStore(
    (notify) => {
      const list = listOf(breakpoint);
      list?.addEventListener("change", notify);
      return () => list?.removeEventListener("change", notify);
    },
    () => listOf(breakpoint)?.matches ?? false,
    () => false,
  );
}
