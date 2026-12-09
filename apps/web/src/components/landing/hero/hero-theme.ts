// Runtime color reader for the Hero Canvas 2D and WebGL layers.
// Reads the live CSS custom properties declared in @influx/ui/tokens.css so no color literal ever
// enters apps/web/src (Guard G3 / CA22).

export type NormalizedRgb = readonly [number, number, number];

export type HeroThemeColors = {
  readonly surfacePage: NormalizedRgb;
  readonly brandSubtle: NormalizedRgb;
  readonly brandPrimary: NormalizedRgb;
  readonly surfacePageCss: string;
  readonly brandCss: string;
};

const DEFAULT_SURFACE_RGB: NormalizedRgb = [0.039, 0.039, 0.043];
const DEFAULT_SUBTLE_RGB: NormalizedRgb = [0.059, 0.129, 0.094];
const DEFAULT_BRAND_RGB: NormalizedRgb = [0.114, 0.839, 0.541];

/** Parses a 6-digit CSS hex string into normalized 0..1 RGB channels, falling back safely. */
export function parseHexToNormalizedRgb(
  raw: string,
  fallback: NormalizedRgb,
): NormalizedRgb {
  const clean = raw.trim().replace(/^#/, "");
  if (clean.length !== 6) {
    return fallback;
  }
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return fallback;
  }
  return [r / 255, g / 255, b / 255];
}

/** Reads the active vitrine color tokens from the document root for Canvas 2D & WebGL shaders. */
export function readHeroThemeColors(root?: Element | null): HeroThemeColors {
  const target =
    root ?? (typeof document !== "undefined" ? document.documentElement : null);
  if (!target || typeof getComputedStyle !== "function") {
    return {
      surfacePage: DEFAULT_SURFACE_RGB,
      brandSubtle: DEFAULT_SUBTLE_RGB,
      brandPrimary: DEFAULT_BRAND_RGB,
      surfacePageCss: "transparent",
      brandCss: "currentColor",
    };
  }
  const styles = getComputedStyle(target);
  const pageRaw = styles.getPropertyValue("--color-surface-page").trim();
  const subtleRaw = styles.getPropertyValue("--color-brand-subtle-bg").trim();
  const brandRaw = styles.getPropertyValue("--color-brand-primary").trim();

  return {
    surfacePage: parseHexToNormalizedRgb(pageRaw, DEFAULT_SURFACE_RGB),
    brandSubtle: parseHexToNormalizedRgb(subtleRaw, DEFAULT_SUBTLE_RGB),
    brandPrimary: parseHexToNormalizedRgb(brandRaw, DEFAULT_BRAND_RGB),
    surfacePageCss: pageRaw || "transparent",
    brandCss: brandRaw || "currentColor",
  };
}
