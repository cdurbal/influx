import { getTranslations } from "next-intl/server";
import { ResponsiveImage } from "@/components/ui/ResponsiveImage";
import { mutedTitleTags } from "@/components/ui/rich-text";
import { SectionHeader } from "@/components/ui/SectionHeader";
import type { WhyInfluxItemId } from "@/content/landing-content";
import { landingPhoto, type PhotoId } from "@/content/landing-images";

const ITEM_IDS: readonly WhyInfluxItemId[] = [
  "qualifiedMatching",
  "dedicatedAgent",
  "allInInflux",
];

const PHOTO_IDS: Record<WhyInfluxItemId, PhotoId> = {
  qualifiedMatching: "why01",
  dedicatedAgent: "why02",
  allInInflux: "why03",
};

/** Section 8 (Concept 2 — Studio): three elevated editorial cards explaining INFLUXX's human value. */
export async function WhyInfluxSection() {
  const t = await getTranslations("landing.whyInflux");

  return (
    <section
      aria-labelledby="why-influx-title"
      data-studio-section="why-influx"
      className="border-b-(length:--border-width-thin) border-border-subtle bg-surface-muted"
    >
      <div className="mx-auto flex max-w-(--container-max) flex-col gap-section-header px-page-gutter py-section-block">
        <SectionHeader
          titleId="why-influx-title"
          overline={t("overline")}
          title={t.rich("title", mutedTitleTags)}
          lead={t("lead")}
          alignStart
        />
        <ul className="grid grid-cols-1 gap-grid-gap lg:grid-cols-3">
          {ITEM_IDS.map((id) => (
            <li
              key={id}
              data-studio-item="why-card"
              className="group flex flex-col overflow-hidden rounded-xl border-(length:--border-width-thin) border-border-default bg-surface-card shadow-md transition-colors duration-(--duration-base) hover:border-border-strong"
            >
              <div className="overflow-hidden">
                <ResponsiveImage
                  image={landingPhoto(PHOTO_IDS[id])}
                  sizes="thirdDesktop"
                  className="aspect-4/3 w-full motion-safe:transition-transform motion-safe:duration-(--duration-slow) motion-safe:group-hover:scale-105"
                />
              </div>
              <div className="flex flex-col gap-stack-sm p-inset-card">
                <h3 className="text-heading-3 font-semibold text-text-primary">
                  {t(`items.${id}.title`)}
                </h3>
                <p className="text-md text-text-secondary">
                  {t(`items.${id}.body`)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
