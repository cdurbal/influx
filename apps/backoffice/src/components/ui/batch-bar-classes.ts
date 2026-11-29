// Classes of the bar of a mass action (C63; docs/mvp/22-refonte-ux-ui/02b C63; 17b §4.1): on
// `surface-raised`, 8 × 16, the count of the selection, the one action and the report of what it did.
// Density of the backoffice, by the shared scale.
import { cn } from "@/components/ui/class-names";

export const BATCH_BAR_CLASSES = cn(
  "flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md bg-surface-raised px-4 py-2",
);

export const BATCH_BAR_COUNT_CLASSES =
  "flex flex-wrap items-center gap-x-3 gap-y-1 text-sm tabular-nums text-text-primary";

/** The cap reached is said in words and by its weight, never by a colour. */
export const BATCH_BAR_CAP_CLASSES = "font-semibold";

/** The report takes a line of its own; empty, the live region stays and draws nothing. */
export const BATCH_BAR_REPORT_CLASSES =
  "basis-full text-sm text-text-secondary empty:sr-only";
