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
