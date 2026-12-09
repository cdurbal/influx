import { cn } from "@/components/ui/class-names";
import { ResponsiveImage } from "@/components/ui/ResponsiveImage";
import { connectionPhoto } from "@/content/hero-connection-images";
import { HERO_MOBILE_STRIP_ITEMS } from "./hero-planes";

type HeroMobileStripProps = {
  /** Localized alternative text for the central focal visual. */
  primaryAlt: string;
};

/**
 * Compact 3-photo editorial strip shown below the Hero CTA doors on mobile and tablet (< lg).
 * Zero parallax, zero WebGL, and explicit 3/4 ratios so CLS stays at 0.
 */
export function HeroMobileStrip({ primaryAlt }: HeroMobileStripProps) {
  return (
    <div className="mt-6 grid w-full grid-cols-3 gap-3 lg:hidden">
      {HERO_MOBILE_STRIP_ITEMS.map((item) => (
        <div
          key={item.id}
          className={cn(
            "overflow-hidden rounded-lg border-(length:--border-width-thin) bg-surface-card shadow-md",
            item.elevated
              ? "-translate-y-2 border-border-selected"
              : "border-border-default",
          )}
        >
          <ResponsiveImage
            image={connectionPhoto(
              item.photoId,
              item.elevated ? primaryAlt : "",
            )}
            sizes="thirdDesktop"
            eager={item.elevated}
            className="aspect-3/4 w-full"
          />
        </div>
      ))}
    </div>
  );
}
