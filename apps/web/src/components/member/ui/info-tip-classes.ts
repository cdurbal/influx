// Token-only classes of the info tip (InfoTip.tsx; jalons/ruh line R1, the founder's first recette: the detail of a
// short badge, its date and what INFLUXX found, goes into a tip, never into the line).
import { cn } from "@/components/ui/class-names";

/** The root: the place the tip hangs from. */
export const INFO_TIP_CLASSES = "relative inline-flex shrink-0 self-start";

/**
 * The trigger: what the tip is about, as it is drawn, with a hit area of a touch target around it (`size-touch-target`)
 * wider than what it draws; the help cursor says a detail is there.
 */
export const INFO_TIP_TRIGGER_CLASSES = cn(
  "relative inline-flex cursor-help items-center rounded-pill text-left",
  "before:absolute before:top-1/2 before:left-1/2 before:size-(--size-touch-target)",
  "before:-translate-x-1/2 before:-translate-y-1/2",
);

/** The tip under its trigger, never wider than the message of a layer badge, above the page. */
export const INFO_TIP_MESSAGE_CLASSES =
  "absolute top-full left-0 z-(--z-overlay) w-max max-w-(--size-layer-badge-message) pt-1";

export const INFO_TIP_TEXT_CLASSES = cn(
  "flex flex-col gap-1 rounded-md border-(length:--border-width-thin) border-border-strong bg-surface-raised",
  "px-3 py-2 text-sm font-regular text-text-primary shadow-md",
);
