"use client";

// « Vérifier et envoyer » (E10.4; docs/mvp/06 RG5, RG7, RG61; 17 §4.2; jalons/ruf, commit 09, modele-ux.md §3), the
// body of the last screen of the wizard: what is missing after a click (C20, a link per missing field to its step), the
// card a creator reads (never the website nor the contact person), the recap of every value entered (C42), the line of
// the badge, and « Envoyer à INFLUXX pour validation », never disabled (RG5): the API alone says what is missing (RU-33).
// The draft is saved before the send; a refusal of the service, of an unsaved entry or of a state that does not allow
// it is told next to the button. A salesperson reads before publishing; no delay is promised (D94). The badge is
// optional and never stops the sending (E10-Q20). No amount, rate, net or price (D48, D78).
import type { BrandLogo } from "@influx/contracts/brand-profile";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { ErrorSummary } from "@/components/member/ui/ErrorSummary";
import { Recap } from "@/components/member/ui/Recap";
import { RowList, type RowListItem } from "@/components/member/ui/RowList";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { ChevronLeftIcon } from "@/components/ui/icons";
import type { AppLocale } from "@/i18n/routing";
import { memberPagePath, memberStepPath } from "@/lib/member-paths";
import { BrandCard } from "./BrandCard";
import { PrivateLegend, useAnswerItems } from "./BrandRecapValue";
import type { BrandRecapAnswer } from "./brand-recap";
import type { ProfileOptions } from "./brand-profile-options";
import {
  BRAND_STEPS,
  missingOfStep,
  stepOfRequired,
  type BrandStep,
} from "./brand-profile-steps";
import {
  labelKeyOfRequired,
  type BrandDraft,
  type RequiredCode,
} from "./brand-profile-view";
import type { SubmitOutcome, SubmitState } from "./use-brand-profile";

export function BrandReview({
  missingRequired,
  draft,
  country,
  logo,
  options,
  answers,
  badgeRow,
  submitState,
  onSubmit,
  onMissingLink,
  onBack,
}: {
  missingRequired: readonly RequiredCode[];
  draft: BrandDraft;
  country: string;
  /** The logo in force; never the one waiting for the review. */
  logo: BrandLogo | null;
  options: ProfileOptions;
  answers: Record<BrandStep, BrandRecapAnswer[]>;
  /** The line of the badge (E10.4, below the recap): optional, never a missing field. */
  badgeRow: RowListItem;
  submitState: SubmitState;
  /** The click on « Envoyer »: the screen saves the draft, then sends; the outcome says whether something is missing. */
  onSubmit: () => Promise<SubmitOutcome>;
  /** A link of what is missing was followed: the screen focuses its control once the step is drawn. */
  onMissingLink: (code: RequiredCode) => void;
  /** « Revenir à l'étape 3 ». */
  onBack: () => void;
}) {
  const t = useTranslations("brandProfile");
  const locale = useLocale() as AppLocale;
  const announce = useAnnouncer();
  const legendId = useId();
  const itemsOf = useAnswerItems(legendId);
  const missing = missingRequired;
  const sending = submitState === "submitting";
  // How many clicks on « Envoyer » this visit of the screen has made: the summary takes the focus after one.
  const [clicks, setClicks] = useState(0);
  // The click that was refused for what is missing (the answer of the API, not a guess): the summary shows then.
  const [refused, setRefused] = useState(false);
  const shown = refused && missing.length > 0;
  const title = t("publish.missingTitle", { count: missing.length });
  useEffect(() => {
    if (shown && clicks > 0) {
      announce(`${title}.`);
    }
  }, [shown, clicks, title, announce]);
  const missingLabel = (code: RequiredCode) =>
    t(`fields.${labelKeyOfRequired(code)}.label`);

  async function send() {
    if (sending) {
      return;
    }
    setClicks((count) => count + 1);
    const outcome = await onSubmit();
    setRefused(outcome.kind === "missing");
  }

  return (
    <div data-review="" className="flex flex-col gap-6">
      {shown ? (
        <ErrorSummary
          key={clicks}
          data-publish-missing=""
          // The one focus it takes: after a click on « Envoyer » was refused, never at the first render.
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus={clicks > 0}
          title={title}
          items={missing.map((code) => {
            const step = stepOfRequired(code);
            return {
              fieldId: code,
              label: t("publish.missingItem", {
                step,
                field: missingLabel(code),
              }),
              href: memberStepPath("accountProfile", locale, step),
              reveal: () => onMissingLink(code),
            };
          })}
        />
      ) : null}
      <div className="flex flex-col gap-2" data-brand-preview="">
        <p className="font-semibold text-text-primary">
          {t("preview.heading")}
        </p>
        <BrandCard
          draft={draft}
          country={country}
          logo={logo}
          options={options}
        />
        <ActionLink
          href={memberPagePath("accountProfilePreview", locale)}
          external={t("preview.newTab")}
          dense
          className="self-start"
          data-preview-link=""
        >
          {t("preview.fullPage")}
        </ActionLink>
      </div>
      <PrivateLegend id={legendId} />
      <Recap
        editLabel={t("recap.edit")}
        sections={BRAND_STEPS.map((step) => ({
          id: `step-${step}`,
          title: t("recap.sectionTitle", {
            step,
            title: t(`wizard.steps.${step}.title`),
          }),
          editHref: memberStepPath("accountProfile", locale, step),
          items: itemsOf(answers[step]),
          missing: missingOfStep(step, missing).map((code) =>
            t("recap.toComplete", { field: missingLabel(code) }),
          ),
        }))}
      />
      <RowList
        variant="tasks"
        label={t("badgeLine.title")}
        items={[badgeRow]}
      />
      {submitState === "unavailable" ? (
        <ErrorNotice>{t("submit.unavailable")}</ErrorNotice>
      ) : null}
      {submitState === "unsaved" ? (
        <ErrorNotice>{t("submit.unsaved")}</ErrorNotice>
      ) : null}
      {submitState === "locked" ? (
        <ErrorNotice>{t("submit.locked")}</ErrorNotice>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          aria-disabled={sending || undefined}
          onClick={() => void send()}
        >
          {sending ? t("submit.busy") : t("submit.label")}
        </Button>
        <Button
          variant="text"
          icon={
            <ChevronLeftIcon
              aria-hidden="true"
              className="size-(--size-icon-md)"
            />
          }
          onClick={onBack}
        >
          {t("wizard.backToStep", { step: BRAND_STEPS.length })}
        </Button>
      </div>
      <p className="text-sm text-text-secondary">
        {t("wizard.review.afterNote")}
      </p>
    </div>
  );
}
