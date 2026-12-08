// The month grid of the calendar of a date (C47 as F1 of RUG amends it; jalons/rug/fix-3.md): the weeks of a month
// from Monday to Sunday, the moves of the keys of the « Date Picker Dialog » of the APG (the arrows by a day and a week,
// Page by a month and, with Shift, by a year, Home and End to the ends of the week), held inside the bounds, and the
// names of the language read from `Intl`. Pure functions on ISO civil dates: a date is three numbers built in UTC, so
// that no time zone moves it, and the clock is the caller's.
import { isDateWithin } from "./date-field-format";

/** A month of a year, the month counted from 1. */
export type CivilMonth = { year: number; month: number };

/** The keys that move the focus inside the grid. */
export type GridMove =
  | "ArrowLeft"
  | "ArrowRight"
  | "ArrowUp"
  | "ArrowDown"
  | "PageUp"
  | "PageDown"
  | "Home"
  | "End";

const GRID_MOVES: readonly string[] = [
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "PageUp",
  "PageDown",
  "Home",
  "End",
];

const DAYS_IN_WEEK = 7;

const two = (value: number): string => String(value).padStart(2, "0");

function utcOf(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1));
}

function isoOf(date: Date): string {
  return `${date.getUTCFullYear()}-${two(date.getUTCMonth() + 1)}-${two(date.getUTCDate())}`;
}

function daysInMonth({ year, month }: CivilMonth): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Whether a key is one of the moves of the grid. */
export function isGridMove(key: string): key is GridMove {
  return GRID_MOVES.includes(key);
}

/** The month of an ISO civil date. */
export function monthOf(iso: string): CivilMonth {
  const date = utcOf(iso);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

/** The month `count` months after (or before, when negative) another. */
export function shiftMonth(month: CivilMonth, count: number): CivilMonth {
  const index = month.year * 12 + (month.month - 1) + count;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** The date `count` days after (or before) another. */
export function addDays(iso: string, count: number): string {
  const date = utcOf(iso);
  date.setUTCDate(date.getUTCDate() + count);
  return isoOf(date);
}

/** The same day `count` months later (or earlier), the last day of the month when it has fewer days (31 → 28). */
export function addMonths(iso: string, count: number): string {
  const day = utcOf(iso).getUTCDate();
  const target = shiftMonth(monthOf(iso), count);
  const kept = Math.min(day, daysInMonth(target));
  return `${target.year}-${two(target.month)}-${two(kept)}`;
}

/** The place of a date in its week, Monday first: 0 for a Monday, 6 for a Sunday. */
export function weekdayIndexOf(iso: string): number {
  return (utcOf(iso).getUTCDay() + DAYS_IN_WEEK - 1) % DAYS_IN_WEEK;
}

/** The weeks of a month, Monday to Sunday: the days of the month, `null` for the cells of the months around it. */
export function monthWeeks(month: CivilMonth): (string | null)[][] {
  const first = `${month.year}-${two(month.month)}-01`;
  const lead = weekdayIndexOf(first);
  const days = daysInMonth(month);
  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: days }, (_, index) => addDays(first, index)),
  ];
  while (cells.length % DAYS_IN_WEEK !== 0) {
    cells.push(null);
  }
  const weeks: (string | null)[][] = [];
  for (let start = 0; start < cells.length; start += DAYS_IN_WEEK) {
    weeks.push(cells.slice(start, start + DAYS_IN_WEEK));
  }
  return weeks;
}

/** A date brought back inside its bounds, both optional and inclusive. */
export function clampDate(iso: string, min?: string, max?: string): string {
  if (min !== undefined && iso < min) {
    return min;
  }
  if (max !== undefined && iso > max) {
    return max;
  }
  return iso;
}

/** Whether a day of the month lies inside the bounds: a month wholly outside them cannot be shown. */
export function isMonthWithin(
  month: CivilMonth,
  min?: string,
  max?: string,
): boolean {
  const first = `${month.year}-${two(month.month)}-01`;
  const last = `${month.year}-${two(month.month)}-${two(daysInMonth(month))}`;
  return (
    (min === undefined || last >= min) && (max === undefined || first <= max)
  );
}

/** Whether a day may be chosen: inside its bounds. */
export function isDayChoosable(
  iso: string,
  min?: string,
  max?: string,
): boolean {
  return isDateWithin(iso, min, max);
}

/** Where a key takes the focus from a date, held inside the bounds (the APG grid; Shift with Page moves a year). */
export function movedDate(
  iso: string,
  move: GridMove,
  shift: boolean,
  min?: string,
  max?: string,
): string {
  const moved = {
    ArrowLeft: () => addDays(iso, -1),
    ArrowRight: () => addDays(iso, 1),
    ArrowUp: () => addDays(iso, -DAYS_IN_WEEK),
    ArrowDown: () => addDays(iso, DAYS_IN_WEEK),
    PageUp: () => addMonths(iso, shift ? -12 : -1),
    PageDown: () => addMonths(iso, shift ? 12 : 1),
    Home: () => addDays(iso, -weekdayIndexOf(iso)),
    End: () => addDays(iso, DAYS_IN_WEEK - 1 - weekdayIndexOf(iso)),
  }[move]();
  return clampDate(moved, min, max);
}

/** The day that takes the focus at the opening: the date of the field, else today, held inside the bounds. */
export function openingDate(
  value: string | null,
  today: string,
  min?: string,
  max?: string,
): string {
  return clampDate(value ?? today, min, max);
}

/** The language `Intl` writes in: `en` is the British use, the day before the month, as the field reads it (D25). */
function intlLocaleOf(locale: string): string {
  return locale.toLowerCase() === "en" ? "en-GB" : locale;
}

/** The title of a month in the language: « février 2027 », « February 2027 ». */
export function monthTitleOf(month: CivilMonth, locale: string): string {
  return new Intl.DateTimeFormat(intlLocaleOf(locale), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(month.year, month.month - 1, 1)));
}

/** The whole name of a day in the language, read by a screen reader: « lundi 15 février 2027 ». */
export function dayNameOf(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(intlLocaleOf(locale), {
    dateStyle: "full",
    timeZone: "UTC",
  }).format(utcOf(iso));
}

/** The seven days of the week in the language, Monday first: the short name shown, the whole one read. */
export function weekdayNamesOf(
  locale: string,
): { short: string; long: string }[] {
  const short = new Intl.DateTimeFormat(intlLocaleOf(locale), {
    weekday: "short",
    timeZone: "UTC",
  });
  const long = new Intl.DateTimeFormat(intlLocaleOf(locale), {
    weekday: "long",
    timeZone: "UTC",
  });
  // 5 January 2026 is a Monday.
  return Array.from({ length: DAYS_IN_WEEK }, (_, index) => {
    const day = new Date(Date.UTC(2026, 0, 5 + index));
    return { short: short.format(day), long: long.format(day) };
  });
}
