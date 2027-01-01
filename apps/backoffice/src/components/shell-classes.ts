// Token-only classes of the backoffice shell (docs/mvp/17b §1.4, §1.7; 20 §11.8 "Item de navigation",
// "Sous-entrée de navigation", "Liens de section" until SN-4; 02 §21.5 point 8). One frame, restyled
// by the breakpoints of tokens.css: from lg, the rail on the left at full height, the head band over
// the content; from md to lg, the same <nav> as a compact horizontal list under the band; under
// `bo-small:` (tokens-backoffice.css), the frame gives way to the "poste de travail" screen. No
// width is detected in JavaScript.
import { cn } from "./auth-classes";
import type { EntryState } from "./bo-nav";
import { OVERLINE } from "./ui/heading-classes";

/**
 * The frame: one column below lg; from lg, the height of the window, the rail spans both rows, band and work
 * zone beside it (D92: the zone scrolls, not the window).
 */
export function frameClasses(phone: boolean): string {
  return cn(
    "flex min-h-dvh flex-col",
    "lg:grid lg:h-dvh lg:grid-cols-(--grid-bo-shell) lg:grid-rows-(--grid-bo-shell-rows)",
    // a view of a phone (D58) keeps its frame in a small window, in its reduced form, one column even from `lg`
    // (a wide and low window); any other path gives way to the screen « poste de travail »
    phone ? "bo-small:flex bo-small:h-auto" : "bo-small:hidden",
  );
}

/**
 * The work zone (D92, archives/jalons/ruc/modele-defilement.md §1): a presentation block around `main`, with no role, no
 * attribute and no handler. From lg it fills the second row and scrolls under the band, its bar at the right
 * edge; a size container, so that `--size-bo-zone-h` reads its height; positioned, so that what is placed
 * `absolute` inside it (the `sr-only` texts) scrolls in it instead of lengthening the document, which would let
 * the window scroll again (EC-RUC-fix-1-1). Below lg, a block with no effect.
 */
export const ZONE_CLASSES = cn(
  "lg:relative lg:col-start-2 lg:row-start-2 lg:min-h-0 lg:overflow-y-auto lg:@container-size",
  // in a small window the zone is the page again (a view of a phone, even from `lg`)
  "bo-small:overflow-visible bo-small:@container-normal",
);

/** "Aller au contenu": the first focusable element, out of sight until focused, then over all. */
export const SKIP_LINK_CLASSES = cn(
  "fixed left-4 top-2 z-(--z-overlay) rounded-pill bg-surface-raised px-4 py-2",
  "border-(length:--border-width-thin) border-border-strong text-sm font-semibold text-text-primary",
  "not-focus:sr-only",
);

/** The head band (17b §1.4): fixed over the content, never hidden by the scroll, never covered. */
export const BAND_CLASSES = cn(
  "sticky top-0 z-(--z-header) flex flex-col bg-surface-page",
  "border-b-(length:--border-width-thin) border-border-default",
  "lg:col-start-2 lg:row-start-1",
  // the band of a phone scrolls away with the page (RUCS-4: sheets repeat it, the links follow it)
  "bo-small:static",
);

/**
 * Bar 1: the environment, then the identity at its right. Outside production the whole bar changes
 * its ground AND carries the word (16 RG118): never the colour alone.
 */
export function envBarClasses(production: boolean): string {
  return cn(
    "flex min-h-(--spacing-bo-row-h) flex-wrap items-center justify-between gap-x-4 gap-y-1",
    "px-page-gutter py-2 text-md",
    production
      ? "text-text-secondary"
      : "bg-bo-env-nonprod-bg text-bo-env-nonprod-text",
  );
}

/**
 * Bar 1 in the window too small (E19.1-S02): the same ground and words, in 12 px, 8 px apart; its rule
 * under it, in the warning's own outside production.
 */
export function smallEnvBarClasses(production: boolean): string {
  return cn(
    "flex flex-wrap items-center justify-between gap-2",
    "px-page-gutter py-2 text-xs border-b-(length:--border-width-thin)",
    production
      ? "border-border-default text-text-secondary"
      : "border-feedback-warning-border bg-bo-env-nonprod-bg text-bo-env-nonprod-text",
  );
}

export const IDENTITY_CLASSES = "ml-auto break-all text-sm";

/** The identity in the band of the window too small, at the 12 px of its bar. */
export const SMALL_IDENTITY_CLASSES = "ml-auto break-all";

/** The sending mode there, on a line of its own. */
export const SMALL_MODE_CLASSES = "basis-full";

/** The two links of the views of a phone on the screen « poste de travail »: a column of 44 px targets. */
export const WORKSTATION_LINKS_CLASSES = "flex flex-col items-start gap-2";

export const ENV_NAME_CLASSES =
  "font-display font-bold leading-none tracking-overline";

/** Bars 2 and 3: the banners, under bar 1, inside the band. */
export const BANNERS_CLASSES = "flex flex-col gap-2 px-page-gutter pb-3";

/**
 * The rail from lg: sticky, full height, its own scroll, a rule on its right (17b §1.7). From md to
 * lg, a strip under the band: the entries in a row that wraps, sign-out at its end.
 */
export const RAIL_CLASSES = cn(
  "flex flex-wrap items-center gap-x-4 gap-y-2 border-border-default bg-surface-page px-page-gutter py-2",
  "max-lg:border-b-(length:--border-width-thin)",
  "lg:sticky lg:top-0 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:h-dvh lg:self-start",
  "lg:flex-col lg:flex-nowrap lg:items-stretch lg:gap-0 lg:overflow-y-auto lg:scrollbar-none lg:px-0 lg:py-0",
  "lg:border-r-(length:--border-width-thin)",
);

/** The head of the rail, from lg only: INFLUXX and "Backoffice", a link to the dashboard. */
export const RAIL_HEAD_CLASSES = "hidden lg:flex lg:px-4 lg:pb-4 lg:pt-5";

export const BRAND_LINK_CLASSES = cn(
  "inline-flex flex-col rounded-md font-display text-md font-bold text-text-primary",
);

export const PRODUCT_CLASSES = "text-sm font-semibold text-text-secondary";

/**
 * The <nav> in the strip (md to lg) takes the room the sign-out leaves, so that the line of the
 * active entry spans it; in the rail, a block like before.
 */
export const NAV_CLASSES = "max-lg:min-w-0 max-lg:flex-1";

export const NAV_LIST_CLASSES = "flex flex-wrap gap-1 lg:flex-col lg:px-2";

/**
 * An item of the list. From md to lg, the active entry holding sub-entries takes a line of its own
 * at its place (sn-fiche "Backoffice de 768 à 1 023 px", SN-0): its link, then its sub-list, which
 * wrap; neither `display: contents` nor `order`, the visual order stays the DOM's and the keyboard's.
 */
export function navCellClasses(withSubEntries: boolean): string {
  return withSubEntries
    ? "max-lg:flex max-lg:basis-full max-lg:flex-wrap max-lg:items-center max-lg:gap-1"
    : "";
}

/**
 * An entry (20 §11.8): icon and label on one line, 36 px high. Current: `aria-current`, a heavier
 * label in `text-primary` and a 2 px line, at the bottom in the strip, on the left in the rail
 * (never the colour alone, P7). Ancestor (D74): the heavier label alone, no surface, no line, no
 * `aria-current`; the current sub-entry carries them.
 */
export function navLinkClasses(state: EntryState): string {
  return cn(
    "relative flex min-h-(--spacing-bo-row-h) items-center gap-2 rounded-md px-3 text-sm",
    "transition-colors hover:bg-nav-item-hover-bg hover:text-text-primary lg:gap-3",
    state === "current"
      ? cn(
          "bg-nav-item-active-bg font-semibold text-text-primary",
          "before:absolute before:bottom-0 before:left-3 before:right-3 before:h-(--border-width-thick) before:bg-nav-item-active-indicator",
          "lg:before:bottom-1 lg:before:left-0 lg:before:right-auto lg:before:top-1 lg:before:h-auto lg:before:w-(--border-width-thick)",
        )
      : state === "ancestor"
        ? "font-semibold text-text-primary"
        : "text-text-secondary",
  );
}

/**
 * The sub-entries of the active entry (D74; 20 §11.8 "Sous-entrée de navigation"), nested in its
 * item: a column under the entry in the rail, a row that wraps after it in the strip.
 */
export const SUB_NAV_LIST_CLASSES =
  "flex flex-wrap gap-1 lg:mt-1 lg:flex-col lg:flex-nowrap";

/**
 * Sub-entries under surtitles (RUC-B §4.3): in the rail the groups in a column; from md to lg one
 * flow of text, the entries of all the groups following one another and wrapping as one list did,
 * the surtitles read but not seen (RU-19). Never `display: contents` (SN-0).
 */
export const SUB_NAV_GROUPS_CLASSES = "lg:flex lg:flex-col";

export const SUB_NAV_GROUP_CLASSES = "max-lg:inline lg:flex lg:flex-col";

export const SUB_NAV_GROUPED_LIST_CLASSES = cn(
  "max-lg:inline lg:mt-1 lg:flex lg:flex-col lg:gap-1",
);

export const SUB_NAV_GROUPED_ITEM_CLASSES =
  "max-lg:mb-1 max-lg:mr-1 max-lg:inline-block max-lg:align-top";

/** A surtitle: an overline that names its list; never a link, a button nor a heading. */
export const SUB_NAV_SURTITLE_CLASSES = cn(
  OVERLINE,
  "pb-1 pl-(--spacing-nav-sub-indent) pr-3 pt-3 max-lg:sr-only",
);

/** The figures of an entry, at the right of its line in the rail, after its label in the strip. */
export const NAV_COUNTS_CLASSES =
  "inline-flex items-center gap-2 font-semibold tabular-nums lg:ml-auto";

export const NAV_COUNT_CLASSES = "text-text-secondary";

/** Past the deadline: a flag, the number and its words, in the red of lateness (D91). */
export const NAV_LATE_CLASSES =
  "inline-flex items-center gap-1 text-bo-sla-overdue-text";

export const NAV_EMPTY_CLASSES = "inline-flex text-text-tertiary";

export const NAV_COUNT_ICON_CLASSES = "size-(--size-icon-sm) shrink-0";

/**
 * A sub-entry: no icon, 36 px high, `text-sm`; in the rail its label aligned on the entry's (the
 * link's inset, the icon and the gap). Current: surface, 2 px line (at the bottom in the strip, on
 * the left in the rail) and a heavier label, with `aria-current`.
 */
export function subNavLinkClasses(isCurrent: boolean): string {
  return cn(
    "relative flex min-h-(--spacing-bo-row-h) items-center gap-2 rounded-md px-3 text-sm",
    "lg:pl-(--spacing-nav-sub-indent)",
    "transition-colors hover:bg-nav-item-hover-bg hover:text-text-primary",
    isCurrent
      ? cn(
          "bg-nav-item-active-bg font-semibold text-text-primary",
          "before:absolute before:bottom-0 before:left-3 before:right-3 before:h-(--border-width-thick) before:bg-nav-item-active-indicator",
          "lg:before:bottom-1 lg:before:left-0 lg:before:right-auto lg:before:top-1 lg:before:h-auto lg:before:w-(--border-width-thick)",
        )
      : "text-text-secondary",
  );
}

export const NAV_ICON_CLASSES = "size-(--size-icon-md) shrink-0";

/**
 * The foot of the rail (the shortcuts, sign-out), in the flow of the rail that scrolls alone; at the
 * end of the strip from md to lg.
 */
export const RAIL_FOOT_CLASSES = cn(
  "ml-auto flex items-center gap-2",
  "lg:ml-0 lg:mt-auto lg:flex-col lg:items-stretch lg:border-t-(length:--border-width-thin)",
  "lg:border-border-default lg:p-4",
);

/** The key written before « Raccourcis » (22 × 22), in capitals as the mockup writes a key. */
export const FOOT_KEY_CLASSES = cn(
  "inline-flex size-(--size-bo-kbd) items-center justify-center rounded-sm",
  "border-(length:--border-width-thin) border-border-strong",
  "font-display text-xs font-bold uppercase text-text-secondary",
);

export const FOOT_ICON_CLASSES = "size-(--size-icon-sm) shrink-0";

/** The list of the shortcuts: the keys, then what they do. */
export const SHORTCUT_ROWS_CLASSES =
  "grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2";

export const SHORTCUT_KEYS_CLASSES = "flex gap-1";

/** One key of the list: at least the square of the rail's foot, wider for a word. */
export const SHORTCUT_KEY_CLASSES = cn(
  FOOT_KEY_CLASSES,
  "w-auto min-w-(--size-bo-kbd) px-1",
);

/** The cross of the list, at the right of its title, within the padding of the dialog. */
export const SHORTCUT_CLOSE_CLASSES =
  "absolute right-4 top-4 md:right-5 md:top-5";

/** The breadcrumb, above the page: 14 px, secondary, a chevron of 16 px between two steps. */
export const CRUMBS_CLASSES =
  "flex flex-wrap items-center gap-1 text-sm text-text-secondary";

export const CRUMB_CLASSES = "inline-flex items-center gap-1";

export const CRUMB_ICON_CLASSES = "size-(--size-icon-sm) shrink-0";

export const CRUMB_LINK_CLASSES =
  "rounded-md hover:text-text-primary hover:underline";

/**
 * The work page: its ground is the header glow (20 §11.8 "En-tête de page", D75 RK-9), like the
 * standalone screens' (`SCREEN_CLASSES`); the container is at least as high as the glow, so that the
 * gradient never stops dead, loading included. Not on the screen of C67 (the frame is hidden under
 * `bo-small:`): one glow per page. In the work zone from lg (D92): the scroll margin of its children, the
 * height of the zone, brings the zone back to 0 when Next.js brings the first child of a new segment into
 * view (modele-defilement.md §3), so that the breadcrumb is never left out of view. Not on a focused child
 * (a table region at Tab): taller than the zone with that margin, it would never be brought into view
 * (EC-RUC-fix-1-2).
 */
export function mainClasses(workSurface: boolean): string {
  return cn(
    "flex min-h-(--size-header-glow) w-full flex-col gap-5",
    // A thread of « Conversations » is a work surface, not a page (L4G-fix-1 J1, J2): no ceiling on its width, and from
    // lg it is as high as the work zone, so that its columns fill it and the writing zone stays in view.
    workSurface
      ? "max-w-none lg:h-(--size-bo-zone-h)"
      : "max-w-(--container-max)",
    "bg-header-glow bg-no-repeat px-page-gutter py-6",
    "lg:*:not-focus:scroll-mt-(--size-bo-zone-h)",
  );
}

export const MAIN_CLASSES = mainClasses(false);

/**
 * The target of an anchor of a record (`#social`, `#social-signaux`): below lg the band is sticky from md and covers the
 * top of the window, so the target stops under it (SAIU-1); from lg the zone starts under the band, and in a window too
 * small the band is static: no margin.
 */
export const ANCHOR_TARGET_CLASSES =
  "max-lg:scroll-mt-(--size-bo-band-h) bo-small:scroll-mt-0";
