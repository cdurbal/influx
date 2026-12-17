// Token-only classes of the list of the registered members (docs/mvp/jalons/ruj/modele-ux.md §3; proto-bo-listes,
// E16.2): the search pill, the first cell, the line of the failures, the synchronisation cell.
import { SMALL_PRIMARY_CLASSES } from "./bo-classes";
import type { SyncTone } from "./accounts-view";
import { cn } from "./ui/class-names";

/** The search of the bar: a pill of 36 px with its loupe, the ring on the pill itself when its field has the focus. */
export const SEARCH_PILL_CLASSES = cn(
  "inline-flex min-h-(--size-tag) shrink-0 items-center gap-2 rounded-pill px-3 text-sm",
  "border-(length:--border-width-thin) border-border-default bg-surface-page",
  "focus-within:outline-solid focus-within:outline-(length:--focus-ring-width) focus-within:outline-focus-ring",
  "focus-within:outline-offset-(--focus-ring-offset)",
);

export const SEARCH_FIELD_CLASSES = cn(
  "w-(--size-search) bg-transparent text-sm text-text-primary placeholder:text-text-secondary",
  // the ring is the pill's; a transparent outline stays on the field, drawn by forced colours (WCAG 2.4.7)
  "focus-visible:outline-solid focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-transparent focus-visible:outline-offset-(--focus-ring-offset)",
);

export const SEARCH_ICON_CLASSES =
  "size-(--size-icon-sm) shrink-0 text-text-secondary";

/** « Chercher »: Enter sends the search, so the button is read out and reached by the keyboard, drawn only when focused. */
export const SEARCH_SUBMIT_CLASSES = cn(
  SMALL_PRIMARY_CLASSES,
  "sr-only focus:not-sr-only",
);

/** The first cell: the name, and under it what is said of an account that is not an active one. */
export const MEMBER_CELL_CLASSES = "flex flex-col items-start";

export const MENTION_CLASSES = "text-xs text-text-secondary";

/** The line of the failures: the icon, the sentence, the way in. */
export const FAILURES_LINE_CLASSES =
  "flex flex-wrap items-center gap-2 text-sm text-text-primary";

const SYNC_BASE_CLASSES = "inline-flex items-center gap-1";

/** A failure is red, bold and written; a wait is secondary; the rest is quiet (E16.2-S10). */
export const SYNC_CLASSES: Readonly<Record<SyncTone, string>> = {
  failed: cn(SYNC_BASE_CLASSES, "font-semibold text-feedback-error-text"),
  wait: cn(SYNC_BASE_CLASSES, "text-text-secondary"),
  plain: SYNC_BASE_CLASSES,
  quiet: cn(SYNC_BASE_CLASSES, "text-text-tertiary"),
};
