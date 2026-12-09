"use client";

// The photos of a campaign in the gallery C34 (docs/mvp/09 RG45, RG102; D99; jalons/rug, fix-12, fix-14): the same
// gallery on the creator's record, on the brand's preview and on the brand's own record, each photo named by its place
// in the count. Without a photo, nothing is drawn (RG84: a campaign without an image is a campaign). The pictures are
// `data:` sources, read by the screen through the route of its reader (use-campaign-photo-sources.ts); nothing is
// decided here.
import { useTranslations } from "next-intl";
import { MediaGallery } from "@/components/member/ui/MediaGallery";
import type { PassThroughProps } from "@/components/member/ui/pass-through";

export function CampaignPhotoGallery({
  photos,
  ...rest
}: {
  /** The pictures of the photos of the campaign, in their places; none, no gallery. */
  photos: readonly string[];
} & PassThroughProps) {
  const t = useTranslations("campaign");
  if (photos.length === 0) {
    return null;
  }
  return (
    <MediaGallery
      {...rest}
      items={photos.map((src, index) => ({
        src,
        alt: t("record.gallery.photo", {
          position: index + 1,
          total: photos.length,
        }),
      }))}
      title={t("record.gallery.label")}
      allLabel={t("record.gallery.all", { count: photos.length })}
      closeLabel={t("record.gallery.close")}
      // never drawn: the gallery is not mounted without a photo
      emptyLabel=""
    />
  );
}
