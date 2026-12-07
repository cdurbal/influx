import { cn } from "@/components/ui/class-names";
import { GlobeIcon } from "@/components/ui/icons";
import { networkGlyph } from "./network-glyphs";
import { passThroughOf, type PassThroughProps } from "./pass-through";

export type NetworkIconProps = {
  /** The code of the network (`reference.networks`): a code with no glyph, or an unknown one, shows the globe. */
  code: string;
  className?: string;
};

const ICON_CLASSES = "size-(--size-icon-md) shrink-0";

/**
 * The mark of a network, beside its name (RUF-fix-13; jalons/ruf/modele-icones.md): decorative, in the colour of the
 * text around it, never a link and never alone, the name of the network being always written. The glyphs are data
 * (network-glyphs.ts); a network without one (LinkedIn included) shows the globe of `icons.ts`.
 */
export function NetworkIcon({
  code,
  className,
  ...rest
}: NetworkIconProps & PassThroughProps) {
  const glyph = networkGlyph(code);
  if (glyph === null) {
    return (
      <GlobeIcon
        {...passThroughOf(rest)}
        aria-hidden="true"
        focusable="false"
        className={cn(ICON_CLASSES, className)}
      />
    );
  }
  return (
    <svg
      {...passThroughOf(rest)}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={cn(ICON_CLASSES, className)}
    >
      <path d={glyph} />
    </svg>
  );
}
