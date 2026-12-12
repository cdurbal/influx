"use client";

// « Ce que voit un créateur » of a brand (E10.4-S06, E10.6-S01; docs/mvp/22-refonte-ux-ui E05b.1; 06 RG73, RG74; D46,
// D48, D78; jalons/ruf, commit 09, modele-archi.md §7, modele-secu.md §4; jalons/ruh R4e, the mockup proto-marque.html,
// state `createur`, is the truth): the page of the brand as the platform serves it to a creator, drawn by the body of
// that page itself (BrandPageContent), under the band C66 that says it is a preview and the way back to « Mon profil de
// marque ». It reads `GET /v1/me/brand-profile/creator-view` and the list of its own campaigns (the published ones are
// listed), nothing else; no fact is compared, there is no creator to compare with (F-R4d-3). It draws the answer and
// adds nothing (no website, no contact person, no first name: none is in it, RU-23, D46); `brand: null` while the
// profile is not published says so. The logo is the one in force. No address is served, so none is drawn as a link
// (RUBS-5). The page of a brand: any other role finds no such page. No amount, rate, net or price.
import { notFound } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import {
  BACK_ICON_CLASSES,
  BACK_LINK_CLASSES,
} from "@/components/account/account-classes";
import { useOnline } from "@/components/auth/use-online";
import { BrandPageContent } from "@/components/campaign/BrandPageContent";
import {
  brandBodyOf,
  brandPreviewCampaignsOf,
  type BrandPageContentView,
} from "@/components/campaign/brand-page-view";
import { brandPageLabelsOf } from "@/components/campaign/campaign-preview-labels";
import { useMember } from "@/components/member/member-context";
import { Button } from "@/components/member/ui/Button";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { Notice } from "@/components/member/ui/Notice";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { PreviewFrame } from "@/components/member/ui/PreviewFrame";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { memberPageHref } from "@/lib/member-paths";
import { useBrandPreview } from "./use-brand-preview";

// From 768 px the bar stays to 1 023 px: the reserve under the content follows it (RUI-B §5).
const READING_BAR_RESERVE_CLASSES = "max-lg:pb-(--size-mobile-space-reading)";

function localeOf(value: string): AppLocale {
  return (
    routing.locales.find((candidate) => candidate === value) ??
    routing.defaultLocale
  );
}

/** The page of a brand; any other role finds a page that does not exist (18 T14.3, T14.4). */
export function BrandPreviewScreen() {
  const { me } = useMember();
  if (me.role !== "advertiser") {
    notFound();
  }
  return <BrandPreviewView />;
}

function BrandPreviewView() {
  const t = useTranslations("campaign");
  const tBrand = useTranslations("brandProfile");
  const tAccount = useTranslations("account");
  const locale = localeOf(useLocale());
  const online = useOnline();
  const { signedOut } = useMember();
  const state = useBrandPreview({ onSignedOut: () => signedOut(null) });
  const labels = useMemo(
    () => brandPageLabelsOf(t, tBrand, locale),
    [t, tBrand, locale],
  );
  const view = useMemo<BrandPageContentView | null>(
    () =>
      state.brand === null
        ? null
        : {
            ...brandBodyOf(state.brand, labels),
            ...brandPreviewCampaignsOf(state.campaigns, labels),
            facts: [],
          },
    [state.brand, state.campaigns, labels],
  );

  if (state.phase === "gone") {
    notFound();
  }

  const back = (
    <Link
      href={memberPageHref("accountProfile", locale)}
      className={BACK_LINK_CLASSES}
      data-back-profile=""
    >
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {tBrand("page.title")}
    </Link>
  );
  const header = (
    <PageHeader
      above={back}
      title={tBrand("preview.heading")}
      lead={tBrand("preview.explain")}
    />
  );
  const offline = online ? null : (
    <Notice tone="warning" announce={false}>
      {tAccount("offline")}
    </Notice>
  );

  if (state.phase === "failed") {
    return (
      <PageFrame variant="wide" gap="reading" data-brand-preview="failed">
        {header}
        {offline}
        <div className="flex flex-col items-start gap-4">
          <ErrorNotice>{tBrand("preview.unavailable")}</ErrorNotice>
          <Button variant="secondary" onClick={state.reload}>
            {tBrand("page.retry")}
          </Button>
        </div>
      </PageFrame>
    );
  }
  if (state.phase === "loading") {
    return (
      <PageFrame variant="wide" gap="reading" data-brand-preview="loading">
        {header}
        {offline}
        <div className="flex flex-col gap-5">
          <Skeleton shape="card" label={tBrand("preview.loading")} />
          <Skeleton shape="line" count={3} label={tBrand("preview.loading")} />
        </div>
      </PageFrame>
    );
  }
  if (view === null) {
    // Nothing is served to a creator before the publication (06 RG73): the preview says so.
    return (
      <PageFrame variant="wide" gap="reading" data-brand-preview="empty">
        {header}
        {offline}
        <EmptyState kind="empty" title={tBrand("preview.empty")} />
      </PageFrame>
    );
  }

  const hasBar = view.count > 0;
  return (
    <PageFrame
      variant="wide"
      gap="reading"
      stickyBar={hasBar ? "reading" : undefined}
      className={hasBar ? READING_BAR_RESERVE_CLASSES : undefined}
      data-brand-preview="ready"
    >
      <PreviewFrame
        variant="strip"
        label={
          <span data-brand-preview-banner="">
            {tBrand.rich("preview.banner", {
              b: (chunks) => <b className="font-bold">{chunks}</b>,
            })}
          </span>
        }
      >
        <div>{back}</div>
        {offline}
        <BrandPageContent
          view={view}
          logo={
            state.logo === null
              ? undefined
              : `data:${state.logo.contentType};base64,${state.logo.data}`
          }
        />
      </PreviewFrame>
    </PageFrame>
  );
}
