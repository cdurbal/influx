// Classes of the thread (jalons/l4f line 06; docs/mvp/17 §4.7; 20 §7, §11, KEO Emerald): tokens only, the keys of the
// roles carry no colour of their own. The role of a bubble is written and marked (RG7); the private space adds a lock,
// a banner and the frame of its field, the colour only reinforces (20 §7.5, P7).
import { cn } from "@/components/ui/class-names";

/** The facts under the title: the opening, the parties, the commercial. */
export const THREAD_FACTS_CLASSES =
  "flex flex-col gap-1 text-sm text-text-secondary";

/** The banner of supervision or of the aparté, over its detail. */
export const THREAD_BANNER_CLASSES = "flex flex-col gap-3";

/** The detail a banner opens: a plain list under it. */
export const THREAD_DETAIL_CLASSES =
  "flex flex-col gap-2 rounded-md border-(length:--border-width-thin) border-border-default bg-surface-card px-4 py-3 text-sm text-text-secondary";

/** The line of the banner of the aparté: lock, sentence, who follows it. */
export const THREAD_PRIVATE_BANNER_CLASSES =
  "flex flex-col gap-1 rounded-md border-(length:--border-width-thin) border-chat-private-border bg-chat-private-surface px-4 py-3 text-sm text-text-primary";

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
    space === "private" && "bg-chat-private-surface px-3",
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
  "flex flex-col gap-2 rounded-md border-(length:--border-width-thin) border-border-default bg-surface-card px-4 py-3 text-sm";

export const THREAD_SHEET_LINES_CLASSES =
  "flex flex-col gap-1 text-text-secondary";

/** A decorative icon of the thread, 16 px. */
export const THREAD_ICON_CLASSES = "size-(--size-icon-sm) shrink-0";

// ---------------------------------------------------------------- the writing zone (line 07)

/** The writing zone: audience, field, counter and button. */
export const THREAD_COMPOSER_CLASSES = "flex flex-col gap-2";

/** The sentence that names who reads, over the field, always visible (20 §7.2, RG121). */
export const THREAD_AUDIENCE_CLASSES =
  "flex items-start gap-2 text-sm text-text-primary";

/** The field of a space: the aparté has its 2 px frame in `color-chat-private-border` (20 §7.8), the common one a thin one. */
export function threadFieldClasses(space: "common" | "private"): string {
  return cn(
    "min-h-(--size-textarea) w-full resize-y rounded-md bg-surface-page px-4 py-3 text-md text-text-primary",
    "disabled:bg-surface-raised disabled:text-text-secondary",
    space === "private"
      ? "border-(length:--border-width-thick) border-chat-private-border"
      : "border-(length:--border-width-thin) border-border-strong",
  );
}

/** Under the field: the counter at the start, the button at the end. */
export const THREAD_COMPOSER_FOOT_CLASSES =
  "flex flex-wrap items-center justify-between gap-3";

export const THREAD_COUNTER_CLASSES = "text-xs text-text-secondary";

/** The failure under the field: the notice and its retry. */
export const THREAD_FAILED_CLASSES = "flex flex-col items-start gap-2";

/** The word « brouillon » of a tab that holds one, with its icon: never colour alone. */
export const THREAD_DRAFT_MARK_CLASSES =
  "inline-flex items-center gap-1 text-xs font-bold text-text-secondary";
