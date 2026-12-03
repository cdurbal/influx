// Token-only classes of the "mon compte" screens (docs/mvp/17 §6), beside those of the journey
// (src/components/auth/auth-classes.ts) they share. Members' register, dark theme, mobile first
// (skill design-system-influx); every value is a token of src/styles/tokens.css (CA22, G3).
import { cn } from "@/components/ui/class-names";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { SECTION_TITLE } from "@/components/member/ui/heading-classes";
import {
  sectionClasses,
  sectionTitleClasses,
} from "@/components/member/ui/section-classes";
import { noticeClasses } from "@/components/member/ui/notice-classes";
import { MEMBER_FIELD_LABEL_CLASSES } from "@/components/member/ui/field-classes";
import { TOUCH_ZONE_CLASSES } from "@/components/member/ui/touch-zone-classes";

/**
 * A destructive action: a solid red button, light text, INFLUX pill (zone-de-danger fiche §5).
 * Its label says what it does (17 §6.3, never an icon alone); offline (`aria-disabled`) it is grey.
 */
export const DESTRUCTIVE_BUTTON_CLASSES = buttonClasses("danger", "md");

/**
 * The danger notice: the container's own background, a full 1 px red border and red text, with an
 * icon beside it (never the color alone, P7). No tinted fill (zone-de-danger fiche §5).
 */
export const DANGER_NOTICE_CLASSES = cn(
  "flex items-start gap-3 rounded-md border-(length:--border-width-thin) border-feedback-error-border",
  "px-4 py-3 text-sm text-feedback-error-text",
);

/** A success: teal, a family distinct from the brand green (skill design-system-influx). */
export const SUCCESS_CLASSES = noticeClasses("success");

/** The two lists of the deletion, side by side from md, of the same weight (17 §6.3). */
export const TWO_LISTS_CLASSES = "grid gap-4 md:grid-cols-2";

export const LIST_CLASSES =
  "flex list-disc flex-col gap-2 pl-5 text-md text-text-primary";

/** A line of facts under a title (dates, status). */
export const META_CLASSES = "text-sm text-text-secondary";

export const SECTION_TITLE_CLASSES = cn(SECTION_TITLE, "text-text-primary");

/** Actions side by side when they fit, stacked otherwise; labels wrap, never truncated. */
export const ACTIONS_CLASSES = "flex flex-wrap items-center gap-3";

/**
 * « ‹ Mon compte » above the h1 of a sub-page (D74): a link of its own, the chevron beside the word, drawn at
 * the height of its text and reaching the 44 px target by its touch zone (E20-Q6). Below 1 024 px only: from
 * there the column of the shell holds the rubric's pages.
 */
export const BACK_LINK_CLASSES = cn(
  "inline-flex items-center gap-1 rounded-md lg:hidden",
  "font-display text-sm font-semibold text-text-primary hover:text-text-brand",
  TOUCH_ZONE_CLASSES,
);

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

/** The new trading name that waits for the INFLUX team's review, under the name (E20-Q13). */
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

/** The status of the open request and the way to cancel it, on one line that wraps (E20.3-S13, S14). */
export const REQUEST_LINE_CLASSES =
  "flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-secondary";
