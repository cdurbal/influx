"use client";

// The line of the badge « Marque vérifiée » of the review and of « Mon profil de marque » (docs/mvp/06 RG49 to RG54,
// RG59, CA26; D34, D95; jalons/ruf, commit 09, modele-po.md E10-Q20, modele-ux.md §3): a row of C06 whose link is
// stretched over it and leads to the journey, the one place where the request is asked, followed or renewed. The badge
// is dated when it stands, what it affirms and does not affirm is said before any request (`brandBlock.affirms`, D34),
// the state of the request is told in words, a profile without a domain is told BEFORE any link, and nothing of it
// promises a publication, a validation or a result: asking for the badge is never a missing field and never stops the
// sending of the profile. The state is read once by the screen (`useBrandVerification`, ruf/modele-archi.md §1); this
// file draws it. No amount, rate, net or price (D48, D78).
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/member/ui/Button";
import { FieldMessage } from "@/components/member/ui/FieldMessage";
import type { RowListItem } from "@/components/member/ui/RowList";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { MEMBER_FIELD_HELP_CLASSES } from "@/components/member/ui/field-classes";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { BadgeCheckIcon } from "@/components/ui/icons";
import { memberPagePath } from "@/lib/member-paths";
import type { AppLocale } from "@/i18n/routing";
import { BrandBadgeLine } from "./BrandBadgeLine";
import { BrandRequestState } from "./BrandRequestState";
import { brandBlockOf, brandToRequestToneOf } from "./brand-verification-view";
import type { BrandVerificationState } from "./use-brand-verification";

/** The row of the badge, as the items of C06 take it. */
export function useBrandBadgeRow({
  verification,
  hasDomain,
}: {
  /** The state of the verification, read once by the screen (`useBrandVerification`). */
  verification: BrandVerificationState;
  /** The profile holds the domain of the brand's site (06 CA26); the API refuses a request without it anyway. */
  hasDomain: boolean;
}): RowListItem {
  const t = useTranslations("verification");
  const tBrand = useTranslations("brandProfile");
  const locale = useLocale() as AppLocale;
  const row = { id: "badge", title: tBrand("badgeLine.title") };

  if (verification.phase === "unavailable") {
    return {
      ...row,
      sub: (
        <div data-section="verification" className="flex flex-col gap-2">
          <ErrorNotice>{t("line.unavailable")}</ErrorNotice>
        </div>
      ),
      action: (
        <Button variant="secondary" onClick={() => void verification.retry()}>
          {t("line.retry")}
        </Button>
      ),
    };
  }
  if (verification.data === null) {
    return {
      ...row,
      sub: (
        <p data-section="verification" className={MEMBER_FIELD_HELP_CLASSES}>
          {t("line.loading")}
        </p>
      ),
    };
  }

  const block = brandBlockOf(verification.data, hasDomain);
  const toRequestTone = brandToRequestToneOf(block);
  return {
    ...row,
    // The parcours stays open at any state of the profile, even suspended or before its publication (E10-Q20, D95).
    href:
      block.action === null
        ? undefined
        : memberPagePath("accountBrandVerification", locale),
    meta:
      toRequestTone === null ? undefined : (
        <StatusBadge tone={toRequestTone} variant="text" icon={BadgeCheckIcon}>
          {tBrand("badgeLine.toRequest")}
        </StatusBadge>
      ),
    sub: (
      <div
        data-section="verification"
        data-brand-verification=""
        className="flex flex-col gap-2"
      >
        {block.badge === null ? (
          <p>{t("brandBlock.affirms")}</p>
        ) : (
          <BrandBadgeLine badge={block.badge} />
        )}
        {block.request === null ? null : (
          <BrandRequestState state={block.request} />
        )}
        {block.needsDomain ? (
          <FieldMessage kind="warning">{t("brandBlock.noDomain")}</FieldMessage>
        ) : null}
        {block.badge === null ? (
          <p className={MEMBER_FIELD_HELP_CLASSES}>
            {t("brandBlock.optional")}
          </p>
        ) : null}
      </div>
    ),
  };
}
