"use client";

// The column of properties of a record (C61; E06.1-S24 to S26; proto-bo-fiche-compte.html; 05 RG97, RG99 to RG101;
// 15 RG49; jalons/ruk/modele-archi.md §2, modele-po.md E06-Q11, E06-Q15): « Compte » (address and deliverability,
// registered name, consent and its source, the source of the sign-up and its UTM, the site of origin and « A connu
// INFLUXX par », the responsible salesperson and its history in a fold), then « Synchronisation » (each destination,
// its state with its icon, its cause in clear, its last attempt, its next one; the replay of a failed line under it,
// with its preview, its reason and its confirmation; a normal case says that it is not replayed). Words:
// account-record-view.ts; the replay panel is ReplayPanel.tsx, its call unchanged.
import {
  SYNC_DESTINATIONS,
  type AccountDetailResponse,
  type SyncDestination,
} from "@influx/contracts/backoffice-accounts";
import { useState } from "react";
import { messages } from "@/messages/fr";
import {
  accountPropertiesOf,
  ownershipLinesOf,
  sentenceInstant,
} from "./account-record-view";
import { ReplayPanel } from "./ReplayPanel";
import { Button } from "./ui/Button";
import { Disclosure } from "./ui/Disclosure";
import { CircleCheckIcon, RefreshCwIcon, TriangleAlertIcon } from "./ui/icons";
import { PropertyList } from "./ui/PropertyList";
import { Section } from "./ui/Section";

type Detail = AccountDetailResponse;

const a = messages.account;
const t = messages.accountRecord;

const SIDE_LIST_CLASSES = "break-words";
const SUB_CLASSES = "block text-text-tertiary";

export function AccountPropertiesGroup({
  detail,
  callerIsOwner,
}: {
  detail: Detail;
  /** The entries say that the caller is the responsible salesperson (RG36): « (vous) ». */
  callerIsOwner: boolean;
}) {
  return (
    <Section
      title={t.account.title}
      variant="bo"
      divider={false}
      data-record-group="account"
    >
      <PropertyList
        size="xs"
        labelWidth="compact"
        className={SIDE_LIST_CLASSES}
        items={accountPropertiesOf(detail, callerIsOwner).map((line) => ({
          label: line.label,
          value: line.value,
          sub:
            line.subs.length === 0 ? undefined : (
              <>
                {line.subs.map((sub) => (
                  <span key={sub} className={SUB_CLASSES}>
                    {sub}
                  </span>
                ))}
              </>
            ),
        }))}
      />
      {detail.ownership.length > 1 ? (
        <Disclosure variant="fold" summary={t.owners}>
          <ul className="flex flex-col gap-1 text-xs text-text-secondary">
            {ownershipLinesOf(detail.ownership).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Disclosure>
      ) : null}
    </Section>
  );
}

const STATE_CLASSES = {
  ok: "inline-flex items-center gap-1 font-semibold text-feedback-success-text",
  ko: "inline-flex items-center gap-1 font-semibold text-feedback-warning-text",
  plain: "inline-flex items-center gap-1 font-semibold text-text-primary",
};

export function AccountSyncGroup({
  detail,
  now,
  onReplayed,
}: {
  detail: Detail;
  now: Date;
  onReplayed: () => void;
}) {
  const [replaying, setReplaying] = useState<SyncDestination | null>(null);
  return (
    <Section title={a.sync} variant="bo" data-record-group="sync">
      <ul className="flex flex-col gap-2 text-xs">
        {SYNC_DESTINATIONS.map((destination) => {
          const status = detail.account.sync[destination];
          const tone =
            status.state === "synced"
              ? "ok"
              : status.state === "failed"
                ? "ko"
                : "plain";
          const Icon =
            tone === "ok"
              ? CircleCheckIcon
              : tone === "ko"
                ? TriangleAlertIcon
                : null;
          return (
            <li
              key={destination}
              className="grid grid-cols-(--grid-bo-sync) items-start gap-2"
            >
              <b className="font-display">
                {messages.destinations[destination]}
              </b>
              <span className="flex min-w-0 flex-col gap-1">
                <span className={STATE_CLASSES[tone]}>
                  {Icon === null ? null : (
                    <Icon
                      aria-hidden="true"
                      className="size-(--size-icon-sm) shrink-0"
                    />
                  )}
                  {messages.syncState[status.state]}
                </span>
                {status.cause === "synced" ? null : (
                  <span>
                    {status.setting === null
                      ? messages.syncCause[status.cause]
                      : messages.syncCauseWithSetting(
                          messages.syncCause[status.cause],
                          messages.syncSetting[status.setting],
                        )}
                  </span>
                )}
                {status.lastAttemptAt === null ? null : (
                  <span className="text-text-tertiary">
                    {a.lastAttempt(sentenceInstant(status.lastAttemptAt, now))}
                  </span>
                )}
                {status.retryAt === null ? null : (
                  <span className="text-text-tertiary">
                    {a.retryAt(sentenceInstant(status.retryAt, now))}
                  </span>
                )}
                {status.state === "failed" ? (
                  <Button
                    variant="text"
                    size="sm"
                    icon={<RefreshCwIcon className="size-(--size-icon-sm)" />}
                    className="self-start"
                    aria-expanded={replaying === destination}
                    onClick={() => setReplaying(destination)}
                  >
                    {messages.replay.unit(messages.destinations[destination])}
                  </Button>
                ) : status.state === "skipped" ? (
                  <span className="text-text-tertiary">{a.noReplay}</span>
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
      {replaying === null ? null : (
        <ReplayPanel
          pairs={[{ accountId: detail.account.id, destination: replaying }]}
          onCancel={() => setReplaying(null)}
          onDone={() => {
            setReplaying(null);
            onReplayed();
          }}
        />
      )}
    </Section>
  );
}
