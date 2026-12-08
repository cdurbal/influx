import { cn } from "@/components/ui/class-names";
import { passThroughOf, type PassThroughProps } from "./pass-through";
import {
  TIMELINE_EMPTY_CLASSES,
  timelineClasses,
  type TimelineVariant,
} from "./timeline-classes";

type TimelineItem = {
  /** The time as the screen writes it, already formatted in the language of the interface: « 09 h 41 ». */
  time: string;
  /** The instant of the event (ISO 8601): the `datetime` of its `time`. */
  at?: string;
  /** What happened, in a sentence, already translated. */
  text: string;
};

export type TimelineProps = {
  /** The events, one group a day, the most recent first as the screen orders them; `day` already written. */
  groups: { day?: string; items: TimelineItem[] }[];
  /** What the timeline says when it holds nothing, already translated. */
  emptyLabel?: string;
  variant?: TimelineVariant;
  className?: string;
};

/**
 * The history of a record (C53, the members' `brand` variant): grouped by day, a time and a sentence a line. It words
 * nothing and counts nothing: every line arrives written by the screen, none says who acted (RU-37). Without an
 * event it says its empty words, or draws nothing.
 */
export function Timeline({
  groups,
  emptyLabel,
  variant = "brand",
  className,
  ...rest
}: TimelineProps & PassThroughProps) {
  const classes = timelineClasses(variant);
  const filled = groups.filter((group) => group.items.length > 0);
  if (filled.length === 0) {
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
          <ul className={classes.lines}>
            {group.items.map((item, position) => (
              <li key={`${position}:${item.time}`} className={classes.line}>
                <time dateTime={item.at} className={classes.time}>
                  {item.time}
                </time>
                <span>{item.text}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
