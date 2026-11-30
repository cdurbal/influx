// Backoffice twin of the member module (G8b, archives/jalons/ruc/modele-archi.md §2; 22-refonte-ux-ui/02a
// C10, "BO"): 28 px, 0 × 16, 14 px, no transform, no glow (D75 RK-4, TK1.4); `sm` is 36 px; the text
// button 28 px, 0 × 8. 28 px is above the 24 px of WCAG 2.5.8: no touch zone. `lg` and `bar` have no
// figure of the backoffice and keep the measures of the members. The variants and the sizes are the
// keys of their objects, not quoted strings (TK7.2).
import { cn } from "@/components/ui/class-names";

export const BUTTON_BASE_CLASSES = cn(
  "inline-flex items-center gap-2 text-sm font-display leading-snug",
  "transition-lift",
  "aria-disabled:cursor-not-allowed aria-disabled:bg-action-disabled-bg aria-disabled:text-text-disabled",
);

/** A button centres its label; a link with the look of a text button does not (L2AU-3). */
const BUTTON_CENTRED_CLASSES = "justify-center text-center";

export const BUTTON_VARIANT_CLASSES = {
  primary: cn(
    "rounded-pill bg-action-primary-bg font-action text-text-on-action",
    "hover:bg-action-primary-bg-hover active:bg-action-primary-bg-active",
  ),
  secondary: cn(
    "rounded-pill border-(length:--border-width-thin) bg-action-secondary-bg",
    "font-action-secondary text-text-primary",
    "hover:bg-action-secondary-bg-hover active:bg-action-secondary-bg-active",
    "aria-disabled:border-transparent",
  ),
  danger: cn(
    "rounded-pill bg-action-danger-bg font-action text-text-on-danger",
    "hover:bg-action-danger-bg-hover active:bg-action-danger-bg-active",
  ),
  text: cn(
    "min-h-(--size-bo-control) rounded-md bg-transparent px-2 font-action-secondary text-text-primary",
    "hover:bg-action-secondary-bg-hover aria-disabled:bg-transparent",
  ),
};

export type ButtonVariant = keyof typeof BUTTON_VARIANT_CLASSES;

/**
 * The contour of the secondary button: `border-strong` at rest, a lighter one on hover; once added
 * (R04 line 16) it is calmed to `border-default` at rest, the hover unchanged.
 */
const SECONDARY_BORDER_CLASSES =
  "border-action-secondary-border hover:border-action-secondary-border-hover";
const SECONDARY_ADDED_BORDER_CLASSES =
  "border-border-default hover:border-action-secondary-border-hover";

/**
 * The height and the padding of each size (02a C10, "BO"): `md` is the 28 px of a control of the
 * backoffice and `sm` 36 px (`size-tag`, the replay of E21), 0 × 16 both.
 */
export const BUTTON_SIZE_CLASSES = {
  sm: "min-h-(--size-tag) px-4 py-0",
  bar: "min-h-(--size-pill) px-inset-button-x py-0",
  md: "min-h-(--size-bo-control) px-4 py-0",
  lg: "min-h-(--size-button-lg) px-inset-button-x py-inset-button-y",
};

export type ButtonSize = keyof typeof BUTTON_SIZE_CLASSES;

/** The classes of a button or of a link that looks like one; the text button has a size of its own. */
export function buttonClasses(
  variant: ButtonVariant,
  size: ButtonSize = "md",
  added = false,
): string {
  return cn(
    BUTTON_BASE_CLASSES,
    BUTTON_CENTRED_CLASSES,
    BUTTON_VARIANT_CLASSES[variant],
    variant === "secondary" &&
      (added ? SECONDARY_ADDED_BORDER_CLASSES : SECONDARY_BORDER_CLASSES),
    variant !== "text" && BUTTON_SIZE_CLASSES[size],
  );
}

/**
 * A link with the look of a text button (20 §11.8, L2AU-3): underlined, so that it is never told
 * by its weight alone (WCAG 1.4.1), its text aligned to the left; the weight of 600 is kept (TK1.3).
 */
export function memberTextLinkClasses(): string {
  return cn(
    BUTTON_BASE_CLASSES,
    BUTTON_VARIANT_CLASSES.text,
    "justify-start text-left underline",
  );
}

/** The two layers of a label that changes while the button is busy: one cell, the wider sets the width. */
export const BUTTON_LABEL_STACK_CLASSES = "grid";
export const BUTTON_LABEL_LAYER_CLASSES = "col-start-1 row-start-1";

/** The icon of the added state: a fade, instant under reduced motion (R04 line 16). */
export const BUTTON_ADDED_ICON_CLASSES =
  "size-(--size-icon-sm) shrink-0 animate-fade-in";

export const BUTTON_ICON_CLASSES = "inline-flex shrink-0";
