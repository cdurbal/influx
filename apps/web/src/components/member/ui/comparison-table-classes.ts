// Classes of the comparison table (C54; docs/mvp/22-refonte-ux-ui/02b C54, 02c, jalons/ruh B §4): a frame of 16 px corners
// in which the table scrolls sideways, its head on `surface-hover`, cells of 12 by 16 px, a visual of 64 px. The first
// column stays in view when it scrolls (`--z-raised`, the ground of the page, a hairline instead of a shadow). Below 768 px
// the table is not drawn (the cards stand alone, E09 §5). Token classes only (CA22).
import { cn } from "@/components/ui/class-names";

/** The frame: it scrolls, so it is a region the keyboard reaches (X8), its ring outside the table. */
export const COMPARISON_REGION_CLASSES = cn(
  "relative overflow-x-auto rounded-card max-md:hidden",
  "border-(length:--border-width-thin) border-border-default",
  "focus-visible:outline-solid focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-focus-ring",
  "focus-visible:outline-offset-(--focus-ring-offset)",
);

export const COMPARISON_TABLE_CLASSES =
  "w-full border-separate border-spacing-0 text-sm";

/** The first column, pinned: the ground of the page, a hairline on its right. */
const COMPARISON_PINNED_CLASSES = cn(
  "sticky left-0 z-(--z-raised)",
  "border-r-(length:--border-width-thin) border-border-default",
);

const COMPARISON_HEAD_CELL_CLASSES = cn(
  "whitespace-nowrap bg-surface-hover px-4 py-3 text-left font-display font-bold text-text-secondary",
  "border-b-(length:--border-width-thin) border-border-strong",
);

export const COMPARISON_HEAD_CLASSES = COMPARISON_HEAD_CELL_CLASSES;

export const COMPARISON_HEAD_PINNED_CLASSES = cn(
  COMPARISON_HEAD_CELL_CLASSES,
  COMPARISON_PINNED_CLASSES,
);

/** A row: it takes the raised ground under the pointer, its pinned cell with it. */
export const COMPARISON_ROW_CLASSES = "group/row hover:bg-surface-raised";

const COMPARISON_CELL_CLASSES = cn(
  "px-4 py-3 align-middle",
  "border-b-(length:--border-width-thin) border-border-subtle group-last/row:border-b-transparent",
);

/** A cell: on one line, or the text of a note, which wraps in a column of 16 rem. */
export function comparisonCellClasses(wraps: boolean): string {
  return cn(
    COMPARISON_CELL_CLASSES,
    wraps
      ? "w-(--container-field-xs) text-text-secondary"
      : "whitespace-nowrap",
  );
}

export const COMPARISON_LEAD_CELL_CLASSES = cn(
  COMPARISON_CELL_CLASSES,
  COMPARISON_PINNED_CLASSES,
  "whitespace-nowrap bg-surface-page text-left font-regular group-hover/row:bg-surface-raised",
);

/** The creator of a row: the visual of 64 px, then its alias as a link. */
export const COMPARISON_LEAD_CLASSES = "flex items-center gap-3";

export const COMPARISON_VISUAL_CLASSES =
  "block aspect-photo w-9 shrink-0 overflow-hidden rounded-sm bg-surface-raised";

export const COMPARISON_VISUAL_IMAGE_CLASSES = "size-full object-cover";

export const COMPARISON_LINK_CLASSES = cn(
  "font-display font-bold text-text-primary hover:underline",
  "focus-visible:outline-solid focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-focus-ring",
  "focus-visible:outline-offset-(--focus-ring-offset) rounded-sm",
);

/** The first line of a cell in the primary text, the second small and secondary. */
export const COMPARISON_STRONG_CLASSES = "font-display font-bold";

export const COMPARISON_SECONDARY_CLASSES = "text-xs text-text-secondary";

/** A cell whose value is not served: a dash, tertiary text (4,79 on the card ground, B). */
export const COMPARISON_NOT_SERVED_CLASSES = "text-text-tertiary";
