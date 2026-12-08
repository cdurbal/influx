"use client";

// "Ce que voit un créateur" (docs/mvp/17 §4.3; 09 RG102, CA15, CA68; D48, D78; jalons/l3b, commit 11): the
// brand reads its campaign exactly as the platform serves it to a creator, the nature of the consideration
// and « À négocier avec votre commercial » where a creator would find them, and no total budget, band or
// internal reference anywhere (the brand sees for itself that they are not published). The screen draws
// the answer of `GET /v1/me/campaigns/:id/creator-view` and nothing else: no reconstitution and no field of
// the draft (RG102); the rows are campaign-preview-view.ts, the words campaign-preview-labels.ts, the state
// use-campaign-preview.ts. A banner says it is a preview. Nothing in it is a button, a link or an address to
// contact the brand (CA15): the only way out is the way back, above the title, outside the preview. The
// page of a brand: a creator, another brand's campaign and an identifier that is nobody's all reach a page
// that does not exist, as the API answers (T14). No amount, rate, net or price (CLAUDE.md §2, D48, D78). The drawing is
// CampaignReadBody, the one the creator's record (CampaignRecordScreen) uses too, notices of RG32 and RG40 included.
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
import { Notice } from "@/components/member/ui/Notice";
import { PageBackContext, PageHeader } from "@/components/member/ui/PageHeader";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import { memberPageHref, stepQueryOf } from "@/lib/member-paths";
import { CAMPAIGN_PAGE_CLASSES } from "./campaign-classes";
import { previewLabelsOf } from "./campaign-preview-labels";
import type { PreviewOrigin } from "./campaign-preview-view";
import { campaignReadViewOf, type ReadLabels } from "./campaign-read-view";
import { civilDayOf } from "./campaign-view";
import { CampaignReadBody } from "./CampaignReadBody";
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

  // The way back leads where the preview was opened from (L3BU-1): the list, a step, or the campaign. The
  // name of the link is its label alone, but for « Mes campagnes », which has no verb of its own (L3BU-15).
  const back =
    origin.to === "list" ? (
      <Link
        href={memberPageHref("advertiserCampaigns", locale)}
        className={BACK_LINK_CLASSES}
      >
        <span className="sr-only">{t("form.backPrefix")} </span>
        <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
        {t("form.back")}
      </Link>
    ) : (
      <Link
        href={`${memberPageHref("advertiserCampaign", locale, id)}${
          origin.step === null
            ? ""
            : `?step=${stepQueryOf(origin.step, locale)}`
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
        <div className="flex flex-col gap-4">
          <ErrorNotice>{t("preview.unavailable")}</ErrorNotice>
          <Button variant="secondary" onClick={state.reload}>
            {t("preview.retry")}
          </Button>
        </div>
      ) : (
        <p role="status" className="text-sm text-text-secondary">
          {t("preview.loading")}
        </p>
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
      />
    );
  }

  return (
    <PageBackContext value={back}>
      <div className={CAMPAIGN_PAGE_CLASSES}>
        {online ? null : <Notice tone="warning">{tAccount("offline")}</Notice>}
        <PageHeader title={t("preview.title")} />
        <Notice tone="info" announce={false}>
          <span data-preview-banner="">{t("preview.banner")}</span>
        </Notice>
        {body}
      </div>
    </PageBackContext>
  );
}
