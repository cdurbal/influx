import { getTranslations } from "next-intl/server";
import { ResponsiveImage } from "@/components/ui/ResponsiveImage";
import { mutedTitleTags } from "@/components/ui/rich-text";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { landingPhoto } from "@/content/landing-images";
import { LANDING_SECTION_ANCHORS } from "./landing-sections";
import { StudioAccordion, type StudioAccordionItem } from "./StudioAccordion";

// Brokered MVP path (D45, D46, A1): contract and payment happen outside the platform.
const STEP_IDS = [
  "brief",
  "introduction",
  "acceptance",
  "conversation",
  "contract",
  "delivery",
] as const;

/**
 * Section 3 (Concept 2 — Studio): the six-step brokered workflow presented in Studio boxed
 * accordion cards beside a sticky framed editorial photograph. First step opens on load.
 */
export async function MethodSection() {
  const t = await getTranslations("landing.method");
  const items: StudioAccordionItem[] = STEP_IDS.map((id) => ({
    id,
    title: t(`steps.${id}.title`),
    content: <p>{t(`steps.${id}.body`)}</p>,
  }));

  return (
    <section
      id={LANDING_SECTION_ANCHORS.method}
      aria-labelledby="method-title"
      data-studio-section="method"
      className="border-b-(length:--border-width-thin) border-border-subtle bg-surface-page"
    >
      <div className="mx-auto flex max-w-(--container-max) flex-col gap-section-header px-page-gutter py-section-block">
        <SectionHeader
          titleId="method-title"
          overline={t("overline")}
          title={t.rich("title", mutedTitleTags)}
          lead={t("lead")}
          alignStart
        />

        <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-7">
            <StudioAccordion
              idPrefix="method"
              items={items}
              defaultOpenIds={["brief"]}
              numbered
            />
          </div>

          <div className="lg:col-span-5 lg:sticky lg:top-(--sticky-top-offset)">
            <div
              data-studio-media="method"
              className="group overflow-hidden rounded-xl border-(length:--border-width-thin) border-border-default bg-surface-card shadow-lg"
            >
              <ResponsiveImage
                image={landingPhoto("method01")}
                sizes="sideDecoration"
                className="aspect-16/9 w-full motion-safe:transition-transform motion-safe:duration-(--duration-slow) motion-safe:group-hover:scale-105 lg:aspect-4/5"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
