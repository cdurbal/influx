import { getTranslations } from "next-intl/server";
import { AudienceDoors } from "@/components/ui/AudienceDoors";
import { CheckIcon } from "@/components/ui/icons";
import { ResponsiveImage } from "@/components/ui/ResponsiveImage";
import { mutedTitleTags } from "@/components/ui/rich-text";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { landingPhoto } from "@/content/landing-images";

const REASSURANCE_IDS = ["free", "progressive", "noPayment"] as const;

/**
 * Section 10 (Concept 2 — Studio): final dual audience doors, reassurance checklist and framed
 * Studio photograph leading to the real localized advertiser and creator signup pages.
 */
export async function SignupDoorsSection() {
  const t = await getTranslations("landing.signupDoors");

  return (
    <section
      aria-labelledby="signup-doors-title"
      data-studio-section="signup-doors"
      className="border-b-(length:--border-width-thin) border-border-subtle bg-surface-muted"
    >
      <div className="mx-auto grid max-w-(--container-max) grid-cols-1 items-center gap-8 px-page-gutter py-section-block lg:grid-cols-12 lg:gap-8">
        <div className="flex flex-col gap-6 lg:col-span-6">
          <SectionHeader
            titleId="signup-doors-title"
            overline={t("overline")}
            title={t.rich("title", mutedTitleTags)}
            lead={t("lead")}
            alignStart
          />
          <AudienceDoors idPrefix="signup-doors" />
          <ul className="flex flex-col gap-3">
            {REASSURANCE_IDS.map((id) => (
              <li
                key={id}
                data-studio-item="reassurance-item"
                className="flex items-start gap-2 text-md text-text-primary"
              >
                <CheckIcon
                  aria-hidden="true"
                  className="mt-1 size-(--size-icon-md) shrink-0 text-text-brand"
                />
                <span>{t(`reassurance.${id}`)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div
          data-studio-media="signup-doors"
          className="group overflow-hidden rounded-xl border-(length:--border-width-thin) border-border-default bg-surface-card shadow-lg lg:col-span-6"
        >
          <ResponsiveImage
            image={landingPhoto("form01")}
            sizes="sideDecoration"
            className="aspect-3/2 w-full motion-safe:transition-transform motion-safe:duration-(--duration-slow) motion-safe:group-hover:scale-105"
          />
        </div>
      </div>
    </section>
  );
}
