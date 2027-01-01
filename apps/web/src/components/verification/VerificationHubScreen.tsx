"use client";

// « Mes réseaux », formerly « Mes vérifications » (D107; docs/mvp/17 §5.3, C3; 22-refonte-ux-ui E14.1; 07 RG140 to
// RG155; 08 RG4, RG11 to RG13, RG56, RG57, RG73, RG77, RG93; jalons/ruh/recette-fondateur-6.md § Conception a): the
// actions that are due, one section per network line with its two rows, « Compte » and « Audience », each saying the
// state of its data and of its verification in short badges (D34: the sentences in a tip, word for word), « Modifier »
// to the page of the line in the profile, and the sentence a brand reads beside a badge. A visit reads and never writes
// (E14-Q2): a request is opened at a button only, then the journey takes it. The page of a creator: any other role
// finds no such page. This file draws; what each section says and offers is verification-hub-view.ts. No amount, rate,
// net or price (D78); no identifier of a network account in an address (J4S-7, D60): the code of the line only.
import type {
  ContestableDecision,
  OwnBadge,
} from "@influx/contracts/verification";
import { notFound } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import {
  ACCOUNT_BACK_LINK_CLASSES,
  BACK_ICON_CLASSES,
  INLINE_LINK_CLASSES,
} from "@/components/account/account-classes";
import { useOnline } from "@/components/auth/use-online";
import { formatFiguresDate } from "@/components/creator-profile/creator-networks-view";
import { useMember } from "@/components/member/member-context";
import { actionLinkClasses } from "@/components/member/ui/action-link-classes";
import { Button } from "@/components/member/ui/Button";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { InfoTip } from "@/components/member/ui/InfoTip";
import { NetworkIcon } from "@/components/member/ui/NetworkIcon";
import { Notice } from "@/components/member/ui/Notice";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { VerifiedBadge } from "@/components/member/ui/VerifiedBadge";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { cn } from "@/components/ui/class-names";
import {
  ChevronLeftIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  ClockIcon,
  PlusIcon,
  StarIcon,
  TriangleAlertIcon,
} from "@/components/ui/icons";
import {
  CreatorScoresSection,
  SCORES_ANCHOR,
} from "@/components/social/CreatorScoresSection";
import { SocialConnectionBlock } from "@/components/social/SocialConnectionBlock";
import { YOUTUBE_NETWORK_CODE } from "@/components/social/social-connection-view";
import {
  useSocialConnections,
  type SocialConnectionsState,
} from "@/components/social/use-social-connections";
import { Link, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  appealHref,
  audienceJourneyHref,
  memberPageHref,
  memberStepHref,
  memberStepNetworkHref,
  ownershipJourneyHref,
  withProfileOrigin,
  type AppealTarget,
} from "@/lib/member-paths";
import {
  revocationViewOf,
  targetOfDecision,
  targetOfDispute,
} from "./dispute-view";
import { FailureNotice, useNetworkName } from "./JourneyParts";
import { useGestureRunner, type GestureRunner } from "./use-gesture-runner";
import { useVerificationHub } from "./use-verification-hub";
import { openVerificationRequest } from "./verification-api";
import {
  networksPageOf,
  sectionOfAnchor,
  shortBadgesOf,
  type HubAction,
  type HubDue,
  type HubRow,
  type HubShortBadge,
  type NetworksProfile,
  type NetworksSection,
} from "./verification-hub-view";
import {
  AUDIENCE_CTA_KEYS,
  badgeKeysOf,
  badgeNoticeOf,
  formatCalendarDay,
  formatVerificationDate,
  isRenewable,
  refusalViewOf,
} from "./verification-view";

/** The step of the networks in the wizard of the profile (RU-32), and the step of the audiences (D107). */
const NETWORKS_STEP = 3;
const AUDIENCE_STEP = 4;
/** Where « Modifier » and « Ajouter un réseau » come from: « Mes réseaux », which the step leads back to (RG152). */
const FROM_NETWORKS = "networks";

const SECTION_CLASSES =
  "flex flex-col gap-3 border-t-(length:--border-width-thin) border-border-default pt-5";
const SECTION_HEAD_CLASSES = "flex flex-wrap items-center gap-x-3 gap-y-1";
const SECTION_TITLE_CLASSES = cn(
  CARD_TITLE,
  "flex flex-wrap items-center gap-x-2 gap-y-1 text-text-primary",
);
const HANDLE_CLASSES =
  "font-base text-sm font-regular break-all text-text-secondary";
const PRIMARY_MARK_CLASSES =
  "inline-flex items-center gap-1 text-xs font-semibold text-text-secondary";
const PRIMARY_STAR_CLASSES = "size-(--size-icon-star) fill-current";
// at 375 px the label, the badges and the action stacked; from `sm`, three columns (D107)
const ROW_CLASSES =
  "grid grid-cols-[minmax(0,1fr)] items-start gap-x-4 gap-y-2 border-t-(length:--border-width-thin) border-border-subtle py-3 first-of-type:border-t-0 sm:grid-cols-[var(--size-property-label-reading-compact)_minmax(0,1fr)_auto]";
const LEVEL_CLASSES = "text-sm font-semibold text-text-secondary";
const VALUE_CLASSES =
  "flex min-w-0 flex-col items-start gap-2 text-sm text-text-primary";
const BADGES_CLASSES = "flex flex-wrap items-center gap-2";
const BLOCK_CLASSES = "flex flex-col items-start gap-2";
const WHY_CLASSES = "text-text-secondary";
const ACTIONS_CLASSES = "flex flex-wrap items-center gap-x-4 gap-y-2";
const TEXT_LINK_CLASSES = cn(
  INLINE_LINK_CLASSES,
  "inline-flex min-h-(--size-touch-target) items-center",
);

/** The page of a creator; any other role finds a page that does not exist (18 T14.3, T14.4). */
export function VerificationHubScreen() {
  const { me } = useMember();
  if (me.role !== "creator") {
    notFound();
  }
  return <HubView />;
}

function HubView() {
  const t = useTranslations("verification");
  const tAccount = useTranslations("account");
  const locale = useLocale();
  const online = useOnline();
  const { signedOut } = useMember();
  const state = useVerificationHub({
    onSignedOut: () => signedOut(null),
    withProfile: true,
  });

  const back = (
    <Link
      href={memberPageHref("accountHub", locale)}
      className={ACCOUNT_BACK_LINK_CLASSES}
    >
      <span className="sr-only">{tAccount("hub.backPrefix")} </span>
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {tAccount("hub.back")}
    </Link>
  );

  let body: ReactNode;
  if (state.phase === "ready" && state.profile !== null) {
    body = <Hub state={state} profile={state.profile} />;
  } else if (state.phase === "unavailable") {
    body = (
      <div className={BLOCK_CLASSES}>
        <Notice tone="warning" announce={false}>
          {t("ownership.unavailable")}
        </Notice>
        <Button variant="secondary" onClick={() => void state.retry()}>
          {t("ownership.retry")}
        </Button>
      </div>
    );
  } else {
    body = <Skeleton shape="row" count={3} label={t("ownership.loading")} />;
  }

  return (
    <PageFrame variant="narrow">
      <PageHeader
        titleSize="section"
        title={t("hub.title")}
        above={back}
        lead={t("hub.lead")}
      />
      {online ? null : (
        <Notice tone="warning" announce={false}>
          {tAccount("offline")}
        </Notice>
      )}
      {body}
    </PageFrame>
  );
}

function Hub({
  state,
  profile,
}: {
  state: ReturnType<typeof useVerificationHub>;
  profile: NetworksProfile;
}) {
  const t = useTranslations("verification");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const { signedOut } = useMember();
  const runner = useGestureRunner<string>({
    reload: state.reload,
    onSignedOut: () => signedOut(null),
  });
  // the row (network/level) whose button was last pressed: a refused call is written under it
  const [asked, setAsked] = useState<string | null>(null);
  // the staleness of the figures is dated at the first draw (RG50), never again while the page is open
  const [now] = useState(() => new Date());
  const page = networksPageOf(
    state.networkLines,
    state.lines,
    state.disputes,
    profile,
    now,
  );
  const editable = page.frozen === null;
  // The official connection: one read for every YouTube line of the page; the notice of the return is written on the first
  const youtubeSections = page.sections.filter(
    (section) => section.networkCode === YOUTUBE_NETWORK_CODE,
  );
  const social = useSocialConnections({ enabled: youtubeSections.length > 0 });
  const noticeLineId = youtubeSections[0]?.lineId ?? null;
  const addHref = withProfileOrigin(
    memberStepHref("accountProfile", locale, NETWORKS_STEP),
    FROM_NETWORKS,
  );

  // Reached at the section of a line (`#reseau-<code>`, from the page of the line in the profile, 07 RG153): its title
  // takes the focus once drawn, the sections coming after the reads; a bare code of a network leads to its host line.
  // The section is resolved once, at the first draw: a later change of the page never moves the focus.
  const [arrivedAt] = useState(() =>
    typeof window === "undefined"
      ? null
      : (sectionOfAnchor(page, window.location.hash.slice(1))?.anchor ?? null),
  );
  useEffect(() => {
    if (arrivedAt !== null) {
      document.getElementById(arrivedAt)?.focus();
    }
  }, [arrivedAt]);

  /** The one write of this page, at the click: the request is opened, then its journey takes it. */
  const open = async (networkCode: string, level: HubRow["level"]) => {
    const gesture = gestureOf(networkCode, level);
    setAsked(gesture);
    const accepted = await runner.run(gesture, () =>
      openVerificationRequest(networkCode, level),
    );
    if (accepted) {
      router.push(
        level === "account_verified"
          ? ownershipJourneyHref(networkCode, locale)
          : audienceJourneyHref(networkCode, locale),
      );
    }
  };

  return (
    <>
      {page.frozen === null ? null : (
        <Notice tone="info" announce={false} data-networks-frozen="">
          {t("hub.frozen", { status: page.frozen })}
        </Notice>
      )}
      {page.due.length === 0 ? null : <DueBanner due={page.due} />}
      {page.sections.length === 0 ? (
        <EmptyState
          kind="empty"
          title={t("hub.empty.title")}
          body={t("hub.empty.text")}
          action={
            editable ? (
              <Link
                href={addHref}
                className={buttonClasses("secondary")}
                data-networks-add=""
              >
                {t("hub.add")}
              </Link>
            ) : undefined
          }
        />
      ) : (
        <>
          <Link
            href={`#${SCORES_ANCHOR}`}
            className={cn(actionLinkClasses("inline", true), "self-start")}
            data-networks-see-scores=""
          >
            {t("hub.seeScores")}
          </Link>
          {page.sections.map((section) => (
            <NetworkSection
              key={section.lineId}
              section={section}
              editable={editable}
              windowDays={state.disputes?.windowDays ?? null}
              runner={runner}
              asked={asked}
              social={social}
              showSocialNotice={section.lineId === noticeLineId}
              onOpen={(level) => void open(section.networkCode, level)}
            />
          ))}
          {editable ? (
            <Link
              href={addHref}
              className={cn(buttonClasses("secondary"), "self-start")}
              data-networks-add=""
            >
              <PlusIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
              {t("hub.add")}
            </Link>
          ) : null}
        </>
      )}
      <CreatorScoresSection />
      <p className="text-xs text-text-secondary">
        {t("hub.advertiserQuote", {
          sentence: t("verif.advertiser.disclaimer"),
        })}
      </p>
    </>
  );
}

/** The name of the gesture of a row, network then level: the failure of a click is written under its own button. */
const gestureOf = (networkCode: string, level: HubRow["level"]) =>
  `${networkCode}/${level}`;

function DueBanner({ due }: { due: readonly (HubDue & { anchor: string })[] }) {
  const t = useTranslations("verification");
  return (
    <Notice tone="warning" announce={false}>
      <p className="font-semibold">
        {t("hub.due.title", { count: due.length })}
      </p>
      <ul className="flex flex-col">
        {due.map((item) => (
          <li key={`${item.networkCode}:${item.level}`}>
            <DueLink due={item} />
          </li>
        ))}
      </ul>
    </Notice>
  );
}

/** One action that is due, a way to its network: the focus goes to the title of the section. */
function DueLink({ due }: { due: HubDue & { anchor: string } }) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const network = useNetworkName(due.networkCode);
  return (
    <a
      href={`#${due.anchor}`}
      className="inline-flex min-h-(--size-touch-target) items-center font-semibold underline underline-offset-2"
      onClick={() => document.getElementById(due.anchor)?.focus()}
    >
      {t(`hub.due.${due.key}`, {
        network,
        level: due.level,
        date: due.date === null ? "" : formatVerificationDate(due.date, locale),
      })}
    </a>
  );
}

type GestureProps = {
  /** The window to contest a decision, in days; null while the decisions are unread. */
  windowDays: number | null;
  runner: GestureRunner<string>;
  /** The row whose button was pressed last (`gestureOf`): its failure is written under it. */
  asked: string | null;
  onOpen: (level: HubRow["level"]) => void;
};

type SectionProps = GestureProps & {
  section: NetworksSection;
  /** The reads and gestures of the official connection, shared by the sections of the page. */
  social: SocialConnectionsState;
  /** The notice of the return of the consent screen is written under this section. */
  showSocialNotice: boolean;
  /** False while the profile is frozen: neither « Modifier » nor « Ajouter » (E03-Q13). */
  editable: boolean;
};

function NetworkSection({
  section,
  editable,
  social,
  showSocialNotice,
  ...gesture
}: SectionProps) {
  const t = useTranslations("verification");
  const tProfile = useTranslations("creatorProfile");
  const locale = useLocale() as AppLocale;
  const network = useNetworkName(section.networkCode);
  const editHref = (step: number) =>
    withProfileOrigin(
      memberStepNetworkHref("accountProfile", locale, step, section.param),
      FROM_NETWORKS,
    );
  return (
    <section
      aria-labelledby={section.anchor}
      data-network-section={section.param}
      // the line that speaks for its network carries its verification
      data-verification-line={
        section.account === null ? undefined : section.networkCode
      }
      className={SECTION_CLASSES}
    >
      <div className={SECTION_HEAD_CLASSES}>
        <h2 id={section.anchor} tabIndex={-1} className={SECTION_TITLE_CLASSES}>
          <NetworkIcon code={section.networkCode} />
          {network}{" "}
          <span className={HANDLE_CLASSES}>
            {section.handle ?? t("hub.section.noHandle")}
          </span>
        </h2>
        {section.isPrimary ? (
          <span className={PRIMARY_MARK_CLASSES} data-primary-mark="">
            <StarIcon aria-hidden="true" className={PRIMARY_STAR_CLASSES} />
            {tProfile("networks.primary.label")}
          </span>
        ) : null}
      </div>
      <div>
        <SectionRow
          level="account_verified"
          label={t("hub.row.account")}
          data={
            <>
              <AccountDataBadge section={section} />
              {section.inReview ? (
                <InfoTip tip={[t("hub.inReviewTip")]} data-in-review="">
                  <StatusBadge tone="info" icon={ClockIcon}>
                    {t("hub.inReview")}
                  </StatusBadge>
                </InfoTip>
              ) : null}
            </>
          }
          row={section.account}
          section={section}
          network={network}
          edit={
            editable
              ? {
                  href: editHref(NETWORKS_STEP),
                  label: t("hub.editAccount", { network }),
                }
              : null
          }
          {...gesture}
        />
        <SectionRow
          level="audience_verified"
          label={t("line.audience")}
          data={<AudienceDataBadge section={section} />}
          row={section.audience}
          section={section}
          network={network}
          edit={
            editable
              ? {
                  href: editHref(AUDIENCE_STEP),
                  label: t("hub.editAudience", { network }),
                }
              : null
          }
          {...gesture}
        />
      </div>
      {section.networkCode === YOUTUBE_NETWORK_CODE ? (
        <SocialConnectionBlock
          state={social}
          lineId={section.lineId}
          networkCode={section.networkCode}
          returnContext="networks_hub"
          shareHref={withProfileOrigin(
            memberStepNetworkHref(
              "accountProfile",
              locale,
              AUDIENCE_STEP,
              section.param,
            ),
            FROM_NETWORKS,
          )}
          titleAs="p"
          showNotice={showSocialNotice}
          className="border-t-(length:--border-width-thin) border-border-subtle pt-3"
        />
      ) : null}
    </section>
  );
}

/** The state of the data of an account, written (1.4.1): complete, to complete, or figures to update (RG50). */
function AccountDataBadge({ section }: { section: NetworksSection }) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale();
  if (section.dataState === "complete") {
    return (
      <StatusBadge
        tone="success"
        icon={CircleCheckIcon}
        data-data-state="complete"
      >
        {t("summary.complete")}
      </StatusBadge>
    );
  }
  if (section.dataState === "stale") {
    return (
      <InfoTip
        tip={[
          t("networks.state.stale", {
            date: formatFiguresDate(section.figuresMeasuredAt ?? "", locale),
          }),
        ]}
        data-data-state="stale"
      >
        <StatusBadge tone="warning" icon={ClockIcon}>
          {t("networks.state.staleShort")}
        </StatusBadge>
      </InfoTip>
    );
  }
  return (
    <StatusBadge
      tone="warning"
      icon={TriangleAlertIcon}
      data-data-state="incomplete"
    >
      {t("summary.incomplete")}
    </StatusBadge>
  );
}

/** The state of an audience, written: complete, to complete, or not filled in on an account where it is optional. */
function AudienceDataBadge({ section }: { section: NetworksSection }) {
  const t = useTranslations("creatorProfile");
  switch (section.audienceState) {
    case "complete":
      return (
        <StatusBadge
          tone="success"
          icon={CircleCheckIcon}
          data-data-state="complete"
        >
          {t("summary.complete")}
        </StatusBadge>
      );
    case "incomplete":
      return (
        <StatusBadge
          tone="warning"
          icon={TriangleAlertIcon}
          data-data-state="incomplete"
        >
          {t("summary.incomplete")}
        </StatusBadge>
      );
    case "empty":
      return (
        <InfoTip tip={[t("audience.state.emptyTip")]} data-data-state="empty">
          <StatusBadge tone="neutral" icon={CircleDashedIcon}>
            {t("audience.state.empty")}
          </StatusBadge>
        </InfoTip>
      );
  }
}

/**
 * A row of a section: its label, the state of its data, the short badges of its verification (on the line that speaks
 * for its network), what a refusal, a removal or a contest says under them, the gesture, and « Modifier ».
 */
function SectionRow({
  level,
  label,
  data,
  row,
  section,
  network,
  edit,
  windowDays,
  runner,
  asked,
  onOpen,
}: GestureProps & {
  level: HubRow["level"];
  label: string;
  data: ReactNode;
  row: HubRow | null;
  section: NetworksSection;
  network: string;
  edit: { href: string; label: string } | null;
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const networkCode = section.networkCode;
  return (
    <div className={ROW_CLASSES} data-verification-row={level}>
      {/* a label of its row, not a title: the section's h2 is the only heading of a line */}
      <p className={LEVEL_CLASSES}>{label}</p>
      <div className={VALUE_CLASSES}>
        <div className={BADGES_CLASSES}>
          {data}
          {row === null
            ? null
            : shortBadgesOf(row).map((badge) => (
                <ShortBadge
                  key={badge.kind}
                  badge={badge}
                  level={level}
                  network={network}
                />
              ))}
        </div>
        {row === null ? null : (
          <RowDetails
            row={row}
            network={network}
            networkCode={networkCode}
            primary={section.isPrimary}
            windowDays={windowDays}
            runner={runner}
            asked={asked}
            onOpen={onOpen}
            locale={locale}
          />
        )}
      </div>
      {edit === null ? null : (
        <Link
          href={edit.href}
          aria-label={edit.label}
          className={TEXT_LINK_CLASSES}
          data-networks-edit={level}
        >
          {t("hub.edit")}
        </Link>
      )}
    </div>
  );
}

/** What a verification row says under its badges: a removal, a refusal, the gesture, a failure, a contest. */
function RowDetails({
  row,
  network,
  networkCode,
  primary,
  windowDays,
  runner,
  asked,
  onOpen,
  locale,
}: GestureProps & {
  row: HubRow;
  network: string;
  networkCode: string;
  primary: boolean;
  locale: string;
}) {
  const t = useTranslations("verification");
  const { request, revocation, contestLinks, dispute, action } = row;
  const { underRevocation, withActions } = contestLinks;
  // a handle or a link to fill in is « Modifier »'s: the gesture of the row cedes to it (D107)
  const gesture = action === null || action.kind === "identify" ? null : action;
  return (
    <>
      {revocation === null ? null : <Revocation decision={revocation} />}
      {underRevocation === null || windowDays === null ? null : (
        <Contest
          decision={underRevocation}
          network={network}
          windowDays={windowDays}
        />
      )}
      {request?.kind === "refused" ? (
        <Refusal
          request={request}
          level={row.level}
          // the ownership stands for an audience that is asked again (RG12)
          established={action !== null}
        />
      ) : null}
      {gesture === null && withActions === null ? null : (
        <div className={ACTIONS_CLASSES}>
          {gesture === null ? null : (
            <RowGesture
              action={gesture}
              primary={primary}
              networkCode={networkCode}
              network={network}
              busy={runner.busy !== null}
              onOpen={() => onOpen(row.level)}
            />
          )}
          {withActions === null || windowDays === null ? null : (
            <Contest
              decision={withActions}
              network={network}
              windowDays={windowDays}
            />
          )}
        </div>
      )}
      {asked === gestureOf(networkCode, row.level) &&
      runner.failure !== null ? (
        <FailureNotice
          failure={runner.failure}
          since={
            request?.kind === "requested"
              ? formatVerificationDate(request.since, locale)
              : null
          }
        />
      ) : null}
      {dispute === null ? null : (
        <div className={BLOCK_CLASSES} data-dispute={dispute.state}>
          <p>
            {dispute.state === "open"
              ? t("appeal.state.open", {
                  date: formatVerificationDate(dispute.submittedAt, locale),
                })
              : dispute.state === "withdrawn"
                ? t("appeal.state.withdrawn")
                : t("appeal.state.decided", {
                    date: formatVerificationDate(
                      dispute.outcome?.decidedAt ?? dispute.submittedAt,
                      locale,
                    ),
                  })}
          </p>
          <AppealLink
            target={targetOfDispute(dispute)}
            network={network}
            label="appeal.see"
          />
        </div>
      )}
    </>
  );
}

/**
 * The sentences of a badge, as BadgeLine wrote them under it (frozen, word for word): its dated label, the notice of a
 * badge that waits for an action, what it states, and the deadline of a badge that may be renewed.
 */
function useBadgeTip(badge: OwnBadge, network: string): string[] {
  const t = useTranslations("verification");
  const locale = useLocale();
  const keys = badgeKeysOf(badge);
  if (keys === null) {
    return [];
  }
  const sentences = [
    t(keys.label, {
      network,
      date: formatVerificationDate(badge.grantedAt, locale),
    }),
  ];
  const notice = badgeNoticeOf(badge);
  if (notice !== null) {
    sentences.push(
      t(notice.key, {
        network,
        date:
          notice.date === null
            ? ""
            : formatVerificationDate(notice.date, locale),
      }),
    );
  }
  const periodKnown = badge.periodStart !== null && badge.periodEnd !== null;
  if (
    keys.help !== null &&
    (keys.help !== "verif.badge.audienceVerified.help" || periodKnown)
  ) {
    sentences.push(
      t(keys.help, {
        network,
        start:
          badge.periodStart === null
            ? ""
            : formatCalendarDay(badge.periodStart, locale),
        end:
          badge.periodEnd === null
            ? ""
            : formatCalendarDay(badge.periodEnd, locale),
      }),
    );
  }
  if (isRenewable(badge) && badge.expiresAt !== null) {
    sentences.push(
      t("verif.expiry.reminder", {
        date: formatVerificationDate(badge.expiresAt, locale),
      }),
    );
  }
  return sentences;
}

/** A badge of the network, short: the name of the badge or its state in two words, its sentences in the tip. */
function BadgeTip({
  badge,
  network,
  kind,
}: {
  badge: OwnBadge;
  network: string;
  kind: "verified" | "toRefresh" | "toReconfirm";
}) {
  const t = useTranslations("verification");
  const tip = useBadgeTip(badge, network);
  return (
    <InfoTip tip={tip} data-badge={badge.level} data-badge-state={badge.state}>
      {kind === "verified" ? (
        <VerifiedBadge
          text={t(
            badge.level === "audience_verified"
              ? "appeal.badgeName.audience_verified"
              : "appeal.badgeName.account_verified",
          )}
        />
      ) : (
        <StatusBadge tone="warning" icon={ClockIcon}>
          {t(`hub.badge.${kind}`)}
        </StatusBadge>
      )}
    </InfoTip>
  );
}

/** One short badge of a verification row (D34): the word and its form say the state, the sentence is in the tip. */
function ShortBadge({
  badge,
  level,
  network,
}: {
  badge: HubShortBadge;
  level: HubRow["level"];
  network: string;
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  switch (badge.kind) {
    case "verified":
    case "toRefresh":
    case "toReconfirm":
      return (
        <BadgeTip badge={badge.badge} network={network} kind={badge.kind} />
      );
    case "requested":
    case "started":
      return (
        <InfoTip
          tip={[
            t(`state.${badge.kind}`, {
              date: formatVerificationDate(badge.since, locale),
            }),
          ]}
          data-request-badge={badge.kind}
        >
          <StatusBadge tone="info" icon={ClockIcon}>
            {t(`hub.badge.${badge.kind}`)}
          </StatusBadge>
        </InfoTip>
      );
    case "expired":
      return (
        <InfoTip
          tip={[t("verif.request.expired")]}
          data-request-badge="expired"
        >
          <StatusBadge tone="warning" icon={ClockIcon}>
            {t("hub.badge.expired")}
          </StatusBadge>
        </InfoTip>
      );
    case "refused":
      return (
        <InfoTip
          tip={[
            t("state.refused", {
              date: formatVerificationDate(badge.decidedAt, locale),
            }),
          ]}
          data-request-badge="refused"
        >
          <StatusBadge tone="error" icon={CircleAlertIcon}>
            {t("hub.badge.refused")}
          </StatusBadge>
        </InfoTip>
      );
    case "revoked":
      return (
        <InfoTip
          tip={[
            t("hub.revokedOn", {
              date: formatVerificationDate(badge.decidedAt, locale),
            }),
          ]}
          data-request-badge="revoked"
        >
          <StatusBadge tone="error" icon={CircleAlertIcon}>
            {t("hub.badge.revoked")}
          </StatusBadge>
        </InfoTip>
      );
    case "notVerified":
      return (
        <InfoTip
          tip={[
            badge.why === "needIdentifier"
              ? t("line.needIdentifier")
              : t(`line.absent.${badge.why}`),
          ]}
          data-not-verified={badge.why}
        >
          <StatusBadge tone="neutral" icon={CircleDashedIcon}>
            {t("hub.badge.notVerified", {
              level: level === "audience_verified" ? "audience" : "account",
            })}
          </StatusBadge>
        </InfoTip>
      );
  }
}

/** A decision that may still be contested: its link, the window in days and the day it closes (RG77). */
function Contest({
  decision,
  network,
  windowDays,
}: {
  decision: ContestableDecision;
  network: string;
  windowDays: number;
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  return (
    <div className="flex flex-col items-start" data-contestable={decision.kind}>
      <AppealLink
        target={targetOfDecision(decision)}
        network={network}
        label="appeal.cta"
      />
      <p className="text-xs text-text-secondary" data-appeal-window="">
        {t("appeal.window", { days: windowDays })}
      </p>
      <p className="text-xs text-text-secondary">
        {t("appeal.until", {
          date: formatVerificationDate(decision.closesAt, locale),
        })}
      </p>
    </div>
  );
}

/**
 * The one gesture of a row: a button where the click opens a request, a link anywhere else (E14-Q2); the principal
 * variant on the main account (D107).
 */
function RowGesture({
  action,
  primary,
  networkCode,
  network,
  busy,
  onOpen,
}: {
  action: Exclude<HubAction, { kind: "identify" }>;
  primary: boolean;
  networkCode: string;
  network: string;
  busy: boolean;
  onOpen: () => void;
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const suffix = (
    <span className="sr-only"> {t("line.cta.on", { network })}</span>
  );
  const variant = primary ? "primary" : "secondary";
  if (action.kind === "open" || action.kind === "openAudience") {
    return (
      <Button
        variant={variant}
        onClick={onOpen}
        aria-disabled={busy}
        data-verification-action={action.label}
      >
        {action.kind === "open"
          ? t(`line.cta.${action.label}`)
          : t(AUDIENCE_CTA_KEYS[action.label])}
        {suffix}
      </Button>
    );
  }
  return (
    <Link
      href={
        action.kind === "ownership"
          ? ownershipJourneyHref(networkCode, locale)
          : audienceJourneyHref(networkCode, locale)
      }
      className={buttonClasses(variant)}
      data-verification-action={action.label}
    >
      {action.kind === "ownership"
        ? t(`line.cta.${action.label}`)
        : t(AUDIENCE_CTA_KEYS[action.label])}
      {suffix}
    </Link>
  );
}

function AppealLink({
  target,
  network,
  label,
}: {
  target: AppealTarget;
  network: string;
  label: "appeal.cta" | "appeal.see";
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  return (
    <Link
      href={appealHref(target, locale)}
      className={TEXT_LINK_CLASSES}
      data-appeal-link={target.kind}
    >
      {t(label)}
      <span className="sr-only"> {t("line.cta.on", { network })}</span>
    </Link>
  );
}

/**
 * A refusal under its row: its reason, the agent's own words and what can be done next (CA06); its date is the tip of
 * the short badge « Refusée ».
 */
function Refusal({
  request,
  level,
  established,
}: {
  request: Extract<NonNullable<HubRow["request"]>, { kind: "refused" }>;
  level: HubRow["level"];
  established: boolean;
}) {
  const t = useTranslations("verification");
  const { refusal } = request.state;
  const view = refusalViewOf(
    refusal,
    level === "account_verified"
      ? { level }
      : { level: "audience_verified", ownershipEstablished: established },
  );
  return (
    <div
      className={BLOCK_CLASSES}
      data-request="refused"
      data-reason={view.reason}
    >
      <p>{t(`refusal.reason.${view.reason}`)}</p>
      {view.agentMessage === null ? null : (
        <p>
          {view.reason === "other" ? null : (
            <span className="font-semibold">{t("refusal.agentMessage")} </span>
          )}
          <span data-agent-message="">{view.agentMessage}</span>
        </p>
      )}
      <p className={WHY_CLASSES}>{t(`refusal.next.${view.next}`)}</p>
      {view.contactToo && view.next !== "contact" ? (
        <p className={WHY_CLASSES}>{t("refusal.next.contact")}</p>
      ) : null}
    </div>
  );
}

/**
 * A badge removed, while its decision may be contested: the reason and the agent's message (RG73); its date is the tip
 * of the short badge « Badge retiré ».
 */
function Revocation({
  decision,
}: {
  decision: NonNullable<HubRow["revocation"]>;
}) {
  const t = useTranslations("verification");
  const view = revocationViewOf(decision);
  return (
    <div className={BLOCK_CLASSES} data-revocation={view.reason}>
      <p>
        {t("verif.revoked.notice", {
          reason: t(`revocation.reason.${view.reason}`),
        })}
      </p>
      {view.message === null ? null : (
        <p>
          <span className="font-semibold">{t("refusal.agentMessage")} </span>
          <span data-agent-message="">{view.message}</span>
        </p>
      )}
    </div>
  );
}
