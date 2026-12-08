// Classes of the history of a record as a member reads it (C53, variant `brand`; docs/mvp/22-refonte-ux-ui/02b C53,
// jalons/rug/modele-archi.md §5, modele-ux.md §5): each day under its overline, then one line per event, the time
// tertiary in a column of 8 rem (`--grid-timeline`) beside the sentence from 640 px, the time above the sentence
// below it. Tokens only; the variants are the bare keys of their object (TK7.2). The backoffice has its own copy
// (`bo`, 7.5 rem, actors and reads), none of it here: a member never reads who acted (RU-37).

const TIMELINE_VARIANTS = {
  brand: {
    root: "flex flex-col gap-3",
    day: "flex flex-col gap-2",
    dayLabel:
      "font-display text-xs font-bold uppercase tracking-overline text-text-tertiary",
    lines: "flex flex-col gap-2 text-sm",
    line: "flex flex-col gap-0 form:grid form:grid-cols-(--grid-timeline) form:gap-3",
    time: "text-text-tertiary tabular-nums",
  },
};

export type TimelineVariant = keyof typeof TIMELINE_VARIANTS;

/** The classes of the parts of one variant. */
export function timelineClasses(variant: TimelineVariant) {
  return TIMELINE_VARIANTS[variant];
}

/** What the timeline says when it holds nothing. */
export const TIMELINE_EMPTY_CLASSES = "text-sm text-text-secondary";
