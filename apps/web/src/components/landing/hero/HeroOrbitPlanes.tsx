"use client";

import type { RefObject } from "react";
import { cn } from "@/components/ui/class-names";
import { ResponsiveImage } from "@/components/ui/ResponsiveImage";
import { connectionPhoto } from "@/content/hero-connection-images";
import { HERO_ORBIT_PLANES } from "./hero-planes";

export type HeroOrbitPlanesProps = {
  /** Ref pointing to the 3D world wrapper (animated by GSAP in C3-1). */
  worldRef: RefObject<HTMLDivElement | null>;
  /** Map of plane id to its DOM node for Canvas 2D anchor tracking (C2-3). */
  planeRefs: RefObject<Map<string, HTMLDivElement>>;
  /** Mutable ref holding the currently hovered plane id (zero React re-renders). */
  hoveredIdRef: RefObject<string | null>;
};

/**
 * Seven curated editorial planes arranged 360 degrees around the central Hero core on desktop
 * (>= lg). Purely decorative visual context (aria-hidden): real copy and CTAs remain in the
 * central SSR core. GSAP 3D parallax (C3-1) and RGB hover filter (C3-2) layer cleanly on top.
 */
export function HeroOrbitPlanes({
  worldRef,
  planeRefs,
  hoveredIdRef,
}: HeroOrbitPlanesProps) {
  return (
    <div
      ref={worldRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
    >
      {HERO_ORBIT_PLANES.map((plane) => (
        <div
          key={plane.id}
          ref={(node) => {
            if (node) {
              planeRefs.current.set(plane.id, node);
            } else {
              planeRefs.current.delete(plane.id);
            }
          }}
          data-hero-plane={plane.id}
          data-hero-depth={plane.depthZ}
          onPointerEnter={() => {
            hoveredIdRef.current = plane.id;
          }}
          onPointerLeave={() => {
            if (hoveredIdRef.current === plane.id) {
              hoveredIdRef.current = null;
            }
          }}
          className={cn(
            "group pointer-events-auto absolute overflow-hidden rounded-lg border-(length:--border-width-thin) border-border-default bg-surface-card shadow-lg transition-colors duration-(--duration-base) hover:z-(--z-raised) hover:border-border-selected",
            plane.visibilityClass,
            plane.positionClass,
          )}
        >
          <ResponsiveImage
            image={connectionPhoto(plane.photoId)}
            sizes="heroSecondary"
            eager={plane.tier === "foreground"}
            className={cn(
              "w-full motion-safe:transition-transform motion-safe:duration-(--duration-slow) motion-safe:group-hover:scale-105",
              plane.aspectClass,
            )}
          />
        </div>
      ))}
    </div>
  );
}
