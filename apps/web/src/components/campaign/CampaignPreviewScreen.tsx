"use client";

// "Ce que voit un créateur" (docs/mvp/17 §4.3; 09 RG102, CA15, CA68; D48, D78; jalons/l3b, commit 11; jalons/rug,
// commit 09, modele-ux.md §6, modele-secu.md S-6): the brand reads its campaign exactly as the platform serves it to a
// creator, the nature of the consideration and « À négocier avec votre commercial » where a creator would find them,
// and no total budget, band or internal reference anywhere (the brand sees for itself that they are not published).
// The screen draws the answer of `GET /v1/me/campaigns/:id/creator-view` and nothing else: no reconstitution and no
// field of the draft (RG102); the composition is campaign-read-view.ts, the words campaign-preview-labels.ts, the state
// use-campaign-preview.ts. The strip C66 says it is a preview, above the title; it and the way back stay outside the
// region `data-creator-preview`, in which nothing is a button, a link or an address to contact the brand (CA15): « Voir
// mon profil » is a replica read as text, with its sentence (S-6). The page of a brand: a creator, another brand's
// campaign and an identifier that is nobody's all reach a page that does not exist, as the API answers (T14). No
// amount, rate, net or price (CLAUDE.md §2, D48, D78). The drawing is CampaignReadBody, the one the creator's record
// (CampaignRecordScreen) uses too, notices of RG32 and RG40 included.
import { notFound } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, type ReactNode } from "react";
import {
  BACK_ICON_CLASSES,
  BACK_LINK_CLASSES,
} from "@/components/account/account-classes";
import { useOnline } from "@/components/auth/use-online";
import { useMember } from "@/components/member/member-context";
import { Button } from "@/components/member/ui/Button";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { Notice } from "@/components/member/ui/Notice";
import { PageBackContext, PageHeader } from "@/components/member/ui/PageHeader";
import { PreviewFrame } from "@/components/member/ui/PreviewFrame";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import { memberPageHref, stepQueryOf } from "@/lib/member-paths";
import { CAMPAIGN_PAGE_CLASSES } from "./campaign-classes";
import { previewLabelsOf } from "./campaign-preview-labels";
import type { PreviewOrigin } from "./campaign-preview-view";
import { readCampaignPhotoImage } from "./campaign-api";
import { campaignReadViewOf, type ReadLabels } from "./campaign-read-view";
import { civilDayOf } from "./campaign-view";
import { CampaignReadBody } from "./CampaignReadBody";
import { useCampaignPhotoSources } from "./use-campaign-photo-sources";
import { useCampaignPreview } from "./use-campaign-preview";

/** The page of a brand; any other role finds a page that does not exist (18 T14.3, T14.4). */
export function CampaignPreviewScreen({
  id,
  origin,
}: {
  id: string;
  origin: PreviewOrigin;
}) {
  const { me } = useMember();
  if (me.role !== "advertiser") {
    notFound();
  }
  return <CampaignPreviewView id={id} origin={origin} />;
}

function CampaignPreviewView({
  id,
  origin,
}: {
  id: string;
  origin: PreviewOrigin;
}) {
  const t = useTranslations("campaign");
  const tBrand = useTranslations("brandProfile");
  const tAccount = useTranslations("account");
  const locale = useLocale();
  const online = useOnline();
  const { signedOut } = useMember();
  const state = useCampaignPreview(id, { onSignedOut: () => signedOut(null) });
  const labels = useMemo<ReadLabels>(() => {
    const list = new Intl.ListFormat(locale, { type: "conjunction" });
    return {
      ...previewLabelsOf(t, tBrand, locale),
      list: (items) => list.format(items),
    };
  }, [t, tBrand, locale]);
  const { preview } = state;
  // The photos of the creator view, each read once through the brand's own route (D99); one that fails is dropped.
  const photos = useCampaignPhotoSources(
    preview?.campaign.photos,
    (photoId) => readCampaignPhotoImage(id, photoId),
    () => signedOut(null),
  );
  // The composition of the creator's record (RG102), drawn inert: no fact is served to a brand (RUG-A §4).
  const view = useMemo(
    () =>
      preview === null
        ? null
        : campaignReadViewOf(
            { campaign: preview.campaign, brand: preview.brand, facts: null },
            { t, labels, locale, today: civilDayOf(new Date()) },
          ),
    [preview, t, labels, locale],
  );
  if (state.phase === "gone") {
    notFound();
  }

  // The way back leads where the preview was opened from (L3BU-1): a step, the review, or the campaign.
  const back = (
    <Link
      href={`${memberPageHref("advertiserCampaign", locale, id)}${
        origin.step === null ? "" : `?step=${stepQueryOf(origin.step, locale)}`
      }`}
      className={BACK_LINK_CLASSES}
    >
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {t("preview.back")}
    </Link>
  );

  let body: ReactNode;
  if (view === null) {
    body =
      state.phase === "unavailable" ? (
        <EmptyState
          kind="error"
          title={t("preview.unavailable")}
          action={
            <Button variant="secondary" onClick={state.reload}>
              {t("preview.retry")}
            </Button>
          }
        />
      ) : (
        <Skeleton shape="line" count={4} label={t("preview.loading")} />
      );
  } else {
    body = (
      <CampaignReadBody
        view={view}
        untitled={t("list.untitled")}
        logo={
          state.logo === null
            ? undefined
            : `data:${state.logo.contentType};base64,${state.logo.data}`
        }
        titleLevel="h2"
        brandPageHref={null}
        profileHref={null}
        inert
        photos={photos}
      />
    );
  }

  return (
    <PageBackContext value={back}>
      <div className={CAMPAIGN_PAGE_CLASSES}>
        {online ? null : <Notice tone="warning">{tAccount("offline")}</Notice>}
        <PreviewFrame
          variant="strip"
          label={<span data-preview-banner="">{t("preview.banner")}</span>}
        >
          <PageHeader title={t("preview.title")} />
          {body}
        </PreviewFrame>
      </div>
    </PageBackContext>
  );
}
