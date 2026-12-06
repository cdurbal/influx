"use client";

// « Mon profil » of a creator once submitted (E03.7; docs/mvp/17 §5.2; 07 RG3, RG8, RG9, RG10, RG87; jalons/ruf,
// commit 07, modele-po.md E03-Q13, E03-Q15, modele-ux.md §2, §3): the alias and the state (text and icon), what waits
// or was refused, the verified account when it is missing, then a line per step with its state, each reopening its step
// alone (E03.8), and the line of the search with its switch and consequence (RG8). A profile awaiting its decision or
// suspended is read only: a section per step with its values, no link, no greyed field. No amount, rate, net or price.
import type {
  CreatorNetworkLine,
  CreatorProfileResponse,
} from "@influx/contracts/creator-profile";
import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";
import { Button } from "@/components/member/ui/Button";
import { Notice } from "@/components/member/ui/Notice";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { PropertyList } from "@/components/member/ui/PropertyList";
import { RowList, type RowListItem } from "@/components/member/ui/RowList";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { SECTION_TITLE_CLASSES } from "@/components/brand-profile/brand-profile-classes";
import {
  CheckIcon,
  CircleCheckIcon,
  EyeIcon,
  HourglassIcon,
  LockIcon,
  TriangleAlertIcon,
} from "@/components/ui/icons";
import type { AppLocale } from "@/i18n/routing";
import { memberPagePath, memberStepPath } from "@/lib/member-paths";
import {
  PendingChangesNotice,
  PublicationRefusal,
} from "./CreatorPublicationNotices";
import { PrivateLegend, useAnswerItems } from "./CreatorRecapValue";
import { CreatorVisibility } from "./CreatorVisibility";
import { formatFiguresDate } from "./creator-networks-view";
import { CREATOR_STEPS, type CreatorStep } from "./creator-profile-steps";
import { isEditable } from "./creator-profile-view";
import {
  accountVerifiedOf,
  frozenNoticeKeyOf,
} from "./creator-publication-view";
import type { RecapAnswer } from "./creator-recap";
import {
  profileLineStateOf,
  type ProfileLineState,
} from "./creator-review-view";
import type { CreatorPublicationState } from "./use-creator-publication";

/** The badge of each state this page shows: text and icon (E03.7-CA03). */
const STATE_BADGES = {
  draft: { tone: "neutral", icon: undefined },
  pending_review: { tone: "info", icon: HourglassIcon },
  published: { tone: "success", icon: CircleCheckIcon },
  rejected: { tone: "warning", icon: TriangleAlertIcon },
  suspended: { tone: "neutral", icon: LockIcon },
} as const;

export function ProfileStateBadge({
  status,
}: {
  status: CreatorProfileResponse["status"];
}) {
  const t = useTranslations("creatorProfile");
  const { tone, icon } = STATE_BADGES[status];
  return (
    <StatusBadge tone={tone} icon={icon}>
      {t(`state.${status}`)}
    </StatusBadge>
  );
}

/** The state of a line, written: never the colour alone (E03.7-CA06). */
function LineState({
  state,
  networkLabel,
}: {
  state: ProfileLineState;
  networkLabel: (code: string) => string;
}) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale();
  if (state === null) {
    return null;
  }
  switch (state.kind) {
    case "toComplete":
      return (
        <StatusBadge tone="warning" variant="text" icon={TriangleAlertIcon}>
          {t("summary.incomplete")}
        </StatusBadge>
      );
    case "stale":
      return (
        <StatusBadge tone="warning" variant="text" icon={TriangleAlertIcon}>
          {t("lines.staleFigures", {
            network: networkLabel(state.networkCode),
            date: formatFiguresDate(state.measuredAt, locale),
          })}
        </StatusBadge>
      );
    case "enrich":
      return (
        <StatusBadge tone="neutral" variant="text">
          {t("lines.enrich", {
            field: t(`lines.enrichField.${state.field}`),
          })}
        </StatusBadge>
      );
    case "complete":
      return (
        <StatusBadge tone="neutral" variant="text" icon={CheckIcon}>
          {t("summary.complete")}
        </StatusBadge>
      );
  }
}

export function CreatorMyProfile({
  profile,
  lines,
  answers,
  publication,
  networkLabel,
  sent,
}: {
  profile: CreatorProfileResponse;
  /** The lines of block 3; null while not read. */
  lines: readonly CreatorNetworkLine[] | null;
  answers: Record<CreatorStep, RecapAnswer[]>;
  publication: CreatorPublicationState;
  networkLabel: (code: string) => string;
  /** The profile has just been sent: the success is told above the list. */
  sent: boolean;
}) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale() as AppLocale;
  const legendId = useId();
  const itemsOf = useAnswerItems(legendId);
  const editable = isEditable(profile);
  const frozenKey = frozenNoticeKeyOf(profile.status);
  const verified = accountVerifiedOf(profile.missingRequired);
  const now = new Date();
  const stepTitle = (step: CreatorStep) =>
    t("recap.sectionTitle", {
      step,
      title: t(`wizard.steps.${step}.title`),
    });
  // RG8: the switch answers at any time but for a suspended profile; no link on its line.
  const visibilityRow: RowListItem = {
    id: "visibility",
    title: t("visibility.row"),
    sub: (
      <CreatorVisibility
        isSearchable={profile.isSearchable}
        publication={publication}
        disabled={profile.status === "suspended"}
      />
    ),
  };
  const stepRows: RowListItem[] = CREATOR_STEPS.map((step) => ({
    id: `step-${step}`,
    title: stepTitle(step),
    href: memberStepPath("accountProfile", locale, step),
    meta: (
      <LineState
        state={profileLineStateOf(step, profile, lines, now)}
        networkLabel={networkLabel}
      />
    ),
  }));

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
            href={memberPagePath("accountProfilePreview", locale)}
            icon={
              <EyeIcon aria-hidden="true" className="size-(--size-icon-md)" />
            }
            data-preview-link=""
          >
            {t("preview.title")}
          </Button>
        }
        meta={
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-display font-bold text-text-primary">
              {t("alias.name", { alias: profile.alias ?? "" })}
            </span>
            <ProfileStateBadge status={profile.status} />
          </div>
        }
      />
      {profile.status === "published" ? (
        <p className="text-sm text-text-secondary">{t("status.published")}</p>
      ) : null}
      {sent && profile.status === "pending_review" ? (
        <Notice tone="success" announce={false}>
          {t("publish.submitted")}
        </Notice>
      ) : null}
      {frozenKey === null ? null : (
        <Notice tone="info" announce={false}>
          {t(frozenKey)}
        </Notice>
      )}
      <PendingChangesNotice profile={profile} />
      <PublicationRefusal profile={profile} />
      {verified ? null : (
        <Notice tone="warning" announce={false}>
          <div className="flex flex-col gap-2" data-trust-verified="false">
            <p>{t("trust.missing")}</p>
            <a
              href={memberPagePath("accountVerifications", locale)}
              className="inline-flex min-h-(--size-touch-target) items-center self-start underline"
            >
              {t("trust.go")}
            </a>
          </div>
        </Notice>
      )}
      {editable ? (
        <>
          <RowList
            variant="tasks"
            label={t("page.title")}
            items={[...stepRows, visibilityRow]}
          />
          <p className="text-sm text-text-secondary">{t("lines.help")}</p>
        </>
      ) : (
        <>
          <PrivateLegend id={legendId} />
          {CREATOR_STEPS.map((step) => (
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
            label={t("visibility.row")}
            items={[visibilityRow]}
          />
        </>
      )}
    </div>
  );
}
