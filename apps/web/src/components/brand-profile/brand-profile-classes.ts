// Token-only classes of "mon profil de marque" (docs/mvp/17 §4.2; 20 §11.8), shared with the campaign and the
// creator's profile: the wide page, the card, the frozen set of fields. The accordion of the profile left with RUF-08;
// the grid of two columns, its sticky column, the action bar and the save line of the campaign with RUG-02 (C41).
// Every value is a token of src/styles/tokens.css (CA22, G3).
import { cn } from "@/components/ui/class-names";
import { MEMBER_CARD_CLASSES } from "@/components/member/ui/card-classes";
import { SECTION_TITLE } from "@/components/member/ui/heading-classes";
import { WIDE_PAGE_FRAME_CLASSES } from "@/components/member/ui/page-frame-classes";

/**
 * The page: a wider container than the other screens of the space (the sticky column needs room),
 * the wide frame of C01, aligned to the left (E01.0-CA08).
 */
export const PROFILE_PAGE_CLASSES = WIDE_PAGE_FRAME_CLASSES;

export const PROFILE_CARD_CLASSES = MEMBER_CARD_CLASSES;

/** The title of a section of a page of the profile (« Mon profil », the verification of a brand). */
export const SECTION_TITLE_CLASSES = cn(SECTION_TITLE, "text-text-primary");

/** The fields of a section group or a disabled set must not draw a box of their own. */
export const SECTION_FIELDSET_CLASSES =
  "m-0 flex min-w-0 flex-col gap-5 border-0 p-0";
