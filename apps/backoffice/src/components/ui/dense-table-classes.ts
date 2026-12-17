// Classes of the dense table of the backoffice (C58; docs/mvp/22-refonte-ux-ui/02b C58; 17b §4.1,
// §6.1; archives/jalons/ruc/modele-ux.md §3): rows of 36 px, a head of 30 px, cells of 4 × 12 in 14 px on one
// line each, no zebra. The region scrolls in its own box, never the page; its head stays in view and
// its first column is always pinned (it only docks when the region scrolls). The borders are
// separate, so that those of the pinned cells travel with them. `isolate` keeps the layers of the
// table to itself: the raised controls, then the pinned column and the head, then their corner. A row
// hovered or holding the focus takes `surface-raised` and the line of the brand green on its first
// cell over 120 ms (R04 line 5), instantly under reduced motion; the keyboard focus in a row rings the
// whole row, by one ring that its cells draw. No state of a row has a colour of its own: its cells say
// it in words.
import { cn } from "@/components/ui/class-names";
import { IDENTIFIED_SURFACE_CLASSES } from "./identified-view-classes";

export const DENSE_REGION_CLASSES = "isolate max-h-dvh w-full overflow-auto";

/** The frame of a table that does not sit on the page itself. */
export const DENSE_REGION_FRAMED_CLASSES = cn(
  "rounded-md border-(length:--border-width-thin) border-border-default",
);

export const DENSE_TABLE_CLASSES =
  "w-full border-separate border-spacing-0 text-sm";

const HEAD_CELL_CLASSES = cn(
  "sticky top-0 whitespace-nowrap border-b-(length:--border-width-thin) border-border-strong",
  "bg-surface-hover px-(--spacing-bo-cell-x) py-(--spacing-bo-cell-y) align-bottom",
  "font-display text-sm font-bold text-text-secondary",
);

export function denseHeadClasses(pinned: boolean, end: boolean): string {
  return cn(
    HEAD_CELL_CLASSES,
    pinned ? "left-0 z-(--z-overlay)" : "z-(--z-header)",
    end ? "text-right" : "text-left",
  );
}

const ROW_CLASSES = cn(
  "group/row transition-colors",
  "hover:bg-surface-raised focus-within:bg-surface-raised",
  "hover:*:first:shadow-(--effect-bo-row-indicator)",
  "focus-within:*:first:shadow-(--effect-bo-row-indicator)",
  "has-focus-visible:*:shadow-(--effect-bo-row-ring)",
  "has-focus-visible:*:first:shadow-(--effect-bo-row-ring-first)",
  "has-focus-visible:*:last:shadow-(--effect-bo-row-ring-last)",
);

/**
 * A selected row keeps its ground, its box says it; a new one fades in once. A `warning` row (the break-glass account
 * of E21.5, `tr.secours`, ad:67) lays the warning ground on each of its cells, the pinned one included, whole: the
 * mockup's half strength has no token (EC-RUK-08-4); a cell of the row says it in words (never the colour alone).
 */
export function denseRowClasses(
  selected: boolean,
  fresh: boolean,
  warning = false,
): string {
  return cn(
    ROW_CLASSES,
    selected && "bg-surface-raised",
    fresh && "animate-flash-strong",
    warning && "*:bg-feedback-warning-bg",
  );
}

const CELL_CLASSES = cn(
  "h-(--spacing-bo-row-h) whitespace-nowrap border-b-(length:--border-width-thin) border-border-subtle",
  "px-(--spacing-bo-cell-x) py-(--spacing-bo-cell-y) align-middle text-text-primary",
);

/**
 * What a control of a cell of its own takes to pass above the link of the row (the filter by profile
 * of queue 3): the screen that puts it there gives it these classes.
 */
export const DENSE_RAISED_CLASSES = "relative z-(--z-raised)";

export function denseCellClasses(end: boolean): string {
  return cn(
    CELL_CLASSES,
    "relative",
    end ? "text-right tabular-nums" : "text-left",
  );
}

/** The ground a pinned cell holds, that of what the table sits on: what scrolls passes under it. */
const SURFACE_CLASSES = {
  page: "bg-surface-page",
  card: "bg-surface-card",
  /** A table inside a panel (C05), such as the targets of a verification under the badges of a record. */
  raised: "bg-surface-raised",
  /** A table inside the identified view of a record (C62): the networks of a creator and their exact figures. */
  identified: IDENTIFIED_SURFACE_CLASSES,
};

export type DenseSurface = keyof typeof SURFACE_CLASSES;

export function densePinnedCellClasses(
  surface: DenseSurface,
  selected: boolean,
  end: boolean,
): string {
  return cn(
    CELL_CLASSES,
    "sticky left-0 z-(--z-header) transition-colors",
    selected ? "bg-surface-raised" : SURFACE_CLASSES[surface],
    "group-hover/row:bg-surface-raised group-focus-within/row:bg-surface-raised",
    end ? "text-right tabular-nums" : "text-left",
  );
}

/**
 * The link of the row: it fills the pinned cell, which its `after` covers whole. It has no ring of its
 * own, that of the row says where the keyboard is; `outline-hidden` keeps one in forced colours, which
 * draw no shadow.
 */
export const DENSE_ROW_LINK_CLASSES = cn(
  "flex min-h-5 min-w-5 items-center gap-2 text-text-primary",
  "focus-visible:outline-hidden",
  "after:absolute after:inset-0",
);

/** The same target in every other cell, out of the keyboard and of the accessibility tree. */
export const DENSE_ROW_OVERLAY_CLASSES = "absolute inset-0";

/** The box of a selectable row: 24 px, in a column of its own that opens nothing. */
export const DENSE_SELECT_CELL_CLASSES = cn(CELL_CLASSES, "w-(--size-pill)");

export const DENSE_CHECKBOX_CLASSES = "block size-5 accent-action-primary-bg";

/** The line under a row, in clear; it may wrap. */
export const DENSE_NOTE_CLASSES = cn(
  "border-b-(length:--border-width-thin) border-border-subtle",
  "px-(--spacing-bo-cell-x) py-(--spacing-bo-cell-y) text-left text-text-secondary",
);

/** A loading row: a bar in each cell, at a fixed height and without motion (17b §2.8, 15 RG118). */
export const DENSE_SKELETON_BAR_CLASSES =
  "block h-3 rounded-md bg-surface-raised";

export const DENSE_ROOT_CLASSES = "flex min-w-0 flex-col gap-3";
