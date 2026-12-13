// Classes shared by the cards of blocks 3 and 4 of "mon profil" (creator; jalons/l2d, commit 16,
// L2DU-1). Only the classes of the scale of the connected spaces: the titles of a line and of a group
// are bold and Manrope like the labels' own, never lighter than them (the old `text-lg` produced no
// rule: no such size exists in tokens.css).
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { cn } from "@/components/ui/class-names";

/** The name of a network, title of a card of block 3 or 4: 20 px bold. */
export const LINE_TITLE_CLASSES = cn(
  "font-display text-title-section font-bold leading-snug text-text-primary",
);

/** The title of a group inside a card ("Vos trois chiffres clés", "Pays de votre audience"): 16 px bold. */
export const GROUP_TITLE_CLASSES = cn(CARD_TITLE, "text-text-primary");

/** A native fold (`<details>`) that opens on a text button's worth of height: 44 px to touch. */
export const FOLD_SUMMARY_CLASSES =
  "flex min-h-(--size-touch-target) cursor-pointer items-center gap-2 rounded-md text-md font-semibold text-text-primary";

// « Compte principal » on the page of the main account (steps 3 and 4): the filled star and the words, read, never a
// control (Q4, D107).
export const PRIMARY_MENTION_CLASSES =
  "flex items-center gap-2 text-sm font-semibold text-text-primary";

/** A group of shares under a rule: the rule is on the container, never on a legend (E03-Q12). */
export const SUBGROUP_RULE_CLASSES =
  "border-t-(length:--border-width-thin) border-border-default pt-4";

// --- « Ce que voit une marque » (E15.1; jalons/ruh line 09, B §5) ----------------------------------------------------

/** The tabs (C22): two equal columns of the phone, then on one line from 640 px (E15 §2). */
export const PREVIEW_TABS_CLASSES = "self-stretch form:self-start";

/** The sentence of a tab (S04) and of a frame, in the secondary text. */
export const PREVIEW_INTRO_CLASSES = "text-sm text-text-secondary";

/** The body in the frame (C66): the notice without a visual, the head, the reading, 24 px apart. */
export const PREVIEW_BODY_CLASSES = "flex flex-col gap-6";

/** The title and its decor: side by side from 768 px, the decor at the top right. */
export const PREVIEW_HEAD_CLASSES = "flex items-start justify-between gap-4";

/** The short title and its « Modifier », the link wrapping under the title when space is short. */
export const PREVIEW_TITLE_ROW_CLASSES =
  "flex flex-wrap items-start justify-between gap-x-4 gap-y-1";

/** The sentence of the example (S14) above the reasons, as the mockup writes it (`sm c2`, jalons/ruh R1: no tag). */
export const PREVIEW_EXAMPLE_CLASSES = "text-sm text-text-secondary";

/** The sentence of the decor (S21), read at every width. */
export const PREVIEW_DECOR_NOTE_CLASSES = "text-sm text-text-secondary";

/** The heart of the brand beside the title (S10): from 768 px, as on the brand's page. */
export const PREVIEW_DECOR_HEART_CLASSES = "shrink-0 max-md:hidden";

/** The box of the brand as a decor (S21): its title and its button, inert. */
export const PREVIEW_DECOR_BOX_CLASSES = "flex flex-col gap-3";

export const PREVIEW_DECOR_TITLE_CLASSES = cn(CARD_TITLE, "text-text-disabled");

/**
 * A button of the brand as a decor (B §5, RU-09): the disabled ground and the disabled text and line of the charter,
 * the grey of proto-apercu.html, never an opacity; a `span`, so that nothing takes the focus or a click. The founder
 * lifted the AA threshold for this inert decor only (2026-12-11, 06b §7).
 */
export const PREVIEW_DECOR_PILL_CLASSES = cn(
  "inline-flex min-h-(--size-touch-target) items-center justify-center gap-2 rounded-pill px-5",
  "border-(length:--border-width-thin) border-text-disabled bg-action-disabled-bg",
  "text-sm font-semibold text-text-disabled",
);

export const PREVIEW_DECOR_ICON_CLASSES = "size-(--size-icon-md) shrink-0";

// --- His own visuals waiting for their review, in his preview (jalons/ruh R7a, recette 7) -------------------------------

/** The list: three thumbnails a row, under the title from 768 px, after the gallery of what a brand is served. */
export const PREVIEW_PENDING_CLASSES =
  "m-0 grid list-none grid-cols-3 gap-3 p-0 md:order-last";

/** One visual waiting: its picture, then its mark (icon and words, never the colour alone). */
export const PREVIEW_PENDING_ITEM_CLASSES = "flex min-w-0 flex-col gap-2";

/** The picture in the frame of a thumbnail of the step (C45): 4 / 3, its ground while it is read. */
export const PREVIEW_PENDING_IMAGE_CLASSES =
  "aspect-photo w-full rounded-md bg-surface-raised object-cover";
