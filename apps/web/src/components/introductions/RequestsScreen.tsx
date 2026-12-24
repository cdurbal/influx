"use client";

// « Demandes », M6 (docs/mvp/13 RG83, RG85, RG100, RG101, RG111; 17 §4.6; 03 C(18); D45, D48, D74, D78; jalons/l4b line 08;
// maquette mise-en-relation.js scrDemandes, validated in F): the requests a brand opened under « Mises en relation »,
// one card per request with the sentence of its state (the eight of RG100, « en attente » and « en cours d'examen » told
// alike, RG101), the delay that passed on the screen alone (RG111), the typed reason of INFLUXX to its initiator only, a
// neutral message when a party declined, the withdrawal confirmed and free at once. The creator is the alias alone
// (D45). « Ouvrir la conversation » is not drawn: the conversation is Lot 4 line L4F; the applications the brand received
// are L4D. No amount, no percentage (D48, D78). The state is use-requests.ts; nothing is decided here. A creator finds a
// page that does not exist.
import { notFound } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type ComponentType } from "react";
import { TEXT_LINK_CLASSES } from "@/components/auth/auth-classes";
import { useMember } from "@/components/member/member-context";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { Card } from "@/components/member/ui/Card";
import { Dialog } from "@/components/member/ui/Dialog";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { FilterBar } from "@/components/member/ui/FilterBar";
import { Notice } from "@/components/member/ui/Notice";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import {
  CHECKLIST_BAR_CLASSES,
  CHECKLIST_BAR_FILL_CLASSES,
} from "@/components/member/ui/activation-checklist-classes";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import type { StatusTone } from "@/components/member/ui/status-badge-classes";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import {
  ChevronLeftIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  ClockIcon,
  CloseIcon,
  HandshakeIcon,
  HourglassIcon,
  LockIcon,
} from "@/components/ui/icons";
import { BACK_ICON_CLASSES } from "@/components/account/account-classes";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  CAMPAIGN_PAGE,
  memberPageHref,
  memberPagePath,
} from "@/lib/member-paths";
import {
  isCapReached,
  meterPercentOf,
  type ActiveCounter,
  type Translate,
} from "./applications-view";
import {
  APPLICATION_ACTIONS_ROW_CLASSES,
  APPLICATION_CARD_CLASSES,
  APPLICATION_CARD_HEAD_CLASSES,
  APPLICATION_CARD_SUBJECT_CLASSES,
  APPLICATION_META_CLASSES,
  APPLICATION_STATE_TEXT_CLASSES,
  APPLICATIONS_COUNTER_CLASSES,
  APPLICATIONS_COUNTER_FIGURE_CLASSES,
  APPLICATIONS_COUNTER_ROW_CLASSES,
  APPLICATIONS_LIST_CLASSES,
  REQUEST_NOTE_CLASSES,
  REQUESTS_BACK_LINK_CLASSES,
} from "./introductions-classes";
import { dayTextOf } from "./introductions-view";
import {
  ALL_CAMPAIGNS,
  isStatusFilter,
  NO_CAMPAIGN,
  STATUS_FILTERS,
  stateTextOf,
  type RequestRow,
  type RequestState,
} from "./requests-view";
import { useRequests, type RequestsMemory } from "./use-requests";

type BadgeIcon = ComponentType<{
  className?: string;
  "aria-hidden"?: "true";
}>;

/** The badge of a state: its tone and its icon; the word is always written beside the icon (P7). */
const BADGES: Readonly<
  Record<RequestState, { tone: StatusTone; icon: BadgeIcon }>
> = {
  review: { tone: "info", icon: HourglassIcon },
  validated: { tone: "success", icon: CircleCheckIcon },
  open: { tone: "success", icon: HandshakeIcon },
  refused: { tone: "neutral", icon: CircleAlertIcon },
  declined: { tone: "neutral", icon: CircleAlertIcon },
  withdrawn: { tone: "neutral", icon: CloseIcon },
  closed: { tone: "neutral", icon: LockIcon },
};

/** The page of a brand; any other role finds a page that does not exist (18 T14.3, T14.4). */
export function RequestsScreen() {
  const { me } = useMember();
  if (me.role !== "advertiser") {
    notFound();
  }
  return <RequestsView />;
}

function RequestsView() {
  const t = useTranslations("introductions.requests");
  const locale = useLocale() as AppLocale;
  const announce = useAnnouncer();
  const titleRef = useRef<HTMLHeadingElement>(null);
  // A withdrawn card changes under the filter it was in: the title of the page takes the focus the opener loses.
  const focusTitle = useRef(false);
  const [flash, setFlash] = useState<string | null>(null);
  const memory = useRequests({
    onOutcome: (outcome) => {
      setFlash(
        t(outcome.kind === "withdrawn" ? "withdraw.done" : "withdraw.gone"),
      );
      announce(
        t(outcome.kind === "withdrawn" ? "withdraw.announce" : "withdraw.gone"),
      );
      focusTitle.current = true;
    },
  });

  useEffect(() => {
    if (focusTitle.current && memory.load.phase === "ready") {
      focusTitle.current = false;
      titleRef.current?.focus();
    }
  }, [memory.load]);

  // The screen reader hears « Retour à Mises en relation »; the eye sees « ‹ Mises en relation » (D74).
  const back = (
    <Link
      href={memberPageHref("advertiserRelations", locale)}
      className={REQUESTS_BACK_LINK_CLASSES}
    >
      <span className="sr-only">{t("backPrefix")} </span>
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {t("back")}
    </Link>
  );

  return (
    <PageFrame variant="narrow" data-requests="">
      <PageHeader
        title={t("title")}
        titleRef={titleRef}
        above={back}
        lead={t("lead")}
      />
      {flash === null ? null : (
        <Notice tone="success" announce={false} data-requests-flash="">
          {flash}
        </Notice>
      )}
      <Body memory={memory} />
      <WithdrawalDialog memory={memory} />
    </PageFrame>
  );
}

function Body({ memory }: { memory: RequestsMemory }) {
  const t = useTranslations("introductions.requests");
  const locale = useLocale() as AppLocale;
  if (memory.load.phase === "loading") {
    return <Skeleton shape="row" count={3} label={t("loading")} />;
  }
  if (memory.load.phase === "failed") {
    return (
      <EmptyState
        kind="error"
        title={t("failed")}
        action={
          <Button variant="secondary" onClick={() => void memory.reload()}>
            {t("retry")}
          </Button>
        }
      />
    );
  }
  if (memory.rows.length === 0) {
    return (
      <EmptyState
        kind="empty"
        title={t("empty.title")}
        body={t("empty.body")}
        action={
          <ActionLink
            variant="go"
            href={memberPagePath("advertiserCreators", locale)}
          >
            {t("empty.action")}
          </ActionLink>
        }
      />
    );
  }
  return <Requests memory={memory} />;
}

function Requests({ memory }: { memory: RequestsMemory }) {
  const t = useTranslations("introductions.requests");
  const listId = useId();
  return (
    <>
      {memory.counter === null ? null : (
        <CounterCard counter={memory.counter} />
      )}
      <FilterBar
        label={t("filters.label")}
        pills={[]}
        selects={[
          {
            id: "status",
            label: t("filters.status"),
            value: memory.status,
            options: STATUS_FILTERS.map((value) => ({
              value,
              label: t(`filters.statuses.${value}`),
            })),
            onChange: (value) => {
              if (isStatusFilter(value)) {
                memory.setStatus(value);
              }
            },
          },
          {
            id: "campaign",
            label: t("filters.campaign"),
            value: memory.campaign,
            options: [
              { value: ALL_CAMPAIGNS, label: t("filters.allCampaigns") },
              ...memory.campaigns.map((item) => ({
                value: item.id,
                label: item.title ?? t("untitled"),
              })),
              ...(memory.hasNoCampaign
                ? [{ value: NO_CAMPAIGN, label: t("noCampaign") }]
                : []),
            ],
            onChange: memory.setCampaign,
          },
        ]}
      />
      {memory.visible.length === 0 ? (
        <div data-requests-none="">
          <EmptyState
            kind="empty"
            title={t("filters.none")}
            action={
              <Button variant="secondary" onClick={memory.clearFilters}>
                {t("filters.clear")}
              </Button>
            }
          />
        </div>
      ) : (
        <ul
          id={listId}
          aria-label={t("listLabel")}
          className={APPLICATIONS_LIST_CLASSES}
          data-requests-list=""
        >
          {memory.visible.map((row) => (
            <RequestCard key={row.id} row={row} ask={memory.ask} />
          ))}
        </ul>
      )}
    </>
  );
}

/**
 * The counter of the requests that wait (P5): « 3 demandes en cours sur 10 », the bar that only illustrates it and, when
 * the cap is reached, the way out. The figure is the base's.
 */
function CounterCard({ counter }: { counter: ActiveCounter }) {
  const t = useTranslations("introductions.requests.counter");
  const valueText = t("value", { used: counter.used, cap: counter.cap });
  return (
    <Card
      as="section"
      aria-label={t("label")}
      className={APPLICATIONS_COUNTER_CLASSES}
      data-requests-counter=""
    >
      <div className={APPLICATIONS_COUNTER_ROW_CLASSES}>
        <span
          className={APPLICATIONS_COUNTER_FIGURE_CLASSES}
          data-requests-counter-value=""
        >
          {valueText}
        </span>
      </div>
      <div
        role="meter"
        aria-label={t("label")}
        aria-valuemin={0}
        aria-valuemax={counter.cap}
        aria-valuenow={counter.used}
        aria-valuetext={valueText}
      >
        <svg
          aria-hidden="true"
          focusable="false"
          className={CHECKLIST_BAR_CLASSES}
        >
          <rect
            width={`${meterPercentOf(counter)}%`}
            height="100%"
            className={CHECKLIST_BAR_FILL_CLASSES}
          />
        </svg>
      </div>
      {isCapReached(counter) ? (
        <Notice
          tone="warning"
          title={t("full")}
          announce={false}
          data-requests-full=""
        >
          {t("fullText")}
        </Notice>
      ) : null}
    </Card>
  );
}

/** One request: its creator's alias and campaign, its badge, the sentence of its state (RG100), its day and its gestures. */
function RequestCard({
  row,
  ask,
}: {
  row: RequestRow;
  ask: RequestsMemory["ask"];
}) {
  const t = useTranslations("introductions.requests");
  const locale = useLocale() as AppLocale;
  const translate: Translate = (key, values) =>
    t(key as Parameters<typeof t>[0], values);
  const day = (iso: string) => dayTextOf(iso, locale);
  const badge = BADGES[row.state];
  const tone: StatusTone = row.late ? "warning" : badge.tone;
  const campaign = row.campaignTitle ?? t("untitled");
  const subject =
    row.alias === null
      ? t("creatorErased")
      : t("creator", { alias: row.alias });
  const retryHref =
    row.alias === null
      ? memberPageHref("advertiserCreators", locale)
      : memberPageHref("advertiserCreatorProfile", locale, row.alias);
  return (
    <Card
      as="li"
      className={APPLICATION_CARD_CLASSES}
      data-request={row.state}
      data-request-id={row.id}
    >
      <div className={APPLICATION_CARD_HEAD_CLASSES}>
        <div className={APPLICATION_CARD_SUBJECT_CLASSES}>
          <h3 className={CARD_TITLE}>{subject}</h3>
          <p className={APPLICATION_META_CLASSES}>
            {row.campaignId === null ? (
              t("noCampaign")
            ) : (
              <Link
                href={memberPageHref(CAMPAIGN_PAGE, locale, row.campaignId)}
                className={TEXT_LINK_CLASSES}
              >
                {campaign}
              </Link>
            )}
          </p>
        </div>
        <StatusBadge
          tone={tone}
          icon={row.late ? ClockIcon : badge.icon}
          data-request-badge=""
        >
          {t(`badge.${row.state}`)}
        </StatusBadge>
      </div>
      <p className={APPLICATION_STATE_TEXT_CLASSES} data-request-state="">
        {stateTextOf(row, translate, day)}
      </p>
      {row.state === "validated" && row.acceptedAt !== null ? (
        <p className={APPLICATION_META_CLASSES} data-request-waiting="">
          {t("waitingOther", { date: day(row.acceptedAt) })}
        </p>
      ) : null}
      {row.submittedAt === null ? null : (
        <p className={APPLICATION_META_CLASSES} data-request-sent-on="">
          {t("sentOn", { date: day(row.submittedAt) })}
        </p>
      )}
      {row.state === "refused" && !row.correctable ? (
        <p className={REQUEST_NOTE_CLASSES} data-request-final="">
          {t("notCorrectable")}
        </p>
      ) : null}
      {row.withdrawable || row.correctable || row.detail ? (
        <div className={APPLICATION_ACTIONS_ROW_CLASSES}>
          {row.detail ? (
            <Link
              href={memberPageHref("introductionInvitation", locale, row.id)}
              aria-label={t("detailLabel", { subject })}
              className={buttonClasses("secondary")}
              data-request-detail=""
            >
              {t("detail")}
            </Link>
          ) : null}
          {row.correctable ? (
            <Link
              href={retryHref}
              aria-label={t("retryLabel", { subject })}
              className={buttonClasses("secondary")}
              data-request-retry=""
            >
              {t("retryAction")}
            </Link>
          ) : null}
          {row.withdrawable ? (
            <Button
              variant="text"
              aria-label={t("withdraw.actionLabel", { subject })}
              data-request-withdraw=""
              onClick={() => ask(row)}
            >
              {t("withdraw.action")}
            </Button>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}

/**
 * The confirmation of a withdrawal: what it does for the creator and for the counter; « Garder » first and focused,
 * « Retirer ma demande » last. A refusal is told inside it and removes nothing.
 */
function WithdrawalDialog({ memory }: { memory: RequestsMemory }) {
  const t = useTranslations("introductions.requests.withdraw");
  const cancelRef = useRef<HTMLButtonElement>(null);
  const { target, busy, failure } = memory;
  return (
    <Dialog
      open={target !== null}
      onClose={memory.cancel}
      title={t("title")}
      initialFocus={cancelRef}
      dismissible={!busy}
      data-requests-withdraw-dialog=""
      actions={
        <>
          <Button
            ref={cancelRef}
            variant="secondary"
            aria-disabled={busy || undefined}
            onClick={memory.cancel}
          >
            {t("cancel")}
          </Button>
          <Button
            variant="danger"
            busy={busy}
            busyLabel={t("busy")}
            onClick={() => void memory.confirm()}
          >
            {t("confirm")}
          </Button>
        </>
      }
    >
      {target === null ? undefined : (
        <div className="flex flex-col gap-3">
          <p>{t("lead")}</p>
          {failure === null ? null : <ErrorNotice>{t("failed")}</ErrorNotice>}
        </div>
      )}
    </Dialog>
  );
}
