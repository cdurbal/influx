import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { CheckIcon } from "@/components/ui/icons";
import { HeroAudienceDoors } from "./hero/HeroAudienceDoors";
import { HeroMobileStrip } from "./hero/HeroMobileStrip";
import { HeroSpatialStage } from "./hero/HeroSpatialStage";

const heroTitleTags = {
  muted: (chunks: ReactNode) => (
    <span className="font-medium text-text-secondary">{chunks}</span>
  ),
};

/**
 * Section 1 (THE CONNECTION — Spatial Constellation SSR Core):
 * Centered monumental headline, dual audience doors and reassurance render immediately in SSR
 * with full contrast. Sized to fill the viewport below the sticky header so all 7 orbiting planes,
 * CTAs and reassurance stay visible above the fold at 1440x900; mobile (< lg) shows HeroMobileStrip.
 */
export async function HeroSection() {
  const t = await getTranslations("landing.hero");
  const tImages = await getTranslations("landing.images");

  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate flex min-h-(--size-mobile-menu-max-height) flex-col justify-center overflow-hidden border-b-(length:--border-width-thin) border-border-subtle bg-surface-page"
    >
      <HeroSpatialStage />

      <div
        data-hero-core=""
        className="relative z-(--z-raised) mx-auto flex w-full max-w-(--container-narrow) flex-col items-start gap-4 px-page-gutter py-section-header text-left lg:items-center lg:px-9 lg:text-center xl:px-4"
      >
        <p
          aria-hidden="true"
          className="inline-flex items-center gap-2 rounded-pill border-(length:--border-width-thin) border-border-selected bg-surface-card px-inset-button-x py-2 text-xs font-semibold text-text-primary shadow-md"
        >
          <span className="size-2 shrink-0 rounded-round bg-brand-primary" />
          {t("visualChip")}
        </p>

        <p className="text-xs font-bold uppercase leading-snug tracking-overline text-text-brand">
          {t("overline")}
        </p>

        <h1
          id="hero-title"
          className="text-heading-2 font-extrabold leading-tight tracking-display text-text-primary lg:text-display lg:leading-tight"
        >
          {t.rich("title", heroTitleTags)}
        </h1>

        <p className="max-w-(--measure-text) text-lead text-text-secondary">
          {t("lead")}
        </p>

        <HeroAudienceDoors
          idPrefix="hero"
          className="mt-2 w-full sm:w-auto lg:justify-center"
        />

        <p className="flex items-center gap-2 text-sm text-text-secondary lg:justify-center">
          <CheckIcon
            aria-hidden="true"
            className="size-(--size-icon-md) shrink-0 text-text-brand"
          />
          {t("reassurance")}
        </p>

        <HeroMobileStrip primaryAlt={tImages("hero01")} />
      </div>
    </section>
  );
}
