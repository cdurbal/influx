// A dense table scrolls in its own region (17b §1.7), never the page. The region is named and focusable
// so a keyboard reaches what overflows (axe scrollable-region-focusable); its head stays in view.
import type { ReactNode } from "react";
import { cn } from "./auth-classes";
import { DENSE_TABLE_WRAP_CLASSES } from "./bo-classes";

export function DenseTableRegion({
  label,
  className,
  bare = false,
  children,
}: {
  label: string;
  className?: string;
  /** Without its frame, in a section of a decision (RUJ-06, E05c §8). */
  bare?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scrollable region must be keyboard-focusable (18 §12)
      tabIndex={0}
      className={cn(
        bare ? "w-full overflow-x-auto" : DENSE_TABLE_WRAP_CLASSES,
        className,
      )}
    >
      {children}
    </div>
  );
}
