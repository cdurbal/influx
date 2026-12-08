"use client";

// The wizard of a brand's campaign (E07.1 to E07.5; docs/mvp/17 §4.3, M3; 09 RG4, RG108 to RG110; RU-32; jalons/rug,
// commit 02, modele-archi.md §1, §3, §4, modele-ux.md §1, §2): the five steps in the frame C41, the review before
// sending (`verifier` · `review`), the column's steps under « Campagnes » (F0 Q4 a, D97). The step is in the address
// (`?step=`, written by `history` and read by `useSearchParams`, the page reloading nothing); a draft without one opens
// on its first step with a gap, the review when nothing is missing; the focus and an announcement follow each change of
// screen, never the first load. Every hook lives here, above the steps, so that a change of step loses nothing
// (`flush()` sends what the pause still holds). Until RUG-07 a campaign the brand no longer writes reads as the record
// of the transition (RUG-A §4): its state, its passages, its five steps set; until RUG-05 the review is the panel of
// the submission as it was. This file draws; the state is use-campaign.ts, the rules campaign-steps.ts,
// campaign-view.ts and apps/api. The page of a brand: a creator, another brand's campaign and an identifier that is
// nobody's all reach a page that does not exist, as the API answers (T14). No amount is entered, shown or computed
// (CLAUDE.md §2, D78).
import type { CampaignResponse } from "@influx/contracts/campaign";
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
import {
  BACK_ICON_CLASSES,
  BACK_LINK_CLASSES,
} from "@/components/account/account-classes";
import { useOnline } from "@/components/auth/use-online";
import { formatSavedTime } from "@/components/brand-profile/brand-profile-view";
import { useMember } from "@/components/member/member-context";
import {
  leaveOutcomeOf,
  recoveryOf,
  saveStatusViewOf,
} from "@/components/member/save-status-view";
import { useLeavingPage } from "@/components/member/use-leaving-page";
import { useSamePageLinks } from "@/components/member/use-same-page-links";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { LayerBadge } from "@/components/member/ui/LayerBadge";
import { Notice } from "@/components/member/ui/Notice";
import { PageBackContext, PageHeader } from "@/components/member/ui/PageHeader";
import type { SaveStatusProps } from "@/components/member/ui/SaveStatus";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { Wizard } from "@/components/member/ui/Wizard";
import { SECTION_TITLE } from "@/components/member/ui/heading-classes";
import { cn } from "@/components/ui/class-names";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  CAMPAIGN_PAGE,
  CAMPAIGNS_PAGE,
  memberPageHref,
  memberPagePath,
  memberStepPath,
  STEP_QUERY_PARAMETER,
  stepOfQuery,
  stepQueryOf,
} from "@/lib/member-paths";
import { CampaignAudienceFields } from "./CampaignAudienceFields";
import { CampaignBudgetFields } from "./CampaignBudgetFields";
import { CampaignCalendarFields } from "./CampaignCalendarFields";
import { CampaignLifecyclePanel } from "./CampaignLifecyclePanel";
import { CampaignOfferFields } from "./CampaignOfferFields";
import { CampaignProductFields } from "./CampaignProductFields";
import { CampaignStatusText } from "./CampaignStatusText";
import { CampaignSubmitPanel, useSubmission } from "./CampaignSubmitPanel";
import {
  CampaignWorkFields,
  type DeliverablesState,
} from "./CampaignWorkFields";
import {
  CAMPAIGN_FIELDSET_CLASSES,
  CAMPAIGN_PAGE_CLASSES,
} from "./campaign-classes";
import type { CampaignFieldsProps } from "./campaign-field-texts";
import { deliverablesMemoryOf } from "./campaign-deliverables";
import { campaignOptionsOf } from "./campaign-options";
import {
  CAMPAIGN_STEP_MINUTES,
  CAMPAIGN_WIZARD_STEPS,
  campaignColumnOf,
  campaignMinutesLeftOf,
  campaignScreenOf,
  campaignStepStatesOf,
  campaignStepsToCompleteOf,
  missingOfStep,
  queryOfScreen,
  type CampaignScreen,
} from "./campaign-steps";
import { controlIdOf, STATUS_TONES, type DraftKey } from "./campaign-view";
import type { CampaignStep } from "./campaign-domain";
import { useCampaign, type CampaignState } from "./use-campaign";

/** The key of a screen, for the effects that follow a change of it (a step, the review, the record). */
function screenKeyOf(screen: CampaignScreen): string {
  return screen.kind === "step" ? `step-${screen.step}` : screen.kind;
}

/** The page of a brand; any other role finds a page that does not exist (18 T14.3, T14.4). */
export function CampaignFormScreen({ id }: { id: string }) {
  const { me } = useMember();
  if (me.role !== "advertiser") {
    notFound();
  }
  return <CampaignFormView id={id} />;
}

function CampaignFormView({ id }: { id: string }) {
  const t = useTranslations("campaign");
  const tAccount = useTranslations("account");
  const locale = useLocale() as AppLocale;
  const online = useOnline();
  const { signedOut } = useMember();
  // Read from the mount: a way out clicked while the campaign loads must not be taken over by the address of a step.
  const leaving = useLeavingPage();
  const envelope = useRef<HTMLDivElement>(null);
  useSamePageLinks(envelope);
  const state = useCampaign(id, { onSignedOut: () => signedOut(null) });

  const back = (
    <Link
      href={memberPageHref(CAMPAIGNS_PAGE, locale)}
      className={BACK_LINK_CLASSES}
    >
      <span className="sr-only">{t("form.backPrefix")} </span>
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {t("form.back")}
    </Link>
  );

  const { phase, campaign, draft } = state;
  if (phase === "gone") {
    notFound();
  }

  let body: ReactNode;
  if (phase === "loading" || campaign === null || draft === null) {
    body = (
      <>
        <PageHeader title={t("meta.form")} titleSize="section" />
        {phase === "unavailable" ? (
          <div className="flex flex-col gap-4">
            <ErrorNotice>{t("form.unavailable")}</ErrorNotice>
            <Button variant="secondary" onClick={state.reload}>
              {t("form.retry")}
            </Button>
          </div>
        ) : (
          <p role="status" className="text-sm text-text-secondary">
            {t("form.loading")}
          </p>
        )}
      </>
    );
  } else {
    body = (
      <LoadedCampaign
        state={state}
        campaign={campaign}
        draft={draft}
        locale={locale}
        back={back}
        leaving={leaving}
      />
    );
  }

  return (
    <PageBackContext value={back}>
      <div ref={envelope} className={CAMPAIGN_PAGE_CLASSES}>
        {online ? null : <Notice tone="warning">{tAccount("offline")}</Notice>}
        {body}
      </div>
    </PageBackContext>
  );
}

function LoadedCampaign({
  state,
  campaign,
  draft,
  locale,
  back,
  leaving,
}: {
  state: CampaignState;
  campaign: CampaignResponse;
  draft: NonNullable<CampaignState["draft"]>;
  locale: AppLocale;
  back: ReactNode;
  /** True once a link to another page has been clicked: the address is then left alone. */
  leaving: RefObject<boolean>;
}) {
  const t = useTranslations("campaign");
  const tBrand = useTranslations("brandProfile");
  const announce = useAnnouncer();
  const { showProfileSteps } = useMember();
  const options = useMemo(
    () => campaignOptionsOf(t, tBrand, locale, campaign.references),
    [t, tBrand, locale, campaign.references],
  );

  // What step 2 remembers while the page stays open (E07-Q6): above the steps, so that a change of step loses nothing.
  const [memory, setMemory] = useState(() =>
    deliverablesMemoryOf(draft.deliverables, campaign.references.formats),
  );
  const deliverables: DeliverablesState = { memory, setMemory };

  // The step is the address's (RU-32): `?step=` read as Next follows it, a gesture of step writing the history.
  const searchParams = useSearchParams();
  const askedValue = searchParams.get(STEP_QUERY_PARAMETER);
  const asked = stepOfQuery(askedValue, CAMPAIGN_WIZARD_STEPS.length);
  const screen = campaignScreenOf(
    campaign.status,
    campaign.missingRequired,
    asked,
  );
  const screenKey = screenKeyOf(screen);
  const goTo = useCallback(
    (target: CampaignStep | "review") => {
      window.history.pushState(
        null,
        "",
        memberStepPath(CAMPAIGN_PAGE, locale, target, campaign.id),
      );
    },
    [locale, campaign.id],
  );

  // The screen resolved is written in the address, so that the step does not move under the brand as the missing
  // fields change, and a reload comes back to it; the record has no step (`?step` cleared).
  const resolved = queryOfScreen(screen);
  useEffect(() => {
    const written = resolved === null ? null : stepQueryOf(resolved, locale);
    if (written !== askedValue && !leaving.current) {
      window.history.replaceState(
        null,
        "",
        resolved === null
          ? memberPagePath(CAMPAIGN_PAGE, locale, campaign.id)
          : memberStepPath(CAMPAIGN_PAGE, locale, resolved, campaign.id),
      );
    }
  }, [resolved, askedValue, locale, leaving, campaign.id]);

  const { flush } = state;
  const [left, setLeft] = useState(false);
  // « Enregistrer et reprendre plus tard » waits for its save before telling (E07.1-CA08).
  const [leavePending, setLeavePending] = useState(false);
  // A step opened from the review leads back to it (« Revenir à la vérification »): kept in memory, never in the URL.
  const [origin, setOrigin] = useState({ key: screenKey, fixing: false });
  if (origin.key !== screenKey) {
    setOrigin({
      key: screenKey,
      fixing:
        screen.kind === "step" && (origin.key === "review" || origin.fixing),
    });
  }
  // The step « Continuer » left, whose gaps the next step announces from the missing fields as they are once drawn.
  const gapsFrom = useRef<CampaignStep | null>(null);
  const missingNow = useRef(campaign.missingRequired);
  useEffect(() => {
    missingNow.current = campaign.missingRequired;
  }, [campaign.missingRequired]);
  // The control a link of what is missing leads to, focused once its step is drawn.
  const pendingFocus = useRef<string | null>(null);
  // A gesture of step waiting for its save: a second click is not a second step.
  const moving = useRef(false);
  const shownScreen = useRef(screenKey);
  useEffect(() => {
    if (shownScreen.current === screenKey) {
      return;
    }
    shownScreen.current = screenKey;
    void flush();
    // The notice of « Enregistrer et reprendre plus tard » belongs to the step it was given on.
    setLeft(false);
    setLeavePending(false);
    window.scrollTo({ top: 0 });
    const wanted = pendingFocus.current;
    pendingFocus.current = null;
    if (screen.kind === "step") {
      const step = t("wizard.announceStep", {
        step: screen.step,
        total: CAMPAIGN_WIZARD_STEPS.length,
        title: t(`form.steps.${screen.step}.title`),
      });
      const gaps =
        gapsFrom.current === null
          ? 0
          : missingOfStep(missingNow.current, gapsFrom.current).length;
      // E07a §5: with gaps, the step left tells them in place of the step reached.
      announce(gaps === 0 ? step : t("wizard.announceGaps", { count: gaps }));
      if (wanted !== null) {
        // After the focus the frame gives its title.
        window.requestAnimationFrame(() =>
          document.getElementById(wanted)?.focus(),
        );
      }
    } else if (screen.kind === "review") {
      announce(`${t("review.title")}.`);
    }
    gapsFrom.current = null;
  }, [screenKey, screen, flush, announce, t]);

  // « Enregistrer et reprendre plus tard » tells the draft is saved only once the save is confirmed.
  useEffect(() => {
    if (!leavePending) {
      return;
    }
    const outcome = leaveOutcomeOf(state.save);
    if (outcome === "wait") {
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the wait ends with the save it follows
    setLeavePending(false);
    if (outcome === "done") {
      setLeft(true);
      announce(t("wizard.leaveAnnounce"));
    }
  }, [leavePending, state.save, announce, t]);

  // The one success that is told: the first save accepted after a failure (C25).
  const failed = useRef(false);
  useEffect(() => {
    const next = recoveryOf(failed.current, state.save);
    failed.current = next.failed;
    if (next.recovered) {
      announce(t("save.recovered"));
    }
  }, [state.save, announce, t]);

  // F0 Q4 a, D97: the steps the column lists under « Campagnes », from the resolution of this screen; withdrawn when the
  // screen leaves. Full titles, the words of the states those of the profiles (EC-RUG-02-2).
  useEffect(() => {
    const column = campaignColumnOf(screen, campaign.missingRequired, draft);
    showProfileSteps(
      column === null
        ? null
        : {
            page: CAMPAIGNS_PAGE,
            label: t("form.stepsLabel"),
            links: [
              ...column.steps.map(({ step, state: stepState }) => ({
                kind: "step" as const,
                href: memberStepPath(CAMPAIGN_PAGE, locale, step, campaign.id),
                number: step,
                label: t(`form.steps.${step}.title`),
                state: stepState,
                word: tBrand("wizard.stepState", { state: stepState }),
              })),
              ...(column.review === null
                ? []
                : [
                    {
                      kind: "review" as const,
                      href: memberStepPath(
                        CAMPAIGN_PAGE,
                        locale,
                        "review",
                        campaign.id,
                      ),
                      label: t("review.title"),
                      current: column.review.current,
                    },
                  ]),
            ],
          },
    );
  }, [
    screen,
    campaign.missingRequired,
    campaign.id,
    draft,
    locale,
    t,
    tBrand,
    showProfileSteps,
  ]);
  useEffect(() => () => showProfileSteps(null), [showProfileSteps]);

  /** A way to a field (the names of what is missing): its step opens, its control takes the focus. */
  const goToField = useCallback(
    (target: CampaignStep, key: DraftKey) => {
      const control = controlIdOf(key);
      if (screen.kind === "step" && screen.step === target) {
        document.getElementById(control)?.focus();
        return;
      }
      pendingFocus.current = control;
      goTo(target);
    },
    [goTo, screen],
  );
  const submission = useSubmission(state, campaign, goToField);

  const layerId = useId();
  const fields: CampaignFieldsProps = {
    campaign,
    references: campaign.references,
    draft,
    errors: state.fieldErrors,
    options,
    change: state.change,
  };

  if (screen.kind === "record") {
    return (
      <TransitionalRecord
        state={state}
        campaign={campaign}
        fields={fields}
        layerId={layerId}
        deliverables={deliverables}
      />
    );
  }

  const current = screen.kind === "step" ? screen.step : "review";
  const states = campaignStepStatesOf(current, campaign.missingRequired, draft);
  const toComplete = campaignStepsToCompleteOf(states);
  const view = saveStatusViewOf(state.save);
  const save: SaveStatusProps = {
    state: view.state,
    savedAt: view.at === null ? undefined : formatSavedTime(view.at, locale),
    idleText: t("save.idle"),
    savingText: t("save.saving"),
    savedText: (time) => t("save.saved", { time }),
    failedText: t("save.retry"),
    retryLabel: t("form.retry"),
    onRetry: () => void flush(),
  };
  // D97 (7): a button of the frame changes the screen once what the pause held has its answer, so that the segment of
  // the step left is drawn from what the API says after its last entry (the links keep the change at once).
  const moveTo = (target: CampaignStep | "review", from?: CampaignStep) => {
    if (moving.current) {
      return;
    }
    moving.current = true;
    void flush().then(() => {
      moving.current = false;
      if (leaving.current) {
        return;
      }
      gapsFrom.current = from ?? null;
      goTo(target);
    });
  };
  const continueFrom = (step: CampaignStep) =>
    moveTo(step === 5 ? "review" : ((step + 1) as CampaignStep), step);
  const missingCount = campaign.missingRequired.length;
  const nameOfCampaign = draft.title.trim();

  let content: ReactNode;
  switch (current) {
    case "review":
      // RUG-A §4: the submission as it was until RUG-05 (the missing fields as ways, RG85, one sending at a time).
      content = (
        <CampaignSubmitPanel
          state={state}
          campaign={campaign}
          draft={draft}
          submission={submission}
          onGoTo={goToField}
        />
      );
      break;
    case 1:
      content = (
        <fieldset className={CAMPAIGN_FIELDSET_CLASSES}>
          <CampaignOfferFields {...fields} stepLayerId={layerId} />
        </fieldset>
      );
      break;
    default:
      content = (
        <fieldset className={CAMPAIGN_FIELDSET_CLASSES}>
          <StepFields
            step={current}
            fields={fields}
            layerId={layerId}
            deliverables={deliverables}
          />
        </fieldset>
      );
  }

  return (
    <>
      {back}
      <Wizard
        title={
          campaign.status === "rejected"
            ? t("wizard.correctTitle")
            : origin.fixing
              ? t("wizard.completeTitle")
              : t("wizard.title")
        }
        progress={
          current === "review"
            ? t("wizard.review")
            : t("wizard.progress", {
                step: current,
                total: CAMPAIGN_WIZARD_STEPS.length,
              })
        }
        stepsLabel={t("form.stepsLabel")}
        stepsInColumn
        steps={CAMPAIGN_WIZARD_STEPS.map((step) => ({
          id: `step-${step}`,
          label: t("wizard.segment", {
            step,
            title: t(`form.steps.${step}.title`),
            state: states[step],
          }),
          state: states[step],
          href: memberStepPath(CAMPAIGN_PAGE, locale, step, campaign.id),
        }))}
        status={
          <div className="flex flex-col gap-2">
            <p className="flex flex-wrap items-center gap-2 text-sm text-text-secondary">
              <StatusBadge tone={STATUS_TONES[campaign.status]}>
                {t(`status.label.${campaign.status}`)}
              </StatusBadge>
              <span
                data-campaign-name=""
                className="font-semibold text-text-primary"
              >
                {nameOfCampaign === "" ? t("wizard.untitled") : nameOfCampaign}
              </span>
            </p>
            <CampaignStatusText
              status={campaign.status}
              refusal={campaign.refusal}
            />
          </div>
        }
        remaining={
          current === "review"
            ? t("wizard.reviewOnly")
            : current === 1
              ? t("wizard.totalTime", { minutes: campaignMinutesLeftOf(1) })
              : t("wizard.timeLeft", {
                  minutes: campaignMinutesLeftOf(current),
                })
        }
        toComplete={
          toComplete === 0
            ? undefined
            : t("wizard.toComplete", { count: toComplete })
        }
        check={
          current === "review"
            ? undefined
            : {
                label:
                  missingCount === 0
                    ? t("wizard.allFilled")
                    : t("wizard.toCheck", { count: missingCount }),
                href: memberStepPath(
                  CAMPAIGN_PAGE,
                  locale,
                  "review",
                  campaign.id,
                ),
              }
        }
        leave={{
          label: t("wizard.leave"),
          onClick: () => {
            void flush();
            setLeavePending(true);
          },
        }}
        save={save}
        name={
          current === "review"
            ? t("review.title")
            : t(`form.steps.${current}.title`)
        }
        intro={
          current === "review"
            ? undefined
            : t(`form.steps.${current}.lead`, {
                minutes: CAMPAIGN_STEP_MINUTES[current],
              })
        }
        badge={
          current === 1 || current === 2 || current === 3 ? (
            <LayerBadge
              id={layerId}
              layer="public"
              label={t("layer.public")}
              wrap
            />
          ) : undefined
        }
        back={
          current === "review" || current === 1
            ? undefined
            : {
                label: t("wizard.previous"),
                onClick: () => moveTo((current - 1) as CampaignStep),
              }
        }
        next={
          current === "review"
            ? undefined
            : origin.fixing
              ? {
                  label: t("wizard.backToReview"),
                  onClick: () => moveTo("review"),
                }
              : {
                  label:
                    current === 5
                      ? t("wizard.toReview")
                      : t("wizard.nextTo", {
                          step: t(
                            `form.steps.${(current + 1) as CampaignStep}.title`,
                          ),
                        }),
                  onClick: () => continueFrom(current),
                }
        }
        notice={
          <>
            {state.save.kind === "retrying" ? (
              <Notice tone="warning">
                <p className="font-semibold">{t("save.failedTitle")}</p>
                <p>{t("save.failedText")}</p>
                <Button
                  variant="secondary"
                  className="mt-2"
                  onClick={state.retryNow}
                >
                  {t("save.retryNow")}
                </Button>
              </Notice>
            ) : null}
            {/* Never over a save that failed (C25 says it). */}
            {left && state.save.kind !== "retrying" ? (
              <Notice tone="success" announce={false}>
                {t("wizard.leaveNotice")}
              </Notice>
            ) : null}
          </>
        }
      >
        <div data-step={current} className="contents">
          {content}
        </div>
      </Wizard>
    </>
  );
}

/**
 * The fields of steps 2 to 5: steps 2 and 3 as RUG-03 draws them, under the label of the layer of their step
 * (`layerId`); steps 4 and 5 as they were (RUG-A §4) until RUG-04 redraws them, step 4 holding the product sent at its
 * head, above the budget.
 */
function StepFields({
  step,
  fields,
  layerId,
  deliverables,
}: {
  step: Exclude<CampaignStep, 1>;
  fields: CampaignFieldsProps;
  layerId: string;
  deliverables: DeliverablesState;
}) {
  switch (step) {
    case 2:
      return (
        <CampaignWorkFields
          {...fields}
          stepLayerId={layerId}
          deliverables={deliverables}
        />
      );
    case 3:
      return <CampaignAudienceFields {...fields} stepLayerId={layerId} />;
    case 4:
      return (
        <>
          <CampaignProductFields {...fields} />
          <CampaignBudgetFields {...fields} />
        </>
      );
    case 5:
      return <CampaignCalendarFields {...fields} />;
  }
}

/**
 * The record of the transition (RUG-A §4), until RUG-07 draws E18: the state in words (CA74), the passages of a
 * published campaign, the success of a submission told once, and the five steps, set.
 */
function TransitionalRecord({
  state,
  campaign,
  fields,
  layerId,
  deliverables,
}: {
  state: CampaignState;
  campaign: CampaignResponse;
  fields: CampaignFieldsProps;
  layerId: string;
  deliverables: DeliverablesState;
}) {
  const t = useTranslations("campaign");
  return (
    <>
      <PageHeader
        title={campaign.title === null ? t("wizard.untitled") : campaign.title}
      />
      <div className="flex flex-wrap items-center gap-3">
        <StatusBadge tone={STATUS_TONES[campaign.status]}>
          {t(`status.label.${campaign.status}`)}
        </StatusBadge>
        <CampaignStatusText
          status={campaign.status}
          refusal={campaign.refusal}
        />
      </div>
      <CampaignLifecyclePanel
        campaign={campaign}
        onChanged={state.adoptCampaign}
        onStale={state.refreshCampaign}
      />
      {state.submitState === "done" ? <Submitted /> : null}
      <Notice tone="info">{t("form.locked")}</Notice>
      <fieldset disabled className={CAMPAIGN_FIELDSET_CLASSES}>
        {CAMPAIGN_WIZARD_STEPS.map((step) => (
          <section
            key={step}
            aria-labelledby={`campaign-record-step-${step}`}
            className="flex flex-col gap-4"
          >
            <h2
              id={`campaign-record-step-${step}`}
              className={cn(SECTION_TITLE, "text-text-primary")}
            >
              {t(`form.steps.${step}.title`)}
            </h2>
            {step === 1 ? (
              <>
                <LayerBadge
                  id={layerId}
                  layer="public"
                  label={t("layer.public")}
                  wrap
                />
                <CampaignOfferFields {...fields} stepLayerId={layerId} />
              </>
            ) : step === 2 || step === 3 ? (
              <>
                <LayerBadge
                  id={`${layerId}-${step}`}
                  layer="public"
                  label={t("layer.public")}
                  wrap
                />
                <StepFields
                  step={step}
                  fields={fields}
                  layerId={`${layerId}-${step}`}
                  deliverables={deliverables}
                />
              </>
            ) : (
              <StepFields
                step={step}
                fields={fields}
                layerId={layerId}
                deliverables={deliverables}
              />
            )}
          </section>
        ))}
      </fieldset>
    </>
  );
}

/**
 * The success of a submission (17 §4.3 "succès"), told once on the record of the transition until RUG-05 draws E07.7:
 * the state in its own words, what follows and the way back to the list. The button it replaces is gone, so the focus
 * comes here.
 */
function Submitted() {
  const t = useTranslations("campaign");
  const locale = useLocale();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <div ref={ref} tabIndex={-1} role="status">
      <Notice tone="success" announce={false}>
        <p className="font-semibold">{t("publish.submittedTitle")}</p>
        <p>{t("status.pending")}</p>
        <p>{t("publish.submittedText")}</p>
        <Link
          href={memberPageHref(CAMPAIGNS_PAGE, locale)}
          className="mt-2 inline-block underline"
        >
          {t("publish.backToList")}
        </Link>
      </Notice>
    </div>
  );
}
