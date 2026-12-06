// Classes of the formats by network (C46; docs/mvp/22-refonte-ux-ui/02b C46, 02c; ruf/modele-ux.md §6): one group per
// network ticked, its name as a small overline (the `legend` of its fieldset), its boxes in two columns from 640 px, a
// thin rule between two groups; the group comes in by `rise-in`. The rows and the boxes are those of the fields.
import { cn } from "@/components/ui/class-names";
import { OVERLINE } from "./heading-classes";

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
