"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import {
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@/components/ui/icons";
import { Button } from "./Button";
import {
  DATE_PICKER_GRID_CLASSES,
  DATE_PICKER_HEAD_CLASSES,
  DATE_PICKER_ICON_CLASSES,
  DATE_PICKER_MONTH_CLASSES,
  DATE_PICKER_NAV_CLASSES,
  DATE_PICKER_OPENER_CLASSES,
  DATE_PICKER_WEEKDAY_CLASSES,
  datePickerCellClasses,
  datePickerDayClasses,
} from "./date-picker-classes";
import {
  dayNameOf,
  isDayChoosable,
  isGridMove,
  isMonthWithin,
  monthOf,
  monthTitleOf,
  monthWeeks,
  movedDate,
  openingDate,
  shiftMonth,
  weekdayNamesOf,
  type CivilMonth,
} from "./date-picker-grid";
import { Dialog } from "./Dialog";
import { passThroughOf, type PassThroughProps } from "./pass-through";

export type DatePickerProps = {
  /** The name of the opener, already translated: « Choisir la date : Date limite de candidature ». */
  label: string;
  /** The title of the dialog: the label of the field. */
  title: string;
  /** The ISO civil date of the field, or nothing. */
  value: string | null;
  /** Called with the ISO civil date chosen; the field then shows it, as if it had been typed. */
  onPick: (value: string) => void;
  /** The language of the page: the names of the month and of the days. */
  locale: string;
  /** The bounds of the field, ISO civil dates, inclusive: a day outside them cannot be chosen nor reached. */
  min?: string;
  max?: string;
  previousMonthLabel: string;
  nextMonthLabel: string;
  /** The word that tells today to a screen reader, beside the ring that shows it. */
  todayLabel: string;
  /** The word that tells the chosen date to a screen reader, beside the disc that shows it. */
  selectedLabel: string;
  cancelLabel: string;
  disabled?: boolean;
};

/** The day the dialog opens on, read on the device: a date is three numbers, never an instant. */
function localToday(): string {
  const now = new Date();
  const two = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

type Opened = { focus: string; month: CivilMonth; today: string };

/**
 * The calendar beside a date field (C47 as F1 of RUG amends it): a round button of 44 px opens the dialog C27 on the
 * model of the « Date Picker Dialog » of the APG, the grid of a month from Monday, the days named in the language by
 * `Intl`, the month before and after; the arrows move by a day and a week, Page by a month (Shift, a year), Home and
 * End to the ends of the week, Enter or a click chooses, `Échap` closes and the focus goes back to the button. The
 * bounds are held: a day outside them is struck through and never chosen nor reached. Today is a ring and the chosen
 * date a disc, each said in words as well. The field keeps its own typing: the calendar only gives it a date.
 */
export function DatePicker({
  label,
  title,
  value,
  onPick,
  locale,
  min,
  max,
  previousMonthLabel,
  nextMonthLabel,
  todayLabel,
  selectedLabel,
  cancelLabel,
  disabled,
  ...rest
}: DatePickerProps & PassThroughProps) {
  // Built at the opening alone: the clock and the names of `Intl` are the device's, never the server's.
  // The month shown, kept once closed so that the dialog fades out whole; the dialog enters the page at the first
  // opening and stays, so that a page that never opens it holds no second title.
  const [opened, setOpened] = useState<Opened | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const focusedCell = useRef<HTMLTableCellElement>(null);
  // A key moved the focus inside the grid: it follows the day once drawn. The arrows of the month keep their own.
  const moved = useRef(false);
  const focusDay = opened?.focus;
  useEffect(() => {
    if (moved.current && focusDay !== undefined) {
      moved.current = false;
      focusedCell.current?.focus();
    }
  }, [focusDay]);

  const open = () => {
    const today = localToday();
    const focus = openingDate(value, today, min, max);
    setOpened({ focus, month: monthOf(focus), today });
    setIsOpen(true);
  };
  const close = () => setIsOpen(false);
  const choose = (day: string) => {
    if (!isDayChoosable(day, min, max)) {
      return;
    }
    onPick(day);
    close();
  };
  const showMonth = (count: number) => {
    if (opened === null || !isOpen) {
      return;
    }
    const month = shiftMonth(opened.month, count);
    if (!isMonthWithin(month, min, max)) {
      return;
    }
    const focus = movedDate(
      opened.focus,
      count < 0 ? "PageUp" : "PageDown",
      false,
      min,
      max,
    );
    setOpened({ ...opened, month, focus });
  };
  const onGridKey = (event: KeyboardEvent<HTMLTableElement>) => {
    if (opened === null || !isOpen) {
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      choose(opened.focus);
      return;
    }
    if (!isGridMove(event.key)) {
      return;
    }
    event.preventDefault();
    const focus = movedDate(opened.focus, event.key, event.shiftKey, min, max);
    moved.current = true;
    setOpened({ ...opened, focus, month: monthOf(focus) });
  };

  const before =
    opened !== null && isMonthWithin(shiftMonth(opened.month, -1), min, max);
  const after =
    opened !== null && isMonthWithin(shiftMonth(opened.month, 1), min, max);
  return (
    <>
      <button
        {...passThroughOf(rest)}
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={open}
        className={DATE_PICKER_OPENER_CLASSES}
      >
        <CalendarIcon aria-hidden="true" className={DATE_PICKER_ICON_CLASSES} />
      </button>
      {opened === null ? null : (
        <Dialog
          open={isOpen}
          onClose={close}
          title={title}
          initialFocus={focusedCell}
          data-date-picker=""
          actions={
            <Button variant="secondary" onClick={close}>
              {cancelLabel}
            </Button>
          }
        >
          <MonthGrid
            opened={opened}
            value={value}
            locale={locale}
            min={min}
            max={max}
            before={before}
            after={after}
            previousMonthLabel={previousMonthLabel}
            nextMonthLabel={nextMonthLabel}
            todayLabel={todayLabel}
            selectedLabel={selectedLabel}
            focusedCell={focusedCell}
            onMonth={showMonth}
            onChoose={choose}
            onKeyDown={onGridKey}
          />
        </Dialog>
      )}
    </>
  );
}

type MonthGridProps = {
  opened: Opened;
  value: string | null;
  locale: string;
  min?: string;
  max?: string;
  before: boolean;
  after: boolean;
  previousMonthLabel: string;
  nextMonthLabel: string;
  todayLabel: string;
  selectedLabel: string;
  focusedCell: RefObject<HTMLTableCellElement | null>;
  onMonth: (count: number) => void;
  onChoose: (day: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLTableElement>) => void;
};

/** The month shown: its title (a live region of the dialog, read when the month changes), its arrows, its grid. */
function MonthGrid({
  opened,
  value,
  locale,
  min,
  max,
  before,
  after,
  previousMonthLabel,
  nextMonthLabel,
  todayLabel,
  selectedLabel,
  focusedCell,
  onMonth,
  onChoose,
  onKeyDown,
}: MonthGridProps) {
  const titleId = useId();
  const arrow = (count: number, enabled: boolean, name: string) => (
    <button
      type="button"
      aria-label={name}
      aria-disabled={enabled ? undefined : true}
      onClick={() => onMonth(count)}
      className={DATE_PICKER_NAV_CLASSES}
    >
      {count < 0 ? (
        <ChevronLeftIcon
          aria-hidden="true"
          className={DATE_PICKER_ICON_CLASSES}
        />
      ) : (
        <ChevronRightIcon
          aria-hidden="true"
          className={DATE_PICKER_ICON_CLASSES}
        />
      )}
    </button>
  );
  return (
    <>
      <div className={DATE_PICKER_HEAD_CLASSES}>
        {arrow(-1, before, previousMonthLabel)}
        {/* The dialog is modal: the page's announcer, outside it, is not read; the month says itself. */}
        <p
          id={titleId}
          aria-live="polite"
          className={DATE_PICKER_MONTH_CLASSES}
        >
          {monthTitleOf(opened.month, locale)}
        </p>
        {arrow(1, after, nextMonthLabel)}
      </div>
      <table
        role="grid"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
        className={DATE_PICKER_GRID_CLASSES}
      >
        <thead>
          <tr>
            {weekdayNamesOf(locale).map((weekday) => (
              <th
                key={weekday.long}
                scope="col"
                abbr={weekday.long}
                className={DATE_PICKER_WEEKDAY_CLASSES}
              >
                <span aria-hidden="true">{weekday.short}</span>
                <span className="sr-only">{weekday.long}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthWeeks(opened.month).map((week) => (
            <tr key={week.find((day) => day !== null) ?? ""}>
              {week.map((day, index) => {
                if (day === null) {
                  return <td key={`empty-${index}`} />;
                }
                const selected = day === value;
                const today = day === opened.today;
                const choosable = isDayChoosable(day, min, max);
                const focused = day === opened.focus;
                return (
                  <td
                    key={day}
                    ref={focused ? focusedCell : undefined}
                    tabIndex={focused ? 0 : -1}
                    aria-selected={selected}
                    aria-disabled={choosable ? undefined : true}
                    data-date={day}
                    // A day out of bounds takes neither the choice nor the focus from the pointer.
                    onMouseDown={
                      choosable ? undefined : (event) => event.preventDefault()
                    }
                    onClick={() => onChoose(day)}
                    className={datePickerCellClasses(choosable)}
                  >
                    <span
                      aria-hidden="true"
                      className={datePickerDayClasses({
                        selected,
                        today,
                        choosable,
                      })}
                    >
                      {Number(day.slice(8))}
                    </span>
                    <span className="sr-only">
                      {[
                        dayNameOf(day, locale),
                        ...(today ? [todayLabel] : []),
                        ...(selected ? [selectedLabel] : []),
                      ].join(", ")}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
