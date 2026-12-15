// Token-only classes of the dashboard E04.1 (docs/mvp/jalons/ruj/modele-ux.md §2; proto-bo-accueil).
import { cn } from "./ui/class-names";

/** A figure « Actualiser » found changed: its ground lights then fades; nothing under reduced motion. */
export const FLASH_CLASSES = "rounded-sm motion-safe:animate-flash-strong";

/** Two columns from 1 280 px, one below. */
export const TWO_COLUMNS_CLASSES = "grid gap-5 xl:grid-cols-2 xl:gap-8";

export const BLOCK_CLASSES = "flex min-w-0 flex-col gap-2";

export const SECONDARY_CLASSES = "text-sm text-text-secondary";

export const TERTIARY_CLASSES = "text-text-tertiary";

/** Past its deadline: red, and said in words (D91, F0 2). */
export const LATE_CLASSES =
  "inline-flex items-center gap-1 text-sm font-semibold text-bo-sla-overdue-text";

/** Under an objective: an icon and a read word, never the colour alone. */
export const WARNING_FIGURE_CLASSES =
  "inline-flex items-center gap-1 font-semibold text-feedback-warning-text";

export const ICON_CLASSES = "size-(--size-icon-sm) shrink-0";

/** A short list of lines of 36 px, a hairline between them. */
export const LINES_CLASSES =
  "flex flex-col border-t-(length:--border-width-thin) border-border-subtle text-sm";

export const LINE_CLASSES = cn(
  "relative flex min-h-(--spacing-bo-row-h) items-center gap-3 px-2 py-1 transition-colors",
  "border-b-(length:--border-width-thin) border-border-subtle",
  "hover:bg-surface-raised hover:shadow-(--effect-bo-row-indicator)",
);

/** The one link of a line, stretched over it. */
export const LINE_LINK_CLASSES =
  "font-semibold text-text-primary after:absolute after:inset-0 hover:underline";

export const ALERT_LINE_CLASSES = cn(LINE_CLASSES, "items-start py-2");

export const ALERT_ICON_CLASSES = cn(
  ICON_CLASSES,
  "mt-1 text-feedback-warning-icon",
);

export const ALERT_CODE_CLASSES =
  "min-w-(--size-bo-alert-code) shrink-0 pt-1 font-mono text-xs text-text-secondary";

export const ALERT_AGE_CLASSES =
  "shrink-0 whitespace-nowrap tabular-nums text-text-secondary";

/** A link in a sentence, raised above the stretched link of its line. */
export const INLINE_LINK_CLASSES =
  "relative font-semibold text-text-primary underline";

export const DIALOG_STEPS_CLASSES = "flex list-decimal flex-col gap-2 pl-5";

/** The foot of the page, under a hairline as the sections above. */
export const REVIEW_CLASSES =
  "border-t-(length:--border-width-thin) border-border-default pt-5";
