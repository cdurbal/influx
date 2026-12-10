"use client";

// "Faire vérifier mon compte" (docs/mvp/17 §5.3, C3; 22-refonte-ux-ui E14.2; 08 §C, RG1 to RG7, RG21 to
// RG24, RG28, RG29, RG96; jalons/l2e, commit 18, redrawn by jalons/rui, line 02): the proof of ownership of
// ONE network line, in two steps. 1. what the badge states and does not state BEFORE the code, then the
// code, « Copier », where to paste it, how long it is valid, what INFLUXX never asks and never accepts, and
// what the brands will read; 2. the request sent, with the code while it lives (a request an agent opened is
// sent at once with its code, D83, L2FU-1; who opened it is not said). The screen is the API's own state read
// back (a request left half-way is taken back at its own step) and a visit writes nothing (E14-Q2); it grants
// nothing: an INFLUXX agent reads the code online and decides by hand (RG9, RG25). The page of a creator: any
// other role finds no such page. This file draws; the steps and the refusals are verification-view.ts, the
// gestures use-ownership-journey.ts. No amount, rate, net or price (D78); no identifier of the account.
import type { OwnCode, OwnRequest } from "@influx/contracts/verification";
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
import { CodeBox } from "@/components/member/ui/CodeBox";
import { Disclosure } from "@/components/member/ui/Disclosure";
import { Notice } from "@/components/member/ui/Notice";
import { NumberedSteps } from "@/components/member/ui/NumberedSteps";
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
import { memberPageHref, memberStepHref } from "@/lib/member-paths";
import { BadgeLine } from "./BadgeLine";
import { FailureNotice, useNetworkName } from "./JourneyParts";
import {
  useOwnershipJourney,
  type OwnershipJourneyGestures,
} from "./use-ownership-journey";
import { useVerificationHub } from "./use-verification-hub";
import { isIdentified } from "./verification-hub-view";
import {
  OWNERSHIP_STEP_COUNT,
  formatVerificationDate,
  isCancellable,
  levelRowOf,
  lineOfNetwork,
  ownershipJourneyOf,
  refusalViewOf,
  requestedCodeOf,
  stepNumberOf,
  type OwnershipJourney,
  type RowRequest,
} from "./verification-view";

/** The step of the networks in the wizard of the profile (RU-32), where a handle or a link is filled in. */
const NETWORKS_STEP = 3;
const SENTENCE_CLASSES = "text-sm text-text-primary";
const ACTIONS_CLASSES = "flex flex-wrap items-center gap-3";
const BLOCK_CLASSES = "flex flex-col gap-3";
const LIST_CLASSES = "flex list-disc flex-col gap-1 pl-5";
const TITLE_CLASSES = cn(sectionTitleClasses("account"), "text-text-primary");

type TitleRef = RefObject<HTMLHeadingElement | null>;

/** The page of a creator; any other role finds a page that does not exist (18 T14.3, T14.4). */
export function OwnershipScreen({ networkCode }: { networkCode: string }) {
  const { me } = useMember();
  if (me.role !== "creator") {
    notFound();
  }
  return <OwnershipView networkCode={networkCode} />;
}

function OwnershipView({ networkCode }: { networkCode: string }) {
  const t = useTranslations("verification");
  const tAccount = useTranslations("account");
  const locale = useLocale();
  const online = useOnline();
  const { signedOut } = useMember();
  const verification = useVerificationHub({
    onSignedOut: () => signedOut(null),
  });
  const gestures = useOwnershipJourney({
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
  const journey = line === null ? null : ownershipJourneyOf(line);

  let body: ReactNode;
  if (line !== null && journey !== null) {
    body = (
      <Journey
        network={network}
        networkCode={networkCode}
        journey={journey}
        requested={levelRowOf(line, "account_verified").request}
        identified={isIdentified(verification.networkLines, networkCode)}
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
        title={t("ownership.title", { network })}
        above={back}
        meta={
          journey === null ? undefined : (
            <p data-step={journey.step}>
              {t("ownership.steps.progress", {
                current: stepNumberOf(journey.step),
                total: OWNERSHIP_STEP_COUNT,
                name:
                  stepNumberOf(journey.step) === 1
                    ? t("ownership.steps.code")
                    : t("ownership.steps.confirm"),
              })}
            </p>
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

function Journey({
  network,
  networkCode,
  journey,
  requested,
  identified,
  gestures,
  pageTitle,
}: {
  network: string;
  networkCode: string;
  journey: OwnershipJourney;
  /** The latest request of the account level, as its row reads it. */
  requested: RowRequest | null;
  identified: boolean;
  gestures: OwnershipJourneyGestures;
  pageTitle: TitleRef;
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const announce = useAnnouncer();
  const step = journey.step;

  // After a step, the focus goes to the title of what is new (17 §2.2): « Votre code », the end of the
  // journey, else the title of the page; not at the first draw, where the page title keeps it.
  const title = useRef<HTMLHeadingElement>(null);
  const shown = useRef(step);
  const sent = t("ownership.confirm.body");
  useEffect(() => {
    if (shown.current === step) {
      return;
    }
    shown.current = step;
    (step === "code" || step === "done" ? title : pageTitle).current?.focus();
    if (step === "confirm") {
      announce(sent);
    }
  }, [step, sent, announce, pageTitle]);

  const failure =
    gestures.failure === null ? null : (
      <FailureNotice
        failure={gestures.failure}
        since={
          requested?.kind === "requested"
            ? formatVerificationDate(requested.since, locale)
            : null
        }
      />
    );

  if (journey.step === "done" && journey.badge !== null) {
    return (
      <div className={BLOCK_CLASSES}>
        <h2 ref={title} tabIndex={-1} className={TITLE_CLASSES}>
          {t("ownership.done.title")}
        </h2>
        <BadgeLine badge={journey.badge} network={network} warning="state" />
        <p className={SENTENCE_CLASSES}>{t("ownership.done.removeCode")}</p>
        <BackToVerifications />
      </div>
    );
  }
  if (journey.step === "confirm" && journey.request !== null) {
    return (
      <ConfirmStep
        networkCode={networkCode}
        request={journey.request}
        requested={requested}
        gestures={gestures}
        failure={failure}
      />
    );
  }
  if (journey.step === "code" && journey.request !== null) {
    const { request } = journey;
    return request.code === null || journey.codeExpired ? (
      <div className={BLOCK_CLASSES}>
        <Notice tone="warning" announce={false} data-request="expired">
          {t("verif.request.expired")}
        </Notice>
        <div className={ACTIONS_CLASSES}>
          <Button
            onClick={() => gestures.renew(request.id)}
            aria-disabled={gestures.busy !== null}
          >
            {t("ownership.code.renewExpired")}
          </Button>
          <CancelButton request={request} gestures={gestures} />
        </div>
        {failure}
      </div>
    ) : (
      <CodeStep
        network={network}
        networkCode={networkCode}
        code={request.code}
        request={request}
        gestures={gestures}
        failure={failure}
        title={title}
      />
    );
  }
  return (
    <StartStep
      network={network}
      journey={journey}
      identified={identified}
      gestures={gestures}
      failure={failure}
    />
  );
}

/** What the badge states and does not state, the four and all the negations, open (RG1, RG2; E14-Q3). */
function Affirmation() {
  const t = useTranslations("verification");
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={BLOCK_CLASSES}>
      <h2 id={headingId} className="sr-only">
        {t("ownership.affirm.title")}
      </h2>
      <p className={SENTENCE_CLASSES}>{t("ownership.affirm.intro")}</p>
      <CheckLists
        columns={[
          {
            title: t("ownership.affirm.yesTitle"),
            tone: "yes",
            items: [
              t("ownership.affirm.items.fact"),
              t("ownership.affirm.items.evidence"),
              t("ownership.affirm.items.agent"),
              t("ownership.affirm.items.date"),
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

/** What the brands will read of the badge, before it exists (RG96): the date shown is said to be an example. */
function Preview({ network }: { network: string }) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const [now] = useState(() => new Date());
  return (
    <Section variant="account" title={t("ownership.affirm.preview.title")}>
      <div className="flex flex-col items-start gap-2" data-preview="">
        <VerifiedBadge
          text={t("verif.badge.accountVerified.label", {
            network,
            date: formatVerificationDate(now.toISOString(), locale),
          })}
        />
        <p className={MEMBER_FIELD_HELP_CLASSES}>
          {t("verif.badge.accountVerified.help")}
        </p>
        <p className={MEMBER_FIELD_HELP_CLASSES}>
          {t("ownership.affirm.preview.example")}
        </p>
        <p className={MEMBER_FIELD_HELP_CLASSES}>
          {t("ownership.affirm.preview.never")}
        </p>
      </div>
    </Section>
  );
}

/** What INFLUXX never asks (RG28), always in view where a code is spoken of (E14.2-CA05). */
function NeverAsk() {
  const t = useTranslations("verification");
  return (
    <Notice tone="info" announce={false}>
      {t("verif.ownership.neverAsk")}
    </Notice>
  );
}

/** Nothing asked yet: what the badge states, what the brands read, and only then the button (RG96). */
function StartStep({
  network,
  journey,
  identified,
  gestures,
  failure,
}: {
  network: string;
  journey: OwnershipJourney;
  identified: boolean;
  gestures: OwnershipJourneyGestures;
  failure: ReactNode;
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const { badge, previous } = journey;
  // nothing to look for without the handle and the link (L2EU-3); a badge already says where to look
  const missing = !identified && badge === null;
  return (
    <div className="flex flex-col gap-5">
      {badge === null ? null : (
        <BadgeLine badge={badge} network={network} warning="state" />
      )}
      {previous === null ? null : <PreviousRequest previous={previous} />}
      <Affirmation />
      <p className={SENTENCE_CLASSES}>
        {t("ownership.affirm.todo", { network })}
      </p>
      <Preview network={network} />
      <NeverAsk />
      {missing ? (
        <div className="flex flex-col items-start gap-1">
          <p className={SENTENCE_CLASSES}>{t("line.needIdentifier")}</p>
          <Link
            href={memberStepHref("accountProfile", locale, NETWORKS_STEP)}
            className={cn(
              INLINE_LINK_CLASSES,
              "inline-flex min-h-(--size-touch-target) items-center text-sm",
            )}
          >
            {t("line.cta.fillIdentifier")}
          </Link>
        </div>
      ) : (
        <div className={ACTIONS_CLASSES}>
          <Button
            onClick={gestures.start}
            aria-disabled={gestures.busy !== null}
          >
            {previous?.kind === "expired"
              ? t("ownership.code.renewExpired")
              : t("ownership.affirm.continue")}
          </Button>
        </div>
      )}
      {failure}
    </div>
  );
}

/** What happened to the last request, above a new start: refused with its reason, or its code ran out. */
function PreviousRequest({ previous }: { previous: RowRequest }) {
  const t = useTranslations("verification");
  const locale = useLocale();
  if (previous.kind === "expired") {
    return (
      <Notice tone="warning" announce={false} data-request="expired">
        {t("verif.request.expired")}
      </Notice>
    );
  }
  if (previous.kind !== "refused") {
    return null;
  }
  const view = refusalViewOf(previous.refusal, { level: "account_verified" });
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
      </div>
    </Notice>
  );
}

/** Where to paste the code on this network, in the words of the network, `other` failing that (E14-Q6). */
function useWhereToPaste(networkCode: string): string {
  const t = useTranslations("verification");
  const key = `ownership.code.where.${networkCode}`;
  return t.has(key as Parameters<typeof t>[0])
    ? t(key as Parameters<typeof t>[0])
    : t("ownership.code.where.other");
}

/** The code with « Copier » and until when it is valid (RG21 to RG24); a new code is a new box. */
function OwnershipCode({ code }: { code: OwnCode }) {
  const t = useTranslations("verification");
  const locale = useLocale();
  return (
    <>
      <CodeBox
        key={code.code}
        variant="code"
        value={code.code}
        copyLabel={t("ownership.code.copy")}
        copiedLabel={t("ownership.code.copied")}
        failedLabel={t("ownership.code.copyFailed")}
        data-ownership-code=""
      />
      <p className={MEMBER_FIELD_HELP_CLASSES} data-code-validity="">
        {t("verif.ownership.codeExpiry", {
          date: formatVerificationDate(code.expiresAt, locale),
        })}
      </p>
    </>
  );
}

/** Step 1 with a live code: affirms, then the code, its three instructions, and the send button (E14.2). */
function CodeStep({
  network,
  networkCode,
  code,
  request,
  gestures,
  failure,
  title,
}: {
  network: string;
  networkCode: string;
  code: OwnCode;
  request: OwnRequest;
  gestures: OwnershipJourneyGestures;
  failure: ReactNode;
  title: TitleRef;
}) {
  const t = useTranslations("verification");
  const headingId = useId();
  const where = useWhereToPaste(networkCode);
  const busy = gestures.busy !== null;
  return (
    <div className="flex flex-col gap-5">
      <Affirmation />
      <section
        aria-labelledby={headingId}
        className={sectionClasses("account", true)}
      >
        <h2 id={headingId} ref={title} tabIndex={-1} className={TITLE_CLASSES}>
          {t("ownership.code.label")}
        </h2>
        <div className={BLOCK_CLASSES}>
          <OwnershipCode code={code} />
          <NumberedSteps
            items={[
              { label: where },
              { label: t("ownership.code.steps.paste") },
              { label: t("ownership.code.steps.send") },
            ]}
          />
          <p className={SENTENCE_CLASSES}>{t("ownership.code.observed")}</p>
        </div>
      </section>
      <NeverAsk />
      <Disclosure variant="fold" summary={t("ownership.code.fold")}>
        <div className={cn(BLOCK_CLASSES, "text-sm text-text-secondary")}>
          <p>{t("ownership.code.public")}</p>
          <p className="font-semibold text-text-primary">
            {t("ownership.code.notAccepted.title")}
          </p>
          <p>{t("ownership.code.notAccepted.intro")}</p>
          <ul className={LIST_CLASSES}>
            <li>{t("ownership.code.notAccepted.dm")}</li>
            <li>{t("ownership.code.notAccepted.connected")}</li>
            <li>{t("ownership.code.notAccepted.bio")}</li>
            <li>{t("ownership.code.notAccepted.oath")}</li>
            <li>{t("ownership.code.notAccepted.link")}</li>
            <li>{t("ownership.code.notAccepted.video")}</li>
            <li>{t("ownership.code.notAccepted.credentials")}</li>
          </ul>
        </div>
      </Disclosure>
      <Preview network={network} />
      <div className={BLOCK_CLASSES}>
        <Button
          onClick={() => gestures.submit(request.id)}
          aria-disabled={busy}
          className="w-full sm:w-auto sm:self-start"
        >
          {t("ownership.code.pasted")}
        </Button>
        <div className={ACTIONS_CLASSES}>
          <Button
            variant="text"
            onClick={() => gestures.renew(request.id)}
            aria-disabled={busy}
          >
            {t("ownership.code.renew")}
          </Button>
          <CancelButton request={request} gestures={gestures} />
        </div>
        <p className={MEMBER_FIELD_HELP_CLASSES}>
          {t("ownership.code.renewHelp")}
        </p>
        {failure}
      </div>
    </div>
  );
}

function CancelButton({
  request,
  gestures,
}: {
  request: OwnRequest;
  gestures: OwnershipJourneyGestures;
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

/**
 * Step 2: the request is sent, an agent will check. While its code lives, it is shown again with where to
 * paste it (L2FU-1: a request an agent opened reaches the member here, never through step 1).
 */
function ConfirmStep({
  networkCode,
  request,
  requested,
  gestures,
  failure,
}: {
  networkCode: string;
  request: OwnRequest;
  requested: RowRequest | null;
  gestures: OwnershipJourneyGestures;
  failure: ReactNode;
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const where = useWhereToPaste(networkCode);
  const code = requestedCodeOf(requested);
  return (
    <div className="flex flex-col gap-5">
      <Notice tone="success" announce={false}>
        {t("ownership.confirm.body")}
      </Notice>
      {requested?.kind !== "requested" ? null : (
        <div className="flex flex-col gap-1" data-request="requested">
          <p className={SENTENCE_CLASSES}>
            {t("state.requested", {
              date: formatVerificationDate(requested.since, locale),
            })}
          </p>
          <p className={MEMBER_FIELD_HELP_CLASSES}>
            {t("verif.request.pending")}
          </p>
        </div>
      )}
      {code === null ? null : (
        <div className={BLOCK_CLASSES}>
          <OwnershipCode code={code} />
          <p className={SENTENCE_CLASSES}>{where}</p>
        </div>
      )}
      <p className={SENTENCE_CLASSES}>{t("ownership.confirm.keepCode")}</p>
      <NeverAsk />
      <div className={ACTIONS_CLASSES}>
        <BackToVerifications />
        <CancelButton request={request} gestures={gestures} />
      </div>
      {failure}
    </div>
  );
}
