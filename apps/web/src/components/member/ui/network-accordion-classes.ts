// Classes of the accordion of the networks of a creator (C44; docs/mvp/22-refonte-ux-ui/02b C44, E03a E03.3-S03 to
// S06, ruf/modele-ux.md §6; jalons/ruf fix-13, maquette profil-definitif §4): rows told apart by a thin line, a head of
// two lines: the mark and the name in a button stretched over the whole head, the star of the main account above it and a
// chevron; under them the states of the row, written, in a list that describes the button. The open row sits on the
// raised surface, 12 px corners. The ring of the toggle is drawn around the head. A row that has just become complete
// flashes once and its state pops in; a star just chosen pops. Every motion is instant under reduced motion (tokens).
import { cn } from "@/components/ui/class-names";
import { TOUCH_ZONE_CLASSES } from "./touch-zone-classes";

export const NETWORK_LIST_CLASSES =
  "flex flex-col border-t-(length:--border-width-thin) border-border-default";

export function networkItemClasses(open: boolean): string {
  return cn(
    "border-b-(length:--border-width-thin) transition-colors duration-(--duration-base) ease-(--ease-standard)",
    open
      ? "my-2 rounded-md border-transparent bg-surface-raised px-4"
      : "border-border-default",
  );
}

export function networkHeadClasses(completed: boolean): string {
  return cn("relative rounded-md py-2", completed && "animate-done-flash");
}

/** The first line of the head: the name, the star, the chevron. */
export const NETWORK_HEAD_LINE_CLASSES = "flex items-center gap-2";

/** The heading holds the type of the title (TK3.1): its button inherits it. */
export const NETWORK_HEADING_CLASSES =
  "min-w-0 font-display text-md font-bold text-text-primary";

/** The name: a button whose `after` covers the head, so that the whole line opens it and carries its ring. */
export const NETWORK_TOGGLE_CLASSES = cn(
  "flex min-h-(--size-touch-target) cursor-pointer items-center gap-2 text-left",
  "after:absolute after:inset-0 after:rounded-md",
  "focus-visible:outline-hidden focus-visible:after:outline-(length:--focus-ring-width)",
  "focus-visible:after:outline-solid focus-visible:after:outline-focus-ring",
  "focus-visible:after:outline-offset-(--focus-ring-offset)",
);

/** The star: 36 px drawn above the stretched button, 44 px to touch; filled in the colour of the main account. */
export const NETWORK_STAR_CLASSES = cn(
  TOUCH_ZONE_CLASSES,
  "z-(--z-raised) inline-flex size-(--size-tag) shrink-0 cursor-pointer items-center justify-center rounded-round",
  "text-text-tertiary transition-colors duration-(--duration-fast) ease-(--ease-standard)",
  "hover:bg-surface-hover hover:text-network-primary aria-pressed:text-network-primary",
  "disabled:cursor-default disabled:hover:bg-transparent",
);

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

// The mark (20 px) and the gap that follows it (8 px): the states line up with the name. A plain string: the lint
// forbids `[` inside `cn()` (CA22).
const NETWORK_STATUSES_INDENT_CLASSES =
  "pl-[calc(var(--size-icon-md)+var(--spacing-2))]";

/** The states of the row, under the name, level with it: side by side, one under the other below 480 px. */
export const NETWORK_STATUSES_CLASSES = `flex flex-wrap gap-x-4 gap-y-1 max-sm:flex-col ${NETWORK_STATUSES_INDENT_CLASSES}`;

export function networkStatusClasses(celebrates: boolean): string {
  return cn("inline-flex", celebrates && "animate-pop-in");
}

export function networkChevronClasses(open: boolean): string {
  return cn(
    "ml-auto size-(--size-icon-md) shrink-0 text-text-secondary transition-transform duration-(--duration-base) ease-(--ease-standard)",
    open && "rotate-180",
  );
}

export const NETWORK_PANEL_CLASSES = "flex animate-rise-in flex-col gap-5 pb-5";
