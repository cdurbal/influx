// RUG-fix-3 (jalons/rug/fix-3.md; C47 as F1 of RUG amends it): the month grid of the calendar of a date, Monday first,
// the moves of the keys of the APG « Date Picker Dialog » held inside the bounds, the names of the language by `Intl`.
import { describe, expect, it } from "vitest";
import {
  addMonths,
  clampDate,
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
  weekdayIndexOf,
  weekdayNamesOf,
} from "@/components/member/ui/date-picker-grid";

describe("RUG-fix-3: the month grid of the calendar", () => {
  it("lays a month out in weeks from Monday to Sunday, the days around it empty", () => {
    // 1 January 2027 is a Friday: four empty cells, then 31 days, in five weeks.
    const january = monthWeeks({ year: 2027, month: 1 });
    expect(january).toHaveLength(5);
    expect(january[0]).toEqual([
      null,
      null,
      null,
      null,
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
    expect(january[4]?.at(-1)).toBe("2027-01-31");
    expect(january.every((week) => week.length === 7)).toBe(true);
    // February 2027 starts on a Monday and holds four whole weeks; a leap February holds 29 days.
    const february = monthWeeks({ year: 2027, month: 2 });
    expect(february).toHaveLength(4);
    expect(february[0]?.[0]).toBe("2027-02-01");
    expect(
      monthWeeks({ year: 2028, month: 2 }).flat().filter(Boolean),
    ).toHaveLength(29);
    expect(weekdayIndexOf("2027-02-15")).toBe(0);
    expect(weekdayIndexOf("2027-02-21")).toBe(6);
  });

  it("moves by a day, a week, a month and a year, and to the ends of the week", () => {
    const friday = "2027-01-15";
    expect(movedDate(friday, "ArrowLeft", false)).toBe("2027-01-14");
    expect(movedDate(friday, "ArrowRight", false)).toBe("2027-01-16");
    expect(movedDate(friday, "ArrowUp", false)).toBe("2027-01-08");
    expect(movedDate(friday, "ArrowDown", false)).toBe("2027-01-22");
    expect(movedDate(friday, "PageUp", false)).toBe("2026-12-15");
    expect(movedDate(friday, "PageDown", false)).toBe("2027-02-15");
    expect(movedDate(friday, "PageDown", true)).toBe("2028-01-15");
    expect(movedDate(friday, "PageUp", true)).toBe("2026-01-15");
    expect(movedDate(friday, "Home", false)).toBe("2027-01-11");
    expect(movedDate(friday, "End", false)).toBe("2027-01-17");
    // Across a month and a year, and a day the next month lacks.
    expect(movedDate("2026-12-31", "ArrowRight", false)).toBe("2027-01-01");
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(movedDate("2028-02-29", "PageDown", true)).toBe("2029-02-28");
    expect(shiftMonth({ year: 2027, month: 1 }, -1)).toEqual({
      year: 2026,
      month: 12,
    });
    expect(monthOf("2027-12-03")).toEqual({ year: 2027, month: 12 });
    expect(isGridMove("PageDown")).toBe(true);
    expect(isGridMove("Enter")).toBe(false);
  });

  it("holds the bounds: a move stops at them, a day outside them is not chosen, a month wholly outside is not shown", () => {
    const min = "2027-01-10";
    const max = "2027-02-20";
    expect(movedDate("2027-01-10", "ArrowLeft", false, min, max)).toBe(min);
    expect(movedDate("2027-01-15", "PageUp", false, min, max)).toBe(min);
    expect(movedDate("2027-02-18", "ArrowDown", false, min, max)).toBe(max);
    expect(movedDate("2027-02-15", "PageDown", true, min, max)).toBe(max);
    expect(isDayChoosable("2027-01-09", min, max)).toBe(false);
    expect(isDayChoosable("2027-01-10", min, max)).toBe(true);
    expect(isDayChoosable("2027-02-21", min, max)).toBe(false);
    expect(isMonthWithin({ year: 2026, month: 12 }, min, max)).toBe(false);
    expect(isMonthWithin({ year: 2027, month: 1 }, min, max)).toBe(true);
    expect(isMonthWithin({ year: 2027, month: 3 }, min, max)).toBe(false);
    expect(isMonthWithin({ year: 2030, month: 3 })).toBe(true);
    expect(clampDate("2027-03-01", min, max)).toBe(max);
  });

  it("opens on the date of the field, else on today, held inside the bounds", () => {
    expect(openingDate("2027-01-15", "2026-12-08")).toBe("2027-01-15");
    expect(openingDate(null, "2026-12-08")).toBe("2026-12-08");
    expect(openingDate(null, "2026-12-08", "2027-01-10")).toBe("2027-01-10");
    expect(
      openingDate("2027-03-01", "2026-12-08", undefined, "2027-02-20"),
    ).toBe("2027-02-20");
  });

  it("names the month and the days in the language, Monday first", () => {
    expect(monthTitleOf({ year: 2027, month: 2 }, "fr")).toBe("février 2027");
    expect(monthTitleOf({ year: 2027, month: 2 }, "en")).toBe("February 2027");
    expect(dayNameOf("2027-02-15", "fr")).toBe("lundi 15 février 2027");
    // English is the British use (D25): the day before the month, whatever comma the version of ICU writes.
    expect(dayNameOf("2027-02-15", "en")).toMatch(
      /^Monday,? 15 February 2027$/u,
    );
    const french = weekdayNamesOf("fr");
    expect(french).toHaveLength(7);
    expect(french[0]?.long).toBe("lundi");
    expect(french[6]?.long).toBe("dimanche");
    expect(weekdayNamesOf("en")[0]).toEqual({ short: "Mon", long: "Monday" });
  });
});
