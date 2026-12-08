// Classes of the calendar of a date (C47 as F1 of RUG amends it; jalons/rug/fix-3.md): the round opener of 44 px beside
// the field, the head of the month with its two arrows of 44 px, and the grid of the days in rows of 44 px. Today is a
// ring and the chosen date a disc, each said in words to a screen reader as well, so that neither is told by colour
// alone; a day outside the bounds is struck through. Every value is a token; the transitions name their properties.
import { cn } from "@/components/ui/class-names";

/** A round control of 44 px with the outline of a secondary button: the opener and the two arrows of the month. */
const ROUND_CONTROL_CLASSES = cn(
  "inline-flex size-(--size-touch-target) shrink-0 items-center justify-center rounded-round",
  "border-(length:--border-width-thin) border-action-secondary-border bg-action-secondary-bg text-text-primary",
  "transition-colors duration-(--duration-fast) ease-(--ease-standard)",
  "hover:bg-action-secondary-bg-hover",
);

/** The opener, beside the field: unavailable with the field. */
export const DATE_PICKER_OPENER_CLASSES = cn(
  ROUND_CONTROL_CLASSES,
  "disabled:cursor-not-allowed disabled:border-transparent disabled:bg-action-disabled-bg disabled:text-text-disabled",
);

/** The arrows of the month: unavailable when the month they lead to lies wholly outside the bounds. */
export const DATE_PICKER_NAV_CLASSES = cn(
  ROUND_CONTROL_CLASSES,
  "aria-disabled:cursor-not-allowed aria-disabled:border-transparent aria-disabled:bg-action-disabled-bg",
  "aria-disabled:text-text-disabled",
);

export const DATE_PICKER_ICON_CLASSES = "size-(--size-icon-md)";

/** The head: the arrow back, the month, the arrow forward. */
export const DATE_PICKER_HEAD_CLASSES =
  "flex items-center justify-between gap-2";

export const DATE_PICKER_MONTH_CLASSES =
  "text-center font-display text-md font-bold leading-snug";

/** The grid fills the width of the dialog, seven equal columns. */
export const DATE_PICKER_GRID_CLASSES = "w-full table-fixed border-collapse";

export const DATE_PICKER_WEEKDAY_CLASSES =
  "h-(--size-touch-target) p-0 text-center text-sm font-regular text-text-secondary";

/** A cell of a day: the whole cell is the target, 44 px high; a cell of the months around is empty. */
export function datePickerCellClasses(choosable: boolean): string {
  return cn(
    "group h-(--size-touch-target) p-0 text-center align-middle",
    choosable ? "cursor-pointer" : "cursor-not-allowed",
  );
}

/** The mark of the day inside its cell: a disc for the chosen date, a ring for today, a stroke for a day out of bounds. */
export function datePickerDayClasses(state: {
  selected: boolean;
  today: boolean;
  choosable: boolean;
}): string {
  return cn(
    "mx-auto inline-flex size-(--size-tag) items-center justify-center rounded-round text-md",
    "transition-colors duration-(--duration-fast) ease-(--ease-standard)",
    state.selected
      ? "bg-action-primary-bg font-bold text-text-on-action"
      : state.choosable && "text-text-primary group-hover:bg-surface-hover",
    state.today && "border-(length:--border-width-thick) border-border-strong",
    !state.choosable && "text-text-disabled line-through",
  );
}
