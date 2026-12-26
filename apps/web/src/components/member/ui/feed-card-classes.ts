// Classes of the card of the feed of campaigns (C48; D131, the mockup proto-cartes-campagnes.html): the anatomy of the
// photo card C31, whose classes it takes from photo-card-classes.ts (the column, the photo of 4 / 3 with the corners of
// a card, the badge top left, the corner bottom right, the lines 2 px apart, the verified mark pushed to the right), and
// what is its own here: the ground of a campaign without a photo (ground A: the raised surfaces in a gradient, two glows
// of the data series chosen per campaign, a grid of dots, the logo of the brand on its light plate of 72 px), the small
// plate of 20 px before the brand on one line, the title on two lines at most as the stretched link, the deadline with
// its icon (the warning colour and the alert icon when it is close: never the colour alone), the meta at 14 px. A
// closed card has its photo greyed and dimmed, its texts kept above AA (WCAG 1.4.3), and no link. Plain strings where a
// class holds `[`: the lint forbids them inside `cn()` (CA22).
import { cn } from "@/components/ui/class-names";
import { photoBadgeClasses, type PhotoBadgeTone } from "./photo-card-classes";

/** The photo of a closed card (RG26): greyed and dimmed, as the mockup's `.pc--closed`; its badge stays whole. */
export const FEED_CARD_CLOSED_PHOTO_CLASSES = "opacity-55 grayscale";

/** The ground of a campaign without a photo: the gradient of the raised surfaces, the logo at its centre. */
export const FEED_CARD_DEFAULT_GROUND_CLASSES =
  "relative grid place-items-center bg-photo-default-ground";

/** A layer of the ground, laid over the whole photo, under the logo. */
const FEED_CARD_LAYER_CLASSES = "absolute inset-0";

/** The glow from the top left, in the series the card draws (feedPhotoHuesOf). The keys are the series, bare (TK7.2). */
const FEED_CARD_GLOW_START_CLASSES = {
  1: cn(FEED_CARD_LAYER_CLASSES, "bg-photo-default-glow-start-1"),
  2: cn(FEED_CARD_LAYER_CLASSES, "bg-photo-default-glow-start-2"),
  3: cn(FEED_CARD_LAYER_CLASSES, "bg-photo-default-glow-start-3"),
};

/** The glow from the bottom right, in the other series of the card. */
const FEED_CARD_GLOW_END_CLASSES = {
  1: cn(FEED_CARD_LAYER_CLASSES, "bg-photo-default-glow-end-1"),
  2: cn(FEED_CARD_LAYER_CLASSES, "bg-photo-default-glow-end-2"),
  3: cn(FEED_CARD_LAYER_CLASSES, "bg-photo-default-glow-end-3"),
};

export type FeedPhotoSeries = keyof typeof FEED_CARD_GLOW_START_CLASSES;

export function feedCardGlowStartClasses(series: FeedPhotoSeries): string {
  return FEED_CARD_GLOW_START_CLASSES[series];
}

export function feedCardGlowEndClasses(series: FeedPhotoSeries): string {
  return FEED_CARD_GLOW_END_CLASSES[series];
}

/** The grid of dots over the glows, one dot each `size-photo-dots` both ways (a single length would repeat one row). */
export const FEED_CARD_DOTS_CLASSES = [
  FEED_CARD_LAYER_CLASSES,
  "bg-photo-default-dots bg-size-[var(--size-photo-dots)_var(--size-photo-dots)]",
].join(" ");

/**
 * The logo on the ground: the plate of LogoPlate (its picture or its initials) brought to 72 px, the corners of a card,
 * 8 px around the picture and the medium shadow, above the layers. The plate is resized from here, as the mockup's
 * `.ph__logo` does, so that the shared LogoPlate keeps its sizes (G8b).
 */
export const FEED_CARD_PHOTO_LOGO_CLASSES =
  "relative [&>span]:size-(--size-logo-photo) [&>span]:rounded-card [&>span]:p-2 [&>span]:shadow-md";

/** The small plate before the brand: 20 px, small corners, 1 px around the picture (the mockup's `.pc__l1 .logo-plate`). */
export const FEED_CARD_LINE_LOGO_CLASSES =
  "inline-flex shrink-0 [&>span]:size-(--size-icon-md) [&>span]:rounded-sm [&>span]:p-(--size-nudge-hair)";

/** The badge of the photo: the one of C31, with room for its icon. */
export function feedCardBadgeClasses(tone: PhotoBadgeTone): string {
  return cn(photoBadgeClasses(tone), "gap-2");
}

export const FEED_CARD_BADGE_ICON_CLASSES = "size-(--size-icon-sm) shrink-0";

/**
 * The brand: Manrope 700, on one line; in secondary text on a closed card. A name too long for its line is cut by an
 * ellipsis, as the mockup's `.pc__brand` (D131, founder test 2026-12-26, which replaces the whole name of RUG-fix-1,
 * J1): the card writes the whole name in the title of the span, shown on hover, and a screen reader reads it whole.
 */
export function feedCardBrandClasses(closed: boolean): string {
  return cn(
    "min-w-0 truncate font-display font-bold",
    closed ? "text-text-secondary" : "text-text-primary",
  );
}

/**
 * The title: 14 px, regular weight, on two lines at most; in secondary text on a closed card. It is a heading (`h2`,
 * `h3`) on the screens, so it is set in Manrope like every title (20 §11.2, TK3.1), at the weight of the mockup.
 */
export function feedCardTitleClasses(closed: boolean): string {
  return cn(
    "line-clamp-2 wrap-anywhere font-display text-sm",
    closed ? "text-text-secondary" : "text-text-primary",
  );
}

/** The link of the title, stretched over the card by its `after`: the ring is drawn around the card (as C31). */
export const FEED_CARD_LINK_CLASSES = cn(
  "after:absolute after:inset-0 after:rounded-card",
  "focus-visible:outline-hidden focus-visible:after:outline-(length:--focus-ring-width)",
  "focus-visible:after:outline-solid focus-visible:after:outline-focus-ring",
  "focus-visible:after:outline-offset-(--focus-ring-offset)",
);

/** The deadline: 14 px, its figure in Manrope 700; the warning colour when it is close, else primary text. */
const FEED_CARD_DUE_BASE_CLASSES =
  "mt-1 inline-flex items-center gap-1 text-sm [&_b]:font-display [&_b]:font-bold";

export function feedCardDueClasses(soon: boolean): string {
  return [
    FEED_CARD_DUE_BASE_CLASSES,
    soon ? "text-feedback-warning-text" : "text-text-primary",
  ].join(" ");
}

/** The icon of the deadline: 16 px, in secondary text, or in the warning colour when it is close. */
export function feedCardDueIconClasses(soon: boolean): string {
  return cn(
    "size-(--size-icon-sm) shrink-0",
    soon ? "text-feedback-warning-icon" : "text-text-secondary",
  );
}

/** A line of meta: 14 px in secondary text, whole (the notice of D78 ends the first one). */
export const FEED_CARD_META_CLASSES =
  "wrap-anywhere text-sm text-text-secondary";
