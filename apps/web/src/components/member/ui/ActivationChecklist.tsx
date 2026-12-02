import { useId, type ReactNode } from "react";
import {
  CircleCheckIcon,
  CircleIcon,
  HourglassIcon,
  LockIcon,
} from "@/components/ui/icons";
import { Card } from "./Card";
import {
  CHECKLIST_ACTION_CLASSES,
  CHECKLIST_BAR_CLASSES,
  CHECKLIST_BAR_FILL_CLASSES,
  CHECKLIST_BAR_ROW_CLASSES,
  CHECKLIST_BODY_CLASSES,
  CHECKLIST_DETAIL_CLASSES,
  CHECKLIST_FIGURE_CLASSES,
  CHECKLIST_HEAD_CLASSES,
  CHECKLIST_LIST_CLASSES,
  CHECKLIST_PROGRESS_CLASSES,
  CHECKLIST_TITLE_CLASSES,
  checklistIconClasses,
  checklistLabelClasses,
  checklistRowClasses,
  type ChecklistState,
} from "./activation-checklist-classes";
import { passThroughOf, type PassThroughProps } from "./pass-through";

const STATE_ICONS = {
  todo: CircleIcon,
  done: CircleCheckIcon,
  waiting: HourglassIcon,
  locked: LockIcon,
};

export type ActivationChecklistItem = {
  /** Stable key of the row. */
  id: string;
  /** `todo` to do, `done` finished (« Fait »), `waiting` for someone else, `locked` until a condition the text states. */
  state: ChecklistState;
  title: string;
  /** What the row says under its title; a finished row without one says the word of its state. */
  detail?: ReactNode;
  /** The row's one action (a button, a link of action): at the end of the row, under the text on a phone. */
  action?: ReactNode;
};

export type ActivationChecklistProps = {
  /** The title of the card (« Get started »). */
  title: string;
  /** How many rows are finished, and how many there are: the bar and the count follow them. */
  done: number;
  total: number;
  /** The count written, already translated (« 1 of 5 »): it contains the figure of `done`, which is set in the display font. */
  progress: string;
  /** The word of each state, already translated: read before an open row, shown for a finished one. */
  stateLabels: Readonly<Record<ChecklistState, string>>;
  items: readonly ActivationChecklistItem[];
  className?: string;
};

/** The count written with the first occurrence of the figure in the display font (« **1** sur 5 »). */
function emphasised(progress: string, done: number): ReactNode {
  const figure = String(done);
  const at = progress.indexOf(figure);
  if (at < 0) {
    return progress;
  }
  return (
    <>
      {progress.slice(0, at)}
      <b className={CHECKLIST_FIGURE_CLASSES}>{figure}</b>
      {progress.slice(at + figure.length)}
    </>
  );
}

/**
 * C43, the card of the first steps of a space: a title, the count written « n of N » with a bar that only
 * illustrates it (`aria-hidden`: the figure is the information), then rows in four states. The state of a row is
 * never the icon or the colour alone: a finished row says « Done », the others carry their word off screen, and a
 * locked row states its condition in its text. The card is a `section` named by its title; its rows are an ordered
 * list. A card whose steps are all done is not drawn by its caller (02c).
 */
export function ActivationChecklist({
  title,
  done,
  total,
  progress,
  stateLabels,
  items,
  className,
  ...rest
}: ActivationChecklistProps & PassThroughProps) {
  const headingId = useId();
  const share = total <= 0 ? 0 : Math.min(100, (done / total) * 100);
  return (
    <Card
      {...passThroughOf(rest)}
      as="section"
      aria-labelledby={headingId}
      className={className}
    >
      <div className={CHECKLIST_HEAD_CLASSES}>
        <div className={CHECKLIST_BAR_ROW_CLASSES}>
          <h2 id={headingId} className={CHECKLIST_TITLE_CLASSES}>
            {title}
          </h2>
          <span className={CHECKLIST_PROGRESS_CLASSES}>
            {emphasised(progress, done)}
          </span>
        </div>
        <svg
          aria-hidden="true"
          focusable="false"
          className={CHECKLIST_BAR_CLASSES}
        >
          <rect
            width={`${share}%`}
            height="100%"
            className={CHECKLIST_BAR_FILL_CLASSES}
          />
        </svg>
      </div>
      <ol className={CHECKLIST_LIST_CLASSES}>
        {items.map((item) => {
          const Icon = STATE_ICONS[item.state];
          const detail =
            item.detail ?? (item.state === "done" ? stateLabels.done : null);
          return (
            <li
              key={item.id}
              data-state={item.state}
              className={checklistRowClasses(item.action !== undefined)}
            >
              <Icon
                aria-hidden="true"
                className={checklistIconClasses(item.state)}
              />
              <div className={CHECKLIST_BODY_CLASSES}>
                {item.state === "done" ? null : (
                  <span className="sr-only">{stateLabels[item.state]}</span>
                )}
                <span className={checklistLabelClasses(item.state)}>
                  {item.title}
                </span>
                {detail === null ? null : (
                  <span className={CHECKLIST_DETAIL_CLASSES}>{detail}</span>
                )}
              </div>
              {item.action === undefined ? null : (
                <div className={CHECKLIST_ACTION_CLASSES}>{item.action}</div>
              )}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
