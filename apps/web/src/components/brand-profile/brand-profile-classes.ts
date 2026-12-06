// Token-only classes of "mon profil de marque" (docs/mvp/17 §4.2; 20 §11.8), shared with the campaign and the
// creator's profile: the wide page, the grid of two columns from lg and its sticky column (the campaign), the card,
// the frozen set of fields, the action bar that stays above the bottom navigation (the campaign). The accordion of
// the profile left with RUF-08. Every value is a token of src/styles/tokens.css (CA22, G3).
import { cn } from "@/components/ui/class-names";
import { MEMBER_CARD_CLASSES } from "@/components/member/ui/card-classes";
import { SECTION_TITLE } from "@/components/member/ui/heading-classes";
import { WIDE_PAGE_FRAME_CLASSES } from "@/components/member/ui/page-frame-classes";

/**
 * The page: a wider container than the other screens of the space (the sticky column needs room),
 * the wide frame of C01, aligned to the left (E01.0-CA08).
 */
export const PROFILE_PAGE_CLASSES = WIDE_PAGE_FRAME_CLASSES;

/** The form and its column: one column below lg, twelve from lg (17 §2.3). */
export const PROFILE_GRID_CLASSES =
  "flex flex-col gap-6 lg:grid lg:grid-cols-12 lg:items-start lg:gap-8";

export const PROFILE_FORM_CLASSES = "flex flex-col gap-6 lg:col-span-8";

/** The column of the score: above the form on a phone, sticky on the right from lg. */
export const PROFILE_ASIDE_CLASSES = cn(
  "flex flex-col gap-4 max-lg:order-first lg:col-span-4",
  "lg:sticky lg:top-(--spacing-6)",
);

export const PROFILE_CARD_CLASSES = MEMBER_CARD_CLASSES;

/** The title of a section of a page of the profile (« Mon profil », the verification of a brand). */
export const SECTION_TITLE_CLASSES = cn(SECTION_TITLE, "text-text-primary");

/** The fields of a section group or a disabled set must not draw a box of their own. */
export const SECTION_FIELDSET_CLASSES =
  "m-0 flex min-w-0 flex-col gap-5 border-0 p-0";

/** The bar of a phone: sticky above the bottom navigation (globals.css gives it its offset). */
export const ACTION_BAR_CLASSES = cn(
  "sticky z-(--z-header) flex items-center justify-between gap-3 lg:hidden",
  "border-t-(length:--border-width-thin) border-border-default bg-surface-page",
  "-mx-(--spacing-page-gutter) px-page-gutter py-3",
);

export const SAVE_STATUS_CLASSES =
  "flex items-center gap-2 text-sm text-text-secondary";
