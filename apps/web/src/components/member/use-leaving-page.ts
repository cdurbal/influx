"use client";

// Whether a link to another page has been clicked (jalons/ruf, commit 07): a screen that writes its own address by
// `history` (the step of a wizard) must then leave it alone, or the write takes the pending navigation over and the
// click is lost. Read on the capture phase of the document, before the router's own handlers prevent the click.
import { useEffect, useRef, type RefObject } from "react";
import { routing } from "@/i18n/routing";
import {
  clientNavigationOf,
  samePageNavigationOf,
  type LinkAnchor,
} from "./client-links";

export function useLeavingPage(): RefObject<boolean> {
  const leaving = useRef(false);
  useEffect(() => {
    const onClick = (event: MouseEvent): void => {
      const target = event.target;
      const link = target instanceof Element ? target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement)) {
        return;
      }
      const anchor: LinkAnchor = {
        href: link.href,
        target: link.getAttribute("target") ?? "",
        download: link.hasAttribute("download"),
      };
      const current = new URL(window.location.href);
      if (
        clientNavigationOf(event, anchor, current, routing.locales) !== null
      ) {
        // A link of this page with another query is not a way out.
        leaving.current =
          samePageNavigationOf(event, anchor, current, routing.locales) ===
          null;
      }
    };
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
    };
  }, []);
  return leaving;
}
