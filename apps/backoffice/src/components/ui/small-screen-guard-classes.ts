// Classes of C67 SmallScreenGuard (22-refonte-ux-ui/02b C67; archives/jalons/ruc/modele-ux.md §7; E19 §2): one
// column under a reduced band, left aligned, bounded to the measure of a text. Shown by `bo-small:`
// (tokens-backoffice.css), like the frame is hidden by it. No animation.
import { cn } from "@/components/ui/class-names";

export const SMALL_SCREEN_CLASSES = cn(
  "hidden min-h-dvh flex-col text-sm bo-small:flex",
);

/** The same screen as a modal over a page that is kept: the whole window, without the looks of a dialog. */
export const SMALL_KEPT_CLASSES = cn(
  SMALL_SCREEN_CLASSES,
  "m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto",
  "border-none bg-surface-page p-0 text-text-primary",
);

/** The band; its rule is its bar's (E19.1-S02: in the warning's tone outside production). */
export const SMALL_BAND_CLASSES = cn(
  "sticky top-0 z-(--z-header) flex flex-col bg-surface-page",
);

export const SMALL_BODY_CLASSES = cn(
  "flex w-full max-w-(--measure-text) flex-col items-start gap-5",
  "px-page-gutter pt-5 pb-6",
);

export const SMALL_TITLE_CLASSES = cn(
  "font-display text-title-section font-bold tracking-heading text-text-primary",
);

export const SMALL_TEXT_CLASSES = "text-sm text-text-secondary";

export const SMALL_NOTE_CLASSES = "text-xs text-text-tertiary";

/** The one action, 44 px high on a phone (E19-Q06): the child keeps the look of its button. */
export const SMALL_ACTION_CLASSES =
  "flex flex-col items-start gap-3 *:min-h-(--size-touch-target)";
