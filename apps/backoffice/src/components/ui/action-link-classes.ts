// Backoffice twin of the member module (G8b, archives/jalons/ruc/modele-archi.md §2): the link of action
// (C11) reads at the 14 px of the workstation, dense or not; `go` is the 28 px of a control of the
// backoffice, and the touch zone is the 24 px of WCAG 2.5.8. The variants are the keys of their
// object, not quoted strings (TK7.2).
import { cn } from "@/components/ui/class-names";
import { TOUCH_ZONE_CLASSES } from "./touch-zone-classes";

const ACTION_LINK_BASE_CLASSES = cn(
  "group inline-flex items-center rounded-md font-action-secondary text-text-primary",
  "transition-lift",
  TOUCH_ZONE_CLASSES,
);

const ACTION_LINK_UNDERLINE_CLASSES =
  "underline underline-offset-(--offset-link)";

const ACTION_LINK_VARIANT_CLASSES = {
  inline: cn("gap-1 hover:text-text-brand", ACTION_LINK_UNDERLINE_CLASSES),
  go: "gap-1 min-h-(--size-bo-control) font-display hover:underline hover:underline-offset-(--offset-link)",
  save: cn("gap-2", ACTION_LINK_UNDERLINE_CLASSES),
};

export type ActionLinkVariant = keyof typeof ACTION_LINK_VARIANT_CLASSES;

/**
 * The classes of the link or button of action: 14 px dense or not, the density of the workstation.
 * Both parameters are the contract the component calls; `dense` still sizes the chevron below.
 */
export function actionLinkClasses(
  ...[variant]: [variant: ActionLinkVariant, dense: boolean]
): string {
  return cn(
    ACTION_LINK_BASE_CLASSES,
    ACTION_LINK_VARIANT_CLASSES[variant],
    "text-sm",
  );
}

/** The chevron of a `go`: 16 px when dense, 20 px otherwise, 2 px to the right on hover, motion allowed. */
export function actionLinkChevronClasses(dense: boolean): string {
  return cn(
    "shrink-0 transition-lift motion-safe:group-hover:translate-x-(--size-nudge)",
    dense ? "size-(--size-icon-sm)" : "size-(--size-icon-md)",
  );
}

/** The heart of a `save`: 16 px, filled while the toggle is pressed. */
export const ACTION_LINK_HEART_CLASSES =
  "size-(--size-icon-sm) shrink-0 group-aria-pressed:fill-current";
