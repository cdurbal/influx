// The main navigation of the backoffice as drawn (sn-fiche TN5; D74; 17b §1.7 "Second niveau"; 20
// §11.8 "Sous-entrée de navigation"): no section links any more, the screens of the active entry
// nested in its <li> of the rail, one `aria-current` per page, the entry an ancestor without it,
// and no Administration for an agent (CA63). Server rendering, no browser, no router (the link is
// a plain <a>); the e2e of backoffice.spec.ts look at the pixels.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BoCrumbs } from "../src/components/BoCrumbs";
import { BoNav, type BoNavLinkProps } from "../src/components/BoNav";
import {
  activePlaceOf,
  crumbsOf,
  navItemsOf,
  type InternalRole,
  type QueueCounters,
} from "../src/components/bo-nav";
import { messages } from "../src/messages/fr";

function PlainLink({ children, ...props }: BoNavLinkProps) {
  return createElement("a", props, children);
}

/** The markup of the navigation of `role` on `pathname`. */
function render(
  role: InternalRole,
  pathname: string,
  counters?: QueueCounters,
  search = "",
): string {
  return renderToStaticMarkup(
    createElement(BoNav, {
      items: navItemsOf(role),
      place: activePlaceOf(pathname, search),
      counters,
      LinkComponent: PlainLink,
    }),
  );
}

/** The texts of the links that carry `aria-current`, their icon left out. */
function currentLinks(markup: string): string[] {
  return [
    ...markup.matchAll(/<a [^>]*aria-current="page"[^>]*>(.*?)<\/a>/g),
  ].map((match) => (match[1] ?? "").replace(/<svg.*<\/svg>/, ""));
}

/** The top-level <li> of the entry whose link is `href`, its nested list included. */
function itemOf(markup: string, href: string): string {
  const top = markup.slice(markup.indexOf("<ul") + 3);
  const items: string[] = [];
  let depth = 0;
  let start = -1;
  for (const match of top.matchAll(/<(\/?)(li|ul)[ >]/g)) {
    const closing = match[1] === "/";
    if (match[2] === "ul") {
      depth += closing ? -1 : 1;
      continue;
    }
    if (depth === 0 && !closing) {
      start = match.index;
    }
    if (depth === 0 && closing) {
      items.push(top.slice(start, match.index));
    }
  }
  return items.find((item) => item.includes(`href="${href}"`)) ?? "";
}

const shellSource = readFileSync(
  new URL("../src/components/Shell.tsx", import.meta.url),
  "utf8",
);

describe("TN5, E04.1-T02: the sub-entries of the active entry, in the one <nav> of the rail", () => {
  it("leaves the shell without section links nor a <nav> of its own: BoNav draws the only one", () => {
    expect(shellSource).not.toContain("SectionLinks");
    expect(shellSource).not.toContain("sectionLinkClasses");
    // A JSX <nav> holds an attribute; the comments only name the element.
    expect(shellSource).not.toMatch(/<nav\s[^>]*=/);
    expect(shellSource).toContain("<BoNav");
  });

  it("reads the counters with no timer nor read on focus (15 RG17, modele-archi.md §1)", () => {
    const source = readFileSync(
      new URL("../src/components/use-queue-overview.ts", import.meta.url),
      "utf8",
    );
    expect(source).toContain("readQueueOverview");
    expect(source).not.toMatch(
      /setInterval|setTimeout|addEventListener|visibilitychange/,
    );
  });

  it("nests Inscrits and Invitations in the <li> of Comptes on a record, Inscrits current alone", () => {
    const markup = render(
      "admin",
      "/inscrits/7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22",
    );
    expect(markup.match(/<nav[ >]/g)).toHaveLength(1);
    expect(markup.match(/<ul[ >]/g)).toHaveLength(2);
    const accounts = itemOf(markup, "/inscrits");
    expect(accounts).toContain(`>${messages.nav.memberInvitations}</a>`);
    expect(accounts).toMatch(/^<li class="[^"]*max-lg:basis-full/);
    expect(itemOf(markup, "/comptes-internes")).not.toContain("<ul");
    expect(currentLinks(markup)).toEqual([messages.nav.signups]);
  });

  it("keeps the entry as an ancestor: heavier, no aria-current, no surface, no line", () => {
    const markup = render("admin", "/invitations");
    const entry = /<a href="\/inscrits"[^>]*>/.exec(markup)?.[0] ?? "";
    expect(entry).not.toContain("aria-current");
    expect(entry).toContain("font-semibold");
    expect(entry).not.toContain("bg-nav-item-active-bg");
    expect(entry).not.toContain("before:bg-nav-item-active-indicator");
    expect(currentLinks(markup)).toEqual([messages.nav.memberInvitations]);
    const current = /<a [^>]*aria-current="page"[^>]*>/.exec(markup)?.[0] ?? "";
    expect(current).toContain("bg-nav-item-active-bg");
    expect(current).toContain("lg:before:w-(--border-width-thick)");
  });

  it("opens the sub-menu of Administration for an admin, its four screens in order", () => {
    const markup = render("admin", "/reglages/apollo");
    const admin = itemOf(markup, "/comptes-internes");
    const positions = [
      messages.nav.internalAccounts,
      messages.nav.apollo,
      messages.nav.health,
    ].map((label) => admin.indexOf(`>${label}</a>`));
    expect(positions.every((position) => position > -1)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(currentLinks(markup)).toEqual([messages.nav.apollo]);
  });

  it("marks the dashboard itself on its single screen, with the sub-entries of « Files » alone (F0 1)", () => {
    const markup = render("admin", "/accueil");
    const files = itemOf(markup, "/files/profils-marque");
    expect(files).toContain(`>${messages.nav.rail.brandReviewQueue}</a>`);
    expect(itemOf(markup, "/inscrits")).not.toContain("<ul");
    expect(itemOf(markup, "/comptes-internes")).not.toContain("<ul");
    expect(currentLinks(markup)).toEqual([messages.nav.dashboard]);
    expect(currentLinks(render("admin", "/absente"))).toEqual([]);
  });

  it("opens the three screens of Files under the entry on each of them and on an entry of queue 1, one aria-current, for an agent too (L2C-16, L2E-21)", () => {
    const places = [
      ["/files/profils-marque", messages.nav.rail.brandReviewQueue],
      [
        "/files/profils-marque/7f1c3c1e-2d0b-4a52-9c5e-0d3b8f7a1b22",
        messages.nav.rail.brandReviewQueue,
      ],
      ["/files/verifications-createurs", messages.nav.verificationCreators],
      ["/files/verifications-marques", messages.nav.verificationBrands],
    ] as const;
    for (const [pathname, current] of places) {
      for (const role of ["agent", "admin"] as const) {
        const markup = render(role, pathname);
        const files = itemOf(markup, "/files/profils-marque");
        // Files is an ancestor, its three screens nested in order, the page's own the only current one
        expect(currentLinks(markup), pathname).toEqual([current]);
        const positions = [
          messages.nav.rail.brandReviewQueue,
          messages.nav.verificationCreators,
          messages.nav.verificationBrands,
        ].map((label) => files.indexOf(`>${label}</a>`));
        expect(positions.every((position) => position > -1)).toBe(true);
        expect([...positions].sort((x, y) => x - y)).toEqual(positions);
      }
    }
  });

  it("gives an agent no Administration, nor any of its screens (CA63, E04.1-CA09)", () => {
    const markup = render("agent", "/inscrits");
    for (const adminOnly of [
      messages.nav.admin,
      messages.nav.dualControl,
      messages.nav.internalAccounts,
      messages.nav.apollo,
      messages.nav.registrySources,
      messages.nav.health,
    ]) {
      expect(markup).not.toContain(`${adminOnly}</a>`);
    }
    expect(currentLinks(markup)).toEqual([messages.nav.signups]);
  });

  it("gives a sub-entry no icon, its label aligned on the entry's in the rail, a row of 36 px", () => {
    const markup = render("admin", "/inscrits");
    const sub = /<a href="\/invitations"[^>]*>(.*?)<\/a>/.exec(markup);
    expect(sub?.[1]).toBe(messages.nav.memberInvitations);
    expect(sub?.[0]).toContain("h-(--spacing-bo-row-h)");
    expect(sub?.[0]).toContain("text-sm");
    expect(sub?.[0]).toContain("lg:pl-(--spacing-nav-sub-indent)");
  });
});

describe("RUC-T4: the figures, the surtitles and the breadcrumb as drawn (E04.1-CA05 to CA08, CA11)", () => {
  const counters: QueueCounters = {
    total: { count: 12, late: 4 },
    sections: {
      brandReviewQueue: { count: 7, late: 3 },
      creatorReviewQueue: { count: 0, late: 0 },
      portfolioQueue: { count: 5, late: 1 },
      syncFailures: { count: 3, late: null },
    },
  };
  /** What a screen reader hears of a fragment, roughly: the tags and the drawn icons left out. */
  const words = (markup: string) =>
    markup
      .replace(/<svg.*?<\/svg>/g, "")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ");
  const linkOf = (markup: string, href: string) =>
    new RegExp(`<a href="${href}"[^>]*>(.*?)</a>`).exec(markup)?.[1] ?? "";

  it("E04.1-CA06, E04.1-CA07: writes the total and the late ones on the line of Files, a flag and read words in the red of lateness, an empty queue a check and « vide »; nothing without counters", () => {
    const markup = render("agent", "/files/profils-marque", counters);
    const line = linkOf(markup, "/files/profils-marque");
    expect(words(line)).toBe(
      `${messages.nav.queues} 12 4 ${messages.shell.overdue}`,
    );
    expect(line).toContain("text-bo-sla-overdue-text");
    expect(line).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(line).toContain(`<span class="sr-only"> ${messages.shell.overdue}`);
    expect(line).toContain("tabular-nums");
    expect(line).not.toContain("aria-label");
    const empty = linkOf(markup, "/files/profils-createur");
    expect(words(empty)).toBe(
      `${messages.nav.rail.creatorReviewQueue} ${messages.shell.emptyQueue}`,
    );
    expect(empty).toContain("<svg");
    expect(empty).toContain("text-text-tertiary");
    expect(words(linkOf(markup, "/files/visuels"))).toBe(
      `${messages.nav.rail.portfolioQueue} 5`,
    );
    expect(words(linkOf(markup, "/inscrits\\?syncState=failed"))).toBe(
      `${messages.nav.syncFailures} 3`,
    );
    // a queue the read does not serve shows nothing, never a made-up zero
    expect(words(linkOf(markup, "/files/campagnes"))).toBe(
      messages.nav.rail.campaignReviewQueue,
    );
    const bare = render("agent", "/files/profils-marque");
    expect(bare).not.toContain("tabular-nums");
    expect(bare).not.toContain(messages.shell.overdue);
    // no red without a late entry
    expect(
      render("agent", "/accueil", {
        total: { count: 2, late: 0 },
        sections: { portfolioQueue: { count: 2, late: 0 } },
      }),
    ).not.toContain("text-bo-sla-overdue-text");
  });

  it("E04.1-CA08: names each list of queues by a surtitle that is no link, button nor heading, read but unseen under lg; still one <nav> and one aria-current", () => {
    const markup = render("admin", "/files/visuels");
    for (const [group, label] of Object.entries(messages.shell.navGroups)) {
      const id = `bo-nav-group-${group}`;
      expect(markup).toMatch(
        new RegExp(
          `<p id="${id}" class="[^"]*max-lg:sr-only[^"]*">${label}</p><ul aria-labelledby="${id}"`,
        ),
      );
    }
    expect(markup).not.toMatch(/<(h[1-6]|button)[ >]/);
    expect(markup.match(/<nav[ >]/g)).toHaveLength(1);
    expect(currentLinks(markup)).toEqual([messages.nav.rail.portfolioQueue]);
    // Files is unfolded on the dashboard (F0 1) and folded elsewhere; a group-less entry has no surtitle
    expect(render("agent", "/accueil")).toContain("bo-nav-group-");
    expect(render("agent", "/inscrits")).not.toContain("bo-nav-group-");
  });

  it("makes « Échecs de synchronisation » current on the filtered list, and Inscrits without the filter (F0 5)", () => {
    expect(
      currentLinks(render("agent", "/inscrits", undefined, "syncState=failed")),
    ).toEqual([messages.nav.syncFailures]);
    expect(currentLinks(render("agent", "/inscrits"))).toEqual([
      messages.nav.signups,
    ]);
  });

  it("draws the breadcrumb as a plain ordered list, without <nav> nor aria-current, nothing on the dashboard", () => {
    const crumbs = (pathname: string) =>
      renderToStaticMarkup(
        createElement(BoCrumbs, {
          crumbs: crumbsOf(pathname, navItemsOf("admin")),
          LinkComponent: PlainLink,
        }),
      );
    expect(crumbs("/accueil")).toBe("");
    const list = crumbs("/inscrits");
    expect(list).toMatch(
      new RegExp(`^<ol aria-label="${messages.shell.breadcrumb}"`),
    );
    expect(list).not.toContain("<nav");
    expect(list).not.toContain("aria-current");
    expect(list.match(/<a /g)).toHaveLength(1);
    expect(list.match(/<svg/g)).toHaveLength(1);
    expect(words(list)).toBe(`${messages.nav.accounts}${messages.nav.signups}`);
    expect(crumbs("/inscrits/7f1c3c1e").match(/<a /g)).toHaveLength(2);
  });
});
