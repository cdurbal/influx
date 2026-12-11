"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "@/components/ui/class-names";
import { ChevronLeftIcon, TriangleAlertIcon } from "@/components/ui/icons";
import { ActionLink } from "./ActionLink";
import { Button } from "./Button";
import { SaveStatus, type SaveStatusProps } from "./SaveStatus";
import {
  WIZARD_BACK_CLASSES,
  WIZARD_BACK_LABEL_CLASSES,
  WIZARD_CLASSES,
  WIZARD_COUNT_CLASSES,
  WIZARD_FOOT_CLASSES,
  WIZARD_HEAD_CLASSES,
  WIZARD_INTRO_CLASSES,
  WIZARD_META_ACTIONS_CLASSES,
  WIZARD_META_CLASSES,
  WIZARD_NEXT_CLASSES,
  WIZARD_SAVE_FOOT_CLASSES,
  WIZARD_SAVE_META_CLASSES,
  WIZARD_SEGMENTS_CLASSES,
  WIZARD_SEGMENTS_IN_COLUMN_CLASSES,
  WIZARD_STEP_CLASSES,
  WIZARD_STEP_HEAD_CLASSES,
  WIZARD_STEP_TITLE_CLASSES,
  WIZARD_STEP_TITLE_ROW_CLASSES,
  WIZARD_TITLE_CLASSES,
  WIZARD_TO_COMPLETE_CLASSES,
  WIZARD_TO_COMPLETE_ICON_CLASSES,
  WIZARD_TOP_CLASSES,
  wizardSegmentClasses,
  type WizardStepState,
} from "./wizard-classes";
import { passThroughOf, type PassThroughProps } from "./pass-through";

/** One step of the wizard: where it goes, its name for a screen reader and the state its segment shows. */
type WizardStep = {
  id: string;
  /** The whole name, composed by the screen: « Step 2 of 5: Your editorial line, current » (RUB-B §2). */
  label: string;
  state: WizardStepState;
  /** The address of the step: every segment is a link, whatever its state (free navigation, RU-32). */
  href: string;
};

export type WizardProps = {
  /** The `h1` of the wizard, 20 px; it takes the focus from the screen when a page opens. */
  title: string;
  /** The count, already written: « Step 2 of 5 ». */
  progress: string;
  /** The name of the list of the segments: « Steps ». */
  stepsLabel: string;
  /** The segments; empty, the wizard draws none (a single step changed from the profile, E03.8, E10.7). */
  steps: readonly WizardStep[];
  /**
   * The column of the space lists the steps from lg (D97 (3)): the segments are hidden there, kept below it, where
   * they are the only way between the steps.
   */
  stepsInColumn?: boolean;
  /** What the screen says of the state under the title (a badge and its sentence, C13 and C17); it holds no logic. */
  status?: ReactNode;
  /** The time left, already written: « About 12 min in all ». */
  remaining?: string;
  /** « 2 steps to complete », already written (F0 Q6): after the time, with a triangle, never the colour alone; absent at 0. */
  toComplete?: string;
  /**
   * « 3 details missing · see the list », already written, and the address of the review it leads to (E10.1-S07): a
   * link of the line of meta, after the time and what is to complete.
   */
  check?: { label: string; href: string };
  /** « Save and finish later »: a link that leaves, or a button that tells the draft is saved, in the line of meta. */
  leave?: { label: string; href?: string; onClick?: () => void };
  /** The state of the automatic save (C25): at the centre of the foot from 768 px, in the line of meta under. */
  save: SaveStatusProps;
  /** The `h2` of the current step; the focus goes to it when it changes. */
  name: string;
  /**
   * What identifies the step, when the `h2` says more than its name (the page of a network, D100, titled by what the
   * creator types): the focus and the entry of the step follow this key, never the text. Absent, `name`.
   */
  nameKey?: string;
  /** What comes first in the step, before its `h2` (the way back from the page of a network); it holds no logic. */
  lead?: ReactNode;
  /** The sentence under the `h2`. */
  intro?: ReactNode;
  /** A gesture of the step beside its `h2` (« Preview », E10.1-S13); it holds no logic. */
  stepAction?: ReactNode;
  /** The layer badge of the step, under its introduction. */
  badge?: ReactNode;
  /** « Previous »: absent on the first step. Under 480 px it is the chevron alone, its name kept for the screen reader. */
  back?: { label: string; onClick?: () => void; href?: string };
  /** « Continue: <step> »: never unavailable but while its request runs. Absent, the wizard has no foot. */
  next?: { label: string; onClick: () => void; busy?: boolean };
  /** The place of a notice of the screen (C17): a version conflict, a read-only account. It holds no logic. */
  notice?: ReactNode;
  /** The fields of the step. */
  children?: ReactNode;
  className?: string;
};

/**
 * The wizard (C41): a box of 768 px, its head (title, count, state, segments, meta), one step, and its foot. It never
 * blocks: « Continue » only asks, the screen decides what is missing. The segments are the links of the steps,
 * followed by `Tab` and `Enter`, the current one `aria-current="step"`. When the key of the step (its name) changes the focus
 * goes to its `h2`, which draws no ring. The step comes in by `fade-in`. It reads no address, no width and no session.
 */
export function Wizard({
  title,
  progress,
  stepsLabel,
  steps,
  stepsInColumn = false,
  status,
  remaining,
  toComplete,
  check,
  leave,
  save,
  name,
  nameKey = name,
  lead,
  intro,
  stepAction,
  badge,
  back,
  next,
  notice,
  children,
  className,
  ...rest
}: WizardProps & PassThroughProps) {
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(nameKey);
  const foot = useRef<HTMLDivElement>(null);
  const hasFoot = next !== undefined;
  // The focus follows a change of step, never the first rendering (the screen places the focus of a page).
  useEffect(() => {
    if (shown.current !== nameKey) {
      shown.current = nameKey;
      heading.current?.focus({ preventScroll: true });
    }
  }, [nameKey]);
  // The height of the foot, for the reserve under the content and the scroll padding (globals.css, under 768 px): a
  // focused field or the end of the step is never left under it (WCAG 2.4.11). Runtime measurement only.
  useEffect(() => {
    const element = foot.current;
    if (!hasFoot || element === null) {
      return;
    }
    const root = document.documentElement;
    const measure = () =>
      root.style.setProperty(
        "--wizard-foot-height",
        `${element.offsetHeight}px`,
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--wizard-foot-height");
    };
  }, [hasFoot]);
  const stepTitle = (
    <h2
      ref={heading}
      id={headingId}
      tabIndex={-1}
      className={WIZARD_STEP_TITLE_CLASSES}
    >
      {name}
    </h2>
  );
  return (
    <div
      {...passThroughOf(rest)}
      data-wizard=""
      className={cn(WIZARD_CLASSES, className)}
    >
      <div className={WIZARD_HEAD_CLASSES}>
        <div className={WIZARD_TOP_CLASSES}>
          <h1 className={WIZARD_TITLE_CLASSES}>{title}</h1>
          <span className={WIZARD_COUNT_CLASSES}>{progress}</span>
        </div>
        {status}
        {steps.length === 0 ? null : (
          <ol
            aria-label={stepsLabel}
            className={cn(
              WIZARD_SEGMENTS_CLASSES,
              stepsInColumn && WIZARD_SEGMENTS_IN_COLUMN_CLASSES,
            )}
          >
            {steps.map((step) => (
              <li key={step.id}>
                <a
                  href={step.href}
                  aria-current={step.state === "current" ? "step" : undefined}
                  data-step-state={step.state}
                  className={wizardSegmentClasses(step.state)}
                >
                  <span className="sr-only">{step.label}</span>
                </a>
              </li>
            ))}
          </ol>
        )}
        <div className={WIZARD_META_CLASSES}>
          <span className={WIZARD_META_ACTIONS_CLASSES}>
            {remaining === undefined ? null : <span>{remaining}</span>}
            {toComplete === undefined ? null : (
              <span data-to-complete="" className={WIZARD_TO_COMPLETE_CLASSES}>
                <TriangleAlertIcon
                  aria-hidden="true"
                  className={WIZARD_TO_COMPLETE_ICON_CLASSES}
                />
                {toComplete}
              </span>
            )}
            {check === undefined ? null : (
              <ActionLink href={check.href} dense data-to-check="">
                {check.label}
              </ActionLink>
            )}
          </span>
          <span className={WIZARD_META_ACTIONS_CLASSES}>
            <SaveStatus
              {...save}
              placement="meta"
              className={WIZARD_SAVE_META_CLASSES}
            />
            {leave === undefined ? null : (
              <ActionLink href={leave.href} onClick={leave.onClick} dense>
                {leave.label}
              </ActionLink>
            )}
          </span>
        </div>
        {notice}
      </div>
      <section
        key={nameKey}
        aria-labelledby={headingId}
        className={WIZARD_STEP_CLASSES}
      >
        {lead}
        <header className={WIZARD_STEP_HEAD_CLASSES}>
          {stepAction === undefined ? (
            stepTitle
          ) : (
            <div className={WIZARD_STEP_TITLE_ROW_CLASSES}>
              {stepTitle}
              {stepAction}
            </div>
          )}
          {intro === undefined ? null : (
            <p className={WIZARD_INTRO_CLASSES}>{intro}</p>
          )}
        </header>
        {badge}
        {children}
      </section>
      {next === undefined ? null : (
        <div ref={foot} data-wizard-foot="" className={WIZARD_FOOT_CLASSES}>
          {back === undefined ? null : back.href === undefined ? (
            <Button
              variant="text"
              icon={<ChevronLeftIcon className="size-(--size-icon-sm)" />}
              onClick={back.onClick}
              className={WIZARD_BACK_CLASSES}
            >
              <span className={WIZARD_BACK_LABEL_CLASSES}>{back.label}</span>
            </Button>
          ) : (
            <Button
              variant="text"
              href={back.href}
              icon={<ChevronLeftIcon className="size-(--size-icon-sm)" />}
              onClick={back.onClick}
              className={WIZARD_BACK_CLASSES}
            >
              <span className={WIZARD_BACK_LABEL_CLASSES}>{back.label}</span>
            </Button>
          )}
          <SaveStatus
            {...save}
            placement="foot"
            className={WIZARD_SAVE_FOOT_CLASSES}
          />
          <Button
            onClick={next.onClick}
            busy={next.busy}
            className={WIZARD_NEXT_CLASSES}
          >
            {next.label}
          </Button>
        </div>
      )}
    </div>
  );
}
