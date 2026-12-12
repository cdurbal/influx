"use client";

// "Page de la marque" (docs/mvp/17 §5.6; 22-refonte-ux-ui E05b.1; 06 RG4, RG53, RG73 to RG75; D11, D46, D48, D78;
// jalons/rui, line 05; jalons/ruh R4e): the published brand of an open campaign as a creator reads it, under that
// campaign alone. The way back names the campaign; the body is BrandPageContent, the one the brand's preview of its
// page draws too, so that the preview never lies. The words are the translation files', the lines brand-page-view.ts,
// the state use-brand-page.ts. A campaign unknown, not visible, paused, closed or of an unpublished brand, and the
// campaigns of its brand refused, are the one page « n'est plus ouverte » (E05b.1-CA14). No website, no contact, no
// first name, no identifier of the brand, no amount, rate, net or price (D46, D48, D78); no gesture of contact or
// application (Lot 4). The page of a creator: any other role finds no such page.
import { notFound } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, type ReactNode } from "react";
import {
  BACK_ICON_CLASSES,
  BACK_LINK_CLASSES,
} from "@/components/account/account-classes";
import { TEXT_LINK_CLASSES } from "@/components/auth/auth-classes";
import { useOnline } from "@/components/auth/use-online";
import { useMember } from "@/components/member/member-context";
import { Button } from "@/components/member/ui/Button";
import { Card } from "@/components/member/ui/Card";
import { Notice } from "@/components/member/ui/Notice";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import {
  CAMPAIGN_PAGE,
  CAMPAIGNS_PAGE,
  memberPageHref,
} from "@/lib/member-paths";
import { routing, type AppLocale } from "@/i18n/routing";
import { BrandPageContent } from "./BrandPageContent";
import { brandPageViewOf, type BrandPageView } from "./brand-page-view";
import { brandPageLabelsOf } from "./campaign-preview-labels";
import type { FeedFailure } from "./open-campaigns-view";
import { useBrandPage } from "./use-brand-page";

type Translate = ReturnType<typeof useTranslations<"campaign">>;

// From 768 px the bar stays to 1 023 px: the reserve under the content follows it (RUI-B §5).
const READING_BAR_RESERVE_CLASSES = "max-lg:pb-(--size-mobile-space-reading)";
function localeOf(value: string): AppLocale {
  return (
    routing.locales.find((candidate) => candidate === value) ??
    routing.defaultLocale
  );
}

/** The page of a creator; any other role finds a page that does not exist (18 T14.3, T14.4). */
export function BrandPageScreen({ id }: { id: string }) {
  const { me } = useMember();
  if (me.role !== "creator") {
    notFound();
  }
  return <BrandPageView id={id} />;
}

function BrandPageView({ id }: { id: string }) {
  const t = useTranslations("campaign");
  const tBrand = useTranslations("brandProfile");
  const tAccount = useTranslations("account");
  const locale = localeOf(useLocale());
  const online = useOnline();
  const { signedOut } = useMember();
  const state = useBrandPage(id, { onSignedOut: () => signedOut(null) });
  const labels = useMemo(
    () => brandPageLabelsOf(t, tBrand, locale),
    [t, tBrand, locale],
  );
  const view = useMemo(
    () =>
      state.record === null || state.campaigns === null
        ? null
        : brandPageViewOf(state.record, state.campaigns, labels),
    [state.record, state.campaigns, labels],
  );

  const offline = online ? null : (
    <Notice tone="warning" announce={false}>
      {tAccount("offline")}
    </Notice>
  );
  const toCampaigns = (
    <Link
      href={memberPageHref(CAMPAIGNS_PAGE, locale)}
      className={BACK_LINK_CLASSES}
    >
      <span className="sr-only">{t("form.backPrefix")} </span>
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {t("record.back")}
    </Link>
  );

  if (state.phase === "gone") {
    // The one 404 of the page (E05b.1-CA14): the words of the record, never a technical error.
    return (
      <PageFrame variant="wide" gap="reading" data-brand-page="gone">
        <PageHeader above={toCampaigns} title={t("record.gone.title")} />
        {offline}
        <Card>
          <p className="text-md text-text-secondary">{t("record.gone.text")}</p>
          <Link
            href={memberPageHref(CAMPAIGNS_PAGE, locale)}
            className={TEXT_LINK_CLASSES}
          >
            {t("record.back")}
          </Link>
        </Card>
      </PageFrame>
    );
  }

  if (view === null) {
    return (
      <PageFrame variant="wide" gap="reading" data-brand-page={state.phase}>
        <PageHeader above={toCampaigns} title={t("brandPage.title")} />
        {offline}
        {state.phase === "failed" ? (
          <div className="flex flex-col items-start gap-4">
            <ErrorNotice>
              {failureText(t, state.failure, state.retryAfterSeconds)}
            </ErrorNotice>
            {state.failure === "forbidden" ? null : (
              <Button variant="secondary" onClick={state.reload}>
                {t("record.retry")}
              </Button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <Skeleton shape="card" label={t("brandPage.loading")} />
            <Skeleton shape="row" count={3} label={t("brandPage.loading")} />
            <Skeleton shape="line" count={3} label={t("brandPage.loading")} />
          </div>
        )}
      </PageFrame>
    );
  }

  return (
    <BrandPageBody
      id={id}
      view={view}
      logo={
        state.logo === null
          ? undefined
          : `data:${state.logo.contentType};base64,${state.logo.data}`
      }
      offline={offline}
    />
  );
}

function failureText(
  t: Translate,
  failure: FeedFailure | null,
  retryAfterSeconds: number | null,
): string {
  if (failure === "forbidden") {
    return t("record.forbidden");
  }
  if (failure === "rate_limited") {
    return retryAfterSeconds === null
      ? t("record.rateLimited")
      : t("record.rateLimitedWait", { seconds: retryAfterSeconds });
  }
  return t("record.unavailable");
}

function BrandPageBody({
  id,
  view,
  logo,
  offline,
}: {
  id: string;
  view: BrandPageView;
  logo: string | undefined;
  offline: ReactNode;
}) {
  const t = useTranslations("campaign");
  const locale = localeOf(useLocale());
  const back = (
    <Link
      href={memberPageHref(CAMPAIGN_PAGE, locale, id)}
      className={BACK_LINK_CLASSES}
      data-brand-page-back=""
    >
      <span className="sr-only">{t("form.backPrefix")} </span>
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {t("brandPage.back", { title: view.campaignTitle ?? t("list.untitled") })}
    </Link>
  );

  return (
    <PageFrame
      variant="wide"
      gap="reading"
      stickyBar="reading"
      className={READING_BAR_RESERVE_CLASSES}
      data-brand-page="ready"
    >
      <div>{back}</div>
      {offline}
      <BrandPageContent view={view} logo={logo} />
    </PageFrame>
  );
}
