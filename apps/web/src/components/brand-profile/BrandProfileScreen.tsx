"use client";

// "Mon profil de marque" (docs/mvp/17 §4.2, M2; 06 RG3, RG5, RG9, RG82 to RG85; RU-32; jalons/ruf, commit 08,
// modele-archi.md §1 to §3, modele-ux.md §1, §2, §5): the wizard of three steps (E10.1 to E10.3) in the frame C41, and
// until 09 a page of transition for the review and the page of the profile (the state, what is missing named as links
// to its step, the submission never disabled, the verification, the steps). The step is in the address (`?step=`,
// written by `history` and read by `useSearchParams`, the page reloading nothing); a draft without one opens on its
// first step still incomplete; the focus and an announcement follow each change of screen. Every hook lives here,
// above the screens, so that a change of step loses nothing (`flush()` sends what the pause still holds). This file
// draws; the state is use-brand-profile.ts, the rules brand-profile-steps.ts, brand-profile-view.ts and apps/api.
// The page of a brand: a creator reaches a page that does not exist, as the API answers (T14.3). No amount, rate, net
// or price (CLAUDE.md §2, D48, D78).
import { notFound, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import type { BrandProfileResponse } from "@influx/contracts/brand-profile";
import { useOnline } from "@/components/auth/use-online";
import {
  ACCOUNT_BACK_LINK_CLASSES,
  BACK_ICON_CLASSES,
  BACK_LINK_CLASSES,
} from "@/components/account/account-classes";
import { useMember } from "@/components/member/member-context";
import {
  recoveryOf,
  saveStatusViewOf,
} from "@/components/member/save-status-view";
import { useLeavingPage } from "@/components/member/use-leaving-page";
import { useSamePageLinks } from "@/components/member/use-same-page-links";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { actionLinkClasses } from "@/components/member/ui/action-link-classes";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { LayerBadge } from "@/components/member/ui/LayerBadge";
import { Notice } from "@/components/member/ui/Notice";
import { PageBackContext, PageHeader } from "@/components/member/ui/PageHeader";
import type { SaveStatusProps } from "@/components/member/ui/SaveStatus";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { Wizard } from "@/components/member/ui/Wizard";
import { cn } from "@/components/ui/class-names";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { BrandVerificationBlock } from "@/components/verification/BrandVerificationBlock";
import {
  useBrandVerification,
  type BrandVerificationState,
} from "@/components/verification/use-brand-verification";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  memberPageHref,
  memberPagePath,
  memberStepPath,
  STEP_QUERY_PARAMETER,
  stepOfQuery,
  stepQueryOf,
} from "@/lib/member-paths";
import { BrandLivePreview } from "./BrandLivePreview";
import {
  PROFILE_CARD_CLASSES,
  PROFILE_PAGE_CLASSES,
  SECTION_FIELDSET_CLASSES,
  SECTION_TITLE_CLASSES,
} from "./brand-profile-classes";
import { profileOptionsOf } from "./brand-profile-options";
import {
  BRAND_STEPS,
  brandScreenOf,
  minutesLeftOf,
  missingOfStep,
  queryOfScreen,
  stepOfRequired,
  stepStatesOf,
  stepsToCompleteOf,
  type BrandScreen,
  type BrandStep,
} from "./brand-profile-steps";
import {
  canSubmit,
  controlIdOfRequired,
  formatSavedTime,
  isEditable,
  labelKeyOfRequired,
  summaryOf,
  type RequiredCode,
} from "./brand-profile-view";
import {
  BrandContactFields,
  BrandExpectationFields,
  BrandIdentityFields,
  type FieldsProps,
} from "./ProfileFields";
import { ProfileStateNotice } from "./ProfileStateNotice";
import { useBrandLogo } from "./use-brand-logo";
import { useBrandProfile, type BrandProfileState } from "./use-brand-profile";

/** Two texts of a link of the page of transition, the step then what it holds: « Votre marque — Nom de la marque ». */
function joined(first: string, second: string): string {
  return `${first} — ${second}`;
}

/** The key of a screen, for the effects that follow a change of it (a step, the review, the page of the profile). */
function screenKeyOf(screen: BrandScreen): string {
  return screen.kind === "step" ? `step-${screen.step}` : screen.kind;
}

/** The page of a brand; any other role finds a page that does not exist (18 T14.3, T14.4). */
export function BrandProfileScreen() {
  const { me } = useMember();
  if (me.role !== "advertiser") {
    notFound();
  }
  return <BrandProfileView />;
}

function BrandProfileView() {
  const t = useTranslations("brandProfile");
  const tAccount = useTranslations("account");
  const locale = useLocale() as AppLocale;
  const online = useOnline();
  const { signedOut, brandProfile } = useMember();
  const { adopt } = brandProfile;
  // Read from the mount: a way out clicked while the profile loads must not be taken over by the address of a step.
  const leaving = useLeavingPage();
  const envelope = useRef<HTMLDivElement>(null);
  useSamePageLinks(envelope);
  // Each profile the API gives goes to the shell too: its column and the home write the same state.
  const state = useBrandProfile({
    onSignedOut: () => signedOut(null),
    onProfile: useCallback(
      (profile: BrandProfileResponse) => adopt(summaryOf(profile)),
      [adopt],
    ),
  });

  const back = (className: string) => (
    <Link href={memberPageHref("accountHub", locale)} className={className}>
      <span className="sr-only">{tAccount("hub.backPrefix")} </span>
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {tAccount("hub.back")}
    </Link>
  );

  const { phase, profile, draft } = state;

  // The loading title and the title of the loaded profile are two elements: a focus held by the first one (given by a
  // navigation, 17 §2.2) is handed to the second. Read as the first one is detached, before it leaves the page.
  const titleHeld = useRef(false);
  const holdTitle = useCallback((heading: HTMLHeadingElement | null) => {
    return () => {
      titleHeld.current =
        heading !== null && heading === document.activeElement;
    };
  }, []);
  const loaded = profile !== null && draft !== null;
  useEffect(() => {
    if (!loaded || !titleHeld.current) {
      return;
    }
    titleHeld.current = false;
    const title = envelope.current?.querySelector("h1");
    if (title instanceof HTMLElement) {
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
  }, [loaded]);

  if (phase === "gone") {
    notFound();
  }

  let body: ReactNode;
  if (phase === "loading" || profile === null || draft === null) {
    body = (
      <>
        <PageHeader title={t("page.title")} titleRef={holdTitle} />
        {phase === "unavailable" ? (
          <div className="flex flex-col gap-4">
            <ErrorNotice>{t("page.unavailable")}</ErrorNotice>
            <Button variant="secondary" onClick={state.reload}>
              {t("page.retry")}
            </Button>
          </div>
        ) : (
          <p role="status" className="text-sm text-text-secondary">
            {t("page.loading")}
          </p>
        )}
      </>
    );
  } else {
    body = (
      <LoadedProfile
        state={state}
        profile={profile}
        draft={draft}
        locale={locale}
        back={back(ACCOUNT_BACK_LINK_CLASSES)}
        leaving={leaving}
      />
    );
  }

  return (
    <PageBackContext value={back(BACK_LINK_CLASSES)}>
      <div ref={envelope} className={PROFILE_PAGE_CLASSES}>
        {online ? null : <Notice tone="warning">{tAccount("offline")}</Notice>}
        {body}
      </div>
    </PageBackContext>
  );
}

function LoadedProfile({
  state,
  profile,
  draft,
  locale,
  back,
  leaving,
}: {
  state: BrandProfileState;
  profile: NonNullable<BrandProfileState["profile"]>;
  draft: NonNullable<BrandProfileState["draft"]>;
  locale: AppLocale;
  back: ReactNode;
  /** True once a link to another page has been clicked: the address is then left alone. */
  leaving: RefObject<boolean>;
}) {
  const t = useTranslations("brandProfile");
  const announce = useAnnouncer();
  const options = useMemo(
    () => profileOptionsOf(t, locale, profile.references),
    [t, locale, profile.references],
  );
  const { signedOut } = useMember();
  const logo = useBrandLogo({
    onSignedOut: () => signedOut(null),
    onCompleteness: state.adoptCompleteness,
    onReview: state.refresh,
  });
  // The state of the badge: one read for the whole screen, never one per step (RUF-A §1).
  const verification = useBrandVerification({
    onSignedOut: () => signedOut(null),
  });
  const editable = isEditable(profile.status);

  // The step is the address's (RU-32): `?step=` read as Next follows it, a gesture of step writing the history.
  const searchParams = useSearchParams();
  const askedValue = searchParams.get(STEP_QUERY_PARAMETER);
  const asked = stepOfQuery(askedValue, BRAND_STEPS.length);
  const screen = brandScreenOf(profile.status, profile.missingRequired, asked);
  const screenKey = screenKeyOf(screen);
  const goTo = useCallback(
    (target: BrandStep | "review" | "profile") => {
      window.history.pushState(
        null,
        "",
        target === "profile"
          ? memberPagePath("accountProfile", locale)
          : memberStepPath("accountProfile", locale, target),
      );
    },
    [locale],
  );

  // The screen resolved is written in the address, so that the step does not move under the brand as the missing
  // fields change (the first incomplete step), and a reload comes back to it; the page of the profile has no step.
  const resolved = queryOfScreen(screen);
  useEffect(() => {
    const written = resolved === null ? null : stepQueryOf(resolved, locale);
    // A way out being followed (« ‹ Compte » clicked while the profile loaded) keeps the address.
    if (written !== askedValue && !leaving.current) {
      window.history.replaceState(
        null,
        "",
        written === null
          ? memberPagePath("accountProfile", locale)
          : memberStepPath("accountProfile", locale, resolved ?? 1),
      );
    }
  }, [resolved, askedValue, locale, leaving]);

  // What the pause still holds is sent at each change of screen, the way back included, without waiting.
  const { flush } = state;
  const [left, setLeft] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  // A step opened from the review leads back to it (« Revenir à la vérification »): kept in memory, never in the URL.
  const [origin, setOrigin] = useState({ key: screenKey, fixing: false });
  if (origin.key !== screenKey) {
    setOrigin({
      key: screenKey,
      fixing:
        screen.kind === "step" &&
        !screen.edit &&
        (origin.key === "review" || origin.fixing),
    });
  }
  const gapsLeft = useRef<number | null>(null);
  // The control a link of what is missing leads to, focused once its step is drawn.
  const pendingFocus = useRef<string | null>(null);
  const focusMissing = (code: RequiredCode) => {
    pendingFocus.current = controlIdOfRequired(code);
  };
  const shownScreen = useRef(screenKey);
  useEffect(() => {
    if (shownScreen.current === screenKey) {
      return;
    }
    const from = shownScreen.current;
    shownScreen.current = screenKey;
    flush();
    // The notice of « Save and finish later » belongs to the step it was given on.
    setLeft(false);
    window.scrollTo({ top: 0 });
    const wanted = pendingFocus.current;
    pendingFocus.current = null;
    const focus = (selector: string) =>
      document.querySelector<HTMLElement>(selector)?.focus();
    if (screen.kind === "step") {
      const step = t("wizard.announceStep", {
        step: screen.step,
        total: BRAND_STEPS.length,
        title: t(`wizard.steps.${screen.step}.title`),
      });
      const gaps = gapsLeft.current;
      announce(
        gaps === null || gaps === 0
          ? step
          : `${t("wizard.announceGaps", { count: gaps })} ${step}`,
      );
      // From the page of the profile the wizard is new and takes no focus by itself.
      if (from === "profile" || from === "review") {
        focus("[data-wizard] section h2");
      }
      if (wanted !== null) {
        // After the focus the frame gives its title.
        window.requestAnimationFrame(() =>
          document.getElementById(wanted)?.focus(),
        );
      }
    } else {
      focus("[data-profile-page] h1");
    }
    gapsLeft.current = null;
  }, [screenKey, screen, flush, announce, t]);

  // The one success that is told: the first save accepted after a failure (C25).
  const failed = useRef(false);
  useEffect(() => {
    const next = recoveryOf(failed.current, state.save);
    failed.current = next.failed;
    if (next.recovered) {
      announce(t("wizard.save.recovered"));
    }
  }, [state.save, announce, t]);

  const layerId = useId();
  const layerIds = {
    step: `${layerId}-step`,
    internal: `${layerId}-internal`,
  };
  const fields: FieldsProps = {
    profile,
    draft,
    errors: state.fieldErrors,
    options,
    change: state.change,
    websiteDomain: state.websiteDomain,
    stepLayerId: layerIds.step,
  };

  async function submit() {
    const outcome = await state.submit();
    if (outcome.kind !== "missing" || outcome.first === null) {
      return;
    }
    // CA7: the step of the first missing field opens, and the field takes the focus.
    focusMissing(outcome.first);
    goTo(stepOfRequired(outcome.first));
  }

  if (screen.kind !== "step") {
    // The way back of a page of the account, hidden from lg as on the others.
    return (
      <PageBackContext value={back}>
        <BrandProfileTransition
          profile={profile}
          state={state}
          verification={verification}
          hasDomain={draft.website.trim() !== ""}
          locale={locale}
          onSubmit={() => void submit()}
          onMissingLink={focusMissing}
        />
      </PageBackContext>
    );
  }

  const current = screen.step;
  const editing = screen.edit;
  const states = stepStatesOf(current, profile.missingRequired);
  const toComplete = stepsToCompleteOf(states);
  const view = saveStatusViewOf(state.save);
  const save: SaveStatusProps = {
    state: view.state,
    savedAt: view.at === null ? undefined : formatSavedTime(view.at, locale),
    idleText: t("wizard.save.idle"),
    savingText: t("save.saving"),
    savedText: (time) => t("wizard.save.saved", { time }),
    failedText: t("wizard.save.failed"),
    retryLabel: t("page.retry"),
    onRetry: flush,
  };
  const continueFrom = (step: BrandStep) => {
    gapsLeft.current = missingOfStep(step, profile.missingRequired).length;
    goTo(step === 3 ? "review" : ((step + 1) as BrandStep));
  };
  const missingCount = profile.missingRequired.length;

  let content: ReactNode;
  switch (current) {
    case 1:
      content = (
        <div data-section="identity" className="contents">
          <BrandIdentityFields {...fields} logo={logo} />
        </div>
      );
      break;
    case 2:
      content = (
        <div data-section="expectations" className="contents">
          <BrandExpectationFields {...fields} />
        </div>
      );
      break;
    case 3:
      content = (
        <div data-section="contact" className="contents">
          <BrandContactFields {...fields} internalLayerId={layerIds.internal} />
        </div>
      );
      break;
  }

  const name = t(`wizard.steps.${current}.title`);
  // Steps 1 and 2 are public, step 3 has no label of its own (its values carry theirs, F0 Q5).
  const layered = current !== 3;

  return (
    <>
      {editing ? (
        <a
          href={memberPagePath("accountProfile", locale)}
          data-back-profile=""
          className={cn(BACK_LINK_CLASSES, "self-start")}
        >
          <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
          {t("page.title")}
        </a>
      ) : (
        back
      )}
      <Wizard
        title={t(editing ? "wizard.editTitle" : "wizard.title")}
        progress={t("wizard.progress", {
          step: current,
          total: BRAND_STEPS.length,
        })}
        stepsLabel={t("wizard.stepsLabel")}
        steps={BRAND_STEPS.map((step) => ({
          id: `step-${step}`,
          label: t("wizard.segment", {
            step,
            title: t(`wizard.steps.${step}.title`),
            state: states[step],
          }),
          state: states[step],
          href: memberStepPath("accountProfile", locale, step),
        }))}
        status={
          profile.status === "draft" ? (
            <p className="flex flex-wrap items-center gap-2 text-sm text-text-secondary">
              <StatusBadge tone="neutral">{t("state.draft")}</StatusBadge>
              <span>{t("wizard.draftNote")}</span>
            </p>
          ) : (
            <ProfileStateNotice source={summaryOf(profile)} locale={locale} />
          )
        }
        remaining={
          editing
            ? undefined
            : current === 1
              ? t("wizard.totalTime", { minutes: minutesLeftOf(1) })
              : t("wizard.timeLeft", { minutes: minutesLeftOf(current) })
        }
        toComplete={
          toComplete === 0
            ? undefined
            : t("wizard.toComplete", { count: toComplete })
        }
        check={{
          label:
            missingCount === 0
              ? t("wizard.allFilled")
              : t("wizard.toCheck", { count: missingCount }),
          href: memberStepPath("accountProfile", locale, "review"),
        }}
        leave={
          editing
            ? undefined
            : {
                label: t("wizard.leave"),
                onClick: () => {
                  flush();
                  setLeft(true);
                  announce(t("wizard.leaveAnnounce"));
                },
              }
        }
        save={save}
        name={name}
        intro={t(`wizard.steps.${current}.intro`)}
        stepAction={
          layered ? (
            <ActionLink
              pressed={previewOpen}
              onClick={() => setPreviewOpen((open) => !open)}
            >
              {t("preview.toggle")}
            </ActionLink>
          ) : undefined
        }
        badge={
          layered ? (
            <LayerBadge
              id={layerIds.step}
              layer="public"
              label={t("layer.public")}
              wrap
            />
          ) : undefined
        }
        back={
          current === 1
            ? undefined
            : {
                label: t("wizard.previous"),
                onClick: () => goTo((current - 1) as BrandStep),
              }
        }
        next={
          editing && profile.status !== "rejected"
            ? {
                label: t("wizard.backToProfile"),
                onClick: () => goTo("profile"),
              }
            : origin.fixing || (editing && profile.status === "rejected")
              ? {
                  label: t("wizard.backToReview"),
                  onClick: () => goTo("review"),
                }
              : {
                  label:
                    current === 3
                      ? t("wizard.toReview")
                      : t("wizard.next", {
                          step: t(
                            `wizard.steps.${(current + 1) as BrandStep}.title`,
                          ),
                        }),
                  onClick: () => continueFrom(current),
                }
        }
        notice={
          // « Save and finish later » tells the draft is saved; never over a save that failed (C25 says it).
          left && state.save.kind !== "retrying" ? (
            <Notice tone="success" announce={false}>
              {t("wizard.leaveNotice")}
            </Notice>
          ) : undefined
        }
      >
        {layered && previewOpen ? (
          <BrandLivePreview
            draft={draft}
            country={profile.country}
            logo={logo.logo}
            options={options}
          />
        ) : null}
        {/* A suspended profile is read, never written (17 §4.2): its fields frozen until E10.6 of 09. */}
        <fieldset disabled={!editable} className={SECTION_FIELDSET_CLASSES}>
          {content}
        </fieldset>
      </Wizard>
    </>
  );
}

/**
 * The page of transition of the review and of the profile (ruf/modele-archi.md §3, until 09): the state and its
 * notice, the answer of the last submission, what is missing named as links to its step, the submission never
 * disabled (RG5), the verification of the brand, and the three steps as links.
 */
function BrandProfileTransition({
  profile,
  state,
  verification,
  hasDomain,
  locale,
  onSubmit,
  onMissingLink,
}: {
  profile: BrandProfileResponse;
  state: BrandProfileState;
  verification: BrandVerificationState;
  hasDomain: boolean;
  locale: AppLocale;
  onSubmit: () => void;
  onMissingLink: (code: RequiredCode) => void;
}) {
  const t = useTranslations("brandProfile");
  const missing = profile.missingRequired;
  const submittable = canSubmit(profile.status);
  const missingLabel = (code: RequiredCode) =>
    t(`fields.${labelKeyOfRequired(code)}.label`);
  const names = new Intl.ListFormat(locale, {
    style: "long",
    type: "conjunction",
  }).format(missing.map((code) => missingLabel(code).toLowerCase()));
  return (
    <div data-profile-page="" className="flex flex-col gap-6">
      <PageHeader title={t("page.title")} />
      <ProfileStateNotice source={summaryOf(profile)} locale={locale} />
      <SubmitFeedback submitState={state.submitState} />
      <section className={PROFILE_CARD_CLASSES}>
        <p className="text-sm text-text-primary">
          {missing.length === 0
            ? t("progress.allSet")
            : t("publish.missing", { count: missing.length, fields: names })}
        </p>
        {missing.length === 0 ? null : (
          <ul className="flex flex-col gap-1">
            {missing.map((code) => (
              <li key={code}>
                <a
                  href={memberStepPath(
                    "accountProfile",
                    locale,
                    stepOfRequired(code),
                  )}
                  data-publish-missing={code}
                  onClick={() => onMissingLink(code)}
                  className={actionLinkClasses("inline", true)}
                >
                  {joined(
                    t(`wizard.steps.${stepOfRequired(code)}.title`),
                    missingLabel(code),
                  )}
                </a>
              </li>
            ))}
          </ul>
        )}
        {submittable ? (
          <div className="flex flex-col items-start gap-2">
            <Button
              aria-disabled={state.submitState === "submitting" || undefined}
              onClick={onSubmit}
            >
              {state.submitState === "submitting"
                ? t("submit.busy")
                : t("submit.label")}
            </Button>
            <p className="text-sm text-text-secondary">{t("submit.explain")}</p>
          </div>
        ) : null}
      </section>
      <nav aria-label={t("wizard.stepsLabel")} className={PROFILE_CARD_CLASSES}>
        <ul className="flex flex-col gap-2">
          {BRAND_STEPS.map((step) => (
            <li key={step}>
              <a
                href={memberStepPath("accountProfile", locale, step)}
                data-step-link={step}
                className={actionLinkClasses("inline", false)}
              >
                {joined(
                  t("wizard.progress", { step, total: BRAND_STEPS.length }),
                  t(`wizard.steps.${step}.title`),
                )}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <section
        data-section="verification"
        aria-labelledby="brand-profile-verification-title"
        className={PROFILE_CARD_CLASSES}
      >
        <div className="flex flex-wrap items-center gap-2">
          <h2
            id="brand-profile-verification-title"
            className={SECTION_TITLE_CLASSES}
          >
            {t("section.verification")}
          </h2>
          <LayerBadge layer="internal" label={t("layer.internal")} />
        </div>
        <BrandVerificationBlock
          hasDomain={hasDomain}
          verification={verification}
        />
      </section>
    </div>
  );
}

/** The answer of the last click on the submission: success, or why nothing was sent. */
function SubmitFeedback({
  submitState,
}: {
  submitState: BrandProfileState["submitState"];
}) {
  const t = useTranslations("brandProfile");
  switch (submitState) {
    case "done":
      return <Notice tone="success">{t("submit.done")}</Notice>;
    case "unavailable":
      return <ErrorNotice>{t("submit.unavailable")}</ErrorNotice>;
    case "unsaved":
      return <ErrorNotice>{t("submit.unsaved")}</ErrorNotice>;
    case "locked":
      return <ErrorNotice>{t("submit.locked")}</ErrorNotice>;
    default:
      return null;
  }
}
