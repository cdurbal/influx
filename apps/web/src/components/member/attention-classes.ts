// Token-only classes of the bell and of the lines of « À traiter » (docs/mvp/17 §2.2, §6.5; jalons/l4k/vues-telephone.md §4).
import { cn } from "@/components/ui/class-names";

/** The bell: a 44 px touch zone, the count pinned to its corner (the digits are drawn, the name says them). */
export const BELL_BUTTON_CLASSES = cn(
  "relative inline-flex size-(--size-touch-target) shrink-0 items-center justify-center rounded-pill",
  "text-text-primary transition-colors hover:bg-nav-item-hover-bg",
);

export const BELL_ICON_CLASSES = "size-(--size-icon-md)";

export const BELL_COUNT_CLASSES = "pointer-events-none absolute right-0 top-0";

/**
 * The wrapper of the bell: in the line of the header below lg; from lg the header is the head of the column, so the bell
 * is pinned to the top right of the column (the column is the positioned ancestor), beside INFLUXX.
 */
export const BELL_WRAPPER_CLASSES =
  "inline-flex lg:absolute lg:right-(--spacing-2) lg:top-(--spacing-3)";

/**
 * The menu of the bell, fixed to the window so that the scrolling column cannot clip it: under the header across the
 * window below sm, then at its right edge at the width of a field; from lg under the bell, at the left of the content.
 * No script places it (no inline style, CA22), the tokens do.
 */
export const BELL_MENU_CLASSES = cn(
  "fixed z-(--z-overlay) flex flex-col gap-2",
  "top-(--header-height) inset-x-(--spacing-2) sm:inset-x-auto sm:right-(--spacing-2) sm:w-(--container-field-md)",
  "lg:left-(--spacing-4) lg:right-auto lg:top-(--spacing-9)",
  "rounded-md border-(length:--border-width-thin) border-border-default bg-surface-raised p-3 shadow-(--shadow-md)",
);

export const BELL_MENU_TITLE_CLASSES =
  "font-display text-sm font-bold text-text-primary";

export const BELL_MENU_LIST_CLASSES = "flex flex-col";

/** One line of the menu: the sentence, then the gesture it leads to; 44 px at least, the whole line is the link. */
export const BELL_MENU_LINK_CLASSES = cn(
  "flex min-h-(--size-touch-target) items-center justify-between gap-3 rounded-md px-2 py-2",
  "text-sm text-text-primary transition-colors hover:bg-nav-item-hover-bg",
);

export const BELL_MENU_NOTE_CLASSES = "px-2 text-sm text-text-secondary";

/** The gesture of a line (« Voir ›): words and a chevron, never the chevron alone. */
export const ATTENTION_GO_CLASSES =
  "inline-flex shrink-0 items-center gap-1 font-display font-action-secondary text-sm text-text-primary";

export const ATTENTION_GO_ICON_CLASSES = "size-(--size-icon-sm) shrink-0";
