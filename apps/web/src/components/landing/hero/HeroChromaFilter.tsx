/**
 * Offscreen SVG filter definition for subtle optical RGB chromatic separation on desktop hover
 * over the Hero orbiting planes. Zero JS overhead at rest and bypassed under reduced motion.
 */
export const HERO_CHROMA_FILTER_ID = "influx-hero-chroma";

export function HeroChromaFilter() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="pointer-events-none absolute size-0 overflow-hidden"
    >
      <defs>
        <filter id={HERO_CHROMA_FILTER_ID}>
          <feColorMatrix
            type="matrix"
            values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
            in="SourceGraphic"
            result="red"
          />
          <feOffset in="red" dx="2.4" dy="0" result="redShift" />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
            in="SourceGraphic"
            result="green"
          />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
            in="SourceGraphic"
            result="blue"
          />
          <feOffset in="blue" dx="-2.4" dy="0" result="blueShift" />
          <feBlend mode="screen" in="redShift" in2="green" result="rg" />
          <feBlend mode="screen" in="rg" in2="blueShift" />
        </filter>
      </defs>
    </svg>
  );
}
