import type { ReactNode } from "react";
import {
  CHECK_BEFORE_CLASSES,
  CHECK_LABEL_CLASSES,
  CHECK_META_CLASSES,
  CHECK_NEAR_CLASSES,
  CHECK_NEAR_ICON_CLASSES,
  CHECK_REASONS_CLASSES,
  CHECK_REASONS_TITLE_CLASSES,
  CHECK_ROW_CLASSES,
  CHECK_VALUE_CLASSES,
  CHECKS_CLASSES,
} from "./review-checks-classes";
import { ArrowRightIcon } from "@/components/ui/icons";
import { StatusBadge } from "./StatusBadge";

export type ReviewCheck = {
  /** The identity of the line when two lines may carry one label (RUJ-06: two revisions of one field). */
  id?: string;
  /** What is checked, already translated: « Nom commercial ». */
  label: string;
  /** The value submitted, the main one, drawn by the screen (a text, a logo plate). */
  value: ReactNode;
  /** A line under the value: « 412 caractères · langue du compte : français ». */
  meta?: string;
  /** The field changed since the last decision: the former value, shown struck through after its word. */
  changed?: { before: ReactNode };
  /** The questions the agent asks himself, never a verdict: « Le nom imite-t-il une marque connue ? ». */
  reasons: readonly string[];
  /** What to set beside it: « À rapprocher : thèmes recherchés « … » et la présentation ci-dessus. ». */
  near?: string;
  /** The name of its questions when it is not the list's: « Motif possible » for one (RUJ-05, P E05-Q16). */
  reasonsLabel?: string;
  /** Other marks under the label, already drawn by the screen: the layer, « modifié après examen » (RUJ-05). */
  badges?: ReactNode;
};

export type ReviewChecksProps = {
  items: readonly ReviewCheck[];
  /** The words, already translated: the badge of a changed field, the word before the former value, the
   * name of the list of questions. */
  labels: { changed: string; before: string; reasons: string };
};

/**
 * The checks of a decision (C60): label · value · questions, one line each, in three columns from 1 280 px. A
 * changed value carries a badge and its former value, struck through after the word « Avant : », so neither
 * the line nor a colour says it alone. Without an item it draws nothing.
 */
export function ReviewChecks({ items, labels }: ReviewChecksProps) {
  if (items.length === 0) {
    return null;
  }
  return (
    <ul data-review-checks="" className={CHECKS_CLASSES}>
      {items.map((item) => (
        <li key={item.id ?? item.label} className={CHECK_ROW_CLASSES}>
          <p className={CHECK_LABEL_CLASSES}>
            <span>{item.label}</span>
            {item.changed === undefined ? null : (
              <StatusBadge tone="info">{labels.changed}</StatusBadge>
            )}
            {item.badges}
          </p>
          <div className={CHECK_VALUE_CLASSES}>
            <div>{item.value}</div>
            {item.meta === undefined ? null : (
              <p className={CHECK_META_CLASSES}>{item.meta}</p>
            )}
            {item.changed === undefined ? null : (
              <p className={CHECK_BEFORE_CLASSES}>
                {labels.before} <s>{item.changed.before}</s>
              </p>
            )}
            {item.near === undefined ? null : (
              <p className={CHECK_NEAR_CLASSES}>
                <ArrowRightIcon
                  aria-hidden="true"
                  className={CHECK_NEAR_ICON_CLASSES}
                />
                <span>{item.near}</span>
              </p>
            )}
          </div>
          {item.reasons.length === 0 ? null : (
            <div className={CHECK_REASONS_CLASSES}>
              <p aria-hidden="true" className={CHECK_REASONS_TITLE_CLASSES}>
                {item.reasonsLabel ?? labels.reasons}
              </p>
              <ul aria-label={item.reasonsLabel ?? labels.reasons}>
                {item.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
