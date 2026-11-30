// Backoffice twin of the member module (G8b, archives/jalons/ruc/modele-archi.md §2; 02a C21, "BO"): the notes
// line up with the label of a box of 18 px.
// Classes of the group of choices (C21; docs/mvp/22-refonte-ux-ui/02a C21): the rows, the boxes and the radios are
// those of the fields (`field-classes`); here are the help and the reason of one option, written under its label
// and drawn in line with the label rather than with the box.

/** One option that has a help or a reason: the row, then its notes, in a column. */
export const CHOICE_OPTION_COLUMN_CLASSES = "flex flex-col";

// The box (18 px) and the gap that follows it (12 px): the notes line up with the label. A plain string: the lint
// forbids `[` inside `cn()` (CA22).
const CHOICE_NOTE_INDENT_CLASSES =
  "pl-[calc(var(--size-bo-choice-dense)+var(--spacing-3))]";

/**
 * The help and the reason of an option: 14 px in secondary text under its label, never inside the label.
 * The lines are kept: the message the member will receive is written there as it is sent (17b §4.3). A
 * note left empty is not drawn: a screen gives one to every row so that no row changes its shape.
 */
export const CHOICE_OPTION_NOTE_CLASSES = `-mt-1 pb-2 text-sm empty:hidden whitespace-pre-wrap wrap-anywhere text-text-secondary ${CHOICE_NOTE_INDENT_CLASSES}`;
