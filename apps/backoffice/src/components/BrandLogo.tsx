import Image from "next/image";

type BrandLogoProps = {
  label: string;
  className?: string;
  priority?: boolean;
};

/**
 * Brand wordmark for dark surfaces (`GEMINI.md` §4: dark theme everywhere).
 */
export function BrandLogo({
  label,
  className = "h-5 w-auto object-contain",
  priority = false,
}: BrandLogoProps) {
  return (
    <Image
      src="/brand/influxx-logo-dark.png"
      alt={label}
      width={701}
      height={126}
      priority={priority}
      className={className}
    />
  );
}
