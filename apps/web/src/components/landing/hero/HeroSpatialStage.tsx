"use client";

import { useEffect, useRef } from "react";
import { HeroChromaFilter } from "./HeroChromaFilter";
import { HeroConnectionCanvas } from "./HeroConnectionCanvas";
import { HeroFluidAtmosphere } from "./HeroFluidAtmosphere";
import { HeroOrbitPlanes } from "./HeroOrbitPlanes";

export type HeroPointerState = {
  /** Normalized horizontal position (-1..1). */
  nx: number;
  /** Normalized vertical position (-1..1). */
  ny: number;
  /** Client-space coordinates relative to the Hero section box. */
  x: number;
  y: number;
  /** True once the pointer has entered or moved across the Hero. */
  active: boolean;
};

/**
 * Client orchestrator for the desktop Spatial Constellation Hero stage.
 * Owns mutable pointer, hover, plane-anchor and viewport-visibility refs so downstream Canvas 2D
 * (C2-3), GSAP 3D camera (C3-1) and WebGL fluid shader (C3-3) share state with zero React
 * re-renders per frame.
 */
export function HeroSpatialStage() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const planeRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const hoveredIdRef = useRef<string | null>(null);
  const isVisibleRef = useRef<boolean>(true);
  const pointerRef = useRef<HeroPointerState>({
    nx: 0,
    ny: 0,
    x: 0,
    y: 0,
    active: false,
  });

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          isVisibleRef.current = entry.isIntersecting;
        }
      },
      { threshold: 0.02 },
    );
    observer.observe(stage);

    const handlePointerMove = (event: PointerEvent) => {
      if (!isVisibleRef.current) {
        return;
      }
      const rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) {
        return;
      }
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      pointerRef.current.x = x;
      pointerRef.current.y = y;
      pointerRef.current.nx = (x / rect.width - 0.5) * 2;
      pointerRef.current.ny = (y / rect.height - 0.5) * 2;
      pointerRef.current.active = true;
    };

    window.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });
    return () => {
      observer.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
    };
  }, []);

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 hidden overflow-hidden perspective-hero-card lg:block"
    >
      <HeroChromaFilter />
      <HeroFluidAtmosphere
        stageRef={stageRef}
        isVisibleRef={isVisibleRef}
        pointerRef={pointerRef}
      />
      <HeroConnectionCanvas
        stageRef={stageRef}
        planeRefs={planeRefs}
        hoveredIdRef={hoveredIdRef}
        isVisibleRef={isVisibleRef}
        pointerRef={pointerRef}
      />
      <HeroOrbitPlanes
        stageRef={stageRef}
        worldRef={worldRef}
        planeRefs={planeRefs}
        hoveredIdRef={hoveredIdRef}
        isVisibleRef={isVisibleRef}
      />
    </div>
  );
}
