// Classes of the check lists of the connected spaces (docs/mvp/22-refonte-ux-ui/02b C65; E20b §3, E20.4-S08): lines of
// 14 px in secondary text, each with a 16 px sign of its tone before it, 8 px apart; the columns side by side from
// 640 px, stacked under it, 16 px apart. The sign is a shape that comes with the words of the line, so the colour is
// never alone (WCAG 1.4.1). The tones are the keys of their object, not quoted strings (TK7.2).
import { cn } from "@/components/ui/class-names";
import { CARD_TITLE } from "./heading-classes";

/** The columns: one under the other on a phone, two from 640 px (`form`, RU-03); a single column takes the whole width. */
export function checkListsClasses(columns: number): string {
  return cn("grid gap-4", columns > 1 && "form:grid-cols-2");
}

export const CHECK_LIST_COLUMN_CLASSES = "flex min-w-0 flex-col gap-2";

/** The title of a column: the card title, at 14 px (E20b E20.7-S02). */
export const CHECK_LIST_TITLE_CLASSES = cn(CARD_TITLE, "text-sm");

export const CHECK_LIST_CLASSES =
  "flex flex-col gap-2 text-sm text-text-secondary";

/** A line: the sign, then the text, which wraps beside it and never under it. */
export const CHECK_LIST_ITEM_CLASSES =
  "grid grid-cols-[var(--size-icon-sm)_minmax(0,1fr)] gap-2 text-sm text-text-secondary";

/** A line without a sign (the lists of the deletion, E20.7-S02: « sans puce »): the text alone, at the line's start. */
export const CHECK_LIST_PLAIN_ITEM_CLASSES = "text-sm text-text-secondary";

const TONE_ICON_CLASSES = {
  yes: "text-feedback-success-icon",
  no: "text-feedback-error-icon",
  show: "text-text-secondary",
  hide: "text-text-tertiary",
  plain: "",
};

/** `plain` draws no sign: its column says what it holds by its title, and no colour carries anything there. */
export type CheckListTone = keyof typeof TONE_ICON_CLASSES;

/** The sign of a line, 16 px, set against the first line of the text (a line of text of 14 px is 20 px high; the mockup sets it 3 px down, 1 px short of the scale). */
export function checkListIconClasses(tone: CheckListTone): string {
  return cn("mt-1 size-(--size-icon-sm) shrink-0", TONE_ICON_CLASSES[tone]);
}
