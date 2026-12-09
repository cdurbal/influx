"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { HeroPointerState } from "./HeroSpatialStage";
import { readHeroThemeColors } from "./hero-theme";

type HeroFluidAtmosphereProps = {
  stageRef: RefObject<HTMLDivElement | null>;
  isVisibleRef: RefObject<boolean>;
  pointerRef: RefObject<HeroPointerState>;
};

const DESKTOP_MIN_WIDTH = 1024;
const RESOLUTION_SCALE = 0.65;
const POINTER_SMOOTHING = 0.07;

const VERTEX_SHADER_SOURCE = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = a_pos * 0.5 + 0.5;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER_SOURCE = `
  precision mediump float;
  varying vec2 v_uv;
  uniform float u_time;
  uniform vec2 u_pointer;
  uniform float u_aspect;
  uniform vec3 u_base;
  uniform vec3 u_deep;
  uniform vec3 u_brand;

  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise2d(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      value += amp * noise2d(p);
      p *= 2.04;
      amp *= 0.5;
    }
    return value;
  }

  void main() {
    vec2 q = vec2(
      fbm(v_uv * 2.2 + vec2(u_time * 0.06, -u_time * 0.04)),
      fbm(v_uv * 2.2 + vec2(4.1, 1.7) - u_time * 0.05)
    );
    float field = fbm(v_uv * 2.4 + 2.0 * q + (u_pointer - 0.5) * 0.3);
    vec2 delta = (v_uv - u_pointer) * vec2(u_aspect, 1.0);
    float glow = exp(-dot(delta, delta) / 0.18);

    vec2 centered = (v_uv - 0.5) * vec2(u_aspect * 0.65, 1.0);
    float vignette = 1.0 - smoothstep(0.35, 1.05, length(centered));

    vec3 col = mix(
      u_base,
      u_deep,
      smoothstep(0.32, 0.82, field) * (0.45 + 0.55 * vignette)
    );
    col += u_brand * (pow(smoothstep(0.6, 0.94, field), 2.0) * 0.15 + glow * 0.085);
    gl_FragColor = vec4(col, 1.0);
  }
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) {
    return null;
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/**
 * Full-bleed WebGL 1 GLSL FBM obsidian-and-emerald light-field shader behind the Spatial
 * Constellation Hero. Runs at 65% resolution scale on desktop viewports only, reads live brand
 * tokens from tokens.css at runtime, pauses automatically outside the viewport, and degrades
 * silently to the static CSS background when WebGL is unavailable or reduced motion is enabled.
 */
export function HeroFluidAtmosphere({
  stageRef,
  isVisibleRef,
  pointerRef,
}: HeroFluidAtmosphereProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) {
      return;
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reducedMotion || window.innerWidth < DESKTOP_MIN_WIDTH) {
      return;
    }

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    });
    if (!gl) {
      return;
    }

    const vertexShader = compileShader(
      gl,
      gl.VERTEX_SHADER,
      VERTEX_SHADER_SOURCE,
    );
    const fragmentShader = compileShader(
      gl,
      gl.FRAGMENT_SHADER,
      FRAGMENT_SHADER_SOURCE,
    );
    if (!vertexShader || !fragmentShader) {
      if (vertexShader) {
        gl.deleteShader(vertexShader);
      }
      if (fragmentShader) {
        gl.deleteShader(fragmentShader);
      }
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      return;
    }

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.bindAttribLocation(program, 0, "a_pos");
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      return;
    }

    gl.useProgram(program);

    const buffer = gl.createBuffer();
    if (!buffer) {
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      return;
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const theme = readHeroThemeColors();
    const uTime = gl.getUniformLocation(program, "u_time");
    const uPointer = gl.getUniformLocation(program, "u_pointer");
    const uAspect = gl.getUniformLocation(program, "u_aspect");
    const uBase = gl.getUniformLocation(program, "u_base");
    const uDeep = gl.getUniformLocation(program, "u_deep");
    const uBrand = gl.getUniformLocation(program, "u_brand");

    gl.uniform3f(
      uBase,
      theme.surfacePage[0],
      theme.surfacePage[1],
      theme.surfacePage[2],
    );
    gl.uniform3f(
      uDeep,
      theme.brandSubtle[0],
      theme.brandSubtle[1],
      theme.brandSubtle[2],
    );
    gl.uniform3f(
      uBrand,
      theme.brandPrimary[0],
      theme.brandPrimary[1],
      theme.brandPrimary[2],
    );

    let contextLost = false;
    let rafId = 0;
    let smoothX = 0.5;
    let smoothY = 0.5;

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      delete canvas.dataset.fluidState;
    };
    canvas.addEventListener("webglcontextlost", handleContextLost);

    const resize = () => {
      if (contextLost) {
        return;
      }
      const rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) {
        return;
      }
      const nextWidth = Math.max(1, Math.floor(rect.width * RESOLUTION_SCALE));
      const nextHeight = Math.max(
        1,
        Math.floor(rect.height * RESOLUTION_SCALE),
      );
      if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
        canvas.width = nextWidth;
        canvas.height = nextHeight;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    resize();
    canvas.dataset.fluidState = "active";

    const resizeObserver = new ResizeObserver(() => {
      resize();
    });
    resizeObserver.observe(stage);

    const tick = (now: number) => {
      if (
        !contextLost &&
        isVisibleRef.current &&
        canvas.width > 0 &&
        canvas.height > 0
      ) {
        const pointer = pointerRef.current;
        const targetX = pointer.active ? pointer.nx * 0.5 + 0.5 : 0.5;
        const targetY = pointer.active ? 0.5 - pointer.ny * 0.5 : 0.5;
        smoothX += (targetX - smoothX) * POINTER_SMOOTHING;
        smoothY += (targetY - smoothY) * POINTER_SMOOTHING;

        gl.uniform1f(uTime, now * 0.001);
        gl.uniform2f(uPointer, smoothX, smoothY);
        gl.uniform1f(uAspect, canvas.width / Math.max(1, canvas.height));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      resizeObserver.disconnect();
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      delete canvas.dataset.fluidState;
      if (!contextLost) {
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
        gl.deleteShader(vertexShader);
        gl.deleteShader(fragmentShader);
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
    };
  }, [stageRef, isVisibleRef, pointerRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-hero-fluid=""
      className="pointer-events-none absolute inset-0 size-full"
    />
  );
}
