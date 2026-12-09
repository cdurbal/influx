import { getLocale, getTranslations } from "next-intl/server";
import { LinkButton } from "@/components/ui/LinkButton";
import { ResponsiveImage } from "@/components/ui/ResponsiveImage";
import { mutedTitleTags } from "@/components/ui/rich-text";
import { SectionHeader } from "@/components/ui/SectionHeader";
import {
  connectionPhoto,
  type ConnectionPhotoId,
} from "@/content/hero-connection-images";
import { memberPageHref } from "@/lib/member-paths";
import { LANDING_SECTION_ANCHORS } from "./landing-sections";

const CREATOR_MOSAIC_PHOTOS: readonly ConnectionPhotoId[] = [
  "creatorPortraitAlt",
  "creatorSport",
  "creatorTravel",
] as const;

/**
 * Section 4 (Concept 2 — Studio): framed creator-network banner combining the invitation copy,
 * creator signup door and a 3-portrait editorial mosaic (img-conn-08, img-conn-04, img-conn-07).
 */
export async function CreatorNetworkSection() {
  const t = await getTranslations("landing");
  const locale = await getLocale();

  return (
    <section
      id={LANDING_SECTION_ANCHORS.creators}
      aria-labelledby="creator-network-title"
      data-studio-section="creator-network"
      className="border-b-(length:--border-width-thin) border-border-subtle bg-surface-muted"
    >
      <div className="mx-auto max-w-(--container-max) px-page-gutter py-section-block">
        <div
          data-studio-banner="creator-network"
          className="grid grid-cols-1 items-center gap-6 rounded-xl border-(length:--border-width-thin) border-border-default bg-linear-to-br from-surface-card to-brand-subtle-bg p-5 shadow-lg sm:p-6 lg:grid-cols-12 lg:gap-7 lg:p-8"
        >
          <div className="flex flex-col gap-6 lg:col-span-6">
            <SectionHeader
              titleId="creator-network-title"
              overline={t("creatorNetwork.overline")}
              title={t.rich("creatorNetwork.title", mutedTitleTags)}
              lead={t("creatorNetwork.lead")}
              alignStart
            />
            <div>
              <LinkButton
                href={memberPageHref("signupCreator", locale)}
                variant="secondary"
                className="w-full sm:w-auto"
              >
                {t("common.cta.creator")}
              </LinkButton>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="grid grid-cols-3 gap-3 sm:gap-4 lg:col-span-6"
          >
            {CREATOR_MOSAIC_PHOTOS.map((photoId) => (
              <div
                key={photoId}
                data-studio-tile=""
                className="group overflow-hidden rounded-lg border-(length:--border-width-thin) border-border-default bg-surface-raised shadow-md"
              >
                <ResponsiveImage
                  image={connectionPhoto(photoId)}
                  sizes="thirdDesktop"
                  className="aspect-3/4 w-full motion-safe:transition-transform motion-safe:duration-(--duration-slow) motion-safe:group-hover:scale-105"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
