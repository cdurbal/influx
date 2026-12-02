// Classes of the activation checklist of the connected spaces (docs/mvp/22-refonte-ux-ui/02b C43, 02c; E01a §3, S05 to
// S14; RUE-B E01-Q16): a card with its title and its count written, a bar of 6 px that only illustrates the count,
// then rows of an icon of 24 px, a text and an action, hairlines between them and none above the first. Under 768 px
// the action wraps under the text, on the whole width of the row. The four states are the keys of their object, not
// quoted strings (TK7.2); the bar is drawn by an SVG whose width is an attribute, never a `style` (CA22).
import { cn } from "@/components/ui/class-names";
import { CARD_TITLE } from "./heading-classes";

export const CHECKLIST_HEAD_CLASSES = "flex flex-col gap-3";

export const CHECKLIST_BAR_ROW_CLASSES =
  "flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1";

export const CHECKLIST_TITLE_CLASSES = CARD_TITLE;

/** « 1 sur 5 »: secondary text of 14 px, the figure itself in the display font (E01a S05). */
export const CHECKLIST_PROGRESS_CLASSES =
  "text-sm text-text-secondary tabular-nums";
export const CHECKLIST_FIGURE_CLASSES = "font-display font-bold";

/** The bar: `surface-active` ground, `brand-primary` fill, 6 px; decorative, the count is written beside it. */
export const CHECKLIST_BAR_CLASSES = cn(
  "block w-full overflow-hidden rounded-pill bg-surface-active",
  "h-(--size-segment-bar)",
);
// Joined, not passed to `cn`: the width of an SVG rectangle is animated, which no token names (as PhotoCard's dots).
export const CHECKLIST_BAR_FILL_CLASSES = [
  "fill-brand-primary",
  "motion-safe:transition-[width] motion-safe:duration-(--duration-slow) motion-safe:ease-(--ease-standard)",
].join(" ");

export const CHECKLIST_LIST_CLASSES = "flex flex-col";

const ROW_BASE_CLASSES = cn(
  "relative flex flex-wrap items-start gap-x-3 gap-y-1 py-4",
  "not-first:border-t-(length:--border-width-thin) border-border-subtle",
);

/** A row, by the action it holds: the action sits at the end of the row from 768 px, centred on it. */
export function checklistRowClasses(hasAction: boolean): string {
  return cn(ROW_BASE_CLASSES, hasAction && "md:items-center");
}

/** Under 768 px the action takes the whole line under the text; from there it stays at the end of the row. */
export const CHECKLIST_ACTION_CLASSES = "max-md:basis-full md:shrink-0";

export const CHECKLIST_BODY_CLASSES = "flex min-w-0 flex-1 flex-col gap-1";

const STATE_CLASSES = {
  todo: {
    icon: "text-text-tertiary",
    title: "text-text-primary",
  },
  done: {
    icon: "text-feedback-success-icon",
    title: "text-text-primary",
  },
  waiting: {
    icon: "text-feedback-info-icon",
    title: "text-text-primary",
  },
  locked: {
    icon: "text-text-secondary",
    title: "text-text-secondary",
  },
};

export type ChecklistState = keyof typeof STATE_CLASSES;

export function checklistIconClasses(state: ChecklistState): string {
  return cn("size-(--size-icon-lg) shrink-0", STATE_CLASSES[state].icon);
}

/** The label of a row: the display font at 16 px, bold; secondary while the row is locked. */
export function checklistLabelClasses(state: ChecklistState): string {
  return cn(
    "font-display text-md font-bold leading-snug",
    STATE_CLASSES[state].title,
  );
}

export const CHECKLIST_DETAIL_CLASSES = "text-sm text-text-secondary";
