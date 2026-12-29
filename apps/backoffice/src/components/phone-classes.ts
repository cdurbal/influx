// Token-only classes of the views of a phone (D58, L4K-B; docs/mvp/17b §1.7; jalons/l4k/vues-telephone.md §1, §2): the
// links of the band, a row of the list of queue 8, the bar of the decision and the sheets. Everything shows below `bo-small:`
// (tokens-backoffice.css) alone: no width is read in JavaScript. Targets are 44 px (`size-touch-target`) at least, gaps
// `spacing-2`, text 14 px at least (`text-sm`).
import { cn } from "./auth-classes";

/** The two links of the views of a phone under the band: shown in a small window only. */
export const PHONE_NAV_CLASSES = cn(
  "hidden flex-wrap gap-2 px-page-gutter py-2 bo-small:flex",
  "border-b-(length:--border-width-thin) border-border-default",
);

/** A link of that row: 44 px high; the current one is told by `aria-current`, a heavier label and a line, not a colour alone. */
export function phoneLinkClasses(current: boolean): string {
  return cn(
    "inline-flex min-h-(--size-touch-target) items-center rounded-pill px-4",
    "border-(length:--border-width-thin) text-sm",
    current
      ? "border-nav-item-active-indicator bg-nav-item-active-bg font-semibold text-text-primary"
      : "border-border-default text-text-secondary hover:text-text-primary",
  );
}

/** What only the workstation shows: the rail, the breadcrumb, the keys. Hidden in a small window. */
export const WORKSTATION_ONLY_CLASSES = "bo-small:hidden";

/** What only a phone shows. */
export const PHONE_ONLY_CLASSES = "hidden bo-small:block";

/** The list of queue 8 on a phone: one column, a gap of `spacing-2` between two rows. */
export const PHONE_LIST_CLASSES = "flex flex-col gap-2";

/** A row of the list: a plain link of 64 px at least, a card, the lines under one another. */
export const PHONE_ROW_CLASSES = cn(
  "flex min-h-(--size-bo-phone-row) flex-col justify-center gap-1 rounded-card p-3",
  "border-(length:--border-width-thin) border-border-default bg-surface-card",
  "text-sm text-text-primary hover:bg-surface-raised",
);

export const PHONE_ROW_TITLE_CLASSES = "font-display font-bold";

export const PHONE_ROW_LINE_CLASSES = "text-text-secondary";

/** The bar of the decision: fixed at the foot of a small window, over the page, in the zone of safety. */
export const PHONE_BAR_CLASSES = cn(
  "fixed inset-x-0 bottom-0 z-(--z-header) hidden gap-2 bo-small:flex",
  "px-page-gutter pt-3 pb-(--spacing-bo-safe-bottom)",
  "border-t-(length:--border-width-thin) border-border-default bg-surface-page",
  "*:flex-1",
);

/** What the page keeps free under its last block, so that the bar covers nothing. */
export const PHONE_BAR_SPACER_CLASSES =
  "hidden h-(--size-bo-phone-bar) bo-small:block";

/** A sheet: the whole window, under its own band, scrolling alone; shown by `open`, never hidden by a variant. */
export const PHONE_SHEET_CLASSES = cn(
  "m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto",
  "border-none bg-surface-page p-0 text-text-primary",
  "open:flex open:flex-col",
);

export const PHONE_SHEET_BODY_CLASSES =
  "flex flex-col gap-4 px-page-gutter py-5";

export const PHONE_SHEET_TITLE_CLASSES = cn(
  "font-display text-title-section font-bold tracking-heading text-text-primary",
  "focus:outline-hidden",
);

/** The buttons of a sheet, stacked, the last the one that acts. */
export const PHONE_SHEET_ACTIONS_CLASSES = "flex flex-col gap-2 *:w-full";
