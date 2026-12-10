"use client";

// "Faire vérifier ma marque" (docs/mvp/17 §4.2, M2 block 4; 06 RG46 to RG54, RG83, CA26 to CA29; jalons/l2e,
// commit 20, redrawn by jalons/rui, line 06, in the form of E14 without a mockup, E18 §10): the one request
// of a brand for the badge « Marque vérifiée », in three screens. 1. what the badge states (the domain is
// the brand's, the registration exists in a public register) and does not state (solvency, seriousness,
// past work, quality), and what will be shown with it, BEFORE anything is asked; 2. the domain code, the
// two ways to publish it (a DNS TXT record or a page of the domain), how long it is valid, and ONLY THERE
// the internal block of RG46 (legal name, country, number), asked at the request and never before (RG47),
// in the internal layer; 3. the follow-up. The screen is the API's own state read back (a request left
// half-way is taken back at its own screen) and a visit writes nothing; it grants nothing: an INFLUXX agent
// looks at the domain and at a public register by hand and decides (RG49, RG52). The follow-up shows the
// code again while it lives (a request an agent opened is sent at once, D83; the TXT record or the page
// stays possible, L2FU-1). The page of a brand: any other role finds no such page. This file draws; the
// steps and the refusals are brand-verification-view.ts, the gestures use-brand-journey.ts. No amount,
// rate, net or price (D48, D78); the internal block is never written in a log nor kept in the browser
// (D37, RG48).
import {
  VERIFICATION_LEGAL_NAME_MAX_LENGTH,
  VERIFICATION_REGISTRATION_NUMBER_MAX_LENGTH,
  type BrandInternalDetails,
  type BrandVerificationResponse,
  type OwnBadge,
  type OwnCode,
  type OwnRequest,
} from "@influx/contracts/verification";
import { notFound } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  BACK_ICON_CLASSES,
  BACK_LINK_CLASSES,
} from "@/components/account/account-classes";
import { useOnline } from "@/components/auth/use-online";
import { useMember } from "@/components/member/member-context";
import { Button } from "@/components/member/ui/Button";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { CheckLists } from "@/components/member/ui/CheckLists";
import { CodeBox } from "@/components/member/ui/CodeBox";
import { Notice } from "@/components/member/ui/Notice";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { Section } from "@/components/member/ui/Section";
import { SingleChoiceField } from "@/components/member/ui/SingleChoiceField";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { TextField } from "@/components/member/ui/TextField";
import { VerifiedBadge } from "@/components/member/ui/VerifiedBadge";
import { MEMBER_FIELD_HELP_CLASSES } from "@/components/member/ui/field-classes";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import {
  sectionClasses,
  sectionTitleClasses,
} from "@/components/member/ui/section-classes";
import { cn } from "@/components/ui/class-names";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { getLocalizedCountryOptions } from "@/content/country-codes";
import { Link } from "@/i18n/navigation";
import { memberPageHref } from "@/lib/member-paths";
import { BrandBadgeLine } from "./BrandBadgeLine";
import { BrandRefusalLines, BrandRequestState } from "./BrandRequestState";
import {
  BRAND_STEP_COUNT,
  DETAILS_CONTROL_IDS,
  DETAILS_LABEL_KEYS,
  brandJourneyOf,
  brandStateOf,
  brandStepNumberOf,
  countryOf,
  detailsBodyOf,
  detailsDraftOf,
  emptyDetailsOf,
  isSavedDetails,
  type BrandJourney,
  type DetailsDraft,
  type DetailsField,
} from "./brand-verification-view";
import { FailureNotice } from "./JourneyParts";
import {
  useBrandJourney,
  type BrandJourneyGestures,
} from "./use-brand-journey";
import { useBrandVerification } from "./use-brand-verification";
import {
  doneUntilKeyOf,
  formatVerificationDate,
  isCancellable,
  isRenewable,
  requestedCodeOf,
  rowRequestOf,
  type Failure,
  type RowRequest,
} from "./verification-view";

const SENTENCE_CLASSES = "text-sm text-text-primary";
const ACTIONS_CLASSES = "flex flex-wrap items-center gap-3";
const BLOCK_CLASSES = "flex flex-col gap-3";
const STACK_CLASSES = "flex flex-col gap-5";
const TITLE_CLASSES = cn(sectionTitleClasses("account"), "text-text-primary");
const SUBTITLE_CLASSES = cn(CARD_TITLE, "text-sm text-text-primary");

type TitleRef = RefObject<HTMLHeadingElement | null>;

/** The date the open request was sent, for « une demande est déjà en cours depuis le {date} » (06 RG14). */
function requestedSinceOf(data: BrandVerificationResponse): string | null {
  const { request } = brandStateOf(data);
  return request?.kind === "requested" ? request.since : null;
}

/** The page of a brand; any other role finds a page that does not exist (18 T14.3, T14.4). */
export function BrandVerificationScreen() {
  const { me } = useMember();
  if (me.role !== "advertiser") {
    notFound();
  }
  return <BrandVerificationView />;
}

function BrandVerificationView() {
  const t = useTranslations("verification");
  const tAccount = useTranslations("account");
  const locale = useLocale();
  const online = useOnline();
  const { signedOut } = useMember();
  const verification = useBrandVerification({
    onSignedOut: () => signedOut(null),
  });
  const gestures = useBrandJourney({
    reload: verification.reload,
    onSignedOut: () => signedOut(null),
  });

  const back = (
    <Link
      href={memberPageHref("accountProfile", locale)}
      className={BACK_LINK_CLASSES}
    >
      <span className="sr-only">{t("brand.backPrefix")} </span>
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {t("brand.back")}
    </Link>
  );

  const journey =
    verification.data === null ? null : brandJourneyOf(verification.data);
  const stageName =
    journey === null
      ? ""
      : journey.stage === "affirm"
        ? t("brand.steps.affirm")
        : journey.stage === "publish"
          ? t("brand.steps.publish")
          : t("brand.steps.follow");

  let body: ReactNode;
  if (verification.data !== null && journey !== null) {
    body = (
      <Journey
        journey={journey}
        saved={verification.data.internalDetails}
        gestures={gestures}
        requestedSince={requestedSinceOf(verification.data)}
      />
    );
  } else if (verification.phase === "unavailable") {
    body = (
      <div className="flex flex-col items-start gap-3">
        <Notice tone="warning" announce={false}>
          {t("brand.unavailable")}
        </Notice>
        <Button variant="secondary" onClick={() => void verification.retry()}>
          {t("brand.retry")}
        </Button>
      </div>
    );
  } else {
    body = <Skeleton shape="line" count={3} label={t("brand.loading")} />;
  }

  return (
    <PageFrame variant="narrow">
      <PageHeader
        titleSize="section"
        title={t("brand.title")}
        above={back}
        meta={
          journey === null ? undefined : (
            <p data-step={journey.stage}>
              {t("ownership.steps.progress", {
                current: brandStepNumberOf(journey.stage),
                total: BRAND_STEP_COUNT,
                name: stageName,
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

/** What a refused call means; the texts that name « ce réseau » are the creator's, the brand's own are written here. */
function BrandFailureNotice({
  failure,
  requestedSince,
}: {
  failure: Failure;
  requestedSince: string | null;
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  if (failure.key === "alreadyVerified") {
    return (
      <ErrorNotice>
        <span data-failure={failure.key}>
          {t("brand.failure.alreadyVerified")}
        </span>
      </ErrorNotice>
    );
  }
  if (failure.key === "duplicate" && requestedSince !== null) {
    return (
      <ErrorNotice>
        <span data-failure={failure.key}>
          {t("brand.failure.duplicate", {
            date: formatVerificationDate(requestedSince, locale),
          })}
        </span>
      </ErrorNotice>
    );
  }
  return <FailureNotice failure={failure} since={null} />;
}

function Journey({
  journey,
  saved,
  gestures,
  requestedSince,
}: {
  journey: BrandJourney;
  saved: BrandInternalDetails | null;
  gestures: BrandJourneyGestures;
  requestedSince: string | null;
}) {
  // After a step, the focus goes to its title, so that the next gesture is the next screen's (17 §2.2);
  // not at the first draw, where the page title keeps it.
  const title = useRef<HTMLHeadingElement>(null);
  const shown = useRef(journey.stage);
  useEffect(() => {
    if (shown.current !== journey.stage) {
      shown.current = journey.stage;
      title.current?.focus();
    }
  }, [journey.stage]);

  // A refused gesture is written under the buttons of the screen the state read back leads to.
  const failure =
    gestures.failure === null ? null : (
      <BrandFailureNotice
        failure={gestures.failure}
        requestedSince={requestedSince}
      />
    );

  if (journey.stage === "publish" && journey.request !== null) {
    return (
      <PublishStep
        journey={journey}
        request={journey.request}
        saved={saved}
        gestures={gestures}
        failure={failure}
        title={title}
      />
    );
  }
  if (journey.stage === "sent" && journey.request !== null) {
    return (
      <SentStep
        request={journey.request}
        requestedSince={requestedSince}
        gestures={gestures}
        failure={failure}
        title={title}
      />
    );
  }
  if (journey.stage === "done" && journey.badge !== null) {
    return (
      <DoneStep
        badge={journey.badge}
        gestures={gestures}
        failure={failure}
        title={title}
      />
    );
  }
  return (
    <AffirmStep
      journey={journey}
      gestures={gestures}
      failure={failure}
      title={title}
    />
  );
}

/** The section of a screen of the journey: its `h2`, which takes the focus after a step. */
function StepSection({
  heading,
  title,
  children,
}: {
  heading: string;
  title: TitleRef;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className={sectionClasses("account", true)}
    >
      <h2 id={headingId} ref={title} tabIndex={-1} className={TITLE_CLASSES}>
        {heading}
      </h2>
      <div className={BLOCK_CLASSES}>{children}</div>
    </section>
  );
}

/** Screen 1: what the badge states and does not state, what is shown with it, and only then the button (RG49, RG50, RG53). */
function AffirmStep({
  journey,
  gestures,
  failure,
  title,
}: {
  journey: BrandJourney;
  gestures: BrandJourneyGestures;
  failure: ReactNode;
  title: TitleRef;
}) {
  const t = useTranslations("verification");
  const tBrand = useTranslations("brandProfile");
  const locale = useLocale();
  // The example date: today's, said to be an example; the real one is the day of the check.
  const [now] = useState(() => new Date());
  const expired = journey.previous?.kind === "expired";
  return (
    <div className={STACK_CLASSES}>
      {journey.badge === null ? null : <BrandBadgeLine badge={journey.badge} />}
      {journey.refresh ? (
        <p className={SENTENCE_CLASSES}>{t("brand.affirm.refresh")}</p>
      ) : null}
      {journey.previous === null ? null : (
        <PreviousRequest previous={journey.previous} />
      )}
      <p className={SENTENCE_CLASSES}>{t("brand.affirm.todo")}</p>
      <StepSection heading={t("brand.affirm.title")} title={title}>
        <p className={SENTENCE_CLASSES}>{t("brand.affirm.intro")}</p>
        <CheckLists
          columns={[
            {
              title: t("brand.affirm.yesTitle"),
              tone: "yes",
              items: [
                t("brand.affirm.items.domain"),
                t("brand.affirm.items.registration"),
              ],
            },
            {
              title: t("brand.affirm.not.title"),
              tone: "no",
              items: [
                t("brand.affirm.not.solvency"),
                t("brand.affirm.not.serious"),
                t("brand.affirm.not.experience"),
                t("brand.affirm.not.quality"),
              ],
            },
          ]}
        />
        <p className={SENTENCE_CLASSES}>{t("brand.affirm.byHand")}</p>
      </StepSection>
      <Section variant="account" title={t("brand.affirm.preview.title")}>
        <div className="flex flex-col items-start gap-2" data-preview="">
          <VerifiedBadge
            text={tBrand("badge.label", {
              date: formatVerificationDate(now.toISOString(), locale),
            })}
          />
          <p className={MEMBER_FIELD_HELP_CLASSES}>
            {t("verif.badge.brandVerified.help")}
          </p>
          <p className={MEMBER_FIELD_HELP_CLASSES}>
            {t("brand.affirm.preview.example")}
          </p>
          <p className={MEMBER_FIELD_HELP_CLASSES}>
            {t("brand.affirm.preview.never")}
          </p>
        </div>
      </Section>
      <p className={MEMBER_FIELD_HELP_CLASSES}>{t("brandBlock.optional")}</p>
      <div className={ACTIONS_CLASSES}>
        <Button onClick={gestures.start} aria-disabled={gestures.busy !== null}>
          {expired
            ? t("ownership.code.renewExpired")
            : t("brand.affirm.continue")}
        </Button>
        <BackToProfile label={t("brand.affirm.back")} />
      </div>
      {failure}
    </div>
  );
}

/** What happened to the last request, above a new start: its code ran out, or a refusal with its reason. */
function PreviousRequest({ previous }: { previous: RowRequest }) {
  const t = useTranslations("verification");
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
  return (
    <Notice tone="warning" announce={false}>
      <BrandRefusalLines refusal={previous.refusal} />
    </Notice>
  );
}

/** Screen 2: the code, the two ways to publish it, how long, and the internal block of RG46, asked here and nowhere before (RG47, RG51). */
function PublishStep({
  journey,
  request,
  saved,
  gestures,
  failure,
  title,
}: {
  journey: BrandJourney;
  request: OwnRequest;
  saved: BrandInternalDetails | null;
  gestures: BrandJourneyGestures;
  failure: ReactNode;
  title: TitleRef;
}) {
  const t = useTranslations("verification");
  const [draft, setDraft] = useState<DetailsDraft>(() => detailsDraftOf(saved));
  const [showMissing, setShowMissing] = useState(false);
  const code = request.code;
  const busy = gestures.busy !== null;
  const missing = emptyDetailsOf(draft);

  function send() {
    const body = detailsBodyOf(draft);
    if (body === null) {
      // The first field that is missing takes the focus; nothing is sent (RG46: all three are needed).
      setShowMissing(true);
      const first = missing[0];
      if (first !== undefined) {
        document.getElementById(DETAILS_CONTROL_IDS[first])?.focus();
      }
      return;
    }
    gestures.submit(isSavedDetails(draft, saved) ? null : body);
  }

  if (code === null || journey.codeExpired) {
    return (
      <div className={STACK_CLASSES}>
        <StepSection heading={t("brand.publish.title")} title={title}>
          <Notice tone="warning" announce={false} data-request="expired">
            {t("verif.request.expired")}
          </Notice>
          <div className={ACTIONS_CLASSES}>
            <Button onClick={gestures.renew} aria-disabled={busy}>
              {t("ownership.code.renewExpired")}
            </Button>
            <CancelButton request={request} gestures={gestures} />
          </div>
          {failure}
        </StepSection>
      </div>
    );
  }
  return (
    <div className={STACK_CLASSES}>
      <StepSection heading={t("brand.publish.title")} title={title}>
        <BrandCode code={code} />
        <p className={SENTENCE_CLASSES}>{t("brand.publish.public")}</p>
        <Notice tone="info" announce={false}>
          {t("brand.publish.neverAsk")}
        </Notice>
        <p className={SENTENCE_CLASSES}>{t("brand.publish.screenshot")}</p>
      </StepSection>
      <DetailsForm
        draft={draft}
        onChange={(field, value) =>
          setDraft((current) =>
            field === "registrationCountryCode"
              ? { ...current, registrationCountryCode: countryOf(value) }
              : { ...current, [field]: value },
          )
        }
        missing={showMissing ? missing : []}
      />
      <div className={BLOCK_CLASSES}>
        <Button
          onClick={send}
          aria-disabled={busy}
          className="w-full sm:w-auto sm:self-start"
        >
          {gestures.busy === "submit"
            ? t("brand.publish.sending")
            : t("brand.publish.submit")}
        </Button>
        <div className={ACTIONS_CLASSES}>
          <Button variant="text" onClick={gestures.renew} aria-disabled={busy}>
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

/**
 * The domain code with « Copier », until when it is valid, and the two ways to publish it, a DNS TXT record
 * or a page of the domain (06 RG51): the same block on screen 2 and, while it lives, on screen 3. A new code
 * is a new box.
 */
function BrandCode({ code }: { code: OwnCode }) {
  const t = useTranslations("verification");
  const locale = useLocale();
  return (
    <>
      <p className={SENTENCE_CLASSES}>{t("brand.publish.intro")}</p>
      <p className={SUBTITLE_CLASSES}>{t("ownership.code.label")}</p>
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
      <h3 className={SUBTITLE_CLASSES}>{t("brand.publish.ways.title")}</h3>
      <ul className={cn(BLOCK_CLASSES, SENTENCE_CLASSES)} data-ways="">
        <li className="flex flex-col gap-1">
          <span className="font-semibold">
            {t("brand.publish.ways.dns.title")}
          </span>
          <span>{t("brand.publish.ways.dns.text")}</span>
        </li>
        <li className="flex flex-col gap-1">
          <span className="font-semibold">
            {t("brand.publish.ways.page.title")}
          </span>
          <span>{t("brand.publish.ways.page.text")}</span>
        </li>
      </ul>
    </>
  );
}

/** The three internal fields of RG46, each in the internal layer, written and never the colour alone (RG47, RG48). */
function DetailsForm({
  draft,
  onChange,
  missing,
}: {
  draft: DetailsDraft;
  onChange: (field: DetailsField, value: string) => void;
  /** The fields to show in error: those still empty after a click on « Envoyer ». */
  missing: readonly DetailsField[];
}) {
  const t = useTranslations("verification");
  const tBrand = useTranslations("brandProfile");
  const locale = useLocale();
  const countries = useMemo(
    () =>
      getLocalizedCountryOptions(locale).map((country) => ({
        code: country.code,
        label: country.name,
      })),
    [locale],
  );
  const common = (field: DetailsField) => ({
    id: DETAILS_CONTROL_IDS[field],
    label: t(`brand.details.${DETAILS_LABEL_KEYS[field]}.label`),
    help: t(`brand.details.${DETAILS_LABEL_KEYS[field]}.help`),
    requiredLabel: tBrand("field.required"),
    layer: { layer: "internal", label: tBrand("layer.internal") } as const,
    error: missing.includes(field) ? t("brand.details.required") : null,
  });
  return (
    <Section variant="account" title={t("brand.details.title")}>
      <div className="flex flex-col gap-4" data-internal-block="">
        <p className={SENTENCE_CLASSES}>{t("brand.details.intro")}</p>
        <TextField
          {...common("legalName")}
          name="legalName"
          value={draft.legalName}
          onChange={(value) => onChange("legalName", value)}
          maxLength={VERIFICATION_LEGAL_NAME_MAX_LENGTH}
          autoComplete="organization"
        />
        <SingleChoiceField
          {...common("registrationCountryCode")}
          name="registrationCountryCode"
          options={countries}
          value={
            draft.registrationCountryCode === ""
              ? null
              : draft.registrationCountryCode
          }
          onChange={(code) => onChange("registrationCountryCode", code)}
          placeholder={tBrand("field.choose")}
        />
        <TextField
          {...common("registrationNumber")}
          name="registrationNumber"
          value={draft.registrationNumber}
          onChange={(value) => onChange("registrationNumber", value)}
          maxLength={VERIFICATION_REGISTRATION_NUMBER_MAX_LENGTH}
        />
      </div>
    </Section>
  );
}

function CancelButton({
  request,
  gestures,
}: {
  request: OwnRequest;
  gestures: BrandJourneyGestures;
}) {
  const t = useTranslations("verification");
  if (!isCancellable(request)) {
    return null;
  }
  return (
    <Button
      variant="text"
      onClick={gestures.cancel}
      aria-disabled={gestures.busy !== null}
    >
      {t("ownership.cancel")}
    </Button>
  );
}

/**
 * Screen 3: the request is sent, an agent will check; the state stays visible in block 4 of the profile.
 * While its domain code lives, the code is shown again with the two ways (L2FU-1, the TXT fallback of a
 * request an agent opened).
 */
function SentStep({
  request,
  requestedSince,
  gestures,
  failure,
  title,
}: {
  request: OwnRequest;
  requestedSince: string | null;
  gestures: BrandJourneyGestures;
  failure: ReactNode;
  title: TitleRef;
}) {
  const t = useTranslations("verification");
  const code = requestedCodeOf(rowRequestOf(request));
  return (
    <div className={STACK_CLASSES}>
      <StepSection heading={t("brand.sent.title")} title={title}>
        <Notice tone="success" announce={false}>
          {t("brand.sent.body")}
        </Notice>
        {requestedSince === null ? null : (
          <BrandRequestState
            state={{ kind: "requested", request, since: requestedSince }}
          />
        )}
        {code === null ? null : <BrandCode code={code} />}
        <p className={SENTENCE_CLASSES}>{t("brand.sent.keepCode")}</p>
        <p className={MEMBER_FIELD_HELP_CLASSES}>{t("brand.sent.state")}</p>
      </StepSection>
      <div className={ACTIONS_CLASSES}>
        <BackToProfile label={t("brand.sent.back")} />
        <CancelButton request={request} gestures={gestures} />
      </div>
      {failure}
    </div>
  );
}

/** The badge stands: dated, until when it holds, and a new request once its reminder window is open (RG54). */
function DoneStep({
  badge,
  gestures,
  failure,
  title,
}: {
  badge: OwnBadge;
  gestures: BrandJourneyGestures;
  failure: ReactNode;
  title: TitleRef;
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  return (
    <div className={STACK_CLASSES}>
      <StepSection heading={t("brand.done.title")} title={title}>
        <BrandBadgeLine badge={badge} />
        <p className={SENTENCE_CLASSES}>{t("brand.done.removeCode")}</p>
        {badge.expiresAt === null ? null : (
          <p className={MEMBER_FIELD_HELP_CLASSES}>
            {t(`brand.done.${doneUntilKeyOf(badge)}`, {
              date: formatVerificationDate(badge.expiresAt, locale),
            })}
          </p>
        )}
      </StepSection>
      <div className={ACTIONS_CLASSES}>
        {isRenewable(badge) ? (
          // the reminder window is open (06 RG54, L2FU-2): a new request keeps the badge until it is decided
          <Button
            onClick={gestures.start}
            aria-disabled={gestures.busy !== null}
          >
            {t("brandBlock.cta.refresh")}
          </Button>
        ) : null}
        <BackToProfile label={t("brand.done.back")} />
      </div>
      {failure}
    </div>
  );
}

function BackToProfile({ label }: { label: string }) {
  const locale = useLocale();
  return (
    <Link
      href={memberPageHref("accountProfile", locale)}
      className={buttonClasses("secondary")}
    >
      {label}
    </Link>
  );
}
