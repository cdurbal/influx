// Classes of the list of the networks of a creator (C44, a row that leads, D100; docs/mvp/22-refonte-ux-ui/02b C44,
// E03a E03.3-S03 to S06, jalons/rur-reseaux-en-pages.md RG120 to RG123): rows told apart by a thin line, each a link
// stretched over the whole row (the ring drawn inside it), the mark and the name, the handle in plain text under it, the
// states of the row written under the handle; the star of the main account above the link, a chevron at the end. The
// link covers the row, so the star stands above it and keeps its own 44 px zone. A star just chosen pops, instantly
// under reduced motion (tokens).
import { cn } from "@/components/ui/class-names";
import { ROW_LINK_CLASSES } from "./row-list-classes";
import { TOUCH_ZONE_CLASSES } from "./touch-zone-classes";

export const NETWORK_LIST_CLASSES =
  "flex flex-col border-t-(length:--border-width-thin) border-border-default";

// 60 px: the touch target and a 16 px breathing room (02a C06). A plain string: the lint forbids `[` inside `cn()` (CA22).
const NETWORK_ROW_MIN_HEIGHT_CLASSES =
  "min-h-[calc(var(--size-touch-target)+var(--spacing-4))]";

export const NETWORK_ROW_CLASSES = cn(
  "relative flex items-center gap-x-3 border-b-(length:--border-width-thin) border-border-default px-2 py-3",
  "transition-colors duration-(--duration-fast) ease-(--ease-standard) hover:bg-surface-raised",
  NETWORK_ROW_MIN_HEIGHT_CLASSES,
);

/** The mark of the network, decorative, level with the name. */
export const NETWORK_ROW_MEDIA_CLASSES = "flex shrink-0 items-center";

export const NETWORK_ROW_BODY_CLASSES = "flex min-w-0 flex-1 flex-col gap-1";

/** The heading holds the type of the title (TK3.1): its link inherits it. */
export const NETWORK_HEADING_CLASSES =
  "font-display text-md font-bold leading-snug text-text-primary";

/** The link of the name, stretched over the row by its `after`, its ring drawn inside the row. */
export const NETWORK_LINK_CLASSES = cn("min-w-0 break-words", ROW_LINK_CLASSES);

/** The handle: plain text, never a link; a long one goes to the next line, never cut. */
export const NETWORK_HANDLE_CLASSES =
  "min-w-0 break-words text-sm text-text-secondary";

/** The states of the row, under the name: side by side, one under the other below 480 px. */
export const NETWORK_STATUSES_CLASSES =
  "flex flex-wrap gap-x-4 gap-y-1 max-sm:flex-col";

export function networkStatusClasses(celebrates: boolean): string {
  return cn("inline-flex", celebrates && "animate-pop-in");
}

/** The star: 36 px drawn above the stretched link, 44 px to touch; filled in the colour of the main account. */
export const NETWORK_STAR_CLASSES = cn(
  TOUCH_ZONE_CLASSES,
  "z-(--z-raised) inline-flex size-(--size-tag) shrink-0 cursor-pointer items-center justify-center rounded-round",
  "text-text-tertiary transition-colors duration-(--duration-fast) ease-(--ease-standard)",
  "hover:bg-surface-hover hover:text-network-primary aria-pressed:text-network-primary",
  "disabled:cursor-default disabled:hover:bg-transparent",
);

/** The star as a mark (D107): the place of the star kept, so that the rows line up; never a control, never focused. */
export const NETWORK_STAR_MARK_CLASSES =
  "inline-flex size-(--size-tag) shrink-0 items-center justify-center text-network-primary";

export function networkStarIconClasses(
  primary: boolean,
  chosen: boolean,
): string {
  return cn(
    "size-(--size-icon-star)",
    primary ? "fill-current" : "fill-none",
    chosen && "animate-pop-in",
  );
}

export const NETWORK_CHEVRON_CLASSES =
  "size-(--size-icon-md) shrink-0 text-text-secondary";
