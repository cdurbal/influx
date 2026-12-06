"use client";

// The links of a page to itself with another query (the segments of a wizard, the names of what is missing; RU-32,
// ruf/modele-archi.md §1): a native listener on the envelope of the screen writes the new address in the history by
// `pushState`, which Next follows in `useSearchParams`, so that the step changes with no round trip to the server and
// the draft in memory is kept. It runs before `ClientLinks` (on `window`), which leaves a click `defaultPrevented`
// alone; a link to another page and a modified click stay theirs. Nothing of a field goes into the history (D60).
// `within`: only the links inside an element that matches it (the steps of the column, D97 (2)), the others left to
// the router.
import { useEffect, type RefObject } from "react";
import { routing } from "@/i18n/routing";
import {
  samePageNavigationOf,
  type LinkAnchor,
  type LinkClick,
} from "./client-links";

export function useSamePageLinks(
  envelope: RefObject<HTMLElement | null>,
  within?: string,
): void {
  useEffect(() => {
    const element = envelope.current;
    if (element === null) {
      return;
    }
    const onClick = (event: MouseEvent): void => {
      const target = event.target;
      const link = target instanceof Element ? target.closest("a[href]") : null;
      if (
        !(link instanceof HTMLAnchorElement) ||
        (within !== undefined && link.closest(within) === null)
      ) {
        return;
      }
      const click: LinkClick = event;
      const anchor: LinkAnchor = {
        href: link.href,
        target: link.getAttribute("target") ?? "",
        download: link.hasAttribute("download"),
      };
      const to = samePageNavigationOf(
        click,
        anchor,
        new URL(window.location.href),
        routing.locales,
      );
      if (to !== null) {
        event.preventDefault();
        window.history.pushState(null, "", to);
      }
    };
    element.addEventListener("click", onClick);
    return () => {
      element.removeEventListener("click", onClick);
    };
  }, [envelope, within]);
}
