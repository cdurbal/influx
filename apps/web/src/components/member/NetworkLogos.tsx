// The networks a creator declares, written right after its alias « Profil {alias} » (D129 (1)): on the anonymous
// profile (E02b), the creator's preview (E15) and the photo card of the search (C31). Each glyph is decorative
// (NetworkIcon), in the colour of the text around it. Named, the row is a list whose items say their network to a
// screen reader alone; unnamed, it repeats a list read close by (the chips on the photo of the card) and is hidden
// from screen readers, so that nothing is read twice in a row. Spans with roles, never `ul`: the row sits inside a
// paragraph. Inert: never a link, never a control. No data of its own: the networks already served.
import { cn } from "@/components/ui/class-names";
import { NetworkIcon } from "@/components/member/ui/NetworkIcon";
import {
  NETWORK_LOGO_CLASSES,
  NETWORK_LOGO_ICON_CLASSES,
  NETWORK_LOGOS_CLASSES,
} from "./network-logos-classes";
import { distinctCodes, type PhotoNetwork } from "./PhotoNetworks";

/** The networks, each once, in the order given; nothing without any. */
export function NetworkLogos({
  networks,
  label,
  className,
}: {
  networks: readonly PhotoNetwork[];
  /**
   * The name of the list for a screen reader (« Réseaux déclarés »). Absent: the row repeats a list read close by and
   * is hidden from screen readers.
   */
  label?: string;
  className?: string;
}) {
  if (networks.length === 0) {
    return null;
  }
  const named = label !== undefined;
  return (
    <span
      role={named ? "list" : undefined}
      aria-label={label}
      aria-hidden={named ? undefined : "true"}
      data-network-logos={named ? "named" : "decorative"}
      className={cn(NETWORK_LOGOS_CLASSES, className)}
    >
      {networks.map((network) => (
        <span
          key={network.code}
          role={named ? "listitem" : undefined}
          data-network-logo={network.code}
          className={NETWORK_LOGO_CLASSES}
        >
          <NetworkIcon
            code={network.code}
            className={NETWORK_LOGO_ICON_CLASSES}
          />
          {named ? <span className="sr-only">{network.name}</span> : null}
        </span>
      ))}
    </span>
  );
}

/** The networks of a profile in the order of the logos: the main one first, then the others as served, each once. */
export function mainNetworkFirst(
  networks: readonly { code: string; name: string; primary: boolean }[],
): PhotoNetwork[] {
  const ordered = [
    ...networks.filter((network) => network.primary),
    ...networks.filter((network) => !network.primary),
  ];
  return distinctCodes(ordered.map((network) => network.code)).map((code) => ({
    code,
    name: ordered.find((network) => network.code === code)?.name ?? code,
  }));
}
