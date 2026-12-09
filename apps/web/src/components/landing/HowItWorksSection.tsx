import { getTranslations } from "next-intl/server";
import { AudienceDoors } from "@/components/ui/AudienceDoors";
import { ResponsiveImage } from "@/components/ui/ResponsiveImage";
import { mutedTitleTags } from "@/components/ui/rich-text";
import { SectionHeader } from "@/components/ui/SectionHeader";
import type { HowItWorksStepId } from "@/content/landing-content";
import { landingPhoto, type PhotoId } from "@/content/landing-images";

const STEP_IDS: readonly HowItWorksStepId[] = [
  "createAccount",
  "completeProfile",
  "receiveProposals",
];

const PHOTO_IDS: Record<HowItWorksStepId, PhotoId> = {
  createAccount: "step01",
  completeProfile: "step02",
  receiveProposals: "step03",
};

/**
 * Section 6 (Concept 2 — Studio): three framed Studio onboarding cards, one sentence per audience,
 * with the "80 %" illustration overlay and gauge hook prepared for ScrollTrigger animation (C5-1).
 */
export async function HowItWorksSection() {
  const t = await getTranslations("landing.howItWorks");

  return (
    <section
      aria-labelledby="how-it-works-title"
      data-studio-section="how-it-works"
      className="border-b-(length:--border-width-thin) border-border-subtle bg-surface-muted"
    >
      <div className="mx-auto flex max-w-(--container-max) flex-col gap-section-header px-page-gutter py-section-block">
        <SectionHeader
          titleId="how-it-works-title"
          overline={t("overline")}
          title={t.rich("title", mutedTitleTags)}
          lead={t("lead")}
          alignStart
        />
        <ol className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-grid-gap">
          {STEP_IDS.map((id, index) => (
            <li
              key={id}
              data-studio-item="step-card"
              className="group flex flex-col gap-4 rounded-xl border-(length:--border-width-thin) border-border-default bg-surface-card p-inset-card shadow-md transition-colors duration-(--duration-base) hover:border-border-strong"
            >
              <div className="relative overflow-hidden rounded-lg border-(length:--border-width-thin) border-border-subtle bg-surface-raised">
                <ResponsiveImage
                  image={landingPhoto(PHOTO_IDS[id])}
                  sizes="thirdDesktop"
                  className="aspect-4/3 w-full motion-safe:transition-transform motion-safe:duration-(--duration-slow) motion-safe:group-hover:scale-105"
                />
                {id === "completeProfile" ? (
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-3 bottom-3 flex flex-col gap-2 rounded-md border-(length:--border-width-thin) border-border-default bg-surface-page p-3 text-sm text-text-primary shadow-md"
                  >
                    <span className="font-semibold">
                      {t("completenessIllustration")}
                    </span>
                    <span className="block h-2 w-full overflow-hidden rounded-pill bg-border-default">
                      <span
                        data-studio-gauge-fill=""
                        className="block h-2 w-4/5 origin-left rounded-pill bg-action-primary-bg"
                      />
                    </span>
                  </div>
                ) : null}
              </div>
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="inline-flex size-6 shrink-0 items-center justify-center rounded-round bg-surface-inverse text-sm font-extrabold text-text-inverse tabular-nums"
                >
                  {index + 1}
                </span>
                <h3 className="text-heading-3 font-semibold text-text-primary">
                  {t(`steps.${id}.title`)}
                </h3>
              </div>
              <p className="text-md text-text-secondary">
                <span className="font-semibold text-text-primary">
                  {t("audience.advertiser")}
                </span>{" "}
                {t(`steps.${id}.advertiser`)}
              </p>
              <p className="text-md text-text-secondary">
                <span className="font-semibold text-text-primary">
                  {t("audience.creator")}
                </span>{" "}
                {t(`steps.${id}.creator`)}
              </p>
            </li>
          ))}
        </ol>
        <AudienceDoors idPrefix="how-it-works" className="justify-center" />
      </div>
    </section>
  );
}
