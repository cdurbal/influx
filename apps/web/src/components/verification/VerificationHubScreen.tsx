"use client";

// "Mes vérifications" (docs/mvp/17 §5.3, C3; 22-refonte-ux-ui E14.1; 08 RG4, RG11 to RG13, RG56, RG57,
// RG73, RG77, RG93; jalons/rui, line 02): the actions that are due, one section per network with its two
// levels, and the sentence a brand reads beside a badge. A visit reads and never writes (E14-Q2): a
// request is opened at a button only, then the journey takes it. The page of a creator: any other role
// finds no such page. This file draws; what each row says and offers is verification-hub-view.ts. No
// amount, rate, net or price (D78); no identifier of a network account in an address (J4S-7).
import type { ContestableDecision } from "@influx/contracts/verification";
import { notFound } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import {
  ACCOUNT_BACK_LINK_CLASSES,
  BACK_ICON_CLASSES,
  INLINE_LINK_CLASSES,
} from "@/components/account/account-classes";
import { useOnline } from "@/components/auth/use-online";
import { useMember } from "@/components/member/member-context";
import { Button } from "@/components/member/ui/Button";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { Notice } from "@/components/member/ui/Notice";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { cn } from "@/components/ui/class-names";
import {
  ChevronLeftIcon,
  CircleAlertIcon,
  ClockIcon,
} from "@/components/ui/icons";
import { Link, useRouter } from "@/i18n/navigation";
import {
  appealHref,
  audienceJourneyHref,
  memberPageHref,
  memberStepHref,
  ownershipJourneyHref,
  type AppealTarget,
} from "@/lib/member-paths";
import { BadgeLine } from "./BadgeLine";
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
  hubOf,
  type HubAction,
  type HubDue,
  type HubRow,
  type HubSection,
} from "./verification-hub-view";
import {
  AUDIENCE_CTA_KEYS,
  formatVerificationDate,
  isRenewable,
  refusalViewOf,
} from "./verification-view";

/** Where the handle and the link of a network are filled in: the networks of the profile. */
/** The step of the networks in the wizard of the profile (RU-32), where a handle or a link is filled in. */
const NETWORKS_STEP = 3;

const SECTION_CLASSES =
  "flex flex-col gap-3 border-t-(length:--border-width-thin) border-border-default pt-5";
const SECTION_TITLE_CLASSES = cn(
  CARD_TITLE,
  "flex flex-wrap items-baseline gap-x-3 gap-y-1 text-text-primary",
);
const HANDLE_CLASSES =
  "font-base text-sm font-regular break-all text-text-secondary";
const ROW_CLASSES =
  "grid grid-cols-[minmax(0,1fr)] gap-x-4 gap-y-2 border-t-(length:--border-width-thin) border-border-subtle py-3 first-of-type:border-t-0 sm:grid-cols-[var(--size-property-label-reading-compact)_minmax(0,1fr)]";
const LEVEL_CLASSES = "text-sm font-semibold text-text-secondary";
const VALUE_CLASSES =
  "flex min-w-0 flex-col items-start gap-2 text-sm text-text-primary";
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
  const state = useVerificationHub({ onSignedOut: () => signedOut(null) });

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
  if (state.phase === "ready") {
    body = <Hub state={state} />;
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

function Hub({ state }: { state: ReturnType<typeof useVerificationHub> }) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const router = useRouter();
  const { signedOut } = useMember();
  const runner = useGestureRunner<string>({
    reload: state.reload,
    onSignedOut: () => signedOut(null),
  });
  // the row (network/level) whose button was last pressed: a refused call is written under it
  const [asked, setAsked] = useState<string | null>(null);
  const hub = hubOf(state.networkLines, state.lines, state.disputes);

  // Reached at the section of a network (`#reseau-<code>`, from the page of its network in the profile, 07 RG153): its
  // title takes the focus once drawn, the sections coming after the reads.
  useEffect(() => {
    const anchor = window.location.hash.slice(1);
    if (anchor.startsWith(ANCHOR_PREFIX)) {
      document.getElementById(anchor)?.focus();
    }
  }, []);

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
      {hub.due.length === 0 ? null : <DueBanner due={hub.due} />}
      {hub.sections.length === 0 ? (
        <EmptyState
          kind="empty"
          title={t("hub.empty.title")}
          body={t("hub.empty.text")}
          action={
            <Link
              href={memberStepHref("accountProfile", locale, NETWORKS_STEP)}
              className={buttonClasses("secondary")}
            >
              {t("hub.empty.cta")}
            </Link>
          }
        />
      ) : (
        hub.sections.map((section) => (
          <NetworkSection
            key={section.networkCode}
            section={section}
            windowDays={state.disputes?.windowDays ?? null}
            runner={runner}
            asked={asked}
            onOpen={(level) => void open(section.networkCode, level)}
          />
        ))
      )}
      <p className="text-xs text-text-secondary">
        {t("hub.advertiserQuote", {
          sentence: t("verif.advertiser.disclaimer"),
        })}
      </p>
    </>
  );
}

const ANCHOR_PREFIX = "reseau-";
const anchorOf = (networkCode: string) => `${ANCHOR_PREFIX}${networkCode}`;

/** The name of the gesture of a row, network then level: the failure of a click is written under its own button. */
const gestureOf = (networkCode: string, level: HubRow["level"]) =>
  `${networkCode}/${level}`;

function DueBanner({ due }: { due: readonly HubDue[] }) {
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
function DueLink({ due }: { due: HubDue }) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const network = useNetworkName(due.networkCode);
  return (
    <a
      href={`#${anchorOf(due.networkCode)}`}
      className="inline-flex min-h-(--size-touch-target) items-center font-semibold underline underline-offset-2"
      onClick={() =>
        document.getElementById(anchorOf(due.networkCode))?.focus()
      }
    >
      {t(`hub.due.${due.key}`, {
        network,
        level: due.level,
        date: due.date === null ? "" : formatVerificationDate(due.date, locale),
      })}
    </a>
  );
}

type SectionProps = {
  section: HubSection;
  /** The window to contest a decision, in days; null while the decisions are unread. */
  windowDays: number | null;
  runner: GestureRunner<string>;
  /** The row whose button was pressed last (`gestureOf`): its failure is written under it. */
  asked: string | null;
  onOpen: (level: HubRow["level"]) => void;
};

function NetworkSection({ section, ...row }: SectionProps) {
  const t = useTranslations("verification");
  const network = useNetworkName(section.networkCode);
  const titleId = anchorOf(section.networkCode);
  return (
    <section
      aria-labelledby={titleId}
      data-verification-line={section.networkCode}
      className={SECTION_CLASSES}
    >
      <h2 id={titleId} tabIndex={-1} className={SECTION_TITLE_CLASSES}>
        {network}{" "}
        <span className={HANDLE_CLASSES}>
          {section.handle ?? t("hub.section.noHandle")}
        </span>
      </h2>
      <div>
        {section.rows.map((item) => (
          <LevelBlock
            key={item.level}
            networkCode={section.networkCode}
            network={network}
            item={item}
            {...row}
          />
        ))}
      </div>
    </section>
  );
}

function LevelBlock({
  networkCode,
  network,
  item,
  windowDays,
  runner,
  asked,
  onOpen,
}: Omit<SectionProps, "section"> & {
  networkCode: string;
  network: string;
  item: HubRow;
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const { badge, request, revocation, contestLinks, dispute, action } = item;
  const { underRevocation, withActions } = contestLinks;
  return (
    <div className={ROW_CLASSES} data-verification-row={item.level}>
      {/* a label of its row, not a title: the section's h2 is the only heading of a network */}
      <p className={LEVEL_CLASSES}>
        {item.level === "account_verified"
          ? t("hub.level.account")
          : t("line.audience")}
      </p>
      <div className={VALUE_CLASSES}>
        {badge === null ? null : (
          <BadgeLine badge={badge} network={network} warning="state" />
        )}
        {badge !== null && isRenewable(badge) && badge.expiresAt !== null ? (
          <p>
            {t("verif.expiry.reminder", {
              date: formatVerificationDate(badge.expiresAt, locale),
            })}
          </p>
        ) : null}
        {revocation === null ? null : <Revocation decision={revocation} />}
        {underRevocation === null || windowDays === null ? null : (
          <Contest
            decision={underRevocation}
            network={network}
            windowDays={windowDays}
          />
        )}
        {request === null ? null : request.kind === "refused" ? (
          <Refusal
            request={request}
            level={item.level}
            // the ownership stands for an audience that is asked again (RG12)
            established={action !== null}
          />
        ) : request.kind === "codeExpired" ? (
          <div data-request="expired">
            <StatusBadge tone="warning" variant="text" icon={ClockIcon}>
              {t("verif.request.expired")}
            </StatusBadge>
          </div>
        ) : (
          <div data-request={request.kind}>
            <StatusBadge tone="info" icon={ClockIcon}>
              {t(
                request.kind === "requested"
                  ? "state.requested"
                  : "state.started",
                { date: formatVerificationDate(request.since, locale) },
              )}
            </StatusBadge>
          </div>
        )}
        {item.absent === null ? null : (
          <p className={WHY_CLASSES}>{t(`line.absent.${item.absent}`)}</p>
        )}
        {action?.kind === "identify" ? (
          <p className={WHY_CLASSES}>{t("line.needIdentifier")}</p>
        ) : null}
        {action === null && withActions === null ? null : (
          <div className={ACTIONS_CLASSES}>
            {action === null ? null : (
              <RowGesture
                action={action}
                primary={item.primary}
                networkCode={networkCode}
                network={network}
                busy={runner.busy !== null}
                onOpen={() => onOpen(item.level)}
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
        {asked === gestureOf(networkCode, item.level) &&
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
      </div>
    </div>
  );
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

/** The one gesture of a row: a button where the click opens a request, a link anywhere else (E14-Q2). */
function RowGesture({
  action,
  primary,
  networkCode,
  network,
  busy,
  onOpen,
}: {
  action: HubAction;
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
  if (action.kind === "identify") {
    return (
      <Link
        href={memberStepHref("accountProfile", locale, NETWORKS_STEP)}
        className={TEXT_LINK_CLASSES}
        data-verification-action="fillIdentifier"
      >
        {t("line.cta.fillIdentifier")}
        {suffix}
      </Link>
    );
  }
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

/** A refusal in its row: its date, its reason, the agent's own words and what can be done next (CA06). */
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
  const locale = useLocale();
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
      <StatusBadge tone="error" icon={CircleAlertIcon}>
        {t("state.refused", {
          date: formatVerificationDate(refusal.decidedAt, locale),
        })}
      </StatusBadge>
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

/** A badge removed, while its decision may be contested: the date, the reason, the agent's message (RG73). */
function Revocation({
  decision,
}: {
  decision: NonNullable<HubRow["revocation"]>;
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const view = revocationViewOf(decision);
  return (
    <div className={BLOCK_CLASSES} data-revocation={view.reason}>
      <StatusBadge tone="error" icon={CircleAlertIcon}>
        {t("hub.revokedOn", {
          date: formatVerificationDate(decision.decidedAt, locale),
        })}
      </StatusBadge>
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
