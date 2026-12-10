// The calendar of a valid campaign in the campaign journeys, derived from the UTC day of the run
// (L3C-01, L3BT-9): a fixed date goes stale once the rule of dates in the past applies (RG71, CA48).
// The same offsets as apps/api/db-tests/campaign-dates-kit.ts (one helper per level).
// Two days, two judges (RUG-fix-16, RG73): the server judges by the UTC day (`civilDateIn`: the seeds it reads, RG71,
// the greyed card of RG26); the screen counts a delay from the civil day of the browser (`localCivilDateIn`), which is
// not the UTC day between 00:00 and 01:00 in Paris (02:00 in summer) and for hours of any zone. An expectation on a
// delay or a date the screen computes comes from the browser's own day, never from the process's.
import type { Page } from "@playwright/test";

/**
 * The civil date (YYYY-MM-DD) `days` days after the civil day of the browser of `page`, read by the page itself
 * (`getFullYear`, `getMonth`, `getDate` of its zone: the day `civilDayOf` of the product reads).
 */
export async function localCivilDateIn(
  page: Page,
  days: number,
): Promise<string> {
  return page.evaluate((offset) => {
    const day = new Date();
    day.setHours(12, 0, 0, 0);
    day.setDate(day.getDate() + offset);
    const two = (value: number) => String(value).padStart(2, "0");
    return `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`;
  }, days);
}

/** The civil days from the civil day of the browser of `page` to `date` (YYYY-MM-DD): what a card counts as left. */
export async function civilDaysUntil(
  page: Page,
  date: string,
): Promise<number> {
  const today = await localCivilDateIn(page, 0);
  const day = 24 * 60 * 60 * 1000;
  return Math.round(
    (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / day,
  );
}

/** The civil date (YYYY-MM-DD) `days` days after the UTC day of `today`. */
export function civilDateIn(days: number, today: Date = new Date()): string {
  const day = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate() + days,
  );
  return new Date(day).toISOString().slice(0, 10);
}

/**
 * Four dates of a valid campaign: the deadline 10 days from today (at least tomorrow), then the
 * delivery, the start and the end in the order of RG70, a 28-day period (at most 12 months, RG74).
 */
export function campaignCalendar(today: Date = new Date()) {
  return {
    applicationsCloseOn: civilDateIn(10, today),
    contentDueOn: civilDateIn(25, today),
    startsOn: civilDateIn(32, today),
    endsOn: civilDateIn(60, today),
  };
}
