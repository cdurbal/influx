// The decision of the delegated link of the member pages (RUE-A §1; RUBT-7), as plain functions: which
// click on an `<a href>` the router takes over, so that the page is never reloaded and the state of the
// client (a draft, the journey in memory) is kept. The modules of the catalogue keep their plain `<a>`
// (their twins of the backoffice are equal text, G8); `ClientLinks` listens once for the whole group.
// Nothing here reads the document or the router: the click, the anchor and the current address are given.

/** What the decision reads of a click (a `MouseEvent`, and nothing else of it). */
export type LinkClick = {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  defaultPrevented: boolean;
};

/** What the decision reads of the anchor: its address as the element resolves it, its `target`, its `download`. */
export type LinkAnchor = {
  /** The `href` of the element (absolute for a browser); a relative one is resolved against `current` all the same. */
  href: string;
  /** The `target` attribute, `""` when there is none. */
  target: string;
  /** Whether the anchor carries a `download` attribute. */
  download: boolean;
};

/** The schemes of a navigation of the page: any other (scripts, inline data, objects, mail and phone links) stays the browser's. */
const NAVIGATION_PROTOCOLS: ReadonlySet<string> = new Set(["http:", "https:"]);

/** The `target` values that stay in the window: an empty one, or `_self`. */
const SAME_WINDOW_TARGETS: ReadonlySet<string> = new Set(["", "_self"]);

type Decision =
  | { kind: "push"; to: string }
  | { kind: "native" }
  | { kind: "unprefixed"; path: string };

const NATIVE: Decision = { kind: "native" };

/** Whether a path is the prefix of a language and nothing else, with or without a closing slash. */
function isBarePrefix(pathname: string, locale: string): boolean {
  return pathname === `/${locale}` || pathname === `/${locale}/`;
}

function decisionOf(
  click: LinkClick,
  anchor: LinkAnchor | null,
  current: URL,
  locales: readonly string[],
): Decision {
  if (anchor === null) {
    return NATIVE;
  }
  // A plain click of the main button only: the others open a tab, a window or a menu, never this page.
  if (
    click.button !== 0 ||
    click.metaKey ||
    click.ctrlKey ||
    click.shiftKey ||
    click.altKey ||
    click.defaultPrevented
  ) {
    return NATIVE;
  }
  if (!SAME_WINDOW_TARGETS.has(anchor.target) || anchor.download) {
    return NATIVE;
  }
  // The origin is compared on the RESOLVED address, never on a prefix of the raw string: `//host`, `/\host`,
  // an address with a user name in front of another host, or a host that merely starts with ours, all resolve to another origin.
  let destination: URL;
  try {
    destination = new URL(anchor.href, current);
  } catch {
    return NATIVE;
  }
  if (
    !NAVIGATION_PROTOCOLS.has(destination.protocol) ||
    destination.origin !== current.origin
  ) {
    return NATIVE;
  }
  // The same page with an anchor: the browser scrolls to it, the router has nothing to add.
  if (
    destination.pathname === current.pathname &&
    destination.search === current.search &&
    destination.hash !== ""
  ) {
    return NATIVE;
  }
  // The bare prefix of a language (`/fr`, `/fr/`) is the landing, a page of the vitrine, which has not the charter of
  // the member spaces (D73): the browser loads it whole, and it is neither taken by the router nor reported (G3).
  if (locales.some((locale) => isBarePrefix(destination.pathname, locale))) {
    return NATIVE;
  }
  if (
    !locales.some((locale) => destination.pathname.startsWith(`/${locale}/`))
  ) {
    // The report names the path alone: a query or an anchor may carry a personal datum (D60, RUES-1).
    return { kind: "unprefixed", path: destination.pathname };
  }
  return {
    kind: "push",
    to: destination.pathname + destination.search + destination.hash,
  };
}

/**
 * The address the router pushes for a click, or null when the browser keeps it (a modified click, another
 * button, `defaultPrevented`, a `target` other than the window, a download, another origin or scheme, the same
 * page with an anchor, a path without the prefix of a language).
 */
export function clientNavigationOf(
  click: LinkClick,
  anchor: LinkAnchor | null,
  current: URL,
  locales: readonly string[],
): string | null {
  const decision = decisionOf(click, anchor, current, locales);
  return decision.kind === "push" ? decision.to : null;
}

/**
 * The path of a plain click on an internal link that carries no language prefix (RUE-A §1, G3): the router
 * leaves it to the browser, which reloads the page; a development build says so. Null for every other click.
 */
export function unprefixedPathOf(
  click: LinkClick,
  anchor: LinkAnchor | null,
  current: URL,
  locales: readonly string[],
): string | null {
  const decision = decisionOf(click, anchor, current, locales);
  return decision.kind === "unprefixed" ? decision.path : null;
}

/** The mark of the message written for such a link: the journeys of the e2e run count it as a finding (18 §9.3 A-7). */
export const UNPREFIXED_LINK_MARK = "[influx:link]";

/**
 * A plain click on a link of the same page with another query (a step of a wizard, ruf/modele-archi.md §1): the address
 * the page writes in the history itself, without the router (no round trip, nothing lost offline), or null for any
 * other click, which `ClientLinks` or the browser keeps. The decision is `clientNavigationOf`'s, on the resolved address.
 */
export function samePageNavigationOf(
  click: LinkClick,
  anchor: LinkAnchor | null,
  current: URL,
  locales: readonly string[],
): string | null {
  const to = clientNavigationOf(click, anchor, current, locales);
  if (to === null) {
    return null;
  }
  return new URL(to, current).pathname === current.pathname ? to : null;
}
