import { BACK_LINK_CLASSES } from "@/components/account/account-classes";
import { cn } from "@/components/ui/class-names";

// Classes of the brand's introduction request (jalons/l4b line 05; docs/mvp/20 §11, KEO Emerald): tokens only.

/** The block of the action: its title, the button or the state, the sentence under it. */
export const ACTION_BLOCK_CLASSES = "flex flex-col gap-3";

/** The sentence under the action and the notes of a state, in secondary text. */
export const ACTION_NOTE_CLASSES = "text-sm text-text-secondary";

/** The sentence of the available variant and its tip, on one line that wraps. */
export const ACTION_NOTE_ROW_CLASSES =
  "flex flex-wrap items-start gap-x-2 gap-y-1 text-sm text-text-secondary";

/** The trigger of a tip drawn as an icon. */
export const ACTION_TIP_ICON_CLASSES = "size-(--size-icon-sm)";

/** The fields of the panel, 24 px apart (the dialog scrolls as a whole). */
export const PANEL_BODY_CLASSES = "flex flex-col gap-5";

/** One field of the panel: its label line, the control, its help. */
export const PANEL_FIELD_CLASSES = "flex flex-col gap-2";

/** The label line of a field: the label, what it asks, a tip. */
export const PANEL_LABEL_ROW_CLASSES = "flex flex-wrap items-center gap-x-2";

/** The title of « Ce qui se passe ensuite ». */
export const PANEL_SECTION_TITLE_CLASSES = "font-semibold text-text-primary";

/** The block of the CGU box: the box, its text, the link, its message. */
export const PANEL_CONSENT_CLASSES = "flex flex-col gap-2";

/** The success view: its title takes the focus and draws no ring of its own. */
export const SENT_TITLE_CLASSES =
  "font-display text-title-section font-bold tracking-heading focus:outline-hidden";

// Classes of the creator's application (jalons/l4b line 06; docs/mvp/20 §11, KEO Emerald): tokens only.

/** The conditions not met, one per line, its gesture beside it. */
export const BLOCKER_LIST_CLASSES = "flex flex-col gap-2";

/** One condition not met: its message, then the link of its gesture, wrapping on a phone. */
export const BLOCKER_ROW_CLASSES =
  "flex flex-wrap items-baseline gap-x-3 gap-y-1";

/** The application page: the column of the form and, from 1 024 px, its aside. */
export const APPLICATION_LAYOUT_CLASSES =
  "grid gap-6 lg:grid-cols-(--grid-reading) lg:items-start";

/** The column of the form, the recap or the success. */
export const APPLICATION_MAIN_CLASSES = "flex flex-col gap-6";

/** The aside: the counter and the notice of validation. */
export const APPLICATION_ASIDE_CLASSES = "flex flex-col gap-3";

/** The buttons under the form and the recap, stacked on a phone. */
export const APPLICATION_ACTIONS_CLASSES =
  "flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center";

/** The line of the draft: its state, the mention that it is not an application, its tip. */
export const APPLICATION_DRAFT_ROW_CLASSES =
  "flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-secondary";

/** The reminder of the profile, read only: its networks in a wrapping row. */
export const PROFILE_REMINDER_NETWORKS_CLASSES = "flex flex-wrap gap-2";

// Classes of « Mes candidatures » (jalons/l4b line 07; docs/mvp/20 §11, KEO Emerald): tokens only.

/** The counter card: its line, its bar, the notice of the cap. */
export const APPLICATIONS_COUNTER_CLASSES = "flex flex-col gap-3";

/** The line of the counter: « 3 actives sur 10 » and its tip. */
export const APPLICATIONS_COUNTER_ROW_CLASSES =
  "flex flex-wrap items-center gap-x-2 gap-y-1";

/** The figure of the counter, in the display font as the checklist's. */
export const APPLICATIONS_COUNTER_FIGURE_CLASSES =
  "font-display text-md font-bold tabular-nums";

/** The panel of a tab: its cards, one under the other. */
export const APPLICATIONS_PANEL_CLASSES = "flex flex-col gap-4";

/** The list of the cards of a tab. */
export const APPLICATIONS_LIST_CLASSES = "flex flex-col gap-3";

/** One application: its head, its state, its notes, its gestures. */
export const APPLICATION_CARD_CLASSES = "flex flex-col gap-3";

/** The head of a card: the campaign and the badge of its state, wrapping on a phone. */
export const APPLICATION_CARD_HEAD_CLASSES =
  "flex flex-wrap items-start justify-between gap-x-3 gap-y-2";

/** The campaign and its brand, one above the other. */
export const APPLICATION_CARD_SUBJECT_CLASSES = "flex min-w-0 flex-col gap-1";

/** The sentence of the state (RG71): what the creator is told, in primary text. */
export const APPLICATION_STATE_TEXT_CLASSES = "text-sm text-text-primary";

/** The facts under the sentence: the sending day, the reference. */
export const APPLICATION_META_CLASSES = "text-sm text-text-secondary";

/** The gestures of a card: a link and a button on one line that wraps. */
export const APPLICATION_ACTIONS_ROW_CLASSES =
  "flex flex-wrap items-center gap-x-4 gap-y-2";

// Classes of « Mises en relation » and « Demandes » (jalons/l4b line 08; docs/mvp/20 §11, KEO Emerald): tokens only.

/** The way back to the page-menu above the h1: a phone only, the column holds the pages from 1 024 px (D74, E20-Q6). */
export const REQUESTS_BACK_LINK_CLASSES = cn(BACK_LINK_CLASSES, "lg:hidden");

/** The line of the filters: the two selects of the bar. */
export const REQUESTS_FILTERS_CLASSES = "flex flex-col gap-3";

/** The note under a refused request: what the brand may do, or that the decision stays. */
export const REQUEST_NOTE_CLASSES = "text-sm text-text-secondary";

// Classes of the acceptance screen (archives/jalons/l4d line 07; docs/mvp/17 §7.2, 20 §11, KEO Emerald): tokens only.

/** The column of the screen: the banner, the facts, the outcomes, the box and the buttons. */
export const ACCEPTANCE_MAIN_CLASSES = "flex flex-col gap-6";

/** The initiator's text, quoted (line F, option b): a rule at its start, its own line breaks kept. */
export const ACCEPTANCE_QUOTE_CLASSES = cn(
  "border-l-(length:--border-width-thick) border-border-default pl-4",
  "whitespace-pre-line text-text-primary",
);

/** The three outcomes, one under the other on a phone, side by side from 768 px. */
export const ACCEPTANCE_OUTCOMES_CLASSES = "grid gap-4 md:grid-cols-3";

/** The inline decline: its list of reasons, its message, its two buttons. */
export const ACCEPTANCE_DECLINE_CLASSES = "flex flex-col gap-4";

/** The networks of the revealed creator, one per line. */
export const ACCEPTANCE_NETWORKS_CLASSES = "flex flex-col gap-1 text-sm";
