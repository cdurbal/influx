"use client";

// « Profil envoyé » (E10.5; docs/mvp/06 RG7; 17 §4.2; jalons/ruf, commit 09, modele-po.md E10-Q20, E10-Q22,
// modele-ux.md §3), shown once, right after the submission: the state as a badge with the time of the sending, the
// success, what happens next in three numbered steps, and the way to prepare a campaign meanwhile and to the search.
// No delay is promised (D94). The page is the profile's own address: reloaded, the profile reads as E10.6. Nothing is
// decided here: the state is the API's. No amount, rate, net or price (D48, D78).
import type { BrandProfileResponse } from "@influx/contracts/brand-profile";
import { useLocale, useTranslations } from "next-intl";
import { formatTime } from "@/components/account/account-view";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { Button } from "@/components/member/ui/Button";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { Notice } from "@/components/member/ui/Notice";
import { NumberedSteps } from "@/components/member/ui/NumberedSteps";
import { PageHeader } from "@/components/member/ui/PageHeader";
import type { AppLocale } from "@/i18n/routing";
import { memberPagePath } from "@/lib/member-paths";
import { BrandStateBadge } from "./BrandStateNotices";

export function BrandSent({
  profile,
}: {
  profile: Pick<BrandProfileResponse, "status" | "submittedAt">;
}) {
  const t = useTranslations("brandProfile");
  const locale = useLocale() as AppLocale;
  const sentAt = formatTime(
    profile.submittedAt ?? new Date().toISOString(),
    locale,
  );
  return (
    <div
      data-profile-page=""
      data-sent=""
      className="flex w-full max-w-(--container-narrow) flex-col gap-5"
    >
      <PageHeader
        title={t("page.title")}
        titleSize="section"
        meta={
          <div className="flex flex-wrap items-center gap-2">
            <BrandStateBadge status={profile.status} />
            <span className="text-sm text-text-secondary">
              {t("sent.at", { time: sentAt })}
            </span>
          </div>
        }
      />
      <Notice tone="success" announce={false} data-sent-notice="">
        {t("sent.notice")}
      </Notice>
      <section className="flex flex-col gap-3">
        <h2 className={CARD_TITLE}>{t("sent.next.title")}</h2>
        <NumberedSteps
          items={[
            { label: t("sent.next.review") },
            { label: t("sent.next.published") },
            { label: t("sent.next.badge") },
          ]}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            href={memberPagePath("advertiserCampaigns", locale)}
          >
            {t("sent.prepareCampaign")}
          </Button>
          <ActionLink
            variant="go"
            href={memberPagePath("advertiserCreators", locale)}
            dense
          >
            {t("sent.searchCreators")}
          </ActionLink>
        </div>
      </section>
    </div>
  );
}
