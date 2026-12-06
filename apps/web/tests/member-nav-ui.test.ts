// The main navigation of the member spaces as drawn (sn-fiche TN4; D74; 20 §11.8 "Sous-entrée de
// navigation"): the sub-entries nested in the active item only, one `aria-current` per page, the
// rubric as an ancestor without it on a sub-page, the sub-list hidden below lg by CSS alone; and
// the way back above the h1 of a sub-page. Server rendering, no browser, no router (the link is a
// plain <a>); the e2e of member-shell.spec.ts look at the pixels.
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  MemberNav,
  type MemberNavEntry,
  type MemberNavLinkProps,
  type MemberNavSteps,
} from "@/components/member/MemberNav";
import { PageBackContext, PageHeader } from "@/components/member/ui/PageHeader";
import {
  navLinkClasses,
  stepNavLinkClasses,
  subNavLinkClasses,
} from "@/components/member/shell-classes";
import { activePlaceOf, subEntriesOf } from "@/lib/member-nav";
import type { MemberPage } from "@/lib/member-paths";

function PlainLink({ children, ...props }: MemberNavLinkProps) {
  return createElement("a", props, children);
}

const ENTRIES: MemberNavEntry[] = [
  { entry: "home", href: "/marque", label: "Accueil", subEntries: [] },
  {
    entry: "account",
    href: "/compte",
    label: "Compte",
    subEntries: subEntriesOf("account").map((page) => ({
      page,
      href: `/${page}`,
      label: `label-${page}`,
    })),
  },
];

/** The markup of the navigation on `page`. */
function render(page: MemberPage | null): string {
  return renderToStaticMarkup(
    createElement(MemberNav, {
      label: "Navigation principale",
      entries: ENTRIES,
      place: activePlaceOf(page),
      LinkComponent: PlainLink,
    }),
  );
}

/** The opening tags of the links that carry `aria-current`, with their text. */
function currentLinks(markup: string): string[] {
  return [
    ...markup.matchAll(/<a [^>]*aria-current="page"[^>]*>(.*?)<\/a>/g),
  ].map((match) => match[1] ?? "");
}

/** The <li> of an entry, up to the next entry's or the end of the list. */
function itemOf(markup: string, href: string): string {
  const start = markup.indexOf(`<li class`, markup.indexOf("<ul") + 1);
  const items = markup.slice(start).split(/<li class="flex-1/);
  return items.find((item) => item.includes(`href="${href}"`)) ?? "";
}

describe("TN4: the sub-entries of the active rubric, in the one <nav>", () => {
  it("nests the four pages of Compte in its <li> on a sub-page, the current one marked alone", () => {
    const markup = render("accountData");
    expect(markup.match(/<nav[ >]/g)).toHaveLength(1);
    expect(markup.match(/<ul[ >]/g)).toHaveLength(2);
    const account = itemOf(markup, "/compte");
    expect(account).toMatch(/<ul class="[^"]*max-lg:hidden/);
    for (const page of subEntriesOf("account")) {
      expect(account, page).toContain(`label-${page}`);
    }
    expect(itemOf(markup, "/marque")).not.toContain("<ul");
    expect(currentLinks(markup)).toEqual(["label-accountData"]);
  });

  it("keeps the rubric as an ancestor on a sub-page: heavier, no aria-current", () => {
    const markup = render("accountPreferences");
    const rubric = /<a href="\/compte"[^>]*>/.exec(markup)?.[0] ?? "";
    expect(rubric).not.toContain("aria-current");
    expect(rubric).toContain("font-semibold");
    // In the column (lg), no surface and no line: those are the sub-entry's.
    expect(rubric).not.toMatch(/(?<![\w:-])bg-nav-item-active-bg/);
    expect(rubric).not.toContain("lg:before:w-(--border-width-thick)");
    const current = /<a [^>]*aria-current="page"[^>]*>/.exec(markup)?.[0] ?? "";
    expect(current).toContain("bg-nav-item-active-bg");
    expect(current).toContain("before:w-(--border-width-thick)");
  });

  it("marks the rubric itself on its page-menu, its sub-menu open and no sub-entry current", () => {
    const markup = render("accountHub");
    expect(currentLinks(markup)).toHaveLength(1);
    expect(currentLinks(markup)[0]).toContain("Compte");
    expect(itemOf(markup, "/compte")).toContain("label-accountDetails");
  });

  it("shows no sub-entry away from the rubric, and no current link at all off the navigation", () => {
    const home = render("advertiserHome");
    expect(home.match(/<ul[ >]/g)).toHaveLength(1);
    expect(currentLinks(home)).toHaveLength(1);
    expect(currentLinks(home)[0]).toContain("Accueil");
    expect(currentLinks(render(null))).toEqual([]);
  });

  it("gives a sub-entry no icon, its label aligned on the rubric's, a touch target and text-sm", () => {
    const markup = render("accountSessions");
    const sub = /<a href="\/accountDetails"[^>]*>(.*?)<\/a>/.exec(markup);
    expect(sub?.[1]).toBe("label-accountDetails");
    expect(sub?.[0]).toContain("min-h-(--size-touch-target)");
    expect(sub?.[0]).toContain("text-sm");
    expect(sub?.[0]).toContain("rounded-md");
    expect(sub?.[0]).toContain("pl-(--spacing-nav-sub-indent)");
  });
});

describe("RUF-fix-11: the steps of a profile, a third level under « Mon profil » (D97 (2), amending D74)", () => {
  const PROFILE_ENTRIES: MemberNavEntry[] = [
    {
      entry: "account",
      href: "/compte",
      label: "Compte",
      subEntries: (["accountProfile", "accountData"] as const).map((page) => ({
        page,
        href: `/${page}`,
        label: `label-${page}`,
      })),
    },
  ];
  const step = (
    number: number,
    state: "current" | "done" | "gap" | "todo",
    word: string,
  ) => ({
    kind: "step" as const,
    href: `/compte/profil?step=${number}`,
    number,
    label: `Étape-${number}`,
    state,
    word,
  });
  /** Moment 1 on step 2 (with the review), on the review, or moment 3 on step 1 (the steps alone). */
  const MOMENT_1: MemberNavSteps = {
    page: "accountProfile",
    label: "Étapes",
    links: [
      step(1, "done", "Faite"),
      step(2, "current", "En cours"),
      step(3, "todo", "À venir"),
      {
        kind: "review",
        href: "/compte/profil?step=verifier",
        label: "Vérifier et publier",
        current: false,
      },
    ],
  };
  const ON_REVIEW: MemberNavSteps = {
    ...MOMENT_1,
    links: [
      step(1, "done", "Faite"),
      step(2, "gap", "À compléter"),
      step(3, "done", "Faite"),
      {
        kind: "review",
        href: "/compte/profil?step=verifier",
        label: "Vérifier et publier",
        current: true,
      },
    ],
  };
  const MOMENT_3: MemberNavSteps = {
    ...MOMENT_1,
    links: [
      step(1, "current", "En cours"),
      step(2, "done", "Faite"),
      step(3, "done", "Faite"),
    ],
  };
  const renderSteps = (page: MemberPage | null, steps: MemberNavSteps | null) =>
    renderToStaticMarkup(
      createElement(MemberNav, {
        label: "Navigation principale",
        entries: PROFILE_ENTRIES,
        place: activePlaceOf(page),
        steps,
        LinkComponent: PlainLink,
      }),
    );

  it("nests a list named « Étapes » under « Mon profil », the step shown its one aria-current, the sub-entry an ancestor", () => {
    const markup = renderSteps("accountProfile", MOMENT_1);
    expect(markup.match(/<nav[ >]/g)).toHaveLength(1);
    const list = /<ul aria-label="Étapes"[^>]*>(.*?)<\/ul>/.exec(markup);
    expect(list).not.toBeNull();
    // nested in the <li> of « Mon profil », right after its link
    const profile = markup.indexOf('href="/accountProfile"');
    expect(profile).toBeGreaterThan(-1);
    expect(markup.indexOf('aria-label="Étapes"')).toBeGreaterThan(profile);
    expect(markup.indexOf('aria-label="Étapes"')).toBeLessThan(
      markup.indexOf('href="/accountData"'),
    );
    expect(currentLinks(markup)).toHaveLength(1);
    expect(currentLinks(markup)[0]).toContain("Étape-2");
    const sub = /<a href="\/accountProfile"[^>]*>/.exec(markup)?.[0] ?? "";
    expect(sub).not.toContain("aria-current");
    expect(sub).toContain("font-semibold");
    expect(sub).not.toMatch(/(?<![\w:-])bg-nav-item-active-bg/);
  });

  it("writes each step as its shape, « n · label » and its word after a hidden comma, its state in data-step-state, 44 px at least", () => {
    const markup = renderSteps("accountProfile", MOMENT_1);
    const links = [
      ...markup.matchAll(
        /<a href="\/compte\/profil\?step=(\w+)"[^>]*>(.*?)<\/a>/g,
      ),
    ];
    expect(links.map((match) => match[1])).toEqual(["1", "2", "3", "verifier"]);
    const [one, two, three, review] = links.map((match) => match[0]);
    expect(one).toContain('data-step-state="done"');
    expect(two).toContain('data-step-state="current"');
    expect(three).toContain('data-step-state="todo"');
    expect(review).not.toContain("data-step-state");
    expect(review).toContain("data-step-review");
    // the visible text is the name: no aria-label on a step (2.5.3)
    for (const link of [one, two, three, review]) {
      expect(link).not.toContain("aria-label");
      expect(link).toContain("min-h-(--size-touch-target)");
      expect(link).toMatch(/<svg[^>]*aria-hidden="true"/);
    }
    const text = (link = "") => link.replace(/<[^>]+>/g, "");
    expect(text(two)).toBe("2 · Étape-2, En cours");
    expect(two).toContain('<span class="sr-only">, </span>');
    expect(text(review)).toBe("Vérifier et publier");
    // one shape per state: check, triangle, dotted circle, dashed circle, the list of the review
    expect(one).toContain("lucide-circle-check");
    expect(two).toContain("lucide-circle-dot");
    expect(three).toContain("lucide-circle-dashed");
    expect(review).toContain("lucide-list-checks");
    expect(text(renderSteps("accountProfile", ON_REVIEW))).toContain(
      "2 · Étape-2, À compléter",
    );
    expect(renderSteps("accountProfile", ON_REVIEW)).toContain(
      "lucide-triangle-alert",
    );
  });

  it("marks the review current on the review, and lists the steps alone at moment 3", () => {
    const review = renderSteps("accountProfile", ON_REVIEW);
    expect(currentLinks(review)).toHaveLength(1);
    expect(currentLinks(review)[0]).toContain("Vérifier et publier");
    const moment3 = renderSteps("accountProfile", MOMENT_3);
    expect(moment3).not.toContain("Vérifier et publier");
    expect(currentLinks(moment3)).toHaveLength(1);
    expect(currentLinks(moment3)[0]).toContain("Étape-1");
  });

  it("draws no step without a publication (« Mon profil », loading) nor on another page, « Mon profil » then current", () => {
    const none = renderSteps("accountProfile", null);
    expect(none).not.toContain('aria-label="Étapes"');
    expect(currentLinks(none)).toEqual(["label-accountProfile"]);
    const elsewhere = renderSteps("accountData", MOMENT_1);
    expect(elsewhere).not.toContain('aria-label="Étapes"');
    expect(currentLinks(elsewhere)).toEqual(["label-accountData"]);
  });

  it("gives the current step the surface, the line and the forced-colours contour of a current sub-entry", () => {
    expect(stepNavLinkClasses(true)).toContain("bg-nav-item-active-bg");
    expect(stepNavLinkClasses(true)).toContain(
      "before:w-(--border-width-thick)",
    );
    expect(stepNavLinkClasses(true)).toContain(
      "forced-colors:not-focus-visible:outline-solid",
    );
    expect(stepNavLinkClasses(false)).not.toContain("bg-nav-item-active-bg");
    expect(subNavLinkClasses(false, true)).toContain("font-semibold");
    expect(subNavLinkClasses(false, true)).not.toContain("forced-colors:");
  });
});

describe("AP1: the current entry under forced colours (20 §11.8; U-3)", () => {
  /** The contour a link takes at rest, `scope` being the variant that narrows it to the bar. */
  const contour = (scope = "") =>
    [
      "outline-solid",
      "outline-(length:--border-width-thick)",
      "outline-transparent",
      "outline-offset-(--focus-ring-offset-inset)",
    ].map((utility) => `forced-colors:${scope}not-focus-visible:${utility}`);
  const forced = (classes: string) =>
    classes.split(" ").filter((name) => name.startsWith("forced-colors:"));

  it("contours the current entry, sub-entry and, in the bar alone, the ancestor, never at focus", () => {
    expect(forced(navLinkClasses("current"))).toEqual(contour());
    expect(forced(subNavLinkClasses(true))).toEqual(contour());
    expect(forced(navLinkClasses("ancestor"))).toEqual(contour("max-lg:"));
    expect(forced(navLinkClasses("idle"))).toEqual([]);
    expect(forced(subNavLinkClasses(false))).toEqual([]);
    const all = [
      ...(["current", "ancestor", "idle"] as const).map(navLinkClasses),
      subNavLinkClasses(true),
    ].join(" ");
    expect(all).not.toMatch(/forced-color-adjust|Highlight|CanvasText/);
  });
});

describe("the way back above the h1 of a sub-page (D74, sn-fiche Retour)", () => {
  const header = (back: ReactNode) =>
    renderToStaticMarkup(
      createElement(
        PageBackContext,
        { value: back },
        createElement(PageHeader, { title: "Mes données" }),
      ),
    );

  it("draws the link given by the rubric's frame before the h1, and nothing without it", () => {
    const markup = header(
      createElement("a", { href: "/compte" }, "Mon compte"),
    );
    expect(markup.indexOf('href="/compte"')).toBeGreaterThan(-1);
    expect(markup.indexOf('href="/compte"')).toBeLessThan(
      markup.indexOf("<h1"),
    );
    expect(markup.match(/<h1[ >]/g)).toHaveLength(1);
    expect(header(null)).not.toContain("<a");
  });
});
