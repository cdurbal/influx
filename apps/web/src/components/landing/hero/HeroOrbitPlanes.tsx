"use client";

import gsap from "gsap";
import { useEffect, type RefObject } from "react";
import { cn } from "@/components/ui/class-names";
import { ResponsiveImage } from "@/components/ui/ResponsiveImage";
import { connectionPhoto } from "@/content/hero-connection-images";
import { HERO_CHROMA_FILTER_ID } from "./HeroChromaFilter";
import { HERO_ORBIT_PLANES } from "./hero-planes";

export type HeroOrbitPlanesProps = {
  /** Ref pointing to the full-bleed Hero stage container. */
  stageRef: RefObject<HTMLDivElement | null>;
  /** Ref pointing to the 3D world wrapper animated by GSAP. */
  worldRef: RefObject<HTMLDivElement | null>;
  /** Map of plane id to its DOM node for Canvas 2D anchor tracking and 3D parallax. */
  planeRefs: RefObject<Map<string, HTMLDivElement>>;
  /** Mutable ref holding the currently hovered plane id (zero React re-renders). */
  hoveredIdRef: RefObject<string | null>;
  /** Mutable viewport visibility ref driven by IntersectionObserver. */
  isVisibleRef: RefObject<boolean>;
};

const DESKTOP_MIN_WIDTH = 1024;
const STAGE_PERSPECTIVE = 1400;
const CAMERA_ROT_Y_MAX = 5.5;
const CAMERA_ROT_X_MAX = 4.5;
const PARALLAX_X_FACTOR = 0.42;
const PARALLAX_Y_FACTOR = 0.32;

/**
 * Seven curated editorial planes arranged 360 degrees around the central Hero core on desktop
 * (>= lg). Without reduced motion, GSAP orchestrates a staged entrance and damped 3D camera
 * parallax proportional to each plane's depthZ on any desktop pointer movement (mouse, trackpad,
 * or pen — including hybrid touchscreen laptops).
 */
export function HeroOrbitPlanes({
  stageRef,
  worldRef,
  planeRefs,
  hoveredIdRef,
  isVisibleRef,
}: HeroOrbitPlanesProps) {
  useEffect(() => {
    const world = worldRef.current;
    const stage = stageRef.current;
    if (!world || !stage) {
      return;
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reducedMotion || window.innerWidth < DESKTOP_MIN_WIDTH) {
      return;
    }

    const planes = HERO_ORBIT_PLANES.map((plane) => {
      const node = planeRefs.current.get(plane.id);
      return node ? { node, depthZ: plane.depthZ } : null;
    }).filter((entry): entry is { node: HTMLDivElement; depthZ: number } =>
      Boolean(entry),
    );

    if (planes.length === 0) {
      return;
    }

    let rotY: gsap.QuickToFunc | null = null;
    let rotX: gsap.QuickToFunc | null = null;
    let movers: Array<{
      depthZ: number;
      qx: gsap.QuickToFunc;
      qy: gsap.QuickToFunc;
    }> = [];

    const ctx = gsap.context(() => {
      gsap.set(stage, { perspective: STAGE_PERSPECTIVE });
      gsap.set(world, { transformStyle: "preserve-3d" });

      gsap.from(
        planes.map((entry) => entry.node),
        {
          scale: 0.88,
          duration: 0.78,
          stagger: 0.07,
          ease: "power3.out",
        },
      );

      rotY = gsap.quickTo(world, "rotationY", {
        duration: 0.9,
        ease: "power3.out",
      });
      rotX = gsap.quickTo(world, "rotationX", {
        duration: 0.9,
        ease: "power3.out",
      });

      movers = planes.map(({ node, depthZ }) => ({
        depthZ,
        qx: gsap.quickTo(node, "x", { duration: 0.8, ease: "power3.out" }),
        qy: gsap.quickTo(node, "y", { duration: 0.8, ease: "power3.out" }),
      }));
    }, stage);

    const resetCamera = () => {
      rotY?.(0);
      rotX?.(0);
      for (const mover of movers) {
        mover.qx(0);
        mover.qy(0);
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (
        event.pointerType === "touch" ||
        !isVisibleRef.current ||
        window.innerWidth < DESKTOP_MIN_WIDTH
      ) {
        return;
      }
      const rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) {
        return;
      }
      const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      rotY?.(nx * CAMERA_ROT_Y_MAX);
      rotX?.(-ny * CAMERA_ROT_X_MAX);
      for (const mover of movers) {
        mover.qx(nx * mover.depthZ * PARALLAX_X_FACTOR);
        mover.qy(ny * mover.depthZ * PARALLAX_Y_FACTOR);
      }
    };

    const handleResize = () => {
      if (window.innerWidth < DESKTOP_MIN_WIDTH) {
        resetCamera();
      }
    };

    window.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });
    window.addEventListener("resize", handleResize, { passive: true });
    document.documentElement.addEventListener("pointerleave", resetCamera, {
      passive: true,
    });

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("resize", handleResize);
      document.documentElement.removeEventListener("pointerleave", resetCamera);
      ctx.revert();
    };
  }, [stageRef, worldRef, planeRefs, isVisibleRef]);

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
          onPointerEnter={(event) => {
            hoveredIdRef.current = plane.id;
            if (
              !window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ) {
              const media = event.currentTarget.firstElementChild;
              if (media) {
                gsap.set(media, {
                  filter: `url(#${HERO_CHROMA_FILTER_ID})`,
                });
              }
            }
          }}
          onPointerLeave={(event) => {
            if (hoveredIdRef.current === plane.id) {
              hoveredIdRef.current = null;
            }
            const media = event.currentTarget.firstElementChild;
            if (media) {
              gsap.set(media, { clearProps: "filter" });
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
