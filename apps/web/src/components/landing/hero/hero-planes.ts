import type { ConnectionPhotoId } from "@/content/hero-connection-images";

export type HeroPlaneRole = "creator" | "brand";

export type HeroPlaneTier = "foreground" | "background";

export type HeroOrbitPlane = {
  readonly id: string;
  readonly photoId: ConnectionPhotoId;
  readonly role: HeroPlaneRole;
  readonly tier: HeroPlaneTier;
  /** Relative depth factor used by the 3D parallax camera (positive = foreground, negative = background). */
  readonly depthZ: number;
  /** Aspect-ratio utility class from the design system. */
  readonly aspectClass: "aspect-3/4" | "aspect-4/3" | "aspect-square";
  /** Percentage-based perimeter placement around the central optical core on desktop. */
  readonly positionClass: string;
  /** Responsive visibility class: foreground planes show from lg, background planes from xl. */
  readonly visibilityClass: string;
};

/**
 * Seven curated editorial planes arranged around the central headline (360-degree Spatial
 * Constellation). Foreground planes carry strong presence from lg; background planes add deeper
 * spatial parallax from xl without crowding narrow laptop screens.
 */
export const HERO_ORBIT_PLANES: readonly HeroOrbitPlane[] = [
  {
    id: "creator-editorial",
    photoId: "creatorEditorial",
    role: "creator",
    tier: "foreground",
    depthZ: 50,
    aspectClass: "aspect-3/4",
    positionClass: "left-[4%] top-[14%] w-[12%] opacity-90",
    visibilityClass: "hidden lg:block",
  },
  {
    id: "brand-perfume",
    photoId: "brandPerfume",
    role: "brand",
    tier: "foreground",
    depthZ: 70,
    aspectClass: "aspect-4/3",
    positionClass: "right-[5%] top-[13%] w-[15%] opacity-90",
    visibilityClass: "hidden lg:block",
  },
  {
    id: "creator-filming",
    photoId: "creatorFilming",
    role: "creator",
    tier: "foreground",
    depthZ: 40,
    aspectClass: "aspect-4/3",
    positionClass: "bottom-[10%] left-[2%] w-[15%] opacity-90",
    visibilityClass: "hidden lg:block",
  },
  {
    id: "creator-sport",
    photoId: "creatorSport",
    role: "creator",
    tier: "foreground",
    depthZ: 65,
    aspectClass: "aspect-3/4",
    positionClass: "right-[4%] bottom-[9%] w-[13%] opacity-90",
    visibilityClass: "hidden lg:block",
  },
  {
    id: "brand-skincare",
    photoId: "brandSkincare",
    role: "brand",
    tier: "background",
    depthZ: -60,
    aspectClass: "aspect-square",
    positionClass: "left-[20%] top-[8%] w-[9%] opacity-60 brightness-85",
    visibilityClass: "hidden xl:block",
  },
  {
    id: "brand-food",
    photoId: "brandFood",
    role: "brand",
    tier: "background",
    depthZ: -40,
    aspectClass: "aspect-4/3",
    positionClass: "right-[22%] bottom-[7%] w-[10%] opacity-65 brightness-85",
    visibilityClass: "hidden xl:block",
  },
  {
    id: "creator-travel",
    photoId: "creatorTravel",
    role: "creator",
    tier: "background",
    depthZ: -50,
    aspectClass: "aspect-3/4",
    positionClass: "bottom-[6%] left-[19%] w-[9%] opacity-60 brightness-85",
    visibilityClass: "hidden xl:block",
  },
] as const;

export type HeroMobileStripItem = {
  readonly id: string;
  readonly photoId: ConnectionPhotoId;
  readonly elevated: boolean;
};

/** Compact 3-photo editorial strip shown below the CTA doors on screens under lg. */
export const HERO_MOBILE_STRIP_ITEMS: readonly HeroMobileStripItem[] = [
  {
    id: "mobile-creator-editorial",
    photoId: "creatorEditorial",
    elevated: false,
  },
  { id: "mobile-brand-perfume", photoId: "brandPerfume", elevated: true },
  { id: "mobile-creator-filming", photoId: "creatorFilming", elevated: false },
] as const;
