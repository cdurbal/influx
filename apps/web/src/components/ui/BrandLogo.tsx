const SIZE_CLASSES = {
  sm: "h-5 w-auto object-contain",
  md: "h-6 w-auto object-contain",
} as const;

type BrandLogoProps = {
  label: string;
  size?: keyof typeof SIZE_CLASSES;
  priority?: boolean;
};

/**
 * Brand wordmark for dark surfaces (`GEMINI.md` §4: dark theme everywhere).
 */
export function BrandLogo({
  label,
  size = "md",
  priority = false,
}: BrandLogoProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static local brand logo without next/image inline style (CSP style-src-attr)
    <img
      src="/brand/influxx-logo-dark.png"
      alt={label}
      width={701}
      height={126}
      decoding="async"
      fetchPriority={priority ? "high" : undefined}
      className={SIZE_CLASSES[size]}
    />
  );
}
