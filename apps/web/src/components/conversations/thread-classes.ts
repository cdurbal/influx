// Classes of the thread (archives/jalons/l4f line 06; docs/mvp/17 §4.7; 20 §7, §11, KEO Emerald): tokens only, the keys of the
// roles carry no colour of their own. The role of a bubble is written and marked (RG7); the private space adds a lock,
// a banner and the frame of its field, the colour only reinforces (20 §7.5, P7).
import { cn } from "@/components/ui/class-names";
import {
  PAGE_HEADER_LEAD_CLASSES,
  PAGE_HEADER_META_CLASSES,
  PAGE_HEADER_TITLE_ROW_CLASSES,
  PAGE_TITLE_CLASSES,
} from "@/components/member/ui/page-header-classes";

/**
 * The frame of the thread below lg (L4F UX-fix B1): a column of the height of the screen, the bars of the shell taken
 * off (--size-thread-screen), so that the page never scrolls and only the messages do. From lg it is the page it was.
 */
export const THREAD_FRAME_CLASSES =
  "max-lg:h-(--size-thread-screen) max-lg:min-h-0 max-lg:gap-1 max-lg:py-2";

/**
 * The header of the thread (RG28): the way back and the button of the sheet share the first line below lg, then the
 * reference with its state, the campaign, and the facts on a few lines; from lg, the header of every page.
 */
export const THREAD_HEADER_CLASSES =
  "flex flex-col gap-3 py-4 max-lg:grid max-lg:grid-cols-[1fr_auto] max-lg:items-center max-lg:gap-x-3 max-lg:gap-y-1 max-lg:py-0";

/** The row of the title and the action: it lays nothing out below lg, its two children join the grid of the header. */
export const THREAD_HEADER_ROW_CLASSES =
  "flex flex-col gap-3 md:flex-row md:items-center md:justify-between max-lg:contents";

export const THREAD_HEADER_ABOVE_CLASSES =
  "text-sm text-text-secondary max-lg:col-start-1 max-lg:row-start-1";

export const THREAD_HEADER_TITLE_ROW_CLASSES = cn(
  PAGE_HEADER_TITLE_ROW_CLASSES,
  "max-lg:col-span-2 max-lg:row-start-2 max-lg:gap-x-2 max-lg:gap-y-1",
);

export const THREAD_HEADER_ACTIONS_CLASSES =
  "flex flex-col gap-2 md:flex-row md:items-center max-lg:col-start-2 max-lg:row-start-1";

/** The title keeps the face of the page and takes the 20 px of a section below lg. */
export const THREAD_TITLE_CLASSES = cn(
  PAGE_TITLE_CLASSES,
  "max-lg:text-title-section",
);

export const THREAD_LEAD_CLASSES = cn(
  PAGE_HEADER_LEAD_CLASSES,
  "max-lg:col-span-2 max-lg:text-sm",
);

export const THREAD_META_CLASSES = cn(
  PAGE_HEADER_META_CLASSES,
  "max-lg:col-span-2",
);

/** The facts under the title: the opening, the parties, the commercial. */
export const THREAD_FACTS_CLASSES =
  "flex flex-col gap-1 text-sm text-text-secondary max-lg:flex-row max-lg:flex-wrap max-lg:gap-x-3 max-lg:gap-y-0 max-lg:text-xs";

/** The banner of supervision or of the aparté, over its detail. */
export const THREAD_BANNER_CLASSES =
  "flex flex-col gap-3 max-lg:shrink-0 max-lg:gap-2";

/** The line of supervision: one compact line below lg, the notice as every page draws it from lg. */
export const THREAD_SUPERVISION_CLASSES =
  "max-lg:gap-x-2 max-lg:px-3 max-lg:py-2 max-lg:text-xs";

/** The panel of a space: below lg it takes what the header, the line of supervision and the selector leave. */
export const THREAD_PANEL_CLASSES =
  "flex flex-col gap-3 max-lg:min-h-0 max-lg:flex-1 max-lg:gap-1";

/**
 * The room of a space: its messages, and for the aparté its banner, in one closed frame of 1 px in
 * `color-chat-private-border` (20 §7.5, form; L4FU-J2). The common space has none.
 */
export function threadRoomClasses(space: "common" | "private"): string {
  return space === "private"
    ? "flex flex-col overflow-hidden rounded-md border-(length:--border-width-thin) border-chat-private-border bg-chat-private-surface max-lg:min-h-0 max-lg:flex-1"
    : "flex flex-col gap-3 max-lg:min-h-0 max-lg:flex-1";
}
/** The line of the banner of the aparté: lock, sentence, who follows it. */
export const THREAD_PRIVATE_BANNER_CLASSES =
  "flex shrink-0 flex-col gap-1 border-b-(length:--border-width-thin) border-chat-private-border px-4 py-3 text-sm text-text-primary max-lg:px-3 max-lg:py-2 max-lg:text-xs";

/** The second line of the banner of the aparté: who follows it, and « Qui peut lire cet échange privé ? » beside. */
export const THREAD_PRIVATE_BANNER_FOOT_CLASSES =
  "flex flex-wrap items-center gap-x-3 gap-y-1";

export const THREAD_PRIVATE_BANNER_ROW_CLASSES = "flex items-start gap-2";

/** The selector of the two spaces. */
export const THREAD_TABLIST_CLASSES =
  "flex gap-1 border-b-(length:--border-width-thin) border-border-default";

const THREAD_TAB_BASE_CLASSES = cn(
  "inline-flex min-h-(--size-touch-target) items-center gap-2 rounded-t-md px-4 font-display text-sm font-bold",
  "-mb-px border-b-(length:--border-width-thick)",
);

/** One tab: the chosen one is underlined and in the primary text, the other secondary; never the colour alone. */
export function threadTabClasses(selected: boolean): string {
  return cn(
    THREAD_TAB_BASE_CLASSES,
    selected
      ? "border-text-primary text-text-primary"
      : "border-transparent text-text-secondary hover:text-text-primary",
  );
}

/** The number of unread messages of a tab: written digits in a small pill. */
export const THREAD_TAB_COUNT_CLASSES =
  "inline-flex min-w-6 items-center justify-center rounded-pill bg-counter-bg px-2 text-xs font-bold text-counter-text";

/** The zone of the messages: its own scroll, so that the header stays on screen. */
export function threadMessagesClasses(space: "common" | "private"): string {
  return cn(
    "flex max-h-(--size-thread-messages-max) min-h-(--size-thread-messages-min) flex-col gap-3 overflow-y-auto rounded-md px-1 py-3",
    // below lg the zone is what is left of the screen, and the only one that scrolls (L4F UX-fix B1)
    "max-lg:min-h-0 max-lg:max-h-none max-lg:flex-1 max-lg:py-2",
    space === "private" && "px-3",
  );
}

export const THREAD_LIST_CLASSES = "flex flex-col gap-3";

/** The line of a day. */
export const THREAD_DAY_CLASSES =
  "flex items-center justify-center py-1 text-xs font-bold text-text-tertiary";

/** A message of the system: full width, centred, an icon, no bubble (17 §4.7). */
export const THREAD_SYSTEM_CLASSES =
  "flex items-center justify-center gap-2 px-4 text-center text-sm text-text-tertiary";

const THREAD_BUBBLE_BASE_CLASSES =
  "flex max-w-[85%] flex-col gap-1 rounded-lg border-(length:--border-width-thin) px-4 py-3";

/** A bubble: the reader's on the right, the other party's, an agent's with its own border (RG7). */
export function threadBubbleClasses(side: "self" | "other" | "agent"): string {
  switch (side) {
    case "self":
      return cn(
        THREAD_BUBBLE_BASE_CLASSES,
        "self-end border-border-default bg-surface-raised",
      );
    case "other":
      return cn(
        THREAD_BUBBLE_BASE_CLASSES,
        "self-start border-border-default bg-surface-card",
      );
    case "agent":
      return cn(
        THREAD_BUBBLE_BASE_CLASSES,
        "self-start border-brand-subtle-border bg-surface-card",
      );
  }
}

export const THREAD_BUBBLE_HEAD_CLASSES =
  "flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold text-text-primary";

/** The written mark of a role (RG7): text and a shape, the colour only reinforces. */
export const THREAD_ROLE_MARK_CLASSES =
  "inline-flex items-center gap-1 rounded-pill border-(length:--border-width-thin) border-brand-subtle-border bg-brand-subtle-bg px-2 text-xs font-bold text-text-primary";

/** The text of a message: its line breaks kept, a long word broken, never a link (RG41). */
export const THREAD_BODY_CLASSES =
  "whitespace-pre-wrap break-words text-md text-text-primary";

export const THREAD_BUBBLE_FOOT_CLASSES =
  "flex items-center gap-2 text-xs text-text-tertiary";

/** The sentence under an empty space. */
export const THREAD_EMPTY_CLASSES = "px-2 text-sm text-text-secondary";

/** The sheet of the other party, opened under the header. */
export const THREAD_SHEET_CLASSES =
  "flex flex-col gap-2 max-lg:min-h-0 max-lg:overflow-y-auto rounded-md border-(length:--border-width-thin) border-border-default bg-surface-card px-4 py-3 text-sm";

export const THREAD_SHEET_LINES_CLASSES =
  "flex flex-col gap-1 text-text-secondary";

/** A decorative icon of the thread, 16 px. */
export const THREAD_ICON_CLASSES = "size-(--size-icon-sm) shrink-0";

// ---------------------------------------------------------------- the writing zone (line 07)

/** The writing zone: audience, field, counter and button. */
export const THREAD_COMPOSER_CLASSES =
  "group flex flex-col gap-2 max-lg:shrink-0 max-lg:gap-1";

/** The sentence that names who reads, over the field, always visible (20 §7.2, RG121). */
export const THREAD_AUDIENCE_CLASSES =
  "flex items-start gap-2 text-sm text-text-primary max-lg:text-xs";

/** The field of a space: the aparté has its 2 px frame in `color-chat-private-border` (20 §7.8), the common one a thin one. */
export function threadFieldClasses(space: "common" | "private"): string {
  return cn(
    "min-h-(--size-textarea) w-full resize-y rounded-md bg-surface-page px-4 py-3 text-md text-text-primary",
    // below lg: two lines that grow with the text to a ceiling, then scroll (L4F UX-fix B1)
    "max-lg:field-sizing-content max-lg:min-h-(--size-thread-field-min) max-lg:max-h-(--size-thread-field-max) max-lg:resize-none max-lg:overflow-y-auto max-lg:px-3 max-lg:py-2",
    "disabled:bg-surface-raised disabled:text-text-secondary",
    space === "private"
      ? "border-(length:--border-width-thick) border-chat-private-border"
      : "border-(length:--border-width-thin) border-border-strong",
  );
}

/** Under the field: the counter at the start, the button at the end. */
export const THREAD_COMPOSER_FOOT_CLASSES =
  "flex flex-wrap items-center justify-end gap-3";

export const THREAD_COUNTER_CLASSES = "text-xs text-text-secondary";

/**
 * The counter keeps the start of the line. Below lg it is shown only from 80 % of the limit (`due`) or while the
 * field has the focus: out of sight it is still read, tied to the field by `aria-describedby`.
 */
export function threadCounterClasses(due: boolean): string {
  return cn(
    THREAD_COUNTER_CLASSES,
    "mr-auto",
    !due && "max-lg:hidden max-lg:group-focus-within:block",
  );
}

/** The state that replaced the writing zone: announced, focusable by the code, and the draft it keeps, read only. */
export const THREAD_ENCART_CLASSES =
  "flex flex-col gap-2 rounded-md max-lg:shrink-0";

export const THREAD_ENCART_DRAFT_CLASSES =
  "flex flex-col gap-1 text-sm text-text-secondary";

export const THREAD_ENCART_DRAFT_FIELD_CLASSES =
  "max-h-(--size-thread-field-max) min-h-(--size-thread-field-min) w-full resize-none rounded-md border-(length:--border-width-thin) border-border-default bg-surface-raised px-3 py-2 text-md text-text-secondary field-sizing-content";

/** The failure under the field: the notice and its retry. */
export const THREAD_FAILED_CLASSES = "flex flex-col items-start gap-2";

/** The word « brouillon » of a tab that holds one, with its icon: never colour alone. */
export const THREAD_DRAFT_MARK_CLASSES =
  "inline-flex items-center gap-1 text-xs font-bold text-text-secondary";

/**
 * The warning before sending (12 RG43; 17 §4.7): the warning tone of the notices (never the error fill, nothing is
 * refused), its title, the draft with its passages, and the two choices. Tokens only.
 */
export const THREAD_WARNING_CLASSES =
  "flex flex-col gap-3 rounded-md border-(length:--border-width-thin) border-feedback-warning-border bg-feedback-warning-bg px-4 py-3 text-sm text-text-primary";

export const THREAD_WARNING_TITLE_CLASSES =
  "flex items-center gap-2 text-md font-semibold text-feedback-warning-text";

export const THREAD_WARNING_ACTIONS_CLASSES =
  "flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end";

/** The draft read back with its passages marked: the frame of the field, a box that scrolls when the text is long. */
export const THREAD_HIGHLIGHT_FIELD_CLASSES =
  "max-h-(--size-thread-field-max) min-h-(--size-thread-field-min) w-full overflow-y-auto whitespace-pre-wrap break-words rounded-md border-(length:--border-width-thin) border-border-default bg-surface-raised px-3 py-2 text-md text-text-primary";

/** A passage: a fill and an underline, so that the colour is never the only mark. */
export const THREAD_PASSAGE_CLASSES =
  "rounded-md bg-feedback-warning-border px-1 text-text-primary underline decoration-2 underline-offset-2";

/** The line of actions on a bubble (« Signaler »). */
export const THREAD_BUBBLE_ACTIONS_CLASSES = "ml-auto flex items-center gap-2";

/** The safety block of the sheet of the other party: report and block, and what was already reported. */
export const THREAD_SAFETY_CLASSES =
  "flex flex-col gap-2 border-t-(length:--border-width-thin) border-border-default pt-3";

export const THREAD_SAFETY_ACTIONS_CLASSES =
  "flex flex-wrap items-center gap-3";

/** The body of a dialog of safety: the consequence told before the choice, then the choice. */
export const THREAD_SAFETY_BODY_CLASSES =
  "flex flex-col gap-3 text-sm text-text-secondary";

// ---------------------------------------------------------------- the documents (L4I line 05; 17 §4.8)

/** The document chosen, over the field: its preview, its label, what it came to and the gestures of the moment. */
export const THREAD_DOCUMENT_DRAFT_CLASSES =
  "flex flex-col gap-2 rounded-md border-(length:--border-width-thin) border-border-default bg-surface-raised px-3 py-2 text-sm text-text-primary";

export const THREAD_DOCUMENT_ROW_CLASSES = "flex items-center gap-3";

/** The thumbnail of the image chosen: a square, the image contained, never stretched. */
export const THREAD_DOCUMENT_THUMB_CLASSES =
  "size-(--size-thumb) shrink-0 rounded-md border-(length:--border-width-thin) border-border-default bg-surface-page object-contain";

export const THREAD_DOCUMENT_ACTIONS_CLASSES =
  "flex flex-wrap items-center gap-3";

/** The progress of an upload: a track and its fill, the percentage written beside it (never the bar alone). */
export const THREAD_DOCUMENT_TRACK_CLASSES =
  "h-2 w-full appearance-none overflow-hidden rounded-pill border-0 [&::-webkit-progress-bar]:bg-surface-page [&::-webkit-progress-value]:bg-action-primary-bg [&::-moz-progress-bar]:bg-action-primary-bg";

/** A document in the thread: a card of the line of the thread, full width, with its status under the title. */
export const THREAD_DOCUMENT_CARD_CLASSES =
  "flex flex-col gap-1 rounded-lg border-(length:--border-width-thin) border-border-default bg-surface-card px-4 py-3 text-sm text-text-primary";

export const THREAD_DOCUMENT_STATUS_CLASSES =
  "flex items-start gap-2 text-text-secondary";

/** A refused document: the status keeps its words, the icon and the tone of a warning only reinforce them. */
export const THREAD_DOCUMENT_REFUSED_CLASSES =
  "flex items-start gap-2 text-feedback-warning-text";

/** The menu to add a document and the image in large: the body of their dialogs. */
export const THREAD_DOCUMENT_DIALOG_CLASSES =
  "flex flex-col gap-3 text-sm text-text-secondary";

export const THREAD_DOCUMENT_LARGE_CLASSES =
  "max-h-(--size-overlay-max) w-full rounded-md border-(length:--border-width-thin) border-border-default bg-surface-page object-contain";

/** The documents of the panel of context (RG66): a plain list, a card per line. */
export const THREAD_DOCUMENT_LIST_CLASSES = "flex flex-col gap-2";
