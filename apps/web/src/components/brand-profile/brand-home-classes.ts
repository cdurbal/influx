// Layout classes of a brand's home (docs/mvp/22-refonte-ux-ui/ecrans/E01a §2; E01.1-S01 to S31): every value a token.
// The first visit is one stack of 768 px; the active home is the page's width, with « À traiter » at 768 px at most and
// a two-column grid from 1280 px (693 + 347 px at 1440), one column of 768 px below.
import { cn } from "@/components/ui/class-names";

/** The width of the stacks that are never wider than a reading column (the notices, the first visit's cards). */
export const HOME_NARROW_CLASSES = "w-full max-w-(--container-narrow)";

export const HOME_GRID_CLASSES = cn(
  "grid gap-6 max-xl:max-w-(--container-narrow)",
  "xl:grid-cols-(--grid-home) xl:items-start xl:gap-8",
);

/** The right column: two sections, 48 px apart (32 under 1 024 px). */
export const HOME_SIDE_CLASSES = "flex min-w-0 flex-col gap-8 max-lg:gap-6";

/** The sentence of the welcome: 640 px at most, secondary. */
export const HOME_MEASURE_CLASSES =
  "max-w-(--measure-text) text-md text-text-secondary";

/** The two gestures of « Trouver des créateurs »: the button, then the link, wrapping. */
export const HOME_ACTIONS_CLASSES =
  "flex flex-wrap items-center gap-x-4 gap-y-2";

/** The profile line: the state, then the badge under it, aligned to the start. */
export const HOME_PROFILE_LINE_CLASSES = "flex flex-col items-start gap-2";
