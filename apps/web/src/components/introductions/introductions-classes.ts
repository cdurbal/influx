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
