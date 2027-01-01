import { useId } from "react";
import { cn } from "@/components/ui/class-names";
import { passThroughOf, type PassThroughProps } from "./pass-through";
import {
  SCORE_EXPLANATION_CLASSES,
  SCORE_EXPLANATION_LIST_CLASSES,
  SCORE_EXPLANATION_TITLE_CLASSES,
} from "./score-gauge-classes";

export type ScoreExplanationProps = {
  /** « Ce qui explique cette note »: read as the name of the list, not a heading of the page. */
  title: string;
  /** The codes served, already translated (`explanationKeysOf`), in the order of the API; never a number. */
  items: readonly string[];
  className?: string;
};

/**
 * What explains a score (D117, RG-SC04): the translated codes, in the order the API served them, and nothing else.
 * No figure, no advice; an empty list draws nothing.
 */
export function ScoreExplanation({
  title,
  items,
  className,
  ...rest
}: ScoreExplanationProps & PassThroughProps) {
  const titleId = useId();
  if (items.length === 0) return null;
  return (
    <div
      {...passThroughOf(rest)}
      data-score-explanation=""
      className={cn(SCORE_EXPLANATION_CLASSES, className)}
    >
      <p id={titleId} className={SCORE_EXPLANATION_TITLE_CLASSES}>
        {title}
      </p>
      <ul aria-labelledby={titleId} className={SCORE_EXPLANATION_LIST_CLASSES}>
        {items.map((item, index) => (
          <li key={`${index}:${item}`}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
