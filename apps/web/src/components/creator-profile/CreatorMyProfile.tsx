"use client";

// « Mon profil » of a creator (D97 (1), (4); docs/mvp/17 §5.2; 07 RG3, RG4, RG8 to RG10, RG87, RG90, RG104; jalons/ruf,
// fix-12): the preview « Ce que voit une marque » in place of the review (E03.6) and of the list of lines (E03.7). The
// alias and the state (text and icon), what waits or was refused; a draft or a refused profile has the block « Publier »
// first (what is missing as links C20, the verified account, the switch of the search, « Publier mon profil »
// `aria-disabled` while something is missing: the API alone says what, RU-33); then the page as the platform serves it
// to a brand, on the body of the anonymous profile in the frame of a preview (E15.1, jalons/ruh line 09), its two tabs,
// and a « Modifier » per step, none while the profile is frozen; its loading in C09. No internal field (RUBS-4:
// the legal identity, the e-mail, the city and the refused sectors are read in their step), no `href` nor `src` from an
// entry (RUBS-5), no amount, rate, net or price (D48, D78). It draws; the state is the screen's hooks'.
import type { CreatorProfileResponse } from "@influx/contracts/creator-profile";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import { useMember } from "@/components/member/member-context";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { ErrorSummary } from "@/components/member/ui/ErrorSummary";
import { SECTION_TITLE } from "@/components/member/ui/heading-classes";
import { Notice } from "@/components/member/ui/Notice";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { EDIT_NAME_SEPARATOR } from "@/components/member/ui/Recap";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { cn } from "@/components/ui/class-names";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import {
  CircleAlertIcon,
  CircleCheckIcon,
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
import { CreatorPreviewTabs } from "./CreatorPreviewTabs";
import { CreatorVisibility } from "./CreatorVisibility";
import {
  STEP_OF_PREVIEW_SECTION,
  stepOfRequired,
  type CreatorStep,
  type PreviewSection,
} from "./creator-profile-steps";
import { isEditable, type RequiredCode } from "./creator-profile-view";
import {
  accountVerifiedOf,
  frozenNoticeKeyOf,
} from "./creator-publication-view";
import type { CreatorPublicationState } from "./use-creator-publication";
import { useCreatorPreview } from "./use-creator-preview";

/** The badge of each state this page shows: text and icon (E03.7-CA03). */
const STATE_BADGES = {
  draft: { tone: "neutral", icon: undefined },
  pending_review: { tone: "info", icon: HourglassIcon },
  published: { tone: "success", icon: CircleCheckIcon },
  rejected: { tone: "warning", icon: TriangleAlertIcon },
  suspended: { tone: "neutral", icon: LockIcon },
} as const;

/** The block « Publier » first: a draft or a refused profile (D97 (4)). */
const PUBLISH_BLOCK_CLASSES = cn(
  "flex flex-col gap-4 rounded-card border-(length:--border-width-thin) border-border-default",
  "bg-surface-card p-inset-card",
);

/**
 * The page: the head, the notices and the block « Publier » in the narrow column; the preview takes the width of the
 * frame (E15 §2), its reading in two columns from 1 024 px.
 */
const MY_PROFILE_PAGE_CLASSES =
  "flex w-full max-w-(--container-max) flex-col gap-6 [&>*:not([data-preview])]:max-w-(--container-narrow)";

/** The sections of the card, in its order, each with the step its « Modifier » leads to. */
const PREVIEW_SECTIONS = Object.keys(
  STEP_OF_PREVIEW_SECTION,
) as PreviewSection[];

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

/** Whether the account holds an active « Compte vérifié », and the way to « Mes vérifications » when it does not. */
function AccountTrustLine({ verified }: { verified: boolean }) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale() as AppLocale;
  const Icon = verified ? CircleCheckIcon : CircleAlertIcon;
  return (
    <div className="flex flex-col gap-2" data-trust-verified={verified}>
      <p className="flex items-start gap-2 text-md text-text-primary">
        <Icon
          aria-hidden="true"
          className={
            verified
              ? "mt-1 size-(--size-icon-md) shrink-0 text-feedback-success-icon"
              : "mt-1 size-(--size-icon-md) shrink-0 text-feedback-warning-icon"
          }
        />
        {verified ? t("trust.verified") : t("trust.missing")}
      </p>
      {verified ? null : (
        <a
          href={memberPagePath("accountVerifications", locale)}
          className="inline-flex min-h-(--size-touch-target) items-center self-start text-md text-text-primary underline"
        >
          {t("trust.go")}
        </a>
      )}
    </div>
  );
}

/**
 * « Vérifier et publier » (E03.6 folded into the preview): what is missing as links (C20), shown as long as something
 * is, the verified account, the switch (RG8) and « Publier mon profil », inactive while something is missing; a click
 * then gives the list the focus, nothing is sent. A salesperson reads before publishing; no delay is promised (D94).
 */
function PublishBlock({
  profile,
  publication,
  onMissingLink,
}: {
  profile: CreatorProfileResponse;
  publication: CreatorPublicationState;
  onMissingLink: (code: RequiredCode) => void;
}) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale() as AppLocale;
  const announce = useAnnouncer();
  const missing = profile.missingRequired;
  const sending = publication.submit.kind === "submitting";
  const lacking = missing.length > 0;
  // How many clicks on « Publier » while something is missing: the list takes the focus after one.
  const [clicks, setClicks] = useState(0);
  const title = t("publish.missingTitle", { count: missing.length });
  useEffect(() => {
    if (lacking && clicks > 0) {
      announce(`${title}.`);
    }
  }, [lacking, clicks, title, announce]);
  return (
    <section
      aria-labelledby="creator-publish-title"
      data-publish-block=""
      className={PUBLISH_BLOCK_CLASSES}
    >
      <h2 id="creator-publish-title" className="sr-only">
        {t("wizard.review.title")}
      </h2>
      <p className="text-md text-text-secondary">{t("wizard.review.intro")}</p>
      {lacking ? (
        <ErrorSummary
          key={clicks}
          data-publish-missing=""
          // The one focus it takes: after a click on « Publier », never at the first render.
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus={clicks > 0}
          title={title}
          items={missing.map((code) => {
            const step = stepOfRequired(code);
            return step === null
              ? {
                  fieldId: code,
                  label: t("publish.missingAccount"),
                  href: memberPagePath("accountVerifications", locale),
                }
              : {
                  fieldId: code,
                  label: t("publish.missingItem", {
                    step,
                    missing: t(`required.${code}`),
                  }),
                  href: memberStepPath("accountProfile", locale, step),
                  reveal: () => onMissingLink(code),
                };
          })}
        />
      ) : null}
      <div data-section="trust" className="flex flex-col gap-4">
        <AccountTrustLine verified={accountVerifiedOf(missing)} />
        <CreatorVisibility
          isSearchable={profile.isSearchable}
          publication={publication}
          disabled={false}
        />
      </div>
      {publication.submit.kind === "failed" ? (
        <ErrorNotice>{t("publish.failed")}</ErrorNotice>
      ) : null}
      <Button
        className="self-start"
        aria-disabled={lacking || sending || undefined}
        onClick={() => {
          if (lacking) {
            setClicks((count) => count + 1);
          } else if (!sending) {
            publication.publish();
          }
        }}
      >
        {t("publish.action")}
      </Button>
    </section>
  );
}

/** The link « Modifier » of a section, to its step (D97 (4)): its name begins with the word shown (2.5.3). */
function EditLink({
  step,
  onEdit,
}: {
  step: CreatorStep;
  onEdit: (step: CreatorStep) => void;
}) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale() as AppLocale;
  return (
    <ActionLink
      href={memberStepPath("accountProfile", locale, step)}
      dense
      data-edit-step={step}
      onClick={() => onEdit(step)}
    >
      {t("recap.edit")}
      <span className="sr-only">
        {EDIT_NAME_SEPARATOR}
        {t(`wizard.steps.${step}.short`)}
      </span>
    </ActionLink>
  );
}

export function CreatorMyProfile({
  profile,
  publication,
  sent,
  focusEdit,
  onEditFocused,
  onEdit,
  onMissingLink,
}: {
  profile: CreatorProfileResponse;
  publication: CreatorPublicationState;
  /** The profile has just been sent: the success is told under the title. */
  sent: boolean;
  /** The « Modifier » the creator left by, given the focus back once the card is drawn; null for none. */
  focusEdit: CreatorStep | null;
  /** The focus has been given back (or the card could not be read): the screen forgets the « Modifier ». */
  onEditFocused: () => void;
  /** A « Modifier » was followed: the screen keeps which one, to give it the focus back. */
  onEdit: (step: CreatorStep) => void;
  /** A link of what is missing was followed: the screen focuses its control once the step is drawn. */
  onMissingLink: (code: RequiredCode) => void;
}) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale() as AppLocale;
  const { signedOut } = useMember();
  const preview = useCreatorPreview({ onSignedOut: () => signedOut(null) });
  const editable = isEditable(profile);
  const frozenKey = frozenNoticeKeyOf(profile.status);
  const verified = accountVerifiedOf(profile.missingRequired);
  const publishing =
    profile.status === "draft" || profile.status === "rejected";

  // A « Modifier » per section, none on a frozen profile (D97 (1)).
  const edit = editable
    ? (Object.fromEntries(
        PREVIEW_SECTIONS.map((section) => [
          section,
          <EditLink
            key={section}
            step={STEP_OF_PREVIEW_SECTION[section]}
            onEdit={onEdit}
          />,
        ]),
      ) as Record<PreviewSection, ReactNode>)
    : undefined;

  // The « Modifier » left by takes the focus back once the card is drawn; without a card, the title takes it.
  const { phase } = preview;
  useEffect(() => {
    if (focusEdit === null || phase === "loading") {
      return;
    }
    const target =
      phase === "ready"
        ? document.querySelector<HTMLElement>(`[data-edit-step="${focusEdit}"]`)
        : null;
    (
      target ?? document.querySelector<HTMLElement>("[data-profile-page] h1")
    )?.focus();
    onEditFocused();
  }, [focusEdit, phase, onEditFocused]);

  let card: ReactNode;
  if (preview.preview === null) {
    card =
      phase === "loading" ? (
        // C09 at the shapes of the page to come: the gallery, the lines of who; nothing before one second
        <div className="flex flex-col gap-5">
          <Skeleton shape="photo" label={t("preview.loading")} />
          <Skeleton shape="line" count={3} label={t("preview.loading")} />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <ErrorNotice>{t("preview.unavailable")}</ErrorNotice>
          <Button
            variant="secondary"
            className="self-start"
            onClick={preview.reload}
          >
            {t("page.retry")}
          </Button>
        </div>
      );
  } else {
    card = (
      <CreatorPreviewTabs
        preview={preview.preview}
        images={preview.images}
        failed={preview.failed}
        edit={edit}
      />
    );
  }

  return (
    <div
      data-profile-page=""
      data-publication={profile.status}
      className={MY_PROFILE_PAGE_CLASSES}
    >
      <PageHeader
        title={t("page.title")}
        titleSize="section"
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
      {publishing ? (
        <PublishBlock
          profile={profile}
          publication={publication}
          onMissingLink={onMissingLink}
        />
      ) : (
        <>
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
          {/* RG8: the switch answers at any time but for a suspended profile. */}
          <CreatorVisibility
            isSearchable={profile.isSearchable}
            publication={publication}
            disabled={profile.status === "suspended"}
          />
        </>
      )}
      <section
        aria-labelledby="creator-preview-title"
        data-preview=""
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-2">
          <h2
            id="creator-preview-title"
            className={cn(SECTION_TITLE, "text-text-primary")}
          >
            {t("preview.title")}
          </h2>
          <p className="text-md text-text-secondary">{t("preview.explain")}</p>
        </div>
        {card}
      </section>
    </div>
  );
}
