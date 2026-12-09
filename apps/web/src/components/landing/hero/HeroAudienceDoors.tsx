import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@/components/ui/class-names";
import { LinkButton } from "@/components/ui/LinkButton";
import { memberPageHref } from "@/lib/member-paths";

type HeroAudienceDoorsProps = {
  idPrefix: string;
  className?: string;
};

/**
 * Local Hero variant of the dual audience doors so shared AudienceDoors.tsx stays untouched.
 * Renders centered uppercase micro-labels above the primary advertiser and secondary creator CTAs
 * on desktop, preserving exact localized labels, aria-describedby wiring and signup destinations.
 */
export async function HeroAudienceDoors({
  idPrefix,
  className,
}: HeroAudienceDoorsProps) {
  const t = await getTranslations("landing.common");
  const locale = await getLocale();
  const advertiserLineId = `${idPrefix}-advertiser-audience`;
  const creatorLineId = `${idPrefix}-creator-audience`;

  return (
    <div
      className={cn(
        "flex flex-col gap-stack-sm sm:flex-row sm:flex-wrap sm:gap-4",
        className,
      )}
    >
      <div className="flex w-full flex-col items-start gap-2 sm:w-auto lg:items-center">
        <p
          id={advertiserLineId}
          className="text-xs font-semibold uppercase tracking-overline text-text-tertiary"
        >
          {t("doors.advertiserAudience")}
        </p>
        <LinkButton
          href={memberPageHref("signupAdvertiser", locale)}
          variant="primary"
          aria-describedby={advertiserLineId}
          className="w-full sm:w-auto"
        >
          {t("cta.advertiser")}
        </LinkButton>
      </div>
      <div className="flex w-full flex-col items-start gap-2 sm:w-auto lg:items-center">
        <p
          id={creatorLineId}
          className="text-xs font-semibold uppercase tracking-overline text-text-tertiary"
        >
          {t("doors.creatorAudience")}
        </p>
        <LinkButton
          href={memberPageHref("signupCreator", locale)}
          variant="secondary"
          aria-describedby={creatorLineId}
          className="w-full sm:w-auto"
        >
          {t("cta.creator")}
        </LinkButton>
      </div>
    </div>
  );
}
