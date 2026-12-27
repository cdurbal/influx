// Token-only classes of « Conversations » of an agent (docs/mvp/17b §3.4; 20 §7.4, §11; L4G-07): the three columns, the
// rows of the list, the three spaces of a thread, the bubbles, the context. Colours and spacings by tokens alone; a
// state is told in words, the colour only reinforces it (WCAG AA).
import { cn } from "./ui/class-names";

const RING_CLASSES = cn(
  "focus-visible:outline-solid focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-focus-ring",
  "focus-visible:outline-offset-(--focus-ring-offset)",
);

/** The list, then the rest, from `xl`. Below, one column at a time (D58). */
export const CONVERSATIONS_GRID_CLASSES = cn(
  "grid min-w-0 grid-cols-1 items-start gap-6",
  "xl:grid-cols-(--grid-bo-identified)",
);

/** The thread and its context. */
export const THREAD_GRID_CLASSES = cn(
  "grid min-w-0 grid-cols-1 items-start gap-6",
  "xl:grid-cols-(--grid-bo-panel)",
);

/** The list column; hidden below `xl` when a thread is open, so that the thread takes the whole width. */
export function listColumnClasses(threadOpen: boolean): string {
  return cn("flex min-w-0 flex-col gap-4", threadOpen && "max-xl:hidden");
}

/** The centre of the grid: the thread or the placeholder; hidden below `xl` while no thread is open. */
export function centreColumnClasses(threadOpen: boolean): string {
  return cn("flex min-w-0 flex-col gap-4", !threadOpen && "max-xl:hidden");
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
  "flex cursor-pointer items-center gap-2 text-sm text-text-primary";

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

export const THREAD_PARTIES_CLASSES = "text-sm text-text-secondary break-words";

export const BACK_LINK_CLASSES = cn(
  "inline-flex w-fit items-center gap-1 text-sm font-semibold text-text-brand xl:hidden",
  "rounded-sm",
  RING_CLASSES,
);

/** The panel of a space: a column that scrolls past a height, the private ones on their own ground (D112). */
export function panelClasses(
  channel: "common" | "advertiser_private" | "creator_private",
): string {
  return cn(
    "flex min-w-0 flex-col gap-3 rounded-md p-4",
    "border-(length:--border-width-thin)",
    channel === "common"
      ? "border-border-default bg-surface-card"
      : "border-chat-private-border bg-chat-private-surface",
  );
}

export const AUDIENCE_CLASSES = "text-sm text-text-secondary";

export const MESSAGES_CLASSES = cn(
  "flex max-h-(--size-bo-panel-max-h) min-h-0 flex-col gap-3 overflow-y-auto",
  RING_CLASSES,
);

export const DAY_CLASSES =
  "self-center text-xs font-semibold text-text-secondary";

export const SYSTEM_CLASSES =
  "self-center text-center text-xs text-text-secondary break-words";

/** A bubble: the reader's on the right, the others on the left; its author and role are written above its text. */
export function bubbleClasses(side: "self" | "other"): string {
  return cn(
    "flex w-fit max-w-4/5 min-w-0 flex-col gap-1 rounded-md p-3",
    "border-(length:--border-width-thin)",
    side === "self"
      ? "self-end border-brand-subtle-border bg-brand-subtle-bg"
      : "self-start border-border-default bg-surface-raised",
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
