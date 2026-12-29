"use client";

// « Campagne envoyée » (E07.7; docs/mvp/09 RG5, RG6; 17 §4.3; jalons/rug, commit 05, modele-archi.md §1, modele-ux.md
// §3), told once, right after the sending, at the bare address of the campaign: the title as the `h1`, which takes the
// focus, the state « En cours de validation » and the time of the sending, the success in words, what happens next in
// two numbered steps, the way to the search and to « Mes campagnes ». Reloaded or left, the campaign reads as its
// record (E07-Q21). No delay is promised (D94, RU-29), nothing of the Lot 4 is promised (F0 Q7). Nothing is decided
// here: the state is the API's. No amount, rate, net or price (CLAUDE.md §2, D48, D78).
import type { CampaignResponse } from "@influx/contracts/campaign";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { formatTime } from "@/components/account/account-view";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { Notice } from "@/components/member/ui/Notice";
import { NumberedSteps } from "@/components/member/ui/NumberedSteps";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { CircleCheckIcon, HourglassIcon } from "@/components/ui/icons";
import type { AppLocale } from "@/i18n/routing";
import { CAMPAIGNS_PAGE, memberPagePath } from "@/lib/member-paths";
import { isLiveStatus } from "./campaign-regime";
import { STATUS_TONES } from "./campaign-view";

/** A civil date (YYYY-MM-DD) in words, in UTC so that no zone moves it (« 15 janvier 2027 »). */
function civilDateInWords(date: string, locale: AppLocale): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

export function CampaignSent({
  campaign,
  locale,
}: {
  campaign: Pick<
    CampaignResponse,
    | "title"
    | "status"
    | "submittedAt"
    | "applicationsCloseOn"
    | "sectorIsSensitive"
  >;
  locale: AppLocale;
}) {
  const t = useTranslations("campaign");
  const announce = useAnnouncer();
  const heading = useRef<HTMLHeadingElement>(null);
  // A revision of a campaign published or paused (09 RG7, L4K): its version stays displayed during the review.
  const revision = isLiveStatus(campaign.status);
  const text = revision ? t("sent.revision.text") : t("sent.text");
  useEffect(() => {
    heading.current?.focus();
    announce(text);
  }, [announce, text]);
  const sentAt = formatTime(
    campaign.submittedAt ?? new Date().toISOString(),
    locale,
  );
  return (
    <div
      data-sent=""
      className="flex w-full max-w-(--container-narrow) flex-col gap-5"
    >
      <PageHeader
        title={campaign.title ?? t("wizard.untitled")}
        titleRef={heading}
        meta={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              tone={STATUS_TONES[campaign.status]}
              icon={revision ? CircleCheckIcon : HourglassIcon}
            >
              {t(`status.label.${campaign.status}`)}
            </StatusBadge>
            <span className="text-sm text-text-secondary">
              {t("sent.at", { time: sentAt })}
            </span>
          </div>
        }
      />
      <Notice tone="success" announce={false} data-sent-notice="">
        {text}
      </Notice>
      {campaign.sectorIsSensitive ? (
        <Notice tone="info" announce={false}>
          {t("publish.sensitiveNotice")}
        </Notice>
      ) : null}
      <section className="flex flex-col gap-3">
        <h2 className={CARD_TITLE}>{t("sent.next.title")}</h2>
        <NumberedSteps
          items={
            revision
              ? [
                  { label: t("sent.revision.next") },
                  { label: t("sent.revision.stays") },
                ]
              : [
                  { label: t("sent.next.review") },
                  ...(campaign.applicationsCloseOn === null
                    ? []
                    : [
                        {
                          label: t("sent.next.open", {
                            date: civilDateInWords(
                              campaign.applicationsCloseOn,
                              locale,
                            ),
                          }),
                        },
                      ]),
                ]
          }
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            href={memberPagePath("advertiserCreators", locale)}
          >
            {t("sent.searchLink")}
          </Button>
          <ActionLink
            variant="go"
            href={memberPagePath(CAMPAIGNS_PAGE, locale)}
            dense
          >
            {t("sent.listLink")}
          </ActionLink>
        </div>
      </section>
    </div>
  );
}
