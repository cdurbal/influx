import { getLocale, getTranslations } from "next-intl/server";
import {
  ClockIcon,
  FileQuestionIcon,
  LockIcon,
  RepeatIcon,
} from "@/components/ui/icons";
import { LinkButton } from "@/components/ui/LinkButton";
import { ResponsiveImage } from "@/components/ui/ResponsiveImage";
import { mutedTitleTags } from "@/components/ui/rich-text";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { landingPhoto } from "@/content/landing-images";
import { memberPageHref } from "@/lib/member-paths";

const PAIN_POINTS = [
  { id: "search", Icon: ClockIcon },
  { id: "followUp", Icon: RepeatIcon },
  { id: "contract", Icon: FileQuestionIcon },
] as const;

/**
 * Section 2 (Concept 2 — Studio): elevated friction cards, brand-bordered confidentiality strip,
 * advertiser CTA and framed editorial photograph. All localized texts remain strictly invariant.
 */
export async function ProblemSection() {
  const t = await getTranslations("landing");
  const locale = await getLocale();

  return (
    <section
      aria-labelledby="problem-title"
      data-studio-section="problem"
      className="border-b-(length:--border-width-thin) border-border-subtle bg-surface-muted"
    >
      <div className="mx-auto grid max-w-(--container-max) grid-cols-1 items-center gap-7 px-page-gutter py-section-block lg:grid-cols-12 lg:gap-8">
        <div className="flex flex-col gap-6 lg:col-span-6">
          <SectionHeader
            titleId="problem-title"
            overline={t("problem.overline")}
            title={t.rich("problem.title", mutedTitleTags)}
            lead={t("problem.lead")}
            alignStart
          />

          <ul className="flex flex-col gap-3">
            {PAIN_POINTS.map(({ id, Icon }) => (
              <li
                key={id}
                data-studio-item="pain-card"
                className="flex items-start gap-4 rounded-lg border-(length:--border-width-thin) border-border-default bg-surface-card p-4 text-md text-text-primary shadow-sm transition-colors duration-(--duration-base) hover:border-border-strong"
              >
                <Icon
                  aria-hidden="true"
                  className="mt-1 size-(--size-icon-md) shrink-0 text-text-brand"
                />
                <span>{t(`problem.painPoints.${id}`)}</span>
              </li>
            ))}
          </ul>

          <p
            data-studio-item="privacy-note"
            className="flex items-start gap-3 rounded-r-md border-l-(length:--border-width-thick) border-border-selected bg-brand-subtle-bg px-inset-card py-4 text-md text-text-secondary"
          >
            <LockIcon
              aria-hidden="true"
              className="mt-1 size-(--size-icon-md) shrink-0 text-text-brand"
            />
            <span>{t("problem.privacyNote")}</span>
          </p>

          <div>
            <LinkButton
              href={memberPageHref("signupAdvertiser", locale)}
              variant="primary"
              className="w-full sm:w-auto"
            >
              {t("common.cta.advertiser")}
            </LinkButton>
          </div>
        </div>

        <div
          data-studio-media="problem"
          className="group overflow-hidden rounded-xl border-(length:--border-width-thin) border-border-default bg-surface-card shadow-lg lg:col-span-6"
        >
          <ResponsiveImage
            image={landingPhoto("problem01")}
            sizes="sideDecoration"
            className="aspect-4/5 w-full motion-safe:transition-transform motion-safe:duration-(--duration-slow) motion-safe:group-hover:scale-105"
          />
        </div>
      </div>
    </section>
  );
}
