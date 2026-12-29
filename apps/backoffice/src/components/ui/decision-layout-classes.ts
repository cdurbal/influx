// Classes of the single decision frame (C59; docs/mvp/22-refonte-ux-ui/02b C59; 17b §2.5; archives/jalons/ruc/modele-ux.md
// §5): the head at full width, then the dossier with no frame and the column of 352 px, a card that stays in view
// from 1 024 px, under the head band. Below 1 024 px one column: the column before the dossier, or after it
// when the column carries the two issues and the link « Aller à la décision » leads to it. Tokens only.
import { cn } from "@/components/ui/class-names";

export const DECISION_LAYOUT_CLASSES = "flex flex-col gap-5";

/** The head: the `h1` and its actions, the line of facts, « Aller à la décision », the logged line. */
export const DECISION_HEAD_CLASSES = "flex flex-col gap-2";

/** The `h1` on the left, its actions on the right (E05.1-S02 to S04), wrapping under it when narrow. */
export const DECISION_TITLE_ROW_CLASSES =
  "flex flex-wrap items-center justify-between gap-3";

export const DECISION_TITLE_CLASSES = cn(
  "font-display text-title-page font-extrabold tracking-heading text-text-primary",
);

export const DECISION_FACTS_CLASSES = "text-md text-text-secondary";

/** RUJ-05 (E05.1-S05): the facts a screen composes, one line that wraps, 4 × 12 px between them. */
export const DECISION_FACT_LINE_CLASSES =
  "flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-secondary";

/** Past the deadline: a flag and the words, in the colour of lateness, never the colour alone. */
export const DECISION_OVERDUE_CLASSES =
  "inline-flex items-center gap-1 font-bold text-bo-sla-overdue-text";

export const DECISION_FLAG_CLASSES = "size-(--size-icon-sm) shrink-0";

export const DECISION_LOGGED_CLASSES = "text-sm text-text-secondary";

/** Hidden in a small window: « Rendre la main », the lifting of a claim and the record stay at the workstation (D58). */
export const DECISION_ACTIONS_CLASSES =
  "flex flex-wrap items-center gap-2 bo-small:hidden";

/** Below 1 024 px only, when the column carries the issues: 44 px high, hidden from `lg` by the CSS alone. */
export const DECISION_SKIP_CLASSES = cn(
  "inline-flex min-h-(--size-touch-target) items-center self-start rounded-md",
  "font-display text-sm font-action-secondary text-text-primary underline underline-offset-(--offset-link)",
  "lg:hidden bo-small:hidden",
);

/** The dossier and the column: one column, then side by side from `lg`, the column at 352 px. */
export const DECISION_GRID_CLASSES = cn(
  "flex flex-col gap-6",
  "lg:grid lg:grid-cols-(--grid-bo-panel) lg:items-start lg:gap-8",
);

export const DECISION_DOSSIER_CLASSES =
  "flex min-w-0 flex-col gap-5 lg:col-start-1 lg:row-start-1";

/**
 * The column: a card, 24 px inside, 16 px between its parts. From `lg`, in view in the work zone, which scrolls
 * under the head band (D92): sticky at the top padding of `main`, bounded to the zone less twice that offset, and
 * scrolling on its own beyond (U-J2, archives/jalons/ruc/modele-defilement.md §2).
 */
export const DECISION_PANEL_CLASSES = cn(
  "flex min-w-0 flex-col gap-4 rounded-card p-5",
  "border-(length:--border-width-thin) border-border-default bg-surface-card",
  "lg:sticky lg:top-(--spacing-bo-panel-top) lg:col-start-2 lg:row-start-1",
  "lg:max-h-(--size-bo-panel-max-h) lg:overflow-y-auto",
);
