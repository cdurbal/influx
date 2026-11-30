// Backoffice twin of the member module (G8b, archives/jalons/ruc/modele-archi.md §2; 22-refonte-ux-ui/02a
// C32, "BO"): same names and values. The foot of a list says its total on the line of the position,
// 4 × 16 between what it wraps, in tabular figures.

/** The row: the two sides push the position to the middle; under `form` it wraps, 8 px between its two lines. */
export const PAGER_CLASSES =
  "flex items-center justify-between gap-x-3 gap-y-2 max-form:flex-wrap";

/** The position and the total: one line, wrapping on a narrow screen. */
export const PAGER_SUMMARY_CLASSES =
  "flex min-w-0 flex-wrap justify-center gap-x-4 gap-y-1 text-center text-sm tabular-nums text-text-secondary max-form:order-first max-form:basis-full";

/** The place kept by a side that is not there: the buttons are about the same width, the position stays centred. */
export const PAGER_SIDE_CLASSES =
  "flex min-w-0 flex-1 items-center max-form:min-w-min form:min-w-fit";

export const PAGER_NEXT_SIDE_CLASSES =
  "flex min-w-0 flex-1 items-center justify-end max-form:min-w-min form:min-w-fit";

export const PAGER_ICON_CLASSES = "size-(--size-icon-sm)";
