// Classes of the timeline (C53; docs/mvp/22-refonte-ux-ui/02b C53; archives/jalons/ruc/modele-archi.md §3): grouped by day,
// each day under its overline, then one line per event, the time in a column of 7.5 rem (`--grid-bo-timeline`) and
// the sentence beside it; the reads of the record folded under the events. The variants are the bare keys of their
// object (TK7.2): `bo` alone in RUC, the member's `brand` (8 rem, stacked below 640 px) comes with its own token and
// its catalogue entry (RUG-07). Tokens only.

const TIMELINE_VARIANTS = {
  bo: {
    root: "flex flex-col gap-3",
    day: "flex flex-col gap-2",
    dayLabel:
      "font-display text-xs font-bold uppercase tracking-overline text-text-tertiary",
    lines: "flex flex-col gap-2 text-sm",
    // the reads take the small size of their fold
    readLines: "flex flex-col gap-2",
    line: "grid grid-cols-(--grid-bo-timeline) gap-3",
    time: "text-text-tertiary tabular-nums",
    actor: "font-semibold",
  },
};

export type TimelineVariant = keyof typeof TIMELINE_VARIANTS;

/** The classes of the parts of one variant. */
export function timelineClasses(variant: TimelineVariant) {
  return TIMELINE_VARIANTS[variant];
}

/** The reads of the record, folded: small and tertiary, a summary that the keyboard reaches (28 px high). */
export const TIMELINE_READS_CLASSES =
  "flex flex-col gap-2 text-xs text-text-tertiary";

export const TIMELINE_READS_SUMMARY_CLASSES =
  "inline-flex min-h-(--size-bo-control) cursor-pointer items-center gap-1 self-start rounded-sm";

export const TIMELINE_READS_ICON_CLASSES = "size-(--size-icon-sm) shrink-0";

export const TIMELINE_EMPTY_CLASSES = "text-sm text-text-secondary";
