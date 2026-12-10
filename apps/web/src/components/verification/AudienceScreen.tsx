"use client";

// "Faire vérifier mon audience" (docs/mvp/17 §5.3, C3; 22-refonte-ux-ui E14.3; 08 §D, RG1, RG2, RG5, RG10, RG12,
// RG31 to RG36, RG85, RG87, RG95, RG96; jalons/l2e, commit 19, redrawn by jalons/rui, line 03): the evidence of the
// audience of ONE network line, on one page. The condition (« Compte vérifié » on the same network, RG12) is
// written before any button and no deposit is drawn without it; then what the badge states and does not state and
// what a brand will read, open, before the deposit (RG96); the deposit, where the instructions are the screen
// (RG87): the piece expected on the network (RG32), what must be seen, hidden, never asked, then the files, one
// per call, a file that fails never costing the others (RG95, CA67); then the follow-up: in review with the
// pieces read only, refused with its reason, what next and the contest, or granted with its date, its period, its
// source and the sentence on authenticity beside it (RG10). The screen is the API's own state read back and a
// visit writes nothing (E14-Q2); it grants nothing: an INFLUXX agent reads the figures himself and decides by hand
// (RG9). The page of a creator: any other role finds no such page. This file draws; the stages, the failures and
// the sizes are verification-view.ts, the gestures use-audience-journey.ts. No amount, rate, net or price (D78);
// no identifier of the account; the name of a file is never read, shown or sent (F0 Q4, RUI-S §3).
import {
  VERIFICATION_EVIDENCE_MIN_SIDE,
  type ContestableDecision,
  type OwnBadge,
  type OwnEvidence,
  type OwnRequest,
} from "@influx/contracts/verification";
import { notFound } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  BACK_ICON_CLASSES,
  BACK_LINK_CLASSES,
  INLINE_LINK_CLASSES,
} from "@/components/account/account-classes";
import { useOnline } from "@/components/auth/use-online";
import { useMember } from "@/components/member/member-context";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { CheckLists } from "@/components/member/ui/CheckLists";
import { FieldMessage } from "@/components/member/ui/FieldMessage";
import {
  FileUploadList,
  type FileUploadFile,
  type FileUploadListHandle,
} from "@/components/member/ui/FileUploadList";
import { Notice } from "@/components/member/ui/Notice";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { Section } from "@/components/member/ui/Section";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { VerifiedBadge } from "@/components/member/ui/VerifiedBadge";
import { MEMBER_FIELD_HELP_CLASSES } from "@/components/member/ui/field-classes";
import {
  sectionClasses,
  sectionTitleClasses,
} from "@/components/member/ui/section-classes";
import { cn } from "@/components/ui/class-names";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import {
  appealHref,
  memberPageHref,
  ownershipJourneyHref,
} from "@/lib/member-paths";
import { routing, type AppLocale } from "@/i18n/routing";
import { BadgeLine } from "./BadgeLine";
import { targetOfDecision } from "./dispute-view";
import { FailureNotice, useNetworkName } from "./JourneyParts";
import {
  useAudienceJourney,
  type AudienceJourneyGestures,
  type DepositAttempt,
} from "./use-audience-journey";
import { useCreatorVerification } from "./use-creator-verification";
import { refusalContestOf } from "./verification-hub-view";
import {
  EVIDENCE_MAX_MEBIBYTES,
  audienceJourneyOf,
  canRedepositAudience,
  doneUntilKeyOf,
  expectedPieceKeyOf,
  formatByteSize,
  formatDelay,
  formatVerificationDate,
  isCancellable,
  isOwnershipEstablished,
  isRenewable,
  levelRowOf,
  lineOfNetwork,
  ownershipHeadOf,
  pieceChangesOf,
  refusalViewOf,
  type AudienceJourney,
  type EvidenceFailure,
  type RowRequest,
} from "./verification-view";

const SENTENCE_CLASSES = "text-sm text-text-primary";
const ACTIONS_CLASSES = "flex flex-wrap items-center gap-3";
const BLOCK_CLASSES = "flex flex-col gap-3";
const STAGE_CLASSES = "flex flex-col gap-5";
const TITLE_CLASSES = cn(sectionTitleClasses("account"), "text-text-primary");
/** What the picker offers; the API reads the real type in the bytes and decides (08 RG34). */
const ACCEPTED_FORMATS = "image/png,image/jpeg,image/webp";

type TitleRef = RefObject<HTMLHeadingElement | null>;
type Translate = ReturnType<typeof useTranslations<"verification">>;

function localeOf(value: string): AppLocale {
  return (
    routing.locales.find((candidate) => candidate === value) ??
    routing.defaultLocale
  );
}

/** The page of a creator; any other role finds a page that does not exist (18 T14.3, T14.4). */
export function AudienceScreen({ networkCode }: { networkCode: string }) {
  const { me } = useMember();
  if (me.role !== "creator") {
    notFound();
  }
  return <AudienceView networkCode={networkCode} />;
}

function AudienceView({ networkCode }: { networkCode: string }) {
  const t = useTranslations("verification");
  const tAccount = useTranslations("account");
  const locale = useLocale();
  const online = useOnline();
  const { signedOut } = useMember();
  const verification = useCreatorVerification({
    onSignedOut: () => signedOut(null),
  });
  const gestures = useAudienceJourney({
    networkCode,
    reload: verification.reload,
    onSignedOut: () => signedOut(null),
  });
  const network = useNetworkName(networkCode);
  const pageTitle = useRef<HTMLHeadingElement>(null);

  const back = (
    <Link
      href={memberPageHref("accountVerifications", locale)}
      className={BACK_LINK_CLASSES}
    >
      <span className="sr-only">{t("ownership.backPrefix")} </span>
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {t("hub.title")}
    </Link>
  );

  const line =
    verification.phase === "ready"
      ? lineOfNetwork(verification.lines, networkCode)
      : null;
  if (verification.phase === "ready" && line === null) {
    // A network the creator holds no line on: the API says it too (T14).
    notFound();
  }
  const journey = line === null ? null : audienceJourneyOf(line);
  const ownership = line === null ? null : ownershipHeadOf(line);

  let body: ReactNode;
  if (line !== null && journey !== null) {
    const row = levelRowOf(line, "audience_verified");
    body = (
      <Journey
        network={network}
        networkCode={networkCode}
        journey={journey}
        sentSince={row.request?.kind === "requested" ? row.request.since : null}
        restartable={canRedepositAudience(row, isOwnershipEstablished(line))}
        contest={refusalContestOf(verification.disputes, networkCode, row)}
        gestures={gestures}
        pageTitle={pageTitle}
      />
    );
  } else if (verification.phase === "unavailable") {
    body = (
      <div className="flex flex-col items-start gap-3">
        <Notice tone="warning" announce={false}>
          {t("ownership.unavailable")}
        </Notice>
        <Button variant="secondary" onClick={() => void verification.retry()}>
          {t("ownership.retry")}
        </Button>
      </div>
    );
  } else {
    body = <Skeleton shape="line" count={3} label={t("ownership.loading")} />;
  }

  return (
    <PageFrame variant="narrow">
      <PageHeader
        titleSize="section"
        titleRef={pageTitle}
        title={t("audience.title", { network })}
        above={back}
        meta={
          ownership === null ? undefined : ownership.met ? (
            <OwnershipCondition badge={ownership.badge} network={network} />
          ) : (
            <BadgeLine
              badge={ownership.badge}
              network={network}
              warning="state"
            />
          )
        }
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

/** The condition met, under the title: « Compte vérifié — Instagram, le … », dated, then « condition remplie » (S01). */
function OwnershipCondition({
  badge,
  network,
}: {
  badge: OwnBadge;
  network: string;
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  return (
    <span
      className="flex flex-wrap items-center gap-2"
      data-condition="account_verified"
    >
      <VerifiedBadge
        text={t("verif.badge.accountVerified.label", {
          network,
          date: formatVerificationDate(badge.grantedAt, locale),
        })}
      />
      <span className="text-xs text-text-secondary">
        {t("audience.conditionMet")}
      </span>
    </span>
  );
}

function Journey({
  network,
  networkCode,
  journey,
  sentSince,
  restartable,
  contest,
  gestures,
  pageTitle,
}: {
  network: string;
  networkCode: string;
  journey: AudienceJourney;
  /** The date the open request was sent, for « une demande est déjà en cours depuis le … » (RG14). */
  sentSince: string | null;
  /** A new deposit may be asked under a refusal (`canRedepositAudience`). */
  restartable: boolean;
  /** The refusal written, while it may still be contested; null otherwise or while the decisions are unread. */
  contest: Extract<ContestableDecision, { kind: "refusal" }> | null;
  gestures: AudienceJourneyGestures;
  pageTitle: TitleRef;
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const announce = useAnnouncer();
  const { stage } = journey;

  // After a stage, the focus goes to the title of what is new (17 §2.2): the piece expected, the badge granted,
  // else the title of the page, the request sent being announced; not at the first draw, where the page keeps it.
  const title = useRef<HTMLHeadingElement>(null);
  const shown = useRef(stage);
  const sent = t("audience.sent.body");
  useEffect(() => {
    if (shown.current === stage) {
      return;
    }
    shown.current = stage;
    (stage === "deposit" || stage === "done"
      ? title
      : pageTitle
    ).current?.focus();
    if (stage === "sent") {
      announce(sent);
    }
  }, [stage, sent, announce, pageTitle]);

  const failure =
    gestures.failure === null ? null : (
      <FailureNotice
        failure={gestures.failure}
        since={
          sentSince === null ? null : formatVerificationDate(sentSince, locale)
        }
      />
    );

  switch (stage) {
    case "locked":
      return <LockedStage network={network} networkCode={networkCode} />;
    case "affirm":
      return journey.previous?.kind === "refused" ? (
        <div className={STAGE_CLASSES} data-step="affirm">
          {journey.refresh && journey.badge !== null ? (
            // a refused renewal takes nothing from the badge that stands (RUI-fix-2)
            <RefreshNotice badge={journey.badge} network={network} />
          ) : null}
          <Refusal
            previous={journey.previous}
            restartable={restartable}
            contest={contest}
            network={network}
            gestures={gestures}
          />
          {failure}
        </div>
      ) : (
        <AffirmStage
          network={network}
          journey={journey}
          gestures={gestures}
          failure={failure}
        />
      );
    case "deposit":
      return journey.request === null ? null : (
        <DepositStage
          network={network}
          networkCode={networkCode}
          journey={journey}
          request={journey.request}
          gestures={gestures}
          failure={failure}
          title={title}
        />
      );
    case "sent":
      return journey.request === null ? null : (
        <SentStage
          journey={journey}
          request={journey.request}
          gestures={gestures}
          failure={failure}
        />
      );
    case "done":
      return journey.badge === null ? null : (
        <div className={STAGE_CLASSES} data-step="done">
          <h2 ref={title} tabIndex={-1} className={TITLE_CLASSES}>
            {t("audience.done.title")}
          </h2>
          <BadgeLine badge={journey.badge} network={network} warning="state" />
          {journey.badge.expiresAt === null ? null : (
            <p className={SENTENCE_CLASSES}>
              {t(`audience.done.${doneUntilKeyOf(journey.badge)}`, {
                date: formatVerificationDate(journey.badge.expiresAt, locale),
              })}
            </p>
          )}
          {isRenewable(journey.badge) ? (
            // the reminder window is open (08 RG70 « J-15 », L2FU-2): the new deposit keeps the badge
            <div className={BLOCK_CLASSES}>
              <div>
                <Button
                  onClick={gestures.start}
                  aria-disabled={gestures.busy !== null}
                >
                  {t("audience.affirm.continueRefresh")}
                </Button>
              </div>
              {failure}
            </div>
          ) : null}
          <BackToVerifications />
        </div>
      );
  }
}

/** The condition, written before any button (RG12): the audience is verified on an account whose owner is known. */
function LockedStage({
  network,
  networkCode,
}: {
  network: string;
  networkCode: string;
}) {
  const t = useTranslations("verification");
  const locale = localeOf(useLocale());
  return (
    <div className="flex flex-col items-start gap-3">
      <Notice tone="info" announce={false} title={t("audience.locked.title")}>
        <span data-audience-locked="">
          {t("audience.locked.body", { network })}
        </span>
      </Notice>
      <Link
        href={ownershipJourneyHref(networkCode, locale)}
        className={buttonClasses("primary")}
      >
        {t("audience.locked.cta", { network })}
      </Link>
    </div>
  );
}

/** What the badge states and does not state, the four and all the negations, open (RG1, RG2, RG5; RUI-S §2). */
function Affirmation({ network }: { network: string }) {
  const t = useTranslations("verification");
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={BLOCK_CLASSES}>
      <h2 id={headingId} className="sr-only">
        {t("audience.affirm.title")}
      </h2>
      <p className={SENTENCE_CLASSES}>
        {t("audience.affirm.intro", { network })}
      </p>
      <CheckLists
        columns={[
          {
            title: t("audience.affirm.yesTitle"),
            tone: "yes",
            items: [
              t("audience.affirm.items.fact"),
              t("audience.affirm.items.evidence", { network }),
              t("audience.affirm.items.agent"),
              t("audience.affirm.items.date"),
            ],
          },
          {
            title: t("ownership.affirm.not.title"),
            tone: "no",
            items: [
              t("ownership.affirm.not.authenticity"),
              t("ownership.affirm.not.stability"),
              t("ownership.affirm.not.performance"),
              t("ownership.affirm.not.quality"),
              t("ownership.affirm.not.commitments"),
            ],
          },
        ]}
      />
    </section>
  );
}

/** What a brand will read of the badge, and what it never reads, before anything is deposited (RG89, RG90, RG96). */
function Preview({ network }: { network: string }) {
  const t = useTranslations("verification");
  const locale = useLocale();
  // The example date: today's, said to be an example; the real one is the day of the check.
  const [now] = useState(() => new Date());
  return (
    <Section variant="account" title={t("audience.preview.title")}>
      <div className="flex flex-col items-start gap-2" data-preview="">
        <VerifiedBadge
          text={t("verif.badge.audienceVerified.label", {
            network,
            date: formatVerificationDate(now.toISOString(), locale),
          })}
        />
        <p className={MEMBER_FIELD_HELP_CLASSES}>
          {t("audience.preview.help", { network })}
        </p>
        <p className={MEMBER_FIELD_HELP_CLASSES}>
          {t("audience.preview.example")}
        </p>
      </div>
      <CheckLists
        columns={[
          {
            title: t("audience.preview.public.title"),
            tone: "plain",
            items: [
              t("audience.preview.public.level"),
              t("audience.preview.public.date"),
              t("audience.preview.public.period"),
              t("audience.preview.public.source", { network }),
              t("audience.preview.public.bands"),
            ],
          },
          {
            title: t("audience.preview.internal.title"),
            tone: "plain",
            items: [
              t("audience.preview.internal.pieces"),
              t("audience.preview.internal.exact"),
              t("audience.preview.internal.gap"),
              t("audience.preview.internal.handle"),
              t("audience.preview.internal.agent"),
            ],
          },
        ]}
      />
    </Section>
  );
}

/** A badge to refresh, above what follows, with what a new deposit does (RUI-B §4). */
function RefreshNotice({
  badge,
  network,
}: {
  badge: OwnBadge;
  network: string;
}) {
  const t = useTranslations("verification");
  return (
    <div className={BLOCK_CLASSES}>
      <BadgeLine badge={badge} network={network} warning="state" />
      <p className={SENTENCE_CLASSES}>{t("audience.affirm.refresh")}</p>
    </div>
  );
}

/** Nothing asked yet: what the badge states, what the brands read, and only then the button (RG96, E14-Q2). */
function AffirmStage({
  network,
  journey,
  gestures,
  failure,
}: {
  network: string;
  journey: AudienceJourney;
  gestures: AudienceJourneyGestures;
  failure: ReactNode;
}) {
  const t = useTranslations("verification");
  const { badge, previous } = journey;
  return (
    <div className={STAGE_CLASSES} data-step="affirm">
      {journey.refresh && badge !== null ? (
        <RefreshNotice badge={badge} network={network} />
      ) : null}
      {previous?.kind === "expired" ? (
        <Notice tone="warning" announce={false} data-request="expired">
          {t("verif.request.expired")}
        </Notice>
      ) : null}
      <Affirmation network={network} />
      <p className={SENTENCE_CLASSES}>
        {t("audience.affirm.todo", { network })}
      </p>
      <Preview network={network} />
      <p className={MEMBER_FIELD_HELP_CLASSES}>
        {t("verif.evidence.freshness")}
      </p>
      <div className={BLOCK_CLASSES}>
        <div>
          <Button
            onClick={gestures.start}
            aria-disabled={gestures.busy !== null}
          >
            {journey.refresh
              ? t("audience.affirm.continueRefresh")
              : t("audience.affirm.continue")}
          </Button>
        </div>
        {failure}
      </div>
    </div>
  );
}

/** The last request refused: its date, its reason, the agent's words, what next, a new deposit and the contest (CA06). */
function Refusal({
  previous,
  restartable,
  contest,
  network,
  gestures,
}: {
  previous: Extract<RowRequest, { kind: "refused" }>;
  restartable: boolean;
  contest: Extract<ContestableDecision, { kind: "refusal" }> | null;
  network: string;
  gestures: AudienceJourneyGestures;
}) {
  const t = useTranslations("verification");
  const locale = localeOf(useLocale());
  const view = refusalViewOf(previous.refusal, {
    level: "audience_verified",
    ownershipEstablished: true,
  });
  return (
    <Notice
      tone="warning"
      announce={false}
      data-request="refused"
      data-reason={view.reason}
    >
      <div className="flex flex-col gap-2">
        <p className="font-semibold">
          {t("state.refused", {
            date: formatVerificationDate(previous.refusal.decidedAt, locale),
          })}
        </p>
        <p>{t(`refusal.reason.${view.reason}`)}</p>
        {view.agentMessage === null ? null : (
          <p>
            {view.reason === "other" ? null : (
              <span className="font-semibold">
                {t("refusal.agentMessage")}{" "}
              </span>
            )}
            <span data-agent-message="">{view.agentMessage}</span>
          </p>
        )}
        <p>{t(`refusal.next.${view.next}`)}</p>
        {view.contactToo && view.next !== "contact" ? (
          <p>{t("refusal.next.contact")}</p>
        ) : null}
        {!restartable && contest === null ? null : (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {restartable ? (
              <Button
                variant="secondary"
                onClick={gestures.start}
                aria-disabled={gestures.busy !== null}
                data-verification-action="restart"
              >
                {t("line.cta.audienceRestart")}
              </Button>
            ) : null}
            {contest === null ? null : (
              <span
                className="flex flex-wrap items-center gap-x-2"
                data-contestable="refusal"
              >
                <Link
                  href={appealHref(targetOfDecision(contest), locale)}
                  className={cn(
                    INLINE_LINK_CLASSES,
                    "inline-flex min-h-(--size-touch-target) items-center",
                  )}
                  data-appeal-link="refusal"
                >
                  {t("appeal.cta")}
                  <span className="sr-only">
                    {" "}
                    {t("line.cta.on", { network })}
                  </span>
                </Link>
                <span className="text-xs">
                  {t("appeal.until", {
                    date: formatVerificationDate(contest.closesAt, locale),
                  })}
                </span>
              </span>
            )}
          </div>
        )}
      </div>
    </Notice>
  );
}

/** « Capture 2 : 600 × 300 px, 34 ko »: the numbers of the stored piece, never its name (it has none). */
function pieceName(
  t: Translate,
  locale: string,
  piece: OwnEvidence,
  number: number,
): string {
  if (
    piece.width === null ||
    piece.height === null ||
    piece.byteSize === null
  ) {
    return t("audience.deposit.pieces.itemUnsized", { number });
  }
  return t("audience.deposit.pieces.item", {
    number,
    width: piece.width,
    height: piece.height,
    size: formatByteSize(piece.byteSize, locale),
  });
}

/** The message of a refused deposit, from its key; the delay of the quota is the API's `Retry-After`, said in words. */
function evidenceMessage(
  t: Translate,
  locale: string,
  failure: EvidenceFailure,
): string {
  switch (failure.key) {
    case "quota":
      return failure.retryAfterSeconds === null
        ? t("audience.errors.quota")
        : t("audience.errors.quotaDelay", {
            delay: formatDelay(failure.retryAfterSeconds, locale),
          });
    case "too_small":
      return t("audience.errors.too_small", {
        min: VERIFICATION_EVIDENCE_MIN_SIDE,
      });
    case "tooLarge":
      return t("audience.errors.tooLarge", { size: EVIDENCE_MAX_MEBIBYTES });
    default:
      return t(`audience.errors.${failure.key}`);
  }
}

const pieceLineId = (piece: OwnEvidence) => `audience-piece-${piece.id}`;
const attemptLineId = (attempt: DepositAttempt) =>
  `audience-attempt-${attempt.key}`;

/** The lines of C64: the pieces the API holds, then the files it does not hold yet; never the name of a file. */
function depositLines(
  t: Translate,
  locale: string,
  pieces: readonly OwnEvidence[],
  attempts: readonly DepositAttempt[],
  editable: boolean,
): FileUploadFile[] {
  const stored = pieces.map((piece, index): FileUploadFile => ({
    id: pieceLineId(piece),
    "data-piece": "",
    name: pieceName(t, locale, piece, index + 1),
    state: "done",
    detail: t("audience.deposit.pieces.deposited"),
    remove: editable
      ? {
          label: t("audience.deposit.pieces.remove"),
          accessibleName: t("audience.deposit.pieces.removeLabel", {
            number: index + 1,
          }),
        }
      : undefined,
  }));
  const waiting = attempts.map((attempt): FileUploadFile => {
    const { failure } = attempt;
    return {
      id: attemptLineId(attempt),
      "data-attempt": attempt.state,
      "data-failure-key": failure?.key,
      name: t("audience.deposit.attempt.name", {
        size: formatByteSize(attempt.size, locale),
      }),
      state: attempt.state === "failed" ? "failed" : "sending",
      detail: t(`audience.deposit.attempt.${attempt.state}`),
      error:
        failure === null ? undefined : (
          <span data-evidence-failure={failure.key}>
            {evidenceMessage(t, locale, failure)}
          </span>
        ),
      retry:
        attempt.state === "failed" && failure?.retryable === true
          ? { label: t("audience.deposit.attempt.retry") }
          : undefined,
      remove:
        attempt.state === "failed"
          ? { label: t("audience.deposit.attempt.dismiss") }
          : undefined,
    };
  });
  return [...stored, ...waiting];
}

/**
 * Says what changed in the files, once (C29): a piece the API now holds, a piece withdrawn, a file not taken. Not at
 * the first draw: the list read back is not news.
 */
function useDepositAnnouncements(
  pieces: readonly OwnEvidence[],
  attempts: readonly DepositAttempt[],
) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const announce = useAnnouncer();
  const ids = pieces.map((piece) => piece.id).join(" ");
  const lastIds = useRef(ids);
  useEffect(() => {
    const before = lastIds.current;
    lastIds.current = ids;
    if (before === ids) {
      return;
    }
    const changes = pieceChangesOf(
      before === "" ? [] : before.split(" "),
      ids === "" ? [] : ids.split(" "),
    );
    for (const number of changes.added) {
      announce(t("audience.deposit.pieces.announce.added", { number }));
    }
    for (const number of changes.removed) {
      announce(t("audience.deposit.pieces.announce.removed", { number }));
    }
  }, [ids, announce, t]);

  const told = useRef(new Set<number>());
  useEffect(() => {
    for (const attempt of attempts) {
      if (
        attempt.state === "failed" &&
        attempt.failure !== null &&
        !told.current.has(attempt.key)
      ) {
        told.current.add(attempt.key);
        announce(
          t("audience.deposit.pieces.announce.failed", {
            size: formatByteSize(attempt.size, locale),
            reason: evidenceMessage(t, locale, attempt.failure),
          }),
        );
      }
    }
  }, [attempts, announce, t, locale]);
}

/** The deposit: affirms, the piece expected and the instructions (RG87, RG32), the files (RG95), the send (CA05). */
function DepositStage({
  network,
  networkCode,
  journey,
  request,
  gestures,
  failure,
  title,
}: {
  network: string;
  networkCode: string;
  journey: AudienceJourney;
  request: OwnRequest;
  gestures: AudienceJourneyGestures;
  failure: ReactNode;
  title: TitleRef;
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const announce = useAnnouncer();
  const expectedId = useId();
  const helpId = useId();
  const list = useRef<FileUploadListHandle>(null);
  const busy = gestures.busy !== null;
  const { pieces, badge } = journey;
  const expected = expectedPieceKeyOf(networkCode);
  // « Envoyer » pressed with nothing to send: the reason under it, until a piece is there (CA05)
  const [tried, setTried] = useState(false);
  useDepositAnnouncements(pieces, gestures.attempts);

  const send = () => {
    if (busy) {
      return;
    }
    if (pieces.length > 0) {
      gestures.submit(request.id);
      return;
    }
    setTried(true);
    announce(t("audience.deposit.submitHelp"));
    // the focus on the action of the file not taken, else on « Ajouter »
    const failed = gestures.attempts.find(
      (attempt) => attempt.state === "failed",
    );
    if (
      failed === undefined ||
      !list.current?.focusAction(attemptLineId(failed))
    ) {
      list.current?.focusAdd();
    }
  };

  return (
    <div className={STAGE_CLASSES} data-step="deposit">
      {journey.refresh && badge !== null ? (
        <RefreshNotice badge={badge} network={network} />
      ) : null}
      <Affirmation network={network} />
      <Preview network={network} />
      <section
        aria-labelledby={expectedId}
        className={sectionClasses("account", true)}
      >
        <h2 id={expectedId} ref={title} tabIndex={-1} className={TITLE_CLASSES}>
          {t("audience.deposit.expected.title")}
        </h2>
        <p className={SENTENCE_CLASSES} data-expected={expected}>
          {t(`audience.deposit.expected.${expected}`, { network })}
        </p>
        <CheckLists
          data-instructions=""
          columns={[
            {
              title: t("audience.deposit.instructions.see.title"),
              tone: "yes",
              items: [t("audience.deposit.instructions.see.text")],
            },
            {
              title: t("audience.deposit.instructions.hide.title"),
              tone: "hide",
              items: [t("audience.deposit.instructions.hide.text")],
            },
            {
              title: t("audience.deposit.instructions.never.title"),
              tone: "no",
              items: [t("audience.deposit.instructions.never.text")],
            },
          ]}
        />
        <p className={MEMBER_FIELD_HELP_CLASSES}>
          {t("audience.deposit.instructions.why")}
        </p>
        <p className={SENTENCE_CLASSES}>
          {t("audience.deposit.expected.thirdParty")}
        </p>
        <p className={MEMBER_FIELD_HELP_CLASSES}>
          {t("verif.evidence.freshness")}
        </p>
      </section>
      <Section variant="account" title={t("audience.deposit.pieces.title")}>
        <p className={SENTENCE_CLASSES}>
          {t("audience.deposit.formats", { size: EVIDENCE_MAX_MEBIBYTES })}
        </p>
        <p className={MEMBER_FIELD_HELP_CLASSES}>
          {t("audience.deposit.private")}
        </p>
        <p className={MEMBER_FIELD_HELP_CLASSES}>
          {pieces.length === 0
            ? t("audience.deposit.pieces.none")
            : t("audience.deposit.pieces.count", { count: pieces.length })}
        </p>
        <FileUploadList
          data-pieces=""
          controls={list}
          files={depositLines(t, locale, pieces, gestures.attempts, true)}
          accept={ACCEPTED_FORMATS}
          addLabel={
            pieces.length === 0
              ? t("audience.deposit.choose")
              : t("audience.deposit.chooseMore")
          }
          addHelp={t("audience.deposit.chooseHelp")}
          busy={busy}
          onAdd={(chosen) => {
            setTried(false);
            gestures.choose(request.id, chosen);
          }}
          onRetry={(id) => {
            const attempt = gestures.attempts.find(
              (one) => attemptLineId(one) === id,
            );
            if (attempt !== undefined) {
              gestures.retry(request.id, attempt.key);
            }
          }}
          onRemove={(id) => {
            const piece = pieces.find((one) => pieceLineId(one) === id);
            if (piece !== undefined) {
              gestures.removePiece(request.id, piece.id);
              return;
            }
            const attempt = gestures.attempts.find(
              (one) => attemptLineId(one) === id,
            );
            if (attempt !== undefined) {
              gestures.dismiss(attempt.key);
            }
          }}
        />
      </Section>
      <div className={BLOCK_CLASSES}>
        <div className={ACTIONS_CLASSES}>
          <Button
            onClick={send}
            aria-disabled={busy || pieces.length === 0}
            aria-describedby={tried && pieces.length === 0 ? helpId : undefined}
          >
            {t("audience.deposit.submit")}
          </Button>
          <CancelButton request={request} gestures={gestures} />
        </div>
        {tried && pieces.length === 0 ? (
          <FieldMessage kind="error" id={helpId}>
            {t("audience.deposit.submitHelp")}
          </FieldMessage>
        ) : null}
        {failure}
      </div>
    </div>
  );
}

/** The request sent, an agent will check: the pieces read only, the state, and the way back (S07). */
function SentStage({
  journey,
  request,
  gestures,
  failure,
}: {
  journey: AudienceJourney;
  request: OwnRequest;
  gestures: AudienceJourneyGestures;
  failure: ReactNode;
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const since = request.submittedAt ?? request.createdAt;
  return (
    <div className={STAGE_CLASSES} data-step="sent">
      <Notice tone="info" announce={false}>
        {t("audience.sent.body")}
      </Notice>
      <div className="flex flex-col gap-1" data-request="requested">
        <p className={SENTENCE_CLASSES}>
          {t("state.requested", {
            date: formatVerificationDate(since, locale),
          })}
        </p>
        <p className={MEMBER_FIELD_HELP_CLASSES}>
          {t("verif.request.pending")}
        </p>
      </div>
      {journey.pieces.length === 0 ? null : (
        <Section variant="account" title={t("audience.deposit.pieces.title")}>
          <FileUploadList
            data-pieces=""
            files={depositLines(t, locale, journey.pieces, [], false)}
          />
          <p className={MEMBER_FIELD_HELP_CLASSES}>
            {t("audience.sent.private")}
          </p>
        </Section>
      )}
      {journey.pieces.length === 0 ? (
        <p className={MEMBER_FIELD_HELP_CLASSES}>
          {t("audience.sent.private")}
        </p>
      ) : null}
      <p className={MEMBER_FIELD_HELP_CLASSES}>
        {t("ownership.confirm.state")}
      </p>
      <div className={ACTIONS_CLASSES}>
        <BackToVerifications />
        <CancelButton request={request} gestures={gestures} />
      </div>
      {failure}
    </div>
  );
}

function CancelButton({
  request,
  gestures,
}: {
  request: OwnRequest;
  gestures: AudienceJourneyGestures;
}) {
  const t = useTranslations("verification");
  if (!isCancellable(request)) {
    return null;
  }
  return (
    <Button
      variant="text"
      onClick={() => gestures.cancel(request.id)}
      aria-disabled={gestures.busy !== null}
    >
      {t("ownership.cancel")}
    </Button>
  );
}

function BackToVerifications() {
  const t = useTranslations("verification");
  const locale = useLocale();
  return (
    <div>
      <Link
        href={memberPageHref("accountVerifications", locale)}
        className={buttonClasses("secondary")}
      >
        {t("hub.return")}
      </Link>
    </div>
  );
}
