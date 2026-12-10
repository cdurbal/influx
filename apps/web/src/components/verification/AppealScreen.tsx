"use client";

// "Contester une décision" (docs/mvp/17 §5.3, C3; 22-refonte-ux-ui E14.4; 08 RG19, RG77, CA52, CA53;
// jalons/l2f/modele.md §1 points 7 to 9, §5; redrawn by jalons/rui, line 04): the contest of ONE decision
// of a creator, a refusal or the withdrawal of a badge, named by the query. The decision, its reason (INFLUXX's
// apologies when the badge was its own error, never an accusation) and the day the window closes are written
// first, then the form: a reason of the closed list, the creator's own words (required for « autre »), no
// attachment, no contact, and who reviews it. Sending shows the follow-up of the contest read back from the
// API, then its issue with a motive, or that it no longer has an object. The screen is the API's own state
// read back and decides nothing: the window, the unicity and what is contestable are the database's. The
// page of a creator: any other role finds no such page. This file draws; the rules are dispute-view.ts, the
// gesture use-appeal.ts. No amount, rate, net or price (D78); no identifier of the account, no decider, no
// agent; what the creator wrote is never kept in the browser.
import {
  VERIFICATION_DISPUTE_TEXT_MAX_LENGTH,
  type ContestableDecision,
  type CreatorVerificationLine,
  type OwnDispute,
  type OwnDisputesResponse,
} from "@influx/contracts/verification";
import { notFound } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  BACK_ICON_CLASSES,
  BACK_LINK_CLASSES,
} from "@/components/account/account-classes";
import { useOnline } from "@/components/auth/use-online";
import { useMember } from "@/components/member/member-context";
import { actionLinkClasses } from "@/components/member/ui/action-link-classes";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import {
  buttonClasses,
  memberTextLinkClasses,
} from "@/components/member/ui/button-classes";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { Notice } from "@/components/member/ui/Notice";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { PropertyList } from "@/components/member/ui/PropertyList";
import { SingleChoiceField } from "@/components/member/ui/SingleChoiceField";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { TextAreaField } from "@/components/member/ui/TextAreaField";
import {
  sectionClasses,
  sectionTitleClasses,
} from "@/components/member/ui/section-classes";
import { cn } from "@/components/ui/class-names";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  InfoIcon,
} from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import {
  audienceJourneyHref,
  memberPageHref,
  ownershipJourneyHref,
  type AppealTarget,
} from "@/lib/member-paths";
import { routing, type AppLocale } from "@/i18n/routing";
import { OutcomeSentence } from "./DisputeNotice";
import { useNetworkName } from "./JourneyParts";
import {
  APPEAL_REASONS,
  EMPTY_APPEAL_DRAFT,
  appealProblemOf,
  appealReasonRequiresText,
  contestableOfTarget,
  disputeOfTarget,
  issueToneOf,
  offersNewRequest,
  refusalOfDispute,
  revocationViewOf,
  type AppealDraft,
  type AppealProblem,
} from "./dispute-view";
import { useAppeal, type AppealGesture } from "./use-appeal";
import { useCreatorVerification } from "./use-creator-verification";
import { formatVerificationDate } from "./verification-view";

const TITLE_CLASSES = cn(sectionTitleClasses("account"), "text-text-primary");
const SECTION_CLASSES = sectionClasses("account", true);
const BLOCK_CLASSES = "flex flex-col gap-2";
const SECONDARY_CLASSES = "text-sm text-text-secondary";
const CONTROL_IDS = { reason: "appeal-reason", text: "appeal-text" } as const;

type Translate = ReturnType<typeof useTranslations<"verification">>;

function localeOf(value: string): AppLocale {
  return (
    routing.locales.find((candidate) => candidate === value) ??
    routing.defaultLocale
  );
}

/** The page of a creator; any other role finds a page that does not exist (18 T14.3, T14.4). */
export function AppealScreen({ target }: { target: AppealTarget }) {
  const { me } = useMember();
  if (me.role !== "creator") {
    notFound();
  }
  return <AppealView target={target} />;
}

function AppealView({ target }: { target: AppealTarget }) {
  const t = useTranslations("verification");
  const tAccount = useTranslations("account");
  const locale = localeOf(useLocale());
  const online = useOnline();
  const { signedOut } = useMember();
  const verification = useCreatorVerification({
    onSignedOut: () => signedOut(null),
  });
  const gesture = useAppeal({
    target,
    reload: verification.reload,
    onSignedOut: () => signedOut(null),
  });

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

  let body: ReactNode;
  if (verification.phase === "ready" && verification.disputes !== null) {
    body = (
      <Decision
        target={target}
        disputes={verification.disputes}
        lines={verification.lines}
        gesture={gesture}
      />
    );
  } else if (
    verification.phase === "unavailable" ||
    verification.phase === "ready"
  ) {
    // the lines answered but the contests did not: nothing can be said of a decision, and nothing is lost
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
      <PageHeader titleSize="section" above={back} title={t("appeal.title")} />
      {online ? null : (
        <Notice tone="warning" announce={false}>
          {tAccount("offline")}
        </Notice>
      )}
      {body}
    </PageFrame>
  );
}

/** What the target is now: already contested (its follow-up), still contestable (the form), or neither. */
function Decision({
  target,
  disputes,
  lines,
  gesture,
}: {
  target: AppealTarget;
  disputes: OwnDisputesResponse;
  lines: readonly CreatorVerificationLine[];
  gesture: AppealGesture;
}) {
  const t = useTranslations("verification");
  const dispute = disputeOfTarget(disputes, target);
  const decision = contestableOfTarget(disputes, target);
  // After the send, the focus goes to the title of what the screen became (17 §2.2)
  const title = useRef<HTMLHeadingElement>(null);
  const shown = useRef(dispute === null);
  useEffect(() => {
    if (shown.current !== (dispute === null)) {
      shown.current = dispute === null;
      title.current?.focus();
    }
  }, [dispute]);

  if (dispute !== null) {
    return <Tracking dispute={dispute} lines={lines} title={title} />;
  }
  if (decision !== null) {
    return (
      <>
        <About decision={decision} windowDays={disputes.windowDays} />
        <Form gesture={gesture} />
      </>
    );
  }
  return (
    <>
      {gesture.failure === null ? null : (
        <FailureOfSend failureKey={gesture.failure.key} />
      )}
      <EmptyState
        kind="closed"
        title={t("appeal.goneTitle")}
        body={<p data-appeal-gone="">{t("appeal.gone")}</p>}
        action={<BackToVerifications />}
      />
    </>
  );
}

function FailureOfSend({
  failureKey,
}: {
  failureKey: NonNullable<AppealGesture["failure"]>["key"];
}) {
  const t = useTranslations("verification");
  return (
    <ErrorNotice>
      <span data-failure={failureKey}>{t(`appeal.failure.${failureKey}`)}</span>
    </ErrorNotice>
  );
}

function BackToVerifications() {
  const t = useTranslations("verification");
  const locale = localeOf(useLocale());
  return (
    <Link
      href={memberPageHref("accountVerifications", locale)}
      className={buttonClasses("secondary")}
    >
      {t("hub.return")}
    </Link>
  );
}

function aboutSentence(
  t: Translate,
  kind: "refusal" | "revocation",
  level: OwnDispute["level"],
  network: string,
  decidedAt: string,
  locale: string,
): string {
  return t(`appeal.about.${kind}`, {
    badge: t(`appeal.badgeName.${level}`),
    network,
    date: formatVerificationDate(decidedAt, locale),
  });
}

/**
 * The decision written first: what happened, on which network, its reason and, for a withdrawal, the
 * agent's own message where there is one; then the window in days and the day it closes (S01).
 */
function About({
  decision,
  windowDays,
}: {
  decision: ContestableDecision;
  windowDays: number;
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const network = useNetworkName(decision.networkCode);
  let reason: ReactNode = null;
  if (decision.kind === "revocation") {
    const view = revocationViewOf(decision);
    reason = (
      <>
        <p className={SECONDARY_CLASSES} data-revocation={view.reason}>
          {t("appeal.about.reason", {
            reason: t(`revocation.reason.${view.reason}`),
          })}
        </p>
        {view.message === null ? null : (
          <p className={SECONDARY_CLASSES}>
            <span className="font-semibold">{t("refusal.agentMessage")} </span>
            <span data-agent-message="">{view.message}</span>
          </p>
        )}
      </>
    );
  } else {
    // « autre » has no sentence of its own to give as a motive
    reason =
      decision.reasonCode === "other" ? null : (
        <p className={SECONDARY_CLASSES}>
          {t("appeal.about.reason", {
            reason: t(`refusal.reason.${decision.reasonCode}`),
          })}
        </p>
      );
  }
  return (
    <section className={BLOCK_CLASSES} data-about={decision.kind}>
      <p>
        {aboutSentence(
          t,
          decision.kind,
          decision.level,
          network,
          decision.decidedAt,
          locale,
        )}
      </p>
      {reason}
      <p className={SECONDARY_CLASSES} data-appeal-window="">
        {t("appeal.window", { days: windowDays })}
      </p>
      <p className="text-sm font-semibold">
        {t("appeal.until", {
          date: formatVerificationDate(decision.closesAt, locale),
        })}
      </p>
    </section>
  );
}

function Form({ gesture }: { gesture: AppealGesture }) {
  const t = useTranslations("verification");
  const locale = localeOf(useLocale());
  const announce = useAnnouncer();
  const [draft, setDraft] = useState<AppealDraft>(EMPTY_APPEAL_DRAFT);
  const [problem, setProblem] = useState<AppealProblem | null>(null);
  const textRequired =
    draft.reasonCode !== null && appealReasonRequiresText(draft.reasonCode);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (gesture.busy) {
      return;
    }
    const missing = appealProblemOf(draft);
    setProblem(missing);
    if (missing !== null) {
      announce(t(`appeal.problem.${missing}`));
      document.getElementById(CONTROL_IDS[missing])?.focus();
      return;
    }
    void gesture.send(draft);
  }

  /** What was said of the draft no longer holds once it changes. */
  function change(next: AppealDraft) {
    setDraft(next);
    setProblem(null);
    gesture.clear();
  }

  const failureKey = gesture.failure?.key ?? null;
  const textError =
    problem === "text"
      ? t("appeal.problem.text")
      : failureKey === "directContact" ||
          failureKey === "textRequired" ||
          failureKey === "invalidText"
        ? t(`appeal.failure.${failureKey}`)
        : null;

  return (
    <section className={SECTION_CLASSES}>
      <form
        onSubmit={onSubmit}
        noValidate
        className="flex flex-col gap-5"
        data-appeal-form=""
      >
        <SingleChoiceField
          id={CONTROL_IDS.reason}
          name="appeal-reason"
          display="radios"
          label={t("appeal.form.reasonLegend")}
          options={APPEAL_REASONS.map((code) => ({
            code,
            label: t(`appeal.reason.${code}`),
          }))}
          value={draft.reasonCode}
          onChange={(code) => {
            const reason = APPEAL_REASONS.find((known) => known === code);
            if (reason !== undefined) {
              change({ ...draft, reasonCode: reason });
            }
          }}
          error={problem === "reason" ? t("appeal.problem.reason") : null}
        />
        <TextAreaField
          id={CONTROL_IDS.text}
          name="appeal-text"
          label={t("appeal.form.textLabel")}
          requiredLabel={
            draft.reasonCode === null
              ? t("appeal.form.textRequiredOther")
              : textRequired
                ? t("appeal.form.textRequired")
                : undefined
          }
          help={`${draft.reasonCode !== null && !textRequired ? `${t("appeal.form.textOptional")} ` : ""}${t("appeal.form.textHelp")}`}
          value={draft.text}
          onChange={(text) => change({ ...draft, text })}
          rows={5}
          maxLength={VERIFICATION_DISPUTE_TEXT_MAX_LENGTH}
          counterText={(count, max) =>
            t("appeal.form.characters", { count, max })
          }
          error={textError}
        />
        <p className={SECONDARY_CLASSES}>
          <InfoIcon
            aria-hidden="true"
            className="mr-2 inline size-(--size-icon-sm) align-text-bottom"
          />
          {t("appeal.form.noAttachment")}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" aria-disabled={gesture.busy}>
            {gesture.busy ? t("appeal.form.sending") : t("appeal.form.submit")}
          </Button>
          <Link
            href={memberPageHref("accountVerifications", locale)}
            className={memberTextLinkClasses()}
          >
            {t("appeal.form.cancel")}
          </Link>
        </div>
        {gesture.failure === null || textError !== null ? null : (
          <FailureOfSend failureKey={gesture.failure.key} />
        )}
        <p className="text-xs text-text-secondary">
          {t("appeal.form.secondReview")}
        </p>
      </form>
    </section>
  );
}

/**
 * The follow-up of a contest, read back from the API: the refusal while a line still carries it, where the
 * contest stands, what the creator sent (S07), then its issue with a motive, or that it has no object (S08).
 */
function Tracking({
  dispute,
  lines,
  title,
}: {
  dispute: OwnDispute;
  lines: readonly CreatorVerificationLine[];
  title: RefObject<HTMLHeadingElement | null>;
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const network = useNetworkName(dispute.networkCode);
  const refusal = refusalOfDispute(dispute, lines);
  const tone = issueToneOf(dispute);
  const issueId = useId();
  return (
    <>
      {refusal === null ? null : (
        <section className={BLOCK_CLASSES} data-about="refusal">
          <p>
            {aboutSentence(
              t,
              "refusal",
              dispute.level,
              network,
              refusal.decidedAt,
              locale,
            )}
          </p>
          {refusal.reason === "other" ? null : (
            <p className={SECONDARY_CLASSES}>
              {t("appeal.about.reason", {
                reason: t(`refusal.reason.${refusal.reason}`),
              })}
            </p>
          )}
        </section>
      )}
      <section className={SECTION_CLASSES} data-dispute={dispute.state}>
        {dispute.state === "open" ? (
          <>
            <h2 ref={title} tabIndex={-1} className={TITLE_CLASSES}>
              {t("appeal.sent.title")}
            </h2>
            <Notice tone="success" announce={false}>
              {t("appeal.sent.received", {
                badge: t(`appeal.badgeName.${dispute.level}`),
              })}
            </Notice>
            <p className={SECONDARY_CLASSES}>
              {t("appeal.state.open", {
                date: formatVerificationDate(dispute.submittedAt, locale),
              })}
            </p>
          </>
        ) : dispute.state === "withdrawn" ? null : (
          <p className={SECONDARY_CLASSES}>
            {t("appeal.state.decided", {
              date: formatVerificationDate(
                dispute.outcome?.decidedAt ?? dispute.submittedAt,
                locale,
              ),
            })}
          </p>
        )}
        <PropertyList
          className="max-sm:grid-cols-1"
          items={[
            {
              label: t("appeal.yours.reason"),
              value: t(`appeal.reason.${dispute.reasonCode}`),
            },
            ...(dispute.text === null
              ? []
              : [
                  {
                    label: t("appeal.yours.text"),
                    value: <span data-own-text="">{dispute.text}</span>,
                  },
                ]),
          ]}
        />
      </section>
      {tone === null ? null : (
        <section aria-labelledby={issueId} className={SECTION_CLASSES}>
          <h2 id={issueId} ref={title} tabIndex={-1} className={TITLE_CLASSES}>
            {t("appeal.outcome.title")}
          </h2>
          <Notice tone={tone} announce={false}>
            {dispute.state === "withdrawn" ? (
              <p>{t("appeal.state.withdrawn")}</p>
            ) : (
              <OutcomeSentence dispute={dispute} lines={lines} />
            )}
            {offersNewRequest(dispute, lines) ? (
              <AskAgain dispute={dispute} network={network} />
            ) : null}
          </Notice>
        </section>
      )}
      <div>
        <BackToVerifications />
      </div>
    </>
  );
}

/** « Redemander » after an upheld contest: the way to the journey, which opens nothing by itself (E14-Q2). */
function AskAgain({
  dispute,
  network,
}: {
  dispute: OwnDispute;
  network: string;
}) {
  const t = useTranslations("verification");
  const locale = localeOf(useLocale());
  const account = dispute.level === "account_verified";
  return (
    <Link
      href={
        account
          ? ownershipJourneyHref(dispute.networkCode, locale)
          : audienceJourneyHref(dispute.networkCode, locale)
      }
      className={actionLinkClasses("go", true)}
      data-appeal-restart={dispute.level}
    >
      {account ? t("line.cta.restart") : t("line.cta.audienceRestart")}
      <span className="sr-only"> {t("line.cta.on", { network })}</span>
      <ChevronRightIcon
        aria-hidden="true"
        className="size-(--size-icon-sm) shrink-0"
      />
    </Link>
  );
}
