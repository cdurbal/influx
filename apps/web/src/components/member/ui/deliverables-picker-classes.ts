// Classes of the formats by network (C46; docs/mvp/22-refonte-ux-ui/02b C46, 02c; ruf/modele-ux.md §6): one group per
// network ticked, its name as a small overline (the `legend` of its fieldset), its boxes in two columns from 640 px, a
// thin rule between two groups; the group comes in by `rise-in`. The rows and the boxes are those of the fields.
// The quantity of a campaign (RUG-03, mode `quantity`): a row of a format, its name at the left, the stepper at the
// right: two round buttons of 36 px with a zone of 44 (`touch-zone-classes`, the zones do not overlap: the rows are 44 px
// high, the value between the buttons 24 px wide at least), the number tabular, in tertiary text at zero.
import { cn } from "@/components/ui/class-names";
import { OVERLINE } from "./heading-classes";
import { TOUCH_ZONE_CLASSES } from "./touch-zone-classes";

/** The groups, one under the other. */
export const DELIVERABLES_PICKER_GROUPS_CLASSES = "flex flex-col";

/** One group: a rule above every group but the first, and it rises in when its network is ticked. */
export const DELIVERABLES_PICKER_GROUP_CLASSES =
  "animate-rise-in border-t-(length:--border-width-thin) border-border-subtle py-3 first:border-t-0 first:pt-0";

/** The name of the network, an overline of 12 px in secondary text (a legend holds text only). */
export const DELIVERABLES_PICKER_LEGEND_CLASSES = cn(OVERLINE, "mb-1 p-0");

/** The boxes of a group: one column, two from 640 px. */
export const DELIVERABLES_PICKER_OPTIONS_CLASSES =
  "grid grid-cols-1 gap-x-6 sm:grid-cols-2";

/** « Tick at least one network… »: 14 px in tertiary text, no box. */
export const DELIVERABLES_PICKER_EMPTY_CLASSES = "text-sm text-text-tertiary";

/** A format of the `quantity` mode: its name, then the stepper, on a row of 44 px. */
export const DELIVERABLES_PICKER_ROW_CLASSES =
  "grid min-h-(--size-touch-target) grid-cols-[minmax(0,1fr)_auto] items-center gap-3";

/** The stepper: `−`, the value, `+`, 4 px apart. */
export const DELIVERABLES_PICKER_QUANTITY_CLASSES =
  "inline-flex items-center gap-1";

/** `−` and `+`: 36 px round, a thin contour, the zone of 44 px around the drawing; unavailable at the bounds. */
export const DELIVERABLES_PICKER_STEP_CLASSES = cn(
  "inline-flex size-(--size-tag) shrink-0 items-center justify-center rounded-pill",
  "border-(length:--border-width-thin) border-border-default text-text-secondary",
  "transition-colors hover:bg-surface-hover hover:text-text-primary",
  "aria-disabled:cursor-not-allowed aria-disabled:text-text-disabled aria-disabled:hover:bg-transparent",
  TOUCH_ZONE_CLASSES,
);

export const DELIVERABLES_PICKER_STEP_ICON_CLASSES = "size-(--size-icon-sm)";

/** The quantity: 24 px wide at least, centred, tabular, 600; zero in tertiary text. */
export function deliverablesPickerValueClasses(zero: boolean): string {
  return cn(
    "min-w-5 text-center font-semibold tabular-nums",
    zero ? "text-text-tertiary" : "text-text-primary",
  );
}

/** The legend of the whole picker is read, not drawn, when the group above it already says what it is for. */
export const DELIVERABLES_PICKER_HIDDEN_LABEL_CLASSES = "[&>legend]:sr-only!";
