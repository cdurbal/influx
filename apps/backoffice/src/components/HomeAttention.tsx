// « À traiter maintenant » (E04.1-S24 to S29): the entries past their deadline, then those the caller
// holds, each a link to its decision. Read only: following a link is the gesture that takes an entry
// (ruj-fiche invariant 4), and no link is fetched ahead.
import type {
  AttentionItem,
  QueueAttentionResponse,
  QueueOverviewResponse,
} from "@influx/contracts/backoffice-queues";
import Link from "next/link";
import type { ReactNode } from "react";
import { messages } from "@/messages/fr";
import {
  entryHrefOf,
  isRailQueue,
  sectionOfQueue,
  type RailQueueCode,
  type SectionKey,
} from "./bo-nav";
import { ErrorNotice } from "./ErrorNotice";
import {
  BLOCK_CLASSES,
  ICON_CLASSES,
  LATE_CLASSES,
  LINE_CLASSES,
  LINE_LINK_CLASSES,
  LINES_CLASSES,
  SECONDARY_CLASSES,
  TWO_COLUMNS_CLASSES,
} from "./home-classes";
import { ageWords } from "./home-view";
import { HomeSkeleton } from "./HomeSkeleton";
import { CircleCheckIcon, FlagIcon } from "./ui/icons";
import { Section } from "./ui/Section";
import type { Block } from "./use-block";
import { formatTime } from "./view-model";

const t = messages.home.attention;

/** A line of a queue that has a screen of the rail (queue 8 has none before L4C 04). */
type RailItem = AttentionItem & { queue: RailQueueCode };

function isRailItem(item: AttentionItem): item is RailItem {
  return isRailQueue(item.queue);
}

/** The queue of an entry, under its short name of the rail. */
function queueName(queue: RailQueueCode): string {
  const key = sectionOfQueue(queue);
  const short: Partial<Record<SectionKey, string>> = messages.nav.rail;
  return short[key] ?? messages.nav[key];
}

function Line({ item, when }: { item: RailItem; when: ReactNode }) {
  return (
    <li className={LINE_CLASSES}>
      <span className="min-w-0 flex-1">
        <Link
          href={entryHrefOf(item.queue, item.entryId)}
          prefetch={false}
          className={LINE_LINK_CLASSES}
        >
          {item.label ?? t.unnamed}
        </Link>{" "}
        <span className="text-text-secondary">
          {t.inQueue(queueName(item.queue))}
        </span>
      </span>
      {when}
    </li>
  );
}

function Lists({
  data,
  totals,
}: {
  data: QueueAttentionResponse;
  totals: QueueOverviewResponse["totals"] | undefined;
}) {
  const { asOf } = data;
  const overdue = {
    ...data.overdue,
    items: data.overdue.items.filter(isRailItem),
  };
  const claims = {
    ...data.claims,
    items: data.claims.items.filter(isRailItem),
  };
  if (overdue.items.length === 0 && claims.items.length === 0) {
    return (
      <p className={`flex items-center gap-2 ${SECONDARY_CLASSES}`}>
        <CircleCheckIcon
          aria-hidden="true"
          className={`${ICON_CLASSES} text-feedback-success-icon`}
        />
        {t.calm}
      </p>
    );
  }
  // The block is cut at 20: the number of all the late entries is then the served total.
  const late = overdue.more
    ? Math.max(overdue.items.length, totals?.overdue ?? 0)
    : overdue.items.length;
  return (
    <div className={TWO_COLUMNS_CLASSES}>
      {overdue.items.length === 0 ? null : (
        <div className={BLOCK_CLASSES}>
          <p className={LATE_CLASSES}>
            <FlagIcon aria-hidden="true" className={ICON_CLASSES} />
            {t.late(late)}
          </p>
          <ul className={LINES_CLASSES}>
            {overdue.items.map((item) => (
              <Line
                key={`${item.queue}-${item.entryId}`}
                item={item}
                when={
                  <span className={`${LATE_CLASSES} tabular-nums`}>
                    {t.since(ageWords(item.slaDueAt, asOf))}
                  </span>
                }
              />
            ))}
          </ul>
          {overdue.more ? (
            <p className={SECONDARY_CLASSES}>{t.moreLate}</p>
          ) : null}
        </div>
      )}
      {claims.items.length === 0 ? null : (
        <div className={BLOCK_CLASSES}>
          <p className={SECONDARY_CLASSES}>{t.claims(claims.items.length)}</p>
          <ul className={LINES_CLASSES}>
            {claims.items.map((item) => (
              <Line
                key={`${item.queue}-${item.entryId}`}
                item={item}
                when={
                  item.claimedAt === null ? null : (
                    <span className="tabular-nums text-text-secondary">
                      {t.takenAt(formatTime(item.claimedAt))}
                    </span>
                  )
                }
              />
            ))}
          </ul>
          {claims.more ? (
            <p className={SECONDARY_CLASSES}>{t.moreClaims}</p>
          ) : null}
        </div>
      )}
    </div>
  );
}

export function HomeAttention({
  attention,
  totals,
}: {
  attention: Block<QueueAttentionResponse>;
  totals: QueueOverviewResponse["totals"] | undefined;
}) {
  return (
    <Section variant="bo" title={t.title}>
      {attention.data !== null ? (
        <Lists data={attention.data} totals={totals} />
      ) : attention.failed ? (
        <ErrorNotice>{t.error}</ErrorNotice>
      ) : (
        <HomeSkeleton />
      )}
    </Section>
  );
}
