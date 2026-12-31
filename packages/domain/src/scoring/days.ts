// UTC calendar days (modele: "jour UTC entier"). No clock is read: the day of the calculation is an
// argument of every function of the engine.
import { SCORING_WEIGHTS } from "./weights.ts";

/** The number of the UTC day since 1970-01-01 of an ISO date or instant, or `null` if unreadable. */
export function dayNumberOf(value: string): number | null {
  const instant = Date.parse(value);
  if (Number.isNaN(instant)) return null;
  return Math.floor(instant / SCORING_WEIGHTS.time.millisecondsPerDay);
}

/** The calendar day "YYYY-MM-DD" of a number of days. */
export function dayLabelOf(day: number): string {
  return new Date(day * SCORING_WEIGHTS.time.millisecondsPerDay)
    .toISOString()
    .slice(0, SCORING_WEIGHTS.time.isoDayLength);
}
