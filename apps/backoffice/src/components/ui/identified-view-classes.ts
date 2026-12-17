// Classes of the identified view (C62; docs/mvp/22-refonte-ux-ui/02b C62; 17b §4.9, §6.2; archives/jalons/ruc/modele-ux.md
// §6): with the photo card of line 07, the only reader of the fifth hue (G-9), which is never an action, a success
// nor an alert. `zone`: a full bar of 4 px over the whole height of the working area, 24 px before the content, and
// no ground at all; `block`: the same bar, then the soft ground, 12 × 16 inside, a radius of 12 px on the right side
// alone. `mark`: ▮ after the words of a link that opens a logged read, at the size of its text. Tokens only.
import { cn } from "@/components/ui/class-names";

/** The bar: a shape that survives a cropped capture and a print in black and white, a ground does not. */
const BAR_CLASSES =
  "w-(--spacing-bo-identified-bar) shrink-0 self-stretch bg-bo-identified-accent";

const IDENTIFIED_VIEW_VARIANTS = {
  zone: {
    root: "flex min-w-0 gap-5",
    bar: BAR_CLASSES,
    body: "flex min-w-0 flex-1 flex-col gap-4",
    head: "flex flex-col gap-1 text-sm",
    hat: "flex flex-wrap items-center gap-2 font-display font-bold uppercase text-bo-identified-accent",
    lead: "font-base font-regular normal-case text-text-primary",
    note: "text-text-secondary",
  },
  block: {
    root: "flex min-w-0",
    bar: BAR_CLASSES,
    body: cn(
      "flex min-w-0 flex-1 flex-col gap-3 rounded-r-md px-4 py-3",
      "bg-bo-identified-bg",
    ),
    head: "flex flex-col gap-1",
    hat: "flex flex-wrap items-center gap-2 font-display text-xs font-bold uppercase tracking-overline text-bo-identified-accent",
    lead: "text-sm text-text-primary",
    note: "text-sm text-text-secondary",
  },
};

export type IdentifiedViewVariant = keyof typeof IDENTIFIED_VIEW_VARIANTS;

/** The classes of the parts of one form. */
export function identifiedViewClasses(variant: IdentifiedViewVariant) {
  return IDENTIFIED_VIEW_VARIANTS[variant];
}

/** ⬥ before the words of the hat: decorative, the words say it. */
export const IDENTIFIED_HAT_ICON_CLASSES = "size-(--size-icon-sm) shrink-0";

/**
 * The logged read of a record that shows a legal name and exact figures (E06.2-S05; RecordLayout): the bar and the
 * capitals of the hat, in the fifth hue, as one line.
 */
export const IDENTIFIED_LOGGED_CLASSES = cn(
  "border-l-(length:--spacing-bo-identified-bar) border-bo-identified-accent pl-2",
  "font-display text-xs font-bold uppercase tracking-overline text-bo-identified-accent",
);

/** The ground of a table inside a block of the identified view (C62; the pinned cell of DenseTable). */
export const IDENTIFIED_SURFACE_CLASSES = "bg-bo-identified-bg";

/** ▮ after the words of a link: hidden from assistive technology, said by its hidden text. */
export const IDENTIFIED_MARK_CLASSES = "text-bo-identified-accent";
