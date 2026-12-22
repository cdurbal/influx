"use client";

// The block « Candidater » of the creator's record of a campaign (docs/mvp/09 RG8, RG80; 11 RG46, RG63, RG65; 17 §5.6,
// C6; D45, D48, D78; jalons/l4b line 06; maquette mise-en-relation.js, validated in F), drawn by CampaignReadBody under
// the notice of validation: the button to the application page and the counter of the active applications, or the
// button unavailable with every condition not met, its message and its gesture; a campaign paused or closed read by its
// applicant says so, and draws no button (RG8). No amount, no rate (D48, D78). The conditions are the base's.
import { useId } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { OpenCampaignRecordResponse } from "@influx/contracts/open-campaigns";
import { Button } from "@/components/member/ui/Button";
import { Notice } from "@/components/member/ui/Notice";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { memberPageHref } from "@/lib/member-paths";
import { applyAccessOf, campaignFormatsOf } from "./application-view";
import { ApplyBlockers } from "./ApplyBlockers";
import {
  ACTION_BLOCK_CLASSES,
  ACTION_NOTE_CLASSES,
} from "./introductions-classes";
import { useApplicationWords } from "./use-application-words";
import { useApplyEligibility } from "./use-apply-eligibility";

export function ApplyBlock({
  campaignId,
  record,
  onSignedOut,
}: {
  campaignId: string;
  record: OpenCampaignRecordResponse;
  onSignedOut: () => void;
}) {
  const t = useTranslations("introductions.application");
  const locale = useLocale() as AppLocale;
  const words = useApplicationWords();
  const whyId = useId();
  const { eligibility, reload } = useApplyEligibility(campaignId, {
    enabled: record.applicationsClosed !== true,
    onSignedOut,
  });
  const access = applyAccessOf(record, eligibility);

  switch (access.kind) {
    case "paused":
    case "closed":
      return (
        <Notice tone="info" announce={false}>
          <span data-apply-state={access.kind}>{t(access.kind)}</span>
        </Notice>
      );
    case "loading":
      return <Skeleton shape="line" count={1} label={t("loading")} />;
    case "failed":
      return (
        <Notice
          tone="warning"
          action={
            <Button variant="secondary" size="sm" onClick={reload}>
              {t("retry")}
            </Button>
          }
        >
          <span data-apply-state="failed">{t("failed")}</span>
        </Notice>
      );
    default:
  }

  const counter =
    access.counter === null ? null : (
      <p className={ACTION_NOTE_CLASSES} data-apply-counter="">
        {t("counter", { used: access.counter.used, cap: access.counter.cap })}
      </p>
    );
  return (
    <div className={ACTION_BLOCK_CLASSES} data-apply-state={access.kind}>
      {access.kind === "open" ? (
        <Link
          href={memberPageHref("creatorApplication", locale, campaignId)}
          className={`${buttonClasses("primary")} self-start`}
          data-apply-button=""
        >
          {t("apply")}
        </Link>
      ) : (
        <>
          <Button
            disabledReason={whyId}
            className="self-start"
            data-apply-button=""
          >
            {t("apply")}
          </Button>
          <ApplyBlockers
            id={whyId}
            blockers={access.blockers}
            campaignFormats={campaignFormatsOf(record.campaign.deliverables)}
            words={words}
          />
        </>
      )}
      {counter}
    </div>
  );
}
