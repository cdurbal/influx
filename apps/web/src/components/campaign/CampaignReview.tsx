"use client";

// « Vérifier et envoyer » of a campaign (E07.6; docs/mvp/09 RG4, RG5, RG85, CA2, CA56, D86; 17 §4.3; jalons/rug,
// commit 05, modele-po.md E07-Q15 to Q17, Q20, modele-archi.md §4, modele-ux.md §3, modele-secu.md §1, S-2, S-5), the
// body of the last screen of the wizard, in the order of B: the notice of a brand profile not published (D86, which
// then replaces the button), what is missing as long as something is (C20, a link per field to its step, focused and
// announced by a click on « Envoyer »), the card a creator reads in the feed (C48) from the creator's own answer alone
// (`GET …/creator-view`, read at each arrival once the draft is saved: never the brand profile, never a
// reconstitution, RG102), the photos of that answer in the gallery C34 when it has some (D99, fix-14: each read
// once, the first one heading the card), the recap of what was entered (C42, the internal lines marked), the declaration of RG85 when
// the category is sensitive (its text the base's, its box never pre-ticked), what stopped a sending, the actions and
// the sentence under them. The API alone says what is missing (RU-33); no delay is promised (D94); no amount, rate,
// net or price (CLAUDE.md §2, D48, D78).
import type { CampaignResponse } from "@influx/contracts/campaign";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useState } from "react";
import { useMember } from "@/components/member/member-context";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { ErrorSummary } from "@/components/member/ui/ErrorSummary";
import { FeedCard } from "@/components/member/ui/FeedCard";
import { FieldMessage } from "@/components/member/ui/FieldMessage";
import { LayerBadge } from "@/components/member/ui/LayerBadge";
import { Notice } from "@/components/member/ui/Notice";
import { Recap } from "@/components/member/ui/Recap";
import { Skeleton } from "@/components/member/ui/Skeleton";
import {
  memberChoiceInputClasses,
  memberChoiceRowClasses,
} from "@/components/member/ui/field-classes";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { ChevronLeftIcon } from "@/components/ui/icons";
import type { AppLocale } from "@/i18n/routing";
import {
  CAMPAIGN_PAGE,
  memberPageHref,
  memberPagePath,
  memberStepPath,
} from "@/lib/member-paths";
import { campaignOptionsOf, bandOptionsOf } from "./campaign-options";
import { isLiveStatus, servedRegimeOf } from "./campaign-regime";
import { CampaignPhotoGallery } from "./CampaignPhotoGallery";
import { feedCardLabelsOf, previewLabelsOf } from "./campaign-preview-labels";
import { previewOriginQuery } from "./campaign-preview-view";
import {
  campaignRecapOf,
  reviewProfileNoticeOf,
  type CampaignRecapAnswer,
} from "./campaign-review-view";
import { readCampaignPhotoImage } from "./campaign-api";
import { CAMPAIGN_WIZARD_STEPS, missingOfStep } from "./campaign-steps";
import {
  controlIdOf,
  missingGroups,
  missingKeyOf,
  type CampaignDraft,
  type DraftKey,
} from "./campaign-view";
import { feedCardMetaOf } from "./feed-card-meta";
import { feedCardOf, feedPhotoHuesOf } from "./open-campaigns-view";
import type { CampaignState } from "./use-campaign";
import { useCampaignPhotoSources } from "./use-campaign-photo-sources";
import { useCampaignPreview } from "./use-campaign-preview";
import {
  DECLARATION_CONTROL_ID,
  useCampaignSubmission,
} from "./use-campaign-submission";

/** The id of the error of the box of RG85, which the box points to. */
const DECLARATION_ERROR_ID = "campaign-declaration-error";

export function CampaignReview({
  state,
  campaign,
  draft,
  locale,
  photoCount,
  onFieldLink,
  onBack,
}: {
  state: CampaignState;
  campaign: CampaignResponse;
  draft: CampaignDraft;
  locale: AppLocale;
  /** How many photos the campaign holds (D99), asked of none: the recap of step 1 counts them. */
  photoCount: number;
  /** A link to a field was followed: the screen focuses its control once its step is drawn. */
  onFieldLink: (key: DraftKey) => void;
  /** « Revenir à l'étape 5 ». */
  onBack: () => void;
}) {
  const t = useTranslations("campaign");
  const tBrand = useTranslations("brandProfile");
  const announce = useAnnouncer();
  const { signedOut, brandProfile } = useMember();
  const submission = useCampaignSubmission(state, campaign);
  const { declared, setDeclared, declaration, busy } = submission;
  const preview = useCampaignPreview(campaign.id, {
    onSignedOut: () => signedOut(null),
    before: state.flush,
  });
  // The photos of the creator view, each read once through the brand's own route (D99): the gallery, and the first
  // one at the head of the card, as in the feed; one that does not come is dropped.
  const photos = useCampaignPhotoSources(
    preview.preview?.campaign.photos,
    (photoId) => readCampaignPhotoImage(campaign.id, photoId),
    () => signedOut(null),
  );

  // A refusal of the API for a profile not published (a race): told, then the profile is read again, so that the
  // notice of D86 takes the place of the button.
  const { reload: reloadProfile } = brandProfile;
  useEffect(() => {
    if (state.submitState === "profileRequired") {
      reloadProfile();
    }
  }, [state.submitState, reloadProfile]);

  const profile = brandProfile.state;
  const notice = reviewProfileNoticeOf(
    profile.kind === "ready" ? profile.summary.status : null,
  );

  // What is missing, as the API counts it, in the order of the screen; C20 stays while something is.
  const groups = missingGroups(campaign.missingRequired, draft);
  const items = groups.flatMap(({ step, keys }) =>
    keys.map((key) => ({
      fieldId: controlIdOf(key),
      label: t("review.missingItem", {
        step,
        field: t(`fields.${key}.label`),
      }),
      href: memberStepPath(CAMPAIGN_PAGE, locale, step, campaign.id),
      reveal: () => onFieldLink(key),
    })),
  );
  const count = items.length;
  // How many sendings this visit refused for what is missing: the summary takes the focus after each.
  const [refusals, setRefusals] = useState(0);

  useEffect(() => {
    if (refusals > 0 && count > 0) {
      announce(t("review.missingAnnounce", { count }));
    }
  }, [refusals, count, announce, t]);

  async function send() {
    const outcome = await submission.submit();
    if (outcome.kind === "missing") {
      setRefusals((value) => value + 1);
    }
  }

  const options = useMemo(
    () => campaignOptionsOf(t, tBrand, locale, campaign.references),
    [t, tBrand, locale, campaign.references],
  );
  const answers = campaignRecapOf({
    t,
    locale,
    draft,
    options,
    photoCount,
    bands: bandOptionsOf(t, campaign.references, draft.currency),
    formatLabel: (code) => {
      const key = `reference.format.${code}` as Parameters<typeof tBrand>[0];
      return tBrand.has(key) ? tBrand(key) : code;
    },
  });
  const legendId = useId();
  const hasInternal = Object.values(answers).some((list) =>
    list.some((item) => item.internal === true),
  );
  const itemsOf = (list: readonly CampaignRecapAnswer[]) =>
    list.map(({ label, value, internal }) => ({
      label,
      value: internal ? (
        <span data-internal-line="" className="flex flex-col gap-1">
          <span aria-describedby={legendId}>{value}</span>
          <LayerBadge
            layer="internal"
            label={t("layer.internal")}
            wrap
            className="self-start"
          />
        </span>
      ) : (
        <span className="wrap-anywhere whitespace-pre-line">{value}</span>
      ),
    }));

  const previewHref = `${memberPagePath("advertiserCampaignPreview", locale, campaign.id)}${previewOriginQuery("review", locale)}`;
  const declarationRefused = state.submitState === "declaration";
  // A campaign published or paused: the regime of the sending is told before the button (09 RG7, L4K).
  const live = isLiveStatus(campaign.status);
  const pendingFields = servedRegimeOf(state.regime).pending;

  return (
    <div data-review="" className="flex flex-col gap-5">
      {notice === null ? null : (
        <ProfileNotice notice={notice} locale={locale} />
      )}
      {count === 0 ? null : (
        <ErrorSummary
          key={refusals}
          data-review-missing=""
          // The one focus it takes: after a click on « Envoyer » refused for what is missing, never on arrival.
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus={refusals > 0}
          title={t("review.missing", { count })}
          items={items}
        />
      )}
      <div data-review-card="" className="flex flex-col gap-2">
        <p className="font-semibold text-text-primary">
          {t("review.card.title")}
        </p>
        {preview.phase === "ready" && preview.preview !== null ? (
          <ReviewCard
            response={preview.preview}
            campaignId={campaign.id}
            photo={photos[0]}
            logo={
              preview.logo === null
                ? undefined
                : `data:${preview.logo.contentType};base64,${preview.logo.data}`
            }
            href={previewHref}
          />
        ) : preview.phase === "unavailable" ? (
          <EmptyState
            kind="error"
            title={t("form.unavailable")}
            action={
              <Button variant="secondary" onClick={preview.reload}>
                {t("form.retry")}
              </Button>
            }
            className="max-w-(--container-feed-card)"
          />
        ) : (
          <Skeleton
            shape="line"
            count={5}
            label={t("form.loading")}
            className="max-w-(--container-feed-card)"
          />
        )}
        <ActionLink
          variant="go"
          href={previewHref}
          dense
          className="self-start"
          data-review-preview-link=""
        >
          {t("review.card.link")}
        </ActionLink>
      </div>
      {photos.length === 0 ? null : (
        <div data-review-photos="" className="flex flex-col gap-2">
          <p className="font-semibold text-text-primary">{t("photos.title")}</p>
          <CampaignPhotoGallery photos={photos} />
        </div>
      )}
      {hasInternal ? (
        <p id={legendId} className="text-sm text-text-secondary">
          {t("review.internalLegend")}
        </p>
      ) : null}
      <Recap
        editLabel={t("review.edit")}
        sections={CAMPAIGN_WIZARD_STEPS.map((step) => ({
          id: `campaign-step-${step}`,
          title: t("form.stepName", {
            number: step,
            title: t(`form.steps.${step}.title`),
          }),
          editHref: memberStepPath(CAMPAIGN_PAGE, locale, step, campaign.id),
          items: itemsOf(answers[step]),
          missing: missingOfStep(campaign.missingRequired, step).map((code) => {
            const field = t(`fields.${missingKeyOf(code, draft)}.label`);
            return t("review.toComplete", {
              field: field.charAt(0).toLocaleLowerCase(locale) + field.slice(1),
            });
          }),
        }))}
      />
      {campaign.sectorIsSensitive && declaration !== undefined ? (
        <div data-review-declaration="" className="flex flex-col gap-2">
          <Notice tone="info" announce={false}>
            {t("publish.sensitiveNotice")}
          </Notice>
          <label className={memberChoiceRowClasses()}>
            <input
              id={DECLARATION_CONTROL_ID}
              type="checkbox"
              checked={declared}
              aria-invalid={declarationRefused ? true : undefined}
              aria-describedby={
                declarationRefused ? DECLARATION_ERROR_ID : undefined
              }
              onChange={(event) => setDeclared(event.target.checked)}
              className={memberChoiceInputClasses()}
            />
            <span>{declaration.body}</span>
          </label>
          {declarationRefused ? (
            <FieldMessage kind="error" id={DECLARATION_ERROR_ID}>
              {t("publish.declarationRequired")}
            </FieldMessage>
          ) : null}
        </div>
      ) : null}
      {live ? (
        <Notice tone="info" announce={false} data-review-live="">
          {pendingFields > 0
            ? t("live.review.withPending", { count: pendingFields })
            : t("live.review.generic")}
        </Notice>
      ) : null}
      <SendFeedback
        state={state}
        locale={locale}
        campaignId={campaign.id}
        onFieldLink={onFieldLink}
      />
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        {notice === null ? (
          <Button
            aria-disabled={busy || undefined}
            onClick={() => void send()}
            data-review-send=""
          >
            {busy
              ? t("publish.busy")
              : live
                ? t("review.sendRevision")
                : t("review.send")}
          </Button>
        ) : null}
        <Button
          variant="text"
          icon={
            <ChevronLeftIcon
              aria-hidden="true"
              className="size-(--size-icon-md)"
            />
          }
          onClick={onBack}
          data-review-back=""
        >
          {t("review.back")}
        </Button>
      </div>
      <p className="text-sm text-text-secondary">
        {live
          ? t("review.afterSendLive")
          : notice === null
            ? t("review.afterSend")
            : t("review.draftKept")}
      </p>
    </div>
  );
}

/** The notice of D86 (E07-Q16): the promise and the way to complete the profile, the wait, or neutral words. */
function ProfileNotice({
  notice,
  locale,
}: {
  notice: NonNullable<ReturnType<typeof reviewProfileNoticeOf>>;
  locale: AppLocale;
}) {
  const t = useTranslations("campaign");
  if (notice === "unpublished") {
    return (
      <Notice tone="warning" announce={false} data-review-profile={notice}>
        <div className="flex flex-col gap-2">
          <p>{t("review.profile.unpublished")}</p>
          <ActionLink
            variant="go"
            href={memberPageHref("accountProfile", locale)}
            dense
            className="self-start"
          >
            {t("review.profile.complete")}
          </ActionLink>
        </div>
      </Notice>
    );
  }
  return (
    <Notice tone="info" announce={false} data-review-profile={notice}>
      {notice === "pending"
        ? t("review.profile.pending")
        : t("review.profile.suspended")}
    </Notice>
  );
}

/** The card a creator reads in the feed (C48), from the creator view alone (S-5): never a field of the draft. */
function ReviewCard({
  response,
  campaignId,
  photo,
  logo,
  href,
}: {
  response: NonNullable<ReturnType<typeof useCampaignPreview>["preview"]>;
  /** The campaign: the hues of its ground without a photo, the same as in the feed (D131 (4)). */
  campaignId: string;
  /** The first photo of the creator view, as a `data:` source; none, a card without a photo (D99). */
  photo: string | undefined;
  logo: string | undefined;
  href: string;
}) {
  const t = useTranslations("campaign");
  const tBrand = useTranslations("brandProfile");
  const locale = useLocale();
  const labels = useMemo(
    () => previewLabelsOf(t, tBrand, locale),
    [t, tBrand, locale],
  );
  const card = feedCardOf(
    response.campaign,
    response.brand,
    labels,
    feedCardLabelsOf(t),
  );
  return (
    <FeedCard
      data-review-feed-card=""
      href={href}
      photo={photo}
      // a listed photo not read yet keeps the plain ground, as in the feed (D131 (4))
      photoPending={response.campaign.photos.length > 0 && photo === undefined}
      hues={feedPhotoHuesOf(campaignId)}
      brand={card.brandName ?? t("review.brandPlaceholder")}
      logo={card.brandName === null ? undefined : logo}
      logoMissing={card.brandName === null ? "dashed" : "initials"}
      verified={card.badge === null ? undefined : { text: card.badge }}
      title={card.title ?? t("wizard.untitled")}
      titleLevel="h3"
      due={
        card.deadline === null
          ? undefined
          : { label: t("feed.card.deadline", { date: card.deadline }) }
      }
      meta={feedCardMetaOf(card)}
      className="max-w-(--container-feed-card)"
    />
  );
}

/** What stopped a sending, in words, above the actions (E07.6-S24, B §7); a success is told by E07.7. */
function SendFeedback({
  state,
  locale,
  campaignId,
  onFieldLink,
}: {
  state: CampaignState;
  locale: AppLocale;
  campaignId: string;
  onFieldLink: (key: DraftKey) => void;
}) {
  const t = useTranslations("campaign");
  switch (state.submitState) {
    case "unavailable":
      return <ErrorNotice>{t("publish.unavailable")}</ErrorNotice>;
    case "unsaved":
      return <ErrorNotice>{t("publish.unsaved")}</ErrorNotice>;
    case "locked":
      return <ErrorNotice>{t("publish.locked")}</ErrorNotice>;
    case "profileRequired":
      return <ErrorNotice>{t("publish.profileRequired")}</ErrorNotice>;
    case "nothingToSend":
      return <ErrorNotice>{t("publish.nothingToSend")}</ErrorNotice>;
    case "revisionPending":
      return <ErrorNotice>{t("publish.revisionPending")}</ErrorNotice>;
    case "invalid":
      return (
        <div data-review-refused="">
          <ErrorNotice>
            <p>{t("publish.invalid", { count: state.invalidShown.length })}</p>
            <ul className="flex list-disc flex-col gap-1 pl-5">
              {state.invalidShown.map(({ step, key }) => (
                <li key={key}>
                  <a
                    href={memberStepPath(
                      CAMPAIGN_PAGE,
                      locale,
                      step,
                      campaignId,
                    )}
                    className="inline-flex min-h-(--size-touch-target) items-center underline"
                    onClick={() => onFieldLink(key)}
                  >
                    {t("review.missingItem", {
                      step,
                      field: t(`fields.${key}.label`),
                    })}
                  </a>
                </li>
              ))}
            </ul>
          </ErrorNotice>
        </div>
      );
    default:
      return null;
  }
}
