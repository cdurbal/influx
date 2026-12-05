// Classes of the accordion of the networks of a creator (C44; docs/mvp/22-refonte-ux-ui/02b C44, E03a E03.3-S03 to
// S06, ruf/modele-ux.md §6): rows told apart by a thin line, a head of 60 px whose name is a button stretched over the
// whole head, the star of the main account above it, the state of the line and a chevron; the open row sits on the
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
  return cn(
    "relative flex items-center gap-2 rounded-md py-2",
    completed && "animate-done-flash",
  );
}

/** The heading holds the type of the title (TK3.1): its button inherits it. */
export const NETWORK_HEADING_CLASSES =
  "min-w-0 font-display text-md font-bold text-text-primary";

/** The name: a button whose `after` covers the head, so that the whole line opens it and carries its ring. */
export const NETWORK_TOGGLE_CLASSES = cn(
  "flex min-h-(--size-touch-target) cursor-pointer items-center text-left",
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

/** The state of the line, pushed to the end of the head, before the chevron. */
export function networkSummaryClasses(completed: boolean): string {
  return cn(
    "ml-auto flex shrink-0 items-center",
    completed && "animate-pop-in",
  );
}

export function networkChevronClasses(open: boolean, alone: boolean): string {
  return cn(
    "size-(--size-icon-md) shrink-0 text-text-secondary transition-transform duration-(--duration-base) ease-(--ease-standard)",
    open && "rotate-180",
    alone && "ml-auto",
  );
}

export const NETWORK_PANEL_CLASSES = "flex animate-rise-in flex-col gap-5 pb-5";
