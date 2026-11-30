// Backoffice twin of the member module (G8b, archives/jalons/ruc/modele-archi.md §2): the target of the
// backoffice is 24 px at least (02a §0, WCAG 2.5.8), not the 44 px of the members. A control drawn
// smaller keeps its drawing, and a transparent `before` reaches 24 px (`spacing-5`) around it, so
// that the ring stays on the drawn element. The zone needs a positioned element: the build writes
// `relative` after `absolute` and `fixed`, so a control that is already placed takes the `AREA`
// classes, never the ones that bring `relative`.

/** Height only, on an element already positioned (`absolute`, `fixed`). */
export const TOUCH_ZONE_HEIGHT_AREA_CLASSES = [
  "before:absolute before:inset-x-0 before:top-1/2",
  "before:h-5 before:-translate-y-1/2",
].join(" ");

/** Both axes, on an element already positioned (`absolute`, `fixed`). */
export const TOUCH_ZONE_AREA_CLASSES = [
  "before:absolute before:left-1/2 before:top-1/2 before:size-full",
  "before:min-h-5 before:min-w-5",
  "before:-translate-x-1/2 before:-translate-y-1/2",
].join(" ");

/** Height only: a control whose width is already that of its label. */
export const TOUCH_ZONE_HEIGHT_CLASSES = `relative ${TOUCH_ZONE_HEIGHT_AREA_CLASSES}`;

/** Both axes: a link alone on its line, a small icon button. */
export const TOUCH_ZONE_CLASSES = `relative ${TOUCH_ZONE_AREA_CLASSES}`;
