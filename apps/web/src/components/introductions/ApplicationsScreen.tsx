"use client";

// « Mes candidatures », C8 (docs/mvp/11 RG63, RG71 to RG81, CA63; 13 RG63; 17 §5.7; D45, D48, D78; jalons/l4b line 07;
// maquette mise-en-relation.js scrCandidatures, validated in F): the counter « n actives sur 10 » with its bar, the tabs
// Actives and Terminées, one card per application with the sentence of its state (the eight of RG71, « Envoyée » and
// « En cours d'examen » told alike, RG72), the delay that passed (RG73), a neutral reason for a refusal or a closure, no
// word that puts the decision on the brand (C(18)). The withdrawal is confirmed, free at once and returns the place to
// the counter. « Ouvrir la conversation » is not drawn: the conversation is Lot 4 line L4F. No amount, no percentage
// (D48, D78). The state is use-applications.ts; nothing is decided here. A brand finds a page that does not exist.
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
import { InfoTip } from "@/components/member/ui/InfoTip";
import { Notice } from "@/components/member/ui/Notice";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { SegmentedControl } from "@/components/member/ui/SegmentedControl";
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
  CircleAlertIcon,
  CircleCheckIcon,
  ClockIcon,
  CloseIcon,
  HandshakeIcon,
  HourglassIcon,
  InfoIcon,
  LockIcon,
  PenLineIcon,
} from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  CAMPAIGN_PAGE,
  CAMPAIGNS_PAGE,
  memberPageHref,
  memberPagePath,
} from "@/lib/member-paths";
import {
  meterPercentOf,
  isCapReached,
  stateLabelKeyOf,
  stateTextOf,
  type Translate,
  type ActiveCounter,
  type ApplicationRow,
  type ApplicationState,
} from "./applications-view";
import {
  ACTION_TIP_ICON_CLASSES,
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
  APPLICATIONS_PANEL_CLASSES,
} from "./introductions-classes";
import { useApplications, type ApplicationsMemory } from "./use-applications";
import { useApplicationWords } from "./use-application-words";

type BadgeIcon = ComponentType<{
  className?: string;
  "aria-hidden"?: "true";
}>;

/** The badge of a state: its tone and its icon; the word is always written beside the icon (P7). */
const BADGES: Readonly<
  Record<
    Exclude<ApplicationState, "in_review">,
    { tone: StatusTone; icon: BadgeIcon }
  >
> = {
  draft: { tone: "neutral", icon: PenLineIcon },
  sent: { tone: "info", icon: HourglassIcon },
  forwarded: { tone: "success", icon: CircleCheckIcon },
  open: { tone: "success", icon: HandshakeIcon },
  rejected: { tone: "neutral", icon: CircleAlertIcon },
  withdrawn: { tone: "neutral", icon: CloseIcon },
  closed: { tone: "neutral", icon: LockIcon },
};

/** The page of a creator; any other role finds a page that does not exist (18 T14.3, T14.4). */
export function ApplicationsScreen() {
  const { me } = useMember();
  if (me.role !== "creator") {
    notFound();
  }
  return <ApplicationsView />;
}

function ApplicationsView() {
  const t = useTranslations("introductions.applications");
  const announce = useAnnouncer();
  const titleRef = useRef<HTMLHeadingElement>(null);
  // A withdrawn card leaves the tab it was in: the title of the page takes the focus the opener loses, once drawn.
  const focusTitle = useRef(false);
  const [flash, setFlash] = useState<string | null>(null);
  const memory = useApplications({
    onOutcome: (outcome) => {
      const kind = outcome.kind === "withdrawn" ? "done" : "gone";
      setFlash(t(`withdraw.${kind}`));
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

  return (
    <PageFrame variant="narrow" data-applications="">
      <PageHeader title={t("title")} titleRef={titleRef} lead={t("lead")} />
      {flash === null ? null : (
        <Notice tone="success" announce={false} data-applications-flash="">
          {flash}
        </Notice>
      )}
      <Body memory={memory} />
      <WithdrawalDialog memory={memory} />
    </PageFrame>
  );
}

function Body({ memory }: { memory: ApplicationsMemory }) {
  const t = useTranslations("introductions.applications");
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
            href={memberPagePath(CAMPAIGNS_PAGE, locale)}
          >
            {t("empty.action")}
          </ActionLink>
        }
      />
    );
  }
  return <Applications memory={memory} />;
}

function Applications({ memory }: { memory: ApplicationsMemory }) {
  const t = useTranslations("introductions.applications");
  const panelId = useId();
  const rows = memory.tab === "active" ? memory.active : memory.done;
  return (
    <>
      {memory.counter === null ? null : (
        <CounterCard counter={memory.counter} />
      )}
      <SegmentedControl
        kind="tabs"
        label={t("tabs.label")}
        value={memory.tab}
        onChange={(value) =>
          memory.setTab(value === "done" ? "done" : "active")
        }
        options={[
          {
            value: "active",
            label: t("tabs.active"),
            count: memory.active.length,
            controls: panelId,
          },
          {
            value: "done",
            label: t("tabs.done"),
            count: memory.done.length,
            controls: panelId,
          },
        ]}
      />
      <div
        id={panelId}
        role="tabpanel"
        aria-label={t(memory.tab === "active" ? "tabs.active" : "tabs.done")}
        className={APPLICATIONS_PANEL_CLASSES}
        data-applications-panel={memory.tab}
      >
        {rows.length === 0 ? (
          <p className={APPLICATION_META_CLASSES} data-applications-empty="">
            {t(memory.tab === "active" ? "tabs.emptyActive" : "tabs.emptyDone")}
          </p>
        ) : (
          <ul className={APPLICATIONS_LIST_CLASSES}>
            {rows.map((row) => (
              <ApplicationCard key={row.id} row={row} ask={memory.ask} />
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

/**
 * The counter of the active applications (RG63): « 3 actives sur 10 », its tip on what counts, the bar that only
 * illustrates it, and, when the cap is reached, the way out. The figure is the base's.
 */
function CounterCard({ counter }: { counter: ActiveCounter }) {
  const t = useTranslations("introductions.applications.counter");
  const valueText = t("value", { used: counter.used, cap: counter.cap });
  return (
    <Card
      as="section"
      aria-label={t("label")}
      className={APPLICATIONS_COUNTER_CLASSES}
      data-applications-counter=""
    >
      <div className={APPLICATIONS_COUNTER_ROW_CLASSES}>
        <span
          className={APPLICATIONS_COUNTER_FIGURE_CLASSES}
          data-applications-counter-value=""
        >
          {valueText}
        </span>
        <InfoTip tip={[t("tip", { cap: counter.cap })]}>
          <InfoIcon aria-hidden="true" className={ACTION_TIP_ICON_CLASSES} />
          <span className="sr-only">{t("detail")}</span>
        </InfoTip>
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
          data-applications-full=""
        >
          {t("fullText")}
        </Notice>
      ) : null}
    </Card>
  );
}

/** One application: its campaign, its badge, the sentence of its state (RG71), its day and its gestures. */
function ApplicationCard({
  row,
  ask,
}: {
  row: ApplicationRow;
  ask: ApplicationsMemory["ask"];
}) {
  const t = useTranslations("introductions.applications");
  const locale = useLocale() as AppLocale;
  const words = useApplicationWords();
  const translate: Translate = (key, values) =>
    t(key as Parameters<typeof t>[0], values);
  const title = row.campaignTitle ?? t("untitled");
  const badge = BADGES[stateLabelKeyOf(row.state)];
  const tone: StatusTone = row.late ? "warning" : badge.tone;
  return (
    <Card
      as="li"
      className={APPLICATION_CARD_CLASSES}
      data-application={row.state}
      data-application-id={row.id}
    >
      <div className={APPLICATION_CARD_HEAD_CLASSES}>
        <div className={APPLICATION_CARD_SUBJECT_CLASSES}>
          <h3 className={CARD_TITLE}>
            {row.campaignId === null ? (
              title
            ) : (
              <Link
                href={memberPageHref(CAMPAIGN_PAGE, locale, row.campaignId)}
                className={TEXT_LINK_CLASSES}
              >
                {title}
              </Link>
            )}
          </h3>
          {row.brandName === null ? null : (
            <p className={APPLICATION_META_CLASSES}>{row.brandName}</p>
          )}
        </div>
        <StatusBadge
          tone={tone}
          icon={row.late ? ClockIcon : badge.icon}
          data-application-badge=""
        >
          {t(`badge.${stateLabelKeyOf(row.state)}`)}
        </StatusBadge>
      </div>
      <p className={APPLICATION_STATE_TEXT_CLASSES} data-application-state="">
        {stateTextOf(row, translate, words.day)}
      </p>
      {row.campaignRevisedOn === null ? null : (
        <p
          className={APPLICATION_META_CLASSES}
          data-application-campaign-revised=""
        >
          {t("campaignRevised", { date: words.day(row.campaignRevisedOn) })}
        </p>
      )}
      {row.state === "sent" && row.submittedAt !== null ? (
        <p className={APPLICATION_META_CLASSES} data-application-sent-on="">
          {t("sentOn", { date: words.day(row.submittedAt) })}
        </p>
      ) : null}
      {row.withdrawable || row.correctable || row.detail ? (
        <div className={APPLICATION_ACTIONS_ROW_CLASSES}>
          {row.detail ? (
            <Link
              href={memberPageHref("introductionInvitation", locale, row.id)}
              aria-label={t("detailLabel", { title })}
              className={buttonClasses("secondary")}
              data-application-detail=""
            >
              {t("detail")}
            </Link>
          ) : null}
          {row.correctable && row.campaignId !== null ? (
            <Link
              href={memberPageHref(
                "creatorApplication",
                locale,
                row.campaignId,
              )}
              aria-label={t("reapplyLabel", { title })}
              className={buttonClasses("secondary")}
              data-application-reapply=""
            >
              {t("reapply")}
            </Link>
          ) : null}
          {row.withdrawable ? (
            <Button
              variant="text"
              aria-label={t("withdraw.actionLabel", { title })}
              data-application-withdraw=""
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
 * The confirmation of a withdrawal: what it does for the brand and for the counter; « Garder » first and focused,
 * « Retirer ma candidature » last. A refusal is told inside it and removes nothing.
 */
function WithdrawalDialog({ memory }: { memory: ApplicationsMemory }) {
  const t = useTranslations("introductions.applications.withdraw");
  const cancelRef = useRef<HTMLButtonElement>(null);
  const { target, busy, failure } = memory;
  return (
    <Dialog
      open={target !== null}
      onClose={memory.cancel}
      title={t("title")}
      initialFocus={cancelRef}
      dismissible={!busy}
      data-applications-withdraw-dialog=""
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
