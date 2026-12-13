"use client";

// « Ce que voit un créateur » of a brand (E10.4-S06, E10.6-S01; docs/mvp/22-refonte-ux-ui E05b.1; 06 RG73, RG74; D46,
// D48, D78; jalons/ruf, commit 09, modele-archi.md §7, modele-secu.md §4; jalons/ruh R4e, the mockup proto-marque.html,
// state `createur`, is the truth): the page of the brand as the platform serves it to a creator, drawn by the body of
// that page itself (BrandPageContent), under the band C66 that says it is a preview and the way back to « Mon profil de
// marque ». It reads `GET /v1/me/brand-profile/creator-view` and the list of its own campaigns (the published ones are
// listed), nothing else; no fact is compared, there is no creator to compare with (F-R4d-3). It draws the answer and
// adds nothing (no website, no contact person, no first name: none is in it, RU-23, D46). The logo is the one in force.
// Since jalons/ruh R7b (recette 7, founder 2026-12-13), what waits for the review is the brand's to see, marked as the
// creator's waiting visuals are (R7a: « En modération », the clock, an existing sentence in a tip): a profile sent and
// not yet validated is drawn from its own public fields and its own logo, one mark in the line of the badge; a new logo
// of a published profile beside it, marked. Since R7c (founder 2026-12-13), the texts of a published profile waiting
// for the review are drawn with the value proposed, each marked in its place, the sentence of the rule in the tip of the
// first mark alone; a removal waiting draws the field absent, one mark in the line of the badge naming the fields; a
// logo whose removal waits gives way to the initials, marked. A profile neither published nor waiting (a draft,
// refused, suspended) says that no creator sees it. No address is served, so none is drawn as a link (RUBS-5). The page of a brand: any other
// role finds no such page. No amount, rate, net or price.
import type { BrandLogo } from "@influx/contracts/brand-profile";
import { notFound } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, type ReactNode } from "react";
import {
  BACK_ICON_CLASSES,
  BACK_LINK_CLASSES,
} from "@/components/account/account-classes";
import { useOnline } from "@/components/auth/use-online";
import {
  BrandPageContent,
  type BrandPageMarks,
} from "@/components/campaign/BrandPageContent";
import {
  brandBodyOf,
  brandPreviewCampaignsOf,
  type BrandPageContentView,
} from "@/components/campaign/brand-page-view";
import { brandPageLabelsOf } from "@/components/campaign/campaign-preview-labels";
import { useMember } from "@/components/member/member-context";
import { Button } from "@/components/member/ui/Button";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { InfoTip } from "@/components/member/ui/InfoTip";
import { LogoPlate } from "@/components/member/ui/LogoPlate";
import { Notice } from "@/components/member/ui/Notice";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { PreviewFrame } from "@/components/member/ui/PreviewFrame";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { ChevronLeftIcon, ClockIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { memberPageHref } from "@/lib/member-paths";
import {
  pendingFieldLabelKeyOf,
  type BrandPagePendingField,
} from "./brand-review-view";
import { useBrandPreview } from "./use-brand-preview";

// From 768 px the bar stays to 1 023 px: the reserve under the content follows it (RUI-B §5).
const READING_BAR_RESERVE_CLASSES = "max-lg:pb-(--size-mobile-space-reading)";

/** A new logo waiting for the review and its mark, side by side in the line of the badge (R7b). */
const PENDING_LOGO_CLASSES = "inline-flex items-center gap-2";

function logoSource(logo: BrandLogo): string {
  return `data:${logo.contentType};base64,${logo.data}`;
}

/**
 * The mark of what waits for the review (R7b): the words and the clock of the creator's waiting visuals (R7a,
 * `portfolio.state.pending`), never the colour alone, its existing sentence in a tip. Without `tip`, the mark alone: a
 * sentence already given by an earlier mark of the page is not repeated (R7c).
 */
function PendingMark({ tip, target }: { tip?: string; target: string }) {
  const tCreator = useTranslations("creatorProfile");
  const badge = (
    <StatusBadge tone="neutral" icon={ClockIcon}>
      {tCreator("portfolio.state.pending")}
    </StatusBadge>
  );
  return tip === undefined ? (
    <span data-brand-preview-pending={target}>{badge}</span>
  ) : (
    <InfoTip tip={[tip]} data-brand-preview-pending={target}>
      {badge}
    </InfoTip>
  );
}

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
    // Nothing is served to a creator before the publication (06 RG73), and nothing waits: the preview says so.
    return (
      <PageFrame variant="wide" gap="reading" data-brand-preview="empty">
        {header}
        {offline}
        <EmptyState kind="empty" title={tBrand("preview.empty")} />
      </PageFrame>
    );
  }

  const hasBar = view.count > 0;
  let pending: ReactNode = undefined;
  if (state.inReview) {
    pending = <PendingMark tip={tBrand("status.pending")} target="profile" />;
  } else if (
    state.pendingLogo !== null ||
    state.logoRemoved ||
    state.removed.length > 0
  ) {
    pending = (
      <>
        {state.pendingLogo === null ? null : (
          <span className={PENDING_LOGO_CLASSES}>
            <LogoPlate
              src={logoSource(state.pendingLogo)}
              name={tBrand("logo.pendingAlt")}
              size={40}
              shape="plate"
            />
            <PendingMark tip={tBrand("logo.review.set")} target="logo" />
          </span>
        )}
        {state.logoRemoved ? (
          <PendingMark tip={tBrand("logo.review.clear")} target="logo" />
        ) : null}
        {state.removed.length === 0 ? null : (
          <PendingMark
            tip={tBrand("status.pendingFields", {
              fields: labels.list(
                state.removed.map((field) =>
                  tBrand(
                    pendingFieldLabelKeyOf(field) as Parameters<
                      typeof tBrand
                    >[0],
                  ),
                ),
              ),
            })}
            target="removed"
          />
        )}
      </>
    );
  }
  // R7c: each text drawn with the value proposed is marked in its place; the rule in the tip of the first mark alone.
  const markOf = (field: BrandPagePendingField): ReactNode =>
    state.proposed.includes(field) ? (
      <PendingMark
        tip={field === state.proposed[0] ? tBrand("review.pending") : undefined}
        target={field}
      />
    ) : undefined;
  const marks: BrandPageMarks = {
    name: markOf("companyName"),
    sector: markOf("primarySector"),
    tagline: markOf("tagline"),
    presentation: markOf("presentation"),
  };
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
          logo={state.logo === null ? undefined : logoSource(state.logo)}
          pending={pending}
          marks={marks}
        />
      </PreviewFrame>
    </PageFrame>
  );
}
