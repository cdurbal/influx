// Classes of the edit in place (C55; docs/mvp/22-refonte-ux-ui/02b C55, 02c, jalons/ruh B §4): a reading with a pencil of 36 px
// (its touch zone of 44 px), an editor of one field with « Enregistrer » and « Annuler ». A value saved flashes once
// over 320 ms (instant under reduced motion). Token classes only (CA22).
import { cn } from "@/components/ui/class-names";
import { TOUCH_ZONE_CLASSES } from "./touch-zone-classes";

/** The reading: what is read, then the pencil, on one line that wraps. */
export const INLINE_EDIT_READING_CLASSES =
  "inline-flex min-w-0 flex-wrap items-center gap-1 rounded-md";

/** A value just saved: its ground flashes once. */
export const INLINE_EDIT_FLASH_CLASSES = "animate-flash";

/** The pencil: a round button of 36 px, whose zone reaches 44 px; the ring stays on the drawn button. */
export const INLINE_EDIT_PENCIL_CLASSES = cn(
  TOUCH_ZONE_CLASSES,
  "inline-flex size-(--size-tag) shrink-0 items-center justify-center rounded-round text-text-secondary",
  "transition-colors duration-(--duration-fast) ease-(--ease-standard)",
  "hover:bg-surface-hover hover:text-text-primary",
  "focus-visible:outline-solid focus-visible:outline-(length:--focus-ring-width) focus-visible:outline-focus-ring",
  "focus-visible:outline-offset-(--focus-ring-offset)",
);

export const INLINE_EDIT_PENCIL_ICON_CLASSES = "size-(--size-icon-sm)";

/** The editor: the field (28 rem at most), then its two actions, then its message under them. */
export const INLINE_EDIT_FORM_CLASSES = "flex flex-wrap items-center gap-2";

export const INLINE_EDIT_CONTROL_CLASSES =
  "w-full max-w-(--container-field-xl) min-w-0 flex-1";

export const INLINE_EDIT_MESSAGE_CLASSES = "basis-full";
