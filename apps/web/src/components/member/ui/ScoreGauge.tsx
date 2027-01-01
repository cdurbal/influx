import type { ComponentType } from "react";
import {
  CircleCheckIcon,
  CircleDashedIcon,
  ClockIcon,
  HourglassIcon,
} from "@/components/ui/icons";
import { cn } from "@/components/ui/class-names";
import { InfoTip } from "./InfoTip";
import { passThroughOf, type PassThroughProps } from "./pass-through";
import {
  SCORE_CONFIDENCE_CLASSES,
  SCORE_GAUGE_CLASSES,
  SCORE_KIND_CLASSES,
  SCORE_NOTE_CLASSES,
  SCORE_SCALE_CLASSES,
  SCORE_PERIOD_CLASSES,
  SCORE_STATUS_NOTE_CLASSES,
  SCORE_TRACK_CLASSES,
  SCORE_VALUE_CLASSES,
  scoreBandClasses,
} from "./score-gauge-classes";
import {
  SCORE_SCALE,
  scoreDisplayViewOf,
  type ScoreGaugeTexts,
  type ScoreIcon,
  type ScoreKind,
  type ServedScore,
} from "./score-display-view";
import { StatusBadge } from "./StatusBadge";

type GaugeIcon = ComponentType<{
  className?: string;
  "aria-hidden"?: "true";
}>;

const ICONS: Readonly<Record<ScoreIcon, GaugeIcon>> = {
  "circle-check": CircleCheckIcon,
  "circle-dashed": CircleDashedIcon,
  clock: ClockIcon,
  hourglass: HourglassIcon,
};

export type ScoreGaugeProps = {
  /** The score as the API served it: the component derives nothing from it but a shape (no rounding, no threshold). */
  score: ServedScore;
  kind: ScoreKind;
  /** The words, already translated (`scoreTextsOf`); the component imports no translation. */
  texts: ScoreGaugeTexts;
  className?: string;
};

/**
 * A score of INFLUXX (D114, D117, D120): its label, its note out of 100 with the band that shows it, its status as a
 * word and an icon, and the confidence joined to the period in a tip that a screen reader reads without opening it.
 * A score without a value draws no number, no band and no zero: the sentence of its status says why. Never the colour
 * alone, never the brand green.
 */
export function ScoreGauge({
  score,
  kind,
  texts,
  className,
  ...rest
}: ScoreGaugeProps & PassThroughProps) {
  const view = scoreDisplayViewOf(score);
  const Icon = ICONS[view.icon];
  return (
    <div
      {...passThroughOf(rest)}
      data-score={kind}
      data-status={view.status}
      className={cn(SCORE_GAUGE_CLASSES, className)}
    >
      {texts.kind === null ? null : (
        <p className={SCORE_KIND_CLASSES}>{texts.kind}</p>
      )}
      {view.value === null ? null : (
        <>
          <p className={SCORE_NOTE_CLASSES}>
            <span aria-hidden="true" className={SCORE_VALUE_CLASSES}>
              {view.value}
            </span>
            <span aria-hidden="true" className={SCORE_SCALE_CLASSES}>
              {SCORE_SCALE}
            </span>
            <span className="sr-only">{texts.value}</span>
          </p>
          {view.band === null ? null : (
            <svg aria-hidden="true" className={SCORE_TRACK_CLASSES}>
              <rect
                data-score-fill=""
                x="0"
                width={`${view.value}%`}
                height="100%"
                className={scoreBandClasses(view.band)}
              />
            </svg>
          )}
        </>
      )}
      {texts.period === null ? null : (
        <p className={SCORE_PERIOD_CLASSES}>{texts.period}</p>
      )}
      <StatusBadge tone={view.tone} variant="text" icon={Icon}>
        {texts.status}
      </StatusBadge>
      {texts.statusNote === null ? null : (
        <p className={SCORE_STATUS_NOTE_CLASSES}>{texts.statusNote}</p>
      )}
      {texts.confidence === null ? null : (
        <InfoTip tip={texts.tip}>
          <span className={SCORE_CONFIDENCE_CLASSES}>{texts.confidence}</span>
        </InfoTip>
      )}
    </div>
  );
}
