// Classes of the layout of the entry pages (C50, docs/mvp/22-refonte-ux-ui/02b C50, E11a §2; RUE-B §1 E11-Q9): a
// page of its own, with no navigation, one column of 28 rem (36 for a wide screen) centred under the brand and the
// language, and the card of the form from 640 px (RU-03), none under it. Tokens only (`container-form`,
// `container-form-wide`, `inset-card`, `breakpoint-form`); no glow, the ground is `surface-page`. The widths are the
// keys of their object, not quoted strings (TK7.2).
import { cn } from "@/components/ui/class-names";
import { buttonClasses } from "./button-classes";

/** The page: the window's height at least, the ground of the page. */
export const AUTH_LAYOUT_CLASSES = "flex min-h-dvh flex-col bg-surface-page";

/** The head: the brand to the left, the language to the right, no rule under it. */
export const AUTH_HEADER_CLASSES =
  "flex items-center justify-between gap-4 px-page-gutter py-4";

/** The brand: the name of the product, 44 px to touch, never underlined. */
export const AUTH_BRAND_CLASSES = cn(
  "inline-flex min-h-(--size-touch-target) items-center",
  "font-display text-md font-bold text-text-primary",
);

/** The language: the secondary pill of the shell (E01.0-S05), a link since it changes the address. */
export const AUTH_LANGUAGE_CLASSES = buttonClasses("secondary", "md");

/** The main: the column centred, below the head. */
export const AUTH_MAIN_CLASSES =
  "flex flex-1 justify-center px-page-gutter pt-6 pb-section-header";

const AUTH_WIDTH_CLASSES = {
  form: "max-w-(--container-form)",
  wide: "max-w-(--container-form-wide)",
};

export type AuthLayoutWidth = keyof typeof AUTH_WIDTH_CLASSES;

/** The column of a width: the notice, the card (or the bare content), and what comes under it, 24 px apart. */
export function authColumnClasses(width: AuthLayoutWidth): string {
  return cn("flex w-full flex-col gap-5", AUTH_WIDTH_CLASSES[width]);
}

/**
 * The content of a screen: a card from 640 px, a hairline and a surface (`border-default`, `surface-card`,
 * 16 px corners, 32 px of padding from 1 024, 24 below); under 640 px, neither hairline, nor surface, nor padding.
 */
export const AUTH_CARD_CLASSES = cn(
  "flex flex-col gap-5",
  "form:rounded-card form:border-(length:--border-width-thin) form:border-border-default",
  "form:bg-surface-card form:p-inset-card",
);

/** The content of a screen without a card (the choice of door, the loading line). */
export const AUTH_BARE_CLASSES = "flex flex-col gap-5";
