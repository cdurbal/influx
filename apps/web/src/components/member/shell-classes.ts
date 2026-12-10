// Token-only classes of the member shell (docs/mvp/17 §2.2, §2.3; 20 §11.8 "Item de navigation";
// 02 §21.5 points 3 and 4). One frame, restyled by the lg breakpoint of tokens.css: a sticky header
// and a bottom bar below it, a side column from it. No width is detected in JavaScript.
// globals.css adds what has no utility class: the iOS gesture zone under the bar, and the room the
// content keeps clear of it (the `data-member-*` attributes).
import { cn } from "@/components/ui/class-names";

/** The frame: one column below lg; from lg, two tracks, the side column then the content. */
export const SHELL_CLASSES =
  "flex min-h-dvh flex-col lg:grid lg:grid-cols-(--grid-member-shell)";

/** "Aller au contenu": the first focusable element, out of sight until focused, then over all. */
export const SKIP_LINK_CLASSES = cn(
  "fixed left-4 top-2 z-(--z-overlay) rounded-pill bg-surface-raised px-4 py-2",
  "border-(length:--border-width-thin) border-border-strong text-sm font-semibold text-text-primary",
  "not-focus:sr-only",
);

/**
 * The side column from lg: sticky, full height, its own scroll (small height, zoom), a rule on its
 * right, no floating panel nor rounded corner (17 §2.3). Below lg it lays nothing out
 * (`contents`): the header sticks to the frame, the navigation to the bottom of the window.
 */
export const COLUMN_CLASSES = cn(
  "contents",
  "lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto lg:scrollbar-none lg:bg-surface-page",
  "lg:border-r-(length:--border-width-thin) lg:border-border-default",
);

/** The header below lg (INFLUXX, the role pill, then the language), the head of the column from lg. */
export const HEADER_CLASSES = cn(
  "sticky top-0 z-(--z-header) flex h-(--header-height) items-center justify-between gap-2",
  "bg-surface-page px-page-gutter max-lg:border-b-(length:--border-width-thin) max-lg:border-border-default",
  "lg:static lg:h-auto lg:flex-col lg:items-start lg:justify-start lg:px-4 lg:pb-4 lg:pt-5",
);

/**
 * The logotype. Under `breakpoint-header` it takes the size of the small text (14 px), so that
 * INFLUXX, the role pill and the language hold on one line at 320 px; from it, 16 px.
 */
export const BRAND_LINK_CLASSES = cn(
  "inline-flex min-h-(--size-touch-target) items-center rounded-md",
  "font-display text-md font-bold text-text-primary max-header:text-sm",
);

/**
 * The name of the space in its role pill, at every width (17 §2.2, §2.3; L2AU-2): below lg, right
 * after INFLUXX, the language pushed to the far end; under `breakpoint-header` its inset narrows to
 * 8 px so that the header holds on one line at 320 px, from it the pill is the mockups' (RUB-11,
 * E01.0-S04); from lg, under INFLUXX in the column head.
 */
export const SPACE_NAME_CLASSES =
  "max-lg:mr-auto max-header:px-2 whitespace-nowrap";

/**
 * The language in the header, below lg only (from lg it sits in the foot of the column). Under
 * `breakpoint-header` its side inset alone narrows to 12 px, so that the header holds on one line at
 * 320 px; from it, the pill is that of the mockups (RUB-B §1; founder, 2026-11-27).
 */
export const HEADER_LANGUAGE_CLASSES = "lg:hidden max-header:px-3";

/** The one main navigation: a bar fixed at the bottom below lg, the list of the column from lg. */
export const NAV_CLASSES = cn(
  "fixed inset-x-0 bottom-0 z-(--z-nav-bottom) bg-surface-page",
  "max-lg:border-t-(length:--border-width-thin) max-lg:border-border-default",
  "lg:static lg:z-auto lg:bg-transparent lg:px-2 lg:pb-0",
);

/** Five cells at most, capped on a tablet and centred (17 §2.2); a vertical list from lg. */
export const NAV_LIST_CLASSES = cn(
  "flex h-(--size-nav-bottom-height) justify-center",
  "lg:h-auto lg:flex-col lg:justify-start lg:gap-1",
);

export const NAV_CELL_CLASSES = "flex-1 max-w-(--spacing-11) lg:max-w-none";

/**
 * The state of an entry (D74): "current" on its own page, page-menu included; "ancestor" when the
 * current page is one of its sub-entries; "idle" otherwise.
 */
export type NavLinkState = "current" | "ancestor" | "idle";

/**
 * AP1 (20 §11.8): forced colours drop the ground and the line of the current entry, so it takes a
 * transparent contour, inside its edge, that the system draws; at focus the ring takes its place.
 * Held to that media: `transition-colors` covers the outline color, and a contour written
 * everywhere would show as it fades at each change of page.
 */
const CURRENT_CONTOUR_CLASSES = cn(
  "forced-colors:not-focus-visible:outline-solid",
  "forced-colors:not-focus-visible:outline-(length:--border-width-thick)",
  "forced-colors:not-focus-visible:outline-transparent",
  "forced-colors:not-focus-visible:outline-offset-(--focus-ring-offset-inset)",
);

/** The same contour for the ancestor, in the bar alone, where it looks current. */
const ANCESTOR_CONTOUR_CLASSES = cn(
  "forced-colors:max-lg:not-focus-visible:outline-solid",
  "forced-colors:max-lg:not-focus-visible:outline-(length:--border-width-thick)",
  "forced-colors:max-lg:not-focus-visible:outline-transparent",
  "forced-colors:max-lg:not-focus-visible:outline-offset-(--focus-ring-offset-inset)",
);

/**
 * An entry (20 §11.8): icon over its label in a full-height cell of the bar, the focus ring inside
 * so that the edge of the screen never cuts it; icon and label on one line in the column. Current:
 * three carriers at once, `aria-current`, a heavier label in `text-primary`, and a 2 px line, on
 * top in the bar and on the left in the column (never the color alone, P7). Ancestor: in the
 * column, the heavier label alone, no surface, no line, no `aria-current` (the sub-entry carries
 * them); in the bar, which has no sub-entry, the look of the current cell without `aria-current`.
 */
export function navLinkClasses(state: NavLinkState): string {
  return cn(
    "relative flex h-full flex-col items-center justify-center gap-1 px-1 text-xs",
    "transition-colors hover:bg-nav-item-hover-bg hover:text-text-primary",
    "focus-visible:outline-offset-(--focus-ring-offset-inset)",
    "lg:min-h-(--size-touch-target) lg:flex-row lg:justify-start lg:gap-3 lg:rounded-md lg:px-3 lg:text-md",
    "lg:focus-visible:outline-offset-(--focus-ring-offset)",
    state === "current"
      ? cn(
          "bg-nav-item-active-bg font-semibold text-text-primary",
          "before:absolute before:left-3 before:right-3 before:top-0 before:h-(--border-width-thick) before:bg-nav-item-active-indicator",
          "lg:before:left-0 lg:before:right-auto lg:before:top-2 lg:before:bottom-2 lg:before:h-auto lg:before:w-(--border-width-thick)",
          CURRENT_CONTOUR_CLASSES,
        )
      : state === "ancestor"
        ? cn(
            "font-semibold text-text-primary",
            // The bar shows no sub-entry: there the rubric keeps the look of the current cell.
            "max-lg:bg-nav-item-active-bg",
            "max-lg:before:absolute max-lg:before:left-3 max-lg:before:right-3 max-lg:before:top-0 max-lg:before:h-(--border-width-thick) max-lg:before:bg-nav-item-active-indicator",
            ANCESTOR_CONTOUR_CLASSES,
          )
        : "text-text-secondary",
  );
}

/**
 * The sub-entries of the active rubric (D74; 20 §11.8 "Sous-entrée de navigation"), nested in its
 * item: from lg only. Below lg the CSS takes them out (`display: none`, out of the accessibility
 * tree too, SN-0): the bar never shows a sub-entry, and no width is read in JavaScript.
 */
export const SUB_NAV_LIST_CLASSES = "mt-1 flex flex-col gap-1 max-lg:hidden";

/** The current item of the column below the rubric: surface, 2 px line on its left and a heavier label. */
const CURRENT_SUB_CLASSES = cn(
  "bg-nav-item-active-bg font-semibold text-text-primary",
  "before:absolute before:left-0 before:top-2 before:bottom-2 before:w-(--border-width-thick) before:bg-nav-item-active-indicator",
  CURRENT_CONTOUR_CLASSES,
);

/**
 * A sub-entry: no icon, its label aligned on the rubric's (the link's inset, the icon and the
 * gap), `text-sm`. Current: surface, 2 px line and a heavier label, with `aria-current`. Ancestor
 * (D97 (2): one of the steps it holds is current): the heavier label alone, as a rubric's.
 */
export function subNavLinkClasses(
  isCurrent: boolean,
  isAncestor = false,
): string {
  return cn(
    "relative flex min-h-(--size-touch-target) items-center rounded-md pr-3 text-sm",
    "pl-(--spacing-nav-sub-indent)",
    "transition-colors hover:bg-nav-item-hover-bg hover:text-text-primary",
    "focus-visible:outline-offset-(--focus-ring-offset)",
    isCurrent
      ? CURRENT_SUB_CLASSES
      : isAncestor
        ? "font-semibold text-text-primary"
        : "text-text-secondary",
  );
}

/**
 * The third level (D97 (2), amending D74): the steps of a profile's wizard, a list nested under its sub-entry, from lg
 * only as the sub-entries (their list is already out below lg).
 */
export const STEP_NAV_LIST_CLASSES = "flex flex-col gap-1";

/**
 * A step of the column: its shape, then « n · label » over the word of its state, 44 px at least, inset as the
 * sub-entries. Current: the surface and the line of a current sub-entry, with `aria-current="page"`.
 */
export function stepNavLinkClasses(isCurrent: boolean): string {
  return cn(
    "relative flex min-h-(--size-touch-target) items-center gap-2 rounded-md py-1 pr-3 text-sm",
    "pl-(--spacing-nav-sub-indent)",
    "transition-colors hover:bg-nav-item-hover-bg hover:text-text-primary",
    "focus-visible:outline-offset-(--focus-ring-offset)",
    isCurrent ? CURRENT_SUB_CLASSES : "text-text-secondary",
  );
}

/** The shape and the word of a step, by state: never the colour alone, the shape and the word say it (WCAG 1.4.1). */
const STEP_NAV_TONE_CLASSES = {
  current: { shape: "text-text-primary", word: "text-text-secondary" },
  done: {
    shape: "text-feedback-success-text",
    word: "text-feedback-success-text",
  },
  gap: {
    shape: "text-feedback-warning-text",
    word: "text-feedback-warning-text",
  },
  todo: { shape: "text-text-tertiary", word: "text-text-tertiary" },
  review: { shape: "text-text-secondary", word: "text-text-tertiary" },
};

export type StepNavTone = keyof typeof STEP_NAV_TONE_CLASSES;

export function stepNavShapeClasses(tone: StepNavTone): string {
  return cn(
    "size-(--size-icon-sm) shrink-0",
    STEP_NAV_TONE_CLASSES[tone].shape,
  );
}

/** The text of a step: its label over its word, in one column that may wrap. */
export const STEP_NAV_TEXT_CLASSES = "flex min-w-0 flex-col";

export function stepNavWordClasses(tone: StepNavTone): string {
  return cn(
    "font-display text-xs font-semibold",
    STEP_NAV_TONE_CLASSES[tone].word,
  );
}

export const NAV_ICON_CLASSES = "size-(--size-icon-md) shrink-0";

/**
 * The aside "Your account" after the navigation (17 §2.3; RUB-B §1): the state of the account, then
 * the foot, pushed to the bottom of what is left of the column. From lg only: below it, the home
 * carries the state and the header the language.
 */
export const ASIDE_CLASSES = "hidden lg:flex lg:grow lg:flex-col";

/** The foot of the column: language, identity, sign-out, each at the width of its content. */
export const FOOTER_CLASSES = cn(
  "mt-auto flex flex-col items-start gap-3 px-4 py-4",
  "border-t-(length:--border-width-thin) border-border-default",
);

export const IDENTITY_CLASSES = "break-words text-sm text-text-secondary";

/** The content: below lg, globals.css keeps it clear of the bar; from lg nothing lies under it. */
export const MAIN_CLASSES = "flex-1 lg:pb-0";

/** Where the loading bar stands until the entries are known: the bar's own height, no jump. */
export const NAV_PLACEHOLDER_CLASSES = cn(NAV_CLASSES, "lg:hidden");

export const NAV_PLACEHOLDER_LIST_CLASSES = "h-(--size-nav-bottom-height)";

/**
 * The state of the account in the aside (17 §2.3 "Bloc d'état du compte"; E01.0-S11 to S13): words
 * and one link, 4 px apart, under the items and above the foot. A rule above, as the foot has.
 */
export const ACCOUNT_STATE_CLASSES = cn(
  "mt-4 flex flex-col items-start gap-1 px-4 py-4",
  "border-t-(length:--border-width-thin) border-border-default",
);

export const ACCOUNT_STATE_TITLE_CLASSES =
  "text-sm font-bold text-text-primary";

export const ACCOUNT_STATE_MISSING_CLASSES = "text-sm text-text-secondary";
