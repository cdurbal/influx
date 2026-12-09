import { getTranslations } from "next-intl/server";
import { cn } from "@/components/ui/class-names";
import { ResponsiveImage } from "@/components/ui/ResponsiveImage";
import { mutedTitleTags } from "@/components/ui/rich-text";
import { SectionHeader } from "@/components/ui/SectionHeader";
import type { UseCaseId } from "@/content/landing-content";
import { landingPhoto } from "@/content/landing-images";
import { LANDING_SECTION_ANCHORS } from "./landing-sections";

// Display order fixed by the compliance review (02 §3.12).
const USE_CASE_IDS: readonly UseCaseId[] = [
  "ugc",
  "acquisition",
  "productLaunch",
  "awareness",
];

const PHOTO_IDS: Record<UseCaseId, "use01" | "use02" | "use03" | "use04"> = {
  ugc: "use03",
  acquisition: "use04",
  productLaunch: "use01",
  awareness: "use02",
};

const BENTO_SPAN_CLASSES: Record<UseCaseId, string> = {
  ugc: "lg:col-span-7",
  acquisition: "lg:col-span-5",
  productLaunch: "lg:col-span-6",
  awareness: "lg:col-span-6",
};

/**
 * Section 5 (Concept 2 — Studio): asymmetric 12-column Bento grid (7/5 then 6/6 on lg+) presenting
 * the four advertiser goals as elevated non-focusable Studio cards with exact localized texts.
 */
export async function UseCasesSection() {
  const t = await getTranslations("landing.useCases");
  const tImages = await getTranslations("landing.images");

  return (
    <section
      id={LANDING_SECTION_ANCHORS.useCases}
      aria-labelledby="use-cases-title"
      data-studio-section="use-cases"
      className="border-b-(length:--border-width-thin) border-border-subtle bg-surface-page"
    >
      <div className="mx-auto flex max-w-(--container-max) flex-col gap-section-header px-page-gutter py-section-block">
        <SectionHeader
          titleId="use-cases-title"
          overline={t("overline")}
          title={t.rich("title", mutedTitleTags)}
          lead={t("lead")}
          alignStart
        />
        <ul className="grid grid-cols-1 gap-grid-gap lg:grid-cols-12">
          {USE_CASE_IDS.map((id) => (
            <li
              key={id}
              data-studio-item="bento-card"
              className={cn(
                "group flex flex-col overflow-hidden rounded-xl border-(length:--border-width-thin) border-border-default bg-surface-card shadow-md transition-colors duration-(--duration-base) hover:border-border-selected",
                BENTO_SPAN_CLASSES[id],
              )}
            >
              <div className="overflow-hidden">
                <ResponsiveImage
                  image={landingPhoto(PHOTO_IDS[id], tImages(PHOTO_IDS[id]))}
                  sizes="halfDesktop"
                  className="aspect-16/9 w-full motion-safe:transition-transform motion-safe:duration-(--duration-slow) motion-safe:group-hover:scale-105"
                />
              </div>
              <div className="flex flex-1 flex-col gap-stack-sm p-inset-card">
                <h3 className="text-heading-3 font-semibold text-text-primary">
                  {t(`items.${id}.title`)}
                </h3>
                <p className="text-md text-text-secondary">
                  {t(`items.${id}.body`)}
                </p>
                <p className="mt-auto pt-1 text-sm text-text-tertiary">
                  <span className="font-semibold text-text-primary">
                    {t("formatsLabel")}
                  </span>{" "}
                  {t(`items.${id}.formats`)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
