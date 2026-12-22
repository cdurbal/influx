"use client";

// The record of an open campaign for a creator, E08.2 (docs/mvp/09 RG32, RG40, RG80 to RG82, RG102; 11 RG16, RG22 to
// RG24; 17 §5.6 as RUG-00 amends it, D98; D46, D48, D78; jalons/rug, commit 08, modele-po.md E08-Q5, modele-ux.md §6,
// modele-secu.md §2 to §4): the way back to the feed, then the reading CampaignReadBody, the one the brand reads as « Ce
// que voit un créateur » (RG102), drawn from campaign-read-view.ts with the facts apps/api compared. A campaign that is
// no longer open (unknown, paused, closed, greyed, a brand suspended: the same refusal, T14) is one state, « Cette
// campagne n'est plus ouverte » (RG24, E08-Q5), never a technical error, with the way to the open campaigns. The block
// « Candidater » (ApplyBlock, jalons/l4b line 06) closes the reading; no link, address or form to contact the brand
// (RG81), no figure (CLAUDE.md §2, D48, D78). The reading is journaled by the API alone (RG22); the state is use-open-campaign-record.ts.
import { useLocale, useTranslations } from "next-intl";
import { useMemo, type ReactNode } from "react";
import {
  BACK_ICON_CLASSES,
  BACK_LINK_CLASSES,
} from "@/components/account/account-classes";
import { useOnline } from "@/components/auth/use-online";
import { ApplyBlock } from "@/components/introductions/ApplyBlock";
import { useMember } from "@/components/member/member-context";
import { Button } from "@/components/member/ui/Button";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { Notice } from "@/components/member/ui/Notice";
import { PageBackContext, PageHeader } from "@/components/member/ui/PageHeader";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  CAMPAIGNS_PAGE,
  memberPageHref,
  memberPagePath,
} from "@/lib/member-paths";
import { CAMPAIGN_PAGE_CLASSES } from "./campaign-classes";
import { previewLabelsOf } from "./campaign-preview-labels";
import { campaignReadViewOf, type ReadLabels } from "./campaign-read-view";
import { civilDayOf } from "./campaign-view";
import { CampaignReadBody } from "./CampaignReadBody";
import { readOpenCampaignPhoto } from "./open-campaigns-api";
import type { FeedFailure } from "./open-campaigns-view";
import { useCampaignPhotoSources } from "./use-campaign-photo-sources";
import { useOpenCampaignRecord } from "./use-open-campaign-record";

export function CampaignRecordScreen({ id }: { id: string }) {
  const t = useTranslations("campaign");
  const tBrand = useTranslations("brandProfile");
  const tAccount = useTranslations("account");
  const locale = useLocale() as AppLocale;
  const online = useOnline();
  const { signedOut } = useMember();
  const state = useOpenCampaignRecord(id, {
    onSignedOut: () => signedOut(null),
  });
  const labels = useMemo<ReadLabels>(() => {
    const list = new Intl.ListFormat(locale, { type: "conjunction" });
    return {
      ...previewLabelsOf(t, tBrand, locale),
      list: (items) => list.format(items),
    };
  }, [t, tBrand, locale]);
  const { record } = state;
  // The photos of the snapshot, each read once through the creator's own route (D99); one that fails is dropped.
  const photos = useCampaignPhotoSources(
    record?.campaign.photos,
    (photoId) => readOpenCampaignPhoto(id, photoId),
    () => signedOut(null),
  );
  const view = useMemo(
    () =>
      record === null
        ? null
        : campaignReadViewOf(
            {
              campaign: record.campaign,
              brand: record.brand,
              facts: record.comparedFacts.campaign,
            },
            { t, labels, locale, today: civilDayOf(new Date()) },
          ),
    [record, t, labels, locale],
  );

  const failureText = (
    failure: FeedFailure | null,
    retryAfterSeconds: number | null,
  ): string => {
    if (failure === "forbidden") {
      return t("record.forbidden");
    }
    if (failure === "rate_limited") {
      return retryAfterSeconds === null
        ? t("record.rateLimited")
        : t("record.rateLimitedWait", { seconds: retryAfterSeconds });
    }
    return t("record.unavailable");
  };

  const back = (
    <Link
      href={memberPageHref(CAMPAIGNS_PAGE, locale)}
      className={BACK_LINK_CLASSES}
    >
      <span className="sr-only">{t("form.backPrefix")} </span>
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {t("record.back")}
    </Link>
  );
  const offline = online ? null : (
    <Notice tone="warning">{tAccount("offline")}</Notice>
  );

  if (state.phase === "ready" && view !== null) {
    return (
      <div className={CAMPAIGN_PAGE_CLASSES} data-campaign-record="">
        {offline}
        <div>{back}</div>
        <CampaignReadBody
          view={view}
          untitled={t("list.untitled")}
          logo={
            state.logo === null
              ? undefined
              : `data:${state.logo.contentType};base64,${state.logo.data}`
          }
          titleLevel="h1"
          brandPageHref={memberPagePath("creatorBrandPage", locale, id)}
          profileHref={memberPagePath("accountProfile", locale)}
          inert={false}
          photos={photos}
          apply={
            record === null ? undefined : (
              <ApplyBlock
                campaignId={id}
                record={record}
                onSignedOut={() => signedOut(null)}
              />
            )
          }
        />
      </div>
    );
  }

  let title: string;
  let body: ReactNode;
  if (state.phase === "gone") {
    // The one answer of RG24 (E08-Q5): no title, no brand, nothing held from the feed.
    title = t("record.gone.title");
    body = (
      <EmptyState
        kind="closed"
        title={t("record.gone.text")}
        action={
          <Link
            href={memberPageHref(CAMPAIGNS_PAGE, locale)}
            className={buttonClasses("secondary")}
            data-record-gone-link=""
          >
            {t("record.gone.link")}
          </Link>
        }
      />
    );
  } else if (state.phase === "failed") {
    title = t("feed.title");
    body = (
      <EmptyState
        kind="error"
        title={failureText(state.failure, state.retryAfterSeconds)}
        action={
          state.failure === "forbidden" ? undefined : (
            <Button variant="secondary" onClick={state.reload}>
              {t("record.retry")}
            </Button>
          )
        }
      />
    );
  } else {
    title = t("feed.title");
    body = <Skeleton shape="line" count={4} label={t("record.loading")} />;
  }

  return (
    <PageBackContext value={back}>
      <div className={CAMPAIGN_PAGE_CLASSES} data-campaign-record="">
        {offline}
        <PageHeader title={title} />
        {body}
      </div>
    </PageBackContext>
  );
}
