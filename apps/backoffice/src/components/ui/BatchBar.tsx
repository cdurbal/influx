"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/components/ui/class-names";
import {
  BATCH_BAR_CAP_CLASSES,
  BATCH_BAR_CLASSES,
  BATCH_BAR_COUNT_CLASSES,
  BATCH_BAR_REPORT_CLASSES,
} from "./batch-bar-classes";
import { Button } from "./Button";
import { passThroughOf, type PassThroughProps } from "./pass-through";

export type BatchBarProps = {
  /** The name of the group, already translated: « Action sur la sélection ». */
  label: string;
  /** The number of rows selected, and the most one action takes. */
  count: number;
  max: number;
  /** The selection counted in words, already translated: « 3 échecs sélectionnés ». */
  countLabel: string;
  /** Said once the selection reaches `max`. */
  capLabel: string;
  action: {
    label: string;
    /** A decorative icon before the words of the action. */
    icon?: ReactNode;
    busyLabel: string;
    busy?: boolean;
    onRun: () => void;
  };
  /** What the last run did, already translated: written and announced. */
  report?: string;
  className?: string;
};

/**
 * The bar of a mass action (C63), for the lists that have one and no other: the selection counted, one action,
 * unavailable while nothing is selected (the count says why) and while it runs, and its report in a live region
 * that is there before it speaks. It selects and runs nothing itself.
 */
export function BatchBar({
  label,
  count,
  max,
  countLabel,
  capLabel,
  action,
  report,
  className,
  ...rest
}: BatchBarProps & PassThroughProps) {
  const countId = useId();
  return (
    <div
      {...passThroughOf(rest)}
      role="group"
      aria-labelledby={undefined}
      aria-label={label}
      data-batch-bar=""
      className={cn(BATCH_BAR_CLASSES, className)}
    >
      <p className={BATCH_BAR_COUNT_CLASSES}>
        <span id={countId}>{countLabel}</span>
        {count >= max ? (
          <span className={BATCH_BAR_CAP_CLASSES}>{capLabel}</span>
        ) : null}
      </p>
      <Button
        variant="secondary"
        size="sm"
        icon={action.icon}
        busy={action.busy === true}
        busyLabel={action.busyLabel}
        disabledReason={count === 0 ? countId : undefined}
        onClick={action.onRun}
      >
        {action.label}
      </Button>
      <p role="status" className={BATCH_BAR_REPORT_CLASSES}>
        {report}
      </p>
    </div>
  );
}
