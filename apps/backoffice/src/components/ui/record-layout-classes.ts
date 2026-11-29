// Classes of the layout of a record (C61; docs/mvp/22-refonte-ux-ui/02b C61; 17b §3.5): the head (a logo of 56 px,
// the `h1`, its facts, its actions, the logged line), then the main column and the column of properties of 352 px
// (`--grid-bo-panel`) from 1 280 px, a card that scrolls with the page and never stays in view (asked by the
// founder); below 1 280 px the properties come under the content, after a filet. Tokens only.
import { cn } from "@/components/ui/class-names";

export const RECORD_LAYOUT_CLASSES = "flex flex-col gap-5";

export const RECORD_HEAD_CLASSES = "flex flex-col gap-3";

/** Who it is on the left, the actions on the right; the actions go under when the line is short. */
export const RECORD_IDENTITY_CLASSES =
  "flex flex-wrap items-start justify-between gap-x-6 gap-y-3";

export const RECORD_WHO_CLASSES = "flex min-w-0 items-start gap-4";

export const RECORD_WORDS_CLASSES = "flex min-w-0 flex-col gap-2";

export const RECORD_TITLE_CLASSES =
  "font-display text-title-page font-extrabold tracking-heading text-text-primary";

export const RECORD_META_CLASSES =
  "flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-secondary";

export const RECORD_ACTIONS_CLASSES =
  "flex flex-wrap items-center gap-x-3 gap-y-2";

export const RECORD_LOGGED_CLASSES = "text-xs text-text-tertiary";

/** The content and the properties: one column, then side by side from `xl`, the properties at 352 px. */
export const RECORD_GRID_CLASSES = cn(
  "flex flex-col gap-6",
  "xl:grid xl:grid-cols-(--grid-bo-panel) xl:items-start xl:gap-8",
);

export const RECORD_MAIN_CLASSES = "flex min-w-0 flex-col gap-5";

/** The properties: after a filet below `xl`, a card from `xl`; never sticky, never a scroll of their own. */
export const RECORD_SIDE_CLASSES = cn(
  "flex min-w-0 flex-col gap-5 border-border-default",
  "max-xl:border-t-(length:--border-width-thin) max-xl:pt-5",
  "xl:rounded-card xl:border-(length:--border-width-thin) xl:bg-surface-card xl:p-5",
);
