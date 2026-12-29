// Classes of the recap card and of the dialog that proposes it (docs/mvp/12 RG156 to RG161; 20 §7, §11, KEO Emerald; L4J-10):
// tokens only; an agreement is written and marked with an icon, the colour only reinforces (P7).
import { cn } from "@/components/ui/class-names";

/** The zone above the messages of « À trois »: the recap in force first; below lg it never takes more than a third of the screen. */
export const RECAP_SECTION_CLASSES =
  "flex flex-col gap-2 max-lg:max-h-(--size-thread-recap-max) max-lg:shrink-0 max-lg:overflow-y-auto";

/** One card: the recap, its fields, its parties. */
export const RECAP_CARD_CLASSES =
  "flex flex-col gap-3 rounded-md border-(length:--border-width-thin) border-border-default bg-surface-card px-4 py-3 text-sm text-text-primary max-lg:gap-2 max-lg:px-3 max-lg:py-2";

/** A card replaced: the same card, calmer. */
export const RECAP_CARD_REPLACED_CLASSES =
  "bg-surface-raised text-text-secondary";

export const RECAP_HEAD_CLASSES = "flex flex-wrap items-center gap-x-2 gap-y-1";

export const RECAP_TITLE_CLASSES =
  "flex items-center gap-2 font-display text-base font-bold text-text-primary";

export const RECAP_FIELDS_CLASSES = "flex flex-col gap-2";

export const RECAP_VALUE_CLASSES = "whitespace-pre-line break-words";

/** The two parties and what each one said, side by side on a wide screen, stacked on a phone. */
export const RECAP_PARTIES_CLASSES = "flex flex-wrap gap-x-6 gap-y-1";

export const RECAP_PARTY_CLASSES =
  "flex flex-wrap items-center gap-x-2 gap-y-0";

export const RECAP_NOTICE_CLASSES = "text-xs text-text-secondary";

export const RECAP_ICON_CLASSES = "size-(--size-icon-sm) shrink-0";

/** The fields of the dialog: a label, the field, its counter and its message, one under the other. */
export const RECAP_FORM_CLASSES = "flex flex-col gap-4 text-sm";

export const RECAP_FIELD_CLASSES = "flex flex-col gap-1";

export const RECAP_LABEL_CLASSES = "font-semibold text-text-primary";

export const RECAP_HINT_CLASSES = "text-xs text-text-secondary";

export function recapCounterClasses(over: boolean): string {
  return cn(
    "text-xs",
    over ? "font-semibold text-feedback-error-text" : "text-text-secondary",
  );
}
