"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { HeroPointerState } from "./HeroSpatialStage";
import { readHeroThemeColors } from "./hero-theme";

type HeroConnectionCanvasProps = {
  stageRef: RefObject<HTMLDivElement | null>;
  planeRefs: RefObject<Map<string, HTMLDivElement>>;
  hoveredIdRef: RefObject<string | null>;
  isVisibleRef: RefObject<boolean>;
  pointerRef: RefObject<HeroPointerState>;
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
};

const PARTICLE_COUNT = 90;
const BASE_LINE_ALPHA = 0.24;
const FOCUS_LINE_ALPHA = 0.88;
const BASE_LINE_WIDTH = 1.1;
const FOCUS_LINE_WIDTH = 2.2;
const BASE_BEAD_RADIUS = 2.6;
const FOCUS_BEAD_RADIUS = 4.2;
const PULSE_SHADOW_BLUR = 14;
const CORE_MAX_WIDTH = 820;
const CORE_MAX_HEIGHT = 640;
const CORE_VEIL_ALPHA = 0.78;

/**
 * Full-bleed Canvas 2D generative constellation for THE CONNECTION Hero:
 * - Renders 90 softly drifting ambient particles in the live brand token color.
 * - Traces curved Bezier filaments from every visible orbiting plane to the central INFLUX hub,
 *   with luminous traveling pulses and instant highlight on hovered planes.
 * - Pauses automatically when scrolled out of view and draws a single crisp static frame under
 *   prefers-reduced-motion.
 */
export function HeroConnectionCanvas({
  stageRef,
  planeRefs,
  hoveredIdRef,
  isVisibleRef,
  pointerRef,
}: HeroConnectionCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) {
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const theme = readHeroThemeColors();

    let width = 0;
    let height = 0;
    let rafId = 0;

    const particles: Particle[] = [];

    const seedParticles = (w: number, h: number) => {
      particles.length = 0;
      for (let i = 0; i < PARTICLE_COUNT; i += 1) {
        particles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.3,
          vy: (Math.random() - 0.5) * 0.3,
          radius: Math.random() * 1.8 + 0.6,
          alpha: Math.random() * 0.5 + 0.15,
        });
      }
    };

    const resize = () => {
      const rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) {
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (particles.length === 0) {
        seedParticles(width, height);
      }
    };

    const drawFrame = (timestamp: number) => {
      if (!width || !height) {
        return;
      }
      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const brand = theme.brandCss;

      // 1. Ambient luminous particles
      ctx.fillStyle = brand;
      for (const p of particles) {
        if (!reducedMotion) {
          p.x = (p.x + p.vx + width) % width;
          p.y = (p.y + p.vy + height) % height;
        }
        ctx.globalAlpha = p.alpha * 0.55;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Curved Bezier connections from each visible orbiting plane to the central hub
      const stageRect = stage.getBoundingClientRect();
      const pointer = pointerRef.current;
      const hoveredId = hoveredIdRef.current;
      const seconds = timestamp * 0.001;

      let index = 0;
      for (const [id, planeEl] of planeRefs.current.entries()) {
        const rect = planeEl.getBoundingClientRect();
        if (!rect.width || !rect.height) {
          index += 1;
          continue;
        }
        const originX = rect.left - stageRect.left + rect.width * 0.5;
        const originY = rect.top - stageRect.top + rect.height * 0.5;
        const isFocus = hoveredId === id;

        const driftX = reducedMotion ? 0 : Math.sin(seconds + index) * 26;
        const driftY = reducedMotion ? 0 : Math.cos(seconds * 0.8 + index) * 22;
        const pullX = pointer.active ? (pointer.x - cx) * 0.06 : 0;
        const pullY = pointer.active ? (pointer.y - cy) * 0.06 : 0;

        const ctrlX = (originX + cx) * 0.5 + driftX + pullX;
        const ctrlY = (originY + cy) * 0.5 + driftY + pullY;

        ctx.strokeStyle = brand;
        ctx.globalAlpha = isFocus ? FOCUS_LINE_ALPHA : BASE_LINE_ALPHA;
        ctx.lineWidth = isFocus ? FOCUS_LINE_WIDTH : BASE_LINE_WIDTH;
        ctx.beginPath();
        ctx.moveTo(originX, originY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, cx, cy);
        ctx.stroke();

        // Traveling energy impulse along the Bezier curve
        if (!reducedMotion) {
          const u = (seconds * 0.32 + index * 0.17) % 1;
          const inv = 1 - u;
          const bx = inv * inv * originX + 2 * inv * u * ctrlX + u * u * cx;
          const by = inv * inv * originY + 2 * inv * u * ctrlY + u * u * cy;

          // 3. Soft translucent obsidian backdrop behind the central headline core (.center-core)
          const coreWidth = Math.min(width * 0.56, CORE_MAX_WIDTH);
          const coreHeight = Math.min(height * 0.72, CORE_MAX_HEIGHT);
          const coreRadius = Math.max(coreWidth, coreHeight) * 0.56;
          const coreVeil = ctx.createRadialGradient(
            cx,
            cy,
            0,
            cx,
            cy,
            coreRadius,
          );
          coreVeil.addColorStop(0, theme.surfacePageCss);
          coreVeil.addColorStop(0.55, theme.surfacePageCss);
          coreVeil.addColorStop(1, "transparent");
          ctx.globalAlpha = CORE_VEIL_ALPHA;
          ctx.fillStyle = coreVeil;
          ctx.fillRect(
            cx - coreWidth * 0.5,
            cy - coreHeight * 0.5,
            coreWidth,
            coreHeight,
          );

          ctx.globalAlpha = 1;
          ctx.fillStyle = brand;
          ctx.shadowColor = brand;
          ctx.shadowBlur = PULSE_SHADOW_BLUR;
          ctx.beginPath();
          ctx.arc(
            bx,
            by,
            isFocus ? FOCUS_BEAD_RADIUS : BASE_BEAD_RADIUS,
            0,
            Math.PI * 2,
          );
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        index += 1;
      }

      // 3. Soft translucent obsidian backdrop behind the central headline core (.center-core)
      const coreWidth = Math.min(width * 0.58, CORE_MAX_WIDTH);
      const coreHeight = Math.min(height * 0.8, CORE_MAX_HEIGHT);
      const coreRadius = Math.max(coreWidth, coreHeight) * 0.52;
      const coreVeil = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreRadius);
      coreVeil.addColorStop(0, theme.surfacePageCss);
      coreVeil.addColorStop(0.42, theme.surfacePageCss);
      coreVeil.addColorStop(1, "transparent");
      ctx.globalAlpha = CORE_VEIL_ALPHA;
      ctx.fillStyle = coreVeil;
      ctx.fillRect(
        cx - coreWidth * 0.5,
        cy - coreHeight * 0.5,
        coreWidth,
        coreHeight,
      );

      ctx.globalAlpha = 1;
    };

    resize();

    const resizeObserver = new ResizeObserver(() => {
      resize();
      if (reducedMotion) {
        drawFrame(0);
      }
    });
    resizeObserver.observe(stage);

    if (reducedMotion) {
      drawFrame(0);
    } else {
      const tick = (now: number) => {
        if (isVisibleRef.current) {
          drawFrame(now);
        }
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      resizeObserver.disconnect();
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [stageRef, planeRefs, hoveredIdRef, isVisibleRef, pointerRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full"
    />
  );
}
