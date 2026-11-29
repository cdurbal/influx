import { cn } from "@/components/ui/class-names";
import { EyeIcon } from "@/components/ui/icons";
import { passThroughOf, type PassThroughProps } from "./pass-through";
import {
  TIMELINE_EMPTY_CLASSES,
  TIMELINE_READS_CLASSES,
  TIMELINE_READS_ICON_CLASSES,
  TIMELINE_READS_SUMMARY_CLASSES,
  timelineClasses,
  type TimelineVariant,
} from "./timeline-classes";

type TimelineItem = {
  /** The time as the screen writes it, already formatted in the language of the interface: « 09 h 41 ». */
  time: string;
  /** Who acted, already translated: « Camille D. », « La marque ». */
  actor?: string;
  /** What happened, in a sentence, already translated. */
  text: string;
};

export type TimelineProps = {
  /** The events, one group a day, the most recent first as the screen orders them; `day` already written. */
  groups: { day?: string; items: TimelineItem[] }[];
  /** The reads of the record, folded under the events: the summary, then one line each. */
  reads?: { summary: string; items: TimelineItem[] };
  /** What the timeline says when it holds nothing, already translated. */
  emptyLabel?: string;
  variant?: TimelineVariant;
  className?: string;
};

/**
 * The history of a record (C53): date · sentence, grouped by day, the reads folded so that they never drown the
 * acts. It words nothing and counts nothing: every line arrives written by the screen. Without an event nor a read
 * it says its empty words, or draws nothing.
 */
export function Timeline({
  groups,
  reads,
  emptyLabel,
  variant = "bo",
  className,
  ...rest
}: TimelineProps & PassThroughProps) {
  const classes = timelineClasses(variant);
  const filled = groups.filter((group) => group.items.length > 0);
  const lines = (items: TimelineItem[], listClasses: string) => (
    <ul className={listClasses}>
      {items.map((item, index) => (
        <li key={`${index}:${item.time}`} className={classes.line}>
          <span className={classes.time}>{item.time}</span>
          <span>
            {item.actor === undefined ? null : (
              <span className={classes.actor}>{item.actor} </span>
            )}
            {item.text}
          </span>
        </li>
      ))}
    </ul>
  );
  if (
    filled.length === 0 &&
    (reads === undefined || reads.items.length === 0)
  ) {
    return emptyLabel === undefined ? null : (
      <p
        {...passThroughOf(rest)}
        data-timeline=""
        className={cn(TIMELINE_EMPTY_CLASSES, className)}
      >
        {emptyLabel}
      </p>
    );
  }
  return (
    <div
      {...passThroughOf(rest)}
      data-timeline=""
      className={cn(classes.root, className)}
    >
      {filled.map((group, index) => (
        <div key={`${index}:${group.day ?? ""}`} className={classes.day}>
          {group.day === undefined ? null : (
            <p className={classes.dayLabel}>{group.day}</p>
          )}
          {lines(group.items, classes.lines)}
        </div>
      ))}
      {reads === undefined || reads.items.length === 0 ? null : (
        <details data-timeline-reads="" className={TIMELINE_READS_CLASSES}>
          <summary className={TIMELINE_READS_SUMMARY_CLASSES}>
            <EyeIcon
              aria-hidden="true"
              className={TIMELINE_READS_ICON_CLASSES}
            />
            <span>{reads.summary}</span>
          </summary>
          {lines(reads.items, classes.readLines)}
        </details>
      )}
    </div>
  );
}
