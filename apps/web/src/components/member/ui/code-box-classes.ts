// Classes of the code box and the link box (C52; docs/mvp/22-refonte-ux-ui/02b C52, RUI-A §4): the value
// and its copy button on one line, the button wrapping first. A code sits on the raised ground, a link on
// the page with a strong contour. The transparent contour of a code is the one forced colours draw (AP1).
// The variants are the keys of their object, not quoted strings (TK7.2).
import { cn } from "@/components/ui/class-names";

export const CODE_BOX_ROOT_CLASSES = "flex flex-col gap-2";

const CODE_BOX_BASE_CLASSES =
  "flex flex-wrap items-center justify-between gap-3 rounded-md border-(length:--border-width-thin) p-4";

const CODE_BOX_VARIANT_CLASSES = {
  code: "border-transparent bg-surface-raised",
  link: "border-border-strong bg-surface-page",
};

export type CodeBoxVariant = keyof typeof CODE_BOX_VARIANT_CLASSES;

export function codeBoxClasses(variant: CodeBoxVariant): string {
  return cn(CODE_BOX_BASE_CLASSES, CODE_BOX_VARIANT_CLASSES[variant]);
}

/** The value: 20 px bold and spaced, breaking anywhere, selected whole at one click. */
export const CODE_BOX_VALUE_CLASSES =
  "min-w-0 select-all break-all font-display text-title-section font-bold tabular-nums tracking-code text-text-primary";

/** What is said under the box when the copy did not work. */
export const CODE_BOX_FAILURE_CLASSES = "text-sm text-text-secondary";
