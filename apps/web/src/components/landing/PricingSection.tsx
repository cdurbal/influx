import { getTranslations } from "next-intl/server";
import { mutedTitleTags } from "@/components/ui/rich-text";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { LANDING_SECTION_ANCHORS } from "./landing-sections";

/*
 * Section 7 (Concept 2 — Studio): balanced 12-column black metal-card with subtle sheen layer
 * hookable by ScrollTrigger (C5-1). No rate, amount or arithmetic (D48, CLAUDE.md §3 and §6).
 */
export async function PricingSection() {
  const t = await getTranslations("landing.pricing");

  return (
    <section
      id={LANDING_SECTION_ANCHORS.pricing}
      aria-labelledby="pricing-title"
      data-studio-section="pricing"
      className="border-b-(length:--border-width-thin) border-border-subtle bg-surface-page"
    >
      <div className="mx-auto flex max-w-(--container-max) flex-col gap-section-header px-page-gutter py-section-block">
        <SectionHeader
          titleId="pricing-title"
          overline={t("overline")}
          title={t.rich("title", mutedTitleTags)}
          alignStart
        />

        <div
          data-studio-item="pricing-card"
          className="relative overflow-hidden rounded-xl border-(length:--border-width-thin) border-border-default bg-metal-card p-inset-card shadow-metal-card lg:p-8"
        >
          <div
            aria-hidden="true"
            data-studio-sheen=""
            className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -translate-x-full bg-linear-to-r from-transparent via-brand-subtle-bg to-transparent"
          />

          <div className="relative grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
            <p className="text-heading-3 font-semibold leading-snug text-text-primary lg:col-span-7">
              {t("lead")}
            </p>

            <div className="flex flex-col gap-4 border-border-default pt-5 text-md text-text-secondary max-lg:border-t-(length:--border-width-thin) lg:col-span-5 lg:border-l-(length:--border-width-thin) lg:pt-0 lg:pl-7">
              <p>{t("audience.advertiser")}</p>
              <p>{t("audience.creator")}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
