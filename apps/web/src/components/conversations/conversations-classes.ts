// Classes of « Conversations » (archives/jalons/l4f line 05; docs/mvp/17 §2.1; 20 §7, §11, KEO Emerald): tokens only.

/** The rows of the list, one under the other. */
export const CONVERSATIONS_LIST_CLASSES = "flex flex-col gap-3";

/** One conversation: its head, its spaces, its link. */
export const CONVERSATION_CARD_CLASSES = "flex flex-col gap-3";

/** The head of a row: the reference and its facts, the state, wrapping on a phone. */
export const CONVERSATION_HEAD_CLASSES =
  "flex flex-wrap items-start justify-between gap-x-3 gap-y-2";

/** The reference and the lines under it, one above the other. */
export const CONVERSATION_SUBJECT_CLASSES = "flex min-w-0 flex-col gap-1";

/** The facts of a row: the other party, the campaign, the last activity. */
export const CONVERSATION_META_CLASSES = "text-sm text-text-secondary";

/** The two spaces and their unread numbers, side by side, wrapping on a phone. */
export const CONVERSATION_SPACES_CLASSES = "flex flex-wrap gap-x-6 gap-y-1";

/** One space: its name and its number of unread messages, in words and digits (never a colour alone). */
export const CONVERSATION_SPACE_CLASSES =
  "flex items-baseline gap-2 text-sm text-text-primary";

/** The number of a space that holds unread messages: heavier, the same colour. */
export const CONVERSATION_UNREAD_CLASSES = "font-display font-bold";

/** The gesture of a row. */
export const CONVERSATION_ACTIONS_CLASSES =
  "flex flex-wrap items-center gap-x-4 gap-y-2";

/** The note under the list (the page holds the most recent conversations only). */
export const CONVERSATIONS_NOTE_CLASSES = "text-sm text-text-secondary";
