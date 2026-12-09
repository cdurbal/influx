import { getTranslations } from "next-intl/server";
import { AudienceDoors } from "@/components/ui/AudienceDoors";
import { CheckIcon } from "@/components/ui/icons";
import { mutedTitleTags } from "@/components/ui/rich-text";
import { HeroMobileStrip } from "./hero/HeroMobileStrip";
import { HeroSpatialStage } from "./hero/HeroSpatialStage";

/**
 * Section 1 (THE CONNECTION — Spatial Constellation SSR Core):
 * Centered monumental headline, dual audience doors and reassurance render immediately in SSR
 * with full contrast. On screens under lg, HeroMobileStrip displays a static 3-photo strip;
 * desktop spatial layers (3D orbiting planes, Canvas 2D constellation, WebGL fluid atmosphere)
 * mount progressively in subsequent commits (C2-2 → C3-3).
 */
export async function HeroSection() {
  const t = await getTranslations("landing.hero");
  const tImages = await getTranslations("landing.images");

  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate flex min-h-screen flex-col justify-center overflow-hidden border-b-(length:--border-width-thin) border-border-subtle bg-surface-page"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden overflow-hidden lg:block"
      >
        <div className="absolute top-(--inset-hero-halo-top) left-(--inset-hero-halo-left) z-(--z-behind) h-(--size-hero-halo-height) w-(--size-hero-halo-width) rotate-hero-halo bg-overlay-hero-halo blur-hero-halo" />
      </div>

      <HeroSpatialStage />

      <div className="relative z-(--z-raised) mx-auto flex w-full max-w-(--container-narrow) flex-col items-start gap-4 px-page-gutter py-section-block text-left lg:items-center lg:text-center">
        <p
          aria-hidden="true"
          className="inline-flex items-center gap-2 rounded-pill border-(length:--border-width-thin) border-border-selected bg-surface-raised px-inset-button-x py-2 text-sm font-semibold text-text-primary shadow-md"
        >
          <span className="size-2 shrink-0 rounded-round bg-brand-primary" />
          {t("visualChip")}
        </p>

        <p className="text-sm font-semibold uppercase leading-snug tracking-overline text-text-brand">
          {t("overline")}
        </p>

        <h1
          id="hero-title"
          className="max-w-(--measure-heading) text-display font-extrabold tracking-display text-text-primary"
        >
          {t.rich("title", mutedTitleTags)}
        </h1>

        <p className="max-w-(--measure-text) text-lead text-text-secondary">
          {t("lead")}
        </p>

        <AudienceDoors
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
