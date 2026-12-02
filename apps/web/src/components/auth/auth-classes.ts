// Token-only classes of the member sign-in screens and empty homes (docs/mvp/17 §3.6, §3.7). Dark
// theme, one decision per screen on mobile (skill design-system-influx). Every value is a token
// of src/styles/tokens.css; nothing here is a literal color, size or spacing (CA22, G3).
import { cn } from "@/components/ui/class-names";
import {
  buttonClasses,
  memberTextLinkClasses,
} from "@/components/member/ui/button-classes";
import { MEMBER_CARD_CLASSES } from "@/components/member/ui/card-classes";
import {
  memberChoiceInputClasses,
  memberChoiceRowClasses,
  MEMBER_FIELD_HELP_CLASSES,
  MEMBER_FIELD_LABEL_CLASSES,
  memberControlClasses,
} from "@/components/member/ui/field-classes";
import { SECTION_TITLE } from "@/components/member/ui/heading-classes";
import { noticeClasses } from "@/components/member/ui/notice-classes";
import { NARROW_PAGE_FRAME_CLASSES } from "@/components/member/ui/page-frame-classes";
import { PAGE_TITLE_CLASSES } from "@/components/member/ui/page-header-classes";

/**
 * A page inside the member shell, which holds the frame and its height (17 §2.2, §2.3): the narrow
 * frame of C01, aligned to the left, so that the edge of the `h1` is the same on every page of the
 * space (E01.0-CA08). Its ground is the header glow of F6 (RK-9): one per page, no layer over the
 * content, valued under KEO only.
 */
export const SPACE_SCREEN_CLASSES = NARROW_PAGE_FRAME_CLASSES;

/**
 * A standalone page (the journey, signed out, terms to accept, the legal pages): one centred column,
 * mobile first. Its own chain, apart from the frame of the space (RUB-A §5).
 */
export const SCREEN_CLASSES = cn(
  "mx-auto flex w-full max-w-(--container-narrow) flex-col gap-6",
  "min-h-(--size-header-glow) px-page-gutter py-section-header bg-header-glow bg-no-repeat",
  "min-h-screen",
);

export const BRAND_CLASSES = "font-display text-md font-bold text-text-primary";

/** The h1 of a screen: the primitive's, so that every page of the spaces titles alike (20 §11.5). */
export const TITLE_CLASSES = PAGE_TITLE_CLASSES;

/** The head of a step (E11a §2): the meta line, the h1, the sentence, 8 px apart. */
export const ENTRY_TOP_CLASSES = "flex flex-col gap-2";

/** The h1 of an entry screen: Manrope 700 at the 20 px of the section title (20 §11.5, RUE-B E11-Q9). */
export const ENTRY_TITLE_CLASSES = cn(
  SECTION_TITLE,
  "leading-body text-text-primary",
);

/** The sentence under the h1. */
export const ENTRY_LEAD_CLASSES = "text-md text-text-secondary";

/**
 * The meta line (E11-Q3, Q25): one group a line under 640 px, one line from there on, the groups 12 px apart; the
 * « · » between two groups is an element of its own, drawn from 640 px only.
 */
export const ENTRY_META_CLASSES = cn(
  "flex flex-col items-start gap-1 text-sm text-text-secondary",
  "form:flex-row form:flex-nowrap form:items-center form:gap-x-3",
);

export const ENTRY_META_GROUP_CLASSES = "min-w-0 tabular-nums wrap-anywhere";

export const ENTRY_META_SEPARATOR_CLASSES = "hidden form:inline";

/** A card that is a door (E11.1, E11-Q14): the click zone of the card, 12 px between its three lines. */
export const DOOR_CARD_CLASSES = cn(
  "relative flex flex-col gap-3 rounded-card border-(length:--border-width-thin) border-border-strong",
  "bg-surface-card p-inset-card transition-lift hover:border-border-hover hover:bg-surface-raised",
  "motion-safe:hover:translate-y-(--translate-lift)",
);

/** The title of a door: 16 px bold on the line height of the text (E11.1-S07). */
export const DOOR_TITLE_CLASSES = "font-display text-md font-bold";

/** The icon of a door: 24 px, the brand's text green (never the only bearer of meaning). */
export const DOOR_ICON_CLASSES =
  "size-(--size-icon-lg) shrink-0 text-text-brand-strong";

/** The notice of the address (RG6): a title of 14 px and its text, as the fold of the mockup draws it. */
export const PRIVACY_TITLE_CLASSES =
  "font-display text-sm font-semibold text-text-secondary";

export const PRIVACY_TEXT_CLASSES = "text-sm text-text-secondary";

/** The line under a card (« Already registered? »): centred, a link inside the sentence. */
export const ALTERNATIVE_CLASSES = "text-center text-sm text-text-secondary";

/** A link inside a sentence (WCAG 2.5.8, inline exception): underlined, 600, the colour of the text. */
export const SENTENCE_LINK_CLASSES =
  "font-semibold text-text-primary underline underline-offset-(--offset-link) hover:text-text-brand";

export const LEAD_CLASSES = "text-md text-text-secondary";

export const CARD_CLASSES = MEMBER_CARD_CLASSES;

export const LABEL_CLASSES = MEMBER_FIELD_LABEL_CLASSES;

export const inputClasses = memberControlClasses;

/** The code field: one logical input, tabular digits (17 §3.2). */
export function codeInputClasses(hasError: boolean): string {
  return cn(inputClasses(hasError), "tabular-nums tracking-overline");
}

/** A submit button that looks like the primary button of the spaces (20 §11.8). */
export const PRIMARY_SUBMIT_CLASSES = cn(
  buttonClasses("primary", "lg"),
  "w-full",
);

export const SECONDARY_BUTTON_CLASSES = buttonClasses("secondary", "md");

export const TEXT_BUTTON_CLASSES = cn(buttonClasses("text"), "self-start");

/** A link with the look of a text button: underlined, aligned to the left (20 §11.8, L2AU-3). */
export const TEXT_LINK_CLASSES = cn(memberTextLinkClasses(), "self-start");

/** An error: border, text and role="alert", never the color alone (17 §3.6). */
export const ERROR_CLASSES = cn(
  "rounded-md border-(length:--border-width-thin) border-feedback-error-border",
  "bg-feedback-error-bg px-4 py-3 text-sm text-feedback-error-text",
);

export const INFO_CLASSES = noticeClasses("info");

export const HELP_CLASSES = MEMBER_FIELD_HELP_CLASSES;

/** The header of the journey: the brand, then the language of the page (17 §3.1). */
export const HEADER_CLASSES = "flex items-center justify-between gap-4";

/** The offline banner: text, never a color alone (17 §3.5). */
export const WARNING_CLASSES = noticeClasses("warning");

/** One field and its texts: label, control, help, error. */
export const FIELD_CLASSES = "flex flex-col gap-2";

export const FIELDSET_CLASSES = "flex flex-col gap-2";

/** A checkbox or a radio whose whole label is the click zone (17 §3.6). */
export const CHOICE_ROW_CLASSES = memberChoiceRowClasses();

export const CHOICE_INPUT_CLASSES = memberChoiceInputClasses();

/** The rule between the terms and the consent: two boxes, never stacked unseparated (17 §3.4). */
export const DIVIDER_CLASSES =
  "border-t-(length:--border-width-thin) border-border-default";

/**
 * The block of the matching phrase (E11.4-S04, C05): a compact block on the raised surface, its label, the phrase
 * and the instruction of RG48 under it, 4 px apart. The phrase is the key figure of the step: Manrope 800 (TK3.3),
 * 16 px, in the lower case it is drawn in (RG48, 17 §3.2), slightly spaced.
 */
export const CODE_PHRASE_CLASSES =
  "flex flex-col gap-1 rounded-md bg-surface-raised px-4 py-3";

export const CODE_PHRASE_LABEL_CLASSES = "text-sm text-text-secondary";

export const CODE_PHRASE_TEXT_CLASSES =
  "font-display text-md font-extrabold tracking-phrase text-text-primary";

export const CODE_PHRASE_HELP_CLASSES = "text-xs text-text-secondary";

/** A field and its texts under the control (the code: its boxes, its message, its help), 8 px apart. */
export const CODE_FIELD_CLASSES = "flex flex-col gap-2";

/** The help under the boxes (E11.4-S08): under the message, never above the code. */
export const CODE_HELP_CLASSES = "text-sm text-text-secondary";

/** The line under the code (E11.4-S10, S12): the countdown or the resend to the left, the help to the right, wrapping. */
export const CODE_ROW_CLASSES =
  "flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm text-text-secondary";

/** The panel « Not receiving the code? » (E11.4-S13, C51): in the card, a rule above it, entering by `rise-in`. */
export const RESCUE_CLASSES = cn(
  "flex flex-col gap-4 border-t-(length:--border-width-thin) border-border-default pt-4",
  "motion-safe:animate-rise-in",
);

/** The promise of the rescue channel (E11.4-S17): what the form never does. */
export const RESCUE_PROMISE_CLASSES = "text-xs text-text-secondary";

/** The terms panel: a modal dialog, full height on mobile, centred column on desktop. */
export const DIALOG_CLASSES = cn(
  "m-auto max-h-full w-full max-w-(--container-narrow) overflow-y-auto rounded-card",
  "border-(length:--border-width-thin) border-border-default bg-surface-raised p-inset-card text-text-primary",
  "shadow-lg backdrop:bg-overlay-scrim",
);
