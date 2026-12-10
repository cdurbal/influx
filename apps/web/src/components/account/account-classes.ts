// Token-only classes of the "mon compte" screens (docs/mvp/17 §6), beside those of the journey
// (src/components/auth/auth-classes.ts) they share. Members' register, dark theme, mobile first
// (skill design-system-influx); every value is a token of src/styles/tokens.css (CA22, G3).
import { cn } from "@/components/ui/class-names";
import { buttonClasses } from "@/components/member/ui/button-classes";
import {
  sectionClasses,
  sectionTitleClasses,
} from "@/components/member/ui/section-classes";
import { noticeClasses } from "@/components/member/ui/notice-classes";
import { MEMBER_FIELD_LABEL_CLASSES } from "@/components/member/ui/field-classes";
import { TOUCH_ZONE_CLASSES } from "@/components/member/ui/touch-zone-classes";

/**
 * A destructive action: a solid red button, light text, INFLUXX pill (zone-de-danger fiche §5).
 * Its label says what it does (17 §6.3, never an icon alone); offline (`aria-disabled`) it is grey.
 */
export const DESTRUCTIVE_BUTTON_CLASSES = buttonClasses("danger", "md");

/** A success: teal, a family distinct from the brand green (skill design-system-influx). */
export const SUCCESS_CLASSES = noticeClasses("success");

/** Actions side by side when they fit, stacked otherwise; labels wrap, never truncated. */
export const ACTIONS_CLASSES = "flex flex-wrap items-center gap-3";

/**
 * The way back above the h1 of a page that has a parent (D74): a link of its own, the chevron beside the word,
 * drawn at the height of its text and reaching the 44 px target by its touch zone (E20-Q6). Shown at every width;
 * the sub-pages of the account hide it from 1 024 px (ACCOUNT_BACK_LINK_CLASSES).
 */
export const BACK_LINK_CLASSES = cn(
  "inline-flex items-center gap-1 rounded-md",
  "font-display text-sm font-semibold text-text-primary hover:text-text-brand",
  TOUCH_ZONE_CLASSES,
);

/**
 * « ‹ Mon compte » above the h1 of a sub-page of the account: below 1 024 px only, since from there the column of
 * the shell holds the rubric's pages. The other screens keep their way back at every width.
 */
export const ACCOUNT_BACK_LINK_CLASSES = cn(BACK_LINK_CLASSES, "lg:hidden");

export const BACK_ICON_CLASSES = "size-(--size-icon-sm) shrink-0";

/** A link inside a text: underlined, so that it is not told by its color alone. */
export const INLINE_LINK_CLASSES =
  "font-medium text-text-primary underline underline-offset-2 hover:text-text-brand";

/** The legend of a group of fields drawn by the screen (the language of E20.2-S08): the label of a field, 8 px above its control. */
export const ACCOUNT_LEGEND_CLASSES = cn(
  MEMBER_FIELD_LABEL_CLASSES,
  "mb-2 p-0",
);

/** A field and what belongs to it (its pending name, its link), 8 px apart. */
export const STACK_CLASSES = "flex flex-col gap-2";

/** The new trading name that waits for the INFLUXX team's review, under the name (E20-Q13). */
export const PENDING_NAME_CLASSES = "text-sm text-text-secondary";

/** The state of the consent in its panel (E20.4-S03): the value in the display font, bold; the date and the origin small, at the end. */
export const CONSENT_STATE_CLASSES = "text-sm";
export const CONSENT_VALUE_CLASSES = "font-display font-bold";
export const CONSENT_SINCE_CLASSES = "text-xs text-text-secondary";

/** What the one action does, under it (E20.4-S05). */
export const CONSENT_HELP_CLASSES = "text-xs text-text-secondary";

/**
 * Every section of the pages of the account draws its hairline, the first one too (E20a §2: the mockup's `.sec`):
 * C03 leaves the first section of its parent without one, which here would stand under the header bare. The
 * variant of `first-of-type` is answered by its own, forced.
 */
export const ACCOUNT_SECTION_CLASSES =
  "first-of-type:border-t-(length:--border-width-thin)! first-of-type:pt-5!";

/** The list of the sessions in its section: the section's hairline, then the list's own, 25 px below (E20b §2, kept as drawn). */
export const SESSIONS_SECTION_CLASSES = cn(
  sectionClasses("account", false),
  "border-t-(length:--border-width-thin) border-border-default",
);

/** The title of the list, read and not seen (E20.5-S02): the section title of the account, off screen. */
export const SESSIONS_TITLE_CLASSES = cn(
  sectionTitleClasses("account"),
  "sr-only",
);

/** The icon of a session: a computer or a phone, 20 px, secondary text, decoration (E20.5-S03). */
export const SESSION_DEVICE_ICON_CLASSES =
  "size-(--size-icon-md) shrink-0 text-text-secondary";

/** What a browser is recognised by, under the list (E20.5-S07). */
export const SESSION_HELP_CLASSES = "text-xs text-text-secondary";

/** The fold of the dangerous gesture: its hairline above, 12 px of air under it (E20.5-S08). */
export const DANGER_FOLD_CLASSES =
  "border-t-(length:--border-width-thin) border-border-default pt-3";

/** The sentence read before the red button (E20.5-S09). */
export const WARNING_TEXT_CLASSES = "text-sm text-text-primary";

/** The address of the account in its panel (E20.2-S11): 14 px, the address itself in the display font and bold. */
export const ADDRESS_CLASSES = "text-sm";

/** How the change goes, under the panel (E20.2-S13). */
export const ADDRESS_HOW_CLASSES = "text-sm text-text-secondary";

/** The panel of a state (the address, the consent): its text at 14 px, on the panel itself as the mockup's `.ro` (E20.2-S11, E20.4-S03). */
export const PANEL_CLASSES = "text-sm";

/** The steps of the change of address (E20.3): the list, then what the current step holds, 12 px apart (the mockup's `.estep`). */
export const EMAIL_STEP_CLASSES = "flex flex-col gap-3";

/** What step 1 says under its field (E20.3-S05): small, secondary. */
export const EMAIL_HINT_CLASSES = "text-xs text-text-secondary";

/** The sentence of step 3 (E20.3-S08): 14 px, primary text. */
export const EMAIL_SENT_CLASSES = "text-sm text-text-primary";

/** The two codes of step 3: two columns from 640 px (E20.3), one under the other below. */
export const CODE_PAIR_CLASSES = "grid gap-4 form:grid-cols-2";

/** One side of step 3: its label or its field, and what follows, 8 px apart. */
export const CODE_SIDE_CLASSES = "flex flex-col gap-2";

/** « Code confirmed » (E20.3-S09): the check and the words, success text, semibold; the check is a shape, not the colour alone. */
export const CODE_CONFIRMED_CLASSES =
  "inline-flex items-center gap-2 text-sm font-semibold text-feedback-success-text";

export const CODE_CONFIRMED_ICON_CLASSES = "size-(--size-icon-sm) shrink-0";

/** The address inside a sentence (E20.3-S08, S15): in the display font, bold. */
export const SENTENCE_ADDRESS_CLASSES = "font-display font-bold";

/** The text of the version to accept, in the card of the blocking screen (RUE-B §6): its blocks 12 px apart. */
export const TERMS_DOCUMENT_CLASSES = "flex flex-col gap-3";

/** « J'accepte » then « Je refuse et je me déconnecte », each at its own width, and what refusing does under them. */
export const TERMS_ACTIONS_CLASSES = "flex flex-col items-start gap-3";

/** A sentence of the blocking screen beside its gestures and its rights: 14 px, secondary. */
export const TERMS_HELP_CLASSES = "text-sm text-text-secondary";

/** The rights that stay reachable: one link a line, 8 px apart. */
export const TERMS_RIGHTS_LIST_CLASSES = "flex flex-col gap-2 text-sm";

/** What the export gives and how it goes, one paragraph (E20.6-S04): 14 px, primary text. */
export const DATA_TEXT_CLASSES = "text-sm text-text-primary";

/** A request of its type already open, in place of its button (E20.6-S05): a sentence, secondary, no notice. */
export const DATA_OPEN_CLASSES = "text-sm text-text-secondary";

/** The icon of a request (E20.6-S03): 20 px, secondary text, decoration. */
export const REQUEST_ICON_CLASSES = SESSION_DEVICE_ICON_CLASSES;

/** The title of the deletion's part of the page (E20-Q16): its fold says it, the title is read and not seen (EC-09-2). */
export const FOLD_TITLE_CLASSES = SESSIONS_TITLE_CLASSES;

/** The panel of the fold of the deletion (E20.7): the warning, the lists, the word, the button, 16 px apart. */
export const DELETION_PANEL_CLASSES = "flex flex-col gap-4";

/** The warning of the deletion (E20.7-S01): 14 px, primary text, its first sentences in bold. */
export const DELETION_WARNING_CLASSES = "text-sm text-text-primary";

/** What the lists say after them (the durations and their link, a new sign-up; RG70): the lines' own size and colour. */
export const DELETION_NOTE_CLASSES = "text-sm text-text-secondary";

/** The word, its button and what follows (E20.7-S04 to S07), 12 px apart, the button at its own width. */
export const DELETION_FORM_CLASSES = "flex flex-col items-start gap-3";

/** « Un code de vérification vous sera ensuite demandé. » (E20.7-S07): 12 px, secondary. */
export const DELETION_NEXT_CLASSES = "text-xs text-text-secondary";

/** The status of the open request and the way to cancel it, on one line that wraps (E20.3-S13, S14). */
export const REQUEST_LINE_CLASSES =
  "flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-secondary";
