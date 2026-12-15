// Token-only classes of the list of a queue (docs/mvp/jalons/ruj/modele-ux.md §3; proto-bo-listes, E16.1): the
// summary line, the pills that hold a native list, the cells of the table and the foot.
import { cn } from "./ui/class-names";

/** The summary line under the lead: 14 px, the figures bold, one line that wraps. */
export const SUMMARY_CLASSES =
  "flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text-secondary tabular-nums";

export const SUMMARY_FIGURE_CLASSES = "font-bold text-text-primary";

/** The native list of a pill: no contour of its own, the pill is the shell; it is as wide as its value. */
export const PILL_SELECT_CLASSES = cn(
  "cursor-pointer appearance-none self-stretch rounded-pill bg-transparent py-1 pl-3 pr-8 text-sm text-text-primary",
  "field-sizing-content",
);

/** The chevron of a pill with a list, over the right of its select. */
export const PILL_CHEVRON_CLASSES =
  "pointer-events-none absolute right-3 size-(--size-icon-sm) text-text-secondary";

/** What a pill holds beside its cross: the list and its chevron. */
export const PILL_LIST_CLASSES = "relative inline-flex items-center";

/** An alert or a mention of age beside the name, 12 px: the triangle and the words, never the colour alone. */
export const NOTE_CLASSES =
  "inline-flex items-center gap-1 text-xs font-semibold text-feedback-warning-text";

export const NOTE_ICON_CLASSES = "size-(--size-icon-dense) shrink-0";

/**
 * The name and what stands beside it: side by side from 1 280 px, under the name below; the mentions wrap under the
 * name rather than squeeze the columns of the others (U-P1).
 */
export const NAME_CELL_CLASSES =
  "flex flex-col items-start xl:flex-row xl:flex-wrap xl:items-center xl:gap-x-2";

export const NAME_CLASSES = "font-display font-bold";

/** A value that is a fact of the row but not the row's content: « libre », « aucun », « — ». */
export const QUIET_CLASSES = "text-text-tertiary";

export const LOCK_CLASSES = "inline-flex items-center gap-1 tabular-nums";

export const FOOT_CLASSES =
  "flex flex-wrap items-center justify-between gap-3 text-sm text-text-secondary";

/** A cell with several values: it wraps within a measure of its own and is never cut (E16-Q09, U-P1). */
export const WRAP_CELL_CLASSES =
  "block max-w-(--container-field-sm) whitespace-normal";
