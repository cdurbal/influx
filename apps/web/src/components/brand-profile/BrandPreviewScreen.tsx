"use client";

// « Ce que voit un créateur » of a brand (E10.4-S06, E10.6-S01; docs/mvp/22-refonte-ux-ui E05b.1; 06 RG73, RG74; D46,
// D48, D78; jalons/ruf, commit 09, modele-archi.md §7, modele-secu.md §4): the page of the brand as the platform serves
// it to a creator, without a campaign, read from `GET /v1/me/brand-profile/creator-view` and nothing else: the head,
// the glance without campaigns, the presentation, what it looks for and how it works. It draws the answer and adds
// nothing (no website, no contact person, no first name: none is in it, RU-23, D46); `brand: null` while the profile
// is not published says so. The logo is the one in force. No address is served, so none is drawn as a link (RUBS-5).
// The page of a brand: any other role finds no such page. No amount, rate, net or price.
import { notFound } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import {
  BACK_ICON_CLASSES,
  BACK_LINK_CLASSES,
} from "@/components/account/account-classes";
import { useOnline } from "@/components/auth/use-online";
import {
  brandBodyOf,
  type BrandPageLabels,
} from "@/components/campaign/brand-page-view";
import { BRAND_PAGE_GLANCE_CLASSES } from "@/components/campaign/campaign-classes";
import { previewLabelsOf } from "@/components/campaign/campaign-preview-labels";
import {
  HiddenTitleSection,
  Presentation,
  lookingLabel,
  workLabel,
} from "@/components/campaign/BrandPageScreen";
import { useMember } from "@/components/member/member-context";
import { BrandHero } from "@/components/member/ui/BrandHero";
import { Button } from "@/components/member/ui/Button";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { ChipList } from "@/components/member/ui/ChipList";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { KeyFigures } from "@/components/member/ui/KeyFigures";
import { Notice } from "@/components/member/ui/Notice";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { PropertyList } from "@/components/member/ui/PropertyList";
import { Section } from "@/components/member/ui/Section";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { VerifiedBadge } from "@/components/member/ui/VerifiedBadge";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { Link } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { memberPageHref } from "@/lib/member-paths";
import { useBrandPreview } from "./use-brand-preview";

const SECONDARY_CLASSES = "text-sm text-text-secondary";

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
  const labels = useMemo<BrandPageLabels>(() => {
    const list = new Intl.ListFormat(locale, { type: "conjunction" });
    return {
      ...previewLabelsOf(t, tBrand, locale),
      list: (items) => list.format(items),
    };
  }, [t, tBrand, locale]);
  const body = useMemo(
    () => (state.brand === null ? null : brandBodyOf(state.brand, labels)),
    [state.brand, labels],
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
  if (body === null) {
    // Nothing is served to a creator before the publication (06 RG73): the preview says so.
    return (
      <PageFrame variant="wide" gap="reading" data-brand-preview="empty">
        {header}
        {offline}
        <EmptyState kind="empty" title={tBrand("preview.empty")} />
      </PageFrame>
    );
  }

  const glance = [
    ...(body.badge === null
      ? []
      : [
          {
            label: t("brandPage.glance.badgeTerm"),
            value: body.badge,
            verified: true,
          },
        ]),
    ...(body.companySize === null
      ? []
      : [{ label: t("brandPage.glance.size"), value: body.companySize }]),
  ];

  return (
    <PageFrame variant="wide" gap="reading" data-brand-preview="ready">
      {header}
      {offline}
      <BrandHero
        name={body.name}
        logo={
          state.logo === null
            ? undefined
            : `data:${state.logo.contentType};base64,${state.logo.data}`
        }
        badge={
          body.badge === null ? undefined : <VerifiedBadge text={body.badge} />
        }
        meta={body.meta}
      />
      <div className="flex max-w-(--container-narrow) flex-col">
        {glance.length === 0 ? null : (
          <HiddenTitleSection
            title={t("brandPage.glance.title")}
            divider={false}
            data="glance"
          >
            <div className={BRAND_PAGE_GLANCE_CLASSES}>
              <KeyFigures variant="figures" items={glance} />
            </div>
          </HiddenTitleSection>
        )}
        {body.presentation === null ? null : (
          <Presentation text={body.presentation} />
        )}
        {body.looking.length === 0 ? null : (
          <Section
            variant="reading"
            title={t("brandPage.looking.title")}
            data-brand-page-looking=""
          >
            <div className="grid gap-5 form:grid-cols-2">
              {body.looking.map(({ group, items }) => (
                <div key={group} className="flex flex-col gap-2">
                  <h3 className={CARD_TITLE}>
                    {lookingLabel(t, tBrand, group)}
                  </h3>
                  <ChipList
                    items={items}
                    label={lookingLabel(t, tBrand, group)}
                    data-looking={group}
                  />
                </div>
              ))}
            </div>
          </Section>
        )}
        <Section
          variant="reading"
          title={t("brandPage.work.title")}
          data-brand-page-work=""
        >
          {body.work.length === 0 ? null : (
            <PropertyList
              size="md"
              labelWidth="reading"
              className="max-sm:grid-cols-1"
              items={body.work.map(({ line, value }) => ({
                label: workLabel(t, tBrand, line),
                value: <span data-work={line}>{value}</span>,
              }))}
            />
          )}
          <p className={SECONDARY_CLASSES}>{t("brandPage.work.terms")}</p>
        </Section>
      </div>
    </PageFrame>
  );
}
