// RUC-T1 (archives/jalons/ruc/fix-7.md; RUCT-3; 02a C01 to C16, "BO"; 17b §6.1, §6.3): the backoffice values
// of the primitives. G8 and G8b hold the twin `.tsx`, the names and the keys; nothing there reads a
// value. Each case reads a value of the workstation by its token (a `-bo-` name or the KEO scale),
// never by a pixel, and where the backoffice has a figure of its own, holds it apart from the class
// of the members. C04 has no twin (modele-archi §0 point 5): no case. Server rendering, no browser:
// the computed sizes are not measured here.
import { readFileSync } from "node:fs";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { actionLinkClasses as memberActionLinkClasses } from "../../web/src/components/member/ui/action-link-classes";
import { buttonClasses as memberButtonClasses } from "../../web/src/components/member/ui/button-classes";
import { counterBadgeClasses as memberCounterBadgeClasses } from "../../web/src/components/member/ui/counter-badge-classes";
import { EMPTY_STATE_BODY_CLASSES as MEMBER_EMPTY_STATE_BODY_CLASSES } from "../../web/src/components/member/ui/empty-state-classes";
import { innerPanelClasses as memberInnerPanelClasses } from "../../web/src/components/member/ui/inner-panel-classes";
import { pageFrameClasses as memberPageFrameClasses } from "../../web/src/components/member/ui/page-frame-classes";
import { PAGE_HEADER_LEAD_CLASSES as MEMBER_PAGE_HEADER_LEAD_CLASSES } from "../../web/src/components/member/ui/page-header-classes";
import { propertyListClasses as memberPropertyListClasses } from "../../web/src/components/member/ui/property-list-classes";
import { TOUCH_ZONE_CLASSES as MEMBER_TOUCH_ZONE_CLASSES } from "../../web/src/components/member/ui/touch-zone-classes";
import { ActionLink } from "../src/components/ui/ActionLink";
import { actionLinkClasses } from "../src/components/ui/action-link-classes";
import { Button } from "../src/components/ui/Button";
import {
  buttonClasses,
  type ButtonSize,
  type ButtonVariant,
} from "../src/components/ui/button-classes";
import { CardActions } from "../src/components/ui/CardActions";
import { CounterBadge } from "../src/components/ui/CounterBadge";
import { counterBadgeClasses } from "../src/components/ui/counter-badge-classes";
import { EmptyState } from "../src/components/ui/EmptyState";
import { emptyStateClasses } from "../src/components/ui/empty-state-classes";
import { InnerPanel } from "../src/components/ui/InnerPanel";
import { innerPanelClasses } from "../src/components/ui/inner-panel-classes";
import { PageFrame } from "../src/components/ui/PageFrame";
import { pageFrameClasses } from "../src/components/ui/page-frame-classes";
import { PageHeader } from "../src/components/ui/PageHeader";
import { PAGE_HEADER_LEAD_CLASSES } from "../src/components/ui/page-header-classes";
import { PropertyList } from "../src/components/ui/PropertyList";
import { propertyListClasses } from "../src/components/ui/property-list-classes";
import { Section } from "../src/components/ui/Section";
import { StatusBadge } from "../src/components/ui/StatusBadge";
import {
  statusBadgeClasses,
  type StatusTone,
} from "../src/components/ui/status-badge-classes";
import { TOUCH_ZONE_CLASSES } from "../src/components/ui/touch-zone-classes";

/** The content of a component that asks for some: spread, `react/no-children-prop` forbidding the key. */
const CONTENT = { children: "x" };

const BUTTON_VARIANTS: ButtonVariant[] = [
  "primary",
  "secondary",
  "danger",
  "text",
];
const BUTTON_SIZES: ButtonSize[] = ["sm", "bar", "md", "lg"];
const TONES: StatusTone[] = [
  "neutral",
  "success",
  "warning",
  "error",
  "info",
  "verified",
];

const tokensOfBackoffice = readFileSync(
  new URL("../src/styles/tokens-backoffice.css", import.meta.url),
  "utf8",
);

const listOf = (classes: string) => classes.split(/\s+/).filter(Boolean);

/** The opening tags of the markup, in order. */
const openingTags = (markup: string) => markup.match(/<[a-z][^>]*>/g) ?? [];

/** The opening tags of one element. */
const tagsOf = (markup: string, element: string) =>
  openingTags(markup).filter((tag) =>
    new RegExp(`^<${element}(?=[ />])`).test(tag),
  );

/** The classes written on an opening tag, one by one. */
const classesOfTag = (tag: string) =>
  listOf((/ class="([^"]*)"/.exec(tag)?.[1] ?? "").replaceAll("&amp;", "&"));

const rootTag = (markup: string) => openingTags(markup)[0] ?? "";
const rootClasses = (markup: string) => classesOfTag(rootTag(markup));

const render = (element: ReactElement) => renderToStaticMarkup(element);

const frame = () =>
  render(createElement(PageFrame, { variant: "bo", ...CONTENT }));

const header = (titleSize?: "page" | "section") =>
  render(
    createElement(PageHeader, {
      title: "Titre",
      titleSize,
      crumbs: [{ href: "/files", label: "Files" }, { label: "Dossier" }],
      lead: "Chapeau",
      badges: "Badge",
      actions: "Action",
      meta: "Fait",
    }),
  );

const section = () =>
  render(
    createElement(Section, { title: "Section", variant: "bo", ...CONTENT }),
  );

const properties = (size?: "xs") =>
  render(
    createElement(PropertyList, {
      size,
      emptyLabel: "Non renseigne",
      items: [
        { label: "Pays", value: "France" },
        { label: "Site", value: null, empty: true },
      ],
    }),
  );

const link = (
  variant: "inline" | "go" | "save",
  changes: { dense?: boolean; pressed?: boolean; href?: string } = {},
) => render(createElement(ActionLink, { variant, ...CONTENT, ...changes }));

describe("RUC-T1 the backoffice values of the primitives", () => {
  it("C01: the `bo` frame is 32 by 48 px with a 24 px gap, by the KEO scale", () => {
    const classes = rootClasses(frame());
    expect(classes).toEqual(expect.arrayContaining(["px-8", "py-6", "gap-5"]));
    const memberWide = listOf(memberPageFrameClasses("wide"));
    for (const memberOnly of ["px-page-gutter", "py-section-header", "gap-6"]) {
      expect(memberWide).toContain(memberOnly);
      expect(classes).not.toContain(memberOnly);
    }
  });

  it("C01: the backoffice frame draws no header glow, the shell holds the one of the page", () => {
    expect(memberPageFrameClasses("bo")).toContain("bg-header-glow");
    for (const variant of ["wide", "narrow", "bo"] as const) {
      expect(pageFrameClasses(variant)).not.toContain("header-glow");
    }
  });

  it("C02: one h1 and no other heading, `page` or `section`, in Manrope 800", () => {
    for (const [titleSize, size] of [
      ["page", "text-title-page"],
      ["section", "text-title-section"],
    ] as const) {
      const markup = header(titleSize);
      expect(tagsOf(markup, "h1")).toHaveLength(1);
      expect(markup.match(/<h[1-6](?=[ >])/g)).toHaveLength(1);
      expect(classesOfTag(tagsOf(markup, "h1")[0]!)).toEqual(
        expect.arrayContaining(["font-display", "font-extrabold", size]),
      );
    }
  });

  it("C02: the lead reads at the 14 px of the workstation, 16 px for a member", () => {
    const lead = tagsOf(header(), "p")[0]!;
    expect(classesOfTag(lead)).toEqual(listOf(PAGE_HEADER_LEAD_CLASSES));
    expect(classesOfTag(lead)).toContain("text-sm");
    expect(listOf(MEMBER_PAGE_HEADER_LEAD_CLASSES)).toContain("text-md");
    expect(classesOfTag(lead)).not.toContain("text-md");
  });

  it("C03: `bo` is a 16 px bold h2, 12 px above its content and 24 px under the hairline", () => {
    const markup = section();
    expect(rootClasses(markup)).toEqual(
      expect.arrayContaining([
        "gap-3",
        "pt-5",
        "border-t-(length:--border-width-thin)",
        "border-border-default",
        "first-of-type:border-t-0",
        "first-of-type:pt-0",
      ]),
    );
    expect(classesOfTag(tagsOf(markup, "h2")[0]!)).toEqual(
      expect.arrayContaining(["text-md", "font-bold", "font-display"]),
    );
  });

  it("C05: a raised panel of radius 12 and 16 px with no contour; `readonly` is 12 by 16", () => {
    const panel = listOf(innerPanelClasses("default"));
    expect(panel).toEqual(
      expect.arrayContaining([
        "bg-surface-raised",
        "rounded-md",
        "p-4",
        "gap-3",
      ]),
    );
    expect(panel.filter((name) => name.startsWith("border"))).toEqual([]);
    expect(listOf(innerPanelClasses("readonly"))).toEqual(
      expect.arrayContaining(["px-4", "py-3", "gap-y-2"]),
    );
  });

  it("C05: `form`, the panel of the backoffice, stops at `container-bo-form` (52 rem)", () => {
    const form = render(
      createElement(InnerPanel, { variant: "form", ...CONTENT }),
    );
    expect(rootClasses(form)).toContain("max-w-(--container-bo-form)");
    expect(memberInnerPanelClasses("form")).not.toContain("max-w-");
    expect(tokensOfBackoffice).toMatch(/--container-bo-form:\s*52rem;/);
  });

  it("C07: the column of the backoffice is 12 px with 8 by 12, the list 14 px with 8 by 24", () => {
    const column = rootClasses(properties("xs"));
    expect(column).toEqual(
      expect.arrayContaining(["text-xs", "gap-y-2", "gap-x-3"]),
    );
    const usual = rootClasses(properties());
    expect(usual).toEqual(
      expect.arrayContaining(["text-sm", "gap-y-2", "gap-x-5"]),
    );
    const markup = properties("xs");
    expect(classesOfTag(tagsOf(markup, "dt")[0]!)).toEqual(
      expect.arrayContaining(["font-semibold", "text-text-secondary"]),
    );
    const [filled, empty] = tagsOf(markup, "dd");
    expect(classesOfTag(filled!)).toContain("text-text-primary");
    expect(classesOfTag(empty!)).toContain("text-text-tertiary");
  });

  it("C07: the `compact` labels take the backoffice width of that role (RU-16)", () => {
    const own = propertyListClasses("xs", "compact");
    expect(own).toContain("var(--size-bo-label-compact)");
    expect(memberPropertyListClasses("xs", "compact")).not.toContain("-bo-");
    expect(tokensOfBackoffice).toMatch(/--size-bo-label-compact:\s*7rem;/);
  });

  it("C08: no frame, a 24 px tertiary icon, a title that is no heading, 14 px sentences", () => {
    const markup = render(
      createElement(EmptyState, {
        kind: "empty",
        title: "Rien",
        body: "Phrase",
      }),
    );
    const block = rootClasses(markup);
    expect(block).toEqual(listOf(emptyStateClasses("empty")));
    expect(block).toEqual(
      expect.arrayContaining(["py-6", "gap-3", "max-w-(--measure-text)"]),
    );
    expect(block.filter((name) => /^(border|bg-|rounded)/.test(name))).toEqual(
      [],
    );
    expect(classesOfTag(tagsOf(markup, "svg")[0]!)).toEqual(
      expect.arrayContaining(["size-(--size-icon-lg)", "text-text-tertiary"]),
    );
    expect(markup).not.toMatch(/<h[1-6](?=[ >])/);
    expect(classesOfTag(tagsOf(markup, "p")[0]!)).toEqual(
      expect.arrayContaining(["text-title-section", "font-bold"]),
    );
    expect(markup).toMatch(/<div class="text-sm [^"]*">Phrase<\/div>/);
    expect(listOf(MEMBER_EMPTY_STATE_BODY_CLASSES)).toContain("text-md");
  });

  it("C10: `md` is the 28 px control of the backoffice, 0 by 16, 14 px", () => {
    for (const variant of ["primary", "secondary", "danger"] as const) {
      const own = rootClasses(
        render(createElement(Button, { variant, ...CONTENT })),
      );
      expect(own).toEqual(
        expect.arrayContaining([
          "min-h-(--size-bo-control)",
          "px-4",
          "py-0",
          "text-sm",
        ]),
      );
      expect(own).not.toContain("min-h-(--size-button-md)");
      expect(listOf(memberButtonClasses(variant))).toEqual(
        expect.arrayContaining(["min-h-(--size-button-md)", "text-md"]),
      );
    }
    expect(tokensOfBackoffice).toMatch(/--size-bo-control:\s*1\.75rem;/);
  });

  it("C10: `sm` is the 36 px of `size-tag`, 0 by 16, with no touch zone of 44 px", () => {
    const own = listOf(buttonClasses("secondary", "sm"));
    expect(own).toEqual(
      expect.arrayContaining(["min-h-(--size-tag)", "px-4", "py-0"]),
    );
    expect(own.filter((name) => name.startsWith("before:"))).toEqual([]);
    const member = memberButtonClasses("secondary", "sm");
    expect(member).toContain("px-inset-button-x");
    expect(member).toContain("--size-touch-target");
    expect(own).not.toContain("px-inset-button-x");
  });

  it("C10: the text button is 28 px, 0 by 8, of radius 12", () => {
    const own = listOf(buttonClasses("text"));
    expect(own).toEqual(
      expect.arrayContaining([
        "min-h-(--size-bo-control)",
        "px-2",
        "rounded-md",
      ]),
    );
    expect(own).not.toContain("px-3");
    expect(listOf(memberButtonClasses("text"))).toEqual(
      expect.arrayContaining(["min-h-(--size-touch-target)", "px-3"]),
    );
  });

  it("C10: no transform and no glow, in any variant or size", () => {
    const moves = /scale|rotate|translate|shadow|glow/;
    for (const variant of BUTTON_VARIANTS) {
      for (const size of BUTTON_SIZES) {
        expect(buttonClasses(variant, size)).not.toMatch(moves);
      }
    }
    expect(memberButtonClasses("primary")).toContain("scale-(--scale-hover)");
    expect(memberButtonClasses("primary")).toContain("--effect-action-glow");
  });

  it("C11: the touch zone reaches the 24 px of the backoffice, not the 44 px of a member", () => {
    const zone = listOf(TOUCH_ZONE_CLASSES);
    expect(zone).toEqual(
      expect.arrayContaining(["before:min-h-5", "before:min-w-5"]),
    );
    expect(TOUCH_ZONE_CLASSES).not.toContain("--size-touch-target");
    expect(MEMBER_TOUCH_ZONE_CLASSES).toContain("--size-touch-target");
    for (const variant of ["inline", "go", "save"] as const) {
      expect(rootClasses(link(variant, { href: "/files" }))).toEqual(
        expect.arrayContaining(zone),
      );
    }
  });

  it("C11: `go` is 28 px at 14 px dense or not, its chevron 16 or 20 px at 4 px", () => {
    for (const [dense, chevron] of [
      [true, "size-(--size-icon-sm)"],
      [false, "size-(--size-icon-md)"],
    ] as const) {
      const markup = link("go", { dense });
      expect(rootClasses(markup)).toEqual(
        expect.arrayContaining([
          "min-h-(--size-bo-control)",
          "text-sm",
          "gap-1",
          "font-display",
          "hover:underline",
        ]),
      );
      expect(classesOfTag(tagsOf(markup, "svg")[0]!)).toContain(chevron);
    }
    expect(listOf(memberActionLinkClasses("go", false))).toEqual(
      expect.arrayContaining(["min-h-(--size-touch-target)", "text-md"]),
    );
    expect(listOf(actionLinkClasses("go", false))).not.toContain("text-md");
  });

  it("C11: `inline` is underlined at 600, `save` adds a heart and `aria-pressed`", () => {
    expect(rootClasses(link("inline"))).toEqual(
      expect.arrayContaining(["underline", "font-action-secondary", "text-sm"]),
    );
    const save = link("save", { pressed: true });
    expect(rootTag(save)).toContain('aria-pressed="true"');
    expect(rootClasses(save)).toContain("underline");
    expect(tagsOf(save, "svg")).toHaveLength(1);
  });

  it("C12: the actions wrap 12 px apart, and take the width only when asked, under 480 px", () => {
    const row = rootClasses(render(createElement(CardActions, { ...CONTENT })));
    expect(row).toEqual(["flex", "flex-wrap", "items-center", "gap-3"]);
    expect(
      rootClasses(
        render(createElement(CardActions, { stretch: true, ...CONTENT })),
      ),
    ).toContain("max-sm:*:w-full");
  });

  it("C13: a 12 px bold pill, 4 by 12 with an 8 px gap, in six tones, never the green of an action", () => {
    for (const tone of TONES) {
      const pill = listOf(statusBadgeClasses(tone));
      expect(pill).toEqual(
        expect.arrayContaining([
          "text-xs",
          "font-bold",
          "rounded-pill",
          "px-3",
          "py-1",
          "gap-2",
          "border-(length:--border-width-thin)",
        ]),
      );
      expect(pill.some((name) => name.startsWith("bg-"))).toBe(true);
      expect(statusBadgeClasses(tone)).not.toMatch(/brand|action-/);
      const word = listOf(statusBadgeClasses(tone, "text"));
      expect(word).toContain("gap-1");
      expect(
        word.filter((name) => /^(bg-|border|rounded|px-|py-)/.test(name)),
      ).toEqual([]);
    }
  });

  it("C16: a 12 px bold pill of 24 px at least, 0 by 8, a 20 px `dot`, a transparent contour", () => {
    const pill = listOf(counterBadgeClasses(undefined, false));
    expect(pill).toEqual(
      expect.arrayContaining([
        "text-xs",
        "font-bold",
        "min-w-5",
        "px-2",
        "rounded-pill",
        "outline-transparent",
        "outline-(length:--border-width-thin)",
      ]),
    );
    expect(listOf(counterBadgeClasses("dot", false))).toEqual(
      expect.arrayContaining(["size-(--size-icon-md)", "rounded-round"]),
    );
  });

  it("C16: a late counter is red in the backoffice (D91), with its flag and its words", () => {
    const badge = (late: boolean) =>
      render(
        createElement(CounterBadge, { count: 4, label: "4 en retard", late }),
      );
    const markup = badge(true);
    const pill = classesOfTag(tagsOf(markup, "span")[1]!);
    expect(pill).toEqual(
      expect.arrayContaining(["bg-surface-raised", "text-feedback-error-text"]),
    );
    expect(pill.join(" ")).not.toContain("warning");
    expect(memberCounterBadgeClasses(undefined, true)).toContain(
      "text-feedback-warning-text",
    );
    expect(tagsOf(markup, "svg")).toHaveLength(1);
    expect(tagsOf(markup, "svg")[0]).toContain('aria-hidden="true"');
    expect(markup).toContain('<span class="sr-only">4 en retard</span>');
    expect(markup).toContain(">4</span>");
    expect(tagsOf(badge(false), "svg")).toEqual([]);
    expect(badge(false)).not.toContain("feedback-error");
    // The `dot` that is late draws its flag alone: the number is not shown beside it.
    const dot = render(
      createElement(CounterBadge, {
        count: 4,
        label: "4 en retard",
        late: true,
        variant: "dot",
      }),
    );
    expect(tagsOf(dot, "svg")).toHaveLength(1);
    expect(dot).not.toContain(">4</span>");
  });

  it("C01 to C16: no value is written in pixels, nor in a length of its own", () => {
    const markups = [
      frame(),
      header("page"),
      header("section"),
      section(),
      render(
        createElement(InnerPanel, { variant: "preview", title: "Apercu" }),
      ),
      properties("xs"),
      render(createElement(EmptyState, { kind: "inline", title: "Rien" })),
      render(createElement(CardActions, { stretch: true })),
      render(createElement(StatusBadge, { tone: "info", ...CONTENT })),
      render(createElement(CounterBadge, { count: 4, label: "4", late: true })),
      link("go"),
    ];
    const written = [
      ...markups.flatMap((markup) => openingTags(markup).flatMap(classesOfTag)),
      ...BUTTON_VARIANTS.flatMap((variant) =>
        BUTTON_SIZES.flatMap((size) => listOf(buttonClasses(variant, size))),
      ),
    ];
    expect(written.length).toBeGreaterThan(0);
    expect(
      written.filter((name) => /\d(px|rem|em)(?![a-z])/.test(name)),
    ).toEqual([]);
  });

  // 02c, head: every component takes `data-*`, `id` and `aria-*`, and sets them on its root.
  const PROBE = {
    id: "probe",
    "data-probe": "kept",
    "aria-describedby": "why",
  };

  it.each<[string, () => ReactElement[]]>([
    [
      "C01 PageFrame",
      () => [createElement(PageFrame, { ...PROBE, variant: "bo", ...CONTENT })],
    ],
    [
      "C02 PageHeader",
      () => [createElement(PageHeader, { ...PROBE, title: "t" })],
    ],
    [
      "C03 Section",
      () => [
        createElement(Section, {
          ...PROBE,
          title: "t",
          variant: "bo",
          ...CONTENT,
        }),
      ],
    ],
    [
      "C05 InnerPanel",
      () =>
        (["default", "readonly", "preview", "form"] as const).map((variant) =>
          createElement(InnerPanel, { ...PROBE, variant, ...CONTENT }),
        ),
    ],
    [
      "C07 PropertyList",
      () =>
        ([1, 2] as const).map((columns) =>
          createElement(PropertyList, { ...PROBE, columns, items: [] }),
        ),
    ],
    [
      "C08 EmptyState",
      () =>
        (["empty", "inline"] as const).map((kind) =>
          createElement(EmptyState, { ...PROBE, kind, title: "t" }),
        ),
    ],
    [
      "C10 Button",
      () => [
        createElement(Button, { ...PROBE, ...CONTENT }),
        createElement(Button, { ...PROBE, href: "/files", ...CONTENT }),
      ],
    ],
    [
      "C11 ActionLink",
      () => [
        createElement(ActionLink, { ...PROBE, ...CONTENT }),
        createElement(ActionLink, { ...PROBE, href: "/files", ...CONTENT }),
      ],
    ],
    ["C12 CardActions", () => [createElement(CardActions, { ...PROBE })]],
    [
      "C13 StatusBadge",
      () => [createElement(StatusBadge, { ...PROBE, tone: "info" })],
    ],
    [
      "C16 CounterBadge",
      () => [createElement(CounterBadge, { ...PROBE, count: 1, label: "1" })],
    ],
  ])("%s sets `id`, `data-*` and `aria-*` on its root", (_name, elements) => {
    for (const element of elements()) {
      const root = rootTag(render(element));
      expect(root).toContain(' id="probe"');
      expect(root).toContain(' data-probe="kept"');
      expect(root).toContain(' aria-describedby="why"');
    }
  });
});
