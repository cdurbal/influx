// Classes of the grid of a portfolio (C45 `edit`; docs/mvp/22-refonte-ux-ui/02b C45, E03c E03.5-S03, ruf/modele-ux.md
// §6): three equal columns at every width, 12 px apart; each thumbnail a 4 / 3 button whose picture covers it, its ring
// drawn inside, above the picture; its state written under it in 12 px, icon and word. The tile of the deposit is the
// same 4 / 3, its border dashed in `border-strong`, 12 px corners, its ground lifted on hover over 120 ms. A thumbnail
// just added rises in. Every motion is instant under reduced motion (tokens).
import { cn } from "@/components/ui/class-names";

export const PORTFOLIO_GRID_CLASSES =
  "m-0 grid list-none grid-cols-3 gap-3 p-0";

export const PORTFOLIO_CELL_CLASSES = "flex min-w-0 flex-col gap-1";

export function portfolioCellClasses(fresh: boolean): string {
  return cn(PORTFOLIO_CELL_CLASSES, fresh && "animate-rise-in");
}

/** A thumbnail as a button: its picture covers it, and its double ring is drawn inside it, above the picture. */
export const PORTFOLIO_THUMB_CLASSES = [
  "relative block aspect-photo w-full cursor-pointer overflow-hidden rounded-md bg-surface-raised focus-visible:outline-hidden",
  "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit]",
  "focus-visible:after:outline-solid focus-visible:after:outline-(length:--focus-ring-width)",
  "focus-visible:after:outline-focus-ring focus-visible:after:outline-offset-(--focus-ring-offset-inset)",
  "focus-visible:after:shadow-[inset_0_0_0_calc(var(--focus-ring-width)+var(--border-width-thick))_var(--color-surface-page)]",
].join(" ");

export const PORTFOLIO_IMAGE_CLASSES = "size-full object-cover";

/** The picture not read yet: a sentence in the frame. */
export const PORTFOLIO_LOADING_CLASSES =
  "flex size-full items-center justify-center p-2 text-center text-xs text-text-secondary";

/** The state under a thumbnail: icon and word, never the colour alone. */
export const PORTFOLIO_STATE_CLASSES =
  "flex items-start gap-1 text-xs text-text-secondary";

const PORTFOLIO_STATE_ICON_TONES = {
  success: "text-feedback-success-icon",
  neutral: "text-text-secondary",
  warning: "text-feedback-warning-icon",
};

export type PortfolioStateTone = keyof typeof PORTFOLIO_STATE_ICON_TONES;

export function portfolioStateIconClasses(tone: PortfolioStateTone): string {
  return cn(
    "mt-px size-(--size-icon-sm) shrink-0",
    PORTFOLIO_STATE_ICON_TONES[tone],
  );
}

export const PORTFOLIO_CAPTION_CLASSES =
  "line-clamp-2 text-xs text-text-secondary";

/** The tile of the deposit: the same frame, dashed, its words centred under the icon. */
export const PORTFOLIO_ADD_CLASSES = cn(
  "flex aspect-photo w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-md p-2 text-center",
  "border-(length:--border-width-thin) border-dashed border-border-strong",
  "text-sm font-semibold text-text-secondary transition-colors",
  "hover:bg-surface-raised hover:text-text-primary",
  "aria-disabled:cursor-not-allowed aria-disabled:hover:bg-transparent aria-disabled:hover:text-text-secondary",
  "focus-visible:outline-solid focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-focus-ring",
  "focus-visible:outline-offset-(--focus-ring-offset)",
);

export const PORTFOLIO_ADD_ICON_CLASSES = "size-(--size-icon-lg) shrink-0";

/**
 * The pile of a row of « Mes sélections » (C45 `stack`, E09.1-S10): thumbnails of `size-thumb` (56 px) in 4 / 3, the
 * next one 24 px over the edge of the one before (`-ml-5`), each outlined in the colour of the page so that the edges
 * read; `surface-card` is the ground while a picture is read. The tile of a list without a visual is the same box,
 * dashed.
 */
export const PORTFOLIO_STACK_CLASSES = "flex shrink-0 items-center";

export function portfolioStackThumbClasses(index: number): string {
  return cn(
    "block aspect-photo w-(--size-thumb) shrink-0 overflow-hidden rounded-sm bg-surface-card",
    "border-(length:--border-width-thick) border-surface-page",
    index > 0 && "-ml-5",
  );
}

export const PORTFOLIO_STACK_IMAGE_CLASSES = "size-full object-cover";

export const PORTFOLIO_STACK_EMPTY_CLASSES = cn(
  "block aspect-photo w-(--size-thumb) shrink-0 rounded-sm",
  "border-(length:--border-width-thin) border-dashed border-border-strong",
);
