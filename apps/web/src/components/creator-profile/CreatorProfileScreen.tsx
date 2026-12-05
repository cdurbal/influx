"use client";

// "Mon profil" of a creator as a wizard (docs/mvp/17 §5.2, C2; 07 RG1, RG4, RG8 to RG10, RG27, RG111, RG112; RU-32;
// jalons/ruf, commit 02, modele-archi.md §1 and §3, modele-ux.md §1, §5): the frame C41 for the five steps, the step
// in the address (`?step=`, written by `history` and read by `useSearchParams`, the page reloading nothing), the first
// step still incomplete when the address names none, the focus and an announcement at each change of step. Steps 1 to
// 4 (E03.1 to E03.4) are drawn in full; step 5 holds its blocks of today until RUF-06, and the review and « Mon profil »
// are a page of transition until RUF-07: the refusal, the notices, the frozen form, the switch of the search (RG8), the
// card of the publication and the steps as links. Every hook lives here, above the steps, so that a change of
// step loses nothing (each `flush()` sends what its pause still holds). This file draws; the state is the hooks', the
// rules creator-profile-steps.ts, creator-profile-view.ts and apps/api. The page of a creator: a brand reaches its own
// screen, whatever the address. No amount, rate, net or price (D78, D48).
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
} from "react";
import { useOnline } from "@/components/auth/use-online";
import {
  ACCOUNT_BACK_LINK_CLASSES,
  BACK_ICON_CLASSES,
  BACK_LINK_CLASSES,
} from "@/components/account/account-classes";
import {
  PROFILE_CARD_CLASSES,
  PROFILE_PAGE_CLASSES,
  SECTION_FIELDSET_CLASSES,
  SECTION_TITLE_CLASSES,
} from "@/components/brand-profile/brand-profile-classes";
import { formatSavedTime } from "@/components/brand-profile/brand-profile-view";
import { useMember } from "@/components/member/member-context";
import {
  recoveryOf,
  saveStatusViewOf,
} from "@/components/member/save-status-view";
import { useSamePageLinks } from "@/components/member/use-same-page-links";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { LayerBadge } from "@/components/member/ui/LayerBadge";
import { Notice } from "@/components/member/ui/Notice";
import { PageBackContext, PageHeader } from "@/components/member/ui/PageHeader";
import type { SaveStatusProps } from "@/components/member/ui/SaveStatus";
import { Wizard } from "@/components/member/ui/Wizard";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { cn } from "@/components/ui/class-names";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import {
  CheckIcon,
  ChevronLeftIcon,
  CircleAlertIcon,
  EyeIcon,
} from "@/components/ui/icons";
import { useCreatorVerification } from "@/components/verification/use-creator-verification";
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
import { AudienceFields } from "./CreatorAudienceFields";
import { NetworksFields } from "./CreatorNetworksFields";
import { OfferFields } from "./CreatorOfferFields";
import { PortfolioFields } from "./CreatorPortfolioFields";
import {
  EditorialFields,
  PresentationFields,
  type CreatorFieldsProps,
} from "./CreatorProfileFields";
import {
  PublicationCard,
  PublicationNotices,
  PublicationRefusal,
} from "./CreatorPublicationCard";
import { TrustFields } from "./CreatorTrustBlock";
import {
  bandLabelOf,
  creatorOptionsOf,
  networkOptionsOf,
} from "./creator-profile-options";
import {
  CREATOR_STEPS,
  creatorScreenOf,
  minutesLeftOf,
  missingOfStep,
  queryOfScreen,
  stepStatesOf,
  stepsToCompleteOf,
  type CreatorScreen,
  type CreatorStep,
} from "./creator-profile-steps";
import { creatorSummaryOf, isEditable } from "./creator-profile-view";
import {
  accountVerifiedOf,
  frozenNoticeKeyOf,
} from "./creator-publication-view";
import { useCreatorAudience } from "./use-creator-audience";
import { useCreatorNetworks } from "./use-creator-networks";
import { useCreatorPortfolio } from "./use-creator-portfolio";
import { useCreatorPublication } from "./use-creator-publication";
import {
  useCreatorProfile,
  type CreatorProfileState,
} from "./use-creator-profile";

/** The steps of the page of transition, as links: from lg the state sits under the name. */
const SUMMARY_LINK_CLASSES =
  "flex min-h-(--size-touch-target) flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-md px-3 py-2 text-text-primary hover:bg-surface-raised";
const SUMMARY_STATE_CLASSES =
  "inline-flex items-center gap-1 text-sm text-text-secondary";

/** The key of a screen, for the effects that follow a change of it (a step, the review, « Mon profil »). */
function screenKeyOf(screen: CreatorScreen): string {
  return screen.kind === "step" ? `step-${screen.step}` : screen.kind;
}

/** The page of a creator; any other role finds a page that does not exist (18 T14.3, T14.4). */
export function CreatorProfileScreen() {
  const { me } = useMember();
  if (me.role !== "creator") {
    notFound();
  }
  return <CreatorProfileView />;
}

function CreatorProfileView() {
  const t = useTranslations("creatorProfile");
  const tAccount = useTranslations("account");
  const locale = useLocale() as AppLocale;
  const online = useOnline();
  const { signedOut, creatorProfile } = useMember();
  const { adopt } = creatorProfile;
  const state = useCreatorProfile({ onSignedOut: () => signedOut(null) });
  const envelope = useRef<HTMLDivElement>(null);
  useSamePageLinks(envelope);
  // Each profile the API gives goes to the shell too: its column and the home write the same state.
  const held = state.profile;
  useEffect(() => {
    if (held !== null) {
      adopt(creatorSummaryOf(held));
    }
  }, [held, adopt]);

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
  const loaded = profile !== null && draft !== null && profile.alias !== null;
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
  } else if (profile.alias === null) {
    // Without a storefront nothing is asked: the notice alone, no step (17 §5.2; ruf/modele-archi.md §1).
    body = (
      <>
        <PageHeader title={t("page.title")} />
        <Notice tone="info">{t("page.noStorefront")}</Notice>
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
}: {
  state: CreatorProfileState;
  profile: NonNullable<CreatorProfileState["profile"]>;
  draft: NonNullable<CreatorProfileState["draft"]>;
  locale: AppLocale;
  back: ReactNode;
}) {
  const t = useTranslations("creatorProfile");
  const tBrand = useTranslations("brandProfile");
  const announce = useAnnouncer();
  const options = useMemo(
    () => creatorOptionsOf(t, tBrand, locale, profile.references),
    [t, tBrand, locale, profile.references],
  );
  const { signedOut } = useMember();
  const networkOptions = useMemo(
    () => networkOptionsOf(tBrand, profile.references),
    [tBrand, profile.references],
  );
  const networks = useCreatorNetworks({
    onSignedOut: () => signedOut(null),
    report: state.reportSave,
    onProgress: state.applyProgress,
  });
  const audience = useCreatorAudience({
    networks,
    onSignedOut: () => signedOut(null),
    report: state.reportSave,
  });
  // The state of the verification of the lines: one read for the whole screen, never one per step (RUF-A §1).
  const verification = useCreatorVerification({
    onSignedOut: () => signedOut(null),
  });
  const editable = isEditable(profile);

  // The step is the address's (RU-32): `?step=` read as Next follows it, a gesture of step writing the history.
  const searchParams = useSearchParams();
  const askedValue = searchParams.get(STEP_QUERY_PARAMETER);
  const asked = stepOfQuery(askedValue, CREATOR_STEPS.length);
  const screen = creatorScreenOf(
    profile.status,
    profile.missingRequired,
    asked,
  );
  const screenKey = screenKeyOf(screen);
  const goTo = useCallback(
    (target: CreatorStep | "review") => {
      window.history.pushState(
        null,
        "",
        memberStepPath("accountProfile", locale, target),
      );
    },
    [locale],
  );

  // The screen resolved is written in the address, so that the step does not move under the creator as the missing
  // fields change (the first incomplete step), and a reload comes back to it; « Mon profil » has no step (replaceState).
  const resolved = queryOfScreen(screen);
  useEffect(() => {
    const written = resolved === null ? null : stepQueryOf(resolved, locale);
    if (written !== askedValue) {
      window.history.replaceState(
        null,
        "",
        written === null
          ? memberPagePath("accountProfile", locale)
          : memberStepPath("accountProfile", locale, resolved ?? 1),
      );
    }
  }, [resolved, askedValue, locale]);

  // Block 6 and the card of the publication change what the profile says (its count, its state, what is missing):
  // the profile is read again after each gesture, the draft left alone.
  const portfolio = useCreatorPortfolio({
    onSignedOut: () => signedOut(null),
    onChanged: () => void state.refresh(),
  });
  const publication = useCreatorPublication({
    onSignedOut: () => signedOut(null),
    onChanged: state.refresh,
    onSearchable: state.applyVisibility,
    // RG90: the card names what is missing, each as a link to its step; the review stays shown so that the list is read.
    onMissing: () => undefined,
  });

  // What the pause still holds is sent at each change of screen, the way back included, without waiting.
  const { flush } = state;
  const flushNetworks = networks.flush;
  const flushAudience = audience.flush;
  const flushAll = useCallback(() => {
    flush();
    flushNetworks();
    flushAudience();
  }, [flush, flushNetworks, flushAudience]);
  const [left, setLeft] = useState(false);
  const gapsLeft = useRef<number | null>(null);
  const shownScreen = useRef(screenKey);
  useEffect(() => {
    if (shownScreen.current === screenKey) {
      return;
    }
    shownScreen.current = screenKey;
    flushAll();
    // The notice of « Save and finish later » belongs to the step it was given on.
    setLeft(false);
    window.scrollTo({ top: 0 });
    if (screen.kind === "step") {
      const step = t("wizard.announceStep", {
        step: screen.step,
        total: CREATOR_STEPS.length,
        title: t(`wizard.steps.${screen.step}.title`),
      });
      const gaps = gapsLeft.current;
      announce(
        gaps === null || gaps === 0
          ? step
          : `${t("wizard.announceGaps", { count: gaps })} ${step}`,
      );
    } else {
      document.querySelector<HTMLElement>("[data-profile-page] h1")?.focus();
    }
    gapsLeft.current = null;
  }, [screenKey, screen, flushAll, announce, t]);

  // The one success that is told: the first save accepted after a failure (C25).
  const failed = useRef(false);
  useEffect(() => {
    const next = recoveryOf(failed.current, state.save);
    failed.current = next.failed;
    if (next.recovered) {
      announce(t("save.recovered"));
    }
  }, [state.save, announce, t]);

  const fields: CreatorFieldsProps = {
    profile,
    draft,
    errors: state.fieldErrors,
    options,
    change: state.change,
  };
  const labelOf = (code: string) =>
    networkOptions.find((option) => option.code === code)?.label ?? code;
  const layerId = useId();
  const layerIds = {
    step: `${layerId}-step`,
    internal: `${layerId}-internal`,
  };

  if (screen.kind !== "step") {
    return (
      <TransitionPage
        profile={profile}
        publication={publication}
        locale={locale}
      />
    );
  }

  const current = screen.step;
  const states = stepStatesOf(current, profile.missingRequired);
  const toComplete = stepsToCompleteOf(states);
  const view = saveStatusViewOf(state.save);
  const save: SaveStatusProps = {
    state: view.state,
    savedAt: view.at === null ? undefined : formatSavedTime(view.at, locale),
    idleText: t("save.idle"),
    savingText: t("save.saving"),
    savedText: (time) => t("save.saved", { time }),
    failedText: t("save.retry"),
    retryLabel: t("page.retry"),
    onRetry: flushAll,
  };
  const continueFrom = (step: CreatorStep) => {
    gapsLeft.current = missingOfStep(step, profile.missingRequired).length;
    goTo(step === 5 ? "review" : ((step + 1) as CreatorStep));
  };
  const frozenKey = frozenNoticeKeyOf(profile.status);

  let content: ReactNode;
  switch (current) {
    case 1:
      content = (
        <div data-section="presentation" className="contents">
          <PresentationFields {...fields} layerIds={layerIds} />
        </div>
      );
      break;
    case 2:
      content = (
        <div data-section="editorial" className="contents">
          <EditorialFields {...fields} stepLayerId={layerIds.step} />
        </div>
      );
      break;
    case 3:
      content = (
        <div data-section="networks" className="contents">
          <NetworksFields
            state={networks}
            networks={networkOptions}
            labelOf={labelOf}
            bandLabelOf={(group, code) => bandLabelOf(t, group, code)}
            verification={verification}
            stepLayerId={layerIds.step}
            incomplete={missingOfStep(3, profile.missingRequired).length > 0}
            readOnly={!editable}
          />
        </div>
      );
      break;
    case 4:
      content = (
        <div data-section="audience" className="contents">
          <AudienceFields
            networks={networks}
            audience={audience}
            labelOf={labelOf}
            stepLayerId={layerIds.step}
            readOnly={!editable}
          />
        </div>
      );
      break;
    case 5:
      content = (
        <div data-section="offer" className="contents">
          <OfferFields
            {...fields}
            stepLayerId={layerIds.step}
            readOnly={!editable}
            networkCodes={
              networks.phase === "ready"
                ? new Set(networks.lines.map((line) => line.networkCode))
                : null
            }
          >
            <div data-section="portfolio" className="contents">
              <PortfolioFields
                state={portfolio}
                editable={editable}
                stepLayerId={layerIds.step}
              />
            </div>
          </OfferFields>
        </div>
      );
      break;
  }

  return (
    <>
      {back}
      <Wizard
        title={t(screen.edit ? "wizard.editTitle" : "wizard.title")}
        progress={t("wizard.progress", {
          step: current,
          total: CREATOR_STEPS.length,
        })}
        stepsLabel={t("wizard.stepsLabel")}
        steps={CREATOR_STEPS.map((step) => ({
          id: `step-${step}`,
          label: t("wizard.segment", {
            step,
            title: t(`wizard.steps.${step}.title`),
            state: states[step],
          }),
          state: states[step],
          href: memberStepPath("accountProfile", locale, step),
        }))}
        remaining={
          current === 1
            ? t("wizard.totalTime", { minutes: minutesLeftOf(1) })
            : t("wizard.timeLeft", { minutes: minutesLeftOf(current) })
        }
        toComplete={
          toComplete === 0
            ? undefined
            : t("wizard.toComplete", { count: toComplete })
        }
        leave={{
          label: t("wizard.leave"),
          onClick: () => {
            flushAll();
            setLeft(true);
            announce(t("wizard.leaveAnnounce"));
          },
        }}
        save={save}
        name={t(`wizard.steps.${current}.title`)}
        intro={t(`wizard.steps.${current}.intro`)}
        badge={
          <LayerBadge
            id={layerIds.step}
            layer={current === 3 || current === 4 ? "revealed" : "public"}
            label={t(
              current === 3 || current === 4
                ? "layer.revealed"
                : "layer.public",
            )}
            wrap
          />
        }
        back={
          current === 1
            ? undefined
            : {
                label: t("wizard.previous"),
                onClick: () => goTo((current - 1) as CreatorStep),
              }
        }
        next={{
          label: current === 5 ? t("wizard.toReview") : t("wizard.next"),
          onClick: () => continueFrom(current),
        }}
        notice={
          <>
            {/* « Save and finish later » tells the draft is saved; never over a save that failed (C25 says it). */}
            {left && state.save.kind !== "retrying" ? (
              <Notice tone="success" announce={false}>
                {t("wizard.leaveNotice")}
              </Notice>
            ) : null}
            {/* L2GU-3: a frozen form says why, in the form (never greyed out without a word). */}
            {frozenKey === null ? null : (
              <Notice tone="info" announce={false}>
                {t(frozenKey)}
              </Notice>
            )}
          </>
        }
      >
        {/* Steps 3 to 5 freeze their fields themselves: on a frozen profile the rows still open (E03.3), each
            network is still chosen (E03.4) and each visual opens, read only (E03.5). */}
        <fieldset
          disabled={!editable && current < 3}
          className={SECTION_FIELDSET_CLASSES}
        >
          {content}
        </fieldset>
      </Wizard>
    </>
  );
}

/**
 * The review and « Mon profil » until RUF-07 (ruf/modele-archi.md §3): the refusal, what waits for an answer, the frozen
 * form told, whether the account is verified and the switch of the search (RG8), the steps as links, the way to the
 * preview and the card of the publication, never disabled (RG4).
 */
function TransitionPage({
  profile,
  publication,
  locale,
}: {
  profile: NonNullable<CreatorProfileState["profile"]>;
  publication: ReturnType<typeof useCreatorPublication>;
  locale: AppLocale;
}) {
  const t = useTranslations("creatorProfile");
  const frozenKey = frozenNoticeKeyOf(profile.status);
  const trustDisabled = profile.status === "suspended";
  const titleId = useId();
  return (
    <div data-profile-page="" className="flex flex-col gap-6">
      <PageHeader title={t("page.title")} />
      <PublicationRefusal profile={profile} />
      <PublicationNotices profile={profile} />
      {frozenKey === null ? null : (
        <Notice tone="info" announce={false}>
          {t(frozenKey)}
        </Notice>
      )}
      <StepSummary missing={profile.missingRequired} locale={locale} />
      <section
        aria-labelledby={titleId}
        data-section="trust"
        className={PROFILE_CARD_CLASSES}
      >
        <h2 id={titleId} className={cn(SECTION_TITLE_CLASSES, "mb-5")}>
          {t("sections.trust")}
        </h2>
        <fieldset disabled={trustDisabled} className={SECTION_FIELDSET_CLASSES}>
          <TrustFields
            accountVerified={accountVerifiedOf(profile.missingRequired)}
            isSearchable={profile.isSearchable}
            publication={publication}
            disabled={trustDisabled}
          />
        </fieldset>
      </section>
      <PublicationCard profile={profile} publication={publication} />
    </div>
  );
}

/** The five steps and where each stands, as links to the step (`?step=n`): text AND icon, never the icon alone. */
function StepSummary({
  missing,
  locale,
}: {
  missing: NonNullable<CreatorProfileState["profile"]>["missingRequired"];
  locale: AppLocale;
}) {
  const t = useTranslations("creatorProfile");
  return (
    <nav aria-label={t("summary.title")} className="flex flex-col gap-3">
      <ol className="flex flex-col gap-1">
        {CREATOR_STEPS.map((step) => {
          const complete = missingOfStep(step, missing).length === 0;
          const name = `${step}. ${t(`wizard.steps.${step}.title`)}`;
          const StateIcon = complete ? CheckIcon : CircleAlertIcon;
          return (
            <li key={step}>
              <a
                href={memberStepPath("accountProfile", locale, step)}
                className={SUMMARY_LINK_CLASSES}
              >
                <span>{name}</span>
                <span className={SUMMARY_STATE_CLASSES}>
                  <StateIcon
                    aria-hidden="true"
                    className="size-(--size-icon-sm) shrink-0"
                  />
                  {complete ? t("summary.complete") : t("summary.incomplete")}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
      {/* The way to the card as a brand reads it (07 RG104): a page of its own, below the profile. */}
      <Link
        href={memberPageHref("accountProfilePreview", locale)}
        data-preview-link=""
        className={cn(buttonClasses("secondary"), "self-start")}
      >
        <EyeIcon
          aria-hidden="true"
          className="size-(--size-icon-md) shrink-0"
        />
        {t("preview.title")}
      </Link>
    </nav>
  );
}
