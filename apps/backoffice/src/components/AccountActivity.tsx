"use client";

// « Activité » of a record (E06.1-S22, S23; proto-bo-fiche-compte.html; 15 RG40 amended by D111; D93): the events of
// the register served with the record, by day and in sentences, the reads of the record folded apart, per day and per
// person, without a total. « Événements plus anciens » reads the next page: a journaled read of the record, at the
// agent's gesture only. Words: account-activity-view.ts.
import type {
  AccountDetailResponse,
  HistoryEvent,
} from "@influx/contracts/backoffice-accounts";
import { messages } from "@/messages/fr";
import { activityOf } from "./account-activity-view";
import { Button } from "./ui/Button";
import { Section } from "./ui/Section";
import { Timeline } from "./ui/Timeline";

const t = messages.accountRecord.activity;

export function AccountActivity({
  role,
  events,
  nextBefore,
  moreBusy,
  onMore,
  now,
}: {
  role: AccountDetailResponse["account"]["role"];
  events: readonly HistoryEvent[];
  nextBefore: number | null;
  moreBusy: boolean;
  onMore: () => void;
  now: Date;
}) {
  const view = activityOf(events, role, now);
  return (
    <Section title={t.title} variant="bo" data-record-section="activity">
      <Timeline
        groups={view.days}
        reads={{
          summary: t.reads,
          items: view.reads.map((line) => ({
            time: line.day,
            text: line.text,
          })),
        }}
        emptyLabel={t.empty}
      />
      {nextBefore === null ? null : (
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          busy={moreBusy}
          onClick={onMore}
        >
          {messages.account.historyMore}
        </Button>
      )}
    </Section>
  );
}
