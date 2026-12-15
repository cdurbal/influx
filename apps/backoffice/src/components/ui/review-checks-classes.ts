// Classes of the checks of a decision (C60; docs/mvp/22-refonte-ux-ui/02b C60; archives/jalons/ruc/modele-ux.md §5.6): label
// 9.5 rem, value, question 12 rem from 1 280 px, one column below; a changed value shows its badge and the former
// value struck through, after its word. Tokens only.
import { cn } from "@/components/ui/class-names";

/** The checks: one line each, a rule between them. */
export const CHECKS_CLASSES =
  "flex flex-col border-t-(length:--border-width-thin) border-border-subtle";

/** A line: label, value, questions; one column below 1 280 px, then the three of `--grid-bo-check`. */
export const CHECK_ROW_CLASSES = cn(
  "flex flex-col gap-2 py-3",
  "border-b-(length:--border-width-thin) border-border-subtle",
  "xl:grid xl:grid-cols-(--grid-bo-check) xl:items-start xl:gap-x-6 xl:gap-y-1",
);

export const CHECK_LABEL_CLASSES =
  "flex flex-col items-start gap-1 text-sm font-semibold text-text-secondary";

/** The value wraps, never truncated. */
export const CHECK_VALUE_CLASSES =
  "flex min-w-0 flex-col gap-1 break-words text-md text-text-primary";

export const CHECK_META_CLASSES = "text-xs text-text-tertiary";

/** « Avant : » and the former value struck through: the word says it, the line only underlines it. */
export const CHECK_BEFORE_CLASSES =
  "text-xs text-text-tertiary [&_s]:text-text-secondary";

export const CHECK_NEAR_CLASSES =
  "flex items-start gap-2 text-xs text-text-secondary";

/** The arrow before « À rapprocher » (E05.1-S17), beside its first line. */
export const CHECK_NEAR_ICON_CLASSES = "size-(--size-icon-sm) shrink-0";

/** The questions: never a verdict. */
export const CHECK_REASONS_CLASSES = "text-xs text-text-tertiary";

/** « Motifs possibles », above its questions (E05.1-S18). */
export const CHECK_REASONS_TITLE_CLASSES = "font-semibold text-text-secondary";
