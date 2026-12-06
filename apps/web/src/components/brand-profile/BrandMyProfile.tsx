"use client";

// « Mon profil de marque » once submitted (E10.6; docs/mvp/06 RG3, RG9, RG10, RG58; 17 §4.2; jalons/ruf, commit 09,
// modele-po.md E10-Q14, E10-Q20, E10-Q22, modele-ux.md §2, §3): the name and the logo in force (never what waits for
// the review) and the state (text and icon), what waits or was refused, then a line per step with its state, each
// reopening its step alone (E10.7), and the line of the badge, whose parcours stays open at any state. A profile
// suspended is read only: a section per step with its values, no link, no greyed field; the badge stays reachable. No
// amount, rate, net or price (D48, D78).
import type {
  BrandLogo,
  BrandProfileResponse,
} from "@influx/contracts/brand-profile";
import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";
import { Button } from "@/components/member/ui/Button";
import { LogoPlate } from "@/components/member/ui/LogoPlate";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { PropertyList } from "@/components/member/ui/PropertyList";
import { RowList, type RowListItem } from "@/components/member/ui/RowList";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { CheckIcon, EyeIcon, TriangleAlertIcon } from "@/components/ui/icons";
import type { AppLocale } from "@/i18n/routing";
import { memberPagePath, memberStepPath } from "@/lib/member-paths";
import { BrandStateBadge, BrandStateNotice } from "./BrandStateNotices";
import { PrivateLegend, useAnswerItems } from "./BrandRecapValue";
import type { BrandRecapAnswer } from "./brand-recap";
import { SECTION_TITLE_CLASSES } from "./brand-profile-classes";
import {
  BRAND_STEPS,
  firstIncompleteStepOf,
  type BrandStep,
} from "./brand-profile-steps";
import { isEditable } from "./brand-profile-view";
import { brandLineStateOf, type BrandLineState } from "./brand-review-view";

/** The state of a line, written: never the colour alone. */
function LineState({ state }: { state: BrandLineState }) {
  const t = useTranslations("brandProfile");
  if (state === null) {
    return null;
  }
  switch (state.kind) {
    case "toComplete":
      return (
        <StatusBadge tone="warning" variant="text" icon={TriangleAlertIcon}>
          {t("lines.incomplete")}
        </StatusBadge>
      );
    case "enrich":
      return (
        <StatusBadge tone="neutral" variant="text">
          {t("lines.enrich", { field: t(`lines.enrichField.${state.field}`) })}
        </StatusBadge>
      );
    case "complete":
      return (
        <StatusBadge tone="neutral" variant="text" icon={CheckIcon}>
          {t("lines.complete")}
        </StatusBadge>
      );
  }
}

export function BrandMyProfile({
  profile,
  logo,
  logoAdded,
  answers,
  badgeRow,
}: {
  profile: BrandProfileResponse;
  /** The logo in force, never the one waiting for review (E10.6-CA01). */
  logo: BrandLogo | null;
  /** A logo in force or waiting; null while it is not read. */
  logoAdded: boolean | null;
  answers: Record<BrandStep, BrandRecapAnswer[]>;
  /** The line of the badge, the fourth of the list. */
  badgeRow: RowListItem;
}) {
  const t = useTranslations("brandProfile");
  const locale = useLocale() as AppLocale;
  const legendId = useId();
  const itemsOf = useAnswerItems(legendId);
  const editable = isEditable(profile.status);
  const stepTitle = (step: BrandStep) =>
    t("recap.sectionTitle", {
      step,
      title: t(`wizard.steps.${step}.title`),
    });
  const fixStep = firstIncompleteStepOf(profile.missingRequired) ?? 1;
  const preview = {
    href: memberPagePath("accountProfilePreview", locale),
    target: "_blank",
    rel: "noopener noreferrer",
  } as const;

  return (
    <div
      data-profile-page=""
      data-publication={profile.status}
      className="flex w-full max-w-(--container-narrow) flex-col gap-6"
    >
      <PageHeader
        title={t("page.title")}
        titleSize="section"
        actions={
          <Button
            variant="secondary"
            {...preview}
            icon={
              <EyeIcon aria-hidden="true" className="size-(--size-icon-md)" />
            }
            data-preview-link=""
          >
            {t("preview.heading")}
            <span className="sr-only"> {t("preview.newTab")}</span>
          </Button>
        }
        meta={
          <div className="flex flex-wrap items-center gap-3">
            <LogoPlate
              src={
                logo === null
                  ? undefined
                  : `data:${logo.contentType};base64,${logo.data}`
              }
              name={profile.companyName}
              size={32}
              shape="plate"
            />
            <span className="font-display font-bold text-text-primary">
              {profile.companyName}
            </span>
            <BrandStateBadge status={profile.status} />
          </div>
        }
      />
      <BrandStateNotice
        profile={profile}
        locale={locale}
        action={
          <Button
            variant="secondary"
            href={memberStepPath("accountProfile", locale, fixStep)}
            data-fix-profile=""
          >
            {t("status.fix")}
          </Button>
        }
      />
      {editable ? (
        <>
          <RowList
            variant="tasks"
            label={t("page.title")}
            items={[
              ...BRAND_STEPS.map((step): RowListItem => ({
                id: `step-${step}`,
                title: stepTitle(step),
                href: memberStepPath("accountProfile", locale, step),
                meta: (
                  <LineState
                    state={brandLineStateOf(step, profile, logoAdded)}
                  />
                ),
              })),
              badgeRow,
            ]}
          />
          <p className="text-sm text-text-secondary">{t("lines.help")}</p>
        </>
      ) : (
        <>
          <PrivateLegend id={legendId} />
          {BRAND_STEPS.map((step) => (
            <section
              key={step}
              aria-labelledby={`${legendId}-${step}`}
              data-read-only-step={step}
              className="flex flex-col gap-3"
            >
              <h2 id={`${legendId}-${step}`} className={SECTION_TITLE_CLASSES}>
                {stepTitle(step)}
              </h2>
              <PropertyList
                items={itemsOf(answers[step])}
                labelWidth="summary"
              />
            </section>
          ))}
          <RowList
            variant="tasks"
            label={t("badgeLine.title")}
            items={[badgeRow]}
          />
        </>
      )}
    </div>
  );
}
