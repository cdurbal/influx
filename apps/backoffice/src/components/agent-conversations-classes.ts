// Token-only classes of « Conversations » of an agent (docs/mvp/17b §3.4; 20 §7.4, §11; L4G-07): the three columns, the
// rows of the list, the three spaces of a thread, the bubbles, the context. Colours and spacings by tokens alone; a
// state is told in words, the colour only reinforces it (WCAG AA).
import { cn } from "./ui/class-names";

const RING_CLASSES = cn(
  "focus-visible:outline-solid focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-focus-ring",
  "focus-visible:outline-offset-(--focus-ring-offset)",
);

/**
 * The list, then the rest, from `xl`. Below, one column at a time (D58). With a thread open, from `lg` the grid takes
 * what is left of the work zone under the head (one row of that height), so that the thread fills the zone and its
 * writing zone stays in view (L4G-fix-1 J2).
 */
export function conversationsGridClasses(threadOpen: boolean): string {
  return cn(
    "grid min-w-0 grid-cols-1 gap-6",
    "xl:grid-cols-(--grid-bo-identified)",
    threadOpen
      ? "items-start lg:min-h-0 lg:flex-1 lg:grid-rows-1 lg:items-stretch"
      : "items-start",
  );
}

/** The thread; from `bo-wide` its context is a column beside it (J1), below it folds under the head. */
export const THREAD_GRID_CLASSES = cn(
  "grid min-h-0 min-w-0 grid-cols-1 items-start gap-6",
  "lg:h-full lg:grid-rows-1 lg:items-stretch",
  "bo-wide:grid-cols-(--grid-bo-panel)",
);

/** The column of the thread: the head and the spaces fixed, the panel of the space taking the rest of the height. */
export const THREAD_COLUMN_CLASSES =
  "flex min-h-0 min-w-0 flex-col gap-3 lg:h-full";

/** The context beside the thread: shown from `bo-wide` only (a wrapper, so that no display class fights another). */
export const CONTEXT_COLUMN_CLASSES = "hidden self-start bo-wide:block";

/** The context folded under the head, below `bo-wide`. */
export const CONTEXT_FOLD_CLASSES = cn(
  "min-w-0 rounded-md bo-wide:hidden",
  "border-(length:--border-width-thin) border-border-default bg-surface-card",
);

export const CONTEXT_SUMMARY_CLASSES = cn(
  "cursor-pointer rounded-md px-4 py-3 text-sm font-semibold text-text-primary",
  "bo-small:flex bo-small:min-h-(--size-touch-target) bo-small:items-center",
  RING_CLASSES,
);

export const CONTEXT_FOLD_BODY_CLASSES = "px-4 pb-4";

/** The list column; hidden below `xl` when a thread is open, so that the thread takes the whole width. */
export function listColumnClasses(threadOpen: boolean): string {
  return cn(
    "flex min-w-0 flex-col gap-4",
    threadOpen && "max-xl:hidden xl:min-h-0 xl:overflow-y-auto",
  );
}

/** The centre of the grid: the thread or the placeholder; hidden below `xl` while no thread is open. */
export function centreColumnClasses(threadOpen: boolean): string {
  return cn(
    "flex min-w-0 flex-col gap-4",
    threadOpen ? "lg:min-h-0" : "max-xl:hidden",
  );
}

/** The tools above the list: the search and the choices. */
export const TOOLS_CLASSES = "flex flex-col gap-3";

export const SEARCH_FORM_CLASSES = "flex flex-col gap-2";

export const SEARCH_INPUT_CLASSES = cn(
  "w-full min-w-0 bg-transparent text-sm text-text-primary placeholder:text-text-secondary",
  "focus-visible:outline-solid focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-transparent focus-visible:outline-offset-(--focus-ring-offset)",
);

export const HINT_CLASSES = "text-xs text-text-secondary";

/** The line of the two choices: the filter and the grouping. */
export const CHOICES_CLASSES = "flex flex-wrap items-center gap-x-4 gap-y-2";

export const CHECK_ROW_CLASSES =
  "flex min-h-0 cursor-pointer items-center gap-2 text-sm text-text-primary bo-small:min-h-(--size-touch-target)";

export const CHECK_INPUT_CLASSES = cn(
  "size-(--size-icon-sm) shrink-0 accent-brand-primary",
  RING_CLASSES,
);

/** The rows, one under the other. */
export const ROWS_CLASSES = "flex flex-col gap-2";

export const GROUP_CLASSES = "flex flex-col gap-2";

export const GROUP_TITLE_CLASSES =
  "text-xs font-semibold uppercase text-text-secondary";

/** One conversation of the list: a link over its whole surface; the one open is marked by its border and its ground. */
export function rowClasses(current: boolean): string {
  return cn(
    "flex min-w-0 flex-col gap-2 rounded-md p-3 text-sm",
    "bo-small:min-h-(--size-bo-phone-row)",
    "border-(length:--border-width-thin) transition-colors",
    current
      ? "border-border-selected bg-brand-subtle-bg"
      : "border-border-default bg-surface-card hover:bg-surface-hover",
    RING_CLASSES,
  );
}

export const ROW_HEAD_CLASSES =
  "flex flex-wrap items-center justify-between gap-x-2 gap-y-1";

export const ROW_TITLE_CLASSES =
  "min-w-0 font-semibold text-text-primary break-words";

export const ROW_LINE_CLASSES = "text-xs text-text-secondary break-words";

/** « À répondre »: a word and an icon, never the colour alone. */
export const AWAITING_CLASSES = cn(
  "inline-flex items-center gap-1 text-xs font-semibold text-feedback-warning-text",
);

/** The unread messages of a row, by space: the name and the number, side by side. */
export const UNREAD_LIST_CLASSES = "flex flex-wrap gap-x-3 gap-y-1";

export function unreadClasses(count: number): string {
  return cn(
    "inline-flex items-baseline gap-1 text-xs",
    count > 0 ? "font-semibold text-text-primary" : "text-text-secondary",
  );
}

export const NOTE_CLASSES = "text-sm text-text-secondary";

// ------------------------------------------------------------------ the thread

export const THREAD_CLASSES = "flex min-w-0 flex-col gap-4";

export const THREAD_HEAD_CLASSES = "flex min-w-0 flex-col gap-1";

export const THREAD_TITLE_CLASSES =
  "text-title-section font-display font-bold text-text-primary break-words";

export const THREAD_TITLE_ROW_CLASSES =
  "flex flex-wrap items-center gap-x-3 gap-y-1";

/** The parties and, beside them, who follows the thread: one line while it fits. */
export const THREAD_PARTIES_CLASSES =
  "flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-secondary break-words";

export const BACK_LINK_CLASSES = cn(
  "inline-flex w-fit items-center gap-1 text-sm font-semibold text-text-brand xl:hidden",
  "bo-small:min-h-(--size-touch-target)",
  "rounded-sm",
  RING_CLASSES,
);

/** The panel of a space: a column that takes the height left by the head; its messages scroll, its notices and its writing zone stay (J2); the private ones on their own ground (D112). */
export function panelClasses(
  channel: "common" | "advertiser_private" | "creator_private",
): string {
  return cn(
    "flex min-h-0 min-w-0 flex-col gap-3 rounded-md p-4 lg:flex-1",
    "border-(length:--border-width-thin)",
    channel === "common"
      ? "border-border-default bg-surface-card"
      : "border-chat-private-border bg-chat-private-surface",
  );
}

export const AUDIENCE_CLASSES = "text-sm text-text-secondary";

/** The sentence of an empty space: it takes the height, so that the writing zone stays at the bottom. */
export const EMPTY_SPACE_CLASSES = cn(AUDIENCE_CLASSES, "flex-1");

/** The audience line of an aparté carries its padlock (20 §7.5): the icon and the sentence side by side. */
export const AUDIENCE_PRIVATE_CLASSES = cn(
  AUDIENCE_CLASSES,
  "inline-flex items-start gap-2",
);

/** The messages: from `lg` they take the height left (the zone is bounded); below, a viewport at most. */
export const MESSAGES_CLASSES = cn(
  "flex min-h-0 flex-col gap-3 overflow-y-auto max-lg:max-h-dvh lg:min-h-(--size-bo-thumb-min) lg:flex-1",
  RING_CLASSES,
);

/** The messages and the counter of the news below them. */
export const MESSAGES_FRAME_CLASSES =
  "relative flex min-h-0 min-w-0 flex-col gap-2 lg:flex-1";

/** « 1 nouveau message ↓ »: a button over the foot of the messages, a word and an arrow, never the colour alone. */
export const NEWS_BUTTON_CLASSES = cn(
  "absolute bottom-3 left-1/2 -translate-x-1/2 rounded-pill px-4 py-2",
  "border-(length:--border-width-thin) border-border-strong bg-surface-raised text-sm font-semibold text-text-primary",
  "hover:bg-surface-hover",
  RING_CLASSES,
);

/** The writing zone, or the sentence that closes it: pinned under the messages. */
export const PINNED_CLASSES = cn(
  "shrink-0",
  // on a phone the writing zone stays at the foot of the window while the messages scroll (vues-telephone §3)
  "bo-small:sticky bo-small:bottom-0 bo-small:z-(--z-header) bo-small:bg-surface-page",
  "bo-small:pt-2 bo-small:pb-(--spacing-bo-safe-bottom)",
);

/** The writing field on a phone: it grows with its text, five lines at most. */
export const PHONE_FIELD_CLASSES =
  "bo-small:field-sizing-content bo-small:max-h-(--size-bo-phone-field)";

/** The tabs of the spaces on a phone: each one 44 px high. */
export const PHONE_TABS_CLASSES = "bo-small:*:min-h-(--size-touch-target)";

/** The sentence under the context that says what a phone does not offer. */
export const PHONE_ABSENT_CLASSES = "text-sm text-text-secondary";

/** The announcement of the space: read, never seen. */
export const ANNOUNCE_CLASSES = "sr-only";

export const DAY_CLASSES =
  "self-center text-xs font-semibold text-text-secondary";

export const SYSTEM_CLASSES =
  "self-center text-center text-xs text-text-secondary break-words";

/**
 * A bubble: the reader's on the right, the others on the left; its author and role are written above its text. The
 * message an address names (`marked`) takes a thick warning edge: the words that go with it are written, never the edge alone.
 */
export function bubbleClasses(side: "self" | "other", marked = false): string {
  return cn(
    "flex w-fit max-w-4/5 min-w-0 flex-col gap-1 rounded-md p-3",
    marked
      ? "border-(length:--border-width-thick) border-feedback-warning-border"
      : "border-(length:--border-width-thin)",
    side === "self" ? "self-end" : "self-start",
    !marked && side === "self" && "border-brand-subtle-border",
    !marked && side === "other" && "border-border-default",
    side === "self" ? "bg-brand-subtle-bg" : "bg-surface-raised",
  );
}

export const BUBBLE_HEAD_CLASSES =
  "flex flex-wrap items-baseline gap-x-2 text-xs";

export const BUBBLE_AUTHOR_CLASSES =
  "font-semibold text-text-primary break-words";

export const BUBBLE_ROLE_CLASSES = "text-text-secondary";

export const BUBBLE_TIME_CLASSES = "text-text-secondary";

/** The text of a message: plain text, its line breaks kept, long words broken. */
export const BUBBLE_BODY_CLASSES =
  "whitespace-pre-wrap break-words text-sm text-text-primary";

// ------------------------------------------------------------------ the context

export const CONTEXT_CLASSES = cn(
  "flex min-w-0 flex-col gap-4 rounded-md p-4",
  "border-(length:--border-width-thin) border-border-default bg-surface-card",
);

export const CONTEXT_TITLE_CLASSES = "text-sm font-semibold text-text-primary";

export const AGENTS_LIST_CLASSES =
  "flex flex-col gap-1 text-sm text-text-primary";

/** The centre column while no thread is open: it holds the message and is hidden on a phone, where the list is the page. */
export const CENTRE_PLACEHOLDER_CLASSES = "flex min-w-0 flex-col max-xl:hidden";

// ------------------------------------------------------------------ the writing zone, the gestures and the gate (L4G-08)

// What the thicker frame takes from the inside of the field is given back to its padding, so that the text does not
// move between the spaces (PT1). Plain strings: the lint forbids `[` inside `cn()` (CA22).
const PRIVATE_FIELD_INSET_X =
  "px-[calc(var(--spacing-2)-var(--border-width-thick)+var(--border-width-thin))]";
const PRIVATE_FIELD_INSET_Y =
  "py-[calc(var(--spacing-2)-var(--border-width-thick)+var(--border-width-thin))]";

/**
 * The field of an aparté (20 §7.5, L4G-fix-1 J5): the same field in a frame of 2 px in `chat-private-border`, the shape
 * that survives a cropped capture; the colour only reinforces it.
 */
export const PRIVATE_FIELD_CLASSES = cn(
  "min-h-(--size-input) w-full rounded-md",
  PRIVATE_FIELD_INSET_X,
  PRIVATE_FIELD_INSET_Y,
  "bg-surface-page text-sm text-text-primary transition-colors",
  "border-(length:--border-width-thick) border-chat-private-border",
  "disabled:bg-surface-raised disabled:text-text-secondary",
);

/** The writing zone of a space: a quiet block under the messages. */
export const COMPOSER_CLASSES = "flex min-w-0 flex-col gap-2";

export const COMPOSER_AUDIENCE_CLASSES =
  "inline-flex items-start gap-2 text-sm font-semibold text-text-primary";

export const COMPOSER_ICON_CLASSES =
  "mt-0.5 size-(--size-icon-sm) shrink-0 text-text-secondary";

export const COMPOSER_FOOT_CLASSES =
  "flex flex-wrap items-center justify-between gap-3";

export function composerCounterClasses(due: boolean): string {
  return cn(
    "text-xs",
    due ? "font-semibold text-text-primary" : "text-text-secondary",
  );
}

export const COMPOSER_HINT_CLASSES = "text-xs text-text-secondary";

export const COMPOSER_FAILED_CLASSES = "flex flex-wrap items-center gap-3";

/** The line of gestures under the head of a thread, and the panel one of them opens. */
export const GESTURES_CLASSES = "flex flex-wrap items-center gap-2";

export const GESTURE_PANEL_CLASSES = cn(
  "flex min-w-0 flex-col gap-3 rounded-md p-4",
  "border-(length:--border-width-thin) border-border-default bg-surface-card",
);

export const GESTURE_TITLE_CLASSES =
  "text-md font-display font-bold text-text-primary";

export const GESTURE_CONSEQUENCE_CLASSES = "text-sm text-text-secondary";

/** The door of the reason: a panel before any message, in the colour of the cards. */
export const GATE_CLASSES = cn(
  "flex min-w-0 flex-col gap-3 rounded-md p-4",
  "border-(length:--border-width-thin) border-border-default bg-surface-card",
);

export const GATE_TITLE_CLASSES =
  "text-md font-display font-bold text-text-primary break-words";

export const GATE_LINE_CLASSES = "text-sm text-text-secondary break-words";

// ------------------------------------------------------------------ the documents (L4I-06; 17b §2.8)

/** A document in the thread: a card of the line of the thread, full width, with its status under the title. */
export const DOCUMENT_CARD_CLASSES = cn(
  "flex w-full min-w-0 flex-col gap-2 rounded-md p-3 text-sm text-text-primary",
  "border-(length:--border-width-thin) border-border-default bg-surface-card",
);

export const DOCUMENT_HEAD_CLASSES = "flex flex-wrap items-center gap-2";

export const DOCUMENT_TITLE_CLASSES =
  "flex min-w-0 items-start gap-2 font-semibold break-words";

export const DOCUMENT_LINE_CLASSES = "text-xs text-text-secondary break-words";

/** The original name of the file: the agent's alone (RG69), kept whole, long names broken. */
export const DOCUMENT_FILE_CLASSES = cn(DOCUMENT_LINE_CLASSES, "break-all");

export const DOCUMENT_STATUS_CLASSES = "text-sm text-text-secondary";

export const DOCUMENT_ACTIONS_CLASSES = "flex flex-wrap items-center gap-3";

export const DOCUMENT_ICON_CLASSES = "size-(--size-icon-sm) shrink-0";

/** The body of the dialogs of the menu, of the refusal and of the image in large. */
export const DOCUMENT_DIALOG_CLASSES =
  "flex flex-col gap-3 text-sm text-text-secondary";

export const DOCUMENT_LARGE_CLASSES = cn(
  "max-h-(--size-overlay-max) w-full rounded-md object-contain",
  "border-(length:--border-width-thin) border-border-default bg-surface-page",
);

export const DOCUMENT_ROW_CLASSES = "flex items-center gap-3";

/** The thumbnail of the image chosen: a square, the image contained, never stretched. */
export const DOCUMENT_THUMB_CLASSES = cn(
  "size-(--size-thumb) shrink-0 rounded-md object-contain",
  "border-(length:--border-width-thin) border-border-default bg-surface-page",
);

/** The document chosen, over the field: its preview, its label, what it came to and the gestures of the moment. */
export const DOCUMENT_DRAFT_CLASSES = cn(
  "flex flex-col gap-2 rounded-md px-3 py-2 text-sm text-text-primary",
  "border-(length:--border-width-thin) border-border-default bg-surface-raised",
);

/** The progress of an upload: a track and its fill, the percentage written beside it (never the bar alone). */
export const DOCUMENT_TRACK_CLASSES = cn(
  "h-2 w-full overflow-hidden rounded-pill accent-action-primary-bg",
);

export const DOCUMENT_ADD_ROW_CLASSES = "flex flex-wrap items-center gap-3";
