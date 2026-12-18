"use client";

// The blocks of the record of a campaign that only read (E17.1; proto-bo-campagne.html; docs/mvp/09 RG3, RG83,
// RG93, RG94; jalons/ruk/modele-po.md E17-Q04, Q06): « À traiter », the alerts, the campaign in four groups (the
// brief whole, its photos at the agent's gesture), the history, and in the column the cycle, the brand and the
// internal block (never read of a creator). No figure of money: the total budget is « non communiqué », the band
// is its label. Words and lines: campaign-record-page-view.ts and campaign-record-view.ts.
import type { CampaignRecordResponse } from "@influx/contracts/campaign-review";
import { messages } from "@/messages/fr";
import {
  alertItemsOf,
  brandProperties,
  calendarLines,
  cycleProperties,
  internalProperties,
  offerLines,
  todoOf,
  whoLines,
  workLines,
  type CampaignLine,
  type CampaignProperty,
  type CampaignTodo,
} from "./campaign-record-page-view";
import { entryHref, historyLines, openEntryIdOf } from "./campaign-record-view";
import { CampaignPhotosBlock } from "./CampaignPhotosBlock";
import { ActionLink } from "./ui/ActionLink";
import {
  ChevronRightIcon,
  CircleCheckIcon,
  CircleXIcon,
  ClockIcon,
  EyeOffIcon,
  FlagIcon,
  HourglassIcon,
  PencilIcon,
} from "./ui/icons";
import { PropertyList } from "./ui/PropertyList";
import { ReviewChecks } from "./ui/ReviewChecks";
import { RowList } from "./ui/RowList";
import { Section } from "./ui/Section";
import { Timeline } from "./ui/Timeline";

const t = messages.campaignRecord;

const SENTENCE_CLASSES = "flex items-start gap-2 text-sm text-text-secondary";
/** The end chevron of the mockup (`r-end`): at the end of the row, over the stretched link which it lets through. */
const CHEVRON_CLASSES =
  "pointer-events-none absolute top-2 right-2 size-(--size-icon-sm) text-text-secondary";
const LATE_CLASSES =
  "inline-flex items-center gap-1 font-semibold text-bo-sla-overdue-text";
const ICON_CLASSES = "mt-0.5 size-(--size-icon-sm) shrink-0";

const SENTENCE_ICONS = {
  done: {
    Icon: CircleCheckIcon,
    tone: "text-feedback-success-icon",
  },
  paused: { Icon: ClockIcon, tone: "text-feedback-warning-icon" },
  draft: { Icon: PencilIcon, tone: "" },
  rejected: { Icon: CircleXIcon, tone: "text-feedback-error-icon" },
  validation: { Icon: HourglassIcon, tone: "text-feedback-info-icon" },
};

function TodoBody({ todo }: { todo: CampaignTodo }) {
  if (todo.kind === "sentence") {
    const { Icon, tone } = SENTENCE_ICONS[todo.icon];
    return (
      <div className="flex flex-col gap-1">
        <p className={SENTENCE_CLASSES}>
          <Icon aria-hidden="true" className={`${ICON_CLASSES} ${tone}`} />
          {todo.text}
        </p>
        {todo.reason === null ? null : (
          <p className="text-sm text-text-primary">{todo.reason}</p>
        )}
      </div>
    );
  }
  return (
    <RowList
      variant="todo"
      label={t.sections.todo}
      items={[
        {
          id: todo.id,
          href: todo.href,
          title: todo.title,
          end: (
            <ChevronRightIcon aria-hidden="true" className={CHEVRON_CLASSES} />
          ),
          sub: (
            <span className="flex flex-wrap gap-x-3 gap-y-1 pr-6">
              {todo.sub.map((part) =>
                part.late ? (
                  <span key={part.key} className={LATE_CLASSES}>
                    <FlagIcon
                      aria-hidden="true"
                      className="size-(--size-icon-sm)"
                    />
                    {part.text}
                  </span>
                ) : (
                  <span key={part.key}>{part.text}</span>
                ),
              )}
            </span>
          ),
        },
      ]}
    />
  );
}

export function CampaignTodoSection({
  record,
}: {
  record: CampaignRecordResponse;
}) {
  const todo = todoOf(record);
  return (
    <Section
      variant="bo"
      title={t.sections.todo}
      count={todo.kind === "entry" ? "1" : undefined}
      data-record-section="todo"
    >
      <TodoBody todo={todo} />
    </Section>
  );
}

/** Drawn only where there is something to say: an alert or a campaign of the same brand that looks alike. */
export function CampaignAlerts({ record }: { record: CampaignRecordResponse }) {
  const items = alertItemsOf(record);
  if (items.length === 0) {
    return null;
  }
  const check = messages.queueReview.check;
  return (
    <Section
      variant="bo"
      title={t.sections.alerts}
      description={messages.campaignReview.alerts.intro}
      data-record-section="alerts"
    >
      <ReviewChecks
        items={items}
        labels={{
          changed: check.changed,
          before: check.before,
          reasons: check.reasonsMany,
        }}
      />
    </Section>
  );
}

function Lines({ lines }: { lines: readonly CampaignLine[] }) {
  return (
    <PropertyList
      labelWidth="summary"
      className="break-words max-sm:grid-cols-1"
      items={lines.map((line) => ({
        label: line.label,
        value:
          line.key === "brief" ? (
            <span data-campaign-brief className="whitespace-pre-wrap">
              {line.value}
            </span>
          ) : line.multiline ? (
            <span className="whitespace-pre-wrap">{line.value}</span>
          ) : (
            line.value
          ),
        empty: line.empty,
      }))}
    />
  );
}

export function CampaignOffer({
  record,
  onPhoto,
}: {
  record: CampaignRecordResponse;
  onPhoto: (photoId: string, image: Blob) => void;
}) {
  const version = record.cycle.snapshotVersion;
  return (
    <Section
      variant="bo"
      title={t.sections.offer}
      actions={
        version === null ? undefined : (
          <span className="text-xs text-text-tertiary">
            {t.offer.version(version)}
          </span>
        )
      }
      data-record-section="offer"
    >
      <Lines lines={offerLines(record.fields)} />
      <CampaignPhotosBlock
        campaignId={record.id}
        photos={record.fields.photos}
        reading={{ kind: "read", context: "campaign_record" }}
        onImage={onPhoto}
      />
    </Section>
  );
}

export function CampaignWork({ record }: { record: CampaignRecordResponse }) {
  return (
    <Section variant="bo" title={t.sections.work} data-record-section="work">
      <Lines lines={workLines(record.fields)} />
    </Section>
  );
}

export function CampaignWho({ record }: { record: CampaignRecordResponse }) {
  return (
    <Section variant="bo" title={t.sections.who} data-record-section="who">
      <Lines lines={whoLines(record.fields)} />
    </Section>
  );
}

export function CampaignCalendar({
  record,
}: {
  record: CampaignRecordResponse;
}) {
  return (
    <Section
      variant="bo"
      title={t.sections.calendar}
      data-record-section="calendar"
    >
      <Lines lines={calendarLines(record.fields)} />
    </Section>
  );
}

/** What was decided and what an agent did, the most recent first; an entry still open is opened from here too. */
export function CampaignHistory({
  record,
}: {
  record: CampaignRecordResponse;
}) {
  const entryId = openEntryIdOf(record);
  return (
    <Section
      variant="bo"
      title={t.sections.history}
      description={t.history.lead}
      data-record-section="history"
    >
      <Timeline
        groups={[
          {
            items: historyLines(record).map((line) => ({
              time: line.time,
              actor: line.actor ?? undefined,
              text: line.text,
            })),
          },
        ]}
        emptyLabel={t.history.empty}
      />
      {entryId === null ? null : (
        <ActionLink variant="go" dense href={entryHref(entryId)}>
          {t.history.openEntry}
        </ActionLink>
      )}
    </Section>
  );
}

function Properties({ items }: { items: readonly CampaignProperty[] }) {
  return (
    <PropertyList
      size="xs"
      labelWidth="compact"
      className="break-words"
      items={items.map((item) => ({
        label: item.label,
        value: item.value,
        empty: item.empty,
        sub: item.sub,
      }))}
    />
  );
}

/** The column: the state and its dates, the brand, the internal block (never read of a creator, 09 RG83). */
export function CampaignProperties({
  record,
}: {
  record: CampaignRecordResponse;
}) {
  return (
    <>
      <Section variant="bo" title={t.sections.cycle} data-record-group="cycle">
        <Properties items={cycleProperties(record)} />
      </Section>
      <Section variant="bo" title={t.sections.brand} data-record-group="brand">
        <Properties items={brandProperties(record)} />
      </Section>
      <Section
        variant="bo"
        title={
          <span className="inline-flex items-center gap-2">
            <EyeOffIcon aria-hidden="true" className="size-(--size-icon-sm)" />
            {t.sections.internal}
          </span>
        }
        data-record-group="internal"
      >
        <p className="text-xs text-text-secondary">{t.internal.lead}</p>
        <Properties items={internalProperties(record)} />
      </Section>
    </>
  );
}
