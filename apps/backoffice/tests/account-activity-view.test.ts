// « Activité » of a record (E06.1-S22, S23; D93, E06-Q03): pure functions of src/components/account-activity-view.ts,
// without a browser. Events grouped by day, in sentences of a closed table; the reads of the record folded apart,
// counted per person and per day, without a total; an unknown code never shown.
import type { HistoryEvent } from "@influx/contracts/backoffice-accounts";
import { describe, expect, it } from "vitest";
import {
  activityOf,
  dayWords,
  eventItemOf,
  RECORD_READ_EVENT,
} from "../src/components/account-activity-view";
import { formatTime } from "../src/components/view-model";
import { messages } from "../src/messages/fr";

const t = messages.accountRecord.activity;
const NOW = new Date("2026-11-24T12:00:00.000Z");

let seq = 0;
function event(
  eventType: string,
  occurredAt: string,
  actorType: HistoryEvent["actorType"],
  actorDisplayName: string | null = null,
): HistoryEvent {
  seq += 1;
  return {
    seq,
    occurredAt,
    eventType,
    actorType,
    actorAccountId: null,
    actorDisplayName,
    details: [],
  };
}

describe("the activity of a record", () => {
  it("says « Aujourd’hui », a day of this year without it, another year with it", () => {
    expect(dayWords("2026-11-24T11:00:00.000Z", NOW)).toBe(t.today);
    expect(dayWords("2026-11-20T12:00:00.000Z", NOW)).toMatch(/^20 novembre$/);
    expect(dayWords("2025-11-20T12:00:00.000Z", NOW)).toMatch(/2025$/);
  });

  it("E06.1-CA10 words an event after its actor, or alone for the system, in sentences of a closed table, an unknown code never shown", () => {
    const agent = eventItemOf(
      event("account.corrected", "2026-11-24T10:00:00.000Z", "agent", "Lou"),
      "advertiser",
    );
    expect(agent).toEqual({
      time: formatTime("2026-11-24T10:00:00.000Z"),
      actor: "Lou",
      text: t.events["account.corrected"]?.actor,
    });
    const member = eventItemOf(
      event("lead.created", "2026-11-24T10:00:00.000Z", "member"),
      "advertiser",
    );
    expect(member.actor).toBe(t.brand);
    const unknown = eventItemOf(
      event("some.future_code", "2026-11-24T10:00:00.000Z", "system"),
      "creator",
    );
    expect(unknown.actor).toBeUndefined();
    expect(unknown.text).toBe(t.other.alone);
    expect(JSON.stringify(unknown)).not.toContain("some.future_code");
  });

  it("groups by day and folds the reads apart, counted per person, without a total (D93)", () => {
    const view = activityOf(
      [
        event(RECORD_READ_EVENT, "2026-11-24T11:00:00.000Z", "agent", "Julien"),
        event("account.corrected", "2026-11-24T10:30:00.000Z", "agent", "Lou"),
        event(RECORD_READ_EVENT, "2026-11-24T10:00:00.000Z", "agent", "Sami"),
        event(RECORD_READ_EVENT, "2026-11-24T09:00:00.000Z", "agent", "Julien"),
        event("lead.created", "2026-11-20T12:00:00.000Z", "member"),
      ],
      "advertiser",
      NOW,
    );
    expect(view.days.map((day) => day.items.length)).toEqual([1, 1]);
    expect(view.days[0]?.day).toBe(t.today);
    expect(view.reads).toEqual([
      { day: t.today, text: "Julien (2), Sami (1)" },
    ]);
  });
});
