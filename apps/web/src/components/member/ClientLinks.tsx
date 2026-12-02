"use client";

// The one listener of the links of the member pages (RUE-A §1; RUBT-7): a plain click on an internal
// `<a href>` of a module of the catalogue is taken by the router, so that the page is not reloaded and the
// client keeps its state (a draft of the wizard, the journey in memory). It listens on `window`, in
// bubbling, so that it runs after React and the handlers of `Link` and `Button`: `defaultPrevented` tells
// it a click is already handled. Scrolling and the focus of the `h1` are the router's, nothing is prefetched.
// Renders nothing. The decision is client-links.ts's, a pure function.
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { REPORTS_UNPREFIXED_LINKS } from "@/config/link-report-client";
import { routing } from "@/i18n/routing";
import {
  clientNavigationOf,
  UNPREFIXED_LINK_MARK,
  unprefixedPathOf,
  type LinkAnchor,
  type LinkClick,
} from "./client-links";

function anchorOf(target: EventTarget | null): HTMLAnchorElement | null {
  if (!(target instanceof Element)) {
    return null;
  }
  const anchor = target.closest("a[href]");
  return anchor instanceof HTMLAnchorElement ? anchor : null;
}

export function ClientLinks(): null {
  const router = useRouter();
  useEffect(() => {
    const onClick = (event: MouseEvent): void => {
      const element = anchorOf(event.target);
      const click: LinkClick = event;
      const anchor: LinkAnchor | null =
        element === null
          ? null
          : {
              href: element.href,
              target: element.getAttribute("target") ?? "",
              download: element.hasAttribute("download"),
            };
      const current = new URL(window.location.href);
      const to = clientNavigationOf(click, anchor, current, routing.locales);
      if (to !== null) {
        event.preventDefault();
        router.push(to);
        return;
      }
      if (REPORTS_UNPREFIXED_LINKS) {
        const path = unprefixedPathOf(click, anchor, current, routing.locales);
        if (path !== null) {
          console.error(
            `${UNPREFIXED_LINK_MARK} an internal link without a language prefix reloads the page: ${path}`,
          );
        }
      }
    };
    window.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("click", onClick);
    };
  }, [router]);
  return null;
}
